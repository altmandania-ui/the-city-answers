// A house of Tel Aviv while it is being built, as such houses look from the pavement: a grey skeleton of slabs and columns, yellow beams
// and props under the newest floor, planks for a rail, rusty rods that wait for the next storey, block walls that have just begun.
// How far it has come is what the city writes of the site. The house itself is drawn.
import * as THREE from 'three'
import type { P2 } from '../find/api'
import { Form } from './models'
import { inside, onLine } from './ground'
import { roll } from './stagehand'

type M = [number, number]
const [ROUGH, PAINT, RUST]: M[] = [[0.96, 0], [0.55, 0.1], [0.85, 0.25]]
const GREYS = ['#B5B2AB', '#ABA8A1', '#BDB9B0']
const [BEAM, PLANK, ROD, PROP, BLOCK] = ['#E3A91C', '#B98F5C', '#7C4527', '#8E5B3A', '#D3D1CA']
const RISE = 3

/** a level piece of the plot, as large as there is room for: its middle, its turn, its width and its depth */
export function plot(ring: P2[], room: (p: P2, r: number) => boolean, seed: number): { at: P2; turn: number; w: number; d: number } | null {
  let [long, dir]: [number, P2] = [0, [1, 0]]
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]
    const l = Math.hypot(q[0] - p[0], q[1] - p[1])
    if (l > long) [long, dir] = [l, [(q[0] - p[0]) / l, (q[1] - p[1]) / l]]
  })
  const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])]
  const [x0, z0, x1, z1] = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]
  for (const [w, d] of [[26, 15], [22, 14], [18, 13], [15, 11], [12, 10], [10, 8], [8, 7]]) for (let i = 0; i < 90; i++) {
    const at: P2 = [x0 + roll(seed + i * 1.3) * (x1 - x0), z0 + roll(seed + i * 2.9 + 0.4) * (z1 - z0)]
    const good = [-1, -0.5, 0, 0.5, 1].every((u) => [-1, 0, 1].every((v) => {
      const p: P2 = [at[0] + (dir[0] * u * w) / 2 - (dir[1] * v * d) / 2, at[1] + (dir[1] * u * w) / 2 + (dir[0] * v * d) / 2]
      return inside(p, ring) && onLine(p, [...ring, ring[0]]).d > 1.1 && room(p, 0.4)
    }))
    if (good) return { at, turn: Math.atan2(-dir[1], dir[0]), w, d }
  }
  return null
}

/** the flag that hangs on every building site here */
export function flag(k: Form, x: number, y: number, z: number) {
  k.tube(0.025, 2.6, x, y, z, '#C9CCCB', PAINT)
  const [w, h] = [1.35, 0.98]
  const [fx, fy] = [x + 0.03 + w / 2, y + 1.55]
  k.box(w, h, 0.012, fx, fy, z, '#F6F6F2', ROUGH)
  for (const o of [0.12, h - 0.27]) k.box(w, 0.15, 0.02, fx, fy + o, z, '#1F4FA0', ROUGH)
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) {
    const p = [i, i + 1].map((j) => { const a = (j * Math.PI * 2) / 3 + (s * Math.PI) / 2; return [fx + Math.cos(a) * 0.17, fy + h / 2 + Math.sin(a) * 0.17] })
    k.rod(0.014, [p[0][0], p[0][1], z], [p[1][0], p[1][1], z], '#1F4FA0', ROUGH, 4)
  }
}

/** `floors`: how many are cast; none is a floor of concrete with the first columns on it */
export function skeleton(w: number, d: number, floors: number, seed: number) {
  const k = new Form()
  const [nx, nz] = [Math.max(2, Math.round(w / 4.7)), Math.max(1, Math.round(d / 5.2))]
  const cols = Array.from({ length: nx + 1 }, (_, i) => Array.from({ length: nz + 1 }, (_, j): P2 => [-w / 2 + 0.5 + (i / nx) * (w - 1), -d / 2 + 0.5 + (j / nz) * (d - 1)])).flat()
  const grey = (n: number) => GREYS[Math.floor(roll(seed + n * 1.7) * 3)]
  const rods = (x: number, z: number, y: number, high: number) => { for (const a of [-0.11, 0.11]) for (const b of [-0.24, 0, 0.24]) k.rod(0.013, [x + a, y, z + b], [x + a * 1.15, y + high * (0.85 + roll(x + z + a + b) * 0.3), z + b * 1.1], ROD, RUST, 4) }
  k.box(w + 0.7, 0.35, d + 0.7, 0, -0.1, 0, GREYS[1], ROUGH)
  for (let f = 0; f < floors; f++) {
    const y = 0.25 + f * RISE
    cols.forEach(([x, z], i) => k.box(0.32, RISE - 0.22, 0.72, x, y, z, grey(f * 31 + i), ROUGH))
    // the slab goes a little further out where the balconies will be
    k.box(w, 0.22, d, 0, y + RISE - 0.22, 0, grey(f + 5), ROUGH)
    k.box(w * 0.36, 0.2, 1.5, w * (f % 2 ? -0.2 : 0.22), y + RISE - 0.21, d / 2 + 0.74, grey(f + 9), ROUGH)
    // stairs and lift, cast as a box
    k.box(3.1, RISE - 0.22, 0.22, -0.4, y, -1.3, GREYS[1], ROUGH).box(3.1, RISE - 0.22, 0.22, -0.4, y, 1.7, GREYS[1], ROUGH).box(0.22, RISE - 0.22, 3.2, -1.95, y, 0.2, GREYS[1], ROUGH)
    const newest = f === floors - 1
    if (newest) {
      // the forms are still under it
      for (let x = -w / 2 + 0.8; x < w / 2; x += 1.25) k.box(0.09, 0.2, d + 1.5, x, y + RISE - 0.44, 0, BEAM, PAINT)
      for (const e of [-1, 1]) for (let x = -w / 2 + 1; x < w / 2 - 0.5; x += 1.25) k.rod(0.032, [x, y, (e * d) / 2 - e * 0.45], [x, y + RISE - 0.46, (e * d) / 2 - e * 0.45], PROP, RUST, 5)
      for (const e of [-1, 1]) k.box(w + 0.5, 0.045, 0.75, 0, y + RISE - 0.24, e * (d / 2 + 0.38), PLANK, ROUGH)
    } else if (f < floors - 2 || floors > 5) {
      // block walls between the columns, with a hole for every window
      for (const e of [-1, 1]) for (let i = 0; i < nx; i++) {
        if (roll(seed + f * 7 + i * 3 + e) < 0.3) continue
        const [a, b] = [cols[i * (nz + 1)][0] + 0.16, cols[(i + 1) * (nz + 1)][0] - 0.16]
        const [m, l, z] = [(a + b) / 2, b - a, e * (d / 2 - 0.35)]
        k.box(l, 0.95, 0.2, m, y, z, BLOCK, ROUGH)
        k.box(l * 0.27, 1.45, 0.2, a + l * 0.135, y + 0.95, z, BLOCK, ROUGH).box(l * 0.27, 1.45, 0.2, b - l * 0.135, y + 0.95, z, BLOCK, ROUGH)
        k.box(l, RISE - 2.62, 0.2, m, y + 2.4, z, GREYS[0], ROUGH)
        // the courses of the blocks
        for (let c = 1; c < 5; c++) k.box(l, 0.014, 0.206, m, y + c * 0.2, z, '#9F9C94', ROUGH)
      }
    }
    if (f || newest) {
      // planks along every open edge
      const r = y + (newest ? RISE : 0)
      const [ew, ed] = [w / 2 + (newest ? 0.65 : -0.06), d / 2 + (newest ? 0.7 : -0.06)]
      for (const h of [0.5, 1.02]) {
        for (const e of [-1, 1]) k.box(ew * 2, 0.13, 0.035, 0, r + h, e * ed, PLANK, ROUGH), k.box(0.035, 0.13, ed * 2, e * ew, r + h, 0, PLANK, ROUGH)
      }
      for (const e of [-1, 1]) {
        for (let x = -ew; x <= ew + 0.01; x += (ew * 2) / Math.round(ew)) k.box(0.05, 1.2, 0.05, x, r, e * ed, '#9A7448', ROUGH)
        for (let z = -ed; z <= ed + 0.01; z += (ed * 2) / Math.round(ed)) k.box(0.05, 1.2, 0.05, e * ew, r, z, '#9A7448', ROUGH)
      }
    }
  }
  const top = 0.25 + floors * RISE
  cols.forEach(([x, z], i) => {
    if (!floors || i % 4 === 1) k.box(0.32, floors ? 1.4 : 2.7, 0.72, x, top, z, grey(i + 60), ROUGH), rods(x, z, top + (floors ? 1.4 : 2.7), 1.1)
    else rods(x, z, top, 1.2)
  })
  // a scaffold on one side, with its planks and ladders
  if (floors) {
    const [x0, x1, z0, z1] = [-w / 2 + 0.4, 0, -d / 2 - 1.95, -d / 2 - 0.95]
    const n = Math.max(2, Math.round((x1 - x0) / 2.2))
    for (let i = 0; i <= n; i++) for (const z of [z0, z1]) k.rod(0.026, [x0 + ((x1 - x0) * i) / n, 0, z], [x0 + ((x1 - x0) * i) / n, top + 0.9, z], '#9A4A34', RUST, 5)
    for (let y = 2; y < top + 0.5; y += 2) {
      k.box(x1 - x0, 0.045, 0.9, (x0 + x1) / 2, y, (z0 + z1) / 2, PLANK, ROUGH)
      for (const h of [0.5, 1]) k.rod(0.02, [x0, y + h, z0], [x1, y + h, z0], '#9A4A34', RUST, 5)
      const i = (y / 2) % n
      k.rod(0.018, [x0 + ((x1 - x0) * i) / n, y - 2, z0], [x0 + ((x1 - x0) * (i + 1)) / n, y, z0], '#9A4A34', RUST, 5)
    }
  }
  // the net round what is already high: dense and green, a little slack between the poles
  if (floors > 4) {
    const [x0, x1, z] = [-w / 2 + 0.3, 0.1, -d / 2 - 2.02]
    const n = Math.round((x1 - x0) / 0.55)
    for (let y = 2.1; y < top; y += 2) for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map((j) => x0 + ((x1 - x0) * j) / n)
      const sway = (j: number) => 0.05 * Math.sin(j * 1.3 + y) + 0.03 * Math.sin(j * 3.1)
      const g = new THREE.BoxGeometry(Math.hypot(b - a, sway(i + 1) - sway(i)) + 0.01, 1.98, 0.012).rotateY(-Math.atan2(sway(i + 1) - sway(i), b - a)).translate((a + b) / 2, y + 0.99, z + (sway(i) + sway(i + 1)) / 2)
      k.put(g, (i + Math.round(y)) % 2 ? '#2F6B54' : '#2A6350', [0.95, 0])
    }
  }
  flag(k, w / 2 + 0.3, top - (floors ? 0.2 : 0), d / 2 + 0.3)
  return k.done()
}

/** what stands about on every site and before its fence */
export const silo = () => {
  const k = new Form()
  k.tube(1.25, 5.6, 0, 3.2, 0, '#DAD9D2', PAINT, { sides: 18 }).tube(0.3, 1.5, 0, 1.7, 0, '#DAD9D2', PAINT, { top: 1.25, sides: 18 }).tube(1.27, 0.12, 0, 5.9, 0, '#4F7F6A', PAINT, { sides: 18 })
  for (const a of [1, -1]) for (const b of [1, -1]) k.rod(0.07, [a, 0, b], [a * 0.88, 4, b * 0.88], '#8C9294', PAINT)
  for (const s of [-0.2, 0.2]) k.rod(0.02, [s, 1, 1.32], [s, 9, 1.32], '#7D8385', PAINT, 4)
  for (let y = 1.2; y < 9; y += 0.32) k.rod(0.014, [-0.2, y, 1.32], [0.2, y, 1.32], '#7D8385', PAINT, 4)
  return k.done()
}
export const mixer = () => {
  const k = new Form()
  for (const z of [-2.6, -1.3, 2.5]) for (const x of [-1.02, 1.02]) k.wheel(0.5, 0.32, x, z)
  k.box(0.9, 0.3, 7.6, 0, 0.75, -0.2, '#3B3D3E', PAINT).box(2.3, 2, 1.7, 0, 0.75, 2.75, '#EDECE6', PAINT, 0.12).box(2.05, 0.75, 0.05, 0, 1.75, 3.6, '#27323A', [0.08, 0.2])
  for (const x of [-1.16, 1.16]) k.box(0.03, 0.7, 0.9, x, 1.75, 2.85, '#27323A', [0.08, 0.2])
  // the drum lies back, with its two painted bands
  const lay = (g: THREE.BufferGeometry, c: string) => k.put(g.rotateX(Math.PI / 2 - 0.2).translate(0, 2.35, -0.85), c, PAINT)
  lay(new THREE.LatheGeometry([[0.4, -2.3], [0.85, -1.4], [1.18, -0.3], [1.2, 0.5], [0.95, 1.6], [0.5, 2]].map(([a, b]) => new THREE.Vector2(a, b)).reverse(), 20), '#E9E7E0')
  for (const y of [-0.35, 0.35]) lay(new THREE.CylinderGeometry(1.215, 1.215, 0.2, 20, 1, true).translate(0, y, 0), '#D26A2A')
  k.rod(0.16, [0, 2.2, -3.1], [0, 1.2, -4.1], '#8E9192', PAINT, 8)
  return k.done()
}
/** a pallet of blocks under its foil */
export const pallet = () => {
  const k = new Form()
  for (const z of [-0.42, 0, 0.42]) k.box(1.1, 0.1, 0.1, 0, 0, z, PLANK, ROUGH)
  k.box(1.15, 0.03, 1, 0, 0.1, 0, PLANK, ROUGH)
  for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) k.box(0.345, 0.19, 0.92, -0.36 + x * 0.36, 0.135 + y * 0.2, (roll(x + y * 3) - 0.5) * 0.03, x % 2 ? '#A9A69F' : '#B6B3AB', ROUGH)
  return k.done()
}
export const sack = () => {
  const k = new Form()
  k.box(0.9, 0.82, 0.9, 0, 0, 0, '#E2DFD6', ROUGH, 0.13).ball(0.42, 0, 0.8, 0, '#C9B48C', ROUGH, 0.42)
  for (const x of [-0.36, 0.36]) for (const z of [-0.36, 0.36]) k.pipe(0.018, [[x, 0.74, z], [x * 1.1, 1, z * 1.1], [x * 0.5, 0.9, z * 1.05]], '#3465A4', ROUGH, 5)
  return k.done()
}
/** the plastic barrier full of water, red and white by turns */
export const barrier = (colour: string) => {
  const k = new Form()
  k.slab([[-0.24, 0], [0.24, 0], [0.24, 0.16], [0.1, 0.38], [0.08, 0.8], [-0.08, 0.8], [-0.1, 0.38], [-0.24, 0.16]], 0.98, 0, colour, [0.6, 0], 0.012)
  for (const x of [-0.25, 0.25]) k.box(0.2, 0.09, 0.5, x, 0, 0, '#25272A', [0.8, 0])
  return k.done()
}
export const cone = () => {
  const k = new Form()
  k.box(0.36, 0.035, 0.36, 0, 0, 0, '#2A2B2D', ROUGH).tube(0.13, 0.66, 0, 0.03, 0, '#E5571F', [0.6, 0], { top: 0.025, sides: 14 })
  for (const [y, r] of [[0.24, 0.099], [0.44, 0.066]]) k.tube(r, 0.1, 0, y, 0, '#F3F2ED', [0.5, 0], { top: r - 0.016, sides: 14, open: true })
  return k.done()
}
/** the iron box that stands for a month beside every renovated house, full of rubble */
export const skip = () => {
  const k = new Form()
  for (const x of [-0.95, 0.95]) k.slab([[-2, 0.9], [-1.55, 0.12], [1.55, 0.12], [2, 0.9], [2, 1.35], [-2, 1.35]], 0.06, x, '#2F6B4A', [0.7, 0.2])
  k.box(1.9, 0.06, 3.1, 0, 0.12, 0, '#2F6B4A', RUST)
  for (const s of [-1, 1]) k.put(new THREE.BoxGeometry(1.9, 1.35, 0.06).rotateX(s * 0.42).translate(0, 0.72, s * 1.78), '#2F6B4A', [0.7, 0.2])
  for (const x of [-0.98, 0.98]) for (const z of [-1.2, 0, 1.2]) k.box(0.05, 1, 0.09, x, 0.32, z, '#26583D', RUST)
  for (let i = 0; i < 26; i++) k.put(new THREE.BoxGeometry(0.2 + roll(i) * 0.4, 0.14, 0.2 + roll(i + 9) * 0.3).rotateY(i).rotateZ(roll(i + 3) - 0.5).translate((roll(i + 1) - 0.5) * 1.5, 1.1 + roll(i + 5) * 0.32, (roll(i + 7) - 0.5) * 3), ['#BDB7AA', '#A79F90', '#C98F6B', '#D8D4CA'][i % 4], ROUGH)
  return k.done()
}
