// Where one waits: at the gate, beside it, on the way.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { C, Kit } from '../kit'
import { grain } from '../matter'
import type { PropName } from '../props'
import { FLAT } from '../flat'

type P3 = [number, number, number]
type G = THREE.BufferGeometry
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const UP = V(0, 1, 0)
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
/** many pieces of one material are one piece */
const join = (gs: G[]) => {
  const all = gs.map((g) => {
    const o = g.index ? g.toNonIndexed() : g
    for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k)
    return o
  })
  const g = mergeGeometries(all)
  if (gs.every((o) => o.userData.metres)) g.userData.metres = true
  return g
}
/** a block that stands on y */
const slab = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.008): G => (r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w * 0.45, h * 0.45, d * 0.45)) : new THREE.BoxGeometry(w, h, d)).translate(x, y + h / 2, z)
/** a board: its grain runs along it, and no two are sawn from the same place */
let sawn = 0
const plank = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.007): G => {
  const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, h * 0.45, d * 0.45, w * 0.45))
  const [p, n, uv] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('uv')]
  const long = w >= d && w >= h ? 0 : h >= d ? 1 : 2
  const off = (sawn = (sawn + 0.377) % 1)
  const at = [0, 0, 0]
  for (let i = 0; i < p.count; i++) {
    at[0] = p.getX(i), at[1] = p.getY(i), at[2] = p.getZ(i)
    const f = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))]
    const face = f[0] > f[1] && f[0] > f[2] ? 0 : f[1] > f[2] ? 1 : 2
    const [a, b] = [0, 1, 2].filter((k) => k !== face)
    const [run, over] = a === long ? [a, b] : [b, a]
    uv.setXY(i, at[over] / 1.1 + off, at[run] / 1.1 + off * 1.7)
  }
  g.userData.metres = true
  return g.translate(x, y + h / 2, z)
}
/** the head of a screw, facing the child (or the sky) */
const screw = (x: number, y: number, z: number, r = 0.011, up = false): G => {
  const g = new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.45, 1)
  return (up ? g : g.rotateX(Math.PI / 2)).translate(x, y, z)
}
const pipe = (r: number, a: P3, b: P3, sides = 14): G => {
  const [p, q] = [V(...a), V(...b)]
  const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), sides)
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, q.clone().sub(p).normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
}
const kerf = (points: [number, number][], deep: number, x: number, y: number, z: number): G => new THREE.ExtrudeGeometry(new THREE.Shape(points.map((p) => new THREE.Vector2(...p))), { depth: deep, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0025, bevelSegments: 2 }).translate(x, y, z)
/** every frame, with the seconds that went by */
const each = (k: Kit, f: (dt: number, t: number, near: number) => void) => {
  let was = -1
  k.ticks.push((t, near) => {
    const dt = was < 0 ? 0 : clamp(t - was, 0, 0.05)
    was = t
    f(dt, t, near)
  })
}
const own = (m: THREE.Mesh) => m.material as THREE.MeshStandardMaterial
const deaf = <T extends THREE.Object3D>(o: T) => ((o.raycast = () => {}), o)

/** the soft edge of a shadow, and of light on the ground */
const soft = new Map<string, THREE.Texture>()
const blur = (round: boolean) => {
  const key = String(round)
  let t = soft.get(key)
  if (t) return t
  const n = 128
  const c = document.createElement('canvas')
  c.width = c.height = n
  const g = c.getContext('2d', FLAT)!
  const d = g.createImageData(n, n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const [u, v] = [Math.abs(x + 0.5 - n / 2) / (n / 2), Math.abs(y + 0.5 - n / 2) / (n / 2)]
    const far = round ? Math.hypot(u, v) : Math.hypot(Math.max(0, u - 0.45), Math.max(0, v - 0.45)) / 0.55
    const k = clamp(1 - far, 0, 1)
    d.data.set([255, 255, 255, 255 * k * k * (3 - 2 * k)], (y * n + x) * 4)
  }
  g.putImageData(d, 0, 0)
  soft.set(key, (t = new THREE.CanvasTexture(c)))
  return t
}
/** a stain on the ground, dark or light, that follows what makes it */
const stain = (k: Kit, w: number, d: number, colour: string, round: boolean, opacity: number, wall = false) => {
  const g = new THREE.PlaneGeometry(w, d)
  const m = deaf(new THREE.Mesh(wall ? g : g.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, map: blur(round), transparent: true, opacity, depthWrite: false })))
  m.renderOrder = 1
  return k.add(m)
}
/** who looks, and from where. The sun's shadows are drawn once: whoever moved something asks for them again */
const watch = (k: Kit, on: THREE.Mesh) => {
  const w = { eye: V(0, 1.4, 2.7), stale: false }
  on.frustumCulled = false
  on.onBeforeRender = (three, _, camera) => {
    k.group.worldToLocal(w.eye.setFromMatrixPosition(camera.matrixWorld))
    if (w.stale) (three.shadowMap.needsUpdate = true), (w.stale = false)
  }
  return w
}

type Plant = { g: THREE.Group; x: number; y: number; z: number; a: [number, number]; v: [number, number]; r: number }
/** the same plant, set many times: loaded once, each bends and swings back by itself */
const plants = (k: Kit, name: PropName, spots: { at: P3; size: number; turn?: number; wide?: number }[]) => {
  const all: Plant[] = spots.map(({ at, size, wide }) => ({ g: k.add(new THREE.Group()), x: at[0], y: at[1], z: at[2], a: [0, 0], v: [0, 0], r: (wide ?? 1) * size }))
  k.prop(name, 0, 0, 0, {
    ready: (g) => {
      const box = new THREE.Box3()
      const real = g.children[0]
      real.updateMatrixWorld(true)
      g.removeFromParent()
      g.remove(real)
      real.updateMatrixWorld(true)
      box.setFromObject(real)
      const mid = box.getCenter(V())
      spots.forEach((s, i) => {
        const c = real.clone()
        const h = new THREE.Group()
        c.position.x -= mid.x
        c.position.z -= mid.z
        c.position.y -= box.min.y + 0.01
        h.add(c)
        h.rotation.y = s.turn ?? 0
        h.scale.setScalar(s.size)
        all[i].g.add(h)
      })
    },
  })
  all.forEach((p) => p.g.position.set(p.x, p.y, p.z))
  each(k, (dt, t) => {
    for (const p of all) {
      for (const i of [0, 1]) {
        p.v[i] += (-p.a[i] * 130 - p.v[i] * 3.2) * dt
        p.a[i] += p.v[i] * dt
      }
      p.g.rotation.z = p.a[0] + Math.sin(t * 0.9 + p.x * 3) * 0.008
      p.g.rotation.x = p.a[1] + Math.sin(t * 0.7 + p.z * 5) * 0.006
    }
  })
  return all
}
/** a hand goes through the leaves: the nearest bend most, away from where it went */
const rustle = (all: Plant[], p: THREE.Vector3, dx: number, dz: number) => {
  for (const o of all) {
    const near = clamp(1.3 - Math.hypot(p.x - o.x, p.z - o.z) / Math.max(0.3, o.r * 0.6), 0, 1)
    o.v[0] -= dx * near
    o.v[1] += dz * near
  }
}
const inLeaves = (k: Kit, on: THREE.Object3D[], all: Plant[]) => {
  const last = V()
  let sung = 0
  k.hold(on, {
    plane: 'wall',
    start: (p) => (last.copy(p), rustle(all, p, 1.6, -0.7), k.sound(2)),
    move: (p) => {
      const d = clamp((p.x - last.x) * 14, -1.4, 1.4)
      rustle(all, p, d, -Math.abs(d) * 0.4)
      if (Math.abs(p.x - last.x) + sung > 0.35) (sung = 0), k.sound(1 + Math.round(Math.abs(p.x) * 4))
      else sung += Math.abs(p.x - last.x)
      last.copy(p)
    },
  })
}

/** Clipped greenery: shoots over a soft mound, five leaves to a shoot. A hand that goes through it parts the leaves. */
const hedge = (k: Kit, beds: { x: number; y: number; z: number; w: number; d: number; h: number }[], per = 420) => {
  const leaf = new THREE.PlaneGeometry(1, 1, 2, 3)
  const lp = leaf.getAttribute('position')
  for (let i = 0; i < lp.count; i++) {
    const [u, v] = [lp.getX(i) * 2, lp.getY(i) + 0.5]
    const wide = Math.sin(Math.pow(v, 0.8) * Math.PI) * 0.2 + 0.012
    lp.setXYZ(i, u * wide, v, Math.abs(u) * wide * 0.45 - v * v * 0.22)
  }
  leaf.computeVertexNormals()
  const rand = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x) }
  const swell = (x: number, z: number) => 0.8 + Math.sin(x * 7.3 + z * 3) * 0.1 + Math.sin(x * 17.1 + 1) * 0.07 + Math.sin(z * 13 + x * 4) * 0.06
  type Leaf = { p: THREE.Vector3; q: THREE.Quaternion; s: number; c: THREE.Color; shoot: number }
  const leaves: Leaf[] = []
  const shoots: { x: number; z: number; a: number; b: number; va: number; vb: number }[] = []
  const tones = ['#6E9A63', '#84AD74', '#5C8A58', '#97BC84', '#78A46C']
  let seed = 1
  for (const b of beds) {
    const area = b.w * b.d + (b.w + b.d) * b.h
    for (let i = 0; i < Math.round(area * per); i++) {
      seed++
      const [u, v] = [rand(seed) * 2 - 1, rand(seed + 0.31) * 2 - 1]
      const edge = 1 - Math.pow(Math.max(Math.abs(u), Math.abs(v)), 5)
      const x = b.x + u * b.w * 0.5
      const z = b.z + v * b.d * 0.5
      const top = b.h * swell(x, z) * (0.25 + 0.75 * edge)
      const y = b.y + top * (0.55 + 0.45 * Math.sqrt(rand(seed + 0.77)))
      const out = V(u * Math.abs(u) * 0.9 * (b.w > b.d ? 0.35 : 1), 0.9, v * Math.abs(v) * 0.9 * (b.w > b.d ? 1 : 0.35)).add(V(rand(seed + 0.1) - 0.5, 0, rand(seed + 0.2) - 0.5).multiplyScalar(0.8)).normalize()
      const at = new THREE.Quaternion().setFromUnitVectors(UP, out)
      const tone = new THREE.Color(tones[seed % 5])
      shoots.push({ x, z, a: 0, b: 0, va: 0, vb: 0 })
      const n = 5 + (seed % 2)
      for (let j = 0; j < n; j++) {
        const open = 0.35 + (j / n) * 0.75 + rand(seed + j) * 0.2
        const q = at.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, j * 2.4 + seed)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1), open))
        const p = V(x, y, z).addScaledVector(out, 0.03 - j * 0.009)
        // the young leaves are light, the old ones below are dark
        leaves.push({ p, q, s: 0.052 + rand(seed + j * 0.3) * 0.028 + j * 0.003, c: tone.clone().multiplyScalar(1.12 - j * 0.11 - (1 - (y - b.y) / (b.h + 0.01)) * 0.25), shoot: shoots.length - 1 })
      }
    }
  }
  const holder = k.solid(leaf, '#ffffff', [0, 0, 0], { of: 'paper', own: true })
  own(holder).side = THREE.DoubleSide
  own(holder).emissiveIntensity = 0
  own(holder).roughness = 0.6
  k.group.remove(holder)
  const m = new THREE.InstancedMesh(leaf, holder.material, leaves.length)
  m.castShadow = m.receiveShadow = true
  m.frustumCulled = false
  k.add(m)
  const [m4, q, bend, size, e] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Quaternion(), V(), new THREE.Euler()]
  leaves.forEach((l, i) => (m.setColorAt(i, l.c), m.setMatrixAt(i, m4.compose(l.p, l.q, size.setScalar(l.s)))))
  m.computeBoundingSphere()
  // dark and dense inside
  k.solid(join(beds.map((b) => slab(b.w - 0.07, b.h * 0.62, b.d - 0.07, b.x, b.y - 0.02, b.z, 0.06))), '#3F5A3C', [0, 0, 0], { of: 'stone' })
  let still = 0
  each(k, (dt, t, near) => {
    if (near <= 0) return
    for (const o of shoots) {
      o.va += (-o.a * 150 - o.va * 6) * dt
      o.vb += (-o.b * 150 - o.vb * 6) * dt
      o.a += o.va * dt
      o.b += o.vb * dt
    }
    // with nobody's hand in it there is only the wind, and that may come every other time
    if ((still = (still + 1) % 2)) return
    leaves.forEach((l, i) => {
      const o = shoots[l.shoot]
      const wind = Math.sin(t * 1.7 + o.x * 5 + o.z * 3) * 0.035
      q.copy(l.q).premultiply(bend.setFromEuler(e.set(o.b, 0, o.a + wind)))
      m.setMatrixAt(i, m4.compose(l.p, q, size.setScalar(l.s)))
    })
    m.instanceMatrix.needsUpdate = true
  })
  const last = V()
  const part = (p: THREE.Vector3, dx: number, dz: number) => {
    for (const o of shoots) {
      const [ox, oz] = [o.x - p.x, o.z - p.z]
      const d = Math.hypot(ox, oz)
      if (d > 0.26) continue
      const k1 = 1 - d / 0.26
      o.va -= (dx + (ox / (d + 0.05)) * 3) * k1
      o.vb += (dz + (oz / (d + 0.05)) * 3) * k1
    }
  }
  let sung = 0
  k.hold(m, {
    plane: 'wall',
    start: (p) => (last.copy(p), part(p, 0, -5), k.sound(2)),
    move: (p) => {
      const d = p.x - last.x
      part(p, clamp(d * 90, -7, 7), -1.5)
      if ((sung += Math.abs(d)) > 0.25) (sung = 0), k.sound(1 + Math.round(Math.abs(p.x) * 4))
      last.copy(p)
    },
  })
  return part
}

// ---------------------------------------------------------------- wooden cubes, and what happens to them
const SIDE = 0.45
let oak: THREE.Texture | null = null
let ply: THREE.Texture | null = null
/** birch plywood where it was sawn: thin layers, light and dark in turn */
const layers = () => {
  if (ply) return ply
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [256, 32]
  const g = c.getContext('2d', FLAT)!
  for (let i = 0; i < 9; i++) for (let x = 0; x < 256; x += 2) {
    const l = (i % 2 ? 150 : 214) + ((x * 7919 + i * 104729) % 23) - 11
    g.fillStyle = `rgb(${l + 14},${l - 12},${l - 52})`
    g.fillRect(x, (i * 32) / 9, 2, 4)
  }
  ply = new THREE.CanvasTexture(c)
  ply.colorSpace = THREE.SRGBColorSpace
  ply.anisotropy = 8
  return ply
}
/** a box of stained plywood, screwed together, with a hole to carry it by */
const crate = () => {
  const [s, e, t] = [SIDE, SIDE / 2, 0.021]
  const wall = new THREE.Shape([new THREE.Vector2(-e, -e + t), new THREE.Vector2(e, -e + t), new THREE.Vector2(e, e - t), new THREE.Vector2(-e, e - t)])
  const hole = new THREE.Path()
  hole.absarc(-0.048, 0.1, 0.02, Math.PI / 2, -Math.PI / 2, false)
  hole.absarc(0.048, 0.1, 0.02, -Math.PI / 2, Math.PI / 2, false)
  hole.closePath()
  wall.holes.push(hole)
  const sheet = () => new THREE.ExtrudeGeometry(wall, { depth: t, bevelEnabled: false, curveSegments: 14 })
  const lid = () => new RoundedBoxGeometry(s, t, s, 2, 0.004)
  const skin = join([lid().translate(0, e - t / 2, 0), lid().translate(0, -e + t / 2, 0), sheet().translate(0, 0, e - t), sheet().rotateY(Math.PI).translate(0, 0, -e + t), slab(t, s - 2 * t, s - 2 * t, e - t / 2, -e + t, 0, 0), slab(t, s - 2 * t, s - 2 * t, -e + t / 2, -e + t, 0, 0)])
  const raw: G[] = []
  const [out, wide] = [e + 0.0005, t - 0.005]
  for (let i = 0; i < 4; i++) for (const y of [-1, 1]) raw.push(new THREE.PlaneGeometry(s - 0.008, wide).translate(0, y * (e - t / 2), out).rotateY((i * Math.PI) / 2))
  for (const x of [-1, 1]) for (const z of [-1, 1]) raw.push(new THREE.PlaneGeometry(s - 2 * t, wide + 0.003).rotateZ(Math.PI / 2).translate(z * (e - t / 2), 0, out).rotateY((x * Math.PI) / 2))
  const edge = join(raw)
  edge.userData.metres = true
  const bolts: G[] = []
  for (const x of [-1, 1]) for (const z of [-1, 0, 1]) bolts.push(screw(x * (e - 0.011), e - 0.001, z * 0.17, 0.0055, true))
  for (const z of [-1, 1]) bolts.push(screw(z * 0.12, e - 0.001, e - 0.011, 0.0055, true), screw(z * 0.12, e - 0.001, -e + 0.011, 0.0055, true))
  return { skin, edge, bolts: join(bolts), dark: new THREE.BoxGeometry(s - 0.09, s - 0.09, s - 0.09) }
}
const cubes = (k: Kit, n: number) => {
  const shape = crate()
  oak ??= grain('pbr/oak_veneer_01-diff.webp', 1.5)
  const dye = ['#FBD162', '#F6CA60', '#FCD672', '#F8CE6A']
  return Array.from({ length: n }, (_, i) => {
    const g = new THREE.Group()
    const b = new Kit()
    const skin = b.solid(shape.skin, C.yellow, [0, 0, 0], { of: 'wood', own: true })
    own(skin).map = oak
    own(skin).color.set(dye[i % 4])
    own(skin).normalScale.setScalar(0.5)
    own(skin).roughness = 0.62
    const edge = b.solid(shape.edge, C.wood, [0, 0, 0], { of: 'paper', own: true })
    own(edge).map = layers()
    own(edge).color.set('#F3E2C4')
    b.solid(shape.bolts, C.steel, [0, 0, 0], { of: 'steel' })
    b.solid(shape.dark, '#3A3028', [0, 0, 0], { of: 'cloth' })
    g.add(b.group)
    return k.add(g)
  })
}

type Body = { g: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; v: THREE.Vector3; w: THREE.Vector3; ax: THREE.Vector3[]; h: THREE.Vector3; m: number; i: number; home: THREE.Vector3; turn: number; under: THREE.Mesh }
type Still = { p: THREE.Vector3; ax: THREE.Vector3[]; h: THREE.Vector3; m: 0; i: 0; v: THREE.Vector3; w: THREE.Vector3 }
type Any = Body | Still
type Touch = { a: Body; b: Any; n: THREE.Vector3; t: THREE.Vector3; s: THREE.Vector3; ra: THREE.Vector3; rb: THREE.Vector3; jn: number; jt: number; js: number; mn: number; mt: number; ms: number; want: number }
const newTouch = (a: Body, b: Any): Touch => ({ a, b, n: V(), t: V(), s: V(), ra: V(), rb: V(), jn: 0, jt: 0, js: 0, mn: 0, mt: 0, ms: 0, want: 0 })
const grid: P3[] = []
for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) grid.push([x, y, z])
const corners = grid.filter((p) => p.every((v) => v))
/** Weight, friction and knocks between cubes of one size and whatever stands still around them. */
class Tumble {
  bodies: Body[] = []
  still: Still[] = []
  /** no further than this */
  room = { x0: -2.1, x1: 2.1, z0: -0.9, z1: 0.8 }
  drive: ((h: number) => void) | null = null
  hit: (hard: number) => void = () => {}
  awake = true
  carried: Body | null = null
  /** on its way up over another one: it may brush past the rest */
  passing = false
  private calm = 0
  private pool: Touch[] = []
  private n = 0
  private s = [V(), V(), V(), V()]
  body(g: THREE.Object3D, at: P3, turn: number, under: THREE.Mesh) {
    const q = new THREE.Quaternion().setFromAxisAngle(UP, turn)
    this.bodies.push({ g, p: V(...at), q, v: V(), w: V(), ax: [V(), V(), V()], h: V(SIDE / 2, SIDE / 2, SIDE / 2), m: 1, i: 6 / (SIDE * SIDE), home: V(...at), turn, under })
  }
  block(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) {
    this.still.push({ p: V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), h: V((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2), ax: [V(1), V(0, 1), V(0, 0, 1)], m: 0, i: 0, v: V(), w: V() })
  }
  wake() {
    this.awake = true
    this.calm = 0
  }
  run(dt: number) {
    if (!this.awake || dt <= 0) return
    const steps = Math.max(1, Math.ceil(dt / 0.006))
    for (let i = 0; i < steps; i++) this.step(dt / steps)
    let most = 0
    for (const b of this.bodies) {
      most = Math.max(most, b.v.length(), b.w.length() * 0.3)
      b.g.position.copy(b.p)
      b.g.quaternion.copy(b.q)
    }
    this.calm = most < 0.07 && !this.drive ? this.calm + dt : 0
    if (this.calm > 0.35) {
      this.awake = false
      for (const b of this.bodies) b.v.set(0, 0, 0), b.w.set(0, 0, 0)
    }
  }
  private step(h: number) {
    for (const b of this.bodies) {
      b.v.y -= 9.81 * h
      b.v.multiplyScalar(1 - 0.12 * h)
      b.w.multiplyScalar(1 - 1.1 * h)
      b.ax[0].set(1, 0, 0).applyQuaternion(b.q)
      b.ax[1].set(0, 1, 0).applyQuaternion(b.q)
      b.ax[2].set(0, 0, 1).applyQuaternion(b.q)
    }
    this.drive?.(h)
    this.n = 0
    this.bodies.forEach((a, i) => {
      for (const s of this.still) this.meet(a, s, h)
      for (let j = 0; j < i; j++) if (a.p.distanceToSquared(this.bodies[j].p) < 0.61) this.meet(a, this.bodies[j], h)
    })
    for (let r = 0; r < 9; r++) for (let i = 0; i < this.n; i++) this.push(this.pool[i])
    const q = new THREE.Quaternion()
    for (const b of this.bodies) {
      const { x0, x1, z0, z1 } = this.room
      // at the edge it is gently sent back, not held
      b.v.x += (Math.max(0, x0 - b.p.x) - Math.max(0, b.p.x - x1)) * 60 * h
      b.v.z += (Math.max(0, z0 - b.p.z) - Math.max(0, b.p.z - z1)) * 60 * h
      b.p.addScaledVector(b.v, h)
      const a = b.w.length()
      if (a > 1e-5) b.q.premultiply(q.setFromAxisAngle(this.s[0].copy(b.w).multiplyScalar(1 / a), a * h)).normalize()
    }
  }
  /** along which face two boxes touch, and at which points */
  private meet(a: Body, b: Any, h: number) {
    const d = this.s[0].copy(a.p).sub(b.p)
    const reach = (o: Any, n: THREE.Vector3) => o.h.x * Math.abs(o.ax[0].dot(n)) + o.h.y * Math.abs(o.ax[1].dot(n)) + o.h.z * Math.abs(o.ax[2].dot(n))
    let [least, ra, rb] = [1e9, 0, 0]
    const n = this.s[1]
    for (let i = 0; i < 6; i++) {
      const x = i < 3 ? b.ax[i] : a.ax[i - 3]
      const [p, q] = [reach(a, x), reach(b, x)]
      const s = d.dot(x)
      const o = p + q - Math.abs(s)
      if (o < -0.004) return
      if (o < least - 0.0008) (least = o), n.copy(x).multiplyScalar(s < 0 ? -1 : 1), (ra = p), (rb = q)
    }
    if (this.passing && b.m && (a === this.carried || b === this.carried) && Math.abs(n.y) < 0.7) return
    const at = this.s[2]
    const before = this.n
    const inside = (o: Any) => {
      const r = this.s[3].copy(at).sub(o.p)
      return Math.abs(r.dot(o.ax[0])) < o.h.x + 0.005 && Math.abs(r.dot(o.ax[1])) < o.h.y + 0.005 && Math.abs(r.dot(o.ax[2])) < o.h.z + 0.005
    }
    const from = (o: Any, to: Any, points: P3[], sign: number, r: number) => {
      for (const [x, y, z] of points) {
        at.copy(o.p).addScaledVector(o.ax[0], x * o.h.x).addScaledVector(o.ax[1], y * o.h.y).addScaledVector(o.ax[2], z * o.h.z)
        const level = r + sign * this.s[3].copy(at).sub(o.p).dot(n)
        if (least - level > -0.004 && inside(to)) this.note(a, b, n, at, least - level, h)
      }
    }
    from(a, b, b.m ? grid : corners, 1, ra)
    if (b.m) from(b, a, grid, -1, rb)
    if (this.n === before && least > 0) {
      const r = this.s[3].copy(a.p).sub(b.p)
      at.copy(b.p)
      b.ax.forEach((x, i) => at.addScaledVector(x, clamp(r.dot(x), -b.h.getComponent(i), b.h.getComponent(i))))
      this.note(a, b, n, at, least, h)
    }
  }
  private note(a: Body, b: Any, n: THREE.Vector3, at: THREE.Vector3, deep: number, h: number) {
    const c = (this.pool[this.n] ??= newTouch(a, b))
    this.n++
    c.a = a
    c.b = b
    c.n.copy(n)
    c.t.set(Math.abs(n.x) > 0.7 ? 0 : 1, Math.abs(n.x) > 0.7 ? 1 : 0, 0).cross(n).normalize()
    c.s.crossVectors(n, c.t)
    c.ra.copy(at).sub(a.p)
    c.rb.copy(at).sub(b.p)
    c.jn = c.jt = c.js = 0
    const mass = (d: THREE.Vector3) => 1 / (a.m + b.m + a.i * this.s[3].crossVectors(c.ra, d).lengthSq() + (b.i ? b.i * this.s[3].crossVectors(c.rb, d).lengthSq() : 0))
    ;[c.mn, c.mt, c.ms] = [mass(c.n), mass(c.t), mass(c.s)]
    const v = this.speed(c, c.n)
    if (v < -1.1) this.hit(-v)
    c.want = Math.max(v < -0.55 ? -v * 0.26 : 0, deep < 0 ? deep / h : Math.min(0.9, (Math.max(0, deep - 0.0015) * 0.16) / h))
  }
  private speed(c: Touch, d: THREE.Vector3) {
    const { a, b, ra, rb } = c
    const r = this.s[3]
    let v = a.v.dot(d) + r.crossVectors(a.w, ra).dot(d)
    if (b.m) v -= b.v.dot(d) + r.crossVectors(b.w, rb).dot(d)
    return v
  }
  private kick(c: Touch, d: THREE.Vector3, j: number) {
    this.give(c.a, d, c.ra, j)
    if (c.b.m) this.give(c.b, d, c.rb, -j)
  }
  give(b: Any, d: THREE.Vector3, r: THREE.Vector3, j: number) {
    b.v.addScaledVector(d, j * b.m)
    b.w.addScaledVector(this.s[3].crossVectors(r, d), j * b.i)
  }
  private push(c: Touch) {
    const was = c.jn
    c.jn = Math.max(0, c.jn + (c.want - this.speed(c, c.n)) * c.mn)
    this.kick(c, c.n, c.jn - was)
    // what is carried slips past its neighbours and does not drag them up
    const most = c.jn * (this.carried && (c.a === this.carried || c.b === this.carried) && Math.abs(c.n.y) < 0.7 ? 0.02 : c.b.m ? 0.4 : 0.5)
    const t = c.jt
    c.jt = clamp(c.jt - this.speed(c, c.t) * c.mt, -most, most)
    this.kick(c, c.t, c.jt - t)
    const s = c.js
    c.js = clamp(c.js - this.speed(c, c.s) * c.ms, -most, most)
    this.kick(c, c.s, c.js - s)
  }
  /** a push at a point, as with a finger */
  poke(b: Body, at: THREE.Vector3, dir: THREE.Vector3, hard: number) {
    this.wake()
    this.give(b, dir, V().copy(at).sub(b.p), hard)
  }
  /** the soft dark under each */
  shade(floor: number) {
    for (const b of this.bodies) {
      const gap = Math.max(0, b.p.y - floor - SIDE / 2)
      b.under.position.set(b.p.x + gap * 0.1, floor + 0.004, b.p.z)
      b.under.rotation.y = Math.atan2(-b.ax[0].z, b.ax[0].x)
      b.under.scale.setScalar(1 + gap * 0.7)
      ;(b.under.material as THREE.MeshBasicMaterial).opacity = 0.62 * Math.max(0, 1 - gap * 1.5)
    }
  }
}
/** the shadow of the sun goes when a thing is taken, and comes back where it is left */
const sunlit = (k: Kit, all: Body[], w: { stale: boolean }) => {
  let on = true
  return (moving: boolean) => {
    if (on === !moving) return
    on = !moving
    for (const b of all) b.g.traverse((o) => o instanceof THREE.Mesh && (o.castShadow = on))
    if (k.alone || on) w.stale = true
  }
}

export const GATE: Record<number, (k: Kit) => void> = {
  // The niche beside the gate: a bench of concrete, a pocket lined with wood, and the morning as a strip of light that gets
  // shorter. A small child of bronze walks to a small gate, and the gate closes as the light runs out.
  6(k) {
    k.view = { eye: [0.02, 1.5, 2.15], aim: [-0.12, 1.0, -0.8] }
    const front = -0.89
    // the wall is thick, and things are let into it
    const wall = new THREE.Shape([new THREE.Vector2(-1.6, 0), new THREE.Vector2(1.7, 0), new THREE.Vector2(1.7, 2.7), new THREE.Vector2(-1.6, 2.7)])
    const cut = (x0: number, x1: number, y0: number, y1: number) => wall.holes.push(new THREE.Path([new THREE.Vector2(x0, y0), new THREE.Vector2(x0, y1), new THREE.Vector2(x1, y1), new THREE.Vector2(x1, y0)]))
    const [sx, s0, s1] = [-0.96, 0.62, 2.12]
    cut(sx - 0.24, sx + 0.24, s0 - 0.03, s1 + 0.03)
    cut(-0.5, -0.02, 0.98, 1.54)
    cut(0.3, 1.22, 0.82, 1.42)
    k.setting('wall', () => {
    k.solid(new THREE.ExtrudeGeometry(wall, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelOffset: -0.006, bevelSegments: 2 }), '#F6F0E4', [0, 0, front - 0.246], { of: 'plaster' })
    })
    k.setting('gone', () => {
    k.solid(slab(0.2, 2.1, 1.75, 1.6, 0, 0.02, 0.012), '#EFE7D8', [0, 0, 0], { of: 'plaster' })
    k.solid(join([slab(3.4, 0.07, 0.36, 0.05, 2.7, -1.01, 0.012), slab(0.3, 0.06, 1.84, 1.6, 2.1, 0.03, 0.012)]), C.stone, [0, 0, 0], { of: 'concrete' })
    k.solid(join([slab(3.1, 0.13, 0.02, -0.05, 0, front + 0.006, 0.004), slab(0.02, 0.13, 1.74, 1.493, 0, 0.02, 0.004)]), '#CDC5B8', [0, 0, 0], { of: 'concrete' })
    })
    // the bench: three castings, set back at the foot, boards on steel spacers
    const cast: G[] = []
    for (let i = 0; i < 3; i++) cast.push(slab(0.918, 0.33, 0.46, -1.02 + i * 0.93 + 0.06, 0.06, -0.645, 0.014), slab(0.86, 0.07, 0.38, -1.02 + i * 0.93 + 0.06, 0, -0.665, 0))
    k.solid(join(cast), '#E9E3D8', [0, 0, 0], { of: 'concrete' })
    k.solid(join([-1.2, -0.4, 0.4, 1.15].map((x) => slab(0.04, 0.016, 0.42, x, 0.39, -0.645, 0))), C.steel, [0, 0, 0], { of: 'steel' })
    k.solid(join([0, 1, 2, 3].map((i) => plank(2.74 - (i % 2) * 0.004, 0.036, 0.1, 0, 0.406, -0.808 + i * 0.109))), '#E3C79C', [0, 0, 0], { of: 'wood' })
    k.solid(join([-1.2, -0.4, 0.4, 1.15].flatMap((x) => [0, 1, 2, 3].map((i) => screw(x, 0.4415, -0.808 + i * 0.109, 0.007, true)))), C.steel, [0, 0, 0], { of: 'steel' })

    // the pocket: five boards, and in it what somebody forgot
    k.solid(join([plank(0.92, 0.6, 0.02, 0.76, 0.82, front - 0.2), plank(0.92, 0.025, 0.25, 0.76, 0.82, front - 0.1), plank(0.92, 0.025, 0.25, 0.76, 1.395, front - 0.1), plank(0.025, 0.55, 0.25, 0.3125, 0.845, front - 0.1), plank(0.025, 0.55, 0.25, 1.2075, 0.845, front - 0.1), plank(0.018, 0.55, 0.19, 0.86, 0.845, front - 0.1)]), '#E3C79C', [0, 0, 0], { of: 'wood' })
    const indoor = plants(k, 'potted_plant_04', [{ at: [1.04, 0.845, front - 0.08], size: 1.15, wide: 0.3 }])
    k.prop('watering_can_metal_01', 0.58, 0.845, front - 0.08, { turn: 1.9, size: 0.95 })

    // ---- the strip: a channel of aluminium, light behind milky polycarbonate
    const high = s1 - s0
    k.solid(join([slab(0.03, high + 0.06, 0.05, sx - 0.225, s0 - 0.03, front - 0.005, 0.003), slab(0.03, high + 0.06, 0.05, sx + 0.225, s0 - 0.03, front - 0.005, 0.003), slab(0.42, 0.03, 0.05, sx, s0 - 0.03, front - 0.005, 0.003), slab(0.42, 0.03, 0.05, sx, s1, front - 0.005, 0.003)]), '#D5D8D6', [0, 0, 0], { of: 'steel' })
    k.solid(join([[-1, 0], [1, 0], [-1, 1], [1, 1], [-1, 0.5], [1, 0.5]].map(([a, b]) => screw(sx + a * 0.225, s0 + 0.03 + b * (high - 0.06), front + 0.02, 0.007))), '#8F9492', [0, 0, 0], { of: 'steel' })
    // rows of little lamps, seen through the milk
    const c = document.createElement('canvas')
    ;[c.width, c.height] = [96, 352]
    const g2 = c.getContext('2d', FLAT)!
    const px = g2.createImageData(96, 352)
    for (let y = 0; y < 352; y++) for (let x = 0; x < 96; x++) {
      const [u, v] = [((x + 0.5) % 32) - 16, ((y + 0.5) % 32) - 16]
      const l = 196 + 59 * Math.exp(-(u * u + v * v) / 70)
      px.data.set([l, l, l, 255], (y * 96 + x) * 4)
    }
    g2.putImageData(px, 0, 0)
    const lamps = new THREE.CanvasTexture(c)
    const lit = k.solid(new THREE.BoxGeometry(0.42, high, 0.012), '#FFCF62', [sx, (s0 + s1) / 2, front - 0.012], { of: 'enamel', own: true })
    const uv = lit.geometry.getAttribute('uv')
    for (let i = 0; i < 4; i++) uv.setXY(16 + i, i % 2, i < 2 ? 1 : 0)
    Object.assign(own(lit), { emissiveMap: lamps, emissiveIntensity: 0.62, map: null })
    own(lit).emissive.set('#FFBE3D')
    own(lit).needsUpdate = true
    // the milk where the light is gone
    const milk = k.solid(new THREE.BoxGeometry(0.42, 1, 0.012).translate(0, -0.5, 0), '#EDE7D8', [sx, s1, front - 0.006], { of: 'enamel', own: true })
    // nine notches: five minutes each
    k.solid(join(Array.from({ length: 10 }, (_, i) => slab(i % 3 ? 0.014 : 0.024, 0.004, 0.003, sx + 0.225, s0 + (i / 9) * high - 0.002, front + 0.0195, 0))), '#5E625F', [0, 0, 0], { of: 'steel' })
    // what the hand holds: a bar that runs in the channel, a turned wooden knob
    const grip = new Kit()
    grip.solid(join([slab(0.5, 0.034, 0.02, 0, -0.017, 0.03, 0.008), slab(0.026, 0.07, 0.036, -0.237, -0.035, 0.016, 0.006), slab(0.026, 0.07, 0.036, 0.237, -0.035, 0.016, 0.006)]), '#C3C7C5', [0, 0, 0], { of: 'steel' })
    grip.solid(new THREE.LatheGeometry([[0, 0.075], [0.026, 0.073], [0.041, 0.06], [0.044, 0.045], [0.036, 0.026], [0.02, 0.014], [0.018, 0]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 32).rotateX(Math.PI / 2), C.red, [0, 0, 0.036], { of: 'enamel' })
    const bar = k.add(grip.group)
    bar.position.set(sx, 1.6, front)
    const underBar = stain(k, 0.5, 0.09, '#3A2A10', false, 0.4, true)
    // light falls out of it on the boards of the bench
    const spill = stain(k, 1.1, 0.5, '#FFD98A', true, 0, false)
    spill.position.set(sx, 0.4425, -0.64)

    // ---- the small gate, and the small one who has to be there in time
    const gx = -0.26
    k.solid(slab(0.47, 0.55, 0.01, gx, 0.985, front - 0.21, 0), '#F7DB6E', [0, 0, 0], { of: 'enamel' })
    k.solid(join([slab(0.49, 0.012, 0.23, gx, 0.976, front - 0.1, 0.002), slab(0.49, 0.012, 0.23, gx, 1.534, front - 0.1, 0.002), slab(0.012, 0.56, 0.23, gx - 0.24, 0.98, front - 0.1, 0.002), slab(0.012, 0.56, 0.23, gx + 0.24, 0.98, front - 0.1, 0.002)]), '#B9BDBB', [0, 0, 0], { of: 'steel' })
    const leaf = (s: number) => {
      const l = new Kit()
      l.solid(join([...Array.from({ length: 5 }, (_, i) => slab(0.007, 0.33, 0.007, -s * (0.02 + i * 0.0325), 0.02, 0, 0.002)), slab(0.168, 0.012, 0.01, -s * 0.084, 0.02, 0, 0.003), slab(0.168, 0.012, 0.01, -s * 0.084, 0.33, 0, 0.003), slab(0.168, 0.01, 0.01, -s * 0.084, 0.19, 0, 0.003), pipe(0.007, [0, 0, 0], [0, 0.39, 0], 10)]), '#F4F1EA', [0, 0, 0], { of: 'enamel' })
      l.group.position.set(gx + s * 0.231, 0.99, front - 0.012)
      l.group.scale.setScalar(1.35)
      return k.add(l.group)
    }
    const doors = [leaf(-1), leaf(1)]
    const small = new Kit()
    small.solid(join([
      new THREE.SphereGeometry(0.023, 18, 14).translate(0, 0.142, 0), new THREE.CapsuleGeometry(0.02, 0.042, 5, 14).scale(1, 1, 0.8).translate(0, 0.092, 0), new THREE.CapsuleGeometry(0.0085, 0.05, 4, 10).rotateZ(0.42).translate(0.012, 0.034, 0), new THREE.CapsuleGeometry(0.0085, 0.05, 4, 10).rotateZ(-0.42).translate(-0.012, 0.034, 0),
      new RoundedBoxGeometry(0.026, 0.05, 0.034, 2, 0.008).translate(-0.026, 0.098, 0), new THREE.CapsuleGeometry(0.0065, 0.038, 4, 8).rotateZ(0.9).translate(0.024, 0.092, 0.012), new THREE.CylinderGeometry(0.026, 0.028, 0.008, 20).translate(0, 0, 0),
    ]), '#9A6836', [0, 0, 0], { of: 'bronze' })
    const kid = k.add(small.group)
    k.solid(join([slab(0.52, 0.012, 0.07, -0.46, 0.968, front + 0.026, 0.003), ...[-0.68, -0.47].map((x) => screw(x, 0.962, front + 0.026, 0.006, true))]), '#9D7440', [0, 0, 0], { of: 'bronze' })

    // the planter, of enamelled steel, folded at its rim
    const [px0, pz] = [0.82, 0.42]
    k.solid(join([slab(1.36, 0.4, 0.42, px0, 0.03, pz, 0.012), slab(1.42, 0.03, 0.05, px0, 0.42, pz + 0.205, 0.006), slab(1.42, 0.03, 0.05, px0, 0.42, pz - 0.205, 0.006), slab(0.05, 0.03, 0.46, px0 - 0.685, 0.42, pz, 0.006), slab(0.05, 0.03, 0.46, px0 + 0.685, 0.42, pz, 0.006)]), '#A9CDB3', [0, 0, 0], { of: 'enamel' })
    k.solid(slab(1.28, 0.03, 0.36, px0, 0, pz, 0), C.dark, [0, 0, 0], { of: 'rubber' })
    k.solid(slab(1.32, 0.02, 0.36, px0, 0.415, pz, 0), '#5F5145', [0, 0, 0], { of: 'stone' })
    hedge(k, [{ x: 0.76, y: 0.43, z: pz - 0.04, w: 1.12, d: 0.29, h: 0.2 }], 430)
    const green = plants(k, 'flower_gazania', [{ at: [0.34, 0.44, pz + 0.08], size: 0.24, wide: 0.9 }, { at: [0.8, 0.45, pz + 0.12], size: 0.24, turn: 1.4, wide: 0.9 }, { at: [1.32, 0.43, pz + 0.05], size: 0.26, turn: 2.6, wide: 0.9 }])
    inLeaves(k, green.map((p) => p.g), green)

    // ---- how much of the morning is left
    let left = 0.72
    let [at, speed] = [0.72, 0]
    let [door, swing] = [1, 0]
    let held = false
    let lag = 0
    let shut = false
    let sung = 9
    const set = (y: number) => (left = clamp((y - s0) / high, 0, 1))
    k.hold([bar, lit, milk], {
      plane: 'wall',
      start: (p, m) => ((held = true), (lag = m === lit || m === milk ? 0 : s0 + at * high - p.y), set(p.y + lag)),
      move: (p) => set(p.y + lag),
      end: () => (held = false),
    })
    k.onTouch.push((p) => {
      if (Math.abs(p.x - sx) < 0.4 && p.y > s0 - 0.1 && p.z < -0.5) set(p.y), k.sound(Math.round(left * 9))
      else if (p.y > 0.8 && p.x > 0.85 && p.z < -0.5) rustle(indoor, p, 1.2, -1)
      else if (Math.abs(p.x - gx) < 0.3 && p.y > 0.9 && p.z < -0.5) (swing -= 3), k.sound(5)
    })
    each(k, (dt, t) => {
      if (!held) left = Math.max(0, left - dt / (k.alone ? 260 : 26))
      if (!k.alone && left <= 0 && door < 0.02 && (t | 0) % 6 === 0) left = 1
      // the bar follows the hand with its weight
      speed += ((left - at) * 210 - speed * 21) * dt
      at += speed * dt
      if (at < 0) (at = 0), (speed *= -0.3)
      if (at > 1) (at = 1), (speed *= -0.3)
      const y = s0 + at * high
      bar.position.y = y
      underBar.position.set(sx, y - 0.026, front + 0.003)
      milk.scale.y = Math.max(0.0005, s1 - y)
      own(lit).emissiveIntensity = 0.62 + (at < 0.16 ? Math.sin(t * 5) * 0.16 : 0)
      ;(spill.material as THREE.MeshBasicMaterial).opacity = 0.42 * Math.min(1, at * 1.6)
      const step = Math.round(at * 9)
      if (step !== sung && held) k.sound(step)
      sung = step
      // the little one hurries along the ledge, then goes in between the leaves
      const way = 1 - at
      const along = Math.min(1, way / 0.86)
      const into = clamp((way - 0.86) / 0.1, 0, 1)
      kid.position.set(-0.655 + along * 0.395, 0.984 + Math.abs(Math.sin(along * Math.PI * 9)) * 0.022 * (1 - into), front + 0.026 - into * 0.15)
      kid.rotation.y = into * 1.35
      kid.rotation.z = Math.sin(along * Math.PI * 18) * 0.07
      kid.scale.setScalar(1.6)
      // the leaves are heavy, and knock when they meet
      const open = at < 0.03 ? 0 : 0.3 + at * 1.15
      swing += ((open - door) * 46 - swing * 4.4) * dt
      door += swing * dt
      if (door < 0) (door = 0), (swing *= -0.42)
      if (door > 1.55) (door = 1.55), (swing *= -0.3)
      doors[0].rotation.y = -door
      doors[1].rotation.y = door
      if (at < 0.03 !== shut) (shut = at < 0.03), shut && k.sound(0, 'drum')
      const late = Math.round(at * 45)
      k.word = k.alone ? (late < 1 ? 'הזמן נגמר' : late === 1 ? 'עוד דקה אחת' : `עוד ${late} דקות`) : null
    })
    k.hot.push([sx, 1.7, front + 0.1], [0.6, 0.7, 0.66])
    k.play(14, [{ t: 0, x: -1.7, z: 1.2 }, { t: 1.4, x: -0.95, z: -0.12, turn: Math.PI, do: 'reach' }, { t: 2, x: -0.95, z: -0.12, turn: Math.PI, do: 'reach', hit: [sx, 1.45, front] }, { t: 3, x: -0.95, z: -0.12, turn: Math.PI }, { t: 4, x: -0.35, z: -0.42, turn: 0, do: 'sit' }, { t: 11.5, x: -0.35, z: -0.42, turn: 0, do: 'sit' }, { t: 12, x: -0.35, z: 0.4, turn: 0 }])
    k.play(20, [{ t: 0, x: 0.75, z: -0.42, turn: 0, do: 'sit' }, { t: 19.9, x: 0.75, z: -0.42, turn: 0, do: 'sit' }], { kind: 1 })
  },

  // The walk, as a map of enamelled steel on the fence of the school. Tokens with a magnet in them say how it was: a heart, a
  // spiky star, a question mark. A steel ball lies in the groove of the way and runs after the magnet.
  8(k) {
    k.view = { eye: [0.1, 1.5, 2.0], aim: [0, 1.02, -0.5] }
    const face = -0.46
    const [x0, x1, y0, y1] = [-1.75, 1.15, 0.52, 1.8]
    // the fence that was here before
    const bars: G[] = Array.from({ length: 27 }, (_, i) => slab(0.02, 1.72, 0.02, -1.98 + i * 0.13, 0.1, -0.68, 0.003))
    for (const y of [0.2, 1.7]) bars.push(slab(3.5, 0.045, 0.03, -0.3, y, -0.68, 0.004))
    k.host(() => k.solid(join(bars), '#E8E5DE', [0, 0, 0], { of: 'enamel' }))
    const posts: G[] = []
    for (const x of [-1.55, -0.3, 0.95]) {
      posts.push(slab(0.07, 1.96, 0.05, x, 0, -0.615, 0.006), slab(0.2, 0.012, 0.18, x, 0, -0.6, 0.003))
      for (const a of [-1, 1]) for (const b of [-1, 1]) posts.push(new THREE.CylinderGeometry(0.011, 0.011, 0.018, 6).translate(x + a * 0.075, 0.02, -0.6 + b * 0.065))
      for (const y of [0.75, 1.55]) posts.push(slab(0.11, 0.05, 0.07, x, y, -0.56, 0.004))
    }
    posts.push(slab(x1 - x0 + 0.1, 0.025, 0.16, (x0 + x1) / 2, 1.86, -0.5, 0.004), ...[-1.55, -0.3, 0.95].map((x) => slab(0.05, 0.06, 0.05, x, 1.81, -0.57, 0.004)))
    k.solid(join(posts), '#B9BEBC', [0, 0, 0], { of: 'steel' })

    // the sheet: folded back at its edge, held by eight screws
    const sheet = k.solid(slab(x1 - x0, y1 - y0, 0.05, (x0 + x1) / 2, y0, face - 0.025, 0.018), '#F7F3EA', [0, 0, 0], { of: 'enamel' })
    const w = watch(k, sheet)
    k.solid(join([x0 + 0.06, (x0 + x1) / 2, x1 - 0.06].flatMap((x) => [y0 + 0.05, y1 - 0.05].map((y) => screw(x, y, face, 0.013)))), C.steel, [0, 0, 0], { of: 'steel' })
    const u = (x: number, y: number) => new THREE.Vector2(x0 + x, y0 + y)
    /** a band along a line, as wide as said, standing a little out of the sheet */
    const band = (line: THREE.Vector2[], wide: number, thick: number, z = face) => {
      const l: THREE.Vector2[] = []
      const r: THREE.Vector2[] = []
      line.forEach((p, i) => {
        const d = line[Math.min(line.length - 1, i + 1)].clone().sub(line[Math.max(0, i - 1)]).normalize()
        l.push(new THREE.Vector2(p.x - d.y * wide * 0.5, p.y + d.x * wide * 0.5))
        r.push(new THREE.Vector2(p.x + d.y * wide * 0.5, p.y - d.x * wide * 0.5))
      })
      return new THREE.ExtrudeGeometry(new THREE.Shape([...l, ...r.reverse()]), { depth: thick, bevelEnabled: false }).translate(0, 0, z)
    }
    const spline = (p: THREE.Vector2[], n: number) => new THREE.SplineCurve(p).getSpacedPoints(n)
    const road = spline([u(0.03, 0.5), u(0.8, 0.53), u(1.6, 0.47), u(2.3, 0.44), u(2.87, 0.52)], 40)
    const side = spline([u(1.72, 0.47), u(1.76, 0.8), u(1.7, 1.24)], 20)
    k.solid(join([band(road, 0.16, 0.002), band(side, 0.13, 0.002)]), '#C9C5BC', [0, 0, 0], { of: 'enamel' })
    k.solid(join([band(spline([u(0.05, 1.12), u(0.5, 1.17), u(0.95, 1.1)], 14), 0.17, 0.002), band(spline([u(2.05, 0.18), u(2.4, 0.2), u(2.8, 0.17)], 12), 0.22, 0.002)]), '#CFE3D2', [0, 0, 0], { of: 'enamel' })
    // two crossings
    const zebra: G[] = []
    for (let i = 0; i < 5; i++) zebra.push(slab(0.02, 0.13, 0.002, x0 + 1.12 + i * 0.036, y0 + 0.445, face + 0.003, 0), slab(0.11, 0.019, 0.002, x0 + 1.745, y0 + 0.77 + i * 0.034, face + 0.003, 0))
    k.solid(join(zebra), '#FBF8F0', [0, 0, 0], { of: 'enamel' })
    // the way: a raised line with a groove in it
    const way = spline([u(0.3, 0.3), u(0.5, 0.35), u(0.85, 0.37), u(1.14, 0.4), u(1.19, 0.52), u(1.22, 0.68), u(1.42, 0.8), u(1.75, 0.84), u(2.05, 0.8), u(2.3, 0.7), u(2.52, 0.74)], 160)
    k.solid(join([band(way, 0.046, 0.009), ...[way[0], way[160]].map((p) => new THREE.CylinderGeometry(0.036, 0.036, 0.011, 28).rotateX(Math.PI / 2).translate(p.x, p.y, face + 0.0055))]), C.walk, [0, 0, 0], { of: 'enamel' })
    k.solid(band(way, 0.017, 0.0006, face + 0.009), '#7E3E1C', [0, 0, 0], { of: 'enamel' })
    // the houses, pressed out of the sheet
    const houses: [number, number, number, number, string, number][] = [
      [0.08, 0.1, 0.17, 0.26, '#E7DBC6', 3], [0.45, 0.06, 0.24, 0.2, '#DDD3C2', 2], [0.75, 0.05, 0.15, 0.25, '#E9C9BE', 3], [0.96, 0.07, 0.22, 0.18, '#E7DBC6', 2], [1.32, 0.08, 0.2, 0.27, '#D8D6CC', 3], [1.6, 0.06, 0.25, 0.2, '#E9DFCB', 2],
      [0.14, 0.7, 0.22, 0.26, '#DCD4C4', 3], [0.46, 0.68, 0.16, 0.33, '#E9DFCB', 4], [0.72, 0.7, 0.24, 0.22, '#E9C9BE', 2], [1.27, 0.93, 0.26, 0.2, '#DDD3C2', 2], [1.05, 0.95, 0.15, 0.24, '#E7DBC6', 3], [2.0, 0.93, 0.18, 0.22, '#D8D6CC', 2],
    ]
    const tint = new Map<string, G[]>()
    const panes: G[] = []
    for (const [x, y, wide, high, colour, rows] of houses) {
      tint.set(colour, [...(tint.get(colour) ?? []), slab(wide, high, 0.022, x0 + x + wide / 2, y0 + y, face + 0.009, 0.005)])
      const n = Math.round(wide / 0.075)
      for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) panes.push(slab(0.03, 0.036, 0.003, x0 + x + ((i + 0.5) / n) * wide, y0 + y + ((r + 0.5) / rows) * high - 0.016, face + 0.0195, 0))
    }
    // the school: longer, with a yellow band and its gate
    tint.set('#EFE7D8', [slab(0.46, 0.24, 0.026, x0 + 2.55, y0 + 0.9, face + 0.011, 0.005)])
    for (let i = 0; i < 6; i++) panes.push(slab(0.045, 0.05, 0.003, x0 + 2.37 + i * 0.072, y0 + 1.055, face + 0.0235, 0))
    for (const [colour, gs] of tint) k.solid(join(gs), colour, [0, 0, 0], { of: 'enamel' })
    k.solid(join(panes), '#8E979B', [0, 0, 0], { of: 'enamel' })
    k.solid(join([slab(0.46, 0.04, 0.004, x0 + 2.55, y0 + 0.99, face + 0.0245, 0), slab(0.09, 0.09, 0.012, x0 + 0.16, y0 + 0.1, face + 0.018, 0.003)]), '#EBC552', [0, 0, 0], { of: 'enamel' })
    k.solid(join([[0.1, 1.13, 0.05], [0.24, 1.16, 0.062], [0.4, 1.15, 0.045], [0.56, 1.17, 0.06], [0.72, 1.14, 0.05], [0.88, 1.12, 0.058], [2.02, 0.2, 0.055], [2.18, 0.17, 0.045], [2.33, 0.22, 0.066], [2.52, 0.18, 0.05], [2.7, 0.2, 0.06], [1.93, 0.66, 0.036], [2.2, 0.58, 0.036], [0.66, 0.27, 0.034], [1.5, 0.66, 0.038]].map(([x, y, r]) => new THREE.SphereGeometry(r, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1).rotateX(Math.PI / 2).translate(x0 + x, y0 + y, face - 0.001))), '#8FB391', [0, 0, 0], { of: 'enamel' })

    // ---- the tray: polished concrete with a basin and a drain, and the three signs on a red plate
    const [tx, tz, tw, td, top] = [0.62, 0.12, 0.84, 0.46, 0.8]
    const deep = 0.045
    const outer = new THREE.Shape()
    const rounded = (s: THREE.Path, a: number, b: number, r: number) => (s.moveTo(-a + r, -b), s.lineTo(a - r, -b), s.quadraticCurveTo(a, -b, a, -b + r), s.lineTo(a, b - r), s.quadraticCurveTo(a, b, a - r, b), s.lineTo(-a + r, b), s.quadraticCurveTo(-a, b, -a, b - r), s.lineTo(-a, -b + r), s.quadraticCurveTo(-a, -b, -a + r, -b), s)
    rounded(outer, tw / 2, td / 2, 0.03)
    outer.holes.push(rounded(new THREE.Path(), tw / 2 - 0.045, td / 2 - 0.045, 0.05))
    const rim = new THREE.ExtrudeGeometry(outer, { depth: deep + 0.01, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelOffset: -0.005, bevelSegments: 2, curveSegments: 8 }).rotateX(-Math.PI / 2).translate(tx, top - deep - 0.015, tz)
    const block = k.solid(join([rim, slab(tw - 0.006, top - deep - 0.05, td - 0.006, tx, 0.05, tz, 0.02), slab(tw - 0.09, 0.05, td - 0.09, tx, 0, tz, 0)]), '#DDD6CA', [0, 0, 0], { of: 'concrete', own: true })
    own(block).roughness = 0.55
    own(block).envMapIntensity = 0.5
    k.solid(join([new THREE.TorusGeometry(0.034, 0.004, 8, 28).rotateX(Math.PI / 2), ...[-0.02, -0.007, 0.007, 0.02].map((z) => slab(0.056, 0.003, 0.005, 0, 0, z, 0))]), C.steel, [tx, top - deep + 0.002, tz], { of: 'steel' })
    k.solid(new THREE.CylinderGeometry(0.032, 0.032, 0.002, 24), '#3B3835', [tx, top - deep + 0.0015, tz], { of: 'rubber' })

    // ---- the tokens
    const R = 0.062
    const T = 0.026
    const disc = new THREE.LatheGeometry([[0, 0], [R - 0.005, 0], [R - 0.001, 0.003], [R, 0.008], [R, T - 0.009], [R - 0.003, T - 0.003], [R - 0.009, T], [R - 0.014, T - 0.002], [0, T - 0.003]].map(([r, y]) => new THREE.Vector2(r, y)), 40).rotateX(Math.PI / 2)
    const heart = new THREE.Shape()
    heart.moveTo(0, -0.032)
    heart.bezierCurveTo(-0.05, 0.002, -0.034, 0.036, -0.014, 0.03)
    heart.bezierCurveTo(-0.005, 0.028, 0, 0.02, 0, 0.015)
    heart.bezierCurveTo(0, 0.02, 0.005, 0.028, 0.014, 0.03)
    heart.bezierCurveTo(0.034, 0.036, 0.05, 0.002, 0, -0.032)
    const raise = { depth: 0.004, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.002, bevelSegments: 3, curveSegments: 14 }
    const star = kerf(Array.from({ length: 18 }, (_, i) => [Math.sin((i / 18) * Math.PI * 2) * (i % 2 ? 0.02 : 0.036), Math.cos((i / 18) * Math.PI * 2) * (i % 2 ? 0.02 : 0.036)] as [number, number]), 0.005, 0, 0, T - 0.004)
    const hook = new THREE.CatmullRomCurve3([V(-0.018, 0.012), V(-0.013, 0.026), V(0.002, 0.032), V(0.017, 0.022), V(0.013, 0.007), V(0.001, -0.002), V(0, -0.013)])
    const signs = [new THREE.ExtrudeGeometry(heart, raise).translate(0, 0.001, T - 0.004), star, join([new THREE.TubeGeometry(hook, 30, 0.0062, 8), ...[hook.points[0], hook.points[6]].map((p) => new THREE.SphereGeometry(0.0062, 10, 8).translate(p.x, p.y, 0)), new THREE.SphereGeometry(0.0072, 12, 8).translate(0, -0.028, 0)]).translate(0, 0, T - 0.001)]
    const [skins, reliefs] = [['#EFC94F', '#D66F77', '#8DBF9B'], ['#FBEBB2', '#F6CFCF', '#DDF0E0']]
    // the key: the three signs stand on the plate, each over its own tokens
    const plate = new Kit()
    plate.solid(join([slab(tw - 0.06, 0.17, 0.014, 0, 0, 0, 0.005), slab(tw - 0.06, 0.014, 0.05, 0, 0, 0.018, 0.004)]), '#CF6D75', [0, 0, 0], { of: 'enamel' })
    const cols = [-0.25, 0, 0.25]
    signs.forEach((s, i) => plate.solid(s.clone().translate(0, 0, -T).scale(1.35, 1.35, 1.35), i === 1 ? '#F6CFCF' : ['#F2D264', '', '#A9D3B4'][i], [cols[i], 0.092, 0.012], { of: 'enamel' }))
    plate.solid(join([-1, 1].map((s) => screw(s * 0.355, 0.085, 0.007, 0.009))), C.steel, [0, 0, 0], { of: 'steel' })
    plate.group.position.set(tx, top - 0.004, tz - td / 2 + 0.024)
    plate.group.rotation.x = -0.14
    k.add(plate.group)

    type Token = { g: THREE.Group; kind: number; p: THREE.Vector3; v: THREE.Vector3; mode: 'wall' | 'hand' | 'air' | 'rest' | 'fly'; home: THREE.Vector3; spin: number; flat: number; tilt: [number, number]; tv: [number, number]; from: THREE.Vector3; to: THREE.Vector3; f: number; under: THREE.Mesh; mine: boolean; fresh: number; tumble: number }
    const base = top - deep
    const tokens: Token[] = []
    const make = (kind: number, p: P3, mode: Token['mode'], spin: number) => {
      const t = new Kit()
      const skin = t.solid(disc, skins[kind], [0, 0, 0], { of: 'rubber', own: true })
      Object.assign(own(skin), { map: null, roughnessMap: null, roughness: 0.58 })
      own(skin).normalScale.setScalar(0.12)
      const sign = t.solid(signs[kind], reliefs[kind], [0, 0, 0], { of: 'paper' })
      skin.castShadow = sign.castShadow = false
      const g = k.add(new THREE.Group())
      g.add(t.group)
      tokens.push({ g, kind, p: V(...p), v: V(), mode, home: V(...p), spin, flat: mode === 'wall' ? 0 : 1, tilt: [0, 0], tv: [0, 0], from: V(), to: V(), f: 0, under: stain(k, 0.17, 0.17, '#2E2822', true, 0.5, true), mine: false, fresh: 0, tumble: 0 })
    }
    // what other children thought of it, these days
    ;([[0, 0.62, 0.45], [2, 1.0, 0.56], [1, 1.31, 0.55], [1, 1.6, 0.93], [0, 2.05, 0.68], [0, 2.44, 0.58], [2, 1.86, 1.05], [0, 0.34, 1.12], [1, 1.45, 0.38]] as P3[]).forEach(([kind, x, y], i) => make(kind, [x0 + x, y0 + y, face + 0.011], 'wall', (((i * 7) % 9) - 4) * 0.05))
    for (let c = 0; c < 3; c++) for (let i = 0; i < 4; i++) make(c, [tx + cols[c] + [-0.055, 0.062, -0.02, 0.03][i], base + (i > 2 ? T + 0.002 : 0.001), tz + [-0.075, -0.035, 0.09, 0.02][i]], 'rest', ((i * 5 + c * 3) % 7) - 3)

    const [toWall, toFlat, q, q2] = [new THREE.Quaternion(), new THREE.Quaternion().setFromAxisAngle(V(1), -Math.PI / 2), new THREE.Quaternion(), new THREE.Quaternion()]
    const e = new THREE.Euler()
    let hand: Token | null = null
    let first = true
    const [spot, ray, aim] = [V(), V(), V()]
    const onSheet = (x: number, y: number) => x > x0 + 0.02 && x < x1 - 0.02 && y > y0 + 0.02 && y < y1 - 0.02
    const overTray = (x: number, z: number, m = 0) => Math.abs(x - tx) < tw / 2 + m && Math.abs(z - tz) < td / 2 + m
    /** where the finger wants it: over the tray, or before the sheet */
    const wish = () => {
      ray.copy(spot).sub(w.eye).normalize()
      const s = (top + 0.1 - w.eye.y) / ray.y
      const [hx, hz] = [w.eye.x + ray.x * s, w.eye.z + ray.z * s]
      if (s > 0 && overTray(hx, hz, 0.03) && hz > tz - td / 2 + 0.04) return aim.set(hx, top + 0.1, hz), 1
      const f = (face + 0.085 - w.eye.z) / ray.z
      aim.copy(w.eye).addScaledVector(ray, f)
      aim.y = Math.max(0.08, aim.y)
      return 0
    }
    const count = () => tokens.filter((o) => o.mode === 'wall').length
    const fly = (o: Token, to: THREE.Vector3) => ((o.mode = 'fly'), o.from.copy(o.p), o.to.copy(to), (o.f = 0))
    const nearest3 = (p: THREE.Vector3, far: number, of = tokens) => of.reduce<Token | null>((b, o) => (o.p.distanceTo(p) < Math.min(far, b ? b.p.distanceTo(p) : 9) ? o : b), null)
    k.hold([sheet, block, ...tokens.map((o) => o.g)], {
      plane: 'wall',
      start: (p, m) => {
        hand = nearest3(p, 0.13) ?? (m === block && p.y > base - 0.02 ? nearest3(p, 0.6) : null)
        if (!hand) return
        spot.copy(p)
        first = true
        k.sound(3 + hand.kind * 2)
      },
      move: (p) => {
        if (!hand) return
        spot.copy(p)
        if (first) (first = false), (hand.mode = 'hand'), (hand.mine = true)
      },
      end: () => {
        const o = hand
        hand = null
        if (!o || o.mode !== 'hand') return
        const flat = wish()
        o.v.clampLength(0, 3.2)
        if (!flat && onSheet(o.p.x + o.v.x * 0.04, o.p.y + o.v.y * 0.04) && o.p.z < face + 0.4) (o.mode = 'wall'), (o.fresh = 1), (o.v.z = -0.4)
        else (o.mode = 'air'), (o.tumble = clamp(o.v.x * 4, -9, 9) || 2)
      },
    })
    let turn = 0
    k.onTouch.push((p) => {
      if (p.z > -0.2 || !onSheet(p.x, p.y)) return
      const here = nearest3(p, 0.09, tokens.filter((o) => o.mode === 'wall'))
      // one that is there already: it only rocks; the child who shows it takes it back to the tray
      if (here && !k.alone && here.home.z > -0.2) return fly(here, here.home)
      if (here) return void ((here.tv[0] += 6), (here.tv[1] += 4), k.sound(2))
      const rest = tokens.filter((o) => o.mode === 'rest' && o.p.y > base - 0.02 && overTray(o.p.x, o.p.z))
      const o = rest[(turn += 5) % Math.max(1, rest.length)]
      if (o) (o.mine = k.alone), fly(o, aim.set(p.x, p.y, face + 0.05))
    })

    // the ball in the groove
    const ball = k.ball(0.0155, '#E6E8E7', 0, 0, 0, { of: 'steel' })
    let [ds, dv] = [18, 0]
    const long = way.slice(1).reduce((s, p, i) => s + p.distanceTo(way[i]), 0)
    let pull: Token | null = null
    let away = 0
    let said = -1
    each(k, (dt) => {
      pull = null
      for (const o of tokens) {
        if (o === hand && o.mode === 'hand') {
          const flat = wish()
          const [vx, vy, vz] = [o.v.x, o.v.y, o.v.z]
          o.v.x += ((aim.x - o.p.x) * 420 - vx * 34) * dt
          o.v.y += ((aim.y - o.p.y) * 420 - vy * 34) * dt
          o.v.z += ((aim.z - o.p.z) * 300 - vz * 30) * dt
          o.p.addScaledVector(o.v, dt)
          o.flat += (flat - o.flat) * (1 - Math.exp(-dt * 10))
          // it hangs back a little behind the hand
          o.tilt[0] += (clamp(o.v.x * 0.22, -0.5, 0.5) - o.tilt[0]) * (1 - Math.exp(-dt * 12))
          o.tilt[1] += (clamp(-o.v.y * 0.22, -0.5, 0.5) - o.tilt[1]) * (1 - Math.exp(-dt * 12))
          if (!flat) pull = o
        } else if (o.mode === 'fly') {
          o.f = Math.min(1, o.f + dt / 0.62)
          const s = o.f * o.f * (3 - 2 * o.f)
          const back = o.to.z > -0.2
          o.p.lerpVectors(o.from, o.to, s)
          o.p.y += Math.sin(s * Math.PI) * 0.16
          o.p.z += Math.sin(s * Math.PI) * 0.1
          o.flat += ((back ? 1 : 0) - o.flat) * (1 - Math.exp(-dt * 9))
          if (o.f >= 1) back ? ((o.mode = 'air'), o.v.set(0, 0, 0)) : ((o.mode = 'wall'), (o.fresh = 1), o.v.set(0, 0, -0.3))
          if (!back) pull = o
        } else if (o.mode === 'wall') {
          // the magnet takes it: faster and faster, a knock, and it rocks until it is still
          const z = face + 0.0015
          if (o.p.z > z) {
            o.v.z -= 26 * dt
            o.p.z += o.v.z * dt
            o.p.x += o.v.x * dt * 0.4
            o.p.y += o.v.y * dt * 0.4
            if (o.p.z <= z) {
              if (o.fresh > 0) (o.tv[0] += clamp(o.v.x * 5, -9, 9) + 5), (o.tv[1] += clamp(-o.v.y * 5, -9, 9) + 4), k.sound(7 + o.kind * 2, 'bell'), (o.fresh = 0)
              if (k.alone && o.mine) said = count()
              o.p.z = z
              o.v.set(0, 0, 0)
            }
          }
          o.flat += -o.flat * (1 - Math.exp(-dt * 18))
          // two magnets do not share a place: they push each other off
          for (const b of tokens) if (b !== o && b.mode === 'wall') {
            const [dx, dy] = [o.p.x - b.p.x, o.p.y - b.p.y]
            const d = Math.hypot(dx, dy) || 0.001
            if (d < R * 2 + 0.006) (o.p.x += (dx / d) * (R * 2 + 0.006 - d) * 0.14), (o.p.y += (dy / d) * (R * 2 + 0.006 - d) * 0.14)
          }
          o.p.x = clamp(o.p.x, x0 + R, x1 - R)
          o.p.y = clamp(o.p.y, y0 + R, y1 - R)
        } else if (o.mode === 'air') {
          o.v.y -= 9.81 * dt
          o.p.addScaledVector(o.v, dt)
          if (o.p.z < face + 0.03 && o.p.y > y0 && o.p.x > x0 && o.p.x < x1) (o.p.z = face + 0.03), (o.v.z = Math.abs(o.v.z) * 0.3 + 0.5)
          o.p.z = clamp(o.p.z, -0.44, 0.95)
          o.p.x = clamp(o.p.x, -2.2, 1.7)
          const tray = overTray(o.p.x, o.p.z) && o.p.y > base - 0.06
          if (tray) (o.p.x = clamp(o.p.x, tx - tw / 2 + 0.112, tx + tw / 2 - 0.112)), (o.p.z = clamp(o.p.z, tz - td / 2 + 0.125, tz + td / 2 - 0.112))
          let floor = tray ? base + 0.001 : 0.003
          for (const b of tokens) if (b !== o && b.mode === 'rest' && Math.hypot(b.p.x - o.p.x, b.p.z - o.p.z) < R * 1.5 && b.p.y < o.p.y + 0.012) floor = Math.max(floor, b.p.y + T + 0.001)
          o.flat += (1 - o.flat) * (1 - Math.exp(-dt * 5))
          o.tilt[0] += o.tumble * dt
          if (o.p.y < floor) {
            o.p.y = floor
            if (o.v.y < -0.5) (o.v.y *= -0.34), (o.v.x *= 0.6), (o.v.z *= 0.6), (o.tv[0] = o.tumble), (o.tv[1] = 3), (o.tumble = 0), k.sound(1 + o.kind)
            else (o.mode = 'rest'), o.v.set(0, 0, 0)
          }
        } else o.flat = 1
        if (o.mode !== 'hand' && !o.tumble) for (const i of [0, 1]) {
          o.tv[i] += (-o.tilt[i] * 620 - o.tv[i] * 9) * dt
          o.tilt[i] += o.tv[i] * dt
          if (o.mode !== 'fly') o.tilt[i] = clamp(o.tilt[i], -0.35, 0.35)
        }
        // the sign comes upright in the hand, or nearly
        if (o.mode !== 'rest' && o.mode !== 'air') o.spin += (clamp(o.spin, -0.22, 0.22) - o.spin) * (1 - Math.exp(-dt * 9))
        q.slerpQuaternions(toWall, toFlat, o.flat).multiply(q2.setFromEuler(e.set(o.tilt[1], o.tilt[0], o.spin)))
        o.g.position.copy(o.p)
        // rocking on its edge, it does not go into what is under it
        const lift = (Math.abs(o.tilt[0]) + Math.abs(o.tilt[1])) * R * 0.5
        if (o.mode === 'wall') o.g.position.z += Math.min(0.02, lift)
        else if (o.mode === 'rest') o.g.position.y += Math.min(0.02, lift)
        o.g.quaternion.copy(q)
        // its shadow, on the sheet, in the tray or on the ground
        const m = o.under.material as THREE.MeshBasicMaterial
        const before = o.flat < 0.5 && onSheet(o.p.x, o.p.y)
        const gap = before ? o.p.z - face : Math.max(0, o.p.y - (overTray(o.p.x, o.p.z) ? base : 0))
        if (before) o.under.rotation.x = 0, o.under.position.set(o.p.x + 0.012 + gap * 0.35, o.p.y - 0.014 - gap * 0.55, face + 0.0125)
        else o.under.rotation.x = -Math.PI / 2, o.under.position.set(o.p.x + 0.008, (overTray(o.p.x, o.p.z) ? base : 0) + 0.0035, o.p.z + 0.008)
        o.under.scale.setScalar(1 + gap * 1.6)
        m.opacity = 0.6 * clamp(1 - gap * 2.2, 0, 1)
      }
      // the steel ball: down by its weight, after a magnet when one is near
      const i = clamp(Math.round(ds), 1, 159)
      const slope = (way[i + 1].y - way[i - 1].y) / way[i + 1].distanceTo(way[i - 1])
      dv -= slope * 5.5 * dt * (160 / long)
      const o = pull as Token | null
      if (o) {
        let [b, d] = [0, 9]
        way.forEach((p, j) => { const l = Math.hypot(p.x - o.p.x, p.y - o.p.y); if (l < d) (d = l), (b = j) })
        if (d < 0.3) dv += clamp((b - ds) * 60, -1500, 1500) * (1 - d / 0.3) * dt, (dv *= 1 - 5 * dt)
      }
      dv *= 1 - 1.5 * dt
      ds += dv * dt
      if (ds < 0) (ds = 0), (dv *= -0.4)
      if (ds > 160) (ds = 160), (dv *= -0.4)
      const [a, b] = [way[Math.floor(ds)], way[Math.min(160, Math.floor(ds) + 1)]]
      const f = ds % 1
      ball.position.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, face + 0.021)
      ball.rotation.z = -ds * 0.6
      // long after she left, somebody puts the ones from the ground back
      away = k.alone ? 0 : away + dt
      if (away > 25) for (const o of tokens) {
        const lost = o.mode === 'rest' && o.p.y < 0.2
        const many = o.mode === 'wall' && o.mine && tokens.filter((x) => x.mode === 'rest').length < 5
        if ((lost || many) && o.home.z > -0.2) (o.mine = false), fly(o, V().copy(o.home).add(V(0, 0.08, 0)))
      }
      k.word = !k.alone || said < 0 ? null : `${count()} סימונים על המפה`
      if (!k.alone) said = -1
    })
    k.hot.push([tx - 0.25, top + 0.04, tz + 0.05], [-0.4, 1.25, face + 0.05])
    k.play(13, [{ t: 0, x: 0.62, z: 1.3 }, { t: 1, x: 0.62, z: 0.68, turn: Math.PI, do: 'low' }, { t: 2, x: 0.62, z: 0.68, turn: Math.PI }, { t: 3, x: -0.15, z: 0.12, turn: Math.PI, do: 'reach' }, { t: 3.6, x: -0.15, z: 0.12, turn: Math.PI, do: 'reach', hit: [-0.2, 1.1, face] }, { t: 4.6, x: -0.15, z: 0.12, turn: Math.PI }, { t: 5.6, x: 0.62, z: 0.68, turn: Math.PI, do: 'low' }, { t: 6.4, x: 0.62, z: 0.68, turn: Math.PI }, { t: 7.8, x: -1.1, z: 0.05, turn: Math.PI, do: 'reach' }, { t: 8.4, x: -1.1, z: 0.05, turn: Math.PI, do: 'reach', hit: [-1.12, 1.12, face] }, { t: 11, x: -1.1, z: 0.05, turn: Math.PI }])
  },

  // A corner for those who wait with a child: planting on two sides, a bench round a green floor, a yellow cube that anyone may
  // push about, and a lamp with a cord for the dark mornings.
  10(k) {
    k.view = { eye: [0.3, 1.62, 2.75], aim: [0.02, 0.98, -0.5] }
    const F = 0.05
    // the floor: poured rubber in a steel edge
    const ground = k.solid(slab(4.1, F, 2.2, 0, 0, -0.1, 0.004), '#C0D2AE', [0, 0, 0], { of: 'rubber' })
    k.solid(join([slab(4.16, F + 0.004, 0.012, 0, 0, 1.006, 0.002), slab(0.012, F + 0.004, 2.2, 2.056, 0, -0.1, 0.002)]), C.steel, [0, 0, 0], { of: 'steel' })
    const w = watch(k, ground)
    // the planters, panel by panel
    const H = 0.8
    const shell: G[] = []
    const joints: G[] = []
    for (let i = 0; i < 4; i++) shell.push(slab(1.016, H - 0.05, 0.32, -1.53 + i * 1.02, F, -1.04, 0.01)), joints.push(screw(-1.98 + i * 1.02, H - 0.09, -0.8795, 0.008), screw(-1.08 + i * 1.02, H - 0.09, -0.8795, 0.008))
    for (let i = 0; i < 2; i++) shell.push(slab(0.32, H - 0.05, 0.93, -1.88, F, -0.41 + i * 0.934, 0.01))
    shell.push(slab(4.12, 0.03, 0.045, 0, H, -0.9, 0.006), slab(4.12, 0.03, 0.045, 0, H, -1.18, 0.006), slab(0.045, 0.03, 0.33, 2.02, H, -1.04, 0.006), slab(0.045, 0.03, 1.94, -1.74, H, 0.06, 0.006), slab(0.045, 0.03, 2.2, -2.02, H, -0.08, 0.006), slab(0.33, 0.03, 0.045, -1.88, H, 1.01, 0.006))
    k.solid(join(shell), '#A5CBB0', [0, 0, 0], { of: 'enamel' })
    k.solid(join(joints), C.steel, [0, 0, 0], { of: 'steel' })
    k.solid(join([slab(4, 0.02, 0.26, 0, H - 0.005, -1.04, 0), slab(0.26, 0.02, 1.95, -1.88, H - 0.005, 0.03, 0)]), '#5C4E42', [0, 0, 0], { of: 'stone' })
    // the bench: castings with a foot set back, boards on them
    const cast: G[] = []
    for (let i = 0; i < 3; i++) cast.push(slab(1.05, 0.31, 0.44, -0.75 + i * 1.062 + 0.02, F + 0.05, -0.65, 0.013), slab(1, 0.06, 0.36, -0.75 + i * 1.062 + 0.02, F, -0.68, 0))
    for (let i = 0; i < 2; i++) cast.push(slab(0.42, 0.31, i ? 0.8 : 0.99, -1.505, F + 0.05, i ? 0.545 : -0.36, 0.013), slab(0.35, 0.06, i ? 0.76 : 0.95, -1.53, F, i ? 0.545 : -0.36, 0))
    k.solid(join(cast), '#E9E3D8', [0, 0, 0], { of: 'concrete' })
    const boards: G[] = []
    for (let i = 0; i < 4; i++) boards.push(plank(3.12, 0.036, 0.098, 0.28, F + 0.37, -0.81 + i * 0.106), plank(0.098, 0.036, 1.78, -1.665 + i * 0.106, F + 0.37, 0.06))
    k.solid(join(boards), '#E3C79C', [0, 0, 0], { of: 'wood' })
    k.solid(join([...[-1.1, -0.2, 0.85, 1.7].flatMap((x) => [0, 1, 2, 3].map((i) => screw(x, F + 0.4055, -0.81 + i * 0.106, 0.0065, true))), ...[-0.7, 0.06, 0.85].flatMap((z) => [0, 1, 2, 3].map((i) => screw(-1.665 + i * 0.106, F + 0.4055, z, 0.0065, true)))]), C.steel, [0, 0, 0], { of: 'steel' })
    hedge(k, [{ x: 0.22, y: H, z: -1.04, w: 3.46, d: 0.24, h: 0.27 }, { x: -1.88, y: H, z: 0.13, w: 0.24, d: 1.7, h: 0.27 }], 340)
    const green = plants(k, 'fern_02', [{ at: [-1.8, H - 0.02, -0.98], size: 0.42, wide: 1.2 }, { at: [1.86, H - 0.03, -1.02], size: 0.24, turn: 2, wide: 1.2 }])
    inLeaves(k, green.map((p) => p.g), green)

    // ---- the lamp: a bent pipe out of the corner, an enamel shade, a cord with a wooden bead
    const [lx, lz, hang] = [-0.72, 0.02, 2.0]
    const bend = new THREE.CatmullRomCurve3([V(-1.62, F, -1.02), V(-1.62, 0.9, -1.02), V(-1.62, 1.75, -1.02), V(-1.5, 2.13, -0.88), V(-1.15, 2.27, -0.48), V(lx - 0.04, 2.24, lz - 0.04), V(lx, 2.17, lz)])
    k.solid(join([new THREE.TubeGeometry(bend, 70, 0.021, 14), new THREE.CylinderGeometry(0.034, 0.034, 0.12, 20).translate(-1.62, H + 0.05, -1.02), new THREE.CylinderGeometry(0.03, 0.03, 0.05, 18).translate(lx, 2.15, lz)]), '#57514B', [0, 0, 0], { of: 'enamel' })
    const head = k.add(new THREE.Group())
    head.position.set(lx, 2.15, lz)
    const h = new Kit()
    const dome: [number, number][] = [[0.036, 0], [0.05, -0.02], [0.09, -0.04], [0.15, -0.085], [0.185, -0.14], [0.195, -0.185], [0.2, -0.19]]
    h.solid(new THREE.LatheGeometry(dome.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 44), '#EBC552', [0, 0, 0], { of: 'enamel' })
    const inside = h.solid(new THREE.LatheGeometry(dome.map(([r, y]) => new THREE.Vector2(r - 0.004, y - 0.001)), 44), '#F8F1DE', [0, 0, 0], { of: 'enamel', own: true })
    const bulb = h.ball(0.052, '#FFF3D0', 0, -0.13, 0, { of: 'enamel', own: true })
    head.add(h.group)
    own(inside).emissive.set('#FFC56B')
    own(bulb).emissive.set('#FFD88F')
    const cord = k.solid(new THREE.CylinderGeometry(0.0045, 0.0045, 1, 8), '#F1EBDD', [0, 0, 0], { of: 'paper' })
    const bead = k.add(new THREE.Group())
    const b2 = new Kit()
    b2.solid(new THREE.LatheGeometry([[0, -0.05], [0.017, -0.047], [0.029, -0.03], [0.031, -0.012], [0.024, 0.012], [0.011, 0.034], [0.006, 0.042], [0, 0.043]].map(([r, y]) => new THREE.Vector2(r * 1.35, y * 1.25)), 28), C.red, [0, 0, 0], { of: 'enamel' })
    // a finger is wider than a cord
    const wide = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.62, 0.12).translate(0, 0.2, 0), new THREE.MeshBasicMaterial({ visible: false }))
    b2.group.add(wide)
    bead.add(b2.group)
    cord.castShadow = false
    const pool = stain(k, 2.5, 1.9, '#FFD27A', true, 0)
    const pool2 = stain(k, 1.5, 0.42, '#FFD27A', true, 0)
    pool2.position.set(lx + 0.05, F + 0.4075, -0.66)
    const pool3 = stain(k, 0.42, 1.3, '#FFD27A', true, 0)
    pool3.position.set(-1.51, F + 0.4078, 0.05)
    let on = false
    let glow = 0
    const L = 0.72
    const [swing, sv] = [[0, 0], [0, 0]]
    let [pullY, pv] = [0, 0]
    let [dip, dipV] = [0, 0]
    let [tug, ready] = [false, true]
    const grab = V()
    const want = V()
    const click = () => ((on = !on), k.sound(on ? 6 : 2), (dipV += 1.4))
    k.hold(bead, {
      plane: 'wall',
      start: (p) => ((tug = true), (ready = true), grab.copy(p).sub(bead.position), want.copy(p).sub(grab)),
      move: (p) => {
        want.copy(p).sub(grab)
        if (want.y < hang - 0.05 - L - 0.05 && ready) (ready = false), click()
        if (want.y > hang - 0.05 - L - 0.02) ready = true
      },
      end: () => (tug = false),
    })
    k.onTouch.push((p) => {
      if (Math.hypot(p.x - bead.position.x, p.z - bead.position.z) < 0.22 && p.y > 0.95) (pv = -1.5), (sv[0] += 0.5), click()
      else if (p.y > 1.9) (sv[0] += 1.5), (dipV += 2), k.sound(5, 'bell')
    })

    // the moth that comes when there is light
    const moth = k.add(new THREE.Group())
    const wing = new THREE.Shape()
    wing.moveTo(0, -0.012)
    wing.quadraticCurveTo(0.03, -0.03, 0.036, -0.004)
    wing.quadraticCurveTo(0.042, 0.03, 0.03, 0.03)
    wing.quadraticCurveTo(0.008, 0.026, 0, 0.012)
    const mk = new Kit()
    const wings = [-1, 1].map((s) => {
      const m = mk.solid(new THREE.ExtrudeGeometry(wing, { depth: 0.001, bevelEnabled: false }).rotateX(-Math.PI / 2).scale(s, s, 1), '#FBF3DD', [0, 0, 0], { of: 'paper', own: true })
      own(m).side = THREE.DoubleSide
      return deaf(m)
    })
    moth.add(mk.group)
    moth.visible = false

    // ---- the cube
    const [cube] = cubes(k, 1)
    const world = new Tumble()
    world.body(cube, [0.5, F + SIDE / 2, 0.25], 0.32, stain(k, 0.74, 0.74, '#241F1A', false, 0.6))
    world.block(-3, 3, -1, F, -3, 3)
    world.block(-1.3, 2.4, 0, F + 0.4, -1.4, -0.43)
    world.block(-2.4, -1.29, 0, F + 0.4, -1.4, 1.2)
    world.room = { x0: -1.2, x1: 1.75, z0: -0.5, z1: 0.72 }
    const [body] = world.bodies
    const sun = sunlit(k, world.bodies, w)
    world.hit = (v) => v > 1.6 && k.sound(1, 'drum')
    const r = V()
    const goal = V()
    const j = V()
    const at = V()
    let far = 0
    k.hold(cube, {
      plane: 'floor',
      start: (p) => {
        r.copy(p).sub(body.p).applyQuaternion(body.q.clone().invert())
        goal.copy(p)
        world.wake()
        // the hand pulls where it holds: the cube comes after it, and turns as it comes
        world.drive = (h) => {
          at.copy(r).applyQuaternion(body.q)
          j.crossVectors(body.w, at).add(body.v)
          const [dx, dz] = [goal.x - body.p.x - at.x, goal.z - body.p.z - at.z]
          j.set(clamp(dx * 11, -2.4, 2.4) - j.x, 0, clamp(dz * 11, -2.4, 2.4) - j.z).multiplyScalar(0.3).clampLength(0, 17 * h)
          const much = j.length()
          if (much > 1e-6) world.give(body, j.multiplyScalar(1 / much), at, much)
          body.w.multiplyScalar(1 - 2.5 * h)
        }
      },
      move: (p) => {
        far += Math.hypot(p.x - goal.x, p.z - goal.z)
        if (far > 0.3) (far = 0), k.sound(1)
        goal.copy(p)
      },
      end: () => (world.drive = null),
    })
    k.onTouch.push((p) => {
      if (p.distanceTo(body.p) > 0.45) return
      j.set(body.p.x - w.eye.x, 0, body.p.z - w.eye.z).normalize()
      if (k.alone) world.poke(body, p, j, 0.75)
      body.v.y += 0.9
      world.wake()
      k.sound(3)
    })
    let away = 0
    const actors: THREE.Object3D[] = []
    each(k, (dt, t) => {
      world.run(dt)
      world.shade(F)
      sun(world.awake && k.alone)
      const moved = Math.hypot(body.p.x - body.home.x, body.p.z - body.home.z) > 0.12 || Math.abs(body.ax[1].y) < 0.95
      // where she left it, it stays for a while; then somebody pushes it back
      away = k.alone ? 0 : away + dt
      if (away > 30 && moved) {
        world.awake = false
        body.p.lerp(body.home, 1 - Math.exp(-dt * 1.6))
        body.q.slerp(new THREE.Quaternion().setFromAxisAngle(UP, body.turn), 1 - Math.exp(-dt * 2))
        body.ax[0].set(1, 0, 0).applyQuaternion(body.q)
        body.ax[1].set(0, 1, 0).applyQuaternion(body.q)
        cube.position.copy(body.p)
        cube.quaternion.copy(body.q)
        w.stale = !moved
      }
      for (const a of actors) a.visible = !k.alone && !(moved && away > 0)
      // the cord: a small weight at its end, a spring in the switch
      const y0 = hang - 0.05
      if (tug) {
        for (const i of [0, 1]) {
          const to = i ? 0 : clamp((want.x - lx) / L, -0.7, 0.7)
          sv[i] = (to - swing[i]) * 14
          swing[i] += sv[i] * dt
        }
        const to = clamp(y0 - L - want.y, -0.02, 0.1)
        pullY += (-to - pullY) * (1 - Math.exp(-dt * 26))
        pv = 0
      } else {
        for (const i of [0, 1]) (sv[i] += (-swing[i] * 13.6 - sv[i] * 0.7) * dt), (swing[i] += sv[i] * dt)
        pv += (-pullY * 520 - pv * 13) * dt
        pullY += pv * dt
      }
      dipV += (-dip * 150 - dipV * 5) * dt
      dip += dipV * dt
      head.rotation.z = swing[0] * 0.16 + dip * 0.08
      head.rotation.x = dip * 0.1
      const [sx, sz] = [Math.sin(swing[0]), Math.sin(swing[1] + Math.sin(t * 0.8) * 0.012)]
      const len = L - pullY
      bead.position.set(lx + sx * len, y0 - Math.cos(swing[0]) * len, lz + 0.03 + sz * len)
      bead.rotation.z = swing[0]
      cord.position.set((bead.position.x + lx) / 2, (bead.position.y + y0) / 2 + 0.02, (bead.position.z + lz + 0.03) / 2)
      cord.rotation.z = swing[0]
      cord.scale.y = len - 0.02
      // the light comes up warm, and lies on the ground
      glow += ((on ? 1 : 0) - glow) * (1 - Math.exp(-dt * (on ? 7 : 11)))
      own(bulb).emissiveIntensity = 0.05 + glow * 1.5
      own(inside).emissiveIntensity = 0.03 + glow * 0.8
      pool.position.set(lx - head.rotation.z * 1.6, F + 0.003, lz + 0.35 + head.rotation.x)
      ;(pool.material as THREE.MeshBasicMaterial).opacity = glow * 0.62
      ;(pool2.material as THREE.MeshBasicMaterial).opacity = (pool3.material as THREE.MeshBasicMaterial).opacity = glow * 0.5
      moth.visible = glow > 0.4
      const m = t * 2.3
      moth.position.set(lx + Math.sin(m) * 0.27 + Math.sin(m * 2.7) * 0.05, 1.86 + Math.sin(m * 1.9) * 0.09, lz + 0.05 + Math.cos(m) * 0.24)
      moth.rotation.y = m + 1.6
      moth.rotation.z = Math.sin(m * 2.7) * 0.4
      wings.forEach((o, i) => (o.rotation.z = (i ? 1 : -1) * Math.sin(t * 34) * 0.9))
      k.word = k.alone && on ? 'הפנס דולק' : null
    })
    k.hot.push([lx, hang - L - 0.05, lz + 0.08], [0.5, 0.56, 0.4])
    k.play(20, [{ t: 0, x: 1.1, z: -0.45, turn: 0.1, do: 'sit' }, { t: 19.9, x: 1.1, z: -0.45, turn: 0.1, do: 'sit' }], { colour: C.adult, tall: 1.7, bag: false })
    const f = k.play(12, [{ t: 0, x: -0.4, z: 0.95 }, { t: 1, x: -0.45, z: 0.35, turn: -2.4, do: 'high' }, { t: 1.6, x: -0.45, z: 0.35, turn: -2.4, do: 'high', hit: [lx, hang - L - 0.05, lz + 0.03] }, { t: 3, x: -0.45, z: 0.35, turn: -2.4 }, { t: 4, x: 0.05, z: 0.4, do: 'hop' }, { t: 4.6, x: 0.5, z: 0.25, y: 0.46, turn: 0.4, do: 'wave' }, { t: 8.5, x: 0.5, z: 0.25, y: 0.46, turn: 0.4, do: 'hop' }, { t: 9.1, x: 0, z: 0.7, turn: 0.3 }])
    actors.push(f.group)
  },

  // A long bench and six cubes that weigh something: one drags them, lifts them, piles them up, and knocks the pile down.
  11(k) {
    k.view = { eye: [0.15, 1.5, 3.05], aim: [0.1, 0.78, -0.3] }
    const F = 0.05
    // a floor of cast slabs, with their joints
    const floor: G[] = []
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) floor.push(slab(1.186, F, 0.996, -1.8 + i * 1.2, 0, -0.37 + j * 1.004, 0.004))
    const ground = k.solid(join(floor), '#E6DFD3', [0, 0, 0], { of: 'concrete' })
    k.solid(slab(4.78, 0.03, 2, 0, 0, 0.13, 0), '#8A8378', [0, 0, 0], { of: 'stone' })
    const w = watch(k, ground)
    // the bench: four castings with a back, boards on the seat and along the back
    const L = 4.5
    const side = new THREE.Shape([[0, 0.06], [0.05, 0], [0.5, 0], [0.55, 0.09], [0.55, 0.36], [0.16, 0.36], [0.075, 0.86], [0, 0.86]].map(([z, y]) => new THREE.Vector2(z, y)))
    const cast = Array.from({ length: 4 }, (_, i) => new THREE.ExtrudeGeometry(side, { depth: L / 4 - 0.022, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelOffset: -0.006, bevelSegments: 2 }).rotateY(-Math.PI / 2).translate(-L / 2 + (i + 1) * (L / 4) - 0.012, F, -0.84))
    k.solid(join(cast), '#EDE7DC', [0, 0, 0], { of: 'concrete' })
    const boards: G[] = []
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) boards.push(plank(L / 2 - 0.02, 0.036, 0.115, (s * L) / 4, F + 0.372, -0.605 + i * 0.123))
    k.solid(join(boards), '#E3C79C', [0, 0, 0], { of: 'wood' })
    const lean = k.solid(join([0, 1].flatMap((i) => [-1, 1].map((s) => plank(L / 2 - 0.02, 0.115, 0.032, (s * L) / 4, i * 0.128, 0)))), '#E3C79C', [0, F + 0.565, -0.665], { of: 'wood' })
    lean.rotation.x = -0.168
    k.solid(join([-2.1, -1.2, -0.12, 0.12, 1.2, 2.1].flatMap((x) => [0, 1, 2].map((i) => screw(x, F + 0.4075, -0.605 + i * 0.123, 0.007, true)))), C.steel, [0, 0, 0], { of: 'steel' })
    const pins = k.solid(join([-2.1, -1.2, -0.12, 0.12, 1.2, 2.1].flatMap((x) => [0.058, 0.186].map((y) => screw(x, y, 0.016, 0.007)))), C.steel, [0, F + 0.565, -0.665], { of: 'steel' })
    pins.rotation.x = -0.168

    // ---- the cubes: two on each other to begin with
    const all = cubes(k, 6)
    const world = new Tumble()
    const e = SIDE / 2
    const set: [number, number, number, number][] = [[-1.55, 0, 0.12, 0.12], [-1.52, 1, 0.13, 0.42], [-0.92, 0, 0.42, -0.25], [0.1, 0, 0.16, 0.2], [0.72, 0, 0.42, 0.5], [1.4, 0, 0.12, -0.1]]
    set.forEach(([x, up, z, a], i) => world.body(all[i], [x, F + e + up * SIDE, z], a, stain(k, 0.74, 0.74, '#241F1A', false, 0.6)))
    world.block(-9, 9, -1, F, -9, 9)
    world.block(-L / 2, L / 2, 0, F + 0.41, -0.84, -0.29)
    world.block(-L / 2, L / 2, 0, F + 0.86, -1.1, -0.68)
    world.room = { x0: -2, x1: 1.7, z0: -0.5, z1: 0.72 }
    const sun = sunlit(k, world.bodies, w)
    let knock = 0
    world.hit = (v) => v > 1.3 && knock <= 0 && (k.sound(Math.round(v), 'drum'), (knock = 0.09))

    let hand: Body | null = null
    const [spot, off, ray, aim, d] = [V(), V(), V(), V(), V()]
    let deep = 0
    let over: Body | null = null
    /** where the finger would have it: up in the air before the bench, or nearer along the floor */
    const wish = (o: Body) => {
      ray.copy(spot).sub(w.eye)
      const on = (z: number) => aim.copy(w.eye).addScaledVector(ray, (z - w.eye.z) / ray.z).sub(off)
      on(deep)
      const low = F + e + 0.012
      if (aim.y < low) {
        // it stays on the floor and comes closer
        aim.copy(w.eye).addScaledVector(ray, (low + off.y - w.eye.y) / ray.y).sub(off)
        deep = clamp(aim.z + off.z, -0.02, 0.8)
        aim.y = low
      } else if (aim.y > low + 0.12) {
        // over another one, it comes to stand right above it; otherwise back to the row
        let to = 0.2
        over = null
        for (const b of world.bodies) if (b !== o && Math.abs(b.p.x - aim.x) < 0.34 && b.p.y < aim.y - 0.2 && (!over || b.p.y > over.p.y)) (over = b), (to = b.p.z)
        if (Math.abs(to + off.z - deep) > 0.002) deep += (to + off.z - deep) * 0.05
      }
      if (aim.y <= low + 0.12) over = null
      // the hand carries it over the one below, and sets it down in the middle
      if (over) (aim.y = Math.max(aim.y, over.p.y + SIDE + 0.03)), (aim.x += (over.p.x - aim.x) * 0.7)
      aim.x = clamp(aim.x, -2, 1.75)
      aim.z = clamp(aim.z, -0.25, 0.72)
      return aim
    }
    let settle = 0
    const drop = () => {
      world.carried = null
      world.passing = false
      world.drive = null
      hand?.v.clampLength(0, 3)
      hand = null
      settle = 0
    }
    k.hold(all, {
      plane: 'wall',
      start: (p, m) => {
        drop()
        hand = world.bodies.find((b) => { let o: THREE.Object3D | null = m; while (o && o !== b.g) o = o.parent; return !!o }) ?? null
        if (!hand) return
        off.copy(p).sub(hand.p)
        spot.copy(p)
        deep = p.z
      },
      move: (p) => {
        spot.copy(p)
        if (!hand || world.drive) return
        const o = (world.carried = hand)
        world.wake()
        k.sound(4)
        world.drive = (h) => {
          wish(o)
          world.passing = !!over
          d.copy(aim).sub(o.p)
          // up first, then across: it does not plough through its neighbours
          if (d.y > 0.07 && world.bodies.some((b) => b !== o && b.p.y > o.p.y - 0.3 && Math.hypot(b.p.x - o.p.x, b.p.z - o.p.z) < 0.68)) (d.x *= 0.03), (d.z *= 0.03)
          d.multiplyScalar(13).clampLength(0, 3.6).sub(o.v)
          d.multiplyScalar(0.32).clampLength(0, 75 * h)
          o.v.add(d)
          o.v.y += 9.81 * h * 0.9
          // carried by its hole it hangs level, and leans into the way it goes
          d.set(o.v.x * -0.05, 1, o.v.z * -0.05).normalize()
          let up = o.ax[0]
          for (const x of o.ax) if (Math.abs(x.y) > Math.abs(up.y)) up = x
          d.crossVectors(up, up.y < 0 ? d.negate() : d)
          o.w.addScaledVector(d, 170 * h)
          // and turns to lie square on it
          const below = over as Body | null
          if (below) o.w.y += Math.sin(4 * (Math.atan2(-below.ax[0].z, below.ax[0].x) - Math.atan2(-o.ax[0].z, o.ax[0].x))) * 14 * h
          o.w.multiplyScalar(1 - 11 * h)
        }
      },
      end: () => {
        // let go over another one, it is still set down on it; let go in the air, it flies and falls
        if (hand && over && world.drive) settle = 1.5
        else drop()
      },
    })
    k.onTouch.push((p) => {
      const o = world.bodies.reduce<Body | null>((b, x) => (x.p.distanceTo(p) < Math.min(0.42, b ? b.p.distanceTo(p) : 9) ? x : b), null)
      if (!o) return
      // a finger pushes it, where it pushes; a foot only presses it down
      if (k.alone) {
        d.copy(p).sub(w.eye).setY(0).normalize()
        world.poke(o, p, d, o.p.y > 0.6 ? 1.5 : 0.9)
        o.v.y += 0.5
      } else (o.v.y += 0.35), world.wake()
      k.sound(world.bodies.indexOf(o))
    })
    /** how many stand on one another */
    const tower = () => {
      const high = (b: Body, n: number): number => Math.max(n, ...world.bodies.filter((o) => o !== b && o !== hand && Math.abs(o.p.y - b.p.y - SIDE) < 0.05 && Math.hypot(o.p.x - b.p.x, o.p.z - b.p.z) < 0.33).map((o) => high(o, n + 1)))
      return Math.max(...world.bodies.filter((b) => b.p.y < F + SIDE).map((b) => high(b, 1)))
    }
    let away = 0
    let moved = false
    const actors: THREE.Object3D[] = []
    const turnTo = new THREE.Quaternion()
    each(k, (dt) => {
      knock -= dt
      if (settle > 0 && hand) {
        settle -= dt
        if (settle <= 0 || !over || (Math.hypot(over.p.x - hand.p.x, over.p.z - hand.p.z) < 0.09 && hand.v.length() < 0.35)) drop()
      }
      world.run(dt)
      sun(world.awake && k.alone)
      away = k.alone ? 0 : away + dt
      moved = world.bodies.some((b) => b.p.distanceTo(b.home) > 0.08)
      if (away > 30 && moved) {
        world.awake = false
        for (const b of world.bodies) {
          const flat = Math.hypot(b.p.x - b.home.x, b.p.z - b.home.z)
          const y = b.home.y + Math.min(0.5, flat * 0.8)
          b.p.x += (b.home.x - b.p.x) * (1 - Math.exp(-dt * 2))
          b.p.z += (b.home.z - b.p.z) * (1 - Math.exp(-dt * 2))
          b.p.y += (y - b.p.y) * (1 - Math.exp(-dt * 5))
          b.q.slerp(turnTo.setFromAxisAngle(UP, b.turn), 1 - Math.exp(-dt * 3))
          b.ax[0].set(1, 0, 0).applyQuaternion(b.q)
          b.g.position.copy(b.p)
          b.g.quaternion.copy(b.q)
        }
        if (!world.bodies.some((b) => b.p.distanceTo(b.home) > 0.08)) w.stale = true
      }
      world.shade(F)
      for (const a of actors) a.visible = !k.alone && !moved
      const n = tower()
      k.word = k.alone && n > 1 && !hand ? `מגדל של ${n} קוביות` : null
    })
    k.hot.push([0.1, 0.62, 0.42], [0.72, 0.62, 0.66])
    actors.push(k.play(12, [{ t: 0, x: -0.4, z: 0.95, do: 'hop' }, { t: 0.8, x: 0.1, z: 0.16, y: 0.46, do: 'hop', hit: [0.1, 0.5, 0.16] }, { t: 1.6, x: 0.72, z: 0.42, y: 0.46, do: 'hop', hit: [0.72, 0.5, 0.42] }, { t: 2.5, x: 1.4, z: 0.12, y: 0.46, turn: 0, do: 'wave', hit: [1.4, 0.5, 0.12] }, { t: 5, x: 1.4, z: 0.12, y: 0.46, do: 'hop' }, { t: 5.8, x: 1.5, z: 0.85 }, { t: 8, x: -0.4, z: 0.95 }]).group)
    k.play(20, [{ t: 0, x: -0.5, z: -0.35, turn: 0.2, do: 'sit' }, { t: 19.9, x: -0.5, z: -0.35, turn: 0.2, do: 'sit' }], { kind: 1 })
  },
}
