import {
  useEffect, useRef, useState, useCallback, forwardRef, useImperativeHandle
} from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { useIsMobile } from '../hooks/useMediaQuery'
import { safeBuffer } from '../hooks/useSafeBuffer'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl

const MIN_SCALE = 0.4
const MAX_SCALE = 3.0
const SCALE_STEP = 0.2

const PdfViewer = forwardRef(function PdfViewer(
  { pdfBytes, textEdits, onTextEditChange, readOnly },
  ref
) {
  textEdits = textEdits || {}
  readOnly  = readOnly === true || readOnly === 1 ? true : !readOnly ? false : Boolean(readOnly && readOnly !== 'false')

  const { colors, font, radius, spacing, transition } = useTheme()
  const isMobile = useIsMobile()

  const [pdfDoc,      setPdfDoc]      = useState(null)
  const [pageCount,   setPageCount]   = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [scale,       setScale]       = useState(1.2)
  const [thumbnails,  setThumbnails]  = useState([])
  const [textItems,   setTextItems]   = useState([])
  const [canvasW,     setCanvasW]     = useState(0)
  const [canvasH,     setCanvasH]     = useState(0)

  const canvasRef      = useRef(null)
  const renderTaskRef  = useRef(null)
  const thumbCanvas    = useRef(document.createElement('canvas'))

  useImperativeHandle(ref, () => ({
    goToPage:       n  => setCurrentPage(Math.max(1, Math.min(n, pageCount))),
    getPageCount:   ()  => pageCount,
    getCurrentPage: ()  => currentPage,
  }), [pageCount, currentPage])

  // Load PDF
  useEffect(() => {
    if (!pdfBytes) return
    let dead = false
    pdfjsLib.getDocument({ data: safeBuffer(pdfBytes) }).promise.then(doc => {
      if (dead) return
      setPdfDoc(doc)
      setPageCount(doc.numPages)
      setCurrentPage(1)
      setThumbnails([])
      setTextItems([])
      if (!isMobile) makeThumbs(doc)
    }).catch(console.error)
    return () => { dead = true }
  }, [pdfBytes])

  // Thumbnails
  const makeThumbs = useCallback(async (doc) => {
    const tc   = thumbCanvas.current
    const list = []
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const vp   = page.getViewport({ scale: 0.18 })
      tc.width   = vp.width
      tc.height  = vp.height
      await page.render({ canvasContext: tc.getContext('2d'), viewport: vp }).promise
      list.push({ pageNum: i, dataUrl: tc.toDataURL() })
      setThumbnails([...list])
    }
  }, [])

  // Fit to width on mobile
  useEffect(() => {
    if (!pdfDoc || !isMobile) return
    pdfDoc.getPage(1).then(page => {
      const vp = page.getViewport({ scale: 1 })
      setScale(parseFloat((window.innerWidth / vp.width).toFixed(2)))
    })
  }, [pdfDoc, isMobile])

  // Render page + build text items
  useEffect(() => {
    if (!pdfDoc) return
    let dead = false

    const go = async () => {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel()
        renderTaskRef.current = null
      }

      const page     = await pdfDoc.getPage(currentPage)
      const vp       = page.getViewport({ scale })
      const canvas   = canvasRef.current
      if (!canvas || dead) return

      canvas.width  = vp.width
      canvas.height = vp.height
      setCanvasW(vp.width)
      setCanvasH(vp.height)

      const task = page.render({ canvasContext: canvas.getContext('2d'), viewport: vp })
      renderTaskRef.current = task
      try { await task.promise } catch (e) {
        if (e && e.name === 'RenderingCancelledException') return
        throw e
      }
      if (dead) return

      // Build text items in canvas pixel coordinates
      const content = await page.getTextContent()
      const items   = []
      for (const item of content.items) {
        if (!item.str || !item.str.trim()) continue
        // Transform from PDF space to canvas pixel space
        const t = pdfjsLib.Util.transform(vp.transform, item.transform)
        // t[4]=x, t[5]=y of the baseline in canvas coords (y down from top)
        const fw = Math.abs(item.width  * scale)
        const fh = Math.abs(item.height * scale)
        if (fw < 2 || fh < 2) continue
        items.push({
          str:    item.str,
          x:      Math.round(t[4]),
          y:      Math.round(t[5] - fh),   // top of glyph
          w:      Math.round(fw) + 8,
          h:      Math.round(fh) + 4,
          fs:     Math.max(Math.round(item.height * scale), 10),
        })
      }
      setTextItems(items)
    }

    go().catch(console.error)
    return () => { dead = true }
  }, [pdfDoc, currentPage, scale])

  const zoomIn  = () => setScale(s => Math.min(MAX_SCALE, +(s + SCALE_STEP).toFixed(2)))
  const zoomOut = () => setScale(s => Math.max(MIN_SCALE, +(s - SCALE_STEP).toFixed(2)))

  // On mobile the canvas is CSS-scaled: width:100vw but pixel width=canvasW
  // The overlay must scale the same way so text positions line up
  const cssScale = (isMobile && canvasW > 0) ? window.innerWidth / canvasW : 1

  return (
    <div style={{ display:'flex', height:'100%', background:colors.bg, fontFamily:font.family, overflow:'hidden' }}>

      {/* Thumbnail sidebar — desktop only */}
      {!isMobile && (
        <div style={{ width:'112px', minWidth:'112px', background:colors.surface, borderRight:`1px solid ${colors.border}`, overflowY:'auto', display:'flex', flexDirection:'column', gap:spacing[2], padding:spacing[2] }}>
          {thumbnails.map(({ pageNum, dataUrl }) => (
            <div key={pageNum}
              onClick={() => setCurrentPage(pageNum)}
              style={{ cursor:'pointer', borderRadius:radius.sm, border:`2px solid ${pageNum === currentPage ? colors.accent : colors.border}`, overflow:'hidden', background:colors.bg, position:'relative' }}>
              <img src={dataUrl} alt={`Page ${pageNum}`} style={{ width:'100%', display:'block' }} />
              <span style={{ position:'absolute', bottom:0, left:0, right:0, textAlign:'center', fontSize:'10px', color:colors.textMuted, background:colors.overlay, padding:'2px 0' }}>{pageNum}</span>
            </div>
          ))}
        </div>
      )}

      {/* Main */}
      <div style={{ flex:1, display:'flex', flexDirection:'column', overflow:'hidden', minWidth:0 }}>

        {/* Toolbar */}
        <div style={{ display:'flex', alignItems:'center', gap:spacing[2], padding:isMobile ? `0 ${spacing[3]}` : `0 ${spacing[4]}`, height:'48px', background:colors.surface, borderBottom:`1px solid ${colors.border}`, flexShrink:0, overflowX:'auto', scrollbarWidth:'none' }}>
          <button aria-label="Prev" disabled={currentPage <= 1}
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            style={{ background:'none', border:'none', cursor:'pointer', color:colors.text, display:'flex', alignItems:'center', justifyContent:'center', minWidth:'44px', height:'44px', borderRadius:radius.sm }}>
            <ChevronLeft size={20} />
          </button>

          <input type="number" inputMode="numeric" min={1} max={pageCount} value={currentPage}
            onChange={e => { const n = parseInt(e.target.value); if (!isNaN(n)) setCurrentPage(Math.max(1, Math.min(n, pageCount))) }}
            style={{ width:'48px', textAlign:'center', background:colors.inputBg, border:`1px solid ${colors.border}`, color:colors.text, borderRadius:radius.sm, fontSize:'16px', fontFamily:font.family, height:'36px', padding:`0 ${spacing[1]}` }} />
          <span style={{ fontSize:font.size.base, color:colors.textMuted, whiteSpace:'nowrap', flexShrink:0 }}>/ {pageCount}</span>

          <button aria-label="Next" disabled={currentPage >= pageCount}
            onClick={() => setCurrentPage(p => Math.min(pageCount, p + 1))}
            style={{ background:'none', border:'none', cursor:'pointer', color:colors.text, display:'flex', alignItems:'center', justifyContent:'center', minWidth:'44px', height:'44px', borderRadius:radius.sm }}>
            <ChevronRight size={20} />
          </button>

          <div style={{ flex:1 }} />

          <button aria-label="Zoom out" onClick={zoomOut}
            style={{ background:'none', border:'none', cursor:'pointer', color:colors.text, display:'flex', alignItems:'center', justifyContent:'center', minWidth:'44px', height:'44px', borderRadius:radius.sm }}>
            <ZoomOut size={20} />
          </button>
          <span style={{ fontSize:font.size.base, color:colors.textMuted, minWidth:'44px', textAlign:'center', flexShrink:0 }}>{Math.round(scale * 100)}%</span>
          <button aria-label="Zoom in" onClick={zoomIn}
            style={{ background:'none', border:'none', cursor:'pointer', color:colors.text, display:'flex', alignItems:'center', justifyContent:'center', minWidth:'44px', height:'44px', borderRadius:radius.sm }}>
            <ZoomIn size={20} />
          </button>
        </div>

        {/* Canvas area */}
        <div style={{ flex:1, overflow:'auto', display:'flex', justifyContent:'center', alignItems:'flex-start', padding: isMobile ? 0 : spacing[6], background:colors.bg, WebkitOverflowScrolling:'touch' }}>

          {/* Container: sized to canvas pixels, overlay inside uses same coordinate space */}
          <div style={{ position:'relative', flexShrink:0, width: isMobile ? `${window.innerWidth}px` : `${canvasW}px`, height: isMobile ? `${Math.round(canvasH * cssScale)}px` : `${canvasH}px`, boxShadow: isMobile ? 'none' : colors.shadow }}>

            <canvas ref={canvasRef}
              style={{ display:'block', width: isMobile ? `${window.innerWidth}px` : `${canvasW}px`, height: isMobile ? `${Math.round(canvasH * cssScale)}px` : `${canvasH}px` }} />

            {/* Text overlay — only active when Edit Text panel is open */}
            {!readOnly && textItems.length > 0 && (
              <div style={{
                position:        'absolute',
                top:             0,
                left:            0,
                width:           `${canvasW}px`,
                height:          `${canvasH}px`,
                transformOrigin: 'top left',
                transform:       `scale(${cssScale})`,
                pointerEvents:   'auto',
              }}>
                {textItems.map((item, i) => {
                  const key      = `${currentPage - 1}:${i}`
                  const stored   = textEdits[key]
                  const isEdited = stored !== undefined
                  const val      = isEdited
                    ? (typeof stored === 'object' ? stored.val : stored)
                    : item.str

                  return (
                    <textarea
                      key={key}
                      value={val}
                      rows={1}
                      spellCheck={false}
                      onChange={e => onTextEditChange && onTextEditChange(key, e.target.value, item)}
                      onFocus={() => {
                        if (!isEdited && onTextEditChange) onTextEditChange(key, item.str, item)
                      }}
                      style={{
                        position:    'absolute',
                        left:        `${item.x}px`,
                        top:         `${item.y}px`,
                        width:       `${item.w}px`,
                        minHeight:   `${item.h}px`,
                        fontSize:    `${item.fs}px`,
                        fontFamily:  'inherit',
                        lineHeight:  1.2,
                        padding:     '1px 2px',
                        margin:      0,
                        boxSizing:   'border-box',
                        resize:      'none',
                        overflow:    'hidden',
                        whiteSpace:  'pre-wrap',
                        wordBreak:   'break-word',
                        borderRadius:'2px',
                        border:      isEdited
                          ? `1.5px solid ${colors.accent}`
                          : '1.5px solid rgba(0,102,255,0.35)',
                        background:  isEdited
                          ? 'rgba(0,102,255,0.15)'
                          : 'rgba(0,102,255,0.07)',
                        color:       '#000000',
                        outline:     'none',
                        cursor:      'text',
                        zIndex:      10,
                        pointerEvents: 'auto',
                        WebkitUserSelect: 'text',
                        userSelect:  'text',
                        touchAction: 'manipulation',
                      }}
                    />
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
})

export default PdfViewer
