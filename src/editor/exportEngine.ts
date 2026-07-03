import { PDFDocument, rgb, StandardFonts } from 'pdf-lib'
import { SceneGraph, Paragraph, ImageObject, Color } from './types'

export async function exportToPDF(sg: SceneGraph): Promise<Uint8Array> {
  const doc = await PDFDocument.create()

  for (const pageDesc of sg.pages) {
    const page = doc.addPage([pageDesc.width, pageDesc.height])

    // Embed standard font (real impl would embed actual PDF font subset)
    const helvetica = await doc.embedFont(StandardFonts.Helvetica)
    const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold)
    const timesRoman = await doc.embedFont(StandardFonts.TimesRoman)
    const courier = await doc.embedFont(StandardFonts.Courier)

    const fontMap: Record<string, any> = {
      'Helvetica': helvetica,
      'Arial': helvetica,
      'Times New Roman': timesRoman,
      'Times': timesRoman,
      'Courier New': courier,
      'Courier': courier,
    }

    const getFont = (family: string, bold: boolean) => {
      if (bold && family.includes('Helvetica')) return helveticaBold
      return fontMap[family] || helvetica
    }

    // ── Draw images ──────────────────────────────────────────────────────────
    const pageImages = Array.from(sg.images.values())
      .filter(img => img.pageIndex === pageDesc.index)

    for (const img of pageImages) {
      try {
        const response = await fetch(img.src)
        const buffer = await response.arrayBuffer()
        let embedded: any

        if (img.src.includes('jpeg') || img.src.includes('jpg')) {
          embedded = await doc.embedJpg(buffer)
        } else {
          embedded = await doc.embedPng(new Uint8Array(buffer))
        }

        // pdf-lib y=0 is bottom — flip
        const pdfY = pageDesc.height - img.bbox.y - img.bbox.h

        page.drawImage(embedded, {
          x: img.bbox.x,
          y: pdfY,
          width: img.bbox.w,
          height: img.bbox.h,
          opacity: img.opacity,
        })
      } catch (e) {
        // Image embed failed — skip
      }
    }

    // ── Draw text ────────────────────────────────────────────────────────────
    const order = sg.pageOrder.get(pageDesc.index) || []

    for (const id of order) {
      const para = sg.paragraphs.get(id)
      if (!para || para.pageIndex !== pageDesc.index) continue

      for (const line of para.lines) {
        for (const span of line.spans) {
          const font = getFont(span.font.family, span.font.weight >= 700)
          const pdfColor = rgb(span.color.r, span.color.g, span.color.b)
          // pdf-lib baseline y from bottom
          const pdfY = pageDesc.height - line.baseline

          try {
            page.drawText(span.text, {
              x: line.bbox.x,
              y: pdfY,
              size: span.fontSize,
              font,
              color: pdfColor,
              opacity: span.color.a,
            })
          } catch (e) {
            // Character not in font — try with replacement
            page.drawText(span.text.replace(/[^\x20-\x7E]/g, '?'), {
              x: line.bbox.x,
              y: pdfY,
              size: span.fontSize,
              font,
              color: pdfColor,
            })
          }
        }
      }
    }
  }

  return doc.save()
}
