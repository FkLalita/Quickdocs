/* QuickDocs — MuPDF classic worker, served from /public, never bundled by Rollup */
'use strict'

var mupdfLib = null

function getMupdf(cb) {
  if (mupdfLib) { cb(null, mupdfLib); return }
  try {
    importScripts('https://cdn.jsdelivr.net/npm/mupdf@1.24.2/dist/mupdf.js')
    var lib = globalThis.mupdf || globalThis.Module
    if (!lib) throw new Error('mupdf not found on globalThis after importScripts')
    // mupdf 1.24.x exposes a ready promise on some builds, callback on others
    if (lib.ready && typeof lib.ready.then === 'function') {
      lib.ready.then(function(resolved) {
        mupdfLib = resolved || lib
        cb(null, mupdfLib)
      }).catch(function(e) { cb(e) })
    } else {
      mupdfLib = lib
      cb(null, mupdfLib)
    }
  } catch(e) {
    cb(e)
  }
}

function toU8(buf) {
  if (buf instanceof Uint8Array) return buf
  if (buf instanceof ArrayBuffer) return new Uint8Array(buf)
  if (typeof buf === 'object' && buf !== null) {
    var vals = Object.values(buf)
    var out  = new Uint8Array(vals.length)
    for (var i = 0; i < vals.length; i++) out[i] = Number(vals[i])
    return out
  }
  return new Uint8Array(buf)
}

function openDoc(lib, buffer) {
  return lib.Document.openDocument(toU8(buffer), 'application/pdf')
}

function handleOp(op, payload, cb) {
  getMupdf(function(err, lib) {
    if (err) { cb(err); return }
    try {
      if (op === 'renderPage') {
        var scale  = payload.scale || 1.5
        var doc    = openDoc(lib, payload.buffer)
        var page   = doc.loadPage(payload.pageIndex || 0)
        var matrix = lib.Matrix.scale(scale, scale)
        var pixmap = page.toPixmap(matrix, lib.ColorSpace.DeviceRGB, false, true)
        var png    = pixmap.asPNG()
        pixmap.destroy(); page.destroy(); doc.destroy()
        cb(null, png.buffer)

      } else if (op === 'pageCount') {
        var doc2   = openDoc(lib, payload.buffer)
        var count  = doc2.countPages()
        doc2.destroy()
        cb(null, count)

      } else if (op === 'toImages') {
        var scale2  = payload.scale || 1.5
        var doc3    = openDoc(lib, payload.buffer)
        var count2  = doc3.countPages()
        var results = []
        var matrix2 = lib.Matrix.scale(scale2, scale2)
        for (var i = 0; i < count2; i++) {
          var pg  = doc3.loadPage(i)
          var pxm = pg.toPixmap(matrix2, lib.ColorSpace.DeviceRGB, false, true)
          results.push(pxm.asPNG().buffer)
          pxm.destroy(); pg.destroy()
        }
        doc3.destroy()
        cb(null, results)

      } else if (op === 'compressImage') {
        var data   = toU8(payload.buffer)
        var img    = lib.Image.fromBuffer(data)
        var pxm2   = img.toPixmap()
        var jpeg   = pxm2.asJPEG(payload.quality || 75, false)
        pxm2.destroy(); img.destroy()
        cb(null, jpeg.buffer)

      } else {
        cb(new Error('Unknown op: ' + op))
      }
    } catch(e2) {
      cb(e2)
    }
  })
}

self.onmessage = function(e) {
  var id      = e.data.id
  var op      = e.data.op
  var payload = e.data.payload
  handleOp(op, payload, function(err, result) {
    if (err) {
      self.postMessage({ id: id, ok: false, error: err.message })
    } else {
      self.postMessage({ id: id, ok: true, result: result })
    }
  })
}
