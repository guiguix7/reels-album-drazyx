import type { CompositionFrequencyRange } from '../../project/project.types'

export interface SpectrumOptions {
  count: number
  sensitivity: number
  smoothing: number
  range: CompositionFrequencyRange
}

/** Fatias do espectro (índice normalizado no buffer log-espaçado de 64 bandas). */
const RANGE_SLICES: Record<CompositionFrequencyRange, [number, number]> = {
  full: [0, 1],
  bass: [0, 0.34],
  mid: [0.3, 0.68],
  treble: [0.62, 1],
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

/**
 * Converte as bandas normalizadas do AudioEngine nas alturas do espectro
 * editável. É pura para ser testável sem WebGL: sem áudio (bandas em zero) a
 * saída é zero, sem ruído artificial. `previous` mantém a suavização entre
 * frames sem alocar um array novo a cada update.
 */
export function computeSpectrumBars(
  bars: Float32Array,
  options: SpectrumOptions,
  previous?: Float32Array,
): Float32Array {
  const count = Math.max(4, Math.min(96, Math.round(options.count)))
  const out = previous && previous.length === count ? previous : new Float32Array(count)
  const [from, to] = RANGE_SLICES[options.range] ?? RANGE_SLICES.full
  const sensitivity = clamp(options.sensitivity, 0, 3)
  const smoothing = clamp(options.smoothing, 0, 0.98)
  if (!bars.length) {
    out.fill(0)
    return out
  }
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : (i + 0.5) / count
    const normalized = from + (to - from) * t
    // Interpola entre bandas vizinhas: o nearest puro repetia o mesmo valor em
    // várias barras e o espectro parecia travado/quadriculado.
    const position = normalized * Math.max(0, bars.length - 1)
    const lower = clamp(Math.floor(position), 0, bars.length - 1)
    const upper = Math.min(bars.length - 1, lower + 1)
    const fraction = position - lower
    const sample = bars[lower] * (1 - fraction) + bars[upper] * fraction
    const target = clamp(sample * sensitivity, 0, 1)
    out[i] = previous ? out[i] * smoothing + target * (1 - smoothing) : target
  }
  return out
}

/** Altura de uma barra no palco, com piso zero (silêncio não pula). */
export function spectrumBarHeight(value: number, maxHeight: number): number {
  const clamped = clamp(value, 0, 1)
  if (clamped < 0.002) return 0
  return clamped * maxHeight
}
