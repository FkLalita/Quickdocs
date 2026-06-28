import { useState } from 'react'
import { panelStyles } from './shared'
import { Info } from 'lucide-react'

export default function SplitPanel({ pdfBytes, runSplit, busy, colors, font, radius, spacing }) {
  const [mode,      setMode]      = useState('range')   // 'range' | 'every' | 'extract'
  const [fromPage,  setFromPage]  = useState(1)
  const [toPage,    setToPage]    = useState(1)
  const [extractPg, setExtractPg] = useState(1)
  const [error,     setError]     = useState('')
  const s = panelStyles(colors, font, spacing, radius)

  // Guess total pages from pdfBytes lazily — just for validation hint
  // We don't know page count here without parsing, so we validate loosely

  const validate = (from, to) => {
    if (isNaN(from) || isNaN(to)) return 'Enter valid page numbers'
    if (from < 1)                  return 'Pages start at 1'
    if (to < from)                 return '"To" must be ≥ "From"'
    return ''
  }

  const handleSplit = () => {
    setError('')
    let ranges = []

    if (mode === 'range') {
      const err = validate(fromPage, toPage)
      if (err) { setError(err); return }
      ranges = [{ start: fromPage - 1, end: toPage - 1 }]
    }

    if (mode === 'every') {
      // Split every page into its own file — we send a sentinel
      // and the worker handles it; but simpler: send many 1-page ranges
      // We don't know page count without parsing here, so we send a
      // special payload and handle in worker
      ranges = [{ start: 0, end: 999999, everyPage: true }]
    }

    if (mode === 'extract') {
      if (isNaN(extractPg) || extractPg < 1) { setError('Enter a valid page number'); return }
      ranges = [{ start: extractPg - 1, end: extractPg - 1 }]
    }

    runSplit(ranges)
  }

  const infoBox = (text) => (
    <div style={{
      display: 'flex', gap: spacing[2], alignItems: 'flex-start',
      background: `${colors.accent}10`, border: `1px solid ${colors.accent}28`,
      borderRadius: radius.md, padding: spacing[3], fontSize: font.size.base,
      color: colors.textMuted, lineHeight: 1.6,
    }}>
      <Info size={16} style={{ color: colors.accent, flexShrink: 0, marginTop: '2px' }} />
      <span>{text}</span>
    </div>
  )

  return (
    <div style={s.stack}>
      {/* Mode selector */}
      <label style={s.label}>Split method</label>
      <div style={s.row}>
        {[
          ['range',   'Page range'],
          ['extract', 'Single page'],
          ['every',   'Every page'],
        ].map(([m, label]) => (
          <button key={m}
            style={{ ...s.chip, background: mode === m ? colors.accent : colors.chipBg, color: mode === m ? '#fff' : colors.text }}
            onClick={() => { setMode(m); setError('') }}>
            {label}
          </button>
        ))}
      </div>

      {/* Range mode */}
      {mode === 'range' && (
        <>
          {infoBox('Extracts the pages you specify into one PDF file. Page 1 is the first page.')}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: spacing[3] }}>
            <div>
              <label style={{ ...s.label, marginBottom: spacing[1], display: 'block' }}>From page</label>
              <input style={s.input} type="number" inputMode="numeric" min={1}
                value={fromPage} onChange={e => { setFromPage(+e.target.value); setError('') }} />
            </div>
            <div>
              <label style={{ ...s.label, marginBottom: spacing[1], display: 'block' }}>To page</label>
              <input style={s.input} type="number" inputMode="numeric" min={1}
                value={toPage} onChange={e => { setToPage(+e.target.value); setError('') }} />
            </div>
          </div>
        </>
      )}

      {/* Single page extract */}
      {mode === 'extract' && (
        <>
          {infoBox('Extracts one page into its own PDF file.')}
          <label style={{ ...s.label, display: 'block' }}>Page number</label>
          <input style={s.input} type="number" inputMode="numeric" min={1}
            value={extractPg} onChange={e => { setExtractPg(+e.target.value); setError('') }} />
        </>
      )}

      {/* Every page */}
      {mode === 'every' && (
        infoBox('Splits every page into its own PDF. Each page downloads as a separate file.')
      )}

      {/* Error */}
      {error && (
        <div style={{
          background: `${colors.danger}15`, border: `1px solid ${colors.danger}44`,
          borderRadius: radius.md, padding: spacing[3],
          fontSize: font.size.base, color: colors.danger,
        }}>
          {error}
        </div>
      )}

      <button style={{ ...s.primaryBtn, opacity: busy ? 0.4 : 1 }}
        disabled={busy} onClick={handleSplit}>
        {busy ? 'Splitting…' : 'Split PDF'}
      </button>
    </div>
  )
}
