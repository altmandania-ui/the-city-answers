// The shop that is a station, and the garden wall that sings and carries marbles.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { C, Kit, figure, walks, type Look } from '../kit'
import { matter, tileOf, type Matter } from '../matter'
import type { PropName } from '../props'
import { FLAT } from '../flat'

type V2 = [number, number]
type V3 = [number, number, number]
const TAU = Math.PI * 2
const G = 9.8
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => ((v = clamp((v - a) / (b - a), 0, 1)), v * v * (3 - 2 * v))
const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** the same chance every time: the street is built twice and must come out alike */
const hash = (n: number) => ((n = Math.sin(n * 127.1 + 11.7) * 43758.5453), n - Math.floor(n))
const chance = (seed: number) => () => hash((seed += 1.37))
const noise = (x: number, y: number, z: number) => {
  const [i, j, l] = [Math.floor(x), Math.floor(y), Math.floor(z)]
  const [a, b, c] = [x - i, y - j, z - l].map((v) => v * v * (3 - 2 * v))
  const h = (p: number, q: number, r: number) => hash((i + p) * 1.31 + (j + q) * 57.7 + (l + r) * 113.9)
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), a), mix(h(0, 1, 0), h(1, 1, 0), a), b), mix(mix(h(0, 0, 1), h(1, 0, 1), a), mix(h(0, 1, 1), h(1, 1, 1), a), b), c)
}
/** every frame, with the seconds that have passed; nothing runs where nobody is near */
const beat = (k: Kit, f: (dt: number, t: number) => void) => {
  let was = 0
  let begun = false
  k.ticks.push((t, near) => {
    const dt = clamp(t - was, 0, 0.05)
    was = t
    if (near > 0 || !begun) (begun = true), f(dt, t)
  })
}
/** many still parts, few draws: whatever is of one stuff and one colour becomes one body */
class Heap {
  private all = new Map<string, { of: Matter; colour: string; g: THREE.BufferGeometry[] }>()
  put(of: Matter, colour: string, g: THREE.BufferGeometry) {
    const o = g.index ? g.toNonIndexed() : g
    const key = of + colour
    if (!this.all.has(key)) this.all.set(key, { of, colour, g: [] })
    this.all.get(key)!.g.push(o)
    return this
  }
  /** a box standing on y */
  box(of: Matter, colour: string, w: number, h: number, d: number, x: number, y: number, z: number, o: { round?: number; turn?: V3 } = {}) {
    const r = Math.min(o.round ?? 0.006, Math.min(w, h, d) * 0.45)
    const g = r > 0.002 ? new RoundedBoxGeometry(w, h, d, r > 0.02 ? 3 : 1, r) : new THREE.BoxGeometry(w, h, d)
    if (o.turn) g.rotateX(o.turn[0]).rotateY(o.turn[1]).rotateZ(o.turn[2])
    return this.put(of, colour, g.translate(x, y + h / 2, z))
  }
  tube(of: Matter, colour: string, r: number, h: number, x: number, y: number, z: number, o: { top?: number; sides?: number } = {}) {
    return this.put(of, colour, new THREE.CylinderGeometry(o.top ?? r, r, h, o.sides ?? 20).translate(x, y + h / 2, z))
  }
  rod(of: Matter, colour: string, r: number, a: V3, b: V3, sides = 10) {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), sides)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()))
    return this.put(of, colour, g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2))
  }
  turned(of: Matter, colour: string, line: V2[], x: number, y: number, z: number, sides = 24) {
    return this.put(of, colour, new THREE.LatheGeometry(line.map((p) => new THREE.Vector2(...p)), sides).translate(x, y, z))
  }
  /** a screw or a rivet facing the child */
  screw(x: number, y: number, z: number, r = 0.008, colour: string = C.steel) {
    return this.put('steel', colour, new THREE.CylinderGeometry(r * 0.8, r, 0.006, 10).rotateX(Math.PI / 2).translate(x, y, z))
  }
  down(k: Kit, o: Look = {}) {
    return [...this.all.values()].map((p) => k.solid(mergeGeometries(p.g), p.colour, [0, 0, 0], { ...o, of: p.of }))
  }
}
/** where the watcher's eye is, in the station's own metres. A finger is a line from it, and things follow under the finger at any depth */
const watch = (k: Kit, narrow = k.view) => {
  const wide = k.view
  const eye = new THREE.Vector3(...k.view.eye)
  const m = k.solid(new THREE.BoxGeometry(0.01, 0.01, 0.01), C.dark, [0, -0.1, -0.6], { of: 'rubber' })
  m.frustumCulled = false
  m.castShadow = false
  m.onBeforeRender = (_a, _b, cam) => {
    k.group.worldToLocal(cam.getWorldPosition(eye))
    // a phone is narrow: one stands further back, to have everything one needs in sight
    k.view = cam instanceof THREE.PerspectiveCamera && cam.aspect < 0.75 ? narrow : wide
  }
  return {
    eye,
    /** the place on the finger's line that is `z` deep, or `y` high */
    deep: (p: THREE.Vector3, z: number, to: THREE.Vector3) => to.copy(p).sub(eye).multiplyScalar((z - eye.z) / (p.z - eye.z || -1)).add(eye),
    high: (p: THREE.Vector3, y: number, to: THREE.Vector3) => to.copy(p).sub(eye).multiplyScalar((y - eye.y) / Math.min(p.y - eye.y, -0.001)).add(eye),
  }
}
/** the sun's shadows stand still, so whatever moves brings a small one of its own */
const blots = (k: Kit, n: number) => {
  const m = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2f2a26', transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n)
  m.frustumCulled = false
  m.raycast = () => {}
  k.add(m)
  const m4 = new THREE.Matrix4()
  return { m, set: (i: number, x: number, y: number, z: number, r: number) => m.setMatrixAt(i, m4.makeScale(r, 1, r).setPosition(x, y, z)) }
}
const [ax, dq] = [new THREE.Vector3(), new THREE.Quaternion()]
/** a ball turns by as much as it moves */
const roll = (q: THREE.Quaternion, v: THREE.Vector3, r: number, dt: number) => {
  ax.set(v.z, 0, -v.x)
  const w = ax.length()
  if (w > 1e-4) q.premultiply(dq.setFromAxisAngle(ax.divideScalar(w), (w / r) * dt)).normalize()
}

// ---- the garden wall: field stones, laid dry

/** the scan lies flat on every face, whichever way it looks */
const facets = (g: THREE.BufferGeometry, tile: number, off: number) => {
  const o = g.index ? g.toNonIndexed() : g
  const p = o.getAttribute('position')
  const uv = new Float32Array(p.count * 2)
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i)
    b.fromBufferAttribute(p, i + 1).sub(a)
    c.fromBufferAttribute(p, i + 2).sub(a)
    b.cross(c)
    const [x, y, z] = [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)]
    for (let j = i; j < i + 3; j++) {
      const at: V2 = z >= x && z >= y ? [p.getX(j), p.getY(j)] : y >= x ? [p.getX(j), p.getZ(j)] : [p.getZ(j), p.getY(j)]
      uv[j * 2] = at[0] / tile + off
      uv[j * 2 + 1] = at[1] / tile + off * 1.7
    }
  }
  o.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  o.userData.metres = true
  return o
}
type Quad = [V2, V2, V2, V2]
type Stone = { g: THREE.BufferGeometry; x: number; y: number; z: number; quad: Quad; tag: number | null }
const EARTHS = ['#DCCBA8', '#CFBB93', '#E4D8BF', '#C8B798', '#D5C4A4', '#E9DFCB', '#BFAE90'].map((c) => new THREE.Color(c))
const [MOSS, LICHEN, RUST, BARE] = ['#75794E', '#EDE8D2', '#C99A5B', '#D8C8A6'].map((c) => new THREE.Color(c))

/** one stone between its four corners: broken edges, a face that is not quite flat, dark where it goes into the wall */
const hewn = (quad: Quad, deep: number, front: number, seed: number, glaze?: THREE.Color): Omit<Stone, 'tag'> => {
  const [bl, br, tr, tl] = quad
  const [cx, cy] = [0, 1].map((i) => (bl[i] + br[i] + tr[i] + tl[i]) / 4)
  const half: V3 = [(br[0] + tr[0] - bl[0] - tl[0]) / 4, (tl[1] + tr[1] - bl[1] - br[1]) / 4, deep / 2]
  const r = Math.min(half[0], half[1]) * (glaze ? 0.3 : 0.22 + hash(seed) * 0.2)
  const cuts = [half[0], half[1]].map((h) => clamp(Math.round(h / 0.017), 5, 18))
  let g: THREE.BufferGeometry = new THREE.BoxGeometry(2, 2, 2, cuts[0], cuts[1], 5)
  g.deleteAttribute('uv')
  g.deleteAttribute('normal')
  g = mergeVertices(g, 1e-4)
  const p = g.getAttribute('position')
  const tight = (u: number) => Math.sign(u) * (1 - Math.pow(1 - Math.abs(u), 1.5))
  const v = new THREE.Vector3()
  const inner = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.set(tight(p.getX(i)) * half[0], tight(p.getY(i)) * half[1], tight(p.getZ(i)) * half[2])
    inner.set(clamp(v.x, r - half[0], half[0] - r), clamp(v.y, r - half[1], half[1] - r), clamp(v.z, r - half[2], half[2] - r))
    v.sub(inner).normalize().multiplyScalar(r).add(inner)
    const [s, t] = [v.x / half[0] / 2 + 0.5, v.y / half[1] / 2 + 0.5]
    p.setXYZ(i, mix(mix(bl[0], br[0], s), mix(tl[0], tr[0], s), t) - cx, mix(mix(bl[1], br[1], s), mix(tl[1], tr[1], s), t) - cy, v.z)
  }
  g.computeVertexNormals()
  const n = g.getAttribute('normal')
  const much = glaze ? 0.45 : 1
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const big = noise(v.x * 7 + seed, v.y * 7, v.z * 7) - 0.5
    const small = noise(v.x * 27 + seed, v.y * 27 + 5, v.z * 27) - 0.5
    const by = (big * 0.034 + small * 0.012) * much
    p.setXYZ(i, v.x + n.getX(i) * by, v.y + n.getY(i) * by, v.z + n.getZ(i) * by)
  }
  g.computeVertexNormals()
  g = facets(g, tileOf('stone'), hash(seed + 3))
  // its colour: its own earth, paler where it was broken, moss at the foot, lichen where the sun comes
  const q = g.getAttribute('position')
  const tone = new Float32Array(q.count * 3)
  const c = new THREE.Color()
  const own = EARTHS[Math.floor(hash(seed + 9) * EARTHS.length)]
  for (let i = 0; i < q.count; i++) {
    v.fromBufferAttribute(q, i)
    const spot = noise(v.x * 11 + seed * 3, v.y * 11, v.z * 11)
    const fine = noise(v.x * 34, v.y * 34 + seed, v.z * 34)
    const edge = Math.max(Math.abs(v.x) / half[0], Math.abs(v.y) / half[1])
    if (glaze) {
      c.copy(glaze).multiplyScalar(0.86 + spot * 0.26)
      // the glaze is gone from the corners, where hands and bags pass
      c.lerp(BARE, smooth(0.86, 0.96, edge + (fine - 0.5) * 0.24 + (spot - 0.5) * 0.12) * 0.9)
      if (fine > 0.86) c.multiplyScalar(0.8)
    } else {
      c.copy(own).multiplyScalar(0.8 + spot * 0.36)
      c.lerp(RUST, smooth(0.68, 0.9, noise(v.x * 5 + seed, v.y * 9, 3)) * 0.35)
      c.lerp(LICHEN, smooth(0.66, 0.74, noise(v.x * 9 - seed, v.y * 9, v.z * 9 + 8)) * 0.55)
      c.lerp(MOSS, smooth(0.2, -0.02, v.y + cy + (spot - 0.5) * 0.16) * 0.7)
      if (fine > 0.8) c.multiplyScalar(0.72)
    }
    c.multiplyScalar(1 - smooth(0.0, 1.0, (half[2] - v.z) / 0.16) * 0.55)
    tone.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(tone, 3))
  return { g, x: cx, y: cy, z: front - deep / 2, quad }
}
/** courses of stones between two ends. `set` keeps a place in a course for a stone of its own, or for none (tag -1) */
const laid = (from: number, to: number, lines: number[], front: number, deep: number, seed: number, set: { row: number; a: number; b: number; tag: number; glaze?: string }[] = []): Stone[] => {
  const all: Stone[] = []
  const next = chance(seed)
  const line = (r: number, x: number) => lines[r] + (r ? (noise(x * 2.1 + r * 9.3, r * 3.7, seed) - 0.5) * (r === lines.length - 1 ? 0.05 : 0.085) : -0.03)
  for (let r = 0; r < lines.length - 1; r++) {
    const kept = set.filter((s) => s.row === r).sort((a, b) => a.a - b.a)
    const cuts: { x: number; tag: number | null; glaze?: string }[] = [{ x: from + (next() - 0.5) * 0.06, tag: null }]
    const fill = (end: number) => {
      let x = cuts[cuts.length - 1].x
      const n = Math.max(1, Math.round((end - x) / (0.34 + next() * 0.14)))
      const wide = Array.from({ length: n }, () => 0.62 + next() * 0.8)
      const sum = wide.reduce((a, b) => a + b, 0)
      const run = end - x
      wide.slice(0, -1).forEach((w) => cuts.push({ x: (x += (w / sum) * run), tag: null }))
    }
    for (const s of kept) {
      if (s.a - cuts[cuts.length - 1].x > 0.02) fill(s.a), cuts.push({ x: s.a, tag: s.tag, glaze: s.glaze })
      else Object.assign(cuts[cuts.length - 1], { x: s.a, tag: s.tag, glaze: s.glaze })
      cuts.push({ x: s.b, tag: null })
    }
    if (to - cuts[cuts.length - 1].x > 0.1) fill(to), cuts.push({ x: to + (next() - 0.5) * 0.06, tag: null })
    const lean = cuts.map((c, i) => (c.tag !== null || cuts[i - 1]?.tag != null ? 0.01 : (next() - 0.5) * 0.075))
    for (let i = 0; i < cuts.length - 1; i++) {
      const { tag, glaze } = cuts[i]
      if (tag === -1) continue
      const [a, b] = [cuts[i].x + 0.0045, cuts[i + 1].x - 0.0045]
      const [bottom, top] = [(x: number) => line(r, x) + 0.0045, (x: number) => line(r + 1, x) - 0.0045]
      const quad: Quad = [[a - lean[i], bottom(a)], [b - lean[i + 1], bottom(b)], [b + lean[i + 1], top(b)], [a + lean[i], top(a)]]
      const at = front + (next() - 0.5) * 0.035
      const tall = quad[3][1] - quad[0][1]
      if (tag === null && tall > 0.2 && next() < 0.24) {
        // two flat ones where a high one was missing
        const s = 0.4 + next() * 0.24
        const w = (next() - 0.5) * 0.03
        const [l, m] = [mix(quad[0][1], quad[3][1], s) + w, mix(quad[1][1], quad[2][1], s) - w]
        const [lx, mx] = [mix(quad[0][0], quad[3][0], s), mix(quad[1][0], quad[2][0], s)]
        all.push({ ...hewn([quad[0], quad[1], [mx, m - 0.0045], [lx, l - 0.0045]], deep, at, (seed += 7.3)), tag })
        all.push({ ...hewn([[lx, l + 0.0045], [mx, m + 0.0045], quad[2], quad[3]], deep, at + (next() - 0.5) * 0.03, (seed += 7.3)), tag })
      } else all.push({ ...hewn(quad, deep, at + (tag === null ? 0 : 0.012), (seed += 7.3), glaze ? new THREE.Color(glaze) : undefined), tag })
    }
  }
  return all
}
const stoneOf = (of: Matter = 'stone') => {
  const m = matter(of, '#ffffff').clone()
  m.vertexColors = true
  // the stone scan is of a pavement, with its joints: a field stone has none
  m.map = matter('concrete', '#ffffff').map
  if (of === 'enamel') {
    // a glaze over the stone's own roughness
    const s = matter('stone', '#ffffff')
    m.normalMap = s.normalMap
    m.normalScale.setScalar(1.1)
    m.roughness = 0.46
  }
  return m
}
/** a strip of earth along the foot of a wall, held by an edging of flat stones, so that things can grow there */
const bed = (k: Kit, from: number, to: number, z0: number, z1: number, seed: number) => {
  const n = Math.round((to - from) / 0.05)
  const g = new THREE.PlaneGeometry(to - from, z1 - z0, n, 6).rotateX(-Math.PI / 2)
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) p.setY(i, 0.03 + noise(p.getX(i) * 9, seed, p.getZ(i) * 14) * 0.05)
  g.computeVertexNormals()
  k.solid(g, '#6F5B45', [(from + to) / 2, 0, (z0 + z1) / 2], { of: 'concrete' })
  const next = chance(seed)
  const h = new Heap()
  for (let i = 0; i < 46; i++) h.put('stone', next() < 0.5 ? '#C9BB9E' : '#A99C84', new THREE.IcosahedronGeometry(0.008 + next() * 0.014, 1).scale(1.3, 0.7, 1).translate(from + next() * (to - from), 0.055, mix(z0, z1, next())))
  h.down(k)
  const edge: THREE.BufferGeometry[] = []
  for (let x = from; x < to - 0.1; ) {
    const w = Math.min(0.2 + next() * 0.16, to - x)
    const s = hewn([[x + 0.004, -0.03], [x + w - 0.004, -0.03], [x + w - 0.004, 0.065 + next() * 0.02], [x + 0.004, 0.065 + next() * 0.02]], 0.085, z1 + 0.05 + next() * 0.012, seed + x * 7)
    edge.push(s.g.translate(s.x, s.y, s.z))
    x += w
  }
  setMesh(k, mergeGeometries(edge), stoneOf())
}
const setMesh = (k: Kit, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m)
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  return k.add(o)
}

export const GARDEN: Record<number, (k: Kit) => void> = {
  // The shop on the corner: whoever pushes its door finds light, a bell, and somebody who waves.
  107(k) {
    k.view = { eye: [0.2, 1.32, 2.5], aim: [0.42, 1.12, -0.6] }
    const eye = watch(k)
    const F = -0.5 // the face of the wall
    const cream = '#F1EADC'
    const h = new Heap()
    // render, in pieces round a window and a door
    const wall = (w: number, y: number, tall: number, x: number) => h.box('plaster', cream, w, tall, 0.16, x, y, F - 0.08, { round: 0.004 })
    wall(0.3, 0, 2.95, -1.8)
    wall(0.24, 0, 2.95, 0.4)
    wall(0.5, 0, 2.95, 1.7)
    wall(1.95, 0, 0.72, -0.68)
    wall(1.95, 2.06, 0.89, -0.68)
    wall(0.95, 2.16, 0.79, 0.98)
    h.box('concrete', C.stone, 4.1, 0.09, 0.32, 0, 2.95, F - 0.06, { round: 0.012 })
    for (const [a, b] of [[-1.96, 0.5], [1.46, 1.96]]) h.box('concrete', '#CBC1B0', b - a, 0.2, 0.03, (a + b) / 2, 0, F + 0.01, { round: 0.008 })
    // sides, back, floor and ceiling of the room behind
    for (const x of [-1.93, 1.93]) h.box('plaster', cream, 0.05, 2.95, 0.62, x, 0, -0.97, { round: 0 })
    // the window: a timber frame, its sill, a rail across the top lights
    const wood = '#C99F6B'
    for (const [w, tall, x, y] of [[0.07, 1.34, -1.615, 0.72], [0.07, 1.34, 0.245, 0.72], [1.93, 0.07, -0.685, 0.72], [1.93, 0.07, -0.685, 1.99], [1.8, 0.045, -0.685, 1.72], [0.045, 0.94, -0.685, 0.78]]) h.box('wood', wood, w, tall, 0.09, x, y, F - 0.05, { round: 0.008 })
    h.box('wood', wood, 2.04, 0.045, 0.2, -0.685, 0.695, F + 0.04, { round: 0.012 })
    const panes = [[-1.13, 1.24, 0.86, 0.95], [-0.23, 1.24, 0.86, 0.95], [-0.685, 1.88, 1.76, 0.24]].map(([x, y, w, t]) => k.box(w, t, 0.008, '#DCEAEE', x, y - t / 2, F - 0.045, { see: 0.13, of: 'glass', round: 0 }))
    // the door case and its step, worn in the middle
    for (const x of [0.525, 1.435]) h.box('wood', wood, 0.05, 2.16, 0.12, x, 0, F - 0.05, { round: 0.008 })
    h.box('wood', wood, 0.96, 0.05, 0.12, 0.98, 2.11, F - 0.05, { round: 0.008 })
    h.box('stone', '#E3D9C6', 1.06, 0.045, 0.36, 0.98, 0, F + 0.07, { round: 0.015 })
    // a rain pipe and the box of the electricity
    h.tube('enamel', '#DAD5CA', 0.035, 2.9, 1.87, 0.03, F + 0.05)
    for (const y of [0.5, 1.5, 2.5]) h.tube('steel', C.steel, 0.042, 0.03, 1.87, y, F + 0.05)

    // ---- what is inside. It is dim until somebody opens
    const room = new Kit()
    const s = new Heap()
    s.box('plaster', '#EADFC8', 3.8, 2.9, 0.03, 0, 0, -1.285, { round: 0 })
    s.box('concrete', '#C9B79C', 3.8, 0.02, 0.62, 0, 0.0, -0.96, { round: 0 })
    s.box('plaster', '#E9E0CE', 3.8, 0.02, 0.62, 0, 2.5, -0.96, { round: 0 })
    const next = chance(41)
    const tints = [C.red, C.yellow, '#8FB59A', '#EDC4A2', '#F4EFE4', '#B9574F', '#A9B5C6']
    const goods = (x: number, y: number, z: number, kind: number) => {
      const c = tints[Math.floor(next() * tints.length)]
      if (kind < 0.4) {
        // a jar: glass is seen by what is in it
        const r = 0.043 + next() * 0.012
        const t = 0.1 + next() * 0.06
        s.turned('enamel', c, [[0.001, 0], [r, 0], [r, t * 0.8], [r * 0.8, t * 0.95], [r * 0.7, t]], x, y, z, 14)
        s.tube('enamel', next() < 0.5 ? '#F4EFE4' : C.bronze, r * 0.86, 0.022, x, y + t, z, { sides: 14 })
        return r * 2 + 0.018
      }
      if (kind < 0.6) {
        const r = 0.045
        const t = 0.11 + next() * 0.03
        s.tube('tin', '#D6D3CB', r, t, x, y, z, { sides: 16 }).tube('paper', c, r + 0.001, t * 0.72, x, y + t * 0.14, z, { sides: 16 })
        return r * 2 + 0.012
      }
      if (kind < 0.8) {
        const w = 0.07 + next() * 0.07
        const t = 0.15 + next() * 0.09
        s.box('paper', c, w, t, 0.07, x, y, z, { round: 0.003 }).box('paper', '#F4EFE4', w * 0.74, t * 0.3, 0.072, x, y + t * 0.4, z, { round: 0 })
        return w + 0.012
      }
      const r = 0.032
      s.turned('enamel', next() < 0.5 ? '#7E9A6B' : '#9A5B3F', [[0.001, 0], [r, 0], [r, 0.15], [r * 0.4, 0.2], [r * 0.4, 0.25], [r * 0.5, 0.252], [0.001, 0.26]], x, y, z, 12)
      return r * 2 + 0.016
    }
    for (const y of [0.62, 1.0, 1.36, 1.72, 2.06]) {
      s.box('wood', '#B98E5C', 3.7, 0.026, 0.17, 0, y - 0.026, -1.19)
      for (let x = -1.72; x < 1.75; ) x += (next() < 0.1 ? 0.09 : goods(x + 0.045, y, -1.18 + next() * 0.02, next())) + next() * 0.012
    }
    for (const x of [-1.84, -0.9, 0.38, 1.84]) s.box('wood', '#A97F50', 0.03, 2.3, 0.18, x, 0, -1.19)
    // the counter behind the window, with a loaf board, scales, and a tall jar of sweets
    s.box('wood', '#B98E5C', 1.72, 0.04, 0.24, -0.86, 0.86, -0.75).box('wood', '#A97F50', 1.68, 0.86, 0.02, -0.86, 0, -0.68)
    for (const [x, r] of [[-1.5, 0.075], [-1.32, 0.075], [-1.14, 0.075]] as const) {
      s.turned('enamel', '#E9E2D2', [[0.001, 0], [r, 0], [r, 0.02], [r * 0.95, 0.024]], x, 0.9, -0.74, 20)
      s.turned('enamel', C.bronze, [[r * 0.72, 0], [r * 0.76, 0.02], [r * 0.2, 0.045], [0.001, 0.05]], x, 1.085, -0.74, 20)
      const c = [C.red, C.yellow, '#8FB59A'][Math.round((x + 1.5) / 0.18)]
      for (let i = 0; i < 34; i++) {
        const [a, q, y] = [i * 2.4, Math.sqrt(next()) * (r - 0.02), 0.936 + Math.floor(i / 9) * 0.032]
        s.put('enamel', i % 5 ? c : '#F8F2E6', new THREE.IcosahedronGeometry(0.0165, 1).translate(x + Math.cos(a) * q, y, -0.74 + Math.sin(a) * q))
      }
    }
    s.box('enamel', '#8FB59A', 0.24, 0.09, 0.17, -0.42, 0.9, -0.75, { round: 0.02 }).tube('steel', C.steel, 0.012, 0.05, -0.42, 0.985, -0.75).turned('steel', C.steel, [[0.001, 0], [0.1, 0.004], [0.125, 0.024], [0.122, 0.026], [0.1, 0.01], [0.001, 0.008]], -0.42, 1.03, -0.75)
    s.put('enamel', '#F8F2E6', new THREE.CylinderGeometry(0.034, 0.034, 0.008, 20).rotateX(Math.PI / 2).translate(-0.42, 0.947, -0.662))
    for (let i = 0; i < 4; i++) s.put('enamel', i % 2 ? '#C98F52' : '#B97C42', new THREE.CapsuleGeometry(0.036, 0.13, 5, 12).rotateZ(Math.PI / 2 + (i - 1.5) * 0.1).rotateY(0.5).translate(-0.83 + i * 0.055, 0.94 + (i % 2) * 0.03, -0.75))
    s.down(room, { own: true })
    for (const x of [-1.5, -1.32, -1.14]) room.tube(0.076, 0.165, '#E8F1F2', x, 0.92, -0.74, { see: 0.22, of: 'glass', sides: 20 })
    // two lamps of enamel on a cloth cord
    const bulbs = [-1.0, 0.8].map((x) => {
      const l = new Heap()
      l.rod('rubber', C.dark, 0.004, [x, 2.5, -0.9], [x, 1.98, -0.9], 6)
      l.turned('enamel', C.red, [[0.02, 0.13], [0.03, 0.1], [0.06, 0.08], [0.14, 0], [0.145, -0.005], [0.136, 0], [0.055, 0.072], [0.02, 0.09]], x, 1.86, -0.9, 28)
      l.down(room, { own: true })
      return room.ball(0.034, '#FFF3D0', x, 1.875, -0.9, { of: 'enamel', own: true })
    })
    k.add(room.group)
    const inside: { m: THREE.MeshStandardMaterial; c: THREE.Color; bulb: boolean }[] = []
    room.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.material.transparent) return
      o.castShadow = false
      inside.push({ m: o.material, c: o.material.color.clone(), bulb: bulbs.includes(o as (typeof bulbs)[0]) })
    })
    let shine = -1
    const light = (v: number) => {
      if (Math.abs(v - shine) < 0.002) return
      shine = v
      for (const { m, c, bulb } of inside) {
        m.color.copy(c).multiplyScalar(0.4 + v * 0.62)
        m.emissive.copy(c).lerp(ax2.set('#FFD08A'), bulb ? 1 : 0.35)
        m.emissiveIntensity = bulb ? v * 2.2 : 0.01 + v * 0.3
      }
    }
    const ax2 = new THREE.Color()

    // ---- the door: it hangs on two hinges, and goes on by itself when it is let go
    const door = new THREE.Group()
    door.position.set(1.408, 0.05, F - 0.02)
    k.add(door)
    const leaf = new Kit()
    const d = new Heap()
    const red: string = C.red
    for (const x of [-0.045, -0.81]) d.box('enamel', red, 0.09, 2.05, 0.045, x, 0, 0, { round: 0.008 })
    for (const [y, t] of [[0, 0.2], [0.78, 0.09], [1.95, 0.1]]) d.box('enamel', red, 0.69, t, 0.045, -0.4275, y, 0, { round: 0.006 })
    d.box('enamel', '#D9777E', 0.69, 0.58, 0.02, -0.4275, 0.2, 0, { round: 0 })
    for (const x of [-0.2, -0.4275, -0.655]) d.box('enamel', red, 0.19, 0.5, 0.03, x, 0.24, 0, { round: 0.008 })
    // a kick plate, a pull worn bright, hinges
    d.box('bronze', '#B79C70', 0.72, 0.12, 0.004, -0.4275, 0.04, 0.0245, { round: 0 })
    for (const x of [-0.75, -0.1]) for (const y of [0.06, 0.14]) d.screw(x, y, 0.028, 0.006, C.bronze)
    d.rod('bronze', '#CDB287', 0.012, [-0.81, 0.86, 0.075], [-0.81, 1.2, 0.075], 14)
    for (const y of [0.88, 1.18]) d.rod('bronze', C.bronze, 0.009, [-0.81, y, 0.02], [-0.81, y, 0.075]).put('bronze', C.bronze, new THREE.CylinderGeometry(0.022, 0.022, 0.006, 18).rotateX(Math.PI / 2).translate(-0.81, y, 0.026))
    for (const y of [0.25, 1.75]) d.tube('steel', C.steel, 0.011, 0.11, 0.004, y, 0.03).box('steel', C.steel, 0.04, 0.1, 0.004, -0.022, y + 0.005, 0.0245, { round: 0 })
    d.down(leaf)
    leaf.box(0.69, 1.08, 0.008, '#DCEAEE', -0.4275, 0.87, 0, { see: 0.14, of: 'glass', round: 0 })
    // the yellow round of the drawing, on the glass
    leaf.disc(0.105, 0.125, C.yellow, -0.4275, 1.45, 0.012, { of: 'enamel' }).scale.y = 0.3
    door.add(leaf.group)
    // the bell on its spring
    const bh = new Heap()
    bh.box('steel', C.steel, 0.05, 0.09, 0.006, 0.72, 2.13, F + 0.012, { round: 0.002 }).screw(0.72, 2.15, F + 0.018, 0.005).screw(0.72, 2.2, F + 0.018, 0.005)
    bh.down(k)
    const bell = new THREE.Group()
    bell.position.set(0.72, 2.19, F + 0.02)
    k.add(bell)
    const b = new Heap()
    const coil = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.9) * 0.012, 0.006 - (i / 39) ** 2 * 0.05 + Math.sin(i * 0.9) * 0.012, i * 0.0032)))
    b.put('steel', C.steel, new THREE.TubeGeometry(coil, 110, 0.0025, 6))
    b.turned('bronze', '#D8AE6C', [[0.001, 0], [0.014, -0.002], [0.026, -0.016], [0.03, -0.04], [0.036, -0.058], [0.047, -0.07], [0.044, -0.071], [0.03, -0.056], [0.024, -0.03], [0.001, -0.012]], 0, -0.045, 0.13, 28)
    b.put('bronze', C.bronze, new THREE.SphereGeometry(0.011, 12, 8).translate(0, -0.118, 0.13))
    const bk = new Kit()
    b.down(bk)
    bell.add(bk.group)

    // ---- the round sign on its bracket: a station
    const br = new Heap()
    br.box('steel', C.dark, 0.07, 0.2, 0.012, -1.8, 1.72, F + 0.008, { round: 0.003 })
    br.rod('steel', C.dark, 0.011, [-1.8, 1.86, F], [-1.8, 1.86, F + 0.56]).rod('steel', C.dark, 0.008, [-1.8, 1.75, F], [-1.8, 1.855, F + 0.3])
    br.put('steel', C.dark, new THREE.SphereGeometry(0.017, 12, 10).translate(-1.8, 1.86, F + 0.565))
    for (const y of [1.74, 1.9]) br.screw(-1.8, y, F + 0.016, 0.007)
    br.down(k)
    const sign = new THREE.Group()
    sign.position.set(-1.8, 1.86, F + 0.34)
    k.add(sign)
    const sk = new Kit()
    const sh = new Heap()
    for (const z of [-0.1, 0.1]) sh.put('steel', C.steel, new THREE.TorusGeometry(0.017, 0.0035, 6, 16).translate(0, -0.006, z)).rod('steel', C.steel, 0.0035, [0, -0.02, z], [0, -0.075, z * 0.95], 6)
    sh.put('enamel', C.yellow, new THREE.CylinderGeometry(0.2, 0.2, 0.012, 48).rotateZ(Math.PI / 2).translate(0, -0.26, 0))
    sh.put('steel', C.dark, new THREE.TorusGeometry(0.2, 0.009, 10, 48).rotateY(Math.PI / 2).translate(0, -0.26, 0))
    for (const e of [-1, 1]) sh.put('enamel', '#FBF7EC', new THREE.TorusGeometry(0.158, 0.005, 6, 48).rotateY(Math.PI / 2).translate(e * 0.006, -0.26, 0))
    sh.down(sk)
    // turned a little to whoever comes along the street
    sk.group.rotation.y = 0
    sign.add(sk.group)

    // ---- the awning: canvas on an iron frame, heavy between its arms, moved by the wind
    const [N, ACROSS, DOWN, HANG] = [14, 6, 9, 4]
    const [W, X0, Y0, Z0, Y1, Z1] = [3.92, -1.96, 2.52, F + 0.04, 2.2, 0.36]
    const aw = new Heap()
    aw.tube('enamel', '#EFE7D8', 0.045, 3.98, 0, -1.99, 0, { sides: 20 })
    const bar = aw.down(k)[0]
    bar.rotation.z = Math.PI / 2
    bar.position.set(0, Y0 + 0.02, Z0)
    const arms = new Heap()
    arms.rod('steel', '#E4E0D6', 0.013, [X0, Y1, Z1], [-X0, Y1, Z1], 12)
    for (const x of [-1.9, -0.02, 1.9]) {
      arms.rod('steel', '#E4E0D6', 0.012, [x, 2.16, F], [x, Y1, Z1 - 0.01]).box('steel', '#E4E0D6', 0.05, 0.12, 0.01, x, 2.1, F + 0.006, { round: 0.003 })
      arms.screw(x, 2.125, F + 0.013).screw(x, 2.2, F + 0.013)
    }
    arms.down(k)
    const cloths = [C.red, '#F8F3E7'].map((colour, side) => {
      const strips = Array.from({ length: N }, (_, i) => i).filter((i) => i % 2 === side)
      const g = new THREE.BufferGeometry()
      const rows = DOWN + HANG
      const count = strips.length * (ACROSS + 1) * (rows + 1)
      const uv = new Float32Array(count * 2)
      const index: number[] = []
      strips.forEach((i, n) => {
        const o = n * (ACROSS + 1) * (rows + 1)
        for (let r = 0; r <= rows; r++) for (let c = 0; c <= ACROSS; c++) {
          const at = o + r * (ACROSS + 1) + c
          uv.set([((i + c / ACROSS) * (W / N)) / 0.16, (r * 0.1) / 0.16], at * 2)
          if (r < rows && c < ACROSS) index.push(at, at + ACROSS + 1, at + 1, at + 1, at + ACROSS + 1, at + ACROSS + 2)
        }
      })
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
      g.setIndex(index)
      const m = matter('cloth', colour).clone()
      m.side = THREE.DoubleSide
      m.emissiveIntensity = 0.16
      const mesh = setMesh(k, g, m)
      mesh.frustumCulled = false
      return { mesh, strips, g }
    })
    let gust = 0
    const blow = (t: number) => {
      const wind = (x: number, s: number) => Math.sin(t * 1.5 + x * 1.2 + s) * 0.5 + Math.sin(t * 2.7 - x * 2.3 + s) * 0.35 + Math.sin(t * 9 + x * 4) * gust * 0.9
      for (const { strips, g } of cloths) {
        const p = g.getAttribute('position') as THREE.BufferAttribute
        let at = 0
        for (const i of strips) for (let r = 0; r <= DOWN + HANG; r++) for (let c = 0; c <= ACROSS; c++) {
          const x = X0 + ((i + c / ACROSS) * W) / N
          const between = Math.abs(Math.sin(((x + 0.02) / 1.88) * Math.PI))
          const w = wind(x, 0)
          const v = Math.min(1, r / DOWN)
          let [y, z] = [mix(Y0, Y1 + 0.014, v) - Math.sin(v * Math.PI) * (0.028 + between * (0.03 + 0.014 * w)), mix(Z0, Z1, v)]
          if (r > DOWN) {
            // the hem hangs from the bar, in half rounds
            const down = ((r - DOWN) / HANG) * (0.075 + 0.075 * Math.sqrt(Math.max(0, Math.sin((c / ACROSS) * Math.PI))))
            const a = 0.1 + w * 0.22 + Math.sin(t * 3.1 + x * 7) * 0.05
            y -= down * Math.cos(a)
            z += 0.012 + down * Math.sin(a)
          }
          p.setXYZ(at++, x, y, z)
        }
        p.needsUpdate = true
        g.computeVertexNormals()
      }
    }
    blow(0)
    for (const c of cloths) c.g.computeBoundingSphere(), (c.g.boundingSphere!.radius += 0.2)

    // ---- the fruit stand, low enough for a child
    const [CY, CZ, TILT] = [0.47, -0.27, 0.3]
    const [cos, sin] = [Math.cos(TILT), Math.sin(TILT)]
    const cx = [-1.47, -0.98, -0.49, 0.0]
    const pale = '#D2AC78'
    const st = new Heap()
    for (const x of [-1.66, -0.735, 0.19]) {
      st.box('wood', '#B98E5C', 0.045, 0.36, 0.045, x, 0, -0.1).box('wood', '#B98E5C', 0.045, 0.5, 0.045, x, 0, -0.42)
      st.rod('wood', '#B98E5C', 0.018, [x, 0.36, -0.09], [x, 0.46, -0.43], 6)
    }
    for (const [y, z] of [[0.33, -0.08], [0.16, -0.08], [0.45, -0.43]]) st.box('wood', '#B98E5C', 1.94, 0.06, 0.022, -0.735, y, z)
    cx.forEach((x, n) => {
      const put = (w: number, t: number, dd: number, px: number, py: number, pz: number) => {
        const g = new RoundedBoxGeometry(w, t, dd, 1, 0.003).translate(px, py, pz).rotateX(TILT).translate(x + (hash(n) - 0.5) * 0.01, CY, CZ)
        st.put('wood', pale, g)
      }
      for (let i = 0; i < 4; i++) put(0.45, 0.008, 0.075, 0, -0.004, -0.126 + i * 0.084)
      for (const z of [-0.172, 0.172]) for (const y of [0.032, 0.098]) put(0.462, 0.054, 0.009, 0, y, z)
      for (const e of [-0.228, 0.228]) for (const y of [0.032, 0.098]) put(0.009, 0.054, 0.335, e, y, 0)
      for (const e of [-0.214, 0.214]) for (const z of [-0.158, 0.158]) put(0.02, 0.13, 0.02, e, 0.062, z)
      // tissue paper under the fruit
      const sheet = new THREE.PlaneGeometry(0.43, 0.325, 14, 10).rotateX(-Math.PI / 2)
      const q = sheet.getAttribute('position')
      for (let i = 0; i < q.count; i++) q.setY(i, 0.045 + (noise(q.getX(i) * 24 + n * 9, 0, q.getZ(i) * 24) - 0.5) * 0.022)
      sheet.computeVertexNormals()
      st.put('paper', ['#CFE0D2', '#F0E6D2', '#F3D9C2', '#CFE0D2'][n], sheet.rotateX(TILT).translate(x, CY, CZ))
    })
    st.down(k)
    h.down(k)

    type Fruit = { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; r: number; home: THREE.Vector3; mode: 'rest' | 'hop' | 'free' | 'held'; still: number; kind: number; n: number }
    const KINDS: [PropName, number, number, number, number][] = [['food_apple_01', 0.047, 1, 4, 3], ['lemon', 0.04, 1.02, 4, 3], ['food_lime_01', 0.039, 1.05, 5, 3], ['food_pomegranate_01', 0.055, 0.95, 3, 2]]
    const fruit: Fruit[] = []
    const picks = new THREE.Group()
    k.add(picks)
    const PAD = 0.045
    const shoved = chance(7)
    KINDS.forEach(([name, r, size, cols, rows], kind) => {
      const mine: Fruit[] = []
      for (let i = 0; i < cols * rows + (kind === 3 ? 1 : 0); i++) {
        const [c, w] = [i % cols, Math.floor(i / cols)]
        const extra = i >= cols * rows
        const lx = extra ? 0.03 : clamp((c - (cols - 1) / 2) * r * 2.13 + (w % 2 ? r * 0.55 : -r * 0.35) + (shoved() - 0.5) * 0.012, r - 0.215, 0.215 - r)
        const lz = extra ? 0.02 : 0.158 - r - w * r * 2.02 + (shoved() - 0.5) * 0.006
        const ly = PAD + r + (extra ? r * 1.35 : 0)
        const home = new THREE.Vector3(cx[kind] + lx, CY + ly * cos - lz * sin, CZ + ly * sin + lz * cos)
        const f: Fruit = { p: home.clone(), v: new THREE.Vector3(), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(shoved() * 6, shoved() * 6, shoved() * 6)), r, home, mode: 'rest', still: 0, kind, n: mine.length }
        mine.push(f)
        fruit.push(f)
      }
      void k.prop(name, 0, 0, 0, {
        ready: (g) => {
          // one scan, many fruits
          let one: THREE.Mesh | null = null
          g.traverse((o) => o instanceof THREE.Mesh && (one ??= o))
          const m = one as THREE.Mesh | null
          if (!m) return
          const top = g.children[0]
          top.updateWorldMatrix(true, true)
          const lie = top.matrixWorld.clone().invert().multiply(m.matrixWorld)
          g.remove(top)
          const many = new THREE.InstancedMesh(m.geometry, m.material, mine.length)
          many.frustumCulled = false
          many.receiveShadow = true
          many.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 6)
          many.userData = { lie: lie.premultiply(new THREE.Matrix4().makeScale(size, size, size)) }
          picks.add(many)
          crowd[kind] = many
          stale = true
        },
      })
    })
    const crowd: (THREE.InstancedMesh | undefined)[] = []
    // from down the street a fruit is three dots on the screen: a plain round one does, and the scans wait for whoever comes near
    const plain = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial(), fruit.length)
    plain.frustumCulled = false
    plain.raycast = () => {}
    k.add(plain)
    fruit.forEach((f, i) => (plain.setMatrixAt(i, new THREE.Matrix4().makeScale(f.r, f.r, f.r).setPosition(f.home)), plain.setColorAt(i, new THREE.Color(['#A9392F', '#D9C24A', '#7C9A3E', '#97293A'][f.kind]))))
    k.ticks.push((_, near) => ((picks.visible = near > 0.3), (plain.visible = !picks.visible)))
    let stale = true
    const spots = blots(k, fruit.length)
    const [m4, one, tmp, to] = [new THREE.Matrix4(), new THREE.Vector3(1, 1, 1), new THREE.Vector3(), new THREE.Vector3()]
    const show = () => {
      for (const f of fruit) {
        const many = crowd[f.kind]
        many?.setMatrixAt(f.n, m4.compose(f.p, f.q, one).multiply(many.userData.lie))
      }
      fruit.forEach((f, i) => {
        const up = f.p.y - f.r
        const low = f.p.z > -0.06 || f.p.x > 0.22
        spots.set(i, f.p.x, 0.006, f.p.z, low ? f.r * (1.05 + up * 0.8) * Math.max(0, 1 - up * 1.1) : 0)
      })
      for (const many of crowd) if (many) many.instanceMatrix.needsUpdate = true
      spots.m.instanceMatrix.needsUpdate = true
    }
    let held: Fruit | null = null
    const nearest = (p: THREE.Vector3) => fruit.reduce((a, f) => (f.p.distanceTo(p) < a.p.distanceTo(p) ? f : a))
    const hop = (f: Fruit, up = 1.5) => {
      if (f.mode === 'held') return
      f.mode = f.mode === 'free' ? 'free' : 'hop'
      f.v.set(f.mode === 'free' ? (hash(f.p.x * 90) - 0.5) * 0.7 : 0, up, f.mode === 'free' ? 0.15 : 0)
    }
    k.hold(picks, {
      plane: 'wall',
      start: (p) => ((held = nearest(p)), (held.mode = 'held'), held.v.set(0, 0, 0), to.copy(held.p)),
      move: (p) => {
        // above the crates while the finger is high, out over the pavement when it goes down
        eye.deep(p, CZ + 0.05, to)
        const out = smooth(0.66, 0.42, to.y)
        eye.deep(p, mix(CZ + 0.05, 0.28, out), to)
        if (to.y < 0.09) eye.high(p, 0.09, to)
        to.x = clamp(to.x, -1.95, 1.8)
        to.y = Math.max(to.y, held ? held.r : 0)
        to.z = clamp(to.z, -0.4, 0.95)
      },
      end: () => {
        if (!held) return
        const moved = held.p.distanceTo(held.home) > 0.05
        held.mode = moved ? 'free' : 'hop'
        held.v.clampLength(0, 2.6)
        held.still = 0
        held = null
      },
    })
    const inCrate = (f: Fruit) => {
      const [dy, dz] = [f.p.y - CY, f.p.z - CZ]
      const [ly, lz] = [dy * cos + dz * sin, -dy * sin + dz * cos]
      const n = cx.findIndex((x) => Math.abs(f.p.x - x) < 0.245)
      return n < 0 || Math.abs(lz) > 0.185 || ly < -0.03 || ly > 0.4 ? null : { n, ly, lz }
    }
    let idle = 0
    const tumble = (dt: number) => {
      let moving = false
      for (const f of fruit) {
        if (f.mode === 'rest') continue
        moving = true
        if (f.mode === 'held') {
          f.v.copy(to).sub(f.p).multiplyScalar(14)
          f.p.addScaledVector(f.v, dt)
          f.q.premultiply(dq.setFromAxisAngle(ax.set(0, 0, 1), -f.v.x * dt * 1.5))
          continue
        }
        f.v.y -= G * dt
        f.p.addScaledVector(f.v, dt)
        if (f.mode === 'hop') {
          f.q.premultiply(dq.setFromAxisAngle(ax.set(1, 0, 0.3).normalize(), dt * f.v.y * 3))
          f.p.x += (f.home.x - f.p.x) * dt * 10
          f.p.z += (f.home.z - f.p.z) * dt * 10
          if (f.p.y < f.home.y) {
            f.p.y = f.home.y
            if (Math.abs(f.v.y) < 0.35) (f.mode = 'rest'), f.p.copy(f.home)
            else (f.v.y *= -0.38), fruit.forEach((o) => o.mode === 'rest' && o.kind === f.kind && inCrate(o) && o.p.distanceTo(f.p) < f.r * 2.6 && o.p.distanceTo(o.home) < 0.001 && f.v.y > 0.4 && ((o.mode = 'hop'), (o.v.y = f.v.y * 0.7)))
          }
          continue
        }
        const c = inCrate(f)
        let touching = false
        if (c) {
          let { ly, lz } = c
          const [vy, vz] = [f.v.y * cos + f.v.z * sin, -f.v.y * sin + f.v.z * cos]
          let [ny, nz] = [vy, vz]
          if (ly < PAD + f.r) (ly = PAD + f.r), (ny = vy < -0.4 ? -vy * 0.3 : 0), (touching = true)
          if (ly < 0.15) {
            const lim = 0.166 - f.r
            if (Math.abs(lz) > lim) (lz = Math.sign(lz) * lim), (nz *= -0.3)
            const side = 0.222 - f.r
            const lx = f.p.x - cx[c.n]
            if (Math.abs(lx) > side) (f.p.x = cx[c.n] + Math.sign(lx) * side), (f.v.x *= -0.3)
          }
          f.p.y = CY + ly * cos - lz * sin
          f.p.z = CZ + ly * sin + lz * cos
          f.v.y = ny * cos - nz * sin
          f.v.z = ny * sin + nz * cos
          if (touching) f.v.multiplyScalar(Math.exp(-5 * dt))
        } else {
          // the stand, the step, the wall
          if (f.p.x > -1.75 && f.p.x < 0.26 && f.p.y < 0.5 && f.p.z < -0.05 + f.r) (f.p.z = -0.05 + f.r), (f.v.z = Math.abs(f.v.z) * 0.4)
          if (f.p.z < F + f.r + 0.03) (f.p.z = F + f.r + 0.03), (f.v.z = Math.abs(f.v.z) * 0.35)
          const floor = f.p.x > 0.45 && f.p.x < 1.51 && f.p.z < F + 0.26 ? 0.045 : 0
          if (f.p.y < floor + f.r) {
            f.p.y = floor + f.r
            if (f.v.y < -0.5) k.sound(0, 'drum')
            f.v.y = f.v.y < -0.35 ? -f.v.y * 0.36 : 0
            touching = true
            const slow = Math.exp(-1.3 * dt)
            f.v.x *= slow
            f.v.z *= slow
          }
          if (f.p.z > 0.9) f.v.z -= dt * 3
          if (Math.abs(f.p.x) > 1.85) f.v.x -= Math.sign(f.p.x) * dt * 4
        }
        for (const o of fruit) {
          if (o === f || o.mode === 'held') continue
          tmp.copy(f.p).sub(o.p)
          const [far, gap] = [tmp.length(), f.r + o.r]
          if (far >= gap || far < 1e-5) continue
          tmp.divideScalar(far)
          f.p.addScaledVector(tmp, gap - far)
          const into = f.v.dot(tmp) - (o.mode === 'rest' ? 0 : o.v.dot(tmp))
          if (into < 0) {
            f.v.addScaledVector(tmp, -into * 0.75)
            if (into < -0.35 && !inCrate(o)) (o.mode = 'free'), (o.still = 0), o.v.addScaledVector(tmp, into * 0.6)
          }
          if (tmp.y > 0.3) touching = true
        }
        roll(f.q, f.v, f.r, dt)
        f.still = touching && f.v.lengthSq() < 0.012 ? f.still + dt : 0
        if (f.still > 0.25) (f.mode = 'rest'), f.v.set(0, 0, 0)
      }
      // much later, when nobody plays, the shop is tidy again
      idle = k.alone ? 0 : idle + dt
      if (idle > 45) (idle = 0), fruit.forEach((f) => f.p.distanceTo(f.home) > 0.01 && (f.p.copy(f.home), (f.p.y += 0.12), f.v.set(0, 0, 0), (f.mode = 'hop')))
      if (moving || stale) (stale = false), show()
    }

    // ---- whoever keeps the shop. Not a guest of the show: always there
    const keeper = walks(figure(C.adult, 1.66, false, 4))
    k.add(keeper.group)
    const [IN, OUT] = [new THREE.Vector3(0.14, 0.02, -0.99), new THREE.Vector3(0.93, 0.02, -0.93)]
    keeper.group.position.copy(IN)
    // ---- everything moves
    let [open, speed, grip] = [0, 0, null as null | { x: number; a: number }]
    let want: number | null = null
    let [ring, rung, swing, swung, lamp, waved] = [0, 0, 0, 0, 0, 0]
    const push = () => ((want = want === null ? (open > 0.6 ? 0 : 1.55) : want ? 0 : 1.55), k.sound(2, 'drum'))
    const leafs = [door]
    k.hold(leafs, {
      plane: 'wall',
      start: (p) => ((grip = { x: p.x, a: open }), (want = null)),
      move: (p) => grip && (grip.a = clamp(grip.a + (p.x - grip.x) * 2.4, 0, 1.75), (grip.x = p.x)),
      end: () => (grip = null),
    })
    k.onTouch.push((p) => {
      if (p.x > 0.5 && p.x < 1.75 && p.y < 2.1 && p.z > F - 0.4) return push()
      if (p.x > 0.6 && p.x < 0.85 && p.y >= 2.05 && p.y < 2.25 && p.z < 0) return void ((rung += 16), k.sound(9))
      if (p.x < -1.7 && p.y > 1.3 && p.y < 2) return void ((swung += 3.2), k.sound(4))
      if (p.y > 1.98) return void ((gust = 1), k.sound(1, 'drum'))
      const f = nearest(p)
      if (f.p.distanceTo(p) < 0.12) hop(f), k.sound(3 + f.kind)
    })
    let mine = false
    beat(k, (dt, t) => {
      // whoever comes to play finds the door shut, and opens it
      if (k.alone && !mine && open > 0.02 && !grip) (want = 0), (speed = -3)
      mine = k.alone
      const was = open
      if (grip) (speed = (grip.a - open) * 13), (open += speed * dt)
      else {
        // somebody pushed: a shove, then the weight of the leaf, then the stop
        if (want !== null) (speed += (want - open) * 11 * dt - speed * 2.1 * dt), Math.abs(want - open) < 0.03 && Math.abs(speed) < 0.12 && (want = null)
        speed *= Math.exp(-dt * (want === null ? 1.7 : 0.5))
        open += speed * dt
      }
      if (open > 1.78) (open = 1.78), (speed *= -0.3)
      if (open < 0) (open = 0), speed < -0.4 && k.sound(0, 'drum'), (speed *= -0.22)
      door.rotation.y = open
      // the leaf strikes the bell on its way, both ways
      if ((was < 0.13 && open >= 0.13) || (was > 0.13 && open <= 0.13)) (rung += 15 * Math.sign(speed || 1)), k.sound(9), k.sound(7)
      rung += (-ring * 420 - rung * 2.6) * dt
      ring += rung * dt
      bell.rotation.set(ring * 0.75, 0, ring * 0.5)
      swung += (-swing * 26 - swung * 0.7 + Math.sin(t * 1.1) * 0.25) * dt
      swing += swung * dt
      sign.rotation.z = swing
      gust = Math.max(0, gust - dt * 0.6)
      blow(t)
      const on = open > 0.3 ? 1 : 0
      lamp += (on - lamp) * (1 - Math.exp(-dt * (on ? 7 : 1.6)))
      light(lamp * (on && lamp > 0.25 && lamp < 0.6 ? 0.7 + Math.sin(t * 70) * 0.3 : 1))
      // the keeper hears the bell, comes to the door and waves
      waved = on ? waved + dt : 0
      const goal = on && waved > 0.35 ? OUT : IN
      const at = keeper.group.position
      const way = goal.x - at.x
      const step = Math.sign(way) * Math.min(Math.abs(way), dt * 0.85)
      at.x += step
      at.z = mix(IN.z, OUT.z, (at.x - IN.x) / (OUT.x - IN.x))
      const going = Math.abs(way) > 0.03
      const face = going ? Math.sign(way) * 1.2 : 0
      keeper.group.rotation.y += (face - keeper.group.rotation.y) * (1 - Math.exp(-dt * 8))
      keeper.pose(going ? 'walk' : on && waved < 9 ? 'wave' : 'idle', t)
      k.word = k.alone && on && waved > 1.2 && waved < 9 ? 'אפשר לפנות אליה' : null
      tumble(dt / 2)
      tumble(dt / 2)
    })
    for (const p of panes) p.raycast = () => {}
    k.prop('potted_plant_04', 1.68, 0, -0.27, { turn: 0.6, size: 1.7 })
    k.hot.push([0.62, 1.08, -0.35], [cx[0], 0.62, -0.1])
    k.play(15, [{ t: 0, x: -0.2, z: 1.5 }, { t: 1.6, x: 0.45, z: 0.3, turn: Math.PI, do: 'reach' }, { t: 2.2, x: 0.45, z: 0.3, turn: Math.PI, do: 'reach', hit: [0.62, 1.05, F + 0.06] }, { t: 2.9, x: 0.3, z: 0.75, turn: 2.6, do: 'wave' }, { t: 6.5, x: -0.45, z: 0.45, turn: Math.PI, do: 'low' }, { t: 7.4, x: -0.45, z: 0.45, turn: Math.PI, do: 'low', hit: [-0.49, 0.56, -0.2] }, { t: 9.4, x: 0.35, z: 0.55, turn: Math.PI, do: 'wave' }, { t: 11, x: 0.3, z: 0.6, turn: 2.4, do: 'reach', hit: [0.62, 1.05, F + 0.06] }, { t: 12.5, x: -0.2, z: 1.5, turn: 0 }])
  },

  // Field stones laid dry; a few of them are glazed yellow, give way under a hand and sing. When the hand stops, the wall goes on with the tune.
  108(k) {
    k.view = { eye: [-0.02, 1.3, 1.55], aim: [0.1, 0.62, -0.5] }
    watch(k, { eye: [-0.5, 1.45, 2.1], aim: [-0.48, 0.56, -0.5] })
    const [FRONT, DEEP] = [-0.3, 0.38]
    const glaze = [C.yellow, '#F2D25C', '#F9E07E', '#EFCB57', C.yellow]
    const own: V2[] = [[-1.62, -1.14], [-1.13, -0.7], [-0.24, 0.2], [0.66, 1.12], [1.13, 1.56]]
    const wall = laid(-2.9, 2.9, [0, 0.3, 0.56, 0.9], FRONT, DEEP, 3.1, own.map(([a, b], i) => ({ row: 2, a, b, tag: i, glaze: glaze[i] })))
    const heart = k.box(5.7, 0.8, 0.26, '#7D705C', 0, 0, FRONT - 0.24, { of: 'concrete', round: 0 })
    heart.castShadow = false
    const rough = stoneOf()
    type Piece = Stone & { mesh: THREE.Mesh; u: number; v: number; down: boolean; skew: number; due: number[] }
    const all: Piece[] = wall.map((s, i) => {
      const m = s.tag === null ? rough : stoneOf('enamel')
      return { ...s, mesh: setMesh(k, s.g, m, s.x, s.y, s.z), u: 0, v: 0, down: false, skew: hash(i) - 0.5, due: [] }
    })
    const sings = all.filter((s) => s.tag !== null).sort((a, b) => a.tag! - b.tag!)
    const lamps = sings.map((s) => {
      const m = s.mesh.material as THREE.MeshStandardMaterial
      m.emissive.set('#FFC93C')
      return m
    })
    // ---- what lies on the wall: pebbles and dry leaves, that jump when it trembles
    const loose = 26
    const pebbles = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2).scale(1, 0.62, 0.8), matter('stone', '#CDBE9F'), loose / 2)
    const leafShape = new THREE.Shape([[0, 0], [0.35, 0.25], [0.45, 0.6], [0.2, 1], [0, 1.3], [-0.2, 1], [-0.45, 0.6], [-0.35, 0.25]].map((p) => new THREE.Vector2(...(p as V2))))
    const leafG = new THREE.ShapeGeometry(leafShape, 4).rotateX(-Math.PI / 2)
    {
      const p = leafG.getAttribute('position')
      for (let i = 0; i < p.count; i++) p.setY(i, Math.abs(p.getX(i)) * 0.4 + p.getZ(i) * p.getZ(i) * 0.2)
      leafG.computeVertexNormals()
    }
    const dry = matter('paper', '#B98A4A').clone()
    dry.side = THREE.DoubleSide
    const leaves = new THREE.InstancedMesh(leafG, dry, loose / 2)
    for (const m of [pebbles, leaves]) (m.frustumCulled = false), (m.receiveShadow = true), (m.raycast = () => {}), k.add(m)
    const crest = all.filter((s) => s.quad[2][1] > 0.8)
    const topAt = (x: number) => {
      const s = crest.find((c) => x >= c.quad[3][0] && x <= c.quad[2][0]) ?? crest[0]
      return { s, y: mix(s.quad[3][1], s.quad[2][1], clamp((x - s.quad[3][0]) / (s.quad[2][0] - s.quad[3][0]), 0, 1)) }
    }
    const bits = Array.from({ length: loose }, (_, i) => {
      const x = -1.95 + (i / loose) * 3.9 + (hash(i * 3) - 0.5) * 0.12
      const { s, y } = topAt(x)
      const leaf = i % 2
      return { x, z: FRONT - 0.08 - hash(i * 7) * 0.2, floor: y + (leaf ? 0.006 : 0.006), y: 0, v: 0, turn: hash(i * 5) * 6, tip: 0, spin: 0, size: leaf ? 0.05 + hash(i) * 0.02 : 0.014 + hash(i) * 0.014, s, leaf }
    })
    // ---- the dust that sits in a joint, and flies out of it
    const DUST = 90
    const dust = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 5), new THREE.MeshLambertMaterial({ color: '#F1DC9A', side: THREE.DoubleSide, emissive: '#F1DC9A', emissiveIntensity: 0.25 }), DUST)
    dust.frustumCulled = false
    dust.raycast = () => {}
    k.add(dust)
    const motes = Array.from({ length: DUST }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, a: 0 }))
    let mote = 0
    const puff = (s: Piece, n: number) => {
      for (let i = 0; i < n; i++) {
        const o = motes[(mote = (mote + 1) % DUST)]
        const [a, b, c, d] = s.quad
        const side = i % 4
        const e = Math.random()
        const [from, till] = [[d, c], [b, c], [a, b], [a, d]][side]
        o.p.set(mix(from[0], till[0], e), mix(from[1], till[1], e), FRONT + 0.012)
        o.v.set((o.p.x - s.x) * (1 + Math.random() * 1.6), (o.p.y - s.y) * 2.4 + Math.random() * 0.7, 0.25 + Math.random() * 0.75)
        o.life = 0.8 + Math.random() * 0.7
        o.a = Math.random() * 6
      }
    }
    // ---- a stroke: the stone gives way, and the tremor runs through its neighbours
    const waves = Array.from({ length: 8 }, () => ({ x: 0, y: 0, r: 99, much: 0 }))
    let wave = 0
    const strike = (s: Piece, much = 1) => {
      s.v += (s.tag === null ? 0.32 : 0.85) * much
      Object.assign(waves[(wave = (wave + 1) % waves.length)], { x: s.x, y: s.y, r: 0, much: (s.tag === null ? 0.4 : 1) * much })
      puff(s, s.tag === null ? 5 : 16)
      if (s.tag === null) k.sound(Math.round((s.x + 3) * 2) % 5, 'drum')
      else k.sound([0, 2, 4, 5, 7][s.tag])
    }
    let clock = 0
    let heard: { n: number; t: number }[] = []
    let reply: { n: number; t: number }[] = []
    let said = 0
    const play = (s: Piece) => {
      strike(s)
      reply = []
      if (s.tag !== null) heard = [...heard.slice(-6), { n: s.tag, t: clock }]
    }
    const under = (p: THREE.Vector3) => {
      let best: Piece | null = null
      for (const s of all) {
        const [a, b, c, d] = s.quad
        const e = clamp((p.x - a[0]) / (b[0] - a[0]), 0, 1)
        if (p.x > Math.min(a[0], d[0]) && p.x < Math.max(b[0], c[0]) && p.y > mix(a[1], b[1], e) && p.y < mix(d[1], c[1], e) + (s.quad[2][1] > 0.8 ? 0.12 : 0)) best = s
      }
      return best
    }
    let hand: Piece | null = null
    const press = (s: Piece | null) => {
      if (s === hand) return
      if (hand) hand.down = false
      hand = s
      if (s) (s.down = true), play(s)
    }
    k.hold(all.map((s) => s.mesh), {
      plane: 'wall',
      start: (_, what) => press(all.find((s) => s.mesh === what) ?? null),
      move: (p) => press(under(p)),
      end: () => press(null),
    })
    k.onTouch.push((p) => {
      const s = k.alone ? null : under(p)
      if (s) play(s)
    })
    const plants: THREE.Group[] = [
      k.prop('fern_02', -1.9, 0.04, -0.14, { size: 0.36, turn: 0.6 }),
      k.prop('periwinkle_plant', -0.45, 0.04, -0.16, { size: 0.72, turn: 3.2 }),
      k.prop('periwinkle_plant', 0.75, 0.04, -0.16, { size: 0.8, turn: 0.15 }),
      k.prop('fern_02', 2.0, 0.04, -0.14, { size: 0.4, turn: 2.6 }),
      k.prop('shrub_03', -1.2, 0.72, -0.92, { size: 1.5 }),
    ]
    bed(k, -2.85, 2.85, FRONT - 0.02, -0.03, 5)
    k.box(5.6, 0.7, 0.4, '#8F7B5E', 0, 0, -0.98, { of: 'concrete', round: 0.05 })
    const shaken = plants.map(() => 0)
    const [m4, q, eu, at, size] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(), new THREE.Vector3()]
    beat(k, (dt, t) => {
      clock = t
      // the hand has stopped: the wall takes the tune, turns it round and brings it home
      const last = heard[heard.length - 1]
      if (last && !hand && !reply.length && t - last.t > (k.alone ? 0.95 : 1.4)) {
        const gaps = heard.map((h, i) => (i ? clamp(h.t - heard[i - 1].t, 0.2, 0.55) : 0.3))
        const turned = heard.map((h) => h.n).reverse()
        const tune = turned.length === 1 ? [clamp(turned[0] + 1, 0, 4), turned[0] ? 0 : 2] : [...turned.slice(1), turned[turned.length - 1] === 0 ? 2 : 1, 0]
        let when = t
        reply = tune.map((n, i) => ({ n, t: (when += gaps[i % gaps.length] || 0.35) }))
        heard = []
        said = 1
      }
      while (reply.length && reply[0].t <= t) strike(sings[reply.shift()!.n], 1.05), reply.length || (said = 2.2)
      if (!reply.length) said = Math.max(0, said - dt)
      k.word = k.alone && (reply.length || said > 0) ? 'הקיר עונה' : null
      for (const w of waves) {
        if (w.r > 4) continue
        const from = w.r
        w.r += dt * 3.1
        for (const s of all) {
          const d = Math.hypot(s.x - w.x, s.y - w.y)
          if (d > 0.05 && d > from && d <= w.r) s.v += w.much * 0.36 * Math.exp(-d * 0.85)
        }
        for (const b of bits) {
          const d = Math.hypot(b.x - w.x, b.floor - w.y - 0.1)
          if (d >= from && d < w.r && w.much > 0.3) (b.v = w.much * (b.leaf ? 1.5 : 1.25) * Math.exp(-d * 0.8) * (0.7 + Math.random() * 0.5)), (b.spin = (Math.random() - 0.5) * 9)
        }
        plants.forEach((g, i) => Math.abs(g.position.x - w.x) < w.r && Math.abs(g.position.x - w.x) >= from && (shaken[i] = w.much * Math.exp(-w.r * 0.7)))
      }
      for (let step = 0; step < 2; step++) {
        const h = dt / 2
        for (const s of all) {
          const rest = s.down ? (s.tag === null ? 0.012 : 0.042) : 0
          s.v += ((rest - s.u) * 330 - s.v * 7.5) * h
          s.u += s.v * h
        }
      }
      for (const s of all) {
        s.mesh.position.set(s.x, s.y + s.u * 0.12, s.z - s.u)
        s.mesh.rotation.set(-s.u * 0.6, s.u * s.skew * 1.6, s.u * s.skew * 0.9)
      }
      sings.forEach((s, i) => (lamps[i].emissiveIntensity = 0.05 + clamp(s.u * 11, 0, 0.55)))
      let [i, j] = [0, 0]
      for (const b of bits) {
        if (b.y > 0 || b.v > 0) {
          b.v -= (b.leaf ? 5.5 : G) * dt
          b.y += b.v * dt
          b.turn += b.spin * dt * 0.5
          b.tip = b.y > 0.004 ? Math.sin(b.y * 22 + b.turn) * (b.leaf ? 0.8 : 0.4) : 0
          if (b.y <= 0) (b.y = 0), (b.tip = 0), (b.v = b.v < -0.4 && !b.leaf ? -b.v * 0.35 : 0)
        }
        const g = b.leaf ? leaves : pebbles
        g.setMatrixAt(b.leaf ? i++ : j++, m4.compose(at.set(b.x, b.floor + b.y + b.s.u * 0.12, b.z - b.s.u), q.setFromEuler(eu.set(b.tip, b.turn, b.tip * 0.6)), size.setScalar(b.size)))
      }
      leaves.instanceMatrix.needsUpdate = pebbles.instanceMatrix.needsUpdate = true
      motes.forEach((o, n) => {
        if (o.life > 0) {
          o.life -= dt
          o.v.multiplyScalar(Math.exp(-2.6 * dt))
          o.v.y -= 1.5 * dt
          o.p.addScaledVector(o.v, dt)
          o.a += dt * 5
        }
        dust.setMatrixAt(n, m4.compose(o.p, q.setFromEuler(eu.set(o.a, o.a * 0.7, n)), size.setScalar(o.life > 0 ? 0.0075 * smooth(0, 0.35, o.life) * (0.6 + (n % 5) * 0.16) : 0)))
      })
      dust.instanceMatrix.needsUpdate = true
      plants.forEach((g, n) => {
        shaken[n] *= Math.exp(-dt * 2.4)
        g.rotation.z = Math.sin(t * 0.9 + n) * 0.012 + Math.sin(t * 19 + n) * shaken[n] * 0.07
      })
    })
    k.hot.push([-1.38, 0.74, -0.24], [-0.02, 0.74, -0.24])
    const [Z, hit] = [0.2, (n: number): V3 => [sings[n].x, 0.74, FRONT]]
    const back = Math.PI
    k.play(13, [{ t: 0, x: -2.2, z: 0.9 }, { t: 1, x: -1.5, z: Z, turn: back, do: 'low' }, { t: 1.6, x: -1.5, z: Z, turn: back, do: 'low', hit: hit(0) }, { t: 2.3, x: -1.05, z: Z, turn: back, do: 'low' }, { t: 2.6, x: -1.05, z: Z, turn: back, do: 'low', hit: hit(1) }, { t: 3.6, x: -0.15, z: Z, turn: back, do: 'low' }, { t: 3.9, x: -0.15, z: Z, turn: back, do: 'low', hit: hit(2) }, { t: 4.6, x: -0.1, z: 0.45, turn: back }, { t: 8.6, x: -0.1, z: 0.5, turn: back, do: 'wave' }, { t: 10.4, x: 0.6, z: 1, turn: 0 }])
  },

  // A marble with a drawing in it goes into the wall, comes out on two steel rails, and falls into the letter box of somebody who lives here. Tomorrow a drawer opens.
  109(k) {
    k.view = { eye: [-0.2, 1.22, 1.72], aim: [-0.04, 0.47, -0.2] }
    const eye = watch(k, { eye: [-0.36, 1.55, 2.75], aim: [-0.3, 0.42, -0.2] })
    const [FRONT, DEEP, R] = [-0.28, 0.4, 0.058]
    const hole: V3 = [-1.18, 0.79, FRONT + 0.02]
    const wall = laid(-2.5, 2.1, [0, 0.34, 0.64, 0.95], FRONT, DEEP, 12.4, [{ row: 2, a: hole[0] - 0.17, b: hole[0] + 0.17, tag: -1 }, { row: 1, a: -1.04, b: -0.6, tag: 1 }])
    wall.push({ ...hewn([[-1.352, 0.925], [-1.008, 0.925], [-1.012, 1.02], [-1.345, 1.025]], 0.42, FRONT + 0.025, 77), tag: null })
    setMesh(k, mergeGeometries(wall.map((s) => s.g.translate(s.x, s.y, s.z))), stoneOf())
    k.box(4.4, 0.84, 0.24, '#7D705C', -0.2, 0, FRONT - 0.29, { of: 'concrete', round: 0 }).castShadow = false

    // ---- the mouth in the wall: a plate of brass round a real hole
    const plate = (w: number, t: number, thick: number, holes: { x: number; y: number; r?: number; w?: number; h?: number }[], round = 0.02) => {
      const s = new THREE.Shape()
      const [a, b] = [w / 2, t / 2]
      s.moveTo(-a + round, -b).lineTo(a - round, -b).quadraticCurveTo(a, -b, a, -b + round).lineTo(a, b - round).quadraticCurveTo(a, b, a - round, b).lineTo(-a + round, b).quadraticCurveTo(-a, b, -a, b - round).lineTo(-a, -b + round).quadraticCurveTo(-a, -b, -a + round, -b)
      for (const h of holes) {
        const p = new THREE.Path()
        if (h.r) p.absarc(h.x, h.y, h.r, 0, TAU, true)
        else p.moveTo(h.x - h.w! / 2, h.y - h.h! / 2).lineTo(h.x - h.w! / 2, h.y + h.h! / 2).lineTo(h.x + h.w! / 2, h.y + h.h! / 2).lineTo(h.x + h.w! / 2, h.y - h.h! / 2).closePath()
        s.holes.push(p)
      }
      const bevel = Math.min(0.004, thick / 3)
      return new THREE.ExtrudeGeometry(s, { depth: thick - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 28 }).translate(0, 0, bevel - thick / 2)
    }
    const brass = '#B79C70'
    const h = new Heap()
    h.put('bronze', brass, plate(0.33, 0.29, 0.02, [{ x: 0, y: 0, r: 0.082 }]).translate(hole[0], hole[1], FRONT + 0.005))
    h.put('bronze', '#CDB287', new THREE.TorusGeometry(0.084, 0.0125, 14, 48).translate(hole[0], hole[1], FRONT + 0.016))
    for (const x of [-0.14, 0.14]) for (const y of [-0.12, 0.12]) h.screw(hole[0] + x, hole[1] + y, FRONT + 0.018, 0.009, brass)
    h.box('concrete', '#6E6250', 0.36, 0.33, 0.05, hole[0], hole[1] - 0.165, FRONT - 0.2, { round: 0 })
    const dark = k.solid(new THREE.CylinderGeometry(0.083, 0.083, 0.24, 32, 1, true).rotateX(Math.PI / 2), '#5A4327', [hole[0], hole[1], FRONT - 0.12], { of: 'bronze', own: true })
    ;(dark.material as THREE.MeshStandardMaterial).side = THREE.BackSide
    k.tube(0.084, 0.01, '#241C14', hole[0], hole[1], FRONT - 0.23, { of: 'rubber' }).rotation.x = Math.PI / 2

    // ---- the rails: two rods on pins let into the stone
    const run: V3[] = [[-0.98, 0.7, FRONT - 0.06], [-0.9, 0.685, FRONT + 0.09], [-0.72, 0.655, FRONT + 0.125], [-0.42, 0.6, FRONT + 0.13], [-0.15, 0.592, FRONT + 0.16], [0.08, 0.635, FRONT + 0.24], [0.24, 0.655, FRONT + 0.32], [0.33, 0.652, FRONT + 0.36]]
    const curve = new THREE.CatmullRomCurve3(run.map((p) => new THREE.Vector3(...p)), false, 'centripetal')
    const long = curve.getLength()
    const [WIDE, ROD] = [0.034, 0.0095]
    const side = (e: number) => new THREE.CatmullRomCurve3(Array.from({ length: 46 }, (_, i) => {
      const [p, d] = [curve.getPointAt(i / 45), curve.getTangentAt(i / 45)]
      return p.add(new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(e * WIDE))
    }))
    for (const e of [-1, 1]) h.put('steel', '#B4B8B8', new THREE.TubeGeometry(side(e), 90, ROD, 10))
    const sit = Math.sqrt((R + ROD) ** 2 - WIDE ** 2)
    for (const u of [0.17, 0.36, 0.55, 0.74, 0.92]) {
      const [p, d] = [curve.getPointAt(u), curve.getTangentAt(u)]
      const o = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(WIDE)
      // a cradle under the two rods, and a pin back into the wall
      const cradle = new THREE.CatmullRomCurve3([[1, 0], [0.75, -0.03], [0, -0.042], [-0.75, -0.03], [-1, 0]].map(([a, y]) => p.clone().addScaledVector(o, a).setY(p.y + y)))
      h.put('steel', C.steel, new THREE.TubeGeometry(cradle, 16, 0.0055, 8))
      h.rod('steel', C.steel, 0.008, [p.x, p.y - 0.042, p.z], [p.x, p.y - 0.055, FRONT - 0.03])
      h.put('steel', C.steel, new THREE.CylinderGeometry(0.024, 0.024, 0.01, 20).rotateX(Math.PI / 2).translate(p.x, p.y - 0.054, FRONT + 0.02))
    }
    // where the marble comes out again
    h.put('bronze', '#CDB287', new THREE.TorusGeometry(0.075, 0.011, 12, 36).rotateY(0.35).translate(-0.93, 0.735, FRONT + 0.025))
    h.put('rubber', '#241C14', new THREE.CylinderGeometry(0.074, 0.074, 0.012, 30).rotateX(Math.PI / 2).rotateY(0.35).translate(-0.935, 0.735, FRONT + 0.016))

    // ---- the letter box, folded from enamelled sheet
    const [BX, BZ, BW, BH, BD, B0] = [0.62, 0.1, 0.78, 0.5, 0.42, 0.07]
    const [TOP, FACE] = [B0 + BH, BZ + BD / 2]
    const [HX, HZ] = [0.41, FRONT + 0.37]
    const [PX, PY] = [0.52, 0.425]
    const red = C.red
    h.put('enamel', red, plate(BW, BH, 0.014, [{ x: PX - BX, y: PY - B0 - BH / 2, r: 0.095 }, { x: 0, y: -0.13, w: 0.56, h: 0.155 }]).translate(BX, B0 + BH / 2, FACE - 0.007))
    h.put('enamel', red, plate(BW + 0.03, BD + 0.03, 0.02, [{ x: HX - BX, y: -(HZ - BZ), r: 0.082 }], 0.03).rotateX(-Math.PI / 2).translate(BX, TOP + 0.01, BZ))
    for (const e of [-1, 1]) h.box('enamel', red, 0.012, BH, BD - 0.014, BX + e * (BW / 2 - 0.006), B0, BZ - 0.007, { round: 0.004 })
    h.box('enamel', '#B9626A', BW - 0.01, BH, 0.012, BX, B0, BZ - BD / 2 + 0.006, { round: 0 })
    h.box('enamel', '#B9626A', BW - 0.02, 0.01, BD - 0.02, BX, 0.29, BZ, { round: 0 }).box('enamel', red, BW - 0.01, 0.012, BD - 0.02, BX, B0, BZ, { round: 0 })
    for (const x of [BX - 0.3, BX + 0.3]) h.box('steel', C.dark, 0.05, B0, BD - 0.06, x, 0, BZ, { round: 0.006 }).box('steel', C.dark, 0.11, 0.008, BD, x, 0, BZ, { round: 0 })
    for (const e of [-1, 1]) for (const y of [B0 + 0.03, TOP - 0.03]) h.screw(BX + e * (BW / 2 - 0.03), y, FACE + 0.002)
    h.put('bronze', brass, new THREE.TorusGeometry(0.098, 0.011, 12, 44).translate(PX, PY, FACE + 0.002))
    for (let i = 0; i < 6; i++) h.screw(PX + Math.cos((i / 6) * TAU) * 0.098, PY + Math.sin((i / 6) * TAU) * 0.098, FACE + 0.013, 0.005, brass)
    h.put('bronze', '#CDB287', new THREE.TorusGeometry(0.086, 0.01, 12, 44).rotateX(Math.PI / 2).translate(HX, TOP + 0.022, HZ))
    // the hinge of the flap, and the foot of the flag
    h.rod('steel', C.steel, 0.007, [HX - 0.045, TOP + 0.03, HZ - 0.094], [HX + 0.045, TOP + 0.03, HZ - 0.094])
    const FX = BX + BW / 2 - 0.1
    h.tube('steel', C.steel, 0.02, 0.03, FX, TOP + 0.02, BZ + 0.06)
    h.down(k)
    const pane = k.tube(0.095, 0.006, '#E4EFF0', PX, PY, FACE - 0.004, { see: 0.12, of: 'glass' })
    pane.rotation.x = Math.PI / 2
    const flap = new THREE.Group()
    flap.position.set(HX, TOP + 0.022, HZ - 0.08)
    const fk = new Kit()
    fk.solid(new THREE.CylinderGeometry(0.076, 0.076, 0.006, 36).translate(0, 0, 0.08), brass, [0, 0, 0], { of: 'bronze' })
    fk.solid(new THREE.SphereGeometry(0.011, 14, 10).translate(0, 0.008, 0.135), brass, [0, 0, 0], { of: 'bronze' })
    flap.add(fk.group)
    k.add(flap)
    const flag = new THREE.Group()
    flag.position.set(FX, TOP + 0.05, BZ + 0.06)
    const gk = new Kit()
    gk.rod(0.006, [0, -0.02, 0], [0, 0.23, 0], C.steel, { of: 'steel' })
    gk.solid(plate(0.13, 0.085, 0.007, [], 0.012).translate(-0.07, 0.185, 0), C.yellow, [0, 0, 0], { of: 'enamel' })
    flag.add(gk.group)
    k.add(flag)
    // the drawer: a tray on runners, with a front and a pull
    const drawer = new THREE.Group()
    k.add(drawer)
    const dh = new Heap()
    const DY = B0 + BH / 2 - 0.13
    dh.box('enamel', '#D9777E', 0.59, 0.155, 0.018, BX, DY - 0.085, FACE + 0.011, { round: 0.008 })
    dh.box('wood', '#CFA672', 0.52, 0.012, 0.32, BX, DY - 0.07, FACE - 0.16)
    for (const e of [-1, 1]) dh.box('wood', '#CFA672', 0.012, 0.09, 0.32, BX + e * 0.262, DY - 0.07, FACE - 0.16)
    dh.box('wood', '#CFA672', 0.52, 0.09, 0.012, BX, DY - 0.07, FACE - 0.315)
    dh.box('cloth', '#F4EAD3', 0.5, 0.006, 0.29, BX, DY - 0.058, FACE - 0.155, { round: 0 })
    dh.put('bronze', brass, new THREE.TorusGeometry(0.045, 0.0085, 10, 24, Math.PI).rotateX(Math.PI * 0.86).translate(BX, DY + 0.01, FACE + 0.026))
    for (const e of [-1, 1]) dh.put('bronze', brass, new THREE.SphereGeometry(0.0125, 12, 10).translate(BX + e * 0.045, DY + 0.01, FACE + 0.024))
    const tray = new Kit()
    dh.down(tray)
    drawer.add(tray.group)

    // ---- a hollowed stone on the ground, where marbles wait
    const [OX, OZ, OR] = [-0.62, 0.34, 0.24]
    const bowl = new THREE.LatheGeometry([[0.001, 0.02], [0.06, 0.028], [0.12, 0.056], [0.17, 0.095], [0.2, 0.128], [0.215, 0.134], [0.236, 0.124], [0.25, 0.08], [0.25, 0.03], [0.24, 0]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 48)
    {
      const p = bowl.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const w = 1 + (noise(p.getX(i) * 9 + 4, p.getY(i) * 9, p.getZ(i) * 9) - 0.5) * 0.1
        p.setXYZ(i, p.getX(i) * w, p.getY(i), p.getZ(i) * w)
      }
      bowl.computeVertexNormals()
      // the hollow keeps its own shade, and is polished by marbles
      const tone = new Float32Array(p.count * 3)
      const c = new THREE.Color()
      for (let i = 0; i < p.count; i++) {
        const d = Math.hypot(p.getX(i), p.getZ(i))
        c.set('#E0D3B8').multiplyScalar(0.82 + noise(p.getX(i) * 22, p.getY(i) * 22, p.getZ(i) * 22) * 0.3)
        c.multiplyScalar(d < 0.2 ? mix(0.42, 0.95, smooth(0.03, 0.2, d)) : mix(0.55, 1, smooth(0, 0.09, p.getY(i))))
        tone.set([c.r, c.g, c.b], i * 3)
      }
      bowl.setAttribute('color', new THREE.BufferAttribute(tone, 3))
    }
    setMesh(k, facets(bowl, 1.1, 0.3), stoneOf(), OX, 0, OZ)
    const ground = (x: number, z: number) => {
      const d = Math.hypot(x - OX, z - OZ)
      return d < 0.2 ? 0.02 + d * d * 2.7 : d < OR ? 0.128 : 0
    }

    // ---- the marbles: glass, a twist of colour, and in the middle a child's drawing on a round of paper
    const pictures: ((g: CanvasRenderingContext2D) => void)[] = [
      // a house
      (g) => (g.strokeRect(38, 62, 52, 42), g.moveTo(30, 64), g.lineTo(64, 30), g.lineTo(98, 64), g.moveTo(58, 104), g.lineTo(58, 82), g.lineTo(72, 82), g.lineTo(72, 104)),
      // the sun
      (g) => {
        g.arc(64, 64, 18, 0, 7)
        for (let i = 0; i < 9; i++) g.moveTo(64 + Math.cos(i * 0.7) * 26, 64 + Math.sin(i * 0.7) * 26), g.lineTo(64 + Math.cos(i * 0.7) * 40, 64 + Math.sin(i * 0.7) * 40)
      },
      // a fish
      (g) => (g.ellipse(58, 64, 28, 17, 0, 0, 7), g.moveTo(85, 64), g.lineTo(104, 48), g.lineTo(104, 80), g.lineTo(85, 64), g.moveTo(46, 58), g.arc(44, 58, 2, 0, 7)),
      // a flower
      (g) => {
        for (let i = 0; i < 6; i++) g.moveTo(64 + Math.cos(i * 1.05) * 26, 50 + Math.sin(i * 1.05) * 26), g.arc(64 + Math.cos(i * 1.05) * 15, 50 + Math.sin(i * 1.05) * 15, 10, i * 1.05, i * 1.05 + 7)
        g.moveTo(64, 74), g.lineTo(62, 108), g.moveTo(63, 94), g.lineTo(80, 82)
      },
      // a boat
      (g) => (g.moveTo(28, 80), g.lineTo(100, 80), g.lineTo(86, 100), g.lineTo(42, 100), g.lineTo(28, 80), g.moveTo(62, 78), g.lineTo(62, 28), g.lineTo(92, 70), g.lineTo(62, 70)),
      // a heart
      (g) => (g.moveTo(64, 100), g.bezierCurveTo(10, 62, 36, 22, 64, 50), g.bezierCurveTo(92, 22, 118, 62, 64, 100)),
      // a cat
      (g) => (g.arc(64, 70, 27, 0, 7), g.moveTo(42, 54), g.lineTo(40, 30), g.lineTo(58, 44), g.moveTo(70, 44), g.lineTo(88, 30), g.lineTo(86, 54), g.moveTo(56, 66), g.lineTo(56, 69), g.moveTo(74, 66), g.lineTo(74, 69), g.moveTo(56, 80), g.quadraticCurveTo(64, 88, 72, 80)),
      // a star
      (g) => Array.from({ length: 11 }, (_, i) => (i ? g.lineTo : g.moveTo).call(g, 64 + Math.sin(i * 0.628) * (i % 2 ? 16 : 40), 66 - Math.cos(i * 0.628) * (i % 2 ? 16 : 40))),
    ]
    const inks: [string, string][] = [['#4F86AD', '#C9503F'], [C.yellow, '#C96A35'], [C.red, '#4F86AD'], ['#7FB290', '#B9574F'], ['#8FB4D6', '#3E6F8E'], ['#E79BA0', '#C9503F'], [C.child, '#4A4541'], ['#A9CDB4', '#C96A35']]
    type Marble = { o: THREE.Group; grasp: THREE.Mesh; p: THREE.Vector3; v: THREE.Vector3; at: 'free' | 'held' | 'mouth' | 'pipe' | 'rail' | 'fall' | 'bin' | 'sink' | 'drawer' | 'spare'; s: number; w: number; time: number }
    const glass = new THREE.MeshPhysicalMaterial({ color: '#EAF4F2', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.1, envMap: matter('steel', C.steel).envMap, envMapIntensity: 1.6, clearcoat: 0.6, clearcoatRoughness: 0.02, depthWrite: false })
    const rim = new THREE.MeshStandardMaterial({ color: '#6F8F90', roughness: 0.15, transparent: true, opacity: 0.26, side: THREE.BackSide, envMap: glass.envMap, envMapIntensity: 0.5, depthWrite: false })
    const sphere = new THREE.SphereGeometry(R, 32, 24)
    const ribbon = (turn: number, r: number, wide: number) => {
      const g = new THREE.PlaneGeometry(1, 1, 3, 26)
      const p = g.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const [u, v] = [p.getX(i), p.getY(i) * 2]
        const a = turn + v * 2.1 + u * wide
        const rr = Math.sqrt(Math.max(0, 1 - v * v * 0.94)) * r
        p.setXYZ(i, Math.cos(a) * rr, v * r * 0.97, Math.sin(a) * rr)
      }
      g.computeVertexNormals()
      return g
    }
    // a finger is wider than a marble: what it takes hold of is bigger than what is seen
    const wider = new THREE.SphereGeometry(R * 1.8, 12, 8)
    const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
    const twist = mergeGeometries([ribbon(0, R * 0.86, 0.55), ribbon(TAU / 3, R * 0.86, 0.4), ribbon((TAU / 3) * 2, R * 0.86, 0.55)])
    const round = new THREE.CircleGeometry(R * 0.74, 32)
    const marbles: Marble[] = pictures.map((draw, i) => {
      const c = document.createElement('canvas')
      c.width = c.height = 128
      const g = c.getContext('2d', FLAT)!
      g.fillStyle = '#FDF8EA'
      g.fillRect(0, 0, 128, 128)
      g.strokeStyle = inks[i][1]
      g.lineWidth = 7
      g.lineCap = g.lineJoin = 'round'
      g.beginPath()
      draw(g)
      g.stroke()
      const map = new THREE.CanvasTexture(c)
      map.colorSpace = THREE.SRGBColorSpace
      const o = new THREE.Group()
      const swirl = matter('enamel', inks[i][0]).clone()
      swirl.side = THREE.DoubleSide
      const paper = new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.18 })
      const shell = new THREE.Mesh(sphere, glass)
      shell.renderOrder = 2
      const grasp = new THREE.Mesh(wider, unseen)
      const back = new THREE.Mesh(sphere, rim)
      back.renderOrder = 1
      back.raycast = () => {}
      o.add(back, new THREE.Mesh(twist, swirl), new THREE.Mesh(round, paper), shell, grasp)
      k.add(o)
      return { o, grasp, p: new THREE.Vector3(), v: new THREE.Vector3(), at: i < 5 ? 'free' : i === 5 ? 'bin' : 'spare', s: 0, w: 0, time: 0 }
    })
    ;([[-0.69, 0.1, 0.3], [-0.55, 0.1, 0.35], [-0.65, 0.1, 0.43], [-0.18, R, 0.55], [-1.1, R, 0.42], [PX + 0.02, 0.36, 0.2]] as V3[]).forEach((p, i) => marbles[i].p.set(...p))
    marbles.forEach((m, i) => m.o.rotation.set(-0.5 + hash(i) * 0.3, hash(i * 3) * 1 - 0.5, hash(i * 5) - 0.5))
    const spots = blots(k, marbles.length)
    const look = new THREE.Quaternion()
    const facing = new THREE.Object3D()
    const [to, tmp, tan] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    let held: Marble | null = null
    const canTake = (m: Marble) => m.at === 'free' || (m.at === 'drawer' && slide > 0.1)
    const take = (m: Marble) => ((held = m), (m.at = 'held'), m.v.set(0, 0, 0), to.copy(m.p))
    k.hold(marbles.map((m) => m.o), {
      plane: 'wall',
      start: (_, what) => {
        const m = marbles.find((o) => o.o === what.parent)!
        if (canTake(m)) take(m), k.sound(8)
      },
      move: (p) => {
        if (!held) return
        // the finger's line meets the wall, the face of the box or the ground: the marble is there
        const W = FRONT + R + 0.05
        eye.deep(p, W, to)
        if (to.y < R) eye.high(p, R + 0.01, to)
        eye.deep(p, FACE + R + 0.02, tmp)
        if (Math.abs(tmp.x - BX) < BW / 2 + R && tmp.y < TOP + 0.03 && tmp.y > R) to.copy(tmp)
        else {
          // over the lid, to be dropped into the box itself
          eye.deep(p, HZ, tmp)
          if (Math.abs(tmp.x - BX) < BW / 2 && tmp.y > TOP && tmp.y < TOP + 0.3) to.copy(tmp)
        }
        // the brass draws it in
        const d = Math.hypot(to.x - hole[0], to.y - hole[1])
        if (d < 0.2) to.lerp(tmp.set(hole[0], hole[1], FRONT + R * 0.7), 1 - smooth(0.05, 0.2, d))
        to.x = clamp(to.x, -2.3, 1.7)
        to.z = Math.min(to.z, 0.95)
      },
      end: () => {
        const m = held
        held = null
        if (!m) return
        m.at = 'free'
        if (Math.hypot(m.p.x - hole[0], m.p.y - hole[1]) < 0.12 && m.p.z < FRONT + 0.25) return send(m)
        // laid on the rails, it goes from there
        let [best, near] = [0, 0.11]
        for (let i = 4; i < 46; i++) {
          const d = curve.getPointAt(i / 46, tmp).setY(tmp.y + sit).distanceTo(m.p)
          if (d < near) (near = d), (best = i / 46)
        }
        if (best) return void Object.assign(m, { at: 'rail', s: best * long, w: 0.05 })
        m.v.clampLength(0, 2.4)
      },
    })
    const send = (m: Marble) => ((m.at = 'mouth'), (m.time = 0), m.v.set(0, 0, 0), k.sound(3))
    // the show: a small hand lifts one from the ground and brings it to the mouth
    let carried: Marble | null = null
    let shown = 0
    k.onTouch.push((p) => {
      if (k.alone) {
        const m = marbles.filter(canTake).sort((a, b) => a.p.distanceTo(p) - b.p.distanceTo(p))[0]
        if (m && m.p.distanceTo(p) < 0.15) (m.at = 'free'), m.v.set((hash(p.x * 50) - 0.5) * 0.8, 1.6, 0.25), k.sound(8)
        else if (Math.hypot(p.x - FX, p.y - TOP - 0.15) < 0.16) (up += 5), k.sound(6)
        else if (p.z > FACE - 0.02 && Math.abs(p.x - BX) < 0.35 && p.y < 0.3) (nudge = 1), k.sound(1, 'drum')
        return
      }
      if (p.y < 0.4) (carried = marbles.filter(canTake).sort((a, b) => a.p.distanceTo(p) - b.p.distanceTo(p))[0] ?? null), carried && ((carried.at = 'held'), (shown = 0))
      else if (carried) send(carried), (carried = null)
    })
    // ---- the box answers
    let [lid, lids, up, flagged, raise, slide, slid, nudge] = [0, 0, 0, 0, 0, 0, 0, 0]
    let answer = -1
    let come = false
    const bump = [0, 0]
    const fallIn = (m: Marble) => {
      m.at = 'bin'
      raise = 1
      answer = 0
      bump[1] += 0.5
      k.sound(5)
      k.sound(7)
    }
    const step = (dt: number) => {
      for (const m of marbles) {
        m.time += dt
        if (m.at === 'spare') continue
        if (m.at === 'held') {
          if (m === carried) {
            shown += dt
            to.set(mix(m.p.x, hole[0], smooth(0.3, 1.2, shown)), mix(0.35, hole[1], smooth(0.2, 1.2, shown)), mix(0.3, FRONT + 0.2, smooth(0.5, 1.4, shown)))
          } else if (m !== held) {
            m.at = 'free'
            continue
          }
          m.v.copy(to).sub(m.p).multiplyScalar(m === carried ? 6 : 17)
          m.p.addScaledVector(m.v, dt)
          // it turns its drawing to whoever holds it
          facing.position.copy(m.p)
          facing.lookAt(eye.eye)
          m.o.quaternion.slerp(look.copy(facing.quaternion), 1 - Math.exp(-dt * 7))
          continue
        }
        if (m.at === 'mouth') {
          m.v.x = (hole[0] - m.p.x) * 14
          m.v.y = (hole[1] - 0.028 - m.p.y) * 14
          m.v.z -= dt * 3.4
          m.p.addScaledVector(m.v, dt)
          m.o.rotateX(-dt * 9)
          if (m.p.z < FRONT - 0.16) (m.at = 'pipe'), (m.time = 0)
          continue
        }
        if (m.at === 'pipe') {
          m.p.set(hole[0] + m.time, 0.7, FRONT - 0.25)
          if (m.time > 0.42) Object.assign(m, { at: 'rail', s: 0.02, w: 0.32 }), k.sound(4)
          continue
        }
        if (m.at === 'rail') {
          const u = clamp(m.s / long, 0, 1)
          curve.getTangentAt(u, tan)
          m.w += (-tan.y * G * 0.6 - m.w * 0.22) * dt
          // the last rise is low, and still a weary marble gets over it
          if (m.w < 0.16 && u > 0.5) m.w += dt * 0.9
          // one that comes from behind hands its speed on to the one before it
          for (const o of marbles) if (o !== m && o.at === 'rail' && o.s >= m.s && o.s - m.s < R * 2) {
            if (m.w > o.w) ([m.w, o.w] = [o.w, m.w]), k.sound(9)
            m.s = Math.max(0.01, o.s - R * 2)
          }
          m.s += m.w * dt
          if (m.s < 0.01) (m.s = 0.01), (m.w = 0.2)
          curve.getPointAt(clamp(m.s / long, 0, 1), m.p)
          m.p.y += sit
          m.v.copy(tan).multiplyScalar(m.w)
          roll(m.o.quaternion, m.v, sit, dt)
          if (m.s >= long) m.at = 'fall'
          continue
        }
        m.v.y -= G * dt
        if (m.at === 'fall') {
          const k1 = 1 - Math.exp(-dt * 16)
          m.p.x += (HX - m.p.x) * k1
          m.p.z += (HZ - m.p.z) * k1
          m.p.y += m.v.y * dt
          roll(m.o.quaternion, m.v, R, dt)
          // it lands on the flap, and the flap gives way
          if (m.p.y - R < TOP + 0.03) {
            if (lid < 0.7) (lids += dt * 150), (m.v.y *= Math.exp(-dt * 14))
            lid = Math.max(lid, clamp((TOP + 0.03 - m.p.y + R) * 9, 0, 1.35))
          }
          if (m.p.y < TOP - 0.1) fallIn(m)
          continue
        }
        m.p.addScaledVector(m.v, dt)
        if (m.at === 'sink') {
          if (m.p.y < 0.2) (m.at = 'spare'), m.v.set(0, 0, 0)
          continue
        }
        if (m.at === 'bin') {
          // the shelf inside leans to the round window
          m.v.x += (PX - m.p.x) * dt * 2.2
          m.v.z += dt * 1.1
          if (m.p.y < 0.302 + R) (m.p.y = 0.302 + R), (m.v.y = m.v.y < -0.3 ? -m.v.y * 0.38 : 0), m.v.multiplyScalar(Math.exp(-dt * 1.8))
          for (const [a, lo, hi] of [['x', BX - BW / 2 + 0.02 + R, BX + BW / 2 - 0.02 - R], ['z', BZ - BD / 2 + 0.02 + R, FACE - 0.02 - R]] as const) if (m.p[a] < lo || m.p[a] > hi) (m.p[a] = clamp(m.p[a], lo, hi)), (m.v[a] *= -0.4)
        } else if (m.at === 'drawer') {
          const z = FACE - 0.16 + slide
          const floor = DY - 0.052 + R
          if (m.p.y < floor) (m.p.y = floor), (m.v.y = m.v.y < -0.3 ? -m.v.y * 0.3 : 0)
          m.v.multiplyScalar(Math.exp(-dt * 2))
          m.v.z -= slid * dt * 1.5
          if (Math.abs(m.p.z - z) > 0.085) (m.p.z = z + Math.sign(m.p.z - z) * 0.085), (m.v.z = slid)
          m.p.x = clamp(m.p.x, BX - 0.2, BX + 0.2)
        } else {
          const g = ground(m.p.x, m.p.z)
          if (m.p.y < g + R) {
            const fell = m.v.y
            const d = Math.hypot(m.p.x - OX, m.p.z - OZ)
            // it meets the outside of the bowl, or lies in it
            if (g > 0.127 && m.p.y < 0.13) {
              const [nx, nz] = [(m.p.x - OX) / d, (m.p.z - OZ) / d]
              m.p.x = OX + nx * (OR + 0.004)
              m.p.z = OZ + nz * (OR + 0.004)
              const into = m.v.x * nx + m.v.z * nz
              if (into < 0) (m.v.x -= nx * into * 1.5), (m.v.z -= nz * into * 1.5)
            } else {
              m.p.y = g + R
              if (fell < -0.7) k.sound(9)
              m.v.y = fell < -0.3 ? -fell * 0.42 : 0
              if (d < OR) {
                m.v.x -= (m.p.x - OX) * dt * 26
                m.v.z -= (m.p.z - OZ) * dt * 26
              }
              const slow = Math.exp(-dt * (d < OR ? 2.4 : 0.55))
              m.v.x *= slow
              m.v.z *= slow
            }
          }
          if (m.p.z < FRONT + R + 0.05) (m.p.z = FRONT + R + 0.05), (m.v.z = Math.abs(m.v.z) * 0.5)
          // the box stands in the way, or catches what falls on its lid
          if (Math.abs(m.p.x - BX) < BW / 2 + R && Math.abs(m.p.z - BZ) < BD / 2 + R) {
            if (m.p.y > TOP) {
              if (Math.hypot(m.p.x - HX, m.p.z - HZ) < 0.085) m.at = 'fall'
              else if (m.p.y < TOP + 0.02 + R) (m.p.y = TOP + 0.02 + R), (m.v.y = m.v.y < -0.3 ? -m.v.y * 0.35 : 0), (m.v.z += dt * 0.7)
            } else if (m.p.z > BZ) (m.p.z = FACE + R), (m.v.z = Math.abs(m.v.z) * 0.5)
            else (m.p.x = BX + Math.sign(m.p.x - BX) * (BW / 2 + R)), (m.v.x *= -0.5)
          }
          // the pavement falls a little back towards the wall
          if (m.p.z > 0.75) m.v.z -= dt * (m.p.z - 0.75) * 9
          if (m.p.x < -1.7) m.v.x += dt * 1.2
          if (m.p.x > 1.4) m.v.x -= dt * 1.2
        }
        for (const o of marbles) {
          if (o === m || o.at !== m.at) continue
          tmp.copy(m.p).sub(o.p)
          const d = tmp.length()
          if (d >= R * 2 || d < 1e-5) continue
          tmp.divideScalar(d)
          m.p.addScaledVector(tmp, (R * 2 - d) / 2)
          o.p.addScaledVector(tmp, (d - R * 2) / 2)
          const into = m.v.dot(tmp) - o.v.dot(tmp)
          if (into < 0) {
            if (into < -0.25) k.sound(9)
            m.v.addScaledVector(tmp, -into * 0.9)
            o.v.addScaledVector(tmp, into * 0.9)
          }
        }
        if (m.v.x ** 2 + m.v.z ** 2 < 2e-5) (m.v.x = 0), (m.v.z = 0)
        roll(m.o.quaternion, m.v, R, dt)
      }
      // the flap: a spring shuts it, and it claps
      lids += (-lid * 170 - lids * 5) * dt
      lid += lids * dt
      if (lid < 0) (lid = 0), (lids *= -0.42)
      if (lid > 1.35) (lid = 1.35), (lids *= -0.2)
      up += ((raise - flagged) * 60 - up * 4.2) * dt
      flagged += up * dt
      bump[1] += (-bump[0] * 500 - bump[1] * 11) * dt
      bump[0] += bump[1] * dt
      const full = marbles.some((m) => m.at === 'drawer')
      const want = come ? 0 : full ? 0.27 : nudge > 0 ? 0.05 : 0
      slid += ((want - slide) * 46 - slid * 9.5) * dt
      slide += slid * dt
      if (slide < 0) (slide = 0), (slid *= -0.25)
      nudge = Math.max(0, nudge - dt * 2.5)
    }
    beat(k, (dt, t) => {
      // whoever was showing it steps aside in the middle: the marble in that hand goes on its way
      if (k.alone && carried) {
        const m = carried
        carried = null
        if (Math.hypot(m.p.x - hole[0], m.p.y - hole[1]) < 0.15) send(m)
        else (m.at = 'free'), m.v.set(0, 0, 0)
      }
      for (let i = 0; i < 3; i++) step(dt / 3)
      if (answer >= 0) {
        answer += dt
        // tomorrow: the flag goes down, and somebody has answered
        if (answer > 2.4 && !come) come = true
        if (come && slide < 0.004 && answer > 2.7) {
          const bin = marbles.filter((m) => m.at === 'bin')
          const m = marbles.find((o) => o.at === 'spare') ?? (bin.length > 2 ? bin[0] : undefined)
          if (m) {
            m.at = 'drawer'
            m.v.set(0, 0, 0)
            m.p.set(BX - 0.12 + marbles.filter((o) => o.at === 'drawer').length * 0.12 - 0.1, DY + 0.02, FACE - 0.14)
            facing.position.copy(m.p)
            facing.lookAt(eye.eye)
            m.o.quaternion.copy(facing.quaternion)
          }
          // the box is not a store: old letters go down to whoever lives here
          if (marbles.filter((o) => o.at === 'bin').length > 3 || !marbles.some((o) => o.at === 'spare')) bin.length > 2 && bin[0].at === 'bin' && (bin[0].at = 'sink')
          come = false
          raise = 0
          answer = -1
          told = 4.5
          k.sound(6)
          k.sound(9)
        }
      }
      told = Math.max(0, told - dt)
      k.word = !k.alone ? null : answer > 0.25 ? 'מחר מחכה תשובה' : told > 0.1 ? 'ולמחרת, תשובה' : null
      flap.rotation.x = lid
      flag.rotation.z = -1.45 + flagged * 1.45 + Math.sin(t * 1.3) * 0.006
      drawer.position.z = slide
      flap.position.y = TOP + 0.022 - bump[0] * 0.3
      marbles.forEach((m, i) => {
        m.o.visible = m.at !== 'spare' && m.at !== 'pipe'
        m.o.position.copy(m.p)
        m.grasp.visible = m.at === 'free' || m.at === 'drawer'
        const g = ground(m.p.x, m.p.z)
        const low = m.at === 'free' || m.at === 'held' ? clamp(1 - (m.p.y - R - g) * 1.4, 0, 1) : 0
        const on = Math.abs(m.p.x - BX) < BW / 2 && Math.abs(m.p.z - BZ) < BD / 2 ? 0 : 1
        spots.set(i, m.p.x + 0.01, g + (Math.hypot(m.p.x - OX, m.p.z - OZ) < OR ? 0.012 : 0.006), m.p.z, R * 1.05 * low * on)
      })
      spots.m.instanceMatrix.needsUpdate = true
    })
    let told = 0
    bed(k, -2.45, -1.52, FRONT - 0.02, -0.03, 8)
    bed(k, 1.08, 2.05, FRONT - 0.02, -0.03, 9)
    k.prop('fern_02', -1.98, 0.04, -0.14, { size: 0.36, turn: 0.4 })
    k.prop('periwinkle_plant', 1.55, 0.04, -0.15, { size: 0.75, turn: 0.1 })
    k.prop('shrub_03', -0.5, 0.78, -0.96, { size: 1.5 })
    k.box(4.4, 0.76, 0.36, '#8F7B5E', -0.2, 0, -0.99, { of: 'concrete', round: 0.05 })
    k.hot.push([-0.62, 0.17, 0.34], [hole[0], hole[1], FRONT + 0.1])
    k.play(13, [{ t: 0, x: -1.7, z: 1.1 }, { t: 1, x: -0.9, z: 0.62, turn: 2.6, do: 'low' }, { t: 1.6, x: -0.9, z: 0.62, turn: 2.6, do: 'low', hit: [-0.66, 0.12, 0.42] }, { t: 2.1, x: -0.9, z: 0.62, turn: Math.PI }, { t: 2.8, x: -1.3, z: 0.2, turn: Math.PI, do: 'reach' }, { t: 3.5, x: -1.3, z: 0.2, turn: Math.PI, do: 'reach', hit: hole }, { t: 4.4, x: -1.25, z: 0.45, turn: 2.4 }, { t: 6.2, x: 0.1, z: 0.75, turn: 2.5, do: 'low' }, { t: 9.8, x: 0.1, z: 0.8, turn: 0.2, do: 'wave' }, { t: 11.4, x: -0.6, z: 1.2 }])
  },
}
