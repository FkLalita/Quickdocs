import { panelStyles } from './shared'
import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { X, GripVertical } from 'lucide-react'

export default function MergePanel({ pdfBytes, fileName, runOp, busy, colors, font, radius, spacing }) {
  // The current doc is always first; user adds more
  const [extras, setExtras] = useState([])  // { name, buffer }[]
  const s = panelStyles(colors, font, spacing, radius)

  const onDrop = useCallback(async (accepted) => {
    const loaded = await Promise.all(accepted.map(async file => ({
      name: file.name,
      buffer: await file.arrayBuffer(),
    })))
    setExtras(prev => [...prev, ...loaded])
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
  })

  const remove = (i) => setExtras(prev => prev.filter((_, idx) => idx !== i))

  const handleMerge = () => {
    const files = [pdfBytes.buffer, ...extras.map(e => e.buffer)]
    runOp('merge', { files }, `Merge (${files.length} PDFs)`)
    setExtras([])
  }

  return (
    <div style={s.stack}>
      {/* Current doc chip */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: spacing[2],
        background: `${colors.accent}12`,
        border: `1px solid ${colors.accent}33`,
        borderRadius: radius.sm,
        padding: `${spacing[2]} ${spacing[3]}`,
        fontSize: font.size.base,
        color: colors.text,
      }}>
        <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {fileName ?? 'Current document'} (base)
        </span>
      </div>

      {/* Extra files */}
      {extras.map((f, i) => (
        <div key={i} style={{
          display: 'flex',
          alignItems: 'center',
          gap: spacing[2],
          background: colors.chipBg,
          border: `1px solid ${colors.chipBorder}`,
          borderRadius: radius.sm,
          padding: `${spacing[2]} ${spacing[3]}`,
        }}>
          <GripVertical size={16} style={{ color: colors.textSubtle, flexShrink: 0 }} />
          <span style={{ flex: 1, fontSize: font.size.base, color: colors.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {f.name}
          </span>
          <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted, minWidth: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={() => remove(i)}>
            <X size={16} />
          </button>
        </div>
      ))}

      {/* Drop zone */}
      <div {...getRootProps()} style={{
        border: `2px dashed ${isDragActive ? colors.accent : colors.border}`,
        borderRadius: radius.md,
        padding: spacing[5],
        textAlign: 'center',
        cursor: 'pointer',
        color: colors.textMuted,
        fontSize: font.size.base,
        background: isDragActive ? `${colors.accent}08` : 'transparent',
        transition: 'all 0.15s ease',
      }}>
        <input {...getInputProps()} />
        {isDragActive ? 'Drop PDFs here' : 'Tap to add more PDFs'}
      </div>

      <button
        style={{ ...s.primaryBtn, opacity: extras.length && !busy ? 1 : 0.4 }}
        disabled={!extras.length || busy}
        onClick={handleMerge}
      >
        Merge {extras.length + 1} PDFs
      </button>
    </div>
  )
}
