import { panelStyles } from './shared'
import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { X } from 'lucide-react'

export default function ImageToPdfPanel({ runOp, busy, colors, font, radius, spacing }) {
  const [images, setImages] = useState([])  // { file, dataUrl, type }[]
  const s = panelStyles(colors, font, spacing, radius)

  const onDrop = useCallback((accepted) => {
    accepted.forEach(file => {
      const reader = new FileReader()
      reader.onload = e => {
        setImages(prev => [...prev, {
          file,
          dataUrl: e.target.result,
          type: file.type === 'image/png' ? 'png' : 'jpg',
        }])
      }
      reader.readAsDataURL(file)
    })
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] },
  })

  const remove = (i) => setImages(prev => prev.filter((_, idx) => idx !== i))

  const handleConvert = async () => {
    const buffers = []
    const types = []
    for (const img of images) {
      const res = await fetch(img.dataUrl)
      const buf = await res.arrayBuffer()
      buffers.push(buf)
      types.push(img.type)
    }
    runOp('imageToPdf', { imageBuffers: buffers, imageTypes: types }, `Image to PDF (${images.length})`)
  }

  return (
    <div style={s.stack}>
      <div {...getRootProps()} style={{
        border: `2px dashed ${isDragActive ? colors.accent : colors.border}`,
        borderRadius: radius.md,
        padding: spacing[6],
        textAlign: 'center',
        cursor: 'pointer',
        background: isDragActive ? `${colors.accent}08` : 'transparent',
        color: colors.textMuted,
        fontSize: font.size.base,
        transition: 'all 0.15s ease',
      }}>
        <input {...getInputProps()} />
        {isDragActive ? 'Drop images here' : 'Tap to add images (PNG or JPG)'}
      </div>

      {images.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing[2] }}>
          {images.map((img, i) => (
            <div key={i} style={{
              display: 'flex',
              alignItems: 'center',
              gap: spacing[2],
              background: colors.chipBg,
              border: `1px solid ${colors.chipBorder}`,
              borderRadius: radius.sm,
              padding: spacing[2],
            }}>
              <img src={img.dataUrl} alt="" style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: radius.sm }} />
              <span style={{ flex: 1, fontSize: font.size.base, color: colors.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {img.file.name}
              </span>
              <button style={{ background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted, minWidth: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                onClick={() => remove(i)}>
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        style={{ ...s.primaryBtn, opacity: images.length && !busy ? 1 : 0.4 }}
        disabled={busy || !images.length}
        onClick={handleConvert}
      >
        Convert to PDF
      </button>
    </div>
  )
}
