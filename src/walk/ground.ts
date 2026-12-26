// The plan's map, back in metres and on the ground: how wide each street is, and where a child walks beside it.
// Metres: x to the east, z to the south, the school's gate area at the middle.
import type { P2, Plan } from '../find/api'

export type Street = { line: P2[]; half: number; name?: string | null }
export const metresIn = (f: Plan['frame']) => (p: P2): P2 => [(p[0] - f.width / 2) / f.unitsPerMetre, (p[1] - f.height / 2) / (f.unitsPerMetre * f.squash)]

export const far = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1])
export function onLine(p: P2, line: P2[]): { d: number; at: P2; dir: P2 } {
  // asked for very often: nothing is made until the nearest piece is known
  let [best, bx, by, dx, dy] = [Infinity, p[0], p[1], 1, 0]
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]
    const [vx, vy] = [line[i][0] - a[0], line[i][1] - a[1]]
    const nn = vx * vx + vy * vy
    if (nn < 0.0001) continue
    let t = ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / nn
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const x = a[0] + vx * t
    const y = a[1] + vy * t
    const d = (p[0] - x) * (p[0] - x) + (p[1] - y) * (p[1] - y)
    if (d < best) (best = d), (bx = x), (by = y), (dx = vx), (dy = vy)
  }
  const n = Math.sqrt(dx * dx + dy * dy)
  return { d: Math.sqrt(best), at: [bx, by], dir: [dx / n, dy / n] }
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

export const smooth = (line: P2[], reach: number): P2[] =>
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


/** what a point stands on */
export const [OTHER, PAVED, ROAD, GARDEN, SCHOOL, HOUSE, LANE, ZEBRA] = [0, 1, 2, 3, 4, 5, 6, 7]
/** The ground as squares of half a metre: what each one is, and how far it is from the edge of the pavement. */
export class Floor {
  static readonly CELL = 0.5
  readonly n: number
  readonly kind: Uint8Array
  private half: number
  constructor(radius: number, shapes: { kind: number; rings: P2[][]; line?: number }[]) {
    this.half = radius
    this.n = Math.ceil((radius * 2) / Floor.CELL)
    this.kind = new Uint8Array(this.n * this.n)
    const c = document.createElement('canvas')
    c.width = c.height = this.n
    const g = c.getContext('2d', { willReadFrequently: true })!
    const k = 1 / Floor.CELL
    const draw = (kind: number) => {
      const d = g.getImageData(0, 0, this.n, this.n).data
      for (let i = 0; i < this.kind.length; i++) if (d[i * 4 + 3] > 127) this.kind[i] = kind
    }
    shapes.forEach((s, i) => {
      if (!i || shapes[i - 1].kind !== s.kind) g.clearRect(0, 0, this.n, this.n)
      g.beginPath()
      for (const r of s.rings) r.forEach((p, j) => (j ? g.lineTo((p[0] + radius) * k, (p[1] + radius) * k) : g.moveTo((p[0] + radius) * k, (p[1] + radius) * k)))
      if (s.line) (g.lineWidth = s.line * k), g.stroke()
      else g.fill('evenodd')
      if (i === shapes.length - 1 || shapes[i + 1].kind !== s.kind) draw(s.kind)
    })
  }
  cell = (p: P2) => {
    const [x, z] = [Math.floor((p[0] + this.half) / Floor.CELL), Math.floor((p[1] + this.half) / Floor.CELL)]
    return x < 0 || z < 0 || x >= this.n || z >= this.n ? -1 : z * this.n + x
  }
  at(p: P2) {
    const i = this.cell(p)
    return i < 0 ? OTHER : this.kind[i]
  }
  middle = (i: number): P2 => [(i % this.n) * Floor.CELL - this.half + Floor.CELL / 2, Math.floor(i / this.n) * Floor.CELL - this.half + Floor.CELL / 2]
  /** the nearest square of one of these kinds */
  nearest(p: P2, kinds: number[], reach: number): P2 | null {
    for (let r = 0; r <= reach; r += 0.5)
      for (let a = 0; a < (r ? 24 : 1); a++) {
        const q: P2 = [p[0] + Math.cos((a / 24) * 6.2832) * r, p[1] + Math.sin((a / 24) * 6.2832) * r]
        if (kinds.includes(this.at(q))) return q
      }
    return null
  }
}

const COST: Record<number, number> = { [OTHER]: 13, [PAVED]: 1, [ROAD]: 24, [GARDEN]: 2.4, [SCHOOL]: 40, [HOUSE]: Infinity, [LANE]: 2.6, [ZEBRA]: 1.1 }
/** what a step on each square costs somebody whose way on the map is `trip`: kept, for one trip is asked about from many doors */
const kept = new WeakMap<Floor, WeakMap<P2[], (i: number) => number>>()
function worth(floor: Floor, trip: P2[]) {
  let own = kept.get(floor)
  if (!own) kept.set(floor, (own = new WeakMap()))
  const had = own.get(trip)
  if (had) return had
  const { n, kind } = floor
  const near = new Float32Array(n * n).fill(99 * 99)
  for (const p of even(trip, 2)) {
    const c = floor.cell(p)
    if (c < 0) continue
    const [cx, cz] = [c % n, Math.floor(c / n)]
    for (let z = Math.max(0, cz - 60); z <= Math.min(n - 1, cz + 60); z++) for (let x = Math.max(0, cx - 60), i = z * n + x; x <= Math.min(n - 1, cx + 60); x++, i++) {
      const d = ((x - cx) * (x - cx) + (z - cz) * (z - cz)) * Floor.CELL * Floor.CELL
      if (d < near[i]) near[i] = d
    }
  }
  const hard = (x: number, z: number) => {
    const k = x < 0 || z < 0 || x >= n || z >= n ? HOUSE : kind[z * n + x]
    return !(k === PAVED || k === LANE || k === ZEBRA || k === GARDEN)
  }
  const worthOf = (i: number) => {
    const k = kind[i]
    let c = COST[k]
    const d = Math.sqrt(near[i])
    // a path through a park or between houses, where the map has one
    if ((k === OTHER || k === GARDEN) && d < 1.6) c = 1.3
    if (k === PAVED || k === GARDEN) {
      const [x, z] = [i % n, Math.floor(i / n)]
      for (let r = 1; r <= 2; r++) c += (+hard(x + r, z) + +hard(x - r, z) + +hard(x, z + r) + +hard(x, z - r)) * (r === 1 ? 0.5 : 0.25)
    }
    return c * (1 + Math.max(0, d - 14) * 0.02)
  }
  own.set(trip, worthOf)
  return worthOf
}

/** The way a child is taught to walk: on the pavement, over the road at a crossing even when it is some way off, straight across only
 *  where there is none within reach, and never through a house or a garden, unless the map's own path runs there. `trip` is the way on the map. */
export function wayThrough(floor: Floor, trip: P2[], start: P2, end: P2): P2[] {
  const n = floor.n
  const room = 80
  const xs = [...trip, start, end]
  const lo = floor.cell([Math.max(-1e9, Math.min(...xs.map((p) => p[0])) - room), 0]) < 0 ? 0 : (floor.cell([Math.min(...xs.map((p) => p[0])) - room, 0]) % n)
  const hiCell = floor.cell([Math.max(...xs.map((p) => p[0])) + room, 0])
  const hi = hiCell < 0 ? n - 1 : hiCell % n
  const topCell = floor.cell([0, Math.min(...xs.map((p) => p[1])) - room])
  const top = topCell < 0 ? 0 : Math.floor(topCell / n)
  const lowCell = floor.cell([0, Math.max(...xs.map((p) => p[1])) + room])
  const low = lowCell < 0 ? n - 1 : Math.floor(lowCell / n)
  const [w, h] = [hi - lo + 1, low - top + 1]
  const all = worth(floor, trip)
  // the squares of the window, reckoned when they are first asked for
  const own = new Float32Array(w * h)
  const price = (i: number) => own[i] || (own[i] = all((Math.floor(i / w) + top) * n + (i % w) + lo))
  const spot = (p: P2) => {
    const c = floor.cell(p)
    return Math.min(h - 1, Math.max(0, Math.floor(c / n) - top)) * w + Math.min(w - 1, Math.max(0, (c % n) - lo))
  }
  const [from, to] = [spot(start), spot(end)]
  own[from] = own[to] = 1
  const cost = new Float32Array(w * h).fill(Infinity)
  const back = new Int32Array(w * h).fill(-1)
  cost[from] = 0
  const [tx, tz] = [to % w, Math.floor(to / w)]
  // a heap of squares, with what each was worth when it was put there
  const heap: number[] = []
  const rank: number[] = []
  const push = (v: number, r: number) => {
    let i = heap.length
    while (i) {
      const p = (i - 1) >> 1
      if (rank[p] <= r) break
      heap[i] = heap[p]
      rank[i] = rank[p]
      i = p
    }
    heap[i] = v
    rank[i] = r
  }
  const pop = () => {
    const t = heap[0]
    const [v, r] = [heap.pop()!, rank.pop()!]
    const m = heap.length
    if (m) {
      let i = 0
      for (let c = 1; c < m; c = 2 * i + 1) {
        if (c + 1 < m && rank[c + 1] < rank[c]) c++
        if (rank[c] >= r) break
        heap[i] = heap[c]
        rank[i] = rank[c]
        i = c
      }
      heap[i] = v
      rank[i] = r
    }
    return t
  }
  push(from, 0)
  const done = new Uint8Array(w * h)
  while (heap.length) {
    const i = pop()
    if (done[i]) continue
    done[i] = 1
    if (i === to) break
    const [x, z] = [i % w, Math.floor(i / w)]
    const pi = price(i)
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dz) || x + dx < 0 || x + dx >= w || z + dz < 0 || z + dz >= h) continue
      const j = i + dz * w + dx
      if (done[j]) continue
      const pj = price(j)
      if (pj === Infinity) continue
      const c = cost[i] + ((pi + pj) / 2) * (dx && dz ? 1.4142 : 1)
      if (c < cost[j]) {
        cost[j] = c
        back[j] = i
        push(j, c + Math.hypot(x + dx - tx, z + dz - tz))
      }
    }
  }
  if (back[to] < 0 && to !== from) return even(trip)
  const cells: number[] = []
  for (let i = to; i >= 0; i = back[i]) cells.push(i)
  cells.reverse()
  // the steps of the squares are pulled straight wherever a straight line costs no more
  const at = (i: number): P2 => floor.middle((Math.floor(i / w) + top) * n + (i % w) + lo)
  const along = (a: number, b: number) => {
    const [x0, z0, x1, z1] = [a % w, Math.floor(a / w), b % w, Math.floor(b / w)]
    const m = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) * 2))
    let sum = 0
    for (let k = 0; k <= m; k++) sum += price(Math.round(z0 + ((z1 - z0) * k) / m) * w + Math.round(x0 + ((x1 - x0) * k) / m))
    return (sum / (m + 1)) * Math.hypot(x1 - x0, z1 - z0)
  }
  const out: P2[] = [at(cells[0])]
  for (let i = 0; i < cells.length - 1; ) {
    let j = i + 1
    for (let k = Math.min(cells.length - 1, i + 90); k > i + 1; k -= 3) if (along(cells[i], cells[k]) <= (cost[cells[k]] - cost[cells[i]]) * 1.04 + 0.2) {
      j = k
      break
    }
    out.push(at(cells[j]))
    i = j
  }
  return smooth(even(out, 1), 2)
}

/** Which way a line heads at `s`, with its corners taken in a bow: whoever walks it turns, and never flips. */
export function heads(line: P2[], s: number, bow = 1.4): P2 {
  const at = (v: number): P2 => {
    const t = Math.min(line.length - 1.001, Math.max(0, v))
    const [i, k] = [Math.floor(t), t % 1]
    return [line[i][0] + (line[i + 1][0] - line[i][0]) * k, line[i][1] + (line[i + 1][1] - line[i][1]) * k]
  }
  const [a, b] = [at(s - bow), at(s + bow)]
  const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [(b[0] - a[0]) / n, (b[1] - a[1]) / n]
}
