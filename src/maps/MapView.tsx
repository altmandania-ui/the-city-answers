// The map frames from Figma, live: "מפה · הדרך לבית הספר (לרוחב)" and "השער · תקריב".
// The picture is the frame's own ground and buildings layers. The markings (labels, risk points, crossings,
// route elements, street names, legend, footnote) are drawn here from mapData.ts, so they stay sharp,
// can be clicked, and can be switched on and off. Zoom with the buttons or the mouse wheel; drag to move.
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { cells, stationById } from '../data'
import { itemsForCode } from '../catalog/catalogData'
import { legend, legendPeople, mapInk, mapFrames, type Callout, type MapFrame, type Pt } from './mapData'

type Box = { x: number; y: number; w: number; h: number }
type Show = { risks: boolean; crossings: boolean; tags: boolean; callouts: boolean }

const RED = mapInk.red
const INK = mapInk.ink

/** The title in key-cap tiles, as in the frames. */
export function KeyTitle({ text, id }: { text: string; id: string }) {
  return (
    <h2 id={id} className="key-title" aria-label={text}>
      {text.split(' ').map((word, i) => (
        // a word with no Hebrew letters (like "1:20") keeps its left-to-right order, as in the frame
        <span key={i} className="key-word" aria-hidden="true" dir={/[\u0590-\u05FF]/.test(word) ? undefined : 'ltr'}>
          {[...word].map((ch, j) => (
            <span key={j} className="key">
              {ch}
            </span>
          ))}
        </span>
      ))}
    </h2>
  )
}

/** A risk point is shown only where it belongs: at a junction, next to a pedestrian crossing (Dania's rule).
 *  The others stay in the data, as they are in Figma, but are not drawn. */
const NEAR_CROSSING = 260
const nearCrossing = ([x, y]: Pt, [cx, cy]: Pt) => Math.hypot(x + 15 - cx - 20, y + 40 - cy - 20) <= NEAR_CROSSING
/** one warning sign per crossing that has a risk point near it, drawn right beside the crossing's circle */
const riskCrossings = (frame: MapFrame): Pt[] =>
  frame.crossings.filter((c) => frame.risks.some((r) => nearCrossing(r, c.at))).map(({ at: [cx, cy] }) => [cx + 30, cy - 52] as const)

/** A note on the map: a small numbered marker at its place. The text opens only when the marker is clicked. */
function CalloutDot({ c: c0, at, n, k, active, onPick }: { c: Callout; at: Pt; n: number; k: number; active: boolean; onPick: () => void }) {
  const r = 13 * k
  const c = { ...c0, dot: at }
  return (
    <g
      className={`callout-dot${active ? ' is-active' : ''}`}
      role="button"
      tabIndex={0}
      aria-pressed={active}
      aria-label={`${n}. ${c.title}`}
      onClick={onPick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onPick()
        }
      }}
    >
      <circle cx={c.dot[0]} cy={c.dot[1]} r={r * 1.9} fill="transparent" />
      {active && <circle cx={c.dot[0]} cy={c.dot[1]} r={r * 1.7} fill="none" stroke={RED} strokeWidth={3 * k} />}
      <circle cx={c.dot[0]} cy={c.dot[1]} r={r} fill={active ? INK : RED} stroke="#fff" strokeWidth={2.5 * k} />
      <text x={c.dot[0]} y={c.dot[1] + 5 * k} className="callout-num" style={{ fontSize: 14 * k }}>
        {n}
      </text>
    </g>
  )
}

/** Where each note's marker is drawn: at its place, but pushed apart a little where two would overlap. */
function spreadDots(callouts: Callout[], gap: number): Pt[] {
  const pts = callouts.map((c) => [c.dot[0], c.dot[1]] as [number, number])
  for (let pass = 0; pass < 6; pass++)
    for (let a = 0; a < pts.length; a++)
      for (let b = a + 1; b < pts.length; b++) {
        const dx = pts[b][0] - pts[a][0]
        const dy = pts[b][1] - pts[a][1]
        const d = Math.hypot(dx, dy)
        if (d >= gap) continue
        const ux = d ? dx / d : 1
        const uy = d ? dy / d : 0
        const push = (gap - d) / 2
        pts[a] = [pts[a][0] - ux * push, pts[a][1] - uy * push]
        pts[b] = [pts[b][0] + ux * push, pts[b][1] + uy * push]
      }
  return pts
}

/** The open note, in screen pixels so it stays the same readable size at every zoom. */
function CalloutPopup({ c, n, left, top, onClose }: { c: Callout; n: number; left: number; top: number; onClose: () => void }) {
  const below = top < 170
  return (
    <div className={`callout-pop${below ? ' is-below' : ''}`} style={{ left, top }} role="dialog" aria-label={c.title}>
      <div className="callout-pop-head">
        <span className="callout-pop-n">{n}</span>
        <strong>{c.title}</strong>
        <button type="button" className="callout-pop-x" onClick={onClose} aria-label="סגירה">
          ×
        </button>
      </div>
      {c.body && <p>{c.body}</p>}
    </div>
  )
}

type Swatch = (typeof legend)[number]['swatch']
/** a legend symbol, drawn as in the frame, in its own small box */
function SwatchSvg({ sw }: { sw: Swatch }) {
  const box =
    sw.kind === 'line' ? [sw.x, sw.y - 13, sw.w, 26] : sw.kind === 'crossing' || sw.kind === 'ellipse' ? [sw.x, sw.y, sw.d, sw.d] : sw.kind === 'people' ? [344, 2754, 36, 36] : [sw.x, sw.y, sw.w, sw.h]
  const pad = 3
  const shape =
    sw.kind === 'line' ? (
      <line x1={sw.x} y1={sw.y} x2={sw.x + sw.w} y2={sw.y} stroke={sw.colour} strokeWidth={sw.width} strokeDasharray={sw.dash} />
    ) : sw.kind === 'crossing' ? (
      <>
        <circle cx={sw.x + sw.d / 2} cy={sw.y + sw.d / 2} r={sw.d / 2 - 1} fill="#fff" stroke={INK} strokeWidth={2.5} />
        <text x={sw.x + sw.d / 2} y={sw.y + sw.d / 2 + 7} className="mark-num" style={{ fontSize: 19 }}>
          1
        </text>
      </>
    ) : sw.kind === 'triangle' ? (
      <path d={`M ${sw.x + sw.w / 2} ${sw.y} L ${sw.x + sw.w} ${sw.y + sw.h} L ${sw.x} ${sw.y + sw.h} Z`} fill={RED} />
    ) : sw.kind === 'tag' ? (
      <>
        <rect x={sw.x} y={sw.y} width={sw.w} height={sw.h} fill={RED} />
        <text x={sw.x + sw.w / 2} y={sw.y + 22} className="mark-tag" style={{ fontSize: 20 }}>
          א1
        </text>
      </>
    ) : sw.kind === 'ellipse' ? (
      <circle cx={sw.x + sw.d / 2} cy={sw.y + sw.d / 2} r={sw.d / 2 - 1} fill={sw.fill} stroke={sw.stroke} strokeWidth={sw.width} strokeDasharray={sw.dash} />
    ) : sw.kind === 'rect' ? (
      <rect x={sw.x} y={sw.y} width={sw.w} height={sw.h} rx={sw.r} fill={sw.fill} stroke={sw.stroke} strokeWidth={sw.width} strokeDasharray={sw.dash} />
    ) : (
      legendPeople.map((pp, i) => <path key={i} transform={`translate(${pp.x} ${pp.y})`} d={pp.d} fill={pp.fill} stroke="#fff" strokeWidth={0.8} />)
    )
  return (
    <svg className="swatch" viewBox={`${box[0] - pad} ${box[1] - pad} ${box[2] + pad * 2} ${box[3] + pad * 2}`} aria-hidden="true">
      {shape}
    </svg>
  )
}

/** The legend ("מקרא"), always on screen over the map, the same size at every zoom.
 *  The symbols of the markings drawn here (risk points, crossings, route elements, labels) switch on and off. */
function MapLegend({ show, setShow }: { show: Show; setShow: (s: Show) => void }) {
  const [small, setSmall] = useState(false)
  return (
    <section className={`map-legend-panel${small ? ' is-small' : ''}`} aria-labelledby="legend-title">
      <div className="legend-bar">
        <h3 id="legend-title">מקרא</h3>
        <button type="button" className="legend-min" aria-expanded={!small} onClick={() => setSmall(!small)}>
          {small ? 'הצגה' : 'צמצום'}
        </button>
      </div>
      {!small && (
        <>
          <ul className="legend-list">
            {legend.map((it) => {
              const k = it.toggles
              return (
                <li key={it.label}>
                  {k ? (
                    <button type="button" className="legend-item is-toggle" aria-pressed={show[k]} onClick={() => setShow({ ...show, [k]: !show[k] })}>
                      <SwatchSvg sw={it.swatch} />
                      <span>{it.label}</span>
                    </button>
                  ) : (
                    <span className="legend-item">
                      <SwatchSvg sw={it.swatch} />
                      <span>{it.label}</span>
                    </span>
                  )}
                </li>
              )
            })}
            <li>
              <button type="button" className="legend-item is-toggle" aria-pressed={show.callouts} onClick={() => setShow({ ...show, callouts: !show.callouts })}>
                <svg className="swatch" viewBox="0 0 60 26" aria-hidden="true">
                  <rect x={2} y={4} width={56} height={18} fill={RED} />
                </svg>
                <span>תוויות הסבר</span>
              </button>
            </li>
          </ul>
          
        </>
      )}
    </section>
  )
}

/** The map drawing itself. A vector map is drawn right into the page, so it stays sharp at any zoom. */
const artCache = new Map<string, string>()
function MapArt({ src, w, h }: { src: string; w: number; h: number }) {
  const [inner, setInner] = useState<string | null>(artCache.get(src) ?? null)
  useEffect(() => {
    if (!src.endsWith('.svg') || artCache.has(src)) return
    let live = true
    fetch(src)
      .then((r) => r.text())
      .then((t) => {
        const body = t.slice(t.indexOf('>', t.indexOf('<svg')) + 1, t.lastIndexOf('</svg>'))
        artCache.set(src, body)
        if (live) setInner(body)
      })
    return () => {
      live = false
    }
  }, [src])
  if (!src.endsWith('.svg')) return <image href={src} x={0} y={0} width={w} height={h} />
  return inner ? <g className="map-art" fill="none" dangerouslySetInnerHTML={{ __html: inner }} /> : <rect width={w} height={h} fill="#fbfaf6" />
}

type SvgProps = {
  frame: MapFrame
  picked: number | null
  onPick: (i: number | null) => void
  show: Show
  setShow: (s: Show) => void
  /** a route-element code (א1–א6) to point out on the map */
  code: string | null
  onTag: (code: string) => void
}
export function MapSvg({ frame, picked, onPick, show, setShow, code, onTag }: SvgProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ x: number; y: number; vb: Box; moved: boolean } | null>(null)
  // the view keeps the box's own proportions, so the map fills it
  const [aspect, setAspect] = useState(1.5)
  const [boxW, setBoxW] = useState(1000)
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const ro = new ResizeObserver(() => {
      setAspect(svg.clientWidth / Math.max(1, svg.clientHeight))
      setBoxW(svg.clientWidth)
    })
    ro.observe(svg)
    return () => ro.disconnect()
  }, [])
  const maxW = Math.max(frame.w, frame.h * aspect)
  const clamp = useCallback(
    (b: Box): Box => {
      // the closest zoom: one pixel of the map image per pixel on screen, so the picture is never stretched and blurred
      // a vector map stays sharp: stop at about a street's width across (1100 map units), close enough to see windows and people
      const minW = Math.min(maxW, frame.image.endsWith('.svg') ? 1100 : boxW / (frame.imageScale ?? 1))
      const w = Math.min(maxW, Math.max(minW, b.w))
      const h = w / aspect
      const lim = (v: number, size: number, total: number) => (size >= total ? (total - size) / 2 : Math.min(total - size, Math.max(0, v)))
      return { w, h, x: lim(b.x, w, frame.w), y: lim(b.y, h, frame.h) }
    },
    [maxW, aspect, frame, boxW],
  )
  const full = useMemo(() => clamp({ x: 0, y: 0, w: maxW, h: 0 }), [clamp, maxW])
  // where the map opens: the whole map, or for a tall frame the width of it, centred on its labels
  const start = useMemo(() => {
    if (frame.w >= frame.h * aspect) return full
    const ys = frame.callouts.flatMap((c) => [c.y, c.dot[1]])
    const mid = (Math.min(...ys) + Math.max(...ys)) / 2
    return clamp({ x: 0, w: frame.w, h: 0, y: mid - frame.w / aspect / 2 })
  }, [frame, aspect, full, clamp])
  const [vb, setVbNow] = useState<Box>(start)
  const vbRef = useRef(vb)
  vbRef.current = vb
  const anim = useRef(0)
  /** jump straight to a view (wheel, drag) */
  const setVb = useCallback((next: Box | ((v: Box) => Box)) => {
    cancelAnimationFrame(anim.current)
    setVbNow(next)
  }, [])
  /** glide to a view, like a map moving to a place (buttons, labels); instant if the reader prefers less motion */
  const flyTo = useCallback((to: Box) => {
    cancelAnimationFrame(anim.current)
    const from = vbRef.current
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setVbNow(to)
    const t0 = performance.now()
    const ms = 380
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms)
      const e = 1 - Math.pow(1 - k, 3)
      // zoom changes on a log scale so it feels even, like a real map
      const w = from.w * Math.pow(to.w / from.w, e)
      const mix = (a: number, b: number) => a + (b - a) * e
      setVbNow({ w, h: w / (to.w / to.h), x: mix(from.x + from.w / 2, to.x + to.w / 2) - w / 2, y: mix(from.y + from.h / 2, to.y + to.h / 2) - (w / (to.w / to.h)) / 2 })
      if (k < 1) anim.current = requestAnimationFrame(step)
    }
    anim.current = requestAnimationFrame(step)
  }, [])
  useEffect(() => cancelAnimationFrame(anim.current), [])
  useEffect(() => setVb(start), [start, setVb])
  const zoomBox = (v: Box, factor: number, cx: number, cy: number) => clamp({ w: v.w * factor, h: v.h * factor, x: cx - (cx - v.x) * factor, y: cy - (cy - v.y) * factor })
  const zoomAt = useCallback((factor: number, cx: number, cy: number) => setVb((v) => zoomBox(v, factor, cx, cy)), [clamp, setVb]) // eslint-disable-line react-hooks/exhaustive-deps
  const flyZoom = (factor: number, cx: number, cy: number) => flyTo(zoomBox(vbRef.current, factor, cx, cy))
  const toMap = (clientX: number, clientY: number) => {
    const svg = svgRef.current
    const m = svg?.getScreenCTM()
    if (!svg || !m) return { x: 0, y: 0 }
    const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse())
    return { x: p.x, y: p.y }
  }

  // the wheel zooms around the pointer (a native listener, so the page itself does not scroll)
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const p = toMap(e.clientX, e.clientY)
      // follow the gesture: a small trackpad pinch zooms a little, a wheel notch zooms more
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      const f = Math.exp(Math.max(-1, Math.min(1, dy * (e.ctrlKey ? 0.01 : 0.0022))))
      zoomAt(f, p.x, p.y)
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  // picking a label brings its place on the map into view
  useEffect(() => {
    if (picked === null) return
    const c = frame.callouts[picked]
    const w = Math.min(frame.w, frame.h * aspect) * 0.55
    const h = w / aspect
    flyTo(clamp({ w, h, x: c.dot[0] - w / 2, y: c.dot[1] - h / 2 }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked])

  // pointing out a code: bring all its tags into view
  useEffect(() => {
    if (!code) return
    const at = frame.tags.filter((t) => t.label === code).map((t) => t.at)
    if (!at.length) return
    const xs = at.map((p) => p[0])
    const ys = at.map((p) => p[1])
    const pad = 500
    const w0 = Math.max(...xs) - Math.min(...xs) + 54 + pad * 2
    const h0 = Math.max(...ys) - Math.min(...ys) + 32 + pad * 2
    const w = Math.max(w0, h0 * aspect, Math.min(frame.w, frame.h * aspect) * 0.4)
    const h = w / aspect
    const cx = (Math.min(...xs) + Math.max(...xs) + 54) / 2
    const cy = (Math.min(...ys) + Math.max(...ys) + 32) / 2
    flyTo(clamp({ w, h, x: cx - w / 2, y: cy - h / 2 }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, aspect])

  const onDown = (e: RPointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest('[role="button"]')) return
    drag.current = { x: e.clientX, y: e.clientY, vb, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current
    const m = svgRef.current?.getScreenCTM()
    if (!d || !m) return
    const dx = (e.clientX - d.x) / m.a
    const dy = (e.clientY - d.y) / m.d
    if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true
    setVb(clamp({ ...d.vb, x: d.vb.x - dx, y: d.vb.y - dy }))
  }
  const onUp = () => {
    if (drag.current && !drag.current.moved) onPick(null)
    drag.current = null
  }

  const zoomed = Math.abs(vb.w - start.w) > 1 || Math.abs(vb.x - start.x) > 1 || Math.abs(vb.y - start.y) > 1
  const canZoomOut = vb.w < maxW - 1
  // markers keep 32 screen pixels apart at the current zoom
  const dots = useMemo(() => spreadDots(frame.callouts, (32 * vb.w) / boxW), [frame.callouts, vb.w, boxW])
  const canZoomIn = vb.w > clamp({ ...vb, w: 0 }).w + 1
  const centre = () => ({ x: vb.x + vb.w / 2, y: vb.y + vb.h / 2 })
  return (
    <div className={`map-frame map-${frame.id}`}>
      <div className="map-tools" role="group" aria-label="תצוגת המפה">
        <button type="button" className="btn" onClick={() => flyZoom(1 / 1.6, centre().x, centre().y)} aria-label="קירוב" disabled={!canZoomIn}>
          +
        </button>
        <button type="button" className="btn" onClick={() => flyZoom(1.6, centre().x, centre().y)} aria-label="התרחקות" disabled={!canZoomOut}>
          −
        </button>
        <button type="button" className="btn" onClick={() => flyTo(start)} disabled={!zoomed}>
          {start === full ? 'כל המפה' : 'חזרה'}
        </button>
      </div>
      <svg
        ref={svgRef}
        className={`map-svg${drag.current ? ' is-dragging' : ''}`}
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        role="group"
        aria-label={`${frame.title}: ${frame.subtitle}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDoubleClick={(e) => {
          if ((e.target as Element).closest('[role="button"]')) return
          const p = toMap(e.clientX, e.clientY)
          flyZoom(e.shiftKey ? 2 : 1 / 2, p.x, p.y)
        }}
      >
        <MapArt src={`${import.meta.env.BASE_URL}${frame.image}`} w={frame.w} h={frame.h} />

        <g className="map-streets" aria-hidden="true">
          {frame.streets.map((s) => (
            <text key={s.name} transform={`translate(${s.at[0]} ${s.at[1]}) rotate(${-s.rot})`} x={s.w / 2} y={18}>
              {s.name}
            </text>
          ))}
        </g>

        {show.risks && (
          <g className="map-risks" aria-hidden="true">
            {riskCrossings(frame).map(([x, y], i) => (
              <g key={i}>
                <line x1={x + 15} y1={y + 26} x2={x + 15} y2={y + 56} stroke={INK} strokeWidth={1.2} />
                <path d={`M ${x + 15} ${y} L ${x + 30} ${y + 26} L ${x} ${y + 26} Z`} fill={RED} stroke="#fff" strokeWidth={2} />
                <text x={x + 15} y={y + 22} className="mark-bang">
                  !
                </text>
              </g>
            ))}
          </g>
        )}

        {show.crossings && (
          <g className="map-crossings" aria-hidden="true">
            {frame.crossings.map(({ n, at: [x, y] }) => (
              <g key={n}>
                <circle cx={x + 20} cy={y + 20} r={20} fill="#fff" stroke={INK} strokeWidth={2.5} />
                <text x={x + 20} y={y + 28} className="mark-num">
                  {n}
                </text>
              </g>
            ))}
          </g>
        )}

        {show.tags && (
          <g className="map-tags">
            {frame.tags.map(({ label, at: [x, y] }, i) => (
              <g
                key={i}
                className={`map-tag${code === label ? ' is-focus' : ''}${code && code !== label ? ' is-dim' : ''}`}
                role="button"
                tabIndex={0}
                aria-label={`${label}: ${itemsForCode(label).map((it) => it.name).join(', ') || 'פתיחה בקטלוג'}`}
                onClick={() => onTag(label)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onTag(label)
                  }
                }}
              >
                {code === label && <circle cx={x + 27} cy={y + 16} r={58} fill="none" stroke={RED} strokeWidth={5} className="tag-ring" />}
                <rect className="tag-hit" x={x - 14} y={y - 14} width={82} height={86} />
                <line x1={x + 27} y1={y + 32} x2={x + 27} y2={y + 58} stroke={RED} strokeWidth={1.2} />
                <rect x={x} y={y} width={54} height={32} fill={code === label ? INK : RED} />
                <text x={x + 27} y={y + 24} className="mark-tag">
                  {label}
                </text>
              </g>
            ))}
          </g>
        )}

        {show.callouts && (
          <g className="map-callouts">
            {frame.callouts.map((c, i) => (
              <CalloutDot key={i} c={c} at={dots[i]} n={i + 1} k={vb.w / boxW} active={picked === i} onPick={() => onPick(picked === i ? null : i)} />
            ))}
          </g>
        )}
      </svg>
      {show.callouts && picked !== null && frame.callouts[picked] && (
        <CalloutPopup
          c={frame.callouts[picked]}
          n={picked + 1}
          left={((dots[picked][0] - vb.x) * boxW) / vb.w}
          top={((dots[picked][1] - vb.y) * boxW) / vb.w}
          onClose={() => onPick(null)}
        />
      )}
      <p className="map-credit">{frame.footnote.text}</p>
      <MapLegend show={show} setShow={setShow} />
      <p className="map-hint">גלגלת או + ו־− לקירוב, גרירה להזזה. לחיצה על עיגול ממוספר פותחת את ההערה שלו, ולחיצה על סמל במקרא מסתירה או מציגה אותו.</p>
    </div>
  )
}

const gateIndex = cells.findIndex((c) => c.kind === 'station' && stationById.get(c.stationId)?.name === 'השער')

/** The map view: the map, and a card with its labels as a readable list. */
type ViewProps = {
  onOpenStation: (i: number) => void
  /** open the catalog at the items carrying this code */
  onOpenCode: (code: string) => void
  /** where the map opens: which frame and which code to point out */
  start?: { map: MapFrame['id']; code: string | null } | null
}
export function MapView({ onOpenStation, onOpenCode, start }: ViewProps) {
  const [which, setWhich] = useState<MapFrame['id']>(() => start?.map ?? (location.hash === '#gate' ? 'gate' : 'route'))
  const [code, setCode] = useState<string | null>(start?.code ?? null)
  const frame = mapFrames.find((f) => f.id === which)!
  const [picked, setPicked] = useState<number | null>(null)
  const [show, setShow] = useState<Show>({ risks: true, crossings: true, tags: true, callouts: true })
  useEffect(() => {
    history.replaceState(null, '', which === 'gate' ? '#gate' : '#map')
  }, [which])
  // leaving the map: take its address off the page
  useEffect(() => () => history.replaceState(null, '', location.pathname + location.search), [])
  const tagLabels = [...new Set(frame.tags.map((t) => t.label))].sort()

  return (
    <main className="stage stage-map">
      <section className="map-main" aria-labelledby="map-title">
        <div className="map-head">
          <div className="map-tabs" role="group" aria-label="איזו מפה">
            {mapFrames.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={which === f.id}
                onClick={() => {
                  setPicked(null)
                  setWhich(f.id)
                }}
              >
                {f.tab}
              </button>
            ))}
          </div>
          <KeyTitle text={frame.title} id="map-title" />
          <p className="map-subtitle">{frame.subtitle}</p>
        </div>
        <MapSvg
          key={frame.id}
          frame={frame}
          picked={picked}
          onPick={(i) => {
            setPicked(i)
            if (i !== null) setCode(null)
          }}
          show={show}
          setShow={(s) => setShow(s)}
          code={code}
          onTag={(c) => (code === c ? onOpenCode(c) : (setCode(c), setPicked(null)))}
        />
      </section>

      <section className="card map-card" aria-labelledby="map-card-title">
        <div className="card-head">
          <p className="card-station">מפה</p>
          <h2 id="map-card-title" className="display">
            מה רואים כאן
          </h2>
        </div>
        <div className="card-body">
          {/* what is picked: a note or a route element, in full */}
          {picked !== null && frame.callouts[picked] ? (
            <div className="map-focus">
              <p className="map-focus-head">
                <span className="map-item-n">{picked + 1}</span> <strong>{frame.callouts[picked].title}</strong>
              </p>
              {frame.callouts[picked].body && <p>{frame.callouts[picked].body}</p>}
              <button type="button" className="link-btn" onClick={() => setPicked(null)}>
                סגירה
              </button>
            </div>
          ) : code ? (
            <div className="map-focus">
              <p className="map-focus-head">
                <span className="code-tag">{code}</span> <strong>{itemsForCode(code).map((it) => it.name).join(' · ') || 'אין פרט בקטלוג'}</strong>
              </p>
              <button type="button" className="btn" onClick={() => onOpenCode(code)}>
                פתיחה בקטלוג הפרטים
              </button>
              <button type="button" className="link-btn" onClick={() => setCode(null)}>
                סגירה
              </button>
            </div>
          ) : (
            <p className="map-prompt">בחרו מספר או סימון כדי לקרוא עליו.</p>
          )}

          <h3>הערות</h3>
          <ul className="map-grid">
            {frame.callouts.map((c, i) => (
              <li key={i}>
                <button type="button" className="map-tile" aria-pressed={picked === i} onClick={() => setPicked(picked === i ? null : i)} title={c.title}>
                  <span className="map-item-n">{i + 1}</span>
                  <span className="map-tile-t">{c.title}</span>
                </button>
              </li>
            ))}
          </ul>

          <h3>סימונים במסלול</h3>
          <ul className="map-chips">
            {tagLabels.map((c) => (
              <li key={c}>
                <button type="button" className="map-chip" aria-pressed={code === c} onClick={() => (setCode(code === c ? null : c), setPicked(null))} title={itemsForCode(c).map((it) => it.name).join(' · ')}>
                  <span className="code-tag">{c}</span>
                </button>
              </li>
            ))}
          </ul>

          {which === 'gate' ? (
            <button type="button" className="btn" onClick={() => onOpenStation(gateIndex)}>
              לתחנה 5 בלוח: השער
            </button>
          ) : (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setPicked(null)
                setWhich('gate')
              }}
            >
              תקריב על השער
            </button>
          )}

          <details className="map-sources-box">
            <summary>מקורות המפה</summary>
            <p className="map-sources">{frame.footnote.text}</p>
          </details>
        </div>
      </section>
    </main>
  )
}
