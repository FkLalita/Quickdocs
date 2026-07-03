import React, { useEffect, useState } from 'react'
import { CursorPosition } from '../types'

interface Props {
  cursor: CursorPosition
  zoom: number
}

export const CursorRenderer: React.FC<Props> = ({ cursor, zoom }) => {
  const [visible, setVisible] = useState(true)

  // Blink at 530ms interval
  useEffect(() => {
    const t = setInterval(() => setVisible(v => !v), 530)
    return () => clearInterval(t)
  }, [])

  // Reset blink on cursor move
  useEffect(() => { setVisible(true) }, [cursor.x, cursor.y, cursor.charIndex])

  if (!visible) return null

  return (
    <div
      style={{
        position: 'absolute',
        left: cursor.x,
        top: cursor.y,
        width: '2px',
        height: cursor.height,
        background: '#0066ff',
        pointerEvents: 'none',
        zIndex: 100,
      }}
    />
  )
}
