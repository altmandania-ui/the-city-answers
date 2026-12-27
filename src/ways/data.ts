// The sidewalks and the pedestrian crossings around a school, for every map of the site.
// The city has no layer of sidewalks and OpenStreetMap has no widths, so they were measured from the city's aerial photo of 2026
// (scripts/ways/README.md says how): from the line of the plots to the kerb, trees and cycle path on the sidewalk included.
// The crossings are OpenStreetMap's and the ones painted on the road in the same photo. A traffic light is OpenStreetMap's word,
// or the city's own list of junctions with lights.
import { useEffect, useState } from 'react'

export type P2 = [number, number]
/** metres from the school's own point: to the east, and to the south */
export type Ways = {
  /** each stretch of sidewalk as its middle line. `level` 0: too covered to be measured */
  walks: { level: Level; line: P2[] }[]
  crossings: Crossing[]
  /** shops that matter to the children of this school, by name */
  shops: { at: P2; title: string; note: string }[]
}
/** a crossing: its middle, and the two kerbs that it joins. `ends` null: only its place is known, not from where to where */
export type Crossing = { at: P2; ends: [P2, P2] | null; lit: boolean }
export type Level = 0 | 1 | 2 | 3
/** the classes of width. The edges of the classes are metres */
export const EDGES = [2, 3.5] as const
const levelOf = (metres: number): Level => (!metres ? 0 : metres < EDGES[0] ? 1 : metres < EDGES[1] ? 2 : 3)

/** as it is saved: tenths of a metre, the north up. A walk is its width and then its points, a crossing its
 *  two ends and whether it has a light */
type Saved = { walks: number[][]; crossings: [number, number, number, number, 0 | 1][]; shops?: { at: P2; title: string; note: string }[] }
const point = (x: number, y: number): P2 => [x / 10, -y / 10]

const held = new Map<string, Promise<Ways | null>>()
/** null: nobody measured around this school */
export function waysOf(id: string): Promise<Ways | null> {
  let w = held.get(id)
  if (!w) {
    w = fetch(`${import.meta.env.BASE_URL}ways/${encodeURIComponent(id)}.json?v=2`)
      .then((r) => (r.ok ? (r.json() as Promise<Saved>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => ({
        walks: d.walks.map(([w, ...xy]) => ({ level: levelOf(w / 10), line: Array.from({ length: xy.length / 2 }, (_, i) => point(xy[2 * i], xy[2 * i + 1])) })),
        crossings: d.crossings.map(([x, y, x2, y2, lit]) => ({ at: point((x + x2) / 2, (y + y2) / 2), ends: [point(x, y), point(x2, y2)] as [P2, P2], lit: lit === 1 })),
        shops: (d.shops ?? []).map((s) => ({ ...s, at: point(...s.at) })),
      }))
      .catch(() => (held.delete(id), null))
    held.set(id, w)
  }
  return w
}
export function useWays(id: string | null): Ways | null {
  const [ways, setWays] = useState<Ways | null>(null)
  useEffect(() => {
    let live = true
    setWays(null)
    if (id) waysOf(id).then((w) => live && setWays(w))
    return () => {
      live = false
    }
  }, [id])
  return ways
}

/** the six schools with a map of their own, by the city's number of the school */
export const SCHOOL_ID: Record<string, string> = {
  'school-arnon': '30015', 'school-kochav-hatzafon': '30031', 'school-shapira': '30262', 'school-bialik': '31401', 'school-nofim': '31468', 'school-dizengoff': '32250',
}
/** from metres to the units of a drawing: x = a·east + c·south + e, y = b·east + d·south + f */
export type Fit = { a: number; b: number; c: number; d: number; e: number; f: number }
export const place = (m: Fit, [x, y]: P2): P2 => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]
/** the plan of any school (src/find): 330 m to each side, 7.4 units a metre, the north flattened to 0.74 */
export const planFit = (width: number, height: number, unitsPerMetre: number, squash: number): Fit => ({ a: unitsPerMetre, b: 0, c: 0, d: unitsPerMetre * squash, e: width / 2, f: height / 2 })
/** Aya's two maps of ארנון, which are turned and not only flattened. Her route map was fitted to the city's plots by the edges of the
 *  street on it (84 points, at most 0.1 m off: scripts/ways/fit_route.py); the map of the gate is the same drawing, enlarged. */
export const ROUTE_FIT: Fit = { a: 7.84566, b: 3.05591, c: -4.01010, d: 5.62801, e: 2375.68, f: 1981.71 }
export const GATE_FIT: Fit = { a: 17.93121, b: 7.36328, c: -9.16510, d: 13.56039, e: 1058.98, f: 1158.81 }
/** David Yellin street as Aya drew it: the middle of the road from end to end, and how far from it her two sidewalks run. Her drawing
 *  has the road a little to the north of where it lies between the plots, so along this street the measured lines are laid on her
 *  own sidewalks; only their place across the street moves, not their length or their width. */
export type Street = { from: P2; to: P2; side: number; reach: [number, number] }
export const GATE_STREET: Street = { from: [-215.2, 591.2], to: [2118.8, 2098.4], side: 92, reach: [-1300, 3300] }
export const ROUTE_STREET: Street = { from: [1818.2, 1746.1], to: [2839.4, 2371.7], side: 39, reach: [-560, 1422] }
export function layOn(street: Street, line: P2[]): P2[] {
  const [dx, dy] = [street.to[0] - street.from[0], street.to[1] - street.from[1]]
  const l = Math.hypot(dx, dy)
  const [ux, uy] = [dx / l, dy / l]
  const along = line.map(([x, y]) => (x - street.from[0]) * ux + (y - street.from[1]) * uy)
  const across = line.map(([x, y]) => (y - street.from[1]) * ux - (x - street.from[0]) * uy)
  const [low, high] = [Math.min(...across), Math.max(...across)]
  const k = street.side / 92
  // a sidewalk of this street: beside its road all along, and between its two ends
  if (low < -115 * k || high > 175 * k || high - low > 60 * k || Math.min(...along) < street.reach[0] || Math.max(...along) > street.reach[1]) return line
  const at = (low + high) / 2 < 35 * k ? -street.side : street.side
  return along.map((t) => [street.from[0] + ux * t - uy * at, street.from[1] + uy * t + ux * at])
}
