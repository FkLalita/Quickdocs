import { create } from 'zustand'
import { immer } from 'zustand/middleware/immer'
import { enableMapSet } from 'immer'

enableMapSet()
import { EditorState, SceneGraph, CursorPosition, TextSelection, Tool } from './types'
import { cloneSceneGraph } from './sceneGraph'
import { relayoutSingleParagraph } from './layoutEngine'

const MAX_HISTORY = 50

interface EditorStore extends EditorState {
  // Scene graph mutations
  setSceneGraph: (sg: SceneGraph, snapshot?: boolean) => void
  updateRawText: (paragraphId: string, text: string) => void

  // Cursor + selection
  setCursor: (c: CursorPosition | null) => void
  setSelection: (s: TextSelection | null) => void

  // Tool + view
  setTool: (t: Tool) => void
  setZoom: (z: number) => void
  setScrollY: (y: number) => void
  setSelectedIds: (ids: Set<string>) => void

  // Undo/redo
  undo: () => void
  redo: () => void

  // Import
  importSceneGraph: (sg: SceneGraph) => void
}

export const useEditorStore = create<EditorStore>()(
  immer((set, get) => ({
    sceneGraph: { pages: [], paragraphs: new Map(), images: new Map(), vectors: new Map(), pageOrder: new Map() },
    cursor: null,
    selection: null,
    activeTool: 'select',
    zoom: 1,
    scrollY: 0,
    selectedIds: new Set(),
    history: [],
    future: [],
    isDirty: false,

    importSceneGraph: (sg) => set(state => {
      state.sceneGraph = sg as any
      state.history = []
      state.future = []
      state.isDirty = false
    }),

    setSceneGraph: (sg, snapshot = true) => set(state => {
      if (snapshot) {
        const hist = [...state.history, cloneSceneGraph(state.sceneGraph as any)]
        state.history = hist.slice(-MAX_HISTORY) as any
        state.future = []
      }
      state.sceneGraph = sg as any
      state.isDirty = true
    }),

    updateRawText: (paragraphId, text) => {
      const { sceneGraph, setSceneGraph } = get()
      const para = (sceneGraph.paragraphs as Map<string, any>).get(paragraphId)
      if (!para) return

      // Clone and update
      const next = cloneSceneGraph(sceneGraph)
      const p = next.paragraphs.get(paragraphId)!
      p.rawText = text
      p.lines = []  // will be rebuilt by reflow

      // Relayout ONLY this paragraph, in place — never touch other lines/pages
      const relaidPara = relayoutSingleParagraph(next.paragraphs.get(paragraphId)!)
      next.paragraphs.set(paragraphId, relaidPara)
      setSceneGraph(next)
    },

    setCursor: (c) => set(s => { s.cursor = c as any }),
    setSelection: (sel) => set(s => { s.selection = sel as any }),
    setTool: (t) => set(s => { s.activeTool = t }),
    setZoom: (z) => set(s => { s.zoom = z }),
    setScrollY: (y) => set(s => { s.scrollY = y }),
    setSelectedIds: (ids) => set(s => { s.selectedIds = ids as any }),

    undo: () => set(state => {
      if (!state.history.length) return
      const prev = state.history[state.history.length - 1]
      state.future = [cloneSceneGraph(state.sceneGraph as any), ...state.future].slice(0, MAX_HISTORY) as any
      state.history = state.history.slice(0, -1)
      state.sceneGraph = prev as any
    }),

    redo: () => set(state => {
      if (!state.future.length) return
      const next = state.future[0]
      state.history = [...state.history, cloneSceneGraph(state.sceneGraph as any)].slice(-MAX_HISTORY) as any
      state.future = state.future.slice(1)
      state.sceneGraph = next as any
    }),
  }))
)
