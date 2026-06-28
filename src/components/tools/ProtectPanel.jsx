import { panelStyles } from './shared'
import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export default function ProtectPanel({ colors, font, radius, spacing }) {
  const [userPw, setUserPw] = useState('')
  const [ownerPw, setOwnerPw] = useState('')
  const [showPw, setShowPw] = useState(false)
  const s = panelStyles(colors, font, spacing, radius)

  return (
    <div style={s.stack}>
      <div style={{
        background: `${colors.warning}18`,
        border: `1px solid ${colors.warning}44`,
        borderRadius: radius.md,
        padding: spacing[4],
        fontSize: font.size.base,
        color: colors.text,
        lineHeight: 1.6,
      }}>
        PDF encryption is not supported by pdf-lib in the browser.
        Use a server-side tool or an offline utility like qpdf / pdftk to set passwords.
      </div>

      <label style={s.label}>User password (open)</label>
      <div style={{ position: 'relative' }}>
        <input
          style={{ ...s.input, paddingRight: '48px' }}
          type={showPw ? 'text' : 'password'}
          value={userPw}
          onChange={e => setUserPw(e.target.value)}
          placeholder="Password to open the PDF"
          autoComplete="new-password"
        />
        <button
          style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '44px', background: 'none', border: 'none', cursor: 'pointer', color: colors.textMuted }}
          onClick={() => setShowPw(v => !v)}
          type="button"
        >
          {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>

      <label style={s.label}>Owner password (permissions)</label>
      <input
        style={s.input}
        type={showPw ? 'text' : 'password'}
        value={ownerPw}
        onChange={e => setOwnerPw(e.target.value)}
        placeholder="Optional — restricts editing"
        autoComplete="new-password"
      />

      <button style={{ ...s.primaryBtn, opacity: 0.5, cursor: 'not-allowed' }} disabled>
        Protect (unavailable in browser)
      </button>
    </div>
  )
}
