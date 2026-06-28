import { useNavigate, useLocation } from 'react-router-dom'

export default function Layout({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const isHome = location.pathname === '/'

  return (
    <div style={{
      minHeight: '100vh',
      background: '#0f0f1a',
      color: '#e0e0f0',
      fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
      display: 'flex',
      flexDirection: 'column',
    }}>

      {/* Header */}
      <header style={{
        borderBottom: '1px solid #1e1e35',
        padding: '0 16px',
        height: 56,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky',
        top: 0,
        background: 'rgba(15,15,26,0.92)',
        backdropFilter: 'blur(12px)',
        zIndex: 100,
      }}>
        {/* Logo */}
        <button
          onClick={() => navigate('/')}
          style={{
            background: 'none', border: 'none',
            cursor: 'pointer', display: 'flex',
            alignItems: 'center', gap: 8, padding: 0,
          }}
        >
          <div style={{
            width: 28, height: 28,
            background: 'linear-gradient(135deg, #7c6af7, #a78bfa)',
            borderRadius: 7,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 14,
          }}>
            ⚡
          </div>
          <span style={{ fontSize: 17, fontWeight: 700, color: '#e0e0f0' }}>
            QuickDocs
          </span>
        </button>

        {/* Back button on tool pages */}
        {!isHome && (
          <button
            onClick={() => navigate('/')}
            style={{
              background: 'none',
              border: '1px solid #2a2a45',
              borderRadius: 8,
              padding: '6px 14px',
              color: '#7a7a9a',
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            ← All tools
          </button>
        )}
      </header>

      {/* Main content */}
      <main style={{ flex: 1 }}>
        {children}
      </main>

      {/* Footer */}
      <footer style={{
        borderTop: '1px solid #1e1e35',
        padding: '20px 16px',
        textAlign: 'center',
      }}>
        <p style={{ margin: 0, fontSize: 12, color: '#3a3a5c' }}>
          QuickDocs — Free document tools. Files processed locally. No uploads. No tracking.
        </p>
      </footer>
    </div>
  )
}
