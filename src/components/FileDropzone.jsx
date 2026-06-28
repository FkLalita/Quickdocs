import { useCallback } from 'react'
import { useDropzone } from 'react-dropzone'

/**
 * FileDropzone
 *
 * Props:
 *   onFiles(files: File[])     — called when files are dropped or selected
 *   accept: object             — react-dropzone accept map, e.g. { 'application/pdf': ['.pdf'] }
 *   multiple: bool             — allow multiple files (default false)
 *   label: string              — instruction text shown in the zone
 *   sublabel: string           — smaller hint text (file size limits, formats, etc.)
 *   disabled: bool             — grey out while processing
 *   compact: bool              — smaller height for secondary dropzones
 */
export default function FileDropzone({
  onFiles,
  accept = { 'application/pdf': ['.pdf'] },
  multiple = false,
  label = 'Drop your PDF here',
  sublabel = 'or click to browse',
  disabled = false,
  compact = false,
}) {
  const onDrop = useCallback(
    (acceptedFiles) => {
      if (acceptedFiles.length > 0) onFiles(acceptedFiles)
    },
    [onFiles]
  )

  const { getRootProps, getInputProps, isDragActive, isDragReject } = useDropzone({
    onDrop,
    accept,
    multiple,
    disabled,
  })

  const borderColor = isDragReject
    ? '#ff4d4d'
    : isDragActive
      ? '#7c6af7'
      : disabled
        ? '#2a2a3e'
        : '#3a3a5c'

  const bgColor = isDragActive ? 'rgba(124,106,247,0.08)' : 'transparent'

  return (
    <div
      {...getRootProps()}
      style={{
        border: `2px dashed ${borderColor}`,
        borderRadius: 12,
        padding: compact ? '20px 16px' : '48px 24px',
        textAlign: 'center',
        cursor: disabled ? 'not-allowed' : 'pointer',
        background: bgColor,
        transition: 'border-color 0.15s, background 0.15s',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <input {...getInputProps()} />

      {/* Icon */}
      <div style={{ fontSize: compact ? 28 : 40, marginBottom: 10, userSelect: 'none' }}>
        {isDragReject ? '🚫' : isDragActive ? '📂' : '📄'}
      </div>

      {/* Label */}
      <p style={{
        margin: 0,
        fontSize: compact ? 14 : 16,
        fontWeight: 600,
        color: isDragActive ? '#7c6af7' : '#e0e0f0',
      }}>
        {isDragActive ? 'Drop it!' : label}
      </p>

      {/* Sublabel */}
      {!isDragActive && (
        <p style={{
          margin: '6px 0 0',
          fontSize: 13,
          color: '#7a7a9a',
        }}>
          {sublabel}
        </p>
      )}
    </div>
  )
}
