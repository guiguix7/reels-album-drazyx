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
  const isWide = aspectRatio > 1.4
  const isSquare = aspectRatio > 0.8 && aspectRatio < 1.2
  const base: CompositionElement = {
    id: nextId(),
    type,
    name: ELEMENT_TYPE_LABELS[type],
    x: 50,
    y:
      type === 'text'
        ? isWide
          ? 42
          : 38
        : type === 'artwork'
          ? isWide
            ? 45
            : 40
          : type === 'spectrum'
            ? 88
            : type === 'waveform'
              ? 76
              : type === 'progress'
                ? 92
                : type === 'player'
                  ? 88
                  : 55,
    width:
      type === 'artwork'
        ? isWide
          ? 26
          : isSquare
            ? 34
            : 30
        : type === 'spectrum'
          ? 72
          : type === 'waveform'
            ? 60
            : type === 'progress'
              ? 55
              : type === 'shape'
                ? 30
                : type === 'player'
                  ? 64
                  : 58,
    height:
      type === 'artwork'
        ? Math.min(80, Math.max(8, (isWide ? 26 : isSquare ? 34 : 30) * aspectRatio))
        : type === 'spectrum'
          ? 16
          : type === 'waveform'
            ? 10
            : type === 'progress'
              ? 2.2
              : type === 'shape'
                ? 14
                : type === 'player'
                  ? 12
                  : 10,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    color: '#cf8aff',
    text: type === 'text' ? 'SEU TEXTO' : type === 'player' ? 'WAKE UP (SLOWED + REVERB)' : '',
    font: type === 'text' ? 'title' : 'ui',
    fontSize: 5,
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
