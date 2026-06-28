import { useRef, useState, useEffect, useCallback } from 'react'
import { Trash2, Type, PenTool } from 'lucide-react'
import { panelStyles } from './shared'

export default function SignPanel({ pdfBytes, runOp, busy, colors, font, radius, spacing }) {
  const [mode,       setMode]       = useState('draw')
  const [typedText,  setTypedText]  = useState('')
  const [penColor,   setPenColor]   = useState('#000000')
  const [pageIndex,  setPageIndex]  = useState(0)
  const [placed,     setPlaced]     = useState(false)
  const [sigDataUrl, setSigDataUrl] = useState(null)

  // Draggable preview state — position on the PDF preview
  const [pos,        setPos]        = useState({ x: 60, y: 60 })
  const [sigSize,    setSigSize]    = useState({ w: 200, h: 70 })
  const dragging     = useRef(false)
  const resizing     = useRef(false)
  const dragStart    = useRef({ mx: 0, my: 0, ox: 0, oy: 0 })
  const resizeStart  = useRef({ mx: 0, my: 0, ow: 0, oh: 0 })

  const canvasRef    = useRef(null)
  const drawing      = useRef(false)
  const lastPt       = useRef(null)
  const previewRef   = useRef(null)

  const s = panelStyles(colors, font, spacing, radius)

  // Init canvas
  useEffect(() => {
    clearCanvas()
  }, [colors.surface, mode])

  const clearCanvas = () => {
    const c = canvasRef.current
    if (!c) return
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, c.width, c.height)
  }

  // Drawing helpers
  const getXY = (e, el) => {
    const r   = el.getBoundingClientRect()
    const src = e.touches ? e.touches[0] : e
    return {
      x: (src.clientX - r.left) * (el.width  / r.width),
      y: (src.clientY - r.top)  * (el.height / r.height),
    }
  }

  const startDraw = e => {
    e.preventDefault()
    drawing.current = true
    lastPt.current  = getXY(e, canvasRef.current)
  }
  const draw = e => {
    e.preventDefault()
    if (!drawing.current) return
    const c   = canvasRef.current
    const ctx = c.getContext('2d')
    const pt  = getXY(e, c)
    ctx.strokeStyle = penColor
    ctx.lineWidth   = 2.5
    ctx.lineCap     = 'round'
    ctx.lineJoin    = 'round'
    ctx.beginPath()
    ctx.moveTo(lastPt.current.x, lastPt.current.y)
    ctx.lineTo(pt.x, pt.y)
    ctx.stroke()
    lastPt.current = pt
  }
  const endDraw = () => { drawing.current = false }

  // Build signature — crop whitespace from drawn sig
  const buildDataUrl = useCallback(() => {
    if (mode === 'type') {
      if (!typedText.trim()) return null
      const oc  = document.createElement('canvas')
      oc.width  = 400; oc.height = 100
      const ctx = oc.getContext('2d')
      // transparent background
      ctx.clearRect(0, 0, 400, 100)
      ctx.fillStyle   = penColor
      ctx.font        = 'italic 52px Georgia, serif'
      ctx.textBaseline = 'middle'
      ctx.fillText(typedText, 10, 50)
      return oc.toDataURL('image/png')
    }
    // Draw mode — crop to content
    const c   = canvasRef.current
    const ctx = c.getContext('2d')
    const px  = ctx.getImageData(0, 0, c.width, c.height).data
    let minX = c.width, minY = c.height, maxX = 0, maxY = 0, hasContent = false
    for (let y = 0; y < c.height; y++) {
      for (let x = 0; x < c.width; x++) {
        const idx = (y * c.width + x) * 4
        // Non-white pixel
        if (px[idx] < 250 || px[idx+1] < 250 || px[idx+2] < 250) {
          if (x < minX) minX = x; if (x > maxX) maxX = x
          if (y < minY) minY = y; if (y > maxY) maxY = y
          hasContent = true
        }
      }
    }
    if (!hasContent) return null
    const pad = 6
    minX = Math.max(0, minX - pad); minY = Math.max(0, minY - pad)
    maxX = Math.min(c.width,  maxX + pad)
    maxY = Math.min(c.height, maxY + pad)
    const oc  = document.createElement('canvas')
    oc.width  = maxX - minX
    oc.height = maxY - minY
    oc.getContext('2d').drawImage(c, minX, minY, oc.width, oc.height, 0, 0, oc.width, oc.height)
    return oc.toDataURL('image/png')
  }, [mode, typedText, penColor])

  const handlePreview = () => {
    const url = buildDataUrl()
    if (!url) { alert('Draw or type your signature first.'); return }
    setSigDataUrl(url)
    setPlaced(true)
  }

  // Drag the signature preview
  const onDragStart = e => {
    e.preventDefault()
    dragging.current = true
    const src = e.touches ? e.touches[0] : e
    dragStart.current = { mx: src.clientX, my: src.clientY, ox: pos.x, oy: pos.y }
  }
  const onDragMove = useCallback(e => {
    if (!dragging.current) return
    const src = e.touches ? e.touches[0] : e
    const dx  = src.clientX - dragStart.current.mx
    const dy  = src.clientY - dragStart.current.my
    setPos({ x: dragStart.current.ox + dx, y: dragStart.current.oy + dy })
  }, [])
  const onDragEnd = () => { dragging.current = false }

  // Resize handle
  const onResizeStart = e => {
    e.preventDefault()
    e.stopPropagation()
    resizing.current = true
    const src = e.touches ? e.touches[0] : e
    resizeStart.current = { mx: src.clientX, my: src.clientY, ow: sigSize.w, oh: sigSize.h }
  }
  const onResizeMove = useCallback(e => {
    if (!resizing.current) return
    const src = e.touches ? e.touches[0] : e
    const dw  = src.clientX - resizeStart.current.mx
    const dh  = src.clientY - resizeStart.current.my
    setSigSize({
      w: Math.max(60,  resizeStart.current.ow + dw),
      h: Math.max(24,  resizeStart.current.oh + dh),
    })
  }, [])
  const onResizeEnd = () => { resizing.current = false }

  useEffect(() => {
    window.addEventListener('mousemove', onDragMove)
    window.addEventListener('mouseup',   onDragEnd)
    window.addEventListener('touchmove', onDragMove, { passive: false })
    window.addEventListener('touchend',  onDragEnd)
    window.addEventListener('mousemove', onResizeMove)
    window.addEventListener('mouseup',   onResizeEnd)
    window.addEventListener('touchmove', onResizeMove, { passive: false })
    window.addEventListener('touchend',  onResizeEnd)
    return () => {
      window.removeEventListener('mousemove', onDragMove)
      window.removeEventListener('mouseup',   onDragEnd)
      window.removeEventListener('touchmove', onDragMove)
      window.removeEventListener('touchend',  onDragEnd)
      window.removeEventListener('mousemove', onResizeMove)
      window.removeEventListener('mouseup',   onResizeEnd)
      window.removeEventListener('touchmove', onResizeMove)
      window.removeEventListener('touchend',  onResizeEnd)
    }
  }, [onDragMove, onResizeMove])

  const handleApply = () => {
    if (!sigDataUrl) return
    // Convert preview px position to approximate PDF units
    // Preview box is 320px wide representing ~595pt (A4 width)
    const PREVIEW_W = 320
    const PDF_W     = 595
    const PDF_H     = 842
    const scale     = PDF_W / PREVIEW_W
    const pdfX      = Math.round(pos.x * scale)
    // PDF y=0 is bottom-left; preview y=0 is top-left
    const pdfY      = Math.round(PDF_H - (pos.y * scale) - (sigSize.h * scale))
    runOp('embedSignature', {
      signatureDataUrl: sigDataUrl,
      pageIndex,
      x:      pdfX,
      y:      pdfY,
      width:  Math.round(sigSize.w * scale),
      height: Math.round(sigSize.h * scale),
    }, 'Add signature')
    setPlaced(false)
    setSigDataUrl(null)
  }

  return (
    <div style={s.stack}>
      {/* Mode toggle */}
      <div style={s.row}>
        {[['draw', 'Draw', PenTool], ['type', 'Type', Type]].map(([m, label, Icon]) => (
          <button key={m}
            style={{ ...s.chip, background: mode === m ? colors.accent : colors.chipBg, color: mode === m ? '#fff' : colors.text }}
            onClick={() => { setMode(m); setPlaced(false); setSigDataUrl(null) }}>
            <Icon size={14} style={{ marginRight: '4px' }} />{label}
          </button>
        ))}
      </div>

      {/* Draw canvas */}
      {mode === 'draw' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing[2] }}>
            <label style={s.label}>Draw your signature below</label>
            <button style={s.ghostBtn} onClick={clearCanvas}><Trash2 size={14} /> Clear</button>
          </div>
          <canvas ref={canvasRef} width={320} height={110}
            style={{ width: '100%', height: '110px', border: `1.5px solid ${colors.border}`, borderRadius: radius.md, touchAction: 'none', cursor: 'crosshair', background: '#fff', display: 'block' }}
            onMouseDown={startDraw} onMouseMove={draw} onMouseUp={endDraw} onMouseLeave={endDraw}
            onTouchStart={startDraw} onTouchMove={draw} onTouchEnd={endDraw}
          />
        </div>
      )}

      {/* Type */}
      {mode === 'type' && (
        <div>
          <label style={s.label}>Your name</label>
          <input style={{ ...s.input, fontStyle: 'italic', fontSize: '20px', marginTop: spacing[1] }}
            value={typedText} placeholder="Sign here…"
            onChange={e => { setTypedText(e.target.value); setPlaced(false); setSigDataUrl(null) }} />
        </div>
      )}

      {/* Ink color */}
      <div style={{ display: 'flex', alignItems: 'center', gap: spacing[3] }}>
        <label style={s.label}>Ink color</label>
        <input type="color" value={penColor} onChange={e => setPenColor(e.target.value)}
          style={{ width: '48px', height: '40px', border: 'none', borderRadius: radius.sm, cursor: 'pointer' }} />
      </div>

      {/* Page */}
      <div>
        <label style={{ ...s.label, display: 'block', marginBottom: spacing[1] }}>
          Page number
        </label>
        <input style={s.input} type="number" inputMode="numeric" min={1}
          value={pageIndex + 1}
          onChange={e => setPageIndex(Math.max(0, (+e.target.value || 1) - 1))} />
      </div>

      {/* Preview button */}
      {!placed && (
        <button style={s.primaryBtn} onClick={handlePreview}>
          Preview &amp; Position Signature
        </button>
      )}

      {/* Draggable preview */}
      {placed && sigDataUrl && (
        <div>
          <label style={{ ...s.label, marginBottom: spacing[2], display: 'block' }}>
            Drag to position · Resize from corner
          </label>
          <div ref={previewRef} style={{
            position:   'relative',
            width:      '100%',
            height:     '240px',
            background: '#f8f8f8',
            border:     `1px solid ${colors.border}`,
            borderRadius: radius.md,
            overflow:   'hidden',
            userSelect: 'none',
          }}>
            {/* Page outline hint */}
            <div style={{ position: 'absolute', inset: 8, border: `1px dashed ${colors.border}`, borderRadius: 4, pointerEvents: 'none' }} />
            <span style={{ position: 'absolute', top: 12, left: 12, fontSize: '10px', color: colors.textSubtle, pointerEvents: 'none' }}>
              PDF page preview
            </span>

            {/* Draggable signature */}
            <div
              style={{
                position:  'absolute',
                left:      `${pos.x}px`,
                top:       `${pos.y}px`,
                width:     `${sigSize.w}px`,
                height:    `${sigSize.h}px`,
                cursor:    'move',
                border:    `2px solid ${colors.accent}`,
                borderRadius: radius.sm,
                userSelect:'none',
                touchAction:'none',
              }}
              onMouseDown={onDragStart}
              onTouchStart={onDragStart}
            >
              <img src={sigDataUrl} alt="signature"
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block', pointerEvents: 'none' }} />

              {/* Resize handle */}
              <div
                style={{
                  position:   'absolute',
                  bottom:     0,
                  right:      0,
                  width:      '18px',
                  height:     '18px',
                  background: colors.accent,
                  borderRadius: `${radius.sm} 0 ${radius.sm} 0`,
                  cursor:     'se-resize',
                  touchAction:'none',
                  display:    'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
                onMouseDown={onResizeStart}
                onTouchStart={onResizeStart}
              >
                <svg width="8" height="8" viewBox="0 0 8 8" fill="white">
                  <path d="M0 8L8 0M4 8L8 4" stroke="white" strokeWidth="1.5"/>
                </svg>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: spacing[2], marginTop: spacing[3] }}>
            <button style={{ ...s.ghostBtn, flex: 1, justifyContent: 'center' }}
              onClick={() => { setPlaced(false); setSigDataUrl(null) }}>
              Redo
            </button>
            <button style={{ ...s.primaryBtn, flex: 2 }} disabled={busy} onClick={handleApply}>
              Place on PDF
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
