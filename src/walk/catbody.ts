// The body of a street cat: a real, rigged one (Fripouille, by guillaume bolis, CC-BY), made light, and how it sits, lies,
// washes, walks and jumps. A posture is a handful of numbers; whatever lies between two postures is a movement.
import * as THREE from 'three'

/** the numbers of a posture are in the model's own measure: a cat is about 3.6 of them high at the shoulder */
export const K = 0.072
type V3 = [number, number, number]
type Leg = { x: number; y: number; z: number; /** the slope of the foot */ a: number }
export type Pose = {
  /** the hips: how high, how far forward */ y: number; z: number
  /** how far each part of the back is raised at its front, in degrees */ hips: number; loin: number; chest: number; neck: number; head: number
  /** the tail: how much each part rises above the level, and how far it turns aside */ tail: number[]; curl: number[]
  /** where the feet are: front left and right, hind left and right */ fl: Leg; fr: Leg; hl: Leg; hr: Leg
  /** the head and the body turn aside */ look: number; bow: number; tilt: number
}
const leg = (x: number, y: number, z: number, a = 0): Leg => ({ x, y, z, a })
export const STAND: Pose = {
  y: 3.2, z: -1.45, hips: 0, loin: 0, chest: 0, neck: 0, head: 0, tail: [-35, -38, -42, -40, -30, -20], curl: [0, 0, 0, 0, 0, 0],
  fl: leg(0.34, 0.25, 2.14), fr: leg(-0.34, 0.25, 2.14), hl: leg(0.34, 0.29, -1.94), hr: leg(-0.34, 0.29, -1.94), look: 0, bow: 0, tilt: 0,
}
export const SIT: Pose = {
  y: 1.2, z: -1.0, hips: 58, loin: 48, chest: 24, neck: 26, head: -4, tail: [-38, -12, -2, 0, 0, 0], curl: [18, 45, 80, 112, 138, 160],
  fl: leg(0.24, 0.25, 1.5), fr: leg(-0.24, 0.25, 1.5), hl: leg(0.6, 0.27, 0.62, -84), hr: leg(-0.6, 0.27, 0.62, -84), look: 0, bow: 0, tilt: 0,
}
export const LIE: Pose = {
  y: 1.38, z: -1.3, hips: 1, loin: 1, chest: 5, neck: 12, head: -6, tail: [-28, -6, 0, 0, 0, 0], curl: [16, 40, 70, 100, 125, 145],
  fl: leg(0.3, 0.22, 2.9), fr: leg(-0.3, 0.22, 3.05), hl: leg(0.66, 0.25, 0.05, -84), hr: leg(-0.66, 0.25, 0.05, -84), look: 0, bow: 0, tilt: 0,
}
export const WASH: Pose = { ...SIT, chest: 24, neck: -14, head: -42, fr: leg(-0.1, 2.75, 2.5, -60), look: -8, tilt: 10 }
export const CROUCH: Pose = {
  ...STAND, y: 2.0, z: -1.2, hips: -4, loin: -2, chest: 0, neck: -4, head: 4, tail: [-20, -10, 0, 4, 6, 8],
  fl: leg(0.36, 0.25, 1.9), fr: leg(-0.36, 0.25, 1.9), hl: leg(0.42, 0.27, -1.0, -40), hr: leg(-0.42, 0.27, -1.0, -40),
}
export const LEAP: Pose = {
  ...STAND, y: 3.1, hips: -8, loin: -14, chest: -18, neck: 4, head: 10, tail: [10, 14, 10, 4, 0, -4],
  fl: leg(0.26, 0.7, 3.4, -20), fr: leg(-0.26, 0.6, 3.6, -20), hl: leg(0.3, 1.3, -3.2, 50), hr: leg(-0.3, 1.4, -3.1, 50),
}
/** one moment of a step: `phase` counts whole strides, `long` is the length of one, trotting when `quick` */
export function gait(phase: number, long: number, quick: boolean): Pose {
  const [hold, offs] = quick ? [0.46, [0.5, 0, 0, 0.5]] : [0.64, [0.25, 0.75, 0, 0.5]]
  const foot = (x: number, home: number, off: number, rest: number, hind: boolean): Leg => {
    const t = (((phase + off) % 1) + 1) % 1
    const reach = long * hold
    if (t < hold) return leg(x, rest, home + reach * (0.5 - t / hold), hind ? THREE.MathUtils.lerp(-6, 26, t / hold) : 0)
    const u = (t - hold) / (1 - hold)
    const e = u * u * (3 - 2 * u)
    return leg(x, rest + Math.sin(u * Math.PI) * (quick ? 0.75 : 0.5), home + reach * (e - 0.5), hind ? THREE.MathUtils.lerp(40, -8, u) : Math.sin(u * Math.PI) * 62)
  }
  const w = phase * Math.PI * 2
  const sway = Math.sin(w) * (quick ? 2 : 4)
  return {
    ...STAND, y: 3.06 + Math.sin(w * 2) * (quick ? 0.07 : 0.04), z: -1.45, hips: Math.sin(w * 2 + 1) * 1.4, loin: 1, chest: -1 - Math.sin(w * 2 + 1) * 1.4, neck: quick ? -8 : -10, head: -2 + Math.sin(w * 2) * 1.2,
    tail: quick ? [-6, -8, -6, -2, 2, 6] : [18, 40, 58, 66, 60, 44], curl: [0, 1, 2, 3, 3, 3].map((k) => (Math.sin(w - k * 0.5) * 3 + sway * 0.4) * k * 0.7),
    fl: foot(0.2, 2.05, offs[0], 0.25, false), fr: foot(-0.2, 2.05, offs[1], 0.25, false), hl: foot(0.2, -1.75, offs[2], 0.29, true), hr: foot(-0.2, -1.75, offs[3], 0.29, true), bow: sway * 0.5,
  }
}
const mixed = (a: number, b: number, t: number) => a + (b - a) * t
/** on the way from one posture to another */
export function between(a: Pose, b: Pose, t: number, out: Pose): Pose {
  for (const k of ['y', 'z', 'hips', 'loin', 'chest', 'neck', 'head', 'look', 'bow', 'tilt'] as const) out[k] = mixed(a[k], b[k], t)
  for (let i = 0; i < 6; i++) (out.tail[i] = mixed(a.tail[i], b.tail[i], t)), (out.curl[i] = mixed(a.curl[i], b.curl[i], t))
  for (const k of ['fl', 'fr', 'hl', 'hr'] as const) for (const j of ['x', 'y', 'z', 'a'] as const) out[k][j] = mixed(a[k][j], b[k][j], t)
  return out
}
export const copy = (p: Pose): Pose => ({ ...p, tail: [...p.tail], curl: [...p.curl], fl: { ...p.fl }, fr: { ...p.fr }, hl: { ...p.hl }, hr: { ...p.hr } })

// ---- the file
export type CatShape = { near: THREE.BufferGeometry; far: THREE.BufferGeometry; eyes: THREE.BufferGeometry; rest: THREE.Vector3[]; undo: THREE.Matrix4[] }
type Head = { n: number; near: number; far: number; rest: V3[]; eyes: V3[]; eye: number }
export function shapeOf(b: ArrayBuffer): CatShape {
  const long = new DataView(b).getUint32(0, true)
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, long))) as Head
  let at = 4 + long
  const next = (bytes: number) => ((at += Math.ceil(bytes / 4) * 4), at - Math.ceil(bytes / 4) * 4)
  const [p16, n8] = [new Int16Array(b, next(h.n * 8), h.n * 4), new Int8Array(b, next(h.n * 4), h.n * 4)]
  const uv = new Uint16Array(b, next(h.n * 4), h.n * 2)
  const [skin, weight] = [new Uint8Array(b, next(h.n * 4), h.n * 4), new Uint8Array(b, next(h.n * 4), h.n * 4)]
  const [near, far] = [new Uint16Array(b, next(h.near * 2), h.near), new Uint16Array(b, next(h.far * 2), h.far)]
  const [p, n] = [new Float32Array(h.n * 3), new Float32Array(h.n * 3)]
  for (let i = 0; i < h.n; i++) for (let k = 0; k < 3; k++) (p[i * 3 + k] = p16[i * 4 + k] / 60000), (n[i * 3 + k] = n8[i * 4 + k] / 127)
  const shape = (index: Uint16Array) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true))
    g.setAttribute('skinIndex', new THREE.BufferAttribute(skin, 4))
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true))
    g.setIndex(new THREE.BufferAttribute(index, 1))
    return g
  }
  const rest = h.rest.map((r) => new THREE.Vector3(...r))
  // two balls behind the lids, the picture of the eye flat on their fronts
  const [ep, en, eu, ei]: number[][] = [[], [], [], []]
  for (const [i, e] of h.eyes.entries()) {
    const ball = new THREE.SphereGeometry(h.eye, 14, 8, 0, Math.PI * 2, 0, 1.25).rotateX(Math.PI / 2)
    const q = ball.getAttribute('position')
    const uvs = Array.from({ length: q.count }, (_, j) => [0.5 + (q.getX(j) / h.eye) * 0.5, 0.5 + (q.getY(j) / h.eye) * 0.5]).flat()
    ball.rotateY(i ? -0.2 : 0.2).translate(e[0], e[1], e[2])
    const from = ep.length / 3
    ep.push(...q.array)
    en.push(...ball.getAttribute('normal').array)
    eu.push(...uvs)
    ei.push(...Array.from(ball.index!.array, (v) => v + from))
  }
  const eyes = new THREE.BufferGeometry()
  eyes.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3))
  eyes.setAttribute('normal', new THREE.Float32BufferAttribute(en, 3))
  eyes.setAttribute('uv', new THREE.Float32BufferAttribute(eu, 2))
  const m = ep.length / 3
  eyes.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(m * 4).fill(4), 4))
  eyes.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from({ length: m * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4))
  eyes.setIndex(ei)
  return { near: shape(near), far: shape(far), eyes, rest, undo: rest.map((r) => new THREE.Matrix4().makeTranslation(-r.x, -r.y, -r.z)) }
}

// ---- the bones: 0 hips, 1 loin, 2 chest, 3 neck, 4 head; 5–8 and 9–12 the front legs; 13–18 the tail; 19–22 and 23–26 the hind legs
const X = new THREE.Vector3(1, 0, 0)
const Y = new THREE.Vector3(0, 1, 0)
const Z = new THREE.Vector3(0, 0, 1)
const [a1, b1, c1, d1, q1] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion()]
const deg = Math.PI / 180

export class Bones {
  readonly bones: THREE.Bone[]
  readonly skeleton: THREE.Skeleton
  private rest: THREE.Vector3[]
  private p: THREE.Vector3[]
  private q: THREE.Quaternion[]
  constructor(shape: CatShape) {
    this.rest = shape.rest
    this.bones = shape.rest.map(() => new THREE.Bone())
    this.p = this.bones.map((b) => b.position)
    this.q = this.bones.map((b) => b.quaternion)
    this.skeleton = new THREE.Skeleton(this.bones, shape.undo)
  }
  private turn(i: number, up: number, side = 0, tilt = 0) {
    const q = this.q[i].setFromAxisAngle(X, -up * deg)
    if (tilt) q.premultiply(q1.setFromAxisAngle(Z, tilt * deg))
    if (side) q.premultiply(q1.setFromAxisAngle(Y, side * deg))
  }
  private hang(i: number, from: number) {
    this.p[i].copy(this.rest[i]).sub(this.rest[from]).applyQuaternion(this.q[from]).add(this.p[from])
  }
  /** a limb of two bones from joint `a` to the point `to`; the joint between goes to the side of `way` */
  private bendTo(a: number, b: number, end: number, to: THREE.Vector3, way: number) {
    const { rest, p } = this
    const [u, l] = [rest[a].distanceTo(rest[b]), rest[b].distanceTo(rest[end])]
    const line = a1.copy(to).sub(p[a])
    const d = Math.min(u + l - 0.0004, Math.max(Math.abs(u - l) + 0.0004, line.length()))
    line.normalize()
    const cos = (u * u + d * d - l * l) / (2 * u * d)
    const out = b1.set(0, 0, way).addScaledVector(line, -way * line.z)
    if (out.lengthSq() < 1e-6) out.set(0, 1, 0)
    out.normalize()
    p[b].copy(p[a]).addScaledVector(line, u * cos).addScaledVector(out, u * Math.sqrt(Math.max(0, 1 - cos * cos)))
    p[end].copy(p[a]).addScaledVector(line, d)
    this.q[a].setFromUnitVectors(c1.copy(rest[b]).sub(rest[a]).normalize(), d1.copy(p[b]).sub(p[a]).normalize())
    this.q[b].setFromUnitVectors(c1.copy(rest[end]).sub(rest[b]).normalize(), d1.copy(p[end]).sub(p[b]).normalize())
  }
  set(o: Pose) {
    const { rest, p, q } = this
    this.turn(0, o.hips)
    p[0].set(0, o.y * K, o.z * K)
    this.hang(1, 0)
    this.turn(1, o.loin, o.bow * 0.5)
    this.hang(2, 1)
    this.turn(2, o.chest, o.bow)
    this.hang(3, 2)
    this.turn(3, o.neck, o.bow + o.look * 0.45, o.tilt * 0.4)
    this.hang(4, 3)
    this.turn(4, o.head, o.bow + o.look, o.tilt)
    for (const [a, f] of [[5, o.fl], [9, o.fr]] as const) {
      this.hang(a, 2)
      this.bendTo(a, a + 1, a + 3, new THREE.Vector3(f.x * K, f.y * K, f.z * K), -1)
      q[a + 2].copy(q[a + 1])
      this.hang(a + 2, a + 1)
      this.turn(a + 3, -f.a)
    }
    for (const [a, f] of [[19, o.hl], [23, o.hr]] as const) {
      this.hang(a, 0)
      const foot = new THREE.Vector3(f.x * K, f.y * K, f.z * K)
      this.turn(a + 2, -f.a)
      const hock = c1.copy(rest[a + 2]).sub(rest[a + 3]).applyQuaternion(q[a + 2]).add(foot).clone()
      this.bendTo(a, a + 1, a + 2, hock, 1)
      // a folded thigh is a round one
      const fold = Math.max(0, 1 - hock.distanceTo(p[a]) / (2.05 * K))
      this.bones[a].scale.set(1 + fold * 0.45, 1, 1 + fold * 0.5)
      this.hang(a + 3, a + 2)
      this.turn(a + 3, f.a > 0 ? -f.a * 0.4 : 0)
    }
    for (let i = 0; i < 6; i++) {
      this.hang(13 + i, i ? 12 + i : 0)
      const r = i < 5 ? d1.copy(rest[14 + i]).sub(rest[13 + i]) : d1.copy(rest[18]).sub(rest[17])
      this.turn(13 + i, -(o.tail[i] - Math.atan2(r.y, -r.z) / deg), o.curl[i])
    }
  }
}
