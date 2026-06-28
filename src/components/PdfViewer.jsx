import {
  useEffect, useRef, useState, useCallback, forwardRef, useImperativeHandle
} from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import { safeBuffer } from '../hooks/useSafeBuffer'
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { useIsMobile } from '../hooks/useMediaQuery'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl

const MIN_SCALE = 0.4
const MAX_SCALE = 3.0
const SCALE_STEP = 0.2
const THUMBNAIL_SCALE = 0.18

const PdfViewer = forwardRef(function PdfViewer(
  { pdfBytes, textEdits = [], onTextEditChange, readOnly = false },
  ref
) {
  const { colors, font, radius, spacing, transition } = useTheme()
  const isMobile = useIsMobile()

  const [pdfDoc, setPdfDoc] = useState(null)
  const [pageCount, setPageCount] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [scale, setScale] = useState(isMobile ? 1.0 : 1.2)
  const [thumbnails, setThumbnails] = useState([])
  const [textLayer, setTextLayer] = useState([])

  const mainCanvasRef = useRef(null)
  const renderTaskRef = useRef(null)
  const thumbCanvasRef = useRef(document.createElement('canvas'))

  useImperativeHandle(ref, () => ({
    goToPage: (n) => setCurrentPage(Math.max(1, Math.min(n, pageCount))),
    getPageCount: () => pageCount,
    getCurrentPage: () => currentPage,
  }), [pageCount, currentPage])

  // ── Load PDF ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!pdfBytes) return
    let cancelled = false
    const load = async () => {
      const data = safeBuffer(pdfBytes)
      const doc = await pdfjsLib.getDocument({ data: data }).promise
      if (cancelled) return
      setPdfDoc(doc)
      setPageCount(doc.numPages)
      setCurrentPage(1)
      setThumbnails([])
      if (!isMobile) generateThumbnails(doc)
    }
    load().catch(console.error)
    return () => { cancelled = true }
  }, [pdfBytes, isMobile])

  // ── Generate thumbnails (desktop only) ───────────────────────────────────
  const generateThumbnails = useCallback(async (doc) => {
    const tc = thumbCanvasRef.current
    const list = []
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const vp = page.getViewport({ scale: THUMBNAIL_SCALE })
      tc.width = vp.width
      tc.height = vp.height
      await page.render({ canvasContext: tc.getContext('2d'), viewport: vp }).promise
      list.push({ pageNum: i, dataUrl: tc.toDataURL() })
      setThumbnails([...list])
    }
  }, [])

  // ── Render main page ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!pdfDoc) return
    let cancelled = false

    const render = async () => {
      if (renderTaskRef.current) {
        renderTaskRef.current.cancel()
        renderTaskRef.current = null
      }
      const page = await pdfDoc.getPage(currentPage)
      const viewport = page.getViewport({ scale })
      const canvas = mainCanvasRef.current
      if (!canvas || cancelled) return
      canvas.width = viewport.width
      canvas.height = viewport.height
      const task = page.render({ canvasContext: canvas.getContext('2d'), viewport })
      renderTaskRef.current = task
      try {
        await task.promise
      } catch (e) {
        if (e?.name !== 'RenderingCancelledException') throw e
      }
      if (cancelled) return

      if (!readOnly) {
        const textContent = await page.getTextContent()
        const items = textContent.items.map(item => {
          const tx = pdfjsLib.Util.transform(viewport.transform, item.transform)
          return {
            str: item.str,
            x: tx[4],
            y: tx[5] - item.height * scale,
            width: item.width * scale,
            height: item.height * scale,
            fontSize: item.height * scale,
          }
        })
        setTextLayer(items)
      }
    }

    render().catch(console.error)
    return () => { cancelled = true }
  }, [pdfDoc, currentPage, scale, readOnly])

  // ── Fit-to-width on mobile when PDF first loads ───────────────────────────
  useEffect(() => {
    if (!pdfDoc || !isMobile) return
    pdfDoc.getPage(1).then(page => {
      const vp = page.getViewport({ scale: 1 })
      const screenWidth = window.innerWidth
      const fitScale = screenWidth / vp.width
      setScale(parseFloat(fitScale.toFixed(2)))
    })
  }, [pdfDoc, isMobile])

  const zoomIn = () => setScale(s => Math.min(MAX_SCALE, +(s + SCALE_STEP).toFixed(2)))
  const zoomOut = () => setScale(s => Math.max(MIN_SCALE, +(s - SCALE_STEP).toFixed(2)))

  // ── Styles ────────────────────────────────────────────────────────────────
  const s = {
    root: {
      display: 'flex',
      height: '100%',
      background: colors.bg,
      fontFamily: font.family,
      overflow: 'hidden',
    },

    // Thumbnail sidebar — hidden on mobile
    sidebar: {
      display: isMobile ? 'none' : 'flex',
      width: '112px',
      minWidth: '112px',
      background: colors.surface,
      borderRight: `1px solid ${colors.border}`,
      overflowY: 'auto',
      flexDirection: 'column',
      gap: spacing[2],
      padding: spacing[2],
    },

    thumb: (active) => ({
      cursor: 'pointer',
      borderRadius: radius.sm,
      border: `2px solid ${active ? colors.accent : colors.border}`,
      overflow: 'hidden',
      transition: transition.fast,
      background: colors.bg,
      position: 'relative',
    }),
    thumbImg: { width: '100%', display: 'block' },
    thumbLabel: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      textAlign: 'center',
      fontSize: font.size.xs,
      color: colors.textMuted,
      background: colors.overlay,
      padding: '2px 0',
    },

    main: {
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      minWidth: 0,
    },

    toolbar: {
      display: 'flex',
      alignItems: 'center',
      gap: spacing[2],
      padding: isMobile
        ? `0 ${spacing[3]}`
        : `0 ${spacing[4]}`,
      height: '48px',
      background: colors.surface,
      borderBottom: `1px solid ${colors.border}`,
      flexShrink: 0,
      overflowX: 'auto',
      scrollbarWidth: 'none',
    },

    // All toolbar buttons: 44×44 min touch target
    iconBtn: {
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      color: colors.text,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: '44px',
      height: '44px',
      borderRadius: radius.sm,
      transition: transition.fast,
      flexShrink: 0,
    },

    pageInput: {
      width: '48px',
      textAlign: 'center',
      background: colors.inputBg,
      border: `1px solid ${colors.border}`,
      color: colors.text,
      borderRadius: radius.sm,
      // 16px prevents iOS zoom
      fontSize: '16px',
      fontFamily: font.family,
      height: '36px',
      padding: `0 ${spacing[1]}`,
    },

    pageOf: {
      fontSize: font.size.base,
      color: colors.textMuted,
      whiteSpace: 'nowrap',
      flexShrink: 0,
    },

    scaleLabel: {
      fontSize: font.size.base,
      color: colors.textMuted,
      minWidth: '44px',
      textAlign: 'center',
      flexShrink: 0,
    },

    canvasWrapper: {
      flex: 1,
      overflow: 'auto',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'flex-start',
      // No side padding on mobile — PDF fills full width
      padding: isMobile ? 0 : spacing[6],
      background: colors.bg,
      position: 'relative',
      WebkitOverflowScrolling: 'touch',
    },

    canvasContainer: {
      position: 'relative',
      boxShadow: isMobile ? 'none' : colors.shadow,
      lineHeight: 0,
      // On mobile let canvas determine its own width
      width: isMobile ? '100%' : 'auto',
    },

    canvas: {
      display: 'block',
      // Fill container width on mobile
      width: isMobile ? '100%' : undefined,
      height: isMobile ? 'auto' : undefined,
    },

    textOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      pointerEvents: readOnly ? 'none' : 'auto',
    },

    textItem: (item) => ({
      position: 'absolute',
      left: `${item.x}px`,
      top: `${item.y}px`,
      width: `${item.width}px`,
      minHeight: `${item.height}px`,
      // Minimum 16px to prevent iOS zoom, but respect larger sizes
      fontSize: `${Math.max(16, item.fontSize)}px`,
      fontFamily: font.mono,
      color: 'transparent',
      background: 'transparent',
      border: 'none',
      outline: 'none',
      resize: 'none',
      overflow: 'hidden',
      lineHeight: 1,
      padding: 0,
      margin: 0,
      cursor: 'text',
      whiteSpace: 'pre',
    }),
  }

  return (
    <div style={s.root}>
      {/* Thumbnail sidebar — desktop only */}
      <div style={s.sidebar}>
        {thumbnails.map(({ pageNum, dataUrl }) => (
          <div
            key={pageNum}
            style={s.thumb(pageNum === currentPage)}
            onClick={() => setCurrentPage(pageNum)}
          >
            <img src={dataUrl} alt={`Page ${pageNum}`} style={s.thumbImg} />
            <span style={s.thumbLabel}>{pageNum}</span>
          </div>
        ))}
      </div>

      {/* Main viewer */}
      <div style={s.main}>
        {/* Viewer toolbar */}
        <div style={s.toolbar}>
          <button
            style={s.iconBtn}
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={20} />
          </button>

          <input
            style={s.pageInput}
            type="number"
            inputMode="numeric"
            min={1}
            max={pageCount}
            value={currentPage}
            onChange={e => {
              const n = parseInt(e.target.value)
              if (!isNaN(n)) setCurrentPage(Math.max(1, Math.min(n, pageCount)))
            }}
          />
          <span style={s.pageOf}>/ {pageCount}</span>

          <button
            style={s.iconBtn}
            onClick={() => setCurrentPage(p => Math.min(pageCount, p + 1))}
            disabled={currentPage >= pageCount}
            aria-label="Next page"
          >
            <ChevronRight size={20} />
          </button>

          <div style={{ flex: 1, minWidth: spacing[2] }} />

          <button style={s.iconBtn} onClick={zoomOut} aria-label="Zoom out">
            <ZoomOut size={20} />
          </button>
          <span style={s.scaleLabel}>{Math.round(scale * 100)}%</span>
          <button style={s.iconBtn} onClick={zoomIn} aria-label="Zoom in">
            <ZoomIn size={20} />
          </button>
        </div>

        {/* Canvas + text layer */}
        <div style={s.canvasWrapper}>
          <div style={s.canvasContainer}>
            <canvas ref={mainCanvasRef} style={s.canvas} />

            {!readOnly && (
              <div style={s.textOverlay}>
                {textLayer.map((item, i) => {
                  const editVal = textEdits[`${currentPage - 1}:${i}`]
                  return (
                    <textarea
                      key={i}
                      style={{
                        ...s.textItem(item),
                        color: editVal !== undefined ? colors.accent : 'transparent',
                        background: editVal !== undefined ? 'rgba(0,102,255,0.06)' : 'rgba(0,102,255,0)',
                      }}
                      value={editVal !== undefined
                        ? (typeof editVal === 'object' ? editVal.val : editVal)
                        : item.str}
                      onChange={e =>
                        onTextEditChange?.(`${currentPage - 1}:${i}`, e.target.value, item)
                      }
                      onFocus={() => {
                        if (editVal === undefined)
                          onTextEditChange?.(`${currentPage - 1}:${i}`, item.str, item)
                      }}
                      rows={1}
                      spellCheck={false}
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
