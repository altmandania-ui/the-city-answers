// What several stations are made of.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { C, Kit, type Key } from '../kit'

export type Lamp = THREE.MeshLambertMaterial | THREE.MeshStandardMaterial
export const lit = (m: THREE.Mesh, k: number, colour: string = C.glow) => ((m.material as Lamp).emissive.set(colour), ((m.material as Lamp).emissiveIntensity = 0.12 + k))
/** a wave that runs along a row: 1 where it is now, 0 away from it */
export const wave = (t: number, i: number, n: number) => Math.max(0, 1 - Math.abs(((t * 2.2) % (n + 2)) - 1 - i))
export const TAU = Math.PI * 2
/** the one of a row that a touch is nearest to */
export const nearest = (xs: number[], x: number) => xs.reduce((b, v, i) => (Math.abs(v - x) < Math.abs(xs[b] - x) ? i : b), 0)
/** along a wall by hand: a stop at each place, with something touched there */
export const along = (xs: number[], z: number, y: number, back: number, o: { from?: number; stay?: number; do?: Key['do']; pace?: number; side?: number } = {}): { keys: Key[]; loop: number } => {
  const { stay = 1.1, pace = 0.55, side = 0.12 } = o
  const keys: Key[] = [{ t: 0, x: xs[0] - 0.9, z: z + 0.5 }]
  let t = 1
  xs.forEach((x, i) => {
    if (i) t += Math.max(0.6, Math.abs(x - xs[i - 1]) / (pace * 2))
    keys.push({ t, x: x - side, z, do: o.do ?? 'reach', turn: Math.PI }, { t: t + stay * 0.45, x: x - side, z, do: o.do ?? 'reach', turn: Math.PI, hit: [x, y, back] })
    t += stay
    keys.push({ t, x: x - side, z, do: 'idle', turn: Math.PI })
  })
  const end = xs[xs.length - 1]
  keys.push({ t: t + 1.6, x: end + 0.7, z: z + 0.7, do: 'idle', turn: Math.PI }, { t: t + 2.6, x: end + 0.7, z: z + 0.7, do: 'idle' })
  return { keys, loop: t + 2.6 + Math.abs(end - xs[0] + 1.6) / 1.3 }
}

/** a flower of bent metal: two rounds of petals and a heart */
export const flower = (k: Kit, x: number, y: number, z: number, r: number, colour: string, n = 8) => {
  const f = new THREE.Group()
  f.position.set(x, y, z)
  const petal = new THREE.SphereGeometry(1, 16, 10).scale(r * 0.2, r * 0.4, r * 0.07).translate(0, r * 0.52, 0)
  const round = (count: number, size: number, off: number, lift: number) => {
    const g = mergeGeometries(Array.from({ length: count }, (_, i) => petal.clone().scale(size, size, size).rotateX(-0.22).rotateZ(((i + off) / count) * TAU)))
    const kit = new Kit()
    f.add(kit.solid(g, colour, [0, 0, lift], { of: 'enamel', ink: false }))
  }
  round(n, 1, 0, 0)
  round(n, 0.66, 0.5, r * 0.09)
  f.add(new Kit().ball(r * 0.19, C.yellow, 0, 0, r * 0.12, { of: 'enamel' }))
  k.add(f)
  return f
}
/** a wall of rough stones, two rows, none quite like the next */
export const stones = (k: Kit, from: number, n: number, z: number, own: number[] = []) => {
  const lights: THREE.Mesh[] = []
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < n; i++) {
      const [w, h] = [0.55 + ((i * 7 + row * 3) % 4) * 0.012, 0.3 + ((i * 5 + row) % 3) * 0.012]
      const sings = row === 1 && own.includes(i)
      const m = k.box(w, h, 0.4 + ((i * 3) % 3) * 0.025, sings ? C.yellow : ['#EAE3D6', '#E2DACB', '#EFE9DE'][(i * 5 + row * 2) % 3], from + (row ? 0.29 : 0) + i * 0.58, row * 0.31, z, { of: sings ? 'enamel' : 'concrete', round: 0.045, own: sings })
      m.rotation.y = (((i * 13 + row * 5) % 7) - 3) * 0.008
      if (sings) lights.push(m)
    }
  return lights
}
/** the tin fence of a building site, on its frame */
export const tin = (k: Kit, w: number, h: number, x: number, z: number, colour = '#D5D8D6') => {
  const deep = 0.035
  const n = Math.round(w / 0.16)
  const line = Array.from({ length: n * 4 + 1 }, (_, i) => new THREE.Vector2(-w / 2 + (i / (n * 4)) * w, Math.sin((i / 4) * TAU) * deep))
  const shape = new THREE.Shape([...line, ...[...line].reverse().map((p) => new THREE.Vector2(p.x, p.y - 0.02))])
  k.solid(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), colour, [x, 0.06, z], { of: 'steel', ink: false })
  for (const y of [0.02, h + 0.04]) k.box(w + 0.06, 0.07, 0.11, C.steel, x, y, z, { of: 'steel' })
  for (const e of [-1, 1]) k.box(0.08, h + 0.12, 0.13, C.steel, x + (e * w) / 2, 0, z, { of: 'steel' })
}
/** a seat of wooden boards on concrete feet */
export const seat = (k: Kit, w: number, x: number, z: number, deep = 0.46, high = 0.42, colour = C.wood) => {
  const n = 4
  for (let i = 0; i < n; i++) k.box(w, 0.045, deep / n - 0.018, colour, x, high - 0.045, z + (i - (n - 1) / 2) * (deep / n), { of: 'wood', round: 0.012 })
  for (const e of w > 2.6 ? [-1, 0, 1] : [-1, 1]) k.box(0.14, high - 0.05, deep - 0.08, C.stone, x + (e * (w - 0.5)) / 2, 0, z, { of: 'concrete' })
}
export const cube = (k: Kit, x: number, z: number, turn = 0, y = 0) => {
  const m = k.box(0.45, 0.45, 0.45, C.yellow, x, y, z, { of: 'wood', round: 0.03 })
  m.rotation.y = turn
  return m
}
/** two small shoes, painted where to stand */
export const feet = (k: Kit, x: number, y: number, z: number, colour: string) => {
  for (const s of [-1, 1]) {
    const sole = k.solid(mergeGeometries([new THREE.CylinderGeometry(0.052, 0.052, 0.012, 18).scale(1, 1, 1.5).translate(0, 0, -0.05), new THREE.CylinderGeometry(0.038, 0.038, 0.012, 16).translate(0, 0, 0.09)]), colour, [x + s * 0.09, y, z], { ink: false })
    sole.rotation.y = Math.PI + s * 0.12
  }
}
export const books = (k: Kit, from: number, n: number, y: number, z: number) => {
  const all: THREE.Mesh[] = []
  let x = from
  for (let i = 0; i < n; i++) {
    const w = 0.045 + ((i * 7) % 4) * 0.013
    const b = k.box(w, 0.25 + ((i * 5) % 4) * 0.03, 0.19, [C.red, C.green, C.white, C.yellow, '#A9B5C6', '#EDC4A2'][(i * 5) % 6], x + w / 2, y, z, { round: 0.008 })
    if (i % 6 === 5) (b.rotation.z = 0.16), (x += 0.04)
    x += w + 0.006
    all.push(b)
  }
  return all
}
