import type { AspectRatioId, CompositionElement, ProjectConfig } from '../project/project.types'
import { ASPECT_RATIO_IDS } from '../project/project.types'
import { DEFAULT_PROJECT } from '../project/project.defaults'
import { normalizeCompositionElements } from '../composition/composition.defaults'

export const PROJECT_SCHEMA_VERSION = 1

export interface ProjectFile {
  schema: typeof PROJECT_SCHEMA_VERSION
  app: 'drazyx-visualizer-studio'
  name: string
  savedAt: string
  config: ProjectConfig
}

/** Serializa o projeto para JSON (sem mídia — Object URLs não sobrevivem ao reload). */
export function serializeProject(name: string, config: ProjectConfig, savedAt = new Date()): string {
  const payload: ProjectFile = {
    schema: PROJECT_SCHEMA_VERSION,
    app: 'drazyx-visualizer-studio',
    name: name.trim() || 'Projeto sem nome',
    savedAt: savedAt.toISOString(),
    config,
  }
  return JSON.stringify(payload, null, 2)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Lê um arquivo exportado. Aceita versões antigas preenchendo campos ausentes
 * com os defaults atuais; rejeita arquivos que não são deste app.
 */
export function mergeProjectConfig(config: Partial<ProjectConfig>): ProjectConfig {
  const aspectRatio = config.aspectRatio ?? DEFAULT_PROJECT.aspectRatio
  const elements = normalizeCompositionElements(Array.isArray(config.elements) ? config.elements : [])
  // Preserva composições independentes já salvas e garante que a proporção
  // ativa aponte para a lista ativa (projetos antigos só tinham `elements`).
  const map: Partial<Record<AspectRatioId, CompositionElement[]>> = {}
  for (const aspect of ASPECT_RATIO_IDS) {
    const list = config.elementsByAspect?.[aspect]
    if (Array.isArray(list)) map[aspect] = normalizeCompositionElements(list)
  }
  // Projetos antigos sem composição continuam com o mapa vazio (nenhum dado
  // fictício); o store garante o slot ativo ao carregar.
  if (elements.length > 0 || Object.keys(map).length > 0) map[aspectRatio] = elements
  return {
    ...DEFAULT_PROJECT,
    ...config,
    platform: config.platform ?? DEFAULT_PROJECT.platform,
    productionMode: config.productionMode ?? DEFAULT_PROJECT.productionMode,
    cameraPreset: config.cameraPreset ?? DEFAULT_PROJECT.cameraPreset,
    cameraIntensity: config.cameraIntensity ?? DEFAULT_PROJECT.cameraIntensity,
    palette: { ...DEFAULT_PROJECT.palette, ...config.palette },
    visual: { ...DEFAULT_PROJECT.visual, ...config.visual },
    type: { ...DEFAULT_PROJECT.type, ...config.type },
    elements,
    elementsByAspect: map,
    storyboard: {
      ...DEFAULT_PROJECT.storyboard,
      ...config.storyboard,
      hook: { ...DEFAULT_PROJECT.storyboard.hook, ...config.storyboard?.hook },
      scenes: config.storyboard?.scenes?.length ? config.storyboard.scenes : DEFAULT_PROJECT.storyboard.scenes,
    },
  }
}

export function parseProjectFile(text: string): { name: string; config: ProjectConfig } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('O arquivo não é um JSON válido.')
  }
  if (!isRecord(raw) || !isRecord(raw.config)) {
    throw new Error('Arquivo de projeto inválido: configuração ausente.')
  }
  if (raw.app !== undefined && raw.app !== 'drazyx-visualizer-studio') {
    throw new Error('Este arquivo não foi exportado pelo DRAZYX Visualizer Studio.')
  }
  const config = raw.config as Partial<ProjectConfig>
  if (!config.aspectRatio || !config.templateId || !config.type || !config.visual) {
    throw new Error('Arquivo de projeto incompleto: faltam campos obrigatórios.')
  }
  const merged = mergeProjectConfig(config)
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Projeto importado'
  return { name, config: merged }
}
