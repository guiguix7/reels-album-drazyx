import type { PaletteSettings, ProjectConfig, TemplateId } from './project.types'
import { createDefaultStoryboard } from '../storyboard/storyboard.utils'

/** Nome do produto centralizado — alterável aqui. */
export const APP_NAME = 'DRAZYX VISUALIZER STUDIO'

/** Limite de duração de divulgação (Reels/Shorts/TikTok). */
export const MAX_CLIP_SECONDS = 45
export const MIN_CLIP_SECONDS = 5
/** Duração inicial do clipe social (o usuário pode estender até 45 s). */
export const DEFAULT_CLIP_SECONDS = 30

export const VISUAL_LIMITS = {
  intensity: { min: 0, max: 1, step: 0.01 },
  particleCount: { min: 0, max: 1, step: 0.01 },
  bassForce: { min: 0, max: 1, step: 0.01 },
  glow: { min: 0, max: 1, step: 0.01 },
  grain: { min: 0, max: 1, step: 0.01 },
  cameraSpeed: { min: 0, max: 1, step: 0.01 },
  typeScale: { min: 0.6, max: 1.4, step: 0.01 },
  tracking: { min: -2, max: 24, step: 1 },
  clipDuration: { min: MIN_CLIP_SECONDS, max: MAX_CLIP_SECONDS, step: 0.5 },
} as const

export const TEMPLATE_IDS: TemplateId[] = [
  'blank',
  'mirage',
  'afterimage',
  'void',
  'spectrum',
  't1',
  't2',
  't3',
  't4',
  't5',
  't6',
  't7',
  't8',
]

/** Paleta padrão quando não há capa (identidade Drazyx). */
export const DEFAULT_PALETTE: PaletteSettings = {
  mode: 'auto',
  accent: '#b84dff',
  secondary: '#6b4a9f',
  glow: '#cf8aff',
}

/** Preset inicial: primeiro lançamento Drazyx. */
export const DEFAULT_PROJECT: ProjectConfig = {
  productionMode: 'social',
  cameraPreset: 'auto',
  cameraIntensity: 1,
  platform: 'custom',
  aspectRatio: '9:16',
  quality: 'full',
  fps: 30,
  templateId: 'mirage',
  palette: { ...DEFAULT_PALETTE },
  clipStart: 0,
  // O máximo é 45 s, mas o preset social começa em 30 s para não esticar o
  // storyboard padrão sem escolha do usuário.
  clipDuration: DEFAULT_CLIP_SECONDS,
  visual: {
    intensity: 0.72,
    particleCount: 0.6,
    bassForce: 0.65,
    glow: 0.55,
    grain: 0.35,
    cameraSpeed: 0.45,
    glitch: 'low',
    motionProfile: 'dream',
    loopVisual: false,
  },
  type: {
    artistName: 'DRAZYX',
    trackTitle: 'WAKE UP (SLOWED + REVERB)',
    albumTitle: 'MY MIRAGE (WAKE UP REMIXES)',
    ctaText: 'LISTEN NOW · LINK IN BIO',
    tagline: 'SOMEWHERE BETWEEN DREAMING AND WAKING',
    showArtist: true,
    showTrack: true,
    showAlbum: true,
    showCta: true,
    showTagline: true,
    scale: 1,
    tracking: 6,
  },
  storyboard: createDefaultStoryboard(),
  elements: [],
  // Vazio: cada proporção é semeada a partir da composição atual na primeira troca.
  elementsByAspect: {},
}

/** Valores padrão de cena por template — usado no botão "restaurar preset". */
export const TEMPLATE_DEFAULT_VISUAL: Record<TemplateId, ProjectConfig['visual']> = {
  blank: { ...DEFAULT_PROJECT.visual, intensity: 0.5, particleCount: 0, glow: 0.25, cameraSpeed: 0.2, glitch: 'off' },
  mirage: DEFAULT_PROJECT.visual,
  afterimage: { ...DEFAULT_PROJECT.visual, intensity: 0.8, particleCount: 0.35, cameraSpeed: 0.5, glitch: 'low' },
  void: { ...DEFAULT_PROJECT.visual, intensity: 0.5, particleCount: 0.15, glow: 0.3, grain: 0.5, cameraSpeed: 0.25, glitch: 'off' },
  spectrum: { ...DEFAULT_PROJECT.visual, intensity: 0.85, particleCount: 0.3, bassForce: 0.75, glow: 0.5, cameraSpeed: 0.3, glitch: 'low' },
  t1: { ...DEFAULT_PROJECT.visual, intensity: 0.75, particleCount: 0.3, glow: 0.45, cameraSpeed: 0.25, glitch: 'low' },
  t2: { ...DEFAULT_PROJECT.visual, intensity: 0.8, particleCount: 0.35, glow: 0.45, cameraSpeed: 0.4, glitch: 'low' },
  t3: { ...DEFAULT_PROJECT.visual, intensity: 0.7, particleCount: 0.4, glow: 0.4, cameraSpeed: 0.3, glitch: 'low' },
  t4: { ...DEFAULT_PROJECT.visual, intensity: 0.7, particleCount: 0.35, glow: 0.4, cameraSpeed: 0.3, glitch: 'low' },
  t5: { ...DEFAULT_PROJECT.visual, intensity: 0.6, particleCount: 0.3, glow: 0.35, cameraSpeed: 0.25, glitch: 'low' },
  t6: { ...DEFAULT_PROJECT.visual, intensity: 0.7, particleCount: 0.3, glow: 0.4, cameraSpeed: 0.3, glitch: 'low' },
  t7: { ...DEFAULT_PROJECT.visual, intensity: 0.85, particleCount: 0.2, bassForce: 0.75, glow: 0.5, cameraSpeed: 0.2, glitch: 'off' },
  t8: { ...DEFAULT_PROJECT.visual, intensity: 0.55, particleCount: 0.15, bassForce: 0.6, glow: 0.3, grain: 0.55, cameraSpeed: 0.2, glitch: 'off' },
}
