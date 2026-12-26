// The owl of the way: one figure that a child learns once and then meets again. It sits large in the resident's window (item 5),
// and small on the walls and posts where the way turns and just past the crossings, one wing held out towards the school.
// It is made as cloisonné is: every feather a cell of enamel in a rim of bronze.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2 } from '../find/api'
import type { Land } from './city'
import { bend } from './fold'
import { GARDEN, OTHER, PAVED, far, onLine } from './ground'
import { matter, roomLight } from './matter'
import type { Over } from './traffic'

type V = THREE.Vector3
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
const mix = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(k, 0, 1))
const some = (n: number) => ((n = Math.sin(n * 91.7 + 3.1) * 4375.85), n - Math.floor(n))

const PAINT = { rose: '#CB6B74', deep: '#9C434C', blush: '#E3A09F', cream: '#F4E8D1', yellow: '#E9BE4A', green: '#4F7F63', moss: '#2F5442', ink: '#1C1714', amber: '#F0A21E', bronze: '#CF9B56', old: '#6E4822' }

// ---- the clay: corners with a colour, that know if they are enamel or bronze
class Clay {
  private p: number[] = []
  private c: number[] = []
  private m: number[] = []
  private ix: number[] = []
  /** a sheet of rows and columns. `out` tells which side is seen */
  sheet(rows: number, cols: number, at: (r: number, c: number) => V, colour: (r: number, c: number) => THREE.Color, metal: boolean, out: (mid: V) => V, probe = 0) {
    const base = this.p.length / 3
    const w = cols + 1
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
      const [q, k] = [at(r, c), colour(r, c)]
      this.p.push(q.x, q.y, q.z)
      this.c.push(k.r, k.g, k.b)
      this.m.push(metal ? 0.75 : 0.25, 0.5)
    }
    const get = (i: number) => v(this.p[(base + i) * 3], this.p[(base + i) * 3 + 1], this.p[(base + i) * 3 + 2])
    // which way round is out, seen at one of its squares
    const [a, b, d] = [get(probe * w), get(probe * w + 1), get((probe + 1) * w)]
    const flip = b.clone().sub(a).cross(d.clone().sub(a)).dot(out(a)) < 0
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const [i, j, k, l] = [r * w + c, r * w + c + 1, (r + 1) * w + c, (r + 1) * w + c + 1].map((n) => base + n)
      this.ix.push(...(flip ? [i, k, j, j, k, l] : [i, j, k, j, l, k]))
    }
  }
  /** a ready body */
  body(g: THREE.BufferGeometry, colour: THREE.Color, metal: boolean) {
    const base = this.p.length / 3
    const p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) this.p.push(p.getX(i), p.getY(i), p.getZ(i)), this.c.push(colour.r, colour.g, colour.b), this.m.push(metal ? 0.75 : 0.25, 0.5)
    for (let i = 0; i < (g.index?.count ?? p.count); i++) this.ix.push(base + (g.index ? g.index.getX(i) : i))
    g.dispose()
  }
  /** One feather: a rim of bronze, and enamel poured inside it. `on` lays it on what it grows from: across, along, up. */
  feather(on: (u: number, w: number, h: number) => V, long: number, wide: number, root: THREE.Color, tip: THREE.Color, o: { n?: number; thick?: number; sharp?: number; vein?: boolean; rim?: number } = {}) {
    const { n = 14, thick = 0.009, sharp = 0, vein = false, rim = 0.0062 } = o
    // from afar a small one is all rim: there the enamel gets the room
    const line = n < 12 ? rim * 0.62 : rim
    const edge = (c: number, k: number): [number, number] => {
      const a = (c / n) * Math.PI * 2
      const y = 0.5 - 0.5 * Math.cos(a)
      const x = Math.sin(a) * (0.62 + 0.38 * y) * (1 - sharp * y * y * y)
      return [(x * wide * k) / 2, long * (0.5 + (y - 0.5) * k)]
    }
    const inner = clamp(1 - (line * 2.4) / Math.min(wide, long), 0.5, 0.97)
    // seen small, two bends of the rim are as good as three
    const plain = n < 12
    const RIM = plain ? [[1, -thick * 1.4], [0.985, thick * 0.95], [inner, thick * 0.6]] : [[1, -thick * 1.4], [1, thick * 0.75], [(1 + inner) / 2, thick], [inner, thick * 0.55]]
    const ring = (of: number[][]) => (r: number, c: number) => {
      const [k, h] = of[r]
      const [x, y] = edge(c % n, k)
      return on(x, y, h)
    }
    const up = () => on(0, long / 2, 1).sub(on(0, long / 2, 0))
    const [bright, dull] = [new THREE.Color(PAINT.bronze), new THREE.Color(PAINT.old)]
    this.sheet(RIM.length - 1, n, ring(RIM), (r) => (r === 0 || r === RIM.length - 1 ? dull : bright), true, up, RIM.length - 2)
    const CELL = plain ? [[inner, thick * 0.45], [0, thick * 1.25]] : [[inner, thick * 0.45], [inner * 0.66, thick * 1.05], [0, thick * 1.25]]
    this.sheet(CELL.length - 1, n, ring(CELL), (r, c) => {
      const y = edge(c % n, CELL[r][0])[1] / long
      // glaze runs to the rim and stands darker there, and pale where it is thin
      return root.clone().lerp(tip, y).multiplyScalar(plain ? [0.8, 1.08][r] : [0.72, 1, 1.06][r])
    }, false, up, 0)
    if (vein) {
      const w = rim * 0.42
      this.sheet(plain ? 3 : 6, 2, (r0, c) => {
        const r = plain ? r0 * 2 : r0
        const y = long * (0.06 + (r / 6) * 0.86)
        return on((c - 1) * w * (1 - r / 8), y, thick * (c === 1 ? 1.75 : 1.1))
      }, () => bright, true, up, 1)
    }
  }
  done() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    const uv = new Float32Array((this.p.length / 3) * 2)
    for (let i = 0; i < uv.length / 2; i++) (uv[i * 2] = (this.p[i * 3] + this.p[i * 3 + 2] * 0.8) * 1.7), (uv[i * 2 + 1] = this.p[i * 3 + 1] * 1.7)
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    g.setAttribute('uv1', new THREE.Float32BufferAttribute(this.m, 2))
    g.setIndex(this.ix)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

// ---- its form: one metre high, standing on y = 0, looking along +z
const LINE: [number, number][] = [[0.03, 0.08], [0.05, 0.16], [0.12, 0.235], [0.24, 0.288], [0.36, 0.288], [0.48, 0.26], [0.58, 0.235], [0.68, 0.2]]
const profile = new THREE.CatmullRomCurve3(LINE.map(([y, r]) => v(r, y, 0)))
const GIRTH = Array.from({ length: 121 }, (_, i) => profile.getPoint(i / 120))
const girth = (y: number) => {
  let i = 1
  while (i < 120 && GIRTH[i].y < y) i++
  const [a, b] = [GIRTH[i - 1], GIRTH[i]]
  return a.x + (b.x - a.x) * clamp((y - a.y) / (b.y - a.y || 1), 0, 1)
}
const trunk = (a: number, y: number, h = 0) => {
  const r = girth(y)
  const slope = (girth(y + 0.01) - girth(y - 0.01)) / 0.02
  const n = v(Math.sin(a), -slope, Math.cos(a) / 0.92).normalize()
  // the breast is carried a little forward
  return v(Math.sin(a) * r, y, Math.cos(a) * r * 0.92 + 0.02 * Math.max(0, Math.cos(a)) * Math.sin(clamp((y - 0.1) / 0.5, 0, 1) * Math.PI)).addScaledVector(n, h)
}
const NECK = v(0, 0.57, 0)
const [HX, HY, HZ, HIGH] = [0.33, 0.262, 0.27, 0.715]
const EARS = [-1, 1].map((s) => v(s * 0.68, 0.72, 0.06).normalize())
const skull = (d: V, h = 0) => {
  const r = 1 / Math.hypot(d.x / HX, d.y / HY, d.z / HZ)
  const ear = EARS.reduce((k, e) => k + 0.05 * Math.exp((d.dot(e) - 1) / 0.02), 0)
  const p = d.clone().multiplyScalar(r + ear)
  const n = v(p.x / HX ** 2, p.y / HY ** 2, p.z / HZ ** 2).normalize()
  return p.addScaledVector(n, h).add(v(0, HIGH, 0))
}
/** the front of the head at x, y */
const faceAt = (x: number, y: number, h = 0) => {
  const z = Math.sqrt(Math.max(0.02, 1 - (x / HX) ** 2 - ((y - HIGH) / HY) ** 2)) * HZ
  const n = v(x / HX ** 2, (y - HIGH) / HY ** 2, z / HZ ** 2).normalize()
  return v(x, y, z).addScaledVector(n, h)
}
const EYE = { x: 0.128, y: 0.715, z: 0.2, r: 0.094 }

/** a leaf of metal in the open, from its root to its tip */
const leaf = (clay: Clay, a: V, b: V, front: V, wide: number, bow: number, root: THREE.Color, tip: THREE.Color, o: Parameters<Clay['feather']>[5] = {}) => {
  const long = a.distanceTo(b)
  const dir = b.clone().sub(a).normalize()
  const n = front.clone().addScaledVector(dir, -front.dot(dir)).normalize()
  const side = dir.clone().cross(n)
  const lay = (s: number) => (u: number, w: number, h: number) => a.clone().addScaledVector(dir, w).addScaledVector(side, u * s).addScaledVector(n, s * h + Math.sin((w / long) * Math.PI) * bow - (u * u * 2.2) / Math.max(wide, 0.02) * 0.4)
  clay.feather(lay(1), long, wide, root, tip, o)
  // its back is seen as well
  clay.feather(lay(-1), long, wide, root, tip, { ...o, vein: false })
}

function bodyOf(n: number) {
  const clay = new Clay()
  clay.sheet(20, 24, (r, c) => trunk((c / 24) * Math.PI * 2, 0.03 + (r / 20) * 0.64, 0), () => new THREE.Color(PAINT.deep).multiplyScalar(0.6), false, (m) => v(m.x, 0, m.z), 8)
  clay.sheet(1, 36, (r, c) => (r ? trunk((c / 36) * Math.PI * 2, 0.03) : v(0, 0.028, 0)), () => new THREE.Color(PAINT.old), true, () => v(0, -1, 0))
  for (let row = -1; row < 8; row++) {
    const y = 0.21 + row * 0.066
    const count = Math.round((Math.PI * 2 * girth(y - 0.04)) / 0.118)
    for (let i = 0; i < count; i++) {
      const a = ((i + (row & 1) * 0.5) / count) * Math.PI * 2
      const turn = Math.atan2(Math.sin(a), Math.cos(a))
      const breast = Math.abs(turn) < 0.95 - row * 0.02 - (row < 0 ? 0.1 : 0)
      const k = 0.94 + some(row * 31 + i) * 0.12
      const [root, tip] = breast ? [mix(PAINT.cream, PAINT.yellow, 0.05), mix(PAINT.cream, PAINT.yellow, row % 2 ? 0.78 : 0.24)] : [mix(PAINT.deep, PAINT.rose, 0.5), mix(PAINT.rose, PAINT.blush, 0.35)]
      const long = 0.128
      const wide = ((Math.PI * 2 * girth(y - 0.05)) / count) * 1.12
      clay.feather((u, w, h) => trunk(a + u / Math.max(0.12, girth(y - w)), Math.max(0.035, y - w), h + 0.004 + 0.017 * (w / long) ** 1.4), long, wide, root.multiplyScalar(k), tip.multiplyScalar(k), { n })
    }
  }
  // a tail of three
  for (const s of [-1, 1, 0]) leaf(clay, v(s * 0.05, 0.25, -0.25), v(s * 0.1, 0.01, -0.33), v(0, 0.2, -1), 0.13, 0.01, mix(PAINT.moss, PAINT.green, 0.3), mix(PAINT.green, PAINT.moss, 0.1), { n, vein: true })
  // feet of bronze: three toes and their claws
  for (const s of [-1, 1]) {
    clay.body(new THREE.SphereGeometry(0.052, 14, 10).scale(1, 0.75, 1).translate(s * 0.1, 0.034, 0.145), new THREE.Color(PAINT.bronze), true)
    for (const t of [-1, 0, 1]) {
      const a = t * 0.42 + s * 0.12
      const toe = new THREE.CapsuleGeometry(0.02, 0.07, 5, 10).rotateX(Math.PI / 2).translate(0, 0.02, 0.05)
      const claw = new THREE.ConeGeometry(0.013, 0.045, 8).rotateX(Math.PI / 2 + 0.5).translate(0, 0.015, 0.112)
      for (const [g, c] of [[toe, PAINT.bronze], [claw, PAINT.old]] as const) clay.body(g.rotateY(a).translate(s * 0.1, 0.002, 0.165), new THREE.Color(c), true)
    }
  }
  return clay.done()
}

function headOf(n: number) {
  const clay = new Clay()
  const dark = new THREE.Color(PAINT.deep).multiplyScalar(0.62)
  clay.sheet(24, 36, (r, c) => {
    const [t, a] = [(r / 24) * Math.PI, (c / 36) * Math.PI * 2]
    return skull(v(Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a)).normalize())
  }, () => dark, false, (m) => m.clone().sub(v(0, HIGH, 0)), 12)
  // from the face backwards, the front ones over those behind
  for (let row = 7; row >= 0; row--) {
    const a = 0.98 + row * 0.262
    const count = Math.max(5, Math.round((Math.sin(a) * Math.PI * 2 * 0.29) / 0.112))
    for (let i = 0; i < count; i++) {
      const b = ((i + (row % 2) * 0.5) / count) * Math.PI * 2
      if (Math.sin(a) * Math.cos(b) < -0.72) continue
      const long = 0.125
      const k = 0.93 + some(row * 17 + i * 3) * 0.13
      const on = (u: number, w: number, h: number) => {
        const [t, f] = [a + w / 0.29, b + u / (0.29 * Math.max(0.3, Math.sin(a + w / 0.29)))]
        return skull(v(Math.sin(t) * Math.sin(f), Math.sin(t) * Math.cos(f), Math.cos(t)), h + 0.003 + 0.013 * (w / long) ** 1.4)
      }
      clay.feather(on, long, ((Math.sin(a + 0.2) * Math.PI * 2 * 0.29) / count) * 1.14, mix(PAINT.deep, PAINT.rose, 0.6).multiplyScalar(k), mix(PAINT.rose, PAINT.blush, 0.4).multiplyScalar(k), { n })
    }
  }
  // the forehead, between the brows
  for (const [y, xs] of [[0.985, [-0.1, 0, 0.1]], [0.93, [-0.05, 0.05]], [0.885, [0]], [0.835, [0]]] as const) for (const x of xs)
    clay.feather((u, w, h) => faceAt(x + u, y - w, h + 0.004 + 0.016 * (w / 0.1)), 0.1, y > 0.9 ? 0.105 : 0.085, mix(PAINT.deep, PAINT.rose, 0.6), mix(PAINT.rose, PAINT.blush, 0.55), { n })
  for (const s of [-1, 1]) {
    // the face: a round of narrow feathers about each eye; the two meet in the middle, as a heart does
    const rays = 22
    for (let i = 0; i < rays; i++) {
      const f = ((i + 0.5) / rays) * Math.PI * 2
      const [cx, cy] = [Math.cos(f), Math.sin(f)]
      const inwards = -cx * s
      const most = Math.min(0.183, inwards > 0.05 ? (EYE.x - 0.004) / inwards : 9)
      const from = 0.09
      if (most - from < 0.03) continue
      const long = most - from
      const on = (u: number, w: number, h: number) => {
        const r = from + w
        const k = u / (from + long * 0.62)
        const q = w / long
        // a shallow dish: it rises to its rim, and falls to the head behind it
        return faceAt(s * EYE.x + (cx * Math.cos(k) - cy * Math.sin(k)) * r, EYE.y + (cy * Math.cos(k) + cx * Math.sin(k)) * r, h + 0.022 + 0.016 * q - 0.012 * q ** 6)
      }
      const warm = 0.12 + 0.2 * some(i * 7)
      clay.feather(on, long, ((Math.PI * 2 * (from + long * 0.62)) / rays) * 1.08, mix(PAINT.blush, PAINT.cream, 0.45), mix(PAINT.cream, PAINT.yellow, warm * 0.4), { n: Math.max(8, n - 2), rim: 0.0045, thick: 0.007 })
    }
    // the ring the eye is set in
    clay.sheet(6, 40, (r, c) => {
      const [f, t] = [(c / 40) * Math.PI * 2, (r / 6) * Math.PI]
      const rr = EYE.r - 0.016 + 0.03 * (1 - Math.cos(t)) * 0.5
      return faceAt(s * EYE.x + Math.cos(f) * rr, EYE.y + Math.sin(f) * rr, 0.012 + Math.sin(t) * 0.028)
    }, () => new THREE.Color(PAINT.bronze), true, () => v(0, 0, 1), 2)
    // the pupil, wide open, and the light in it
    const cap = (dir: V, wide: number, up: number, colour: string) => {
      const q = new THREE.Quaternion().setFromUnitVectors(v(0, 1, 0), dir.clone().normalize())
      clay.body(new THREE.SphereGeometry(EYE.r + up, 26, 8, 0, Math.PI * 2, 0, wide).applyQuaternion(q).translate(s * EYE.x, EYE.y, EYE.z), new THREE.Color(colour), false)
    }
    cap(v(s * 0.03, 0.02, 1), 0.72, 0.0022, PAINT.ink)
    cap(v(s * 0.03 - 0.3, 0.36, 1), 0.17, 0.0035, '#FFFFFF')
    cap(v(s * 0.03 + 0.24, -0.26, 1), 0.075, 0.0035, '#FFF4DC')
    // the brow that runs up into the ear
    for (let i = 4; i >= 0; i--) {
      const t = i / 4
      const a = faceAt(s * (0.028 + t * 0.125), 0.842 + t * 0.03 + 0.02 * Math.sin(t * Math.PI), 0.03)
      const b = a.clone().add(v(s * (0.05 + 0.025 * t), 0.06 + 0.045 * t, -0.012 - 0.02 * t))
      leaf(clay, a, b, v(s * 0.25, 0.25, 1), 0.052, 0.012, mix(PAINT.moss, PAINT.green, 0.5), mix(PAINT.green, '#8DB295', 0.35), { n, sharp: 0.35, rim: 0.006 })
    }
    // the ear: long feathers one behind the other
    const root = skull(EARS[s < 0 ? 0 : 1], -0.05)
    for (const [dx, dy, dz, w, back] of [[0.105, 0.17, -0.05, 0.1, -0.035], [0.05, 0.165, -0.035, 0.09, -0.012], [0.085, 0.15, -0.01, 0.085, 0.022]] as const)
      leaf(clay, root.clone().add(v(0, 0, back)), root.clone().add(v(s * dx, dy, dz + back)), v(-s * 0.1, 0.05, 1), w, 0.012, mix(PAINT.moss, PAINT.green, 0.4), back > 0 ? mix(PAINT.green, '#8DB295', 0.25) : mix(PAINT.moss, PAINT.green, 0.6), { n, sharp: 0.55, vein: back > 0 })
  }
  // the beak, bent like a drop
  const curve = new THREE.CatmullRomCurve3([v(0, 0.705, 0.262), v(0, 0.69, 0.315), v(0, 0.645, 0.342), v(0, 0.6, 0.325), v(0, 0.583, 0.308)])
  clay.sheet(12, 16, (r, c) => {
    const [t, f] = [r / 12, (c / 16) * Math.PI * 2]
    const [q, d] = [curve.getPoint(t), curve.getTangent(t)]
    const up = v(0, -d.z, d.y).normalize()
    const w = 0.043 * Math.sqrt(Math.max(0, 1 - t ** 2.2)) * (0.72 + 0.28 * Math.min(1, t * 6))
    return q.addScaledVector(v(1, 0, 0), Math.cos(f) * w).addScaledVector(up, Math.sin(f) * w * 0.85)
  }, (r) => mix(PAINT.yellow, PAINT.bronze, r / 14), true, (m) => m.clone().sub(v(0, 0.64, 0.29)), 5)
  return clay.done().translate(-NECK.x, -NECK.y, -NECK.z)
}
/** the coloured part of both eyes, which can glow */
function eyesOf() {
  const clay = new Clay()
  for (const s of [-1, 1]) clay.sheet(6, 48, (r, c) => {
    const [t, f] = [0.6 + (r / 6) * 0.95, (c / 48) * Math.PI * 2]
    return v(s * EYE.x + Math.sin(t) * Math.cos(f) * EYE.r, EYE.y + Math.sin(t) * Math.sin(f) * EYE.r, EYE.z + Math.cos(t) * EYE.r)
  }, (r, c) => mix('#FFD65A', PAINT.amber, r / 3).lerp(new THREE.Color('#7A3E08'), clamp((r - 2.6) / 3, 0, 0.8) + (c % 3 === 0 ? 0.13 : 0)), false, () => v(0, 0, 1))
  return clay.done().translate(-NECK.x, -NECK.y, -NECK.z)
}
/** both upper lids: they turn about one axle that runs through the two eyes */
function lidsOf() {
  const clay = new Clay()
  for (const s of [-1, 1]) {
    const at = (up: number, b: number, r: number) => v(s * EYE.x + Math.sin(b) * r, Math.cos(b) * Math.sin(up) * r, Math.cos(b) * Math.cos(up) * r)
    clay.sheet(10, 20, (r, c) => at((r / 10) * 1.9, (c / 10 - 1) * 1.45, EYE.r + 0.0045), (r) => mix(PAINT.rose, PAINT.deep, r / 12), false, (m) => m.clone().sub(v(s * EYE.x, 0, 0)), 4)
    clay.sheet(4, 20, (r, c) => at(-0.03 + (r / 4) * 0.075, (c / 10 - 1) * 1.45, EYE.r + 0.004 + Math.sin((r / 4) * Math.PI) * 0.0055), () => new THREE.Color(PAINT.bronze), true, (m) => m.clone().sub(v(s * EYE.x, 0, 0)), 1)
  }
  return clay.done()
}
/** A wing, hanging from its shoulder: its outer side looks to +x, and it is `SPAN` long */
const SPAN = 0.47
function wingOf(n: number) {
  const clay = new Clay()
  const half = (y: number) => 0.125 * Math.sin(Math.PI * clamp(0.16 + y * 0.78, 0, 1)) ** 0.7
  const plate = (y: number, z: number, h: number) => v(0.05 * Math.sin((clamp(y, 0, SPAN * 1.1) / SPAN) * Math.PI * 0.9) - 1.1 * z * z + h, -y, z)
  for (const s of [1, -1]) clay.sheet(14, 10, (r, c) => {
    const [y, k] = [(r / 14) * SPAN * 0.74, c / 5 - 1]
    return plate(y, k * half(y / SPAN) * 0.92, s * 0.017 * Math.sqrt(Math.max(0, 1 - k * k)))
  }, () => mix(PAINT.moss, PAINT.green, 0.15), false, () => v(s, 0, 0), 6)
  // where two long ones end back to back, they meet
  const lay = (y0: number, z0: number, turn: number, lift: number, side: number, ends = 0) => (u: number, w: number, h: number) =>
    plate(y0 + w * Math.cos(turn) - u * side * Math.sin(turn), z0 + w * Math.sin(turn) + u * side * Math.cos(turn), side * (h + (ends ? lift * (1 - 0.8 * clamp(w / ends, 0, 1)) : lift + 0.012 * w)))
  // one side after the other: first the long ones, the small ones of the shoulder over them
  for (const side of [1, -1]) {
    const m = side > 0 ? n : 8
    for (const [i, turn] of [[0, -0.2], [4, 0.2], [1, -0.1], [3, 0.1], [2, 0]] as const) clay.feather(lay(0.2, (i - 2) * 0.04, turn, 0.013 + (i === 2 ? 0.008 : i % 2 ? 0.004 : 0), side, 0.24), i === 2 ? 0.3 : i % 2 ? 0.275 : 0.24, 0.078, mix(PAINT.moss, PAINT.green, 0.4), mix(PAINT.green, PAINT.moss, 0.25), { n: m, vein: side > 0, sharp: 0.2 })
    for (let i = 0; i < 4; i++) clay.feather(lay(0.12, (i - 1.5) * 0.057, (i - 1.5) * 0.06, 0.03, side), 0.165, 0.07, mix(PAINT.green, '#8DB295', 0.2), mix('#8DB295', PAINT.cream, 0.12), { n: m })
    for (let i = 0; i < 4; i++) clay.feather(lay(0.045, (i - 1.5) * 0.05, (i - 1.5) * 0.05, 0.043, side), 0.13, 0.064, mix(PAINT.yellow, PAINT.amber, 0.25), mix(PAINT.yellow, PAINT.cream, 0.3), { n: m })
    for (let i = 0; i < 3; i++) clay.feather(lay(-0.03, (i - 1) * 0.05, (i - 1) * 0.05, 0.052, side), 0.12, 0.068, mix(PAINT.deep, PAINT.rose, 0.6), mix(PAINT.rose, PAINT.blush, 0.4), { n: m })
  }
  return clay.done()
}

type Cut = { body: THREE.BufferGeometry; head: THREE.BufferGeometry; eyes: THREE.BufferGeometry; lids: THREE.BufferGeometry; wing: THREE.BufferGeometry }
const cuts = new Map<number, Cut>()
/** the same owl every time; a small one needs fewer corners. It is cut a piece at a time */
function* shape(n: number): Generator<void, Cut> {
  let c = cuts.get(n)
  if (c) return c
  const body = bodyOf(n)
  yield
  const head = headOf(n)
  yield
  const wing = wingOf(n)
  yield
  cuts.set(n, (c = { body, head, eyes: eyesOf(), lids: lidsOf(), wing }))
  return c
}
const cut = (n: number) => {
  const g = shape(n)
  for (;;) {
    const s = g.next()
    if (s.done) return s.value
  }
}

/** Enamel and bronze in one matter: a corner's second place on the sheet says which it is. `lamp` is a light of a room, reckoned only for it. */
export function plumage() {
  // green is how rough, blue is how much metal
  const kinds = new THREE.DataTexture(new Uint8Array([0, 92, 0, 255, 0, 84, 250, 255]), 2, 1)
  kinds.channel = 1
  kinds.needsUpdate = true
  const relief = (matter('enamel', '#ffffff') as THREE.MeshStandardMaterial).normalMap
  const lamp = { at: { value: v(0, 0, 0) }, much: { value: 0 } }
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, roughnessMap: kinds, metalnessMap: kinds, normalMap: relief, clearcoat: 0.6, clearcoatRoughness: 0.14, envMap: roomLight(), envMapIntensity: 0.6 })
  m.normalScale.setScalar(0.3)
  const eyes = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05, envMap: roomLight(), envMapIntensity: 0.6, emissive: '#FFA726', emissiveIntensity: 0 })
  for (const x of [m, eyes]) {
    x.onBeforeCompile = (s) => {
      s.uniforms.lampAt = lamp.at
      s.uniforms.lampMuch = lamp.much
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 lampAt; uniform float lampMuch;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
if (lampMuch > 0.001) {
  vec3 to = (viewMatrix * vec4(lampAt, 1.0)).xyz + vViewPosition;
  float far2 = dot(to, to);
  // the room throws some of it back from everywhere
  totalEmissiveRadiance += vColor.rgb * vec3(1.0, 0.72, 0.42) * lampMuch * (max(0.0, dot(normal, normalize(to))) / (0.12 + far2) * 0.55 + 0.2);
}`)
    }
    x.customProgramCacheKey = () => 'owl'
  }
  return { m, eyes, lamp, /** by night the sky no longer shines in it */ sky: (day: number) => ((m.envMapIntensity = 0.06 + 0.54 * day), (eyes.envMapIntensity = 0.1 + 0.5 * day)) }
}
export type Plumage = ReturnType<typeof plumage>

export type Pose = { yaw?: number; pitch?: number; roll?: number; /** 0 open, 1 shut */ shut?: number; /** 0 folded, 1 held out: at its left hand, and at its right */ left?: number; right?: number; puff?: number }
/** the owl, `high` metres to the tips of its ears, on y = 0 and facing +z */
export function owl(skin: Plumage, high: number, fine = 14) {
  const c = cut(fine)
  const group = new THREE.Group()
  group.scale.setScalar(high)
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, on: THREE.Object3D, shade = true) => {
    const o = new THREE.Mesh(g, m)
    o.castShadow = shade
    o.receiveShadow = true
    on.add(o)
    return o
  }
  const body = mesh(c.body, skin.m, group)
  const head = new THREE.Group()
  head.position.copy(NECK)
  group.add(head)
  mesh(c.head, skin.m, head)
  mesh(c.eyes, skin.eyes, head, false)
  const lids = mesh(c.lids, skin.m, head, false)
  lids.position.set(0, EYE.y - NECK.y, EYE.z)
  const wings = [1, -1].map((s) => {
    const side = new THREE.Group()
    side.scale.x = s
    const w = mesh(c.wing, skin.m, side)
    group.add(side)
    return w
  })
  const [hang, held, turn] = [new THREE.Quaternion().setFromEuler(new THREE.Euler(0.1, -0.12, 0.1)), new THREE.Quaternion(), new THREE.Quaternion()]
  /** which way a wing is held out: from the shoulder outwards, up, and forward. Its painted side stays to the front */
  const point = (out: number, up: number, ahead: number) => {
    const [arm, face] = [v(out, up, ahead).normalize(), v(0.25, 0.1, 1)]
    face.addScaledVector(arm, -face.dot(arm)).normalize()
    held.setFromRotationMatrix(new THREE.Matrix4().makeBasis(face, arm.clone().negate(), face.clone().cross(arm.clone().negate())))
  }
  point(1, 0.1, 0.06)
  const pose = ({ yaw = 0, pitch = 0, roll = 0, shut = 0, left = 0, right = 0, puff = 0 }: Pose) => {
    head.rotation.set(pitch, yaw, roll, 'YXZ')
    // turned far to the side the lids stay with it: they are the head's
    lids.rotation.x = -(0.98 - shut * 1.72)
    body.scale.set(1 + puff * 0.5, 1 + puff * 0.25, 1 + puff)
    wings.forEach((w, i) => {
      const k = i ? right : left
      w.quaternion.copy(turn.slerpQuaternions(hang, held, k))
      w.position.set(0.232 + 0.012 * k + puff * 0.1, 0.545 - 0.02 * k, 0.015 + 0.03 * k)
    })
  }
  pose({})
  return { group, pose, point }
}
/** a spring, for what turns and tilts */
export type Spring = { x: number; v: number }
export const pull = (s: Spring, to: number, stiff: number, drag: number, dt: number) => {
  const n = Math.max(1, Math.ceil(dt / 0.012))
  for (let i = 0; i < n; i++) (s.v += ((to - s.x) * stiff - s.v * 2 * drag * Math.sqrt(stiff)) * (dt / n)), (s.x += s.v * (dt / n))
  return s.x
}
/** 0 open, 1 shut: seldom, quick, and now and then twice */
export const blink = (t: number, seed = 0) => {
  const [k, n] = [(t + seed * 3.7) % 4.4, Math.floor((t + seed * 3.7) / 4.4)]
  const one = (a: number) => Math.max(0, 1 - Math.abs((a - 0.09) / 0.09)) ** 0.6
  return Math.max(one(k), n % 3 === 0 ? one(k - 0.26) : 0)
}

// ---- the owls along the way
type Site = { at: P2; high: number; post: boolean; s: number }
/** what the walk knows and the owls must: the stretches on a road, where the way ends, the installations, and whatever else stands on the pavement */
export type Spots = { over: Over[]; end: number; stands: P2[]; things?: P2[] }
const TALL = 0.52

export class Owls {
  readonly group = new THREE.Group()
  /** where they sit, for the small map: the place, how far along the way, and whether a wall or its own post carries it */
  readonly places: { at: P2; s: number; on: 'wall' | 'post'; why: 'turn' | 'crossing' | 'way' }[] = []
  private skin = plumage()
  private all: { o: ReturnType<typeof owl>; at: P2; s: number; face: number; side: 1 | -1; yaw: Spring; pitch: Spring; wing: Spring; aim: number; met: number; near: number; roll: Spring }[] = []
  private own: THREE.BufferGeometry[] = []
  private scene: THREE.Scene | THREE.Object3D

  constructor(scene: THREE.Scene | THREE.Object3D, land: Land, path: P2[], spots: Spots, lazy = false) {
    this.scene = scene
    this.work = this.settle(scene, land, path, spots)
    if (!lazy) for (const _ of this.work) void _
  }
  /** the same in small steps, for a page that must stay awake: `const owls = yield* Owls.build(...)` */
  static *build(scene: THREE.Scene | THREE.Object3D, land: Land, path: P2[], spots: Spots): Generator<void, Owls> {
    const o = new Owls(scene, land, path, spots, true)
    yield* o.work
    return o
  }
  private work: Generator<void, void>
  private *settle(scene: THREE.Object3D, land: Land, path: P2[], spots: Spots): Generator<void, void> {
    for (const _ of shape(9)) void _, yield
    const { floor, blocks, ledges } = land
    const last = path.length - 1
    const p = (s: number): P2 => path[Math.round(clamp(s, 0, last))]
    const dir = (a: number, b: number): P2 => {
      const [q, r] = [p(a), p(b)]
      const n = far(q, r) || 1
      return [(r[0] - q[0]) / n, (r[1] - q[1]) / n]
    }
    const { over } = spots
    const end = Math.min(last, spots.end)
    const onRoad = (s: number, room = 0) => over.some((o) => s > o.a - room * 5 && s < o.b + room)

    // ---- where one asks oneself which way: every real turn, and the far side of every road
    const wants: { s: number; w: number; why: 'turn' | 'crossing' | 'way' }[] = over.filter((o) => o.b < end - 9).map((o) => ({ s: Math.round(o.b) + 1, w: 5, why: 'crossing' }))
    const bends: { s: number; w: number }[] = []
    for (let s = 7; s < end - 9; s++) {
      const [a, b] = [dir(s - 6, s - 1), dir(s + 1, s + 6)]
      const turn = Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]))
      if (turn > 0.6 && !onRoad(s, 1)) bends.push({ s, w: turn })
    }
    for (const b of bends.sort((x, y) => y.w - x.w)) if (!wants.some((x) => Math.abs(x.s - b.s) < 11)) wants.push({ ...b, w: b.w + 1, why: 'turn' })
    wants.sort((a, b) => b.w - a.w)
    // a way with few of them has one now and then where it just goes on
    const fill = () => {
      const held = [0, ...this.places.map((o) => o.s), end].sort((a, b) => a - b)
      let best = { gap: 0, s: 0 }
      for (let i = 1; i < held.length; i++) if (held[i] - held[i - 1] > best.gap) best = { gap: held[i] - held[i - 1], s: Math.round((held[i] + held[i - 1]) / 2) }
      return best
    }

    const things = [...spots.stands.map((q) => ({ q, r: 3.4 })), ...(spots.things ?? []).map((q) => ({ q, r: 0.9 })), ...land.mid.map((q) => ({ q, r: 2.4 }))]
    const rim = Array.from({ length: 8 }, (_, i): P2 => [Math.cos((i / 8) * Math.PI * 2), Math.sin((i / 8) * Math.PI * 2)])
    const stands = (q: P2) => {
      if (floor.at(q) !== PAVED && floor.at(q) !== OTHER && floor.at(q) !== GARDEN) return false
      // half a metre from the road, the bicycles and the houses, on every side
      return rim.every((o) => [0.35, 0.7].every((r) => {
        const k = floor.at([q[0] + o[0] * r, q[1] + o[1] * r])
        return k === PAVED || k === GARDEN || k === OTHER
      })) && rim.some((o) => floor.at([q[0] + o[0] * 0.7, q[1] + o[1] * 0.7]) === PAVED)
    }
    // nor between the way and an installation, where it would hide what one comes to see
    const looks = spots.stands.flatMap((k) => {
      const n = path.reduce((b, q, j) => (far(q, k) < far(path[b], k) ? j : b), 0)
      return far(path[n], k) > 9 ? [] : [-9, -7, -5, -3, -1, 1].map((j) => [p(n + j), k])
    })
    const free = (q: P2) => looks.every((l) => onLine(q, l).d > 0.95) && onLine(q, path.slice(0, end)).d > 0.85 && blocks.at(q, 0.12) < 0 && things.every((t) => far(t.q, q) > t.r)

    yield
    const seen = this.eye(scene, spots.stands)
    yield
    const put = (s0: number, why: 'turn' | 'crossing' | 'way', strict: boolean) => {
      if (this.places.some((o) => Math.abs(o.s - s0) < 16)) return false
      const came = dir(s0 - 6, s0 - 1)
      const sites: (Site & { v: number })[] = []
      const add = (at: P2, high: number, post: boolean, s: number) => {
        if (onRoad(s, 0.6) || !free(at)) return
        const from = why === 'crossing' ? p(s0 - 4) : p(s0 - 6)
        const n = far(at, from)
        if (n < 2.5 || n > 13) return
        // in front of whoever comes, and not off to the side
        const ahead = ((at[0] - from[0]) * came[0] + (at[1] - from[1]) * came[1]) / n
        if (ahead < 0.6) return
        sites.push({ at, high, post, s, v: ahead * 3 - Math.abs(s - s0 - 1.5) * 0.16 + (post ? 0 : 1.8) - Math.max(0, 0.75 - high) - (onLine(at, path).d - 1.2) * 0.5 })
      }
      for (const l of ledges) {
        if (l.high < 0.35 || l.high > 1.35 || Math.abs(l.at[0] - p(s0)[0]) + Math.abs(l.at[1] - p(s0)[1]) > 14) continue
        const s = path.reduce((b, q, j) => (far(q, l.at) < far(path[b], l.at) ? j : b), 0)
        if (s > s0 - 3 && s < s0 + 7) add([l.at[0] + l.out[0] * 0.01, l.at[1] + l.out[1] * 0.01], l.high + 0.06, false, s)
      }
      for (let j = -1; j < 7; j++) for (const k of [1, -1]) for (const w of [1.05, 1.35, 1.7, 2.1, 2.5]) {
        const d = dir(s0 + j - 1, s0 + j + 1)
        const q: P2 = [p(s0 + j)[0] - d[1] * k * w, p(s0 + j)[1] + d[0] * k * w]
        if (stands(q)) add(q, 0.95, true, s0 + j)
      }
      sites.sort((a, b) => b.v - a.v)
      // of many that are one beside the other, one is enough to try
      const tried: Site[] = []
      for (const c of sites) {
        if (tried.length > 15) break
        if (tried.some((t) => t.post === c.post && far(t.at, c.at) < 0.45)) continue
        tried.push(c)
        if (!seen(c, [p(c.s - 8), p(c.s - 6), p(c.s - 3.5)], p(s0), strict)) continue
        this.set(c, path, why, dir)
        // the flowers and the cats that come after it leave it its piece of wall
        for (let i = ledges.length - 1; i >= 0; i--) if (far(ledges[i].at, c.at) < 0.8) ledges.splice(i, 1)
        return true
      }
      return false
    }
    const most = clamp(Math.round(end / 45) + 1, 3, 6)
    for (const w of wants) for (const [j, strict] of w.why === 'crossing' ? ([[0, true], [4, true], [8, true], [0, false], [4, false], [8, false]] as const) : ([[0, true], [3, true], [0, false], [3, false]] as const)) {
      if (this.places.length >= most || put(w.s + j, w.why, strict)) break
      yield
    }
    for (let k = 0; k < 6 && this.places.length < most; k++) {
      const { s, gap } = fill()
      if (gap < 80 && this.places.length > 2) break
      let sat = false
      for (let k = 0; k < 42 && !sat; k++) {
        const i = k % 21
        const j = Math.ceil(i / 2) * (i % 2 ? 4 : -4)
        sat = s + j > 8 && s + j < end - 9 && !onRoad(s + j, 1) && put(s + j, 'way', k < 21)
        yield
      }
      if (!sat) break
    }
    this.places.sort((a, b) => a.s - b.s)
    scene.add(this.group)
  }

  /** Tells of a place whether nothing that is already there covers it, and a child who comes can see it. A ray through the whole city
   * is slow, so the pieces that stand near a place are picked out once, between the height of a kerb and that of a man. */
  private eye(scene: THREE.Object3D, stands: P2[]) {
    scene.updateMatrixWorld()
    const near = new Map<string, Float32Array>()
    const bodies: { g: THREE.BufferGeometry; at: THREE.Matrix4; r: number }[] = []
    // how far a shape reaches from its own middle. Its bounding sphere may be that of a whole street (cells.ts), so it is measured here
    const sizes = new Map<THREE.BufferAttribute, number>()
    const reach = (g: THREE.BufferGeometry) => {
      const q = g.getAttribute('position') as THREE.BufferAttribute
      let r = sizes.get(q)
      if (r === undefined) {
        r = 0
        for (let i = 0; i < q.count; i++) r = Math.max(r, Math.hypot(q.getX(i), q.getY(i), q.getZ(i)))
        sizes.set(q, r)
      }
      return r
    }
    const alive: V[] = []
    const one = new THREE.Matrix4()
    const big: typeof bodies = []
    scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined
      // cats and people move away again, but nobody is set down on top of one
      if (o instanceof THREE.SkinnedMesh) return void alive.push(o.getWorldPosition(v(0, 0, 0)))
      // what is clear hides nothing
      if (!(o instanceof THREE.Mesh) || !m || Array.isArray(m) || m instanceof THREE.ShaderMaterial || m.transparent) return
      const g = o.geometry as THREE.BufferGeometry
      const r = reach(g)
      if (o instanceof THREE.InstancedMesh) for (let i = 0; i < o.count; i++) o.getMatrixAt(i, one), bodies.push({ g, at: one.clone().premultiply(o.matrixWorld), r })
      else (r > 25 ? big : bodies).push({ g, at: o.matrixWorld, r })
    })
    /** all that stands round about x, z, as triangles */
    const about = (x: number, z: number) => {
      const key = `${x} ${z}`
      const had = near.get(key)
      if (had) return had
      const [cx, cz, R] = [x, z, 10]
      const out: number[] = []
      const t = new Float32Array(9)
      for (const { g, at } of [...bodies.filter((b) => Math.hypot(b.at.elements[12] - cx, b.at.elements[14] - cz) < R + b.r * b.at.getMaxScaleOnAxis()), ...big]) {
        const [pos, ix, e] = [g.getAttribute('position') as THREE.BufferAttribute, g.index?.array, at.elements]
        const flat = pos.array
        if ((pos as unknown as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute || !(flat instanceof Float32Array)) continue
        const n = ix ? ix.length : pos.count
        const last = g.drawRange.count === Infinity ? n : Math.min(n, g.drawRange.start + g.drawRange.count)
        for (let i = 0; i + 2 < last; i += 3) {
          // most of the city is told off by its first corner
          for (let k = 0; k < 3; k++) {
            const q = (ix ? ix[i + k] : i + k) * 3
            const [a, b, c] = [flat[q], flat[q + 1], flat[q + 2]]
            t[k * 3] = e[0] * a + e[4] * b + e[8] * c + e[12]
            t[k * 3 + 2] = e[2] * a + e[6] * b + e[10] * c + e[14]
            if (k === 0 && (Math.abs(t[0] - cx) > R + 12 || Math.abs(t[2] - cz) > R + 12)) break
            t[k * 3 + 1] = e[1] * a + e[5] * b + e[9] * c + e[13]
          }
          if (Math.abs(t[0] - cx) > R + 12 || Math.abs(t[2] - cz) > R + 12) continue
          if (Math.max(t[1], t[4], t[7]) < 0.25 || Math.min(t[1], t[4], t[7]) > 2.1) continue
          if (Math.max(t[0], t[3], t[6]) < cx - R || Math.min(t[0], t[3], t[6]) > cx + R || Math.max(t[2], t[5], t[8]) < cz - R || Math.min(t[2], t[5], t[8]) > cz + R) continue
          for (let k = 0; k < 9; k++) out.push(t[k])
        }
      }
      const all = new Float32Array(out)
      near.set(key, all)
      return all
    }
    const hits = (tri: Float32Array, a: V, b: V, spare: number) => {
      const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z]
      const most = 1 - spare / Math.hypot(dx, dy, dz)
      for (let i = 0; i < tri.length; i += 9) {
        const [ux, uy, uz, wx, wy, wz] = [tri[i + 3] - tri[i], tri[i + 4] - tri[i + 1], tri[i + 5] - tri[i + 2], tri[i + 6] - tri[i], tri[i + 7] - tri[i + 1], tri[i + 8] - tri[i + 2]]
        const [px, py, pz] = [dy * wz - dz * wy, dz * wx - dx * wz, dx * wy - dy * wx]
        const det = ux * px + uy * py + uz * pz
        if (Math.abs(det) < 1e-9) continue
        const [sx, sy, sz] = [a.x - tri[i], a.y - tri[i + 1], a.z - tri[i + 2]]
        const u = (sx * px + sy * py + sz * pz) / det
        if (u < 0 || u > 1) continue
        const [qx, qy, qz] = [sy * uz - sz * uy, sz * ux - sx * uz, sx * uy - sy * ux]
        const w = (dx * qx + dy * qy + dz * qz) / det
        if (w < 0 || u + w > 1) continue
        const f = (wx * qx + wy * qy + wz * qz) / det
        if (f > 0 && f < most) return true
      }
      return false
    }
    return (c: Site, from: P2[], round: P2, strict: boolean) => {
      const [x, z] = c.at
      if (alive.some((a) => Math.hypot(a.x - x, a.z - z) < 0.75)) return false
      const tri = about(...round)
      const mid = c.high + TALL * 0.55
      // from above, down to what carries it: no branch, no bar and no hedge in the place of its body
      const g = 0.11
      for (const [i, j] of [[0, 0], [g, 0], [-g, 0], [0, g], [0, -g]]) if (hits(tri, v(x + i, c.high + TALL + 0.12, z + j), v(x + i, c.high + 0.03, z + j), 0)) return false
      // a bush is so thin that a ray may slip through it: no leaf of it either
      for (let i = 0; i < tri.length; i += 3) if (Math.abs(tri[i] - x) < 0.15 && Math.abs(tri[i + 2] - z) < 0.15 && tri[i + 1] > c.high + 0.04 && tri[i + 1] < c.high + TALL + 0.05) return false
      const clear = (q: P2) => {
        // the installations are still folded away while the street is built: what they will hide is reckoned
        if (stands.some((k) => far(k, q) > 2 && onLine(k, [q, c.at]).d < 1.8)) return false
        const n = far(q, c.at) || 1
        const [ax, az] = [((q[1] - z) / n) * 0.1, (-(q[0] - x) / n) * 0.1]
        let seen = 0
        for (const [k, h] of [[0, 0], [1, 0], [-1, 0], [0.7, 0.1], [-0.7, 0.1], [0.8, -0.1], [-0.8, -0.1]]) seen += +!hits(tri, v(q[0], 1.15, q[1]), v(x + ax * k, mid + h, z + az * k), 0.16)
        return seen > 5
      }
      // a post is seen down to its foot, or it stands behind somebody's hedge
      if (c.post && hits(tri, v(from[2][0], 1.15, from[2][1]), v(x, 0.3, z), 0.1)) return false
      // a child sees it coming, and goes on seeing it; at a corner the first of the three may still be behind the house
      return clear(from[2]) && (strict ? clear(from[1]) && clear(from[0]) : clear(from[1]) || clear(from[0]))
    }
  }

  private set(c: Site, path: P2[], why: 'turn' | 'crossing' | 'way', dir: (a: number, b: number) => P2) {
    // its body stands square to the way that goes on from here, so that the wing lies right along it
    const near = path.reduce((b, q, j) => (far(q, c.at) < far(path[b], c.at) ? j : b), 0)
    const on = dir(near + 1, near + 7)
    const child = path[Math.max(0, near - 5)]
    const beside = path[near]
    let square: P2 = [-on[1], on[0]]
    const to = (q: P2) => square[0] * (q[0] - c.at[0]) + square[1] * (q[1] - c.at[1])
    if (to(beside) * 1.5 + to(child) < 0) square = [-square[0], -square[1]]
    // and a little to whoever comes, for a wing seen from its end is no sign
    const n0 = far(child, c.at) || 1
    square = [square[0] + ((child[0] - c.at[0]) / n0) * 0.42, square[1] + ((child[1] - c.at[1]) / n0) * 0.42]
    const face = Math.atan2(square[0], square[1])
    const side = Math.cos(face) * on[0] - Math.sin(face) * on[1] > 0 ? 1 : -1
    const g = new THREE.Group()
    g.position.set(c.at[0], c.high, c.at[1])
    // what it sits on: a plate of bronze and yellow enamel, cut as an arrow. A wall has it screwed on, elsewhere it has its post
    const arrow = new THREE.Group()
    arrow.rotation.y = Math.atan2(-on[1], on[0])
    const cutout = (k: number) => new THREE.Shape([[-0.13, -0.052], [0.085, -0.052], [0.085, -0.105], [0.235, 0], [0.085, 0.105], [0.085, 0.052], [-0.13, 0.052], [-0.095, 0]].map(([x, y]) => new THREE.Vector2(x * k + 0.012 * (1 - k), y * k)))
    const plate = (k: number, y: number, deep: number) => new THREE.ExtrudeGeometry(cutout(k), { depth: deep, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.002, bevelSegments: 2 }).rotateX(-Math.PI / 2).translate(0, y, 0)
    const [bronze, yellow] = [matter('bronze', '#B98B52'), matter('enamel', '#E9BE4A')]
    const body = (gs: THREE.BufferGeometry[], m: THREE.Material, on1: THREE.Object3D) => {
      const one = mergeGeometries(gs.map((q) => (q.index ? q.toNonIndexed() : q)))
      this.own.push(one)
      const mesh = new THREE.Mesh(one, m)
      mesh.castShadow = mesh.receiveShadow = true
      on1.add(mesh)
    }
    const foot = c.post ? 0.0 : 0.012
    body([plate(1, foot, 0.012), ...(c.post ? [] : [new THREE.CylinderGeometry(0.05, 0.058, 0.014, 24).translate(0, 0.007, 0)])], bronze, arrow)
    body([plate(0.86, foot + 0.013, 0.004)], yellow, arrow)
    g.add(arrow)
    if (c.post) {
      const h = c.high
      body([new THREE.CylinderGeometry(0.03, 0.03, h - 0.02, 24).translate(0, -h / 2 - 0.01, 0), new THREE.CylinderGeometry(0.075, 0.08, 0.014, 28).translate(0, 0.008 - h, 0), new THREE.CylinderGeometry(0.038, 0.05, 0.05, 24).translate(0, 0.04 - h, 0)], matter('enamel', '#2F5442'), g)
      const bolts = [0, 1, 2, 3].map((i) => new THREE.CylinderGeometry(0.007, 0.007, 0.012, 6).translate(Math.cos(i * 1.571 + 0.785) * 0.06, 0.02 - h, Math.sin(i * 1.571 + 0.785) * 0.06))
      body([new THREE.CylinderGeometry(0.052, 0.034, 0.035, 28).translate(0, -0.0185, 0), new THREE.CylinderGeometry(0.036, 0.036, 0.012, 28).translate(0, -0.2, 0), new THREE.CylinderGeometry(0.036, 0.036, 0.012, 28).translate(0, -0.23, 0), ...bolts], bronze, g)
    }
    const o = owl(this.skin, TALL, 9)
    o.group.position.y = foot + 0.019
    o.group.rotation.y = face
    g.add(o.group)
    this.group.add(g)
    // raised a little, so that it is seen over the shoulder too when the way leads straight on behind it
    const out = Math.abs(Math.cos(face) * on[0] - Math.sin(face) * on[1])
    const ahead = Math.sin(face) * on[0] + Math.cos(face) * on[1]
    o.point(Math.max(0.6, out), 0.18 + 0.7 * Math.max(0, -ahead), Math.max(-0.6, ahead))
    o.pose({ [side > 0 ? 'left' : 'right']: 1 })
    this.all.push({ o, at: c.at, s: near, face, side, yaw: { x: 0, v: 0 }, pitch: { x: 0, v: 0 }, wing: { x: 1, v: 0 }, roll: { x: 0, v: 0 }, aim: 0, met: -99, near: 0 })
    this.places.push({ at: c.at, s: near, on: c.post ? 'post' : 'wall', why })
  }

  /** `her` is the child, x and z; `plan` is 1 when the street answers and 0 when it is shown as it is today. True when one has just seen her. */
  tick(dt: number, clock: number, her: readonly [number, number], plan = 1) {
    this.group.visible = plan > 0.02
    if (!this.group.visible) return false
    const night = bend.night.value
    this.skin.sky(1 - night)
    // in the dark they are lit from within the eyes, and a little from the lamps of the street
    let [greets, glow] = [false, 0.03 + night * 0.35]
    this.all.forEach((w, i) => {
      const [x, z] = [her[0] - w.at[0], her[1] - w.at[1]]
      const d = Math.hypot(x, z)
      const g = this.group.children[i]
      g.visible = d < 60
      if (!g.visible) return
      g.scale.setScalar(Math.max(0.001, plan))
      const near = d < 11 ? 1 : 0
      w.near += (near - w.near) * (1 - Math.exp(-dt * 4))
      glow = Math.max(glow, w.near * clamp(1.25 - d / 11, 0, 1) * (0.42 + night * 0.7))
      if (d < 6.5 && clock - w.met > 25) (w.met = clock), (greets = true)
      const since = clock - w.met
      // an owl does not follow with its eyes: it turns its head, in one go, and holds it there
      const want = Math.atan2(x, z) - w.face
      const to = Math.atan2(Math.sin(want), Math.cos(want))
      const goal = d < 24 && Math.abs(to) < 2 ? clamp(to, -1.75, 1.75) : d < 24 ? w.side * 1.15 : Math.sin(Math.floor(clock / 5 + i * 1.7) * 2.4) * 0.7
      if (Math.abs(goal - w.aim) > 0.16) w.aim = goal
      pull(w.yaw, w.aim, 130, 0.78, dt)
      pull(w.pitch, d < 24 ? clamp((TALL + 0.75 - 1.05) / Math.max(1, d), -0.3, 0.2) : 0, 60, 0.9, dt)
      pull(w.roll, since < 2.4 ? 0.3 * Math.sin(Math.min(1, since) * 1.6) : 0, 60, 0.55, dt)
      // twice it lifts the wing: this way
      const wave = since < 2.2 ? Math.sin(since * 5.7) * 0.16 * Math.min(1, 2.2 - since) : 0
      pull(w.wing, 1 - Math.abs(wave) * 1.3, 160, 0.5, dt)
      w.o.pose({ yaw: w.yaw.x, pitch: w.pitch.x, roll: w.roll.x, [w.side > 0 ? 'left' : 'right']: w.wing.x, puff: Math.sin(clock * 1.7 + i) * 0.006, shut: Math.max(blink(clock, i), since > 0.5 && since < 0.75 ? 1 : 0) })
    })
    this.skin.eyes.emissiveIntensity += (glow - this.skin.eyes.emissiveIntensity) * (1 - Math.exp(-dt * 5))
    return greets
  }

  dispose() {
    this.scene.remove(this.group)
    for (const g of this.own) g.dispose()
    for (const c of cuts.values()) for (const g of Object.values(c)) g.dispose()
    this.skin.m.roughnessMap?.dispose()
    this.skin.m.dispose()
    this.skin.eyes.dispose()
  }
}
