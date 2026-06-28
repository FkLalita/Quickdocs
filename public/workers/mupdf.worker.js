// This file is served as-is from /public — never touched by Rollup.
// It loads mupdf from a CDN at runtime inside the worker context.

let mupdfLib = null

async function getMupdf() {
  if (mupdfLib) return mupdfLib
  // Load from CDN — avoids Rollup entirely
  // mupdf 1.24.x UMD build
  importScripts('https://cdn.jsdelivr.net/npm/mupdf@1.24.2/dist/mupdf.js')
  // After importScripts, mupdf is on globalThis
  const lib = globalThis.mupdf
  if (!lib) throw new Error('mupdf failed to load from CDN')
  if (lib.ready) await lib.ready
  mupdfLib = lib
  return mupdfLib
}

function toU8(buf) {
  if (buf instanceof Uint8Array) return buf
  if (buf instanceof ArrayBuffer) return new Uint8Array(buf)
  if (typeof buf === 'object') {
    const vals = Object.values(buf)
    const out  = new Uint8Array(vals.length)
    vals.forEach((v, i) => { out[i] = Number(v) })
    return out
  }
  return new Uint8Array(buf)
}

function openDoc(lib, buffer) {
  const data = toU8(buffer)
  return lib.Document.openDocument(data, 'application/pdf')
}

async function renderPage({ buffer, pageIndex, scale }) {
  scale = scale || 1.5
  const lib    = await getMupdf()
  const doc    = openDoc(lib, buffer)
  const page   = doc.loadPage(pageIndex)
  const matrix = lib.Matrix.scale(scale, scale)
  const pixmap = page.toPixmap(matrix, lib.ColorSpace.DeviceRGB, false, true)
  const png    = pixmap.asPNG()
  pixmap.destroy(); page.destroy(); doc.destroy()
  return png.buffer
}

async function pageCount({ buffer }) {
  const lib   = await getMupdf()
  const doc   = openDoc(lib, buffer)
  const count = doc.countPages()
  doc.destroy()
  return count
}

async function toImages({ buffer, scale }) {
  scale = scale || 1.5
  const lib     = await getMupdf()
  const doc     = openDoc(lib, buffer)
  const count   = doc.countPages()
  const results = []
  const matrix  = lib.Matrix.scale(scale, scale)
  for (let i = 0; i < count; i++) {
    const page   = doc.loadPage(i)
    const pixmap = page.toPixmap(matrix, lib.ColorSpace.DeviceRGB, false, true)
    results.push(pixmap.asPNG().buffer)
    pixmap.destroy()
    page.destroy()
  }
  doc.destroy()
  return results
}

async function compressImage({ buffer, quality }) {
  quality = quality || 75
  const lib    = await getMupdf()
  const data   = toU8(buffer)
  const img    = lib.Image.fromBuffer(data)
  const pixmap = img.toPixmap()
  const jpeg   = pixmap.asJPEG(quality, false)
  pixmap.destroy()
  img.destroy()
  return jpeg.buffer
}

self.onmessage = async function(e) {
  const { id, op, payload } = e.data
  try {
    let result
    switch (op) {
      case 'renderPage':    result = await renderPage(payload);    break
      case 'pageCount':     result = await pageCount(payload);     break
      case 'toImages':      result = await toImages(payload);      break
      case 'compressImage': result = await compressImage(payload); break
      default: throw new Error('Unknown op: ' + op)
    }
    self.postMessage({ id, ok: true, result })
  } catch (err) {
    self.postMessage({ id, ok: false, error: err.message })
  }
}
