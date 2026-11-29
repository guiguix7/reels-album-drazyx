import type { CompositionElement, CompositionElementType } from '../project/project.types'

export const ELEMENT_TYPE_LABELS: Record<CompositionElementType, string> = {
  text: 'Texto',
  artwork: 'Capa',
  shape: 'Forma',
  waveform: 'Waveform',
  spectrum: 'Espectro',
  progress: 'Progresso',
  player: 'Player',
}

let sequence = 0

function nextId(): string {
  sequence += 1
  return `el-${Date.now().toString(36)}-${sequence.toString(36)}`
}

interface DefaultBox {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Posições iniciais por tipo e proporção. Adicionar todos os elementos não
 * pode empilhar tudo no centro: cada tipo começa na zona onde é lido melhor.
 * A capa continua quadrada em unidades de mundo (height = width × razão).
 */
function defaultBox(type: CompositionElementType, aspectRatio: number): DefaultBox {
  const wide = aspectRatio > 1.4
  const square = aspectRatio > 0.8 && aspectRatio < 1.2
  const artworkWidth = wide ? 28 : square ? 40 : 56
  const artworkHeight = Math.min(80, Math.max(8, artworkWidth * aspectRatio))
  if (wide) {
    switch (type) {
      case 'artwork': return { x: 24, y: 44, width: artworkWidth, height: artworkHeight }
      case 'text': return { x: 68, y: 16, width: 54, height: 7 }
      case 'shape': return { x: 13, y: 82, width: 18, height: 8 }
      case 'waveform': return { x: 68, y: 90, width: 54, height: 4 }
      case 'spectrum': return { x: 68, y: 77, width: 54, height: 12 }
      case 'progress': return { x: 68, y: 86, width: 54, height: 1.6 }
      case 'player': return { x: 68, y: 59, width: 54, height: 15 }
    }
  }
  if (square) {
    switch (type) {
      case 'artwork': return { x: 50, y: 34, width: artworkWidth, height: artworkHeight }
      case 'text': return { x: 50, y: 9, width: 80, height: 6 }
      case 'shape': return { x: 87, y: 24, width: 12, height: 5 }
      case 'waveform': return { x: 50, y: 93.5, width: 80, height: 4 }
      case 'spectrum': return { x: 50, y: 80, width: 80, height: 12 }
      case 'progress': return { x: 50, y: 89, width: 80, height: 1.6 }
      case 'player': return { x: 50, y: 62, width: 82, height: 14 }
    }
  }
  switch (type) {
    case 'artwork': return { x: 50, y: 30, width: artworkWidth, height: artworkHeight }
    case 'text': return { x: 50, y: 8, width: 84, height: 6 }
    case 'shape': return { x: 18, y: 68, width: 22, height: 8 }
    case 'waveform': return { x: 50, y: 94, width: 84, height: 4 }
    case 'spectrum': return { x: 50, y: 80, width: 84, height: 15 }
    case 'progress': return { x: 50, y: 90, width: 84, height: 1.4 }
    case 'player': return { x: 50, y: 55, width: 86, height: 12 }
  }
}

/**
 * Cria um elemento com posição inicial legível. width/height são porcentagens
 * do palco; a capa nasce quadrada no formato atual (height = width × razão).
 * O espectro nasce ancorado na área inferior, ocupando 15–22% da altura.
 */
export function createCompositionElement(
  type: CompositionElementType,
  aspectRatio: number,
  overrides: Partial<CompositionElement> = {},
): CompositionElement {
  const box = defaultBox(type, aspectRatio)
  const base: CompositionElement = {
    id: nextId(),
    type,
    name: ELEMENT_TYPE_LABELS[type],
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    color: '#cf8aff',
    text: type === 'text' ? 'SEU TEXTO' : type === 'player' ? 'WAKE UP (SLOWED + REVERB)' : '',
    font: type === 'text' ? 'title' : 'ui',
    fontSize: type === 'player' ? 4 : 5,
    weight: 600,
    align: 'center',
    tracking: 3,
    lineHeight: 1.25,
    shadow: 0,
    borderWidth: 0,
    borderColor: '#3a3050',
    radius: type === 'shape' ? 4 : 0,
    glow: type === 'artwork' ? 40 : type === 'spectrum' ? 30 : 0,
    fit: 'cover',
    color2: type === 'player' ? '#11101a' : type === 'progress' ? '#3a3050' : '#7b3cff',
    gradient: type === 'spectrum',
    background: false,
    backgroundColor: '#11101a',
    barCount: 48,
    samples: type === 'waveform' ? 96 : 48,
    sensitivity: 1,
    smoothing: 0.62,
    frequencyRange: 'full',
    thickness: 0.58,
    lockAspect: type === 'artwork',
    playerShowCover: true,
    playerShowTime: true,
    playerShowButton: true,
    playerCoverScale: 62,
    playerButtonScale: 26,
    playerButtonColor: '#f2edf5',
    motion: 'none',
    motionAmount: 30,
    reactive: type === 'spectrum',
  }
  return { ...base, ...overrides, id: overrides.id ?? base.id }
}

/**
 * Preenche campos ausentes em presets/projetos antigos sem alterar o que o
 * usuário já tinha. A identidade (id) e todo valor existente são preservados.
 */
export function normalizeCompositionElement(element: CompositionElement): CompositionElement {
  const defaults = createCompositionElement(element.type, 9 / 16)
  return {
    ...defaults,
    ...element,
    id: element.id,
    name: element.name || defaults.name,
    color: element.color || defaults.color,
    color2: element.color2 || defaults.color2,
  }
}

export function normalizeCompositionElements(elements: CompositionElement[]): CompositionElement[] {
  return elements.map(normalizeCompositionElement)
}
