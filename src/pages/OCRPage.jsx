import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { createWorker } from 'tesseract.js'
import { ArrowLeft, Copy, Download } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useIsMobile } from '../hooks/useMediaQuery'
import * as pdfjsLib from 'pdfjs-dist'
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl

export default function OCRPage() {
  const { colors, font, radius, spacing } = useTheme()
  const isMobile = useIsMobile()
  const navigate = useNavigate()

  const [file, setFile] = useState(null)
  const [lang, setLang] = useState('eng')
  const [progress, setProgress] = useState(0)
  const [running, setRunning] = useState(false)
  const [text, setText] = useState('')
  const [copied, setCopied] = useState(false)

  const onDrop = useCallback((accepted) => {
    const f = accepted[0]
    if (f) { setFile(f); setText(''); setProgress(0) }
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'application/pdf': ['.pdf'], 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] },
    multiple: false,
  })

  // Convert first PDF page to image data URL for Tesseract
  const pdfToImageUrl = async (buffer) => {
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise
    const page = await doc.getPage(1)
    const vp = page.getViewport({ scale: 2 })
    const canvas = document.createElement('canvas')
    canvas.width = vp.width
    canvas.height = vp.height
    await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise
    return canvas.toDataURL('image/png')
  }

  const handleOCR = async () => {
    if (!file) return
    setRunning(true)
    setText('')
    setProgress(0)
    try {
      let imageSource
      if (file.type === 'application/pdf') {
        const buf = await file.arrayBuffer()
        imageSource = await pdfToImageUrl(buf)
      } else {
        imageSource = URL.createObjectURL(file)
      }

      const worker = await createWorker(lang, 1, {
        logger: m => {
          if (m.status === 'recognizing text') setProgress(Math.round(m.progress * 100))
        }
      })
      const { data: { text: result } } = await worker.recognize(imageSource)
      await worker.terminate()
      setText(result)
    } catch (e) {
      setText(`Error: ${e.message}`)
    } finally {
      setRunning(false)
      setProgress(100)
    }
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    })
  }

  const handleDownload = () => {
    const blob = new Blob([text], { type: 'text/plain' })
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'ocr-result.txt' })
    a.click()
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
      flexShrink: 0,
    },
    backBtn: {
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      color: colors.text,
      display: 'flex',
      alignItems: 'center',
      minWidth: '44px',
      height: '44px',
      justifyContent: 'center',
      borderRadius: radius.sm,
    },
    title: { fontSize: font.size.lg, fontWeight: font.weight.semibold },
    body: {
      flex: 1,
      padding: isMobile ? spacing[4] : spacing[8],
      maxWidth: '720px',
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
      transition: 'all 0.15s ease',
    },
    select: {
      background: colors.inputBg,
      border: `1px solid ${colors.border}`,
      color: colors.text,
      borderRadius: radius.sm,
      padding: `0 ${spacing[3]}`,
      fontSize: '16px',
      fontFamily: font.family,
      height: '44px',
      width: '100%',
      cursor: 'pointer',
    },
    progressBar: {
      height: '4px',
      background: colors.border,
      borderRadius: radius.full,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      width: `${progress}%`,
      background: colors.accent,
      transition: 'width 0.2s ease',
      borderRadius: radius.full,
    },
    textarea: {
      width: '100%',
      minHeight: isMobile ? '200px' : '300px',
      background: colors.inputBg,
      border: `1px solid ${colors.border}`,
      color: colors.text,
      borderRadius: radius.md,
      padding: spacing[4],
      fontSize: '16px',
      fontFamily: font.mono,
      lineHeight: 1.7,
      resize: 'vertical',
      outline: 'none',
      boxSizing: 'border-box',
    },
    primaryBtn: {
      background: colors.accent,
      border: 'none',
      color: '#fff',
      borderRadius: radius.md,
      minHeight: '48px',
      padding: `0 ${spacing[5]}`,
      fontSize: font.size.base,
      fontFamily: font.family,
      fontWeight: font.weight.semibold,
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing[2],
    },
  }

  return (
    <div style={s.page}>
      <div style={s.topbar}>
        <button style={s.backBtn} onClick={() => navigate(-1)} aria-label="Back">
          <ArrowLeft size={20} />
        </button>
        <span style={s.title}>OCR — Extract Text</span>
      </div>

      <div style={s.body}>
        <div {...getRootProps()} style={s.dropzone}>
          <input {...getInputProps()} />
          {file
            ? <span style={{ color: colors.text, fontWeight: font.weight.medium }}>{file.name}</span>
            : isDragActive ? 'Drop file here'
              : 'Tap to upload PDF or image'}
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: spacing[2], fontSize: font.size.base, color: colors.textMuted }}>
            Language
          </label>
          <select style={s.select} value={lang} onChange={e => setLang(e.target.value)}>
            <option value="eng">English</option>
            <option value="fra">French</option>
            <option value="deu">German</option>
            <option value="spa">Spanish</option>
            <option value="por">Portuguese</option>
            <option value="ita">Italian</option>
            <option value="ara">Arabic</option>
            <option value="chi_sim">Chinese (Simplified)</option>
            <option value="hin">Hindi</option>
            <option value="yor">Yoruba</option>
            <option value="hau">Hausa</option>
          </select>
        </div>

        {running && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: spacing[2], fontSize: font.size.base, color: colors.textMuted }}>
              <span>Recognising text…</span><span>{progress}%</span>
            </div>
            <div style={s.progressBar}><div style={s.progressFill} /></div>
          </div>
        )}

        <button style={{ ...s.primaryBtn, opacity: file && !running ? 1 : 0.4 }}
          disabled={!file || running}
          onClick={handleOCR}>
          {running ? 'Running OCR…' : 'Extract Text'}
        </button>

        {text && (
          <>
            <div style={{ display: 'flex', gap: spacing[2], flexWrap: 'wrap' }}>
              <button style={{ ...s.primaryBtn, flex: 1, background: colors.surface, color: colors.text, border: `1px solid ${colors.border}` }}
                onClick={handleCopy}>
                <Copy size={16} /> {copied ? 'Copied!' : 'Copy'}
              </button>
              <button style={{ ...s.primaryBtn, flex: 1, background: colors.surface, color: colors.text, border: `1px solid ${colors.border}` }}
                onClick={handleDownload}>
                <Download size={16} /> Download .txt
              </button>
            </div>
            <textarea
              style={s.textarea}
              value={text}
              onChange={e => setText(e.target.value)}
              spellCheck={false}
            />
          </>
        )}
      </div>
    </div>
  )
}
