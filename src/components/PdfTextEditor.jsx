import { useEffect, useRef, useState, useCallback } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { safeBuffer } from '../hooks/useSafeBuffer'
import { useTheme } from '../context/ThemeContext'
import { useIsMobile } from '../hooks/useMediaQuery'
import { ChevronLeft, ChevronRight, CheckCircle, X, ZoomIn, ZoomOut } from 'lucide-react'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl

export default function PdfTextEditor({ pdfBytes, onSave, onCancel }) {
  const { colors, font, spacing, radius } = useTheme()
  const isMobile = useIsMobile()

  const canvasRef = useRef(null)
  const pdfDocRef = useRef(null)
  const vpRef     = useRef(null)   // current viewport — has convertToPdfPoint
  const pageRef   = useRef(null)
  const inputRef  = useRef(null)

  const [pageCount,   setPageCount]   = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [scale,       setScale]       = useState(1.2)
  const [loading,     setLoading]     = useState(true)
  const [blocks,      setBlocks]      = useState([])
  const [selected,    setSelected]    = useState(null)
  const [editingIdx,  setEditingIdx]  = useState(null)
  const [inputVal,    setInputVal]    = useState('')
  const [edits,       setEdits]       = useState({})  // blockIdx → newStr

  // Load PDF
  useEffect(() => {
    if (!pdfBytes) return
    pdfjsLib.getDocument({ data: safeBuffer(pdfBytes) }).promise
      .then(doc => { pdfDocRef.current = doc; setPageCount(doc.numPages) })
      .catch(console.error)
  }, [pdfBytes])

  // Render page
  const renderPage = useCallback(async (pageNum, sc) => {
    const doc = pdfDocRef.current
    if (!doc || !canvasRef.current) return
    setLoading(true)

    const page = await doc.getPage(pageNum)
    const vp   = page.getViewport({ scale: sc })
    vpRef.current   = vp
    pageRef.current = page

    const canvas  = canvasRef.current
    canvas.width  = Math.round(vp.width)
    canvas.height = Math.round(vp.height)

    await page.render({
      canvasContext: canvas.getContext('2d'),
      viewport: vp,
    }).promise

    // Build blocks using viewport.convertToPdfPoint for accurate mapping
    const content = await page.getTextContent()
    const built   = []

    for (let i = 0; i < content.items.length; i++) {
      const item = content.items[i]
      if (!item.str || !item.str.trim()) continue

      // Get canvas-space coords from PDF.js transform
      const t  = pdfjsLib.Util.transform(vp.transform, item.transform)
      const ch = Math.abs(item.height * sc)
      const cw = Math.abs(item.width  * sc)
      if (cw < 2 || ch < 2) continue

      const canvasX = t[4]
      const canvasY = t[5] - ch   // top of glyph in canvas space

      // THE KEY FIX: use viewport.convertToPdfPoint to get exact PDF coords
      // convertToPdfPoint takes canvas-space x,y → PDF-space x,y
      // PDF space: origin bottom-left, y increases UP
      const [pdfX, pdfBaseline] = vp.convertToPdfPoint(canvasX, t[5])
      // pdfBaseline is the BASELINE y in PDF points (what pdf-lib drawText needs)

      built.push({
        str:        item.str,
        // Canvas display coords
        cx: Math.round(canvasX),
        cy: Math.round(canvasY),
        cw: Math.round(cw) + 2,
        ch: Math.round(ch) + 2,
        // PDF-space coords (correct, via convertToPdfPoint)
        pdfX,
        pdfBaseline,              // baseline y from bottom — use directly in drawText
        pdfFontSize: item.height, // font size in PDF points
        pdfWidth:    item.width,
        pdfHeight:   item.height,
      })
    }

    setBlocks(built)
    setLoading(false)
  }, [])

  useEffect(() => {
    if (pageCount > 0) {
      setEdits({})
      setSelected(null)
      setEditingIdx(null)
      renderPage(currentPage, scale)
    }
  }, [currentPage, scale, pageCount, renderPage])

  // Draw edit overlays on canvas
  const drawOverlays = useCallback((currentEdits, sel) => {
    const canvas = canvasRef.current
    const vp     = vpRef.current
    const page   = pageRef.current
    if (!canvas || !vp || !page) return

    const ctx = canvas.getContext('2d')

    // Re-render clean page first
    page.render({ canvasContext: ctx, viewport: vp }).promise.then(() => {
      // Draw white rect + new text for each edit
      for (const [idxStr, newStr] of Object.entries(currentEdits)) {
        const b = blocks[parseInt(idxStr)]
        if (!b) continue
        // White out original
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(b.cx - 1, b.cy - 1, b.cw + 2, b.ch + 3)
        // Draw replacement
        ctx.fillStyle   = '#000000'
        ctx.font        = `${b.ch - 2}px Arial, sans-serif`
        ctx.textBaseline = 'top'
        ctx.fillText(newStr, b.cx, b.cy)
        // Yellow dot
        ctx.fillStyle = '#f59e0b'
        ctx.beginPath()
        ctx.arc(b.cx + b.cw - 2, b.cy + 4, 4, 0, Math.PI * 2)
        ctx.fill()
      }
      // Draw selection
      if (sel !== null && blocks[sel]) {
        const b = blocks[sel]
        ctx.strokeStyle = colors.accent
        ctx.lineWidth   = 2
        ctx.setLineDash([4, 3])
        ctx.strokeRect(b.cx - 2, b.cy - 2, b.cw + 4, b.ch + 4)
        ctx.setLineDash([])
        ctx.fillStyle = 'rgba(0,102,255,0.10)'
        ctx.fillRect(b.cx - 2, b.cy - 2, b.cw + 4, b.ch + 4)
      }
    })
  }, [blocks, colors.accent])

  useEffect(() => {
    if (!loading) drawOverlays(edits, selected)
  }, [selected, loading, drawOverlays, edits])

  // Hit test
  const hitTest = useCallback((clientX, clientY) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const sx   = canvas.width  / rect.width
    const sy   = canvas.height / rect.height
    const cx   = (clientX - rect.left) * sx
    const cy   = (clientY - rect.top)  * sy
    for (let i = blocks.length - 1; i >= 0; i--) {
      const b = blocks[i]
      if (cx >= b.cx - 4 && cx <= b.cx + b.cw + 4 &&
          cy >= b.cy - 4 && cy <= b.cy + b.ch + 6) return i
    }
    return null
  }, [blocks])

  const openEdit = (idx) => {
    const cur = edits[idx] !== undefined ? edits[idx] : blocks[idx].str
    setEditingIdx(idx)
    setInputVal(cur)
    setTimeout(() => inputRef.current?.focus(), 60)
  }

  const handleClick = useCallback((e) => {
    if (loading) return
    const idx = hitTest(e.clientX, e.clientY)
    if (idx === null) { setSelected(null); setEditingIdx(null); return }
    if (selected === idx) openEdit(idx)
    else setSelected(idx)
  }, [loading, hitTest, selected, edits, blocks])

  const lastTap = useRef(0)
  const handleTouch = useCallback((e) => {
    e.preventDefault()
    const now  = Date.now()
    const t    = e.changedTouches[0]
    const idx  = hitTest(t.clientX, t.clientY)
    if (idx === null) { setSelected(null); setEditingIdx(null); return }
    if (now - lastTap.current < 350 || selected === idx) openEdit(idx)
    else setSelected(idx)
    lastTap.current = now
  }, [hitTest, selected, edits, blocks])

  const commitEdit = useCallback(() => {
    if (editingIdx === null) return
    const newEdits = { ...edits }
    if (inputVal === blocks[editingIdx].str) delete newEdits[editingIdx]
    else newEdits[editingIdx] = inputVal
    setEdits(newEdits)
    setEditingIdx(null)
    setSelected(editingIdx)
    drawOverlays(newEdits, editingIdx)
  }, [editingIdx, inputVal, edits, blocks, drawOverlays])

  // Save — use the PDF-space coords from convertToPdfPoint
  const handleSave = useCallback(() => {
    const entries = Object.entries(edits)
    if (!entries.length) { onCancel(); return }

    const editList = entries.map(([idxStr, newText]) => {
      const b = blocks[parseInt(idxStr)]
      return {
        pageIndex:  currentPage - 1,
        // These coords came from viewport.convertToPdfPoint — they are correct
        pdfX:       b.pdfX,
        pdfBaseline: b.pdfBaseline,  // baseline y in PDF pts from bottom
        pdfFontSize: b.pdfFontSize,
        pdfWidth:    b.pdfWidth,
        pdfHeight:   b.pdfHeight,
        newText,
        fontColor:  '#000000',
      }
    })
    onSave(editList)
  }, [edits, blocks, currentPage, onSave, onCancel])

  const editCount = Object.keys(edits).length
  const tb = {
    background: 'none', border: 'none', cursor: 'pointer',
    color: colors.text, display: 'flex', alignItems: 'center',
    justifyContent: 'center', minWidth: '40px', height: '40px',
    borderRadius: radius.sm, padding: 0, flexShrink: 0,
  }

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100%', fontFamily: font.family, background: colors.bg }}>
      {/* Toolbar */}
      <div style={{ display:'flex', alignItems:'center', gap: spacing[2], padding:`0 ${spacing[3]}`, height:'52px', background: colors.surface, borderBottom:`1px solid ${colors.border}`, flexShrink:0, overflowX:'auto', scrollbarWidth:'none' }}>
        <button onClick={() => { setCurrentPage(p => Math.max(1,p-1)); setEdits({}); setSelected(null) }} disabled={currentPage<=1} style={tb}><ChevronLeft size={18}/></button>
        <span style={{ fontSize: font.size.base, color: colors.text, whiteSpace:'nowrap', flexShrink:0 }}>{currentPage} / {pageCount}</span>
        <button onClick={() => { setCurrentPage(p => Math.min(pageCount,p+1)); setEdits({}); setSelected(null) }} disabled={currentPage>=pageCount} style={tb}><ChevronRight size={18}/></button>
        <div style={{ flex:1 }}/>
        <button onClick={() => setScale(s => Math.max(0.5,+(s-0.2).toFixed(2)))} style={tb}><ZoomOut size={18}/></button>
        <span style={{ fontSize: font.size.sm, color: colors.textMuted, minWidth:'36px', textAlign:'center' }}>{Math.round(scale*100)}%</span>
        <button onClick={() => setScale(s => Math.min(3,+(s+0.2).toFixed(2)))} style={tb}><ZoomIn size={18}/></button>
        <div style={{ width:1, background: colors.border, height:24, flexShrink:0 }}/>
        <button onClick={onCancel} style={{ ...tb, color: colors.textMuted }}>
          <X size={18}/>
          {!isMobile && <span style={{ marginLeft:4, fontSize: font.size.base }}>Cancel</span>}
        </button>
        <button onClick={handleSave} disabled={loading}
          style={{ display:'flex', alignItems:'center', gap:4, padding:`0 ${spacing[3]}`, height:36, minWidth:72,
            background: editCount > 0 ? colors.accent : colors.surface,
            border: editCount > 0 ? 'none' : `1px solid ${colors.border}`,
            color: editCount > 0 ? '#fff' : colors.textMuted,
            borderRadius: radius.md, cursor: editCount > 0 ? 'pointer' : 'default',
            fontSize: font.size.base, fontFamily: font.family, fontWeight:600, flexShrink:0 }}>
          <CheckCircle size={16}/>
          {isMobile ? 'Save' : `Save${editCount > 0 ? ` (${editCount})` : ''}`}
        </button>
      </div>

      {/* Hint */}
      <div style={{ background:`${colors.accent}10`, borderBottom:`1px solid ${colors.accent}20`, padding:`${spacing[2]} ${spacing[4]}`, fontSize: font.size.sm, color: colors.textMuted, flexShrink:0 }}>
        {isMobile ? 'Tap to select · Tap again to edit · Yellow = changed'
                  : 'Click to select · Click again to edit · Yellow dot = changed'}
      </div>

      {/* Canvas */}
      <div style={{ flex:1, overflow:'auto', display:'flex', justifyContent:'center', alignItems:'flex-start', padding: isMobile ? 0 : spacing[4], background:'#525659', WebkitOverflowScrolling:'touch', position:'relative' }}>
        {loading && (
          <div style={{ position:'absolute', inset:0, background:'rgba(0,0,0,0.4)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:20, color:'#fff', fontSize: font.size.base }}>
            Loading…
          </div>
        )}
        <canvas ref={canvasRef}
          style={{ display:'block', cursor: loading ? 'wait' : 'crosshair', boxShadow:'0 4px 32px rgba(0,0,0,0.5)', width: isMobile ? '100vw' : undefined, maxWidth:'100%' }}
          onClick={handleClick}
          onTouchEnd={handleTouch}
        />
      </div>

      {/* Edit input */}
      {editingIdx !== null && blocks[editingIdx] && (
        <div style={{ position:'fixed', bottom:0, left:0, right:0, background: colors.surface, borderTop:`2px solid ${colors.accent}`, padding:`${spacing[3]} ${spacing[4]}`, paddingBottom:`calc(${spacing[3]} + env(safe-area-inset-bottom))`, zIndex:300, display:'flex', flexDirection:'column', gap: spacing[2], boxShadow:'0 -4px 24px rgba(0,0,0,0.2)' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
            <span style={{ fontSize: font.size.sm, color: colors.textMuted }}>
              Original: <em style={{ color: colors.text }}>{blocks[editingIdx].str}</em>
            </span>
            <button onClick={() => setEditingIdx(null)} style={{ background:'none', border:'none', cursor:'pointer', color: colors.textMuted, minWidth:'44px', height:'44px', display:'flex', alignItems:'center', justifyContent:'center' }}>
              <X size={16}/>
            </button>
          </div>
          <textarea ref={inputRef} value={inputVal} onChange={e => setInputVal(e.target.value)} rows={2}
            style={{ width:'100%', fontSize:'16px', fontFamily: font.family, background: colors.inputBg, border:`1.5px solid ${colors.accent}`, color: colors.text, borderRadius: radius.md, padding: spacing[3], outline:'none', resize:'none', boxSizing:'border-box' }}
            onKeyDown={e => { if (e.key==='Enter' && !e.shiftKey) { e.preventDefault(); commitEdit() } if (e.key==='Escape') setEditingIdx(null) }}
          />
          <div style={{ display:'flex', gap: spacing[2] }}>
            <button onClick={() => setEditingIdx(null)} style={{ flex:1, minHeight:44, background:'none', border:`1px solid ${colors.border}`, color: colors.text, borderRadius: radius.md, fontSize: font.size.base, cursor:'pointer', fontFamily: font.family }}>Cancel</button>
            <button onClick={commitEdit} style={{ flex:2, minHeight:44, background: colors.accent, border:'none', color:'#fff', borderRadius: radius.md, fontSize: font.size.base, fontWeight:600, cursor:'pointer', fontFamily: font.family }}>Done</button>
          </div>
        </div>
      )}
    </div>
  )
}
