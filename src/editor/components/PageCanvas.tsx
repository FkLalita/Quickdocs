import React, { useRef, useEffect, useCallback, useState } from 'react'
import { useEditorStore } from '../store'
import { hitTestCursor } from '../cursorEngine'
import { Paragraph, ImageObject } from '../types'
import { ParagraphRenderer } from './ParagraphRenderer'
import { CursorRenderer } from './CursorRenderer'
import { SelectionRenderer } from './SelectionRenderer'
import { ImageRenderer } from './ImageRenderer'

interface PageCanvasProps {
  pageIndex: number
  width: number
  height: number
}

export const PageCanvas: React.FC<PageCanvasProps> = ({ pageIndex, width, height }) => {
  const {
    sceneGraph, cursor, selection, activeTool,
    zoom, selectedIds, setCursor, setSelection,
    setSelectedIds, updateRawText, setTool,
  } = useEditorStore()

  const containerRef = useRef<HTMLDivElement>(null)
  const [editingId, setEditingId] = useState<string | null>(null)

  // Get objects for this page
  const pageParas = React.useMemo(() => {
    const order = sceneGraph.pageOrder.get(pageIndex) || []
    return order
      .map(id => sceneGraph.paragraphs.get(id))
      .filter((p): p is Paragraph => !!p)
  }, [sceneGraph, pageIndex])

  const pageImages = React.useMemo(() => {
    return Array.from(sceneGraph.images.values())
      .filter(img => img.pageIndex === pageIndex)
  }, [sceneGraph, pageIndex])

  // Click handler — hit test to find cursor position
  const handleClick = useCallback((e: React.MouseEvent) => {
    const rect = containerRef.current!.getBoundingClientRect()
    const clickX = (e.clientX - rect.left)
    const clickY = (e.clientY - rect.top)

    const hit = hitTestCursor(sceneGraph.paragraphs, clickX, clickY, zoom)

    if (hit) {
      setCursor(hit)
      setEditingId(hit.paragraphId)
      setTool('text')
    } else {
      setCursor(null)
      setEditingId(null)
      setTool('select')
    }
  }, [sceneGraph, zoom, setCursor, setTool])

  // Keyboard handler — real-time text editing
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (!cursor || !editingId) return

    const para = sceneGraph.paragraphs.get(editingId)
    if (!para) return

    e.preventDefault()

    if (e.key === 'z' && (e.ctrlKey || e.metaKey)) {
      if (e.shiftKey) useEditorStore.getState().redo()
      else useEditorStore.getState().undo()
      return
    }

    let text = para.rawText
    // Find absolute char position in rawText from cursor
    const absPos = getAbsolutePosition(para, cursor.spanIndex, cursor.charIndex)

    if (e.key === 'Backspace') {
      if (absPos > 0) {
        text = text.slice(0, absPos - 1) + text.slice(absPos)
        updateRawText(editingId, text)
        // Move cursor back
        setCursor({ ...cursor, charIndex: Math.max(0, cursor.charIndex - 1) })
      }
    } else if (e.key === 'Delete') {
      if (absPos < text.length) {
        text = text.slice(0, absPos) + text.slice(absPos + 1)
        updateRawText(editingId, text)
      }
    } else if (e.key === 'ArrowLeft') {
      setCursor({ ...cursor, charIndex: Math.max(0, cursor.charIndex - 1) })
    } else if (e.key === 'ArrowRight') {
      const maxPos = para.lines[0]?.spans[0]?.text.length ?? 0
      setCursor({ ...cursor, charIndex: Math.min(maxPos, cursor.charIndex + 1) })
    } else if (e.key === 'Enter') {
      text = text.slice(0, absPos) + '\n' + text.slice(absPos)
      updateRawText(editingId, text)
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      // Regular character
      text = text.slice(0, absPos) + e.key + text.slice(absPos)
      updateRawText(editingId, text)
      setCursor({ ...cursor, charIndex: cursor.charIndex + 1 })
    }
  }, [cursor, editingId, sceneGraph, updateRawText, setCursor])

  function getAbsolutePosition(para: Paragraph, spanIndex: number, charIndex: number): number {
    let pos = 0
    for (let li = 0; li < para.lines.length; li++) {
      for (let si = 0; si < spanIndex && si < para.lines[li].spans.length; si++) {
        pos += para.lines[li].spans[si].text.length
      }
    }
    return pos + charIndex
  }

  return (
    <div
      ref={containerRef}
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      style={{
        position: 'relative',
        width: width * zoom,
        height: height * zoom,
        background: '#ffffff',
        boxShadow: '0 2px 16px rgba(0,0,0,0.15)',
        outline: 'none',
        overflow: 'hidden',
        cursor: activeTool === 'text' ? 'text' : 'default',
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      {/* Images rendered first (background layer) */}
      {pageImages.map(img => (
        <ImageRenderer key={img.id} image={img} zoom={zoom} />
      ))}

      {/* Text paragraphs */}
      {pageParas.map(para => (
        <ParagraphRenderer
          key={para.id}
          paragraph={para}
          zoom={zoom}
          isEditing={editingId === para.id}
          isSelected={selectedIds.has(para.id)}
        />
      ))}

      {/* Selection highlight */}
      {selection && <SelectionRenderer selection={selection} zoom={zoom} />}

      {/* Blinking cursor */}
      {cursor && editingId && (
        <CursorRenderer cursor={cursor} zoom={zoom} />
      )}
    </div>
  )
}
