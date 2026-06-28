import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { useIsMobile } from '../hooks/useMediaQuery'

export default function ToolPanel({ open, onClose, title, width = 380, children }) {
  const { colors, font, radius, spacing, transition } = useTheme()
  const isMobile = useIsMobile()
  const panelRef = useRef(null)

  // Close on Escape
  useEffect(() => {
    if (!open) return
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  // Focus panel when opened
  useEffect(() => {
    if (open && panelRef.current) panelRef.current.focus()
  }, [open])

  // Prevent body scroll when panel open on mobile
  useEffect(() => {
    if (isMobile) {
      document.body.style.overflow = open ? 'hidden' : ''
      return () => { document.body.style.overflow = '' }
    }
  }, [open, isMobile])

  const s = {
    backdrop: {
      position: 'fixed',
      inset: 0,
      background: colors.overlay,
      zIndex: 100,
      opacity: open ? 1 : 0,
      pointerEvents: open ? 'auto' : 'none',
      transition: transition.base,
      // On desktop, backdrop is dimmer / doesn't cover toolbar
      ...(isMobile ? {} : { top: '52px' }),
    },

    // ── Mobile: bottom sheet ──────────────────────────────────────────────
    mobilePanel: {
      position: 'fixed',
      bottom: 0,
      left: 0,
      right: 0,
      maxHeight: '85vh',
      background: colors.panelBg,
      borderRadius: `${radius.xl} ${radius.xl} 0 0`,
      boxShadow: `0 -8px 40px rgba(0,0,0,0.4)`,
      zIndex: 101,
      display: 'flex',
      flexDirection: 'column',
      transform: open ? 'translateY(0)' : 'translateY(105%)',
      transition: 'transform 0.32s cubic-bezier(0.4,0,0.2,1)',
      outline: 'none',
      // Safe area for notched phones
      paddingBottom: 'env(safe-area-inset-bottom)',
    },

    // ── Desktop: side panel ───────────────────────────────────────────────
    desktopPanel: {
      position: 'fixed',
      top: '52px',
      right: 0,
      bottom: 0,
      width: `${width}px`,
      maxWidth: '100vw',
      background: colors.panelBg,
      borderLeft: `1px solid ${colors.border}`,
      boxShadow: colors.shadow,
      zIndex: 101,
      display: 'flex',
      flexDirection: 'column',
      transform: open ? 'translateX(0)' : `translateX(${width + 8}px)`,
      transition: 'transform 0.28s cubic-bezier(0.4,0,0.2,1)',
      outline: 'none',
    },

    // ── Drag handle (mobile only) ─────────────────────────────────────────
    handle: {
      flexShrink: 0,
      display: 'flex',
      justifyContent: 'center',
      paddingTop: spacing[3],
      paddingBottom: spacing[2],
    },
    handleBar: {
      width: '40px',
      height: '4px',
      borderRadius: radius.full,
      background: colors.border,
    },

    header: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: `${spacing[3]} ${spacing[4]}`,
      borderBottom: `1px solid ${colors.border}`,
      flexShrink: 0,
      minHeight: '52px',
    },
    title: {
      fontSize: font.size.lg,
      fontWeight: font.weight.semibold,
      color: colors.text,
      fontFamily: font.family,
    },
    closeBtn: {
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      color: colors.textMuted,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      // 44×44 touch target
      width: '44px',
      height: '44px',
      borderRadius: radius.sm,
      transition: transition.fast,
      flexShrink: 0,
    },
    body: {
      flex: 1,
      overflowY: 'auto',
      padding: isMobile ? `${spacing[4]} ${spacing[4]}` : spacing[5],
      fontFamily: font.family,
      color: colors.text,
      // Momentum scrolling on iOS
      WebkitOverflowScrolling: 'touch',
    },
  }

  const panelStyle = isMobile ? s.mobilePanel : s.desktopPanel

  return (
    <>
      <div style={s.backdrop} onClick={onClose} aria-hidden="true" />

      <div
        ref={panelRef}
        style={panelStyle}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        {/* Drag handle — mobile only */}
        {isMobile && (
          <div style={s.handle}>
            <div style={s.handleBar} />
          </div>
        )}

        {/* Header */}
        <div style={s.header}>
          <span style={s.title}>{title}</span>
          <button style={s.closeBtn} onClick={onClose} aria-label="Close panel">
            <X size={20} />
          </button>
        </div>

        {/* Scrollable body */}
        <div style={s.body}>
          {children}
        </div>
      </div>
    </>
  )
}
