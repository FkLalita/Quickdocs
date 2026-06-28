export function ToolLayout({ title, description, children }) {
  return (
    <div style={{ maxWidth: 560, margin: '0 auto', padding: '32px 16px' }}>
      <h1 style={{ fontSize: 24, fontWeight: 700, color: '#e0e0f0', margin: '0 0 6px' }}>{title}</h1>
      <p style={{ margin: '0 0 28px', color: '#7a7a9a', fontSize: 14 }}>{description}</p>
      {children}
    </div>
  )
}

export function ProgressBar({ percent, message }) {
  return (
    <div style={{ marginTop: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
        <span style={{ fontSize: 13, color: '#7a7a9a' }}>{message || 'Processing…'}</span>
        <span style={{ fontSize: 13, color: '#7c6af7' }}>{percent}%</span>
      </div>
      <div style={{ height: 6, background: '#2a2a45', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{
          height: '100%',
          width: `${percent}%`,
          background: 'linear-gradient(90deg, #7c6af7, #a78bfa)',
          borderRadius: 3,
          transition: 'width 0.2s',
        }} />
      </div>
    </div>
  )
}

export function ErrorMsg({ message }) {
  return (
    <div style={{
      marginTop: 16, padding: '12px 16px',
      background: 'rgba(255,77,77,0.1)',
      border: '1px solid rgba(255,77,77,0.3)',
      borderRadius: 8, fontSize: 13, color: '#ff8080',
    }}>
      {message}
    </div>
  )
}

export const labelStyle = {
  display: 'block', fontSize: 13, fontWeight: 600,
  color: '#c0c0e0', marginBottom: 4,
}

export const inputStyle = {
  width: '100%', padding: '10px 12px',
  background: '#1e1e35', border: '1px solid #3a3a5c',
  borderRadius: 8, color: '#e0e0f0', fontSize: 14,
  outline: 'none', boxSizing: 'border-box',
}

export const primaryBtn = {
  display: 'block', width: '100%', marginTop: 16,
  padding: '14px 0',
  background: 'linear-gradient(135deg, #7c6af7, #a78bfa)',
  color: '#fff', border: 'none', borderRadius: 10,
  fontSize: 15, fontWeight: 600, cursor: 'pointer',
}

export const ghostBtn = {
  display: 'block', width: '100%', marginTop: 8,
  padding: '12px 0', background: 'transparent',
  color: '#7a7a9a', border: '1px solid #3a3a5c',
  borderRadius: 10, fontSize: 14, cursor: 'pointer',
}

export const fileRow = {
  display: 'flex', alignItems: 'center',
  background: '#1e1e35', borderRadius: 8,
  padding: '10px 12px', marginBottom: 6,
}
