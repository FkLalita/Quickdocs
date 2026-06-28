import { createContext, useContext, useState, useEffect, useMemo } from 'react'
import { THEMES, FONT, RADIUS, SPACING, TRANSITION } from '../theme'

const ThemeContext = createContext(null)

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(() => {
    try {
      return localStorage.getItem('qd-theme') || 'dark'
    } catch {
      return 'dark'
    }
  })

  useEffect(() => {
    try { localStorage.setItem('qd-theme', mode) } catch { }
    document.documentElement.setAttribute('data-theme', mode)
  }, [mode])

  const toggle = () => setMode(m => (m === 'dark' ? 'light' : 'dark'))

  const value = useMemo(() => ({
    mode,
    toggle,
    colors: THEMES[mode],
    font: FONT,
    radius: RADIUS,
    spacing: SPACING,
    transition: TRANSITION,
  }), [mode])

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}

// Convenience hook: returns a style-object factory bound to current theme
export function useStyles() {
  const theme = useTheme()
  return theme
}
