import { CursorPosition, Paragraph, TextLine, GlyphInfo } from './types'

// Given a click at (clickX, clickY) in canvas space, find the cursor position
export function hitTestCursor(
  paragraphs: Map<string, Paragraph>,
  clickX: number,
  clickY: number,
  zoom: number
): CursorPosition | null {
  const x = clickX / zoom
  const y = clickY / zoom

  for (const [id, para] of paragraphs) {
    if (!containsPoint(para.bbox, x, y, 8)) continue

    for (let li = 0; li < para.lines.length; li++) {
      const line = para.lines[li]
      if (!containsPoint(line.bbox, x, y, line.bbox.h / 2)) continue

      // Found the line — find the char offset within the first span
      const span = line.spans[0]
      if (!span) continue

      const glyphs = span.glyphs || []
      const relX = x - line.bbox.x
      let charIdx = 0
      let acc = 0

      for (let gi = 0; gi < glyphs.length; gi++) {
        const g = glyphs[gi]
        const half = g.advance / 2
        if (relX <= acc + half) {
          charIdx = gi
          break
        }
        if (relX <= acc + g.advance) {
          charIdx = gi + 1
          break
        }
        acc += g.advance
        charIdx = gi + 1
      }

      const cursorX = line.bbox.x + (glyphs.slice(0, charIdx).reduce((s, g) => s + g.advance, 0))

      return {
        paragraphId: id,
        spanIndex: 0,
        charIndex: charIdx,
        x: cursorX * zoom,
        y: line.bbox.y * zoom,
        height: line.bbox.h * zoom,
      }
    }
  }

  return null
}

// Get absolute cursor x from charIndex within a line
export function cursorXFromIndex(
  line: TextLine,
  spanIndex: number,
  charIndex: number
): number {
  const span = line.spans[spanIndex]
  if (!span?.glyphs) return line.bbox.x
  const glyphs = span.glyphs.slice(0, charIndex)
  return line.bbox.x + glyphs.reduce((s, g) => s + g.advance, 0)
}

function containsPoint(bbox: { x: number; y: number; w: number; h: number }, x: number, y: number, slop = 0): boolean {
  return (
    x >= bbox.x - slop &&
    x <= bbox.x + bbox.w + slop &&
    y >= bbox.y - slop &&
    y <= bbox.y + bbox.h + slop
  )
}
