import React, { useCallback, useEffect, useRef } from 'react'
import { useEditorStore } from './store'
import { importPDF } from './pdfImporter'
import { reflowFrom } from './layoutEngine'
import { PageCanvas } from './components/PageCanvas'
import { Download, Undo2, Redo2, ZoomIn, ZoomOut, Type, MousePointer } from 'lucide-react'

const PAGE_GAP = 24   // gap between pages in px
const PAGE_MARGIN = 48  // horizontal margin

interface Props {
  pdfBytes: Uint8Array
  onSave: (bytes: Uint8Array) => void
  onCancel: () => void
  colors: any
  font: any
  spacing: any
  radius: any
}

export const PdfEditor: React.FC<Props> = ({ pdfBytes, onSave, onCancel, colors, font, spacing, radius }) => {
  const {
    sceneGraph, zoom, scrollY,
    activeTool, history, future,
    setZoom, setScrollY, setTool,
    importSceneGraph, undo, redo,
  } = useEditorStore()

  const containerRef = useRef<HTMLDivElement>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState('')
  const [saving, setSaving] = React.useState(false)

  // Import PDF on mount
  useEffect(() => {
    setLoading(true)
    // Clone bytes — pdf.js may detach/transfer the underlying buffer
    const safeCopy = pdfBytes.slice()
    importPDF(safeCopy)
      .then(sg => {
        // Import already carries faithful per-line geometry from PDF.js —
        // do NOT reflow on mount, that rewraps every line with approximate
        // fonts and butchers the original layout. Reflow only happens when
        // the user actually edits a specific paragraph (see updateRawText).
        importSceneGraph(sg)
        setLoading(false)
      })
      .catch(e => {
        setError(e.message)
        setLoading(false)
      })
  }, [pdfBytes])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey) { e.preventDefault(); undo() }
      if (e.key === 'z' && (e.ctrlKey || e.metaKey) && e.shiftKey) { e.preventDefault(); redo() }
      if (e.key === 'y' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); redo() }
      if (e.key === '=' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setZoom(Math.min(3, zoom + 0.1)) }
      if (e.key === '-' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); setZoom(Math.max(0.3, zoom - 0.1)) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [undo, redo, zoom, setZoom])

  const handleExport = useCallback(async () => {
    setSaving(true)
    setError('')
    try {
      // Find paragraphs actually changed since import — only these get sent for
      // font-preserving redaction. Untouched pages/paragraphs never move.
      const changed = Array.from(sceneGraph.paragraphs.values())
        .filter(p => p.rawText !== p.origRawText)

      if (!changed.length) {
        // Nothing edited — hand back the original bytes untouched
        onSave(pdfBytes)
        return
      }

      // Group edits by page
      const byPage = new Map<number, typeof changed>()
      for (const p of changed) {
        const arr = byPage.get(p.pageIndex) || []
        arr.push(p)
        byPage.set(p.pageIndex, arr)
      }

      const WORKER_URL = (import.meta as any).env.VITE_PDF_WORKER_URL || ''
      if (!WORKER_URL) throw new Error('Server URL not configured. Set VITE_PDF_WORKER_URL in your .env file.')

      // Start from the ORIGINAL untouched bytes — server edits are applied
      // page by page, in place, on top of this same document.
      let currentBase64 = btoa(String.fromCharCode(...pdfBytes))

      for (const [pageIndex, paras] of byPage.entries()) {
        const edits = paras.map(p => {
          const line = p.lines[0]
          const span = line?.spans[0]
          return {
            x: p.bbox.x,
            y: p.bbox.y,
            w: p.bbox.w,
            h: p.bbox.h,
            old_text: p.origRawText,
            new_text: p.rawText,
            font_size: span?.fontSize ?? p.defaultFontSize,
            color: [
              span?.color.r ?? p.defaultColor.r,
              span?.color.g ?? p.defaultColor.g,
              span?.color.b ?? p.defaultColor.b,
            ],
          }
        })

        const resp = await fetch(`${WORKER_URL}/edit-text`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pdfBase64: currentBase64, pageIndex, edits }),
        })
        const data = await resp.json()
        if (data.error) throw new Error(data.error)
        currentBase64 = data.pdfBase64
      }

      const finalBytes = Uint8Array.from(atob(currentBase64), c => c.charCodeAt(0))
      onSave(finalBytes)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }, [sceneGraph, onSave, pdfBytes])

  const totalH = sceneGraph.pages.reduce((s, p) => s + p.height * zoom + PAGE_GAP, PAGE_GAP)

  const tb = {
    background: 'none', border: 'none', cursor: 'pointer',
    color: colors.text, display: 'flex', alignItems: 'center',
    justifyContent: 'center', minWidth: '40px', height: '40px',
    borderRadius: radius.sm, padding: 0, flexShrink: 0,
  }

  const toolBtn = (tool: string) => ({
    ...tb,
    background: activeTool === tool ? colors.accent + '20' : 'none',
    color: activeTool === tool ? colors.accent : colors.text,
  })

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: colors.textMuted, fontFamily: font.family }}>
      <div style={{ textAlign: 'center' }}>
        <div style={{ width: 36, height: 36, border: `3px solid ${colors.border}`, borderTop: `3px solid ${colors.accent}`, borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 16px' }} />
        Importing PDF…
      </div>
    </div>
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', fontFamily: font.family, background: colors.bg }}>

      {/* Toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: spacing[2], padding: `0 ${spacing[3]}`, height: '52px', background: colors.surface, borderBottom: `1px solid ${colors.border}`, flexShrink: 0 }}>

        <button onClick={onCancel} style={{ ...tb, color: colors.textMuted, fontSize: font.size.base }}>
          ← Back
        </button>

        <div style={{ width: 1, background: colors.border, height: 24 }} />

        {/* Tools */}
        <button title="Select (V)" style={toolBtn('select')} onClick={() => setTool('select')}>
          <MousePointer size={18} />
        </button>
        <button title="Text (T)" style={toolBtn('text')} onClick={() => setTool('text')}>
          <Type size={18} />
        </button>

        <div style={{ width: 1, background: colors.border, height: 24 }} />

        {/* Undo/redo */}
        <button title="Undo (Ctrl+Z)" style={{ ...tb, opacity: history.length ? 1 : 0.3 }} onClick={undo} disabled={!history.length}>
          <Undo2 size={18} />
        </button>
        <button title="Redo (Ctrl+Shift+Z)" style={{ ...tb, opacity: future.length ? 1 : 0.3 }} onClick={redo} disabled={!future.length}>
          <Redo2 size={18} />
        </button>

        <div style={{ width: 1, background: colors.border, height: 24 }} />

        {/* Zoom */}
        <button style={tb} onClick={() => setZoom(Math.max(0.3, zoom - 0.1))}><ZoomOut size={18} /></button>
        <span style={{ fontSize: font.size.sm, color: colors.textMuted, minWidth: '44px', textAlign: 'center' }}>
          {Math.round(zoom * 100)}%
        </span>
        <button style={tb} onClick={() => setZoom(Math.min(3, zoom + 0.1))}><ZoomIn size={18} /></button>

        <div style={{ flex: 1 }} />

        {error && <span style={{ fontSize: font.size.sm, color: colors.danger }}>{error}</span>}

        <button
          onClick={handleExport}
          disabled={saving}
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: `0 ${spacing[4]}`, height: 36,
            background: colors.accent, color: '#fff', border: 'none',
            borderRadius: radius.md, cursor: 'pointer',
            fontSize: font.size.base, fontWeight: 600,
            opacity: saving ? 0.6 : 1,
          }}
        >
          <Download size={16} />
          {saving ? 'Saving…' : 'Save PDF'}
        </button>
      </div>

      {/* Hint bar */}
      <div style={{ background: `${colors.accent}10`, borderBottom: `1px solid ${colors.accent}20`, padding: `${spacing[1]} ${spacing[4]}`, fontSize: font.size.sm, color: colors.textMuted, flexShrink: 0 }}>
        Click text to select · Click again to edit · Type to replace · Drag images to move · Ctrl+Z to undo
      </div>

      {/* Canvas scroll area */}
      <div
        ref={containerRef}
        style={{
          flex: 1,
          overflow: 'auto',
          background: '#525659',
          padding: `${PAGE_GAP}px ${PAGE_MARGIN}px`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: PAGE_GAP,
        }}
        onScroll={e => setScrollY((e.target as HTMLDivElement).scrollTop)}
      >
        {sceneGraph.pages.map((page, idx) => (
          <PageCanvas
            key={idx}
            pageIndex={idx}
            width={page.width}
            height={page.height}
          />
        ))}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
