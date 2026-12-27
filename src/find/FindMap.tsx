// The surroundings of one school, drawn live as vector from the plan the server sends (city GIS + OpenStreetMap), in the
// knowledge map's look: the same tilt (north–south at 0.74), the same signs for the kinds of places, colour for what is
// there and a broken ink line for what is missing. No walk line: these schools have no analysed route.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import type { P2, Plan, PlanPlace } from './api'
import { place as placeOf, planFit, useWays, type Ways } from '../ways/data'
import { LampPosts, setLampsOn, useLamps, useLampsOn } from '../ways/Lamps'
import { ALL, Crossings, CrossingSign, NamedShop, Sidewalks, WaysKey } from '../ways/Ways'

const PAPER = '#fdfaeb'
const INK = '#2F2C2A'
const RED = '#C4473A'
const GATE = '#C96A35'
const RING = '#6F7F98'
const FLOOR = 11 // map units a floor lifts the roof
const MAX_FLOORS = 12

/** the frame a map has before its plan arrives: the same size, the school in the middle */
export const EMPTY_FRAME = { width: 4884, height: 3614, unitsPerMetre: 7.4, squash: 0.74, radius: 330, rings: [100, 200, 300] }
type Frame = typeof EMPTY_FRAME
export type Cam = { cx: number; cy: number; w: number }

const d = (ring: P2[]) => `M${ring.map((p) => `${p[0]},${p[1]}`).join('L')}Z`

/** a footprint lifted by its floors: the walls that face the viewer (as one path) and the roof on top */
function lifted(ring: P2[], floors: number | null) {
  const h = Math.min(MAX_FLOORS, Math.max(1, floors ?? 2)) * FLOOR
  // which way the ring runs decides which of its sides face down the screen; drawing only those keeps the walls solid
  const turn = Math.sign(ring.reduce((sum, p, i) => sum + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0))
  let walls = ''
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % ring.length]
    if ((a[0] - b[0]) * turn <= 0) continue
    walls += `M${a[0]},${a[1]}L${b[0]},${b[1]}L${b[0]},${b[1] - h}L${a[0]},${a[1] - h}Z`
  }
  return { h, walls, roof: d(ring.map((p) => [p[0], p[1] - h] as P2)), front: Math.max(...ring.map((p) => p[1])) }
}

/** the ground: blocks, green, streets, trees. It does not change while the map is moved */
const Ground = memo(function Ground({ plan }: { plan: Plan }) {
  const tree = 2.6 * plan.frame.unitsPerMetre
  return (
    <>
      {plan.base.blocks.map((r, i) => (
        <path key={i} d={d(r)} fill="#F4F2EE" stroke="#D9D5CE" strokeWidth={0.6} />
      ))}
      {plan.base.green.map((g, i) => (
        <path key={i} d={d(g.ring)} fill="#E6EDE8" stroke="#B9C8BE" strokeWidth={0.6} />
      ))}
      {plan.base.streets.map((s, i) => (
        <polyline key={i} className={s.wide ? 'fs-wide' : undefined} points={s.line.map((p) => p.join(',')).join(' ')} fill="none" stroke="#fff" strokeWidth={s.wide ?? 3} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {plan.base.trees.map((t, i) => (
        <ellipse key={i} cx={t[0]} cy={t[1]} rx={tree} ry={tree * plan.frame.squash} fill="#DCE7DA" fillOpacity={0.7} stroke="#B9C8BE" strokeWidth={0.5} />
      ))}
    </>
  )
})

const inside = (x: number, y: number, ring: P2[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

/** the buildings, back to front; one that stands over a mark turns pale. `over` lists the marks' points */
const Buildings = memo(function Buildings({ plan, over }: { plan: Plan; over: string }) {
  const all = useMemo(
    () =>
      plan.base.buildings
        .map((b) => {
          const l = lifted(b.ring, b.floors)
          const xs = b.ring.map((p) => p[0])
          return { ...l, ring: b.ring, school: b.school, left: Math.min(...xs), right: Math.max(...xs), back: Math.min(...b.ring.map((p) => p[1])) - l.h }
        })
        .sort((a, b) => a.front - b.front),
    [plan],
  )
  const points = over ? over.split(' ').map((p) => p.split(',').map(Number) as P2) : []
  const hides = (b: (typeof all)[number]) =>
    !b.school &&
    points.some(([x, y]) => {
      if (x < b.left || x > b.right || y > b.front || y < b.back) return false
      for (let t = 0; t <= b.h; t += FLOOR) if (inside(x, y + t, b.ring)) return true
      return false
    })
  return (
    <>
      {all.map((b, i) => (
        <g key={i} className={`fs-bldg${b.school ? ' is-school' : hides(b) ? ' is-over' : ''}`}>
          <path className="fs-walls" d={b.walls} strokeWidth={0.5} strokeLinejoin="round" />
          <path className="fs-roof" d={b.roof} strokeWidth={0.5} strokeLinejoin="round" />
        </g>
      ))}
    </>
  )
})

/** street names, at a size that stays readable: redrawn only when the zoom or the marks change. A name gives way to a mark. */
const Names = memo(function Names({ plan, s, over }: { plan: Plan; s: number; over: string }) {
  const points = over ? over.split(' ').map((p) => p.split(',').map(Number) as P2) : []
  return (
    <g className="fs-names" aria-hidden="true">
      {plan.base.labels.filter((l) => !/^\d+$/.test(l.name)).map((l, i) => {
        const rot = l.rot > 90 ? l.rot - 180 : l.rot < -90 ? l.rot + 180 : l.rot
        const c = Math.cos((rot * Math.PI) / 180)
        const n = Math.sin((rot * Math.PI) / 180)
        const half = l.name.length * 3 * s
        const taken = points.some(([x, y]) => {
          const dx = x - l.at[0]
          const dy = y - l.at[1]
          return Math.abs(dx * c + dy * n) < half + 18 * s && Math.abs(dy * c - dx * n) < 24 * s
        })
        return taken ? null : (
          <text key={i} x={l.at[0]} y={l.at[1]} transform={`rotate(${rot} ${l.at[0]} ${l.at[1]})`} fontSize={11 * s} textAnchor="middle" dominantBaseline="central" fill="#6F665D" stroke={PAPER} strokeWidth={3 * s} paintOrder="stroke" strokeLinejoin="round">
            {l.name}
          </text>
        )
      })}
    </g>
  )
})

export const HomeSign = () => <path d="M-7,0 L0,-6.5 L7,0 M-5,-1.6 V6.5 H5 V-1.6 M-1.6,6.5 V2 H1.6 V6.5" fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />

/** cars standing at the kerb, at their true size and place */
const Cars = memo(function Cars({ cars }: { cars: P2[][] }) {
  return <path className="fs-cars" d={cars.map((c) => `M${c.map((p) => p.join(',')).join('L')}Z`).join('')} fill="#56657D" stroke="#2F2C2A" strokeWidth={0.7} strokeLinejoin="round" />
})

/** the ways to the gate, in the knowledge map's own orange: the more homes walk there, the wider */
const Walks = memo(function Walks({ walks, faint, k }: { walks: { share: number; line: P2[] }[]; faint: boolean; k: number }) {
  return (
    <g className="fs-walks" opacity={faint ? 0.28 : 0.85}>
      {[...walks].sort((a, b) => a.share - b.share).map((w, i) => (
        <polyline key={i} points={w.line.map((p) => p.join(',')).join(' ')} fill="none" stroke={w.share < 0.1 ? '#EBC3A6' : w.share < 0.25 ? '#DE9A6E' : GATE} strokeWidth={(1.4 + 9 * Math.sqrt(w.share)) * k} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </g>
  )
})

/** what a sign can stand for: a kind of place, or a staying place under a tree */
export type SignKind = PlanPlace['kind'] | 'shade'

/** the sign of a kind of place, drawn around 0,0 in screen pixels */
export function Sign({ kind, fast, unsure, lit }: { kind: SignKind; fast?: boolean | null; unsure?: boolean; /** a crossing: whether it has a traffic light, where that is known */ lit?: boolean }): ReactElement {
  switch (kind) {
    case 'gate':
      // where the gate really is, is not always known: then the circle is broken and has no centre
      return unsure ? (
        <circle r={9} fill={PAPER} stroke={GATE} strokeWidth={1.6} strokeDasharray="3.6 2.8" />
      ) : (
        <>
          <circle r={9} fill={PAPER} stroke={GATE} strokeWidth={2} />
          <circle r={3} fill={GATE} />
        </>
      )
    case 'crossing':
      return (
        <>
          {fast && <circle r={10.5} fill={PAPER} fillOpacity={0.85} stroke={RED} strokeWidth={1.8} />}
          {lit !== undefined ? <CrossingSign lit={lit} /> : [-6, -2.5, 1, 4.5].map((x) => (
            <rect key={x} x={x} y={-5} width={2} height={10} fill={INK} />
          ))}
        </>
      )
    case 'site':
      return <rect x={-7} y={-6} width={14} height={12} fill="#F7D9D2" stroke={RED} strokeWidth={1.1} strokeDasharray="3 2" />
    case 'shop':
      return <path d="M-6,-1 H6 V6 H-6 Z M-7,-1 L-5,-6 H5 L7,-1" fill="#fff" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
    case 'garden':
      return <circle r={6} fill="#E6EDE8" stroke="#5F7F58" strokeWidth={1.6} />
    case 'shade':
      return (
        <>
          <line y1={1} y2={9} stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
          <path d="M0,-8.5 C4.6,-9 8,-6 7.6,-2.4 C7.2,1.4 3.8,2.8 0,2.6 C-3.8,2.8 -7.2,1.4 -7.6,-2.4 C-8,-6 -4.6,-9 0,-8.5 Z" fill="#B9CDB4" stroke="#5F7F58" strokeWidth={1.4} />
        </>
      )
    case 'turn':
      return <path d="M-6,7 V-1 Q-6,-5 -2,-5 H6 M2.5,-8.5 L6.5,-5 L2.5,-1.5" fill="none" stroke={INK} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    case 'walk':
      return (
        <>
          {[-7, -1.6, 3.8].map((x, i) => (
            <rect key={x} x={x} y={i % 2 ? -0.4 : -3.6} width={4.2} height={4.2} fill="#fff" stroke={INK} strokeWidth={1.1} />
          ))}
        </>
      )
    case 'signal':
      return (
        <>
          <rect x={-4} y={-8.5} width={8} height={17} rx={2} fill={INK} />
          <circle cy={-4} r={2.3} fill="#E58A80" />
          <circle cy={4} r={2.3} fill="#9CCB95" />
        </>
      )
    case 'stop':
      return <path d="M-6,-6 H6 V4 H-6 Z M-6,-1.500 H6 M-3.500,4 V7 M3.500,4 V7" fill="#fff" stroke={INK} strokeWidth={1.3} strokeLinejoin="round" strokeLinecap="round" />
    case 'kinder':
      return <circle r={5} fill="#fff" stroke="#56657D" strokeWidth={1.6} />
    case 'quiet':
      return <line x1={-10} x2={10} stroke={INK} strokeWidth={1.6} strokeDasharray="4 2.6" />
    case 'bench':
      return <rect x={-5} y={-2} width={10} height={4} fill="#fff" stroke={INK} strokeWidth={1.2} />
    case 'lamp':
      return (
        <>
          <circle r={5.5} fill={PAPER} stroke={INK} strokeWidth={1} strokeDasharray="2 1.6" />
          <circle r={2.2} fill={INK} />
        </>
      )
    case 'bollards':
      return (
        <>
          <line x1={-7} x2={7} stroke={INK} strokeWidth={0.8} />
          {[-6, 0, 6].map((x) => (
            <circle key={x} cx={x} r={1.8} fill={INK} />
          ))}
        </>
      )
    case 'fence':
      return (
        <>
          <line x1={-9} x2={9} y1={-2} y2={-2} stroke={INK} strokeWidth={1} />
          {[-8, -4, 0, 4, 8].map((x) => (
            <line key={x} x1={x} x2={x} y1={-5} y2={4} stroke={INK} strokeWidth={1} />
          ))}
        </>
      )
  }
}
/** the same sign, as a small picture beside a name */
export function SignIcon({ kind, fast, unsure }: { kind: SignKind; fast?: boolean | null; unsure?: boolean }) {
  return (
    <svg className="fs-sign" width={26} height={24} viewBox="-13 -12 26 24" aria-hidden="true">
      <Sign kind={kind} fast={fast} unsure={unsure} />
    </svg>
  )
}

/** a mark on the map. `n` is its number in the open row; `lit` is under the marker; `small` steps back for another kind */
export type Shown = { place: PlanPlace; sign: SignKind; n?: number; small?: boolean; lit?: boolean; open?: boolean; unsure?: boolean; /** another kind is spoken of: this one steps back, and the keyboard passes it by */ faint?: boolean }

type Props = {
  plan: Plan | null
  name: string
  /** the marks to draw, in order */
  marks: Shown[]
  /** the buildings step back: something is picked */
  dim: boolean
  /** the points the map should show now; null is the whole reach */
  focus: P2[] | null
  /** a camera of its own, before the focus: the lifted layers need the room above the school */
  view?: ((size: { w: number; h: number }) => Cam) | null
  narrow: boolean
  /** the plan has just come for the first time: the city fills the rings. Coming back to it, it is simply there */
  arriving: boolean
  onPlace: (id: string) => void
  onHover: (id: string | null) => void
  children?: React.ReactNode
  /** what an answer lays on the ground, over the buildings and under the names */
  ground?: React.ReactNode
  /** what it sets over the map, given the size of a screen pixel, and whether the map stood still under the press */
  over?: (s: number, still: () => boolean) => React.ReactNode
  /** what stands over the marks themselves: the stations a person has placed */
  pins?: (s: number, still: () => boolean) => React.ReactNode
  /** a ring that is spoken of, in metres */
  ring?: number | null
  /** the school itself is spoken of */
  schoolLit?: boolean
  /** the walks of the homes around, each as wide as the part of the walks that uses it */
  walks?: { share: number; line: P2[] }[]
  /** parked cars, each by its four corners */
  cars?: P2[][] | null
  /** one child's walk, over the others */
  trip?: P2[] | null
  home?: P2 | null
  /** the next press on the map marks a point instead of moving to a sign */
  aim?: 'gate' | 'home' | null
  onAim?: (at: P2) => void
  /** whether the lamps are on, where the map keeps it for itself (a map that is being analysed) and not with all the others */
  lampsOn?: boolean
  onLamps?: (on: boolean) => void
}

const SAME_CROSSING = 16 // metres: a place this close to a crossing is that crossing

/** how far past its north edge the map may slide, for the layers that stand up from it */
const SKY = 1500
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function FindMap({ plan, name, marks, dim, focus, view, narrow, arriving, onPlace, onHover, cars, walks, trip, home: house, aim, onAim, children, ground, over: above, pins, ring, schoolLit, lampsOn: mine, onLamps }: Props) {
  const frame: Frame = plan?.frame ?? EMPTY_FRAME
  const centre: P2 = plan?.school.at ?? [frame.width / 2, frame.height / 2]
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 900, h: 700 })
  useLayoutEffect(() => {
    const el = box.current!
    const read = () => setSize({ w: Math.max(1, el.clientWidth), h: Math.max(1, el.clientHeight) })
    read()
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const u = frame.unitsPerMetre
  // the sidewalks and the crossings: measured in Tel Aviv; in another city its plan has the crossings, and nobody has the widths
  const [shown, setShown] = useState(ALL)
  const measured = useWays(plan && !plan.crossings ? plan.school.id : null)
  const ways = useMemo<Ways | null>(() => {
    if (!plan?.crossings) return measured
    const metres = (p: P2): P2 => [(p[0] - frame.width / 2) / u, (p[1] - frame.height / 2) / (u * frame.squash)]
    return { walks: [], shops: [], crossings: plan.crossings.map((c) => ({ lit: c.lit, at: metres(c.at), ends: c.ends && [metres(c.ends[0]), metres(c.ends[1])] })) }
  }, [plan, measured, frame, u])
  const everywhere = useLampsOn()
  const lampsOn = mine ?? everywhere
  const listed = useLamps(plan && !plan.lamps ? plan.school.id : null, lampsOn)
  const lamps = useMemo(() => (plan?.lamps ? { posts: plan.lamps.map((p): P2 => [(p[0] - frame.width / 2) / u, (p[1] - frame.height / 2) / (u * frame.squash)]), wall: [] } : listed), [plan, listed, frame, u])
  const fit = useMemo(() => planFit(frame.width, frame.height, u, frame.squash), [frame, u])
  const litAt = (p: P2) => {
    const near = ways?.crossings.map((c) => ({ c, d: Math.hypot((p[0] - fit.e) / fit.a - c.at[0], (p[1] - fit.f) / fit.d - c.at[1]) })).sort((a, b) => a.d - b.d)[0]
    return near && near.d <= SAME_CROSSING ? near.c.lit : undefined
  }
  const aspect = size.w / size.h
  /** the camera never leaves what is drawn: no edge of the city's data shows in the panel */
  const clamp = useCallback(
    (c: Cam): Cam => {
      if (!plan) return c
      const w = Math.min(frame.width, frame.height * aspect, Math.max(300, c.w))
      const keep = (v: number, half: number, all: number) => Math.min(all - half, Math.max(half, v))
      return { w, cx: keep(c.cx, w / 2, frame.width), cy: Math.min(frame.height + (view ? 400 : 0) - w / aspect / 2, Math.max(w / aspect / 2 - (view ? SKY : 0), c.cy)) }
    },
    [plan, frame.width, frame.height, aspect, view],
  )
  /** the camera that holds a circle of `metres` around the school */
  const reach = useCallback(
    (metres: number): Cam => clamp({ cx: centre[0], cy: centre[1], w: Math.max(2 * metres * u * 1.12, 2 * metres * u * frame.squash * 1.12 * aspect) }),
    [centre[0], centre[1], u, frame.squash, aspect, clamp], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const home = useCallback(() => reach(narrow ? 200 : 300), [reach, narrow])
  const [cam, setCam] = useState<Cam>(home)
  const now = useRef(cam)
  now.current = cam
  const flight = useRef(0)
  /** the map glides to what was picked */
  const fly = useCallback((to: Cam, ms = 280) => {
    cancelAnimationFrame(flight.current)
    if (calm() || !ms) return setCam(to)
    const at = now.current
    const t0 = performance.now()
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms))
      const e = 1 - (1 - k) ** 3
      setCam({ cx: at.cx + (to.cx - at.cx) * e, cy: at.cy + (to.cy - at.cy) * e, w: at.w + (to.w - at.w) * e })
      if (k < 1) flight.current = requestAnimationFrame(step)
    }
    flight.current = requestAnimationFrame(step)
  }, [])
  useEffect(() => () => cancelAnimationFrame(flight.current), [])
  // a new school, a new size or a new thing picked: the map shows it
  const focusKey = focus ? focus.map((p) => p.join(',')).join(' ') : ''
  const planKey = plan?.school.id ?? null
  const before = useRef<{ plan: string | null; home: unknown }>({ plan: null, home: null })
  useEffect(() => {
    // a new school or a new size is there at once; only a pick glides
    const jump = before.current.plan !== planKey || before.current.home !== size
    before.current = { plan: planKey, home: size }
    const ms = jump ? 0 : 280
    if (view) return fly(clamp(view(size)), jump ? 0 : 620)
    if (!focus || !focus.length) return fly(home(), ms)
    const xs = focus.map((p) => p[0])
    const ys = focus.map((p) => p[1])
    const w = Math.max(...xs) - Math.min(...xs)
    const h = Math.max(...ys) - Math.min(...ys)
    const need = Math.max(w + 110 * (now.current.w / size.w), w * 1.25, h * 1.3 * aspect, 240 * u)
    fly(clamp({ cx: (Math.max(...xs) + Math.min(...xs)) / 2, cy: (Math.max(...ys) + Math.min(...ys)) / 2, w: need }), ms)
  }, [focusKey, home, planKey, view]) // eslint-disable-line react-hooks/exhaustive-deps

  const h = cam.w / aspect
  const s = cam.w / size.w // map units in one screen pixel
  const move = (f: (c: Cam) => Cam) => (cancelAnimationFrame(flight.current), setCam((c) => clamp(f(c))))
  const zoom = (k: number) => move((c) => ({ ...c, w: c.w * k }))
  const pan = (dx: number, dy: number) => move((c) => ({ ...c, cx: c.cx + dx * c.w, cy: c.cy + (dy * c.w) / aspect }))
  const wheelZoom = useRef(zoom)
  wheelZoom.current = zoom

  // dragging moves the map; two fingers zoom it
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef<{ moved: boolean } | null>(null)
  const [dragging, setDragging] = useState(false)
  const onDown = (e: React.PointerEvent) => {
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 1) drag.current = { moved: false }
  }
  const onMove = (e: React.PointerEvent) => {
    const was = pointers.current.get(e.pointerId)
    if (!was || !drag.current) return
    const at = { x: e.clientX, y: e.clientY }
    const all = [...pointers.current.entries()]
    if (all.length === 2) {
      const other = all.find(([id]) => id !== e.pointerId)![1]
      const gap = Math.hypot(at.x - other.x, at.y - other.y)
      const last = Math.hypot(was.x - other.x, was.y - other.y)
      if (last > 0 && gap > 0) zoom(last / gap)
      drag.current.moved = true
    } else {
      const dx = at.x - was.x
      const dy = at.y - was.y
      if (!drag.current.moved && Math.hypot(dx, dy) < 4) return
      if (!drag.current.moved) {
        drag.current.moved = true
        setDragging(true)
        ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
      }
      move((c) => ({ ...c, cx: c.cx - dx * (c.w / size.w), cy: c.cy - dy * (c.w / size.w) }))
    }
    pointers.current.set(e.pointerId, at)
  }
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    if (!pointers.current.size) setDragging(false)
  }
  const svg = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const el = svg.current!
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      wheelZoom.current(e.deltaY > 0 ? 1.15 : 1 / 1.15)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [])
  const aimed = (e: React.MouseEvent) => {
    if (!aim || drag.current?.moved) return
    const r = svg.current!.getBoundingClientRect()
    onAim?.([Math.round(cam.cx - cam.w / 2 + (e.clientX - r.left) * s), Math.round(cam.cy - h / 2 + (e.clientY - r.top) * s)])
  }
  useEffect(() => {
    if (aim) svg.current?.focus({ preventScroll: true })
  }, [aim])
  const onKey = (e: React.KeyboardEvent) => {
    if (aim && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      return onAim?.([Math.round(cam.cx), Math.round(cam.cy)])
    }
    if (!plan || e.ctrlKey || e.metaKey || e.altKey) return
    const step = 0.15
    if (e.key === 'ArrowLeft') pan(-step, 0)
    else if (e.key === 'ArrowRight') pan(step, 0)
    else if (e.key === 'ArrowUp') pan(0, -step)
    else if (e.key === 'ArrowDown') pan(0, step)
    else if (e.key === '+' || e.key === '=') zoom(1 / 1.4)
    else if (e.key === '-' || e.key === '_') zoom(1.4)
    else return
    e.preventDefault()
  }

  /** marks can stand closer than their size: a press goes to the nearest one */
  const pressed = (e: React.MouseEvent, id: string) => {
    if (aim || drag.current?.moved) return
    const r = svg.current!.getBoundingClientRect()
    const x = cam.cx - cam.w / 2 + (e.clientX - r.left) * s
    const y = cam.cy - h / 2 + (e.clientY - r.top) * s
    const near = marks.map((m) => ({ id: m.place.id, gap: Math.hypot(m.place.at[0] - x, m.place.at[1] - y) / s })).sort((a, b) => a.gap - b.gap)[0]
    onPlace(near && near.gap < 22 ? near.id : id)
  }
  /** a mark reached with the keyboard comes into the map */
  const reached = (p: PlanPlace) => {
    const edge = 24 * s
    if (Math.abs(p.at[0] - cam.cx) > cam.w / 2 - edge || Math.abs(p.at[1] - cam.cy) > h / 2 - edge) fly(clamp({ ...cam, cx: p.at[0], cy: p.at[1] }))
  }

  // the one moment: when a plan arrives, the city fills the rings from the gate outward, and each ring closes as it is passed
  const clip = useRef<SVGEllipseElement>(null)
  const [open, setOpen] = useState(0) // how many rings are closed (solid)
  useEffect(() => {
    if (!plan) return setOpen(0)
    const full = Math.hypot(frame.width, frame.height / frame.squash)
    const set = (r: number) => {
      clip.current?.setAttribute('rx', String(r))
      clip.current?.setAttribute('ry', String(r * frame.squash))
    }
    if (calm() || !arriving) {
      set(full)
      return setOpen(3)
    }
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 900))
      const metres = k * 330
      set(k === 1 ? full : metres * u)
      setOpen(metres >= 300 ? 3 : metres >= 200 ? 2 : metres >= 100 ? 1 : 0)
      if (k < 1) raf = requestAnimationFrame(step)
    }
    set(0)
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [planKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const over = marks.map((m) => m.place.at.join(',')).join(' ')
  // a name also gives way to a stretch that is drawn along its street
  const along = marks.flatMap((m) => (m.sign === 'quiet' && m.place.line ? m.place.line.flatMap((p, i, all) => {
    const q = all[i + 1]
    if (!q) return [p]
    const parts = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 90)
    return Array.from({ length: parts }, (_, j): P2 => [p[0] + ((q[0] - p[0]) * j) / parts, p[1] + ((q[1] - p[1]) * j) / parts])
  }) : [])).map((p) => p.map(Math.round).join(','))
  const taken = [over, ...along].filter(Boolean).join(' ')
  // the names keep their size in steps, so a glide does not redraw them on every frame
  const sq = Math.round(s * 2) / 2 || 0.5
/** a plot big enough on the screen to be read as a plot */
  const clear = (p: PlanPlace) => {
    if (!p.ring?.length) return false
    const span = (k: 0 | 1) => (Math.max(...p.ring!.map((q) => q[k])) - Math.min(...p.ring!.map((q) => q[k]))) / s
    return Math.min(span(0), span(1)) > 14
  }
  return (
    <div className={`sch-map fs-map${plan ? '' : ' is-empty'}`}>
      <div className="fs-plate" ref={box}>
      <svg
        ref={svg}
        className={`sch-svg fs-svg${dragging ? ' is-dragging' : ''}${dim ? ' is-picked' : ''}${aim ? ' is-aiming' : ''}${schoolLit ? ' is-school-lit' : ''}`}
        viewBox={`${cam.cx - cam.w / 2} ${cam.cy - h / 2} ${cam.w} ${h}`}
        role="group"
        aria-label={name ? `מפת הסביבה של ${name}` : 'שלושה מעגלים סביב שער'}
        tabIndex={plan ? 0 : undefined}
        onKeyDown={onKey}
        onClick={aimed}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        <defs>
          <clipPath id="fs-reveal">
            <ellipse ref={clip} cx={centre[0]} cy={centre[1]} rx={0} ry={0} />
          </clipPath>
        </defs>
        {plan && (
          <g className="fs-base" clipPath="url(#fs-reveal)" aria-hidden="true">
            <Ground plan={plan} />
            <Buildings plan={plan} over={over} />
            {ways && shown.walks && <Sidewalks ways={ways} fit={fit} s={sq} />}
            {ground}
            {!!walks?.length && <Walks walks={walks} faint={!!trip} k={narrow ? 0.7 : 1} />}
            {!!cars?.length && <Cars cars={cars} />}
            {trip && trip.length > 1 && (
              <>
                <polyline points={trip.map((p) => p.join(',')).join(' ')} fill="none" stroke={PAPER} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
                <polyline className="fs-trip" points={trip.map((p) => p.join(',')).join(' ')} fill="none" stroke={GATE} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
              </>
            )}
            <Names plan={plan} s={sq} over={taken} />
            {ways && shown.crossings && <Crossings ways={ways} fit={fit} s={sq} small={narrow} />}
            {lampsOn && lamps && <LampPosts lamps={lamps} fit={fit} s={sq} small={narrow} />}
            {ways?.shops.map((x) => { const [a, b] = placeOf(fit, x.at); return <NamedShop key={x.title} x={a} y={b} s={sq} name={x.title} /> })}
          </g>
        )}
        <g className="fs-rings" aria-hidden="true">
          {frame.rings.map((m, i) => (
            <g key={m}>
              {ring === m && <ellipse cx={centre[0]} cy={centre[1]} rx={m * u} ry={m * u * frame.squash} fill="none" stroke="#FFE84F" strokeWidth={9} vectorEffect="non-scaling-stroke" />}
              <ellipse className={`fs-ring${i < open ? '' : ' is-empty'}`} cx={centre[0]} cy={centre[1]} rx={m * u} ry={m * u * frame.squash} fill="none" stroke={RING} strokeWidth={1.3} />
              {plan && (
                <text className="fs-ringlab" x={centre[0]} y={centre[1] - m * u * frame.squash} fontSize={11 * s} dominantBaseline="central" fill="#56657D" stroke={PAPER} strokeWidth={4 * s} paintOrder="stroke" strokeLinejoin="round" direction="rtl" textAnchor="middle">
                  {m} מ׳
                </text>
              )}
            </g>
          ))}
        </g>
        {!plan && (
          <g transform={`translate(${centre[0]} ${centre[1]}) scale(${s})`} aria-hidden="true">
            <Sign kind="gate" unsure />
          </g>
        )}
        {plan && house && (
          <g className="fs-home" transform={`translate(${house[0]} ${house[1]}) scale(${s})`} aria-hidden="true">
            <circle r={15} fill={PAPER} stroke={INK} strokeWidth={1.6} />
            <HomeSign />
          </g>
        )}
        {aim && (
          <g className="fs-aim" transform={`translate(${cam.cx} ${cam.cy}) scale(${s})`} aria-hidden="true">
            <circle r={13} fill="none" stroke={INK} strokeWidth={1.6} />
            <path d="M-20,0 H-7 M7,0 H20 M0,-20 V-7 M0,7 V20" stroke={INK} strokeWidth={1.6} />
          </g>
        )}
        {plan && open >= 3 && above?.(s, () => !drag.current?.moved)}
        {plan && open > 0 && (
          <g className="fs-marks">
            {marks.filter((m) => open >= 3 || m.place.metres <= open * 100).map(({ place, sign, n, small, lit, open: isOpen, unsure, faint }) => {
              // a quiet stretch and a building site are drawn as they lie on the ground; the sign joins when they are picked
              const ground = sign === 'quiet' ? !!place.line?.length : sign === 'site' ? clear(place) : false
              const k = (small ? 0.68 : 1) * (narrow ? 0.82 : 1)
              const crowded = marks.some((m) => m.place.id !== place.id && Math.hypot(m.place.at[0] - place.at[0], m.place.at[1] - place.at[1]) < 44 * s)
              return (
                <g
                  key={place.id}
                  data-mark={place.id}
                  className={`fs-mark${lit ? ' is-lit' : ''}${faint ? ' is-faint' : ''}`}
                  role="button"
                  tabIndex={faint ? -1 : 0}
                  aria-label={`${n !== undefined ? `${n}. ` : ''}${place.title}${place.metres ? `, ${place.metres} מ׳ מבית הספר` : ''}`}
                  aria-current={isOpen ? 'true' : undefined}
                  onClick={(e) => pressed(e, place.id)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), e.stopPropagation(), onPlace(place.id))}
                  onFocus={() => reached(place)}
                  onPointerEnter={() => onHover(place.id)}
                  onPointerLeave={() => onHover(null)}
                >
                  {sign === 'walk' && place.line && <polyline points={place.line.map((p) => p.join(',')).join(' ')} fill="none" stroke={INK} strokeWidth={5} strokeDasharray="5 5" />}
                  {sign === 'quiet' && place.line && (
                    <>
                      <polyline points={place.line.map((p) => p.join(',')).join(' ')} fill="none" stroke="transparent" strokeWidth={20} />
                      <polyline points={place.line.map((p) => p.join(',')).join(' ')} fill="none" stroke={PAPER} strokeWidth={6} strokeLinecap="round" />
                      <polyline points={place.line.map((p) => p.join(',')).join(' ')} fill="none" stroke={INK} strokeWidth={small ? 2 : 3} strokeDasharray="8 5" />
                    </>
                  )}
                  {sign === 'site' && place.ring && <path d={d(place.ring)} fill="#F7D9D2" stroke={RED} strokeWidth={small ? 1.1 : 1.6} strokeDasharray="4 3" />}
                  <g transform={`translate(${place.at[0]} ${place.at[1]}) scale(${s})`}>
                    <circle className="fs-hit" r={crowded ? 12 : 22} fill="transparent" />
                    <g transform={`scale(${k})`}>
                      {(!ground || lit) && <circle r={lit ? 16 : 14} fill={lit ? '#ffe84f' : PAPER} stroke={lit ? INK : '#D9D5CE'} strokeWidth={lit ? 2 : 0.8} />}
                      {(!ground || lit) && (
                        <g transform="scale(1.15)">
                          <Sign kind={sign} fast={place.fast} unsure={unsure} lit={sign === 'crossing' ? litAt(place.at) : undefined} />
                        </g>
                      )}
                      {n !== undefined && (
                        <>
                          <circle cx={13} cy={-13} r={8} fill="#2b2624" stroke={PAPER} strokeWidth={1} />
                          <text x={13} y={-13} fontSize={11} fontWeight={600} textAnchor="middle" dominantBaseline="central" fill="#fff">
                            {n}
                          </text>
                        </>
                      )}
                    </g>
                    <circle className="fs-focus" r={21} fill="none" />
                  </g>
                </g>
              )
            })}
          </g>
        )}
        {plan && open >= 3 && pins?.(s, () => !drag.current?.moved)}
      </svg>
      {plan && (
        <>
          <div className="fs-zoom">
            <button type="button" aria-label="להגדיל" onClick={() => zoom(1 / 1.4)}>+</button>
            <button type="button" aria-label="להקטין" onClick={() => zoom(1.4)}>−</button>
            <button type="button" className="is-word" aria-label="כל המפה" onClick={() => fly(reach(300))}>כל</button>
          </div>
          <div className="fs-pan" role="group" aria-label="הזזת המפה">
            {(
              [
                ['up', 'למעלה', 0, -1, 'M9,5 L4,12 M9,5 L14,12'],
                ['right', 'ימינה', 1, 0, 'M13,9 L6,4 M13,9 L6,14'],
                ['down', 'למטה', 0, 1, 'M9,13 L4,6 M9,13 L14,6'],
                ['left', 'שמאלה', -1, 0, 'M5,9 L12,4 M5,9 L12,14'],
              ] as const
            ).map(([key, label, x, y, path]) => (
              <button key={key} type="button" className={`is-${key}`} aria-label={label} onClick={() => pan(x * 0.2, y * 0.2)}>
                <svg width={18} height={18} viewBox="0 0 18 18" aria-hidden="true">
                  <path d={path} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
                </svg>
              </button>
            ))}
          </div>
        </>
      )}
      {children}
      </div>
      {ways && <WaysKey key={String(narrow)} shown={shown} set={setShown} widths={ways.walks.length > 0} folds={narrow} lamps={{ on: lampsOn, set: onLamps ?? setLampsOn, some: !lamps || lamps.posts.length + lamps.wall.length > 0, wall: !plan?.lamps, ours: !plan?.lamps }} />}
    </div>
  )
}
