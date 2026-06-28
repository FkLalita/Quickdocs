import { panelStyles } from './shared'
import { useState } from 'react'
import { Info } from 'lucide-react'

export default function EditTextPanel({ runOp, busy, textEdits, setTextEdits, colors, font, radius, spacing }) {
  const [committed, setCommitted] = useState(false)
  const s = panelStyles(colors, font, spacing, radius)

  const editCount = Object.keys(textEdits).length

  const applyEdits = () => {
    // Build edits array from textEdits map
    const edits = Object.entries(textEdits).map(([key, { val, meta }]) => {
      const [pageIndex] = key.split(':').map(Number)
      return {
        pageIndex,
        x: meta.x,
        y: meta.y,
        width: meta.width,
        height: meta.height,
        newText: val,
        fontSize: meta.fontSize,
        fontColor: '#000000',
      }
    })
    if (!edits.length) return
    runOp('editText', { edits }, `Edit text (${edits.length} change${edits.length > 1 ? 's' : ''})`)
    setTextEdits({})
    setCommitted(true)
  }

  return (
    <div style={s.stack}>
      {/* Info banner */}
      <div style={{
        display: 'flex',
        gap: spacing[3],
        background: `${colors.accent}12`,
        border: `1px solid ${colors.accent}33`,
        borderRadius: radius.md,
        padding: spacing[4],
        alignItems: 'flex-start',
      }}>
        <Info size={18} style={{ color: colors.accent, flexShrink: 0, marginTop: '2px' }} />
        <p style={{ fontSize: font.size.base, color: colors.text, lineHeight: 1.6, margin: 0 }}>
          Hover over any text on the PDF — it will highlight in blue. Click it to edit.
          When you are done editing, press Apply Edits below. The original text will be
          covered and your new text drawn in its place.
        </p>
      </div>

      {editCount > 0 && (
        <div style={{
          background: colors.chipBg,
          border: `1px solid ${colors.chipBorder}`,
          borderRadius: radius.md,
          padding: spacing[3],
          fontSize: font.size.base,
          color: colors.text,
        }}>
          {editCount} text block{editCount > 1 ? 's' : ''} modified
        </div>
      )}

      {committed && (
        <div style={{
          background: `${colors.success}18`,
          border: `1px solid ${colors.success}44`,
          borderRadius: radius.md,
          padding: spacing[3],
          fontSize: font.size.base,
          color: colors.success,
        }}>
          Edits applied. Download the PDF to save.
        </div>
      )}

      <button
        style={{ ...s.primaryBtn, opacity: editCount > 0 && !busy ? 1 : 0.4, cursor: editCount > 0 ? 'pointer' : 'not-allowed' }}
        disabled={busy || editCount === 0}
        onClick={applyEdits}
      >
        Apply Edits{editCount > 0 ? ` (${editCount})` : ''}
      </button>

      {editCount > 0 && (
        <button
          style={{ ...s.ghostBtn, justifyContent: 'center', width: '100%' }}
          onClick={() => { setTextEdits({}); setCommitted(false) }}
        >
          Discard changes
        </button>
      )}
    </div>
  )
}
