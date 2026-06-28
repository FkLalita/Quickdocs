import * as mupdf from 'mupdf'


let mupdfReady = false

async function ensureReady() {
  if (!mupdfReady) {
    await mupdf.ready   // resolves when WASM is loaded
    mupdfReady = true
  }
}

function openDoc(buffer) {
  const data = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  return mupdf.Document.openDocument(data, 'application/pdf')
}

// Render a single page to PNG → returns ArrayBuffer
function renderPage({ buffer, pageIndex, scale = 1.5 }) {
  const doc = openDoc(buffer)
  const page = doc.loadPage(pageIndex)
  const matrix = mupdf.Matrix.scale(scale, scale)
  const pixmap = page.toPixmap(matrix, mupdf.ColorSpace.DeviceRGB, false, true)
  const png = pixmap.asPNG()
  pixmap.destroy()
  page.destroy()
  doc.destroy()
  return png.buffer
}

// Return total page count
function pageCount({ buffer }) {
  const doc = openDoc(buffer)
  const count = doc.countPages()
  doc.destroy()
  return count
}

// Render all pages to PNG ArrayBuffers
function toImages({ buffer, scale = 1.5 }) {
  const doc = openDoc(buffer)
  const count = doc.countPages()
  const results = []
  const matrix = mupdf.Matrix.scale(scale, scale)
  for (let i = 0; i < count; i++) {
    const page = doc.loadPage(i)
    const pixmap = page.toPixmap(matrix, mupdf.ColorSpace.DeviceRGB, false, true)
    results.push(pixmap.asPNG().buffer)
    pixmap.destroy()
    page.destroy()
  }
  doc.destroy()
  return results
}

// Compress a single image file (JPEG output at given quality)
// buffer: ArrayBuffer of the image (PNG or JPEG)
// quality: 0–100
function compressImage({ buffer, quality = 75 }) {
  const data = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  // Use MuPDF to load image as pixmap then re-encode as JPEG
  const img = mupdf.Image.fromBuffer(data)
  const pixmap = img.toPixmap()
  const jpeg = pixmap.asJPEG(quality, false)
  pixmap.destroy()
  img.destroy()
  return jpeg.buffer
}

// ── dispatch ──────────────────────────────────────────────────────────────────

self.onmessage = async ({ data }) => {
  const { id, op, payload } = data
  try {
    await ensureReady()
    let result
    switch (op) {
      case 'renderPage': result = renderPage(payload); break
      case 'pageCount': result = pageCount(payload); break
      case 'toImages': result = toImages(payload); break
      case 'compressImage': result = compressImage(payload); break
      default:
        throw new Error(`Unknown MuPDF op: ${op}`)
    }
    self.postMessage({ id, ok: true, result })
  } catch (err) {
    self.postMessage({ id, ok: false, error: err.message })
  }
}
