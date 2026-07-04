import { v4 as uuid } from 'uuid'
import {
  SceneGraph, Paragraph, TextLine, TextSpan,
  GlyphInfo, Rect, PageDescriptor
} from './types'

// ── Font metrics (browser canvas-based, no HarfBuzz dep needed for Latin) ────

const metricsCache = new Map<string, TextMetrics & { lineHeight: number }>()

function getCtx(): CanvasRenderingContext2D {
  if (!(window as any).__layoutCtx) {
    const canvas = document.createElement('canvas')
      ; (window as any).__layoutCtx = canvas.getContext('2d')!
  }
  return (window as any).__layoutCtx
}

function measureText(text: string, font: string, size: number): number {
  const ctx = getCtx()
  ctx.font = `${size}px ${font}`
  return ctx.measureText(text).width
}

function measureChar(char: string, font: string, size: number): number {
  return measureText(char, font, size)
}

// ── Word breaking ─────────────────────────────────────────────────────────────

function getBreakOpportunities(text: string, script: string): number[] {
  const ops: number[] = []
  if (script === 'cjk') {
    // CJK: break after every character
    for (let i = 0; i < text.length; i++) ops.push(i + 1)
    return ops
  }
  // Latin + others: break on spaces and hyphens
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === ' ' || ch === '\t' || ch === '-' || ch === '\u200B') {
      ops.push(i + 1)
    }
  }
  ops.push(text.length)
  return ops
}

// ── Core line-breaking algorithm ──────────────────────────────────────────────
// Greedy first-fit algorithm (Knuth-Plass is a future optimization)

interface BreakResult {
  lines: Array<{ text: string; width: number }>
}

function breakTextIntoLines(
  text: string,
  fontFamily: string,
  fontSize: number,
  script: string,
  maxWidth: number
): BreakResult {
  const words = script === 'cjk'
    ? text.split('').map(c => ({ text: c, breakAfter: true }))
    : splitIntoTokens(text)

  const lines: Array<{ text: string; width: number }> = []
  let currentLine = ''
  let currentWidth = 0

  for (const token of words) {
    const tokenWidth = measureText(token.text, fontFamily, fontSize)

    if (currentWidth + tokenWidth > maxWidth && currentLine !== '') {
      lines.push({ text: currentLine.trimEnd(), width: currentWidth })
      currentLine = token.text.trimStart()
      currentWidth = measureText(currentLine, fontFamily, fontSize)
    } else {
      currentLine += token.text
      currentWidth += tokenWidth
    }
  }

  if (currentLine.trim() !== '') {
    lines.push({ text: currentLine.trimEnd(), width: currentWidth })
  }

  return { lines }
}

function splitIntoTokens(text: string): Array<{ text: string }> {
  // Split preserving spaces as part of the token they follow
  const tokens: Array<{ text: string }> = []
  let current = ''
  for (const ch of text) {
    if (ch === ' ' || ch === '\n' || ch === '\t') {
      if (current) {
        tokens.push({ text: current + ch })
        current = ''
      } else {
        tokens.push({ text: ch })
      }
    } else {
      current += ch
    }
  }
  if (current) tokens.push({ text: current })
  return tokens
}

// ── Main layout function ──────────────────────────────────────────────────────

export interface LayoutResult {
  paragraph: Paragraph
  overflowText: string | null   // text that didn't fit on this page
  nextPageY: number             // where next element should start on next page
}

export function layoutParagraph(
  paragraph: Paragraph,
  page: PageDescriptor,
  startY: number,
  availableWidth: number,
  marginLeft: number
): LayoutResult {
  const para = { ...paragraph }
  const font = getFirstFont(para)
  const fontSize = getFirstFontSize(para)
  const family = font?.family || 'Arial'
  const lineH = fontSize * para.spacing.line
  const maxW = availableWidth - para.indent

  // Apply paragraph-before spacing
  let y = startY + para.spacing.before

  const { lines: rawLines } = breakTextIntoLines(
    para.rawText,
    family,
    fontSize,
    detectScriptFromText(para.rawText),
    maxW
  )

  const builtLines: TextLine[] = []
  const overflowAt: number = page.height - 36  // 36pt bottom margin
  const textLines: string[] = []

  for (const raw of rawLines) {
    if (y + lineH > overflowAt) {
      // This line overflows — collect remaining text
      const remainingIdx = rawLines.indexOf(raw)
      const overflowText = rawLines.slice(remainingIdx).map(l => l.text).join(' ')
      para.lines = builtLines
      para.bbox = computeParaBbox(builtLines, marginLeft, startY)

      return {
        paragraph: para,
        overflowText,
        nextPageY: y,
      }
    }

    const lineId = uuid()
    const spanId = uuid()
    const xOffset = para.alignment === 'center'
      ? (availableWidth - raw.width) / 2
      : para.alignment === 'right'
        ? availableWidth - raw.width
        : para.indent

    const line: TextLine = {
      id: lineId,
      baseline: y + lineH * 0.8,
      lineGap: lineH * 0.2,
      bbox: { x: marginLeft + xOffset, y, w: raw.width, h: lineH },
      spans: [{
        id: spanId,
        text: raw.text,
        font: font!,
        fontSize,
        color: getFirstColor(para),
        direction: para.rawText.match(/[\u0591-\u07FF]/) ? 'rtl' : 'ltr',
        script: detectScriptFromText(raw.text) as any,
        glyphs: computeGlyphs(raw.text, family, fontSize),
      }],
    }

    builtLines.push(line)
    y += lineH
  }

  // After-paragraph spacing
  y += para.spacing.after

  para.lines = builtLines
  para.bbox = computeParaBbox(builtLines, marginLeft, startY)

  return {
    paragraph: para,
    overflowText: null,
    nextPageY: y,
  }
}

function computeGlyphs(text: string, family: string, fontSize: number): GlyphInfo[] {
  // Browser-based glyph advance approximation
  // In production, swap with HarfBuzz WASM for correct shaping
  const glyphs: GlyphInfo[] = []
  let x = 0
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    const advance = measureChar(ch, family, fontSize)
    glyphs.push({ codepoint: ch.charCodeAt(0), advance, x, y: 0 })
    x += advance
  }
  return glyphs
}

function computeParaBbox(lines: TextLine[], marginLeft: number, startY: number): Rect {
  if (!lines.length) return { x: marginLeft, y: startY, w: 0, h: 0 }
  const minX = Math.min(...lines.map(l => l.bbox.x))
  const maxX = Math.max(...lines.map(l => l.bbox.x + l.bbox.w))
  const minY = lines[0].bbox.y
  const maxY = lines[lines.length - 1].bbox.y + lines[lines.length - 1].bbox.h
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
}

// ── Single-paragraph relayout ─────────────────────────────────────────────────
// Re-wraps ONLY this paragraph's own rawText inside its own bbox.
// Does NOT move, resize, or touch any other paragraph, line, or page.
export function relayoutSingleParagraph(paragraph: Paragraph): Paragraph {
  const para = { ...paragraph }
  const font = getFirstFont(para)
  const fontSize = getFirstFontSize(para)
  const color = getFirstColor(para)
  const family = font?.family || 'Arial'
  const lineH = fontSize * para.spacing.line

  const startX = para.bbox.x
  const startY = para.bbox.y

  // Most paragraphs extracted from a PDF are really a single LINE (a name,
  // a title, one bullet). These must NEVER wrap into multiple lines during
  // editing — wrapping grows the bbox downward and, on export, the taller
  // redaction rect swallows whatever real content sits just below it.
  // Instead: keep it one line and let the width grow/shrink with the text.
  const wasSingleLine = paragraph.lines.length <= 1

  if (wasSingleLine) {
    const text = para.rawText
    const width = measureText(text, family, fontSize)
    const lineId = uuid()
    const spanId = uuid()
    const line: TextLine = {
      id: lineId,
      baseline: startY + lineH * 0.8,
      lineGap: lineH * 0.2,
      bbox: { x: startX, y: startY, w: width, h: lineH },
      spans: [{
        id: spanId,
        text,
        font: font!,
        fontSize,
        color,
        direction: text.match(/[\u0591-\u07FF]/) ? 'rtl' : 'ltr',
        script: detectScriptFromText(text) as any,
        glyphs: computeGlyphs(text, family, fontSize),
      }],
    }
    para.lines = [line]
    para.bbox = { x: startX, y: startY, w: width, h: lineH }
    return para
  }

  // Genuine multi-line paragraphs (rare — body text blocks) still wrap
  // within their original width, same as before.
  const maxW = para.bbox.w || 200

  const { lines: rawLines } = breakTextIntoLines(
    para.rawText,
    family,
    fontSize,
    detectScriptFromText(para.rawText),
    maxW
  )

  const builtLines: TextLine[] = []
  let y = startY

  for (const raw of rawLines) {
    const lineId = uuid()
    const spanId = uuid()
    const line: TextLine = {
      id: lineId,
      baseline: y + lineH * 0.8,
      lineGap: lineH * 0.2,
      bbox: { x: startX, y, w: raw.width, h: lineH },
      spans: [{
        id: spanId,
        text: raw.text,
        font: font!,
        fontSize,
        color,
        direction: para.rawText.match(/[\u0591-\u07FF]/) ? 'rtl' : 'ltr',
        script: detectScriptFromText(raw.text) as any,
        glyphs: computeGlyphs(raw.text, family, fontSize),
      }],
    }
    builtLines.push(line)
    y += lineH
  }

  para.lines = builtLines
  para.bbox = computeParaBbox(builtLines, startX, startY)
  return para
}

// ── Document-level reflow ─────────────────────────────────────────────────────
// Reflows from a changed paragraph downward only

export function reflowFrom(
  sg: SceneGraph,
  changedParagraphId: string,
  margin = { top: 36, left: 36, right: 36, bottom: 36 }
): SceneGraph {
  const result = { ...sg, paragraphs: new Map(sg.paragraphs) }
  const pages = sg.pages
  let pageIndex = sg.paragraphs.get(changedParagraphId)?.pageIndex ?? 0
  let y = sg.paragraphs.get(changedParagraphId)?.bbox.y ?? margin.top

  // Get all paragraph IDs from this paragraph downward in reading order
  const allIds = getOrderedIdsFrom(sg, changedParagraphId)

  for (const id of allIds) {
    const para = result.paragraphs.get(id)
    if (!para) continue

    let page = pages[pageIndex]
    if (!page) break

    const availW = page.width - margin.left - margin.right

    const { paragraph: laid, overflowText, nextPageY } = layoutParagraph(
      para, page, y, availW, margin.left
    )

    if (overflowText !== null) {
      // Move overflow to next page
      const nextPage = pages[pageIndex + 1]
      if (nextPage) {
        const overflowPara = splitParagraph(laid, overflowText, pageIndex + 1, margin.top)
        result.paragraphs.set(id, { ...laid, pageIndex })
        result.paragraphs.set(overflowPara.id, overflowPara)
        pageIndex++
        y = margin.top + overflowPara.bbox.h + overflowPara.spacing.after
      } else {
        // No more pages — content is clipped (would create new page in full impl)
        result.paragraphs.set(id, laid)
      }
    } else {
      result.paragraphs.set(id, { ...laid, pageIndex })
      y = nextPageY

      // Check page overflow
      if (y > page.height - margin.bottom && pageIndex < pages.length - 1) {
        pageIndex++
        y = margin.top
      }
    }
  }

  return result
}

function getOrderedIdsFrom(sg: SceneGraph, fromId: string): string[] {
  const result: string[] = []
  let found = false

  for (const [pageIdx, ids] of sg.pageOrder.entries()) {
    for (const id of ids) {
      if (id === fromId) found = true
      if (found) result.push(id)
    }
  }

  return result
}

function splitParagraph(
  original: Paragraph,
  overflowText: string,
  pageIndex: number,
  y: number
): Paragraph {
  return {
    ...original,
    id: uuid(),
    rawText: overflowText,
    lines: [],
    pageIndex,
    bbox: { x: original.bbox.x, y, w: original.bbox.w, h: 0 },
  }
}

function getFirstFont(p: Paragraph) {
  return p.lines[0]?.spans[0]?.font ?? p.defaultFont ?? null
}

function getFirstFontSize(p: Paragraph): number {
  return p.lines[0]?.spans[0]?.fontSize ?? p.defaultFontSize ?? 12
}

function getFirstColor(p: Paragraph) {
  return p.lines[0]?.spans[0]?.color ?? p.defaultColor ?? { r: 0, g: 0, b: 0, a: 1 }
}

function detectScriptFromText(text: string): string {
  if (/[\u4E00-\u9FFF]/.test(text)) return 'cjk'
  if (/[\u0600-\u06FF]/.test(text)) return 'arabic'
  if (/[\u0590-\u05FF]/.test(text)) return 'hebrew'
  return 'latin'
}
