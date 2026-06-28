import { useState, useRef, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { ArrowLeft, Download } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useIsMobile } from '../hooks/useMediaQuery'

// Standard passport photo sizes (mm) → rendered at 300 DPI
const FORMATS = [
  { id: 'us', label: 'US (2×2 in)', w: 600, h: 600 },
  { id: 'eu', label: 'EU (35×45 mm)', w: 413, h: 531 },
  { id: 'ng', label: 'Nigeria (35×45 mm)', w: 413, h: 531 },
  { id: 'uk', label: 'UK (35×45 mm)', w: 413, h: 531 },
  { id: 'in', label: 'India (35×45 mm)', w: 413, h: 531 },
]

// Print sheet: 4×2 grid on A4 (landscape)
function buildSheet(sourceCanvas, format) {
  const A4_W = 3508   // A4 landscape at 300 DPI
  const A4_H = 2480
  const sheet = document.createElement('canvas')
  sheet.width = A4_W
  sheet.height = A4_H
  const ctx = sheet.getContext('2d')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, A4_W, A4_H)
  const cols = 4
  const rows = 2
  const padX = Math.floor((A4_W - cols * format.w) / (cols + 1))
  const padY = Math.floor((A4_H - rows * format.h) / (rows + 1))
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = padX + c * (format.w + padX)
      const y = padY + r * (format.h + padY)
      ctx.drawImage(sourceCanvas, x, y, format.w, format.h)
    }
  }
  return sheet
}

export default function PassportPhotoPage() {
  const { colors, font, radius, spacing } = useTheme()
  const isMobile = useIsMobile()
  const navigate = useNavigate()

  const [imgSrc, setImgSrc] = useState(null)
  const [format, setFormat] = useState(FORMATS[0])
  const [bgColor, setBgColor] = useState('#ffffff')
  const [result, setResult] = useState(null)   // dataURL of single photo
  const [sheet, setSheet] = useState(null)   // dataURL of print sheet
  const imgRef = useRef(null)

  const onDrop = useCallback((accepted) => {
    const file = accepted[0]
    if (!file) return
    const url = URL.createObjectURL(file)
    setImgSrc(url)
    setResult(null)
    setSheet(null)
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] },
    multiple: false,
  })

  const process = () => {
    const img = imgRef.current
    if (!img) return

    // Single photo canvas
    const canvas = document.createElement('canvas')
    canvas.width = format.w
    canvas.height = format.h
    const ctx = canvas.getContext('2d')

    // Background
    ctx.fillStyle = bgColor
    ctx.fillRect(0, 0, format.w, format.h)

    // Center-crop the face image to fill the frame
    const scale = Math.max(format.w / img.naturalWidth, format.h / img.naturalHeight)
    const sw = format.w / scale
    const sh = format.h / scale
    const sx = (img.naturalWidth - sw) / 2
    const sy = (img.naturalHeight - sh) / 2
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, format.w, format.h)

    const singleUrl = canvas.toDataURL('image/jpeg', 0.95)
    setResult(singleUrl)

    // Print sheet
    const sheetCanvas = buildSheet(canvas, format)
    setSheet(sheetCanvas.toDataURL('image/jpeg', 0.92))
  }

  const s = {
    page: {
      minHeight: '100dvh',
      background: colors.bg,
      color: colors.text,
      fontFamily: font.family,
      display: 'flex',
      flexDirection: 'column',
    },
    topbar: {
      display: 'flex',
      alignItems: 'center',
      gap: spacing[3],
      height: '52px',
      padding: `0 ${spacing[4]}`,
      background: colors.surface,
      borderBottom: `1px solid ${colors.border}`,
    },
    backBtn: {
      background: 'none', border: 'none', cursor: 'pointer', color: colors.text,
      display: 'flex', alignItems: 'center', minWidth: '44px', height: '44px',
      justifyContent: 'center', borderRadius: radius.sm,
    },
    title: { fontSize: font.size.lg, fontWeight: font.weight.semibold },
    body: {
      flex: 1,
      padding: isMobile ? spacing[4] : spacing[8],
      maxWidth: '600px',
      width: '100%',
      margin: '0 auto',
      display: 'flex',
      flexDirection: 'column',
      gap: spacing[5],
    },
    dropzone: {
      border: `2px dashed ${isDragActive ? colors.accent : colors.border}`,
      borderRadius: radius.lg,
      padding: spacing[8],
      textAlign: 'center',
      cursor: 'pointer',
      color: colors.textMuted,
      fontSize: font.size.base,
      background: isDragActive ? `${colors.accent}08` : 'transparent',
    },
    label: { fontSize: font.size.base, color: colors.textMuted, fontWeight: font.weight.medium },
    select: {
      background: colors.inputBg, border: `1px solid ${colors.border}`,
      color: colors.text, borderRadius: radius.sm, padding: `0 ${spacing[3]}`,
      fontSize: '16px', fontFamily: font.family, height: '44px', width: '100%', cursor: 'pointer',
    },
    primaryBtn: {
      background: colors.accent, border: 'none', color: '#fff', borderRadius: radius.md,
      minHeight: '48px', padding: `0 ${spacing[5]}`, fontSize: font.size.base,
      fontFamily: font.family, fontWeight: font.weight.semibold, cursor: 'pointer',
      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: spacing[2],
      width: '100%', textDecoration: 'none',
    },
    secondaryBtn: {
      background: colors.surface, border: `1px solid ${colors.border}`, color: colors.text,
      borderRadius: radius.md, minHeight: '48px', padding: `0 ${spacing[5]}`,
      fontSize: font.size.base, fontFamily: font.family, fontWeight: font.weight.medium,
      cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
      gap: spacing[2], width: '100%', textDecoration: 'none',
    },
  }

  return (
    <div style={s.page}>
      <div style={s.topbar}>
        <button style={s.backBtn} onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={20} />
        </button>
        <span style={s.title}>Passport Photo</span>
      </div>

      <div style={s.body}>
        {!imgSrc ? (
          <div {...getRootProps()} style={s.dropzone}>
            <input {...getInputProps()} />
            {isDragActive ? 'Drop photo here' : 'Tap to upload a portrait photo'}
          </div>
        ) : (
          <>
            {/* Hidden source img for processing */}
            <img ref={imgRef} src={imgSrc} alt="" crossOrigin="anonymous"
              style={{ display: 'none' }} onLoad={() => { }} />
            <img src={imgSrc} alt="Source"
              style={{ width: '100%', maxHeight: '240px', objectFit: 'contain', borderRadius: radius.md, border: `1px solid ${colors.border}` }} />
          </>
        )}

        <div>
          <label style={{ ...s.label, display: 'block', marginBottom: spacing[2] }}>Format</label>
          <select style={s.select} value={format.id}
            onChange={e => setFormat(FORMATS.find(f => f.id === e.target.value))}>
            {FORMATS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: spacing[3] }}>
          <label style={s.label}>Background color</label>
          <input type="color" value={bgColor} onChange={e => setBgColor(e.target.value)}
            style={{ width: '56px', height: '44px', border: 'none', borderRadius: radius.sm, cursor: 'pointer' }} />
        </div>

        <button style={{ ...s.primaryBtn, opacity: imgSrc ? 1 : 0.4 }}
          disabled={!imgSrc}
          onClick={process}>
          Generate Photo
        </button>

        {result && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: spacing[4] }}>
            <img src={result} alt="Passport photo"
              style={{ width: '160px', alignSelf: 'center', borderRadius: radius.md, border: `1px solid ${colors.border}`, boxShadow: colors.shadow }} />

            <a href={result} download="passport-photo.jpg" style={s.primaryBtn}>
              <Download size={16} /> Download Single
            </a>
            {sheet && (
              <a href={sheet} download="passport-sheet.jpg" style={s.secondaryBtn}>
                <Download size={16} /> Download Print Sheet (4×2)
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
