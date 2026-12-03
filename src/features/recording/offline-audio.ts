import type { AudioFrame } from '../audio/audio.types'
import {
  averageByteRange,
  bandCurve,
  binForFrequency,
  designLogBars,
  envelope,
  spectralFlux,
  TransientDetector,
} from '../audio/audio.utils'

const FFT_SIZE = 2048
const BAR_COUNT = 64
const BAR_MIN_HZ = 40
const BAR_MAX_HZ = 12000
const BANDS = {
  bass: [20, 150] as const,
  mid: [150, 2000] as const,
  treble: [2000, 11000] as const,
}

export interface OfflineClipAudio {
  /** Trecho já recortado, pronto para o encoder AAC. */
  buffer: AudioBuffer
  channels: Float32Array[]
  sampleRate: number
  duration: number
}

/**
 * Decodifica a faixa e recorta exatamente o trecho selecionado. O export
 * offline não depende do elemento <audio> nem do relógio de parede.
 */
export async function loadClipAudio(
  url: string,
  clipStart: number,
  clipDuration: number,
): Promise<OfflineClipAudio> {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Não foi possível ler o áudio para exportação.')
  const bytes = await response.arrayBuffer()

  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) throw new Error('Web Audio API indisponível neste navegador.')
  const context = new Ctor()
  try {
    const decoded = await context.decodeAudioData(bytes)
    const start = Math.max(0, Math.min(decoded.duration, clipStart))
    const duration = Math.max(0.05, Math.min(decoded.duration - start, clipDuration))
    const length = Math.max(1, Math.round(duration * decoded.sampleRate))
    const buffer = context.createBuffer(decoded.numberOfChannels, length, decoded.sampleRate)
    const channels: Float32Array[] = []
    for (let channel = 0; channel < decoded.numberOfChannels; channel += 1) {
      const source = decoded.getChannelData(channel)
      const target = buffer.getChannelData(channel)
      const offset = Math.round(start * decoded.sampleRate)
      for (let i = 0; i < length; i += 1) {
        target[i] = source[Math.min(source.length - 1, offset + i)] ?? 0
      }
      channels.push(target)
    }
    return { buffer, channels, sampleRate: decoded.sampleRate, duration }
  } finally {
    void context.close()
  }
}

/** FFT radix-2 in-place; entradas com potência de dois (2048). */
export function fftInPlace(real: Float32Array, imag: Float32Array): void {
  const n = real.length
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      const tr = real[i]
      real[i] = real[j]
      real[j] = tr
      const ti = imag[i]
      imag[i] = imag[j]
      imag[j] = ti
    }
  }
  for (let length = 2; length <= n; length <<= 1) {
    const angle = (-2 * Math.PI) / length
    const wReal = Math.cos(angle)
    const wImag = Math.sin(angle)
    for (let i = 0; i < n; i += length) {
      let curReal = 1
      let curImag = 0
      for (let j = 0; j < length / 2; j += 1) {
        const even = i + j
        const odd = even + length / 2
        const oddReal = real[odd] * curReal - imag[odd] * curImag
        const oddImag = real[odd] * curImag + imag[odd] * curReal
        real[odd] = real[even] - oddReal
        imag[odd] = imag[even] - oddImag
        real[even] += oddReal
        imag[even] += oddImag
        const nextReal = curReal * wReal - curImag * wImag
        curImag = curReal * wImag + curImag * wReal
        curReal = nextReal
      }
    }
  }
}

/**
 * Gera o mesmo contrato AudioFrame do preview, mas a partir do PCM do trecho.
 * O tempo avança em passos fixos de 1/fps, então a exportação não depende de
 * requestAnimationFrame, de aba visível ou da velocidade da máquina.
 */
export class OfflineAudioFrames {
  private readonly channels: Float32Array[]
  private readonly monoLength: number
  private readonly sampleRate: number
  private readonly duration: number
  private readonly clipStart: number
  private readonly barRanges: Array<[number, number]>

  private readonly frequency: Uint8Array
  private readonly waveform: Uint8Array
  private readonly previousFrequency: Uint8Array
  private readonly bars = new Float32Array(BAR_COUNT)
  private readonly barPeaks = new Float32Array(BAR_COUNT)
  private readonly real = new Float32Array(FFT_SIZE)
  private readonly imag = new Float32Array(FFT_SIZE)
  private readonly window = new Float32Array(FFT_SIZE)
  private readonly transientDetector = new TransientDetector()

  private lastTime = 0
  private readonly frame: AudioFrame

  constructor(channels: Float32Array[], sampleRate: number, duration: number, clipStart: number) {
    this.channels = channels
    this.sampleRate = sampleRate
    this.duration = duration
    this.clipStart = clipStart
    this.monoLength = channels[0]?.length ?? 0
    this.barRanges = designLogBars(BAR_COUNT, BAR_MIN_HZ, BAR_MAX_HZ, sampleRate, FFT_SIZE)
    this.frequency = new Uint8Array(FFT_SIZE / 2)
    this.waveform = new Uint8Array(FFT_SIZE)
    this.previousFrequency = new Uint8Array(FFT_SIZE / 2)
    for (let i = 0; i < FFT_SIZE; i += 1) {
      this.window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FFT_SIZE - 1))
    }
    this.frame = {
      time: 0,
      duration,
      playing: true,
      bass: 0,
      mid: 0,
      treble: 0,
      energy: 0,
      transient: 0,
      bpm: 0,
      beatPhase: 0,
      beatPulse: 0,
      frequency: this.frequency,
      waveform: this.waveform,
      bars: this.bars,
    }
  }

  /** Frame determinístico no tempo relativo ao início do trecho. */
  frameAt(relativeTime: number): AudioFrame {
    const time = Math.max(0, Math.min(this.duration, relativeTime))
    const dt = Math.max(1e-4, time - this.lastTime)
    this.lastTime = time
    const center = Math.min(this.monoLength - 1, Math.max(0, Math.round(time * this.sampleRate)))

    const from = center - FFT_SIZE / 2
    for (let i = 0; i < FFT_SIZE; i += 1) {
      const index = from + i
      if (index < 0 || index >= this.monoLength) {
        this.real[i] = 0
        this.imag[i] = 0
        continue
      }
      let sample = 0
      for (const channel of this.channels) sample += channel[index] ?? 0
      sample /= Math.max(1, this.channels.length)
      this.real[i] = sample * this.window[i]
      this.imag[i] = 0
      this.waveform[i] = Math.max(0, Math.min(255, Math.round(128 + sample * 127)))
    }
    fftInPlace(this.real, this.imag)

    const binHz = this.sampleRate / FFT_SIZE
    for (let i = 0; i < this.frequency.length; i += 1) {
      const magnitude = Math.sqrt(this.real[i] * this.real[i] + this.imag[i] * this.imag[i]) / (FFT_SIZE / 4)
      const decibels = 20 * Math.log10(magnitude + 1e-8)
      const normalized = Math.max(0, Math.min(1, (decibels + 100) / 80))
      this.frequency[i] = Math.round(normalized * 255)
    }

    const bassRaw = averageByteRange(this.frequency, binForFrequency(BANDS.bass[0], this.sampleRate, FFT_SIZE), binForFrequency(BANDS.bass[1], this.sampleRate, FFT_SIZE))
    const midRaw = averageByteRange(this.frequency, binForFrequency(BANDS.mid[0], this.sampleRate, FFT_SIZE), binForFrequency(BANDS.mid[1], this.sampleRate, FFT_SIZE))
    const trebleRaw = averageByteRange(this.frequency, binForFrequency(BANDS.treble[0], this.sampleRate, FFT_SIZE), binForFrequency(BANDS.treble[1], this.sampleRate, FFT_SIZE))

    this.frame.bass = envelope(this.frame.bass, bandCurve(bassRaw), 0.045, 0.22, dt)
    this.frame.mid = envelope(this.frame.mid, bandCurve(midRaw), 0.06, 0.3, dt)
    this.frame.treble = envelope(this.frame.treble, bandCurve(trebleRaw), 0.04, 0.18, dt)

    let rmsSum = 0
    for (let i = 0; i < this.waveform.length; i += 2) {
      const value = (this.waveform[i] - 128) / 128
      rmsSum += value * value
    }
    const rms = Math.sqrt(rmsSum / (this.waveform.length / 2))
    this.frame.energy = envelope(this.frame.energy, Math.min(1, rms * 1.6), 0.08, 0.35, dt)

    const flux = spectralFlux(this.frequency, this.previousFrequency, binForFrequency(4000, this.sampleRate, FFT_SIZE))
    this.frame.transient = this.transientDetector.maybeFire(flux, time) ? 1 : Math.max(0, this.frame.transient - dt * 9)
    this.previousFrequency.set(this.frequency)

    for (let i = 0; i < BAR_COUNT; i += 1) {
      const [a, b] = this.barRanges[i]
      const raw = bandCurve(averageByteRange(this.frequency, a, b))
      this.barPeaks[i] = Math.max(raw, this.barPeaks[i] - dt * 0.8)
      const target = Math.max(raw, this.barPeaks[i] * 0.92)
      this.bars[i] = envelope(this.bars[i], target, 0.03, 0.14, dt)
    }

    this.frame.time = this.clipStart + time
    this.frame.duration = this.duration
    this.frame.playing = true
    void binHz
    return this.frame
  }
}
