import { useCallback, useEffect, useRef } from 'react'
import { getAudioEngine } from '../audio/AudioEngine'
import { useProjectStore } from '../project/project.store'
import { getClipEnd, getOutputDimensions } from '../project/project.types'
import { MIN_CLIP_SECONDS } from '../project/project.defaults'
import { StageRecorder } from '../recording/recorder'
import { buildBatchFileName } from './batch.utils'
import { beginVisualExport, endVisualExport, getVisualEngine } from '../visualizer/engine-registry'
import { buildExportManifest } from '../persistence/manifest.types'
import { saveExportManifest } from '../persistence/db'
import { useBatchStore } from './batch.store'
import { exportClipOffline, isOfflineExportSupported } from '../recording/offline-exporter'

/**
 * Exporta a fila do Batch Creator em sequência. Cada job usa o mesmo pipeline
 * do botão principal: MP4 offline via WebCodecs (rápido) e MediaRecorder
 * apenas como fallback. A configuração original volta ao fim.
 */
export function useBatchExport(canvasRef: React.RefObject<HTMLCanvasElement | null>): {
  startBatch: () => Promise<void>
  cancelBatch: () => Promise<void>
} {
  const recorderRef = useRef<StageRecorder | null>(null)
  const cancelledRef = useRef(false)
  const runningRef = useRef(false)

  const cancelBatch = useCallback(async (): Promise<void> => {
    cancelledRef.current = true
    getAudioEngine().pause()
    await recorderRef.current?.cancel()
    useBatchStore.getState().setRunning(false)
  }, [])

  const startBatch = useCallback(async (): Promise<void> => {
    const batch = useBatchStore.getState()
    const project = useProjectStore.getState()
    const canvas = canvasRef.current
    if (runningRef.current) return
    if (!batch.jobs.length) {
      batch.setError('Gere a fila antes de gravar o lote.')
      return
    }
    if (!canvas) {
      batch.setError('O Stage não está pronto. Recarregue a página.')
      return
    }
    const engine = getAudioEngine()
    const meta = engine.getMeta()
    if (!meta.duration || project.audioStatus === 'idle' || project.audioStatus === 'error') {
      batch.setError('Carregue um arquivo de áudio antes de gravar o lote.')
      return
    }

    runningRef.current = true
    cancelledRef.current = false
    batch.setRunning(true)
    batch.setError(null)
    const snapshot = project.config

    try {
      if (!isOfflineExportSupported()) await engine.ensureRunning()
      const jobs = useBatchStore.getState().jobs
      for (let index = 0; index < jobs.length; index += 1) {
        if (cancelledRef.current) break
        const job = jobs[index]
        const store = useBatchStore.getState()
        store.setActiveIndex(index)

        // Aplica a configuração do job (layout, recipe, plataforma) direto na
        // engine. Não usa requestAnimationFrame: com a aba em segundo plano o
        // rAF pausa e o lote ficaria preso em "Na fila".
        useProjectStore.getState().setConfig(job.config)
        const config = useProjectStore.getState().config
        getVisualEngine()?.applyProjectConfig(config, meta.duration)
        const clipEnd = getClipEnd(config, meta.duration)
        const seconds = clipEnd - config.clipStart
        if (seconds < MIN_CLIP_SECONDS) {
          store.patchJob(job.id, {
            status: 'error',
            error: `Trecho muito curto (${seconds.toFixed(1)}s). Mínimo de ${MIN_CLIP_SECONDS}s.`,
          })
          continue
        }

        const dims = getOutputDimensions(config.aspectRatio, config.quality)
        const videoBitsPerSecond = config.quality === 'full' ? 12_000_000 : 6_000_000
        store.patchJob(job.id, { status: 'recording', error: null })

        try {
          let result
          let realtime = false
          if (isOfflineExportSupported()) {
            const visual = getVisualEngine()
            const audioUrl = engine.getObjectUrl()
            if (!visual || !audioUrl) throw new Error('Stage ou áudio indisponível para exportar.')
            result = await exportClipOffline({
              engine: visual,
              audioUrl,
              config,
              clipStart: config.clipStart,
              clipDuration: seconds,
              width: dims.width,
              height: dims.height,
              videoBitsPerSecond,
              isCancelled: () => cancelledRef.current,
            })
          } else {
            realtime = true
            const audioTrack = engine.getRecordingTrack()
            if (!audioTrack) throw new Error('Track de áudio indisponível.')
            const recorder = new StageRecorder()
            recorderRef.current = recorder
            recorder.setCanvasSize(dims.width, dims.height)
            beginVisualExport()
            const started = recorder.start({
              canvas,
              fps: config.fps,
              audioTrack,
              videoBitsPerSecond,
            })
            if (!started.ok) throw new Error(started.error)
            await new Promise<void>((resolve) => {
              const timer = window.setTimeout(resolve, (seconds + 4) * 1000)
              getAudioEngine().playClip(config.clipStart, clipEnd, () => {
                window.clearTimeout(timer)
                resolve()
              })
            })
            getAudioEngine().pause()
            if (cancelledRef.current) {
              await recorder.cancel()
              throw new Error('Lote cancelado pelo usuário.')
            }
            result = await recorder.stop()
          }

          if (cancelledRef.current) {
            store.patchJob(job.id, { status: 'error', error: 'Lote cancelado pelo usuário.' })
            break
          }
          if (!result || result.blob.size === 0) {
            store.patchJob(job.id, { status: 'error', error: 'A exportação terminou sem conteúdo.' })
            continue
          }
          store.patchJob(job.id, { status: 'processing' })
          const fileName = buildBatchFileName({
            job,
            artistName: config.type.artistName,
            trackTitle: config.type.trackTitle,
            clipSeconds: seconds,
            extension: result.extension,
          })
          store.setResult(
            job.id,
            result.blob,
            {
              sizeBytes: result.blob.size,
              mimeType: result.mimeType,
              width: result.width,
              height: result.height,
              durationSeconds: result.durationSeconds,
            },
            fileName,
          )
          void saveExportManifest(
            buildExportManifest({
              config,
              fileName,
              mimeType: result.mimeType,
              sizeBytes: result.blob.size,
              width: result.width,
              height: result.height,
              durationSeconds: result.durationSeconds,
            }),
          ).catch(() => undefined)
          if (realtime) endVisualExport()
        } catch (error) {
          endVisualExport()
          store.patchJob(job.id, {
            status: 'error',
            error: error instanceof Error ? error.message : 'Falha ao exportar este job.',
          })
        } finally {
          recorderRef.current = null
        }
      }
    } catch (error) {
      useBatchStore
        .getState()
        .setError(error instanceof Error ? error.message : 'Falha ao iniciar o lote.')
    } finally {
      endVisualExport()
      // O projeto do usuário volta exatamente como estava antes do lote.
      useProjectStore.getState().setConfig(snapshot)
      useBatchStore.getState().setRunning(false)
      useBatchStore.getState().setActiveIndex(-1)
      runningRef.current = false
    }
  }, [canvasRef])

  useEffect(() => {
    const recorder = recorderRef
    return () => {
      if (recorder.current?.isActive) void recorder.current.cancel()
    }
  }, [])

  return { startBatch, cancelBatch }
}
