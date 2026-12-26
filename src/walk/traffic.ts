// The law of the street: where a road may be crossed, and whose turn it is. The crossings and their lights are the real ones
// (OpenStreetMap, the city's junctions). How long each light lasts is drawn: nobody publishes it.
import type { P2 } from '../find/api'
import { PAVED, ROAD, ZEBRA, even, far, type Floor, type Street } from './ground'

/** one pedestrian crossing: its middle, the way of the road under it, and where the pavement starts on both sides */
export type Crossing = { id: number; at: P2; dir: P2; half: number; ends: [P2, P2]; lit: boolean; street: Street }
/** a stretch of a walk that lies on a road, from `a` to `b` metres along it; `on` is null where no crossing is mapped */
export type Over = { a: number; b: number; on: Crossing | null }

const PHASE = 15 // seconds a direction holds the junction: green, amber, and red all around
const [CARS, AMBER] = [9, 11.4]
export const STRIDE = 1.55 // metres a second, across a road

export class Lights {
  junctions: { at: P2; axis: P2; shift: number }[] = []
  private of = new Map<number, { j: number; group: number }>()
  /** people who stand at a crossing without a light and want to pass, or are on it: cars stop for them */
  claims = new Map<number, number>()
  /** what a light that the project proposes says to the cars */
  ours = new Map<number, 'go' | 'amber' | 'stop'>()

  constructor(signals: P2[], crossings: Crossing[], streets: Street[]) {
    const add = (at: P2, axis: P2) => this.junctions.push({ at, axis, shift: Math.abs(Math.sin(at[0] * 12.9 + at[1] * 78.2) * 4375) % (PHASE * 2) })
    // the city sometimes has several points for one junction
    for (const p of signals) {
      if (this.junctions.some((j) => far(j.at, p) < 24)) continue
      let best: { d: number; dir: P2 } | null = null
      for (const s of streets) for (let i = 1; i < s.line.length; i++) {
        const [a, b] = [s.line[i - 1], s.line[i]]
        const n = far(a, b)
        if (n < 0.1) continue
        const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (n * n)))
        const d = far(p, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) - s.half
        if (!best || d < best.d) best = { d, dir: [(b[0] - a[0]) / n, (b[1] - a[1]) / n] }
      }
      if (best && best.d < 16) add(p, best.dir)
    }
    for (const c of crossings) {
      if (!c.lit) continue
      let j = this.junctions.reduce((b, o, i) => (far(o.at, c.at) < (b < 0 ? 34 : far(this.junctions[b].at, c.at)) ? i : b), -1)
      if (j < 0) add(c.at, c.dir), (j = this.junctions.length - 1)
      this.of.set(c.id, { j, group: this.group(j, c.dir) })
    }
  }
  /** which of a junction's two directions a road belongs to */
  group(j: number, dir: P2) {
    const { axis } = this.junctions[j]
    return Math.abs(dir[0] * axis[0] + dir[1] * axis[1]) > 0.7 ? 0 : 1
  }
  private into(j: number, group: number, clock: number) {
    return (clock + this.junctions[j].shift + group * PHASE) % (PHASE * 2)
  }
  cars(j: number, group: number, clock: number): 'go' | 'amber' | 'stop' {
    const t = this.into(j, group, clock)
    return t < CARS ? 'go' : t < AMBER ? 'amber' : 'stop'
  }
  /** the clock of one junction runs ahead */
  hurry(c: Crossing, by: number) {
    const o = this.of.get(c.id)
    if (o) this.junctions[o.j].shift += by
  }
  /** the little green man: `left` is how long it stays as it is */
  walk(c: Crossing, clock: number): { go: boolean; left: number; part: number } {
    const o = this.of.get(c.id)
    if (!o) return { go: true, left: 0, part: 0 }
    // the cars of this road have their red, and whoever starts now is across before it ends
    const t = this.into(o.j, o.group, clock) - PHASE
    const open = Math.max(3, PHASE - (c.half * 2 + 1.5) / STRIDE)
    if (t >= 0 && t < open) return { go: true, left: open - t, part: 1 - t / open }
    const left = t < 0 ? -t : PHASE * 2 - t
    return { go: false, left, part: left / (PHASE * 2 - open) }
  }
}

/** where a walk goes over a road */
export function overs(path: P2[], floor: Floor, crossings: Crossing[]): Over[] {
  const wet = path.map((p) => floor.at(p) === ROAD || floor.at(p) === ZEBRA)
  const out: Over[] = []
  const by = (p: P2) => crossings.reduce<Crossing | null>((b, c) => (far(c.at, p) < Math.min(b ? far(b.at, p) : Infinity, c.half + 2.2) ? c : b), null)
  // one step of dry ground is a cut corner, unless another crossing begins after it: then it is a corner to stop at
  const same = (p: P2, q: P2) => ((a, b) => !a || !b || a === b)(by(p), by(q))
  for (let i = 0; i < path.length; i++) {
    if (!wet[i]) continue
    let j = i
    while (j < path.length - 1 && (wet[j + 1] || (j + 2 < path.length && wet[j + 2] && same(path[j], path[j + 2])))) j++
    const mid = path[Math.round((i + j) / 2)]
    const on = by(mid)
    // a corner of the kerb that is cut by a step, or a lane where everybody walks on the road, is not a crossing
    // nor is a walk that touches the crossing and stays on its own side of the road
    const side = (p: P2) => far(p, on!.ends[0]) < far(p, on!.ends[1])
    const stays = !!on && i > 0 && side(path[i - 1]) === side(path[Math.min(path.length - 1, j + 1)])
    if (!stays && (on || (j - i >= 2 && j - i < 34))) out.push({ a: Math.max(0, i - 0.6), b: Math.min(path.length - 1, j + 0.6), on })
    i = j
  }
  return out
}
/** the same walk, square over each road: down at the kerb, straight between the lines, and up on the other side */
export function squared(path: P2[], floor: Floor, crossings: Crossing[]): P2[] {
  const all = overs(path, floor, crossings)
  if (!all.length) return path
  const out: P2[] = []
  let from = 0
  for (const o of all) {
    const [i, j] = [Math.max(from, Math.floor(o.a) - 1), Math.min(path.length - 1, Math.ceil(o.b) + 1)]
    out.push(...path.slice(from, i))
    if (o.on) {
      // two crossings that run into each other: over the first, up on the corner between them, and over the second
      const by = (p: P2) => crossings.reduce<Crossing | null>((b, c) => (far(c.at, p) < Math.min(b ? far(b.at, p) : Infinity, c.half + 1) ? c : b), null)
      const [one, two] = [by(path[Math.min(j, i + 3)]), by(path[Math.max(i, j - 3)])]
      if (one && two && one !== two) {
        const ends = (c: Crossing, k: P2) => (far(c.ends[0], k) < far(c.ends[1], k) ? c.ends : [c.ends[1], c.ends[0]])
        const [[p, a], [q, b]] = [ends(one, path[i]), ends(two, path[j])]
        const corner = floor.nearest([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [PAVED], 9)
        if (corner) {
          // a step further in, so that there is ground to stand on
          const mid: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
          const n = far(corner, mid) || 1
          const up: P2 = [corner[0] + ((corner[0] - mid[0]) / n) * 0.9, corner[1] + ((corner[1] - mid[1]) / n) * 0.9]
          // where it is the longer way round, only one of the two was meant
          if (far(p, up) + far(up, q) < (j - i) * 1.35) {
            out.push(p, floor.at(up) === PAVED ? up : corner, q)
            from = j + 1
            continue
          }
        }
      }
      const [p, q] = o.on.ends
      // the walk keeps the side of the crossing it came from, but stays on it
      out.push(...(far(path[i], p) + far(path[j], q) < far(path[i], q) + far(path[j], p) ? [p, q] : [q, p]))
    } else out.push(path[i], path[j])
    from = j + 1
  }
  out.push(...path.slice(from))
  return even(out.filter((p, i) => !i || far(p, out[i - 1]) > 0.05), 1)
}
