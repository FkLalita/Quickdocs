
import { useState } from 'react'
import { panelStyles } from './shared'
import { Minimize2 } from 'lucide-react'

const WORKER_URL = import.meta.env.VITE_PDF_WORKER_URL || ''

function toBase64(bytes) {
  let b = ''
  const chunk = 8192
  for (let i = 0; i < bytes.length; i += chunk)
    b += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(b)
}

export default function CompressPanel({ pdfBytes, runOp, busy, colors, font, spacing, radius }) {
  const [quality,  setQuality]  = useState('ebook')
  const [running,  setRunning]  = useState(false)
  const [error,    setError]    = useState('')
  const s = panelStyles(colors, font, spacing, radius)

  const handleCompress = async () => {
    if (!WORKER_URL) {
      setError('Server URL not configured. Set VITE_PDF_WORKER_URL in .env')
      return
    }
    setRunning(true)
    setError('')
    try {
      const res  = await fetch(`${WORKER_URL}/compress`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ pdfBase64: toBase64(pdfBytes), quality }),
      })
      const data = await res.json()
      if (data.error)    throw new Error(data.error)
      if (data.fallback) throw new Error('Server tool not available')
      const bytes = Uint8Array.from(atob(data.pdf), c => c.charCodeAt(0))
      const blob  = new Blob([bytes], { type: 'application/pdf' })
      const url   = URL.createObjectURL(blob)
      const a     = Object.assign(document.createElement('a'), { href: url, download: 'compressed.pdf' })
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setError(e.message)
    } finally {
      setRunning(false)
    }
  }

  return (
    <div style={s.stack}>
      {!WORKER_URL && (
        <div style={{ background:`${colors.warning}18`, border:`1px solid ${colors.warning}44`, borderRadius: radius.md, padding: spacing[4], fontSize: font.size.base, color: colors.text, lineHeight:1.6 }}>
          Requires the QuickDocs server. Set VITE_PDF_WORKER_URL in your .env file.
        </div>
      )}
      <label style={s.label}>Quality preset</label>
      <div style={s.row}>
        {[['screen','Screen (72dpi)'],['ebook','eBook (150dpi)'],['printer','Print (300dpi)']].map(([v,l]) => (
          <button key={v}
            style={{ ...s.chip, background: quality===v ? colors.accent : colors.chipBg, color: quality===v ? '#fff' : colors.text }}
            onClick={() => setQuality(v)}>{l}
          </button>
        ))}
      </div>
      {error && <div style={{ color: colors.danger, fontSize: font.size.base }}>{error}</div>}
      <button style={{ ...s.primaryBtn, opacity: WORKER_URL && !running ? 1 : 0.4 }}
        disabled={!WORKER_URL || running || busy}
        onClick={handleCompress}>
        {running ? 'Compressing via server…' : 'Compress PDF'}
      </button>
    </div>
  )
}
