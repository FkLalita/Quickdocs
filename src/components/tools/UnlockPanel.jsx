import { panelStyles } from './shared'
import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export default function UnlockPanel({ runOp, busy, colors, font, radius, spacing }) {
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const s = panelStyles(colors, font, spacing, radius)

  return (
    <div style={s.stack}>
      <p style={{ fontSize: font.size.base, color: colors.textMuted, lineHeight: 1.6, margin: 0 }}>
        Enter the PDF password to remove encryption and save an unlocked copy.
      </p>

      <label style={s.label}>Password</label>
      <div style={{ position: 'relative' }}>
        <input
          style={{ ...s.input, paddingRight: '48px' }}
          type={showPw ? 'text' : 'password'}
          value={password}
          onChange={e => setPassword(e.target.value)}
          placeholder="Enter PDF password"
          autoComplete="current-password"
        />
        <button
          style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '44px', background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}
          onClick={() => setShowPw(v => !v)}
          type="button"
        >
          {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>

      <button
        style={s.primaryBtn}
        disabled={busy || !password}
        onClick={() => runOp('unlock', { password }, 'Unlock PDF')}
      >
        Remove Password
      </button>
    </div>
  )
}
