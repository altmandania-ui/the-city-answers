// Edit mode (?edit=1): draggable points on the board path.
// Yellow squares sit on the path; small circles are the handles that bend it.
// Drag with the mouse or a finger, or focus a point with Tab and move it with the arrow keys (Shift for bigger steps).
import { useMemo, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { handleLines, handlesOf, movePoint, parsePath, pointOf, serializePath, type Handle, type Pt } from './pathEdit'

type Props = { d: string; onChange: (d: string) => void; onDragging: (on: boolean) => void }

export function EditHandles({ d, onChange, onDragging }: Props) {
  const segs = useMemo(() => parsePath(d), [d])
  const handles = useMemo(() => handlesOf(segs), [segs])
  const drag = useRef<{ h: Handle; svg: SVGSVGElement } | null>(null)

  const toSvg = (svg: SVGSVGElement, x: number, y: number): Pt => {
    const m = svg.getScreenCTM()
    if (!m) return { x, y }
    const p = new DOMPoint(x, y).matrixTransform(m.inverse())
    return { x: p.x, y: p.y }
  }
  const move = (h: Handle, to: Pt) => onChange(serializePath(movePoint(segs, h, to)))

  const onDown = (h: Handle) => (e: PointerEvent<SVGGElement>) => {
    const svg = (e.currentTarget as SVGGElement).ownerSVGElement
    if (!svg) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { h, svg }
    onDragging(true)
    e.preventDefault()
  }
  const onMove = (e: PointerEvent<SVGGElement>) => {
    if (!drag.current) return
    move(drag.current.h, toSvg(drag.current.svg, e.clientX, e.clientY))
  }
  const onUp = () => {
    if (!drag.current) return
    drag.current = null
    onDragging(false)
  }

  const onKey = (h: Handle) => (e: KeyboardEvent<SVGGElement>) => {
    const step = e.shiftKey ? 20 : 4
    const delta: Record<string, Pt> = { ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step } }
    const dd = delta[e.key]
    if (!dd) return
    e.preventDefault()
    e.stopPropagation() // the arrows move the point here, not the child
    const p = pointOf(segs, h)
    move(h, { x: p.x + dd.x, y: p.y + dd.y })
  }

  let n = 0
  return (
    <g className="edit-handles" role="group" aria-label="נקודות המסלול">
      {handleLines(segs).map(([a, b], i) => (
        <line key={i} className="edit-line" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      ))}
      {handles.map((h) => {
        const p = pointOf(segs, h)
        const label = h.kind === 'anchor' ? `נקודה במסלול ${++n}` : 'ידית עיקול'
        return (
          <g
            key={`${h.seg}-${h.i}`}
            className={`edit-point is-${h.kind}`}
            transform={`translate(${p.x} ${p.y})`}
            role="button"
            tabIndex={0}
            aria-label={label}
            onPointerDown={onDown(h)}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onKeyDown={onKey(h)}
          >
            {/* a large invisible circle, so the point is easy to grab */}
            <circle className="edit-hit" r={24} />
            {h.kind === 'anchor' ? <rect x={-10} y={-10} width={20} height={20} /> : <circle r={8} />}
          </g>
        )
      })}
    </g>
  )
}
