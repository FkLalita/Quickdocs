import { v4 as uuid } from 'uuid'

import {
  SceneGraph, Paragraph, ImageObject, VectorObject,
  PageDescriptor, TextSpan, TextLine, FontDescriptor,
  Color, Rect
} from './types'

export function createEmptySceneGraph(): SceneGraph {
  return {
    pages: [],
    paragraphs: new Map(),
    images: new Map(),
    vectors: new Map(),
    pageOrder: new Map(),
  }
}

// Deep clone for immutable snapshots (undo/redo)
export function cloneSceneGraph(sg: SceneGraph): SceneGraph {
  return {
    pages: [...sg.pages],
    paragraphs: new Map(
      Array.from(sg.paragraphs.entries()).map(([k, p]) => [k, cloneParagraph(p)])
    ),
    images: new Map(sg.images),
    vectors: new Map(sg.vectors),
    pageOrder: new Map(
      Array.from(sg.pageOrder.entries()).map(([k, v]) => [k, [...v]])
    ),
  }
}

function cloneParagraph(p: Paragraph): Paragraph {
  return {
    ...p,
    lines: p.lines.map(l => ({
      ...l,
      spans: l.spans.map(s => ({ ...s, glyphs: s.glyphs ? [...s.glyphs] : undefined }))
    })),
    bbox: { ...p.bbox },
    spacing: { ...p.spacing },
  }
}

// ── Mutations (always return new SceneGraph) ──────────────────────────────────

export function updateParagraph(
  sg: SceneGraph,
  paragraphId: string,
  updater: (p: Paragraph) => Paragraph
): SceneGraph {
  const existing = sg.paragraphs.get(paragraphId)
  if (!existing) return sg
  const next = cloneSceneGraph(sg)
  next.paragraphs.set(paragraphId, updater(cloneParagraph(existing)))
  return next
}

export function insertParagraph(
  sg: SceneGraph,
  paragraph: Paragraph,
  afterId?: string
): SceneGraph {
  const next = cloneSceneGraph(sg)
  next.paragraphs.set(paragraph.id, paragraph)
  const order = next.pageOrder.get(paragraph.pageIndex) || []
  if (afterId) {
    const idx = order.indexOf(afterId)
    order.splice(idx + 1, 0, paragraph.id)
  } else {
    order.push(paragraph.id)
  }
  next.pageOrder.set(paragraph.pageIndex, order)
  return next
}

export function deleteParagraph(sg: SceneGraph, paragraphId: string): SceneGraph {
  const p = sg.paragraphs.get(paragraphId)
  if (!p) return sg
  const next = cloneSceneGraph(sg)
  next.paragraphs.delete(paragraphId)
  const order = next.pageOrder.get(p.pageIndex) || []
  next.pageOrder.set(p.pageIndex, order.filter(id => id !== paragraphId))
  return next
}

export function updateImageBbox(
  sg: SceneGraph,
  imageId: string,
  bbox: Rect
): SceneGraph {
  const next = cloneSceneGraph(sg)
  const img = next.images.get(imageId)
  if (img) next.images.set(imageId, { ...img, bbox })
  return next
}

// ── Helpers ───────────────────────────────────────────────────────────────────

export function makeParagraph(
  pageIndex: number,
  text: string,
  bbox: Rect,
  font: FontDescriptor,
  fontSize: number,
  color: Color = { r: 0, g: 0, b: 0, a: 1 }
): Paragraph {
  const spanId = uuid()
  const lineId = uuid()
  const span: TextSpan = {
    id: spanId,
    text,
    font,
    fontSize,
    color,
    direction: detectDirection(text),
    script: detectScript(text),
    glyphs: [],
  }
  return {
    id: uuid(),
    // Populate lines directly from geometry PDF.js already extracted —
    // this matches the ORIGINAL pdf. No rewrap needed at import time.
    lines: [{
      id: lineId,
      baseline: bbox.y + bbox.h * 0.8,
      lineGap: bbox.h * 0.2,
      bbox: { x: bbox.x, y: bbox.y, w: bbox.w, h: bbox.h },
      spans: [span],
    }],
    bbox,
    pageIndex,
    rawText: text,
    origRawText: text,
    spacing: { before: 0, after: fontSize * 0.2, line: 1.2 },
    alignment: 'left',
    indent: 0,
    defaultFont: font,
    defaultFontSize: fontSize,
    defaultColor: color,
  }
}

function detectDirection(text: string): 'ltr' | 'rtl' {
  const rtlChars = /[\u0591-\u07FF\uFB1D-\uFDFD\uFE70-\uFEFC]/
  return rtlChars.test(text) ? 'rtl' : 'ltr'
}

function detectScript(text: string): 'latin' | 'arabic' | 'hebrew' | 'cjk' | 'other' {
  if (/[\u4E00-\u9FFF\u3040-\u309F\u30A0-\u30FF]/.test(text)) return 'cjk'
  if (/[\u0600-\u06FF]/.test(text)) return 'arabic'
  if (/[\u0590-\u05FF]/.test(text)) return 'hebrew'
  if (/[a-zA-Z]/.test(text)) return 'latin'
  return 'other'
}
