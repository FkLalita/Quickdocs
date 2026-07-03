import { PDFDocument, rgb, StandardFonts, degrees } from 'pdf-lib'

// ── Every buffer that arrives from structured-clone must go through this ──────
function toU8(x) {
  if (!x) throw new Error('empty buffer received')
  if (x instanceof Uint8Array) return x
  if (x instanceof ArrayBuffer) return new Uint8Array(x)
  // plain object {0:37, 1:80 ...} — structured-clone of Uint8Array
  if (typeof x === 'object') {
    const vals = Object.values(x)
    if (vals.length === 0) throw new Error('zero-length buffer')
    const out = new Uint8Array(vals.length)
    vals.forEach((v, i) => { out[i] = Number(v) })
    return out
  }
  return new Uint8Array(x)
}

function hexToRgb(hex) {
  const n = parseInt((hex || '#000000').replace('#', ''), 16)
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 }
}

async function loadDoc(raw) {
  const u8 = toU8(raw)
  if (u8[0] !== 0x25 || u8[1] !== 0x50) { // %P
    throw new Error(`Buffer does not start with %PDF (got ${u8[0]},${u8[1]}). byteLength=${u8.byteLength}`)
  }
  return PDFDocument.load(u8)
}

// Save → always return plain ArrayBuffer so structured-clone back to main
// thread is clean
async function saveDoc(doc) {
  const u8 = await doc.save()
  // u8.buffer may be oversized (pdf-lib over-allocates) — slice to exact size
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength)
}

// ── ops ───────────────────────────────────────────────────────────────────────

async function merge({ files }) {
  const merged = await PDFDocument.create()
  for (const buf of files) {
    const src   = await PDFDocument.load(toU8(buf))
    const pages = await merged.copyPages(src, src.getPageIndices())
    pages.forEach(p => merged.addPage(p))
  }
  return saveDoc(merged)
}

async function split({ buffer, ranges }) {
  const srcDoc  = await loadDoc(buffer)
  const total   = srcDoc.getPageCount()
  const results = []

  const expanded = []
  for (const r of ranges) {
    if (r.everyPage) {
      for (let i = 0; i < total; i++) expanded.push({ start: i, end: i })
    } else {
      const start = Math.max(0, r.start)
      const end   = Math.min(total - 1, r.end)
      if (start > end) {
        throw new Error(
          `Range ${r.start + 1}–${r.end + 1} is outside this PDF (${total} page${total > 1 ? 's' : ''}). ` +
          `Enter pages between 1 and ${total}.`
        )
      }
      expanded.push({ start, end })
    }
  }

  for (const { start, end } of expanded) {
    const out   = await PDFDocument.create()
    const idxs  = Array.from({ length: end - start + 1 }, (_, i) => start + i)
    const pages = await out.copyPages(srcDoc, idxs)
    pages.forEach(p => out.addPage(p))
    results.push(await saveDoc(out))
  }
  return results
}

async function rotate({ buffer, pageIndices, angle }) {
  const doc   = await loadDoc(buffer)
  const pages = doc.getPages()
  for (const idx of pageIndices) {
    const p = pages[idx]
    p.setRotation(degrees((p.getRotation().angle + angle) % 360))
  }
  return saveDoc(doc)
}

async function watermark({ buffer, text, opacity, fontSize, color }) {
  const doc  = await loadDoc(buffer)
  const font = await doc.embedFont(StandardFonts.HelveticaBold)
  const { r, g, b } = hexToRgb(color)
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize()
    const size = fontSize || 48
    page.drawText(text, {
      x:      (width - font.widthOfTextAtSize(text, size)) / 2,
      y:      height / 2,
      size,   font,
      color:  rgb(r, g, b),
      opacity: opacity ?? 0.25,
      rotate: degrees(45),
    })
  }
  return saveDoc(doc)
}

async function addPageNumbers({ buffer, position, fontSize, color }) {
  const doc  = await loadDoc(buffer)
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const { r, g, b } = hexToRgb(color)
  const pages = doc.getPages()
  pages.forEach((page, i) => {
    const { width, height } = page.getSize()
    const label = `${i + 1} / ${pages.length}`
    const size  = fontSize || 11
    page.drawText(label, {
      x:     (width - font.widthOfTextAtSize(label, size)) / 2,
      y:     position === 'top' ? height - 24 : 16,
      size,  font, color: rgb(r, g, b),
    })
  })
  return saveDoc(doc)
}

async function protect() {
  return { unsupported: true, reason: 'PDF encryption is not supported in-browser. Use qpdf or pdftk offline.' }
}

async function unlock({ buffer, password }) {
  try {
    const doc = await PDFDocument.load(toU8(buffer), { password })
    return saveDoc(doc)
  } catch (e) {
    return { error: e.message }
  }
}

async function embedSignature({ buffer, signatureDataUrl, pageIndex, x, y, width, height }) {
  const doc      = await loadDoc(buffer)
  const pngBytes = Uint8Array.from(
    atob(signatureDataUrl.replace(/^data:image\/png;base64,/, '')),
    c => c.charCodeAt(0)
  )
  const img = await doc.embedPng(pngBytes)
  doc.getPages()[pageIndex].drawImage(img, { x, y, width, height })
  return saveDoc(doc)
}

async function editText({ buffer, edits }) {
  // Validate every edit has required numeric fields
  for (const e of edits) {
    if (typeof e.pdfX !== 'number' || isNaN(e.pdfX) ||
        typeof e.pdfBaseline !== 'number' || isNaN(e.pdfBaseline)) {
      throw new Error('Invalid edit coords: ' + JSON.stringify(e))
    }
  }
  const doc   = await loadDoc(buffer)
  const font  = await doc.embedFont(StandardFonts.Helvetica)
  const pages = doc.getPages()

  for (const edit of edits) {
    const page = pages[edit.pageIndex]

    // pdfBaseline = exact y from viewport.convertToPdfPoint — no math needed
    const x         = edit.pdfX
    const y         = edit.pdfBaseline           // baseline from bottom, PDF space
    const fontSize  = edit.pdfFontSize || 12
    const rectH     = (edit.pdfHeight  || fontSize) * 1.4
    const rectW     = (edit.pdfWidth   || 100) + 8
    const rectY     = y - (rectH * 0.25)         // cover descenders too

    // White out original text
    page.drawRectangle({
      x:      x - 1,
      y:      rectY,
      width:  rectW,
      height: rectH,
      color:  rgb(1, 1, 1),
    })

    const { r, g, b } = hexToRgb(edit.fontColor || '#000000')

    // Draw new text — y is the baseline, exactly where original was
    page.drawText(edit.newText, {
      x,
      y,
      size:  fontSize,
      font,
      color: rgb(r, g, b),
    })
  }

  return saveDoc(doc)
}

async function imageToPdf({ imageBuffers, imageTypes }) {
  const doc = await PDFDocument.create()
  for (let i = 0; i < imageBuffers.length; i++) {
    const bytes = toU8(imageBuffers[i])
    const img   = imageTypes[i] === 'png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes)
    const page  = doc.addPage([img.width, img.height])
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height })
  }
  return saveDoc(doc)
}

async function addQrCode({ buffer, qrDataUrl, pageIndex, x, y, size }) {
  const doc      = await loadDoc(buffer)
  const pngBytes = Uint8Array.from(
    atob(qrDataUrl.replace(/^data:image\/png;base64,/, '')),
    c => c.charCodeAt(0)
  )
  const img = await doc.embedPng(pngBytes)
  doc.getPages()[pageIndex].drawImage(img, { x, y, width: size, height: size })
  return saveDoc(doc)
}

// ── dispatch ──────────────────────────────────────────────────────────────────

self.onmessage = async ({ data }) => {
  const { id, op, payload } = data
  try {
    let result
    switch (op) {
      case 'merge':          result = await merge(payload);          break
      case 'split':          result = await split(payload);          break
      case 'rotate':         result = await rotate(payload);         break
      case 'watermark':      result = await watermark(payload);      break
      case 'pageNumbers':    result = await addPageNumbers(payload); break
      case 'protect':        result = await protect();               break
      case 'unlock':         result = await unlock(payload);         break
      case 'embedSignature': result = await embedSignature(payload); break
      case 'editText':       result = await editText(payload);       break
      case 'imageToPdf':     result = await imageToPdf(payload);     break
      case 'addQrCode':      result = await addQrCode(payload);      break
      default: throw new Error(`Unknown op: ${op}`)
    }
    self.postMessage({ id, ok: true, result })
  } catch (err) {
    self.postMessage({ id, ok: false, error: err.message })
  }
}
