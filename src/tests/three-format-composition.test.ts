import { beforeEach, describe, expect, it } from 'vitest'
import { useProjectStore } from '../features/project/project.store'
import { DEFAULT_PROJECT } from '../features/project/project.defaults'
import { ASPECT_RATIO_IDS, getOutputDimensions } from '../features/project/project.types'
import { createCompositionElement, normalizeCompositionElement } from '../features/composition/composition.defaults'
import { computeSpectrumBars } from '../features/visualizer/objects/spectrum-bars'
import { mergeProjectConfig } from '../features/persistence/project-io'
import { serializeComposition, parseCompositionFile } from '../features/composition/composition.presets'

function resetStore(): void {
  useProjectStore.setState({
    config: structuredClone(DEFAULT_PROJECT),
    selectedElementId: null,
    audioMeta: null,
    audioStatus: 'idle',
  })
}

describe('independent compositions per aspect ratio', () => {
  beforeEach(resetStore)

  it('preserva a posição de cada formato ao alternar repetidamente', () => {
    const store = useProjectStore.getState()
    store.addElement('artwork', { x: 30, y: 20, width: 40 })
    const id = useProjectStore.getState().config.elements[0].id

    // 9:16 → 16:9 é semeado com a mesma identidade e geometria nativa do
    // formato, para não começar vazio nem com um layout achatado.
    store.setAspect('16:9')
    const landscape = useProjectStore.getState().config
    expect(landscape.elements).toHaveLength(1)
    expect(landscape.elements[0].id).toBe(id)
    expect(landscape.elements[0].x).toBe(24)
    expect(landscape.elements[0].width).toBe(28)

    store.updateElement(id, { x: 78, y: 62 })
    store.setAspect('9:16')
    expect(useProjectStore.getState().config.elements[0]).toMatchObject({ id, x: 30, y: 20 })

    store.setAspect('1:1')
    store.updateElement(id, { x: 50, y: 40 })
    store.setAspect('9:16')
    expect(useProjectStore.getState().config.elements[0].x).toBe(30)

    store.setAspect('16:9')
    expect(useProjectStore.getState().config.elements[0].x).toBe(78)
    expect(useProjectStore.getState().config.elementsByAspect?.['16:9']?.[0].x).toBe(78)
    expect(useProjectStore.getState().config.elementsByAspect?.['1:1']?.[0].x).toBe(50)
  })

  it('mantém vazia uma proporção que o usuário limpou', () => {
    const store = useProjectStore.getState()
    store.addElement('text', { text: 'LANDSCAPE' })
    store.setAspect('16:9')
    store.clearElements()
    expect(useProjectStore.getState().config.elements).toHaveLength(0)

    store.setAspect('9:16')
    expect(useProjectStore.getState().config.elements).toHaveLength(1)
    store.setAspect('16:9')
    expect(useProjectStore.getState().config.elements).toHaveLength(0)
  })

  it('copia a composição para outro formato preservando ids e conteúdo', () => {
    const store = useProjectStore.getState()
    store.addElement('text', { text: 'COPIA', x: 42, y: 41 })
    store.addElement('spectrum', { barCount: 32 })
    const source = useProjectStore.getState().config.elements

    store.copyCompositionTo('1:1')
    store.setAspect('1:1')

    const copied = useProjectStore.getState().config.elements
    expect(copied.map((element) => element.id)).toEqual(source.map((element) => element.id))
    expect(copied[0].text).toBe('COPIA')
    expect(copied[1].barCount).toBe(32)
    // A cópia é independente a partir daqui.
    store.updateElement(copied[0].id, { x: 60 })
    store.setAspect('9:16')
    expect(useProjectStore.getState().config.elements[0].x).toBe(42)
  })

  it('redefinir um formato não altera os outros', () => {
    const store = useProjectStore.getState()
    store.addElement('shape')
    store.setAspect('1:1')
    store.addElement('waveform')
    store.resetCompositionForAspect()
    expect(useProjectStore.getState().config.elements).toHaveLength(0)
    store.setAspect('9:16')
    expect(useProjectStore.getState().config.elements).toHaveLength(1)
  })

  it('restaurar um elemento devolve geometria padrão e preserva conteúdo', () => {
    const store = useProjectStore.getState()
    store.addElement('text', { text: 'MEU TEXTO', x: 10, y: 10, width: 20, height: 4, rotation: 45 })
    const id = useProjectStore.getState().config.elements[0].id
    store.updateElement(id, { opacity: 0.2, x: 90, y: 90, rotation: 90 })
    store.resetElement(id)
    const reset = useProjectStore.getState().config.elements[0]
    expect(reset.id).toBe(id)
    expect(reset.text).toBe('MEU TEXTO')
    expect(reset.rotation).toBe(0)
    expect(reset.opacity).toBe(1)
    expect(reset.x).toBe(50)
  })
})

describe('element defaults', () => {
  it('adicionar todos os tipos em 16:9 não empilha os elementos', () => {
    const types = ['text', 'artwork', 'shape', 'waveform', 'spectrum', 'progress', 'player'] as const
    const boxes = types.map((type) => createCompositionElement(type, 16 / 9))
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]
        const b = boxes[j]
        const overlapX = Math.abs(a.x - b.x) < (a.width + b.width) / 2
        const overlapY = Math.abs(a.y - b.y) < (a.height + b.height) / 2
        expect(overlapX && overlapY, `${a.type} sobrepõe ${b.type}`).toBe(false)
      }
    }
  })

  it('numera textos adicionados em sequência e desloca o Y', () => {
    const store = useProjectStore.getState()
    store.addElement('text', { text: 'UM' })
    store.addElement('text', { text: 'DOIS' })
    const [first, second] = useProjectStore.getState().config.elements
    expect(first.name).toBe('Texto')
    expect(second.name).toBe('Texto 2')
    expect(second.y).toBeGreaterThan(first.y)
  })
})

describe('format dimensions', () => {
  it('mantém 16:9, 9:16 e 1:1 nas resoluções de saída', () => {
    expect(getOutputDimensions('16:9', 'full')).toEqual({ width: 1920, height: 1080 })
    expect(getOutputDimensions('9:16', 'full')).toEqual({ width: 1080, height: 1920 })
    expect(getOutputDimensions('1:1', 'full')).toEqual({ width: 1080, height: 1080 })
    expect(getOutputDimensions('16:9', 'light')).toEqual({ width: 1280, height: 720 })
  })
})

describe('spectrum element and sampling', () => {
  it('cria o espectro 2D ancorado na área inferior', () => {
    const element = createCompositionElement('spectrum', 9 / 16)
    expect(element.type).toBe('spectrum')
    expect(element.y).toBeGreaterThan(70)
    expect(element.height).toBeGreaterThanOrEqual(12)
    expect(element.height).toBeLessThanOrEqual(22)
    expect(element.reactive).toBe(true)
    expect(element.barCount).toBeGreaterThanOrEqual(8)
    expect(element.gradient).toBe(true)
  })

  it('silêncio produz zero, sem movimento aleatório', () => {
    const silence = new Float32Array(64)
    const out = computeSpectrumBars(silence, { count: 24, sensitivity: 1, smoothing: 0.5, range: 'full' })
    expect(out).toHaveLength(24)
    expect(Array.from(out).every((value) => value === 0)).toBe(true)
  })

  it('separa graves e agudos pela faixa escolhida', () => {
    const bars = new Float32Array(64)
    bars.fill(0)
    for (let i = 0; i < 6; i++) bars[i] = 1
    const bass = computeSpectrumBars(bars, { count: 8, sensitivity: 1, smoothing: 0, range: 'bass' })
    const treble = computeSpectrumBars(bars, { count: 8, sensitivity: 1, smoothing: 0, range: 'treble' })
    expect(Math.max(...Array.from(bass))).toBeGreaterThan(0.9)
    expect(Math.max(...Array.from(treble))).toBe(0)
  })

  it('aplica sensibilidade e suavização sem alocar um array por frame', () => {
    const bars = new Float32Array(64).fill(0.5)
    const half = computeSpectrumBars(bars, { count: 16, sensitivity: 0.5, smoothing: 0, range: 'full' })
    expect(half[0]).toBeCloseTo(0.25, 5)
    const smoothed = computeSpectrumBars(bars, { count: 16, sensitivity: 1, smoothing: 0.5, range: 'full' }, half)
    expect(smoothed).toBe(half)
    expect(smoothed[0]).toBeCloseTo(0.375, 5)
  })
})

describe('element schema migration', () => {
  it('preenche campos novos sem perder os antigos', () => {
    const legacy = {
      ...createCompositionElement('text', 1),
      id: 'legacy-1',
      text: 'ANTIGO',
    } as Record<string, unknown>
    delete legacy.lineHeight
    delete legacy.barCount
    delete legacy.fit
    const normalized = normalizeCompositionElement(legacy as never)
    expect(normalized.id).toBe('legacy-1')
    expect(normalized.text).toBe('ANTIGO')
    expect(normalized.lineHeight).toBe(1.25)
    expect(normalized.fit).toBe('cover')
    expect(normalized.barCount).toBeGreaterThan(0)
  })

  it('importa projeto antigo e mantém a composição ativa no mapa', () => {
    const element = createCompositionElement('text', 9 / 16, { id: 'old-1', text: 'OLD' })
    const { elementsByAspect: _ignored, ...legacyConfig } = structuredClone(DEFAULT_PROJECT)
    void _ignored
    const merged = mergeProjectConfig({ ...legacyConfig, elements: [element] })
    expect(merged.elements[0].id).toBe('old-1')
    expect(merged.elements[0].lineHeight).toBeGreaterThan(0)
    expect(merged.elementsByAspect?.[merged.aspectRatio]?.[0].id).toBe('old-1')
  })

  it('serializa e relê o espectro com todos os campos', () => {
    const spectrum = createCompositionElement('spectrum', 1, { id: 'spec-1', barCount: 40, sensitivity: 1.5 })
    const parsed = parseCompositionFile(serializeComposition('Spec', [spectrum]))
    expect(parsed.elements[0]).toMatchObject({ type: 'spectrum', barCount: 40, sensitivity: 1.5 })
  })

  it('cada proporção tem dimensões de saída coerentes', () => {
    expect(ASPECT_RATIO_IDS).toEqual(['9:16', '1:1', '16:9'])
    for (const aspect of ASPECT_RATIO_IDS) {
      const dims = getOutputDimensions(aspect, 'full')
      expect(dims.width).toBeGreaterThan(0)
      expect(dims.height).toBeGreaterThan(0)
    }
  })
})
