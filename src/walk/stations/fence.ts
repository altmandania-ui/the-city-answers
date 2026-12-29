// The singing line, and what the fence of a building site can be.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { C, Kit, inMetres, type Key } from '../kit'
import type { Matter } from '../matter'
import { BACKS, FACES, bindings, faceOf as shown, on, spot } from './bindings'
import { OURS, front as jacket, leaf as printed } from './library'
import { row, wear, type Worn } from './wear'
import { FLAT } from '../flat'

type V3 = [number, number, number]
/** chance that is the same every time */
const luck = (i: number) => ((v) => v - Math.floor(v))(Math.sin(i * 127.1 + 11.7) * 43758.5453)
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const soft = (v: number) => ((c) => c * c * (3 - 2 * c))(clamp(v))
/** how far to go this frame towards something, whatever the frame rate */
const go = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

// ---- building in one piece: many parts of one material, each with its colour in its corners
const dye = (g0: THREE.BufferGeometry, colour: string) => {
  const g = g0.index ? g0.toNonIndexed() : g0
  const n = g.getAttribute('position').count
  const c = new THREE.Color(colour)
  const a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name)
  return g
}
const own = (m: THREE.Mesh) => m.material as THREE.MeshStandardMaterial
const many = (k: Kit, parts: THREE.BufferGeometry[], of: Matter, at: V3 = [0, 0, 0], tile?: number) => {
  const g = mergeGeometries(parts)
  const m = k.solid(tile ? inMetres(g, tile) : g, '#ffffff', at, { of, own: true })
  own(m).vertexColors = true
  own(m).emissiveIntensity = 0
  return m
}
const slab = (w: number, h: number, d: number, x: number, y: number, z: number, colour: string, r = 0.006) => dye((r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45)) : new THREE.BoxGeometry(w, h, d)).translate(x, y + h / 2, z), colour)
const bar = (a: V3, b: V3, r: number, colour: string, sides = 10) => {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), sides)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()))
  return dye(g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), colour)
}
/** the head of a bolt, facing the child */
const bolt = (x: number, y: number, z: number, r = 0.008, colour = '#8C9092') => dye(mergeGeometries([new THREE.CylinderGeometry(r * 1.5, r * 1.6, 0.002, 14), new THREE.CylinderGeometry(r * 0.92, r, r, 6).translate(0, r * 0.6, 0)]).rotateX(Math.PI / 2).translate(x, y, z), colour)
const bend = <T extends THREE.Path>(s: T, w: number, h: number, r: number) => {
  const [x, y] = [w / 2, h / 2]
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false).lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false).lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false).lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}
/** a frame around an opening of w by h, its face at z = deep */
const frame = (w: number, h: number, wide: number, deep: number, r: number, soft = 0.004, corner = r + wide) => {
  const s = bend(new THREE.Shape(), w + wide * 2, h + wide * 2, corner)
  s.holes.push(bend(new THREE.Path(), w, h, r))
  return new THREE.ExtrudeGeometry(s, { depth: deep - soft, bevelEnabled: true, bevelThickness: soft, bevelSize: soft * 0.8, bevelSegments: 2, curveSegments: 8 })
}
/** something moving throws no shadow: the shadows of the street are drawn once */
const bare = <T extends THREE.Object3D>(o: T) => (o.traverse((m) => ((m.castShadow = false), (m.receiveShadow = false))), o)

// ---- the eyes of whoever plays
type Lens = { cam: THREE.PerspectiveCamera | null; tall: boolean; wide: number }
/** the kit is told where one stands to play, not on what screen: this finds out */
const lens = (k: Kit): Lens => {
  const l: Lens = { cam: null, tall: false, wide: 0 }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))
  m.frustumCulled = false
  m.raycast = () => {}
  m.onBeforeRender = (three, _, cam) => {
    if (!(cam instanceof THREE.PerspectiveCamera)) return
    l.cam = cam
    l.tall = cam.aspect < 0.75
    l.wide = three.domElement.clientWidth
  }
  k.add(m)
  return l
}
/** close to a window, eyes at `eye`, looking through it. On a narrow screen the walk steps back and looks lower: that is undone here */
const closeUp = (l: Lens, eye: V3, aim: V3): Kit['view'] => {
  if (!l.tall) return { eye, aim }
  const a: V3 = [aim[0], aim[1] + 0.42 - 0.07, aim[2]]
  return { aim: a, eye: [a[0] + (eye[0] - a[0]) / 1.42, a[1] + (eye[1] + 0.1 - a[1]) / 1.42, a[2] + (eye[2] - a[2]) / 1.42] }
}

// ---- the fence itself
type Hole = [x0: number, x1: number, y0: number, y1: number]
/** corrugated galvanised sheets on posts and rails, lapped, screwed, a little dirty at the foot, with holes cut for windows */
const sheets = (k: Kit, w: number, h: number, x: number, z: number, holes: Hole[] = [], tone = '#B9BFC0') => {
  const [pitch, deep, per] = [0.076, 0.0095, 8]
  const n = Math.round((w / pitch) * per)
  const pos: number[] = []
  const nor: number[] = []
  const uv: number[] = []
  const col: number[] = []
  const base = new THREE.Color(tone)
  const dirt = new THREE.Color('#8A7A62')
  const c = new THREE.Color()
  const put = (i: number, y: number, panel: number) => {
    const at = -w / 2 + (i / n) * w
    const a = (i / per) * Math.PI * 2
    // every sheet hangs a hair before or behind the next, and is not quite its colour
    pos.push(x + at, y, z + Math.cos(a) * deep + (panel % 2) * 0.003)
    const s = (deep * Math.PI * 2) / pitch
    const slope = Math.sin(a) * s
    const l = Math.hypot(slope, 1)
    nor.push(slope / l, 0, 1 / l)
    uv.push(at / 1.6, y / 1.6)
    c.copy(base).multiplyScalar(0.94 + luck(panel + 3) * 0.12 - (1 - Math.cos(a)) * 0.05)
    c.lerp(dirt, clamp((0.34 - y) / 0.3) * (0.35 + luck(Math.floor(i / 5)) * 0.35))
    col.push(c.r, c.g, c.b)
  }
  for (let i = 0; i < n; i++) {
    const mid = x - w / 2 + ((i + 0.5) / n) * w
    const cut = holes.filter((o) => mid > o[0] && mid < o[1]).sort((a, b) => a[2] - b[2])
    let from = 0.05
    const runs: [number, number][] = []
    for (const o of cut) runs.push([from, o[2]]), (from = o[3])
    runs.push([from, h])
    const panel = Math.floor(((i / n) * w) / 0.88)
    for (const [a, b] of runs) {
      const ys = [a, ...[0.12, 0.2, 0.34].filter((y) => y > a + 0.01 && y < b - 0.01), b]
      for (let j = 0; j < ys.length - 1; j++) for (const [e, y] of [[i, ys[j]], [i + 1, ys[j]], [i + 1, ys[j + 1]], [i, ys[j]], [i + 1, ys[j + 1]], [i, ys[j + 1]]]) put(e, y, panel)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.userData.metres = true
  const skin = k.solid(g, '#ffffff', [0, 0, 0], { of: 'steel', own: true })
  Object.assign(own(skin), { vertexColors: true, side: THREE.DoubleSide, emissiveIntensity: 0, roughness: 0.55, metalness: 0.5, envMapIntensity: 0.6 })
  // posts on foot plates, rails, and a folded cap over the raw edge
  const steel: THREE.BufferGeometry[] = []
  const g1 = '#8F9597'
  const posts = Math.max(2, Math.round(w / 2.4) + 1)
  for (let i = 0; i < posts; i++) {
    const px = x - w / 2 + (i / (posts - 1)) * w
    const end = i === 0 || i === posts - 1
    steel.push(slab(0.06, h + 0.02, 0.06, px, 0, z - (end ? 0 : 0.055), g1, 0.008))
    if (end) steel.push(slab(0.17, 0.012, 0.17, px, 0, z, g1, 0.004), ...[-1, 1].flatMap((s) => [-1, 1].map((e) => dye(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 6).translate(px + s * 0.062, 0.018, z + e * 0.062), '#74797B'))))
  }
  steel.push(slab(w + 0.08, 0.05, 0.075, x, h - 0.02, z, '#A5ABAC', 0.006), slab(w - 0.05, 0.055, 0.05, x, 0.02, z + 0.002, g1, 0.006))
  many(k, steel, 'steel')
  // the screws, with their rubber washers
  const heads: THREE.BufferGeometry[] = []
  for (let i = 2; i < w / pitch - 1; i += 4) for (const y of [0.16, h * 0.5, h - 0.1]) {
    const px = x - w / 2 + i * pitch
    if (!holes.some((o) => px > o[0] - 0.06 && px < o[1] + 0.06 && y > o[2] - 0.06 && y < o[3] + 0.06)) heads.push(bolt(px, y, z + deep + 0.002, 0.0062, '#6F7476'))
  }
  many(k, heads, 'steel').castShadow = false
  return skin
}

// ---- what is behind it: a building site, small and complete, built in depth so that it moves as the head moves
const PIT = 0.74
type Site = { wave: () => void }
const lattice = (from: number, to: number, w: number, along: 'x' | 'y', colour: string) => {
  const g: THREE.BufferGeometry[] = []
  const at = (s: number, a: number, b: number): V3 => (along === 'y' ? [a, s, b] : [s, a, b])
  const h = w / 2
  for (const [a, b] of [[-h, -h], [h, -h], [h, h], [-h, h]]) g.push(bar(at(from, a, b), at(to, a, b), w * 0.075, colour, 5))
  const n = Math.max(2, Math.round((to - from) / w))
  for (let i = 0; i < n; i++) {
    const [s, e] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n]
    const f = i % 2 ? 1 : -1
    for (const b of [-h, h]) g.push(bar(at(s, -h * f, b), at(e, h * f, b), w * 0.04, colour, 4)), g.push(bar(at(s, b, -h * f), at(e, b, h * f), w * 0.04, colour, 4))
  }
  return g
}
const site = (k: Kit, x0: number, x1: number, o: { digger: number; crane: number; frame: number }): Site => {
  const all = new Kit()
  const [w, mid] = [x1 - x0, (x0 + x1) / 2]
  const still = (parts: THREE.BufferGeometry[], of: Matter, tile?: number) => many(all, parts, of, [0, 0, 0], tile)
  // the ground: dug out, with a slope of earth towards the fence
  const [front, back] = [-0.73, -1.16]
  const rough = (x: number, z: number) => Math.sin(x * 23 + z * 31) * 0.006 + Math.sin(x * 61 - z * 47) * 0.004 + Math.sin(x * 11.3) * 0.006
  const heap = (x: number, z: number, hx: number, r: number, h: number) => h * Math.exp(-(((x - hx) / r) ** 2) - (((z + 1.03) / 0.07) ** 2))
  const land = new THREE.PlaneGeometry(w, back - front, Math.round(w / 0.022), 20).rotateX(Math.PI / 2).translate(mid, 0, (front + back) / 2)
  const p = land.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const [x, z] = [p.getX(i), p.getZ(i)]
    p.setY(i, PIT + soft((z + 0.83) / 0.1) * 0.15 + rough(x, z) + heap(x, z, o.digger - 0.27, 0.1, 0.11) + heap(x, z, o.digger + 0.62, 0.08, 0.05))
  }
  // seen from above: the side that was turned up is the one to show
  land.computeVertexNormals()
  const up = land.getAttribute('normal')
  if (up.getY(0) < 0) {
    const ix = land.index!
    for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a) }
    land.computeVertexNormals()
  }
  still([dye(land, '#B08F66')], 'stone', 0.32)
  // the piles that hold the street back, and their beam
  const piles: THREE.BufferGeometry[] = []
  for (let i = 0; i * 0.046 < w; i++) piles.push(dye(new THREE.CylinderGeometry(0.0215, 0.0225, 0.21, 10, 1, true).translate(x0 + 0.02 + i * 0.046, PIT + 0.1, back - 0.004 + luck(i) * 0.003), ['#A79A88', '#B3A693', '#9C907F'][i % 3]))
  piles.push(slab(w, 0.026, 0.05, mid, PIT + 0.2, back - 0.012, '#BDB6AA', 0.004))
  still(piles, 'concrete', 0.3)
  // the houses across, pale with distance
  const town: THREE.BufferGeometry[] = []
  for (let i = 0, x = x0 - 0.02; x < x1; i++) {
    const [bw, bh] = [0.17 + luck(i + 5) * 0.14, 0.1 + luck(i * 3 + 1) * 0.26]
    const z = -1.245 + luck(i + 9) * 0.02
    const top = PIT + 0.18
    const wide = Math.min(bw, x1 - x)
    town.push(slab(wide, bh, 0.03, x + wide / 2, top, z, ['#DDD9CF', '#D2D3CE', '#E4DCCB', '#D8D2C8'][i % 4], 0))
    for (let r = 0; r < Math.floor(bh / 0.075) - 0.5; r++) for (let c = 0; c < Math.floor(wide / 0.06); c++) if (luck(i * 31 + r * 7 + c) > 0.14) town.push(slab(0.03, 0.034, 0.004, x + 0.035 + c * 0.06, top + 0.05 + r * 0.075, z + 0.015, luck(i + r * 5 + c * 3) > 0.3 ? '#93A5AE' : '#C9C2B4', 0))
    for (let r = 1; r < bh / 0.15; r++) town.push(slab(wide * 0.4, 0.012, 0.02, x + wide * 0.5, top - 0.03 + r * 0.15, z + 0.02, '#CFCBC1', 0))
    x += bw + 0.002
  }
  still(town, 'paper')
  const sky = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 1.5, 0.012), new THREE.MeshBasicMaterial({ color: '#CFE2EC' }))
  sky.position.set(mid, 1.36, -1.285)
  all.add(sky)
  still([slab(0.02, 1.5, 0.5, x0 - 0.01, 0.6, -1.02, '#B9BCB8', 0), slab(0.02, 1.5, 0.5, x1 + 0.01, 0.6, -1.02, '#B9BCB8', 0)], 'enamel')

  // the house that rises: three floors of columns, slabs with their timber edge, bars waiting for the next floor
  const [conc, iron, timber]: THREE.BufferGeometry[][] = [[], [], []]
  const cols = [-0.55, -0.33, -0.11, 0.11, 0.33]
  for (let f = 0; f < 4; f++) {
    const y = PIT + f * 0.19
    for (const cx of f === 3 ? cols.slice(0, 4) : cols) for (const cz of [-0.88, -1.08]) {
      conc.push(slab(0.026, 0.172, 0.026, o.frame + cx, y, cz, '#C2BDB3', 0.002))
      if (f === 3) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) iron.push(bar([o.frame + cx + a * 0.008, y + 0.17, cz + b * 0.008], [o.frame + cx + a * 0.009, y + 0.24 + luck(cx * 9 + a + b) * 0.02, cz + b * 0.008], 0.0014, '#8A5A3E', 4))
    }
    if (f < 3) {
      conc.push(slab(1.02, 0.018, 0.3, o.frame - 0.11, y + 0.172, -0.98, '#CDC8BE', 0.002))
      for (let i = 0; i < 9; i++) if (f === 2) iron.push(bar([o.frame - 0.61 + i * 0.125, y + 0.19, -0.835], [o.frame - 0.61 + i * 0.125, y + 0.25, -0.835], 0.002, '#D9B23C', 5))
      if (f === 2) for (const dy of [0.215, 0.247]) iron.push(bar([o.frame - 0.61, y + dy, -0.835], [o.frame + 0.39, y + dy, -0.835], 0.002, '#D9B23C', 5))
    }
    // props under the fresh slab
    if (f === 2) for (let i = 0; i < 7; i++) iron.push(bar([o.frame - 0.27 + i * 0.09, y, -0.95 + (i % 2) * 0.05], [o.frame - 0.27 + i * 0.09, y + 0.172, -0.95 + (i % 2) * 0.05], 0.003, '#B5553F', 6))
  }
  timber.push(slab(1.04, 0.03, 0.006, o.frame - 0.11, PIT + 0.548, -0.826, '#D6B37C', 0), slab(0.5, 0.012, 0.09, o.frame - 0.05, PIT + 0.57, -1.05, '#CFA96F', 0.001), slab(0.3, 0.012, 0.08, o.frame - 0.02, PIT + 0.582, -1.05, '#DDBB86', 0.001))
  for (let i = 0; i < 5; i++) timber.push(slab(0.24, 0.007, 0.016, o.digger + 0.42, PIT + 0.012 + i * 0.008, -0.9 - (i % 3) * 0.02, i % 2 ? '#CFA96F' : '#DDBB86', 0.001))
  still(conc, 'concrete', 0.35)
  still(iron, 'steel')
  still(timber, 'wood', 0.2)

  // the crane: a mast, and a jib that turns with its load behind it
  const mast = '#D8A92F'
  const cz = -1.09
  still([...lattice(PIT + 0.02, PIT + 1.0, 0.046, 'y', mast).map((g) => g.translate(o.crane, 0, cz)), slab(0.13, 0.03, 0.13, o.crane, PIT - 0.005, cz, '#B5AFA4', 0.004)], 'enamel')
  const jib = new THREE.Group()
  jib.position.set(o.crane, PIT + 1.0, cz)
  const arm = new Kit()
  many(arm, [...lattice(0.03, 0.66, 0.03, 'x', mast), ...lattice(-0.24, -0.03, 0.03, 'x', mast), slab(0.05, 0.05, 0.05, 0, -0.02, 0.0, mast, 0.004), slab(0.04, 0.055, 0.035, 0.035, -0.04, 0.03, '#E8E4DA', 0.004), bar([0, 0.02, 0], [0, 0.13, 0], 0.005, mast, 6), bar([0, 0.13, 0], [0.45, 0.012, 0], 0.0014, '#4C4A47', 4), bar([0, 0.13, 0], [-0.21, 0.012, 0], 0.0014, '#4C4A47', 4), ...[-0.22, -0.185, -0.15].map((x) => slab(0.028, 0.06, 0.036, x, -0.065, 0, '#9A958B', 0.003))], 'enamel')
  const trolley = new THREE.Group()
  const hang = new Kit()
  const rope = hang.solid(new THREE.CylinderGeometry(0.0012, 0.0012, 1, 5).translate(0, -0.5, 0), '#3F3D3B', [0, 0, 0], { of: 'steel' })
  const load = new THREE.Group()
  const cargo = new Kit()
  many(cargo, [bar([0, 0, 0], [-0.06, -0.045, 0], 0.001, '#3F3D3B', 4), bar([0, 0, 0], [0.06, -0.045, 0], 0.001, '#3F3D3B', 4), slab(0.012, 0.016, 0.012, 0, -0.006, 0, '#D8A92F', 0.002), ...[0, 1, 2].map((i) => slab(0.17, 0.008, 0.045, 0, -0.053 - i * 0.009, 0, i % 2 ? '#CFA96F' : '#DDBB86', 0.001))], 'enamel')
  load.add(cargo.group)
  trolley.add(hang.group, load)
  arm.group.add(trolley)
  jib.add(arm.group)
  all.add(jib)

  // the excavator
  const yellow = '#E3AE2B'
  const dark = '#3E3B38'
  const machine = new THREE.Group()
  machine.position.set(o.digger, PIT + 0.004, -0.985)
  const low = new Kit()
  many(low, [-1, 1].flatMap((s) => [dye(new THREE.CapsuleGeometry(0.018, 0.135, 4, 10).rotateZ(Math.PI / 2).scale(1, 1, 0.95).translate(0, 0.019, s * 0.046), dark), ...[-0.06, -0.03, 0, 0.03, 0.06].map((x) => dye(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 10).rotateX(Math.PI / 2).translate(x, 0.016, s * 0.0645), '#77716A')), ...Array.from({ length: 13 }, (_, i) => slab(0.006, 0.004, 0.036, -0.066 + i * 0.011, 0.036, s * 0.046, '#57524D', 0))]).concat(slab(0.07, 0.022, 0.08, 0, 0.022, 0, dark, 0.004)), 'enamel')
  const house = new THREE.Group()
  house.position.y = 0.045
  const top = new Kit()
  many(top, [slab(0.125, 0.045, 0.098, -0.03, 0.002, 0, yellow, 0.007), slab(0.036, 0.055, 0.1, -0.086, 0.004, 0, dark, 0.008), slab(0.052, 0.078, 0.042, 0.018, 0.02, 0.027, yellow, 0.006), slab(0.044, 0.042, 0.0445, 0.02, 0.048, 0.027, '#33424A', 0.003), slab(0.0535, 0.036, 0.034, 0.018, 0.051, 0.027, '#33424A', 0.003), slab(0.056, 0.005, 0.046, 0.018, 0.097, 0.027, yellow, 0.002), bar([-0.06, 0.045, -0.03], [-0.06, 0.075, -0.03], 0.004, dark, 8), slab(0.05, 0.003, 0.06, -0.045, 0.047, 0, '#C2931F', 0)], 'enamel')
  const boom = new THREE.Group()
  boom.position.set(0.035, 0.03, -0.012)
  const b1 = new Kit()
  many(b1, [dye(new THREE.ExtrudeGeometry(new THREE.Shape([[0, -0.01], [0.075, 0.056], [0.165, 0.045], [0.168, 0.058], [0.075, 0.08], [-0.01, 0.01]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.016, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 1 }).translate(0, 0, -0.008), yellow), bar([0.03, -0.012, 0], [0.085, 0.058, 0], 0.0042, '#B9BDBD', 8), bar([0.06, 0.088, 0], [0.15, 0.07, 0], 0.0042, '#B9BDBD', 8), dye(new THREE.CylinderGeometry(0.007, 0.007, 0.024, 10).rotateX(Math.PI / 2).translate(0.165, 0.052, 0), dark)], 'enamel')
  const stick = new THREE.Group()
  stick.position.set(0.165, 0.052, 0)
  const s1 = new Kit()
  many(s1, [dye(new THREE.ExtrudeGeometry(new THREE.Shape([[-0.012, 0.028], [0.008, 0.02], [0.009, -0.03], [0.004, -0.105], [-0.004, -0.105], [-0.012, -0.03]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.012, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 1 }).translate(0, 0, -0.006), yellow), bar([0.012, 0.01, 0], [0.012, -0.07, 0], 0.0035, '#B9BDBD', 8)], 'enamel')
  const bucket = new THREE.Group()
  bucket.position.set(0, -0.105, 0)
  const u1 = new Kit()
  many(u1, [dye(new THREE.ExtrudeGeometry(new THREE.Shape([[0.006, 0.004], [0.01, -0.022], [-0.004, -0.044], [-0.032, -0.046], [-0.05, -0.03], [-0.046, -0.028], [-0.03, -0.04], [-0.008, -0.037], [0.002, -0.02], [-0.006, 0.004]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.044, bevelEnabled: false }).translate(0, 0, -0.022), dark), ...[-1, 1].map((s) => dye(new THREE.ExtrudeGeometry(new THREE.Shape([[0.006, 0], [0.008, -0.022], [-0.004, -0.042], [-0.032, -0.044], [-0.046, -0.03]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.003, bevelEnabled: false }).translate(0, 0, s * 0.022 - 0.0015), dark)), ...[-0.016, -0.005, 0.006, 0.017].map((z) => slab(0.01, 0.004, 0.005, -0.052, -0.032, z, '#A7A39C', 0))], 'enamel')
  const earth = u1.solid(new THREE.IcosahedronGeometry(0.021, 1).scale(1, 0.6, 0.95), '#8C6A44', [-0.02, -0.024, 0], { of: 'stone' })
  bucket.add(u1.group)
  stick.add(s1.group, bucket)
  boom.add(b1.group, stick)
  house.add(top.group, boom)
  machine.add(low.group, house)
  all.add(machine)

  // two who work there. They see who is looking
  const arms: THREE.Group[] = []
  const folk: THREE.Group[] = []
  for (const [x, y, z, turn] of [[o.digger + 0.3, PIT + 0.012, -0.9, 0.25], [o.frame + 0.02, PIT + 0.57, -0.89, 0.1]]) {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.rotation.y = turn
    const b = new Kit()
    many(b, [...[-1, 1].map((s) => dye(new THREE.CapsuleGeometry(0.0062, 0.036, 4, 8).translate(s * 0.0075, 0.026, 0), '#4B5A6B')), ...[-1, 1].map((s) => slab(0.011, 0.007, 0.02, s * 0.0075, 0, 0.003, '#4A3B2D', 0.003)), dye(new THREE.CapsuleGeometry(0.0125, 0.022, 4, 12).scale(1.1, 1, 0.75).translate(0, 0.069, 0), '#DE7B35'), ...[0.062, 0.071].map((y1) => dye(new THREE.CylinderGeometry(0.0141, 0.0141, 0.003, 12).scale(1.08, 1, 0.76).translate(0, y1, 0), '#E9E6D8')), dye(new THREE.SphereGeometry(0.0085, 12, 10).translate(0, 0.0985, 0), '#C6906A'), dye(new THREE.SphereGeometry(0.0108, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.1, 0), '#F1EDE2'), dye(new THREE.CylinderGeometry(0.0135, 0.0135, 0.0016, 14).translate(0, 0.1005, 0.0025), '#F1EDE2'), dye(new THREE.CapsuleGeometry(0.0045, 0.034, 4, 8).rotateZ(0.16).translate(0.0185, 0.062, 0), '#DE7B35')], 'enamel')
    const a = new THREE.Group()
    a.position.set(-0.0155, 0.082, 0)
    const ak = new Kit()
    many(ak, [dye(new THREE.CapsuleGeometry(0.0045, 0.03, 4, 8).translate(0, -0.018, 0), '#DE7B35'), dye(new THREE.SphereGeometry(0.0052, 8, 6).translate(0, -0.039, 0), '#C6906A')], 'enamel')
    a.add(ak.group)
    g.add(b.group, a)
    all.add(g)
    arms.push(a)
    folk.push(g)
  }
  bare(all.group)
  k.add(all.group)

  // the work of the machine: reach, bite, lift, turn, empty, come back
  const W: [t: number, swing: number, boom: number, stick: number, bucket: number, full: number][] = [[0, -0.12, 0.02, 0.45, 0.5, 0], [1.4, -0.12, -0.42, 0.5, 0.35, 0], [2.6, -0.12, -0.4, -0.2, -0.5, 1], [4, -0.12, 0.3, -0.25, -0.85, 1], [6, -2.75, 0.34, 0.1, -0.8, 1], [6.9, -2.75, 0.3, 0.3, 0.7, 0], [7.6, -2.75, 0.34, 0.3, 0.7, 0], [9.6, -0.12, 0.02, 0.45, 0.5, 0]]
  let hello = 0
  let was = 0
  k.ticks.push((t, near) => {
    const dt = Math.min(0.05, Math.max(0, t - was))
    was = t
    if (near <= 0) return
    const c = t % 9.6
    let i = 0
    while (i < W.length - 2 && W[i + 1][0] <= c) i++
    const [a, b] = [W[i], W[i + 1]]
    const u = soft((c - a[0]) / (b[0] - a[0]))
    const at = (j: 1 | 2 | 3 | 4) => a[j] + (b[j] - a[j]) * u
    house.rotation.y = at(1)
    boom.rotation.z = at(2)
    stick.rotation.z = at(3)
    bucket.rotation.z = at(4)
    earth.scale.setScalar(Math.max(0.001, a[5] + (b[5] - a[5]) * u))
    machine.position.y = PIT + 0.004 + Math.sin(t * 41) * 0.0006
    jib.rotation.y = 0.06 + Math.sin(t * 0.21 + o.crane) * 0.3
    const long = 0.42 + Math.sin(t * 0.33) * 0.1
    trolley.position.x = 0.34 + Math.sin(t * 0.17) * 0.18
    trolley.rotation.z = Math.sin(t * 1.9) * 0.025
    rope.scale.y = long
    load.position.y = -long
    load.rotation.y = Math.sin(t * 0.5) * 0.4
    hello = Math.max(0, hello - dt)
    arms.forEach((m, j) => {
      const up = hello > 0 ? -2.75 + Math.sin(t * 10 + j) * 0.38 : -0.16 + Math.sin(t * 1.3 + j * 2) * 0.1
      m.rotation.z += (up - m.rotation.z) * go(9, dt)
      folk[j].rotation.y += ((hello > 0 ? 0 : [0.9, -0.7][j] + Math.sin(t * 0.4 + j) * 0.4) - folk[j].rotation.y) * go(5, dt)
    })
  })
  return { wave: () => (hello = 3.2) }
}

/** a window in the fence: a frame bolted on, a deep lining, and 8 mm of polycarbonate */
type Win = { x: number; y: number; w: number; h: number }
const window8 = (k: Kit, v: Win, z: number, colour: string) => {
  const wide = 0.036
  many(k, [dye(frame(v.w, v.h, wide, 0.034, 0.03).translate(v.x, v.y, z), colour), dye(frame(v.w - 0.012, v.h - 0.012, 0.01, 0.062, 0.026, 0.001).translate(v.x, v.y, z - 0.05), '#6E7476')], 'enamel')
  many(k, [-1, 1].flatMap((a) => [-1, 0, 1].map((b) => (b ? bolt(v.x + a * (v.w / 2 + 0.018), v.y + b * (v.h / 2 - 0.03), z + 0.035, 0.0065) : bolt(v.x + a * v.w * 0.28, v.y + a * (v.h / 2 + 0.018), z + 0.035, 0.0065)))), 'steel')
  const pane = k.solid(new RoundedBoxGeometry(v.w - 0.006, v.h - 0.006, 0.008, 1, 0.003), '#E4EEF0', [v.x, v.y, z + 0.008], { see: 0.1, of: 'glass' })
  pane.castShadow = false
  return pane
}
const hole = (v: Win): Hole => [v.x - v.w / 2 - 0.012, v.x + v.w / 2 + 0.012, v.y - v.h / 2 - 0.012, v.y + v.h / 2 + 0.012]
/** a step of ribbed galvanised steel, 15 cm high */
const ribbed = (k: Kit, w: number, d: number, x: number, z: number) => {
  const g = '#8F9698'
  const parts = [slab(w, 0.012, d, x, 0.138, z, g, 0.004), slab(w, 0.05, 0.012, x, 0.092, z + d / 2 - 0.006, g, 0.003), slab(w, 0.05, 0.012, x, 0.092, z - d / 2 + 0.006, g, 0.003)]
  for (const e of [-1, 1]) parts.push(slab(0.05, 0.14, d - 0.03, x + e * (w / 2 - 0.05), 0, z, '#7F8688', 0.005), slab(0.11, 0.01, d + 0.02, x + e * (w / 2 - 0.05), 0, z, g, 0.003))
  for (let i = 0; i < Math.floor((d - 0.04) / 0.022); i++) parts.push(slab(w - 0.03, 0.005, 0.008, x, 0.149, z - d / 2 + 0.03 + i * 0.022, '#A9AFB0', 0.002))
  return many(k, parts, 'steel')
}
/** going up to a window and looking through it; a tap beside it, and one is back */
const peeps = (k: Kit, l: Lens, wins: Win[], z: number, yard: Site, covered: (i: number) => boolean = () => false) => {
  const home = k.view
  const s = { at: -1, said: 0 }
  const back = () => ((s.at = -1), (k.view = home))
  k.ticks.push((t) => {
    if (!k.alone && s.at >= 0) back()
    if (s.said && t > s.said) (s.said = 0), (k.word = null)
    now = t
  })
  let now = 0
  return {
    s,
    back,
    /** true when the tap was for a window */
    tap(p: THREE.Vector3) {
      if (!k.alone) return false
      const i = wins.findIndex((v) => Math.abs(p.x - v.x) < v.w / 2 + 0.05 && Math.abs(p.y - v.y) < v.h / 2 + 0.05)
      // through the glass they see her; beside it she steps back
      if (s.at >= 0 && i === s.at && Math.abs(p.x - wins[i].x) < wins[i].w / 2 && Math.abs(p.y - wins[i].y) < wins[i].h / 2) return yard.wave(), k.sound(6), (k.word = 'הפועלים מנופפים לכם'), (s.said = now + 3.2), true
      if (i < 0 || i === s.at || p.z < z - 0.1 || p.z > z + 0.3 || covered(i)) return s.at >= 0 ? (back(), true) : false
      s.at = i
      const v = wins[i]
      k.view = closeUp(l, [v.x + 0.02, v.y + 0.1, z + 0.27], [v.x + 0.02, v.y - 0.02, z + 0.02])
      k.sound(4)
      return true
    },
  }
}

export const FENCE: Record<number, (k: Kit) => void> = {
  // Eight bronze plates in the pavement, each cast with the lines along which it is still when it rings. The sand of the street lies
  // on them; a finger or a foot makes a plate ring on its springs, and the sand jumps and settles into the figure of its note.
  2(k) {
    k.view = { eye: [-1.35, 0.76, 0.76], aim: [-0.92, 0.0, 0.0] }
    const n = 8
    const [step, side, TOP] = [0.85, 0.25, 0.042]
    const at = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * step)
    const long = n * step + 0.1
    // ---- the paving they lie in, laid round them stone by stone
    k.setting('gone', () => k.box(long, 0.014, 1.32, '#C2B499', 0, 0, -0.27, { of: 'concrete', round: 0 }))
    const c = 0.0035
    const stone = new THREE.BufferGeometry()
    {
      const [a, b] = [0.5, 0.5]
      const quad = (q: V3[]) => [q[0], q[1], q[2], q[0], q[2], q[3]].flat()
      const [i1, i2] = [a - 0.03, b - 0.06]
      const rim: V3[] = [[-a, 0, b], [a, 0, b], [a, 0, -b], [-a, 0, -b]]
      const face: V3[] = [[-i1, 1, i2], [i1, 1, i2], [i1, 1, -i2], [-i1, 1, -i2]]
      stone.setAttribute('position', new THREE.Float32BufferAttribute([...quad(face), ...rim.flatMap((_, i) => quad([rim[i], rim[(i + 1) % 4], face[(i + 1) % 4], face[i]]))], 3))
      stone.computeVertexNormals()
      stone.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(60), 2))
      const uv = stone.getAttribute('uv')
      const p = stone.getAttribute('position')
      for (let i = 0; i < 30; i++) uv.setXY(i, p.getX(i) * 0.16, p.getZ(i) * 0.09)
      stone.userData.metres = true
    }
    const lay: [number, number, number, number][] = []
    for (let r = 0; r < 5; r++) for (let i = -1; i < n * 4 + 1; i++) {
      const [x, w] = [-long / 2 + 0.05 + (i + 0.5 + (r % 2) * 0.5) * (step / 4), step / 4]
      const [l, h] = [Math.max(-long / 2, x - w / 2), Math.min(long / 2, x + w / 2)]
      if (h - l > 0.05) lay.push([(l + h) / 2, r < 3 ? 0.282 + r * 0.106 - 0.004 : -0.282 - (r - 3) * 0.106, h - l, 0.106])
    }
    for (let r = 5; r < 10; r++) for (let i = -1; i < n * 4 + 1; i++) {
      const [x, w] = [-long / 2 + 0.05 + (i + 0.5 + (r % 2) * 0.5) * (step / 4), step / 4]
      const [l, h] = [Math.max(-long / 2, x - w / 2), Math.min(long / 2, x + w / 2)]
      if (h - l > 0.05) lay.push([(l + h) / 2, -0.282 - (r - 3) * 0.106, h - l, 0.106])
    }
    for (let i = 0; i <= n; i++) for (let j = 0; j < 4; j++) for (const z of [-0.115, 0.115]) {
      const x = at[0] - step + 0.225 + i * step + 0.05 + j * 0.1
      if (Math.abs(x) < long / 2 - 0.03) lay.push([x, z, 0.1, 0.228])
    }
    const slabOf = k.solid(stone, '#ffffff', [0, 0, 0], { of: 'stone', own: true })
    k.group.remove(slabOf)
    const paving = new THREE.InstancedMesh(stone, slabOf.material, lay.length)
    paving.receiveShadow = true
    const [m4, q, v, sc, e, tone] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Euler(), new THREE.Color()]
    lay.forEach(([x, z, w, d], i) => {
      m4.compose(v.set(x, 0.006, z), q.setFromEuler(e.set((luck(i) - 0.5) * 0.012, 0, (luck(i + 400) - 0.5) * 0.008)), sc.set(w - c, 0.0345 + luck(i * 3) * 0.0015, d - c))
      paving.setMatrixAt(i, m4)
      paving.setColorAt(i, tone.set(['#D9CFBF', '#CEC4B4', '#E2D8C8', '#C8BFB1'][Math.floor(luck(i * 7) * 4)]))
    })
    k.setting('gone', () => {
      k.add(paving)
      k.box(long + 0.01, 0.04, 0.008, '#8F9597', 0, 0, 0.545, { of: 'steel', round: 0 })
    })
    // ---- each in its frame of precast concrete, with the edge of a steel box showing in the gap
    const frames: THREE.BufferGeometry[] = []
    const boxes: THREE.BufferGeometry[] = []
    at.forEach((x, i) => {
      frames.push(dye(frame(side + 0.036, side + 0.036, 0.088, 0.03, 0.01, 0.005, 0.012).rotateX(-Math.PI / 2).translate(x, 0.012, 0), ['#D6D0C4', '#CFC9BD', '#DAD4C9'][i % 3]))
      boxes.push(dye(frame(side + 0.016, side + 0.016, 0.0105, 0.022, 0.009, 0.001).rotateX(-Math.PI / 2).translate(x, 0.012, 0), '#C7CBCC'), slab(side + 0.03, 0.003, side + 0.03, x, 0.0145, 0, '#2B2927', 0))
      // the holes that let the rain out
      for (const s of [-1, 1]) boxes.push(dye(new THREE.CylinderGeometry(0.004, 0.004, 0.004, 10).translate(x + s * 0.02, 0.0365, side / 2 + 0.0135), '#4B4844'))
    })
    many(k, frames, 'concrete')
    many(k, boxes, 'steel').castShadow = false
    // ---- the plates
    const MODES = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [4, 5]]
    /** 0 along the lines that do not move */
    const still = (i: number, x: number, z: number) => {
      const [a, b] = MODES[i]
      const [u, w] = [(x / side) * 2 * 0.94, (z / side) * 2 * 0.94]
      const s = i % 2 ? 1 : -1
      const P = Math.PI / 2
      return (Math.cos(a * P * (u + 1)) * Math.cos(b * P * (w + 1)) + s * Math.cos(b * P * (u + 1)) * Math.cos(a * P * (w + 1))) * 0.6
    }
    const [dull, bronze, bright] = [new THREE.Color('#6B4A2A'), new THREE.Color('#B07F45'), new THREE.Color('#EBC283')]
    const N = 60
    const worn = at.map(() => new Float32Array((N + 1) ** 2))
    const deep = at.map(() => new Float32Array((N + 1) ** 2))
    const plates = at.map((x, i) => {
      const g = new THREE.PlaneGeometry(side, side, N, N).rotateX(-Math.PI / 2)
      const p = g.getAttribute('position')
      for (let j = 0; j < p.count; j++) {
        const [px, pz] = [p.getX(j), p.getZ(j)]
        const edge = side / 2 - Math.max(Math.abs(px), Math.abs(pz))
        const groove = Math.exp(-((still(i, px, pz) / 0.13) ** 2)) * soft((edge - 0.008) / 0.006)
        const cast = Math.sin(px * 431 + pz * 113 + i) * Math.sin(pz * 389 - px * 97) * 0.0005 + (luck(j + i * 5000) - 0.5) * 0.0005
        p.setY(j, -groove * 0.0026 + cast * (edge > 0.012 ? 1 : 0.2) - (edge < 0.0045 ? 0.014 : 0) - (edge < 0.0085 ? 0.0012 : 0))
        deep[i][j] = groove
        worn[i][j] = clamp(0.62 - Math.hypot(px, pz * 0.8) * 5.6) * (0.75 + luck(i + 40) * 0.5)
      }
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3))
      g.computeVertexNormals()
      const m = k.solid(g, '#ffffff', [x, TOP - 0.0015, 0], { of: 'bronze', own: true })
      Object.assign(own(m), { vertexColors: true, emissiveIntensity: 0, roughness: 0.5, envMapIntensity: 1 })
      m.castShadow = false
      return m
    })
    const shine = (i: number) => {
      const a = plates[i].geometry.getAttribute('color') as THREE.BufferAttribute
      for (let j = 0; j < a.count; j++) {
        tone.copy(bronze).lerp(bright, worn[i][j]).lerp(dull, deep[i][j] * 0.82)
        a.setXYZ(j, tone.r, tone.g, tone.b)
      }
      a.needsUpdate = true
    }
    plates.forEach((_, i) => shine(i))
    // ---- the sand
    const S = 420
    const grain = new THREE.TetrahedronGeometry(0.0021)
    const sandOf = k.solid(grain, '#ffffff', [0, 0, 0], { of: 'stone', own: true })
    k.group.remove(sandOf)
    own(sandOf).emissive.set('#E8D3A4')
    own(sandOf).emissiveIntensity = 0.22
    const sand = at.map((_, i) => {
      const m = new THREE.InstancedMesh(grain, sandOf.material, S)
      m.frustumCulled = false
      m.raycast = () => {}
      for (let j = 0; j < S; j++) m.setColorAt(j, tone.set(['#F0DFB8', '#E6CF9D', '#D9BE88', '#F7ECD0'][j % 4]))
      plates[i].add(m)
      return m
    })
    type Dust = { x: Float32Array; z: Float32Array; hx: Float32Array; hz: Float32Array; y: Float32Array; v: Float32Array }
    const dust: Dust[] = at.map((_, i) => {
      const d = { x: new Float32Array(S), z: new Float32Array(S), hx: new Float32Array(S), hz: new Float32Array(S), y: new Float32Array(S), v: new Float32Array(S) }
      for (let j = 0; j < S; j++) {
        d.x[j] = d.hx[j] = (luck(j * 3 + i * 977) - 0.5) * (side - 0.03)
        d.z[j] = d.hz[j] = (luck(j * 5 + i * 577 + 2) - 0.5) * (side - 0.03)
      }
      return d
    })
    const pour = (i: number) => {
      const d = dust[i]
      for (let j = 0; j < S; j++) {
        const f = 0.7 + luck(j) * 0.7
        m4.compose(v.set(d.x[j], 0.0006 + d.y[j], d.z[j]), q.setFromEuler(e.set(j, j * 2.3, d.y[j] * 300)), sc.set(f, f * 0.8, f))
        sand[i].setMatrixAt(j, m4)
      }
      sand[i].instanceMatrix.needsUpdate = true
    }
    at.forEach((_, i) => pour(i))
    // ---- a few dry leaves, some of them where it rings
    const blade = new THREE.PlaneGeometry(0.075, 0.036, 8, 4).rotateX(-Math.PI / 2)
    {
      const p = blade.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / 0.0375
        p.setZ(i, p.getZ(i) * Math.sqrt(Math.max(0.02, 1 - u * u)) * (1 - u * 0.25))
        p.setY(i, 0.004 + u * u * 0.007 + Math.abs(p.getZ(i)) * 0.35)
      }
      blade.computeVertexNormals()
    }
    const leafOf = k.solid(blade, '#ffffff', [0, 0, 0], { of: 'paper', own: true })
    own(leafOf).side = THREE.DoubleSide
    k.group.remove(leafOf)
    const leaves = [[-2.92, 0.05], [-2.05, -0.05], [-1.33, 0.07], [-0.5, -0.03], [0.36, 0.06], [1.32, 0.02], [2.6, -0.33], [-1.75, 0.31], [-2.5, -0.62], [-0.9, -0.66], [0.8, -0.58], [2.15, 0.06], [-0.02, 0.36], [1.75, -0.7]].map(([x, z], i) => ({ x, z, y: 0, v: 0, a: luck(i) * 6.3, spin: 0, roll: 0, vx: 0, vz: 0, on: -1 }))
    const litter = new THREE.InstancedMesh(blade, leafOf.material, leaves.length)
    litter.frustumCulled = false
    litter.raycast = () => {}
    leaves.forEach((_, i) => litter.setColorAt(i, tone.set(['#B98142', '#8E5F33', '#C99B4C', '#A3703B'][i % 4])))
    k.add(litter)

    // ---- how it moves: down under the weight on its springs, and a ring that dies away
    const s = at.map(() => ({ y: 0, v: 0, tx: 0, tz: 0, px: 0, pz: 0, ring: 0, down: 0, quiet: 99, struck: -9 }))
    let was = 0
    let said = 0
    const strike = (i: number, x: number, z: number, how = 1) => {
      const o = s[i]
      if (was - o.struck < 0.12) return
      o.struck = was
      o.ring = Math.min(1.15, o.ring * 0.4 + how)
      o.v -= 0.16 * how
      o.px = clamp((x - at[i]) / (side / 2), -1, 1)
      o.pz = clamp(z / (side / 2), -1, 1)
      o.quiet = 0
      k.sound(i)
      // and it is a little brighter where it was touched
      const [lx, lz] = [x - at[i], z]
      for (let j = 0; j < worn[i].length; j++) {
        const [gx, gz] = [((j % (N + 1)) / N - 0.5) * side, (Math.floor(j / (N + 1)) / N - 0.5) * side]
        const d = Math.hypot(gx - lx, gz - lz)
        if (d < 0.06) worn[i][j] = Math.min(1, worn[i][j] + (0.06 - d) * 4)
      }
      shine(i)
      if (k.alone) (k.word = 'החול מצייר את הצליל'), (said = was + 3)
    }
    k.ticks.push((t, near) => {
      const dt = Math.min(0.04, Math.max(0, t - was))
      was = t
      if (said && t > said) (said = 0), (k.word = null)
      if (near <= 0 && t > 1) return
      s.forEach((o, i) => {
        // springs under it, stiffer than they are damped
        for (let h = 0; h < 3; h++) (o.v += (-(o.y + o.down * 0.0065) * 900 - o.v * 13) * (dt / 3)), (o.y += o.v * (dt / 3))
        o.y = clamp(o.y, -0.013, 0.006)
        o.ring *= Math.exp(-dt * 1.35)
        o.quiet += dt
        const lean = o.down * 0.028 + Math.min(1, o.ring) * 0.006
        o.tx += (o.pz * lean - o.tx) * go(20, dt)
        o.tz += (-o.px * lean - o.tz) * go(20, dt)
        const hum = o.ring * o.ring
        const m = plates[i]
        m.position.y = TOP - 0.0015 + o.y + Math.sin(t * 71 + i) * hum * 0.0021
        m.rotation.x = o.tx + Math.sin(t * 83) * hum * 0.011
        m.rotation.z = o.tz + Math.sin(t * 67 + 1) * hum * 0.011
        const loose = o.ring > 0.03
        if (!loose && !(o.quiet > 24 && o.quiet < 60)) return
        const d = dust[i]
        for (let j = 0; j < S; j++) {
          if (!loose) {
            // the wind of the street undoes the figure, slowly
            d.x[j] += (d.hx[j] - d.x[j]) * dt * 0.12
            d.z[j] += (d.hz[j] - d.z[j]) * dt * 0.12
            continue
          }
          const f = still(i, d.x[j], d.z[j])
          if (d.y[j] <= 0) {
            const r = Math.random()
            if (r < Math.abs(f) * o.ring * 1.3) d.v[j] = (0.12 + Math.random() * 0.42) * o.ring * Math.min(1, 0.35 + Math.abs(f))
          }
          if (d.y[j] > 0 || d.v[j] > 0) {
            d.v[j] -= 9.8 * 0.35 * dt
            d.y[j] = Math.max(0, d.y[j] + d.v[j] * dt)
            const h = 0.002
            const [gx, gz] = [(still(i, d.x[j] + h, d.z[j]) - f) / h, (still(i, d.x[j], d.z[j] + h) - f) / h]
            const go1 = -f * 0.0045 * (0.5 + o.ring) * dt * 60 * 0.022
            d.x[j] = clamp(d.x[j] + gx * go1 + (Math.random() - 0.5) * 0.0024 * Math.abs(f), -0.119, 0.119)
            d.z[j] = clamp(d.z[j] + gz * go1 + (Math.random() - 0.5) * 0.0024 * Math.abs(f), -0.119, 0.119)
            if (d.y[j] <= 0) d.v[j] = 0
          }
        }
        pour(i)
      })
      leaves.forEach((l, i) => {
        const on = at.findIndex((x) => Math.abs(l.x - x) < side / 2 + 0.015 && Math.abs(l.z) < side / 2 + 0.015)
        if (on >= 0 && l.y <= 0 && s[on].ring > 0.14 && Math.random() < 0.5) (l.v = 0.28 + Math.random() * 0.75 * s[on].ring), (l.vx = (Math.random() - 0.5) * 0.14), (l.vz = (Math.random() - 0.45) * 0.14), (l.spin = (Math.random() - 0.5) * 9)
        if (l.v || l.y > 0) {
          // it falls as a leaf does, held by the air
          l.v = Math.max(-0.28, l.v - 6 * dt)
          l.y += l.v * dt
          l.x += l.vx * dt
          l.z = clamp(l.z + l.vz * dt, -0.8, 0.5)
          l.a += l.spin * dt
          l.roll = Math.sin(t * 11 + i) * Math.min(0.6, l.y * 9)
          if (l.y <= 0) (l.y = 0), (l.v = 0), (l.roll = 0)
        }
        m4.compose(v.set(l.x, TOP + l.y, l.z), q.setFromEuler(e.set(l.roll, l.a, l.roll * 0.6)), sc.setScalar(0.8 + luck(i + 8) * 0.5))
        litter.setMatrixAt(i, m4)
      })
      litter.instanceMatrix.needsUpdate = true
    })

    // ---- the finger
    const on = (x: number, z: number) => at.findIndex((a) => Math.abs(x - a) < side / 2 + 0.03 && Math.abs(z) < side / 2 + 0.05)
    const last = new THREE.Vector3()
    let under = -1
    const press = (i: number, p: THREE.Vector3) => {
      if (i !== under) {
        if (under >= 0) s[under].down = 0
        under = i
        if (i >= 0) (s[i].down = 1), strike(i, p.x, p.z, 1)
      }
      if (i >= 0) (s[i].px = clamp((p.x - at[i]) / (side / 2), -1, 1)), (s[i].pz = clamp(p.z / (side / 2), -1, 1))
    }
    // the ground she looks at comes along with her finger
    const home = k.view
    let along = home.aim[0]
    k.hold([paving, ...plates, ...k.group.children.filter((o) => o instanceof THREE.Mesh)], {
      plane: 'floor',
      start: (p) => (last.copy(p), press(on(p.x, p.z), p)),
      move: (p) => {
        const far = Math.min(40, Math.ceil(Math.abs(p.x - last.x) / 0.08))
        // a quick hand skips nothing
        for (let h = 1; h <= far; h++) {
          const [x, z] = [last.x + ((p.x - last.x) * h) / far, last.z + ((p.z - last.z) * h) / far]
          press(on(x, z), v.set(x, 0, z))
        }
        last.copy(p)
      },
      end: (p) => {
        press(-1, p)
        along = clamp(p.x + 0.35, -2.3, 2.3)
      },
    })
    k.ticks.push(() => {
      if (!k.alone) along = home.aim[0]
      const by = along - home.aim[0]
      if (Math.abs(k.view.aim[0] - home.aim[0] - by) > 0.01) k.view = { eye: [home.eye[0] + by, home.eye[1], home.eye[2]], aim: [home.aim[0] + by, home.aim[1], home.aim[2]] }
    })
    k.onTouch.push((p) => {
      if (k.alone) return
      const i = at.findIndex((a) => Math.abs(p.x - a) < 0.3)
      if (i >= 0 && Math.abs(p.z) < 0.5) strike(i, at[i] + 0.03, 0.02, 1)
    })
    let trod = -1
    k.onPass.push((x) => {
      const i = at.findIndex((a) => Math.abs(x - a) < 0.2)
      if (i !== trod && i >= 0) strike(i, x, 0, 0.9)
      trod = i
    })
    k.hot.push([at[2], 0.07, 0], [at[3], 0.07, 0])
    k.play(11, [...at.map((x, i): Key => ({ t: i * 0.62, x, z: 0, y: 0.03, do: 'hop', hit: [x, 0, 0] })), { t: 5.2, x: 3.9, z: 0.8 }, { t: 9.6, x: -3.9, z: 0.8 }], { kind: 1 })

    // ---- the wall behind: blocks, joints, a coping with a drip
    const wall: THREE.BufferGeometry[] = []
    const parts = 5
    for (let i = 0; i < parts; i++) {
      const w = long / parts
      const x = -long / 2 + (i + 0.5) * w
      wall.push(slab(w - 0.008, 0.44, 0.24, x, 0, -1.08, ['#E9E3D7', '#E3DCCF', '#ECE6DB'][i % 3], 0.012), slab(w - 0.006, 0.065, 0.34, x, 0.446, -1.08 + (luck(i) - 0.5) * 0.004, ['#F1ECE2', '#ECE6DB'][i % 2], 0.014))
    }
    k.setting('gone', () => {
      many(k, wall, 'concrete')
      wear(k, [...row('soil', [-long / 2, 0.13, -0.96], long, 0.24), ...row('rain', [-long / 2, 0.32, -0.96], long, 0.24), ...row('dust', [-long / 2, 0.513, -1.08], long, 0.32, { on: 'top' }), ...row('hands', [-long / 2 + 0.3, 0.48, -0.91], long - 0.6, 0.06, { k: 0.9 }), ...row('corner', [-long / 2, 0.42, -0.96], long, 0.07, { step: 1, spin: 2 }), { m: 'crack', at: [-1.2, 0.24, -0.96], w: 0.24, h: 0.38, k: 0.8 }, { m: 'crack', at: [1.7, 0.24, -0.96], w: -0.2, h: 0.38, k: 0.6 }, { m: 'ring', at: [0.9, 0.513, -1.08], w: 0.3, h: 0.26, on: 'top' }])
      k.prop('flower_gazania', 2.35, 0.03, -0.86, { size: 0.42, turn: 1 })
      k.prop('periwinkle_plant', -2.7, 0.02, -0.86, { size: 0.4, turn: 2 })
    })
  },

  // The fence as a library: a shelf of real books in the open. One is pulled out, comes to the hands, opens, and its pages turn.
  3(k) {
    k.view = { eye: [-0.9, 1.4, 2.0], aim: [-0.75, 1.12, -0.7] }
    const l = lens(k)
    const FZ = -0.7
    const wins: Win[] = [{ x: 0.72, y: 1.05, w: 0.4, h: 0.3 }, { x: 1.72, y: 1.5, w: 0.4, h: 0.3 }]
    sheets(k, 5.9, 2.2, 0, FZ, wins.map(hole))
    const marked: Worn[] = []
    let yard!: Site
    // what is behind the fence is the place's, not the item's
    k.setting('gone', () => { yard = site(k, 0.1, 2.5, { digger: 0.72, crane: 1.2, frame: 1.76 }) })
    // two tall panels of red enamel, folded at their edges, each with its window: one for a child, the same view for an adult
    wins.forEach((v, j) => {
      const [w, h] = [0.86, j ? 2.32 : 2.46]
      const face = bend(new THREE.Shape(), w, h, 0.02)
      const gap = bend(new THREE.Path(), v.w + 0.01, v.h + 0.01, 0.03)
      const oy = v.y - 0.02 - h / 2
      gap.curves.forEach((c) => {
        for (const key of ['v1', 'v2'] as const) if ((c as THREE.LineCurve)[key]) (c as THREE.LineCurve)[key].y += oy
        if ('aY' in c) (c as THREE.EllipseCurve).aY += oy
      })
      face.holes.push(gap)
      k.solid(new THREE.ExtrudeGeometry(face, { depth: 0.036, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 8 }), j ? '#D27A81' : '#CF747C', [v.x, 0.02 + h / 2, FZ + 0.024], { of: 'enamel' })
      // bolted along both sides, and standing on a foot of steel that is bolted down
      many(k, [...[-1, 1].flatMap((a) => [0.08, 0.5, 1, h - 0.06].map((y) => bolt(v.x + a * (w / 2 - 0.045), 0.02 + y, FZ + 0.066, 0.0075))), slab(w - 0.06, 0.05, 0.006, v.x, 0.012, FZ + 0.071, '#8F9597', 0.002), slab(w - 0.06, 0.008, 0.1, v.x, 0.004, FZ + 0.12, '#8F9597', 0.002), ...[-0.34, 0, 0.34].flatMap((x) => [bolt(v.x + x, 0.04, FZ + 0.075, 0.006), dye(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 6).translate(v.x + x, 0.018, FZ + 0.135), '#74797B')])], 'steel')
      marked.push(...row('soil', [v.x - w / 2, 0.24, FZ + 0.066], w, 0.44, { k: 0.9 }), { m: 'scratch', at: [v.x - 0.16, 0.62, FZ + 0.066], w: 0.5, h: 0.5, k: 0.8 }, { m: 'scratch', at: [v.x + 0.2, 1.02, FZ + 0.066], w: 0.42, h: 0.6, k: 0.45, spin: 1 }, { m: 'hands', at: [v.x, v.y - 0.24, FZ + 0.066], w: 0.7, h: 0.3 }, { m: 'rain', at: [v.x, v.y - 0.4, FZ + 0.066], w: 0.46, h: 0.4, k: 0.7 }, { m: 'rain', at: [v.x, 0.02 + h - 0.35, FZ + 0.066], w, h: 0.7, k: 0.8 })
      for (const a of [-1, 1]) marked.push(...[0.2, 0.45, 0.7, 1.3].map((y): Worn => ({ m: 'edge', at: [v.x + a * (w / 2 - 0.018), y, FZ + 0.066], w: 0.036, h: 0.25, spin: a > 0 ? 3 : 1, k: 0.9 })), ...[0.5, 1, h - 0.06].map((y, i): Worn => ({ m: 'rust', at: [v.x + a * (w / 2 - 0.045), y - 0.06, FZ + 0.066], w: 0.05, h: 0.2, k: 0.35 + luck(i * 3 + a + j) * 0.6 })))
      window8(k, v, FZ + 0.066, '#F3EEE3')
    })
    const eyes = peeps(k, l, wins, FZ + 0.066, yard)
    ribbed(k, 0.86, 0.34, wins[1].x, -0.36)

    // ---- the seat: precast blocks and a top of yellow slats, and a lower one before it
    many(k, [slab(1.3, 0.38, 0.36, -2.13, 0, -0.33, '#E8E2D6', 0.014), slab(1.3, 0.38, 0.36, -0.82, 0, -0.33, '#E2DBCE', 0.014), slab(2.0, 0.17, 0.36, -1.72, 0, 0.08, '#EAE4D9', 0.014),
      // each lies on a bed of mortar that came out a little at its foot
      slab(1.33, 0.012, 0.39, -2.13, 0, -0.33, '#A79F90', 0.004), slab(1.33, 0.012, 0.39, -0.82, 0, -0.33, '#ABA394', 0.004), slab(2.04, 0.012, 0.4, -1.72, 0, 0.08, '#A79F90', 0.004)], 'concrete')
    marked.push(...row('soil', [-2.78, 0.09, -0.15], 2.61, 0.18, { k: 0.8 }), ...row('soil', [-2.72, 0.075, 0.26], 2, 0.15), { m: 'soil', at: [-0.17, 0.12, -0.33], w: 0.36, h: 0.24, on: 'right' }, { m: 'soil', at: [-0.72, 0.08, 0.08], w: 0.36, h: 0.16, on: 'right' },
      ...row('dust', [-2.72, 0.17, 0.08], 2, 0.34, { on: 'top', k: 1.2 }), { m: 'ring', at: [-2.3, 0.17, 0.09], w: 0.34, h: 0.3, on: 'top' }, { m: 'ring', at: [-1.1, 0.17, 0.05], w: 0.3, h: 0.26, on: 'top', k: 0.8 }, ...row('scratch', [-2.6, 0.17, 0.2], 1.8, 0.14, { on: 'top', k: 0.6 }),
      { m: 'crack', at: [-0.46, 0.2, -0.15], w: 0.22, h: 0.36, k: 0.8 }, ...row('rain', [-2.76, 0.28, -0.15], 2.57, 0.2, { k: 0.9 }), ...row('corner', [-2.72, 0.2, -0.15], 2, 0.07, { step: 1 }))
    many(k, [0, 1, 2, 3].map((i) => slab(2.5, 0.036, 0.086, -1.48 + (luck(i) - 0.5) * 0.004, 0.388, -0.465 + i * 0.094, ['#F2BE4A', '#EDB843', '#F5C454', '#EFBB47'][i], 0.01)).concat([0, 1, 2, 3].flatMap((i) => [-2.55, -1.48, -0.42].map((x) => dye(new THREE.CylinderGeometry(0.007, 0.007, 0.003, 12).translate(x, 0.4245, -0.465 + i * 0.094), '#8C8263')))), 'enamel')
    for (let i = 0; i < 4; i++) marked.push(...row('chips', [-2.6, 0.424, -0.465 + i * 0.094], 2.3, 0.08, { on: 'top', step: 0.33, k: 0.9 }), ...row('scratch', [-2.7, 0.424, -0.465 + i * 0.094], 2.4, 0.08, { on: 'top', step: 0.6 }), ...row('dust', [-2.7, 0.424, -0.465 + i * 0.094], 2.4, 0.08, { on: 'top', step: 0.5, k: 0.8 }), { m: 'rub', at: [-1.35, 0.424, -0.465 + i * 0.094], w: 0.8, h: 0.08, on: 'top', k: 1 })
    marked.push(...row('edge', [-2.7, 0.405, -0.14], 2.4, 0.034, { step: 0.4, k: 0.9 }))

    // ---- the shelf
    const [sx0, sx1, SZ, SD] = [-2.72, 0.02, FZ + 0.145, 0.24]
    const half = (sx0 + sx1) / 2
    const rows = [0.72, 1.09, 1.46]
    const red = '#C9666F'
    const shelf: THREE.BufferGeometry[] = []
    for (const x of [sx0, (sx0 + sx1) / 2, sx1]) shelf.push(slab(0.022, 1.2, SD, x, 0.68, SZ, red, 0.004))
    for (const y of rows) shelf.push(slab(sx1 - sx0, 0.02, SD, (sx0 + sx1) / 2, y - 0.02, SZ, red, 0.004), slab(sx1 - sx0, 0.034, 0.006, (sx0 + sx1) / 2, y - 0.034, SZ + SD / 2, '#BF5E67', 0.002))
    shelf.push(slab(sx1 - sx0 - 0.01, 1.14, 0.008, (sx0 + sx1) / 2, 0.7, SZ - SD / 2 + 0.004, '#DB9298', 0))
    // a little roof with a slope, against the first rain
    const roof = new RoundedBoxGeometry(sx1 - sx0 + 0.16, 0.02, SD + 0.2, 2, 0.005).rotateX(0.14).translate((sx0 + sx1) / 2, 1.9, SZ + 0.05)
    shelf.push(dye(roof, red), slab(sx1 - sx0 + 0.16, 0.05, 0.008, (sx0 + sx1) / 2, 1.836, SZ + SD / 2 + 0.1, '#BF5E67', 0.003))
    // what carries it: brackets on the posts behind, folded plates under the roof, and the screws that hold the boards
    for (const x of [sx0 + 0.3, half - 0.3, half + 0.3, sx1 - 0.3]) shelf.push(slab(0.03, 0.03, SD - 0.02, x, 0.658, SZ, '#B95A63', 0.003), slab(0.03, 0.16, 0.006, x, 0.52, FZ + 0.02, '#B95A63', 0.002), bar([x, 0.54, FZ + 0.024], [x, 0.66, SZ + SD * 0.28], 0.007, '#B95A63'))
    for (const x of [sx0 + 0.02, half, sx1 - 0.02]) shelf.push(slab(0.022, 0.05, 0.1, x, 1.84, SZ + SD / 2 + 0.03, red, 0.002))
    many(k, shelf, 'enamel')
    const pins: THREE.BufferGeometry[] = []
    for (const x of [sx0, half, sx1]) for (const y of rows) pins.push(bolt(x, y - 0.012, SZ + SD / 2 + 0.003, 0.0042))
    for (const x of [sx0 + 0.09, half - 0.09, half + 0.09, sx1 - 0.09]) for (const y of [rows[0] + 0.32, rows[1] + 0.32, rows[2] + 0.34]) pins.push(bolt(x, y, SZ - SD / 2 + 0.009, 0.005))
    many(k, pins, 'steel').castShadow = false
    // the hands of children on the lips of the shelves, dust under the books, the dark of the corners, rust where the screws are
    for (const y of rows) {
      marked.push(...row('edge', [sx0, y - 0.017, SZ + SD / 2 + 0.003], sx1 - sx0, 0.032, { step: 0.36 }), ...row('dust', [sx0 + 0.02, y, SZ], sx1 - sx0 - 0.04, SD - 0.02, { on: 'top', k: 1.1 }), ...row('scratch', [sx0 + 0.02, y, SZ + 0.05], sx1 - sx0 - 0.04, 0.13, { on: 'top', k: 0.7 }), ...row('corner', [sx0 + 0.02, y + 0.08, SZ - SD / 2 + 0.008], sx1 - sx0 - 0.04, 0.16, { step: 1.3 }))
      marked.push(...row('hands', [sx0 + 0.02, y + 0.18, SZ - SD / 2 + 0.008], sx1 - sx0 - 0.04, 0.3, { step: 0.34, k: 0.5 }))
      for (const x of [sx0, half, sx1]) marked.push({ m: 'rust', at: [x, y - 0.075, SZ + SD / 2], w: 0.024, h: 0.13, k: 0.8 })
    }
    for (const x of [sx0 + 0.09, half + 0.09, sx1 - 0.09]) marked.push({ m: 'rust', at: [x, rows[2] + 0.27, SZ - SD / 2 + 0.008], w: 0.06, h: 0.17, k: 0.6 })
    for (const [x, on] of [[sx0 - 0.011, 'left'], [sx1 + 0.011, 'right']] as const) marked.push(...[0.82, 1.1, 1.38, 1.66].map((y): Worn => ({ m: 'edge', at: [x, y, SZ + SD / 2 - 0.018], w: 0.036, h: 0.28, on, spin: on === 'right' ? 1 : 3, k: 0.8 })), { m: 'rain', at: [x, 1.5, SZ], w: SD, h: 0.66, on, k: 0.9 }, { m: 'scratch', at: [x, 1, SZ], w: SD, h: 0.4, on, k: 0.6 })
    marked.push(...row('edge', [sx0 - 0.08, 1.861, SZ + SD / 2 + 0.104], sx1 - sx0 + 0.16, 0.05, { step: 0.45 }), ...row('rain', [sx0 - 0.02, 0.55, FZ + 0.014], sx1 - sx0, 0.24, { k: 0.9 }))

    // ---- the books: boards, a round back with its bands, a block of paper between them
    type Book = { from: number; count: number; still: Float32Array; x: number; y: number; t: number; h: number; d: number; n: number; /** it stands with its face to the street */ face: boolean; tip: number; want: number }
    const bookSkin = new THREE.MeshStandardMaterial({ map: bindings(), vertexColors: true, roughness: 0.78 })
    const front = SZ + SD / 2 - 0.018
    const books: Book[] = []
    // all of them are one thing to draw; the one that moves has its own corners moved
    const volumes: THREE.BufferGeometry[] = []
    let corners = 0
    let id = 0
    /** it brings its own drawing, no scan is laid over it */
    const drawn = (g: THREE.BufferGeometry) => ((g.userData.metres = true), g)
    /** what a book is made of: its back, two boards, and between them the paper */
    const binding = (n: number, t: number, h: number, d: number, tone: number) => {
      const { kind, colour } = BACKS[n]
      const white = '#' + new THREE.Color(1, 1, 1).multiplyScalar(tone).getHexString()
      const hard = kind === 'cloth' || kind === 'leather'
      // hard covers stand out past the paper; the soft ones are cut together with it
      const [thick, over] = hard ? [0.0028, 0.005] : [0.0008, 0.0002]
      const back = hard ? new THREE.CylinderGeometry(t / 2, t / 2, h, 10, 1, true, -Math.PI / 2, Math.PI).scale(1, 1, kind === 'leather' ? 0.5 : 0.36).translate(0, h / 2, -0.006) : new THREE.BoxGeometry(t, h, 0.0012).translate(0, h / 2, -0.005)
      const cloth = new THREE.Color(colour).multiplyScalar(tone)
      const board = (s: number) => on(dye(new THREE.BoxGeometry(thick, h, d).translate(s * (t / 2 - thick / 2), h / 2, -d / 2 - 0.004), '#' + cloth.getHexString()), spot.board)
      const g = [on(dye(back, white), spot.back(n)), board(-1), board(1), on(dye(new THREE.BoxGeometry(t - thick * 2, h - over * 2, d - over).translate(0, h / 2, -d / 2 - 0.0045), white), spot.paper)]
      if (kind === 'leather') for (const u of [0.16, 0.34, 0.52, 0.7, 0.88]) g.push(on(dye(new THREE.CylinderGeometry(t / 2 + 0.0012, t / 2 + 0.0012, 0.005, 10, 1, true, -Math.PI / 2, Math.PI).scale(1, 1, 0.52).translate(0, h * u, -0.0055), '#' + cloth.getHexString()), spot.board))
      return mergeGeometries(g)
    }
    const stand = (from: number, to: number, y: number) => {
      let x = from
      /** how many more lean on the one before them, and how much */
      let [run, lean] = [0, 0]
      while (true) {
        // every one of them once before any comes again
        const n = (id * 37 + 5) % BACKS.length
        const { kind } = BACKS[n]
        const q = luck(id * 3 + 1)
        const t = kind === 'thin' ? 0.009 + q * 0.007 : kind === 'soft' ? 0.014 + q * 0.026 : 0.022 + q * 0.03
        // tall ones for pictures, small ones for the pocket
        const v = luck(id * 5 + 2)
        const [h, d] = kind === 'thin' ? [0.21 + v * 0.085, 0.2 + luck(id * 7) * 0.015] : kind === 'soft' ? [0.165 + v * 0.08, 0.112 + v * 0.04] : [0.2 + v * 0.082, 0.14 + v * 0.045]
        const first = !run && luck(id * 17) > 0.84
        if (first) (run = 2 + Math.floor(luck(id * 23) * 4)), (lean = 0.1 + luck(id * 29) * 0.2)
        const a = run ? (run--, lean) : (luck(id * 31) - 0.5) * 0.012
        const room = first ? Math.sin(a) * h : 0
        if (x + t + room > to) break
        const one = binding(n, t, h, d, 0.86 + luck(id * 37) * 0.18)
        // the hand that put it back did not push it all the way
        const deep = luck(id * 19) * 0.022 + (luck(id * 41) > 0.9 ? 0.02 : 0)
        const bx = x + room + t / 2
        one.rotateY((luck(id * 43) - 0.5) * 0.05).translate(t / 2, 0, 0).rotateZ(a).translate(bx - t / 2, y + Math.max(0, Math.sin(a) * 0), front - deep)
        volumes.push(one)
        const p = one.getAttribute('position')
        books.push({ from: corners, count: p.count, still: Float32Array.from(p.array), x: bx, y, t, h, d, n, face: false, tip: 0, want: 0 })
        corners += p.count
        x += room + t / Math.cos(a) + 0.0008 + (luck(id * 47) > 0.93 ? 0.03 : 0)
        id++
      }
    }
    stand(-2.3, half - 0.25, rows[0])
    stand(half + 0.03, half + 0.66, rows[0])
    stand(sx0 + 0.02, half - 0.42, rows[1])
    stand(half + 0.03, sx1 - 0.52, rows[1])
    stand(sx0 + 0.36, half - 0.26, rows[2])
    stand(half + 0.47, sx1 - 0.03, rows[2])
    // the best ones stand with their face to the street, leaning back a little
    ;([[half + 0.79, rows[0]], [half + 1.0, rows[0]], [sx1 - 0.4, rows[1]], [half - 0.14, rows[2]], [half + 0.33, rows[2]]] as const).slice(0, FACES).forEach(([x, y], i) => {
      const [t, d] = [0.012, 0.18 - (i % 3) * 0.014]
      const h = d * 1.42
      const cloth = '#' + new THREE.Color(BACKS[shown(i)].colour).getHexString()
      const g = mergeGeometries([
        on(dye(new THREE.PlaneGeometry(d, h).translate(0, h / 2, 0.0004), '#ffffff'), spot.face(i)),
        on(dye(new THREE.BoxGeometry(d, h, 0.0024).translate(0, h / 2, -0.0012), cloth), spot.board),
        on(dye(new THREE.BoxGeometry(d - 0.006, h - 0.006, t - 0.005).translate(-0.003, h / 2, -t / 2), '#ffffff'), spot.paper),
        on(dye(new THREE.BoxGeometry(d, h, 0.0024).translate(0, h / 2, -t + 0.0012), cloth), spot.board),
      ]).rotateX(-0.16).rotateY((luck(i * 7) - 0.5) * 0.16).translate(x, y, front - 0.03)
      volumes.push(g)
      const p = g.getAttribute('position')
      books.push({ from: corners, count: p.count, still: Float32Array.from(p.array), x, y, t, h, d, n: shown(i), face: true, tip: 0, want: 0 })
      corners += p.count
    })
    const line = k.solid(drawn(mergeGeometries(volumes)), '#ffffff', [0, 0, 0], { of: 'enamel', own: true })
    line.material = bookSkin
    const rowAt = line.geometry.getAttribute('position')
    /** tipped out of the row by its head, or taken from it */
    const shove = (b: Book, tip: number, gone = false) => {
      const [c, n] = [Math.cos(tip * 0.14), Math.sin(tip * 0.14)]
      for (let i = 0; i < b.count; i++) {
        const [x, y, z] = [b.still[i * 3], b.still[i * 3 + 1] - b.y, b.still[i * 3 + 2] - front]
        if (gone) rowAt.setXYZ(b.from + i, b.x, b.y, front - 0.1)
        else rowAt.setXYZ(b.from + i, x, b.y + y * c - z * n, front + z * c + y * n + tip * 0.075)
      }
      rowAt.needsUpdate = true
    }
    const bookAt = (p: THREE.Vector3) => {
      let best = -1
      books.forEach((b, i) => p.y > b.y - 0.04 && p.y < b.y + 0.34 && Math.abs(b.x - p.x) < (b.face ? b.d / 2 : 0.07) && (best < 0 || Math.abs(b.x - p.x) < Math.abs(books[best].x - p.x)) && (best = i))
      return best
    }
    // some lie, and between them what a street puts on a shelf
    const lying: THREE.BufferGeometry[] = []
    const pile = (x: number, y: number, n: number) => {
      let up = y
      for (let i = 0; i < n; i++) {
        const j = Math.floor(luck(i * 3 + y * 7 + 2) * BACKS.length)
        const [t, w, d] = [0.016 + luck(i + x * 9) * 0.024, 0.25 - i * 0.012, 0.17 - luck(i * 7 + x) * 0.03]
        lying.push(binding(j, t, w, d, 0.94).translate(0, -w / 2, d / 2).rotateZ(Math.PI / 2).rotateY((luck(i * 5 + x) - 0.5) * 0.36).translate(x, up + t / 2, SZ + 0.0))
        up += t + 0.0006
      }
      return up
    }
    pile(-2.53, rows[0], 5)
    pile(half - 0.21, rows[1], 3)
    const seat = pile(sx1 - 0.16, rows[1], 4)
    const heap = k.solid(drawn(mergeGeometries(lying)), '#ffffff', [0, 0, 0], { of: 'enamel', own: true })
    heap.material = bookSkin
    k.prop('potted_plant_04', sx0 + 0.18, rows[2], SZ, { size: 0.95, turn: 0.6 })
    k.prop('rubber_duck_toy', sx1 - 0.16, seat, SZ + 0.01, { size: 0.42, turn: 0.5 })
    k.prop('food_apple_01', sx1 - 0.13, rows[0], SZ, { size: 1, turn: 1 })
    k.prop('lambis_shell', half + 0.14, rows[2], SZ, { size: 1.6, turn: 0.6 })

    wear(k, marked)

    // ---- the book in the hands. It opens as a Hebrew book does, from the right
    const [pw, ph, thick] = [0.19, 0.262, 0.03]
    const book = new THREE.Group()
    book.visible = false
    const [L, R] = [new THREE.Group(), new THREE.Group()]
    const lay = new Kit()
    const cover = lay.solid(new THREE.BoxGeometry(), C.red, [0, 0, 0], { of: 'enamel', own: true }).material as THREE.MeshPhysicalMaterial
    Object.assign(cover, { roughness: 0.78, clearcoat: 0 })
    const blank = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 4, height: 4 }))
    // the front has its name and its picture
    const jacketC = document.createElement('canvas')
    ;[jacketC.width, jacketC.height] = [512, 706]
    const jacketT = new THREE.CanvasTexture(jacketC)
    jacketT.colorSpace = THREE.SRGBColorSpace
    jacketT.anisotropy = 8
    const outside = new THREE.MeshStandardMaterial({ map: jacketT, roughness: 0.7 })
    const white = new THREE.MeshStandardMaterial({ color: '#EFE8D6', roughness: 0.95 })
    const part = (g: THREE.BufferGeometry, m: THREE.Material, on: THREE.Object3D) => {
      const o = new THREE.Mesh(g, m)
      on.add(o)
      return o
    }
    // boards are 3 mm, a little larger than the paper; they lie behind the pages
    for (const [on, s] of [[L, -1], [R, 1]] as const) {
      part(new RoundedBoxGeometry(pw + 0.006, ph + 0.008, 0.003, 1, 0.0012).translate(s * (pw / 2 + 0.003), 0, -0.0015), cover, on)
      if (s > 0) part(new THREE.PlaneGeometry(pw + 0.004, ph + 0.006).rotateY(Math.PI).translate(pw / 2 + 0.003, 0, -0.0034), outside, on)
    }
    const stacks = [L, R].map((on, i) => part(new THREE.BoxGeometry(pw, ph, 1).translate((i ? 1 : -1) * (pw / 2), 0, 0.5), white, on))
    const spine = new THREE.Group()
    part(new THREE.CylinderGeometry(thick / 2 + 0.003, thick / 2 + 0.003, ph + 0.008, 14, 1, true, 0, Math.PI).scale(0.45, 1, 1), cover, spine)
    cover.side = THREE.DoubleSide
    // every book has its own pages. One of them holds the drawings of the city that answers
    const art = new Map<number, THREE.CanvasTexture>()
    const DRAWN = ['1', '2', '4', '5', '7', '8', '9', '10', '11', '12', 'a7-iso', 'a8-iso', 'a9g-iso', 'a14b-iso', '3', '6']
    const page = (i: number) => {
      let t = art.get(i)
      if (t) return t
      const b = books[out]
      const { subject } = BACKS[b.n]
      const c = document.createElement('canvas')
      // as wide and as high as this book is, so nothing on it is stretched
      ;[c.width, c.height] = [Math.round(720 * Math.min(1, b.d / b.h)), 720]
      const g = c.getContext('2d', FLAT)!
      printed(g, c.width, c.height, subject, i)
      t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      art.set(i, t)
      if (subject === OURS) {
        const img = new Image()
        img.onload = () => {
          const f = Math.min((c.width * 0.86) / img.width, (c.height * 0.8) / img.height)
          g.drawImage(img, (c.width - img.width * f) / 2, (c.height - img.height * f) / 2, img.width * f, img.height * f)
          t!.needsUpdate = true
        }
        img.src = `${import.meta.env.BASE_URL}catalog/${DRAWN[i % DRAWN.length]}.svg`
      }
      return t
    }
    // paper lets some of the day through: its colours do not go grey in the shade
    const sheet = () => new THREE.MeshStandardMaterial({ color: '#ffffff', map: blank, roughness: 0.92, emissive: '#ffffff', emissiveMap: blank, emissiveIntensity: 0.18 })
    const [mL, mR, mF, mB] = [sheet(), sheet(), sheet(), sheet()]
    mB.side = THREE.BackSide
    // paper does not lie flat: it rises from the fold and comes down to the edge
  const faceOf = (s: number) => {
      const g = new THREE.PlaneGeometry(pw - 0.001, ph - 0.002, 16, 1).translate((s * pw) / 2, 0, 0)
      const p = g.getAttribute('position')
      for (let i = 0; i < p.count; i++) p.setZ(i, arch(Math.abs(p.getX(i)) / pw))
      g.computeVertexNormals()
      return g
    }
    const arch = (u: number) => 0.013 * Math.sin(Math.PI * Math.min(1, Math.sqrt(clamp(u)) * 0.98)) - 0.005 * (1 - clamp(u * 9))
    const faceL = part(faceOf(-1), mL, L)
    const faceR = part(faceOf(1), mR, R)
    // one leaf that bends as it turns; its two sides share their corners
    const BEND = 18
    const leafA = new THREE.PlaneGeometry(pw, ph - 0.002, BEND, 1)
    const leafB = leafA.clone()
    leafB.setAttribute('position', leafA.getAttribute('position'))
    leafB.setAttribute('normal', leafA.getAttribute('normal'))
    const uvB = leafB.getAttribute('uv')
    for (let i = 0; i < uvB.count; i++) uvB.setX(i, 1 - uvB.getX(i))
    const leaf = new THREE.Group()
    // facing her while it lies on the left is the back of the sheet's own turn
    const [sideA, sideB] = [part(leafA, mF, leaf), part(leafB, mB, leaf)]
    ;[sideA, sideB].forEach((m) => (m.frustumCulled = false))
    leaf.visible = false
    book.add(L, R, spine, leaf)
    k.add(book)
    const SPREADS = 7
    let spread = 1
    let out = -1
    let next = -1
    let want = 0
    /** 0 on the shelf, 1 drawn out of the row, 2 in the hands, 3 open */
    let way = 0
    const turn = { dir: 0, at: 0, to: 0, v: 0, held: false }
    const dress = () => {
      const d = turn.dir
      const [lp, rp] = [(s: number) => page(s * 2 + 1), (s: number) => page(s * 2)]
      // forward, the left page goes over to the right
      const s = d < 0 ? spread - 1 : spread
      if (!d) (mL.map = lp(s)), (mR.map = rp(s))
      else (mL.map = lp(s + 1)), (mR.map = rp(s)), (mF.map = rp(s + 1)), (mB.map = lp(s))
      for (const m of [mL, mR, mF, mB]) m.emissiveMap = m.map
    }
    const [pos, nor] = [leafA.getAttribute('position'), leafA.getAttribute('normal')]
    const curl = (a: number, lift: number) => {
      // a: 1 lying on the left, 0 on the right. The edge that is pulled goes first, the paper follows
      let [x, z] = [0, 0]
      const h = pw / BEND
      const base = a * Math.PI
      for (let i = 0; i <= BEND; i++) {
        const th = clamp(base + Math.sin(base) * lift * ((i / BEND) * 1.5 - 0.55), 0, Math.PI)
        if (i) (x += Math.cos(th) * h), (z += Math.sin(th) * h)
        for (const j of [i, i + BEND + 1]) {
          pos.setXYZ(j, x, j > BEND ? -(ph / 2 - 0.001) : ph / 2 - 0.001, z + 0.0012 + arch(i / BEND) * Math.abs(Math.cos(base)))
          nor.setXYZ(j, -Math.sin(th), 0, Math.cos(th))
        }
      }
      pos.needsUpdate = nor.needsUpdate = true
    }
    const [atShelf, atOut, atHand, qShelf, qHand, eyeQ, eyeP, look, shift] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    const size = new THREE.Vector3()
    const inHand = new THREE.Vector3(1, 1, 1)
    const faced = new THREE.Quaternion()
    const pull = (i: number) => {
      if (out >= 0) {
        if (i !== out) (next = i), (want = 0)
        else want = 3
        return
      }
      out = i
      want = 3
      way = 0
      spread = 1
      turn.dir = 0
      const b = books[i]
      const { subject, name, colour, band } = BACKS[b.n]
      cover.color.set(colour)
      // the pages of the last one go, those of this one are drawn as they are turned
      for (const t of art.values()) t.dispose()
      art.clear()
      const g = jacketC.getContext('2d', FLAT)!
      g.save()
      g.scale(1, 706 / ((512 * b.h) / b.d))
      jacket(g, 512, (512 * b.h) / b.d, subject, name, colour, band, b.n)
      g.restore()
      jacketT.needsUpdate = true
      // in the hands it keeps its own measure: a small one stays small, a wide one wide
      const [sx, sy] = [b.d / pw, b.h / ph]
      const near = Math.min(1.35, 1.12 / Math.max(sx, sy))
      inHand.set(sx * near, sy * near, Math.min(1.25, Math.max(0.4, b.t / (thick + 0.006))))
      dress()
      k.sound(i % 8)
    }
    const flip = (d: number) => {
      if (turn.dir || spread + d < 0 || spread + d >= SPREADS) return false
      turn.dir = d
      turn.at = d > 0 ? 1 : 0
      turn.to = turn.at
      turn.v = 0
      dress()
      return true
    }
    let was = 0
    k.ticks.push((t) => {
      const dt = Math.min(0.05, Math.max(0, t - was))
      was = t
      for (const [i, b] of books.entries()) {
        if (i === out) continue
        b.want = Math.max(0, b.want - dt * 0.45)
        const tip = b.tip + (Math.min(1, b.want * 2) - b.tip) * go(8, dt)
        if (Math.abs(tip - b.tip) > 0.0004) shove(b, (b.tip = tip))
      }
      if (!k.alone) (next = -1), (want = 0)
      if (out < 0) return void (next >= 0 && ((out = -1), pull(next), (next = -1)))
      const b = books[out]
      // out of the row with a little rub, then quicker, then it slows into the hands
      const speed = way < 1 ? 2.3 : way < 2 ? 1.35 : 1.7
      way = want > way ? Math.min(want, way + dt * speed) : Math.max(want, way - dt * speed * 1.15)
      if (way > 0 && b.tip !== -1) shove(b, 0, true), (b.tip = -1)
      book.visible = true
      if (way <= 0 && want === 0) {
        shove(b, (b.tip = 0))
        book.visible = false
        out = -1
        k.sound(1)
        return
      }
      const [slide, fly, open] = [soft(way), soft(way - 1), soft(way - 2)]
      size.set(b.d / pw, b.h / (ph + 0.008), b.t / (thick + 0.006))
      atShelf.set(b.x + (b.face ? b.d / 2 : 0), b.y + b.h / 2, front - luck(out * 19) * 0.022)
      atOut.copy(atShelf)
      atOut.z += slide * 0.21
      if (l.cam) {
        // where hands hold a book: before the eyes, clear of the words beside the picture
        const tan = Math.tan((l.cam.fov * Math.PI) / 360)
        const seen = l.tall ? 1 : Math.max(0.55, 1 - (l.wide > 1000 ? 420 / l.wide : 0))
        const far = Math.max(0.42, (pw * 2.9) / (2 * tan * l.cam.aspect * seen), (ph * 1.32) / (2 * tan * (l.tall ? 0.5 : 1)))
        l.cam.getWorldQuaternion(eyeQ)
        l.cam.getWorldPosition(eyeP)
        // the picture itself already stands aside for the card
        shift.set((1 - open) * (pw / 2) * inHand.x, l.tall ? tan * far * 0.3 : -0.012, -far).applyQuaternion(eyeQ).add(eyeP)
        atHand.copy(k.group.worldToLocal(shift))
        k.group.getWorldQuaternion(qHand).invert()
        qHand.multiply(eyeQ)
        look.set(1, 0, 0)
        qHand.multiply(eyeQ.setFromAxisAngle(look, -0.16 + Math.sin(t * 0.9) * 0.008))
      }
      book.position.lerpVectors(atOut, atHand, fly)
      book.position.y += Math.sin(fly * Math.PI) * 0.05
      book.quaternion.slerpQuaternions(b.face ? faced : qShelf, qHand, fly)
      book.scale.lerpVectors(size, inHand, fly)
      // the pages are shared between the two sides, as many as have been read
      const read = clamp((spread + (turn.dir ? (turn.dir > 0 ? 1 - turn.at : -turn.at) : 0)) / SPREADS, 0.06, 0.94)
      const [tl, tr] = [thick * (1 - read * open), thick * (0.02 + (read - 0.02) * open)]
      stacks[0].scale.z = Math.max(0.001, tl)
      stacks[1].scale.z = Math.max(0.001, tr)
      faceL.position.z = tl + 0.0006
      faceR.position.z = tr + 0.0006
      // shut, the paper is pressed flat under its board
      faceL.scale.z = faceR.scale.z = Math.max(0.01, open)
      // the front board swings over from the left on its hinge
      const swing = (1 - open) * Math.PI
      R.rotation.y = -swing
      R.position.set(0, 0, (1 - open) * (thick + 0.0045))
      spine.rotation.y = open * 0.5 * Math.PI
      spine.position.set(0, 0, (1 - open) * (thick / 2) - open * 0.004)
      spine.scale.set(1 - open * 0.75, 1, 1)
      leaf.visible = turn.dir !== 0
      if (turn.dir) {
        if (!turn.held) {
          turn.v += ((turn.to - turn.at) * 42 - turn.v * 9.5) * dt
          turn.at += turn.v * dt
        } else turn.at += (turn.to - turn.at) * go(18, dt)
        turn.at = clamp(turn.at)
        curl(turn.at, (turn.dir > 0 ? -1 : 1) * 1.15)
        leaf.position.z = tl * turn.at + tr * (1 - turn.at)
        if (!turn.held && Math.abs(turn.at - turn.to) < 0.004) {
          const done = turn.dir > 0 ? turn.to === 0 : turn.to === 1
          if (done) (spread += turn.dir), k.sound(3)
          turn.dir = 0
          leaf.visible = false
          dress()
        }
      }
    })
    // ---- a finger on a page takes it over; a finger on a back takes the book
    const grabbed = new THREE.Vector3()
    const local = new THREE.Vector3()
    let far = 0
    let begun = 0
    k.hold(book, {
      plane: 'wall',
      start: (p) => {
        grabbed.copy(p)
        far = 0
        book.updateMatrix()
        begun = local.copy(p).applyMatrix4(shiftM.copy(book.matrix).invert()).x < 0 ? 1 : -1
        turn.held = way > 2.9 && flip(begun)
      },
      move: (p) => {
        far = (p.x - grabbed.x) / (pw * 1.5)
        if (turn.held) turn.to = turn.dir > 0 ? clamp(1 - Math.max(0, far)) : clamp(Math.max(0, -far))
      },
      end: () => {
        if (!turn.held) return
        turn.held = false
        // a tap turns it whole; a page let go early falls back
        const gone = Math.abs(far) < 0.04 || Math.abs(far) > 0.33
        turn.to = turn.dir > 0 ? (gone ? 0 : 1) : gone ? 1 : 0
      },
    })
    const shiftM = new THREE.Matrix4()
    k.hold(line, {
      plane: 'wall',
      start: (p) => {
        const i = bookAt(p)
        if (i >= 0) pull(i)
      },
    })
    k.onTouch.push((p) => {
      const near = bookAt(p)
      if (!k.alone) return void (near >= 0 && ((books[near].want = 1), k.sound(near % 8)))
      if (out >= 0) {
        book.updateMatrix()
        local.copy(p).applyMatrix4(shiftM.copy(book.matrix).invert())
        const onIt = Math.abs(local.x) < pw + 0.02 && Math.abs(local.y) < ph / 2 + 0.03 && local.z > -0.06
        // the tap that took it is not the tap that puts it back
        if (!onIt && way > 0.8) want = 0
        return
      }
      if (!eyes.tap(p) && near >= 0 && p.z < SZ + SD / 2 + 0.04) pull(near)
    })
    // a tap beside the book, wherever it is, puts it back
    k.onAway.push(() => out >= 0 && way > 0.8 && want > 0 && ((want = 0), true))
    k.hot.push([-1.9, 1.24, front + 0.03], [wins[0].x, 1.05, FZ + 0.12])

    // the book a child reads on the bench
    const mine = new Kit()
    for (const e of [-1, 1]) {
      mine.box(0.16, 0.004, 0.22, '#5E8C76', e * 0.081, 0, 0, { of: 'enamel' }).rotation.z = e * 0.18
      mine.box(0.15, 0.012, 0.21, '#F6F0DF', e * 0.077, 0.004, 0, { of: 'paper' }).rotation.z = e * 0.18
    }
    bare(mine.group)
    k.add(mine.group)
    k.play(15, [{ t: 0, x: -2.6, z: 1 }, { t: 1.2, x: -1.95, z: 0.8 }, { t: 1.6, x: -1.95, z: 0.1, y: 0.16, turn: Math.PI, do: 'high' }, { t: 2.4, x: -1.95, z: 0.1, y: 0.16, turn: Math.PI, do: 'high', hit: [-1.9, 1.2, front] }, { t: 3.4, x: -1.95, z: 0.1, y: 0.16, turn: 0 }, { t: 4.4, x: -1.3, z: -0.18, y: 0.0, turn: 0, do: 'sit' }, { t: 12.5, x: -1.3, z: -0.18, turn: 0, do: 'sit' }, { t: 13, x: -1.3, z: 0.6, turn: 0 }])
    k.onFilm.push((t) => {
      const f = t % 15
      mine.group.visible = !k.alone && f > 3.2 && f < 12.4
      mine.group.position.set(f < 4.4 ? -1.95 : -1.3, f < 4.4 ? 0.95 : 0.72, f < 4.4 ? 0.42 : 0.18)
    })
    k.play(9, [{ t: 0, x: 0.72, z: 0.7, turn: Math.PI }, { t: 1, x: 0.72, z: -0.25, turn: Math.PI }, { t: 6, x: 0.72, z: -0.25, turn: Math.PI }, { t: 7, x: 0.72, z: 0.7, turn: 0, do: 'wave' }], { kind: 1 })
  },

  // The peeping shelf: windows at two heights onto the site itself, and before them a board on a rail that slides aside.
  7(k) {
    k.view = { eye: [-0.5, 1.36, 1.6], aim: [-0.4, 0.98, -0.6] }
    const l = lens(k)
    const FZ = -0.62
    const wins: Win[] = [{ x: -1.65, y: 1.05, w: 0.4, h: 0.3 }, { x: -0.72, y: 1.05, w: 0.4, h: 0.3 }, { x: 0.22, y: 1.05, w: 0.4, h: 0.3 }, { x: 0.95, y: 1.5, w: 0.4, h: 0.3 }, { x: 1.72, y: 1.05, w: 0.4, h: 0.3 }]
    k.box(5.3, 0.018, 1.75, '#A9CDB3', 0, 0, 0.15, { of: 'rubber', round: 0.006 })
    sheets(k, 5, 2.08, 0, FZ, wins.map(hole))
    let yard!: Site
    // what is behind the fence is the place's, not the item's
    k.setting('gone', () => { yard = site(k, -2.4, 2.4, { digger: -0.72, crane: -1.5, frame: 0.98 }) })
    const Z = FZ + 0.012
    // a dado of pale enamel carries the windows, between two rails
    wins.forEach((v, i) => window8(k, v, Z, i === 3 ? '#E6C250' : '#F1ECE1'))
    // ---- the roof: green sheet with standing seams, on bent brackets
    const roof: THREE.BufferGeometry[] = [slab(5.3, 0.022, 0.86, 0, 2.17, -0.42, '#A9CDB3', 0.006), slab(5.3, 0.085, 0.014, 0, 2.105, 0.006, '#9CC2A7', 0.004)]
    for (let i = 0; i <= 11; i++) roof.push(slab(0.014, 0.026, 0.84, -2.6 + i * 0.4727, 2.19, -0.42, '#9CC2A7', 0.004))
    for (const x of [-2.2, -0.73, 0.73, 2.2]) roof.push(bar([x, 1.86, FZ + 0.03], [x, 2.14, -0.12], 0.012, '#8FB79B'), slab(0.03, 0.022, 0.62, x, 2.148, -0.32, '#8FB79B', 0.004), slab(0.05, 0.16, 0.012, x, 1.78, FZ + 0.018, '#8FB79B', 0.004))
    many(k, roof, 'enamel')
    // ---- the shelf to lean on, worn oak on steel brackets
    many(k, [slab(4.7, 0.032, 0.17, 0, 0.77, FZ + 0.13, '#DDBE8E', 0.012)], 'wood')
    many(k, [-2, -1.18, -0.25, 0.6, 1.35, 2.1].flatMap((x) => [slab(0.03, 0.006, 0.15, x, 0.763, FZ + 0.11, '#7C8385', 0.002), slab(0.03, 0.13, 0.006, x, 0.64, FZ + 0.02, '#7C8385', 0.002), bar([x, 0.66, FZ + 0.024], [x, 0.763, FZ + 0.15], 0.006, '#7C8385')]), 'steel')
    k.prop('binoculars', -0.27, 0.803, FZ + 0.13, { turn: 0.5 })
    k.prop('potted_plant_04', 2.17, 0.803, FZ + 0.13, { size: 0.7 })
    ribbed(k, 0.7, 0.34, wins[3].x, -0.2)

    // ---- what the years did to it
    const Q = FZ + 0.012
    wear(k, [
      ...row('rain', [-2.5, 1.93, Q], 5, 0.3), ...row('rain', [-2.35, 0.6, Q], 4.7, 0.34, { k: 0.8 }), ...row('soil', [-2.5, 0.2, Q], 5, 0.36, { k: 0.9 }),
      ...wins.flatMap((v, i): Worn[] => [{ m: 'rain', at: [v.x, v.y - v.h / 2 - 0.12, Q], w: 0.44, h: 0.16, k: 0.9 }, { m: 'hands', at: [v.x + 0.02, v.y - v.h / 2 - 0.018, Z + 0.034], w: 0.44, h: 0.034, k: 1.2 }, { m: 'rust', at: [v.x + 0.217, v.y - v.h / 2 - 0.06, Q], w: 0.05, h: 0.16, k: 0.5 + luck(i) * 0.5 }]),
      ...row('edge', [-2.65, 2.127, 0.013], 5.3, 0.044, { step: 0.4 }), ...row('hands', [-2.6, 2.09, FZ + 0.25], 5.2, 0.5, { on: 'under', k: 0.8 }),
      // the edge of the shelf is dark and smooth where they lean on it
      ...row('scratch', [-2.35, 0.802, FZ + 0.13], 4.7, 0.16, { on: 'top', k: 0.9 }), ...row('hands', [-2.35, 0.802, FZ + 0.18], 4.7, 0.08, { on: 'top' }), { m: 'ring', at: [0.5, 0.802, FZ + 0.13], w: 0.17, h: 0.15, on: 'top', k: 1 }, { m: 'ring', at: [1.32, 0.802, FZ + 0.12], w: 0.15, h: 0.14, on: 'top', k: 1 },
      ...[-2, -1.18, -0.25, 0.6, 1.35, 2.1].map((x): Worn => ({ m: 'rust', at: [x, 0.56, Q], w: 0.07, h: 0.24, k: 0.6 })),
      // the soft floor: earth that came in on shoes, paler where most of them stand
      ...row('dust', [-2.65, 0.018, 0.5], 5.3, 0.95, { on: 'top', step: 0.8, k: 1.2 }), ...row('soil', [-2.65, 0.018, 0.9], 5.3, 0.25, { on: 'top', k: 0.6 }), ...row('corner', [-2.5, 0.018, FZ + 0.1], 5, 0.2, { on: 'top', step: 1, spin: 2 }), ...wins.map((v): Worn => ({ m: 'rub', at: [v.x, 0.018, -0.1], w: 0.8, h: 0.5, on: 'top' })),
    ])

    // ---- the board on its rail
    const [RY, BW, BH] = [1.283, 0.56, 0.41]
    const [lo, hi] = [-2.05, 2.05]
    many(k, [bar([lo - 0.33, RY, Z + 0.075], [hi + 0.33, RY, Z + 0.075], 0.0125, '#6B7274', 16), slab(hi - lo + 0.66, 0.014, 0.018, 0, 0.822, Z + 0.062, '#8F9597', 0.003), ...[-2.3, -1.18, -0.25, 0.6, 1.3, 2.3].flatMap((x) => [bar([x, RY, Z + 0.004], [x, RY, Z + 0.075], 0.007, '#8F9597', 10), dye(new THREE.CylinderGeometry(0.02, 0.02, 0.006, 16).rotateX(Math.PI / 2).translate(x, RY, Z + 0.004), '#8F9597')]), ...[-1, 1].map((s) => dye(new THREE.CylinderGeometry(0.019, 0.019, 0.03, 16).rotateZ(Math.PI / 2).translate(s * (hi + 0.31), RY, Z + 0.075), '#3E3B38'))], 'steel')
    const board = new THREE.Group()
    const bk = new Kit()
    many(bk, [slab(BW, BH, 0.004, 0, -BH / 2, 0, '#C5666E', 0.002), dye(frame(BW - 0.02, BH - 0.02, 0.012, 0.014, 0.014, 0.003).translate(0, 0, -0.004), '#CF747C')], 'enamel')
    many(bk, [-1, 1].flatMap((s) => [slab(0.034, 0.075, 0.005, s * 0.19, BH / 2 - 0.028, 0.008, '#8F9597', 0.002), bolt(s * 0.19, BH / 2 - 0.012, 0.0115, 0.006), dye(new THREE.CapsuleGeometry(0.007, 0.07, 4, 10).translate(s * 0.245, -0.01, 0.026), '#B9BDBD'), ...[-1, 1].map((e) => bar([s * 0.245, -0.01 + e * 0.036, 0.006], [s * 0.245, -0.01 + e * 0.036, 0.026], 0.005, '#B9BDBD', 8))]), 'steel')
    const wheels = [-1, 1].map((s) => {
      const w = many(bk, [dye(new THREE.CylinderGeometry(0.0165, 0.0165, 0.012, 20).rotateX(Math.PI / 2), '#4B4844'), bolt(0, 0, 0.007, 0.0055, '#C7CBCC'), ...[0, 1, 2].map((i) => slab(0.004, 0.012, 0.0135, 0, 0.002, 0, '#9A9DA0', 0).rotateZ((i * Math.PI * 2) / 3))], 'steel', [s * 0.19, RY + 0.024 - 1.05, 0.009])
      return w
    })
    // what is printed in the enamel: the week's work, with the title of the designers' own sheet
    const art = document.createElement('canvas')
    ;[art.width, art.height] = [1024, 740]
    const print = new THREE.CanvasTexture(art)
    print.colorSpace = THREE.SRGBColorSpace
    print.anisotropy = 8
    const draw = () => {
      const g = art.getContext('2d', FLAT)!
      const line = (w: number, ...p: number[]) => {
        g.lineWidth = w
        g.beginPath()
        for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1])
        g.stroke()
      }
      g.fillStyle = '#FBF7EC'
      g.fillRect(0, 0, 1024, 740)
      g.lineCap = g.lineJoin = 'round'
      g.fillStyle = '#4A4541'
      g.font = '700 104px Heebo, Assistant, Rubik, Arial, sans-serif'
      g.textAlign = 'center'
      g.direction = 'rtl'
      g.fillText('השבוע בונים', 512, 132)
      // the pit, the columns, the crane
      g.fillStyle = '#E7E1D7'
      g.fillRect(60, 600, 904, 80)
      g.strokeStyle = g.fillStyle = '#5B5752'
      line(7, 60, 600, 964, 600)
      g.fillStyle = '#F7DB6E'
      for (let f = 0; f < 3; f++) {
        g.fillStyle = '#BFDCC6'
        g.fillRect(560, 508 - f * 92, 330, 20)
        g.strokeRect(560, 508 - f * 92, 330, 20)
        for (let c = 0; c < 4; c++) line(13, 584 + c * 94, 600 - f * 92, 584 + c * 94, 530 - f * 92)
      }
      for (let c = 0; c < 4; c++) for (const d of [-8, 8]) line(4, 584 + c * 94 + d, 322, 584 + c * 94 + d, 284)
      g.strokeStyle = '#D9A92C'
      line(12, 250, 600, 250, 210)
      line(12, 290, 600, 290, 210)
      for (let i = 0; i < 9; i++) line(5, i % 2 ? 250 : 290, 600 - i * 43, i % 2 ? 290 : 250, 557 - i * 43)
      line(13, 130, 212, 520, 212)
      line(6, 270, 180, 520, 212)
      line(6, 270, 180, 130, 212)
      g.strokeStyle = '#5B5752'
      line(4, 460, 212, 460, 360)
      g.fillStyle = '#E0858B'
      g.fillRect(418, 362, 84, 40)
      g.strokeRect(418, 362, 84, 40)
      print.needsUpdate = true
    }
    draw()
    void document.fonts?.ready.then(draw)
    const face = bk.solid(new THREE.PlaneGeometry(BW - 0.034, BH - 0.034), '#ffffff', [0, 0, 0.0052], { of: 'enamel', own: true })
    // the picture lies once on its plate, not in metres
    const fuv = face.geometry.getAttribute('uv')
    ;[[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([u, v], i) => fuv.setXY(i, u, v))
    Object.assign(own(face), { map: print, normalMap: null, emissiveIntensity: 0 })
    bare(bk.group)
    board.add(bk.group)
    board.position.set(wins[1].x, 1.05, Z + 0.066)
    k.add(board)
    const run = { x: wins[1].x, v: 0, to: 0, held: false, off: 0, sway: 0, sv: 0 }
    // ---- cubes to stand on: as heavy as a child can push
    const CS = 0.4
    const cubes = [-2.2, -1.55, -0.9, -0.12, 1.72].map((x, i) => {
      const g = new THREE.Group()
      const ck = new Kit()
      const tint = ['#F1BE48', '#ECB941', '#F3C351', '#EEBB45', '#F2C04C'][i]
      many(ck, [slab(CS, CS - 0.05, CS, 0, 0.012, 0, tint, 0.018), slab(CS, 0.03, CS, 0, CS - 0.036, 0, '#F7C95A', 0.01), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => dye(new THREE.CylinderGeometry(0.02, 0.022, 0.014, 14).translate(a * 0.15, 0.007, b * 0.15), '#3E3B38'))), dye(new THREE.CapsuleGeometry(0.017, 0.075, 4, 12).rotateZ(Math.PI / 2).scale(1, 1, 0.15).translate(0, 0.27, CS / 2), '#4B4029'), ...[1, 2, 3].map((j) => slab(CS - 0.05, 0.002, 0.012, 0, CS - 0.0065, -0.2 + j * 0.1, '#B89A3C', 0))], 'enamel')
      bare(ck.group).traverse((o) => (o.receiveShadow = true))
      // boxes that are pushed about lose their corners first
      wear(ck, [...row('edge', [-CS / 2, 0.036, CS / 2], CS, 0.05, { step: CS / 2 }), { m: 'scratch', at: [0, CS * 0.4, CS / 2], w: CS * 0.8, h: CS * 0.6, k: 0.8 }, { m: 'scratch', at: [0, CS - 0.006, 0], w: CS * 0.9, h: CS * 0.9, on: 'top', k: 0.9 }, { m: 'dust', at: [0, CS - 0.006, 0], w: CS, h: CS, on: 'top' }, { m: 'scratch', at: [CS / 2, CS * 0.4, 0], w: CS * 0.8, h: CS * 0.6, on: 'right', k: 0.8 }, { m: 'scratch', at: [-CS / 2, CS * 0.4, 0], w: CS * 0.8, h: CS * 0.6, on: 'left', k: 0.8 }, { m: 'soil', at: [0, 0.07, CS / 2], w: CS * 0.96, h: 0.11, k: 0.8 }])
      // a soft shade under it that goes with it
      const under = new THREE.Mesh(new THREE.PlaneGeometry(CS + 0.09, CS + 0.09).rotateX(-Math.PI / 2).translate(0, 0.002, 0), new THREE.MeshBasicMaterial({ color: '#2F3A33', transparent: true, opacity: 0.22, depthWrite: false }))
      under.raycast = () => {}
      g.add(ck.group, under)
      g.position.set(x, 0.018, -0.12 + (luck(i) - 0.5) * 0.05)
      g.rotation.y = (luck(i + 3) - 0.5) * 0.12
      return { g: k.add(g), x, z: g.position.z, vx: 0, vz: 0, tilt: 0 }
    })
    let took: (typeof cubes)[number] | null = null
    const reach = new THREE.Vector3()
    const by = new THREE.Vector3()

    const covered = (i: number) => wins[i].y < 1.3 && Math.abs(run.x - wins[i].x) < BW / 2 + 0.06
    const eyes = peeps(k, l, wins, Z, yard, covered)
    let was = 0
    k.ticks.push((t) => {
      const dt = Math.min(0.04, Math.max(0, t - was))
      was = t
      const v0 = run.v
      if (run.held) run.v = clamp((run.to - run.x) * 16, -7, 7)
      else run.v *= Math.exp(-dt * 1.5) * (Math.abs(run.v) < 0.02 ? 0 : 1)
      run.x += run.v * dt
      // rubber at both ends
      if (run.x < lo || run.x > hi) {
        run.x = clamp(run.x, lo, hi)
        if (Math.abs(run.v) > 0.25) k.sound(0, 'drum')
        run.v *= run.held ? 0 : -0.38
      }
      // it hangs, and what hangs swings a little behind
      run.sv += (-(run.v - v0) * 1.1 - run.sway * 160 * dt - run.sv * 6 * dt)
      run.sway = clamp(run.sway + run.sv * dt, -0.05, 0.05)
      board.position.x = run.x
      board.rotation.z = run.sway
      for (const w of wheels) w.rotation.z = -run.x / 0.0165
      // cubes rub to a stop, and push whoever is in their way
      for (const c of cubes) {
        if (c === took) (c.vx = clamp((reach.x + by.x - c.x) * 9, -3, 3)), (c.vz = clamp((reach.z + by.z - c.z) * 9, -3, 3))
        else {
          const v = Math.hypot(c.vx, c.vz)
          const f = v > 0 ? Math.max(0, v - 5.5 * dt) / v : 0
          c.vx *= f
          c.vz *= f
        }
        c.x = clamp(c.x + c.vx * dt, -2.4, 2.4)
        c.z = clamp(c.z + c.vz * dt, -0.21, 0.78)
      }
      for (const a of cubes) for (const b of cubes) {
        if (a === b || b === took) continue
        const [dx, dz] = [b.x - a.x, b.z - a.z]
        const [ox, oz] = [CS + 0.012 - Math.abs(dx), CS + 0.012 - Math.abs(dz)]
        if (ox <= 0 || oz <= 0) continue
        if (ox < oz) (b.x += Math.sign(dx || 1) * ox), (b.vx = a.vx * 0.7)
        else (b.z += Math.sign(dz || 1) * oz), (b.vz = a.vz * 0.7)
        b.x = clamp(b.x, -2.4, 2.4)
        b.z = clamp(b.z, -0.21, 0.78)
      }
      // the step stays where it is bolted
      for (const c of cubes) if (Math.abs(c.x - wins[3].x) < 0.56 && c.z < 0.2) (Math.abs(c.x - wins[3].x) > 0.45 ? (c.x = wins[3].x + Math.sign(c.x - wins[3].x) * 0.56) : (c.z = 0.2))
      for (const c of cubes) {
        c.g.position.set(c.x, 0.018, c.z)
        c.tilt += (clamp(-c.vx * 0.025, -0.04, 0.04) - c.tilt) * go(14, dt)
        c.g.rotation.z = c.tilt
      }
    })
    k.hold(board, {
      plane: 'wall',
      start: (p) => ((run.held = true), (run.off = run.x - p.x), (run.to = run.x)),
      move: (p) => (run.to = clamp(p.x + run.off, lo - 0.05, hi + 0.05)),
      end: () => (run.held = false),
    })
    k.hold(cubes.map((c) => c.g), {
      plane: 'floor',
      start: (p, m) => {
        took = cubes.find((c) => c.g.getObjectById(m.id)) ?? null
        reach.copy(p)
        if (took) by.set(took.x - p.x, 0, took.z - p.z)
      },
      move: (p) => void reach.copy(p),
      end: () => (took = null),
    })
    k.onTouch.push((p) => {
      if (!k.alone) return
      if (eyes.tap(p)) return
      // a tap on the board sends it rolling
      if (Math.abs(p.x - run.x) < BW / 2 && Math.abs(p.y - 1.05) < BH / 2 && p.z > Z) (run.v = run.x > 0.5 ? -2.2 : 2.2), k.sound(2)
    })
    k.hot.push([wins[1].x, 1.05, Z + 0.12], [wins[0].x, 1.05, Z + 0.06])
    k.play(13, [{ t: 0, x: -2.5, z: 1 }, { t: 1, x: -1.85, z: 0.42 }, { t: 1.6, x: -1.65, z: 0.36, turn: Math.PI }, { t: 5, x: -1.65, z: 0.36, turn: Math.PI }, { t: 5.4, x: -0.5, z: 0.5 }, { t: 6.4, x: 0.3, z: 0.3, turn: Math.PI }, { t: 11, x: 0.3, z: 0.3, turn: Math.PI }, { t: 11.8, x: 0.5, z: 1, turn: 0 }])
    k.adult(0.95, 0.12, Math.PI)
  },

  // A safe way along the site: a yellow floor, a rail with lamps, a roof on scaffold tubes. The bars of the rail hang free, so
  // a hand that runs along them sets them swinging, and the lamps beside it light up and slowly go out.
  104(k) {
    k.view = { eye: [-0.7, 1.46, 2.5], aim: [-0.4, 0.88, 0.2] }
    const l = lens(k)
    const [FZ, RZ, LONG, FL] = [-0.68, 0.62, 7.2, 0.05]
    const wins: Win[] = [-2.35, 0.05, 2.35].map((x) => ({ x, y: 1.12, w: 0.36, h: 0.36 }))
    // ---- the floor: cast in bays, coated yellow, its edge turned down to the street
    const bays: THREE.BufferGeometry[] = []
    for (let i = 0; i < 6; i++) bays.push(slab(LONG / 6 - 0.006, FL, 1.5, -LONG / 2 + (i + 0.5) * (LONG / 6), 0, 0.02, ['#F6C550', '#F2C04A', '#F8C957'][i % 3], 0.012))
    // road coating: matt, with a little sand in it
    Object.assign(own(many(k, bays, 'enamel')), { roughness: 0.85, clearcoat: 0, normalScale: new THREE.Vector2(0.5, 0.5) })
    const marks: THREE.BufferGeometry[] = []
    for (let i = 0; i < 12; i++) marks.push(dye(new THREE.BoxGeometry(0.06, 0.003, 0.62).rotateY(0.5).translate(-3.3 + i * 0.6, FL + 0.0016, 0.02), '#F2EEE2'))
    many(k, marks, 'concrete').castShadow = false
    k.box(LONG, 0.03, 0.02, '#8F9597', 0, FL - 0.02, 0.775, { of: 'steel' })
    sheets(k, LONG, 2.15, 0, FZ, wins.map(hole), '#C4C8C6')
    let yard!: Site
    // what is behind the fence is the place's, not the item's
    k.setting('gone', () => { yard = site(k, -3, 3, { digger: 0.05, crane: -1.95, frame: 2.35 }) })

    // ---- round windows with a lid of green enamel that hangs from one bolt
    const lids = wins.map((v, i) => {
      const ring = new THREE.Shape().absarc(0, 0, 0.225, 0, Math.PI * 2, false)
      ring.holes.push(new THREE.Path().absarc(0, 0, 0.165, 0, Math.PI * 2, true))
      const back = bend(new THREE.Shape(), 0.52, 0.52, 0.03)
      back.holes.push(new THREE.Path().absarc(0, 0, 0.17, 0, Math.PI * 2, true))
      many(k, [dye(new THREE.ExtrudeGeometry(back, { depth: 0.002, bevelEnabled: false, curveSegments: 40 }).translate(v.x, v.y, FZ + 0.0125), '#9BA2A4'), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => bolt(v.x + a * 0.235, v.y + b * 0.235, FZ + 0.0165, 0.006)))], 'steel')
      many(k, [dye(new THREE.ExtrudeGeometry(ring, { depth: 0.02, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 40 }).translate(v.x, v.y, FZ + 0.014), '#9FC6AB'), dye(new THREE.CylinderGeometry(0.168, 0.168, 0.12, 40, 1, true).rotateX(Math.PI / 2).translate(v.x, v.y, FZ - 0.03), '#6E7476')], 'enamel')
      many(k, Array.from({ length: 6 }, (_, j) => bolt(v.x + Math.cos((j + 0.5) * 1.0472) * 0.197, v.y + Math.sin((j + 0.5) * 1.0472) * 0.197, FZ + 0.04, 0.006)), 'steel')
      const pane = k.solid(new THREE.CylinderGeometry(0.168, 0.168, 0.008, 40).rotateX(Math.PI / 2), '#E4EEF0', [v.x, v.y, FZ + 0.02], { see: 0.1, of: 'glass' })
      pane.castShadow = false
      const g = new THREE.Group()
      const lk = new Kit()
      const plate = new THREE.Shape().absarc(0, -0.24, 0.205, 1.95, Math.PI * 2 + 1.19, false)
      plate.absarc(0, 0, 0.034, 0.5, Math.PI - 0.5, false)
      many(lk, [dye(new THREE.ExtrudeGeometry(plate, { depth: 0.004, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 36 }), ['#8DBB9B', '#93C0A0', '#89B797'][i]), dye(new THREE.TorusGeometry(0.03, 0.008, 10, 26).scale(1, 1, 0.8).translate(0, -0.375, 0.012), '#E6C250')], 'enamel')
      many(lk, [bolt(0, 0, 0.008, 0.012, '#C7CBCC')], 'steel')
      bare(lk.group)
      g.add(lk.group)
      g.position.set(v.x, v.y + 0.24, FZ + 0.046)
      k.add(g)
      return { g, a: 0, v: 0, open: 0 }
    })
    const eyes = peeps(k, l, wins, FZ + 0.02, yard, (i) => Math.abs(lids[i].a) < 1.1)

    // ---- the roof: tubes, couplers, boards, a yellow edge
    const tube = '#A9AFB0'
    const pipes: THREE.BufferGeometry[] = []
    const clips: THREE.BufferGeometry[] = []
    const PX = [-3.45, -1.15, 1.15, 3.45]
    for (const x of PX) {
      pipes.push(bar([x, 0.06, FZ + 0.075], [x, 2.78, FZ + 0.075], 0.024, tube, 16), bar([x + 0.05, 2.62, FZ - 0.05], [x + 0.05, 2.62, 0.74], 0.024, tube, 16), bar([x - 0.05, 1.92, FZ + 0.1], [x - 0.05, 2.6, 0.42], 0.024, tube, 16))
      clips.push(slab(0.13, 0.008, 0.13, x, FL, FZ + 0.085, '#7F8688', 0.002))
      for (const [cx, cy, cz] of [[x + 0.025, 2.62, FZ + 0.075], [x - 0.025, 1.95, FZ + 0.09], [x, 2.6, 0.4], [x + 0.05, 2.655, FZ + 0.03], [x + 0.05, 2.655, 0.68]]) clips.push(slab(0.066, 0.06, 0.062, cx, cy - 0.03, cz, '#767C7E', 0.012), bolt(cx + 0.012, cy, cz + 0.031, 0.0075, '#565B5D'))
    }
    for (const z of [FZ + 0.03, 0.68]) pipes.push(bar([-3.62, 2.668, z], [3.62, 2.668, z], 0.024, tube, 16))
    many(k, pipes, 'steel')
    many(k, clips, 'steel')
    const boards: THREE.BufferGeometry[] = []
    for (let r = 0; r < 6; r++) for (let i = 0; i < 3; i++) boards.push(slab(2.42, 0.036, 0.215, -2.42 + i * 2.425 + (luck(r + i * 7) - 0.5) * 0.02, 2.694 + (luck(r * 3 + i) - 0.5) * 0.004, FZ + 0.055 + r * 0.224, ['#D9BC8C', '#CFAF7C', '#E0C598'][(r + i * 2) % 3], 0.004))
    many(k, boards, 'wood')
    many(k, [slab(7.36, 0.17, 0.022, 0, 2.66, 0.72, '#E6C250', 0.005), slab(0.022, 0.17, 1.42, -3.67, 2.66, 0.01, '#E6C250', 0.005), slab(0.022, 0.17, 1.42, 3.67, 2.66, 0.01, '#E6C250', 0.005)], 'enamel')

    // ---- the rail
    const POSTS = Array.from({ length: 8 }, (_, i) => -3.43 + i * 0.98)
    const TOP = 0.9
    const metal: THREE.BufferGeometry[] = []
    const paint = '#E3BC45'
    for (const x of POSTS) {
      metal.push(dye(new THREE.CylinderGeometry(0.036, 0.036, TOP - 0.05, 24).translate(x, FL + (TOP - 0.05) / 2, RZ), paint), dye(new THREE.CylinderGeometry(0.06, 0.066, 0.014, 24).translate(x, FL + 0.007, RZ), paint), dye(new THREE.CylinderGeometry(0.041, 0.041, 0.02, 24).translate(x, TOP + 0.005, RZ), paint), dye(new THREE.SphereGeometry(0.042, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(x, TOP + 0.098, RZ), paint))
      for (let j = 0; j < 4; j++) metal.push(dye(new THREE.CylinderGeometry(0.0065, 0.0065, 0.01, 6).translate(x + Math.cos(j * 1.571 + 0.785) * 0.05, FL + 0.018, RZ + Math.sin(j * 1.571 + 0.785) * 0.05), '#9A9DA0'))
    }
    // the hand rail stands a little before the posts, on brackets
    const HZ = RZ + 0.075
    const HY = 0.8
    metal.push(bar([-3.56, HY, HZ], [3.56, HY, HZ], 0.019, paint, 20), bar([-3.43, 0.2, RZ], [3.43, 0.2, RZ], 0.012, paint, 12))
    for (const s of [-1, 1]) metal.push(dye(new THREE.SphereGeometry(0.0195, 16, 12).translate(s * 3.56, HY, HZ), paint))
    for (const x of POSTS) metal.push(bar([x, HY - 0.035, RZ], [x, HY - 0.012, HZ], 0.008, paint, 10))
    const rail = many(k, metal, 'enamel')
    // the lamps in their heads: smoked glass by day, warm when they are woken
    const lampOf = new THREE.CylinderGeometry(0.0345, 0.0345, 0.082, 24)
    const heads = POSTS.map((x) => {
      const m = k.solid(lampOf, '#CFC6AC', [x, TOP + 0.056, RZ], { of: 'enamel', own: true })
      own(m).emissive.set('#FFC64A')
      own(m).normalMap = null
      m.castShadow = false
      return m
    })
    const glow = document.createElement('canvas')
    glow.width = glow.height = 128
    {
      const g = glow.getContext('2d', FLAT)!
      const r = g.createRadialGradient(64, 64, 4, 64, 64, 64)
      ;[[0, 1], [0.25, 0.62], [0.55, 0.2], [1, 0]].forEach(([s, a]) => r.addColorStop(s, `rgba(255,255,255,${a})`))
      g.fillStyle = r
      g.fillRect(0, 0, 128, 128)
    }
    const light = new THREE.CanvasTexture(glow)
    // the light it throws: on the floor, and round the head itself
    const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1.25).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: light, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), 8)
    const halos = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.42, 0.42), pools.material, 8)
    const m4 = new THREE.Matrix4()
    POSTS.forEach((x, i) => (pools.setMatrixAt(i, m4.makeTranslation(x, FL + 0.006, RZ - 0.42)), halos.setMatrixAt(i, m4.makeTranslation(x, TOP + 0.056, RZ + 0.045))))
    for (const m of [pools, halos]) (m.raycast = () => {}), (m.frustumCulled = false), k.add(m)

    // ---- the bars: each hangs from the hand rail on its own ring
    const per = 7
    const gap = 0.98 / (per + 1)
    const hung = POSTS.slice(0, 7).flatMap((x) => Array.from({ length: per }, (_, i) => x + (i + 1) * gap))
    const H = hung.length
    const BL = 0.44
    const barOf = mergeGeometries([dye(new THREE.TorusGeometry(0.0245, 0.006, 8, 20).rotateY(Math.PI / 2), '#C7CBCC'), dye(new THREE.CapsuleGeometry(0.0105, BL - 0.09, 5, 12).translate(0, -BL / 2 - 0.0, 0), '#F1ECE0'), dye(new THREE.SphereGeometry(0.026, 16, 12).scale(1, 1.2, 1).translate(0, -BL + 0.02, 0), '#E3BC45')])
    const skin = new Kit().solid(barOf, '#ffffff', [0, 0, 0], { of: 'enamel', own: true }).material as THREE.MeshPhysicalMaterial
    Object.assign(skin, { vertexColors: true, emissiveIntensity: 0 })
    const bars = new THREE.InstancedMesh(barOf, skin, H)
    bars.frustumCulled = false
    k.add(bars)
    const hue = new THREE.Color()
    for (let i = 0; i < H; i++) bars.setColorAt(i, hue.set('#ffffff'))
    const [a, w] = [new Float32Array(H), new Float32Array(H)]
    const lamps = new Float32Array(8)
    const shown = new Float32Array(8)
    const [q, v, one, ez] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(1, 1, 1), new THREE.Vector3(0, 0, 1)]
    const lampColour = new THREE.Color('#FFB93C')
    let was = 0
    let moving = 1
    k.ticks.push((t) => {
      const dt = Math.min(0.04, Math.max(0, t - was))
      was = t
      if (moving > 0) {
        moving = 0
        for (let h = 0; h < 3; h++) {
          const d = dt / 3
          for (let i = 0; i < H; i++) {
            w[i] += (-Math.sin(a[i]) * 32 - w[i] * 0.75) * d
            a[i] = clamp(a[i] + w[i] * d, -1.15, 1.15)
          }
          // where they meet they knock, and hand the swing on
          const room = 0.155
          for (let i = 0; i < H - 1; i++) {
            if ((i + 1) % per === 0) continue
            const over = a[i] - a[i + 1] - room
            if (over <= 0) continue
            a[i] -= over / 2
            a[i + 1] += over / 2
            if (w[i] > w[i + 1]) {
              const m = (w[i] + w[i + 1]) / 2
              const r = (w[i] - w[i + 1]) * 0.42
              w[i] = m - r
              w[i + 1] = m + r
            }
          }
          // and against the posts
          for (let i = 0; i < H; i += per) if (a[i] < -0.2) (a[i] = -0.2), (w[i] = Math.abs(w[i]) * 0.5)
          for (let i = per - 1; i < H; i += per) if (a[i] > 0.2) (a[i] = 0.2), (w[i] = -Math.abs(w[i]) * 0.5)
        }
        for (let i = 0; i < H; i++) {
          if (Math.abs(a[i]) + Math.abs(w[i]) > 0.003) moving = 1
          bars.setMatrixAt(i, m4.compose(v.set(hung[i], HY, HZ), q.setFromAxisAngle(ez, a[i]), one))
        }
        bars.instanceMatrix.needsUpdate = true
      }
      for (let i = 0; i < 8; i++) {
        lamps[i] = Math.max(0, lamps[i] - dt / 5.5)
        shown[i] += (Math.min(1, lamps[i] * 1.6) - shown[i]) * go(lamps[i] * 1.6 > shown[i] ? 14 : 4, dt)
        own(heads[i]).emissiveIntensity = 0.02 + shown[i] * 2.6
        pools.setColorAt(i, hue.copy(lampColour).multiplyScalar(shown[i] * 0.5))
        halos.setColorAt(i, hue.copy(lampColour).multiplyScalar(shown[i] * 0.75))
      }
      pools.instanceColor!.needsUpdate = halos.instanceColor!.needsUpdate = true
      for (const o of lids) {
        // held up for a while, then its own weight brings it down
        const up = t < o.open
        o.v += ((up ? (2.05 - o.a) * 60 : -Math.sin(o.a) * 26) - o.v * (up ? 7 : 0.9)) * dt
        o.a += o.v * dt
        o.g.rotation.z = o.a
      }
    })
    /** a hand passes from one place to another along the rail */
    const pass = (from: number, to: number, force = 1) => {
      const dir = Math.sign(to - from) || 1
      const [lo, hi] = [Math.min(from, to) - 0.03, Math.max(from, to) + 0.03]
      const speed = clamp(Math.abs(to - from) * 60, 1.2, 5.5) * force
      let hit = -1
      for (let i = 0; i < H; i++) if (hung[i] > lo && hung[i] < hi) (w[i] = dir > 0 ? Math.max(w[i], speed) : Math.min(w[i], -speed)), (hit = i)
      POSTS.forEach((x, i) => {
        const near = x > lo - 0.4 && x < hi + 0.4 ? 1 : 0
        if (near && lamps[i] < 0.6) k.sound(i)
        if (near) lamps[i] = 1
      })
      moving = 1
      return hit
    }
    let last = 0
    // the hand may leave the rail by a little and still be on it
    const catcher = new THREE.Mesh(new THREE.PlaneGeometry(7.1, 0.72), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))
    catcher.position.set(0, 0.68, HZ + 0.03)
    k.add(catcher)
    k.hold([catcher, rail, bars, ...heads], { plane: 'wall', start: (p) => (pass(p.x, p.x, 1.6), (last = p.x)), move: (p) => (Math.abs(p.x - last) > 0.012 && (pass(last, p.x), (last = p.x))) })
    k.onPass.push((x) => (Math.abs(x) < 3.7 && Math.abs(x - last) > 0.05 && (pass(Math.abs(x - last) > 0.6 ? x : last, x, 0.5), (last = x))))
    k.onTouch.push((p) => {
      if (p.z > 0.2) return void (k.alone || pass(p.x - 0.1, p.x + 0.1, 0.9))
      const i = wins.findIndex((o) => Math.abs(p.x - o.x) < 0.42 && Math.abs(p.y - o.y) < 0.42)
      if (i >= 0 && eyes.s.at < 0 && Math.abs(lids[i].a) < 1.1) return void ((lids[i].open = was + 14), k.sound(5))
      if (i >= 0) lids[i].open = was + 14
      eyes.tap(p)
    })
    k.ticks.push((t) => eyes.s.at >= 0 && (lids[eyes.s.at].open = t + 6))
    k.hot.push([POSTS[2] + 0.4, HY, HZ + 0.03], [wins[1].x, 1.12, FZ + 0.08])
    k.play(12, [{ t: 0, x: -3.5, z: 0.2 }, ...[-2.8, -1.9, -1.0, -0.1].map((x, i): Key => ({ t: 0.8 + i * 0.8, x, z: 0.2, hit: [x + 0.2, HY, HZ] })), { t: 4, x: 0.05, z: -0.22, y: 0.02, turn: Math.PI, do: 'reach', hit: [0.05, 1.1, FZ + 0.06] }, { t: 7, x: 0.05, z: -0.22, y: 0.02, turn: Math.PI }, ...[1.0, 1.9, 2.8, 3.5].map((x, i): Key => ({ t: 7.7 + i * 0.8, x, z: 0.2, hit: [x + 0.1, HY, HZ] }))])
  },
}
