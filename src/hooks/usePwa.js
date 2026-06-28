import { useState, useEffect } from 'react'

/**
 * usePwa()
 *
 * Captures the browser's PWA install prompt so you can show
 * a custom "Install app" button instead of the browser's default banner.
 *
 * Returns:
 *   canInstall: bool   — true when browser is ready to prompt
 *   install: fn        — call this when user clicks "Install"
 *   installed: bool    — true after user accepts
 */
export function usePwa() {
  const [prompt, setPrompt] = useState(null)
  const [canInstall, setCanInstall] = useState(false)
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    const handler = (e) => {
      // Prevent browser from auto-showing the mini-infobar
      e.preventDefault()
      setPrompt(e)
      setCanInstall(true)
    }

    window.addEventListener('beforeinstallprompt', handler)

    // Detect if already installed (standalone mode)
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setInstalled(true)
      setCanInstall(false)
    }

    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  const install = async () => {
    if (!prompt) return
    prompt.prompt()
    const { outcome } = await prompt.userChoice
    if (outcome === 'accepted') {
      setInstalled(true)
      setCanInstall(false)
    }
    setPrompt(null)
  }

  return { canInstall, install, installed }
}
