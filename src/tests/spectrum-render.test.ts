import { describe, expect, it } from 'vitest'
import { FlatSpectrum } from '../features/visualizer/objects/flat-spectrum'

describe('flat spectrum renderer', () => {
  it('constrói os dois meshes e atualiza em silêncio sem erro', () => {
    const spectrum = new FlatSpectrum({
      count: 32,
      color: '#cf8aff',
      color2: '#7b3cff',
      gradient: true,
      glow: 35,
      thickness: 0.6,
    })

    expect(spectrum.group.children).toHaveLength(2)

    spectrum.update(new Float32Array(64), {
      width: 7,
      height: 1.6,
      opacity: 1,
      color: '#cf8aff',
      color2: '#7b3cff',
      gradient: true,
      glow: 35,
      thickness: 0.6,
      sensitivity: 1,
      smoothing: 0.5,
      range: 'full',
    })

    // Sem áudio, todas as matrizes ficam com altura desprezível (nada de ruído).
    const matrix = spectrum.mesh.instanceMatrix.array
    for (let index = 0; index < 32; index++) {
      const scaleY = matrix[index * 16 + 5]
      expect(scaleY).toBeLessThan(0.001)
    }

    spectrum.update(new Float32Array(64).fill(0.8), {
      width: 7,
      height: 1.6,
      opacity: 1,
      color: '#cf8aff',
      color2: '#7b3cff',
      gradient: true,
      glow: 35,
      thickness: 0.6,
      sensitivity: 1,
      smoothing: 0.5,
      range: 'full',
    })
    expect(spectrum.mesh.instanceMatrix.array[5]).toBeGreaterThan(0.1)
    expect(spectrum.mesh.visible).toBe(true)

    spectrum.dispose()
    expect(spectrum.group.children).toHaveLength(0)
  })
})
