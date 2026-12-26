// "ממי למדנו?" in two parts: a library of every written source, and a globe of the projects we learned from.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import { geoDistance, geoGraticule10, geoInterpolate, geoOrthographic, geoPath, type ExtendedFeature } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import world from 'world-atlas/countries-110m.json'
import { BOOKS, SHELVES, type Book, type Shelf } from './books'
import { FROM, PROJECTS, type Project } from './world'
import { ProjectArt } from './ProjectArt'
import { Person } from '../art'
import './library.css'

const shelfOf = (id: Shelf) => SHELVES.find((s) => s.id === id)!
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------------------------------------------------------------- the library
// a spine's height and width come from the title, so the shelf looks lived in and stays the same on every visit
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

function Spine({ b, onOpen, out }: { b: Book; onOpen: (b: Book, el: HTMLElement) => void; out: boolean }) {
  const s = shelfOf(b.shelf)
  const h = hash(b.id)
  const style = { '--c': s.colour, '--d': s.deep, '--h': `${82 + (h % 18)}%`, '--w': `${40 + (h % 4) * 6}px`, '--tilt': h % 11 === 0 ? '-4deg' : '0deg' } as CSSProperties
  return (
    <button type="button" className={`lb-spine${out ? ' is-out' : ''}`} style={style} onClick={(e) => onOpen(b, e.currentTarget)} aria-label={`${b.he}, ${b.author}, ${b.year}`}>
      <span className="lb-band" aria-hidden="true" />
      <span className="lb-name">{b.he}</span>
      <span className="lb-by">{b.author.split(',')[0].replace(/\(.*\)/, '')}</span>
      <span className="lb-tag">{b.tag}</span>
    </button>
  )
}

function OpenBook({ b, from, onClose, onStep }: { b: Book; from: DOMRect | null; onClose: () => void; onStep: (d: 1 | -1) => void }) {
  const s = shelfOf(b.shelf)
  const box = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<'fly' | 'open'>(reduce() || !from ? 'open' : 'fly')
  useEffect(() => {
    if (stage !== 'fly') return
    const t = setTimeout(() => setStage('open'), 620)
    return () => clearTimeout(t)
  }, [stage])
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('.lb-close')?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') onStep(1)
      if (e.key === 'ArrowRight') onStep(-1)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [onClose, onStep])
  const start: Record<string, string> = from ? { '--x0': `${from.left + from.width / 2 - innerWidth / 2}px`, '--y0': `${from.top + from.height / 2 - innerHeight / 2}px`, '--s0': `${from.height / Math.min(innerHeight * 0.78, 640)}` } : {}
  return (
    <div className="lb-veil" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-labelledby="lb-title">
      <div ref={box} className={`lb-book is-${stage}`} style={{ '--c': s.colour, '--d': s.deep, ...start } as CSSProperties}>
        <div className="lb-cover" aria-hidden="true"><b>{b.he}</b><small dir="ltr">{b.author}</small><span>{b.year}</span></div>
        <div className="lb-pages">
          <section className="lb-page is-right">
            <p className="lb-kicker">{s.name} · {b.tag}</p>
            <h4 id="lb-title">{b.he}</h4>
            <p className="lb-orig" dir="ltr">{b.author} ({b.year}). <i>{b.title}</i></p>
            <p className="lb-sum">{b.summary}</p>
            <h5>נקודות עיקריות</h5>
            <ul className="lb-points">{b.points.map((p) => <li key={p}>{p}</li>)}</ul>
          </section>
          <section className="lb-page is-left">
            <h5>איך זה מתחבר ומחזק את העבודה שלנו</h5>
            <p className="lb-link">{b.link}</p>
            <div className="lb-took"><h5>מה לקחנו</h5><p>{b.took}</p></div>
            <svg className="lb-doodle" viewBox="0 0 120 80" aria-hidden="true"><path d="M6,70 H114" stroke="#5B5752" strokeWidth={1.4} /><Person x={42} y={70} h={52} pose="stride" /><path d="M70,60 h30 v-30 h-30 Z" fill={s.colour} stroke="#5B5752" strokeWidth={1.3} /><path d="M85,30 v30" stroke="#5B5752" strokeWidth={1} /></svg>
            <nav className="lb-nav" aria-label="ספרים">
              <button type="button" onClick={() => onStep(-1)} aria-label="הספר הקודם">→</button>
              <button type="button" className="lb-close" onClick={onClose}>להחזיר למדף</button>
              <button type="button" onClick={() => onStep(1)} aria-label="הספר הבא">←</button>
            </nav>
          </section>
        </div>
      </div>
    </div>
  )
}

function Library() {
  const [shelf, setShelf] = useState<Shelf | 'all'>('all')
  const [open, setOpen] = useState<{ b: Book; from: DOMRect | null } | null>(null)
  const list = shelf === 'all' ? BOOKS : BOOKS.filter((b) => b.shelf === shelf)
  const rows = useMemo(() => {
    const per = Math.ceil(list.length / Math.ceil(list.length / 15)) || 1 // even shelves, up to 15 books each
    const out: Book[][] = []
    for (let i = 0; i < list.length; i += per) out.push(list.slice(i, i + per))
    return out
  }, [list])
  const step = (d: 1 | -1) => setOpen((o) => {
    if (!o) return o
    const i = list.findIndex((b) => b.id === o.b.id)
    return { b: list[(i + d + list.length) % list.length], from: null }
  })
  return (
    <div className="lb">
      <div className="lb-head">
        <div>
          <p className="lb-count"><b>{BOOKS.length}</b> מקורות כתובים</p>
          <p className="lb-hint">לוחצים על ספר והוא יוצא מהמדף ונפתח</p>
        </div>
        <div className="st-choice lb-filter" role="group" aria-label="מדף">
          <button type="button" aria-pressed={shelf === 'all'} onClick={() => setShelf('all')}>הכול</button>
          {SHELVES.map((s) => <button key={s.id} type="button" aria-pressed={shelf === s.id} onClick={() => setShelf(s.id)}><i style={{ background: s.colour }} />{s.name}</button>)}
        </div>
      </div>
      <div className="lb-case">
        {rows.map((r, i) => (
          <div className="lb-shelf" key={i}>
            <div className="lb-row">{r.map((b) => <Spine key={b.id} b={b} out={open?.b.id === b.id} onOpen={(bk, el) => setOpen({ b: bk, from: el.getBoundingClientRect() })} />)}</div>
            <div className="lb-board" aria-hidden="true" />
          </div>
        ))}
      </div>
      {open && <OpenBook key={open.b.id} b={open.b} from={open.from} onClose={() => setOpen(null)} onStep={step} />}
    </div>
  )
}

// ---------------------------------------------------------------- the globe
type Country = ExtendedFeature & { id: string; properties: { name: string } }
const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>
const COUNTRIES = (feature(topo, topo.objects.countries) as unknown as { features: Country[] }).features
const MARKED = new Set(PROJECTS.map((p) => p.n))
const BYCOUNTRY = PROJECTS.reduce<Record<string, Project[]>>((m, p) => ((m[p.n] ||= []).push(p), m), {})
const ORDER = [...new Set(PROJECTS.map((p) => p.n))]
const TINT = ['#F5B9C9', '#FFE84F', '#A9CFE8', '#BFDC94', '#F7A98E', '#D8CDEB']
const tintOf = (n: string) => TINT[ORDER.indexOf(n) % TINT.length]
const centre = (n: string): [number, number] => {
  const ps = BYCOUNTRY[n]
  return [ps.reduce((a, p) => a + p.at[0], 0) / ps.length, ps.reduce((a, p) => a + p.at[1], 0) / ps.length]
}

function Globe({ on, onPick }: { on: string | null; onPick: (n: string) => void }) {
  const R = 250
  const [rot, setRot] = useState<[number, number]>([-20, -30])
  const drag = useRef<{ x: number; y: number; r: [number, number]; moved: boolean } | null>(null)
  const idle = useRef(true)
  const proj = useMemo(() => geoOrthographic().scale(R).translate([R + 10, R + 10]).clipAngle(90).rotate([rot[0], rot[1], 0]), [rot])
  const path = useMemo(() => geoPath(proj), [proj])
  // a slow turn until someone touches the globe
  useEffect(() => {
    if (reduce()) return
    let raf = 0, last = performance.now()
    const tick = (t: number) => {
      if (idle.current && !drag.current) setRot(([a, b]) => [a + (t - last) * 0.006, b])
      last = t
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])
  // turn to the picked country
  useEffect(() => {
    if (!on) return
    idle.current = false
    const [lon, lat] = centre(on)
    const from: [number, number] = [-rot[0], -rot[1]]
    const ip = geoInterpolate(from, [lon, lat])
    if (reduce()) { setRot([-lon, -lat]); return }
    let raf = 0
    const t0 = performance.now()
    const go = (t: number) => {
      const k = Math.min(1, (t - t0) / 900)
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
      const [a, b] = ip(e)
      setRot([-a, -b])
      if (k < 1) raf = requestAnimationFrame(go)
    }
    raf = requestAnimationFrame(go)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on])
  const down = (e: RPointerEvent<SVGSVGElement>) => { drag.current = { x: e.clientX, y: e.clientY, r: rot, moved: false }; idle.current = false; e.currentTarget.setPointerCapture(e.pointerId) }
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true
    setRot([d.r[0] + dx * 0.32, Math.max(-70, Math.min(70, d.r[1] - dy * 0.32))])
  }
  const up = () => { setTimeout(() => (drag.current = null), 0) }
  const pick = (n: string) => { if (!drag.current?.moved) onPick(n) }
  const view: [number, number] = [-rot[0], -rot[1]]
  return (
    <svg className="gl-svg" viewBox={`0 0 ${2 * R + 20} ${2 * R + 20}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="group" aria-label="גלובוס: גוררים כדי לסובב, לוחצים על מדינה צבועה">
      <circle cx={R + 10} cy={R + 10} r={R + 6} className="gl-rim" />
      <circle cx={R + 10} cy={R + 10} r={R} className="gl-sea" />
      <path d={path(geoGraticule10()) ?? ''} className="gl-grid" />
      {COUNTRIES.map((c) => {
        const m = MARKED.has(c.id)
        return <path key={c.id ?? c.properties.name} d={path(c) ?? ''} className={`gl-land${m ? ' is-marked' : ''}${on === c.id ? ' is-on' : ''}`} style={m ? ({ '--t': tintOf(c.id) } as CSSProperties) : undefined} onClick={m ? () => pick(c.id) : undefined} />
      })}
      {PROJECTS.map((p) => {
        if (geoDistance(p.at, view) > Math.PI / 2 - 0.05) return null
        const [x, y] = proj(p.at)!
        return (
          <g key={p.id} className={`gl-pin${on === p.n ? ' is-on' : ''}`} transform={`translate(${x} ${y})`} onClick={() => pick(p.n)}>
            <path d="M0,0 C-7,-9 -9,-14 -9,-18 a9,9 0 0 1 18,0 c0,4 -2,9 -9,18 Z" style={{ fill: tintOf(p.n) }} />
            <circle cy={-18} r={3.2} />
          </g>
        )
      })}
    </svg>
  )
}

function World() {
  const [on, setOn] = useState<string | null>(null)
  const [open, setOpen] = useState<Project | null>(null)
  const list = on ? BYCOUNTRY[on] : []
  const side = useRef<HTMLDivElement>(null)
  const pickCountry = (n: string) => {
    setOn(n)
    setOpen(BYCOUNTRY[n].length === 1 ? BYCOUNTRY[n][0] : null)
    // on a phone the list sits under the globe, so bring it into view
    if (matchMedia('(max-width: 880px)').matches) requestAnimationFrame(() => side.current?.scrollIntoView({ behavior: reduce() ? 'auto' : 'smooth', block: 'start' }))
  }
  return (
    <div className="gl">
      <div className="gl-head">
        <h4 className="lb-h">מקרים ופרויקטים מהעולם</h4>
        <p className="lb-hint"><b>{PROJECTS.length}</b> פרויקטים ב־<b>{ORDER.length}</b> מדינות. גוררים את הגלובוס ולוחצים על מדינה צבועה.</p>
      </div>
      <div className="gl-body">
        <div className="gl-ball">
          <Globe on={on} onPick={pickCountry} />
          <div className="st-choice gl-chips" role="group" aria-label="מדינות">
            {ORDER.map((n) => <button key={n} type="button" aria-pressed={on === n} onClick={() => pickCountry(n)}><i style={{ background: tintOf(n) }} />{BYCOUNTRY[n][0].country}<small>{BYCOUNTRY[n].length}</small></button>)}
          </div>
        </div>
        <div className="gl-side" aria-live="polite" ref={side}>
          {!on && (
            <div className="gl-empty">
              <svg viewBox="0 0 220 150" aria-hidden="true"><path d="M10,130 H210" stroke="#5B5752" strokeWidth={1.4} /><circle cx={150} cy={70} r={46} fill="#A9CFE8" stroke="#5B5752" strokeWidth={1.4} /><path d="M120,52 q14,-10 30,0 q12,10 26,2 M112,80 q18,8 36,-2 q16,-8 34,4" stroke="#5B5752" strokeWidth={1.1} fill="none" /><path d="M150,118 v12" stroke="#5B5752" strokeWidth={1.4} /><Person x={66} y={130} h={84} pose="show" /></svg>
              <p>בחרו מדינה כדי לראות מה עשו בה בשביל ילדים ברחוב, ומה לקחנו מזה.</p>
            </div>
          )}
          {on && !open && (
            <div className="gl-list">
              <p className="lb-kicker">{BYCOUNTRY[on][0].country} · {list.length} פרויקטים</p>
              <ul>
                {list.map((p) => (
                  <li key={p.id}>
                    <button type="button" onClick={() => { setOpen(p); if (matchMedia('(max-width: 880px)').matches) side.current?.scrollIntoView({ block: 'start' }) }}>
                      <ProjectArt kind={p.kind} className="gl-thumb" />
                      <span><b>{p.he}</b><small>{p.city} · {p.year}</small><small>{p.who}</small></span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {on && open && (
            <article className="gl-card" key={open.id}>
              {list.length > 1 && <button type="button" className="gl-back" onClick={() => setOpen(null)}>→ כל הפרויקטים ב{open.country}</button>}
              <ProjectArt kind={open.kind} className="gl-big" />
              <p className="lb-kicker">{open.city}, {open.country} · {open.year} · {FROM[open.from]}</p>
              <h4>{open.he}</h4>
              <p className="gl-who"><span dir="ltr">{open.name}</span> · {open.who}</p>
              <p className="gl-sum">{open.summary}</p>
              <dl>
                <div><dt>איך זה מתקשר לפרויקט שלנו</dt><dd>{open.link}</dd></div>
                <div><dt>מה למדנו</dt><dd>{open.learned}</dd></div>
                <div><dt>מה לקחנו</dt><dd>{open.took}</dd></div>
              </dl>
              {open.check && <p className="gl-check">{open.check}</p>}
              {open.href && <a className="gl-src" href={open.href} target="_blank" rel="noreferrer">למקור</a>}
            </article>
          )}
        </div>
      </div>
    </div>
  )
}

export function Learned() {
  return (
    <div className="st-learned">
      <h4 className="lb-h">הספרייה</h4>
      <Library />
      <World />
    </div>
  )
}
