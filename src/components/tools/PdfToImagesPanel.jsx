import { useState } from 'react'
import { Download } from 'lucide-react'
import { panelStyles } from './shared'

export default function PdfToImagesPanel({ pdfBytes, mupdfWorker, busy, colors, font, radius, spacing }) {
  const [scale,   setScale]   = useState(1.5)
  const [images,  setImages]  = useState([])
  const [running, setRunning] = useState(false)
  const s = panelStyles(colors, font, spacing, radius)

  const handleConvert = async () => {
    setRunning(true)
    setImages([])
    try {
      const result = await mupdfWorker.call('toImages', { buffer: pdfBytes.buffer, scale })
      const urls   = result.map(buf => URL.createObjectURL(new Blob([buf], { type: 'image/png' })))
      setImages(urls)
    } finally {
      setRunning(false)
    }
  }

  const downloadOne = (url, i) => {
    const a = document.createElement('a')
    a.href     = url
    a.download = `page-${i + 1}.png`
    a.click()
  }

  const downloadAll = () => images.forEach((url, i) => downloadOne(url, i))

  return (
    <div style={s.stack}>
      <label style={s.label}>Resolution scale: {scale}x</label>
      <input
        type="range"
        min={0.5}
        max={3}
        step={0.25}
        value={scale}
        style={{ width: '100%', height: '32px' }}
        onChange={e => setScale(+e.target.value)}
      />
      <p style={{ fontSize: font.size.base, color: colors.textMuted, margin: 0, lineHeight: 1.5 }}>
        Higher scale = sharper images, larger files. 1.5x is a good default.
      </p>

      <button
        style={{ ...s.primaryBtn, opacity: !running && !busy ? 1 : 0.4 }}
        disabled={running || busy}
        onClick={handleConvert}
      >
        {running ? 'Rendering pages…' : 'Convert to Images'}
      </button>

      {images.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing[3] }}>
          <button
            style={{ ...s.primaryBtn, background: colors.surface, color: colors.text, border: `1px solid ${colors.border}` }}
            onClick={downloadAll}
          >
            <Download size={16} />
            Download All ({images.length} PNGs)
          </button>

          {images.map((url, i) => (
            <div key={i} style={{ position: 'relative' }}>
              <img
                src={url}
                alt={`Page ${i + 1}`}
                style={{
                  width:        '100%',
                  borderRadius: radius.sm,
                  border:       `1px solid ${colors.border}`,
                  display:      'block',
                }}
              />
              <button
                onClick={() => downloadOne(url, i)}
                style={{
                  position:     'absolute',
                  top:          spacing[2],
                  right:        spacing[2],
                  background:   colors.surface,
                  border:       `1px solid ${colors.border}`,
                  borderRadius: radius.sm,
                  padding:      `${spacing[1]} ${spacing[2]}`,
                  fontSize:     font.size.sm,
                  color:        colors.text,
                  cursor:       'pointer',
                  display:      'flex',
                  alignItems:   'center',
                  gap:          spacing[1],
                  minHeight:    '44px',
                }}
              >
                <Download size={12} />
                p.{i + 1}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
