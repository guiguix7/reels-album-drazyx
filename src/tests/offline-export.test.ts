import { describe, expect, it } from 'vitest'
import type { ProjectConfig } from '../features/project/project.types'
import { buildExportMetadata } from '../features/recording/offline-exporter'
import { fftInPlace } from '../features/recording/offline-audio'

function config(type: Partial<ProjectConfig['type']>): ProjectConfig {
  return {
    type: {
      artistName: 'DRAZYX',
      trackTitle: 'WAKE UP (SLOWED + REVERB)',
      albumTitle: 'MY MIRAGE (WAKE UP REMIXES)',
      ctaText: 'LISTEN NOW · LINK IN BIO',
      ...type,
    },
  } as ProjectConfig
}

describe('export metadata', () => {
  it('leva título, artista, álbum e CTA para o MP4', () => {
    expect(buildExportMetadata(config({}))).toEqual({
      title: 'WAKE UP (SLOWED + REVERB)',
      artist: 'DRAZYX',
      album: 'MY MIRAGE (WAKE UP REMIXES)',
      comment: 'LISTEN NOW · LINK IN BIO',
    })
  })

  it('apara espaços e usa fallback quando o título está vazio', () => {
    expect(buildExportMetadata(config({ trackTitle: '   ', artistName: '  ' }))).toMatchObject({
      title: 'Visualizer',
      artist: 'Drazyx',
    })
  })
})

describe('offline FFT', () => {
  it('coloca o pico na banda de 440 Hz', () => {
    const size = 2048
    const sampleRate = 48000
    const real = new Float32Array(size)
    const imag = new Float32Array(size)
    for (let i = 0; i < size; i += 1) real[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate)

    fftInPlace(real, imag)

    let peak = 0
    let peakBin = 0
    for (let i = 1; i < size / 2; i += 1) {
      const magnitude = real[i] * real[i] + imag[i] * imag[i]
      if (magnitude > peak) {
        peak = magnitude
        peakBin = i
      }
    }
    expect(peakBin).toBeGreaterThanOrEqual(18)
    expect(peakBin).toBeLessThanOrEqual(19)
  })
})
