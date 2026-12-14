// Aya's neighbourhood analysis sheets (Figma, Page 1: "ניתוח שכונה · …"), live.
// The map is the frame's own picture; everything drawn over it (notes, risk numbers, street names) is the frame's own
// vector and text, so it stays sharp when zoomed. The legend boxes are cut out of the map and shown under it at a size
// that can be read. The data panel is set as text in the site's language, with the frame's words and numbers (sheetsData.ts).
import '@fontsource/ibm-plex-sans-hebrew/400.css'
import '@fontsource/ibm-plex-sans-hebrew/700.css'
import './sheets.css'
import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { hoodSheets, sheetInk, type HoodSheet } from './sheetsData'

const base = import.meta.env.BASE_URL
const fileOf = (sheet: HoodSheet, name: string) => `${base}sheets/${sheet.slug}/${name}`

/** A vector file of the frame, read in so its text is real text in the frame's own font. */
function useSvg(url: string) {
  const [svg, set] = useState<{ viewBox: string; inner: string } | null>(null)
  useEffect(() => {
    let live = true
    set(null)
    fetch(url)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((t) => {
        const open = t.match(/<svg[^>]*>/)
        if (!live || !open) return
        set({ viewBox: open[0].match(/viewBox="([^"]+)"/)?.[1] ?? '', inner: t.slice(t.indexOf(open[0]) + open[0].length, t.lastIndexOf('</svg>')) })
      })
      .catch(() => live && set(null))
    return () => {
      live = false
    }
  }, [url])
  return svg
}

function Cut({ url, label, className }: { url: string; label: string; className: string }) {
  const svg = useSvg(url)
  if (!svg) return null
  return <svg className={`sheet-cut ${className}`} viewBox={svg.viewBox} fill="none" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg.inner }} />
}

type View = { cx: number; cy: number; k: number }
/** the picture is 1 pixel per frame unit: closer than this it only blurs */
const CLOSEST = 0.45

/** The map with its markings. Wheel or the buttons zoom, dragging moves, two fingers pinch. */
function SheetMap({ sheet }: { sheet: HoodSheet }) {
  const ref = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ w: 1000, h: 620 })
  const marks = useSvg(fileOf(sheet, 'marks.svg'))
  const m = sheet.map
  // the map fills the frame of the page (a sliver of the longer side is cut, and can be dragged into view)
  const fit = Math.min(m.w / size.w, m.h / size.h)
  const [view, setView] = useState<View | null>(null)
  const clamp = useCallback(
    (v: View): View => {
      const k = Math.min(fit, Math.max(Math.min(CLOSEST, fit), v.k))
      const half = (span: number, px: number) => Math.max(0, (span - px * k) / 2)
      const hx = half(m.w, size.w)
      const hy = half(m.h, size.h)
      const mx = m.x + m.w / 2
      const my = m.y + m.h / 2
      return { k, cx: Math.min(mx + hx, Math.max(mx - hx, v.cx)), cy: Math.min(my + hy, Math.max(my - hy, v.cy)) }
    },
    [fit, m, size],
  )
  const v = clamp(view ?? { cx: m.x + m.w / 2, cy: m.y + m.h / 2, k: fit })
  const zoomed = v.k < fit - 1e-6

  useEffect(() => {
    const svg = ref.current
    if (!svg) return
    const measure = () => setSize({ w: svg.clientWidth || 1000, h: svg.clientHeight || 620 })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(svg)
    return () => ro.disconnect()
  }, [])

  /** zoom so that the frame point under (px, py) stays under it */
  const zoomAt = useCallback(
    (factor: number, px: number, py: number) =>
      setView((old) => {
        const o = clamp(old ?? { cx: m.x + m.w / 2, cy: m.y + m.h / 2, k: fit })
        const fx = o.cx + (px - size.w / 2) * o.k
        const fy = o.cy + (py - size.h / 2) * o.k
        const k = clamp({ ...o, k: o.k * factor }).k
        return clamp({ k, cx: fx - (px - size.w / 2) * k, cy: fy - (py - size.h / 2) * k })
      }),
    [clamp, fit, m, size],
  )

  useEffect(() => {
    const svg = ref.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = svg.getBoundingClientRect()
      zoomAt(Math.exp(e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top)
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [zoomAt])

  // one finger (or the mouse) moves the map, two fingers pinch
  const touches = useRef(new Map<number, { x: number; y: number }>())
  const [dragging, setDragging] = useState(false)
  const down = (e: RPointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    setDragging(true)
  }
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    const was = touches.current.get(e.pointerId)
    if (!was) return
    const all = touches.current
    if (all.size === 1) {
      const dx = e.clientX - was.x
      const dy = e.clientY - was.y
      setView((old) => {
        const o = clamp(old ?? v)
        return clamp({ ...o, cx: o.cx - dx * o.k, cy: o.cy - dy * o.k })
      })
    } else if (all.size === 2) {
      const other = [...all.entries()].find(([id]) => id !== e.pointerId)![1]
      const before = Math.hypot(was.x - other.x, was.y - other.y)
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y)
      const r = e.currentTarget.getBoundingClientRect()
      if (before > 0 && after > 0) zoomAt(before / after, (e.clientX + other.x) / 2 - r.left, (e.clientY + other.y) / 2 - r.top)
    }
    all.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  const up = (e: RPointerEvent<SVGSVGElement>) => {
    touches.current.delete(e.pointerId)
    if (touches.current.size === 0) setDragging(false)
  }

  const w = size.w * v.k
  const h = size.h * v.k
  return (
    <div className="map-frame sheet-map">
      <div className="map-tools" role="group" aria-label="תצוגת המפה">
        <button type="button" className="btn" onClick={() => zoomAt(1 / 1.6, size.w / 2, size.h / 2)} aria-label="קירוב" disabled={v.k <= Math.min(CLOSEST, fit) + 1e-6}>
          +
        </button>
        <button type="button" className="btn" onClick={() => zoomAt(1.6, size.w / 2, size.h / 2)} aria-label="התרחקות" disabled={!zoomed}>
          −
        </button>
        <button type="button" className="btn" onClick={() => setView(null)} disabled={!zoomed}>
          כל המפה
        </button>
      </div>
      <svg
        ref={ref}
        className={`map-svg sheet-svg${dragging ? ' is-dragging' : ''}`}
        viewBox={`${v.cx - w / 2} ${v.cy - h / 2} ${w} ${h}`}
        role="img"
        aria-label={sheet.subtitle}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <image href={fileOf(sheet, 'map.webp')} x={m.x} y={m.y} width={m.w} height={m.h} />
        {marks && <g className="sheet-marks" fill="none" dangerouslySetInnerHTML={{ __html: marks.inner }} />}
      </svg>
    </div>
  )
}

function Section({ head, children }: { head: string; children: React.ReactNode }) {
  return (
    <section className="sheet-sec">
      <h3 className="sheet-head">{head}</h3>
      {children}
    </section>
  )
}

/** The frame's data panel, as text. */
function Panel({ sheet }: { sheet: HoodSheet }) {
  const { hood, children: kids, schools, photos, risks, counts } = sheet
  const total = kids.bar.reduce((s, b) => s + b.n, 0)
  const barInk = [sheetInk.young, sheetInk.first, sheetInk.old]
  return (
    <aside className="sheet-panel" aria-label="נתוני השכונה">
      <Section head={hood.head}>
        <p className="sheet-text">{hood.text}</p>
      </Section>

      <Section head={kids.head}>
        <div className="sheet-big">
          <span className="sheet-num">{kids.n}</span>
          <span>
            <strong>{kids.label}</strong>
            <small>{kids.of}</small>
          </span>
        </div>
        <div className="sheet-bar">
          {kids.bar.map((b, i) => (
            <span key={b.label} style={{ flexGrow: b.n / total, flexBasis: 0 }}>
              <i style={{ background: barInk[i] }} />
              {b.label} · {b.n}
            </span>
          ))}
        </div>
        <p className="sheet-note">{kids.note}</p>
      </Section>

      <Section head={schools.head}>
        <div className="sheet-schools">
          {schools.cards.map((c, i) => (
            <div key={c.name} className="sheet-school" style={{ ['--school' as string]: i === 0 ? sheetInk.first : sheetInk.second }}>
              <h4>{c.name}</h4>
              <p className="sheet-kind">{c.kind}</p>
              <p className="sheet-address">{c.address}</p>
              <p className="sheet-median">{c.median}</p>
              <p className="sheet-small">{c.medianNote}</p>
              <p className="sheet-note">{c.far}</p>
            </div>
          ))}
        </div>
        <p className="sheet-note">{schools.note}</p>
      </Section>

      <Section head={photos.head}>
        <div className="sheet-photos">
          {photos.items.map((p, i) => (
            <figure key={p.letter}>
              <img src={fileOf(sheet, `photo-${i + 1}.webp`)} alt="" loading="lazy" />
              <figcaption>
                <b>{p.letter}</b> {p.caption}
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section head={risks.head}>
        <ol className="sheet-risks">
          {risks.items.map((r) => (
            <li key={r.n}>
              {/* the frame's own sign for a risk point: the numbered triangle of the map and the legend */}
              <svg className="sheet-risk-sign" viewBox="0 0 30 26" aria-hidden="true">
                <path d="M15 1 29 25H1Z" fill={sheetInk.first} />
                <text x="15" y="21" textAnchor="middle">
                  {r.n}
                </text>
              </svg>
              <span>
                <strong>{r.name}</strong>
                <small>{r.line}</small>
              </span>
            </li>
          ))}
        </ol>
        <p className="sheet-note">{risks.note}</p>
      </Section>

      <Section head={counts.head}>
        <dl className="sheet-counts">
          {counts.items.map((c) => (
            <div key={c.label}>
              <dt>{c.label}</dt>
              <dd>{c.n}</dd>
            </div>
          ))}
        </dl>
      </Section>
    </aside>
  )
}

export function SheetView() {
  const [slug, setSlug] = useState(hoodSheets[0].slug)
  const sheet = hoodSheets.find((s) => s.slug === slug) ?? hoodSheets[0]
  return (
    <main className="stage stage-sheet is-full">
      <section className="sheet-main" aria-labelledby="sheet-title">
        <div className="map-head">
          <h2 id="sheet-title" className="page-title">
            {sheet.title}
          </h2>
          {hoodSheets.length > 1 && (
            <div className="map-tabs" role="group" aria-label="איזו שכונה">
              {hoodSheets.map((s) => (
                <button key={s.slug} type="button" aria-pressed={s.slug === sheet.slug} onClick={() => setSlug(s.slug)}>
                  {s.title}
                </button>
              ))}
            </div>
          )}
          <p className="map-subtitle">{sheet.subtitle}</p>
        </div>
        <p className="sheet-tag">
          <b>{sheet.tag.title}</b>
          <span>{sheet.tag.line}</span>
          <span>{sheet.tag.note}</span>
        </p>
        <div className="sheet-cols">
          <Panel sheet={sheet} />
          <div className="sheet-map-col">
            <SheetMap key={sheet.slug} sheet={sheet} />
            <div className="sheet-legends">
              <Cut url={fileOf(sheet, 'legend.svg')} label="מקרא" className="is-legend" />
              <Cut url={fileOf(sheet, 'walk-legend.svg')} label="תחומי הליכה של ילד מהשער" className="is-walk" />
            </div>
          </div>
        </div>
        <p className="map-footnote sheet-footnote">{sheet.footnote}</p>
      </section>
    </main>
  )
}
