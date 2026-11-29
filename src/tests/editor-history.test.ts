import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useProjectStore } from '../features/project/project.store'
import { DEFAULT_PROJECT } from '../features/project/project.defaults'
import {
  getHistoryState,
  redoEdit,
  resetEditHistory,
  startEditHistory,
  undoEdit,
} from '../features/history/edit-history'

describe('edit history', () => {
  let stop: (() => void) | null = null

  beforeEach(() => {
    vi.useFakeTimers()
    useProjectStore.setState({
      config: structuredClone(DEFAULT_PROJECT),
      selectedElementId: null,
    })
    resetEditHistory()
    stop = startEditHistory()
  })

  afterEach(() => {
    stop?.()
    stop = null
    resetEditHistory()
    vi.runOnlyPendingTimers()
    vi.useRealTimers()
  })

  it('desfaz e refaz criação de elemento', () => {
    const store = useProjectStore.getState()
    store.addElement('text', { text: 'HISTORY' })
    vi.advanceTimersByTime(400)
    expect(getHistoryState().canUndo).toBe(true)

    expect(undoEdit()).toBe(true)
    expect(useProjectStore.getState().config.elements).toHaveLength(0)

    expect(redoEdit()).toBe(true)
    expect(useProjectStore.getState().config.elements).toHaveLength(1)
    expect(useProjectStore.getState().config.elements[0].text).toBe('HISTORY')
  })

  it('desfaz a troca de formato sem perder a composição original', () => {
    const store = useProjectStore.getState()
    store.addElement('text', { text: 'PORTRAIT', x: 30 })
    vi.advanceTimersByTime(400)
    store.setAspect('1:1')
    vi.advanceTimersByTime(400)
    expect(useProjectStore.getState().config.aspectRatio).toBe('1:1')

    expect(undoEdit()).toBe(true)
    const restored = useProjectStore.getState().config
    expect(restored.aspectRatio).toBe('9:16')
    expect(restored.elements).toHaveLength(1)
    expect(restored.elements[0].x).toBe(30)
    expect(restored.elementsByAspect?.['9:16']?.[0].x).toBe(30)

    expect(redoEdit()).toBe(true)
    expect(useProjectStore.getState().config.aspectRatio).toBe('1:1')
  })

  it('desfaz movimento e restaura o mapa de composições', () => {
    const store = useProjectStore.getState()
    store.addElement('shape', { x: 20 })
    vi.advanceTimersByTime(400)
    const id = useProjectStore.getState().config.elements[0].id
    store.updateElement(id, { x: 70 })
    vi.advanceTimersByTime(400)

    expect(undoEdit()).toBe(true)
    expect(useProjectStore.getState().config.elements[0].x).toBe(20)
    expect(useProjectStore.getState().config.elementsByAspect?.['9:16']?.[0].x).toBe(20)
    expect(redoEdit()).toBe(true)
    expect(useProjectStore.getState().config.elements[0].x).toBe(70)
  })
})
