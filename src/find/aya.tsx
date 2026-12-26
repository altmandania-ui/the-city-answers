// Aya's map of a school, laid over the search page's own map: her walking layers, her marks and her routes, each lit by the
// answer that speaks of it. Both drawings have one tilt and one scale (7.4 units to a metre, the north at 0.74), so hers only
// has to be moved. By how much: the school's grid point (server/app/schools.py) put through scripts/sheets/sources/ours/calib.json,
// against the middle of the plan. Checked: her gate, kindergartens and most construction sites fall within 0–2 metres of the plan's own.
import { useMemo, type ReactElement, type ReactNode } from 'react'
import { OBJECTS, fileOf } from '../sheets/SchoolView'
import { OURS } from '../sheets/oursData'
import { worldOf } from '../sheets/worlds'
import type { School } from '../sheets/schoolTypes'
import type { P2 } from './api'
import type { Key } from './Facts'
import { Sign } from './FindMap'

export const MOVED: Record<string, P2> = {
  'school-arnon': [3.2, -139.1],
  'school-kochav-hatzafon': [-270.6, -154.0],
  'school-shapira': [287.7, -131.4],
  'school-bialik': [-118.0, -247.4],
  'school-nofim': [-187.0, -100.8],
  'school-dizengoff': [27.4, 8.9],
}
const K = 6533.9 / 4768 // a unit of her frame, in map units (scripts/sheets/build_world.py)
const TOP = 410 // where her map starts in the frame
const INK = '#2F2C2A'
const PAPER = '#fdfaeb'
const WALK = '#C96A35'
const NEAR = 330 // metres: the reach of her counts

/** what an answer lights */
type Lights = { layers?: string[]; kinds?: string[]; routes?: boolean; walk?: boolean; school?: boolean; ask?: string }
const ACCIDENTS = ['acc-other', 'acc-light', 'acc-severe']
const LIGHTS: Record<string, Lights> = {
  pupils: { school: true },
  decile: { school: true },
  newcomers: { school: true },
  growth: { school: true },
  pair: { school: true },
  room: { school: true },
  classes: { school: true },
  numbers: { school: true },
  distance: { routes: true },
  walk: { walk: true },
  shade: { layers: ['shade'] },
  noise: { layers: ['noise65', 'noise70'] },
  shelter: { layers: ['shelter-range', 'shelters'] },
  accidents: { layers: ACCIDENTS },
  ped: { layers: ['acc-light', 'acc-severe'] },
  severe: { layers: ['acc-severe'] },
  hours: { layers: [...ACCIDENTS, 'acc-hours'] },
  width: { kinds: ['measure'] },
  street: { layers: ['lights'] },
  ...Object.fromEntries(['lights', 'cameras', 'defib', 'fountains', 'shelters', 'scooters', 'bikeshare', 'bike', 'transit'].map((k) => [k, { layers: [k] }])),
  ...Object.fromEntries(['crossing', 'light', 'site', 'bus', 'playground', 'kinder', 'risk', 'danger'].map((k) => [`k:${k}`, { kinds: [k] }])),
}
export function lightsOf(key: Key | null): Lights {
  if (!key) return {}
  const [root, part] = key.split('/')
  if (part && LIGHTS[part]) return LIGHTS[part]
  return root === 'walk' && part ? { walk: true, ask: part } : (LIGHTS[root] ?? {})
}
/** the answer that speaks of a mark */
export const keyOfKind = (kind: string): Key => (kind === 'measure' ? 'width' : kind === 'risk' || kind === 'danger' ? `legend/k:${kind}` : `k:${kind}`)

/** her signs, as her legend draws them */
export function AyaSign({ kind }: { kind: string }): ReactElement {
  switch (kind) {
    case 'light':
      return <><line y1={1} y2={8} stroke={INK} strokeWidth={1.3} /><rect x={-3} y={-8} width={6} height={10} rx={1.6} fill={INK} /></>
    case 'bus':
      return <><line y1={1} y2={8} stroke={INK} strokeWidth={1.2} /><rect x={-5} y={-8} width={10} height={9} rx={2.4} fill="#fff" stroke={INK} strokeWidth={1.3} /></>
    case 'playground':
      return <ellipse rx={7.5} ry={5.2} fill="#DCE7DA" stroke="#5F7F58" strokeWidth={1.4} />
    case 'kinder':
      return <rect x={-5} y={-5} width={10} height={10} fill="#fff" stroke="#56657D" strokeWidth={1.7} />
    case 'danger':
      return <path d="M0,-6.5 L7,5 H-7 Z" fill="#fff" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
    case 'risk':
      return <path d="M0,-7 L7.4,5.4 H-7.4 Z" fill={WALK} />
    case 'measure':
      return <circle r={6.5} fill="#fff" stroke="#56657D" strokeWidth={1.7} />
    case 'gap':
      return <Sign kind="quiet" />
    default:
      return <Sign kind={kind as 'crossing' | 'site' | 'shop'} />
  }
}
export const AyaIcon = ({ kind }: { kind: string }) => (
  <svg className="fs-sign" width={26} height={24} viewBox="-13 -12 26 24" aria-hidden="true"><AyaSign kind={kind} /></svg>
)

const path = (line: number[][]) => line.map((p) => p.join(',')).join(' ')
/** a part of the walk, from metre `a` to metre `b` */
function between(line: P2[], metres: number, a: number, b: number): P2[] {
  const at = [0]
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], (line[i][1] - line[i - 1][1]) / 0.74))
  const k = at[at.length - 1] / metres
  const spot = (m: number): P2 => {
    const d = Math.min(at[at.length - 1], m * k)
    const i = Math.max(1, at.findIndex((x) => x >= d))
    const t = (d - at[i - 1]) / (at[i] - at[i - 1] || 1)
    return [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t]
  }
  return [spot(a), ...line.filter((_, i) => at[i] > a * k && at[i] < b * k), spot(b)]
}

/** what lies on the ground: her layers, the routes from the homes, the walk */
export function AyaGround({ school, lit }: { school: School; lit: Key | null }) {
  const [dx, dy] = MOVED[school.slug]
  const on = lightsOf(lit)
  const m = school.map
  const at = { x: dx + m.x * K, y: dy + (m.y - TOP) * K, width: m.w * K, height: m.h * K }
  const walk = worldOf(school)?.walk
  const ours = OURS[school.slug]?.walk
  const layers = school.layers.filter((l) => on.layers?.includes(l.key))
  const busy = !!layers.length || !!on.kinds || on.walk
  return (
    <g className="fy">
      {layers.filter((l) => l.under).map((l) => <image key={l.key} href={fileOf(school, `layer-${l.key}.svg`)} {...at} style={{ mixBlendMode: 'multiply' }} />)}
      <image href={fileOf(school, 'layer-routes.svg')} {...at} opacity={on.routes ? 1 : on.kinds || on.walk ? 0.2 : busy ? 0.45 : 0.6} />
      {layers.filter((l) => !l.under).map((l) => <image key={l.key} href={fileOf(school, `layer-${l.key}.svg`)} {...at} />)}
      {on.walk && walk && ours && (
        <g transform={`translate(${dx} ${dy})`} fill="none" strokeLinejoin="round">
          <polyline points={path(walk)} stroke={PAPER} strokeWidth={9} strokeLinecap="round" />
          <polyline points={path(walk)} stroke={WALK} strokeWidth={5} strokeLinecap="round" />
          {ours.noDoor.map(([a, b]) => (
            <g key={a}>
              <polyline points={path(between(walk, ours.metres, a, b))} stroke={PAPER} strokeWidth={9} />
              <polyline points={path(between(walk, ours.metres, a, b))} stroke={INK} strokeWidth={3} strokeDasharray="7 5" />
            </g>
          ))}
        </g>
      )}
    </g>
  )
}

/** the places of the walk that ask for an answer, with where they stand on this map */
export function asksOf(school: School) {
  const [dx, dy] = MOVED[school.slug]
  const places = worldOf(school)?.places ?? []
  return (OURS[school.slug]?.walk.asks ?? []).flatMap((a) => {
    const p = places.find((q) => q.id === a.id)
    return p ? [{ ...a, title: p.title, body: p.body, at: [p.at[0] + dx, p.at[1] + dy] as P2 }] : []
  })
}

/** her marks near the gate. At rest they are small and quiet; the kind that is spoken of is lit. A press finds the answer. */
export function AyaMarks({ school, lit, s, narrow, still, onKey }: { school: School; lit: Key | null; s: number; narrow: boolean; still: () => boolean; onKey: (key: Key) => void }) {
  const [dx, dy] = MOVED[school.slug]
  const on = lightsOf(lit)
  const marks = useMemo(() => {
    // the measuring points carry their number, as in her board
    const world = worldOf(school)
    const named = [...(world?.places ?? []).map((p) => ({ name: p.title, at: p.at })), ...(world?.stations ?? [])].filter((p) => /מ\d$/.test(p.name))
    const codeAt = (at: number[]) => named.find((p) => Math.hypot(p.at[0] - at[0] * K, p.at[1] - (at[1] - TOP) * K) < 20)?.name.match(/מ\d$/)?.[0]
    const [gx, gy] = school.gate ?? [0, 0]
    return (OBJECTS[school.slug]?.list ?? [])
      .filter((o) => o.kind === 'measure' || (Math.hypot(o.at[0] - gx, (o.at[1] - gy) / 0.74) * K) / 7.4 <= NEAR)
      .map((o, i) => ({ id: i, kind: o.kind, code: o.kind === 'measure' ? codeAt(o.at) : undefined, at: [dx + o.at[0] * K, dy + (o.at[1] - TOP) * K] as P2, ring: o.shape?.map((q) => [dx + q[0] * K, dy + (q[1] - TOP) * K] as P2) }))
  }, [school, dx, dy])
  const asks = useMemo(() => asksOf(school), [school])
  const busy = !!(on.kinds || on.layers || on.walk || on.routes || on.school)
  /** marks can stand closer than a finger: a press goes to the nearest */
  const press = (e: React.MouseEvent<SVGGElement>) => {
    if (!still()) return
    const m = e.currentTarget.ownerSVGElement!.getScreenCTM()!.inverse()
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m)
    const all = on.walk ? asks.map((a) => ({ key: `walk/${a.id}`, at: a.at })) : marks.map((o) => ({ key: keyOfKind(o.kind), at: o.at }))
    const near = all.map((o) => ({ ...o, gap: Math.hypot(o.at[0] - p.x, o.at[1] - p.y) / s })).sort((a, b) => a.gap - b.gap)[0]
    if (near && near.gap < 24) onKey(near.key)
  }
  const small = narrow ? 0.5 : 0.62
  const shown = on.walk ? [] : marks.map((o) => ({ ...o, hot: !!on.kinds?.includes(o.kind) })).filter((o) => !busy || o.hot || !!on.kinds).sort((a, b) => Number(a.hot) - Number(b.hot))
  return (
    <g className="fy-marks" onClick={press} aria-hidden="true">
      {shown.map((o) => (
        <g key={o.id} className={o.hot ? 'is-hot' : on.kinds ? 'is-faint' : undefined}>
          {o.ring && <polygon points={path(o.ring)} fill={o.hot ? '#FFE84F' : '#F7D9D2'} stroke="#C4473A" strokeWidth={o.hot ? 1.8 : 1} strokeDasharray="4 3" />}
          {(!o.ring || o.hot) && (
            <g transform={`translate(${o.at[0]} ${o.at[1]}) scale(${s})`}>
              <circle r={13} fill="transparent" />
              {o.ring ? null : (
                <g transform={`scale(${o.hot ? (narrow ? 0.72 : 0.9) : small})`}>
                  <circle r={13} fill={o.hot ? '#FFE84F' : PAPER} stroke={o.hot ? INK : '#D9D5CE'} strokeWidth={o.hot ? 1.8 : 0.8} />
                  {o.hot && o.code ? <text fontSize={12} fontWeight={600} textAnchor="middle" dominantBaseline="central" fill={INK}>{o.code}</text> : <AyaSign kind={o.kind} />}
                </g>
              )}
            </g>
          )}
        </g>
      ))}
      {on.walk && asks.map((a) => (
        <g key={a.id} className={a.id === on.ask ? 'is-hot' : undefined} transform={`translate(${a.at[0]} ${a.at[1]}) scale(${s})`}>
          <circle r={a.id === on.ask ? 17 : 13} fill={a.id === on.ask ? '#FFE84F' : PAPER} stroke={INK} strokeWidth={a.id === on.ask ? 2 : 1} />
          {a.kind === 'crossing' ? <Sign kind="crossing" fast={a.fast} /> : <AyaSign kind={a.kind} />}
        </g>
      ))}
    </g>
  )
}

/** the sign of each of her layers in her legend */
export const SIGN_OF: Record<string, number> = { shade: 1, noise65: 2, noise70: 2, 'shelter-range': 3, bike: 4, transit: 5, 'acc-light': 6, 'acc-severe': 7, 'acc-other': 8, 'acc-hours': 9, shelters: 10, lights: 11, cameras: 12, defib: 13, fountains: 14, scooters: 15, bikeshare: 15 }
export const RouteIcon = ({ thin }: { thin?: boolean }) => (
  <svg width="30" height="12" viewBox="0 0 30 12" aria-hidden="true"><line x1="2" x2="28" y1="6" y2="6" stroke={thin ? '#E3B08F' : WALK} strokeWidth={thin ? 2.4 : 5} /></svg>
)
const NoneIcon = () => (
  <svg width="30" height="12" viewBox="0 0 30 12" aria-hidden="true"><line x1="1" x2="29" y1="6" y2="6" stroke={INK} strokeWidth="2.4" strokeDasharray="6 4" /></svg>
)
/** what the lit things on the map are, in her legend's own words */
export function AyaKey({ school, lit }: { school: School; lit: Key | null }) {
  const on = lightsOf(lit)
  const signs = school.strip.cards.find((c) => c.kind === 'legend')?.signs ?? []
  const names = OBJECTS[school.slug].names
  const rows: [string, ReactNode, string][] = [
    ...[...new Set((on.layers ?? []).filter((k) => school.layers.some((l) => l.key === k)).map((k) => SIGN_OF[k]))].sort((a, b) => a - b).map((n): [string, ReactNode, string] => [`s${n}`, <img key={n} src={fileOf(school, `sign-${n}.svg`)} alt="" />, signs.find((x) => x.sign === n)?.label ?? '']),
    ...(on.kinds ?? []).map((k): [string, ReactNode, string] => [k, <AyaIcon key={k} kind={k} />, names[k] ?? '']),
    ...(on.routes ? [['r', <RouteIcon key="r" />, 'מסלול הליכה לשער (עובי = מספר כתובות)'] as [string, ReactNode, string]] : []),
    ...(on.walk ? [['w', <RouteIcon key="w" />, 'הדרך לשער'], ['n', <NoneIcon key="n" />, 'קטע בלי עסק']] as [string, ReactNode, string][] : []),
  ]
  return rows.length ? <ul className="fs-key" aria-hidden="true">{rows.map(([k, sign, label]) => <li key={k}>{sign}{label}</li>)}</ul> : null
}
