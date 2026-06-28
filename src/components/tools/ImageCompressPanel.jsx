import { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import { Download } from 'lucide-react'
import { panelStyles } from './shared'

export default function ImageCompressPanel({ mupdfWorker, colors, font, radius, spacing }) {
  const [imageFile, setImageFile] = useState(null)
  const [preview,   setPreview]   = useState(null)
  const [quality,   setQuality]   = useState(75)
  const [result,    setResult]    = useState(null)
  const [running,   setRunning]   = useState(false)
  const s = panelStyles(colors, font, spacing, radius)

  const onDrop = useCallback((accepted) => {
    const file = accepted[0]
    if (!file) return
    setImageFile(file)
    setResult(null)
    setPreview(URL.createObjectURL(file))
  }, [])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/png': ['.png'], 'image/jpeg': ['.jpg', '.jpeg'] },
    multiple: false,
  })

  const handleCompress = async () => {
    if (!imageFile) return
    setRunning(true)
    try {
      const buf    = await imageFile.arrayBuffer()
      const res    = await mupdfWorker.call('compressImage', { buffer: buf, quality })
      const blob   = new Blob([res], { type: 'image/jpeg' })
      const url    = URL.createObjectURL(blob)
      setResult({ url, originalSize: imageFile.size, newSize: blob.size })
    } finally {
      setRunning(false)
    }
  }

  const fmt = (bytes) =>
    bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / (1024 * 1024)).toFixed(2)} MB`

  return (
    <div style={s.stack}>
      {!imageFile ? (
        <div
          {...getRootProps()}
          style={{
            border:       `2px dashed ${isDragActive ? colors.accent : colors.border}`,
            borderRadius: radius.md,
            padding:      spacing[8],
            textAlign:    'center',
            cursor:       'pointer',
            background:   isDragActive ? `${colors.accent}08` : 'transparent',
            color:        colors.textMuted,
            fontSize:     font.size.base,
          }}
        >
          <input {...getInputProps()} />
          Tap to add an image (PNG or JPG)
        </div>
      ) : (
        <img
          src={preview}
          alt="Preview"
          style={{
            width:        '100%',
            borderRadius: radius.md,
            border:       `1px solid ${colors.border}`,
          }}
        />
      )}

      <label style={s.label}>JPEG quality: {quality}%</label>
      <input
        type="range"
        min={10}
        max={100}
        value={quality}
        style={{ width: '100%', height: '32px' }}
        onChange={e => setQuality(+e.target.value)}
      />

      <button
        style={{ ...s.primaryBtn, opacity: imageFile && !running ? 1 : 0.4 }}
        disabled={!imageFile || running}
        onClick={handleCompress}
      >
        {running ? 'Compressing…' : 'Compress Image'}
      </button>

      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: spacing[3] }}>
          <div
            style={{
              background:   `${colors.success}18`,
              border:       `1px solid ${colors.success}44`,
              borderRadius: radius.md,
              padding:      spacing[4],
              fontSize:     font.size.base,
              lineHeight:   1.7,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: colors.textMuted }}>Original</span>
              <span style={{ color: colors.text }}>{fmt(result.originalSize)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: colors.textMuted }}>Compressed</span>
              <span style={{ color: colors.success }}>{fmt(result.newSize)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: colors.textMuted }}>Saved</span>
              <span style={{ color: colors.success, fontWeight: 600 }}>
                {Math.round((1 - result.newSize / result.originalSize) * 100)}%
              </span>
            </div>
          </div>

          <button
            style={s.primaryBtn}
            onClick={() => {
              const a = document.createElement('a')
              a.href = result.url
              a.download = 'compressed.jpg'
              a.click()
            }}
          >
            <Download size={16} />
            Download Compressed
          </button>
        </div>
      )}
    </div>
  )
}
