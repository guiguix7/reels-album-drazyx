import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
  Quality,
} from 'mediabunny'
import type { ProjectConfig } from '../project/project.types'
import type { VisualEngine } from '../visualizer/VisualEngine'
import type { RecorderResult } from './recorder'
import { loadClipAudio, OfflineAudioFrames } from './offline-audio'

export interface OfflineExportOptions {
  engine: VisualEngine
  audioUrl: string
  config: ProjectConfig
  clipStart: number
  clipDuration: number
  width: number
  height: number
  videoBitsPerSecond: number
  onProgress?: (fraction: number) => void
  isCancelled?: () => boolean
}

export interface OfflineExportMetadata {
  title: string
  artist: string
  album: string
  comment: string
}

/** Metadados gravados no MP4: TikTok/YouTube mostram isso ao revisar o arquivo. */
export function buildExportMetadata(config: ProjectConfig): OfflineExportMetadata {
  const title = config.type.trackTitle.trim() || 'Visualizer'
  const artist = config.type.artistName.trim() || 'Drazyx'
  return {
    title,
    artist,
    album: config.type.albumTitle.trim(),
    comment: config.type.ctaText.trim(),
  }
}

/** WebCodecs + H.264/AAC são necessários para o caminho offline em MP4. */
export function isOfflineExportSupported(): boolean {
  return (
    typeof VideoEncoder !== 'undefined' &&
    typeof AudioEncoder !== 'undefined' &&
    typeof VideoFrame !== 'undefined' &&
    typeof AudioData !== 'undefined'
  )
}

/**
 * Renderiza o trecho fora do tempo real: cada frame é desenhado em um instante
 * fixo, codificado em H.264 e multilpexado em MP4 com duração e metadados.
 * Não há MediaRecorder, captura de stream nem dependência de aba visível.
 */
export async function exportClipOffline(options: OfflineExportOptions): Promise<RecorderResult> {
  if (!isOfflineExportSupported()) {
    throw new Error('Este navegador não suporta WebCodecs para exportação offline. Use Chrome ou Edge atualizados.')
  }
  const { engine, config, clipStart, clipDuration, width, height, videoBitsPerSecond } = options
  const fps = Math.max(1, Math.round(config.fps))
  const metadata = buildExportMetadata(config)

  const target = new BufferTarget()
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target })
  const videoSource = new CanvasSource(engine.canvas, {
    codec: 'avc',
    quality: new Quality({ bitrate: videoBitsPerSecond }),
    keyFrameInterval: 2,
    // Export não é streaming: preferir o encoder de hardware evita gastar CPU
    // em faixas longas. O fallback de software continua disponível no Chrome.
    hardwareAcceleration: 'prefer-hardware',
    // Codificação em tempo real usa o preset rápido do encoder; para um
    // arquivo de 8 min isso encurta bastante a fila de frames.
    latencyMode: 'realtime',
  })
  const audioSource = new AudioBufferSource({
    codec: 'aac',
    quality: new Quality({ bitrate: 192_000 }),
  })
  output.addVideoTrack(videoSource, { frameRate: fps })
  output.addAudioTrack(audioSource)
  output.setMetadataTags({
    title: metadata.title,
    artist: metadata.artist,
    ...(metadata.album ? { album: metadata.album } : {}),
    ...(metadata.comment ? { comment: metadata.comment } : {}),
    creationTime: new Date(),
  })

  engine.beginOfflineExport()
  let finalized = false
  try {
    const clipAudio = await loadClipAudio(options.audioUrl, clipStart, clipDuration)
    // O primeiro frame não pode sair com capa padrão ou fonte fallback: espera
    // a textura e as fontes antes de começar a codificar.
    await engine.whenAssetsReady()
    if (typeof document !== 'undefined' && document.fonts) await document.fonts.ready
    await output.start()

    // Áudio é menor que o vídeo: entra primeiro para o muxer não segurar todos
    // os frames de vídeo em memória até o fim.
    await audioSource.add(clipAudio.buffer)
    audioSource.close()

    const frames = new OfflineAudioFrames(clipAudio.channels, clipAudio.sampleRate, clipAudio.duration, clipStart)
    const totalFrames = Math.max(1, Math.round(clipAudio.duration * fps))
    const frameDuration = 1 / fps
    const perf = { renderMs: 0, encodeMs: 0, frames: 0 }
    // Pipeline curto: o encoder de hardware trabalha enquanto o próximo frame
    // é desenhado. Sem isso, cada `await` serializa render + encode.
    const pending: Array<Promise<void>> = []
    const maxInFlight = 4

    for (let index = 0; index < totalFrames; index += 1) {
      if (options.isCancelled?.()) throw new Error('Exportação cancelada.')
      const time = index / fps
      const audioFrame = frames.frameAt(time)
      const renderStart = performance.now()
      engine.renderExportFrame(audioFrame, frameDuration)
      perf.renderMs += performance.now() - renderStart
      const encode = videoSource.add(time, frameDuration, { keyFrame: index % (fps * 2) === 0 })
      // Evita "unhandled rejection" quando o erro só é lido no await do lote.
      encode.catch(() => undefined)
      pending.push(encode)
      perf.frames += 1
      if (pending.length >= maxInFlight) {
        const encodeStart = performance.now()
        await pending.shift()
        perf.encodeMs += performance.now() - encodeStart
      }
      if (index % 4 === 0 || index === totalFrames - 1) {
        options.onProgress?.((index + 1) / totalFrames)
      }
    }
    while (pending.length) {
      const encodeStart = performance.now()
      await pending.shift()
      perf.encodeMs += performance.now() - encodeStart
    }
    if (import.meta.env.DEV) {
      ;(window as unknown as { __exportPerf?: typeof perf }).__exportPerf = perf
    }

    videoSource.close()
    await output.finalize()
    finalized = true

    const buffer = target.buffer
    if (!buffer || buffer.byteLength === 0) {
      throw new Error('A exportação terminou sem conteúdo.')
    }
    const blob = new Blob([buffer], { type: 'video/mp4' })
    return {
      blob,
      mimeType: 'video/mp4',
      extension: 'mp4',
      durationSeconds: clipAudio.duration,
      width,
      height,
    }
  } finally {
    if (!finalized) {
      await output.cancel().catch(() => undefined)
    }
    engine.endOfflineExport()
  }
}
