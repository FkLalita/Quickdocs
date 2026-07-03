// ── Primitives ────────────────────────────────────────────────────────────────

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Color {
  r: number  // 0-1
  g: number
  b: number
  a: number
}

export interface Transform {
  a: number; b: number; c: number
  d: number; e: number; f: number
}

// ── Font ─────────────────────────────────────────────────────────────────────

export interface FontDescriptor {
  family: string        // "Helvetica", "Times New Roman"
  weight: number        // 400, 700
  italic: boolean
  embedded: ArrayBuffer | null  // raw font bytes if embedded in PDF
  fallback: string        // CSS fallback stack
}

// ── Text model ────────────────────────────────────────────────────────────────

export type WritingDirection = 'ltr' | 'rtl'
export type ScriptType = 'latin' | 'arabic' | 'hebrew' | 'cjk' | 'other'

export interface TextSpan {
  id: string
  text: string
  font: FontDescriptor
  fontSize: number
  color: Color
  direction: WritingDirection
  script: ScriptType
  // Computed by layout engine — do not set manually
  glyphs?: GlyphInfo[]
}

export interface GlyphInfo {
  codepoint: number
  advance: number    // in font units, scaled to fontSize
  x: number    // relative to span origin
  y: number
}

export interface TextLine {
  id: string
  spans: TextSpan[]
  bbox: Rect         // computed by layout
  baseline: number      // y offset from line top
  lineGap: number
}

export interface Paragraph {
  id: string
  lines: TextLine[]
  bbox: Rect          // updated after reflow
  pageIndex: number        // can change during reflow
  spacing: {
    before: number
    after: number
    line: number   // multiplier e.g. 1.2
  }
  alignment: 'left' | 'center' | 'right' | 'justify'
  indent: number
  // Raw text for fast editing — spans are rebuilt on reflow
  rawText: string
  // Original text at import time, never mutated — used to diff for export
  origRawText: string
  // Fallback style used before first layout pass populates lines/spans
  defaultFont: FontDescriptor
  defaultFontSize: number
  defaultColor: Color
}

// ── Image ─────────────────────────────────────────────────────────────────────

export interface ImageObject {
  id: string
  pageIndex: number
  bbox: Rect
  src: string    // data URL or object URL
  originalW: number
  originalH: number
  rotation: number
  opacity: number
}

// ── Vector ────────────────────────────────────────────────────────────────────

export interface VectorObject {
  id: string
  pageIndex: number
  path: string    // SVG path d attribute
  stroke: Color | null
  fill: Color | null
  strokeWidth: number
  bbox: Rect
  transform: Transform
}

// ── Page ──────────────────────────────────────────────────────────────────────

export interface PageDescriptor {
  index: number
  width: number   // in PDF points
  height: number
  rotation: number
  mediaBox: Rect
}

// ── Scene Graph ───────────────────────────────────────────────────────────────

export type SceneObject = Paragraph | ImageObject | VectorObject

export interface SceneGraph {
  pages: PageDescriptor[]
  paragraphs: Map<string, Paragraph>
  images: Map<string, ImageObject>
  vectors: Map<string, VectorObject>
  // Reading order per page: object ids in order
  pageOrder: Map<number, string[]>
}

// ── Editor State ──────────────────────────────────────────────────────────────

export interface CursorPosition {
  paragraphId: string
  spanIndex: number
  charIndex: number    // within span
  x: number    // absolute canvas x
  y: number    // absolute canvas y
  height: number    // cursor height in px
}

export interface TextSelection {
  start: CursorPosition
  end: CursorPosition
}

export type Tool = 'select' | 'text' | 'pan' | 'zoom'

export interface EditorState {
  sceneGraph: SceneGraph
  cursor: CursorPosition | null
  selection: TextSelection | null
  activeTool: Tool
  zoom: number
  scrollY: number
  selectedIds: Set<string>
  // Undo/redo
  history: SceneGraph[]    // past states
  future: SceneGraph[]    // redo stack
  isDirty: boolean
}
