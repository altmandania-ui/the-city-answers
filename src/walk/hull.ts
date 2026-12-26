// A bent skin, as a coachbuilder makes one: long lines drawn from the nose round the side to the tail, a smooth sheet stretched
// over them, and shapes cut out of the sheet with a clean edge: windows, lamps, the arches over the wheels.
// Only the right half (z > 0) is drawn; the left is its mirror. A point of the sheet is known by u, along the lines, and v, across them.
import * as THREE from 'three'

export type V3 = [number, number, number]
export type Spot = { u: number; v: number; x: number; y: number; z: number }
/** less than nothing inside the shape */
export type Shape = (p: Spot) => number
/** what a point is made of: its colour, how rough, how much of a metal, whether the car's own paint lies on it, and what it does (see cars.ts) */
export type Stuff = { c: THREE.Color; rough: number; metal: number; paint: number; does: number }
export const stuff = (colour: string, rough: number, metal = 0, paint = 0, does = 0): Stuff => ({ c: new THREE.Color(colour), rough, metal, paint, does })

/** triangles with their own light and matter, gathered into one piece */
export class Pile {
  p: number[] = []
  n: number[] = []
  c: number[] = []
  s: number[] = []
  /** the middle of the wheel a point turns with */
  hub: number[] = []
  turn: [number, number] | null = null
  point(p: V3 | number[], n: V3 | number[], m: Stuff) {
    this.p.push(p[0], p[1], p[2])
    this.n.push(n[0], n[1], n[2])
    this.c.push(m.c.r, m.c.g, m.c.b)
    this.s.push(m.rough, m.metal, m.paint, m.does)
    this.hub.push(this.turn?.[0] ?? 0, this.turn?.[1] ?? 0)
  }
  tri(a: V3, b: V3, c: V3, m: Stuff, n?: V3[]) {
    const f = n ?? Array(3).fill(facing(a, b, c))
    this.point(a, f[0], m), this.point(b, f[1], m), this.point(c, f[2], m)
  }
  quad(a: V3, b: V3, c: V3, d: V3, m: Stuff, n?: V3[]) {
    this.tri(a, b, c, m, n && [n[0], n[1], n[2]])
    this.tri(a, c, d, m, n && [n[0], n[2], n[3]])
  }
  /** `skip` leaves out sides nobody sees: -x +x -y +y -z +z are 0 to 5 */
  box(x: [number, number], y: [number, number], z: [number, number], m: Stuff, skip: number[] = []) {
    const at = (i: number, j: number, k: number): V3 => [x[i], y[j], z[k]]
    const sides: [V3, V3, V3, V3][] = [
      [at(0, 0, 0), at(0, 0, 1), at(0, 1, 1), at(0, 1, 0)], [at(1, 0, 1), at(1, 0, 0), at(1, 1, 0), at(1, 1, 1)],
      [at(0, 0, 0), at(1, 0, 0), at(1, 0, 1), at(0, 0, 1)], [at(0, 1, 1), at(1, 1, 1), at(1, 1, 0), at(0, 1, 0)],
      [at(1, 0, 0), at(0, 0, 0), at(0, 1, 0), at(1, 1, 0)], [at(0, 0, 1), at(1, 0, 1), at(1, 1, 1), at(0, 1, 1)],
    ]
    sides.forEach((q, i) => skip.includes(i) || this.quad(...q, m))
  }
  /** a number plate, from its lower left and round: its colour says where on the plate a point is, `does` 6 that it is one */
  plate(a: V3, b: V3, c: V3, d: V3, [u0, u1]: [number, number] = [0, 1], /** 1 and 2 are the words on the doors of a taxi */ what = 0) {
    const m = stuff('#000000', 0.42, 0, 0, 6)
    const n = facing(a, b, c)
    const of = [[u0, 0], [u1, 0], [u1, 1], [u0, 1]].map(([r, g]) => ({ ...m, c: new THREE.Color().setRGB(r, g, what / 2, THREE.LinearSRGBColorSpace) }))
    const q = [a, b, c, d]
    for (const i of [0, 1, 2, 0, 2, 3]) this.point(q[i], n, of[i])
  }
  /** any shape of three.js */
  put(g: THREE.BufferGeometry, m: Stuff, at?: THREE.Matrix4) {
    if (at) g.applyMatrix4(at)
    const [p, n, idx] = [g.getAttribute('position'), g.getAttribute('normal'), g.index]
    const flip = at && at.determinant() < 0
    const count = idx ? idx.count : p.count
    for (let i = 0; i < count; i += 3) for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
      const j = idx ? idx.getX(i + k) : i + k
      this.point([p.getX(j), p.getY(j), p.getZ(j)], [n.getX(j), n.getY(j), n.getZ(j)], m)
    }
    g.dispose()
  }
  /** something soft with round corners: a cushion, a mirror. Sizes are halves */
  lump(at: V3, size: V3, m: Stuff, o: { square?: number; lean?: number; around?: number; up?: number } = {}) {
    const g = new THREE.SphereGeometry(1, o.around ?? 8, o.up ?? 6)
    const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')]
    const e = o.square ?? 0.5
    const to = (k: number, by: number) => Math.sign(k) * Math.abs(k) ** by
    for (let i = 0; i < p.count; i++) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)]
      const l = Math.max(...v.map(Math.abs))
      const r = v.map((k) => to(k / l, 1) * (1 - e) * l + (k / l) * e * 0.94)
      p.setXYZ(i, r[0] * size[0], r[1] * size[1], r[2] * size[2])
      const t = new THREE.Vector3(to(v[0], 1 + e * 2) / size[0], to(v[1], 1 + e * 2) / size[1], to(v[2], 1 + e * 2) / size[2]).normalize()
      n.setXYZ(i, t.x, t.y, t.z)
    }
    this.put(g, m, new THREE.Matrix4().makeRotationZ(o.lean ?? 0).setPosition(...at))
  }
  /** turned on a wheel around z: each step is a radius, how far out, and what it is made of up to the next one */
  lathe(cx: number, cy: number, steps: [number, number, Stuff?][], sides: number) {
    for (let k = 0; k < steps.length - 1; k++) {
      const [a, b] = [steps[k], steps[k + 1]]
      if (!a[2]) continue
      const slope = (i: number): [number, number] => {
        const [p, q] = [steps[Math.max(0, i)], steps[Math.min(steps.length - 1, i + 1)]]
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
        return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]
      }
      const own = slope(k)
      const soft = (i: number) => {
        const o = slope(i)
        const same = own[0] * o[0] + own[1] * o[1] > 0.55 && i >= 0 && i < steps.length - 1
        const s = same ? [own[0] + o[0], own[1] + o[1]] : own
        const l = Math.hypot(s[0], s[1]) || 1
        return [s[0] / l, s[1] / l]
      }
      const [na, nb] = [soft(k - 1), soft(k + 1)]
      for (let i = 0; i < sides; i++) {
        const [t, w] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2]
        const at = (s: [number, number, Stuff?], g: number): V3 => [cx + Math.cos(g) * s[0], cy + Math.sin(g) * s[0], s[1]]
        const nn = (s: number[], g: number): V3 => [Math.cos(g) * s[0], Math.sin(g) * s[0], s[1]]
        this.quad(at(a, t), at(a, w), at(b, w), at(b, t), a[2], [nn(na, t), nn(na, w), nn(nb, w), nn(nb, t)])
      }
    }
  }
  /** and its other half */
  mirror() {
    const count = this.p.length / 3
    for (let i = 0; i < count; i += 3) for (const j of [i, i + 2, i + 1]) {
      this.p.push(this.p[j * 3], this.p[j * 3 + 1], -this.p[j * 3 + 2])
      this.n.push(this.n[j * 3], this.n[j * 3 + 1], -this.n[j * 3 + 2])
      this.c.push(this.c[j * 3], this.c[j * 3 + 1], this.c[j * 3 + 2])
      this.s.push(this.s[j * 4], this.s[j * 4 + 1], this.s[j * 4 + 2], this.s[j * 4 + 3])
      this.hub.push(this.hub[j * 2], this.hub[j * 2 + 1])
    }
    return this
  }
  get size() {
    return this.p.length / 9
  }
  done() {
    const g = new THREE.BufferGeometry()
    // equal points are kept once
    const seen = new Map<number, number>()
    const count = this.p.length / 3
    const [idx, from]: number[][] = [[], []]
    const all: [number[], number, number][] = [[this.p, 3, 2000], [this.n, 3, 200], [this.c, 3, 2000], [this.s, 4, 500], [this.hub, 2, 0]]
    for (let i = 0; i < count; i++) {
      let h = 7
      for (const [a, w, k] of all) for (let j = 0; j < (k ? w : 0); j++) h = Math.imul(h ^ Math.round(a[i * w + j] * k), 0x01000193) ^ (h >>> 13)
      let j = seen.get(h)
      if (j !== undefined) for (let k = 0; k < 3; k++) if (Math.abs(this.p[from[j] * 3 + k] - this.p[i * 3 + k]) > 0.001 || Math.abs(this.n[from[j] * 3 + k] - this.n[i * 3 + k]) > 0.02 || Math.abs(this.c[from[j] * 3 + k] - this.c[i * 3 + k]) > 0.001) { j = undefined; break }
      if (j === undefined) seen.set(h, (j = from.push(i) - 1))
      idx.push(j)
    }
    const [p, n, c, s, hub] = all.map(([a, w]) => from.flatMap((i) => a.slice(i * w, i * w + w)))
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
    g.setAttribute('shine', new THREE.Float32BufferAttribute(s, 4))
    g.setAttribute('hub', new THREE.Float32BufferAttribute(hub, 2))
    g.setIndex(idx)
    return g
  }
}
const facing = (a: V3, b: V3, c: V3): V3 => {
  const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]]
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const l = Math.hypot(n[0], n[1], n[2]) || 1
  return [n[0] / l, n[1] / l, n[2] / l]
}

/** inside a drawn outline, in metres that are `su` to a step of u and `sv` to a step of v; its corners rounded by `r` */
export function outline(points: [number, number][], su = 1, sv = 1, r = 0, of: (p: Spot) => [number, number] = (p) => [p.u, p.v]): Shape {
  const q = points.map(([a, b]) => [a * su, b * sv])
  return (s) => {
    const o = of(s)
    const [x, y] = [o[0] * su, o[1] * sv]
    let d = Infinity
    let sign = 1
    for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
      const [ex, ey] = [q[j][0] - q[i][0], q[j][1] - q[i][1]]
      const [wx, wy] = [x - q[i][0], y - q[i][1]]
      const k = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)))
      d = Math.min(d, (wx - ex * k) ** 2 + (wy - ey * k) ** 2)
      const [c1, c2, c3] = [y >= q[i][1], y < q[j][1], ex * wy > ey * wx]
      if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) sign = -sign
    }
    return sign * Math.sqrt(d) - r
  }
}

/** what is done with a shape once it is cut: what it is of, and how deep it lies under the skin, and what its edge is of */
export type Cut = { name: string; at: Shape }
export class Hull {
  private net: V3[][]
  private U: number[] = []
  private V: number[] = []
  P: V3[] = []
  N: V3[] = []
  /** three points and the number of the cut it lies in, for each triangle */
  T: [number, number, number, number][] = []
  cuts: string[] = ['skin']
  /** how far the sheet is pressed out (or in) at a place that looks towards n: creases, ledges, the lips of the arches */
  private press: ((x: number, y: number, z: number, n: V3) => number) | null
  /** how far round itself a big triangle looks for a shape that may lie wholly inside it */
  seek = 0.12
  /** the points of the bare net, before anything is cut */
  private first = 0
  readonly us: number
  readonly vs: number
  /** `lines` from the floor up to the ridge; `cols` and `rows`: into how many steps each gap between lines is cut */
  constructor(lines: V3[][], cols: number[], rows: number[], press: ((x: number, y: number, z: number, n: V3) => number) | null = null) {
    this.press = press
    this.us = lines[0].length - 1
    this.vs = lines.length - 1
    // beyond its ends the sheet goes on: past the nose and the tail and over the ridge as the mirror of itself
    const flip = (p: V3): V3 => [p[0], p[1], -p[2]]
    const wide = lines.map((l) => [flip(l[1]), ...l, flip(l[l.length - 2])])
    const first = wide[0].map((p, i): V3 => [2 * p[0] - wide[1][i][0], 2 * p[1] - wide[1][i][1], 2 * p[2] - wide[1][i][2]])
    this.net = [first, ...wide, wide[wide.length - 2].map(flip)]
    const steps = (n: number[]) => [0, ...n.flatMap((k, i) => Array.from({ length: k }, (_, j) => i + (j + 1) / k))] // 0: the next step goes over this line
    const [us, vs] = [steps(cols), steps(rows)]
    for (const v of vs) for (const u of us) this.add(u, v)
    const w = us.length
    this.first = this.P.length
    for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < w - 1; i++) {
      const a = j * w + i
      // the shorter diagonal keeps the bend
      if (far3(this.P[a], this.P[a + w + 1]) < far3(this.P[a + 1], this.P[a + w])) this.T.push([a, a + w + 1, a + 1, 0], [a, a + w, a + w + 1, 0])
      else this.T.push([a, a + w, a + 1, 0], [a + 1, a + w, a + w + 1, 0])
    }
  }
  at(u: number, v: number): { p: V3; n: V3 } {
    const [i, j] = [Math.min(this.us - 1, Math.max(0, Math.floor(u))), Math.min(this.vs - 1, Math.max(0, Math.floor(v)))]
    const base = (t: number) => [((1 - t) * (1 - t) * (1 - t)) / 6, (3 * t * t * t - 6 * t * t + 4) / 6, (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6, (t * t * t) / 6]
    const slope = (t: number) => [-((1 - t) * (1 - t)) / 2, (3 * t * t - 4 * t) / 2, (-3 * t * t + 2 * t + 1) / 2, (t * t) / 2]
    const [bu, du, bv, dv] = [base(u - i), slope(u - i), base(v - j), slope(v - j)]
    const [p, a, b]: V3[] = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const q = this.net[j + r][i + c]
      for (let k = 0; k < 3; k++) (p[k] += q[k] * bu[c] * bv[r]), (a[k] += q[k] * du[c] * bv[r]), (b[k] += q[k] * bu[c] * dv[r])
    }
    const n: V3 = [b[1] * a[2] - b[2] * a[1], b[2] * a[0] - b[0] * a[2], b[0] * a[1] - b[1] * a[0]]
    const l = Math.hypot(...n)
    const m: V3 = l > 1e-9 ? [n[0] / l, n[1] / l, n[2] / l] : [0, 1, 0]
    if (!this.press) return { p, n: m }
    const e = 0.0015
    const d = (x: number, y: number) => this.press!(p[0] + x, p[1] + y, p[2], m)
    const s = d(0, 0)
    // the press knows the length and the height, not the depth
    const [gx, gy] = [(d(e, 0) - d(-e, 0)) / (2 * e), (d(0, e) - d(0, -e)) / (2 * e)]
    const on = gx * m[0] + gy * m[1]
    const t = [m[0] - gx + on * m[0], m[1] - gy + on * m[1], m[2] + on * m[2]]
    const w = Math.hypot(t[0], t[1], t[2])
    return { p: [p[0] + m[0] * s, p[1] + m[1] * s, p[2] + m[2] * s], n: [t[0] / w, t[1] / w, t[2] / w] }
  }
  /** only where it is: a shape asks this of every place it might run through */
  private place(u: number, v: number): Spot {
    const press = this.press
    if (press) this.press = null
    const { p, n } = this.at(u, v)
    this.press = press
    const s = press ? press(p[0], p[1], p[2], n) : 0
    return { u, v, x: p[0] + n[0] * s, y: p[1] + n[1] * s, z: p[2] + n[2] * s }
  }
  private add(u: number, v: number) {
    const o = this.at(u, v)
    this.U.push(u), this.V.push(v), this.P.push(o.p), this.N.push(o.n)
    return this.P.length - 1
  }
  private spot(i: number): Spot {
    const p = this.P[i]
    return { u: this.U[i], v: this.V[i], x: p[0], y: p[1], z: p[2] }
  }
  /** where along the sheet the side is at this x and height */
  find(x: number, y: number, top = 9): [number, number] {
    let [u, v, d] = [0, 0, Infinity]
    for (let i = 0; i < this.first; i++) {
      const p = this.P[i]
      if (this.V[i] > top || this.U[i] < 2 || this.U[i] > this.us - 2) continue
      const e = (p[0] - x) ** 2 + (p[1] - y) ** 2
      if (e < d) (d = e), (u = this.U[i]), (v = this.V[i])
    }
    for (let k = 0; k < 7; k++) {
      const [o, a, b] = [this.place(u, v), this.place(u + 0.01, v), this.place(u, v + 0.01)]
      const [ax, ay, bx, by] = [(a.x - o.x) * 100, (a.y - o.y) * 100, (b.x - o.x) * 100, (b.y - o.y) * 100]
      const det = ax * by - ay * bx
      if (Math.abs(det) < 1e-7) break
      const [ex, ey] = [x - o.x, y - o.y]
      u = Math.min(this.us - 0.01, Math.max(0, u + Math.max(-0.5, Math.min(0.5, (ex * by - ey * bx) / det))))
      v = Math.min(this.vs - 0.01, Math.max(0, v + Math.max(-0.5, Math.min(0.5, (ey * ax - ex * ay) / det))))
    }
    return [u, v]
  }
  /** smaller triangles where an edge will run, so that it is round; then the edge itself */
  cut(cuts: Cut[], fine: number) {
    for (const { name, at } of cuts) {
      let value = this.P.map((_, i) => at(this.spot(i)))
      const know = () => {
        for (let i = value.length; i < this.P.length; i++) value.push(at(this.spot(i)))
      }
      for (let turn = 0; turn < 5; turn++) {
        const split = new Map<number, number>()
        for (const [a, b, c] of this.T) {
          const [x, y, z] = [value[a], value[b], value[c]]
          const long = Math.max(far3(this.P[a], this.P[b]), far3(this.P[b], this.P[c]), far3(this.P[c], this.P[a]))
          if (long < fine || (Math.min(x, y, z) > 0 && Math.min(x, y, z) > long * this.seek) || (Math.max(x, y, z) < 0 && Math.max(x, y, z) < -long * 0.12)) continue
          // where the edge runs straight, big triangles do (on a wide net a small shape would be missed this way)
          const [u, v] = [(this.U[a] + this.U[b] + this.U[c]) / 3, (this.V[a] + this.V[b] + this.V[c]) / 3]
          if (this.press && Math.abs(at(this.place(u, v)) - (x + y + z) / 3) < (fine < 0.1 ? 0.0016 : 0.003)) continue
          for (const [p, q] of [[a, b], [b, c], [c, a]]) if (far3(this.P[p], this.P[q]) > Math.max(fine, long * 0.6)) split.set(key(p, q), -1)
        }
        if (!split.size) break
        this.divide(split, (p, q) => this.add((this.U[p] + this.U[q]) / 2, (this.V[p] + this.V[q]) / 2))
        know()
      }
      // an edge that passes close by a point goes through it
      value = value.map((k) => (Math.abs(k) < fine * 0.04 ? 0 : k))
      const cross = new Map<number, number>()
      for (const [a, b, c] of this.T) for (const [p, q] of [[a, b], [b, c], [c, a]]) if (value[p] * value[q] < 0) cross.set(key(p, q), -1)
      this.divide(cross, (p, q) => {
        let [lo, hi] = value[p] < 0 ? [p, q].map((i) => [this.U[i], this.V[i]]) : [q, p].map((i) => [this.U[i], this.V[i]])
        for (let k = 0; k < 9; k++) {
          const mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2]
          if (at(this.place(mid[0], mid[1])) < 0) lo = mid
          else hi = mid
        }
        return this.add(lo[0], lo[1])
      })
      while (value.length < this.P.length) value.push(0)
      const n = this.cuts.push(name) - 1
      for (const t of this.T) {
        const s = value[t[0]] + value[t[1]] + value[t[2]]
        if (s < 0) t[3] = n
        else if (s === 0) {
          const [u, v] = [(this.U[t[0]] + this.U[t[1]] + this.U[t[2]]) / 3, (this.V[t[0]] + this.V[t[1]] + this.V[t[2]]) / 3]
          if (at(this.place(u, v)) < 0) t[3] = n
        }
      }
    }
    return this
  }
  /** only an edge along a line, so that the light breaks there */
  score(lines: Shape[]) {
    for (const at of lines) {
      const value = this.P.map((_, i) => at(this.spot(i))).map((k) => (Math.abs(k) < 0.003 ? 0 : k))
      const cross = new Map<number, number>()
      for (const [a, b, c] of this.T) for (const [p, q] of [[a, b], [b, c], [c, a]]) if (value[p] * value[q] < 0 && Math.abs(value[p]) < 5 && Math.abs(value[q]) < 5) cross.set(key(p, q), -1)
      this.divide(cross, (p, q) => {
        const k = value[p] / (value[p] - value[q])
        return this.add(this.U[p] + (this.U[q] - this.U[p]) * k, this.V[p] + (this.V[q] - this.V[p]) * k)
      })
    }
  }
  private divide(split: Map<number, number>, make: (p: number, q: number) => number) {
    for (const k of split.keys()) {
      const [p, q] = [Math.floor(k / 1048576), k % 1048576]
      split.set(k, make(p, q))
    }
    const out: [number, number, number, number][] = []
    for (const [a, b, c, n] of this.T) {
      const m = [split.get(key(a, b)), split.get(key(b, c)), split.get(key(c, a))]
      const count = m.filter((k) => k !== undefined).length
      if (!count) out.push([a, b, c, n])
      else if (count === 3) out.push([a, m[0]!, m[2]!, n], [m[0]!, b, m[1]!, n], [m[2]!, m[1]!, c, n], [m[0]!, m[1]!, m[2]!, n])
      else {
        // turned so that the first edge is a cut one and, of two, the last is whole
        let [p, q, r, x, y, z] = [a, b, c, m[0], m[1], m[2]]
        while (x === undefined || (count === 2 && z !== undefined)) [p, q, r, x, y, z] = [q, r, p, y, z, x]
        if (count === 1) out.push([p, x!, r, n], [x!, q, r, n])
        else out.push([x!, q, y!, n], [p, x!, y!, n], [p, y!, r, n])
      }
    }
    this.T = out
  }
  /** a piece of the skin, `deep` under where it was, and the walls down to it. `of` null: a hole, only the walls */
  emit(to: Pile, names: string[], of: Stuff | null, deep = 0, wall: Stuff | null = null, along?: V3) {
    const set = new Set(this.cuts.flatMap((n, i) => (names.includes(n) ? [i] : [])))
    const under = (i: number): V3 => {
      const [p, n] = [this.P[i], along ?? this.N[i]]
      return [p[0] - n[0] * deep, p[1] - n[1] * deep, p[2] - n[2] * deep]
    }
    const edges = new Map<number, [number, number]>()
    for (const [a, b, c, n] of this.T) {
      if (!set.has(n)) continue
      if (of) to.tri(under(a), under(b), under(c), of, [this.N[a], this.N[b], this.N[c]])
      if (wall) for (const [p, q] of [[a, b], [b, c], [c, a]]) {
        const k = key(p, q)
        if (edges.has(k)) edges.delete(k)
        else edges.set(k, [p, q])
      }
    }
    const rim: [V3, V3][] = []
    for (const [p, q] of edges.values()) {
      // where the two halves meet there is no edge
      if (Math.abs(this.P[p][2]) < 1e-4 && Math.abs(this.P[q][2]) < 1e-4) continue
      if (deep) to.quad(this.P[p], this.P[q], under(q), under(p), wall!)
      rim.push([under(p), under(q)])
    }
    return rim
  }
  /** a narrow band laid on the skin along a way given in u and v */
  band(to: Pile, way: [number, number][], wide: number, of: Stuff, lift = 0.0025, step = 0.09, thick = 0, soft = false) {
    if (soft) way = bendy(way)
    const pts: { p: V3; n: V3 }[] = []
    way.forEach(([u, v], i) => {
      if (!i) return void pts.push(this.at(u, v))
      const [a, b] = way[i - 1]
      const n = Math.max(1, Math.ceil(far3(this.at(a, b).p, this.at(u, v).p) / step))
      for (let k = 1; k <= n; k++) pts.push(this.at(a + ((u - a) * k) / n, b + ((v - b) * k) / n))
    })
    const edge = pts.map(({ p, n }, i) => {
      const [a, b] = [pts[Math.max(0, i - 1)].p, pts[Math.min(pts.length - 1, i + 1)].p]
      const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
      const s = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]]
      const l = (Math.hypot(s[0], s[1], s[2]) || 1) / (wide / 2)
      const on = (k: number, up: number): V3 => [p[0] + (s[0] / l) * k + n[0] * up, p[1] + (s[1] / l) * k + n[1] * up, p[2] + (s[2] / l) * k + n[2] * up]
      return { r: on(-1, lift), l: on(1, lift), r0: on(-1, lift - thick), l0: on(1, lift - thick), n }
    })
    for (let i = 1; i < edge.length; i++) {
      const [a, b] = [edge[i - 1], edge[i]]
      to.quad(a.r, b.r, b.l, a.l, of, [a.n, b.n, b.n, a.n])
      if (thick) to.quad(a.r0, b.r0, b.r, a.r, of), to.quad(a.l, b.l, b.l0, a.l0, of)
    }
  }
}
/** a joint goes round its corners, it has none */
export function bendy(way: [number, number][]): [number, number][] {
  if (way.length > 2) for (let turn = 0; turn < 2; turn++) {
    const old = way
    way = [old[0], ...old.slice(0, -1).flatMap((a, i): [number, number][] => {
      const b = old[i + 1]
      const at = (k: number): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]
      return [...(i ? [at(0.2)] : []), ...(i < old.length - 2 ? [at(0.8)] : [])]
    }), old[old.length - 1]]
  }
  return way
}
const key = (p: number, q: number) => (p < q ? p * 1048576 + q : q * 1048576 + p)
const far3 = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
