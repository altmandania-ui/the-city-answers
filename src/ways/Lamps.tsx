// The lamp posts, one by one, for every map of the site. In Tel Aviv they are the city's own list (scripts/ways/lamps.py),
// in another city the ones of its GIS or of OpenStreetMap (src/city). They are many, so they lie on a map only when asked for,
// and once they were asked for they stay on from one map to the next.
import { memo, useEffect, useState, useSyncExternalStore } from 'react'
import { place, type Fit, type P2, type Street, layOn } from './data'

export type Lamps = { posts: P2[]; /** fixed to a wall, with no post */ wall: P2[] }

const KEY = 'map-lamps'
let on = (() => { try { return sessionStorage.getItem(KEY) === '1' } catch { return false } })()
const heard = new Set<() => void>()
export const setLampsOn = (next: boolean) => {
  on = next
  try { sessionStorage.setItem(KEY, next ? '1' : '0') } catch { /* it is remembered until the page closes */ }
  heard.forEach((f) => f())
}
const listen = (f: () => void) => (heard.add(f), () => void heard.delete(f))
/** whether the lamps are on, for all the maps together */
export const useLampsOn = () => useSyncExternalStore(listen, () => on)

const held = new Map<string, Promise<Lamps>>()
function lampsOf(id: string): Promise<Lamps> {
  let l = held.get(id)
  if (!l) {
    const pairs = (xy: number[]): P2[] => Array.from({ length: xy.length / 2 }, (_, i) => [xy[2 * i] / 10, -xy[2 * i + 1] / 10])
    l = fetch(`${import.meta.env.BASE_URL}lamps/${encodeURIComponent(id)}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<{ posts: number[]; wall: number[] }>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => ({ posts: pairs(d.posts), wall: pairs(d.wall) }))
    held.set(id, l)
    l.catch(() => held.delete(id))
  }
  return l
}
/** the lamps around a school of Tel Aviv, fetched when they are first asked for */
export function useLamps(id: string | null, wanted: boolean): Lamps | null {
  const [got, setGot] = useState<{ id: string; lamps: Lamps } | null>(null)
  useEffect(() => {
    if (!id || !wanted) return
    let live = true
    lampsOf(id).then((lamps) => live && setGot({ id, lamps }), () => {})
    return () => void (live = false)
  }, [id, wanted])
  return got && got.id === id ? got.lamps : null
}

const INK = '#2F2C2A'
const LIGHT = '#FFE84F'
/** a lamp as a sign: it stands with its foot at 0,0 */
export const LampSign = ({ wall }: { wall?: boolean }) =>
  wall ? <path d="M0,-4 L4,0 L0,4 L-4,0 Z" fill={LIGHT} stroke={INK} strokeWidth={1.1} /> : (
    <>
      <path d="M0,0 V-8" stroke={INK} strokeWidth={1.5} strokeLinecap="round" />
      <circle cy={-10.5} r={3.3} fill={LIGHT} stroke={INK} strokeWidth={1.1} />
    </>
  )
/** every lamp where it stands, the foot of the post on its place */
export const LampPosts = memo(function LampPosts({ lamps, fit, s, small, street }: { lamps: Lamps; fit: Fit; s: number; small?: boolean; street?: Street }) {
  const k = s * (small ? 0.75 : 1)
  const at = (p: P2) => (street ? layOn(street, [place(fit, p)])[0] : place(fit, p))
  const n = (x: number) => x.toFixed(1)
  const posts = lamps.posts.map(at).sort((a, b) => a[1] - b[1])
  const r = 3.3 * k
  return (
    <g className="wy-lamps" stroke={INK} pointerEvents="none" aria-hidden="true">
      <path d={posts.map(([x, y]) => `M${n(x)},${n(y)}v${n(-8 * k)}`).join('')} strokeWidth={1.5 * k} strokeLinecap="round" />
      <path d={posts.map(([x, y]) => `M${n(x - r)},${n(y - 10.5 * k)}a${n(r)},${n(r)} 0 1 1 ${n(2 * r)},0a${n(r)},${n(r)} 0 1 1 ${n(-2 * r)},0`).join('')} fill={LIGHT} strokeWidth={1.1 * k} />
      <path d={lamps.wall.map(at).map(([x, y]) => `M${n(x)},${n(y - 4 * k)}l${n(4 * k)},${n(4 * k)}l${n(-4 * k)},${n(4 * k)}l${n(-4 * k)},${n(-4 * k)}Z`).join('')} fill={LIGHT} strokeWidth={1.1 * k} strokeLinejoin="round" />
    </g>
  )
})
