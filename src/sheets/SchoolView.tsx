// Aya's school analyses (Figma, Page 1: "בית ספר · … · שכבות ההליכה"), live.
// The map is the frame's own drawing, layer by layer: the walking layers (shade, noise, accidents, lights…) are switched
// on by the visitor with the frame's own legend signs. The data board and the walking-layers strip are set beside the map
// in the site's language: a tile for each subject, which opens in place with everything the frame says about it.
import { OURS, OURS_PULLED } from './oursData'
import { WalkCompare, WalkKey, WalkRibbon } from './WalkRibbon'
import '@fontsource/ibm-plex-sans-hebrew/400.css'
import '@fontsource/ibm-plex-sans-hebrew/700.css'
import './schools.css'
import { NEED, itemImg, itemLayers, itemName } from '../web/places'
import { LayerGlyph } from '../web/glyphs'
import { data } from '../data'
import { schoolArnonObjects } from './objects/school-arnon'
import { schoolKochavHatzafonObjects } from './objects/school-kochav-hatzafon'
import { schoolBialikObjects } from './objects/school-bialik'
import { schoolShapiraObjects } from './objects/school-shapira'
import { schoolNofimObjects } from './objects/school-nofim'
import { schoolDizengoffObjects } from './objects/school-dizengoff'

import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode, type ReactElement } from 'react'
import type { MapObject, Panel, Card, School, Section, Stat } from './schoolTypes'
import { schoolArnon } from './schools/school-arnon'
import { schoolBialik } from './schools/school-bialik'
import { schoolDizengoff } from './schools/school-dizengoff'
import { schoolNofim } from './schools/school-nofim'
import { schoolShapira } from './schools/school-shapira'
import { schoolKochavHatzafon } from './schools/school-kochav-hatzafon'

export const schools: School[] = [schoolArnon, schoolKochavHatzafon, schoolBialik, schoolShapira, schoolNofim, schoolDizengoff]
const OBJECTS: Record<string, { names: Record<string, string>; list: MapObject[] }> = {
  'school-arnon': schoolArnonObjects,
  'school-kochav-hatzafon': schoolKochavHatzafonObjects,
  'school-bialik': schoolBialikObjects,
  'school-shapira': schoolShapiraObjects,
  'school-nofim': schoolNofimObjects,
  'school-dizengoff': schoolDizengoffObjects,
}
/** what a kind of place offers a catalog item, in the knowledge map's own terms (places.ts NEED) */
const OFFERS: Record<string, string[]> = { crossing: ['crossing'], site: ['site'], playground: ['garden', 'gather'] }
const itemsFor = (kind: string) =>
  Object.keys(NEED)
    .map(Number)
    .filter((n) => {
      const needs = NEED[n].filter((q) => q !== 'front' && q !== 'sidewalk')
      return needs.length > 0 && needs.every((q) => (OFFERS[kind] ?? []).includes(q))
    })
const base = import.meta.env.BASE_URL
const fileOf = (s: School, name: string) => `${base}sheets/${s.slug}/${name}`

/** the inside of one of the frame's vector files, read in so its text is real text */
function useInner(url: string, wanted: boolean) {
  const [got, set] = useState<{ url: string; viewBox: string; inner: string } | null>(null)
  const have = got?.url === url
  useEffect(() => {
    if (!wanted || have) return
    let live = true
    fetch(url)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((t) => {
        const open = t.match(/<svg[^>]*>/)
        if (live && open) set({ url, viewBox: open[0].match(/viewBox="([^"]+)"/)?.[1] ?? '', inner: t.slice(t.indexOf(open[0]) + open[0].length, t.lastIndexOf('</svg>')) })
      })
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [url, wanted, have])
  return have ? got : null
}

/** the frame's words on the map (street names, point numbers): live text in the frame's font */
function Words({ url }: { url: string }) {
  const svg = useInner(url, true)
  if (!svg) return null
  return <g className="sch-marks" fill="none" dangerouslySetInnerHTML={{ __html: svg.inner }} />
}

type Group = { group: string; sign: number | null; keys: string[]; name: string; line: string }
const CARD: Record<string, RegExp> = { shade: /צל/, noise: /רעש/, shelter: /מקלט/, accidents: /תאונות/ }
const COUNT: Record<string, RegExp> = { lights: /עמודי תאורה/, cameras: /מצלמות/, fountains: /ברזיות/, bike: /שבילי אופניים/, transit: /נתיבי תחבורה/, defib: /דפיברילטור/, scooters: /קורקינטים/, shelter: /מקלטים/ }
/** the layers the visitor switches: one for each group of the frame's layers, with the frame's own name and figure for it */
function groupsOf(s: School): Group[] {
  const out: Group[] = []
  const counts = s.strip.cards.find((c) => c.kind === 'counts')?.stats ?? []
  for (const l of s.layers) {
    const g = out.find((o) => o.group === l.group)
    if (g) {
      g.keys.push(l.key)
      g.sign ??= l.sign
      continue
    }
    const card = CARD[l.group] ? s.strip.cards.find((c) => c.kind === 'measure' && CARD[l.group].test(c.title)) : undefined
    const stat = COUNT[l.group] ? counts.find((st) => COUNT[l.group].test(st.label)) : undefined
    out.push({ group: l.group, sign: l.sign, keys: [l.key], name: card?.title ?? stat?.label ?? l.name, line: card ? `${card.big} ${card.desc}` : (stat?.value ?? '') })
  }
  return out
}
/** which layer button belongs to a card of the walking layers */
const groupOfCard = (title: string) => Object.keys(CARD).find((g) => CARD[g].test(title)) ?? null

const PAPER = '#fdfaeb'

/** The frame's drawing, in the frame's units: ground, the layers that lie on it, buildings, the rest. All of it vector. */
function Drawing({ school, show, faint, words }: { school: School; show: (group: string) => boolean; faint?: boolean; words?: boolean }) {
  const m = school.map
  const at = { x: m.x, y: m.y, width: m.w, height: m.h }
  const layer = (l: School['layers'][number]) => (show(l.group) ? <image key={l.key} href={fileOf(school, `layer-${l.key}.svg`)} {...at} /> : null)
  const fixed = school.always.filter((k) => !k.startsWith('map-'))
  return (
    <>
      {/* as the knowledge map: the plate is paper, and the city is printed on it (multiply), so the whites take the paper's warmth */}
      <rect {...at} fill={PAPER} />
      <g style={{ mixBlendMode: 'multiply' }} opacity={faint ? 0.4 : 1}>
        <image href={fileOf(school, 'ground.svg')} {...at} />
        {school.layers.filter((l) => l.under).map(layer)}
        <image href={fileOf(school, 'buildings.svg')} {...at} />
      </g>
      {school.layers.filter((l) => !l.under && !l.key.startsWith('acc')).map(layer)}
      {fixed.filter((k) => !faint || k === 'routes' || k === 'gate').map((k) => (
        <image key={k} href={fileOf(school, `layer-${k}.svg`)} {...at} />
      ))}
      {school.layers.filter((l) => l.key.startsWith('acc')).map(layer)}
      {words ? school.always.filter((k) => k.startsWith('map-')).map((k) => <Words key={k} url={fileOf(school, `layer-${k}.svg`)} />) : null}
    </>
  )
}

/** a round look at the map around the gate, as the knowledge map's lenses */
function Lens({ school, groups, size = 72 }: { school: School; groups: string[]; size?: number }) {
  const m = school.map
  const [cx, cy] = school.gate ?? [m.x + m.w / 2, m.y + m.h / 2]
  const r = 430
  const id = `lens-${school.slug}-${groups.join('-') || 'map'}`
  return (
    <svg width={size} height={size} viewBox={`${cx - r} ${cy - r} ${2 * r} ${2 * r}`} aria-hidden="true">
      <clipPath id={id}>
        <circle cx={cx} cy={cy} r={r} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} fill={PAPER} />
        <Drawing school={school} show={(g) => groups.includes(g)} />
      </g>
    </svg>
  )
}

type View = { cx: number; cy: number; k: number }
const CLOSEST = 0.25
type Mode = 'flat' | 'lifted' | 'spread'

function FlatMap({ school, on, kind, onKind }: { school: School; on: Set<string>; kind: string | null; onKind: (k: string) => void }) {
  const objects = OBJECTS[school.slug]?.list ?? []
  const moved = useRef(0)
  const ref = useRef<SVGSVGElement>(null)
  const [size, setSize] = useState({ w: 900, h: 640 })
  const m = school.map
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
  const home = { cx: m.x + m.w / 2, cy: m.y + m.h / 2, k: fit }
  const v = clamp(view ?? home)

  useEffect(() => {
    const svg = ref.current
    if (!svg) return
    const measure = () => setSize({ w: svg.clientWidth || 900, h: svg.clientHeight || 640 })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(svg)
    return () => ro.disconnect()
  }, [])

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

  const touches = useRef(new Map<number, { x: number; y: number }>())
  const [dragging, setDragging] = useState(false)
  const down = (e: RPointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    moved.current = 0
    setDragging(true)
  }
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    const was = touches.current.get(e.pointerId)
    if (!was) return
    const all = touches.current
    if (all.size === 1) {
      const dx = e.clientX - was.x
      const dy = e.clientY - was.y
      moved.current += Math.abs(dx) + Math.abs(dy)
      setView((old) => {
        const o = clamp(old ?? home)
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
    // the map holds the pointer while it is dragged, so a press is read here: what lies under the finger, if it did not move
    const hit = e.type === 'pointerup' && moved.current < 6 ? document.elementFromPoint(e.clientX, e.clientY)?.getAttribute('data-kind') : null
    if (hit) onKind(hit)
    if (touches.current.size === 0) setDragging(false)
  }

  const w = size.w * v.k
  const h = size.h * v.k
  return (
    <>
      <svg
        ref={ref}
        className={`sch-svg${dragging ? ' is-dragging' : ''}`}
        viewBox={`${v.cx - w / 2} ${v.cy - h / 2} ${w} ${h}`}
        role="img"
        aria-label={school.subtitle[0]}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      >
        <Drawing school={school} show={(g) => on.has(g)} words />
        {/* Aya's marks as map objects: each one can be pressed; the pressed kind is lit all over the map */}
        <g className="sch-objects">
          {objects.map((o, i) => {
            const lit = o.kind === kind
            const common = { role: 'button', tabIndex: -1, 'aria-label': OBJECTS[school.slug].names[o.kind], className: `sch-object${lit ? ' is-lit' : ''}`, 'data-kind': o.kind } as const
            return o.shape ? <polygon key={i} points={o.shape.map((q) => q.join(',')).join(' ')} {...common} /> : <circle key={i} cx={o.at[0]} cy={o.at[1]} r={Math.max(o.r + 6, 16)} {...common} />
          })}
        </g>
      </svg>
      <div className="sch-zoom">
        <button type="button" className="km-roundopen" aria-label="קירוב" onClick={() => zoomAt(1 / 1.5, size.w / 2, size.h / 2)}>+</button>
        <button type="button" className="km-roundopen" aria-label="התרחקות" onClick={() => zoomAt(1.5, size.w / 2, size.h / 2)}>−</button>
        <button type="button" className="km-roundopen sch-all" aria-label="כל המפה" onClick={() => setView(null)}>כל</button>
      </div>
    </>
  )
}

/** the layers lifted off the ground, one plane each, as in the knowledge map */
function Lifted({ school, groups, on, toggle }: { school: School; groups: Group[]; on: Set<string>; toggle: (g: string) => void }) {
  const m = school.map
  const VW = 1000
  const VH = 800
  const s = Math.min(0.15, (VW - 190) / ((m.w + m.h) * 0.866))
  const footH = (m.w + m.h) * 0.5 * s
  const step = Math.min(44, (VH - footH - 50) / Math.max(1, groups.length))
  const tx = 170 + m.h * 0.866 * s
  const ty = VH - footH - 14
  const plane = (i: number) => `translate(${tx} ${ty - i * step}) matrix(${0.866 * s} ${0.5 * s} ${-0.866 * s} ${0.5 * s} 0 0) translate(${-m.x} ${-m.y})`
  const at = { x: m.x, y: m.y, width: m.w, height: m.h }
  return (
    <svg className="sch-lifted" viewBox={`0 0 ${VW} ${VH}`} role="group" aria-label="שכבות מורמות">
      <g transform={plane(0)}>
        <Drawing school={school} show={() => false} />
      </g>
      {groups.map((g, i) => (
        <g key={g.group} className="sch-plane" role="button" tabIndex={0} aria-pressed={on.has(g.group)} aria-label={g.name} onClick={() => toggle(g.group)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toggle(g.group))}>
          <g transform={plane(i + 1)}>
            <rect {...at} className="sch-planerect" />
            <image href={fileOf(school, 'layer-routes.svg')} {...at} opacity={0.3} />
            {school.layers.filter((l) => l.group === g.group).map((l) => (
              <image key={l.key} href={fileOf(school, `layer-${l.key}.svg`)} {...at} />
            ))}
          </g>
          <text x={tx - m.h * 0.866 * s - 10} y={ty - (i + 1) * step + m.h * 0.5 * s + 4} direction="rtl" textAnchor="start" className="sch-planename">{g.name}</text>
        </g>
      ))}
    </svg>
  )
}

/** a small map for each layer, as the knowledge map's "כל השכבות" */
function Spread({ school, groups, onLayer }: { school: School; groups: Group[]; onLayer: (g: string) => void }) {
  const m = school.map
  return (
    <div className="sch-spread" dir="rtl">
      {groups.map((g) => (
        <button key={g.group} type="button" className="sch-plate" onClick={() => onLayer(g.group)}>
          <span className="sch-platehead">
            <b>{g.name}</b>
            <small>{g.line}</small>
          </span>
          <svg viewBox={`${m.x} ${m.y} ${m.w} ${m.h}`} aria-hidden="true">
            <Drawing school={school} show={(x) => x === g.group} faint />
          </svg>
        </button>
      ))}
    </div>
  )
}

function SchoolMap({ school, groups, on, toggle, only, kind, onKind }: { school: School; groups: Group[]; on: Set<string>; toggle: (group: string) => void; only: (group: string) => void; kind: string | null; onKind: (k: string) => void }) {
  const [mode, setMode] = useState<Mode>('flat')
  const [legend, setLegend] = useState(false)
  const legendOf = school.strip.cards.find((c) => c.kind === 'legend')
  const labelOf = (g: Group) => legendOf?.signs?.find((x) => x.sign === g.sign)?.label ?? g.name
  return (
    <div className={`sch-map is-${mode}`}>
      {mode === 'flat' ? <FlatMap school={school} on={on} kind={kind} onKind={onKind} /> : mode === 'lifted' ? <Lifted school={school} groups={groups} on={on} toggle={toggle} /> : <Spread school={school} groups={groups} onLayer={(g) => (only(g), setMode('flat'))} />}
      <div className="km-bar sch-top">
        <div className="km-seg" role="group" aria-label="איך לראות">
          {(
            [
              ['flat', 'מפה'],
              ['lifted', 'שכבות מורמות'],
              ['spread', 'כל השכבות'],
            ] as const
          ).map(([md, label]) => (
            <button key={md} type="button" aria-pressed={mode === md} onClick={() => setMode(md)}>{label}</button>
          ))}
        </div>
      </div>

      {mode === 'flat' ? (
        <ul className="km-layerrail sch-rail" aria-label="שכבות ההליכה">
          {groups.map((g) => (
            <li key={g.group}>
              <button type="button" aria-pressed={on.has(g.group)} aria-label={labelOf(g)} title={labelOf(g)} onClick={() => toggle(g.group)}>
                {g.sign ? <img src={fileOf(school, `sign-${g.sign}.svg`)} alt="" /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {legend ? (
        <div className="sch-legend">
          <button type="button" className="km-roundopen sch-close" aria-label="לסגור את המקרא" onClick={() => setLegend(false)}>×</button>
          {school.legend ? <LegendColumns url={fileOf(school, 'legend.svg')} /> : null}
          {legendOf ? (
            <>
              <p className="sch-grey">{legendOf.title}</p>
              <ul className="sch-signs">
                {legendOf.signs?.map((x) => (
                  <li key={x.sign}>
                    <img src={fileOf(school, `sign-${x.sign}.svg`)} alt="" />
                    {x.label}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      ) : (
        <button type="button" className="km-roundopen sch-legendbtn" aria-label="מקרא" title="מקרא" onClick={() => setLegend(true)}>
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
            <circle cx="5" cy="5" r="3.2" fill="#C96A35" />
            <line x1="10" y1="5" x2="19" y2="5" stroke="#2b2624" strokeWidth="1.6" />
            <path d="M5,9 L8,14 L2,14 Z" fill="#2b2624" />
            <line x1="10" y1="12" x2="19" y2="12" stroke="#2b2624" strokeWidth="1.6" />
            <rect x="2" y="16.5" width="6" height="4" fill="none" stroke="#2b2624" strokeWidth="1.2" />
            <line x1="10" y1="18.5" x2="19" y2="18.5" stroke="#2b2624" strokeWidth="1.6" />
          </svg>
        </button>
      )}
    </div>
  )
}

/** the map's own legend: the frame sets it in three columns, here they stand one under the other so the words can be read */
function LegendColumns({ url }: { url: string }) {
  const svg = useInner(url, true)
  if (!svg) return null
  const [x, y, w, h] = svg.viewBox.split(' ').map(Number)
  return (
    <div className="sch-legendcols">
      {[2, 1, 0].map((i) => (
        <svg key={i} viewBox={`${x + (w / 3) * i} ${y} ${w / 3} ${h}`} fill="none" role="img" aria-label="מקרא" dangerouslySetInnerHTML={{ __html: svg.inner }} />
      ))}
    </div>
  )
}

const Num = ({ s, color, size }: { s: string; color?: string | null; size?: 'big' | 'mid' }) => (
  <span className={`sch-num${size ? ` is-${size}` : ''}`} style={color ? { color } : undefined}>{s}</span>
)

function Stats({ stats }: { stats: Stat[] }) {
  return (
    <ul className="sch-stats">
      {stats.map((st) => (
        <li key={st.label}>
          <Num s={st.value} color={st.color} size="mid" />
          <span>{st.label}</span>
          {st.sub ? <small className="sch-grey">{st.sub}</small> : null}
        </li>
      ))}
    </ul>
  )
}

function Bars({ card }: { card: Card }) {
  return (
    <div className="sch-bars">
      {card.bars?.map((b) => (
        <div key={b.label} className="sch-bar">
          <span>{b.label}</span>
          <b>{b.value}</b>
          <div className="sch-track">
            <i style={{ width: `${b.frac}%`, background: b.color ?? undefined }} />
            {b.others.map((o, i) => (
              <em key={i} style={{ right: `${o}%` }} />
            ))}
            {b.arnon === null ? null : <em className="is-arnon" style={{ right: `${b.arnon}%` }} />}
          </div>
        </div>
      ))}
    </div>
  )
}

/** accidents by hour of the day. As in the frame, the hours run from right to left. */
function Hours({ card }: { card: Card }) {
  const hours = card.hours ?? []
  const top = Math.max(1, ...hours.map((x) => x.all))
  const W = 360
  const H = 110
  const step = W / 24
  const xOf = (hour: number) => W - hour * step
  return (
    <svg className="sch-hours" viewBox={`-12 0 ${W + 24} ${H + 18}`} role="img" aria-label={card.title}>
      {card.school?.map(([a, b]) => (
        <rect key={a} x={xOf(b)} y={0} width={(b - a) * step} height={H} fill={card.colors?.school} />
      ))}
      {hours.map((x) => (
        <g key={x.h}>
          <rect x={xOf(x.h + 1) + 1.5} y={H - (x.all / top) * (H - 8)} width={step - 3} height={(x.all / top) * (H - 8)} fill={card.colors?.all} />
          {x.ped ? <rect x={xOf(x.h + 1) + 1.5} y={H - (x.ped / top) * (H - 8)} width={step - 3} height={(x.ped / top) * (H - 8)} fill={card.colors?.ped} /> : null}
        </g>
      ))}
      <path d={`M0 ${H}H${W}`} stroke="#2F3A4A" strokeWidth="1" />
      {card.ticks?.map((t) => (
        <text key={t} x={xOf(Number(t.slice(0, 2)) + 0.5)} y={H + 14} textAnchor="middle" className="sch-tick">{t}</text>
      ))}
    </svg>
  )
}

const Notes = ({ notes }: { notes: string[] }) => (
  <>
    {notes.map((n) => (
      <p key={n} className="sch-note">{n}</p>
    ))}
  </>
)

function SectionBody({ sec }: { sec: Section }) {
  const strong = sec.notes.filter((n) => n.b)
  const plain = sec.notes.filter((n) => !n.b)
  return (
    <>
      {strong.map((n) => (
        <p key={n.s} className="sch-strong">{n.s}</p>
      ))}
      {sec.stats ? <Stats stats={sec.stats} /> : null}
      {sec.rows?.map((r) => (
        <div key={r.label} className="sch-row">
          <span>{r.label}</span>
          <span className="sch-squares">
            {r.squares.map((sq, i) => (
              <i key={i} style={sq === 'open' ? { boxShadow: `inset 0 0 0 2px ${r.colors[i] ?? '#4E7FA0'}` } : { background: r.colors[i] ?? undefined }} />
            ))}
          </span>
          <small className="sch-grey">{r.note}</small>
        </div>
      ))}
      {sec.deciles ? (
        <div className="sch-block">
          <span>{sec.deciles.title}</span>
          <div className="sch-deciles">
            {sec.deciles.cells.map((c) => (
              <i key={c.s} className={c.on ? 'is-on' : undefined}>{c.s}</i>
            ))}
          </div>
          <p className="sch-note">{sec.deciles.note}</p>
        </div>
      ) : null}
      {sec.share ? (
        <div className="sch-block">
          <Num s={sec.share.value} color={sec.share.color} size="mid" />
          <span>{sec.share.label}</span>
          <div className="sch-track">
            <i style={{ width: `${sec.share.frac * 100}%`, background: sec.share.color ?? undefined }} />
          </div>
          <p className="sch-note">{sec.share.note}</p>
        </div>
      ) : null}
      {plain.filter(() => !!sec.points).map((n) => (
        <p key={n.s} className="sch-note">{n.s}</p>
      ))}
      {sec.points ? (
        <ul className="sch-points">
          {sec.points.map(([code, street, blank]) => (
            <li key={code}>
              <i>{code}</i>
              <span>{street}</span>
              <small className="sch-grey">{blank}</small>
            </li>
          ))}
        </ul>
      ) : null}
      {sec.points ? null : <Notes notes={plain.map((n) => n.s)} />}
    </>
  )
}

function CardBody({ card, hours, lead }: { card: Card; hours?: Card; lead: string }) {
  return (
    <>
      {card.big ? (
        <p className="sch-lead">
          <Num s={card.big} color={card.color} size="big" />
          <span>{card.desc}</span>
        </p>
      ) : null}
      {card.bars?.length ? <Bars card={card} /> : null}
      {card.bars?.length ? <p className="sch-note">{lead}</p> : null}
      {card.pairs ? <Stats stats={card.pairs} /> : null}
      {card.stats ? <Stats stats={card.stats} /> : null}
      <Notes notes={card.notes ?? []} />
      {hours ? (
        <>
          <h4 className="sch-h4">{hours.title}</h4>
          <Hours card={hours} />
          <Notes notes={hours.notes ?? []} />
        </>
      ) : null}
    </>
  )
}

/** ארנון's own part of the frame: growth by year, the school in numbers, ארנון against the other schools */
function PanelBody({ panel }: { panel: Panel }) {
  const most = Math.max(1, ...(panel.years ?? []).map((y) => y.grades.reduce((a, g) => a + g.n, 0)))
  return (
    <>
      {panel.years ? <p className="sch-note sch-first">{panel.notes[0]}</p> : null}
      {panel.years ? (
        <ol className="sch-growth" style={{ gridTemplateColumns: `repeat(${panel.years.length}, minmax(0, 1fr))` }}>
          {panel.years.map((y) => (
            <li key={y.year}>
              <b>{y.pupils}</b>
              <small>{y.unit}</small>
              <span className="sch-stack" style={{ height: `${(y.grades.reduce((a, g) => a + g.n, 0) / most) * 100}%` }}>
                {y.grades.map((g) => (
                  <i key={g.label} style={{ flexGrow: g.n, background: g.color ?? undefined, color: g.ink ?? undefined }}>{g.label}</i>
                ))}
              </span>
              <b className="sch-year">{y.year}</b>
              <small>{y.classes}</small>
            </li>
          ))}
        </ol>
      ) : null}
      {panel.stats ? <Stats stats={panel.stats} /> : null}
      {panel.rows ? <p className="sch-note sch-first">{panel.notes[0]}</p> : null}
      {panel.rows?.map((r) => (
        <div key={r.label} className="sch-cmp">
          <span>{r.label}</span>
          <b>{r.tag}</b>
          <div className="sch-line">
            {r.others.map((o, i) => (
              <em key={i} style={{ right: `${o}%` }} />
            ))}
            <em className="is-arnon" style={{ right: `${r.arnon}%` }} />
          </div>
          <small>{r.from}</small>
          <small>{r.to}</small>
        </div>
      ))}
      <Notes notes={panel.years || panel.rows ? panel.notes.slice(1) : panel.notes} />
    </>
  )
}

/** what the page holds about one kind of mark: the legend's name, how many are drawn, Aya's own count, and, as on the knowledge map, the stations that fit such a place */
function ObjectPanel({ school, kind }: { school: School; kind: string }) {
  const o = OBJECTS[school.slug]
  const name = o.names[kind]
  const drawn = o.list.filter((q) => q.kind === kind).length
  const word = name.replace(/ \(OSM\)$/, '').split(' ')[0].slice(0, 4)
  const near = school.board.sections.find((sec) => sec.stats?.some((st) => st.label.includes(word)))
  const stat = near?.stats?.find((st) => st.label.includes(word))
  const cands = itemsFor(kind)
  const ids = data.layers.map((l) => l.id)
  return (
    <>
      <h2 className="sch-title">{name}</h2>
      <p className="km-sub">{drawn} על המפה</p>
      {stat && near ? (
        <>
          <span className="km-label">{near.head}</span>
          <Stats stats={[stat]} />
        </>
      ) : null}
      {cands.length ? (
        <>
          <span className="km-label">התחנות שמתאימות כאן</span>
          <div className="km-pcards">
            {cands.map((n) => (
              <span key={n} className="km-pcard">
                <img src={itemImg(n)} alt="" />
                <span className="km-pcardname">{itemName(n)}</span>
                <span className="km-pcardsub">
                  {ids.filter((l) => itemLayers(n).includes(l)).map((l) => (
                    <span key={l} title={data.layers.find((q) => q.id === l)?.name}><LayerGlyph id={l} size={16} /></span>
                  ))}
                </span>
              </span>
            ))}
          </div>
        </>
      ) : null}
    </>
  )
}

type Tile = { id: string; name: string; hint: string; pic: ReactNode; body: ReactNode; head: string; group?: string | null }

function tilesOf(s: School): Tile[] {
  const tiles: Tile[] = []
  const short = (head: string) => head.split(' · ')[0]
  s.board.sections.forEach((sec, i) => {
    const first = sec.stats?.find((st) => /מעברי חצייה/.test(st.label)) ?? sec.stats?.[0] ?? (sec.share ? { value: sec.share.value, label: sec.share.label } : undefined)
    const pic = sec.rows ? (
      <img className="sch-roundphoto" src={fileOf(s, 'gate.webp')} alt="" />
    ) : sec.deciles ? (
      <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true">
        {sec.deciles.cells.map((c, j) => (
          <rect key={c.s} x={61 - (j % 5) * 12.5} y={j < 5 ? 24 : 37} width="10" height="10" rx="2" fill={c.on ? '#C96A35' : '#E4E7EC'} />
        ))}
      </svg>
    ) : sec.points ? (
      <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true">
        {sec.points.slice(0, 4).map((pt, j) => (
          <g key={pt[0]}>
            <circle cx={52 - (j % 2) * 30} cy={j < 2 ? 22 : 50} r="12" fill="#fff" stroke="#8492A6" />
            <text x={52 - (j % 2) * 30} y={(j < 2 ? 22 : 50) + 4} textAnchor="middle" fontSize="10" fontWeight="700" fill="#2F3A4A">{pt[0]}</text>
          </g>
        ))}
      </svg>
    ) : (
      <Lens school={s} groups={[]} />
    )
    tiles.push({ id: `b${i}`, name: short(sec.head), head: sec.head, hint: first ? `${first.value} ${first.label}` : (sec.points?.map((pt) => pt[1]).join(' · ') ?? ''), pic, body: <SectionBody sec={sec} /> })
  })
  const hours = s.strip.cards.find((c) => c.kind === 'hours')
  s.strip.cards.forEach((c, i) => {
    if (c.kind === 'legend' || c.kind === 'hours') return
    const acc = /תאונות/.test(c.title)
    const group = groupOfCard(c.title)
    const first = c.big ? { value: c.big, label: c.desc ?? '' } : c.stats?.[0]
    const lit = group ? [group] : s.layers.filter((l) => !l.under && !l.key.startsWith('acc')).map((l) => l.group)
    tiles.push({ id: `s${i}`, name: short(c.title), head: c.title, hint: first ? `${first.value} ${first.label}` : '', pic: <Lens school={s} groups={lit} />, body: <CardBody card={c} hours={acc ? hours : undefined} lead={s.strip.lead} />, group })
  })
  s.extra?.panels.forEach((pn, i) => {
    const pic =
      pn.kind === 'growth' ? (
        <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true">
          {pn.years?.map((y, j) => {
            const n = y.grades.reduce((a, g) => a + g.n, 0)
            return <rect key={y.year} x={56 - j * 6.4} y={56 - n * 2} width="4.6" height={n * 2} fill="#C96A35" />
          })}
        </svg>
      ) : pn.kind === 'compare' ? (
        <svg width="72" height="72" viewBox="0 0 72 72" aria-hidden="true">
          {pn.rows?.slice(0, 3).map((r, j) => (
            <g key={r.label}>
              <line x1="12" x2="60" y1={22 + j * 14} y2={22 + j * 14} stroke="#D9DEE6" strokeWidth="1.5" />
              {r.others.map((o, q) => (
                <circle key={q} cx={60 - o * 0.48} cy={22 + j * 14} r="2.2" fill="#9AA6B6" />
              ))}
              <circle cx={60 - r.arnon * 0.48} cy={22 + j * 14} r="3.6" fill="#C96A35" />
            </g>
          ))}
        </svg>
      ) : (
        <img className="sch-roundphoto" src={fileOf(s, 'gate.webp')} alt="" />
      )
    const first = pn.stats?.[0]
    tiles.push({ id: `x${i}`, name: short(pn.title), head: pn.title, hint: first ? `${first.value} ${first.label}` : pn.rows ? pn.notes[0] : (pn.years?.map((y) => y.year).filter((_, j, a) => j === 0 || j === a.length - 1).join('–') ?? ''), pic, body: <PanelBody panel={pn} /> })
  })
  return tiles
}

/** Aya's own material of a school, beside its knowledge map: her layers to switch on over the map, and her figures as tiles.
 *  A tile opens in place; nothing of hers is left out. */
/** what another school adds to the knowledge map's opening panel. It opens quiet: her one line about the school, and four doors.
 *  Behind them, in place: the map's tiles to try, her figures (each opens on its own), her legend, her sources. */
export function SchoolFacts({ school, tiles: tryTiles, switches }: { school: School; tiles: ReactElement; switches: ReactElement }) {
  const [open, setOpen] = useState<string | null>(null)
  const tiles = tilesOf(school)
  const tile = tiles.find((t) => t.id === open)
  const legendOf = school.strip.cards.find((c) => c.kind === 'legend')
  const photo = school.board.photo
  const close = (
    <button type="button" className="km-inline sch-closefact" onClick={() => setOpen(tile ? 'data' : null)}>
      חזרה
    </button>
  )
  if (open === 'legend')
    return (
      <div className="sch-facts" dir="rtl">
        {close}
        <h3 className="sch-h3">מקרא</h3>
        {school.legend ? <LegendColumns url={fileOf(school, 'legend.svg')} /> : null}
        {legendOf ? (
          <>
            <p className="sch-grey">{legendOf.title}</p>
            <ul className="sch-signs">
              {legendOf.signs?.map((x) => (
                <li key={x.sign}>
                  <img src={fileOf(school, `sign-${x.sign}.svg`)} alt="" />
                  {x.label}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
    )
  if (open === 'src')
    return (
      <div className="sch-facts" dir="rtl">
        {close}
        <h3 className="sch-h3">מקורות</h3>
        {school.subtitle.concat(school.version).map((t) => (
          <p key={t} className="sch-strong">{t}</p>
        ))}
        <p className="sch-strong">{school.strip.title}</p>
        {school.extra ? <p className="sch-strong">{school.extra.title}</p> : null}
        <Notes notes={[school.strip.lead, ...school.board.sources, school.strip.sources, ...school.tag.slice(1)]} />
      </div>
    )
  if (tile)
    return (
      <div className="sch-facts" dir="rtl">
        {close}
        <h3 className="sch-h3">{tile.head}</h3>
        {tile.id === 'b0' ? (
          <figure className="sch-photo" style={{ aspectRatio: `${photo.ratio[0]} / ${photo.ratio[1]}` }}>
            <img src={fileOf(school, 'gate.webp')} alt={photo.texts[0]} />
            {photo.gate ? <i className="sch-gate" style={{ left: `${photo.gate[0]}%`, top: `${photo.gate[1]}%`, width: `${photo.gate[2]}%` }} /> : null}
            {photo.scale ? (
              <span className="sch-scale">
                <i style={{ width: `${photo.scale}%` }} />
                {photo.texts[1]}
              </span>
            ) : null}
            <figcaption className="sch-grey">{photo.texts[0]}</figcaption>
          </figure>
        ) : null}
        {tile.body}
      </div>
    )
  if (open === 'try')
    return (
      <div className="sch-facts" dir="rtl">
        {close}
        <h3 className="sch-h3">נסו</h3>
        {tryTiles}
      </div>
    )
  const ours = OURS[school.slug]
  if (open === 'ours' && ours)
    return (
      <div className="sch-facts sch-ours" dir="rtl">
        {close}
        <h3 className="sch-h3">מי ברחוב</h3>
        <p className="sch-grey">שכבה שלנו, לא מהניתוח של איה. ספירות ומדידות, בלי ציונים.</p>
        <h4 className="sch-h4">הדרך לשער · {ours.walk.metres} מ׳</h4>
        <WalkRibbon slug={school.slug} />
        <WalkKey slug={school.slug} />
        <h4 className="sch-h4">שש הדרכים, באותו קנה מידה</h4>
        <p className="sch-note sch-comparehead">הקטע הארוך ביותר בלי עסק או מוסד</p>
        <WalkCompare current={school.slug} names={schools.map((x) => ({ slug: x.slug, title: x.title }))} />
        <h4 className="sch-h4">עסקים במפה</h4>
        <ul className="sch-stats">
          <li><Num s={String(ours.businesses.open)} size="mid" /><span>עסקים ומוסדות ברשימת העירייה</span></li>
          <li><Num s={String(ours.businesses.closed)} size="mid" /><span>חנות או משרד סגורים</span></li>
        </ul>
        <p className="sch-note">{ours.businesses.top.map(([use, n]) => `${use} ${n}`).join(' · ')}</p>
        <h4 className="sch-h4">שעות</h4>
        <p className="sch-strong">
          {ours.night.atGate ? `השער באזור מדיניות לילה: ${ours.night.atGate}` : 'השער מחוץ לאזורי מדיניות הלילה'}
          {ours.night.onMap.length ? ` · במפה: ${ours.night.onMap.join(', ')}` : ''}
        </p>
        <p className="sch-note">אין ב־GIS העירוני שעות פתיחה של עסקים ואין ספירת הולכי רגל.</p>
        <h4 className="sch-h4">תושבים לפי גיל · אזור סטטיסטי {ours.ages.area}, {ours.ages.year}</h4>
        <ul className="sch-ages">
          {ours.ages.bands.map(([label, n]) => (
            <li key={label}>
              <span dir="ltr">{label}</span>
              <i style={{ width: `${(100 * n) / Math.max(...ours.ages.bands.map((b) => b[1]))}%` }} />
              <b>{n}</b>
            </li>
          ))}
        </ul>
        <p className="sch-note">סך הכול {ours.ages.total} תושבים</p>
        <h4 className="sch-h4">משטרה</h4>
        <p className="sch-strong">
          תחנת המשטרה הקרובה ({ours.police.station}): {ours.police.metres} מ׳ מהשער בקו אווירי{ours.police.area ? ` · אזור אחריות: ${ours.police.area}` : ''}
        </p>
        <h4 className="sch-h4">תיקי משטרה · {ours.crime ? `${ours.crime.name}, ${ours.crime.year}` : 'אזור סטטיסטי'}</h4>
        {ours.crime ? (
          <>
            <ul className="sch-crime">
              {ours.crime.groups.map(([group, n]) => (
                <li key={group}><b>{n}</b>{group}</li>
              ))}
            </ul>
            <p className="sch-note">סך הכול {ours.crime.total} תיקים. תיק יכול להופיע ביותר מקבוצה אחת. לפי אזור שלם, לא לפי רחוב.</p>
          </>
        ) : (
          <p className="sch-note">לא נמצאה התאמה בין האזור הסטטיסטי של העירייה כאן לאזורים בנתוני המשטרה.</p>
        )}
        <h4 className="sch-h4">רוחב מדרכה</h4>
        <p className="sch-note">לא נמצאה ב־GIS העירוני שכבת מדרכות או רוחב מדרכה. נקודות המדידה של איה מסומנות במפה.</p>
        <p className="sch-note">מקורות: GIS עיריית תל אביב־יפו (עסקים, מדיניות לילה אזורי בילוי, אזורים סטטיסטיים, תחנות משטרה, מהירות מותרת), נמשך {OURS_PULLED}. משטרת ישראל, נתוני פשיעה, data.gov.il. עמודי התאורה, מעברי החצייה והרמזורים: מהמפה של איה.</p>
      </div>
    )
  if (open === 'data')
    return (
      <div className="sch-facts" dir="rtl">
        {close}
        <h3 className="sch-h3">{school.strip.title}</h3>
        <div className="km-tiles sch-tiles">
          {tiles.map((t) => (
            <button key={t.id} type="button" className="km-tile" onClick={() => setOpen(t.id)}>
              <span className="km-tilepic">{t.pic}</span>
              <b>{t.name}</b>
              <span>{t.hint}</span>
            </button>
          ))}
        </div>
      </div>
    )
  return (
    <div className="sch-facts" dir="rtl">
      <p className="km-lead sch-leadline">{school.board.sections[0]?.notes?.find((n) => !n.b && /·/.test(n.s))?.s}</p>
      {school.tag[0] ? <p className="sch-grey sch-tag">{school.tag[0]}</p> : null}
      <div className="sch-doors">
        {([['try', 'נסו'], ['data', 'נתונים'], ['legend', 'מקרא'], ['src', 'מקורות'], ...(OURS[school.slug] ? ([['ours', 'מי ברחוב']] as const) : [])] as const).map(([id, name]) => (
          <button key={id} type="button" onClick={() => setOpen(id)}>
            {name}
          </button>
        ))}
      </div>
      {/* what can lie on the map, each by its name: one press shows, one press hides (the same switches open on the map, from its legend button) */}
      {switches}
    </div>
  )
}

/** the schools of the section: ארנון's knowledge map first, then every school, each at its own address */
export function SchoolPills({ current }: { current: string }) {
  return (
    <nav className="sch-schools" aria-label="בתי הספר" dir="rtl">
      <button type="button" aria-pressed={current === 'web'} onClick={() => (location.hash = '#web')}>ארנון · הדרך</button>
      {schools.map((s) => (
        <button key={s.slug} type="button" aria-pressed={s.slug === current} onClick={() => (location.hash = `#web/${s.slug}`)}>
          {s.slug === 'school-arnon' ? `${s.title} · השכונה` : s.title}
        </button>
      ))}
    </nav>
  )
}
const slugOf = (hash: string) => schools.find((s) => hash === `#schools/${s.slug}`)?.slug ?? schools.find((s) => s.slug !== 'school-arnon')!.slug

export function SchoolView() {
  const [slug, setSlug] = useState(() => slugOf(location.hash))
  useEffect(() => {
    const on = () => location.hash.startsWith('#schools') && (setSlug(slugOf(location.hash)), setOn(new Set()), setOpen(null))
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const school = schools.find((s) => s.slug === slug) ?? schools[0]
  const [on, setOn] = useState<Set<string>>(() => new Set())
  const [open, setOpen] = useState<string | null>(null)
  const toggle = (group: string) =>
    setOn((old) => {
      const next = new Set(old)
      if (!next.delete(group)) next.add(group)
      return next
    })
  const tiles = tilesOf(school)
  const tile = tiles.find((t) => t.id === open)
  const photo = school.board.photo
  const name = school.board.sections[0]?.notes
  const groups = groupsOf(school)
  const signOf = (group?: string | null) => groups.find((g) => g.group === group)

  return (
    <main className="stage sch-page">
      <SchoolMap key={school.slug} school={school} groups={groups} on={on} toggle={toggle} only={(g) => setOn(new Set([g]))} kind={open?.startsWith('o:') ? open.slice(2) : null} onKind={(k) => setOpen(`o:${k}`)} />
      <aside className="sch-side km-text" dir="rtl">
        <Back onClick={() => setOpen(null)} off={!open} />
        {open === 'src' ? (
          <>
            <h3 className="sch-h3">מקורות</h3>
            {school.subtitle.concat(school.version).map((t) => (
              <p key={t} className="sch-strong">{t}</p>
            ))}
            <p className="sch-strong">{school.strip.title}</p>
            {school.extra ? <p className="sch-strong">{school.extra.title}</p> : null}
            <Notes notes={[school.strip.lead, ...school.board.sources, school.strip.sources, ...school.tag.slice(1)]} />
          </>
        ) : open?.startsWith('o:') ? (
          <ObjectPanel school={school} kind={open.slice(2)} />
        ) : tile ? (
          <>
            <div className="sch-detailhead">
              <h3 className="sch-h3">{tile.head}</h3>
              {signOf(tile.group) ? (
                <ul className="km-layerrail sch-inlinerail">
                  <li>
                    <button type="button" aria-pressed={on.has(tile.group!)} aria-label="להראות על המפה" title="להראות על המפה" onClick={() => toggle(tile.group!)}>
                      {signOf(tile.group)!.sign ? <img src={fileOf(school, `sign-${signOf(tile.group)!.sign}.svg`)} alt="" /> : null}
                    </button>
                  </li>
                </ul>
              ) : null}
            </div>
            {tile.id === 'b0' ? (
              <figure className="sch-photo" style={{ aspectRatio: `${photo.ratio[0]} / ${photo.ratio[1]}` }}>
                <img src={fileOf(school, 'gate.webp')} alt={photo.texts[0]} />
                {photo.gate ? <i className="sch-gate" style={{ left: `${photo.gate[0]}%`, top: `${photo.gate[1]}%`, width: `${photo.gate[2]}%` }} /> : null}
                {photo.scale ? (
                  <span className="sch-scale">
                    <i style={{ width: `${photo.scale}%` }} />
                    {photo.texts[1]}
                  </span>
                ) : null}
                <figcaption className="sch-grey">{photo.texts[0]}</figcaption>
              </figure>
            ) : null}
            {tile.body}
          </>
        ) : (
          <>
            <SchoolPills current={school.slug} />
            <h2 className="sch-title">{school.title}</h2>
            <p className="km-lead sch-leadline">{name?.find((n) => !n.b && /·/.test(n.s))?.s}</p>
            {school.tag[0] ? <p className="sch-grey sch-tag">{school.tag[0]}</p> : null}
            <h3 className="sch-try">נסו</h3>
            <div className="km-tiles sch-tiles">
              {tiles.map((t) => (
                <button key={t.id} type="button" className="km-tile" onClick={() => setOpen(t.id)}>
                  <span className="km-tilepic">{t.pic}</span>
                  <b>{t.name}</b>
                  <span>{t.hint}</span>
                </button>
              ))}
            </div>
            <button type="button" className="sch-srcbtn sch-grey" onClick={() => setOpen('src')}>מקורות</button>
          </>
        )}
      </aside>
    </main>
  )
}

/** the knowledge map's own "חזרה" button */
/** the knowledge map's own two pills: one step back, and to the start */
const Back = ({ onClick, off }: { onClick: () => void; off: boolean }) => (
  <div className="km-nav">
    <button type="button" onClick={onClick} disabled={off} aria-label="חזרה צעד אחד">
      <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><path d="M2,6 H14 M9,1 L14,6 L9,11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      חזרה
    </button>
    <button type="button" onClick={onClick} disabled={off}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2,7 L7,2 L12,7 M3.5,6 V12 H10.5 V6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
      להתחלה
    </button>
  </div>
)
