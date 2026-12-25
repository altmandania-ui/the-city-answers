// The plan's map, back in metres and on the ground: how wide each street is, and where a child walks beside it.
// Metres: x to the east, z to the south, the school's gate area at the middle.
import type { P2, Plan } from '../find/api'

export type Street = { line: P2[]; half: number }
export const metresIn = (f: Plan['frame']) => (p: P2): P2 => [(p[0] - f.width / 2) / f.unitsPerMetre, (p[1] - f.height / 2) / (f.unitsPerMetre * f.squash)]

const sub = (a: P2, b: P2): P2 => [a[0] - b[0], a[1] - b[1]]
export const far = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1])
export function onLine(p: P2, line: P2[]): { d: number; at: P2; dir: P2 } {
  let best = { d: Infinity, at: p, dir: [1, 0] as P2 }
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const v = sub(b, a)
    const n = Math.hypot(v[0], v[1])
    if (n < 0.01) continue
    const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * v[0] + (p[1] - a[1]) * v[1]) / (n * n)))
    const at: P2 = [a[0] + v[0] * t, a[1] + v[1] * t]
    const d = far(p, at)
    if (d < best.d) best = { d, at, dir: [v[0] / n, v[1] / n] }
  }
  return best
}
export function inside(p: P2, ring: P2[]) {
  let on = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = [ring[i], ring[j]]
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) on = !on
  }
  return on
}
export function nearestStreet(p: P2, streets: Street[]) {
  let best: { d: number; at: P2; dir: P2; street: Street } | null = null
  for (const street of streets) {
    const o = onLine(p, street.line)
    if (!best || o.d - street.half < best.d - best.street.half) best = { ...o, street }
  }
  return best
}

/** a wall of a house: its two ends, the way it looks, and how far the edge of the street in front of it is */
export type Wall = { a: P2; b: P2; long: number; out: P2; street: number; house: number }
/** the houses, ready to be asked about many times */
export class Houses {
  rings: P2[][]
  private boxes: [number, number, number, number][]
  private streets: Street[]
  private held = new Map<number, Wall[]>()
  constructor(rings: P2[][], streets: Street[]) {
    this.rings = rings
    this.streets = streets
    this.boxes = rings.map((r) => [Math.min(...r.map((p) => p[0])), Math.min(...r.map((p) => p[1])), Math.max(...r.map((p) => p[0])), Math.max(...r.map((p) => p[1]))])
  }
  /** the house a point is in, or the nearest one within reach */
  at(p: P2, reach = 0): number {
    let [best, d] = [-1, reach]
    for (let i = 0; i < this.rings.length; i++) {
      const [x0, z0, x1, z1] = this.boxes[i]
      if (p[0] < x0 - reach || p[0] > x1 + reach || p[1] < z0 - reach || p[1] > z1 + reach) continue
      if (inside(p, this.rings[i])) return i
      if (!reach) continue
      const o = onLine(p, this.rings[i]).d
      if (o < d) [best, d] = [i, o]
    }
    return best
  }
  busy = (p: P2) => this.at(p) >= 0
  walls(i: number): Wall[] {
    let w = this.held.get(i)
    if (w) return w
    let r = this.rings[i]
    if (far(r[0], r[r.length - 1]) < 0.05) r = r.slice(0, -1)
    const turn = r.reduce((s, p, j) => s + p[0] * r[(j + 1) % r.length][1] - r[(j + 1) % r.length][0] * p[1], 0) > 0 ? 1 : -1
    w = r.flatMap((a, j): Wall[] => {
      const b = r[(j + 1) % r.length]
      const long = far(a, b)
      if (long < 0.8) return []
      const out: P2 = [((b[1] - a[1]) / long) * turn, (-(b[0] - a[0]) / long) * turn]
      const m: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      const s = nearestStreet(m, this.streets)
      const looks = s && s.d > 0.1 ? ((s.at[0] - m[0]) * out[0] + (s.at[1] - m[1]) * out[1]) / s.d : 0
      return [{ a, b, long, out, street: s && looks > 0.6 ? s.d - s.street.half : Infinity, house: i }]
    })
    this.held.set(i, w)
    return w
  }
}

/** no layer says how wide a street is, but the cars parked along it stand at its edge */
export function streetsOf(lines: { line: P2[]; alley: boolean }[], cars: P2[]): Street[] {
  const streets = lines.filter((l) => l.line.length > 1).map((l) => ({ ...l, off: [] as number[] }))
  for (const c of cars) {
    let best: (typeof streets)[number] | null = null
    let d = 8
    for (const s of streets) {
      const o = onLine(c, s.line)
      if (o.d < d) [best, d] = [s, o.d]
    }
    best?.off.push(d)
  }
  return streets.map(({ line, alley, off }) => {
    off.sort((a, b) => a - b)
    return { line, half: off.length < 4 ? (alley ? 1.9 : 3.6) : Math.min(7.5, Math.max(3, off[Math.floor(off.length * 0.85)] + 1.05)) }
  })
}

const smooth = (line: P2[], reach: number): P2[] =>
  line.map((_, i) => {
    const r = Math.min(reach, i, line.length - 1 - i)
    let [x, z] = [0, 0]
    for (let j = i - r; j <= i + r; j++) (x += line[j][0]), (z += line[j][1])
    return [x / (2 * r + 1), z / (2 * r + 1)]
  })
/** a line as points `step` metres apart */
export function even(line: P2[], step = 1): P2[] {
  const out: P2[] = [line[0]]
  let left = step
  for (let i = 1; i < line.length; i++) {
    let a = line[i - 1]
    let n = far(a, line[i])
    while (n >= left) {
      const t = left / n
      a = [a[0] + (line[i][0] - a[0]) * t, a[1] + (line[i][1] - a[1]) * t]
      out.push(a)
      n = far(a, line[i])
      left = step
    }
    left -= n
  }
  if (far(out[out.length - 1], line[line.length - 1]) > step / 3) out.push(line[line.length - 1])
  return out
}

/** the walk drawn on the map often runs along the middle of a street; a child walks on the pavement beside it, and changes
 *  sides as seldom as possible */
/** `zebras`: it changes sides at one of them when there is one near, and always straight across */
export function pavement(line: P2[], streets: Street[], houses: P2[][], zebras: P2[] = []): P2[] {
  const base = smooth(even(line), 2)
  if (base.length < 3) return base
  const blocked = (p: P2) => houses.some((h) => inside(p, h))
  const sides = base.map((p, i) => {
    const a = base[Math.max(0, i - 2)]
    const b = base[Math.min(base.length - 1, i + 2)]
    const n = far(a, b) || 1
    const dir: P2 = [(b[0] - a[0]) / n, (b[1] - a[1]) / n]
    const s = nearestStreet(p, streets)
    if (!s || s.d > s.street.half + 0.6 || Math.abs(s.dir[0] * dir[0] + s.dir[1] * dir[1]) < 0.8) return null
    return [1, -1].map((k) => {
      const out = s.street.half + 1.5
      const at: P2 = [s.at[0] - dir[1] * k * out, s.at[1] + dir[0] * k * out]
      const onRoad = streets.some((o) => o !== s.street && onLine(at, o.line).d < o.half)
      return { at, cost: far(at, p) + (blocked(at) ? 30 : 0) + (onRoad ? 14 : 0) }
    })
  })
  const cost: [number, number][] = []
  const from: [number, number][] = []
  sides.forEach((s, i) => {
    const was = cost[i - 1] ?? [0, 0]
    const cross = zebras.some((z) => far(z, base[i]) < 5) ? 22 : 60
    const step = [0, 1].map((k) => {
      const change = was[1 - k] + cross
      return change < was[k] ? { c: change, f: 1 - k } : { c: was[k], f: k }
    })
    cost.push([step[0].c + (s?.[0].cost ?? 0), step[1].c + (s?.[1].cost ?? 0)])
    from.push([step[0].f, step[1].f])
  })
  let k = cost[cost.length - 1][0] <= cost[cost.length - 1][1] ? 0 : 1
  const out: P2[] = [...base]
  for (let i = base.length - 1; i >= 0; i--) {
    out[i] = sides[i]?.[k].at ?? base[i]
    k = from[i][k]
  }
  // along the pavement it is eased; where it changes sides it goes straight over, by the shortest way
  const parts: P2[][] = [[out[0]]]
  for (let i = 1; i < out.length; i++) far(out[i], out[i - 1]) > 4.5 ? parts.push([out[i]]) : parts[parts.length - 1].push(out[i])
  const line2 = parts.flatMap((p) => (p.length > 6 ? smooth(p, 4) : p))
  const walk = smooth(even(line2), 1)
  // it begins on the pavement by the house, not in the middle of the road
  const wet = (p: P2) => streets.some((s) => onLine(p, s.line).d < s.half)
  const dry = walk.findIndex((p) => !wet(p))
  return dry > 0 && dry < 14 && walk.length - dry > 30 ? walk.slice(dry) : walk
}

/** the walk keeps off the cycle ways that run beside it: it moves to the side further from the road, or to the other one */
export function offLanes(path: P2[], lanes: { line: P2[]; half: number }[], streets: Street[], houses: Houses): P2[] {
  const move = path.map((p, i): P2 => {
    const [a, b] = [path[Math.max(0, i - 2)], path[Math.min(path.length - 1, i + 2)]]
    const n = far(a, b) || 1
    const dir: P2 = [(b[0] - a[0]) / n, (b[1] - a[1]) / n]
    for (const l of lanes) {
      const o = onLine(p, l.line)
      const room = l.half + 0.75
      if (o.d >= room || Math.abs(o.dir[0] * dir[0] + o.dir[1] * dir[1]) < 0.85) continue
      const open = [1, -1].map((k): P2 => [o.at[0] - o.dir[1] * k * room, o.at[1] + o.dir[0] * k * room])
        .filter((q) => !houses.busy(q) && !streets.some((s) => onLine(q, s.line).d < s.half + 0.5))
        .sort((q, r) => (nearestStreet(r, streets)?.d ?? 0) - (nearestStreet(q, streets)?.d ?? 0))[0]
      if (open) return [open[0] - p[0], open[1] - p[1]]
    }
    return [0, 0]
  })
  // eased over a few steps, so that the walk drifts aside and does not jump
  return path.map((p, i) => {
    let [x, z, w] = [0, 0, 0]
    for (let j = -4; j <= 4; j++) {
      const m = move[i + j]
      if (m) (x += m[0]), (z += m[1]), w++
    }
    const q: P2 = [p[0] + x / w, p[1] + z / w]
    return houses.busy(q) ? p : q
  })
}
