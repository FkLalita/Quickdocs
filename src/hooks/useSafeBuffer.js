/**
 * Returns a guaranteed fresh, standalone Uint8Array.
 * Safe to structured-clone into workers.
 * Safe to pass to pdfjs getDocument().
 * Safe to pass to pdf-lib PDFDocument.load().
 */
export function safeBuffer(input) {
  if (!input) return new Uint8Array(0)

  // Already a Uint8Array — copy its exact bytes into a brand new buffer
  if (input instanceof Uint8Array) {
    const copy = new Uint8Array(input.byteLength)
    copy.set(input)
    return copy
  }

  // Raw ArrayBuffer
  if (input instanceof ArrayBuffer) {
    const copy = new Uint8Array(input.byteLength)
    copy.set(new Uint8Array(input))
    return copy
  }

  // Structured-clone remnant — plain object with numeric keys {0:37,1:80,...}
  if (typeof input === 'object' && !Array.isArray(input)) {
    const vals = Object.values(input)
    const copy = new Uint8Array(vals.length)
    vals.forEach((v, i) => { copy[i] = v })
    return copy
  }

  // Array
  return new Uint8Array(input)
}
