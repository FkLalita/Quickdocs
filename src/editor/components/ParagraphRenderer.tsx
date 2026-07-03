import React from 'react'
import { Paragraph, TextLine, TextSpan } from '../types'

interface Props {
  paragraph: Paragraph
  zoom: number
  isEditing: boolean
  isSelected: boolean
}

export const ParagraphRenderer: React.FC<Props> = ({ paragraph, zoom, isEditing, isSelected }) => {
  const z = zoom

  return (
    <div
      data-para-id={paragraph.id}
      style={{
        position: 'absolute',
        left: paragraph.bbox.x * z,
        top: paragraph.bbox.y * z,
        width: paragraph.bbox.w * z,
        minHeight: paragraph.bbox.h * z,
        outline: isSelected ? '1px solid #0066ff' : isEditing ? '1px solid #0066ff88' : 'none',
        boxSizing: 'border-box',
      }}
    >
      {paragraph.lines.map(line => (
        <LineRenderer key={line.id} line={line} zoom={z} paragraphY={paragraph.bbox.y} />
      ))}
    </div>
  )
}

interface LineProps {
  line: TextLine
  zoom: number
  paragraphY: number
}

const LineRenderer: React.FC<LineProps> = ({ line, zoom, paragraphY }) => {
  const z = zoom

  return (
    <div
      data-line-id={line.id}
      style={{
        position: 'absolute',
        left: (line.bbox.x - line.bbox.x) * z,  // relative to para
        top: (line.bbox.y - paragraphY) * z,
        width: line.bbox.w * z,
        height: line.bbox.h * z,
        display: 'flex',
        alignItems: 'baseline',
        whiteSpace: 'pre',
      }}
    >
      {line.spans.map(span => (
        <SpanRenderer key={span.id} span={span} zoom={z} />
      ))}
    </div>
  )
}

interface SpanProps {
  span: TextSpan
  zoom: number
}

const SpanRenderer: React.FC<SpanProps> = ({ span, zoom }) => {
  const color = `rgba(${Math.round(span.color.r * 255)},${Math.round(span.color.g * 255)},${Math.round(span.color.b * 255)},${span.color.a})`

  return (
    <span
      data-span-id={span.id}
      style={{
        fontFamily: span.font ? `${span.font.family}, ${span.font.fallback}` : 'Arial, sans-serif',
        fontSize: span.fontSize * zoom,
        fontWeight: span.font?.weight ?? 400,
        fontStyle: span.font?.italic ? 'italic' : 'normal',
        color,
        direction: span.direction,
        lineHeight: 1,
        display: 'inline',
        // NO contentEditable — editing goes through store/keydown
        pointerEvents: 'none',
      }}
    >
      {span.text}
    </span>
  )
}
