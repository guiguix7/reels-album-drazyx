import { useEffect, useRef, useState } from 'react'
import { useProjectStore } from '../../features/project/project.store'
import type {
  AspectRatioId,
  CompositionElement,
  CompositionElementType,
  CompositionFrequencyRange,
} from '../../features/project/project.types'
import { ELEMENT_TYPE_LABELS } from '../../features/composition/composition.defaults'
import {
  loadCompositionPresets,
  parseCompositionFile,
  removeCompositionPreset,
  saveCompositionPreset,
  serializeComposition,
} from '../../features/composition/composition.presets'
import type { CompositionPreset } from '../../features/composition/composition.presets'
import { Button, ColorField, Notice, NumberField, Panel, Select, Slider, TextInput, Toggle } from '../ui/ui'
import styles from './panels.module.css'

const TYPE_ORDER: CompositionElementType[] = [
  'text',
  'artwork',
  'shape',
  'waveform',
  'spectrum',
  'progress',
  'player',
]

const ASPECT_LABELS: Record<AspectRatioId, string> = {
  '9:16': '9:16 Reels',
  '1:1': '1:1 Feed',
  '16:9': '16:9 Wide',
}
const OTHER_ASPECTS: AspectRatioId[] = ['9:16', '1:1', '16:9']

const FONT_OPTIONS: Array<{ value: 'title' | 'ui' | 'serif' | 'mono'; label: string }> = [
  { value: 'title', label: 'Título / display' },
  { value: 'ui', label: 'Interface' },
  { value: 'serif', label: 'Serifada' },
  { value: 'mono', label: 'Monoespaçada' },
]

const WEIGHT_OPTIONS: Array<{ value: '400' | '500' | '600' | '700'; label: string }> = [
  { value: '400', label: 'Regular' },
  { value: '500', label: 'Médio' },
  { value: '600', label: 'Semibold' },
  { value: '700', label: 'Bold' },
]

const ALIGN_OPTIONS: Array<{ value: 'left' | 'center' | 'right'; label: string }> = [
  { value: 'left', label: 'Esquerda' },
  { value: 'center', label: 'Centro' },
  { value: 'right', label: 'Direita' },
]

const MOTION_OPTIONS: Array<{ value: 'none' | 'float' | 'pulse'; label: string }> = [
  { value: 'none', label: 'Estático' },
  { value: 'float', label: 'Flutuar' },
  { value: 'pulse', label: 'Pulsar com graves' },
]

const FIT_OPTIONS: Array<{ value: 'cover' | 'contain'; label: string }> = [
  { value: 'cover', label: 'Cobrir (recorta)' },
  { value: 'contain', label: 'Conter (inteira)' },
]

const FREQUENCY_OPTIONS: Array<{ value: CompositionFrequencyRange; label: string }> = [
  { value: 'full', label: 'Espectro completo' },
  { value: 'bass', label: 'Graves' },
  { value: 'mid', label: 'Médios' },
  { value: 'treble', label: 'Agudos' },
]

function downloadText(fileName: string, text: string): void {
  const blob = new Blob([text], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.click()
  URL.revokeObjectURL(url)
}

export function CompositionPanel(): JSX.Element {
  const elements = useProjectStore((s) => s.config.elements)
  const elementsByAspect = useProjectStore((s) => s.config.elementsByAspect)
  const aspect = useProjectStore((s) => s.config.aspectRatio)
  const type = useProjectStore((s) => s.config.type)
  const selectedId = useProjectStore((s) => s.selectedElementId)
  const addElement = useProjectStore((s) => s.addElement)
  const updateElement = useProjectStore((s) => s.updateElement)
  const removeElement = useProjectStore((s) => s.removeElement)
  const duplicateElement = useProjectStore((s) => s.duplicateElement)
  const moveElementLayer = useProjectStore((s) => s.moveElementLayer)
  const replaceElements = useProjectStore((s) => s.replaceElements)
  const clearElements = useProjectStore((s) => s.clearElements)
  const resetElement = useProjectStore((s) => s.resetElement)
  const copyCompositionTo = useProjectStore((s) => s.copyCompositionTo)
  const resetCompositionForAspect = useProjectStore((s) => s.resetCompositionForAspect)
  const selectElement = useProjectStore((s) => s.selectElement)

  const [presets, setPresets] = useState<CompositionPreset[]>([])
  const [presetName, setPresetName] = useState('Minha composição')
  const [presetId, setPresetId] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const importRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setPresets(loadCompositionPresets())
  }, [])

  const selected = elements.find((element) => element.id === selectedId) ?? null

  const savePreset = (): void => {
    const next = saveCompositionPreset(presetName, elements)
    setPresets(next)
    setPresetId(next[0]?.id ?? '')
    setMessage('Composição salva neste navegador.')
  }

  const applyPreset = (): void => {
    const preset = presets.find((entry) => entry.id === presetId)
    if (!preset) return
    replaceElements(structuredClone(preset.elements))
    setMessage(`Preset “${preset.name}” aplicado.`)
  }

  const deletePreset = (): void => {
    setPresets(removeCompositionPreset(presetId))
    setPresetId('')
    setMessage('Preset removido.')
  }

  const exportComposition = (): void => {
    downloadText('drazyx-composicao.json', serializeComposition(presetName, elements))
  }

  const importComposition = async (file: File | undefined): Promise<void> => {
    if (!file) return
    try {
      const parsed = parseCompositionFile(await file.text())
      replaceElements(parsed.elements)
      setPresetName(parsed.name)
      setMessage(`“${parsed.name}” importado.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível importar.')
    }
  }

  const patch = (next: Partial<CompositionElement>): void => {
    if (selected) updateElement(selected.id, next)
  }

  /** Redimensionar com proporção travada ajusta o outro eixo junto. */
  const patchSize = (next: Partial<CompositionElement>): void => {
    if (!selected) return
    let patchValue = next
    if (selected.lockAspect && selected.width > 0 && selected.height > 0) {
      const ratio = selected.height / selected.width
      if (next.width !== undefined && next.height === undefined) {
        patchValue = { ...next, height: Math.max(0.5, next.width * ratio) }
      } else if (next.height !== undefined && next.width === undefined) {
        patchValue = { ...next, width: Math.max(1, next.height / ratio) }
      }
    }
    updateElement(selected.id, patchValue)
  }

  const alignTo = (horizontal: 'left' | 'center' | 'right', vertical: 'top' | 'middle' | 'bottom'): void => {
    if (!selected) return
    const x =
      horizontal === 'left'
        ? selected.width / 2
        : horizontal === 'right'
          ? 100 - selected.width / 2
          : 50
    const y =
      vertical === 'top'
        ? selected.height / 2
        : vertical === 'bottom'
          ? 100 - selected.height / 2
          : 50
    patch({ x, y })
  }

  const copyTo = (target: AspectRatioId): void => {
    const targetCount = elementsByAspect?.[target]?.length ?? 0
    if (
      targetCount > 0 &&
      !window.confirm(`Substituir a composição de ${ASPECT_LABELS[target]} pela atual de ${ASPECT_LABELS[aspect]}?`)
    ) {
      return
    }
    copyCompositionTo(target)
    setMessage(`Composição copiada para ${ASPECT_LABELS[target]}. A original de ${ASPECT_LABELS[aspect]} foi preservada.`)
  }

  const resetFormat = (): void => {
    if (!elements.length) return
    if (!window.confirm(`Remover todos os elementos da composição de ${ASPECT_LABELS[aspect]}?`)) return
    resetCompositionForAspect()
    setMessage(`Composição de ${ASPECT_LABELS[aspect]} redefinida. As outras proporções não mudaram.`)
  }

  return (
    <Panel
      title="Elementos"
      hint="Cada elemento entra no vídeo gravado. Cada proporção guarda sua própria composição."
      actions={elements.length ? <Button onClick={() => clearElements()}>Limpar</Button> : undefined}
    >
      <div className={styles.compAddRow}>
        {TYPE_ORDER.map((elementType) => (
          <Button key={elementType} onClick={() => addElement(elementType)}>
            + {ELEMENT_TYPE_LABELS[elementType]}
          </Button>
        ))}
      </div>
      <div className={styles.compAddRow}>
        <span className={styles.rowLabel}>Do lançamento:</span>
        <Button onClick={() => addElement('text', { name: 'Artista', text: type.artistName, fontSize: 3.2, width: 52 })}>+ Artista</Button>
        <Button onClick={() => addElement('text', { name: 'Faixa', text: type.trackTitle, fontSize: 4.5, width: 68 })}>+ Faixa</Button>
        <Button onClick={() => addElement('text', { name: 'CTA', text: type.ctaText, fontSize: 3.2, width: 62, color: '#cf8aff' })}>+ CTA</Button>
      </div>

      <div className={styles.formatBar} aria-label="Composição por proporção">
        <p className={styles.panelNote}>
          Editando <strong>{ASPECT_LABELS[aspect]}</strong>. As outras proporções mantêm suas próprias posições e estilos.
        </p>
        <div className={styles.compAddRow}>
          <span className={styles.rowLabel}>Copiar para</span>
          {OTHER_ASPECTS.filter((entry) => entry !== aspect).map((entry) => (
            <Button key={entry} onClick={() => copyTo(entry)} disabled={!elements.length}>
              {ASPECT_LABELS[entry]}
            </Button>
          ))}
          <Button variant="danger" onClick={resetFormat} disabled={!elements.length}>
            Redefinir {ASPECT_LABELS[aspect]}
          </Button>
        </div>
      </div>

      {elements.length ? (
        <div className={styles.compLayerList} aria-label="Camadas (frente para trás)">
          {[...elements].reverse().map((element) => (
            <div key={element.id} className={`${styles.compLayerRow} ${selected?.id === element.id ? styles.compLayerRowActive : ''}`}>
              <button
                type="button"
                className={styles.compLayerName}
                onClick={() => selectElement(element.id)}
                aria-pressed={selected?.id === element.id}
              >
                {element.name}
                <span>{ELEMENT_TYPE_LABELS[element.type]}</span>
              </button>
              <button
                type="button"
                className={styles.compIconButton}
                aria-label={element.visible ? 'Ocultar camada' : 'Mostrar camada'}
                aria-pressed={!element.visible}
                onClick={() => updateElement(element.id, { visible: !element.visible })}
              >
                {element.visible ? '◉' : '○'}
              </button>
              <button
                type="button"
                className={styles.compIconButton}
                aria-label={element.locked ? 'Desbloquear camada' : 'Bloquear camada'}
                aria-pressed={element.locked}
                onClick={() => updateElement(element.id, { locked: !element.locked })}
              >
                {element.locked ? '■' : '□'}
              </button>
              <button type="button" className={styles.compIconButton} aria-label="Trazer para frente" onClick={() => moveElementLayer(element.id, 1)}>
                ↑
              </button>
              <button type="button" className={styles.compIconButton} aria-label="Enviar para trás" onClick={() => moveElementLayer(element.id, -1)}>
                ↓
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className={styles.panelNote}>
          Nenhum elemento nesta proporção. Adicione uma camada ou copie a composição de outro formato.
        </p>
      )}

      {selected ? (
        <div className={styles.compInspector}>
          <div className={styles.compInspectorHead}>
            <strong>{selected.name}</strong>
            <div className={styles.compInspectorActions}>
              <Button onClick={() => duplicateElement(selected.id)}>Duplicar</Button>
              <Button onClick={() => resetElement(selected.id)}>Restaurar</Button>
              <Button variant="danger" onClick={() => removeElement(selected.id)}>Remover</Button>
            </div>
          </div>

          <TextInput label="Nome da camada" value={selected.name} maxLength={32} onChange={(name) => patch({ name })} />

          <p className={styles.groupLabel}>Transformação</p>
          <div className={styles.transformGrid}>
            <NumberField label="X" value={selected.x} min={-100} max={200} step={0.5} suffix="%" onChange={(x) => patch({ x })} />
            <NumberField label="Y" value={selected.y} min={-100} max={200} step={0.5} suffix="%" onChange={(y) => patch({ y })} />
            <NumberField label="Largura" value={selected.width} min={1} max={220} step={0.5} suffix="%" onChange={(width) => patchSize({ width })} />
            <NumberField label="Altura" value={selected.height} min={0.5} max={220} step={0.5} suffix="%" onChange={(height) => patchSize({ height })} />
            <NumberField label="Rotação" value={selected.rotation} min={-180} max={180} step={1} suffix="°" onChange={(rotation) => patch({ rotation })} />
            <NumberField
              label="Opacidade"
              value={Math.round(selected.opacity * 100)}
              min={0}
              max={100}
              step={1}
              suffix="%"
              onChange={(opacity) => patch({ opacity: opacity / 100 })}
            />
          </div>
          <Toggle label="Travar proporção ao redimensionar" checked={selected.lockAspect} onChange={(lockAspect) => patch({ lockAspect })} />

          <p className={styles.groupLabel}>Alinhamento no palco</p>
          <div className={styles.alignRow} role="group" aria-label="Alinhamento do elemento">
            <Button onClick={() => alignTo('left', 'middle')}>Esquerda</Button>
            <Button onClick={() => alignTo('center', 'middle')}>Centro</Button>
            <Button onClick={() => alignTo('right', 'middle')}>Direita</Button>
            <Button onClick={() => alignTo('center', 'top')}>Topo</Button>
            <Button onClick={() => alignTo('center', 'bottom')}>Base</Button>
          </div>

          {selected.type === 'text' ? (
            <>
              <p className={styles.groupLabel}>Texto</p>
              <TextInput label="Conteúdo" value={selected.text} maxLength={120} onChange={(text) => patch({ text })} />
              <Select label="Fonte" value={selected.font} options={FONT_OPTIONS} onChange={(font) => patch({ font })} />
              <Select
                label="Peso"
                value={String(selected.weight) as '400' | '500' | '600' | '700'}
                options={WEIGHT_OPTIONS}
                onChange={(weight) => patch({ weight: Number(weight) })}
              />
              <Select label="Alinhamento do texto" value={selected.align} options={ALIGN_OPTIONS} onChange={(align) => patch({ align })} />
              <ColorField label="Cor" value={selected.color} onChange={(color) => patch({ color })} />
              <Slider label="Tamanho" min={1} max={30} step={0.5} value={selected.fontSize} onChange={(fontSize) => patch({ fontSize })} format={(v) => `${v.toFixed(1)}%`} />
              <Slider label="Tracking" min={-2} max={24} step={1} value={selected.tracking} onChange={(tracking) => patch({ tracking })} />
              <Slider label="Altura da linha" min={0.9} max={2.4} step={0.01} value={selected.lineHeight} onChange={(lineHeight) => patch({ lineHeight })} format={(v) => v.toFixed(2)} />
              <Slider label="Sombra" min={0} max={100} step={1} value={selected.shadow} onChange={(shadow) => patch({ shadow })} format={(v) => `${Math.round(v)}%`} />
              <Toggle label="Fundo do texto" checked={selected.background} onChange={(background) => patch({ background })} />
              {selected.background ? (
                <ColorField label="Cor do fundo" value={selected.backgroundColor} onChange={(backgroundColor) => patch({ backgroundColor })} />
              ) : null}
            </>
          ) : null}

          {selected.type === 'artwork' ? (
            <>
              <p className={styles.groupLabel}>Imagem</p>
              <Select label="Encaixe" value={selected.fit} options={FIT_OPTIONS} onChange={(fit) => patch({ fit })} />
              <ColorField label="Cor da borda" value={selected.borderColor} onChange={(borderColor) => patch({ borderColor })} />
              <Slider label="Espessura da borda" min={0} max={8} step={0.5} value={selected.borderWidth} onChange={(borderWidth) => patch({ borderWidth })} format={(v) => `${v.toFixed(1)}%`} />
              <Slider label="Glow" min={0} max={100} step={1} value={selected.glow} onChange={(glow) => patch({ glow })} format={(v) => `${Math.round(v)}%`} />
            </>
          ) : null}

          {selected.type === 'shape' ? (
            <>
              <p className={styles.groupLabel}>Forma</p>
              <ColorField label="Cor" value={selected.color} onChange={(color) => patch({ color })} />
              <Toggle label="Gradiente" checked={selected.gradient} onChange={(gradient) => patch({ gradient })} />
              {selected.gradient ? <ColorField label="Cor final" value={selected.color2} onChange={(color2) => patch({ color2 })} /> : null}
              <ColorField label="Cor da borda" value={selected.borderColor} onChange={(borderColor) => patch({ borderColor })} />
              <Slider label="Espessura da borda" min={0} max={8} step={0.5} value={selected.borderWidth} onChange={(borderWidth) => patch({ borderWidth })} format={(v) => `${v.toFixed(1)}%`} />
              <Slider label="Raio do canto" min={0} max={50} step={1} value={selected.radius} onChange={(radius) => patch({ radius })} format={(v) => `${Math.round(v)}%`} />
              <Slider label="Sombra" min={0} max={100} step={1} value={selected.shadow} onChange={(shadow) => patch({ shadow })} format={(v) => `${Math.round(v)}%`} />
            </>
          ) : null}

          {selected.type === 'spectrum' ? (
            <>
              <p className={styles.groupLabel}>Espectro 2D</p>
              <ColorField label="Cor" value={selected.color} onChange={(color) => patch({ color })} />
              <Toggle label="Gradiente" checked={selected.gradient} onChange={(gradient) => patch({ gradient })} />
              {selected.gradient ? <ColorField label="Cor final" value={selected.color2} onChange={(color2) => patch({ color2 })} /> : null}
              <Slider label="Barras" min={8} max={96} step={1} value={selected.barCount} onChange={(barCount) => patch({ barCount })} />
              <Slider label="Espessura" min={0.2} max={1} step={0.01} value={selected.thickness} onChange={(thickness) => patch({ thickness })} format={(v) => `${Math.round(v * 100)}%`} />
              <Slider label="Sensibilidade" min={0} max={3} step={0.05} value={selected.sensitivity} onChange={(sensitivity) => patch({ sensitivity })} format={(v) => `${v.toFixed(2)}×`} />
              <Slider label="Suavização" min={0} max={0.98} step={0.01} value={selected.smoothing} onChange={(smoothing) => patch({ smoothing })} format={(v) => `${Math.round(v * 100)}%`} />
              <Select label="Faixa" value={selected.frequencyRange} options={FREQUENCY_OPTIONS} onChange={(frequencyRange) => patch({ frequencyRange })} />
              <Slider label="Glow" min={0} max={100} step={1} value={selected.glow} onChange={(glow) => patch({ glow })} format={(v) => `${Math.round(v)}%`} />
            </>
          ) : null}

          {selected.type === 'waveform' ? (
            <>
              <p className={styles.groupLabel}>Waveform</p>
              <ColorField label="Cor" value={selected.color} onChange={(color) => patch({ color })} />
              <Slider label="Amostras" min={8} max={192} step={1} value={selected.samples} onChange={(samples) => patch({ samples })} />
              <Slider label="Amplitude" min={0} max={3} step={0.05} value={selected.sensitivity} onChange={(sensitivity) => patch({ sensitivity })} format={(v) => `${v.toFixed(2)}×`} />
              <Slider label="Suavização" min={0} max={0.98} step={0.01} value={selected.smoothing} onChange={(smoothing) => patch({ smoothing })} format={(v) => `${Math.round(v * 100)}%`} />
            </>
          ) : null}

          {selected.type === 'progress' ? (
            <>
              <p className={styles.groupLabel}>Progresso</p>
              <ColorField label="Cor do preenchimento" value={selected.color} onChange={(color) => patch({ color })} />
              <ColorField label="Cor da trilha" value={selected.color2} onChange={(color2) => patch({ color2 })} />
            </>
          ) : null}

          {selected.type === 'player' ? (
            <>
              <p className={styles.groupLabel}>Player</p>
              <TextInput label="Faixa no player" value={selected.text} maxLength={90} onChange={(text) => patch({ text })} />
              <ColorField label="Cor do progresso" value={selected.color} onChange={(color) => patch({ color })} />
              <ColorField label="Cor do painel" value={selected.color2} onChange={(color2) => patch({ color2 })} />
              <ColorField label="Cor do botão" value={selected.playerButtonColor} onChange={(playerButtonColor) => patch({ playerButtonColor })} />
              <Slider label="Tamanho do título" min={1} max={12} step={0.5} value={selected.fontSize} onChange={(fontSize) => patch({ fontSize })} format={(v) => `${v.toFixed(1)}%`} />
              <Slider label="Tamanho da capa" min={20} max={94} step={1} value={selected.playerCoverScale} onChange={(playerCoverScale) => patch({ playerCoverScale })} format={(v) => `${Math.round(v)}%`} />
              <Slider label="Tamanho do botão" min={12} max={45} step={1} value={selected.playerButtonScale} onChange={(playerButtonScale) => patch({ playerButtonScale })} format={(v) => `${Math.round(v)}%`} />
              <Toggle label="Mostrar capa" checked={selected.playerShowCover} onChange={(playerShowCover) => patch({ playerShowCover })} />
              <Toggle label="Mostrar botão play/pause" checked={selected.playerShowButton} onChange={(playerShowButton) => patch({ playerShowButton })} />
              <Toggle label="Mostrar tempo" checked={selected.playerShowTime} onChange={(playerShowTime) => patch({ playerShowTime })} />
            </>
          ) : null}

          <p className={styles.groupLabel}>Movimento</p>
          <Select label="Animação" value={selected.motion} options={MOTION_OPTIONS} onChange={(motion) => patch({ motion })} />
          <Slider label="Intensidade do movimento" min={0} max={100} step={1} value={selected.motionAmount} onChange={(motionAmount) => patch({ motionAmount })} format={(v) => `${Math.round(v)}%`} />
          <Toggle label="Reagir aos graves" checked={selected.reactive} onChange={(reactive) => patch({ reactive })} />
          <Toggle label="Camada visível" checked={selected.visible} onChange={(visible) => patch({ visible })} />
          <Toggle label="Bloquear no Stage" checked={selected.locked} onChange={(locked) => patch({ locked })} />
        </div>
      ) : null}

      <details className={styles.compPresets}>
        <summary>Presets de composição</summary>
        <p className={styles.panelNote}>Salve a composição atual neste navegador e reutilize em outro lançamento.</p>
        <TextInput label="Nome" value={presetName} maxLength={32} onChange={setPresetName} />
        <div className={styles.compPresetRow}>
          <Button onClick={savePreset} disabled={!elements.length}>Salvar atual</Button>
          <Button onClick={exportComposition} disabled={!elements.length}>Exportar JSON</Button>
          <Button onClick={() => importRef.current?.click()}>Importar JSON</Button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className={styles.hiddenInput}
            aria-label="Importar composição JSON"
            onChange={(event) => void importComposition(event.target.files?.[0])}
          />
        </div>
        {presets.length ? (
          <div className={styles.compPresetRow}>
            <label className={styles.sbField}>
              <span>Preset salvo</span>
              <select className={styles.sbSelect} value={presetId} onChange={(event) => setPresetId(event.target.value)}>
                <option value="">Selecione…</option>
                {presets.map((preset) => (
                  <option key={preset.id} value={preset.id}>{preset.name}</option>
                ))}
              </select>
            </label>
            <Button onClick={applyPreset} disabled={!presetId}>Aplicar</Button>
            <Button variant="danger" onClick={deletePreset} disabled={!presetId}>Excluir</Button>
          </div>
        ) : null}
      </details>

      {message ? <Notice tone="info">{message}</Notice> : null}
    </Panel>
  )
}
