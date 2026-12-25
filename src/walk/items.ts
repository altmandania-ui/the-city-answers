// The catalog's installations, standing in the street. Each follows its own drawing in public/catalog, and is made of what its
// sheet says it is made of (src/catalog/designSpecs.ts): cast bronze, enamelled steel, corrugated tin, precast concrete.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { C, Kit, type Key } from './kit'
import { man } from './stagehand'

type Lamp = THREE.MeshLambertMaterial | THREE.MeshStandardMaterial
const lit = (m: THREE.Mesh, k: number, colour: string = C.glow) => ((m.material as Lamp).emissive.set(colour), ((m.material as Lamp).emissiveIntensity = 0.12 + k))
/** a wave that runs along a row: 1 where it is now, 0 away from it */
const wave = (t: number, i: number, n: number) => Math.max(0, 1 - Math.abs(((t * 2.2) % (n + 2)) - 1 - i))
const TAU = Math.PI * 2
/** the one of a row that a touch is nearest to */
const nearest = (xs: number[], x: number) => xs.reduce((b, v, i) => (Math.abs(v - x) < Math.abs(xs[b] - x) ? i : b), 0)
/** along a wall by hand: a stop at each place, with something touched there */
const along = (xs: number[], z: number, y: number, back: number, o: { from?: number; stay?: number; do?: Key['do']; pace?: number; side?: number } = {}): { keys: Key[]; loop: number } => {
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
/** a hedgehog in tiles, seen from the side: # is its back, o its face */
const HEDGEHOG = ['...####...', '..#######.', '.#########', '##########o', '##########ooo', '.#########oo', '..oo...oo']

export const WAITING = new Set([1, 111])
const BUILD: Record<number, (k: Kit) => void> = {
  // Drawn in its own metres: the kerb at z = 0, the road beyond it. The yellow squares lead to the red one, and there one waits.
  1(k) {
    const lane = k.add(new THREE.Group())
    const put = <T extends THREE.Object3D>(o: T) => (lane.add(o), o)
    // the row turns about the red square where the pavement does not run straight on
    const row = put(new THREE.Group())
    row.position.z = -0.85
    const squares = [C.yellow, '#F3E3A0', C.yellow].map((c, i) => k.box(0.62, 0.03, 0.56, c, 0, 0.012, -1.99 + i * 0.64, { own: true, of: 'enamel', round: 0.012 }))
    row.add(...squares)
    const step = k.heat(3, 1.4)
    k.ticks.push(() => squares.forEach((s, i) => ((s.position.y = 0.027 - step[i] * 0.01), lit(s, step[i] * 0.9, C.yellow))))
    put(k.box(0.9, 0.03, 0.9, C.yellow, 0, 0.005, -0.85, { own: true, of: 'enamel' }))
    const wait = put(k.box(0.76, 0.05, 0.76, C.red, 0, 0.012, -0.85, { own: true, of: 'enamel' }))
    const before = k.group.children.length
    feet(k, 0, 0.066, -0.85, C.white)
    k.group.children.slice(before).forEach(put)
    const pool = (r: number, z: number, wide = 1) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2).scale(wide, 1, 1), new THREE.MeshBasicMaterial({ color: C.yellow, transparent: true, opacity: 0, depthWrite: false }))
      m.position.set(0, 0.05, z)
      return m
    }
    const glow = put(pool(0.95, -0.85))
    // the light in the kerb, for whoever drives
    const strip = Array.from({ length: 9 }, (_, i) => k.box(0.35, 0.05, 0.15, C.yellow, (i - 4) * 0.355, 0.02, -0.06, { own: true, ink: false }))
    const spill = k.add(pool(1.7, 0.55, 1.15))
    // the traffic light itself, and on its post the time that is left, at a child's height
    const post = k.add(new THREE.Group())
    const up = <T extends THREE.Object3D>(o: T) => (post.add(o), o)
    up(k.box(0.36, 0.04, 0.36, C.steel, 0, 0, 0, { of: 'steel' }))
    up(k.box(0.15, 2.5, 0.15, C.steel, 0, 0.02, 0, { of: 'steel', round: 0.02 }))
    up(k.box(0.42, 0.98, 0.3, C.dark, 0, 2.2, 0, { of: 'enamel', round: 0.03 }))
    const men = [false, true].map((walking, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34).rotateY(Math.PI).translate(0, 2.92 - i * 0.44, -0.158), new THREE.MeshBasicMaterial({ map: man(walking), transparent: true }))
      return up(m).material
    })
    up(k.box(0.2, 0.86, 0.12, C.white, 0, 0.86, -0.13, { of: 'enamel', round: 0.03 }))
    const time = Array.from({ length: 8 }, (_, i) => up(k.box(0.13, 0.08, 0.02, C.white, 0, 0.91 + i * 0.096, -0.195, { own: true, ink: false })))
    const stood = k.heat(1, 1.6)
    const off = new THREE.Color('#39352f')
    const [redOn, greenOn] = [new THREE.Color('#ff5a48'), new THREE.Color('#5ff09a')]
    k.ticks.push((t, near) => {
      const now = k.light ?? { go: t % 14 > 10, part: t % 14 > 10 ? 1 - ((t % 14) - 10) / 4 : 1 - (t % 14) / 10 }
      const colour = now.go ? '#5FCF86' : C.yellow
      time.forEach((m, i) => lit(m, i / 8 < now.part ? 1.1 : 0, colour))
      men[0].color.copy(now.go ? off : redOn)
      men[1].color.copy(now.go ? greenOn : off)
      strip.forEach((m, i) => lit(m, now.go ? 1.1 : 0.35 + wave(t * 1.6, i, 9) * 0.5, now.go ? '#5FCF86' : C.yellow))
      ;(wait.material as Lamp).color.set(now.go ? C.green : C.red)
      lit(wait, stood[0] * 0.7 + (now.go ? 0.5 : 0.12), now.go ? '#5FCF86' : C.red)
      glow.material.color.set(colour)
      glow.material.opacity = near * (0.16 + stood[0] * 0.3)
      spill.material.color.set(colour)
      spill.material.opacity = near * 0.2
    })
    let back = 0
    k.fit = (b, side, bend) => {
      back = b
      row.rotation.y = bend
      lane.position.z = -b
      post.position.set(1.95 * side, 0, -0.16)
      k.hot = [[0, 0.1, -0.85 - b], [1.95 * side, 1.3, -0.36]]
    }
    k.fit(0, 1, 0)
    k.onTouch.push((p) => {
      const from = Math.hypot(p.x, p.z + back + 0.85)
      if (p.z + back > -1.1 || from < 0.45 || from > 2.6) return void ((stood[0] = 1), k.sound(0))
      const i = nearest([1.99, 1.35, 0.71], from)
      step[i] = 1
      k.sound(i + 1)
    })
    put(k.play(12, [{ t: 0, x: -0.95, z: -1.05, turn: 0.35 }, { t: 7, x: -0.95, z: -1.05, turn: 0.35, do: 'reach' }, { t: 9, x: -0.95, z: -1.05, turn: 0.35 }]).group)
    put(k.adult(-1.35, -1.75, 0.3))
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
    const rung = k.heat(n, 1.1)
    k.onTouch.push((p) => {
      const i = Math.round(p.x + 4)
      if (i < 0 || i >= n || rung[i] > 0.75) return
      rung[i] = 1
      k.sound(i)
    })
    k.onPass.push((x) => k.touch(new THREE.Vector3(x, 0, 0)))
    k.hot.push([1, 0.07, 0], [2, 0.07, 0])
    k.play(11, [...tiles.map((_, i): Key => ({ t: i * 0.62, x: -4 + i, z: 0, do: 'hop', hit: [-4 + i, 0, 0] })), { t: 5.4, x: 4.4, z: 0.9 }, { t: 9.6, x: -4.4, z: 0.9 }], { kind: 1 })
    k.ticks.push(() => tiles.forEach((s, i) => {
      const w = rung[i]
      s.position.y = 0.03 + w * 0.035
      lit(s, w * 0.75, C.yellow)
      halos[i].scale.setScalar(1 + (1 - w) * 0.9)
      ;(halos[i].material as THREE.MeshBasicMaterial).opacity = w
    }))
    k.box(9.2, 0.46, 0.3, C.white, 0, 0, -1.25, { of: 'concrete' })
    k.box(9.3, 0.07, 0.4, C.stone, 0, 0.46, -1.25, { of: 'concrete' })
  },
  3(k) {
    tin(k, 6, 2.35, 0, -0.95)
    k.box(5.6, 0.4, 0.62, C.white, 0, 0, -0.42, { of: 'concrete' })
    k.box(2.3, 0.09, 0.52, C.yellow, -1.45, 0.4, -0.34, { of: 'wood', round: 0.03 })
    k.box(2.2, 0.2, 0.5, C.white, -1.45, 0, 0.18, { of: 'concrete' })
    // the shelves
    for (const x of [-2.65, -0.25]) k.box(0.05, 1.05, 0.26, C.red, x, 0.95, -0.76, { of: 'enamel' })
    for (const y of [0.95, 1.45, 1.96]) k.box(2.45, 0.045, 0.26, C.red, -1.45, y, -0.76, { of: 'enamel' })
    const shelf = [...books(k, -2.58, 31, 0.995, -0.76), ...books(k, -2.58, 14, 1.495, -0.76), ...books(k, -1.1, 11, 1.495, -0.76)]
    const out = k.heat(shelf.length, 3.5)
    k.ticks.push(() => shelf.forEach((b, i) => {
      const w = Math.min(1, out[i] * 3)
      b.position.z = -0.76 + w * 0.17
      b.rotation.x = w * 0.22
    }))
    // two enamel panels: a window for a child, and the same view for an adult
    const sees = k.heat(2, 4)
    ;[[0.75, 2.45, 1.05], [1.85, 2.3, 1.5]].forEach(([x, h, eye], j) => {
      k.box(0.86, h - 0.4, 0.09, C.red, x, 0.4, -0.7, { of: 'enamel' })
      k.disc(0.27, 0.27, C.white, x, eye, -0.645)
      const pane = k.disc(0.21, 0.21, '#CFE0E6', x, eye, -0.63, { of: 'glass', own: true })
      const rim = k.ring(0.24, 0.02, C.steel, x, eye, -0.61, { of: 'steel' })
      k.ticks.push(() => (lit(pane, sees[j] * 0.9), rim.scale.setScalar(1 + Math.max(0, sees[j] - 0.8) * 1.2)))
    })
    k.onTouch.push((p) => {
      if (p.x > 0.25) return void ((sees[p.x > 1.3 ? 1 : 0] = 1), k.sound(5))
      if (p.y < 0.8) return
      const i = shelf.reduce((b, m, j) => (Math.hypot(m.position.x - p.x, m.position.y - p.y) < Math.hypot(shelf[b].position.x - p.x, shelf[b].position.y - p.y) ? j : b), 0)
      out[i] = 1
      k.sound(i % 8)
    })
    k.hot.push([-1.45, 1.15, -0.5], [0.75, 1.05, -0.5])
    // the book it took, open on its knees
    const open = new Kit()
    for (const e of [-1, 1]) {
      open.box(0.16, 0.012, 0.22, C.red, e * 0.08, 0, 0, { ink: false }).rotation.z = e * 0.18
      open.box(0.145, 0.014, 0.2, C.white, e * 0.076, 0.012, 0, { ink: false }).rotation.z = e * 0.18
    }
    k.add(open.group)
    k.play(15, [{ t: 0, x: -2.6, z: 0.9 }, { t: 1.2, x: -1.95, z: 0.62 }, { t: 1.6, x: -1.95, z: 0.16, y: 0.2, turn: Math.PI, do: 'high' }, { t: 2.4, x: -1.95, z: 0.16, y: 0.2, turn: Math.PI, do: 'high', hit: [-1.9, 1.12, -0.7] }, { t: 3.4, x: -1.95, z: 0.16, y: 0.2, turn: 0 }, { t: 4.4, x: -1.3, z: -0.22, y: 0.0, turn: 0, do: 'sit' }, { t: 12.5, x: -1.3, z: -0.22, turn: 0, do: 'sit' }, { t: 13, x: -1.3, z: 0.6, turn: 0 }])
    k.onFilm.push((t) => {
      const f = t % 15
      open.group.visible = f > 3.2 && f < 12.4
      open.group.position.set(f < 4.4 ? -1.95 : -1.3, f < 4.4 ? 0.95 : 0.72, f < 4.4 ? 0.42 : 0.14)
    })
    k.play(9, [{ t: 0, x: 0.75, z: 0.7, turn: Math.PI }, { t: 1, x: 0.75, z: -0.2, turn: Math.PI, hit: [0.75, 1.05, -0.6] }, { t: 6, x: 0.75, z: -0.2, turn: Math.PI }, { t: 7, x: 0.75, z: 0.7, turn: 0, do: 'wave' }], { kind: 1 })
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
    // a hand that passes over it: the quills rise around the hand, and lie down again
    const ruffled: { x: number; y: number; t: number }[] = []
    let now = 0
    k.onTouch.push((p) => (ruffled.push({ x: p.x, y: p.y, t: now }), ruffled.splice(0, ruffled.length - 8), k.sound(Math.round((p.x + 0.7) * 4))))
    k.ticks.push((t) => {
      now = t
      for (const m of tiles) {
        let turn = 0
        for (const h of ruffled) {
          const age = t - h.t - Math.hypot(m.position.x - h.x, m.position.y - h.y) * 0.45
          if (age > 0 && age < 2.4) turn += Math.sin(Math.min(1, age * 3) * Math.PI * 0.5) * Math.exp(-age * 1.6) * 1.5
        }
        m.rotation.y = m.userData.back ? Math.min(1.35, turn) : 0
      }
    })
    k.hot.push([0.2, 1.3, -0.55])
    {
      const a = along([-0.45, 0, 0.45, 0.9], -0.12, 1.15, -0.65, { stay: 0.7, side: 0 })
      k.play(a.loop, a.keys)
    }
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
    const home = k.heat(1, 7)
    k.onTouch.push((p) => p.y > 0.6 && ((home[0] = 1), k.sound(4), k.sound(6)))
    k.ticks.push((t) => {
      const w = Math.min(1, home[0] * 5)
      lit(glass, w * 0.95 - 0.1)
      // the cat comes to the glass
      c.position.x = -0.24 + w * 0.2
      c.position.y = 0.93 + Math.max(0, Math.sin(Math.min(1, (1 - home[0]) * 9) * Math.PI)) * 0.12 * (home[0] > 0 ? 1 : 0)
      c.rotation.z = Math.sin(t * (1.1 + w * 5)) * 0.06
    })
    k.hot.push([0.1, 1.45, -0.5])
    seat(k, 1.3, -0.75, -0.28)
    cube(k, 0.95, 0.3, 0.3)
    k.play(12, [{ t: 0, x: 0.3, z: 1.4 }, { t: 1.3, x: 0.2, z: 0.15, turn: Math.PI, do: 'wave' }, { t: 2.2, x: 0.2, z: 0.15, turn: Math.PI, do: 'wave', hit: [0.1, 1.4, -0.6] }, { t: 7, x: 0.2, z: 0.15, turn: Math.PI, do: 'wave' }, { t: 8.5, x: 0.2, z: 0.15, turn: Math.PI }, { t: 9.5, x: 1.1, z: 1.2, turn: 0 }])
  },
  6(k) {
    k.box(3.2, 2.7, 0.2, C.white, 0, 0, -0.95, { of: 'plaster' })
    k.box(3.3, 0.07, 0.32, C.stone, 0, 2.7, -0.95, { of: 'concrete' })
    k.box(0.2, 2.1, 1.8, C.stone, 1.55, 0, 0, { of: 'plaster' })
    // the morning's light: it grows shorter until the gate shuts
    k.box(0.56, 1.8, 0.04, C.dark, -0.95, 0.5, -0.84, { of: 'enamel' })
    const bars = Array.from({ length: 10 }, (_, i) => k.box(0.46, 0.14, 0.03, C.yellow, -0.95, 0.55 + i * 0.17, -0.815, { own: true, round: 0.01 }))
    let from = 0
    let clock = 0
    k.onTouch.push((p) => p.x < -0.5 && p.y > 0.45 && p.z < -0.6 && ((from = ((p.y - 0.5) / 1.75) * 24 - clock), k.sound(Math.round((p.y - 0.5) * 4))))
    k.ticks.push((t) => {
      clock = t
      const gone = ((((t + from) % 24) + 24) % 24) / 24
      bars.forEach((b, i) => lit(b, i / 10 >= gone ? 0.7 : -0.12, C.yellow))
    })
    k.hot.push([-0.95, 1.2, -0.7], [0.55, 0.62, 0.42])
    seat(k, 2.7, 0.05, -0.55)
    k.box(1.4, 0.42, 0.42, C.green, 0.55, 0, 0.42, { of: 'enamel' })
    k.box(1.28, 0.03, 0.3, '#A8998A', 0.55, 0.41, 0.42, { ink: false })
    k.leaves(1.3, 0.34, 0.55, 0.43, 0.42, 11)
    k.play(14, [{ t: 0, x: -1.7, z: 1.2 }, { t: 1.4, x: -0.95, z: -0.1, turn: Math.PI, do: 'reach' }, { t: 3, x: -0.95, z: -0.1, turn: Math.PI }, { t: 4, x: -0.45, z: -0.42, turn: 0, do: 'sit' }, { t: 11.5, x: -0.45, z: -0.42, turn: 0, do: 'sit' }, { t: 12, x: -0.45, z: 0.4, turn: 0 }])
    k.play(20, [{ t: 0, x: 0.45, z: -0.42, turn: 0, do: 'sit' }, { t: 19.9, x: 0.45, z: -0.42, turn: 0, do: 'sit' }], { kind: 1 })
  },
  7(k) {
    tin(k, 5, 2.05, 0, -0.75)
    // the shelf's roof
    k.box(5.2, 0.09, 0.85, C.green, 0, 2.14, -0.48, { of: 'enamel' })
    for (let i = 0; i < 8; i++) k.box(0.02, 0.02, 0.85, C.leaf, -2.2 + i * 0.63, 2.23, -0.48, { ink: false })
    const looked = k.heat(5, 3)
    for (let i = 0; i < 5; i++) {
      const x = -1.8 + i * 0.9
      const eye = i === 3 ? 1.52 : 1.12
      k.box(0.62, 0.62, 0.06, C.white, x, eye - 0.31, -0.68, { of: 'enamel' })
      const pane = k.disc(0.2, 0.2, '#CFE0E6', x, eye, -0.64, { of: 'glass', own: true })
      const rim = k.ring(0.21, 0.025, i % 2 ? C.yellow : C.red, x, eye, -0.62, { of: 'enamel' })
      k.ticks.push(() => (lit(pane, looked[i] * 0.9), rim.scale.setScalar(1 + Math.max(0, looked[i] - 0.75) * 1.4)))
      if (i !== 3) k.box(0.58, 0.36, 0.5, C.yellow, x, 0, -0.22, { of: 'wood', round: 0.03 })
    }
    k.box(4.6, 0.05, 0.16, C.wood, 0, 0.72, -0.6, { of: 'wood' })
    k.onTouch.push((p) => {
      const i = nearest([-1.8, -0.9, 0, 0.9, 1.8], p.x)
      looked[i] = 1
      k.sound(i + 1)
    })
    k.hot.push([0, 1.12, -0.5])
    k.play(15, [{ t: 0, x: -2.4, z: 0.9 }, ...[-1.8, -0.9, 0].flatMap((x, i): Key[] => [{ t: 1 + i * 4, x, z: 0.4 }, { t: 1.5 + i * 4, x, z: -0.2, y: 0.36, turn: Math.PI, hit: [x, 1.12, -0.6] }, { t: 4 + i * 4, x, z: -0.2, y: 0.36, turn: Math.PI }, { t: 4.4 + i * 4, x, z: 0.4 }]), { t: 13.6, x: 0.4, z: 1, turn: 0 }])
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
    k.ticks.push((t, near) => dots.forEach((d, i) => d.scale.set(0.085 * (1 + wave(t * 0.4, i, 7) * 0.25 * near), 1, 0.085 * (1 + wave(t * 0.4, i, 7) * 0.25 * near))))
    // a token is set exactly where the hand touches the board
    const own = Array.from({ length: 16 }, (_, i) => {
      const g = new Kit()
      g.disc(0.09, 0.09, [C.yellow, C.red, C.green][i % 3], 0, 0, 0, { of: 'enamel' })
      g.disc(0.032, 0.032, C.white, 0, 0, 0.025, { ink: false })
      g.group.visible = false
      return k.add(g.group)
    })
    const fresh = k.heat(16, 0.5)
    let put = 0
    k.onTouch.push((p) => {
      if (p.z > -0.3 || p.y < 0.3 || p.y > 1.76 || p.x < -1.85 || p.x > 1.15) return
      own[put].position.set(p.x, p.y, -0.425)
      own[put].visible = true
      fresh[put] = 1
      k.sound(put)
      put = (put + 1) % own.length
    })
    k.ticks.push(() => own.forEach((d, i) => d.scale.setScalar(1 + fresh[i] * 1.6)))
    k.hot.push([-0.35, 1.05, -0.4])
    // the tray of tokens
    k.box(0.75, 0.68, 0.5, C.stone, 0.85, 0, 0.05, { of: 'concrete', round: 0.03 })
    const tray = k.box(0.7, 0.05, 0.46, C.red, 0.85, 0.7, 0.05, { of: 'enamel' })
    tray.rotation.x = 0.16
    ;[C.yellow, C.green, C.white, C.yellow, C.green, C.white].forEach((c, i) => k.tube(0.06, 0.035, c, 0.64 + (i % 3) * 0.21, 0.74 - Math.floor(i / 3) * 0.03, -0.04 + Math.floor(i / 3) * 0.17, { of: 'enamel' }))
    k.play(13, [{ t: 0, x: 0.8, z: 1.2 }, { t: 1, x: 0.8, z: 0.6, turn: Math.PI, do: 'low' }, { t: 2, x: 0.8, z: 0.6, turn: Math.PI }, { t: 3, x: 0.05, z: 0.02, turn: Math.PI, do: 'reach' }, { t: 3.6, x: 0.05, z: 0.02, turn: Math.PI, do: 'reach', hit: [0.05, 1.02, -0.45] }, { t: 4.6, x: 0.05, z: 0.02, turn: Math.PI }, { t: 5.6, x: 0.8, z: 0.6, turn: Math.PI, do: 'low' }, { t: 6.4, x: 0.8, z: 0.6, turn: Math.PI }, { t: 7.8, x: -0.85, z: 0.02, turn: Math.PI, do: 'reach' }, { t: 8.4, x: -0.85, z: 0.02, turn: Math.PI, do: 'reach', hit: [-0.85, 0.9, -0.45] }, { t: 11, x: -0.85, z: 0.02, turn: Math.PI }])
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
    const shown = k.heat(3, 3.2)
    k.onTouch.push((p) => {
      const i = nearest([-0.95, 0, 0.95], p.x)
      shown[i] = 1
      k.sound(i * 2 + 1)
    })
    k.ticks.push(() => {
      lit(lamp, 0.1 + Math.max(...shown) * 0.9)
      const lift = (i: number) => Math.sin(Math.min(1, shown[i] * 1.4) * Math.PI * 0.5) * 0.12
      pot.position.y = 0.92 + lift(0)
      pot.rotation.y = shown[0] * 9
      shell.position.y = 0.89 + lift(1)
      shell.rotation.y = shown[1] * 9
    })
    k.hot.push([-0.95, 1.1, 0.02], [0, 1.1, 0.02])
    k.box(0.62, 0.42, 0.03, C.green, 0.95, 1.72, -0.35, { of: 'enamel' })
    k.box(1.1, 0.18, 0.36, C.stone, -0.3, 0, 0.18, { of: 'concrete' })
    k.play(11, [{ t: 0, x: -1.6, z: 1.3 }, { t: 1.1, x: -0.3, z: 0.7 }, { t: 1.6, x: -0.3, z: 0.24, y: 0.18, turn: Math.PI, do: 'reach', hit: [0, 1, -0.1] }, { t: 4, x: -0.3, z: 0.24, y: 0.18, turn: Math.PI, do: 'reach', hit: [-0.95, 1, -0.1] }, { t: 7.5, x: -0.3, z: 0.24, y: 0.18, turn: Math.PI, do: 'wave' }, { t: 8.6, x: -0.3, z: 0.24, y: 0.18, turn: Math.PI }, { t: 9.2, x: -0.3, z: 0.9, turn: 0 }])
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
    const yellow = cube(k, 0.25, 0.35, 0.25, 0.05)
    // a lamp for the winter mornings
    k.tube(0.035, 2.5, C.dark, 1.85, 0, -0.75, { of: 'enamel' })
    const bulb = k.ball(0.17, C.glow, 1.85, 2.6, -0.75, { own: true })
    let on = 1
    k.onTouch.push((p) => p.x > 1.5 && ((on = 1 - on), k.sound(on ? 6 : 2)))
    const box = k.heat(1, 0.8)
    k.onTouch.push((p) => Math.hypot(p.x - 0.25, p.z - 0.35) < 0.5 && ((box[0] = 1), k.sound(3)))
    k.ticks.push(() => (lit(bulb, 0.75 * on), (yellow.position.y = 0.275 + Math.sin(box[0] * Math.PI) * 0.06)))
    k.hot.push([1.85, 1.3, -0.65], [0.25, 0.6, 0.6])
    k.play(20, [{ t: 0, x: 0.9, z: -0.5, turn: 0.3, do: 'sit' }, { t: 19.9, x: 0.9, z: -0.5, turn: 0.3, do: 'sit' }], { colour: C.adult, tall: 1.7, bag: false })
    k.play(10, [{ t: 0, x: -0.9, z: 0.5 }, { t: 1, x: -0.4, z: 0.4, do: 'hop' }, { t: 1.6, x: 0.25, z: 0.35, y: 0.5, turn: 0.4, do: 'wave', hit: [0.25, 0.5, 0.35] }, { t: 4, x: 0.25, z: 0.35, y: 0.5, do: 'hop' }, { t: 4.6, x: 0.9, z: 0.5, turn: Math.PI, do: 'reach' }, { t: 6.5, x: 0.9, z: 0.5, turn: Math.PI }])
  },
  11(k) {
    k.box(4.7, 0.05, 1.9, '#EFE9DE', 0, 0, 0.1, { of: 'concrete' })
    seat(k, 4.5, 0, -0.5, 0.55)
    for (const y of [0.55, 0.75]) k.box(4.5, 0.14, 0.05, C.wood, 0, y, -0.83, { of: 'wood' })
    for (const x of [-2, -0.7, 0.7, 2]) k.box(0.06, 0.92, 0.06, C.dark, x, 0, -0.88, { of: 'enamel' })
    ;[[-2, 0.35, 0.1], [-1.45, 0.75, 0.5], [-0.85, 0.4, -0.2], [0.75, 0.75, 0.3], [1.3, 0.35, -0.1], [1.85, 0.75, 0.6]].forEach(([x, z, a], i) => {
      const m = cube(k, x, z, a, 0.05)
      const up = k.heat(1, 0.7)
      k.onTouch.push((p) => Math.hypot(p.x - x, p.z - z) < 0.42 && ((up[0] = 1), k.sound(i)))
      k.ticks.push(() => ((m.position.y = 0.275 + Math.sin(up[0] * Math.PI) * 0.07), (m.rotation.z = Math.sin(up[0] * Math.PI * 2) * 0.06)))
    })
    k.hot.push([-1.45, 0.62, 0.78], [0.75, 0.62, 0.78])
    k.play(12, [{ t: 0, x: -2.5, z: 0.9, do: 'hop' }, { t: 0.7, x: -2, z: 0.35, y: 0.5, do: 'hop', hit: [-2, 0.5, 0.35] }, { t: 1.4, x: -1.45, z: 0.75, y: 0.5, do: 'hop', hit: [-1.45, 0.5, 0.75] }, { t: 2.1, x: -0.85, z: 0.4, y: 0.5, do: 'hop', hit: [-0.85, 0.5, 0.4] }, { t: 2.8, x: -0.1, z: 0.7 }, { t: 3.6, x: 0.2, z: 0.6, do: 'hop' }, { t: 4.2, x: 0.75, z: 0.75, y: 0.5, do: 'hop', hit: [0.75, 0.5, 0.75] }, { t: 4.9, x: 1.3, z: 0.35, y: 0.5, do: 'hop', hit: [1.3, 0.5, 0.35] }, { t: 5.6, x: 1.85, z: 0.75, y: 0.5, turn: 0, do: 'wave', hit: [1.85, 0.5, 0.75] }, { t: 7.5, x: 1.85, z: 0.75, y: 0.5, do: 'hop' }, { t: 8.2, x: 1.6, z: 1.3 }])
    k.play(20, [{ t: 0, x: 0.2, z: -0.4, turn: 0.2, do: 'sit' }, { t: 19.9, x: 0.2, z: -0.4, turn: 0.2, do: 'sit' }], { kind: 1 })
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
    // four leaves on two pairs of hinges: they fold to the posts, and the street is open to feet
    let [want, fold] = [0, 0]
    k.onTouch.push(() => ((want = 1 - want), k.sound(want ? 5 : 1)))
    k.ticks.push(() => {
      fold += (want - fold) * 0.045
      const a = fold * 1.42
      const w = 1.05
      leaves.forEach((l, i) => {
        const side = i < 2 ? -1 : 1
        const outer = i === 0 || i === 3
        l.rotation.y = (outer ? 1 : -1) * side * a
        const reach = Math.cos(a) * w
        l.position.x = side * (2.12 - reach * (outer ? 0.5 : 1.5))
        l.position.z = Math.sin(a) * w * 0.5
      })
    })
    k.hot.push([-0.55, 1.2, 0.12], [0.55, 1.2, 0.12])
    k.play(14, [{ t: 0, x: -0.9, z: 1.5, turn: Math.PI }, { t: 0.8, x: -0.3, z: 0.7, turn: Math.PI, do: 'reach' }, { t: 1.4, x: -0.3, z: 0.7, turn: Math.PI, do: 'reach', hit: [0, 1, 0] }, { t: 3.2, x: -0.3, z: 0.7, turn: Math.PI }, { t: 5.2, x: 0, z: -1.5, turn: 0, do: 'wave' }, { t: 7.5, x: 0, z: -1.5, turn: 0 }, { t: 9.5, x: 0, z: 1.2, turn: Math.PI, do: 'reach' }, { t: 10, x: 0, z: 1.2, turn: Math.PI, hit: [0, 1, 0] }])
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
      // a beat on it is heard at once; when the hands rest, the pole gives the rhythm back and finishes it
      const beat = k.heat(1, 0.35)
      const back = k.heat(1, 0.9)
      let [now, heard, answer]: [number, number[], number[]] = [0, [], []]
      k.onTouch.push((p) => {
        if ((p.x > 0) !== (x > 0)) return
        beat[0] = 1
        answer = []
        heard.push(now)
        k.sound(j * 2 + (heard.length % 3), 'drum')
      })
      k.ticks.push((t) => {
        now = t
        if (heard.length && t - heard[heard.length - 1] > 0.8) {
          const first = heard[0]
          const end = Math.min(3, heard[heard.length - 1] - first)
          answer = [...heard.slice(-8).map((h) => t + Math.min(3, h - first)), t + end + 0.35, t + end + 0.55, t + end + 0.95]
          heard = []
        }
        while (answer.length && answer[0] <= t) {
          answer.shift()
          back[0] = 1
          k.sound(4 + j * 2 + (answer.length % 3))
        }
        drum.scale.set(1 + beat[0] * 0.1, 1 - beat[0] * 0.04, 1 + beat[0] * 0.1)
        rings.forEach((r, i) => {
          const p = Math.max(0, 1 - back[0] - i * 0.12)
          r.scale.setScalar(0.85 + p * 1.2)
          r.position.y = 1.24 + p * 1.3
          ;(r.material as THREE.MeshBasicMaterial).opacity = back[0] > 0 ? Math.max(0, back[0] - i * 0.2) : 0
        })
      })
      k.hot.push([x, 1, 0.34])
      const rhythm = j ? [5.4, 5.7, 6.2, 6.5] : [1.2, 1.5, 1.8, 2.3]
      k.play(9.5, [{ t: 0, x: x - 0.06, z: 0.52, turn: Math.PI, do: j ? 'idle' : 'drum' }, ...rhythm.map((t): Key => ({ t, x: x - 0.06, z: 0.52, turn: Math.PI, do: 'drum', hit: [x, 1, 0.26] })), { t: rhythm[3] + 0.4, x: x - 0.06, z: 0.52, turn: Math.PI, do: 'idle' }], { kind: j })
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
    // a pat sends the light running along the row; whoever catches it lights them all
    let [at, last, won] = [-1, 0, -9]
    const hot = k.heat(6, 0.9)
    let now = 0
    k.onTouch.push((p) => {
      const i = nearest(caps.map((c) => c.cap.position.x), p.x)
      if (at >= 0 && Math.abs(i - at) < 0.8 && now - last > 0.05) return void ((won = now), (at = -1), [0, 2, 4, 7].forEach((n) => k.sound(n)))
      at = i
      last = now
      hot[i] = 1
      k.sound(i)
    })
    k.ticks.push((t, near) => {
      now = t
      if (at >= 0 && t - last > 0.42) {
        last = t
        at = at < 5 ? at + 1 : -1
        if (at >= 0) hot[at] = 1
      }
      const joy = t - won < 1.8 ? 0.5 + 0.5 * Math.sin(t * 16) : 0
      caps.forEach(({ cap, halo }, i) => {
        const w = Math.max(hot[i], joy)
        ;(cap.material as Lamp).color.set(w > 0.25 ? (joy ? '#8FE0A6' : C.yellow) : '#E9E5DC')
        // it breathes slowly, like a button that waits
        lit(cap, w * 0.95 + (0.12 + 0.12 * Math.sin(t * 1.6 + i)) * near, joy ? '#5FCF86' : C.yellow)
        cap.position.y = 0.69 - hot[i] * 0.03
        halo.scale.setScalar(1 + w * 0.7)
        ;(halo.material as THREE.MeshBasicMaterial).opacity = w
      })
    })
    k.hot.push([-1.5, 0.95, 0.1], [0.5, 0.95, 0.1])
    k.play(9, [{ t: 0, x: -2.9, z: 0.55, turn: Math.PI, do: 'low' }, { t: 0.8, x: -2.55, z: 0.45, turn: Math.PI, do: 'low', hit: [-2.5, 0.8, 0] }, { t: 1, x: -2.4, z: 0.5 }, { t: 2.7, x: 2.3, z: 0.5, turn: Math.PI, do: 'low' }, { t: 2.95, x: 2.35, z: 0.45, turn: Math.PI, do: 'low', hit: [2.5, 0.8, 0] }, { t: 4, x: 2.35, z: 0.5, turn: 0, do: 'wave' }, { t: 6, x: 2.35, z: 0.7 }])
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
    const seatMark = mergeGeometries([oval(0.15, 0.19).translate(-0.13, 0, 0), oval(0.15, 0.19).translate(0.13, 0, 0)])
    const pale = '#D9B99A'
    const marks = [flat(seatMark, pale, -0.2, 0.02), ...Array.from({ length: 7 }, (_, i) => flat(i % 3 === 2 ? sole.clone() : hand.clone(), pale, 0, 0))]
    const warm = k.heat(marks.length, 11)
    warm[0] = 0.8
    let put = 0
    // whatever is touched turns pale, and is forgotten slowly
    k.onTouch.push((p) => {
      if (p.y > 0.75 || p.y < 0.3) return
      put = (put % 7) + 1
      marks[put].position.set(Math.max(-1.25, Math.min(1.25, p.x)), 0.478, Math.max(-0.18, Math.min(0.2, p.z)))
      marks[put].rotation.y = Math.sin(put * 5) * 0.4
      warm[put] = 1
      k.sound(put)
    })
    k.ticks.push(() => marks.forEach((m, i) => ((m.visible = warm[i] > 0.01), ((m.material as Lamp).transparent = true), ((m.material as Lamp).opacity = Math.min(1, warm[i] * 1.5)))))
    k.hot.push([0.5, 0.56, 0.05])
    k.play(15, [{ t: 0, x: -0.9, z: 1.2 }, { t: 1.2, x: -0.2, z: 0.5, turn: 0 }, { t: 1.7, x: -0.2, z: 0.06, y: -0.02, turn: 0, do: 'sit' }, { t: 5.6, x: -0.2, z: 0.06, y: -0.02, turn: 0, do: 'sit' }, { t: 6.1, x: -0.2, z: 0.62, turn: Math.PI }, { t: 7.4, x: 0.55, z: 0.5, turn: Math.PI, do: 'low' }, { t: 8, x: 0.55, z: 0.5, turn: Math.PI, do: 'low', hit: [0.6, 0.48, 0.08] }, { t: 9.4, x: 0.55, z: 0.5, turn: Math.PI, do: 'idle' }, { t: 12, x: 0.9, z: 0.9, turn: Math.PI }])
    k.onFilm.push((t) => t % 15 > 1.8 && t % 15 < 5.8 && (warm[0] = 1))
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
    // closed, until a child is in front of it
    const near = k.heat(flowers.length, 9)
    const open = new Float32Array(flowers.length)
    const wake = (i: number) => {
      if (near[i] < 0.6) k.sound(i)
      near[i] = 1
    }
    k.onTouch.push((p) => wake(flowers.reduce((b, f, i) => (Math.hypot(f.position.x - p.x, f.position.y - p.y) < Math.hypot(flowers[b].position.x - p.x, flowers[b].position.y - p.y) ? i : b), 0)))
    k.onPass.push((x) => flowers.forEach((f, i) => Math.abs(f.position.x - x) < 0.5 && wake(i)))
    k.ticks.push((t) => flowers.forEach((f, i) => {
      open[i] += ((near[i] > 0.05 ? 1 : 0) - open[i]) * 0.07
      f.scale.setScalar(0.28 + 0.72 * open[i])
      f.rotation.z = (1 - open[i]) * 2.2 + Math.sin(t * 0.7 + i) * 0.12
    }))
    k.hot.push([0.3, 0.8, 0.02], [1.35, 0.98, 0.02])
    k.play(12, [{ t: 0, x: -3.1, z: 0.5 }, ...flowers.slice(0, 7).map((f, i): Key => ({ t: 0.7 + i * 0.95, x: f.position.x, z: 0.45, hit: [f.position.x, f.position.y, 0] })), { t: 7.6, x: 3, z: 0.4, turn: Math.PI, do: 'reach', hit: [3.15, 1.35, 0] }, { t: 10, x: 3, z: 0.4, turn: 0 }])
  },
  104(k) {
    k.box(7.2, 0.05, 1.4, C.yellow, 0, 0, 0, { of: 'concrete' })
    for (let i = 0; i < 12; i++) k.box(0.05, 0.012, 1.2, C.white, -3.3 + i * 0.6, 0.05, 0, { ink: false })
    tin(k, 7.2, 2.15, 0, -0.85, '#DADDDA')
    const looked = k.heat(3, 3)
    ;[-2.4, 0, 2.4].forEach((x, i) => {
      k.disc(0.36, 0.42, C.green, x, 1.12, -0.79, { of: 'enamel' })
      const pane = k.disc(0.27, 0.33, '#CFE0E6', x, 1.12, -0.765, { of: 'glass', own: true })
      k.ticks.push(() => lit(pane, looked[i] * 0.9))
    })
    const lights: THREE.Mesh[] = []
    for (let i = 0; i < 8; i++) {
      const x = -3.4 + i * 0.97
      k.tube(0.045, 0.9, C.yellow, x, 0, 0.66, { of: 'enamel' })
      lights.push(k.ball(0.065, C.white, x, 0.94, 0.66, { own: true }))
      if (i) for (const y of [0.42, 0.78]) k.rod(0.018, [x - 0.97, y, 0.66], [x, y, 0.66], C.yellow, { of: 'enamel' })
    }
    // the row lights up beside whoever walks through
    const lamps = k.heat(8, 2.4)
    const by = (x: number) => {
      const i = nearest(lights.map((l) => l.position.x), x)
      if (lamps[i] < 0.7) k.sound(i)
      lamps[i] = 1
    }
    k.onPass.push(by)
    k.onTouch.push((p) => (p.z < -0.5 ? ((looked[nearest([-2.4, 0, 2.4], p.x)] = 1), k.sound(6)) : by(p.x)))
    k.ticks.push(() => lights.forEach((l, i) => lit(l, lamps[i] * 0.95, C.yellow)))
    k.hot.push([0, 1.12, -0.6], [0.48, 0.94, 0.75])
    // the roof over the way
    for (const x of [-3.4, 0, 3.4]) k.box(0.09, 2.75, 0.09, C.white, x, 0, -0.98, { of: 'enamel' }), k.rod(0.03, [x, 2.2, -0.95], [x, 2.72, 0.35], C.white, { of: 'enamel' })
    k.box(7.3, 0.08, 1.6, C.yellow, 0, 2.72, -0.25, { of: 'enamel' })
    k.play(12, [{ t: 0, x: -3.5, z: 0.05 }, ...[-2.4, -1.2, 0].map((x, i): Key => ({ t: 1 + i, x, z: 0, hit: [x, 0.9, 0.6] })), { t: 3.4, x: 0, z: -0.35, y: 0.02, turn: Math.PI, hit: [0, 1.1, -0.8] }, { t: 6, x: 0, z: -0.35, y: 0.02, turn: Math.PI }, ...[1.2, 2.4, 3.4].map((x, i): Key => ({ t: 7 + i, x, z: 0, hit: [x, 0.9, 0.6] }))])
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
    const swung = k.heat(1, 3)
    k.onTouch.push((p) => ((swung[0] = 1), k.sound(p.x > 0.4 ? 7 : 4), k.sound(p.x > 0.4 ? 4 : 2)))
    k.ticks.push((t) => (sign.rotation.x = Math.sin(t * 1.3) * 0.05 + Math.sin(t * 8) * swung[0] * 0.45))
    k.hot.push([1.75, 1.65, 0.1], [-0.72, 0.8, 0])
    // fruit, at the height of a child
    for (const [x, c] of [[-1.35, C.red], [-0.72, C.child], [-0.1, C.leaf]] as const) {
      const crate = k.box(0.56, 0.2, 0.4, C.wood, x, 0.42, -0.3, { of: 'wood' })
      crate.rotation.x = 0.2
      k.box(0.5, 0.4, 0.34, C.wood, x, 0, -0.33, { of: 'wood' })
      for (let i = 0; i < 12; i++) k.ball(0.058, c, x - 0.19 + (i % 4) * 0.125, 0.665 - Math.floor(i / 4) * 0.026, -0.43 + Math.floor(i / 4) * 0.12, { of: 'enamel' })
    }
    k.play(12, [{ t: 0, x: -0.4, z: 1.4 }, { t: 1.4, x: 0.8, z: 0.35, turn: Math.PI, do: 'wave', hit: [1.75, 1.65, 0] }, { t: 4.5, x: 0.8, z: 0.35, turn: Math.PI, do: 'reach' }, { t: 6, x: 0.8, z: 0.35, turn: Math.PI }, { t: 7.4, x: -0.72, z: 0.4, turn: Math.PI, do: 'low' }, { t: 9.5, x: -0.72, z: 0.4, turn: Math.PI }])
    k.adult(1.3, -0.25, -0.3)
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
      const sung = k.heat(1, 2.4)
      k.onTouch.push((q) => nearest([-1.45, -0.87, 0.87], q.x) === i && ((sung[0] = 1), k.sound(i * 2 + 1)))
      k.ticks.push(() => {
        const p = 1 - sung[0]
        n.group.position.set(x + Math.sin(p * 5) * 0.08, 0.85 + p * 1, -0.3)
        n.group.scale.setScalar(Math.max(0.001, Math.sin(p * Math.PI)))
        n.group.rotation.z = Math.sin(p * 6) * 0.15
        lit(lights[i], sung[0] ? Math.max(0, 1 - p * 2) * 0.95 : 0.05, C.yellow)
      })
    })
    k.hot.push([-1.45, 0.48, 0], [0.87, 0.48, 0])
    {
      const a = along([-1.45, -0.87, 0.87], 0.22, 0.45, -0.1, { do: 'low', stay: 1.2 })
      k.play(a.loop, a.keys)
    }
  },
  109(k) {
    stones(k, -2.4, 7, -0.45)
    k.leaves(3.8, 0.3, -0.4, 0.0, -0.85, 16)
    // the letter box, and the groove the marbles run in
    const letters = k.box(0.98, 0.62, 0.6, C.red, 1.2, 0.08, 0.15, { of: 'enamel', round: 0.04 })
    k.box(1.06, 0.06, 0.68, '#EDA9AD', 1.2, 0.7, 0.15, { of: 'enamel' })
    k.box(0.42, 0.05, 0.03, C.dark, 1.2, 0.5, 0.455)
    k.ring(0.075, 0.016, C.bronze, 1.2, 0.3, 0.46, { of: 'bronze' })
    for (const x of [0.85, 1.55]) k.box(0.12, 0.09, 0.5, C.dark, x, 0, 0.15, { of: 'enamel' })
    const run: [number, number, number][] = [[-2.2, 0.72, 0.1], [-1, 0.58, 0.2], [0.1, 0.44, 0.24], [0.72, 0.36, 0.2]]
    const curve = new THREE.CatmullRomCurve3(run.map((p) => new THREE.Vector3(...p)))
    for (const z of [-0.055, 0.055]) k.solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(run.map(([x, y, w]) => new THREE.Vector3(x, y, w + z))), 40, 0.016, 8), C.steel, [0, 0, 0], { of: 'steel', ink: false })
    for (const [x, y, z] of [[-1.9, 0.68, 0.12], [-0.8, 0.55, 0.21], [0.25, 0.42, 0.24]]) k.rod(0.018, [x, 0, z], [x, y - 0.02, z], C.steel, { of: 'steel' })
    const marbles = ['#7FAFD0', C.yellow, C.red, '#8CC3A0'].map((c) => k.ball(0.06, c, 0, 0, 0, { of: 'glass' }))
    // a marble is let go at the top, and rings when it lands in the box
    const rolls = marbles.map(() => -1)
    const rang = k.heat(1, 0.8)
    let [next, was] = [0, 0]
    k.onTouch.push(() => ((rolls[next] = 0), (next = (next + 1) % marbles.length), k.sound(1)))
    k.ticks.push((t) => {
      const dt = Math.min(0.1, t - was)
      was = t
      rolls.forEach((p, i) => p >= 0 && (rolls[i] = p + dt * 0.42) >= 1 && ((rolls[i] = -1), (rang[0] = 1), k.sound(5), k.sound(7)))
      letters.scale.setScalar(1 + Math.sin(rang[0] * Math.PI) * 0.035)
    })
    k.hot.push([-1.9, 0.9, 0.15])
    k.ticks.push(() => marbles.forEach((m, i) => {
      const p = Math.max(0, rolls[i])
      m.visible = rolls[i] >= 0
      curve.getPoint(p * p * 0.5 + p * 0.5, m.position)
      m.position.y += 0.05
      m.rotation.z = -p * 30
    }))
    ;[['#7FAFD0', -0.7, 0.62], [C.yellow, -0.45, 0.75], [C.red, 0.45, 0.7]].forEach(([c, x, z]) => k.ball(0.06, c as string, x as number, 0.06, z as number, { of: 'glass' }))
    k.play(10, [{ t: 0, x: -2.8, z: 1.1 }, { t: 1, x: -2.05, z: 0.55, turn: Math.PI, do: 'reach' }, { t: 1.6, x: -2.05, z: 0.55, turn: Math.PI, do: 'reach', hit: [-2.1, 0.75, 0.1] }, { t: 2, x: -1.9, z: 0.65 }, { t: 4.4, x: 1.1, z: 0.95, turn: Math.PI, do: 'low' }, { t: 7, x: 1.1, z: 0.95, turn: 0, do: 'wave' }, { t: 8, x: 0.8, z: 1.2 }])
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
