// The street cats: on the garden walls, beside the bins and the parked cars, near the walk and not on it. The city lists only
// where cats are fed; where one sits here is drawn, not counted, and the same on every visit.
import * as THREE from 'three'
import type { P2 } from '../find/api'
import { Bones, CROUCH, K, LEAP, LIE, SIT, STAND, WASH, between, copy, gait, shapeOf, type CatShape, type Pose } from './catbody'
import type { Land } from './city'
import { LANE, ROAD, ZEBRA, far, onLine } from './ground'
import { SUN } from './sky'
import { roll } from './stagehand'
import { FLAT } from './flat'

type Kind = 'wall' | 'bin' | 'car' | 'roof' | 'foot'
type Spot = { at: P2; y: number; turn: number; kind: Kind; s: number; /** off the pavement, for one that jumps from its wall */ in: P2 | null }
type Rest = 'sit' | 'lie' | 'wash'
const POSES: Record<Rest, Pose> = { sit: SIT, lie: LIE, wash: WASH }
const COATS = ['ginger', 'greywhite', 'black', 'grey', 'tortie', 'fripouille'] as const
const url = (f: string) => `${import.meta.env.BASE_URL}models/cat/${f}`
const [WALK, TROT] = [0.62, 1.9] // metres a second
const [STEP, LEAPS] = [4.6, 7.4] // the length of a stride, in the cat's own measure
const SEEN = 48 // metres: further off nobody sees a cat
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

/** what stands near the walk, by place: nobody sits in a bush */
class Things {
  private held = new Map<number, [number, number, number, string][]>()
  /** what is full and what is air, a quarter of a metre by a quarter: each number holds one column, a bit for every 10 cm of height */
  private full = new Uint32Array(0)
  private from: P2 = [0, 0]
  private wide = 0
  private key = (x: number, z: number) => Math.floor(x) * 4096 + Math.floor(z)
  constructor(scene: THREE.Scene, moving: THREE.Object3D) {
    // the installations: each a group in its own place
    for (const o of scene.children) if (o instanceof THREE.Group && Math.abs(o.position.x) + Math.abs(o.position.z) > 0.01) this.stands.push([o.position.x, o.position.z])
    const go = (o: THREE.Object3D) => {
      if (o === moving) return
      const m = o as THREE.Mesh
      if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh && Math.abs(o.position.x) + Math.abs(o.position.z) < 0.01 && m.geometry.getAttribute('position')) this.all.push(m)
      o.children.forEach(go)
    }
    go(scene)
  }
  /** everything goes to its place, a little at a time */
  *sort(path: P2[]): Generator<void> {
    const near = new Set<number>()
    for (const [x, z] of path) for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) near.add(this.key(x + i, z + j))
    const [xs, zs] = [path.map((p) => p[0]), path.map((p) => p[1])]
    this.from = [Math.min(...xs) - 9, Math.min(...zs) - 9]
    this.wide = Math.ceil((Math.max(...xs) + 9 - this.from[0]) * 4)
    this.full = new Uint32Array(this.wide * Math.ceil((Math.max(...zs) + 9 - this.from[1]) * 4))
    let done = 0
    const m = new THREE.Matrix4()
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    for (const o of this.all) {
      yield
      const g = o.geometry
      const many = o instanceof THREE.InstancedMesh ? o : null
      if (!g.boundingSphere) g.computeBoundingSphere()
      const ball = g.boundingSphere!
      // one shape in the place where it is drawn: is any of it near the way?
      if ((!many || many.count === 1) && ball.center.lengthSq() > 1 && !path.some((p, i) => i % 3 === 0 && far(p, [ball.center.x, ball.center.z]) < ball.radius + 9)) continue
      const [p, index] = [g.getAttribute('position'), g.index]
      const tris = (index?.count ?? p.count) / 3
      for (let i = 0; i < (many?.count ?? 1); i++) {
        if (++done % 2000 === 0) yield
        m.identity()
        if (many) {
          many.getMatrixAt(i, m)
          const [x, y, z] = [m.elements[12], m.elements[13], m.elements[14]]
          if (many.count > 1) {
            const k = this.key(x, z)
            if (!near.has(k) || y > 6) continue
            ;(this.held.get(k) ?? this.held.set(k, []).get(k)!).push([x, y, z, o.name])
          }
        }
        // of a bush some of the leaves are enough
        const each = many && many.count > 1 ? Math.max(1, Math.floor(tris / 900)) : 1
        for (let t = 0; t < tris; t += each) {
          if (++done % 3000 === 0) yield
          const [u, v, w] = index ? [index.getX(t * 3), index.getX(t * 3 + 1), index.getX(t * 3 + 2)] : [t * 3, t * 3 + 1, t * 3 + 2]
          a.fromBufferAttribute(p, u)
          if (!many && a.y > 6) continue
          b.fromBufferAttribute(p, v)
          c.fromBufferAttribute(p, w)
          if (many) a.applyMatrix4(m), b.applyMatrix4(m), c.applyMatrix4(m)
          if (Math.min(a.y, b.y, c.y) > 3 || Math.max(a.y, b.y, c.y) < 0.16 || !near.has(this.key((a.x + b.x + c.x) / 3, (a.z + b.z + c.z) / 3))) continue
          const n = Math.min(24, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.2))
          for (let j = 0; j <= n; j++) for (let k = 0; k <= n - j; k++) {
            const [f, h] = [j / n, k / n]
            const y = a.y + (b.y - a.y) * f + (c.y - a.y) * h
            const q = this.cell(a.x + (b.x - a.x) * f + (c.x - a.x) * h, a.z + (b.z - a.z) * f + (c.z - a.z) * h)
            if (y > 0.15 && y < 3.1 && q >= 0) this.full[q] |= 1 << Math.floor(y * 10)
          }
        }
      }
    }
  }
  private cell(x: number, z: number) {
    const [i, j] = [Math.floor((x - this.from[0]) * 4), Math.floor((z - this.from[1]) * 4)]
    const k = j * this.wide + i
    return i < 0 || j < 0 || i >= this.wide || k >= this.full.length ? -1 : k
  }
  stands: P2[] = []
  /** all that stands still */
  private all: THREE.Mesh[] = []
  /** is there anything here between two heights? */
  solid(p: P2, low: number, high: number, r = 0) {
    let mask = 0
    for (let y = Math.max(0, Math.floor(low * 10)); y <= Math.min(30, Math.floor(high * 10)); y++) mask |= 1 << y
    for (const [i, j] of r ? [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] : [[0, 0]]) {
      const k = this.cell(p[0] + i, p[1] + j)
      if (k >= 0 && this.full[k] & mask) return true
    }
    return false
  }
  around(p: P2, r: number, low = -1, high = 9) {
    const out: [number, number, number, string][] = []
    const n = Math.ceil(r)
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (const t of this.held.get(this.key(p[0] + i, p[1] + j)) ?? []) if (Math.hypot(t[0] - p[0], t[2] - p[1]) < r && t[1] >= low && t[1] <= high) out.push(t)
    return out
  }
  /** how high the car is at one point, where it is flat enough to lie on. The street does not answer to rays, so its triangles are asked */
  top(p: P2) {
    const [m, back] = [new THREE.Matrix4(), new THREE.Matrix4()]
    const q = new THREE.Vector3()
    let best: { y: number; up: number } | null = null
    for (const o of this.all) {
      if (!(o instanceof THREE.InstancedMesh)) continue
      for (let i = 0; i < o.count; i++) {
        const e = o.instanceMatrix.array
        if (Math.abs(e[i * 16 + 12]) + Math.abs(e[i * 16 + 14]) < 1e-6 || far([e[i * 16 + 12], e[i * 16 + 14]], p) > 3) continue
        o.getMatrixAt(i, m)
        // the cars stand upright: straight down is the same for them
        q.set(p[0], 0, p[1]).applyMatrix4(back.copy(m).invert())
        const [at, index] = [o.geometry.getAttribute('position'), o.geometry.index]
        const size = Math.hypot(m.elements[4], m.elements[5], m.elements[6])
        for (let t = 0; t < (index?.count ?? at.count); t += 3) {
          const [u, v, w] = index ? [index.getX(t), index.getX(t + 1), index.getX(t + 2)] : [t, t + 1, t + 2]
          const [ax, az, bx, bz, cx, cz] = [at.getX(u), at.getZ(u), at.getX(v), at.getZ(v), at.getX(w), at.getZ(w)]
          const all = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
          if (Math.abs(all) < 1e-9) continue
          const f = ((bz - cz) * (q.x - cx) + (cx - bx) * (q.z - cz)) / all
          const g = ((cz - az) * (q.x - cx) + (ax - cx) * (q.z - cz)) / all
          if (f < 0 || g < 0 || f + g > 1) continue
          const [ay, by, cy] = [at.getY(u), at.getY(v), at.getY(w)]
          const y = (ay * f + by * g + cy * (1 - f - g)) * size + m.elements[13]
          if (y > 1.8 || (best && y <= best.y)) continue
          const [nx, nz] = [(by - ay) * (cz - az) - (bz - az) * (cy - ay), (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)]
          best = { y, up: Math.abs(all) / Math.hypot(all, nx, nz) }
        }
      }
    }
    return best && best.up > 0.94 ? best.y : null
  }
  named(names: Set<string>) {
    return [...this.held.values()].flat().filter((t) => names.has(t[3]))
  }
}
const BINS = new Set(['packaging', 'waste', 'glass', 'carton', 'paper', 'textile', 'electronics', 'bins', 'cats', 'bin'])

export class Cats {
  readonly group = new THREE.Group()
  private all: Cat[] = []
  private shared: Shared | null = null
  private gone = false
  private land: Land
  private path: P2[]
  private things: Things
  /** how many there are, and where: for looking at them */
  spots: Spot[] = []
  could: [Kind, number][] = []

  constructor(scene: THREE.Scene, land: Land, path: P2[], fed: P2[], small: boolean, moving: THREE.Object3D) {
    this.land = land
    this.path = path
    this.things = new Things(scene, moving)
    void this.load(fed, small)
  }

  private async load(fed: P2[], small: boolean) {
    try {
      const coming = fetch(url('cat.bin'))
      coming.catch(() => {})
      // the walk goes on meanwhile: only a few thousandths of a second are taken at a time
      const work = this.choose(fed, small ? 7 : 16)
      for (let o = work.next(), t = performance.now(); ; o = work.next()) {
        if (o.done) {
          this.spots = o.value
          break
        }
        if (performance.now() - t < 5) continue
        await new Promise((r) => setTimeout(r, 12))
        if (this.gone) return
        t = performance.now()
      }
      if (!this.spots.length) return
      const file = await coming
      if (!file.ok) return
      const shape = shapeOf(await file.arrayBuffer())
      if (this.gone) return
      this.shared = new Shared(shape, small)
      // some run off when she comes near: only those with somewhere to run to, and never two after each other
      const { spots } = this
      let last = -9
      const shy = spots.map((s, i) => {
        if (s.kind === 'roof' || i - last < 3) return false
        const p = this.path.reduce((b, q) => (far(q, s.at) < far(b, s.at) ? q : b))
        if (far(p, s.at) > 3.1 || !this.refuge(s.at, p, i)) return false
        last = i
        return true
      })
      this.all = spots.map((s, i) => new Cat(this.shared!, s, i, this, shy[i]))
      this.group.add(...this.all.map((c) => c.group))
    } catch {
      /* a street without cats is still a street */
    }
  }

  /** may a cat be here, on the ground? */
  free(p: P2, room = 0.45, road = false) {
    const { land } = this
    const k = land.floor.at(p)
    if ((!road && (k === ROAD || k === LANE)) || k === ZEBRA || land.blocks.at(p, 0.25) >= 0) return false
    if (this.things.stands.some((s) => far(s, p) < 3.3)) return false
    return !this.things.around(p, room, -1, 1.6).length && !this.things.solid(p, 0.2, 0.6, 0.2) && !land.ledges.some((l) => far(l.at, p) < room)
  }

  private *choose(fed: P2[], most: number): Generator<void, Spot[]> {
    const { path, land, things } = this
    yield* things.sort(path)
    let long = 0
    const along = path.map((p, i) => (long += i ? far(p, path[i - 1]) : 0))
    const sOf = (p: P2) => along[path.reduce((b, q, i) => (far(q, p) < far(path[b], p) ? i : b), 0)]
    const off = (p: P2) => onLine(p, path).d
    // she has to see it as she comes: no wall and no bush on the way from her eyes to the cat
    const at = (s: number): P2 => path[Math.max(0, Math.min(path.length - 1, along.findIndex((x) => x >= s)))]
    const open = (p: P2, low: number) => {
      const s = sOf(p)
      return [2, 5, 8].filter((back) => {
        const from = at(Math.max(0, s - back))
        const long = far(from, p)
        for (let t = 0.7; t < long - 0.45; t += 0.35) {
          const q: P2 = [from[0] + ((p[0] - from[0]) * t) / long, from[1] + ((p[1] - from[1]) * t) / long]
          // the height of the look there
          const h = 1.45 + ((low + 0.15 - 1.45) * t) / long
          if (land.blocks.busy(q) || things.solid(q, h, h + 0.05)) return false
          if (things.around(q, 0.45, -1, 0.12).some((o) => o[3] && o[3] !== 'thing')) return false
        }
        return true
      }).length >= 2
    }
    const clear = (p: P2) => !land.crossings.some((c) => far(c.at, p) < c.half + 2.4)
    const found: (Spot & { rank: number })[] = []
    const add = (at: P2, y: number, turn: number, kind: Kind, into: P2 | null, n: number) => void (open(at, y) && found.push({ at, y, turn, kind, s: sOf(at), in: into, rank: roll(n * 1.7 + kind.length) }))

    for (const [i, l] of land.ledges.entries()) {
      yield
      const d = off(l.at)
      if (d < 0.75 || d > 4.6 || l.high < 0.4 || l.high > 1.1 || !clear(l.at)) continue
      if (things.stands.some((s) => far(s, l.at) < 1.6)) continue
      // nothing grows over this piece of the wall
      if (![0, 0.16, -0.16, 0.32, -0.32].some((k) => things.solid([l.at[0] - l.out[1] * k, l.at[1] + l.out[0] * k], l.high + 0.2, l.high + 0.55))) {
        const side = roll(i + 0.4) > 0.5 ? 1 : -1
        const run = Math.atan2(-l.out[1] * side, l.out[0] * side)
        add(l.at, l.high + 0.065, run, 'wall', [-l.out[0], -l.out[1]], i)
      }
      const foot: P2 = [l.at[0] + l.out[0] * 0.42, l.at[1] + l.out[1] * 0.42]
      if (off(foot) > 1 && !things.around(foot, 0.5).length && this.floorOk(foot)) add(foot, 0.02, Math.atan2(l.out[0], l.out[1]) + (roll(i + 0.8) - 0.5) * 1.6, 'foot', null, i + 500)
    }
    const beside = (x: number, z: number, reach: number, kind: Kind, n: number) => {
      for (let k = 0; k < 10; k++) {
        const a = (k * 0.628 + roll(n + 0.3)) * (k % 2 ? 1 : -1)
        const p: P2 = [x + Math.sin(a) * reach, z + Math.cos(a) * reach]
        const d = off(p)
        if (d > 0.95 && d < 6 && clear(p) && this.free(p, 0.36)) {
          const o = onLine(p, path).at
          return void add(p, 0.02, Math.atan2(o[0] - p[0], o[1] - p[1]) + (roll(n + 0.6) - 0.5) * 1.8, kind, null, n)
        }
      }
    }
    for (const [i, t] of things.named(BINS).entries()) {
      yield
      for (const k of [0, 1, 2]) beside(t[0], t[2], (t[3] === 'bins' ? 0.95 : 1.05) + k * 0.35, 'bin', i + 900 + k * 211)
    }
    fed.forEach((p, i) => (beside(p[0], p[1], 0.8, 'bin', i + 1700), beside(p[0], p[1], 1.2, 'bin', i + 1750)))
    // beside a car that really stands there, on the side of the pavement
    for (const [i, m] of land.mid.entries()) {
      yield
      const d = off(m)
      if (d > 7 || d < 1.9 || !things.solid(m, 0.7, 1.7)) continue
      const c = land.stand[i]
      const [l, w] = far(c[1], c[2]) > far(c[0], c[1]) ? [c[1], c[2]] : [c[0], c[1]]
      const n = far(l, w) || 1
      const run: P2 = [(w[0] - l[0]) / n, (w[1] - l[1]) / n]
      const wide = Math.min(far(c[0], c[1]), far(c[1], c[2])) / 2
      for (const side of [1, -1]) {
        const on = (roll(i + side) - 0.5) * n * 0.7
        const p: P2 = [m[0] - run[1] * side * (wide + 0.32) + run[0] * on, m[1] + run[0] * side * (wide + 0.32) + run[1] * on]
        if (off(p) > 0.95 && clear(p) && this.free(p, 0.36)) add(p, 0.02, Math.atan2(run[0], run[1]) + (roll(i + 0.2) > 0.5 ? Math.PI : 0) + (roll(i + 0.9) - 0.5) * 0.5, 'car', null, i + 2500)
      }
    }

    // on the bonnet or the roof of one, where the metal is warm
    for (const [i, m] of land.mid.entries()) {
      yield
      const d = off(m)
      if (d > 6.5 || d < 1.7 || roll(i + 0.61) > 0.6 || !things.solid(m, 0.7, 1.7)) continue
      const c = land.stand[i]
      const [l, w] = far(c[1], c[2]) > far(c[0], c[1]) ? [c[1], c[2]] : [c[0], c[1]]
      const n = far(l, w) || 1
      const run: P2 = [(w[0] - l[0]) / n, (w[1] - l[1]) / n]
      for (const k of [0.33, -0.33, 0.02]) {
        const p: P2 = [m[0] + run[0] * n * k, m[1] + run[1] * n * k]
        if (!open(p, 0.9)) continue
        yield
        const y = things.top(p)
        if (y === null || y < 0.6) continue
        yield
        // level under the whole cat, not only under its middle
        const ends = [0.16, -0.16].map((e) => things.top([p[0] - run[1] * e, p[1] + run[0] * e]))
        if (ends.every((e) => e !== null && Math.abs(e - y) < 0.045)) {
          add(p, Math.min(y, ends[0]!, ends[1]!), Math.atan2(-run[1], run[0]) + (roll(i + 0.2) > 0.5 ? Math.PI : 0), 'roof', null, i + 3500)
          break
        }
      }
    }
    // and where there is nothing of all that, at the foot of a tree or a house
    for (let s = 5; s < long - 6; s += 1.1) for (const side of [1, -1]) {
      yield
      const n = Math.round(s * 3 + side)
      const p0 = at(s)
      const { dir } = onLine(p0, path)
      const by = 1.15 + roll(n) * 3.4
      const p: P2 = [p0[0] - dir[1] * side * by, p0[1] + dir[0] * side * by]
      const by1 = land.blocks.at(p, 0.9) >= 0 || things.around(p, 1.1, -1, 0.3).some((o) => o[3]) || things.solid(p, 0.3, 0.6, 0.75)
      if (by1 && off(p) > 1 && clear(p) && this.free(p, 0.4)) add(p, 0.02, Math.atan2(p0[0] - p[0], p0[1] - p[1]) + (roll(n + 0.6) - 0.5) * 2, 'foot', null, n + 5000)
    }

    // one here, one there: every stretch of the way has its cat, and not twice running in the same kind of place
    const want = Math.min(most, Math.max(5, Math.round(long / 21)))
    this.could = found.map((f) => [f.kind, Math.round(f.s)])
    const out: Spot[] = []
    const order: Kind[] = ['wall', 'roof', 'bin', 'wall', 'car', 'foot', 'wall', 'roof']
    for (let i = 0; i < want; i++) {
      const [a, b] = [6 + ((long - 16) * i) / want, 6 + ((long - 16) * (i + 0.85)) / want]
      const here = found.filter((f) => f.s >= a && f.s <= b && !out.some((o) => far(o.at, f.at) < 5))
      const last = out[out.length - 1]?.kind
      const score = (f: (typeof found)[number]) => (f.kind === order[i % 8] ? 1 : 0) + (f.kind === last ? -0.5 : 0) + ({ wall: 0.4, foot: -0.3, roof: 0.7, bin: 0.6, car: 0.5 }[f.kind]) + f.rank * 0.3 - Math.max(0, off(f.at) - 2.6) * 0.25
      here.sort((p, q) => score(q) - score(p))
      if (here[0]) out.push(here[0])
    }
    // a stretch with no place for one gives its cat to the others
    for (const f of [...found].sort((p, q) => q.rank - p.rank)) if (out.length < want && !out.some((o) => far(o.at, f.at) < 8)) out.push(f)
    // where one is fed there are always more: two or three round the same bins
    for (const f of out.filter((o) => o.kind === 'bin' || o.kind === 'car').slice(0, 5)) {
      const near = found.filter((g) => g.kind !== 'roof' && far(g.at, f.at) < 4.2 && out.every((o) => far(o.at, g.at) > 0.7)).sort((a, b) => b.rank - a.rank)
      for (const g of near.slice(0, 2)) if (out.length < most * 1.6 && out.every((o) => far(o.at, g.at) > 0.7)) out.push(g)
    }
    return out.sort((p, q) => p.s - q.s)
  }
  private floorOk(p: P2) {
    const k = this.land.floor.at(p)
    return k !== ROAD && k !== LANE && k !== ZEBRA && this.land.blocks.at(p, 0.2) < 0
  }

  /** where a cat runs to: away from her, a few metres, with nothing in between */
  refuge(from: P2, her: P2, seed: number): P2 | null {
    const away = Math.atan2(from[0] - her[0], from[1] - her[1])
    let best: { p: P2; v: number } | null = null
    for (let i = 0; i < 26; i++) {
      const a = away + (i % 2 ? 1 : -1) * Math.floor((i + 1) / 2) * 0.18
      for (const long of [7.5, 5.5, 3.8]) {
        const p: P2 = [from[0] + Math.sin(a) * long, from[1] + Math.cos(a) * long]
        const d = onLine(p, this.path).d
        if (d < 1.2 || !this.free(p, 0.4)) continue
        let ok = true
        for (let t = 0.6; t < long && ok; t += 0.45) {
          const q: P2 = [from[0] + Math.sin(a) * t, from[1] + Math.cos(a) * t]
          ok = this.free(q, t < 1 ? 0.2 : 0.3) && far(q, her) > 1.1
        }
        const v = d * 0.4 + long * 0.3 - Math.abs(turnTo(away, a)) * 0.8 + roll(seed + i) * 0.4
        if (ok && (!best || v > best.v)) best = { p, v }
      }
    }
    return best?.p ?? null
  }

  /** a few metres along the way she goes, for one that is only passing */
  stroll(from: P2, seed: number): P2 | null {
    const { dir } = onLine(from, this.path)
    const k = roll(seed) > 0.5 ? 3 : -3
    return this.refuge(from, [from[0] + dir[0] * k, from[1] + dir[1] * k], seed) ?? this.refuge(from, [from[0] - dir[0] * k, from[1] - dir[1] * k], seed)
  }
  tick(dt: number, clock: number, her: P2, eye: THREE.Vector3, calm: boolean) {
    for (const c of this.all) c.tick(dt, clock, her, eye, calm)
  }
  dispose() {
    this.gone = true
    for (const c of this.all) c.bones.skeleton.dispose()
    this.shared?.dispose()
    this.group.removeFromParent()
  }
}

/** what all the cats have in common: one body, a few coats, the fur, the shadow */
class Shared {
  shape: CatShape
  small: boolean
  fur: THREE.BufferGeometry
  eyes = new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0 })
  shade: THREE.ShadowMaterial
  pool: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private coats = new Map<string, { skin: THREE.MeshStandardMaterial; hair: THREE.MeshStandardMaterial }>()
  constructor(shape: CatShape, small: boolean) {
    this.shape = shape
    this.small = small
    this.eyes.map = this.sheet('eye.webp')
    this.fur = furOf(shape.near, 7)
    this.shade = shadeOf()
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d', FLAT)!
    const r = g.createRadialGradient(32, 32, 3, 32, 32, 31)
    r.addColorStop(0, 'rgba(20,18,24,0.62)')
    r.addColorStop(0.55, 'rgba(20,18,24,0.3)')
    r.addColorStop(1, 'rgba(20,18,24,0)')
    g.fillStyle = r
    g.fillRect(0, 0, 64, 64)
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
  }
  private sheet(file: string) {
    const t = new THREE.TextureLoader().load(url(file))
    t.colorSpace = THREE.SRGBColorSpace
    t.flipY = false
    t.anisotropy = 4
    return t
  }
  coat(name: string) {
    let c = this.coats.get(name)
    if (!c) {
      const map = this.sheet(`coat-${name}.webp`)
      this.coats.set(name, (c = { skin: new THREE.MeshStandardMaterial({ map, roughness: 0.82 }), hair: hairOf(map) }))
    }
    return c
  }
  dispose() {
    for (const g of [this.shape.near, this.shape.far, this.shape.eyes, this.fur, this.pool.geometry]) g.dispose()
    for (const c of this.coats.values()) c.skin.map?.dispose(), c.skin.dispose(), c.hair.dispose()
    this.eyes.map?.dispose()
    this.eyes.dispose()
    this.shade.dispose()
    this.pool.material.map?.dispose()
    this.pool.material.dispose()
  }
}
/** the same skin a few times over, each a little further out: hair grows through them */
function furOf(g: THREE.BufferGeometry, n: number) {
  const out = new THREE.BufferGeometry()
  const count = g.getAttribute('position').count
  for (const name of Object.keys(g.attributes)) {
    const a = g.getAttribute(name) as THREE.BufferAttribute
    const all = new (a.array.constructor as Float32ArrayConstructor)(a.array.length * n)
    for (let i = 0; i < n; i++) all.set(a.array as Float32Array, i * a.array.length)
    out.setAttribute(name, new THREE.BufferAttribute(all, a.itemSize, a.normalized))
  }
  out.setAttribute('layer', new THREE.BufferAttribute(Float32Array.from({ length: count * n }, (_, i) => (Math.floor(i / count) + 1) / n), 1))
  const ix = g.index!.array
  const index = new Uint16Array(ix.length * n)
  for (let i = 0; i < n; i++) for (let j = 0; j < ix.length; j++) index[i * ix.length + j] = ix[j] + i * count
  out.setIndex(new THREE.BufferAttribute(index, 1))
  return out
}
function hairOf(map: THREE.Texture) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.9 })
  m.onBeforeCompile = (s) => {
    // short on the face and the feet, longer on the back and the tail; it lies towards the tail
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float layer;\nvarying float vLayer;\nvarying vec2 vHair;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLayer = layer; vHair = uv;
float grown = mix(0.0028, 0.0085, smoothstep(0.235, 0.1, position.z)) * smoothstep(0.02, 0.1, position.y);
transformed += (normalize(objectNormal) * layer + vec3(0.0, -0.35, -0.75) * layer * layer) * grown;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLayer;\nvarying vec2 vHair;\nfloat hair(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace('#include <map_fragment>', `#include <map_fragment>
vec2 cell = vHair * 620.0;
float tall = hair(floor(cell));
float round1 = length(fract(cell) - 0.5);
if (tall < vLayer || round1 > 0.72 * (1.08 - vLayer)) discard;
diffuseColor.rgb *= 0.86 + 0.2 * vLayer;`)
  }
  m.customProgramCacheKey = () => 'cat hair'
  return m
}
/** the sun's shadow of somebody who moves, as the people's own: the body laid flat, only where the sun reaches */
function shadeOf() {
  const m = new THREE.ShadowMaterial({ opacity: 0.42, color: '#2b2a33', depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp })
  m.onBeforeCompile = (s) => {
    s.uniforms.toSun = { value: SUN }
    s.vertexShader = 'uniform vec3 toSun;\n' + s.vertexShader.replace('#include <project_vertex>', `vec4 lain = modelMatrix * vec4(transformed, 1.0);
  float foot = modelMatrix[3].y + 0.012;
  lain.xyz -= toSun * (max(0.0, lain.y - foot) / toSun.y);
  lain.y = foot;
  transformed = (inverse(modelMatrix) * lain).xyz;
  #include <project_vertex>`)
    s.fragmentShader = s.fragmentShader.replace('( 1.0 - getShadowMask() )', 'getShadowMask()')
  }
  return m
}

type State = 'rest' | 'rise' | 'leap' | 'run' | 'settle'
class Cat {
  readonly group = new THREE.Group()
  readonly bones: Bones
  private near: THREE.SkinnedMesh
  private far: THREE.SkinnedMesh
  private fur: THREE.SkinnedMesh
  private eyes: THREE.SkinnedMesh
  private flat: THREE.SkinnedMesh
  private pool: THREE.Mesh
  private home: Spot
  private town: Cats
  private n: number
  private rest: Rest
  /** this one does not wait to be patted */
  private shy: boolean
  private roams: P2 | null = null
  private state: State = 'rest'
  private t = 0
  private pose: Pose
  private from: Pose
  private turn: number
  private look = 0
  private stride = 0
  private goal: P2 | null = null
  private quick = false
  private back = false
  private pause = 0
  private air = { from: new THREE.Vector3(), to: new THREE.Vector3() }
  private size: number

  constructor(shared: Shared, home: Spot, n: number, town: Cats, shy: boolean) {
    this.home = home
    this.town = town
    this.n = n
    this.bones = new Bones(shared.shape)
    const { shape } = shared
    const coat = shared.coat(COATS[n % COATS.length])
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, wide = 1) => {
      const o = new THREE.SkinnedMesh(g, m)
      o.bind(this.bones.skeleton, new THREE.Matrix4())
      o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.15, 0), 0.5 * wide)
      o.raycast = () => {}
      o.receiveShadow = true
      this.group.add(o)
      return o
    }
    this.group.add(...this.bones.bones)
    this.near = mesh(shape.near, coat.skin)
    this.far = mesh(shape.far, coat.skin)
    this.fur = mesh(shared.fur, coat.hair)
    this.eyes = mesh(shape.eyes, shared.eyes)
    this.flat = mesh(shape.far, shared.shade, 2.4)
    this.flat.renderOrder = 2
    this.pool = shared.pool.clone()
    this.pool.raycast = () => {}
    this.pool.renderOrder = 1
    this.group.add(this.pool)
    this.size = 0.98 + roll(n + 0.13) * 0.16
    this.group.scale.setScalar(this.size)
    const r = roll(n * 3.1 + home.s)
    this.rest = home.kind === 'roof' ? (n % 2 ? 'lie' : 'sit') : home.kind === 'wall' ? (n % 3 === 0 ? 'sit' : n % 3 === 1 ? 'lie' : 'wash') : home.kind === 'car' ? (r > 0.4 ? 'lie' : 'sit') : r > 0.6 ? 'wash' : r > 0.25 ? 'sit' : 'lie'
    this.shy = shy
    // now and then one that is on its way, slowly, there and back
    if (!this.shy && home.y < 0.1 && n % 2 === 0) this.roams = town.stroll(home.at, n + 40)
    this.pose = copy(POSES[this.rest])
    this.from = copy(this.pose)
    this.turn = home.turn
    this.settle()
  }
  /** back where it always is */
  private settle() {
    this.state = 'rest'
    this.goal = null
    this.back = false
    this.pause = 5 + roll(this.n + 0.7) * 6
    this.turn = this.home.turn
    this.group.position.set(this.home.at[0], this.home.y, this.home.at[1])
    this.group.rotation.y = this.turn
    this.pose = copy(POSES[this.rest])
    this.bones.set(this.pose)
  }
  private to(state: State) {
    this.state = state
    this.t = 0
    this.from = copy(this.pose)
  }
  private flee(her: P2) {
    this.quick = true
    const { home, group } = this
    if (home.kind === 'wall' && home.in && group.position.y > 0.3) {
      // down to the garden side, if there is ground there
      for (const long of [0.95, 0.75]) {
        const p: P2 = [group.position.x + home.in[0] * long, group.position.z + home.in[1] * long]
        if (this.town.free(p, 0.3)) {
          this.goal = p
          break
        }
      }
      if (!this.goal) return false
    } else this.goal = this.town.refuge([group.position.x, group.position.z], her, this.n)
    if (!this.goal) return false
    this.to('rise')
    return true
  }

  tick(dt: number, clock: number, her: P2, eye: THREE.Vector3, calm: boolean) {
    const g = this.group
    const p = g.position
    const d = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z)
    const toHer = far([p.x, p.z], her)
    g.visible = d < SEEN + eye.y && d > 0.5
    // nobody looks: it goes back to its place for the next time
    if (toHer > SEEN + 6 && far([p.x, p.z], this.home.at) > 0.2) this.settle()
    if (!g.visible) return
    const close = d < 8
    this.near.visible = close
    this.far.visible = !close
    this.eyes.visible = d < 14
    this.fur.visible = d < 4.6
    const ground = p.y < 0.1
    this.flat.visible = d < 26 && ground && this.state !== 'leap'
    this.pool.visible = d < 30 && this.state !== 'leap'
    if (calm) return void (this.stood || ((this.stood = true), this.bones.set(this.pose)))

    this.t += dt
    let look = 0
    const seek = Math.atan2(her[0] - p.x, her[1] - p.z)
    if (this.state === 'rest') {
      const base = POSES[this.rest]
      between(base, base, 0, this.pose)
      const breath = Math.sin(clock * 1.9 + this.n * 2)
      this.pose.loin += breath * 0.7
      // the end of the tail has a life of its own
      const flick = Math.max(0, Math.sin(clock * 0.7 + this.n * 1.7)) ** 6
      for (let i = 3; i < 6; i++) (this.pose.curl[i] += Math.sin(clock * 5.2 + i) * flick * 9 * (i - 2)), (this.pose.tail[i] += flick * 5 * (i - 2))
      if (this.rest === 'wash') {
        // it washes a while, and looks up a while
        const busy = Math.min(1, Math.max(0, Math.sin(clock * 0.33 + this.n) * 4 + 1.6)) * (toHer < 3.4 ? 0.25 : 1)
        this.calmness += (busy - this.calmness) * Math.min(1, dt * 3)
        between(SIT, base, this.calmness, this.pose)
        this.pose.head += Math.sin(clock * 6.4) * 7 * this.calmness
        this.pose.fr.y += Math.sin(clock * 6.4 + 1.2) * 0.12 * this.calmness
      }
      const side = turnTo(this.turn, seek)
      if (toHer < 6.5 && Math.abs(side) < 2.5) look = Math.max(-78, Math.min(78, (side * 180) / Math.PI))
      else look = Math.sin(clock * 0.21 + this.n * 2.3) > 0.55 ? 34 : Math.sin(clock * 0.17 + this.n) < -0.7 ? -40 : 0
      if (this.shy && toHer < 3.3 && eye.y < 4) {
        if (!this.flee(her)) this.shy = false
      } else if (this.roams && toHer < 24 && toHer > 2.4 && (this.pause -= dt) < 0) {
        this.goal = this.back ? this.home.at : this.roams
        this.quick = false
        this.back = !this.back
        this.to('rise')
      }
    } else if (this.state === 'rise') {
      const wall = p.y > 0.3
      const a = Math.min(1, this.t / (this.quick ? 0.32 : 0.9))
      between(this.from, wall ? CROUCH : STAND, a * a * (3 - 2 * a), this.pose)
      const want = Math.atan2(this.goal![0] - p.x, this.goal![1] - p.z)
      this.turn += turnTo(this.turn, want) * Math.min(1, dt * (wall ? 7 : this.quick ? 9 : 3))
      if (a >= 1 && (wall ? this.t > 0.5 : true)) {
        if (wall) {
          this.air.from.copy(p)
          this.air.to.set(this.goal![0], 0.02, this.goal![1])
          this.goal = null
          this.to('leap')
        } else this.to('run')
      }
    } else if (this.state === 'leap') {
      const a = Math.min(1, this.t / 0.42)
      p.lerpVectors(this.air.from, this.air.to, a)
      p.y = this.air.from.y + (this.air.to.y - this.air.from.y) * a * a + Math.sin(a * Math.PI) * 0.12
      if (a < 0.4) between(this.from, LEAP, a / 0.4, this.pose)
      else between(LEAP, CROUCH, (a - 0.4) / 0.6, this.pose)
      if (a >= 1) {
        this.goal = this.town.refuge([p.x, p.z], her, this.n + 9)
        this.to(this.goal ? 'run' : 'settle')
      }
    } else if (this.state === 'run') {
      const [x, z] = [this.goal![0] - p.x, this.goal![1] - p.z]
      const left = Math.hypot(x, z)
      this.turn += turnTo(this.turn, Math.atan2(x, z)) * Math.min(1, dt * (this.quick ? 8 : 3.4))
      const pace = (this.quick ? TROT : WALK) * Math.min(1, 0.25 + this.t * 2.5, 0.3 + left * 1.6)
      const by = Math.min(left, pace * dt)
      p.x += (x / (left || 1)) * by
      p.z += (z / (left || 1)) * by
      const long = this.quick ? LEAPS : STEP
      this.stride += by / (long * K * this.size)
      const step = gait(this.stride, long * Math.min(1, 0.45 + pace / (this.quick ? TROT : WALK) * 0.55), this.quick)
      between(this.from, step, Math.min(1, this.t / 0.25), this.pose)
      if (!this.quick && toHer < 5) look = Math.max(-50, Math.min(50, (turnTo(this.turn, seek) * 180) / Math.PI))
      if (left < 0.06) this.to('settle')
    } else {
      // down again, wherever it is now
      const a = Math.min(1, this.t / 1.1)
      const down = this.rest === 'wash' ? SIT : POSES[this.rest]
      between(this.from, down, a * a * (3 - 2 * a), this.pose)
      if (this.quick) this.turn += turnTo(this.turn, seek) * Math.min(1, dt * 1.2)
      if (a >= 1) {
        this.state = 'rest'
        this.calmness = 0
        this.pause = 7 + roll(this.n + clock) * 9
      }
    }
    this.look += (look - this.look) * Math.min(1, dt * 3.6)
    this.pose.look += this.look * (this.rest === 'wash' && this.state === 'rest' ? 1 - this.calmness : 1)
    g.rotation.y = this.turn
    this.pool.scale.set(0.42, 1, this.rest === 'lie' && this.state === 'rest' ? 0.66 : 0.52)
    this.bones.set(this.pose)
  }
  private calmness = 1
  private stood = false
}
