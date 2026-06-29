import SignPanel from '../components/tools/SignPanel'
import ProtectPanel from '../components/tools/ProtectPanel'
import UnlockPanel from '../components/tools/UnlockPanel'
import EditTextPanel from '../components/tools/EditTextPanel'
import ImageToPdfPanel from '../components/tools/ImageToPdfPanel'
import PdfToImagesPanel from '../components/tools/PdfToImagesPanel'
import ImageCompressPanel from '../components/tools/ImageCompressPanel'
import QrCodePanel from '../components/tools/QrCodePanel'
import MergePanel from '../components/tools/MergePanel'

import { useLocation } from 'react-router-dom'
import { useState, useRef, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import { AlignLeft, Camera, CheckCircle, Download, Droplets, FileText, Hash, Image, Layers, Lock, Minimize2, Moon, PenTool, QrCode, RotateCw, ScanText, Scissors, Sun, Undo2, Unlock, Upload, X } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { useIsMobile } from '../hooks/useMediaQuery'
import PdfViewer from '../components/PdfViewer'
import PdfTextEditor from '../components/PdfTextEditor'
import ToolPanel from '../components/ToolPanel'
import { useWorker } from '../hooks/useWorker'
import { safeBuffer } from '../hooks/useSafeBuffer'

// ── Worker factories ───────────────────────────────────────────────────────────

  new Worker('/workers/mupdf.worker.js')

// ── Tool registry ─────────────────────────────────────────────────────────────
const TOOLS = [
  { id: 'compress', label: 'Compress', icon: Minimize2, serverOnly: true },
  { id: 'merge', label: 'Merge', icon: Layers },
  { id: 'split', label: 'Split', icon: Scissors },
  { id: 'rotate', label: 'Rotate', icon: RotateCw },
  { id: 'watermark', label: 'Watermark', icon: Droplets },
  { id: 'pageNumbers', label: 'Page Numbers', icon: Hash },
  { id: 'sign', label: 'Sign', icon: PenTool },
  { id: 'protect', label: 'Protect', icon: Lock },
  { id: 'unlock', label: 'Unlock', icon: Unlock },
  { id: 'editText', label: 'Edit Text', icon: FileText },
  { id: 'imageToPdf', label: 'Image to PDF', icon: Image },
  { id: 'pdfToImages', label: 'PDF to Images', icon: Image },
  { id: 'ocr', label: 'OCR', icon: ScanText, ownPage: true },
  { id: 'passport', label: 'Passport Photo', icon: Camera, ownPage: true },
  { id: 'imageCompress', label: 'Img Compress', icon: Minimize2 },
  { id: 'qrCode', label: 'QR Code', icon: QrCode },
  { id: 'wordCount', label: 'Word Count', icon: AlignLeft },
]

function downloadBytes(bytes, filename) {
  const blob = new Blob([bytes], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: filename })
  a.click()
  URL.revokeObjectURL(url)
}

// ── Editor ────────────────────────────────────────────────────────────────────
export default function Editor() {
  const { colors, font, radius, spacing, transition, mode, toggle } = useTheme()
  const isMobile = useIsMobile()

  const location = useLocation()

  useEffect(() => {
    if (location.state?.fileBytes) {
      const bytes = new Uint8Array(location.state.fileBytes)
      setPdfBytes(bytes)
      setFileName(location.state.fileName ?? 'document.pdf')
      // Clear state so refresh doesn't re-load
      window.history.replaceState({}, '')
    }
  }, [])

  const pdflibWorker = useWorker(() => new Worker(new URL("../workers/pdflib.worker.js", import.meta.url), { type: "module" }))
  const mupdfWorker = useWorker(() => new Worker("/workers/mupdf.worker.js"))

  const [pdfBytes, setPdfBytes] = useState(null)
  const [history, setHistory] = useState([])
  const [fileName, setFileName] = useState('document.pdf')
  const [busy, setBusy] = useState(false)
  const [busyMsg, setBusyMsg] = useState('')
  const [opQueue, setOpQueue] = useState([])
  const [activePanel, setActivePanel] = useState(null)
  const [textEdits,  setTextEdits]  = useState({})
  const [editTextMode, setEditTextMode] = useState(false)

  const viewerRef = useRef(null)
  const activeTool = TOOLS.find(t => t.id === activePanel)

  // ── Drop ──────────────────────────────────────────────────────────────────
  const onDrop = useCallback((accepted) => {
    const file = accepted[0]
    if (!file) return
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = (e) => {
      setPdfBytes(new Uint8Array(e.target.result))
      setHistory([])
      setOpQueue([])
      setTextEdits({})
    }
    reader.readAsArrayBuffer(file)
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    multiple: false,
    noClick: !!pdfBytes,
    noDrag: !!pdfBytes,
  })

  // ── History / undo ────────────────────────────────────────────────────────
  const snapshot = useCallback(() => {
    if (pdfBytes) setHistory(h => [...h.slice(-9), pdfBytes])
  }, [pdfBytes])

  const undo = useCallback(() => {
    if (!history.length) return
    setPdfBytes(history[history.length - 1])
    setHistory(h => h.slice(0, -1))
    setOpQueue(q => q.slice(0, -1))
  }, [history])

  // ── Run op ────────────────────────────────────────────────────────────────
  const runOp = useCallback(async (op, payload, label) => {
    snapshot()
    setBusy(true)
    setBusyMsg(`Applying: ${label}…`)
    try {
      // Always send a fresh Uint8Array — never send .buffer (may be detached or shared)
      const freshBytes = safeBuffer(pdfBytes)
      console.log('[runOp]', op, 'sending bytes:', freshBytes.byteLength, 'first4:', freshBytes[0], freshBytes[1], freshBytes[2], freshBytes[3])
      const result = await pdflibWorker.call(op, { ...payload, buffer: freshBytes })
      if (result?.unsupported) { alert(result.reason); return }
      if (result?.error)       { alert(`Error: ${result.error}`); return }
      // Worker returns ArrayBuffer — wrap in Uint8Array
      const next = result instanceof ArrayBuffer
        ? new Uint8Array(result)
        : result instanceof Uint8Array
        ? result
        : new Uint8Array(Object.values(result))
      console.log('[runOp]', op, 'result bytes:', next.byteLength, 'first4:', next[0], next[1], next[2], next[3])
      setPdfBytes(next)
      setOpQueue(q => [...q, { id: Date.now(), label }])
    } finally {
      setBusy(false)
      setBusyMsg('')
    }
  }, [pdfBytes, snapshot, pdflibWorker])

  const runSplit = useCallback(async (ranges) => {
    snapshot()
    setBusy(true)
    setBusyMsg('Splitting PDF…')
    try {
      const freshBytes = safeBuffer(pdfBytes)
      const results    = await pdflibWorker.call('split', { buffer: freshBytes, ranges })
      // results is ArrayBuffer[] — one per range
      const parts = Array.isArray(results) ? results : [results]
      if (!parts.length) { alert('No pages matched those ranges.'); return }
      const baseName = fileName.replace(/\.pdf$/i, '')
      parts.forEach((buf, i) => {
        const bytes = buf instanceof ArrayBuffer ? new Uint8Array(buf) : new Uint8Array(Object.values(buf))
        const blob  = new Blob([bytes], { type: 'application/pdf' })
        const url   = URL.createObjectURL(blob)
        const a     = Object.assign(document.createElement('a'), { href: url, download: `${baseName}-part${i + 1}.pdf` })
        a.click()
        URL.revokeObjectURL(url)
      })
      setOpQueue(q => [...q, { id: Date.now(), label: `Split → ${parts.length} file${parts.length > 1 ? 's' : ''}` }])
    } catch(e) {
      alert(`Split failed: ${e.message}`)
    } finally {
      setBusy(false)
      setBusyMsg('')
    }
  }, [pdfBytes, snapshot, pdflibWorker, fileName])


  const handleDownload = useCallback(() => {
    if (pdfBytes) downloadBytes(pdfBytes, fileName)
  }, [pdfBytes, fileName])

  const openPanel = (id) => setActivePanel(id)
  const closePanel = () => setActivePanel(null)

  // ── Styles ────────────────────────────────────────────────────────────────
  const TOPBAR_H = '52px'

  const s = {
    root: {
      height: '100dvh',   // dvh for mobile browsers with address bar
      display: 'flex',
      flexDirection: 'column',
      background: colors.bg,
      fontFamily: font.family,
      color: colors.text,
      overflow: 'hidden',
    },

    topbar: {
      display: 'flex',
      alignItems: 'center',
      height: TOPBAR_H,
      background: colors.surface,
      borderBottom: `1px solid ${colors.border}`,
      flexShrink: 0,
      zIndex: 10,
      // On mobile: logo + right controls fixed, tools scroll
      padding: isMobile ? `0 ${spacing[3]}` : `0 ${spacing[4]}`,
      gap: spacing[2],
    },

    logo: {
      fontSize: isMobile ? font.size.md : font.size.lg,
      fontWeight: font.weight.bold,
      color: colors.accent,
      letterSpacing: '-0.5px',
      flexShrink: 0,
    },

    // Horizontal-scrolling tools strip
    toolsRow: {
      display: 'flex',
      alignItems: 'center',
      gap: spacing[1],
      flex: 1,
      overflowX: 'auto',
      scrollbarWidth: 'none',
      // Hide scrollbar on webkit
      msOverflowStyle: 'none',
    },

    toolBtn: (active) => ({
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '5px',
      // 44px min height for touch
      minHeight: '44px',
      padding: isMobile
        ? `0 ${spacing[3]}`
        : `0 ${spacing[3]}`,
      background: active ? colors.accent : 'transparent',
      color: active ? colors.accentText : colors.text,
      border: 'none',
      borderRadius: radius.sm,
      cursor: 'pointer',
      fontSize: font.size.base,   // 14px — meets minimum
      fontFamily: font.family,
      fontWeight: font.weight.medium,
      whiteSpace: 'nowrap',
      transition: transition.fast,
      opacity: busy ? 0.5 : 1,
      flexShrink: 0,
    }),

    topbarRight: {
      display: 'flex',
      alignItems: 'center',
      gap: spacing[2],
      flexShrink: 0,
    },

    // 44×44 icon button
    iconBtn: {
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      color: colors.textMuted,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: '44px',
      height: '44px',
      borderRadius: radius.sm,
      transition: transition.fast,
    },

    undoBtn: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing[1],
      minWidth: '44px',
      height: '44px',
      padding: `0 ${spacing[3]}`,
      background: 'none',
      border: `1px solid ${colors.border}`,
      borderRadius: radius.sm,
      cursor: history.length ? 'pointer' : 'not-allowed',
      color: history.length ? colors.text : colors.textSubtle,
      fontSize: font.size.base,
      fontFamily: font.family,
      transition: transition.fast,
      // Hide label on mobile to save space
      ...(isMobile && { padding: 0, minWidth: '44px' }),
    },

    downloadBtn: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing[1],
      height: '44px',
      padding: `0 ${spacing[3]}`,
      background: colors.accent,
      border: 'none',
      borderRadius: radius.sm,
      cursor: pdfBytes ? 'pointer' : 'not-allowed',
      color: colors.accentText,
      fontSize: font.size.base,
      fontFamily: font.family,
      fontWeight: font.weight.semibold,
      opacity: pdfBytes ? 1 : 0.5,
      whiteSpace: 'nowrap',
      flexShrink: 0,
    },

    body: {
      flex: 1,
      overflow: 'hidden',
      position: 'relative',
    },

    dropzone: {
      height: 'calc(100% - 48px)',
      margin: isMobile ? spacing[4] : spacing[8],
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'column',
      gap: spacing[4],
      border: `2px dashed ${isDragActive ? colors.accent : colors.border}`,
      borderRadius: radius.lg,
      color: isDragActive ? colors.accent : colors.textMuted,
      transition: transition.base,
      cursor: 'pointer',
      background: isDragActive ? `${colors.accent}08` : 'transparent',
      // Full height on mobile
      ...(isMobile && { margin: spacing[3] }),
    },

    dropTitle: {
      fontSize: isMobile ? font.size.lg : font.size.xl,
      fontWeight: font.weight.semibold,
      color: colors.text,
      textAlign: 'center',
      padding: `0 ${spacing[4]}`,
    },

    dropSub: {
      fontSize: font.size.base,   // 14px minimum
      color: colors.textMuted,
      textAlign: 'center',
    },

    // Op queue — wraps on all screen sizes
    opQueue: {
      position: 'absolute',
      bottom: isMobile ? spacing[3] : spacing[4],
      left: '50%',
      transform: 'translateX(-50%)',
      display: 'flex',
      gap: spacing[2],
      flexWrap: 'wrap',
      justifyContent: 'center',
      zIndex: 20,
      pointerEvents: 'none',
      maxWidth: '90vw',
    },

    chip: {
      background: colors.chipBg,
      border: `1px solid ${colors.chipBorder}`,
      borderRadius: radius.full,
      padding: `${spacing[1]} ${spacing[3]}`,
      fontSize: font.size.base,   // 14px — readable on mobile
      color: colors.textMuted,
      fontFamily: font.family,
    },

    busyOverlay: {
      position: 'absolute',
      inset: 0,
      background: colors.overlay,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing[3],
      zIndex: 50,
      color: colors.text,
      fontSize: font.size.base,
    },

    spinner: {
      width: '36px',
      height: '36px',
      border: `3px solid ${colors.border}`,
      borderTop: `3px solid ${colors.accent}`,
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite',
    },
  }

  return (
    <div style={s.root}>
      {/* ── Top bar ─────────────────────────────────────────────────────── */}
      <div style={s.topbar}>
        <span style={s.logo}>QuickDocs</span>

        {/* Horizontally scrolling tool buttons */}
        <div style={s.toolsRow} className="qd-tools">
          {/* Hide ::-webkit-scrollbar */}
          <style>{`.qd-tools-row::-webkit-scrollbar{display:none}`}</style>
          {TOOLS.map(tool => {
            const Icon = tool.icon
            return (
              <button
                key={tool.id}
                style={s.toolBtn(activePanel === tool.id)}
                onClick={() => {
                  if (!pdfBytes && tool.id !== 'imageToPdf' && tool.id !== 'passport') return
                  if (tool.id === 'editText') { setEditTextMode(true); return }
                  if (!tool.ownPage) openPanel(tool.id)
                }}
                disabled={busy}
                title={tool.serverOnly ? `${tool.label} (requires internet)` : tool.label}
              >
                <Icon size={16} />
                {/* Hide text labels on very small screens — icon only */}
                {!isMobile && tool.label}
                {isMobile && (
                  <span style={{ fontSize: '11px', color: activePanel === tool.id ? colors.accentText : colors.textMuted }}>
                    {tool.label}
                  </span>
                )}
                {tool.serverOnly && (
                  <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: colors.warning, flexShrink: 0 }} />
                )}
              </button>
            )
          })}
        </div>

        {/* Right: theme toggle + undo + download */}
        <div style={s.topbarRight}>
          <button style={s.iconBtn} onClick={toggle} aria-label="Toggle theme">
            {mode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <button style={s.undoBtn} onClick={undo} disabled={!history.length} aria-label="Undo">
            <Undo2 size={16} />
            {!isMobile && ' Undo'}
          </button>

          <button style={s.downloadBtn} onClick={handleDownload} disabled={!pdfBytes} aria-label="Download">
            <Download size={16} />
            {!isMobile && ' Download'}
          </button>
        </div>
      </div>

      {/* ── Body ────────────────────────────────────────────────────────── */}
      <div style={s.body}>
        {!pdfBytes ? (
          <div {...getRootProps()} style={s.dropzone}>
            <input {...getInputProps()} />
            <Upload size={isMobile ? 36 : 48} style={{ opacity: 0.5 }} />
            <span style={s.dropTitle}>
              {isDragActive ? 'Drop your PDF here' : 'Upload a PDF to get started'}
            </span>
            <span style={s.dropSub}>
              {isMobile ? 'Tap to browse' : 'Drag & drop or click to browse'}
            </span>
          </div>
        ) : (
          <PdfViewer
            ref={viewerRef}
            pdfBytes={pdfBytes}
            textEdits={textEdits}
            onTextEditChange={(key, val, meta) => {
              // val may be a string (from onChange) or already {val,meta}
              const stored = typeof val === 'object' && val?.val !== undefined
                ? val
                : { val, meta }
              setTextEdits(prev => ({ ...prev, [key]: stored }))
            }}
            readOnly={!editTextMode}
          />
        )}

        {/* Op queue */}
        {opQueue.length > 0 && !editTextMode && (
          <div style={s.opQueue}>
            {opQueue.map(op => (
              <span key={op.id} style={s.chip}>{op.label}</span>
            ))}
          </div>
        )}

        {/* Floating edit bar — appears when text edit mode is active */}
        {editTextMode && (
          <div style={{
            position:       'fixed',
            bottom:         0,
            left:           0,
            right:          0,
            background:     colors.surface,
            borderTop:      `2px solid ${colors.accent}`,
            padding:        `${spacing[3]} ${spacing[4]}`,
            display:        'flex',
            alignItems:     'center',
            gap:            spacing[3],
            zIndex:         200,
            boxShadow:      '0 -4px 24px rgba(0,0,0,0.18)',
            paddingBottom:  'calc(env(safe-area-inset-bottom) + 12px)',
          }}>
            <div style={{ flex: 1 }}>
              <span style={{ fontSize: font.size.base, color: colors.text, fontWeight: font.weight.semibold }}>
                Text Edit Mode
              </span>
              {Object.keys(textEdits).length > 0 && (
                <span style={{ marginLeft: spacing[2], fontSize: font.size.sm, color: colors.accent }}>
                  {Object.keys(textEdits).length} change{Object.keys(textEdits).length > 1 ? 's' : ''}
                </span>
              )}
            </div>

            <button
              style={{
                background:   'none',
                border:       `1px solid ${colors.border}`,
                color:        colors.textMuted,
                borderRadius: radius.md,
                minHeight:    '44px',
                padding:      `0 ${spacing[4]}`,
                fontSize:     font.size.base,
                fontFamily:   font.family,
                cursor:       'pointer',
                display:      'flex',
                alignItems:   'center',
                gap:          spacing[2],
              }}
              onClick={() => {
                setTextEdits({})
                setEditTextMode(false)
              }}
            >
              <X size={16} /> Discard
            </button>

            <button
              style={{
                background:   Object.keys(textEdits).length > 0 ? colors.accent : colors.border,
                border:       'none',
                color:        '#fff',
                borderRadius: radius.md,
                minHeight:    '44px',
                padding:      `0 ${spacing[4]}`,
                fontSize:     font.size.base,
                fontFamily:   font.family,
                fontWeight:   font.weight.semibold,
                cursor:       Object.keys(textEdits).length > 0 ? 'pointer' : 'not-allowed',
                display:      'flex',
                alignItems:   'center',
                gap:          spacing[2],
              }}
              disabled={busy || Object.keys(textEdits).length === 0}
              onClick={() => {
                const edits = Object.entries(textEdits).map(([key, stored]) => {
                  const [pageIndex] = key.split(':').map(Number)
                  const meta = typeof stored === 'object' ? stored.meta : {}
                  const val  = typeof stored === 'object' ? stored.val  : stored
                  return {
                    pageIndex,
                    x:         meta.x        || 0,
                    y:         meta.y        || 0,
                    width:     meta.w        || meta.width  || 100,
                    height:    meta.h        || meta.height || 20,
                    newText:   val,
                    fontSize:  meta.fs       || meta.fontSize || 12,
                    fontColor: '#000000',
                  }
                })
                if (!edits.length) return
                runOp('editText', { edits }, `Edit text (${edits.length} block${edits.length > 1 ? 's' : ''})`)
                setTextEdits({})
                setEditTextMode(false)
              }}
            >
              <CheckCircle size={16} />
              Apply {Object.keys(textEdits).length > 0 ? `(${Object.keys(textEdits).length})` : ''}
            </button>
          </div>
        )}

        {/* Busy overlay */}
        {busy && (
          <div style={s.busyOverlay}>
            <div style={s.spinner} />
            {busyMsg}
          </div>
        )}
      </div>

      {/* ── Tool panel (bottom sheet on mobile, side panel on desktop) ── */}
      <ToolPanel
        open={!!activePanel}
        onClose={closePanel}
        title={activeTool?.label ?? ''}
        width={380}
      >
        {activePanel && (
          <ActiveToolContent
            toolId={activePanel}
            fileName={fileName}
            pdfBytes={pdfBytes}
            runOp={runOp}
            runSplit={runSplit}
            busy={busy}
            editTextMode={editTextMode}
            setEditTextMode={setEditTextMode}
            textEdits={textEdits}
            setTextEdits={setTextEdits}
            pdflibWorker={pdflibWorker}
            mupdfWorker={mupdfWorker}
            onClose={closePanel}
            colors={colors}
            font={font}
            radius={radius}
            spacing={spacing}
            transition={transition}
            isMobile={isMobile}
          />
        )}
      </ToolPanel>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        * { box-sizing: border-box; }
        input[type=number]::-webkit-inner-spin-button,
        input[type=number]::-webkit-outer-spin-button { -webkit-appearance: none; }
      `}</style>
    </div>
  )
}

// ── ActiveToolContent (same switch, now passes isMobile) ──────────────────────
function ActiveToolContent({
  toolId, pdfBytes, fileName, runOp, runSplit, busy,
  editTextMode, setEditTextMode,
  textEdits, setTextEdits,
  mupdfWorker, onClose,
  colors, font, radius, spacing, transition, isMobile,
}) {
  const shared = { pdfBytes, runOp, runSplit, busy, onClose, colors, font, radius, spacing, transition, isMobile, editTextMode, setEditTextMode }

  switch (toolId) {
    case 'merge': return <MergePanel         {...shared} fileName={fileName} />
    case 'split': return <SplitPanel         {...shared} />
    case 'rotate': return <RotatePanel        {...shared} />
    case 'watermark': return <WatermarkPanel     {...shared} />
    case 'pageNumbers': return <PageNumbersPanel   {...shared} />
    case 'sign': return <SignPanel          {...shared} />
    case 'protect': return <ProtectPanel       {...shared} />
    case 'unlock': return <UnlockPanel        {...shared} />
    case 'editText': return <EditTextPanel pdfBytes={pdfBytes} runOp={runOp} busy={busy} textEdits={textEdits} setTextEdits={setTextEdits} editTextMode={editTextMode} setEditTextMode={setEditTextMode} onClose={onClose} colors={colors} font={font} radius={radius} spacing={spacing} />
    case 'imageToPdf': return <ImageToPdfPanel    {...shared} />
    case 'pdfToImages': return <PdfToImagesPanel pdfBytes={pdfBytes} mupdfWorker={mupdfWorker} busy={busy} colors={colors} font={font} radius={radius} spacing={spacing} />
    case 'imageCompress': return <ImageCompressPanel mupdfWorker={mupdfWorker} colors={colors} font={font} radius={radius} spacing={spacing} />
    case 'qrCode': return <QrCodePanel        {...shared} />
    case 'wordCount': return <WordCountPanel pdfBytes={pdfBytes} colors={colors} font={font} spacing={spacing} />
    case 'compress': return <CompressPanel colors={colors} font={font} spacing={spacing} radius={radius} />
    default: return null
  }
}

// ── Shared style factory (mobile-aware) ───────────────────────────────────────
function panelStyles(colors, font, spacing, radius) {
  return {
    stack: {
      display: 'flex',
      flexDirection: 'column',
      gap: spacing[4],
    },
    row: {
      display: 'flex',
      gap: spacing[2],
      flexWrap: 'wrap',
    },
    label: {
      fontSize: font.size.base,      // 14px min
      color: colors.textMuted,
      fontWeight: font.weight.medium,
    },
    input: {
      background: colors.inputBg,
      border: `1px solid ${colors.border}`,
      color: colors.text,
      borderRadius: radius.sm,
      padding: `${spacing[3]} ${spacing[3]}`,
      // 16px prevents iOS auto-zoom
      fontSize: '16px',
      fontFamily: font.family,
      width: '100%',
      boxSizing: 'border-box',
      outline: 'none',
      // Tall enough for touch
      minHeight: '44px',
    },
    chip: {
      border: `1px solid ${colors.border}`,
      borderRadius: radius.full,
      // 44px touch target height
      minHeight: '44px',
      padding: `0 ${spacing[4]}`,
      display: 'inline-flex',
      alignItems: 'center',
      fontSize: font.size.base,
      cursor: 'pointer',
      fontFamily: font.family,
      transition: 'all 0.12s ease',
    },
    primaryBtn: {
      background: colors.accent,
      border: 'none',
      color: '#fff',
      borderRadius: radius.md,
      // 44px min touch target
      minHeight: '48px',
      padding: `0 ${spacing[4]}`,
      fontSize: font.size.base,
      fontFamily: font.family,
      fontWeight: font.weight.semibold,
      cursor: 'pointer',
      width: '100%',
      marginTop: spacing[2],
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    },
  }
}

// ── Mini panels (unchanged logic, updated styles) ─────────────────────────────
function RotatePanel({ runOp, busy, colors, font, spacing, radius, isMobile }) {
  const [angle, setAngle] = useState(90)
  const [target, setTarget] = useState('all')
  const s = panelStyles(colors, font, spacing, radius, isMobile)
  return (
    <div style={s.stack}>
      <label style={s.label}>Angle</label>
      <div style={s.row}>
        {[90, 180, 270].map(a => (
          <button key={a}
            style={{ ...s.chip, background: angle === a ? colors.accent : colors.chipBg, color: angle === a ? '#fff' : colors.text }}
            onClick={() => setAngle(a)}>{a}°</button>
        ))}
      </div>
      <label style={s.label}>Apply to</label>
      <div style={s.row}>
        {['all', 'current'].map(t => (
          <button key={t}
            style={{ ...s.chip, background: target === t ? colors.accent : colors.chipBg, color: target === t ? '#fff' : colors.text }}
            onClick={() => setTarget(t)}>{t === 'all' ? 'All pages' : 'Current page'}</button>
        ))}
      </div>
      <button style={s.primaryBtn} disabled={busy}
        onClick={() => runOp('rotate', { pageIndices: [0], angle }, `Rotate ${angle}°`)}>
        Apply Rotation
      </button>
    </div>
  )
}

function WatermarkPanel({ runOp, busy, colors, font, spacing, radius, isMobile }) {
  const [text, setText] = useState('CONFIDENTIAL')
  const [opacity, setOpacity] = useState(0.25)
  const [fontSize, setFontSize] = useState(48)
  const [color, setColor] = useState('#000000')
  const s = panelStyles(colors, font, spacing, radius, isMobile)
  return (
    <div style={s.stack}>
      <label style={s.label}>Text</label>
      <input style={s.input} value={text} onChange={e => setText(e.target.value)} />
      <label style={s.label}>Font size: {fontSize}px</label>
      <input type="range" min={16} max={96} value={fontSize} style={{ width: '100%', height: '32px' }}
        onChange={e => setFontSize(+e.target.value)} />
      <label style={s.label}>Opacity: {Math.round(opacity * 100)}%</label>
      <input type="range" min={5} max={100} value={Math.round(opacity * 100)} style={{ width: '100%', height: '32px' }}
        onChange={e => setOpacity(e.target.value / 100)} />
      <label style={s.label}>Color</label>
      <input type="color" value={color} onChange={e => setColor(e.target.value)}
        style={{ width: '56px', height: '44px', border: 'none', cursor: 'pointer', borderRadius: radius.sm }} />
      <button style={s.primaryBtn} disabled={busy || !text}
        onClick={() => runOp('watermark', { text, opacity, fontSize, color }, `Watermark "${text}"`)}>
        Add Watermark
      </button>
    </div>
  )
}

function PageNumbersPanel({ runOp, busy, colors, font, spacing, radius, isMobile }) {
  const [position, setPosition] = useState('bottom')
  const [fontSize, setFontSize] = useState(11)
  const [color, setColor] = useState('#000000')
  const s = panelStyles(colors, font, spacing, radius, isMobile)
  return (
    <div style={s.stack}>
      <label style={s.label}>Position</label>
      <div style={s.row}>
        {['top', 'bottom'].map(p => (
          <button key={p}
            style={{ ...s.chip, background: position === p ? colors.accent : colors.chipBg, color: position === p ? '#fff' : colors.text }}
            onClick={() => setPosition(p)}>{p === 'top' ? 'Top center' : 'Bottom center'}</button>
        ))}
      </div>
      <label style={s.label}>Font size: {fontSize}px</label>
      <input type="range" min={8} max={18} value={fontSize} style={{ width: '100%', height: '32px' }}
        onChange={e => setFontSize(+e.target.value)} />
      <label style={s.label}>Color</label>
      <input type="color" value={color} onChange={e => setColor(e.target.value)}
        style={{ width: '56px', height: '44px', border: 'none', cursor: 'pointer', borderRadius: radius.sm }} />
      <button style={s.primaryBtn} disabled={busy}
        onClick={() => runOp('pageNumbers', { position, fontSize, color }, 'Add page numbers')}>
        Add Page Numbers
      </button>
    </div>
  )
}

function SplitPanel({ runOp, busy, colors, font, spacing, radius, isMobile }) {
  const [rangeStr, setRangeStr] = useState('1-3, 4-6')
  const s = panelStyles(colors, font, spacing, radius, isMobile)
  return (
    <div style={s.stack}>
      <label style={s.label}>Page ranges (e.g. 1-3, 4-6)</label>
      <input style={s.input} value={rangeStr}
        onChange={e => setRangeStr(e.target.value)} placeholder="1-3, 4-6"
        inputMode="text" />
      <p style={{ fontSize: font.size.base, color: colors.textMuted, lineHeight: 1.5, margin: 0 }}>
        Each range becomes a separate PDF download.
      </p>
      <button style={s.primaryBtn} disabled={busy}
        onClick={() => {
          const ranges = rangeStr.split(',').map(r => {
            const [a, b] = r.trim().split('-').map(n => parseInt(n) - 1)
            return { start: a, end: b ?? a }
          }).filter(r => !isNaN(r.start))
          runOp('split', { ranges }, `Split (${ranges.length} parts)`)
        }}>
        Split PDF
      </button>
    </div>
  )
}

function WordCountPanel({ pdfBytes, colors, font, spacing }) {
  const [stats, setStats] = useState(null)
  useEffect(() => {
    if (!pdfBytes) return
    import('pdfjs-dist').then(async pdfjsLib => {
      const doc = await pdfjsLib.getDocument({ data: pdfBytes }).promise
      let text = ''
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i)
        const c = await page.getTextContent()
        text += c.items.map(i => i.str).join(' ') + ' '
      }
      const words = text.trim().split(/\s+/).filter(Boolean)
      setStats({ words: words.length, chars: text.replace(/\s/g, '').length, pages: doc.numPages })
    })
  }, [pdfBytes])

  const row = { display: 'flex', justifyContent: 'space-between', padding: `${spacing[3]} 0`, borderBottom: `1px solid ${colors.border}` }
  return (
    <div>
      {!stats && <p style={{ color: colors.textMuted, fontSize: font.size.base }}>Counting…</p>}
      {stats && <>
        <div style={row}><span style={{ fontSize: font.size.base, color: colors.textMuted }}>Words</span><span style={{ fontSize: font.size.md, fontWeight: 600 }}>{stats.words.toLocaleString()}</span></div>
        <div style={row}><span style={{ fontSize: font.size.base, color: colors.textMuted }}>Characters</span><span style={{ fontSize: font.size.md, fontWeight: 600 }}>{stats.chars.toLocaleString()}</span></div>
        <div style={{ ...row, borderBottom: 'none' }}><span style={{ fontSize: font.size.base, color: colors.textMuted }}>Pages</span><span style={{ fontSize: font.size.md, fontWeight: 600 }}>{stats.pages}</span></div>
      </>}
    </div>
  )
}

function CompressPanel({ colors, font, spacing, radius }) {
  const s = panelStyles(colors, font, spacing, radius)
  return (
    <div style={s.stack}>
      <div style={{
        background: `${colors.warning}18`,
        border: `1px solid ${colors.warning}44`,
        borderRadius: radius.md,
        padding: spacing[4],
        fontSize: font.size.base,
        color: colors.text,
        lineHeight: 1.6,
      }}>
        Compression uses Ghostscript via a Cloudflare Worker and requires an internet connection.
        Available once the server is deployed.
      </div>
    </div>
  )
}
