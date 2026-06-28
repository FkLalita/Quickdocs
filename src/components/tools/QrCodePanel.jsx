import { panelStyles } from './shared'
import { useState, useEffect } from 'react'
import QRCode from 'qrcode'

export default function QrCodePanel({ pdfBytes, runOp, busy, colors, font, radius, spacing }) {
  const [text, setText] = useState('https://')
  const [pageIndex, setPageIndex] = useState(0)
  const [size, setSize] = useState(80)
  const [pos, setPos] = useState({ x: 20, y: 20 })
  const [qrUrl, setQrUrl] = useState(null)
  const s = panelStyles(colors, font, spacing, radius)

  // Live QR preview
  useEffect(() => {
    if (!text.trim()) return
    QRCode.toDataURL(text, { width: 200, margin: 1, color: { dark: '#000000', light: '#ffffff' } })
      .then(url => setQrUrl(url))
      .catch(() => setQrUrl(null))
  }, [text])

  const handleApply = async () => {
    if (!qrUrl || !pdfBytes) return
    runOp('addQrCode', {
      qrDataUrl: qrUrl,
      pageIndex,
      x: pos.x,
      y: pos.y,
      size,
    }, 'Add QR code')
  }

  return (
    <div style={s.stack}>
      <label style={s.label}>URL or text</label>
      <input style={s.input} value={text} onChange={e => setText(e.target.value)}
        placeholder="https://example.com" inputMode="url" />

      {qrUrl && (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <img src={qrUrl} alt="QR preview"
            style={{ width: '120px', height: '120px', borderRadius: radius.sm, border: `1px solid ${colors.border}` }} />
        </div>
      )}

      <label style={s.label}>Size on PDF: {size} pt</label>
      <input type="range" min={40} max={200} value={size}
        style={{ width: '100%', height: '32px' }}
        onChange={e => setSize(+e.target.value)} />

      <label style={s.label}>Page (1-indexed)</label>
      <input style={s.input} type="number" inputMode="numeric" min={1}
        value={pageIndex + 1}
        onChange={e => setPageIndex(Math.max(0, parseInt(e.target.value) - 1) || 0)} />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: spacing[2] }}>
        {[['X position', 'x'], ['Y position', 'y']].map(([label, key]) => (
          <div key={key}>
            <label style={{ ...s.label, fontSize: font.size.sm }}>{label} (pt)</label>
            <input style={s.input} type="number" inputMode="numeric"
              value={pos[key]}
              onChange={e => setPos(p => ({ ...p, [key]: +e.target.value }))} />
          </div>
        ))}
      </div>

      <button style={{ ...s.primaryBtn, opacity: qrUrl && !busy ? 1 : 0.4 }}
        disabled={!qrUrl || busy}
        onClick={handleApply}>
        Add to PDF
      </button>
    </div>
  )
}
