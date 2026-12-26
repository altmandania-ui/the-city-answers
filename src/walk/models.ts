// The ordinary things of a Tel Aviv street, as they are there: iron, zinc, plastic and wood. Each stands on y = 0 and faces the
// road, at +z.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { C, Kit, bake } from './kit'
import { roomLight } from './matter'

const make = (f: (k: Kit) => void) => () => {
  Kit.simple = true
  const k = new Kit()
  f(k)
  Kit.simple = false
  return bake(k)
}
type V3 = [number, number, number]
/** What a thing is made of: how rough it is and how much of a metal. The colour is given with it. */
const LACQUER: [number, number] = [0.42, 0.05]
const STEEL: [number, number] = [0.36, 0.75]
const ZINC: [number, number] = [0.58, 0.5]
const PLASTIC: [number, number] = [0.52, 0]
const STONE: [number, number] = [0.95, 0]
const WOOD: [number, number] = [0.78, 0]
const GLASS: [number, number] = [0.06, 0.15]
const [IRON, GREY, NIGHT, TEAK, CONCRETE, RUBBER] = ['#6A6D6E', '#A3A7A8', '#2B2F31', '#8A5E3A', '#BEB9AE', '#1F2022']

/** a thing built up of simple parts, all of them one piece in the end: its colours and its shine are written into its points */
class Form {
  private parts: THREE.BufferGeometry[] = []
  private c = new THREE.Color()
  /** the parts that follow are set down turned and moved by this */
  at: THREE.Matrix4 | null = null
  put(g: THREE.BufferGeometry, colour: string, of: [number, number]) {
    const h = g.index ? g.toNonIndexed() : g
    for (const k of Object.keys(h.attributes)) if (k !== 'position' && k !== 'normal') h.deleteAttribute(k)
    const n = h.getAttribute('position').count
    this.c.set(colour)
    h.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => [this.c.r, this.c.g, this.c.b]).flat(), 3))
    h.setAttribute('shine', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => of).flat(), 2))
    if (this.at) h.applyMatrix4(this.at)
    this.parts.push(h)
    return this
  }
  /** `y` is its foot */
  box(w: number, h: number, d: number, x: number, y: number, z: number, colour: string, of = LACQUER, round = 0, tilt = 0) {
    const g = round ? new RoundedBoxGeometry(w, h, d, 1, round) : new THREE.BoxGeometry(w, h, d)
    if (tilt) g.rotateX(tilt)
    return this.put(g.translate(x, y + h / 2, z), colour, of)
  }
  tube(r: number, h: number, x: number, y: number, z: number, colour: string, of = LACQUER, { top = r, sides = 10, open = false } = {}) {
    return this.put(new THREE.CylinderGeometry(top, r, h, sides, 1, open).translate(x, y + h / 2, z), colour, of)
  }
  rod(r: number, a: V3, b: V3, colour: string, of = LACQUER, sides = 6) {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const long = p.distanceTo(q)
    const g = new THREE.CylinderGeometry(r, r, long, sides, 1, r < 0.02)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2)
    return this.put(g, colour, of)
  }
  /** a pipe bent through its points */
  pipe(r: number, points: V3[], colour: string, of = LACQUER, sides = 6, steps = 0) {
    const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal')
    return this.put(new THREE.TubeGeometry(c, steps || points.length * 3, r, sides), colour, of)
  }
  /** turned on a wheel: radius and height, from the foot up */
  turned(points: [number, number][], x: number, z: number, colour: string, of = LACQUER, sides = 14) {
    return this.put(new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(...p)), sides).translate(x, 0, z), colour, of)
  }
  ball(r: number, x: number, y: number, z: number, colour: string, of = LACQUER, flat = 1) {
    return this.put(new THREE.SphereGeometry(r, 12, 8).scale(1, flat, 1).translate(x, y, z), colour, of)
  }
  /** an outline seen from the side (z to the right, y up), as thick as `w` along x */
  slab(outline: [number, number][], w: number, x: number, colour: string, of = LACQUER, bevel = 0) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map((p) => new THREE.Vector2(p[0], p[1]))), { depth: w - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 })
    return this.put(g.rotateY(-Math.PI / 2).translate(x + w / 2 - bevel, 0, 0), colour, of)
  }
  /** a wheel that rolls along z */
  wheel(r: number, wide: number, x: number, z: number, spokes = 0, rim = '#A9ADAE') {
    if (spokes) {
      this.put(new THREE.TorusGeometry(r - wide / 2, wide / 2, 5, 22).rotateY(Math.PI / 2).translate(x, r, z), RUBBER, PLASTIC)
      this.put(new THREE.TorusGeometry(r - wide * 1.25, wide * 0.3, 4, 22).rotateY(Math.PI / 2).translate(x, r, z), rim, STEEL)
      for (let i = 0; i < spokes; i++) this.put(new THREE.BoxGeometry(0.004, (r - wide) * 2, 0.004).rotateX((i / spokes) * Math.PI).translate(x, r, z), rim, STEEL)
      return this.put(new THREE.CylinderGeometry(0.025, 0.025, 0.09, 8).rotateZ(Math.PI / 2).translate(x, r, z), rim, STEEL)
    }
    this.put(new THREE.CylinderGeometry(r, r, wide, 20).rotateZ(Math.PI / 2).translate(x, r, z), RUBBER, PLASTIC)
    return this.put(new THREE.CylinderGeometry(r * 0.58, r * 0.58, wide + 0.012, 14).rotateZ(Math.PI / 2).translate(x, r, z), rim, STEEL)
  }
  done() {
    return mergeGeometries(this.parts)
  }
}
const form = (f: (k: Form) => void) => {
  let g: THREE.BufferGeometry | null = null
  return () => {
    if (!g) {
      const k = new Form()
      f(k)
      g = k.done()
    }
    return g
  }
}
/** the skin of all of them: the points say how rough and how much of a metal each part is */
export function thingSkin(side: THREE.Side = THREE.DoubleSide) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side, envMap: roomLight(), envMapIntensity: 0.75, roughness: 1, metalness: 1 })
  /** after rising() has laid its own hand on the material */
  const shine = () => {
    const [before, key] = [m.onBeforeCompile, m.customProgramCacheKey()]
    m.onBeforeCompile = (s, three) => {
      before.call(m, s, three)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 shine;\nvarying vec2 vShine;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShine = shine;')
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vShine;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vShine.x;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vShine.y;')
    }
    m.customProgramCacheKey = () => `shine ${key}`
  }
  return { m, shine }
}

/** the frame of a bicycle that runs along z, its nose at +z */
const bicycle = (k: Form, colour: string, spokes = 5, basket = false) => {
  for (const z of [-0.52, 0.52]) k.wheel(0.34, 0.034, 0, z, spokes)
  const [seat, crank, head, low]: V3[] = [[0, 0.74, -0.24], [0, 0.3, -0.07], [0, 0.78, 0.36], [0, 0.62, 0.41]]
  for (const [a, b, r] of [[seat, crank, 0.017], [crank, low, 0.02], [seat, head, 0.016]] as [V3, V3, number][]) k.rod(r, a, b, colour, LACQUER, 7)
  for (const x of [-0.045, 0.045]) k.rod(0.009, [x, 0.34, -0.52], [x * 0.4, 0.3, -0.07], colour, LACQUER, 5).rod(0.008, [x, 0.34, -0.52], [x * 0.3, 0.7, -0.23], colour, LACQUER, 5).rod(0.012, [x, 0.34, 0.52], [x * 0.9, 0.64, 0.42], colour, LACQUER, 5)
  k.rod(0.018, low, [0, 0.96, 0.32], colour, LACQUER, 7)
  k.pipe(0.012, [[-0.29, 0.98, 0.16], [-0.24, 1, 0.24], [0, 0.97, 0.32], [0.24, 1, 0.24], [0.29, 0.98, 0.16]], NIGHT, LACQUER, 5, 8)
  k.rod(0.013, [0, 0.72, -0.23], [0, 0.87, -0.28], '#B5B8B8', STEEL)
  k.box(0.14, 0.05, 0.25, 0, 0.87, -0.29, NIGHT, PLASTIC, 0.022)
  k.put(new THREE.CylinderGeometry(0.09, 0.09, 0.012, 14).rotateZ(Math.PI / 2).translate(0.05, 0.3, -0.07), IRON, STEEL)
  k.rod(0.01, [0.07, 0.3, -0.07], [0.07, 0.16, -0.02], IRON, STEEL).rod(0.01, [-0.05, 0.3, -0.07], [-0.05, 0.44, -0.12], IRON, STEEL)
  k.box(0.09, 0.02, 0.06, 0.11, 0.15, -0.02, NIGHT, PLASTIC).box(0.09, 0.02, 0.06, -0.09, 0.44, -0.12, NIGHT, PLASTIC)
  if (basket) k.box(0.34, 0.012, 0.25, 0, 0.8, 0.56, NIGHT).box(0.34, 0.2, 0.012, 0, 0.8, 0.68, NIGHT).box(0.34, 0.2, 0.012, 0, 0.8, 0.44, NIGHT).box(0.012, 0.2, 0.25, 0.17, 0.8, 0.56, NIGHT).box(0.012, 0.2, 0.25, -0.17, 0.8, 0.56, NIGHT)
}
/** the city's lamp post: a grey tapering mast on a foot, and flat heads that look down */
const lamp = (tall: number, arms: number) => form((k) => {
  k.tube(0.16, 0.03, 0, 0, 0, IRON, ZINC, { sides: 8 })
  k.tube(0.092, 1.15, 0, 0.03, 0, GREY, ZINC, { top: 0.088, sides: 10 })
  k.tube(0.09, 0.05, 0, 1.18, 0, IRON, ZINC, { top: 0.066, sides: 10 })
  k.tube(0.064, tall - 1.2, 0, 1.22, 0, GREY, ZINC, { top: 0.04, sides: 8 })
  k.box(0.1, 0.42, 0.012, 0, 0.5, 0.088, '#8E9293', ZINC)
  for (let i = 0; i < arms; i++) {
    const s = i ? -1 : 1
    k.pipe(0.03, [[0, tall - 0.35, 0], [0, tall + 0.05, s * 0.16], [0, tall + 0.2, s * 0.62], [0, tall + 0.24, s * 1]], GREY, ZINC, 6, 7)
    k.slab(([[0.86, 0.17], [1.62, 0.21], [1.62, 0.255], [1.2, 0.3], [0.86, 0.29]] as [number, number][]).map(([z, y]) => [z * s, y + tall]), 0.27, 0, '#7C8182', LACQUER)
    k.box(0.2, 0.012, 0.46, 0, tall + 0.176, s * 1.3, C.glow, PLASTIC, 0, -0.053 * s)
  }
})
/** a wheeled bin of the city: a green box that widens upwards, under a lid */
const bin = (k: Form, w: number, h: number, d: number, x: number, colour: string, lid: string) => {
  k.slab([[-d * 0.4, 0.09], [d * 0.36, 0.09], [d * 0.5, h], [-d * 0.5, h]], w, x, colour, PLASTIC, 0.03)
  k.box(w + 0.05, 0.05, d + 0.07, x, h - 0.05, 0, colour, PLASTIC, 0.02)
  k.slab([[-d * 0.52, h], [d * 0.56, h], [d * 0.52, h + 0.05], [d * 0.1, h + 0.12], [-d * 0.46, h + 0.1]], w + 0.04, x, lid, PLASTIC, 0.015)
  for (const m of [-1, 1]) k.put(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12).rotateZ(Math.PI / 2).translate(x + (m * (w - 0.1)) / 2, 0.1, -d * 0.36), RUBBER, PLASTIC)
}
/** a big round-cornered container on the pavement, with openings of its own kind at the front */
const container = (colour: string, kind: 'holes' | 'slot' | 'drawer') => form((k) => {
  k.box(1.3, 0.1, 1.05, 0, 0.02, 0, '#4B4E4F', ZINC)
  k.box(1.36, 1.32, 1.1, 0, 0.1, 0, colour, PLASTIC, 0.11)
  k.box(1.4, 0.05, 1.14, 0, 1.0, 0, colour, PLASTIC, 0.02)
  k.slab([[-0.5, 1.4], [0.5, 1.4], [0.36, 1.62], [-0.36, 1.62]], 1.24, 0, colour, PLASTIC, 0.04)
  for (const x of [-0.45, 0, 0.45]) k.box(0.05, 0.78, 0.02, x, 0.18, 0.55, colour, PLASTIC)
  for (const m of [-0.3, 0.3]) k.pipe(0.018, [[m - 0.1, 1.6, 0], [m - 0.08, 1.74, 0], [m + 0.08, 1.74, 0], [m + 0.1, 1.6, 0]], IRON, STEEL, 5, 6)
  if (kind === 'holes') for (const m of [-0.33, 0.33]) k.put(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 16).rotateX(Math.PI / 2).translate(m, 1.2, 0.555), '#141516', PLASTIC), k.put(new THREE.TorusGeometry(0.14, 0.022, 5, 18).translate(m, 1.2, 0.58), '#2C2F30', PLASTIC)
  else if (kind === 'slot') k.box(0.9, 0.2, 0.05, 0, 1.12, 0.54, '#141516', PLASTIC).box(1, 0.04, 0.12, 0, 1.33, 0.58, colour, PLASTIC)
  else k.box(0.8, 0.4, 0.12, 0, 1.02, 0.55, '#8F9495', ZINC, 0.03).box(0.4, 0.03, 0.05, 0, 1.12, 0.63, '#3A3D3E', LACQUER)
  k.box(0.56, 0.36, 0.008, 0, 0.5, 0.566, '#E9E7DF', PLASTIC)
})
const moped = (coat: string, box: string | null) => form((k) => {
  for (const z of [-0.62, 0.66]) k.wheel(0.235, 0.1, 0, z, 0, '#8D9293')
  k.slab([[-0.86, 0.5], [-0.78, 0.72], [-0.3, 0.78], [-0.02, 0.72], [0.02, 0.4], [-0.1, 0.28], [-0.4, 0.3], [-0.5, 0.42]], 0.27, 0, coat, LACQUER, 0.045)
  k.slab([[-0.12, 0.22], [0.42, 0.22], [0.48, 0.3], [-0.1, 0.3]], 0.3, 0, '#3A3C3E', PLASTIC, 0.02)
  k.slab([[0.36, 0.26], [0.47, 0.24], [0.6, 0.66], [0.52, 1.0], [0.42, 1.02], [0.46, 0.66]], 0.29, 0, coat, LACQUER, 0.06)
  k.box(0.5, 0.16, 0.05, 0, 0.42, 0.44, coat, LACQUER, 0.02).box(0.1, 0.2, 0.012, 0, 0.62, 0.625, '#2A2C2E', PLASTIC, 0, -0.2)
  k.slab([[0.5, 0.42], [0.66, 0.5], [0.86, 0.46], [0.9, 0.4], [0.66, 0.44], [0.52, 0.36]], 0.13, 0, coat, LACQUER, 0.02)
  k.slab([[-0.8, 0.74], [-0.76, 0.84], [-0.4, 0.86], [-0.06, 0.81], [-0.02, 0.74]], 0.29, 0, '#232527', PLASTIC, 0.03)
  for (const x of [-0.06, 0.06]) k.rod(0.02, [x, 0.24, 0.66], [x, 0.62, 0.52], '#A6AAAB', STEEL)
  k.pipe(0.013, [[-0.34, 1.0, 0.3], [-0.2, 1.06, 0.4], [0.2, 1.06, 0.4], [0.34, 1.0, 0.3]], NIGHT, LACQUER, 5, 6)
  k.box(0.2, 0.15, 0.13, 0, 0.97, 0.46, coat, LACQUER, 0.04).box(0.15, 0.1, 0.03, 0, 0.99, 0.53, '#AEB8BB', GLASS)
  k.box(0.13, 0.07, 0.02, 0, 0.62, -0.87, '#A32A28', GLASS)
  for (const x of [-1, 1]) k.rod(0.007, [x * 0.24, 1.05, 0.38], [x * 0.34, 1.24, 0.34], NIGHT).box(0.12, 0.08, 0.02, x * 0.36, 1.22, 0.34, NIGHT, PLASTIC, 0.008)
  k.rod(0.035, [0.17, 0.27, -0.2], [0.17, 0.34, -0.78], '#7E8182', STEEL)
  k.rod(0.014, [-0.1, 0.24, 0], [-0.2, 0.01, 0.06], IRON, STEEL)
  if (box) k.box(0.42, 0.4, 0.42, 0, 0.88, -0.68, box, PLASTIC, 0.04)
})
const kick = (k: Form, x: number, colour: string, lean = 0) => {
  k.at = new THREE.Matrix4().makeRotationZ(lean).setPosition(x, 0, 0)
  for (const z of [-0.44, 0.46]) k.wheel(0.11, 0.05, 0, z, 0, '#5A5D5E')
  k.box(0.15, 0.055, 0.78, 0, 0.12, -0.06, '#2C2E30', PLASTIC, 0.02)
  k.box(0.13, 0.008, 0.6, 0, 0.176, -0.08, RUBBER, STONE)
  k.rod(0.026, [0, 0.14, 0.43], [0, 1.12, 0.34], colour, LACQUER, 8)
  k.rod(0.014, [-0.23, 1.13, 0.33], [0.23, 1.13, 0.33], NIGHT, PLASTIC)
  k.box(0.1, 0.05, 0.1, 0, 1.12, 0.34, NIGHT, PLASTIC, 0.015)
  k.box(0.13, 0.03, 0.2, 0, 0.22, -0.46, colour, LACQUER, 0.012, -0.2)
  k.rod(0.012, [0.05, 0.12, 0], [0.12, 0.01, -0.06], IRON, STEEL)
  k.at = null
}
export const MODELS = {
  lamp: lamp(5.8, 1),
  'lamp-2': lamp(5.8, 2),
  'lamp-high': lamp(8.6, 1),
  'lamp-high-2': lamp(8.6, 2),
  // the dark square one of the boulevards and the gardens
  'lamp-garden': form((k) => {
    k.box(0.26, 0.03, 0.26, 0, 0, 0, NIGHT, LACQUER)
    k.box(0.12, 4.2, 0.12, 0, 0.03, 0, '#34383A', LACQUER, 0.012)
    k.box(0.07, 0.07, 0.5, 0, 4.05, 0.28, '#34383A').box(0.24, 0.12, 0.5, 0, 4.02, 0.72, '#34383A', LACQUER, 0.02).box(0.18, 0.012, 0.4, 0, 4.01, 0.72, C.glow, PLASTIC)
    k.box(0.07, 0.07, 0.36, 0, 3.35, -0.2, '#34383A').box(0.2, 0.1, 0.38, 0, 3.32, -0.54, '#34383A', LACQUER, 0.02).box(0.14, 0.012, 0.3, 0, 3.31, -0.54, C.glow, PLASTIC)
  }),
  'wall-lamp': form((k) => {
    k.box(0.14, 0.2, 0.03, 0, -0.1, 0.015, IRON)
    k.pipe(0.02, [[0, 0, 0], [0, 0.16, 0.12], [0, 0.2, 0.42]], IRON, LACQUER, 6, 6)
    k.box(0.24, 0.09, 0.42, 0, 0.13, 0.58, '#6F7476', LACQUER, 0.02)
    k.box(0.18, 0.012, 0.34, 0, 0.12, 0.58, C.glow, PLASTIC)
  }),
  /** the pole of the electric company: tarred wood, crossarms with insulators, a lamp */
  wire: form((k) => {
    k.tube(0.14, 8.7, 0, 0, 0, '#6B5644', WOOD, { top: 0.095, sides: 9 })
    k.tube(0.143, 0.5, 0, 0, 0, '#3D332B', WOOD, { top: 0.14, sides: 9 })
    k.box(1.5, 0.1, 0.09, 0, 8, 0.12, '#7A6552', WOOD)
    k.rod(0.012, [-0.45, 8.02, 0.12], [0, 7.5, 0.1], IRON, ZINC).rod(0.012, [0.45, 8.02, 0.12], [0, 7.5, 0.1], IRON, ZINC)
    for (const x of [-0.65, 0, 0.65]) k.turned([[0.012, 8.1], [0.012, 8.14], [0.05, 8.14], [0.05, 8.17], [0.03, 8.18], [0.045, 8.21], [0.02, 8.26], [0, 8.26]], x, 0.12, '#8C4A33', GLASS, 8)
    k.pipe(0.024, [[0, 6.4, 0.1], [0, 6.75, 0.35], [0, 6.86, 0.95]], GREY, ZINC, 6, 6)
    k.slab([[0.86, 6.8], [1.5, 6.83], [1.5, 6.87], [1.15, 6.92], [0.86, 6.91]], 0.24, 0, '#7C8182')
    k.box(0.18, 0.012, 0.4, 0, 6.795, 1.2, C.glow, PLASTIC)
    k.rod(0.018, [0.13, 0, 0.03], [0.1, 7.9, 0.03], '#3A3A3A', PLASTIC)
    k.box(0.3, 0.42, 0.18, 0, 2.9, 0.2, '#B9BAB4', PLASTIC, 0.02)
  }),
  hydrant: form((k) => {
    k.turned([[0.17, 0], [0.17, 0.05], [0.105, 0.06], [0.095, 0.5], [0.13, 0.52], [0.13, 0.57], [0.115, 0.58], [0.1, 0.68], [0.05, 0.73], [0.04, 0.78], [0, 0.78]], 0, 0, '#B3261E', LACQUER, 16)
    for (const [a, b, r] of [[[-0.2, 0.42, 0], [0.2, 0.42, 0], 0.052], [[0, 0.36, 0], [0, 0.36, 0.2], 0.066]] as [V3, V3, number][]) k.rod(r, a, b, '#B3261E', LACQUER, 12)
    for (const [a, b, r] of [[[-0.235, 0.42, 0], [-0.19, 0.42, 0], 0.062], [[0.19, 0.42, 0], [0.235, 0.42, 0], 0.062], [[0, 0.36, 0.19], [0, 0.36, 0.24], 0.08]] as [V3, V3, number][]) k.rod(r, a, b, '#C9A24A', STEEL, 6)
  }),
  /** a bus stop as those of the city are: posts of grey steel, a pale roof that rises towards the road, clear glass behind and at one end,
   * the lit poster in its dark frame at the other, a bench of slats, and on the ground beside it the bay of whoever comes in a wheelchair */
  stop: form((k) => {
    const [S, D] = ['#8B9194', '#2A2E31']
    for (const x of [-1.95, 0, 1.95]) k.box(0.09, 2.42, 0.09, x, 0, -0.66, S, ZINC), k.rod(0.03, [x, 2.34, -0.64], [x, 2.6, 0.62], S, ZINC, 8)
    k.box(0.07, 2.52, 0.07, -1.95, 0, 0.5, S, ZINC)
    k.slab([[-0.86, 2.42], [0.92, 2.74], [0.93, 2.82], [-0.86, 2.5]], 4.5, 0, S, ZINC, 0.012)
    k.slab([[-0.8, 2.405], [0.86, 2.703], [0.86, 2.72], [-0.8, 2.42]], 4.36, 0, '#E9ECEA', PLASTIC)
    for (const x of [-1.1, 1.1]) k.slab([[-0.5, 2.448], [0.6, 2.646], [0.6, 2.652], [-0.5, 2.455]], 0.09, x, C.glow, PLASTIC)
    for (const y of [0.22, 0.98, 2.2]) k.box(3.86, 0.045, 0.035, 0, y, -0.66, S, ZINC)
    for (const y of [0.22, 2.2]) k.box(0.035, 0.045, 1.12, -1.95, y, -0.08, S, ZINC)
    for (let i = 0; i < 5; i++) k.box(2.3, 0.03, 0.07, -0.62, 0.45, -0.55 + i * 0.085, TEAK, WOOD, 0.006)
    for (let i = 0; i < 3; i++) k.box(2.3, 0.07, 0.028, -0.62, 0.6 + i * 0.1, -0.6 - i * 0.008, TEAK, WOOD, 0.006)
    for (const x of [-1.6, -0.62, 0.36]) k.box(0.05, 0.45, 0.32, x, 0, -0.4, D), k.box(0.05, 0.045, 0.5, x, 0.76, -0.38, D)
    k.box(0.17, 2.14, 1.36, 1.98, 0.16, -0.02, D, LACQUER, 0.03)
    k.box(0.1, 0.18, 1.0, 1.98, 0, -0.02, D)
    // the paint on the pavement
    const paint = '#E6E5DE'
    for (const x of [-3.9, -2.75]) k.box(0.07, 0.006, 1.2, x, 0.012, 0.25, paint, STONE)
    for (const z of [-0.35, 0.85]) k.box(1.22, 0.006, 0.07, -3.325, 0.012, z, paint, STONE)
    k.put(new THREE.TorusGeometry(0.2, 0.028, 4, 20, Math.PI * 1.35).rotateZ(-2.6).scale(1, 1, 0.12).rotateX(-Math.PI / 2).translate(-3.34, 0.016, 0.38), paint, STONE)
    k.box(0.06, 0.006, 0.36, -3.38, 0.013, 0.12, paint, STONE), k.box(0.26, 0.006, 0.06, -3.26, 0.013, 0.3, paint, STONE), k.box(0.06, 0.006, 0.26, -3.13, 0.013, 0.43, paint, STONE)
    k.put(new THREE.CylinderGeometry(0.055, 0.055, 0.006, 12).translate(-3.4, 0.016, -0.14), paint, STONE)
  }),
  /** glass for its back and its end, seen through */
  panes: form((k) => {
    k.box(3.8, 1.94, 0.012, 0, 0.25, -0.66, '#DCE8E6', GLASS)
    k.box(0.012, 1.94, 1.06, -1.95, 0.25, -0.08, '#DCE8E6', GLASS)
  }),
  /** hoops to tie a bicycle to; some stand empty */
  bikes: form((k) => {
    for (let i = 0; i < 4; i++) {
      const x = -1.35 + i * 0.9
      k.pipe(0.024, [[x, 0, -0.36], [x, 0.62, -0.36], [x, 0.78, -0.22], [x, 0.78, 0.22], [x, 0.62, 0.36], [x, 0, 0.36]], '#9CA0A1', STEEL, 6, 16)
    }
    const all = ['#2D6B52', '#30343A', '#B0402F']
    ;[-1.27, -0.37, 1.43].forEach((x, i) => {
      k.at = new THREE.Matrix4().makeRotationY(i === 1 ? Math.PI : 0).premultiply(new THREE.Matrix4().makeRotationZ(-0.07)).setPosition(x + 0.05, 0, i * 0.05)
      bicycle(k, all[i], 4, i !== 1)
      k.at = null
    })
  }),
  bike: form((k) => {
    k.at = new THREE.Matrix4().makeRotationZ(-0.09)
    bicycle(k, '#3F6F8C', 6, true)
  }),
  /** the painted bay of the shared scooters, and what stands in it */
  scooter: form((k) => {
    for (const x of [-1.2, 1.2]) k.box(0.06, 0.008, 1.6, x, 0.012, 0, '#E9E8E2', STONE)
    kick(k, -0.8, '#6FBF4B', 0.06)
    kick(k, -0.2, '#E4572E', 0.05)
    kick(k, 0.45, '#22B0A6', 0.07)
  }),
  moto: moped('#E3E4E2', null),
  'moto-dark': moped('#33383D', '#1F2224'),
  'moto-red': moped('#A8322B', null),
  'moto-work': moped('#DADBD8', '#C9502E'),
  glass: container('#7A4E9B', 'holes'),
  packaging: container('#E77F22', 'holes'),
  paper: container('#2C67A6', 'slot'),
  carton: form((k) => {
    // the cage for cardboard: a steel frame with wire on all sides
    for (const x of [-0.85, 0.85]) for (const z of [-0.6, 0.6]) k.box(0.06, 1.7, 0.06, x, 0.05, z, '#8E9394', ZINC)
    for (const y of [0.05, 0.85, 1.69]) for (const z of [-0.6, 0.6]) k.box(1.76, 0.05, 0.05, 0, y, z, '#8E9394', ZINC)
    for (const y of [0.05, 0.85, 1.69]) for (const x of [-0.85, 0.85]) k.box(0.05, 0.05, 1.2, x, y, 0, '#8E9394', ZINC)
    for (let i = 1; i < 12; i++) for (const z of [-0.6, 0.6]) k.box(0.012, 1.62, 0.012, -0.85 + i * 0.142, 0.08, z, '#8E9394', ZINC)
    for (let i = 1; i < 8; i++) for (const x of [-0.85, 0.85]) k.box(0.012, 1.62, 0.012, x, 0.08, -0.6 + i * 0.15, '#8E9394', ZINC)
    ;[[-0.4, 0.1, 0.1, 0.7, 0.35, 0.8], [0.35, 0.1, -0.1, 0.75, 0.45, 0.85], [-0.2, 0.46, -0.05, 0.9, 0.22, 0.7], [0.4, 0.56, 0.1, 0.55, 0.3, 0.6]].forEach(([x, y, z, w, h, d], i) => k.box(w, h, d, x, y, z, ['#B58B5B', '#A67C4E', '#BF976A'][i % 3], STONE))
  }),
  textile: container('#3E8E5A', 'drawer'),
  electronics: container('#C0392B', 'drawer'),
  waste: form((k) => bin(k, 1.32, 1.12, 1.0, 0, '#2F6A45', '#3B7A52')),
  /** two house bins side by side */
  bins: form((k) => (bin(k, 0.56, 0.98, 0.66, -0.34, '#2F6A45', '#2A5F3E'), bin(k, 0.56, 0.98, 0.66, 0.34, '#4C5254', '#E07B22'))),
  /** the litter bin of the pavement: a dark round basket under a rain cap */
  litter: form((k) => {
    k.tube(0.05, 0.12, 0, 0, 0, NIGHT)
    k.turned([[0.12, 0.1], [0.2, 0.12], [0.235, 0.76], [0.245, 0.78], [0.225, 0.79], [0.2, 0.75], [0.17, 0.2]], 0, 0, '#3D4446', LACQUER, 18)
    for (const y of [0.24, 0.62]) k.tube(0.242, 0.022, 0, y, 0, '#5B6365', LACQUER, { sides: 18, open: true })
    for (const x of [-0.2, 0.2]) k.box(0.022, 0.26, 0.03, x, 0.77, 0, NIGHT)
    k.turned([[0.25, 1.0], [0.25, 1.03], [0.12, 1.1], [0, 1.11]], 0, 0, '#3D4446', LACQUER, 18)
    k.tube(0.215, 0.05, 0, 0.72, 0, '#111213', PLASTIC, { sides: 14 })
  }),
  /** the notice board of the city: a steel frame with papers under a roof. Nobody has told what is on them, so they are bare */
  board: form((k) => {
    for (const x of [-0.95, 0.95]) k.box(0.07, 2.35, 0.07, x, 0, 0, '#3C5A4C', LACQUER)
    k.box(1.9, 1.35, 0.05, 0, 0.78, 0, '#B9B3A4', STONE)
    k.box(1.98, 0.06, 0.09, 0, 2.12, 0, '#3C5A4C').box(1.98, 0.06, 0.09, 0, 0.74, 0, '#3C5A4C')
    k.slab([[-0.2, 2.33], [0.2, 2.33], [0, 2.46]], 2.1, 0, '#3C5A4C')
    ;[[-0.62, 1.44, 0.46, 0.62, '#EFEDE4'], [-0.1, 1.48, 0.42, 0.56, '#E3D9A8'], [0.42, 1.42, 0.5, 0.64, '#EFEDE4'], [-0.56, 0.86, 0.5, 0.5, '#D7DFE0'], [0.0, 0.84, 0.44, 0.56, '#EFEDE4'], [0.56, 0.88, 0.5, 0.46, '#E7C9B4']].forEach(([x, y, w, h, c]) => k.box(w as number, h as number, 0.006, x as number, y as number, 0.026, c as string, STONE))
  }),
  toilet: form((k) => {
    k.box(2.6, 2.5, 1.9, 0, 0, -0.3, '#8C9496', ZINC, 0.1)
    for (let i = 0; i < 16; i++) k.box(0.03, 2.2, 0.02, -1.2 + i * 0.16, 0.12, 0.655, '#7A8284', ZINC)
    k.box(2.75, 0.1, 2.05, 0, 2.5, -0.3, '#555C5E', LACQUER, 0.03)
    k.box(0.96, 2.05, 0.05, 0.5, 0.06, 0.665, '#5F6A6D', LACQUER).box(0.03, 0.34, 0.06, 0.12, 0.9, 0.71, GREY, STEEL)
    k.box(0.3, 0.3, 0.02, -0.55, 1.5, 0.675, '#1B4C9C', LACQUER)
  }),
  water: form((k) => {
    k.box(0.34, 0.86, 0.34, 0, 0, 0, '#9EA2A2', ZINC, 0.02)
    k.turned([[0.2, 0.86], [0.21, 0.93], [0.17, 0.93], [0.12, 0.89], [0, 0.88]], 0, 0, '#C6CACA', STEEL)
    k.pipe(0.015, [[0, 0.9, -0.14], [0, 1.06, -0.13], [0, 1.09, -0.04], [0, 1.05, 0]], GREY, STEEL)
  }),
  /** nobody has told what the sculpture looks like: a plain stone and a plain bronze, and its own name on the stone */
  sculpture: form((k) => {
    k.box(1, 0.55, 1, 0, 0, 0, CONCRETE, STONE, 0.02)
    k.put(new THREE.TorusKnotGeometry(0.4, 0.1, 72, 8, 2, 3).translate(0, 1.36, 0), '#6B5236', [0.4, 0.85])
    k.tube(0.05, 0.4, 0, 0.55, 0, '#6B5236', [0.4, 0.85])
  }),
  monument: form((k) => {
    k.box(1.7, 0.18, 0.9, 0, 0, 0, CONCRETE, STONE, 0.02)
    k.box(1.15, 1.55, 0.26, 0, 0.18, 0, '#CFC7B4', STONE, 0.02)
  }),
  fitness: form((k) => {
    k.box(2.8, 0.03, 2, 0, 0, 0, '#A8563F', STONE)
    for (const x of [-0.7, 0.7]) {
      k.tube(0.06, 1.75, x, 0, 0, '#E2B93B', LACQUER)
      k.rod(0.025, [x - 0.32, 1.5, 0.12], [x + 0.32, 1.5, 0.12], NIGHT).rod(0.02, [x, 1.5, 0], [x, 1.5, 0.12], NIGHT)
      for (const m of [-0.22, 0.22]) k.rod(0.022, [x, 1.2, 0], [x + m, 0.26, m], '#3E6E9C').box(0.16, 0.04, 0.34, x + m, 0.22, m, NIGHT, PLASTIC, 0.01)
    }
  }),
  cats: form((k) => {
    k.box(0.9, 0.5, 0.5, 0, 0.08, 0, TEAK, WOOD)
    k.box(1.05, 0.05, 0.65, 0, 0.6, 0, '#4B6A52', LACQUER, 0, 0.12)
    k.box(0.3, 0.32, 0.02, -0.18, 0.12, 0.25, '#1A1815', STONE)
    for (const x of [0.6, 0.85]) k.turned([[0.06, 0], [0.1, 0.05], [0.09, 0.05], [0.05, 0.015], [0, 0.015]], x, 0.2, GREY, STEEL)
  }),
  shelter: form((k) => {
    k.box(2.4, 2.15, 3, 0, 0, -0.4, CONCRETE, STONE, 0.02)
    k.box(1.1, 1.85, 0.05, 0, 0.05, 1.11, '#6C7A72', ZINC).box(0.3, 0.03, 0.05, 0.3, 1, 1.15, NIGHT)
    k.box(2.6, 0.14, 3.2, 0, 2.15, -0.4, '#A9A498', STONE)
  }),
  /** the bench of the city: thick slats of wood on bent black iron */
  bench: form((k) => {
    for (let i = 0; i < 5; i++) k.box(1.9, 0.045, 0.082, 0, 0.42 + Math.abs(i - 1.6) * 0.006, -0.2 + i * 0.097, TEAK, WOOD, 0.008)
    ;[[0.52, -0.27], [0.63, -0.295], [0.74, -0.325]].forEach(([y, z]) => k.box(1.9, 0.088, 0.04, 0, y, z, TEAK, WOOD, 0.008, -0.24))
    for (const x of [-0.72, 0.72]) {
      k.pipe(0.022, [[x, 0.02, 0.24], [x, 0.36, 0.22], [x, 0.41, 0.1], [x, 0.4, -0.2], [x, 0.58, -0.31], [x, 0.84, -0.37]], NIGHT, LACQUER, 6, 14)
      k.pipe(0.02, [[x, 0.4, -0.2], [x, 0.2, -0.26], [x, 0.02, -0.34]], NIGHT, LACQUER, 6, 6)
      k.pipe(0.018, [[x, 0.62, -0.3], [x, 0.68, -0.08], [x, 0.66, 0.16], [x, 0.4, 0.21]], NIGHT, LACQUER, 6, 10)
    }
  }),
  /** the dark iron post at the edge of the pavement */
  bollard: form((k) => {
    k.turned([[0.085, 0], [0.085, 0.06], [0.056, 0.09], [0.052, 0.68], [0.066, 0.7], [0.066, 0.74], [0.05, 0.76], [0.045, 0.8], [0, 0.825]], 0, 0, '#33383A', LACQUER, 12)
    k.tube(0.0545, 0.06, 0, 0.56, 0, '#D9D8D0', PLASTIC, { sides: 12, open: true })
  }),
  /** a cupboard of the electric or the telephone company, against a wall */
  cabinet: form((k) => {
    k.box(1.02, 0.14, 0.34, 0, 0, 0, CONCRETE, STONE)
    k.box(1, 1.12, 0.32, 0, 0.14, 0, '#B9BDB2', PLASTIC, 0.015)
    k.box(1.05, 0.05, 0.38, 0, 1.26, 0, '#A9ADA2', PLASTIC, 0.012)
    k.box(0.008, 1.04, 0.01, 0, 0.18, 0.16, '#6A6E66', PLASTIC)
    for (const x of [-0.25, 0.25]) for (let i = 0; i < 4; i++) k.box(0.3, 0.012, 0.012, x, 1.04 + i * 0.035, 0.16, '#7D8179', PLASTIC)
    k.box(0.03, 0.12, 0.03, 0.07, 0.68, 0.17, IRON, STEEL)
  }),
  /** the red box of the post, on its foot */
  post: form((k) => {
    k.tube(0.05, 0.72, 0, 0, 0, NIGHT)
    k.box(0.44, 0.62, 0.34, 0, 0.7, 0, '#C1241F', LACQUER, 0.03)
    k.slab([[-0.2, 1.31], [0.22, 1.31], [0.2, 1.37], [-0.17, 1.4]], 0.48, 0, '#C1241F', LACQUER, 0.012)
    k.box(0.3, 0.035, 0.03, 0, 1.17, 0.16, '#160808', PLASTIC).box(0.34, 0.02, 0.06, 0, 1.21, 0.18, '#C1241F')
    k.box(0.22, 0.16, 0.008, 0, 0.88, 0.171, '#EFEDE4', PLASTIC)
  }),
  /** a telephone of the street, under its little roof */
  phone: form((k) => {
    k.box(0.1, 2.1, 0.1, 0, 0, -0.1, '#6D7476', ZINC)
    k.slab([[-0.15, 2.1], [0.4, 2.02], [0.4, 2.06], [-0.15, 2.16]], 0.8, 0, '#4E5759', LACQUER)
    for (const x of [-0.39, 0.39]) k.box(0.02, 0.85, 0.42, x, 1.2, 0.12, '#AEB9BA', GLASS)
    k.box(0.36, 0.5, 0.13, 0, 1.2, 0, '#8F9698', STEEL, 0.02).box(0.07, 0.24, 0.06, -0.11, 1.32, 0.09, NIGHT, PLASTIC, 0.02)
  }),
  nest: form((k) => {
    k.box(0.16, 0.26, 0.15, 0, 3.4, 0.12, TEAK, WOOD).box(0.22, 0.02, 0.22, 0, 3.66, 0.13, TEAK, WOOD, 0, 0.15)
    k.box(0.045, 0.045, 0.01, 0, 3.54, 0.197, '#14100C', STONE)
  }),
  light: form((k) => {
    k.tube(0.13, 0.04, 0, 0, 0, IRON, ZINC, { sides: 8 })
    k.tube(0.062, 3.55, 0, 0, 0, '#8F9495', ZINC)
    k.box(0.3, 0.98, 0.17, 0, 2.42, 0.1, '#17191A', PLASTIC, 0.03)
    k.box(0.46, 1.16, 0.012, 0, 2.33, 0.03, '#17191A', PLASTIC)
    for (const y of [3.2, 2.91, 2.62]) {
      const hood = new THREE.CylinderGeometry(0.12, 0.12, 0.19, 14, 1, true, Math.PI * 0.42, Math.PI * 1.16).rotateX(Math.PI / 2).translate(0, y, 0.27)
      k.put(hood, '#17191A', PLASTIC)
    }
  }),
  // the one for people walking: it looks over the road, at whoever comes from the other side
  'walk-light': form((k) => {
    k.tube(0.05, 3, 0, 0, 0, '#8F9495', ZINC)
    k.box(0.32, 0.72, 0.17, 0, 2.21, 0.07, '#17191A', PLASTIC, 0.025)
    for (const y of [2.59, 2.93]) k.box(0.32, 0.015, 0.14, 0, y - 0.04, 0.2, '#17191A', PLASTIC)
    k.box(0.13, 0.22, 0.09, 0, 1.0, 0.075, '#E2B21F', PLASTIC, 0.02)
    k.put(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12).rotateX(Math.PI / 2).translate(0, 1.1, 0.125), '#C9CCCB', STEEL)
  }),
  // ---- before the shops
  crates: form((k) => {
    // fruit and vegetables on a slope of crates
    const all: [string, number, number][] = [['#C23B2B', 0.052, 1], ['#D98424', 0.056, 1], ['#4E7B2F', 0.05, 1.3], ['#E0BE3A', 0.055, 1], ['#7A2E4E', 0.05, 1], ['#8DA63C', 0.055, 1]]
    k.box(2.0, 0.34, 0.72, 0, 0, 0.42, '#6B6F70', ZINC)
    all.forEach(([c, r, long], i) => {
      const [x, row] = [-0.66 + (i % 3) * 0.66, Math.floor(i / 3)]
      k.at = new THREE.Matrix4().makeRotationX(0.32).setPosition(x, 0.42 + (1 - row) * 0.17, 0.24 + row * 0.4)
      k.box(0.62, 0.03, 0.4, 0, 0, 0, '#2E5C3C', PLASTIC)
      for (const z of [-0.2, 0.2]) k.box(0.62, 0.11, 0.015, 0, 0, z, '#2E5C3C', PLASTIC)
      for (const m of [-0.31, 0.31]) k.box(0.015, 0.11, 0.4, m, 0, 0, '#2E5C3C', PLASTIC)
      for (let j = 0; j < 20; j++) k.put(new THREE.IcosahedronGeometry(r, 1).scale(long, 1, 1).translate(-0.24 + (j % 5) * 0.12 + (j % 2) * 0.015, 0.09 + ((j * 7) % 3) * 0.012, -0.14 + Math.floor(j / 5) * 0.095), c, [0.5, 0])
      k.at = null
    })
  }),
  flowers: form((k) => {
    for (let i = 0; i < 8; i++) {
      const [x, z] = [-1.4 + (i % 4) * 0.36, 0.4 + Math.floor(i / 4) * 0.34]
      k.turned([[0.1, 0], [0.135, 0.32], [0.125, 0.32], [0.1, 0.05]], x, z, '#4A5052', PLASTIC, 12)
      for (let j = 0; j < 9; j++) {
        const [a, r] = [j * 2.4, 0.045 * Math.sqrt(j)]
        const h = 0.5 + ((j * 5) % 4) * 0.035
        k.rod(0.004, [x + Math.cos(a) * r * 0.4, 0.26, z + Math.sin(a) * r * 0.4], [x + Math.cos(a) * r, h, z + Math.sin(a) * r], '#4B7434', STONE, 3)
        k.put(new THREE.IcosahedronGeometry(0.042, 0).translate(x + Math.cos(a) * r, h, z + Math.sin(a) * r), ['#C8322F', '#EFD04A', '#F2EFE6', '#8A6BB5', '#E08A3C', '#E3A0B5', '#F2EFE6', '#C8322F'][i], STONE)
      }
      k.put(new THREE.IcosahedronGeometry(0.12, 1).scale(1, 0.7, 1).translate(x, 0.36, z), '#4B7434', STONE)
    }
  }),
  cafe: form((k) => {
    k.turned([[0.21, 0], [0.21, 0.02], [0.03, 0.05], [0.025, 0.71]], 0, 0, NIGHT, LACQUER, 12)
    k.tube(0.32, 0.028, 0, 0.71, 0, '#D8D3C8', [0.3, 0], { sides: 20 })
    for (const s of [-1, 1]) {
      const c = '#8E6B45'
      k.box(0.38, 0.03, 0.38, s * 0.62, 0.44, 0, c, WOOD, 0.01)
      k.pipe(0.013, [[s * 0.79, 0.45, -0.17], [s * 0.85, 0.82, -0.16], [s * 0.88, 0.86, 0], [s * 0.85, 0.82, 0.16], [s * 0.79, 0.45, 0.17]], NIGHT, LACQUER, 5, 12)
      k.box(0.018, 0.1, 0.3, s * 0.855, 0.7, 0, c, WOOD)
      for (const [x, z] of [[0.46, 0.16], [0.46, -0.16], [0.79, 0.16], [0.79, -0.16]]) k.rod(0.012, [s * (x + (x > 0.6 ? 0.03 : -0.03)), 0, z * 1.12], [s * x, 0.44, z], NIGHT, LACQUER, 5)
    }
  }),
  /** a big square sunshade over the tables */
  shade: form((k) => {
    k.box(0.5, 0.06, 0.5, 0, 0, 0, CONCRETE, STONE)
    k.tube(0.025, 2.65, 0, 0, 0, '#D8D5CC', LACQUER, { sides: 8 })
    const [r, y] = [1.35, 2.2]
    const v: number[] = []
    const ring: V3[] = [[-r, y, -r], [0, y + 0.03, -r], [r, y, -r], [r, y + 0.03, 0], [r, y, r], [0, y + 0.03, r], [-r, y, r], [-r, y + 0.03, 0]]
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % 8]
      v.push(...p, ...([0, y + 0.42, 0] as V3), ...q)
      v.push(...p, ...q, q[0], q[1] - 0.17, q[2], ...p, q[0], q[1] - 0.17, q[2], p[0], p[1] - 0.17, p[2])
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    g.computeVertexNormals()
    k.put(g, '#EDE6D6', STONE)
  }),
}
export type ModelName = keyof typeof MODELS
/** the frames of a shop window, 3.4 m wide, on the wall at z = 0: white where the paint of each shop goes, by its kind of front */
const front = (door: number, wide: number, bars: number[], foot: number) => form((k) => {
  const w = '#FFFFFF'
  const [z, d] = [0, 0.11]
  k.box(3.32, 0.09, 0.13, 0, 2.42, z + 0.065, w).box(0.09, 2.42, d, -1.62, 0, z + d / 2, w).box(0.09, 2.42, d, 1.62, 0, z + d / 2, w)
  for (const [a, b] of [[-1.58, door - wide / 2], [door + wide / 2, 1.58]]) {
    if (b - a < 0.1) continue
    k.box(b - a, foot, 0.14, (a + b) / 2, 0, z + 0.07, '#B9B0A0', STONE).box(b - a, 0.05, 0.13, (a + b) / 2, foot, z + 0.065, w)
  }
  for (const x of [door - wide / 2, door + wide / 2, ...bars]) k.box(0.055, 2.42 - (bars.includes(x) ? foot : 0), 0.1, x, bars.includes(x) ? foot : 0, z + 0.05, w)
  k.box(wide, 0.06, 0.09, door, 2.08, z + 0.045, w).box(wide, 0.12, 0.07, door, 0, z + 0.035, w)
  if (wide > 1.3) k.box(0.06, 2.08, 0.08, door, 0, z + 0.04, w)
  for (const x of wide > 1.3 ? [door - 0.09, door + 0.09] : [door + wide / 2 - 0.13]) k.rod(0.013, [x, 0.8, z + 0.12], [x, 1.3, z + 0.12], '#C9CCCB', STEEL)
  k.box(wide + 0.1, 0.05, 0.42, door, 0, z + 0.21, CONCRETE, STONE)
  // the box of the rolling shutter
  k.box(3.34, 0.14, 0.22, 0, 2.46, z + 0.11, '#C9C7BF', PLASTIC, 0.02)
})
export const FRONTS = [front(1.1, 0.95, [-0.55], 0.45), front(-1.1, 0.95, [0.5], 0.18), front(0, 1.7, [], 0.32), front(0, 0.95, [], 0.62)]
/** which part of each of them is a door: from where to where */
export const DOORS = [[0.62, 1.58], [-1.58, -0.62], [-0.85, 0.85], [-0.48, 0.48]]
/** a shop that has rolled its shutter down */
export const shutter = form((k) => {
  for (let i = 0; i < 25; i++) k.box(3.2, 0.085, 0.03, 0, 0.02 + i * 0.098, 0.05, '#FFFFFF', ZINC, 0, 0.16)
  for (const x of [-1.64, 1.64]) k.box(0.08, 2.46, 0.09, x, 0, 0.045, '#8E9394', ZINC)
  k.box(3.34, 0.14, 0.22, 0, 2.46, 0.11, '#C9C7BF', PLASTIC, 0.02)
})
/** a kiosk that stands by itself on a boulevard or in a garden */
export const kiosk = form((k) => {
  const c = '#2F5A46'
  k.box(3.4, 0.12, 2.6, 0, 0, 0, CONCRETE, STONE)
  k.box(3.2, 1.02, 0.08, 0, 0.12, 1.16, c, LACQUER).box(3.2, 2.5, 0.08, 0, 0.12, -1.16, c, LACQUER)
  for (const x of [-1.6, 1.6]) k.box(0.08, 2.5, 2.4, x, 0.12, 0, c, LACQUER)
  for (let i = 0; i < 9; i++) k.box(0.03, 0.9, 0.02, -1.4 + i * 0.35, 0.18, 1.21, '#274B3A', LACQUER)
  for (const x of [-1.56, 0, 1.56]) k.box(0.07, 1.4, 0.07, x, 1.14, 1.16, c, LACQUER)
  k.box(3.3, 0.05, 0.5, 0, 1.14, 1.3, '#C9C3B4', STONE)
  k.box(4, 0.12, 3.4, 0, 2.62, 0.2, '#E9E4D6', PLASTIC, 0.03).box(3.9, 0.02, 3.3, 0, 2.6, 0.2, '#D8D2C2', PLASTIC)
})

// ---- what moves; the cars are in cars.ts and the bus in bus.ts
export { COATS, car } from './cars'
export { bus } from './bus'
/** the bicycle that rides: it drives towards +x */
export const cycle = () => {
  const k = new Form()
  k.at = new THREE.Matrix4().makeRotationY(Math.PI / 2)
  bicycle(k, '#A8322B', 6)
  return { body: k.done(), ink: [] as number[] }
}
export const cat = make((k) => {
  const c = '#A8998A'
  k.solid(new THREE.CapsuleGeometry(0.075, 0.13, 5, 12).rotateX(-0.45), c, [0, 0.16, 0], { ink: false })
  k.ball(0.07, c, 0, 0.32, 0.07)
  for (const s of [-1, 1]) k.solid(new THREE.ConeGeometry(0.026, 0.055, 4), c, [s * 0.038, 0.395, 0.065], { ink: false }), k.solid(new THREE.CapsuleGeometry(0.02, 0.13, 4, 8), c, [s * 0.04, 0.09, 0.09], { ink: false })
  k.rod(0.017, [0, 0.06, -0.09], [0.13, 0.05, -0.24], c)
})
