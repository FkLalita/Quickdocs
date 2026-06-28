
import { useCallback, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDropzone } from 'react-dropzone'
import {
  Upload, FileText, Layers, Scissors, RotateCw,
  Droplets, Hash, PenTool, Lock, Unlock,
  Image, ScanText, Camera, Minimize2, QrCode, AlignLeft
} from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { useIsMobile } from '../hooks/useMediaQuery'
import { Sun, Moon } from 'lucide-react'

const FEATURE_GRID = [
  { icon: Minimize2, label: 'Compress', color: '#f59e0b' },
  { icon: Layers, label: 'Merge', color: '#8b5cf6' },
  { icon: Scissors, label: 'Split', color: '#ec4899' },
  { icon: RotateCw, label: 'Rotate', color: '#06b6d4' },
  { icon: Droplets, label: 'Watermark', color: '#3b82f6' },
  { icon: Hash, label: 'Page Numbers', color: '#10b981' },
  { icon: PenTool, label: 'Sign', color: '#f97316' },
  { icon: Lock, label: 'Protect', color: '#ef4444' },
  { icon: Unlock, label: 'Unlock', color: '#22c55e' },
  { icon: FileText, label: 'Edit Text', color: '#6366f1' },
  { icon: Image, label: 'Image to PDF', color: '#14b8a6' },
  { icon: ScanText, label: 'OCR', color: '#a855f7' },
  { icon: Camera, label: 'Passport Photo', color: '#f43f5e' },
  { icon: QrCode, label: 'QR Code', color: '#0ea5e9' },
  { icon: AlignLeft, label: 'Word Count', color: '#84cc16' },
]

export default function Home() {
  const { colors, font, radius, spacing, transition, mode, toggle } = useTheme()
  const isMobile = useIsMobile()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)

  // Store file in sessionStorage key then navigate — Editor reads it
  const handleFile = useCallback((file) => {
    if (!file || file.type !== 'application/pdf') return
    const reader = new FileReader()
    reader.onload = (e) => {
      // Pass via navigation state so Editor picks it up without re-upload
      navigate('/editor', {
        state: { fileBytes: Array.from(new Uint8Array(e.target.result)), fileName: file.name }
      })
    }
    reader.readAsArrayBuffer(file)
  }, [navigate])

  const onDrop = useCallback((accepted) => handleFile(accepted[0]), [handleFile])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'] },
    multiple: false,
    noClick: true,
  })

  const s = {
    page: {
      minHeight: '100dvh',
      background: colors.bg,
      color: colors.text,
      fontFamily: font.family,
      display: 'flex',
      flexDirection: 'column',
    },

    nav: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: `0 ${isMobile ? spacing[4] : spacing[8]}`,
      height: '60px',
      background: colors.surface,
      borderBottom: `1px solid ${colors.border}`,
      flexShrink: 0,
    },

    logo: {
      fontSize: font.size.xl,
      fontWeight: font.weight.bold,
      color: colors.accent,
      letterSpacing: '-0.5px',
    },

    themeBtn: {
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      color: colors.textMuted,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '44px',
      height: '44px',
      borderRadius: radius.sm,
    },

    hero: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      textAlign: 'center',
      padding: isMobile
        ? `${spacing[10]} ${spacing[4]}`
        : `${spacing[12]} ${spacing[8]}`,
      gap: spacing[5],
    },

    badge: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: spacing[2],
      background: `${colors.accent}15`,
      border: `1px solid ${colors.accent}33`,
      borderRadius: radius.full,
      padding: `${spacing[1]} ${spacing[4]}`,
      fontSize: font.size.sm,
      color: colors.accent,
      fontWeight: font.weight.medium,
    },

    h1: {
      fontSize: isMobile ? '2rem' : '3rem',
      fontWeight: font.weight.bold,
      lineHeight: 1.15,
      color: colors.text,
      letterSpacing: '-1px',
      maxWidth: '680px',
    },

    accent: {
      color: colors.accent,
    },

    sub: {
      fontSize: isMobile ? font.size.base : font.size.lg,
      color: colors.textMuted,
      maxWidth: '480px',
      lineHeight: 1.7,
    },

    dropzone: {
      width: '100%',
      maxWidth: '520px',
      border: `2px dashed ${isDragActive ? colors.accent : colors.border}`,
      borderRadius: radius.xl,
      padding: isMobile ? spacing[8] : spacing[10],
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: spacing[4],
      cursor: 'default',
      background: isDragActive ? `${colors.accent}08` : colors.surface,
      transition: transition.base,
    },

    uploadBtn: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing[2],
      background: colors.accent,
      color: '#fff',
      border: 'none',
      borderRadius: radius.md,
      minHeight: '52px',
      padding: `0 ${spacing[6]}`,
      fontSize: font.size.md,
      fontFamily: font.family,
      fontWeight: font.weight.semibold,
      cursor: 'pointer',
      width: '100%',
      transition: transition.fast,
    },

    dropHint: {
      fontSize: font.size.base,
      color: colors.textSubtle,
    },

    // Features grid
    section: {
      padding: isMobile
        ? `${spacing[8]} ${spacing[4]}`
        : `${spacing[10]} ${spacing[8]}`,
      maxWidth: '960px',
      width: '100%',
      margin: '0 auto',
    },

    sectionTitle: {
      fontSize: isMobile ? font.size.xl : font.size['2xl'],
      fontWeight: font.weight.bold,
      color: colors.text,
      marginBottom: spacing[6],
      textAlign: 'center',
    },

    grid: {
      display: 'grid',
      gridTemplateColumns: isMobile
        ? 'repeat(3, 1fr)'
        : 'repeat(5, 1fr)',
      gap: spacing[3],
    },

    featureCard: (color) => ({
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: spacing[2],
      padding: isMobile ? spacing[3] : spacing[4],
      background: colors.surface,
      border: `1px solid ${colors.border}`,
      borderRadius: radius.lg,
      cursor: 'pointer',
      transition: transition.base,
      textAlign: 'center',
    }),

    featureIcon: (color) => ({
      width: isMobile ? '40px' : '48px',
      height: isMobile ? '40px' : '48px',
      borderRadius: radius.md,
      background: `${color}18`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    }),

    featureLabel: {
      fontSize: isMobile ? '11px' : font.size.sm,
      color: colors.textMuted,
      fontWeight: font.weight.medium,
      lineHeight: 1.3,
    },

    footer: {
      borderTop: `1px solid ${colors.border}`,
      padding: `${spacing[6]} ${spacing[8]}`,
      textAlign: 'center',
      fontSize: font.size.sm,
      color: colors.textSubtle,
    },
  }

  return (
    <div style={s.page}>
      {/* Nav */}
      <nav style={s.nav}>
        <span style={s.logo}>QuickDocs</span>
        <button style={s.themeBtn} onClick={toggle} aria-label="Toggle theme">
          {mode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </nav>

      {/* Hero */}
      <section style={s.hero} {...getRootProps()}>
        <input {...getInputProps()} />

        <div style={s.badge}>
          100% in your browser — no uploads to any server
        </div>

        <h1 style={s.h1}>
          Every PDF tool you need,{' '}
          <span style={s.accent}>right here</span>
        </h1>

        <p style={s.sub}>
          Compress, merge, split, sign, watermark, OCR and more.
          Works offline. Nothing leaves your device.
        </p>

        {/* Drop zone */}
        <div style={s.dropzone}>
          <Upload size={isMobile ? 32 : 40} style={{ color: colors.accent, opacity: 0.8 }} />

          {isDragActive ? (
            <p style={{ ...s.dropHint, color: colors.accent, fontWeight: font.weight.semibold }}>
              Drop your PDF here
            </p>
          ) : (
            <>
              <button
                style={s.uploadBtn}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={18} />
                {isMobile ? 'Upload PDF' : 'Choose a PDF file'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                style={{ display: 'none' }}
                onChange={e => handleFile(e.target.files?.[0])}
              />
              {!isMobile && (
                <span style={s.dropHint}>or drag and drop anywhere on this page</span>
              )}
            </>
          )}
        </div>
      </section>

      {/* Features grid */}
      <section style={s.section}>
        <h2 style={s.sectionTitle}>Everything in one place</h2>
        <div style={s.grid}>
          {FEATURE_GRID.map(({ icon: Icon, label, color }) => (
            <div
              key={label}
              style={s.featureCard(color)}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && fileInputRef.current?.click()}
            >
              <div style={s.featureIcon(color)}>
                <Icon size={isMobile ? 18 : 22} style={{ color }} />
              </div>
              <span style={s.featureLabel}>{label}</span>
            </div>
          ))}
        </div>
      </section>

      <footer style={s.footer}>
        QuickDocs — PDF toolkit that runs entirely in your browser
      </footer>
    </div>
  )
}
