import React from 'react'
import { TextSelection } from '../types'

interface Props {
  selection: TextSelection
  zoom: number
}

export const SelectionRenderer: React.FC<Props> = ({ selection, zoom }) => {
  const { start, end } = selection

  // Single line selection
  if (start.y === end.y) {
    return (
      <div style={{
        position: 'absolute',
        left: Math.min(start.x, end.x),
        top: start.y,
        width: Math.abs(end.x - start.x),
        height: start.height,
        background: 'rgba(0,102,255,0.2)',
        pointerEvents: 'none',
      }} />
    )
  }

  // Multi-line — render three rects (start line, middle block, end line)
  return (
    <>
      <div style={{
        position: 'absolute',
        left: start.x,
        top: start.y,
        width: 800,  // to end of line — approximate
        height: start.height,
        background: 'rgba(0,102,255,0.2)',
        pointerEvents: 'none',
      }} />
      {end.y - start.y > start.height && (
        <div style={{
          position: 'absolute',
          left: 0,
          top: start.y + start.height,
          width: 800,
          height: end.y - start.y - start.height,
          background: 'rgba(0,102,255,0.2)',
          pointerEvents: 'none',
        }} />
      )}
      <div style={{
        position: 'absolute',
        left: 0,
        top: end.y,
        width: end.x,
        height: end.height,
        background: 'rgba(0,102,255,0.2)',
        pointerEvents: 'none',
      }} />
    </>
  )
}
