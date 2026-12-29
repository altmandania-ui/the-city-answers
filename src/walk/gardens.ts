// The front gardens: the low walls between the pavement and the houses, their gates, and what grows behind them.
// Where the plots end is the city's (server/app/lots.py, laid out in pavement.ts). What the walls are made of and what grows there
// nobody publishes: it is drawn as such gardens are, a little different in each, and the same at every visit.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2 } from '../find/api'
import { railing, type Land } from './city'
import { GARDEN, OTHER, ROAD, ZEBRA, far, onLine } from './ground'
import { Sheet, across, normals, paint, scan, type Run, type Way } from './pavement'
import { agave, cycad, gas, lantana, strelitzia, tongue, turf, yucca } from './plants'
import { type Setter, depthOf, placed, rising, roll } from './stagehand'
import { LEAF, type Leaf, leafSkin } from './trees'
import { FLAT } from './flat'

type V3 = [number, number, number]
/** small painted leaves and petals on clear ground: blades of grass, and a flower with five petals */
function sprite(kind: 'grass' | 'flower') {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d', FLAT)!
  if (kind === 'grass') for (let i = 0; i < 26; i++) {
    const [x, lean, high] = [44 + roll(i) * 40, (roll(i + 0.4) - 0.5) * 96, 50 + roll(i + 0.7) * 72]
    const v = 150 + roll(i + 0.2) * 105
    g.fillStyle = `rgb(${v},${v},${v * 0.92})`
    g.beginPath(), g.moveTo(x - 3, 128), g.quadraticCurveTo(x + lean * 0.2, 128 - high * 0.6, x + lean, 128 - high), g.quadraticCurveTo(x + lean * 0.3 + 5, 128 - high * 0.5, x + 4, 128), g.fill()
  }
  else {
    for (let i = 0; i < 5; i++) {
      g.save(), g.translate(64, 64), g.rotate((i * 6.283) / 5)
      const s = g.createRadialGradient(0, 0, 4, 0, -30, 44)
      s.addColorStop(0, '#9a9a9a'), s.addColorStop(1, '#ffffff')
      g.fillStyle = s, g.beginPath(), g.ellipse(0, -34, 23, 29, 0, 0, 7), g.fill(), g.restore()
    }
    g.fillStyle = '#ffe9a0', g.beginPath(), g.arc(64, 64, 8, 0, 7), g.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
/** clipped leaves, small and close, some of them in the light */
function thicket() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d', FLAT)!
  g.fillStyle = '#4a4d38'
  g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 3400; i++) {
    const [x, y, r, a] = [roll(i) * 512, roll(i + 0.5) * 512, 7 + roll(i + 0.2) * 6, roll(i + 0.8) * 6.3]
    const v = 74 + (i / 3400) * 62 + roll(i + 0.1) * 44
    for (const [dx, dy] of [[0, 0], [512, 0], [0, 512], [-512, 0], [0, -512]]) {
      if (x + dx < -14 || x + dx > 526 || y + dy < -14 || y + dy > 526) continue
      g.save(), g.translate(x + dx, y + dy), g.rotate(a)
      g.fillStyle = `rgb(${v},${v},${v * 0.86})`
      g.beginPath(), g.moveTo(-r, 0), g.quadraticCurveTo(0, -r * 0.72, r, 0), g.quadraticCurveTo(0, r * 0.72, -r, 0), g.fill()
      g.fillStyle = 'rgba(40,46,26,0.22)', g.beginPath(), g.moveTo(-r, 0), g.quadraticCurveTo(0, r * 0.72, r, 0), g.fill(), g.restore()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1.3, 1.3)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

// ---- bodies of plants: thin stems, and on them sprays of scanned leaves (the sheet of the trees). All in one body, one draw

class Plant {
  private p: number[] = []
  private n: number[] = []
  private uv: number[] = []
  private c: number[] = []
  private ix: number[] = []
  private k: number
  constructor(seed: number) {
    this.k = seed * 17.3
  }
  rnd(a = 0, b = 1) {
    return a + (b - a) * roll((this.k += 1.373))
  }
  /** a spray of leaves: where, which way it looks, how big, how light */
  spray(at: THREE.Vector3, face: THREE.Vector3, size: number, cell: Leaf, light: number, sun: THREE.Vector3 = face, tint: V3 = [1, 1, 1]) {
    const o = face.clone().normalize()
    const up = new THREE.Vector3(this.rnd(-1, 1), this.rnd(-1, 1), this.rnd(-1, 1))
    const side = new THREE.Vector3().crossVectors(up, o).normalize()
    up.crossVectors(o, side)
    const l = sun.clone().normalize()
    const b = this.p.length / 3
    const [cu, cv] = LEAF[cell]
    // it is a cup and no plate, and no two have quite the same green
    const cup = size * this.rnd(0.1, 0.3)
    // one twig of the round spray, not all of it: whole, it looks like one big leaf
    const [qx, qy] = [this.rnd() < 0.5 ? 0.26 : 0.74, this.rnd() < 0.5 ? 0.26 : 0.74]
    const [hue, own] = [this.rnd(-1, 1), this.rnd(0.82, 1.16)]
    const fall = this.rnd() > 0.975 ? [1.7, 1.25, 0.75] : [1 + hue * 0.13, 1 + hue * 0.02, 1 - hue * 0.16]
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const c = u === v ? cup * 0.35 : -cup
      this.p.push(at.x + ((side.x * u + up.x * v) * size) / 2 + o.x * c, at.y + ((side.y * u + up.y * v) * size) / 2 + o.y * c, at.z + ((side.z * u + up.z * v) * size) / 2 + o.z * c)
      this.n.push(l.x, l.y, l.z)
      this.uv.push(cu + qx + u * 0.235, cv + qy + v * 0.235)
      this.c.push(light * tint[0] * own * fall[0], light * tint[1] * own * fall[1], light * tint[2] * own * fall[2])
    }
    this.ix.push(b, b + 1, b + 2, b, b + 2, b + 3)
  }
  /** a stem through points, three sides of it */
  stem(points: THREE.Vector3[], r0: number, r1: number, light = 1) {
    const base = this.p.length / 3
    points.forEach((q, i) => {
      const r = r0 + (r1 - r0) * (i / (points.length - 1))
      for (let s = 0; s < 3; s++) {
        const a = s * 2.0944
        this.p.push(q.x + Math.cos(a) * r, q.y, q.z + Math.sin(a) * r)
        this.n.push(Math.cos(a), 0.3, Math.sin(a))
        // the dry skirt of the palms, on the same sheet, is brown and dense: it serves as bark
        this.uv.push(3.35 + s * 0.05, 0.62 + (i % 2) * 0.2)
        this.c.push(0.72 * light, 0.85 * light, 1.15 * light)
        if (i) for (const t of [[s, (s + 1) % 3]]) {
          const [x, y] = [base + (i - 1) * 3, base + i * 3]
          this.ix.push(x + t[0], y + t[0], x + t[1], x + t[1], y + t[0], y + t[1])
        }
      }
    })
  }
  done() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    g.setIndex(this.ix)
    return g
  }
}
const at3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
/** A shrub one metre high. `bare`: how far up its stems have no leaves; `wide`: how far they lean out; `many`: sprays on a stem */
type Shrub = { cell: Leaf; stems: number; wide: number; bare: number; many: number; size: number; fall?: number }
const shrub = ({ cell, stems, wide, bare, many, size, fall = 0 }: Shrub, seed: number) => {
  const b = new Plant(seed)
  for (let i = 0; i < stems; i++) {
    const a = i * 2.4 + b.rnd(-0.4, 0.4)
    const out = wide * Math.sqrt((i + 0.6) / stems) * b.rnd(0.75, 1.15)
    const high = b.rnd(0.72, 1.06) * (1 - 0.3 * (out / wide) ** 2)
    const line = new THREE.QuadraticBezierCurve3(at3(Math.cos(a) * 0.05, 0, Math.sin(a) * 0.05), at3(Math.cos(a) * out * 0.35, high * 0.75, Math.sin(a) * out * 0.35), at3(Math.cos(a) * out, high - fall * out, Math.sin(a) * out))
    b.stem(line.getPoints(4), 0.012, 0.004, 0.8)
    for (let j = 0; j < many; j++) {
      const t = bare + (1 - bare) * ((j + b.rnd(0.2, 0.9)) / many)
      const q = line.getPoint(t)
      const w = 0.1 + 0.12 * (1 - Math.abs(t - 0.6))
      const off = at3(b.rnd(-1, 1), b.rnd(-0.5, 0.8), b.rnd(-1, 1)).multiplyScalar(w)
      q.add(off)
      const o = at3(q.x + off.x, 0.35 + off.y * 2, q.z + off.z)
      // new leaves at the ends are lighter and yellower, the ones within are dusty and dark
      const k = Math.min(1, 0.42 + 0.62 * t * (0.55 + 0.45 * Math.min(1, Math.hypot(q.x, q.z) / wide)))
      const young = t > 0.82 ? b.rnd(0, 0.5) : 0
      b.spray(q, o.add(at3(b.rnd(-0.6, 0.6), b.rnd(-0.2, 0.7), b.rnd(-0.6, 0.6))), size * b.rnd(0.75, 1.2), cell, k * b.rnd(0.88, 1.12), at3(q.x * 1.2, 0.75, q.z * 1.2), [1 + young * 0.5, 1 + young * 0.32, 1 - young * 0.2])
    }
  }
  return b.done()
}
/** A metre of clipped hedge, one high and one deep, without its dark inside: sprays over its face and top, a few that have grown since */
const clipped = (cell: Leaf, cards: number, seed: number) => {
  const b = new Plant(seed)
  for (const x of [-0.3, 0.12, 0.4]) b.stem([at3(x, 0, b.rnd(-0.12, 0.12)), at3(x + b.rnd(-0.05, 0.05), 0.24, b.rnd(-0.1, 0.1))], 0.022, 0.014, 0.75)
  for (let i = 0; i < cards; i++) {
    const v = i / cards
    const [x, u] = [b.rnd(-0.56, 0.56), b.rnd()]
    const face = v < 0.46 ? 1 : v < 0.62 ? -1 : 0
    const y = face ? 0.12 + 0.86 * u : 0.985 + b.rnd(-0.03, 0.035)
    const z = face ? face * (0.47 + b.rnd(-0.05, 0.05) - (y < 0.3 ? 0.08 : 0)) : b.rnd(-0.48, 0.48)
    const n = face ? at3(b.rnd(-0.5, 0.5), b.rnd(-0.2, 0.7), face) : at3(b.rnd(-0.5, 0.5), 1, b.rnd(-0.5, 0.5))
    const young = y > 0.9 ? b.rnd(0, 0.55) : b.rnd() > 0.9 ? 0.4 : 0
    b.spray(at3(x, y, z), n, (cards > 100 ? 0.215 : 0.32) * b.rnd(0.75, 1.15), cell, (face ? 0.42 + 0.5 * y : 0.95) * b.rnd(0.85, 1.12), face ? at3(0, 0.5, face) : at3(0, 1, face * 0.2), [1 + young * 0.45, 1 + young * 0.28, 1 - young * 0.25])
  }
  for (let i = 0; i < cards * 0.22; i++) {
    const [e, y] = [i % 2 ? 1 : -1, 0.12 + 0.86 * b.rnd()]
    b.spray(at3(e * (0.6 + b.rnd(-0.03, 0.04)), y, b.rnd(-0.46, 0.46)), at3(e, b.rnd(-0.2, 0.6), b.rnd(-0.5, 0.5)), (cards > 100 ? 0.215 : 0.32) * b.rnd(0.75, 1.15), cell, (0.42 + 0.5 * y) * b.rnd(0.85, 1.12), at3(e, 0.5, 0))
  }
  for (let i = 0; i < cards * 0.05; i++) {
    const [x, z, h] = [b.rnd(-0.5, 0.5), b.rnd(-0.4, 0.4), b.rnd(0.03, 0.11)]
    b.stem([at3(x, 0.93, z), at3(x + b.rnd(-0.04, 0.04), 0.98 + h, z)], 0.004, 0.002)
    b.spray(at3(x, 0.965 + h * 0.8, z), at3(b.rnd(-1, 1), 0.15, b.rnd(-1, 1)), 0.13, cell, 1.08, at3(0, 1, 0), [1.3, 1.18, 0.85])
  }
  return b.done()
}
/** A metre of what climbs over a wall and hangs down its face. The wall's coping is at y=0, the street at +z */
const hanging = (cell: Leaf, seed: number) => {
  const b = new Plant(seed)
  for (let i = 0; i < 15; i++) {
    const x = -0.56 + (i / 14) * 1.12 + b.rnd(-0.04, 0.04)
    const down = b.rnd(0.1, 0.34) + (i % 4 ? 0 : b.rnd(0.1, 0.3))
    const line = new THREE.QuadraticBezierCurve3(at3(x, -0.02, -0.3), at3(x + b.rnd(-0.1, 0.1), 0.16, 0.08), at3(x + b.rnd(-0.16, 0.16), -down, 0.17))
    b.stem(line.getPoints(5), 0.006, 0.002)
    const n = 6 + Math.round(down * 14)
    for (let j = 0; j < n; j++) {
      const q = line.getPoint((j + 0.6) / n)
      q.add(at3(b.rnd(-0.08, 0.08), b.rnd(-0.02, 0.05), b.rnd(-0.02, 0.03)))
      b.spray(q, at3(b.rnd(-0.6, 0.6), q.z > 0.08 ? b.rnd(0, 0.7) : 1.4, 1), b.rnd(0.13, 0.2), cell, (0.72 + 0.28 * (q.y + 0.6)) * b.rnd(0.85, 1.1), at3(0, 0.6, 0.8))
    }
  }
  return b.done()
}
/** the canes of a bougainvillea, up behind the wall and over it; and where its bracts sit */
const canes = (seed: number) => {
  const b = new Plant(seed)
  const bracts: { at: THREE.Vector3; face: THREE.Vector3; size: number }[] = []
  for (let i = 0; i < 13; i++) {
    const x = b.rnd(-0.95, 0.95)
    const over = i % 3 ? b.rnd(0.2, 0.62) : b.rnd(-0.6, 0)
    const top = b.rnd(0.95, 1.5)
    const line = new THREE.QuadraticBezierCurve3(at3(x * 0.18, 0, -0.1), at3(x * 0.6, top * 1.25, over * 0.25), at3(x, over > 0.2 ? b.rnd(0.45, 0.85) : top, over))
    b.stem(line.getPoints(6), 0.013, 0.003, 0.9)
    for (let j = 0; j < 20; j++) {
      const t = 0.26 + 0.74 * ((j + b.rnd()) / 20)
      const q = line.getPoint(t).add(at3(b.rnd(-0.13, 0.13), b.rnd(-0.08, 0.12), b.rnd(-0.1, 0.1)))
      const o = at3(q.x * 0.4 + b.rnd(-0.6, 0.6), b.rnd(0.1, 1), 0.5 + b.rnd(-0.6, 0.6))
      if (t > 0.6 && (i * 7) % 13 > 3 && b.rnd() < 0.8) bracts.push({ at: q, face: o, size: b.rnd(0.13, 0.21) })
      else b.spray(q, o, b.rnd(0.14, 0.23), 'heart', (0.5 + 0.5 * t) * b.rnd(0.85, 1.1), at3(q.x * 0.5, 0.8, 0.6))
    }
  }
  return { green: b.done(), bracts }
}
/** papery bracts by threes, some of them already pale */
function bractSheet() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d', FLAT)!
  for (let i = 0; i < 46; i++) {
    const [a, r] = [roll(i + 0.6) * 6.283, Math.sqrt(roll(i + 0.23)) * 98]
    const [x, y, turn] = [128 + Math.cos(a) * r, 128 + Math.sin(a) * r, roll(i + 0.9) * 6.283]
    const l = 0.62 + (i / 46) * 0.3 + roll(i + 0.1) * 0.1
    for (let j = 0; j < 3; j++) {
      g.save(), g.translate(x, y), g.rotate(turn + j * 2.094)
      const v = 255 * l * (0.88 + 0.12 * j * 0.5)
      g.fillStyle = `rgb(${v},${v},${v})`
      g.beginPath(), g.moveTo(0, 0), g.bezierCurveTo(-13, -7, -10, -22, 0, -27), g.bezierCurveTo(10, -22, 13, -7, 0, 0), g.fill()
      g.strokeStyle = 'rgba(70,40,60,0.35)', g.lineWidth = 1, g.beginPath(), g.moveTo(0, 0), g.lineTo(0, -22), g.stroke(), g.restore()
    }
    g.fillStyle = '#fffbe8', g.beginPath(), g.arc(x, y, 2.2, 0, 7), g.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
/** what a front garden is planted with. Along the walk they follow one another so that no two alike are neighbours */
type Taste = 'planted' | 'hedge' | 'leggy' | 'creeper' | 'round' | 'bougainvillea' | 'pots' | 'wild'
const ROW: Taste[] = ['planted', 'hedge', 'wild', 'bougainvillea', 'planted', 'round', 'creeper', 'leggy', 'planted', 'pots', 'bougainvillea', 'hedge', 'planted', 'wild', 'creeper', 'bougainvillea', 'planted', 'round']
const AWAY: Taste[] = ['hedge', 'planted', 'leggy', 'round', 'bougainvillea', 'planted', 'hedge', 'wild', 'leggy', 'pots', 'round', 'creeper', 'bougainvillea', 'hedge']
const TINTS: Record<'dusty' | 'olive' | 'gold' | 'deep', V3> = { dusty: [1.32, 1.14, 1.75], olive: [1.4, 1.17, 1.5], gold: [1.62, 1.28, 1.45], deep: [1.08, 1, 1.35] }
const tint = (k: keyof typeof TINTS, n: number) => new THREE.Color(...TINTS[k]).multiplyScalar(0.84 + roll(n) * 0.32)

export type Plots = { runs: Run[]; ways: Way[]; /** tufts that the pavement already has, by its walls and trees */ grass: { at: P2; high: number; col: THREE.Color }[]; cement: THREE.Texture; /** what lies round each house: 1 dry grass, 2 earth, and the rest is paved */ yards: number[] }
export function* gardens(group: THREE.Group, land: Land, { runs, ways, grass, cement, yards }: Plots, path: P2[], small: boolean, set: Setter) {
  const { blocks, floor } = land
  const offWalk = (p: P2) => onLine(p, path).d
  const wet = (p: P2) => floor.at(p) === ROAD || floor.at(p) === ZEBRA

  // ---- the low walls of the front gardens: plaster, spatter, stone or bare concrete, each with its coping
  const [smooth, spatter, rock, cap] = [new Sheet(), new Sheet(), new Sheet(), new Sheet()]
  const [rail, posts, hedge, petals, pots]: THREE.Matrix4[][] = [[], [], [], [], []]
  const [hedgeC, petalC, potC]: THREE.Color[][] = [[], [], []]
  // each kind of plant is one body, set down many times: whole beside the walk, with fewer and larger sprays further off
  const beds = new Map<string, { g: () => THREE.BufferGeometry; list: THREE.Matrix4[]; colours: THREE.Color[] }>()
  const KINDS: Record<string, Shrub> = {
    leggy: { cell: 'ficus', stems: 11, wide: 0.42, bare: 0.3, many: 15, size: 0.215 },
    round: { cell: 'heart', stems: 16, wide: 0.5, bare: 0.12, many: 22, size: 0.125, fall: 0.25 },
    fine: { cell: 'heart', stems: 13, wide: 0.4, bare: 0.2, many: 12, size: 0.2, fall: 0.1 },
    fern: { cell: 'fern', stems: 14, wide: 0.6, bare: 0.1, many: 24, size: 0.115, fall: 0.45 },
  }
  const set1 = (name: string, g: () => THREE.BufferGeometry, m: THREE.Matrix4, col: THREE.Color) => {
    if (!beds.has(name)) beds.set(name, { g, list: [], colours: [] })
    const b = beds.get(name)!
    b.list.push(m), b.colours.push(col)
  }
  // before the front door they are kept low: from there she is first seen
  const porch = (p: P2) => !!land.home && far(p, land.home.at) < 9
  const grow = (what: keyof typeof KINDS, p: P2, high: number, col: THREE.Color, n: number, y = 0, wide = 1): boolean => {
    const d = offWalk(p)
    if (what === 'fine') {
      if (y < 0.1) return stand(ALL[Math.floor(roll(n + 0.33) * ALL.length)], p, 0.8 + roll(n + 0.1) * 0.35, n)
      what = 'fern'
    }
    if (porch(p)) high = Math.min(high, 0.42)
    // far off they differ only in colour and height
    const kind = d < (small ? 5 : 7) ? what : what === 'fern' || what === 'round' ? 'round' : 'leggy'
    const K = KINDS[kind]
    if (d < K.wide * high * wide + 0.42 || (y < 0.1 && blocks.at(p, 0.12) >= 0)) return false
    // nobody plants the path to the door
    if (y < 0.1 && ways.some((w) => far(w.at, p) < 20 && onLine(p, [w.at, [w.at[0] + w.into[0] * w.deep, w.at[1] + w.into[1] * w.deep]]).d < w.wide / 2 + K.wide * high * wide * 0.8)) return false
    const near = d < (small ? 5 : 7)
    const v = !near ? 2 : kind === 'fern' || kind === 'fine' ? 0 : Math.floor(roll(n + 0.77) * 2)
    set1(`${kind}${v}`, () => shrub(near ? K : { ...K, stems: Math.ceil(K.stems * 0.5), many: Math.ceil(K.many * 0.5), size: K.size * 1.5 }, v * 7 + 3), placed(p[0], y, p[1], n * 2.4, high * wide, high, high * wide), col)
    return true
  }
  // the plants that are known by their shape (plants.ts), each at its own size
  const SHAPES = { yucca: [yucca, 0.42], cycad: [cycad, 0.75], strelitzia: [strelitzia, 0.5], agave: [agave, 0.45], tongue: [tongue, 0.3], lantana0: [() => lantana(['#E8802A', '#F3C63B']), 0.6], lantana1: [() => lantana(['#B65AA8', '#E3A7D2']), 0.6] } as const
  type Shape = keyof typeof SHAPES
  const ALL: Shape[] = ['lantana0', 'agave', 'strelitzia', 'cycad', 'tongue', 'yucca', 'lantana1']
  const shapes = new Map<Shape, THREE.Matrix4[]>()
  const lawn: THREE.Matrix4[][] = [[], []]
  const bottles: THREE.Matrix4[] = []
  const inWay = (p: P2, room: number) => ways.some((w) => far(w.at, p) < 20 && onLine(p, [w.at, [w.at[0] + w.into[0] * w.deep, w.at[1] + w.into[1] * w.deep]]).d < w.wide / 2 + room)
  const stand = (what: Shape, p: P2, size: number, n: number) => {
    const [d, wide] = [offWalk(p), SHAPES[what][1] * size]
    if (d > (small ? 16 : 40) || d < wide + 0.4 || blocks.at(p, wide * 0.7) >= 0 || inWay(p, wide * 0.8) || (porch(p) && what === 'yucca')) return false
    if (shapes.get(what)?.some((m) => Math.hypot(m.elements[12] - p[0], m.elements[14] - p[1]) < wide * 0.9)) return false
    if (!shapes.has(what)) shapes.set(what, [])
    shapes.get(what)!.push(placed(p[0], 0, p[1], n * 2.4, size))
    return true
  }
  const spot = new Map(runs.filter((r) => r.kind !== 'public').map((r) => [r, r.line.reduce((b, p) => { const o = onLine(p, path).d; return o < b.d ? { d: o, p } : b }, { d: Infinity, p: r.line[0] })]))
  const along = (p: P2) => path.reduce((b, q, i) => (far(q, p) < far(path[b], p) ? i : b), 0)
  const taste1 = new Map<Run, Taste>()
  ;[...spot].filter(([, o]) => o.d < 16).map(([r, o]) => ({ r, s: along(o.p) })).sort((a, b) => a.s - b.s).forEach(({ r }, i) => taste1.set(r, ROW[i % ROW.length]))
  const soil = new Sheet()
  const pipes: THREE.BufferGeometry[] = []
  /** a round of opened earth, where a shrub stands by itself in a yard and also where that yard is paved */
  const dig = (q: P2, wide: number, y: number, n: number) => {
    const dug = paint('#A89A88').multiplyScalar(1.3)
    const rim = (g: number): V3 => {
      const [a, r] = [(g * Math.PI * 2) / 15, wide * (0.9 + 0.13 * Math.sin((g % 15) * 0.8378 + n) + 0.14 * roll(n + (g % 15) * 0.31))]
      return [q[0] + Math.cos(a) * r, y, q[1] + Math.sin(a) * r]
    }
    for (let g = 0; g < 15; g++) {
      const [a, b, top] = [rim(g), rim(g + 1), [q[0], y + 0.05, q[1]] as V3]
      soil.quad(top, top, b, a, [[q[0], q[1]], [q[0], q[1]], [b[0], b[2]], [a[0], a[2]]], dug)
    }
  }
  const flower = (p: P2, y: number, face: P2, size: number, col: THREE.Color, n: number) => {
    if (offWalk(p) > 26) return
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((roll(n) - 0.7) * 0.9, Math.atan2(face[0], face[1]) + (roll(n + 0.5) - 0.5) * 1.4, roll(n + 0.2) * 6, 'YXZ')).scale(new THREE.Vector3(size, size, size)).setPosition(p[0], y, p[1])
    petals.push(m)
    petalC.push(col)
  }
  /** earth or grass, and not a paved yard */
  const green = (p: P2) => { if (floor.at(p) === GARDEN) return true; const h = blocks.at(p, 14); return floor.at(p) === OTHER && h >= 0 && (yards[h] === 1 || yards[h] === 2) }
  const creeping = (v: number) => { const b = new Plant(31 + v * 9); for (let e = 0; e < 34; e++) { const [a, r] = [b.rnd(0, 6.28), Math.sqrt(b.rnd()) * 0.5]; b.spray(at3(Math.cos(a) * r, 0.025 + (0.5 - r) * 0.13 + b.rnd(0, 0.02), Math.sin(a) * r), at3(Math.cos(a) * 0.4 + b.rnd(-0.3, 0.3), 1, Math.sin(a) * 0.4 + b.rnd(-0.3, 0.3)), b.rnd(0.17, 0.29), v ? 'heart' : 'ficus', b.rnd(0.6, 1.1), at3(0, 1, 0)) } return b.done() }
  // the open yards beside the way: grass in tufts, thick here and thin there, low green, and a shrub now and then
  const sown = new Set<string>()
  for (const [i, c] of path.entries()) {
    if (i % 24 === 23) yield
    for (let j = 0; j < (small ? 10 : 34); j++) {
      const [a, r] = [roll(i * 1.31 + j * 0.17) * 6.283, 1.2 + roll(i * 0.77 + j * 0.53) * (small ? 6 : 12)]
      const q: P2 = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]
      const key = `${Math.round(q[0] * 3)},${Math.round(q[1] * 3)}`
      if (sown.has(key) || offWalk(q) < 1 || !green(q) || blocks.at(q, 0.25) >= 0) continue
      sown.add(key)
      const n = i * 41 + j
      const thick = 0.5 + 0.5 * Math.sin(q[0] * 0.7 + Math.sin(q[1] * 0.45) * 2) * Math.cos(q[1] * 0.6)
      if (ways.some((w) => far(w.at, q) < 20 && onLine(q, [w.at, [w.at[0] + w.into[0] * w.deep, w.at[1] + w.into[1] * w.deep]]).d < w.wide / 2 + 0.2)) continue
      if (roll(n + 0.2) < thick * 0.12) grass.push({ at: q, high: 0.07 + thick * 0.09 + roll(n + 0.4) * 0.07, col: paint(['#7F9150', '#A09C5C', '#6F8248', '#8E9A58'][n % 4]).multiplyScalar(1.35) })
      if (blocks.at(q, 1.4) >= 0) continue
      if (roll(n + 0.8) < 0.022 && grow((['leggy', 'round', 'fine', 'fern'] as const)[n % 4], q, 0.5 + roll(n + 0.1) * 0.8, tint((['deep', 'olive', 'dusty', 'gold'] as const)[(n >> 2) % 4], n), n)) dig(q, 0.45, 0.014, n)
    }
  }
  // the lawns: thick and short beside the way, where the yard has one
  const mown = (p: P2) => { const h = blocks.at(p, 14); return h >= 0 && yards[h] === 1 && [OTHER, GARDEN].includes(floor.at(p) as never) }
  const cut1 = new Set<string>()
  for (const [i, c] of path.entries()) {
    if (i % 24 === 23) yield
    for (let j = 0; j < (small ? 16 : 70); j++) {
      const [a, r] = [roll(i * 1.7 + j * 0.31) * 6.283, 1 + roll(i * 0.59 + j * 0.71) * (small ? 3 : 7)]
      const q: P2 = [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]
      const key = `${Math.round(q[0] * 4.4)},${Math.round(q[1] * 4.4)}`
      if (cut1.has(key)) continue
      cut1.add(key)
      if (offWalk(q) < 0.6 || !mown(q) || blocks.at(q, 0.7) >= 0 || inWay(q, 0.12)) continue
      lawn[(i + j) % 2].push(placed(q[0], 0, q[1], i + j, 0.85 + roll(i + j * 0.3) * 0.5))
    }
  }
  const bracts = new Map<number, { list: THREE.Matrix4[]; colours: THREE.Color[] }>()
  const [cane1, cane2] = [canes(4), canes(9)]
  for (const run of runs) {
    yield
    const { line, n, kind } = run
    const taste = roll(n + 0.4)
    const make = roll(n + 0.77)
    const high = kind === 'public' ? 0.5 : 0.45 + Math.round(taste * 3) * 0.18
    const [sheet, thick] = kind === 'public' ? [smooth, 0.2] : make < 0.34 ? [smooth, 0.16] : make < 0.62 ? [spatter, 0.18] : make < 0.86 ? [rock, 0.26] : [smooth, 0.15]
    const colour = paint(sheet === rock ? ['#E3D3B4', '#D9C7A3', '#E8DDC8'][Math.floor(roll(n + 0.8) * 3)] : make > 0.86 ? '#B7B1A6' : ['#E9E1D1', '#D9C9AC', '#F0EBE0', '#D9B896', '#DDD8CC', '#C9BFAE'][Math.floor(roll(n + 0.8) * 6)])
    const top = paint(['#D5D0C5', '#C7C1B5', '#E2DDD2'][Math.floor(roll(n + 0.15) * 3)])
    const nrm = normals(line)
    const s = (nrm[0][0] * run.into[0][0] + nrm[0][1] * run.into[0][1]) > 0 ? 1 : -1 // the garden is at +
    const p3 = (i: number, o: number, y: number): V3 => [line[i][0] + nrm[i][0] * o * s, y, line[i][1] + nrm[i][1] * o * s]
    let u = 0
    const [h, w1] = [thick / 2, thick / 2 + 0.035]
    line.forEach((p, i) => {
      if (!i) return
      const q = line[i - 1]
      const long = far(p, q)
      for (const o of [-h, h]) sheet.quad(p3(i - 1, o, 0), p3(i, o, 0), p3(i, o, high), p3(i - 1, o, high), [[u, 0], [u + long, 0], [u + long, high], [u, high]], colour)
      cap.quad(p3(i - 1, -w1, high + 0.06), p3(i, -w1, high + 0.06), p3(i, w1, high + 0.06), p3(i - 1, w1, high + 0.06), [[u, 0], [u + long, 0], [u + long, w1 * 2], [u, w1 * 2]], top)
      for (const o of [-w1, w1]) cap.quad(p3(i - 1, o, high), p3(i, o, high), p3(i, o, high + 0.06), p3(i - 1, o, high + 0.06), [[u, 0], [u + long, 0], [u + long, 0.06], [u, 0.06]], top)
      u += long
      const c: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      const into = run.into[i]
      const d = offWalk(c)
      if (d < 5.5 && long > 0.8) land.ledges.push({ at: c, out: [-into[0], -into[1]], high })
      const turn = Math.atan2(-(p[1] - q[1]), p[0] - q[0])
      const at = (o: number, a = 0): P2 => [c[0] + into[0] * o + ((p[0] - q[0]) / long) * a, c[1] + into[1] * o + ((p[1] - q[1]) / long) * a]
      const free = blocks.at(at(0.55), 0.4) < 0
      if (kind === 'public') return void (free && rail.push(placed(c[0], high + 0.06, c[1], turn, long, 1, 1)))
      const k = n * 13 + i
      // what grows behind it is one thing for a whole front, thick in one place and gone in the next
      const first = taste1.get(run) ?? AWAY[Math.floor(roll(n + 0.05) * AWAY.length)]
      const grows = porch(c) && (first === 'hedge' || first === 'bougainvillea') ? 'round' : first
      const thickly = 0.5 + 0.5 * Math.sin(i * 0.47 + n * 2.1) * Math.cos(i * 0.19 + n)
      const face = Math.atan2(-into[0], -into[1])
      const own = (o: number) => [OTHER, GARDEN].includes(floor.at(at(o)) as never)
      if (free && grows === 'hedge') {
        // now and then one of them has died, and the row has a hole
        if (roll(k * 1.7) > 0.03) {
          // along this street many of them are let grow to a man's height, and still cut flat
          const tall = (roll(n + 0.61) < 0.5 ? 1.45 + taste * 0.3 : 0.92 + taste * 0.35) + (roll(k) - 0.5) * 0.07
          const col = tint(roll(n + 0.1) < 0.5 ? 'dusty' : 'olive', k)
          const [ox, oz] = at(0.6 + (roll(k + 0.4) - 0.5) * 0.06)
          // where the wall turns, or ends, it is cut shorter: no twig goes through the stone
          const tight = [0.62, -0.62].some((e) => runs.some((o) => far(o.line[0], c) < 60 && onLine(at(0.6, e), o.line).d < 0.44))
          hedge.push(placed(ox, tall * 0.1, oz, turn, tight ? 0.62 : 1.12, tall * 0.87, 0.58))
          hedgeC.push(paint('#A3AE84').multiplyScalar(1.75 + roll(k * 0.7) * 0.16))
          const near = d < (small ? 5 : 7)
          const v = near ? Math.floor(roll(k + 0.3) * 2) : 3
          if (d < (small ? 20 : 48)) set1(`hedge${v}`, () => clipped('ficus', near ? 240 : 80, v + 2), placed(ox, 0, oz, face, tight ? 0.56 : 1.04, tall, tight ? 0.5 : 0.66), col)
        }
      } else if (free && (grows === 'leggy' || grows === 'round')) {
        if (thickly > 0.08 && roll(k + 0.6) < 0.92) {
          const tall = grows === 'leggy' ? 0.85 + taste * 0.55 + roll(k + 0.3) * 0.5 : 0.6 + taste * 0.35 + roll(k + 0.3) * 0.3
          const o = 0.62 + roll(k + 0.2) * 0.35
          if (grow(grows, at(o, (roll(k) - 0.5) * 0.6), tall, tint(grows === 'leggy' ? 'dusty' : roll(n + 0.6) < 0.5 ? 'gold' : 'olive', k), k) && d < 24)
            for (let j = 0; j < 4; j++) if (roll(k + j * 0.37) < 0.7) flower(at(o - tall * 0.34, (roll(k + j) - 0.5) * tall * 0.7), tall * (0.62 + roll(k * 2 + j) * 0.3), [-into[0], -into[1]], 0.075, paint(['#E9DAD6', '#D98A86', '#C9574F', '#9FB4DC'][n % 4]), k * 3 + j)
        }
      } else if (free && grows === 'planted') {
        // somebody chose these: low ones that flower in front, and tall ones behind, by turns
        const [one, two] = [ALL[Math.floor(roll(n + 0.21) * ALL.length)], (['yucca', 'strelitzia', 'cycad'] as const)[(n + (i >> 2)) % 3]]
        const low1: Shape = one === 'yucca' || one === 'cycad' ? 'lantana0' : one
        if (i % 4 === 1) stand(two, at(1.15 + roll(k) * 0.3), 0.85 + roll(k + 0.2) * 0.3, k)
        else if (d < 14) stand(low1, at(0.68 + roll(k + 0.4) * 0.12, (roll(k + 0.5) - 0.5) * 0.3), 0.7 + roll(k + 0.3) * 0.3, k)
        else grow('round', at(0.7), 0.55 + roll(k) * 0.3, tint('olive', k), k)
      } else if (free && grows === 'wild') {
        for (let j = 0; j < 2; j++) if (roll(k + 0.6 + j * 0.31) < 0.6) grow((['fern', 'leggy', 'fine', 'round'] as const)[Math.floor(roll(k + 0.9) * 4)], at(0.7 + j * 0.8 + roll(k + j) * 0.6), 0.4 + roll(k + 0.3) * 0.95, tint((['deep', 'dusty', 'olive'] as const)[Math.floor(roll(k + 0.5) * 3)], k), k)
      } else if (grows === 'creeper') {
        if (thickly > 0.12 && d > 0.75) {
          const v = Math.floor(roll(k) * 2)
          set1(`creep${v}`, () => hanging('broad', v + 1), placed(c[0], high + 0.06, c[1], face + (roll(k + 0.1) - 0.5) * 0.1, 1.05, Math.min(1, high * 1.5), 1), tint('dusty', n + v))
        }
        if (free && roll(k + 0.3) < 0.2) grow('fine', at(0.85), 0.9 + roll(k) * 0.6, tint('deep', k), k)
      } else if (free && grows === 'bougainvillea' && i % 3 === 1) {
        const which = Math.floor(roll(k) * 2)
        const m = placed(at(0.42)[0], 0, at(0.42)[1], face, 1, 0.75 + high * 0.55, 0.95)
        set1(`cane${which}`, () => (which ? cane2 : cane1).green, m, tint('olive', k))
        if (!bracts.has(which)) bracts.set(which, { list: [], colours: [] })
        bracts.get(which)!.list.push(m), bracts.get(which)!.colours.push(paint(['#C23E86', '#B9386F', '#CF5A8E'][n % 3]))
      } else if (free && grows === 'pots' && i % 2 === 1 && d < 40 && roll(k + 0.8) < 0.7) {
        // pots and paint tins on the ground behind it
        const [size, o] = [0.8 + roll(k) * 0.6, 0.42 + roll(k + 0.6) * 0.3]
        pots.push(placed(at(o)[0], 0, at(o)[1], k, size))
        potC.push(paint(['#96553A', '#A5684A', '#7D7972', '#8F8A80'][Math.floor(roll(k + 0.2) * 4)]))
        grow((['round', 'leggy', 'fine', 'fern'] as const)[Math.floor(roll(k + 0.4) * 4)], at(o), 0.45 + roll(k + 0.5) * 0.55, tint('dusty', k), k, 0.3 * size, 0.85)
      }
      // and further in, whatever came up by itself
      // the second row, behind the first, and the third: a garden is deep here, and nobody leaves the earth bare
      if (free && d < (small ? 14 : 34)) for (const [j, from, often] of [[0, 1.35, 0.62], [1, 2.6, 0.5], [2, 4.1, 0.42]]) {
        const g = k + j * 7.7
        const q = at(from + roll(g + 0.13) * 0.9, (roll(g + 0.71) - 0.5) * 0.9)
        if (roll(g + 0.29) > often || blocks.at(q, 1.45) >= 0 || floor.at(q) !== GARDEN && floor.at(q) !== OTHER) continue
        const sort = (['fine', 'round', 'leggy', 'fine', 'fern'] as const)[Math.floor(roll(g + 0.41) * 5)]
        const tall = sort === 'fern' ? 0.5 + roll(g) * 0.4 : 0.55 + roll(g) * 0.75
        if (grow(sort, q, tall, tint((['deep', 'olive', 'dusty', 'gold'] as const)[Math.floor(roll(g + 0.53) * 4)], g), g, 0, 1.15)) {
          dig(q, 0.4 + tall * 0.25, 0.014, g)
          if (d < 20 && roll(g + 0.87) < 0.45) for (let e = 0; e < 5; e++) flower([q[0] - into[0] * tall * 0.3 + (roll(g + e) - 0.5) * tall * 0.8, q[1] - into[1] * tall * 0.3 + (roll(g + e + 0.5) - 0.5) * tall * 0.8], tall * (0.6 + roll(g * 2 + e) * 0.35), [-into[0], -into[1]], 0.07, paint(['#E3B23C', '#D98A86', '#EFE9DC', '#B06BB3'][Math.floor(roll(g + 0.9) * 4)]), g + e)
        }
      }
      // low green that creeps over the ground between them
      if (free && d < (small ? 9 : 22)) for (let j = 0; j < 4; j++) {
        const q = at(0.5 + roll(k + j * 0.23) * 1.3, roll(k * 1.3 + j * 0.61) - 0.5)
        if (!own(0.7) || floor.at(q) !== GARDEN && floor.at(q) !== OTHER || blocks.at(q, 1.3) >= 0 || !green(q) || offWalk(q) < 0.7 || roll(k + j * 0.77) > 0.62) continue
        if (ways.some((w) => far(w.at, q) < 20 && onLine(q, [w.at, [w.at[0] + w.into[0] * w.deep, w.at[1] + w.into[1] * w.deep]]).d < w.wide / 2 + 0.3)) continue
        const size = 0.75 + roll(k + j) * 0.5
        set1(`cover${j % 2}`, () => creeping(j % 2), placed(q[0], 0.02, q[1], k + j, size, 0.8 + roll(k + j) * 0.5, size), tint(j % 3 ? 'olive' : 'deep', k + j))
      }
      if (free && d < (small ? 18 : 42) && roll(k + 0.44) < 0.3) {
        const o = 1.9 + roll(k + 0.7) * 2.8
        if (blocks.at(at(o), 0.5) < 0 && own(o) && grow(roll(k + 0.2) < 0.5 ? 'leggy' : 'fern', at(o), 0.45 + roll(k + 0.11) * 0.75, tint('dusty', k), k + 0.5) && d < 24) dig(at(o), 0.34, 0.014, k)
      }
      // the bed: earth that was dug, higher in its middle, with last year's leaves on it
      if (free && d < (small ? 14 : 30) && own(0.7) && own(1.3) && grows !== 'pots') {
        const wide = (j: number) => 1.05 + 0.32 * Math.sin(j * 0.8 + n) + 0.2 * roll(n + j)
        const earth = paint('#A89A88').multiplyScalar(1.3 + roll(n + 0.9) * 0.2)
        const rows = (j: number) => [[h, 0.05], [0.5, 0.085], [wide(j) * 0.85, 0.06], [wide(j) + 0.12, 0.012]]
        const [A, B] = [rows(i - 1), rows(i)]
        for (let j = 1; j < 4; j++) soil.quad(p3(i - 1, A[j - 1][0], A[j - 1][1]), p3(i, B[j - 1][0], B[j - 1][1]), p3(i, B[j][0], B[j][1]), p3(i - 1, A[j][0], A[j][1]), [[u - long, A[j - 1][0]], [u, B[j - 1][0]], [u, B[j][0]], [u - long, A[j][0]]], earth)
        // a row of small stones holds the bed
        if (roll(n + 0.37) < 0.62) {
          const [a, b] = [wide(i - 1) + 0.12, wide(i) + 0.12]
          const E = 0.09
          for (const [oa, ob] of [[a, b], [a + 0.07, b + 0.07]]) cap.quad(p3(i - 1, oa, 0), p3(i, ob, 0), p3(i, ob, E), p3(i - 1, oa, E), [[u - long, 0], [u, 0], [u, E], [u - long, E]], top)
          cap.quad(p3(i - 1, a, E), p3(i, b, E), p3(i, b + 0.07, E), p3(i - 1, a + 0.07, E), [[u - long, 0], [u, 0], [u, 0.07], [u - long, 0.07]], top)
        }
        if (d < 18) for (let j = 0; j < 2; j++) if (roll(k + j * 0.41) < 0.7)
          set1('litter', () => { const b = new Plant(5); for (let q = 0; q < 8; q++) b.spray(at3(b.rnd(-0.5, 0.5), 0.012 + q * 0.004, b.rnd(-0.32, 0.32)), at3(b.rnd(-0.08, 0.08), 1, b.rnd(-0.08, 0.08)), b.rnd(0.07, 0.17), 'ficus', b.rnd(0.6, 1.15), at3(0, 1, 0)); return b.done() }, placed(...((q: P2): V3 => [q[0], 0.075, q[1]])(at(0.35 + roll(k + j) * 1.1, roll(k + j * 0.2) - 0.5)), k + j, 0.7 + roll(k) * 0.5, 1), new THREE.Color(5.4, 2.1, 4.4).multiplyScalar(0.6 + roll(k + j) * 0.5))
      }
      if (d < 26) {
        // weeds at the foot of the wall, on the side one walks
        if (roll(k + 0.55) < 0.42) grass.push({ at: at(-h - 0.03, roll(k) - 0.5), high: 0.07 + roll(k + 0.2) * 0.13, col: paint(['#8C9C52', '#AFA35F', '#7B9148'][i % 3]) })
        for (let j = 0; j < 9; j++) { const q = at(1.2 + roll(k + j * 0.37) * 4.5, roll(k * 1.7 + j) - 0.5); if (free && floor.at(q) === GARDEN) grass.push({ at: q, high: 0.08 + roll(k * 3 + j) * 0.13, col: paint(['#7F9150', '#8E9A58', '#6F8248'][j % 3]) }) }
        for (let j = 0; j < 3; j++) if (free && own(1.2)) grass.push({ at: at(0.32 + roll(k + j * 0.3) * 1.05, roll(k + j) - 0.5), high: 0.09 + roll(k * 2 + j) * 0.15, col: paint(['#7F8254', '#9A9165', '#6B7848'][j]) })
      }
    })
    // the gas of the house stands at its wall
    if (kind !== 'public' && roll(n + 0.83) < 0.6 && spot.get(run)!.d < 22) {
      const i = Math.floor(line.length * (0.2 + 0.6 * roll(n + 0.13)))
      const [p, v] = [line[i], run.into[i]]
      for (let o = 1.5; o < 12; o += 0.25) {
        const h = blocks.at([p[0] + v[0] * o, p[1] + v[1] * o])
        if (h < 0) continue
        const q: P2 = [p[0] + v[0] * o, p[1] + v[1] * o]
        const w = blocks.walls(h).filter((e) => e.long > 2.4).map((e) => ({ e, d: onLine(q, [e.a, e.b]).d })).sort((a, b) => a.d - b.d)[0]
        if (!w || w.d > 0.6) break
        const c = onLine(q, [w.e.a, w.e.b]).at
        const at: P2 = [c[0] + w.e.out[0] * 0.3, c[1] + w.e.out[1] * 0.3]
        if (!inWay(at, 0.9) && Math.min(far(c, w.e.a), far(c, w.e.b)) > 0.7 && [OTHER, GARDEN].includes(floor.at([at[0] + w.e.out[0] * 0.5, at[1] + w.e.out[1] * 0.5]) as never)) bottles.push(placed(at[0], 0.01, at[1], Math.atan2(w.e.out[0], w.e.out[1])))
        break
      }
    }
    // the watering pipe lies along the bed, black and never straight
    if (kind !== 'public' && spot.get(run)!.d < 11 && line.length > 3) {
      const pts = line.map((_, i) => p3(i, 0.46 + 0.1 * Math.sin(i * 1.3 + n) + 0.05 * roll(i + n), 0.098 + 0.012 * roll(i * 3 + n))).filter((q) => blocks.at([q[0], q[2]], 0.1) < 0 && [OTHER, GARDEN].includes(floor.at([q[0], q[2]]) as never))
      if (pts.length > 3 && pts.every((q, i) => !i || Math.hypot(q[0] - pts[i - 1][0], q[2] - pts[i - 1][2]) < 2.5)) pipes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => at3(...q))), pts.length * 3, 0.009, 5))
    }
    // its two ends, with a pillar where one goes in
    for (const [e, on] of [[0, run.open[0]], [line.length - 1, run.open[1]]] as [number, boolean][]) {
      if (on && kind !== 'public') {
        const [w, t] = [0.19, high + (taste > 0.5 ? 0.42 : 0.24)]
        const o = nrm[e]
        const dir: P2 = [o[1], -o[0]]
        const post = (into: Sheet, w: number, y0: number, y1: number, col: THREE.Color) => {
          const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]): P2 => [line[e][0] + dir[0] * a * w + o[0] * b * w, line[e][1] + dir[1] * a * w + o[1] * b * w])
          c.forEach((p, j) => { const q = c[(j + 1) % 4]; into.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], [[0, y0], [w * 2, y0], [w * 2, y1], [0, y1]], col) })
          into.quad([c[0][0], y1, c[0][1]], [c[1][0], y1, c[1][1]], [c[2][0], y1, c[2][1]], [c[3][0], y1, c[3][1]], [[0, 0], [w * 2, 0], [w * 2, w * 2], [0, w * 2]], col)
        }
        post(sheet, w, 0, t, colour)
        post(cap, w + 0.035, t, t + 0.07, top)
      } else for (const [sh, w, y0, y1, col] of [[sheet, h, 0, high, colour], [cap, w1, high, high + 0.06, top]] as [Sheet, number, number, number, THREE.Color][]) sh.quad(p3(e, -w, y0), p3(e, w, y0), p3(e, w, y1), p3(e, -w, y1), [[0, y0], [w * 2, y0], [w * 2, y1], [0, y1]], col)
    }
  }
  const depth = depthOf()
  const wall = (s: Sheet, m: THREE.MeshStandardMaterial, metres: number, dirty: number) => {
    if (!s.at.length) return
    for (let i = 0; i < s.uv.length; i++) s.uv[i] /= metres
    rising(m)
    m.onBeforeCompile = (sh) => {
      sh.uniforms.dirty = { value: dirty }
      // the splash of the rain at its foot, and what ran down from the coping
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 stands;').replace('#include <begin_vertex>', '#include <begin_vertex>\nstands = position;')
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 stands;\nuniform float dirty;').replace('#include <map_fragment>', `diffuseColor.rgb *= 0.36 + 1.0 * texture2D(map, vMapUv).rgb;
float mould = texture2D(map, stands.xz * 0.5 + vec2(0.0, stands.y * 0.1), 7.0).g; float foot1 = smoothstep(0.34, 0.0, stands.y + mould * 0.3 - 0.12);
diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.57, 0.5), foot1 * dirty) * (1.0 - dirty * 0.35 * smoothstep(0.55, 0.3, mould));`)
    }
    m.customProgramCacheKey = () => 'garden wall'
    const o = new THREE.Mesh(s.done(), m)
    o.castShadow = o.receiveShadow = true
    o.customDepthMaterial = depth
    o.frustumCulled = false
    group.add(o)
  }
  const [plasterN, plasterD] = [scan('white_plaster_rough_01-nor'), scan('white_plaster_rough_01-diff', true)]
  const look = { vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 0.6 }
  wall(smooth, new THREE.MeshStandardMaterial({ ...look, map: plasterD, normalMap: plasterN, normalScale: new THREE.Vector2(0.7, 0.7), roughness: 0.95 }), 1.8, 0.8)
  wall(spatter, new THREE.MeshStandardMaterial({ ...look, map: scan('gravel_floor_02-diff', true), normalMap: plasterN, normalScale: new THREE.Vector2(2.6, 2.6), roughness: 1 }), 0.62, 0.7)
  wall(rock, new THREE.MeshStandardMaterial({ ...look, map: scan('white_sandstone_blocks_02-diff', true), normalMap: scan('white_sandstone_blocks_02-nor'), normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.95 }), 1.9, 0.6)
  wall(cap, new THREE.MeshStandardMaterial({ ...look, map: cement, roughness: 0.9 }), 0.9, 0.3)
  set.many(railing(1.1), new THREE.MeshStandardMaterial({ color: '#4F5B57', roughness: 0.55, side: THREE.DoubleSide }), rail)

  // ---- the gates of the gardens: some shut, some left open
  const gate = () => {
    const bar = (w: number, h: number, x: number, y: number) => new THREE.BoxGeometry(w, h, 0.03).translate(x, y, 0)
    return mergeGeometries([bar(1, 0.04, 0.5, 0.12), bar(1, 0.04, 0.5, 0.93), bar(0.04, 0.95, 0.02, 0.5), bar(0.04, 0.95, 0.98, 0.5), ...Array.from({ length: 8 }, (_, i) => bar(0.014, 0.8, 0.12 + i * 0.109, 0.52)), bar(0.12, 0.05, 0.9, 0.56)])
  }
  const gateC: THREE.Color[] = []
  for (const w of ways) {
    if (w.drive || w.near > 60 || w.near < 1.6 || roll(w.n + 0.6) > 0.62) continue
    const a = across(w.into)
    const half = 0.74
    const open = roll(w.n + 0.3) > 0.45 ? 1.25 + roll(w.n) * 0.4 : 0.04
    posts.push(placed(w.at[0] - a[0] * half, 0.02, w.at[1] - a[1] * half, Math.atan2(-a[1], a[0]) + open, 1.42, 1, 1))
    gateC.push(paint(['#2F4B45', '#3B3A38', '#5B6F7A', '#D8D6CE', '#7A3B2E'][Math.floor(roll(w.n + 0.8) * 5)]))
  }
  set.many(gate(), new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.2 }), posts, { colours: gateC })

  // ---- what grows
  set.many(new RoundedBoxGeometry(1, 1, 1, 2, 0.1).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ map: thicket() }), hedge, { colours: hedgeC })
  const { skin, dark } = leafSkin()
  const leaves = (g: THREE.BufferGeometry, list: THREE.Matrix4[], colours: THREE.Color[], name: string) => {
    const o = new THREE.InstancedMesh(g, skin, list.length)
    list.forEach((x, i) => (o.setMatrixAt(i, x), o.setColorAt(i, colours[i])))
    g.setAttribute('away', new THREE.InstancedBufferAttribute(new Float32Array(list.length).fill(0.55), 1))
    g.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2))
    o.castShadow = !/litter|[23]$/.test(name)
    o.receiveShadow = true
    o.customDepthMaterial = dark
    o.frustumCulled = false
    o.name = `garden ${name}`
    group.add(o)
  }
  for (const [name, b] of beds) {
    yield
    leaves(b.g(), b.list, b.colours, name)
  }
  if (bracts.size) {
    const map = bractSheet()
    for (const [which, b] of bracts) {
      const q = new THREE.Quaternion()
      const g = mergeGeometries((which ? cane2 : cane1).bracts.map((x) => new THREE.PlaneGeometry(x.size, x.size).applyQuaternion(q.setFromUnitVectors(at3(0, 0, 1), x.face.clone().normalize())).translate(x.at.x, x.at.y, x.at.z)))
      const nn = g.getAttribute('normal')
      for (let i = 0; i < nn.count; i++) nn.setXYZ(i, 0, 0.75, 0.66)
      const cut = rising(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, map, alphaTest: 0.5 }))
      set.many(g, new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide }), b.list, { colours: b.colours, depth: cut })
    }
  }
  if (soil.at.length) {
    for (let i = 0; i < soil.uv.length; i++) soil.uv[i] /= 1.3
    const o = new THREE.Mesh(soil.done(), rising(new THREE.MeshStandardMaterial({ vertexColors: true, map: scan('park_dirt-diff', true), normalMap: scan('park_dirt-nor'), normalScale: new THREE.Vector2(1.4, 1.4), roughness: 1, side: THREE.DoubleSide, color: '#ffffff' })))
    o.receiveShadow = true
    o.frustumCulled = false
    o.name = 'garden soil'
    group.add(o)
  }
  if (pipes.length) {
    const g = mergeGeometries(pipes)
    g.setAttribute('away', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(0.55), 1))
    const o = new THREE.Mesh(g, rising(new THREE.MeshStandardMaterial({ color: '#1d1c1a', roughness: 0.7 })))
    o.receiveShadow = true
    o.frustumCulled = false
    group.add(o)
  }
  const pot = new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.19, 0.3], [0.215, 0.3], [0.215, 0.36], [0.18, 0.36], [0.17, 0.32], [0, 0.32]].map(([x, y]) => new THREE.Vector2(x, y)), 14)
  set.many(pot, new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), pots, { colours: potC })
  if (pots.length) {
    // earth in the pot, a saucer under it, and the dark where it touches the ground
    const tone = (g: THREE.BufferGeometry, hex: string) => {
      const c = paint(hex)
      return g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.getAttribute('position').count }, () => [c.r, c.g, c.b]).flat(), 3))
    }
    const inside = tone(new THREE.CircleGeometry(0.182, 14).rotateX(-Math.PI / 2).translate(0, 0.33, 0), '#4B3D30')
    const saucer = tone(new THREE.CylinderGeometry(0.2, 0.17, 0.03, 16).translate(0, 0.02, 0), '#8A5A42')
    set.many(mergeGeometries([inside, saucer]), new THREE.MeshLambertMaterial({ vertexColors: true }), pots, { shadow: false })
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d', FLAT)!
    const fade = g.createRadialGradient(32, 32, 8, 32, 32, 32)
    fade.addColorStop(0, 'rgba(24,20,16,0.62)'), fade.addColorStop(0.5, 'rgba(24,20,16,0.4)'), fade.addColorStop(1, 'rgba(24,20,16,0)')
    g.fillStyle = fade, g.fillRect(0, 0, 64, 64)
    const map = new THREE.CanvasTexture(c)
    set.many(new THREE.PlaneGeometry(0.72, 0.72).rotateX(-Math.PI / 2).translate(0, 0.018, 0), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), pots, { shadow: false })
  }
  const waxy = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: THREE.DoubleSide, envMapIntensity: 0.5 })
  for (const [what, list] of shapes) {
    yield
    set.many(SHAPES[what][0](), waxy, list)
  }
  const short = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  lawn.forEach((list, i) => set.many(turf(41 + i * 6, small ? 40 : 64), short, list, { shadow: false }))
  set.many(gas(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide }), bottles)
  const card = (m: THREE.Texture) => new THREE.MeshLambertMaterial({ map: m, alphaTest: 0.45, side: THREE.DoubleSide })
  if (petals.length) set.many(new THREE.PlaneGeometry(1, 1), card(sprite('flower')), petals, { colours: petalC, shadow: false })
  const blade = mergeGeometries([0, 1.05, 2.1].map((a) => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY(a)))
  const up = blade.getAttribute('normal')
  for (let i = 0; i < up.count; i++) up.setXYZ(i, 0, 1, 0)
  const tufts = grass.filter((g) => offWalk(g.at) > 0.35 && offWalk(g.at) < (small ? 14 : 30) && blocks.at(g.at) < 0 && !wet(g.at))
  set.many(blade, card(sprite('grass')), tufts.map((g, i) => placed(g.at[0], 0, g.at[1], i, g.high * 1.25, g.high, g.high * 1.25)), { colours: tufts.map((g) => g.col), shadow: false, sways: true })
}
