import { create } from 'zustand'
import type { AspectRatioId, AudioMeta, CameraPreset, CompositionElement, CompositionElementType, CoverMeta, CoverPalette, GlitchLevel, OutputQuality, PaletteMode, PlatformId, ProductionMode, ProjectConfig, TemplateId, TypeSettings, VisualSettings } from './project.types'
import { ASPECT_RATIO_IDS } from './project.types'
import { getMaxClipSeconds } from './clip-limit'
import { ELEMENT_TYPE_LABELS, createCompositionElement, normalizeCompositionElements } from '../composition/composition.defaults'
import { applyRecipeToConfig } from '../recipes/apply-recipe'
import { RECIPES } from '../recipes/recipes'
import type { RecipeId } from '../recipes/recipes'
import { applyPlatformToConfig } from '../platform/platform.profiles'
import { getClipEnd } from './project.types'
import { DEFAULT_CLIP_SECONDS, DEFAULT_PALETTE, DEFAULT_PROJECT, TEMPLATE_DEFAULT_VISUAL, TEMPLATE_IDS } from './project.defaults'
import type { ClipAnalysis } from '../audio/offline-analysis'
import type { HookSettings, StoryboardScene } from '../storyboard/storyboard.types'
import {
  applyHookToScenes,
  buildAutoStoryboard,
  createStoryboardPreset,
  HOOK_PRESETS,
  insertScene as insertSceneInList,
  motionKeyframes,
  moveScene as moveSceneInList,
  removeScene as removeSceneFromList,
  resizeScene,
  scaleScenesToDuration,
} from '../storyboard/storyboard.utils'

export type AudioStatus = 'idle' | 'loading' | 'ready' | 'playing' | 'paused' | 'error'

interface ProjectState {
  config: ProjectConfig
  audioStatus: AudioStatus
  audioMeta: AudioMeta | null
  audioError: string | null
  coverMeta: CoverMeta | null
  /** Paleta extraída da capa (fonte para o modo automático). */
  coverPalette: CoverPalette | null
  /** Elemento selecionado no Stage / inspetor. Não persiste no projeto. */
  selectedElementId: string | null

  /* ações — configuração */
  setConfig: (config: ProjectConfig) => void
  applyRecipe: (id: RecipeId) => void
  setPlatform: (id: PlatformId) => void
  setProductionMode: (mode: ProductionMode) => void
  setTemplate: (id: TemplateId) => void
  setAspect: (aspect: AspectRatioId) => void
  setQuality: (quality: OutputQuality) => void
  setFps: (fps: number) => void
  setClipStart: (seconds: number, audioDuration: number | null) => void
  setClipDuration: (seconds: number, audioDuration: number | null) => void
  setClipRange: (start: number, end: number, audioDuration: number | null) => void
  setVisual: (patch: Partial<VisualSettings>) => void
  setCameraPreset: (preset: CameraPreset, intensity?: number) => void
  setGlitch: (level: GlitchLevel) => void
  setType: (patch: Partial<TypeSettings>) => void
  setPalette: (patch: Partial<CoverPalette>) => void
  setPaletteMode: (mode: PaletteMode) => void
  setCoverPalette: (palette: CoverPalette | null) => void
  resetVisualToTemplateDefault: () => void

  /* ações — composição */
  addElement: (type: CompositionElementType, overrides?: Partial<CompositionElement>) => void
  updateElement: (id: string, patch: Partial<CompositionElement>) => void
  removeElement: (id: string) => void
  duplicateElement: (id: string) => void
  moveElementLayer: (id: string, direction: -1 | 1) => void
  replaceElements: (elements: CompositionElement[]) => void
  clearElements: () => void
  resetElement: (id: string) => void
  /** Copia a composição ativa para outra proporção, preservando a identidade dos elementos. */
  copyCompositionTo: (aspect: AspectRatioId) => void
  /** Esvazia somente a proporção ativa; as demais são preservadas. */
  resetCompositionForAspect: () => void
  selectElement: (id: string | null) => void

  /* ações — storyboard */
  setStoryboardEnabled: (enabled: boolean) => void
  applyStoryboardPreset: (kind: 15 | 30 | 45) => void
  setAutoStoryboard: (analysis: ClipAnalysis) => void
  setHook: (patch: Partial<HookSettings>) => void
  updateScene: (id: string, patch: Partial<StoryboardScene>) => void
  setSceneDuration: (id: string, seconds: number) => void
  addScene: (afterId?: string) => void
  duplicateScene: (id: string) => void
  removeScene: (id: string) => void
  moveScene: (id: string, direction: -1 | 1) => void

  /* ações — assets */
  setAudioMeta: (meta: AudioMeta) => void
  setAudioStatus: (status: AudioStatus, error?: string | null) => void
  clearAudio: () => void
  setCoverMeta: (meta: CoverMeta) => void
  clearCover: () => void
}

/** Revoga object URLs antigos ao substituir assets (evita vazamento de memória). */
/** Grava a lista ativa também na proporção atual: trocar de formato nunca perde edição. */
function withElements(config: ProjectConfig, elements: CompositionElement[]): ProjectConfig {
  return {
    ...config,
    elements,
    elementsByAspect: { ...(config.elementsByAspect ?? {}), [config.aspectRatio]: elements },
  }
}

function cloneElements(elements: CompositionElement[]): CompositionElement[] {
  return typeof structuredClone === 'function'
    ? structuredClone(elements)
    : (JSON.parse(JSON.stringify(elements)) as CompositionElement[])
}

/**
 * Primeira vez em uma proporção: preserva identidade/conteúdo/estilo, mas usa
 * a geometria nativa daquela proporção. Copiar 16:9 para 9:16 deixava textos
 * largos e players achatados; o usuário ainda pode copiar um layout existente
 * explicitamente pelo painel de composição.
 */
function seedElementsForAspect(elements: CompositionElement[], aspect: AspectRatioId): CompositionElement[] {
  const ratio = aspect === '9:16' ? 9 / 16 : aspect === '1:1' ? 1 : 16 / 9
  let textIndex = 0
  return elements.map((element) => {
    const base = createCompositionElement(element.type, ratio, { id: element.id })
    const seeded: CompositionElement = {
      ...element,
      x: base.x,
      y: base.y,
      width: base.width,
      height: base.height,
    }
    if (element.type === 'text') {
      seeded.y = Math.min(70, base.y + textIndex * 6.5)
      textIndex += 1
    }
    return seeded
  })
}

/** Compatibilidade com projetos antigos e com snapshots de undo. */
function normalizeConfigCompositions(config: ProjectConfig): ProjectConfig {
  const elements = normalizeCompositionElements(config.elements ?? [])
  const map: Partial<Record<AspectRatioId, CompositionElement[]>> = {}
  for (const aspect of ASPECT_RATIO_IDS) {
    const list = config.elementsByAspect?.[aspect]
    if (Array.isArray(list)) map[aspect] = normalizeCompositionElements(list)
  }
  map[config.aspectRatio] = elements
  return { ...config, elements, elementsByAspect: map }
}

function revoke(url: string | null | undefined): void {
  if (url) {
    try {
      URL.revokeObjectURL(url)
    } catch {
      /* URL já revogada */
    }
  }
}

export const useProjectStore = create<ProjectState>((set, get) => ({
  config: structuredCloneSafe(DEFAULT_PROJECT),
  audioStatus: 'idle',
  audioMeta: null,
  audioError: null,
  coverMeta: null,
  coverPalette: null,
  selectedElementId: null,

  setConfig: (config) => set({ config: normalizeConfigCompositions(fitStoryboard(config)) }),

  applyRecipe: (id) =>
    set((state) => ({
      config: applyRecipeToConfig(state.config, RECIPES[id]),
    })),

  setPlatform: (id) =>
    set((state) => ({
      config: applyPlatformToConfig(
        id === 'custom' ? state.config : { ...state.config, productionMode: 'social' },
        id,
      ),
    })),

  setProductionMode: (mode) =>
    set((state) => {
      const config = state.config
      if (mode === 'full') {
        const duration = state.audioMeta?.duration
        return {
          config: fitStoryboard({
            ...config,
            productionMode: mode,
            platform: 'custom',
            aspectRatio: '16:9',
            clipStart: 0,
            clipDuration: duration && duration > 0 ? duration : config.clipDuration,
          }),
        }
      }
      const max = getMaxClipSeconds({ ...config, productionMode: mode }, state.audioMeta?.duration ?? null)
      return {
        config: fitStoryboard({
          ...config,
          productionMode: mode,
          aspectRatio: '9:16',
          clipDuration: Math.min(config.clipDuration, max),
        }),
      }
    }),

  setTemplate: (id) =>
    set((state) => {
      if (!TEMPLATE_IDS.includes(id)) return state
      return { config: { ...state.config, templateId: id } }
    }),

  setAspect: (aspect) =>
    set((state) => {
      const current = state.config.aspectRatio
      if (aspect === current) return state
      // Guarda o estado da proporção atual antes de trocar. A chave ausente é
      // semeada com uma cópia da composição atual (mesma identidade dos
      // elementos) para o usuário nunca ver o palco vazio sem motivo; uma
      // lista vazia existente é uma escolha explícita e é preservada.
      const map: Partial<Record<AspectRatioId, CompositionElement[]>> = {
        ...(state.config.elementsByAspect ?? {}),
        [current]: state.config.elements,
      }
      const seeded = map[aspect] ?? seedElementsForAspect(state.config.elements, aspect)
      map[aspect] = seeded
      return {
        config: { ...state.config, aspectRatio: aspect, elements: seeded, elementsByAspect: map },
        selectedElementId: null,
      }
    }),

  setQuality: (quality) => set((state) => ({ config: { ...state.config, quality } })),

  setFps: (fps) =>
    set((state) => ({ config: { ...state.config, fps: fps === 60 ? 60 : 30 } })),

  setClipStart: (seconds, audioDuration) =>
    set((state) => {
      const duration = audioDuration ?? Infinity
      const maxStart = Math.max(0, Math.min(duration, state.config.clipDuration ? duration - 0.5 : duration))
      const clipStart = clamp(seconds, 0, Number.isFinite(maxStart) ? maxStart : seconds)
      const end = getClipEnd({ ...state.config, clipStart }, audioDuration)
      // Duração efetiva respeita o fim da faixa. O piso é 0,5 s para que a UI
      // represente áudios curtos; a gravação usa getClipReadiness (mínimo 5 s).
      const clipDuration = Math.max(0.5, Math.min(state.config.clipDuration, end - clipStart))
      return { config: fitStoryboard({ ...state.config, clipStart, clipDuration }) }
    }),

  setClipDuration: (seconds, audioDuration) =>
    set((state) => {
      // Limite = o que resta da faixa a partir do início escolhido, até MAX_CLIP_SECONDS.
      // Não usa o fim atual: senão reduzir a duração uma vez travaria o valor para sempre.
      const limit = Number.isFinite(audioDuration ?? Infinity)
        ? (audioDuration as number)
        : state.config.clipStart + getMaxClipSeconds(state.config, null)
      const available = Math.max(
        0.5,
        Math.min(limit - state.config.clipStart, getMaxClipSeconds(state.config, audioDuration ?? null)),
      )
      const clipDuration = clamp(seconds, Math.min(0.5, available), available)
      return { config: fitStoryboard({ ...state.config, clipDuration }) }
    }),

  setClipRange: (start, end, audioDuration) =>
    set((state) => {
      const duration = audioDuration ?? Infinity
      const maxSpan = getMaxClipSeconds(state.config, audioDuration ?? null)
      const limit = Number.isFinite(duration) ? duration : start + maxSpan
      const clipStart = clamp(start, 0, Math.max(0, limit - 0.5))
      const clipEnd = clamp(end, clipStart + 0.5, Math.min(limit, clipStart + maxSpan))
      const clipDuration = clamp(clipEnd - clipStart, 0.5, maxSpan)
      return { config: fitStoryboard({ ...state.config, clipStart, clipDuration }) }
    }),

  setVisual: (patch) => set((state) => ({ config: { ...state.config, visual: { ...state.config.visual, ...patch } } })),

  setCameraPreset: (cameraPreset, cameraIntensity) =>
    set((state) => ({
      config: {
        ...state.config,
        cameraPreset,
        cameraIntensity: cameraIntensity == null
          ? state.config.cameraIntensity ?? 1
          : Math.max(0, Math.min(2, cameraIntensity)),
      },
    })),

  setGlitch: (level) => set((state) => ({ config: { ...state.config, visual: { ...state.config.visual, glitch: level } } })),

  setType: (patch) => set((state) => ({ config: { ...state.config, type: { ...state.config.type, ...patch } } })),

  /** Ajuste manual de cor: qualquer cor escolhida à mão assume o controle da paleta. */
  setPalette: (patch) =>
    set((state) => ({
      config: {
        ...state.config,
        palette: { ...state.config.palette, ...patch, mode: 'manual' },
      },
    })),

  setPaletteMode: (mode) =>
    set((state) => {
      if (mode === 'manual') {
        return { config: { ...state.config, palette: { ...state.config.palette, mode } } }
      }
      const base = state.coverPalette ?? DEFAULT_PALETTE
      return { config: { ...state.config, palette: { mode: 'auto', ...base } } }
    }),

  setCoverPalette: (palette) =>
    set((state) => {
      const next = palette
        ? state.config.palette.mode === 'auto'
          ? { mode: 'auto' as const, ...palette }
          : state.config.palette
        : state.config.palette
      return { coverPalette: palette, config: { ...state.config, palette: next } }
    }),

  addElement: (type, overrides) =>
    set((state) => {
      const ratio = state.config.aspectRatio === '9:16' ? 9 / 16 : state.config.aspectRatio === '1:1' ? 1 : 16 / 9
      const element = createCompositionElement(type, ratio, overrides)
      const sameType = state.config.elements.filter((entry) => entry.type === type).length
      if (overrides?.name === undefined) {
        element.name = sameType === 0 ? ELEMENT_TYPE_LABELS[type] : `${ELEMENT_TYPE_LABELS[type]} ${sameType + 1}`
      }
      // Vários textos seguidos (artista, faixa, CTA) não podem nascer no mesmo Y.
      if (type === 'text' && overrides?.y === undefined) {
        element.y = Math.min(70, element.y + sameType * 6.5)
      }
      const elements = [...state.config.elements, element]
      return {
        config: withElements(state.config, elements),
        selectedElementId: element.id,
      }
    }),

  updateElement: (id, patch) =>
    set((state) => {
      let changed = false
      const elements = state.config.elements.map((element) => {
        if (element.id !== id) return element
        changed = true
        const next = { ...element, ...patch }
        return {
          ...next,
          x: clampNumber(next.x, -100, 200, element.x),
          y: clampNumber(next.y, -100, 200, element.y),
          width: clampNumber(next.width, 1, 220, element.width),
          height: clampNumber(next.height, 0.5, 220, element.height),
          rotation: clampNumber(next.rotation, -180, 180, element.rotation),
          opacity: clampNumber(next.opacity, 0, 1, element.opacity),
          fontSize: clampNumber(next.fontSize, 0.5, 30, element.fontSize),
          tracking: clampNumber(next.tracking, -2, 24, element.tracking),
          lineHeight: clampNumber(next.lineHeight, 0.9, 2.4, element.lineHeight),
          shadow: clampNumber(next.shadow, 0, 100, element.shadow),
          borderWidth: clampNumber(next.borderWidth, 0, 8, element.borderWidth),
          radius: clampNumber(next.radius, 0, 50, element.radius),
          glow: clampNumber(next.glow, 0, 100, element.glow),
          barCount: Math.round(clampNumber(next.barCount, 4, 96, element.barCount)),
          samples: Math.round(clampNumber(next.samples, 8, 192, element.samples)),
          sensitivity: clampNumber(next.sensitivity, 0, 3, element.sensitivity),
          smoothing: clampNumber(next.smoothing, 0, 0.98, element.smoothing),
          thickness: clampNumber(next.thickness, 0.15, 1, element.thickness),
          motionAmount: clampNumber(next.motionAmount, 0, 100, element.motionAmount),
        }
      })
      if (!changed) return state
      return { config: withElements(state.config, elements) }
    }),

  removeElement: (id) =>
    set((state) => ({
      config: withElements(
        state.config,
        state.config.elements.filter((element) => element.id !== id),
      ),
      selectedElementId: state.selectedElementId === id ? null : state.selectedElementId,
    })),

  duplicateElement: (id) =>
    set((state) => {
      const source = state.config.elements.find((element) => element.id === id)
      if (!source) return state
      const copy: CompositionElement = {
        ...source,
        id: `el-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: `${source.name} 2`,
        x: Math.min(100, source.x + 4),
        y: Math.min(100, source.y + 4),
      }
      return {
        config: withElements(state.config, [...state.config.elements, copy]),
        selectedElementId: copy.id,
      }
    }),

  moveElementLayer: (id, direction) =>
    set((state) => {
      const elements = [...state.config.elements]
      const index = elements.findIndex((element) => element.id === id)
      const target = index + direction
      if (index < 0 || target < 0 || target >= elements.length) return state
      const [item] = elements.splice(index, 1)
      elements.splice(target, 0, item)
      return { config: withElements(state.config, elements) }
    }),

  replaceElements: (elements) => {
    const normalized = normalizeCompositionElements(elements)
    set((state) => ({
      config: withElements(state.config, normalized),
      selectedElementId: normalized[0]?.id ?? null,
    }))
  },

  clearElements: () => set((state) => ({
    config: withElements(state.config, []),
    selectedElementId: null,
  })),

  resetElement: (id) =>
    set((state) => {
      const ratio = state.config.aspectRatio === '9:16' ? 9 / 16 : state.config.aspectRatio === '1:1' ? 1 : 16 / 9
      const elements = state.config.elements.map((element) => {
        if (element.id !== id) return element
        const defaults = createCompositionElement(element.type, ratio)
        return {
          ...defaults,
          id: element.id,
          name: element.name,
          text: element.text,
          type: element.type,
        }
      })
      return { config: withElements(state.config, elements) }
    }),

  copyCompositionTo: (aspect) =>
    set((state) => {
      const map: Partial<Record<AspectRatioId, CompositionElement[]>> = {
        ...(state.config.elementsByAspect ?? {}),
        [state.config.aspectRatio]: state.config.elements,
        [aspect]: cloneElements(state.config.elements),
      }
      return { config: { ...state.config, elementsByAspect: map } }
    }),

  resetCompositionForAspect: () => set((state) => ({
    config: withElements(state.config, []),
    selectedElementId: null,
  })),

  selectElement: (selectedElementId) => set({ selectedElementId }),

  resetVisualToTemplateDefault: () => {
    const id = get().config.templateId
    const defaults = TEMPLATE_DEFAULT_VISUAL[id]
    if (defaults) set((state) => ({ config: { ...state.config, visual: { ...defaults } } }))
  },

  setStoryboardEnabled: (enabled) =>
    set((state) => ({
      config: { ...state.config, storyboard: { ...state.config.storyboard, enabled } },
    })),

  applyStoryboardPreset: (kind) =>
    set((state) => ({
      config: {
        ...state.config,
        storyboard: {
          ...state.config.storyboard,
          enabled: true,
          source: 'preset',
          scenes: createStoryboardPreset(kind, state.config.storyboard.hook, state.config.clipDuration),
        },
      },
    })),

  setAutoStoryboard: (analysis) =>
    set((state) => ({
      config: {
        ...state.config,
        storyboard: {
          ...state.config.storyboard,
          enabled: true,
          source: 'auto',
          scenes: buildAutoStoryboard(analysis, state.config.clipDuration, state.config.storyboard.hook),
        },
      },
    })),

  setHook: (patch) =>
    set((state) => {
      const storyboard = state.config.storyboard
      const nextType = patch.type ?? storyboard.hook.type
      const oldDefault = HOOK_PRESETS[storyboard.hook.type].text
      const text =
        patch.text ??
        (patch.type && (storyboard.hook.text.trim() === '' || storyboard.hook.text === oldDefault)
          ? HOOK_PRESETS[nextType].text
          : storyboard.hook.text)
      const hook = { ...storyboard.hook, ...patch, text }
      return {
        config: {
          ...state.config,
          storyboard: {
            ...storyboard,
            hook,
            source: 'manual',
            scenes: applyHookToScenes(storyboard.scenes, hook),
          },
        },
      }
    }),

  updateScene: (id, patch) =>
    set((state) => {
      const storyboard = state.config.storyboard
      const first = storyboard.scenes[0]
      const syncHookText =
        patch.text !== undefined && first?.id === id && first.role === 'hook'
          ? { ...storyboard.hook, text: patch.text }
          : storyboard.hook
      return {
        config: {
          ...state.config,
          storyboard: {
            ...storyboard,
            hook: syncHookText,
            source: 'manual',
            scenes: storyboard.scenes.map((scene) => {
              if (scene.id !== id) return scene
              const next = { ...scene, ...patch }
              if (patch.motion) next.keyframes = motionKeyframes(patch.motion)
              return next
            }),
          },
        },
      }
    }),

  setSceneDuration: (id, seconds) =>
    set((state) => ({
      config: {
        ...state.config,
        storyboard: {
          ...state.config.storyboard,
          source: 'manual',
          scenes: resizeScene(state.config.storyboard.scenes, id, seconds, state.config.clipDuration),
        },
      },
    })),

  addScene: (afterId) =>
    set((state) => {
      const scenes = state.config.storyboard.scenes
      const found = afterId ? scenes.findIndex((scene) => scene.id === afterId) : -1
      const index = found >= 0 ? found + 1 : scenes.length
      const base = scenes[Math.max(0, index - 1)]
      const scene: StoryboardScene = {
        id: makeSceneId(),
        role: 'development',
        start: 0,
        end: 2,
        layoutId: base?.layoutId ?? state.config.templateId,
        visualStyleId: base?.visualStyleId ?? 'album',
        transition: 'cut',
        motion: 'slow',
        text: '',
        showText: false,
        audioIntensity: 1,
        keyframes: motionKeyframes('slow'),
      }
      return {
        config: {
          ...state.config,
          storyboard: {
            ...state.config.storyboard,
            source: 'manual',
            scenes: insertSceneInList(scenes, index, scene, state.config.clipDuration),
          },
        },
      }
    }),

  duplicateScene: (id) =>
    set((state) => {
      const scenes = state.config.storyboard.scenes
      const index = scenes.findIndex((scene) => scene.id === id)
      if (index < 0) return state
      const original = scenes[index]
      const copy: StoryboardScene = {
        ...original,
        id: makeSceneId(),
        keyframes: original.keyframes.map((keyframe) => ({ ...keyframe })),
      }
      return {
        config: {
          ...state.config,
          storyboard: {
            ...state.config.storyboard,
            source: 'manual',
            scenes: insertSceneInList(scenes, index + 1, copy, state.config.clipDuration),
          },
        },
      }
    }),

  removeScene: (id) =>
    set((state) => ({
      config: {
        ...state.config,
        storyboard: {
          ...state.config.storyboard,
          source: 'manual',
          scenes: removeSceneFromList(state.config.storyboard.scenes, id, state.config.clipDuration),
        },
      },
    })),

  moveScene: (id, direction) =>
    set((state) => ({
      config: {
        ...state.config,
        storyboard: {
          ...state.config.storyboard,
          source: 'manual',
          scenes: moveSceneInList(state.config.storyboard.scenes, id, direction, state.config.clipDuration),
        },
      },
    })),

  setAudioMeta: (meta) => {
    const previous = get().audioMeta
    revoke(previous?.objectUrl)
    set((state) => {
      const config = state.config
      const duration = Number.isFinite(meta.duration) && meta.duration > 0 ? meta.duration : 0
      if (!duration) {
        return { audioMeta: meta, audioError: null, audioStatus: 'ready' }
      }
      // Áudio novo pode ser mais curto: o trecho antigo não pode continuar fora da faixa.
      // O slider aceita 0,5 s; o recorder bloqueia com getClipReadiness se < 5 s.
      const clipStart = config.productionMode === 'full' ? 0 : clamp(config.clipStart, 0, Math.max(0, duration - 0.5))
      const available = Math.max(
        0.5,
        Math.min(getMaxClipSeconds(config, duration), duration - clipStart),
      )
      const clipDuration = config.productionMode === 'full'
        ? duration
        : clamp(config.clipDuration, Math.min(0.5, available), available)
      return {
        audioMeta: meta,
        audioError: null,
        audioStatus: 'ready',
        config: fitStoryboard({ ...config, clipStart, clipDuration }),
      }
    })
  },

  setAudioStatus: (status, error = null) => set({ audioStatus: status, audioError: error ?? null }),

  clearAudio: () => {
    const previous = get().audioMeta
    revoke(previous?.objectUrl)
    const config = get().config
    set({
      audioMeta: null,
      audioStatus: 'idle',
      audioError: null,
      config: fitStoryboard({ ...config, clipStart: 0, clipDuration: DEFAULT_CLIP_SECONDS }),
    })
  },

  setCoverMeta: (meta) => {
    const previous = get().coverMeta
    revoke(previous?.objectUrl)
    set({ coverMeta: meta })
  },

  clearCover: () => {
    const previous = get().coverMeta
    revoke(previous?.objectUrl)
    set((state) => {
      const palette = state.config.palette.mode === 'auto' ? { ...DEFAULT_PALETTE } : state.config.palette
      return { coverMeta: null, coverPalette: null, config: { ...state.config, palette } }
    })
  },
}))

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

function clampNumber(value: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(value) ? Math.min(Math.max(value, min), max) : fallback
}

let sceneSeq = 0

function makeSceneId(): string {
  sceneSeq += 1
  return `scene-${Date.now().toString(36)}-${sceneSeq}`
}

/** Mantém as cenas cobrindo exatamente a duração atual do trecho. */
function fitStoryboard(config: ProjectConfig): ProjectConfig {
  const scenes = config.storyboard.scenes
  if (!scenes.length) return config
  const current = scenes[scenes.length - 1].end
  if (Math.abs(current - config.clipDuration) < 0.01) return config
  return {
    ...config,
    storyboard: {
      ...config.storyboard,
      scenes: scaleScenesToDuration(scenes, config.clipDuration),
    },
  }
}

function structuredCloneSafe<T>(value: T): T {
  return typeof structuredClone === 'function' ? structuredClone(value) : (JSON.parse(JSON.stringify(value)) as T)
}

/** Seletores de conveniência. */
export const selectConfig = (state: ProjectState): ProjectConfig => state.config
