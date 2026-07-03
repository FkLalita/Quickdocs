import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { useTheme } from '../context/ThemeContext'
import { useIsMobile } from '../hooks/useMediaQuery'
import { Download, Upload, FileText, ArrowLeft, X } from 'lucide-react'

const WORKER_URL = import.meta.env.VITE_PDF_WORKER_URL || ''

function toBase64(bytes) {
  let b = ''
  const chunk = 8192
  for (let i = 0; i < bytes.length; i += chunk)
    b += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(b)
}

export default function PdfTextEditor({ pdfBytes, fileName, onCancel, onSave }) {
  const { colors, font, spacing, radius } = useTheme()
  const isMobile = useIsMobile()

  const [step, setStep] = useState('intro')   // intro | converting | editing | saving | done
  const [error, setError] = useState('')
  const [docxB64, setDocxB64] = useState(null)
  const [docxUrl, setDocxUrl] = useState(null)      // object URL for download

  // ── Step 1: Convert PDF → DOCX via server ────────────────────────────────
  const handleConvert = useCallback(async () => {
    if (!WORKER_URL) {
      setError('Server not configured. Set VITE_PDF_WORKER_URL in your environment.')
      return
    }
    setStep('converting')
    setError('')
    try {
      const res = await fetch(WORKER_URL + '/pdf-to-docx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pdfBase64: toBase64(pdfBytes) }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)

      setDocxB64(data.docxBase64)

      // Create download URL for the DOCX
      const bytes = Uint8Array.from(atob(data.docxBase64), c => c.charCodeAt(0))
      const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
      setDocxUrl(URL.createObjectURL(blob))
      setStep('editing')
    } catch (e) {
      setError(e.message)
      setStep('intro')
    }
  }, [pdfBytes])

  // ── Step 2: Upload edited DOCX → convert back to PDF ─────────────────────
  const onDrop = useCallback(async (accepted) => {
    const file = accepted[0]
    if (!file) return
    setStep('saving')
    setError('')
    try {
      const buf = await file.arrayBuffer()
      const b64 = toBase64(new Uint8Array(buf))
      const res = await fetch(WORKER_URL + '/docx-to-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ docxBase64: b64 }),
      })
      const data = await res.json()
      if (data.error) throw new Error(data.error)

      const resultBytes = Uint8Array.from(atob(data.pdfBase64), c => c.charCodeAt(0))
      onSave(resultBytes)
    } catch (e) {
      setError(e.message)
      setStep('editing')
    }
  }, [onSave])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] },
    multiple: false,
  })

  const s = {
    page: {
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      background: colors.bg,
      fontFamily: font.family,
      color: colors.text,
    },
    topbar: {
      display: 'flex',
      alignItems: 'center',
      gap: spacing[3],
      height: '52px',
      padding: `0 ${spacing[4]}`,
      background: colors.surface,
      borderBottom: `1px solid ${colors.border}`,
      flexShrink: 0,
    },
    backBtn: {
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
    },
    title: {
      fontSize: font.size.lg,
      fontWeight: font.weight.semibold,
      flex: 1,
    },
    body: {
      flex: 1,
      overflow: 'auto',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: isMobile ? spacing[4] : spacing[8],
      gap: spacing[5],
      maxWidth: '560px',
      margin: '0 auto',
      width: '100%',
    },
    card: {
      background: colors.surface,
      border: `1px solid ${colors.border}`,
      borderRadius: radius.lg,
      padding: isMobile ? spacing[5] : spacing[6],
      width: '100%',
      display: 'flex',
      flexDirection: 'column',
      gap: spacing[4],
    },
    stepNum: (active) => ({
      width: '28px',
      height: '28px',
      borderRadius: '50%',
      background: active ? colors.accent : colors.chipBg,
      color: active ? '#fff' : colors.textMuted,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: font.size.sm,
      fontWeight: font.weight.bold,
      flexShrink: 0,
    }),
    stepRow: {
      display: 'flex',
      gap: spacing[3],
      alignItems: 'flex-start',
    },
    stepText: {
      flex: 1,
      fontSize: font.size.base,
      lineHeight: 1.6,
      color: colors.text,
    },
    stepSub: {
      fontSize: font.size.sm,
      color: colors.textMuted,
      marginTop: spacing[1],
    },
    primaryBtn: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing[2],
      minHeight: '48px',
      background: colors.accent,
      color: '#fff',
      border: 'none',
      borderRadius: radius.md,
      fontSize: font.size.base,
      fontFamily: font.family,
      fontWeight: font.weight.semibold,
      cursor: 'pointer',
      width: '100%',
      textDecoration: 'none',
    },
    secondaryBtn: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing[2],
      minHeight: '44px',
      background: 'none',
      color: colors.text,
      border: `1px solid ${colors.border}`,
      borderRadius: radius.md,
      fontSize: font.size.base,
      fontFamily: font.family,
      cursor: 'pointer',
      width: '100%',
      textDecoration: 'none',
    },
    dropzone: {
      border: `2px dashed ${isDragActive ? colors.accent : colors.border}`,
      borderRadius: radius.md,
      padding: spacing[8],
      textAlign: 'center',
      cursor: 'pointer',
      background: isDragActive ? colors.accent + '10' : 'transparent',
      color: colors.textMuted,
      fontSize: font.size.base,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: spacing[3],
      transition: 'all 0.15s ease',
    },
    error: {
      background: colors.danger + '15',
      border: `1px solid ${colors.danger}44`,
      borderRadius: radius.md,
      padding: spacing[4],
      fontSize: font.size.base,
      color: colors.danger,
      width: '100%',
    },
    spinner: {
      width: '36px',
      height: '36px',
      border: `3px solid ${colors.border}`,
      borderTop: `3px solid ${colors.accent}`,
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite',
    },
    info: {
      background: colors.accent + '10',
      border: `1px solid ${colors.accent}25`,
      borderRadius: radius.md,
      padding: spacing[4],
      fontSize: font.size.sm,
      color: colors.textMuted,
      lineHeight: 1.6,
      width: '100%',
    },
  }

  return (
    <div style={s.page}>
      <div style={s.topbar}>
        <button style={s.backBtn} onClick={onCancel} aria-label="Back">
          <ArrowLeft size={20} />
        </button>
        <span style={s.title}>Edit Text</span>
      </div>

      <div style={s.body}>
        {error && (
          <div style={s.error}>{error}</div>
        )}

        {/* ── Intro / Step 1 ── */}
        {step === 'intro' && (
          <div style={s.card}>
            <div style={{ fontSize: font.size.lg, fontWeight: font.weight.semibold }}>
              How it works
            </div>

            <div style={s.stepRow}>
              <div style={s.stepNum(true)}>1</div>
              <div style={s.stepText}>
                Convert PDF to Word document (.docx)
                <div style={s.stepSub}>LibreOffice extracts your text with accurate fonts and positioning</div>
              </div>
            </div>

            <div style={s.stepRow}>
              <div style={s.stepNum(false)}>2</div>
              <div style={s.stepText}>
                Edit the .docx in Word, Google Docs, or LibreOffice
                <div style={s.stepSub}>Full word processor — edit, delete, reformat anything</div>
              </div>
            </div>

            <div style={s.stepRow}>
              <div style={s.stepNum(false)}>3</div>
              <div style={s.stepText}>
                Upload the edited .docx — we convert it back to PDF
                <div style={s.stepSub}>Clean PDF output, original text properly replaced</div>
              </div>
            </div>

            <div style={s.info}>
              This gives you true text editing — the same approach used by Adobe Export PDF, Smallpdf, and ILovePDF.
            </div>

            <button style={s.primaryBtn} onClick={handleConvert}>
              <FileText size={18} />
              Convert to Word Document
            </button>
          </div>
        )}

        {/* ── Converting ── */}
        {step === 'converting' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: spacing[4] }}>
            <div style={s.spinner} />
            <div style={{ fontSize: font.size.base, color: colors.textMuted, textAlign: 'center' }}>
              Converting PDF to Word document…
              <div style={{ fontSize: font.size.sm, marginTop: spacing[2] }}>
                This may take 15–30 seconds on first run
              </div>
            </div>
          </div>
        )}

        {/* ── Editing: download DOCX, edit, re-upload ── */}
        {step === 'editing' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: spacing[4], width: '100%' }}>
            {/* Step 2: Download */}
            <div style={s.card}>
              <div style={{ display: 'flex', alignItems: 'center', gap: spacing[3] }}>
                <div style={s.stepNum(true)}>2</div>
                <div style={{ fontSize: font.size.md, fontWeight: font.weight.semibold }}>
                  Download and edit the Word document
                </div>
              </div>
              <p style={{ fontSize: font.size.base, color: colors.textMuted, margin: 0, lineHeight: 1.6 }}>
                Open in Microsoft Word, Google Docs, or LibreOffice Writer. Edit the text, then save the file as .docx.
              </p>
              <a
                href={docxUrl}
                download={(fileName || 'document').replace(/\.pdf$/i, '') + '.docx'}
                style={s.primaryBtn}
              >
                <Download size={18} />
                Download {(fileName || 'document').replace(/\.pdf$/i, '')}.docx
              </a>
            </div>

            {/* Step 3: Re-upload */}
            <div style={s.card}>
              <div style={{ display: 'flex', alignItems: 'center', gap: spacing[3] }}>
                <div style={s.stepNum(true)}>3</div>
                <div style={{ fontSize: font.size.md, fontWeight: font.weight.semibold }}>
                  Upload the edited .docx
                </div>
              </div>
              <div {...getRootProps()} style={s.dropzone}>
                <input {...getInputProps()} />
                <Upload size={32} style={{ opacity: 0.5 }} />
                <div>
                  {isDragActive
                    ? 'Drop your .docx here'
                    : isMobile
                      ? 'Tap to upload edited .docx'
                      : 'Drag & drop your edited .docx here, or click to browse'}
                </div>
                <div style={{ fontSize: font.size.sm }}>Only .docx files accepted</div>
              </div>
            </div>

            <button style={s.secondaryBtn} onClick={onCancel}>
              <X size={16} /> Cancel
            </button>
          </div>
        )}

        {/* ── Saving / converting back ── */}
        {step === 'saving' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: spacing[4] }}>
            <div style={s.spinner} />
            <div style={{ fontSize: font.size.base, color: colors.textMuted, textAlign: 'center' }}>
              Converting your edited document back to PDF…
            </div>
          </div>
        )}
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
