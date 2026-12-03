import { useRecorderStore } from '../../features/recording/recording.store'
import type { RecorderStatus } from '../../features/recording/recording.store'
import { useProjectStore } from '../../features/project/project.store'
import { getClipReadiness } from '../../features/project/project.types'
import { MIN_CLIP_SECONDS } from '../../features/project/project.defaults'
import { formatTimePrecise } from '../../lib/format-time'
import { buildRecordingFileName } from '../../features/recording/file-name'
import { isOfflineExportSupported } from '../../features/recording/offline-exporter'
import { Button, Notice, Panel } from '../ui/ui'
import styles from './panels.module.css'

function bytesLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${Math.round(bytes / 1024)} KB`
}

const STATUS_COPY: Record<RecorderStatus, string | null> = {
  idle: null,
  preparing: 'Preparando gravação...',
  recording: 'Gravando o trecho selecionado...',
  processing: 'Finalizando o arquivo...',
  done: 'Gravação concluída.',
  error: null,
}

export function RecordPanel({
  onStart,
  onCancel,
}: {
  onStart: () => Promise<void>
  onCancel: () => Promise<void>
}): JSX.Element {
  const status = useRecorderStore((s) => s.status)
  const statusMessage = useRecorderStore((s) => s.statusMessage)
  const error = useRecorderStore((s) => s.error)
  const progress = useRecorderStore((s) => s.progress)
  const preview = useRecorderStore((s) => s.preview)
  const reset = useRecorderStore((s) => s.reset)
  const audioMeta = useProjectStore((s) => s.audioMeta)
  const config = useProjectStore((s) => s.config)
  const readiness = getClipReadiness(config, audioMeta?.duration ?? null, MIN_CLIP_SECONDS)
  const isFull = config.productionMode === 'full'
  const busy = status === 'preparing' || status === 'recording' || status === 'processing'
  const offline = isOfflineExportSupported()
  const outputName = buildRecordingFileName({
    artistName: config.type.artistName,
    trackTitle: config.type.trackTitle,
    clipSeconds: readiness.effective,
    extension: offline ? 'mp4' : 'webm',
  })

  return (
    <Panel title="Gravação" hint={offline ? 'Renderiza o Stage em MP4 fora do tempo real; não precisa manter a aba visível.' : 'Grava o Stage + áudio sincronizado. Mantenha esta aba visível.'}>
      <div className={styles.recordRow}>
        {busy ? (
          <Button variant="danger" onClick={() => void onCancel()}>
            Cancelar
          </Button>
        ) : (
          <Button
            variant="primary"
            onClick={() => void onStart()}
            disabled={!readiness.recordable}
          >
            {status === 'done' ? 'Gravar novamente' : isFull ? 'Gravar music video' : 'Gravar trecho'}
          </Button>
        )}
        <span className={styles.recHint}>
          {preview ? `${preview.extension.toUpperCase()} · ${bytesLabel(preview.sizeBytes)}` : 'Vídeo com áudio em um arquivo'}
        </span>
      </div>

      {statusMessage && STATUS_COPY[status] ? (
        <Notice tone="info">
          {isFull && status === 'recording' && !offline ? 'Gravando a faixa inteira...' : STATUS_COPY[status]}
          {progress != null ? ` ${Math.round(progress * 100)}%` : ''}
        </Notice>
      ) : null}
      {progress != null ? (
        <div className={styles.exportProgress} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <span style={{ width: `${Math.max(0, Math.min(100, progress * 100))}%` }} />
        </div>
      ) : null}

      {!busy && !preview ? (
        <div className={styles.exportReview}>
          <span className={styles.exportReviewTitle}>Revisar antes de exportar</span>
          <span><b>Faixa:</b> {config.type.trackTitle.trim() || 'Sem título'}</span>
          <span><b>Artista:</b> {config.type.artistName.trim() || 'Sem artista'}</span>
          <span><b>Álbum:</b> {config.type.albumTitle.trim() || '—'}</span>
          <span><b>Arquivo:</b> {outputName}</span>
          <span><b>Formato:</b> {offline ? 'MP4 · H.264 + AAC · duração no cabeçalho' : 'WebM · gravação em tempo real'}</span>
        </div>
      ) : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {!readiness.recordable && status === 'idle' && readiness.reason ? (
        <Notice tone="info">{readiness.reason}</Notice>
      ) : null}

      {preview ? (
        <div className={styles.previewBlock}>
          <video
            src={preview.url}
            controls
            playsInline
            className={styles.previewVideo}
            style={{ aspectRatio: `${preview.width} / ${preview.height}` }}
            onLoadedMetadata={(e) => {
              // WebM gerado por MediaRecorder não traz a duração no cabeçalho:
              // um seek para o fim força o navegador a calcular e libera o scrub.
              const video = e.currentTarget
              if (Number.isFinite(video.duration)) return
              const onTimeUpdate = (): void => {
                video.removeEventListener('timeupdate', onTimeUpdate)
                video.currentTime = 0
              }
              video.addEventListener('timeupdate', onTimeUpdate)
              video.currentTime = 1e101
            }}
          />
          {preview.warnings.map((warning) => (
            <Notice key={warning} tone="info">
              {warning}
            </Notice>
          ))}
          <div className={styles.previewMeta}>
            <span className={styles.fileName} title={preview.fileName}>
              {preview.fileName}
            </span>
            <span className={styles.fileInfo}>
              {preview.width}×{preview.height} · {formatTimePrecise(preview.durationSeconds)} · {bytesLabel(preview.sizeBytes)} · {preview.mimeType.includes('mp4') ? 'MP4' : 'WebM'}
            </span>
          </div>
          <div className={styles.previewActions}>
            <a href={preview.url} download={preview.fileName} className={styles.downloadLink}>
              <Button variant="primary">Baixar vídeo</Button>
            </a>
            <Button onClick={() => reset()}>Descartar</Button>
          </div>
        </div>
      ) : null}
    </Panel>
  )
}
