import * as pdfjsLib from 'pdfjs-dist'
import { v4 as uuid } from 'uuid'
import {
  SceneGraph, Paragraph, ImageObject, VectorObject,
  PageDescriptor, FontDescriptor, TextSpan, Color
} from './types'
import { createEmptySceneGraph, makeParagraph } from './sceneGraph'

pdfjsLib.GlobalWorkerOptions.workerSrc =
  new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href

export async function importPDF(bytes: Uint8Array): Promise<SceneGraph> {
  const doc = await pdfjsLib.getDocument({ data: bytes }).promise
  const sg = createEmptySceneGraph()

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const viewport = page.getViewport({ scale: 1 })
    const pageIdx = p - 1

    const descriptor: PageDescriptor = {
      index: pageIdx,
      width: viewport.width,
      height: viewport.height,
      rotation: viewport.rotation,
      mediaBox: { x: 0, y: 0, w: viewport.width, h: viewport.height },
    }

    sg.pages.push(descriptor)
    sg.pageOrder.set(pageIdx, [])

    // ── Extract text ─────────────────────────────────────────────────────────
    const textContent = await page.getTextContent({ includeMarkedContent: false })
    const groups = groupIntoLines(textContent.items as any[], viewport)

    for (const group of groups) {
      if (!group.text.trim()) continue

      const font: FontDescriptor = {
        family: cleanFontName(group.fontName),
        weight: group.fontName.includes('Bold') ? 700 : 400,
        italic: group.fontName.includes('Italic') || group.fontName.includes('Oblique'),
        embedded: null,
        fallback: getFallback(group.fontName),
      }

      const color: Color = {
        r: (group.color?.[0] ?? 0) / 255,
        g: (group.color?.[1] ?? 0) / 255,
        b: (group.color?.[2] ?? 0) / 255,
        a: 1,
      }

      const para = makeParagraph(
        pageIdx,
        group.text,
        {
          x: group.x,
          y: group.y,
          w: group.width,
          h: group.height,
        },
        font,
        group.fontSize,
        color
      )

      sg.paragraphs.set(para.id, para)
      sg.pageOrder.get(pageIdx)!.push(para.id)
    }

    // ── Extract images ────────────────────────────────────────────────────────
    const opList = await page.getOperatorList()
    const imgIds = extractImageIds(opList)
    for (const imgId of imgIds) {
      try {
        const img = await (page as any).objs.get(imgId)
        if (!img) continue
        const canvas = document.createElement('canvas')
        canvas.width = img.width
        canvas.height = img.height
        const ctx = canvas.getContext('2d')!
        const idata = new ImageData(
          new Uint8ClampedArray(img.data),
          img.width,
          img.height
        )
        ctx.putImageData(idata, 0, 0)
        const dataUrl = canvas.toDataURL()
        const imageObj: ImageObject = {
          id: uuid(),
          pageIndex: pageIdx,
          bbox: { x: 0, y: 0, w: img.width, h: img.height },
          src: dataUrl,
          originalW: img.width,
          originalH: img.height,
          rotation: 0,
          opacity: 1,
        }
        sg.images.set(imageObj.id, imageObj)
        sg.pageOrder.get(pageIdx)!.unshift(imageObj.id)
      } catch (e) {
        // Image extraction failed — skip
      }
    }
  }

  return sg
}

// ── Text grouping ─────────────────────────────────────────────────────────────
// Group individual glyphs/items into logical text blocks based on proximity

interface RawItem {
  str: string
  transform: number[]
  width: number
  height: number
  fontName: string
  color?: number[]
}

interface GroupedLine {
  text: string
  x: number
  y: number
  width: number
  height: number
  fontSize: number
  fontName: string
  color?: number[]
}

function groupIntoLines(items: RawItem[], viewport: pdfjsLib.PageViewport): GroupedLine[] {
  if (!items.length) return []

  // Sort by y then x
  const sorted = [...items].sort((a, b) => {
    const ay = a.transform[5], by = b.transform[5]
    if (Math.abs(ay - by) > 2) return by - ay  // PDF y is bottom-up
    return a.transform[4] - b.transform[4]
  })

  const lines: GroupedLine[] = []
  let current: GroupedLine | null = null

  for (const item of sorted) {
    if (!item.str) continue

    const x = item.transform[4]
    const yPDF = item.transform[5]
    // Flip y: PDF y=0 is bottom, canvas y=0 is top
    const y = viewport.height - yPDF
    const fontSize = Math.abs(item.transform[3]) || 12

    if (!current) {
      current = {
        text: item.str,
        x,
        y: y - fontSize,
        width: item.width,
        height: fontSize * 1.2,
        fontSize,
        fontName: item.fontName,
        color: item.color,
      }
      continue
    }

    const sameLine = Math.abs((viewport.height - yPDF) - (current.y + current.height * 0.8)) < fontSize * 0.4
    const closeEnough = x - (current.x + current.width) < fontSize * 2

    if (sameLine && closeEnough && current.fontName === item.fontName) {
      const gap = x > current.x + current.width
        ? ' '.repeat(Math.round((x - (current.x + current.width)) / (fontSize * 0.3)))
        : ''
      current.text += gap + item.str
      current.width = (x + item.width) - current.x
    } else {
      lines.push(current)
      current = {
        text: item.str,
        x,
        y: y - fontSize,
        width: item.width,
        height: fontSize * 1.2,
        fontSize,
        fontName: item.fontName,
        color: item.color,
      }
    }
  }

  if (current) lines.push(current)
  return lines
}

function extractImageIds(opList: any): string[] {
  const ids: string[] = []
  for (let i = 0; i < opList.fnArray.length; i++) {
    if (opList.fnArray[i] === pdfjsLib.OPS.paintImageXObject) {
      ids.push(opList.argsArray[i][0])
    }
  }
  return [...new Set(ids)]
}

function cleanFontName(raw: string): string {
  // "ABCDEF+HelveticaNeue-Bold" → "Helvetica Neue"
  return raw
    .replace(/^[A-Z]{6}\+/, '')
    .replace(/[-_](Bold|Italic|Regular|Medium|Light|Thin|Black|Oblique)/gi, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim() || 'Arial'
}

function getFallback(fontName: string): string {
  const f = fontName.toLowerCase()
  if (f.includes('courier') || f.includes('mono')) return 'Courier New, monospace'
  if (f.includes('times') || f.includes('roman')) return 'Times New Roman, serif'
  return 'Arial, Helvetica, sans-serif'
}
