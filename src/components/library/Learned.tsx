// "ממי למדנו?" in two parts: a library of every written source, and a globe of the projects we learned from.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode, type RefObject, type TouchEvent as RTouchEvent } from 'react'
import { geoDistance, geoGraticule10, geoInterpolate, geoOrthographic, geoPath, type ExtendedFeature } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology, GeometryCollection } from 'topojson-specification'
import world from 'world-atlas/countries-110m.json'
import { BOOKS, SHELVES, type Book, type Shelf } from './books'
import { FROM, PROJECTS, type Project } from './world'
import { BookArt } from './BookArt'
import { ProjectArt } from './ProjectArt'
import { PHOTOS } from './photos'
import { FILMS, type Film } from './films'
import './library.css'

const shelfOf = (id: Shelf) => SHELVES.find((s) => s.id === id)!
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// ---------------------------------------------------------------- the library
// a spine's height and width come from the title, so the shelf looks lived in and stays the same on every visit
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

function Spine({ b, onOpen, out }: { b: Book; onOpen: (b: Book, el: HTMLElement) => void; out: boolean }) {
  const s = shelfOf(b.shelf)
  const h = hash(b.id)
  const style = { '--c': s.colour, '--d': s.deep, '--h': `${Math.min(100, 82 + (h % 18) + (b.he.length > 18 ? 10 : 0))}%`, '--w': 10 + (h % 4), '--tilt': h % 11 === 0 ? '-4deg' : '0deg', marginLeft: h % 11 === 0 ? 'calc(var(--row) * 0.07)' : undefined } as CSSProperties
  return (
    <button type="button" className={`lb-spine${out ? ' is-out' : ''}`} style={style} onClick={(e) => onOpen(b, e.currentTarget)} aria-label={`${b.he}, ${b.author}, ${b.year}`}>
      <span className="lb-band" aria-hidden="true" />
      <span className="lb-name">{b.he}</span>
      <span className="lb-tip" aria-hidden="true">{b.he}</span>
    </button>
  )
}

/** makes the letters of a name smaller, only as much as that book needs, until the whole name stands on its spine */
function useWholeNames(box: RefObject<HTMLElement | null>, shown: unknown) {
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => {
      let left = [...el.querySelectorAll<HTMLElement>('.lb-name')]
      left.forEach((n) => (n.style.fontSize = ''))
      const sizes = new Map(left.map((n) => [n, parseFloat(getComputedStyle(n).fontSize)]))
      const room = new Map(left.map((n) => { const c = getComputedStyle(n.parentElement!); return [n, n.parentElement!.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) - 2] }))
      while (left.length) {
        left = left.filter((n) => sizes.get(n)! > 6 && (n.offsetWidth > room.get(n)! || n.scrollHeight > n.clientHeight))
        left.forEach((n) => { sizes.set(n, sizes.get(n)! - 0.5); n.style.fontSize = `${sizes.get(n)}px` })
      }
    }
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    let on = true
    void document.fonts.ready.then(() => on && fit())
    return () => ((on = false), watch.disconnect())
  }, [box, shown])
}

/** true while the query matches; follows the window */
function useMedia(query: string) {
  const [on, set] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const mq = matchMedia(query)
    const read = () => set(mq.matches)
    read()
    mq.addEventListener('change', read)
    return () => mq.removeEventListener('change', read)
  }, [query])
  return on
}

// The open book is a Hebrew book: bound on the right, so the cover and every leaf are hinged on their right edge,
// turn over to the right, and the reading goes from the right page to the left one.
type Side = 'right' | 'left'
type At = { b: Book; side: Side } // side: the page in view on a phone, where the book shows one page at a time
const TURN = 760

function PageText({ b, side }: { b: Book; side: Side }) {
  const s = shelfOf(b.shelf)
  if (side === 'right')
    return (
      <>
        <p className="lb-kicker">{s.name} · {b.tag}</p>
        <h4>{b.he}</h4>
        <p className="lb-orig" dir="ltr">{b.author} ({b.year}). <i>{b.title}</i></p>
        <p className="lb-sum">{b.summary}</p>
        <h5>נקודות עיקריות</h5>
        <ul className="lb-points">{b.points.map((p) => <li key={p}>{p}</li>)}</ul>
      </>
    )
  return (
    <>
      <BookArt id={b.id} tint={s.colour} className="lb-art" />
      <div className="lb-took"><h5>מה לקחנו</h5><p>{b.took}</p></div>
      <h5>איך זה מתחבר ומחזק את העבודה שלנו</h5>
      <p className="lb-link">{b.link}</p>
    </>
  )
}

const tint = (b: Book) => ({ '--c': shelfOf(b.shelf).colour, '--d': shelfOf(b.shelf).deep }) as CSSProperties

function Page({ b, side, className = '', hidden, children }: { b: Book; side: Side; className?: string; hidden?: boolean; children?: ReactNode }) {
  return <section className={`lb-page is-${side} ${className}`} style={tint(b)} aria-hidden={hidden}>{children ?? <PageText b={b} side={side} />}</section>
}

function OpenBook({ list, first, from, onClose, onBook }: { list: Book[]; first: Book; from: DOMRect | null; onClose: () => void; onBook: (b: Book) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const single = useMedia('(max-width: 640px)')
  const [at, setAt] = useState<At>({ b: first, side: 'right' })
  const [turn, setTurn] = useState<{ to: At; d: 1 | -1 } | null>(null)
  const [stage, setStage] = useState<'fly' | 'open' | 'read' | 'shut'>(reduce() ? 'read' : 'fly')

  useEffect(() => {
    if (stage === 'read') return
    const t = setTimeout(() => (stage === 'shut' ? onClose() : setStage(stage === 'fly' ? 'open' : 'read')), stage === 'fly' ? 560 : TURN)
    return () => clearTimeout(t)
  }, [stage, onClose])
  useEffect(() => {
    if (!turn) return
    const t = setTimeout(() => {
      setAt(turn.to)
      setTurn(null)
    }, TURN)
    return () => clearTimeout(t)
  }, [turn])
  useEffect(() => onBook(at.b), [at.b, onBook])

  const shut = useCallback(() => (reduce() ? onClose() : (setTurn(null), setStage('shut'))), [onClose])
  const go = useCallback((d: 1 | -1) => {
    if (turn || stage !== 'read') return
    const i = list.findIndex((b) => b.id === at.b.id)
    const other = list[(i + d + list.length) % list.length]
    // a phone goes page by page; the wide book turns a whole leaf
    const to: At = single && (d === 1) === (at.side === 'right') ? { b: at.b, side: d === 1 ? 'left' : 'right' } : { b: other, side: single && d === -1 ? 'left' : 'right' }
    if (reduce()) setAt(to)
    else setTurn({ to, d })
  }, [turn, stage, list, at, single])

  useEffect(() => {
    box.current?.querySelector<HTMLElement>('.lb-close')?.focus({ preventScroll: true })
  }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') shut()
      if (e.key === 'ArrowLeft') go(1)
      if (e.key === 'ArrowRight') go(-1)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [shut, go])
  // a finger drags the leaf the way it turns: to the right for the next one
  const touch = useRef<[number, number] | null>(null)
  const swipe = {
    onTouchStart: (e: RTouchEvent) => void (touch.current = [e.touches[0].clientX, e.touches[0].clientY]),
    onTouchEnd: (e: RTouchEvent) => {
      if (!touch.current) return
      const [x, y] = [e.changedTouches[0].clientX - touch.current[0], e.changedTouches[0].clientY - touch.current[1]]
      if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.6) go(x > 0 ? 1 : -1)
    },
  }

  const { b } = at
  const start: Record<string, string> = from ? { '--x0': `${from.left + from.width / 2 - innerWidth / 2}px`, '--y0': `${from.top + from.height / 2 - innerHeight / 2}px`, '--s0': `${from.height / Math.min(innerHeight * 0.74, 640)}` } : {}
  const opening = stage !== 'read'
  // what lies still under the turning leaf
  const right = turn?.d === -1 ? turn.to.b : b
  const left = turn?.d === 1 ? turn.to.b : b
  const cover = <div className="lb-cover" style={tint(b)}><BookArt id={b.id} tint={shelfOf(b.shelf).colour} className="lb-front" /><b>{b.he}</b><small dir="ltr">{b.author}</small><span>{b.year}</span></div>
  return (
    <div className={`lb-veil is-${stage}`} onClick={(e) => e.target === e.currentTarget && shut()} role="dialog" aria-modal="true" aria-label={b.he} ref={box}>
      <div className={`lb-book is-${stage}${single ? ' is-single' : ''}`} style={{ ...tint(turn?.to.b ?? b), ...start } as CSSProperties} {...swipe}>
        {single ? (
          <>
            <Page b={turn?.d === 1 ? turn.to.b : b} side={turn?.d === 1 ? turn.to.side : at.side} key={`u${turn?.d === 1 ? turn.to.b.id + turn.to.side : b.id + at.side}`} />
            {opening && <div className="lb-leaf is-cover" aria-hidden="true">{cover}</div>}
            {turn && <div className={`lb-leaf ${turn.d === 1 ? 'is-next' : 'is-back'}`} aria-hidden="true">{turn.d === 1 ? <Page b={b} side={at.side} /> : <Page b={turn.to.b} side={turn.to.side} />}</div>}
          </>
        ) : (
          <>
            {!opening && <Page b={right} side="right" key={`r${right.id}`} />}
            <Page b={left} side="left" key={`l${left.id}`} />
            {opening && <div className="lb-leaf is-cover" aria-hidden="true">{cover}<Page b={b} side="right" className="is-back-face" /></div>}
            {turn?.d === 1 && <div className="lb-leaf is-next" aria-hidden="true"><Page b={b} side="left" /><Page b={turn.to.b} side="right" className="is-back-face" /></div>}
            {turn?.d === -1 && <div className="lb-leaf is-prev" aria-hidden="true"><Page b={b} side="right" /><Page b={turn.to.b} side="left" className="is-back-face" /></div>}
            {stage === 'read' && !turn && (
              <>
                <button type="button" className="lb-corner is-right" onClick={() => go(-1)} tabIndex={-1} aria-hidden="true" />
                <button type="button" className="lb-corner is-left" onClick={() => go(1)} tabIndex={-1} aria-hidden="true" />
              </>
            )}
          </>
        )}
      </div>
      <nav className="lb-nav" aria-label="דפדוף">
        <button type="button" onClick={() => go(-1)}>→ {single ? 'הקודם' : 'הספר הקודם'}</button>
        <button type="button" className="lb-close" onClick={shut}>להחזיר למדף</button>
        <button type="button" onClick={() => go(1)}>{single ? 'הבא' : 'הספר הבא'} ←</button>
      </nav>
    </div>
  )
}

function Library() {
  const [shelf, setShelf] = useState<Shelf | 'all'>('all')
  const [open, setOpen] = useState<{ b: Book; from: DOMRect } | null>(null)
  const [shown, setShown] = useState<string | null>(null)
  const phone = useMedia('(max-width: 640px)')
  const shelves = useRef<HTMLDivElement>(null)
  const medium = useMedia('(max-width: 880px)')
  const list = useMemo(() => (shelf === 'all' ? BOOKS : BOOKS.filter((b) => b.shelf === shelf)), [shelf])
  // even shelves, with as many books on each as lets the whole library be seen at once
  const rows = useMemo(() => {
    const max = phone ? 12 : medium ? 18 : 23
    const per = Math.ceil(list.length / Math.ceil(list.length / max)) || 1
    const out: Book[][] = []
    for (let i = 0; i < list.length; i += per) out.push(list.slice(i, i + per))
    return out
  }, [list, phone, medium])
  useWholeNames(shelves, rows)
  const close = useCallback(() => (setOpen(null), setShown(null)), [])
  const onBook = useCallback((b: Book) => setShown(b.id), [])
  return (
    <div className="lb">
      <div className="lb-head">
        <h4 className="lb-h">הספרייה</h4>
        <p className="lb-count"><b>{BOOKS.length}</b> מקורות כתובים. לוחצים על ספר והוא יוצא מהמדף ונפתח</p>
      </div>
      <div className="st-choice lb-filter" role="group" aria-label="מדף">
        <button type="button" aria-pressed={shelf === 'all'} onClick={() => setShelf('all')}>הכול</button>
        {SHELVES.map((s) => <button key={s.id} type="button" aria-pressed={shelf === s.id} onClick={() => setShelf(s.id)}><i style={{ background: s.colour }} />{s.name}</button>)}
      </div>
      <div className="lb-case" ref={shelves}>
        {rows.map((r, i) => (
          <div className="lb-shelf" key={i}>
            <div className="lb-row">{r.map((b) => <Spine key={b.id} b={b} out={shown === b.id} onOpen={(bk, el) => setOpen({ b: bk, from: el.getBoundingClientRect() })} />)}</div>
            <div className="lb-board" aria-hidden="true" />
          </div>
        ))}
      </div>
      {open && <OpenBook list={list} first={open.b} from={open.from} onClose={close} onBook={onBook} />}
    </div>
  )
}

// ---------------------------------------------------------------- the globe
type Country = ExtendedFeature & { id: string; properties: { name: string } }
const topo = world as unknown as Topology<{ countries: GeometryCollection<{ name: string }> }>
const COUNTRIES = (feature(topo, topo.objects.countries) as unknown as { features: Country[] }).features
const MARKED = new Set(PROJECTS.map((p) => p.n))
const BYCOUNTRY = PROJECTS.reduce<Record<string, Project[]>>((m, p) => ((m[p.n] ||= []).push(p), m), {})
const ORDER = [...new Set(PROJECTS.map((p) => p.n))].sort((a, b) => BYCOUNTRY[a][0].country.localeCompare(BYCOUNTRY[b][0].country, 'he'))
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
    if (Math.abs(dx) + Math.abs(dy) > 6) d.moved = true
    if (!d.moved) return
    setRot([d.r[0] + dx * 0.32, Math.max(-70, Math.min(70, d.r[1] - dy * 0.32))])
  }
  const view: [number, number] = [-rot[0], -rot[1]]
  const shown = (p: Project) => geoDistance(p.at, view) <= Math.PI / 2 - 0.05
  // a press that did not drag picks what is seen under it. The globe holds the pointer while it is dragged, so the shapes
  // themselves never get a click: the pressed point is looked up instead. A press just beside a pin takes the closest one,
  // because the smallest countries are only a few pixels wide.
  const pressed = (e: RPointerEvent<SVGSVGElement>) => {
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<SVGElement>('.gl-pin, .gl-land')
    if (hit) return hit.dataset.n ?? null
    const box = e.currentTarget.getBoundingClientRect()
    const k = (2 * R + 20) / box.width
    const x = (e.clientX - box.left) * k, y = (e.clientY - box.top) * k
    const pins = PROJECTS.filter(shown).map((p) => { const [px, py] = proj(p.at)!; return { n: p.n, far: Math.hypot(px - x, py - 16 - y) } }).sort((a, b) => a.far - b.far)
    return pins[0]?.far < 26 ? pins[0].n : null
  }
  const up = (e: RPointerEvent<SVGSVGElement>) => {
    const n = drag.current && !drag.current.moved ? pressed(e) : null
    drag.current = null
    if (n) onPick(n)
  }
  return (
    <svg className="gl-svg" viewBox={`0 0 ${2 * R + 20} ${2 * R + 20}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => (drag.current = null)} role="group" aria-label="גלובוס: גוררים כדי לסובב, לוחצים על מדינה צבועה">
      <circle cx={R + 10} cy={R + 10} r={R + 6} className="gl-rim" />
      <circle cx={R + 10} cy={R + 10} r={R} className="gl-sea" />
      <path d={path(geoGraticule10()) ?? ''} className="gl-grid" />
      {COUNTRIES.map((c) => {
        const m = MARKED.has(c.id)
        return <path key={c.id ?? c.properties.name} data-n={m ? c.id : undefined} d={path(c) ?? ''} className={`gl-land${m ? ' is-marked' : ''}${on === c.id ? ' is-on' : ''}`} style={m ? ({ '--t': tintOf(c.id) } as CSSProperties) : undefined}><title>{m ? BYCOUNTRY[c.id][0].country : undefined}</title></path>
      })}
      {PROJECTS.map((p) => {
        if (!shown(p)) return null
        const [x, y] = proj(p.at)!
        return (
          <g key={p.id} data-n={p.n} className={`gl-pin${on === p.n ? ' is-on' : ''}`} transform={`translate(${x} ${y})`}>
            <title>{p.country}</title>
            <path d="M0,0 C-7,-9 -9,-14 -9,-18 a9,9 0 0 1 18,0 c0,4 -2,9 -9,18 Z" style={{ fill: tintOf(p.n) }} />
            <circle cy={-18} r={3.2} />
          </g>
        )
      })}
    </svg>
  )
}

const Flag = ({ n }: { n: string }) => <img className="gl-flag" src={`${import.meta.env.BASE_URL}flags/${n}.svg`} alt="" width={24} height={18} />

function World() {
  const [on, setOn] = useState<string | null>(null)
  const [open, setOpen] = useState<Project | null>(null)
  const stage = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const list = on ? BYCOUNTRY[on] : []
  // the project opens where the list of countries was, beside the globe, so nothing has to be scrolled for
  const pickCountry = (n: string) => {
    setOn(n)
    setOpen(BYCOUNTRY[n][0])
    requestAnimationFrame(() => title.current?.focus({ preventScroll: true }))
  }
  // every project that opens is brought into the window whole, under the menu
  useEffect(() => {
    const el = stage.current
    if (!open || !el) return
    // on a phone the row of pictures slides; the chosen one stays in sight
    const row = el.querySelector<HTMLElement>('.gl-strip')
    const chosen = row?.querySelector<HTMLElement>('[aria-pressed="true"]')
    if (row && chosen) {
      const r = row.getBoundingClientRect()
      const c = chosen.getBoundingClientRect()
      row.scrollBy({ left: c.left + c.width / 2 - r.left - r.width / 2 })
    }
    const bar = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
    const room = innerHeight - bar
    // with the globe when both fit, else the project alone
    const whole = el.getBoundingClientRect()
    const side = whole.height <= room - 16 ? whole : (el.querySelector('.gl-side') ?? el).getBoundingClientRect()
    const by = side.height > room - 16 || side.top < bar + 8 ? side.top - bar - Math.max(0, Math.min(8, room - side.height)) : Math.max(0, side.bottom + 8 - innerHeight)
    if (Math.abs(by) > 1) scrollBy({ top: by, behavior: reduce() ? 'auto' : 'smooth' })
  }, [open])
  const step = (d: 1 | -1) => on && pickCountry(ORDER[(ORDER.indexOf(on) + d + ORDER.length) % ORDER.length])
  const back = () => {
    const was = on
    setOn(null)
    setOpen(null)
    requestAnimationFrame(() => stage.current?.querySelector<HTMLElement>(`[data-country="${was}"]`)?.focus({ preventScroll: true }))
  }
  return (
    <div className="gl">
      <div className="gl-head">
        <h4 className="lb-h">מקרים ופרויקטים מהעולם</h4>
        <p className="lb-hint"><b>{PROJECTS.length}</b> פרויקטים ב־<b>{ORDER.length}</b> מדינות. לוחצים על מדינה, בגלובוס או ברשימה.</p>
      </div>
      <div className={`gl-body${on ? ' is-open' : ''}`} ref={stage}>
        <div className="gl-ball">
          <Globe on={on} onPick={pickCountry} />
        </div>
        {!on || !open ? (
          <div className="gl-names" role="group" aria-label="מדינות">
            {ORDER.map((n) => <button key={n} type="button" data-country={n} onClick={() => pickCountry(n)}><Flag n={n} />{BYCOUNTRY[n][0].country}{BYCOUNTRY[n].length > 1 && <small>{BYCOUNTRY[n].length}</small>}</button>)}
          </div>
        ) : (
          <div className="gl-side">
            <div className="gl-bar">
              <button type="button" className="gl-back" onClick={back}>→ כל המדינות</button>
              <b className="gl-where"><Flag n={on} />{open.country}</b>
              <span className="gl-step"><button type="button" aria-label="המדינה הקודמת" onClick={() => step(-1)}>→</button><button type="button" aria-label="המדינה הבאה" onClick={() => step(1)}>←</button></span>
            </div>
            {list.length > 1 && (
              <div className={`gl-strip${list.length > 8 ? ' is-many' : ''}`} role="group" aria-label={`הפרויקטים ב${open.country}`}>
                {list.map((p) => <button key={p.id} type="button" aria-pressed={p.id === open.id} aria-label={p.he} title={p.he} onClick={() => setOpen(p)}><Picture p={p} className="gl-thumb" /></button>)}
              </div>
            )}
            <article className="gl-card" key={open.id} aria-live="polite">
              <Picture p={open} className="gl-big" credit />
              <div className="gl-tell">
                <h4 ref={title} tabIndex={-1}>{open.he}</h4>
                <p className="gl-who">{open.name !== open.he && <><bdi>{open.name}</bdi> · </>}{open.city} · {open.year}<br />{open.who}</p>
                <p className="gl-sum">{open.summary}</p>
                <p className="gl-from">{FROM[open.from]}{open.href && <> · <a className="gl-src" href={open.href} target="_blank" rel="noreferrer">למקור</a></>}</p>
              </div>
              <dl>
                <div><dt>איך זה מתקשר לפרויקט שלנו</dt><dd>{open.link}</dd></div>
                <div><dt>מה למדנו</dt><dd>{open.learned}</dd></div>
                <div><dt>מה לקחנו</dt><dd>{open.took}</dd></div>
              </dl>
            </article>
          </div>
        )}
      </div>
    </div>
  )
}

/** a still of the film: `small` for the lists, the full size for the card */
const still = (f: Film, small: boolean) =>
  f.poster ?? `https://i.ytimg.com/vi/${f.yt}/${small ? (f.still ? `mq${f.still}` : 'mqdefault') : f.wide ? `maxres${f.still ?? 'default'}` : `hq${f.still ?? 'default'}`}.jpg`

/** the project itself: its film or its photograph, with the credit. The drawing stands in only when the picture cannot load */
function Picture({ p, className, credit }: { p: Project; className: string; credit?: boolean }) {
  const [broken, setBroken] = useState(false)
  const film = FILMS[p.id]
  const photo = PHOTOS[p.id]
  if (film && credit) return <FilmBox p={p} film={film} />
  if (broken || (!film && !photo)) return <ProjectArt kind={p.kind} className={className} />
  const src = film ? still(film, true) : `${import.meta.env.BASE_URL}library/${p.id}.jpg`
  const img = <img src={src} alt={credit ? photo.seen : ''} className={className} loading="lazy" onError={() => setBroken(true)} />
  if (!credit) return img
  return (
    <figure className="gl-photo">
      {img}
      <figcaption>{photo.seen}. צילום: <a href={photo.href} target="_blank" rel="noreferrer"><bdi>{photo.by}</bdi></a>, <bdi>{photo.licence}</bdi></figcaption>
      {photo.near && p.href && <a className="gl-itself" href={p.href} target="_blank" rel="noreferrer">לראות את הפרויקט עצמו, באתר המקור</a>}
    </figure>
  )
}

/** the project's own film. The player is loaded only after a press */
function FilmBox({ p, film }: { p: Project; film: Film }) {
  const [on, setOn] = useState(false)
  const [broken, setBroken] = useState(false)
  const page = film.yt ? `https://www.youtube.com/watch?v=${film.yt}` : `https://vimeo.com/${film.vimeo}`
  const player = film.yt ? `https://www.youtube-nocookie.com/embed/${film.yt}?autoplay=1&rel=0` : `https://player.vimeo.com/video/${film.vimeo}?autoplay=1&dnt=1`
  return (
    <figure className="gl-photo">
      <div className="gl-film">
        {on ? (
          <iframe src={player} title={film.title} allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
        ) : (
          <button type="button" onClick={() => setOn(true)} aria-label={`להפעיל את הסרטון: ${film.seen}`}>
            {broken ? <ProjectArt kind={p.kind} className="gl-still" /> : <img src={still(film, false)} alt="" className="gl-still" onError={() => setBroken(true)} />}
            <span className="gl-play"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5,3 L17,10 L5,17 Z" /></svg>לצפות בסרטון</span>
          </button>
        )}
      </div>
      <figcaption>{film.seen}. מתוך <a href={page} target="_blank" rel="noreferrer"><bdi>{film.title}</bdi></a>, <bdi>{film.by}</bdi></figcaption>
    </figure>
  )
}

export function Learned() {
  return (
    <div className="st-learned">
      <Library />
      <World />
    </div>
  )
}
