import React, { useRef, useState, useCallback } from 'react'
import { ImageObject } from '../types'
import { useEditorStore } from '../store'
import { updateImageBbox } from '../sceneGraph'

interface Props {
  image: ImageObject
  zoom: number
}

export const ImageRenderer: React.FC<Props> = ({ image, zoom }) => {
  const { sceneGraph, setSceneGraph, selectedIds, setSelectedIds } = useEditorStore()
  const isSelected = selectedIds.has(image.id)
  const dragRef = useRef<{ startX: number; startY: number; origBbox: typeof image.bbox } | null>(null)

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation()
    setSelectedIds(new Set([image.id]))
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origBbox: { ...image.bbox },
    }

    const onMove = (ev: MouseEvent) => {
      if (!dragRef.current) return
      const dx = (ev.clientX - dragRef.current.startX) / zoom
      const dy = (ev.clientY - dragRef.current.startY) / zoom
      const next = updateImageBbox(sceneGraph, image.id, {
        ...dragRef.current.origBbox,
        x: dragRef.current.origBbox.x + dx,
        y: dragRef.current.origBbox.y + dy,
      })
      setSceneGraph(next, false)  // no snapshot during drag
    }

    const onUp = (ev: MouseEvent) => {
      // Snapshot on mouse up
      if (dragRef.current) {
        const dx = (ev.clientX - dragRef.current.startX) / zoom
        const dy = (ev.clientY - dragRef.current.startY) / zoom
        const next = updateImageBbox(sceneGraph, image.id, {
          ...dragRef.current.origBbox,
          x: dragRef.current.origBbox.x + dx,
          y: dragRef.current.origBbox.y + dy,
        })
        setSceneGraph(next, true)  // snapshot for undo
      }
      dragRef.current = null
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  return (
    <div
      onMouseDown={handleMouseDown}
      style={{
        position: 'absolute',
        left: image.bbox.x * zoom,
        top: image.bbox.y * zoom,
        width: image.bbox.w * zoom,
        height: image.bbox.h * zoom,
        outline: isSelected ? '2px solid #0066ff' : 'none',
        cursor: 'move',
        opacity: image.opacity,
        transform: `rotate(${image.rotation}deg)`,
      }}
    >
      <img
        src={image.src}
        draggable={false}
        style={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
      />

      {/* Resize handles */}
      {isSelected && ['nw', 'ne', 'sw', 'se'].map(corner => (
        <div key={corner} style={{
          position: 'absolute',
          width: '8px',
          height: '8px',
          background: '#fff',
          border: '2px solid #0066ff',
          borderRadius: '50%',
          ...(corner.includes('n') ? { top: -4 } : { bottom: -4 }),
          ...(corner.includes('w') ? { left: -4 } : { right: -4 }),
          cursor: corner + '-resize',
        }} />
      ))}
    </div>
  )
}
