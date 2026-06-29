import { useEffect } from 'react'
import { Info } from 'lucide-react'
import { panelStyles } from './shared'

export default function EditTextPanel({
  pdfBytes, runOp, busy,
  textEdits, setTextEdits,
  editMode, setEditMode, onClose,
  colors, font, radius, spacing
}) {
  const s = panelStyles(colors, font, spacing, radius)

  useEffect(() => {
    // Activate edit mode immediately
    if (typeof setEditMode === 'function') setEditMode(true)
    // Auto-close panel after 2s so PDF is accessible
    const t = setTimeout(() => {
      if (typeof onClose === 'function') onClose()
    }, 2000)
    return () => clearTimeout(t)
  }, [])

  return (
    <div style={s.stack}>
      <div style={{
        display: 'flex', gap: spacing[3], alignItems: 'flex-start',
        background: `${colors.accent}12`,
        border: `1px solid ${colors.accent}33`,
        borderRadius: radius.md, padding: spacing[4],
      }}>
        <Info size={18} style={{ color: colors.accent, flexShrink: 0, marginTop: '2px' }} />
        <p style={{ fontSize: font.size.base, color: colors.text, lineHeight: 1.6, margin: 0 }}>
          Panel closing in 2 seconds. Tap any blue text block on the PDF to edit it.
          Use the bar at the bottom to save or discard changes.
        </p>
      </div>
    </div>
  )
}
