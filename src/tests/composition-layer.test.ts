import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { CompositionLayer } from '../features/visualizer/objects/composition-layer'
import type { CompositionElement, CompositionElementType } from '../features/project/project.types'
import type { TemplateUpdateArgs } from '../features/visualizer/visual.types'
import { DEFAULT_PROJECT } from '../features/project/project.defaults'

const textDefaults: Omit<CompositionElement, 'type' | 'id'> = {
  name: 'Teste',
  x: 50,
  y: 50,
  width: 50,
  height: 10,
  rotation: 0,
  opacity: 1,
  visible: true,
  locked: false,
  color: '#ffffff',
  text: 'TESTE',
  font: 'title',
  fontSize: 5,
  weight: 600,
  align: 'center',
  tracking: 3,
  lineHeight: 1.25,
  shadow: 0,
  borderWidth: 0,
  borderColor: '#3a3050',
  radius: 0,
  glow: 0,
  fit: 'cover',
  color2: '#7b3cff',
  gradient: false,
  background: false,
  backgroundColor: '#11101a',
  barCount: 48,
  samples: 96,
  sensitivity: 1,
  smoothing: 0.62,
  frequencyRange: 'full',
  thickness: 0.58,
  lockAspect: false,
  playerShowCover: true,
  playerShowTime: true,
  playerShowButton: true,
  playerCoverScale: 62,
  playerButtonScale: 26,
  playerButtonColor: '#f2edf5',
  motion: 'none',
  motionAmount: 30,
  reactive: false,
}

function makeElement(overrides: { type: CompositionElementType; id: string } & Partial<Omit<CompositionElement, 'type' | 'id'>>): CompositionElement {
  const { type, id, ...rest } = overrides
  return {
    ...textDefaults,
    type,
    id,
    ...rest,
  } as CompositionElement
}

describe('composition layer incremental updates', () => {
  it('liga os grupos dos elementos à camada (a cena não pode ficar vazia)', () => {
    const layer = new CompositionLayer([], { coverTexture: null, hasCover: false }, 100, 100)
    const first = makeElement({ type: 'text', id: 'scene-a' })
    const second = makeElement({ type: 'shape', id: 'scene-b' })
    layer.setElements([first, second], { coverTexture: null, hasCover: false }, 100, 100)

    expect(layer.group.children).toHaveLength(2)
    expect(layer.group.children[0]).toBe(layer['items'][0].group)
    expect(layer.group.children[1]).toBe(layer['items'][1].group)

    layer.rebuild([first], { coverTexture: null, hasCover: false }, 100, 100)
    expect(layer.group.children).toHaveLength(1)
  })

  it('reutiliza os itens existentes quando só posição/rotação/opacidade mudam', () => {
    const layer = new CompositionLayer([], { coverTexture: null, hasCover: false }, 100, 100)
    const el = makeElement({ type: 'text', id: 'keep-me' })
    layer.setElements([el], { coverTexture: null, hasCover: false }, 100, 100)
    const firstItem = layer['items'][0]
    const firstGroup = firstItem.group
    const firstText = firstItem.text

    // mesma estrutura, só posição/rotação/opacidade — exatamente o caso de um arraste sem redimensionar
    const next = makeElement({ type: 'text', id: 'keep-me', x: 70, y: 30, rotation: 15, opacity: 0.6 })
    layer.setElements([next], { coverTexture: null, hasCover: false }, 100, 100)

    expect(layer['items']).toHaveLength(1)
    expect(layer['items'][0]).toBe(firstItem)
    expect(firstItem.group).toBe(firstGroup)
    expect(firstItem.text).toBe(firstText)
    // posição atualizada in place
    expect(firstItem.group.position.x).toBe((70 / 100 - 0.5) * 100)
    expect(firstItem.group.position.y).toBe((0.5 - 30 / 100) * 100)
    expect(firstItem.group.rotation.z).toBeCloseTo(THREE.MathUtils.degToRad(15))
  })

  it('recria o item quando o tipo ou conteúdo mudam', () => {
    const layer = new CompositionLayer([], { coverTexture: null, hasCover: false }, 100, 100)
    const el = makeElement({ type: 'text', id: 'convert-me', text: 'ANTES' })
    layer.setElements([el], { coverTexture: null, hasCover: false }, 100, 100)
    const firstGroup = layer['items'][0].group

    const next = makeElement({ type: 'waveform', id: 'convert-me' })
    layer.setElements([next], { coverTexture: null, hasCover: false }, 100, 100)

    expect(layer['items']).toHaveLength(1)
    expect(layer['items'][0]).not.toBe(firstGroup)
    expect(layer['items'][0].text).toBeUndefined()
    expect(layer['items'][0].wave).toBeDefined()
  })

  it('esconder itens removidos em vez de despagar recursos', () => {
    const layer = new CompositionLayer([], { coverTexture: null, hasCover: false }, 100, 100)
    const a = makeElement({ type: 'text', id: 'a' })
    const b = makeElement({ type: 'text', id: 'b' })
    layer.setElements([a, b], { coverTexture: null, hasCover: false }, 100, 100)
    const removedItem = layer['items'][1]

    layer.setElements([a], { coverTexture: null, hasCover: false }, 100, 100)

    expect(layer['items']).toHaveLength(1)
    expect(layer['items'][0]).toBe(layer['items'][0])
    expect(removedItem.group.visible).toBe(false)
    expect(layer['items'][0].text).toBeDefined()
  })

  it('recria capa quando tamanho base muda, mas reusa quando só opacidade muda', () => {
    const layer = new CompositionLayer([], { coverTexture: null, hasCover: false }, 100, 100)
    const el = makeElement({ type: 'artwork', id: 'cover-me', width: 30, height: 20 })
    layer.setElements([el], { coverTexture: null, hasCover: false }, 100, 100)
    const firstGroup = layer['items'][0].group

    layer.setElements([makeElement({ type: 'artwork', id: 'cover-me', width: 40, height: 24, opacity: 0.5 })], { coverTexture: null, hasCover: false }, 100, 100)

    expect(layer['items'][0].group).not.toBe(firstGroup)
    expect(layer['items'][0].cover).toBeDefined()

    const sameSize = layer['items'][0]
    layer.setElements([makeElement({ type: 'artwork', id: 'cover-me', width: 40, height: 24, opacity: 0.3 })], { coverTexture: null, hasCover: false }, 100, 100)
    expect(layer['items'][0].group).toBe(sameSize.group)
    expect(layer['items'][0].cover).toBe(sameSize.cover)
  })

  it('reescala forma e player ao mudar a view, sem esticar o preenchimento do player', () => {
    const layer = new CompositionLayer([], { coverTexture: null, hasCover: false }, 100, 100)
    const shape = makeElement({ type: 'shape', id: 'shape-resize', width: 20, height: 20 })
    const player = makeElement({ type: 'player', id: 'player-resize', width: 50, height: 10 })
    layer.setElements([shape, player], { coverTexture: null, hasCover: false }, 100, 100)

    layer.resize(200, 100)

    const shapeItem = layer['items'].find((item) => item.element.type === 'shape')
    const playerItem = layer['items'].find((item) => item.element.type === 'player')
    expect(shapeItem?.shape?.mesh.scale.x).toBeCloseTo(40, 5)
    expect(shapeItem?.shape?.mesh.scale.y).toBeCloseTo(20, 5)
    expect(playerItem?.player?.panel.scale.x).toBeCloseTo(100, 5)
    // O preenchimento de progresso é uma barra fina, nunca a altura do painel.
    expect(playerItem?.player?.fill.scale.y).toBeCloseTo(0.4, 5)
    expect(playerItem?.player?.title?.mesh.scale.x).toBeCloseTo(91.1, 3)
  })

  it('respeita capa, tempo e botão opcionais do player', () => {
    const layer = new CompositionLayer([], { coverTexture: null, hasCover: false }, 100, 100)
    const player = makeElement({
      type: 'player',
      id: 'player-parts',
      playerShowCover: false,
      playerShowTime: false,
      playerShowButton: false,
    })
    layer.setElements([player], { coverTexture: null, hasCover: false }, 100, 100)
    const item = layer['items'][0]
    expect(item.player?.cover?.group.visible).toBe(false)
    expect(item.player?.timeLabel.mesh.visible).toBe(false)
    expect(item.player?.button?.triangle.visible).toBe(false)
    expect(item.player?.button?.pauseA.visible).toBe(false)
  })

  it('desenha o título do player depois do painel de fundo', () => {
    const layer = new CompositionLayer([], { coverTexture: null, hasCover: false }, 100, 100)
    const player = makeElement({ type: 'player', id: 'player-order' })
    layer.setElements([player], { coverTexture: null, hasCover: false }, 100, 100)
    const item = layer['items'][0]
    expect(item.player?.panel.renderOrder).toBeLessThan(item.player?.title?.mesh.renderOrder ?? 0)
    expect(item.player?.title?.mesh.renderOrder).toBeLessThan(item.player?.fill.renderOrder ?? 0)
  })

  it('mostra só um estado do transporte e separa trilha de preenchimento', () => {
    const layer = new CompositionLayer([], { coverTexture: null, hasCover: false }, 100, 100)
    const player = makeElement({ type: 'player', id: 'player-state', width: 70, height: 16 })
    layer.setElements([player], { coverTexture: null, hasCover: false }, 100, 100)
    const item = layer['items'][0]
    const args: TemplateUpdateArgs = {
      frame: {
        time: 10,
        duration: 30,
        playing: true,
        bass: 0,
        mid: 0,
        treble: 0,
        energy: 0,
        transient: 0,
        bpm: 0,
        beatPhase: 0,
        beatPulse: 0,
        frequency: null,
        waveform: null,
        bars: new Float32Array(64),
      },
      visual: DEFAULT_PROJECT.visual,
      type: DEFAULT_PROJECT.type,
      palette: DEFAULT_PROJECT.palette,
      clip: { start: 0, end: 30, progress: 0.4 },
      time: 10,
      dt: 0.016,
    }

    layer.update(args)
    expect(item.player?.button?.triangle.visible).toBe(false)
    expect(item.player?.button?.pauseA.visible).toBe(true)
    expect(item.player?.track.material.opacity).toBeCloseTo(0.24, 5)
    expect(item.player?.fill.material.opacity).toBeCloseTo(1, 5)
    expect(item.player?.fill.scale.x).toBeCloseTo((item.player?.progressWidth ?? 0) * 0.4, 5)

    args.frame.playing = false
    layer.update(args)
    expect(item.player?.button?.triangle.visible).toBe(true)
    expect(item.player?.button?.pauseA.visible).toBe(false)
  })

  it('reconstrói a camada ao mudar a view e atualiza os tamanhos assados', () => {
    const layer = new CompositionLayer([], { coverTexture: null, hasCover: false }, 100, 100)
    const el = makeElement({ type: 'text', id: 'resize-me', width: 50, height: 10 })
    layer.setElements([el], { coverTexture: null, hasCover: false }, 100, 100)

    layer.resize(200, 200)

    expect(layer['items'][0].text).toBeDefined()
    expect(layer['items'][0].text?.mesh.scale.x).toBeCloseTo(100, 5)
    expect(layer['items'][0].baseX).toBe((50 / 100 - 0.5) * 200)
    expect(layer['items'][0].baseY).toBe((0.5 - 50 / 100) * 200)
  })

  it('mantém a camada oculta depois de um update', () => {
    const layer = new CompositionLayer([], { coverTexture: null, hasCover: false }, 100, 100)
    const el = makeElement({ type: 'text', id: 'hide-me' })
    layer.setElements([el], { coverTexture: null, hasCover: false }, 100, 100)
    const visibleItem = layer['items'][0]

    const args: TemplateUpdateArgs = {
      frame: {
        time: 0,
        duration: 0,
        playing: false,
        bass: 0,
        mid: 0,
        treble: 0,
        energy: 0,
        transient: 0,
        bpm: 0,
        beatPhase: 0,
        beatPulse: 0,
        frequency: null,
        waveform: null,
        bars: new Float32Array(64),
      },
      visual: DEFAULT_PROJECT.visual,
      type: DEFAULT_PROJECT.type,
      palette: DEFAULT_PROJECT.palette,
      clip: { start: 0, end: 30, progress: 0 },
      time: 1,
      dt: 0.016,
    }

    layer.setElements([{ ...el, visible: false }], { coverTexture: null, hasCover: false }, 100, 100)
    layer.update(args)
    expect(visibleItem.group.visible).toBe(false)
    expect(layer['items']).toHaveLength(0)
  })

  it('não reconstrói itens quando view size não muda', () => {
    const layer = new CompositionLayer([], { coverTexture: null, hasCover: false }, 100, 100)
    const el = makeElement({ type: 'text', id: 'no-change-me' })
    layer.setElements([el], { coverTexture: null, hasCover: false }, 100, 100)
    const firstItem = layer['items'][0]

    layer.resize(100, 100)

    expect(layer['items']).toHaveLength(1)
    expect(layer['items'][0]).toBe(firstItem)
  })
})
