// The catalog's installations, standing in the street. Each follows its own drawing in public/catalog, and is made of what its
// sheet says it is made of (src/catalog/designSpecs.ts): cast bronze, enamelled steel, corrugated tin, precast concrete.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { C, Kit } from './kit'

type Lamp = THREE.MeshLambertMaterial | THREE.MeshStandardMaterial
const lit = (m: THREE.Mesh, k: number, colour: string = C.glow) => ((m.material as Lamp).emissive.set(colour), ((m.material as Lamp).emissiveIntensity = 0.12 + k))
/** a wave that runs along a row: 1 where it is now, 0 away from it */
const wave = (t: number, i: number, n: number) => Math.max(0, 1 - Math.abs(((t * 2.2) % (n + 2)) - 1 - i))
const TAU = Math.PI * 2

/** a flower of bent metal: two rounds of petals and a heart */
const flower = (k: Kit, x: number, y: number, z: number, r: number, colour: string, n = 8) => {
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
const stones = (k: Kit, from: number, n: number, z: number, own: number[] = []) => {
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
const tin = (k: Kit, w: number, h: number, x: number, z: number, colour = '#D5D8D6') => {
  const deep = 0.035
  const n = Math.round(w / 0.16)
  const line = Array.from({ length: n * 4 + 1 }, (_, i) => new THREE.Vector2(-w / 2 + (i / (n * 4)) * w, Math.sin((i / 4) * TAU) * deep))
  const shape = new THREE.Shape([...line, ...[...line].reverse().map((p) => new THREE.Vector2(p.x, p.y - 0.02))])
  k.solid(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), colour, [x, 0.06, z], { of: 'steel', ink: false })
  for (const y of [0.02, h + 0.04]) k.box(w + 0.06, 0.07, 0.11, C.steel, x, y, z, { of: 'steel' })
  for (const e of [-1, 1]) k.box(0.08, h + 0.12, 0.13, C.steel, x + (e * w) / 2, 0, z, { of: 'steel' })
}
/** a seat of wooden boards on concrete feet */
const seat = (k: Kit, w: number, x: number, z: number, deep = 0.46, high = 0.42, colour = C.wood) => {
  const n = 4
  for (let i = 0; i < n; i++) k.box(w, 0.045, deep / n - 0.018, colour, x, high - 0.045, z + (i - (n - 1) / 2) * (deep / n), { of: 'wood', round: 0.012 })
  for (const e of w > 2.6 ? [-1, 0, 1] : [-1, 1]) k.box(0.14, high - 0.05, deep - 0.08, C.stone, x + (e * (w - 0.5)) / 2, 0, z, { of: 'concrete' })
}
const cube = (k: Kit, x: number, z: number, turn = 0, y = 0) => {
  const m = k.box(0.45, 0.45, 0.45, C.yellow, x, y, z, { of: 'wood', round: 0.03 })
  m.rotation.y = turn
  return m
}
/** two small shoes, painted where to stand */
const feet = (k: Kit, x: number, y: number, z: number, colour: string) => {
  for (const s of [-1, 1]) {
    const sole = k.solid(mergeGeometries([new THREE.CylinderGeometry(0.052, 0.052, 0.012, 18).scale(1, 1, 1.5).translate(0, 0, -0.05), new THREE.CylinderGeometry(0.038, 0.038, 0.012, 16).translate(0, 0, 0.09)]), colour, [x + s * 0.09, y, z], { ink: false })
    sole.rotation.y = Math.PI + s * 0.12
  }
}
const books = (k: Kit, from: number, n: number, y: number, z: number) => {
  let x = from
  for (let i = 0; i < n; i++) {
    const w = 0.045 + ((i * 7) % 4) * 0.013
    const b = k.box(w, 0.25 + ((i * 5) % 4) * 0.03, 0.19, [C.red, C.green, C.white, C.yellow, '#A9B5C6', '#EDC4A2'][(i * 5) % 6], x + w / 2, y, z, { round: 0.008 })
    if (i % 6 === 5) (b.rotation.z = 0.16), (x += 0.04)
    x += w + 0.006
  }
}
/** a hedgehog in tiles, seen from the side: # is its back, o its face */
const HEDGEHOG = ['...####...', '..#######.', '.#########', '##########o', '##########ooo', '.#########oo', '..oo...oo']

const BUILD: Record<number, (k: Kit) => void> = {
  1(k) {
    const squares = [C.yellow, C.red, C.yellow, C.red, C.yellow].map((c, i) => k.box(0.6, 0.03, 0.6, c, -1.9 + i * 0.72, 0.015, i % 2 ? 0.26 : -0.26, { own: true, of: 'enamel', round: 0.012 }))
    k.ticks.push((t, near) => squares.forEach((s, i) => ((s.position.y = 0.03 + wave(t, i, 6) * 0.02 * near), lit(s, wave(t, i, 6) * 0.4 * near, i % 2 ? C.red : C.yellow))))
    // the waiting plate, in its steel frame
    k.box(0.98, 0.03, 0.98, C.steel, 1.85, 0.005, 0.1, { of: 'steel' })
    const wait = k.box(0.86, 0.05, 0.86, C.red, 1.85, 0.015, 0.1, { own: true, of: 'enamel' })
    feet(k, 1.85, 0.075, 0.1, C.white)
    // the light in the kerb
    k.box(5.2, 0.09, 0.2, C.stone, 0.1, 0, -0.98, { of: 'concrete' })
    const strip = Array.from({ length: 13 }, (_, i) => k.box(0.32, 0.02, 0.05, C.white, -2.2 + i * 0.385, 0.085, -0.95, { own: true, ink: false }))
    // the post that shows how long is left
    k.box(0.44, 0.05, 0.44, C.steel, 2.62, 0, -0.5, { of: 'steel' })
    k.box(0.27, 2.45, 0.27, C.white, 2.62, 0.05, -0.5, { of: 'enamel', round: 0.045 })
    k.box(0.12, 1.24, 0.03, C.dark, 2.62, 0.7, -0.365)
    const time = Array.from({ length: 8 }, (_, i) => k.box(0.085, 0.12, 0.02, C.white, 2.62, 0.74 + i * 0.147, -0.345, { own: true, ink: false }))
    k.box(0.42, 0.4, 0.42, C.dark, 2.62, 2.5, -0.5, { of: 'enamel' })
    k.disc(0.09, 0.09, '#6B655E', 2.62, 2.7, -0.28)
    k.disc(0.045, 0.045, C.yellow, 2.62, 2.7, -0.265)
    k.ticks.push((t, near) => {
      const full = (t % 6) / 5
      time.forEach((m, i) => lit(m, i / 8 < full ? 0.75 * near : 0, C.yellow))
      strip.forEach((m, i) => lit(m, (0.2 + wave(t * 1.6, i, 13) * 0.7) * near, C.yellow))
      lit(wait, 0.12 * (1 + Math.sin(t * 3)) * near, C.red)
    })
    k.child(1.85, 0.14, Math.PI * 0.86)
    k.adult(1, -1.55, 0.3)
  },
  2(k) {
    const n = 9
    // a bronze plate in a frame of concrete, level with the paving, one child's step from the next
    const tiles = Array.from({ length: n }, (_, i) => {
      k.box(0.54, 0.03, 0.54, C.stone, -4 + i, 0, 0, { of: 'concrete' })
      const plate = k.box(0.42, 0.05, 0.42, C.bronze, -4 + i, 0.005, 0, { own: true, of: 'bronze', round: 0.02 })
      for (let r = 1; r < 4; r++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05 * r, 0.006, 6, 28).rotateX(Math.PI / 2), plate.material)
        ring.position.y = 0.026
        plate.add(ring)
      }
      return plate
    })
    const halos = tiles.map((m) => {
      const h = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.335, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.yellow, transparent: true, opacity: 0, depthWrite: false }))
      h.position.set(m.position.x, 0.05, 0)
      return k.add(h)
    })
    k.ticks.push((t, near) => tiles.forEach((s, i) => {
      const w = wave(t, i, n) * near
      s.position.y = 0.03 + w * 0.035
      lit(s, w * 0.75, C.yellow)
      halos[i].scale.setScalar(1 + (1 - w) * 0.9)
      ;(halos[i].material as THREE.MeshBasicMaterial).opacity = w
    }))
    k.box(9.2, 0.46, 0.3, C.white, 0, 0, -1.25, { of: 'concrete' })
    k.box(9.3, 0.07, 0.4, C.stone, 0, 0.46, -1.25, { of: 'concrete' })
    k.child(2.5, 0, Math.PI / 2)
  },
  3(k) {
    tin(k, 6, 2.35, 0, -0.95)
    k.box(5.6, 0.4, 0.62, C.white, 0, 0, -0.42, { of: 'concrete' })
    k.box(2.3, 0.09, 0.52, C.yellow, -1.45, 0.4, -0.34, { of: 'wood', round: 0.03 })
    k.box(2.2, 0.2, 0.5, C.white, -1.45, 0, 0.18, { of: 'concrete' })
    // the shelves
    for (const x of [-2.65, -0.25]) k.box(0.05, 1.05, 0.26, C.red, x, 0.95, -0.76, { of: 'enamel' })
    for (const y of [0.95, 1.45, 1.96]) k.box(2.45, 0.045, 0.26, C.red, -1.45, y, -0.76, { of: 'enamel' })
    books(k, -2.58, 31, 0.995, -0.76)
    books(k, -2.58, 14, 1.495, -0.76)
    books(k, -1.1, 11, 1.495, -0.76)
    // two enamel panels: a window for a child, and the same view for an adult
    for (const [x, h, eye] of [[0.75, 2.45, 1.05], [1.85, 2.3, 1.5]]) {
      k.box(0.86, h - 0.4, 0.09, C.red, x, 0.4, -0.7, { of: 'enamel' })
      k.disc(0.27, 0.27, C.white, x, eye, -0.645)
      k.disc(0.21, 0.21, '#CFE0E6', x, eye, -0.63, { of: 'glass' })
      k.ring(0.24, 0.02, C.steel, x, eye, -0.61, { of: 'steel' })
    }
    k.child(-2.05, 0.12, Math.PI).position.y = 0.2
    k.child(0.75, 0.05, Math.PI)
  },
  4(k) {
    k.box(3.6, 2.6, 0.2, C.white, 0, 0, -0.8, { of: 'plaster' })
    k.box(0.2, 2.6, 1.9, C.stone, -1.7, 0, 0.05, { of: 'plaster' })
    k.box(3.7, 0.07, 0.3, C.stone, 0, 2.6, -0.8, { of: 'concrete' })
    k.box(3.5, 0.3, 0.03, C.stone, 0.05, 0, -0.69, { of: 'concrete' })
    const tiles: THREE.Mesh[] = []
    HEDGEHOG.forEach((row, r) => [...row].forEach((c, i) => {
      if (c === '.') return
      const m = k.box(0.165, 0.165, 0.045, c === '#' ? (r + i) % 5 ? C.red : '#EDA9AD' : C.bronze, -0.62 + i * 0.178, 1.62 - r * 0.178, -0.665, { of: c === '#' ? 'enamel' : 'bronze', round: 0.014 })
      m.userData.back = c === '#'
      tiles.push(m)
    }))
    k.ball(0.035, C.dark, 1.17, 1.13, -0.62, { of: 'enamel' })
    k.ball(0.06, C.dark, 1.6, 0.97, -0.62, { of: 'enamel' })
    k.ticks.push((t, near) => tiles.forEach((m, i) => m.userData.back && (m.rotation.y = Math.sin(t * 2.2 - m.position.x * 3.4 + (i % 3) * 0.2) * 0.6 * near)))
    k.child(-0.35, 0.35, Math.PI * 0.93)
  },
  5(k) {
    k.box(3, 2.9, 0.22, C.green, 0, 0, -0.75, { of: 'plaster' })
    k.box(3.1, 0.08, 0.32, C.white, 0, 2.9, -0.75, { of: 'concrete' })
    const glass = k.disc(0.56, 0.66, C.glow, 0.1, 1.45, -0.64, { own: true })
    // who lives there: a cat, a plant, a lamp
    const cat: [number, number][] = [[-0.16, 0], [-0.18, 0.14], [-0.1, 0.26], [-0.12, 0.36], [-0.12, 0.47], [-0.06, 0.41], [0.01, 0.41], [0.07, 0.47], [0.07, 0.35], [0.05, 0.25], [0.13, 0.12], [0.14, 0]]
    const c = k.cut(cat, 0.02, C.dark, -0.08, 0.93, -0.62, { ink: false })
    k.cut([[0, 0], [0.14, 0], [0.12, 0.13], [0.02, 0.13]], 0.02, C.red, 0.26, 0.96, -0.62, { ink: false })
    k.cut([[0, 0], [-0.13, 0.13], [-0.1, 0.27], [0, 0.17], [0.03, 0.37], [0.09, 0.17], [0.19, 0.26], [0.17, 0.1]], 0.02, C.leaf, 0.31, 1.09, -0.62, { ink: false })
    const frame = k.ring(1, 0.075, C.white, 0.1, 1.45, -0.6, { of: 'enamel' })
    frame.scale.set(0.6, 0.7, 1)
    k.box(1.25, 0.06, 0.28, C.white, 0.1, 0.74, -0.52, { of: 'enamel' })
    k.ticks.push((t, near) => {
      lit(glass, (0.45 + Math.sin(t * 1.6) * 0.25) * near)
      c.rotation.z = Math.sin(t * 1.1) * 0.05
    })
    seat(k, 1.3, -0.75, -0.28)
    cube(k, 0.95, 0.3, 0.3)
    k.child(0.15, 0.3, Math.PI)
  },
  6(k) {
    k.box(3.2, 2.7, 0.2, C.white, 0, 0, -0.95, { of: 'plaster' })
    k.box(3.3, 0.07, 0.32, C.stone, 0, 2.7, -0.95, { of: 'concrete' })
    k.box(0.2, 2.1, 1.8, C.stone, 1.55, 0, 0, { of: 'plaster' })
    // the morning's light: it grows shorter until the gate shuts
    k.box(0.56, 1.8, 0.04, C.dark, -0.95, 0.5, -0.84, { of: 'enamel' })
    const bars = Array.from({ length: 10 }, (_, i) => k.box(0.46, 0.14, 0.03, C.yellow, -0.95, 0.55 + i * 0.17, -0.815, { own: true, round: 0.01 }))
    k.ticks.push((t, near) => bars.forEach((b, i) => lit(b, i / 10 > (t % 12) / 12 ? 0.55 * near : -0.1)))
    seat(k, 2.7, 0.05, -0.55)
    k.box(1.4, 0.42, 0.42, C.green, 0.55, 0, 0.42, { of: 'enamel' })
    k.box(1.28, 0.03, 0.3, '#A8998A', 0.55, 0.41, 0.42, { ink: false })
    k.leaves(1.3, 0.34, 0.55, 0.43, 0.42, 11)
    k.child(-0.55, 0.35, Math.PI)
  },
  7(k) {
    tin(k, 5, 2.05, 0, -0.75)
    // the shelf's roof
    k.box(5.2, 0.09, 0.85, C.green, 0, 2.14, -0.48, { of: 'enamel' })
    for (let i = 0; i < 8; i++) k.box(0.02, 0.02, 0.85, C.leaf, -2.2 + i * 0.63, 2.23, -0.48, { ink: false })
    for (let i = 0; i < 5; i++) {
      const x = -1.8 + i * 0.9
      const eye = i === 3 ? 1.52 : 1.12
      k.box(0.62, 0.62, 0.06, C.white, x, eye - 0.31, -0.68, { of: 'enamel' })
      k.disc(0.2, 0.2, '#CFE0E6', x, eye, -0.64, { of: 'glass' })
      k.ring(0.21, 0.025, i % 2 ? C.yellow : C.red, x, eye, -0.62, { of: 'enamel' })
      if (i !== 3) k.box(0.58, 0.36, 0.5, C.yellow, x, 0, -0.22, { of: 'wood', round: 0.03 })
    }
    k.box(4.6, 0.05, 0.16, C.wood, 0, 0.72, -0.6, { of: 'wood' })
    k.child(-0.9, -0.2, Math.PI).position.y = 0.36
    k.adult(0.92, 0.05, Math.PI)
  },
  8(k) {
    k.box(3.2, 1.85, 0.12, C.dark, -0.35, 0, -0.55, { of: 'enamel' })
    k.box(3.05, 1.5, 0.06, C.white, -0.35, 0.28, -0.48, { of: 'enamel' })
    k.box(3.3, 0.06, 0.34, C.dark, -0.35, 1.85, -0.5, { of: 'enamel' })
    // the way to school, as the children mark it
    const way: [number, number][] = [[-1.6, 0.55], [-1.25, 0.85], [-0.8, 0.75], [-0.45, 1.15], [0.05, 1.05], [0.4, 1.4], [0.85, 1.35]]
    way.slice(1).forEach((p, i) => k.rod(0.022, [way[i][0], way[i][1], -0.44], [p[0], p[1], -0.44], C.walk))
    way.forEach((p) => k.ball(0.022, C.walk, p[0], p[1], -0.44))
    for (const [x, y, w, h] of [[-1.55, 1.15, 0.4, 0.3], [-0.95, 1.2, 0.3, 0.38], [-0.35, 0.5, 0.5, 0.3], [0.4, 0.6, 0.42, 0.4], [-1.15, 0.38, 0.3, 0.2]]) k.box(w, h, 0.015, C.stone, x + 0.1, y, -0.445, { ink: false })
    const dots = way.map((p, i) => {
      const c = [C.yellow, C.red, C.green][i % 3]
      const m = k.disc(0.085, 0.085, c, p[0] + 0.03, p[1] + 0.13, -0.42, { of: 'enamel' })
      k.disc(0.03, 0.03, C.white, p[0] + 0.03, p[1] + 0.13, -0.395, { ink: false })
      return m
    })
    k.ticks.push((t, near) => dots.forEach((d, i) => d.scale.set(0.085 * (1 + wave(t, i, 7) * 0.7 * near), 1, 0.085 * (1 + wave(t, i, 7) * 0.7 * near))))
    // the tray of tokens
    k.box(0.75, 0.68, 0.5, C.stone, 0.85, 0, 0.05, { of: 'concrete', round: 0.03 })
    const tray = k.box(0.7, 0.05, 0.46, C.red, 0.85, 0.7, 0.05, { of: 'enamel' })
    tray.rotation.x = 0.16
    ;[C.yellow, C.green, C.white, C.yellow, C.green, C.white].forEach((c, i) => k.tube(0.06, 0.035, c, 0.64 + (i % 3) * 0.21, 0.74 - Math.floor(i / 3) * 0.03, -0.04 + Math.floor(i / 3) * 0.17, { of: 'enamel' }))
    k.child(-0.45, 0.25, Math.PI)
  },
  9(k) {
    k.box(3, 0.72, 0.72, C.red, 0, 0, -0.4, { of: 'enamel' })
    k.box(3.1, 0.05, 0.82, C.white, 0, 0.72, -0.4, { of: 'enamel' })
    // the niche of glass and steel, with what the resident put there this week
    for (const x of [-1.42, -0.47, 0.47, 1.42]) k.box(0.05, 0.75, 0.05, C.steel, x, 0.77, -0.1, { of: 'steel' })
    k.box(2.9, 0.75, 0.05, '#EDA9AD', 0, 0.77, -0.72, { of: 'enamel' })
    k.box(2.86, 0.72, 0.015, '#DCEAEE', 0, 0.78, -0.1, { see: 0.22, of: 'glass', ink: false })
    k.box(3.5, 0.09, 1.2, C.red, 0, 1.52, -0.32, { of: 'enamel' })
    k.box(3.4, 0.05, 1.1, '#EDA9AD', 0, 1.61, -0.32, { of: 'enamel' })
    const pot = k.solid(new THREE.SphereGeometry(0.13, 20, 14), C.yellow, [-0.98, 0.92, -0.42], { of: 'enamel', ink: false })
    k.rod(0.018, [-0.88, 0.93, -0.42], [-0.76, 1.02, -0.42], C.yellow, { of: 'enamel' })
    k.ball(0.03, C.dark, -0.98, 1.07, -0.42)
    const shell = k.solid(new THREE.ConeGeometry(0.12, 0.28, 24, 1).rotateZ(-1.1), '#F3D9C2', [0, 0.89, -0.42], { of: 'enamel', ink: false })
    k.box(0.36, 0.1, 0.15, C.green, 0.95, 0.82, -0.42, { of: 'enamel' })
    k.box(0.17, 0.09, 0.13, C.green, 0.92, 0.92, -0.42, { of: 'enamel' })
    for (const x of [0.84, 1.07]) k.disc(0.045, 0.045, C.dark, x, 0.83, -0.33, { ink: false })
    const lamp = k.box(2.7, 0.03, 0.05, C.white, 0, 1.47, -0.2, { own: true, ink: false })
    k.ticks.push((t, near) => {
      lit(lamp, 0.8 * near)
      shell.rotation.y = t * 0.5
      pot.position.y = 0.92 + Math.max(0, Math.sin(t * 2)) * 0.02
    })
    k.box(0.62, 0.42, 0.03, C.green, 0.95, 1.72, -0.35, { of: 'enamel' })
    k.box(1.1, 0.18, 0.36, C.stone, -0.3, 0, 0.18, { of: 'concrete' })
    k.child(-0.3, 0.24, Math.PI).position.y = 0.18
    k.adult(1.75, 0.35, -2.5)
  },
  10(k) {
    k.box(4.2, 0.05, 2.6, C.green, 0, 0, 0, { of: 'concrete' })
    k.box(4.2, 0.72, 0.4, C.green, 0, 0, -1.2, { of: 'enamel' })
    k.box(0.4, 0.72, 2.2, C.green, -1.95, 0, 0.1, { of: 'enamel' })
    k.leaves(4, 0.36, 0, 0.72, -1.2, 26)
    k.leaves(0.4, 1.9, -1.95, 0.72, 0.15, 14)
    seat(k, 3.4, 0.05, -0.72, 0.48)
    const side = new Kit()
    seat(side, 1.4, 0, 0, 0.48)
    side.group.rotation.y = Math.PI / 2
    side.group.position.set(-1.45, 0, 0.42)
    k.add(side.group)
    cube(k, 0.25, 0.35, 0.25, 0.05)
    // a lamp for the winter mornings
    k.tube(0.035, 2.5, C.dark, 1.85, 0, -0.75, { of: 'enamel' })
    const bulb = k.ball(0.17, C.glow, 1.85, 2.6, -0.75, { own: true })
    k.ticks.push((_, near) => lit(bulb, 0.6 * near))
    k.adult(1.2, 0.05, -2.4)
    k.child(-0.55, 0.35, 2.4)
  },
  11(k) {
    k.box(4.7, 0.05, 1.9, '#EFE9DE', 0, 0, 0.1, { of: 'concrete' })
    seat(k, 4.5, 0, -0.5, 0.55)
    for (const y of [0.55, 0.75]) k.box(4.5, 0.14, 0.05, C.wood, 0, y, -0.83, { of: 'wood' })
    for (const x of [-2, -0.7, 0.7, 2]) k.box(0.06, 0.92, 0.06, C.dark, x, 0, -0.88, { of: 'enamel' })
    ;[[-2, 0.35, 0.1], [-1.45, 0.75, 0.5], [-0.85, 0.4, -0.2], [0.75, 0.75, 0.3], [1.3, 0.35, -0.1], [1.85, 0.75, 0.6]].forEach(([x, z, a]) => cube(k, x, z, a, 0.05))
    k.child(-0.85, 0.4, 0.3).position.y = 0.5
    k.child(0.15, 0.25, 0.8)
  },
  12(k) {
    k.box(4.7, 0.15, 0.2, C.yellow, 0, 2.72, 0, { of: 'enamel' })
    k.box(4.5, 0.03, 0.05, C.steel, 0, 2.68, 0, { of: 'steel' })
    for (const x of [-2.2, 2.2]) {
      k.box(0.16, 2.72, 0.16, C.white, x, 0, 0, { of: 'enamel' })
      k.box(0.36, 0.04, 0.36, C.steel, x, 0, 0, { of: 'steel' })
    }
    k.box(4.3, 0.02, 0.09, C.steel, 0, 0, 0, { of: 'steel' })
    // leaves of green glass that fold away in the morning
    const leaves = [-1.6, -0.55, 0.55, 1.6].map((x) => {
      const g = new Kit()
      g.box(0.94, 2.2, 0.03, C.green, 0, 0.36, 0, { see: 0.5, of: 'glass', ink: false })
      for (const e of [-0.48, 0.48]) g.box(0.045, 2.3, 0.06, C.leaf, e, 0.32, 0, { of: 'enamel' })
      for (const y of [0.3, 1.4, 2.58]) g.box(1, 0.05, 0.06, C.leaf, 0, y, 0, { of: 'enamel' })
      g.ring(0.13, 0.018, C.yellow, 0, 1.08, 0.03, { of: 'enamel' })
      g.group.position.x = x
      return k.add(g.group)
    })
    k.ticks.push((t, near) => leaves.forEach((l, i) => {
      const a = near * (0.85 + Math.sin(t * 0.9) * 0.4)
      l.rotation.y = (i % 2 ? -1 : 1) * a
      l.position.x = [-1.6, -0.55, 0.55, 1.6][i] * (1 - 0.0 * a) + (i < 2 ? -1 : 1) * a * 0.12
    }))
    k.child(-0.05, 0.9, Math.PI)
  },
  207(k) {
    ;[-1.35, 1.35].forEach((x, j) => {
      const colour = j ? C.red : C.green
      k.tube(0.13, 0.35, C.steel, x, 0, 0, { of: 'steel', top: 0.09 })
      k.tube(0.07, 3.7, C.white, x, 0.3, 0, { of: 'enamel' })
      k.rod(0.035, [x, 3.95, 0], [x, 4.02, 0.55], C.white, { of: 'enamel' })
      k.box(0.24, 0.08, 0.62, C.dark, x, 3.98, 0.7, { of: 'enamel' })
      // the drum: a ring of pierced metal at the height of a child's hands
      const drum = k.tube(0.26, 0.42, colour, x, 0.78, 0, { of: 'enamel', sides: 40 })
      for (const y of [0.76, 1.18]) k.solid(new THREE.TorusGeometry(0.262, 0.02, 10, 44).rotateX(Math.PI / 2), C.steel, [x, y, 0], { of: 'steel', ink: false })
      const holes = Array.from({ length: 3 * 18 }, (_, i) => {
        const [r, a] = [Math.floor(i / 18), ((i % 18) + (Math.floor(i / 18) % 2) * 0.5) / 18 * TAU]
        return new THREE.CylinderGeometry(0.021, 0.021, 0.012, 12).rotateX(Math.PI / 2).translate(0, 0, 0.258).rotateY(a).translate(0, 0.87 + r * 0.12, 0)
      })
      k.solid(mergeGeometries(holes), C.dark, [x, 0, 0], { ink: false })
      const rings = [0, 1, 2].map((i) => {
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.016, 8, 44).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.child, transparent: true }))
        r.position.set(x, 1.3 + i * 0.12, 0)
        return k.add(r)
      })
      k.ticks.push((t) => {
        const beat = (t * 1.1 + j * 0.5) % 1
        drum.scale.set(1 + Math.max(0, 0.09 - beat * 0.3), 1, 1 + Math.max(0, 0.09 - beat * 0.3))
        rings.forEach((r, i) => {
          const p = (t * 1.1 + i / 3 + j * 0.5) % 1
          r.scale.setScalar(0.85 + p * 1.2)
          r.position.y = 1.24 + p * 0.9
          ;(r.material as THREE.MeshBasicMaterial).opacity = 1 - p
        })
      })
      k.child(x - 0.08, 0.62, Math.PI)
    })
  },
  208(k) {
    const caps = Array.from({ length: 6 }, (_, i) => {
      const x = -2.5 + i
      k.tube(0.16, 0.03, C.steel, x, 0, 0, { of: 'steel' })
      k.tube(0.105, 0.66, C.dark, x, 0.02, 0, { of: 'enamel' })
      k.tube(0.112, 0.05, C.steel, x, 0.58, 0, { of: 'steel' })
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.014, 8, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: C.yellow, transparent: true, opacity: 0 }))
      halo.position.set(x, 0.78, 0)
      k.add(halo)
      const cap = k.solid(new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.15, 0.02], [0.15, 0.08], [0.125, 0.135], [0.07, 0.165], [0, 0.17]].map((p) => new THREE.Vector2(...p)), 32), C.white, [x, 0.69, 0], { own: true, of: 'enamel', ink: false })
      return { cap, halo }
    })
    k.ticks.push((t, near) => caps.forEach(({ cap, halo }, i) => {
      const w = wave(t, i, 6) * near
      ;(cap.material as Lamp).color.set(w > 0.3 ? C.yellow : '#E9E5DC')
      lit(cap, w * 0.8, C.yellow)
      cap.position.y = 0.69 - w * 0.03
      halo.scale.setScalar(1 + w * 0.7)
      ;(halo.material as THREE.MeshBasicMaterial).opacity = w
    }))
    k.child(-1.6, 0.48, Math.PI)
  },
  209(k) {
    // a dark bench. What was warm stays light for a few minutes
    const tone = '#5A534D'
    for (let i = 0; i < 5; i++) k.box(2.7, 0.05, 0.115, tone, 0, 0.42, -0.25 + i * 0.128, { of: 'wood', round: 0.015 })
    for (let i = 0; i < 3; i++) k.box(2.7, 0.115, 0.045, tone, 0, 0.6 + i * 0.135, -0.36 - i * 0.022, { of: 'wood', round: 0.015 }).rotation.x = -0.12
    for (const x of [-1.05, 1.05]) {
      k.box(0.08, 0.42, 0.5, C.dark, x, 0, 0, { of: 'enamel' })
      k.rod(0.035, [x, 0.4, -0.32], [x, 1, -0.43], C.dark, { of: 'enamel' })
      k.rod(0.03, [x, 0.62, -0.32], [x, 0.62, 0.22], C.dark, { of: 'enamel' })
      k.rod(0.03, [x, 0.42, 0.22], [x, 0.62, 0.22], C.dark, { of: 'enamel' })
    }
    const flat = (g: THREE.BufferGeometry, c: string, x: number, z: number) => k.solid(g, c, [x, 0.478, z], { ink: false, own: true })
    const oval = (a: number, b: number) => new THREE.CylinderGeometry(1, 1, 0.012, 30).scale(a, 1, b)
    const hand = mergeGeometries([oval(0.05, 0.055), ...[-0.045, -0.018, 0.01, 0.037].map((x, i) => new THREE.CapsuleGeometry(0.0125, 0.055, 4, 8).rotateX(Math.PI / 2).scale(1, 0.4, 1).translate(x, 0, -0.085 + (i === 0 || i === 3 ? 0.012 : 0))), new THREE.CapsuleGeometry(0.014, 0.04, 4, 8).rotateX(Math.PI / 2).rotateY(0.9).scale(1, 0.4, 1).translate(0.062, 0, -0.02)].map((g) => (g.index ? g.toNonIndexed() : g)))
    const sole = mergeGeometries([oval(0.052, 0.085).translate(0, 0, -0.05), oval(0.04, 0.045).translate(0, 0, 0.09)])
    const warm = [flat(mergeGeometries([oval(0.15, 0.19).translate(-0.13, 0, 0), oval(0.15, 0.19).translate(0.13, 0, 0)]), C.red, -0.2, 0.02), flat(hand, C.green, 0.38, 0.05), flat(sole, C.yellow, 0.78, 0.05), flat(sole.clone(), C.yellow, 0.96, -0.05)]
    k.ticks.push((t) => warm.forEach((m, i) => ((m.material as Lamp).transparent = true, ((m.material as Lamp).opacity = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 0.8 - i * 1.3))))))
    k.child(-1.05, 0.6, 2.7)
  },
  214(k) {
    for (let i = 0; i < 20; i++) k.tube(0.02, 1.32, C.white, -2.75 + i * 0.29, 0.06, -0.3, { of: 'enamel', ink: false }), k.ball(0.032, C.white, -2.75 + i * 0.29, 1.4, -0.3, { of: 'enamel' })
    for (const y of [0.2, 1.16]) k.box(5.7, 0.05, 0.05, C.white, 0, y, -0.3, { of: 'enamel' })
    k.box(5.8, 0.12, 0.26, C.stone, 0, 0, -0.3, { of: 'concrete' })
    k.box(0.52, 1.85, 0.3, C.white, 3.15, 0, -0.3, { of: 'concrete' })
    k.box(0.6, 0.07, 0.38, C.stone, 3.15, 1.85, -0.3, { of: 'concrete' })
    const flowers = ([[-2.3, 0.95, 0.24, C.white], [-1.55, 0.6, 0.26, C.green], [-0.75, 1.02, 0.22, C.yellow], [0.3, 0.8, 0.6, C.red], [1.35, 0.98, 0.26, C.yellow], [1.95, 0.55, 0.24, C.white], [2.5, 1.02, 0.2, C.green], [3.15, 1.35, 0.21, C.yellow]] as const).map(([x, y, r, c]) => {
      k.rod(0.012, [x, 0.12, -0.25], [x, y, -0.2], C.leaf, { of: 'enamel' })
      return flower(k, x, y, -0.15, r, c)
    })
    k.ticks.push((t, near) => flowers.forEach((f, i) => (f.scale.setScalar(0.35 + 0.65 * Math.min(1, near * 1.2)), (f.rotation.z = Math.sin(t * 0.7 + i) * 0.25))))
    k.child(-0.55, 0.5, Math.PI * 0.9)
  },
  104(k) {
    k.box(7.2, 0.05, 1.4, C.yellow, 0, 0, 0, { of: 'concrete' })
    for (let i = 0; i < 12; i++) k.box(0.05, 0.012, 1.2, C.white, -3.3 + i * 0.6, 0.05, 0, { ink: false })
    tin(k, 7.2, 2.15, 0, -0.85, '#DADDDA')
    for (const x of [-2.4, 0, 2.4]) {
      k.disc(0.36, 0.42, C.green, x, 1.12, -0.79, { of: 'enamel' })
      k.disc(0.27, 0.33, '#CFE0E6', x, 1.12, -0.765, { of: 'glass' })
    }
    const lights: THREE.Mesh[] = []
    for (let i = 0; i < 8; i++) {
      const x = -3.4 + i * 0.97
      k.tube(0.045, 0.9, C.yellow, x, 0, 0.66, { of: 'enamel' })
      lights.push(k.ball(0.065, C.white, x, 0.94, 0.66, { own: true }))
      if (i) for (const y of [0.42, 0.78]) k.rod(0.018, [x - 0.97, y, 0.66], [x, y, 0.66], C.yellow, { of: 'enamel' })
    }
    k.ticks.push((t, near) => lights.forEach((l, i) => lit(l, wave(t, i, 8) * 0.9 * near, C.yellow)))
    // the roof over the way
    for (const x of [-3.4, 0, 3.4]) k.box(0.09, 2.75, 0.09, C.white, x, 0, -0.98, { of: 'enamel' }), k.rod(0.03, [x, 2.2, -0.95], [x, 2.72, 0.35], C.white, { of: 'enamel' })
    k.box(7.3, 0.08, 1.6, C.yellow, 0, 2.72, -0.25, { of: 'enamel' })
    k.child(-0.75, 0.05, Math.PI / 2).position.y = 0.05
  },
  107(k) {
    k.box(3.9, 2.95, 0.3, C.white, 0, 0, -0.85, { of: 'plaster' })
    k.box(4, 0.09, 0.42, C.stone, 0, 2.95, -0.85, { of: 'concrete' })
    // the window, and what is in it
    k.box(1.75, 1.15, 0.06, C.dark, -0.8, 0.78, -0.69, { of: 'enamel' })
    k.box(1.62, 1.02, 0.03, '#DCEAEE', -0.8, 0.845, -0.655, { of: 'glass', ink: false })
    k.box(1.62, 0.03, 0.05, C.wood, -0.8, 1.28, -0.64, { of: 'wood' })
    ;[C.red, C.yellow, C.green, '#EDC4A2', C.red, C.yellow].forEach((c, i) => k.tube(0.06, 0.16 + (i % 3) * 0.04, c, -1.48 + i * 0.27, 1.31, -0.62, { of: 'enamel', ink: false }))
    k.box(0.98, 2.1, 0.06, C.red, 1.02, 0, -0.69, { of: 'enamel' })
    k.box(0.78, 1.3, 0.04, '#DCEAEE', 1.02, 0.66, -0.66, { of: 'glass', ink: false })
    k.rod(0.015, [0.68, 0.85, -0.61], [0.68, 1.2, -0.61], C.bronze, { of: 'bronze' })
    // the awning, striped
    const stripes = 12
    for (let i = 0; i < stripes; i++) {
      const w = 4 / stripes
      const x = -2 + (i + 0.5) * w
      const cloth = k.box(w, 0.025, 0.98, i % 2 ? C.white : C.red, x, 2.28, -0.24, { ink: false, round: 0 })
      cloth.rotation.x = 0.3
      k.solid(new THREE.CylinderGeometry(w / 2, w / 2, 0.022, 18, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), i % 2 ? C.white : C.red, [x, 2.145, 0.23], { ink: false })
    }
    // the sign that says: a station
    k.rod(0.018, [1.75, 1.95, -0.7], [1.75, 1.95, -0.05], C.dark)
    const sign = k.tube(0.23, 0.05, C.yellow, 1.75, 1.65, -0.1, { of: 'enamel', sides: 36 })
    sign.rotation.z = Math.PI / 2
    k.ticks.push((t) => (sign.rotation.x = Math.sin(t * 1.3) * 0.12))
    // fruit, at the height of a child
    for (const [x, c] of [[-1.35, C.red], [-0.72, C.child], [-0.1, C.leaf]] as const) {
      const crate = k.box(0.56, 0.2, 0.4, C.wood, x, 0.42, -0.3, { of: 'wood' })
      crate.rotation.x = 0.2
      k.box(0.5, 0.4, 0.34, C.wood, x, 0, -0.33, { of: 'wood' })
      for (let i = 0; i < 12; i++) k.ball(0.058, c, x - 0.19 + (i % 4) * 0.125, 0.665 - Math.floor(i / 4) * 0.026, -0.43 + Math.floor(i / 4) * 0.12, { of: 'enamel' })
    }
    k.child(0.75, 0.2, Math.PI)
  },
  108(k) {
    const lights = stones(k, -2.9, 10, -0.3, [2, 3, 6])
    k.leaves(5.4, 0.3, 0.2, 0.0, -0.72, 22)
    ;[-1.45, -0.87, 0.87].forEach((x, i) => {
      const n = new Kit()
      n.solid(new THREE.SphereGeometry(0.095, 18, 14).scale(1.15, 0.85, 0.6).rotateZ(0.35), C.dark, [0, 0, 0], { of: 'enamel', ink: false })
      n.box(0.024, 0.44, 0.024, C.dark, 0.095, 0.01, 0, { ink: false, round: 0 })
      if (i !== 1) n.cut([[0, 0], [0.13, -0.09], [0.11, -0.2], [0.09, -0.12], [0, -0.09]], 0.016, C.dark, 0.1, 0.45, -0.01, { ink: false })
      k.add(n.group)
      k.ticks.push((t, near) => {
        const p = (t * 0.45 + i / 3) % 1
        n.group.position.set(x + Math.sin(p * 5) * 0.08, 0.85 + p * 1, -0.3)
        n.group.scale.setScalar(Math.max(0.001, Math.sin(p * Math.PI)))
        n.group.rotation.z = Math.sin(p * 6) * 0.15
        lit(lights[i], Math.max(0, 1 - p * 3) * 0.9 * near, C.yellow)
      })
    })
    k.child(-1.3, 0.4, Math.PI)
  },
  109(k) {
    stones(k, -2.4, 7, -0.45)
    k.leaves(3.8, 0.3, -0.4, 0.0, -0.85, 16)
    // the letter box, and the groove the marbles run in
    k.box(0.98, 0.62, 0.6, C.red, 1.2, 0.08, 0.15, { of: 'enamel', round: 0.04 })
    k.box(1.06, 0.06, 0.68, '#EDA9AD', 1.2, 0.7, 0.15, { of: 'enamel' })
    k.box(0.42, 0.05, 0.03, C.dark, 1.2, 0.5, 0.455)
    k.ring(0.075, 0.016, C.bronze, 1.2, 0.3, 0.46, { of: 'bronze' })
    for (const x of [0.85, 1.55]) k.box(0.12, 0.09, 0.5, C.dark, x, 0, 0.15, { of: 'enamel' })
    const run: [number, number, number][] = [[-2.2, 0.72, 0.1], [-1, 0.58, 0.2], [0.1, 0.44, 0.24], [0.72, 0.36, 0.2]]
    const curve = new THREE.CatmullRomCurve3(run.map((p) => new THREE.Vector3(...p)))
    for (const z of [-0.055, 0.055]) k.solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(run.map(([x, y, w]) => new THREE.Vector3(x, y, w + z))), 40, 0.016, 8), C.steel, [0, 0, 0], { of: 'steel', ink: false })
    for (const [x, y, z] of [[-1.9, 0.68, 0.12], [-0.8, 0.55, 0.21], [0.25, 0.42, 0.24]]) k.rod(0.018, [x, 0, z], [x, y - 0.02, z], C.steel, { of: 'steel' })
    const marbles = ['#7FAFD0', C.yellow, C.red, '#8CC3A0'].map((c) => k.ball(0.06, c, 0, 0, 0, { of: 'glass' }))
    k.ticks.push((t) => marbles.forEach((m, i) => {
      const p = (t * 0.28 + i / marbles.length) % 1
      curve.getPoint(p * p * 0.5 + p * 0.5, m.position)
      m.position.y += 0.05
      m.rotation.z = -p * 30
    }))
    ;[['#7FAFD0', -0.7, 0.62], [C.yellow, -0.45, 0.75], [C.red, 0.45, 0.7]].forEach(([c, x, z]) => k.ball(0.06, c as string, x as number, 0.06, z as number, { of: 'glass' }))
    k.child(-1.65, 0.62, Math.PI * 0.85)
  },
}
BUILD[111] = BUILD[1]
/** the ones that lie on the pavement itself, under the child's feet */
export const UNDERFOOT = new Set([2])

export function build(item: number): Kit {
  const k = new Kit()
  ;(BUILD[item] ?? BUILD[11])(k)
  return k
}
