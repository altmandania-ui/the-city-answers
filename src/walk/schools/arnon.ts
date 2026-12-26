// ארנון, דוד ילין 11, as it stands: a white house of classrooms on columns, with ochre and green in its windows, and the hall of 2022
// across the yard behind its white blades. The outlines are the city's; the bays, the colours and the yard were read off three
// photographs of September 2022 and the city's photos from above of 2023 to 2026, looked at and not kept. What no photograph shows
// (the walls to the north and the west, what is behind the glass, the height of the sails) is drawn after the rest.
import * as THREE from 'three'
import type { P2 } from '../../find/api'
import { far } from '../ground'
import { C } from '../kit'
import { crownOf, placed, roll, type Setter } from '../stagehand'
import { Class, Cloth, GAMES, Net, basket, bell, bench, fountain, goal, grit, hands, letters, mural, pavers, pin, round, sails, slide, type Act, type Piece } from '../yard'
import { Mass, skins, type Hole, type V3 } from './mass'

const WHITE = '#F4F2EC'
const GREY = '#B4B1AA'
const STONE = '#CAC7C0'
const OCHRE = '#E3A21C'
/** the paint of the court */
const SUNNY = '#E6B71F'
const GREEN = '#A3AD22'
const BRONZE = '#6E6A61'

/** a corner and the way east from it: x to the east along a house, z to the south */
const frame = (at: P2, dir: P2) => {
  const n = Math.hypot(...dir)
  const [x, z] = [dir[0] / n, dir[1] / n]
  return { on: (u: number, v: number): P2 => [at[0] + x * u - z * v, at[1] + z * u + x * v], turn: Math.atan2(-z, x) }
}
const HOUSE = frame([9.3, 7.4], [0.971, 0.239])
const HALL = frame([25.7, -18.3], [33.4, 4.2])
/** where the walk goes through the gate, how far under the house the fence stands, and its end on the side of the yard */
const [DOOR0, DOOR1, BACK, SIDE] = [1.9, 5.2, -3.3, 6.9]

/** the slab of the courts: no tree stands on it in the photographs */
export const SLAB: P2[] = [[31.9, -6.3], [62.1, -4.3], [60.5, 15.6], [31.6, 12]]

export function arnon(group: THREE.Group, set: Setter, hole: (ring: P2[]) => void, fence: P2[], ring: P2[], gate: P2) {
  const skin = skins()
  const net = new Net()
  const kids = new Class(group)
  classrooms(group, skin)
  hall(group, skin)
  sheds(group, skin)

  // ---- the ground, as it is seen from above
  const lay = new Cloth()
  lay.poly(ring, '#E2CBAA')
  lay.done(group, -8, pavers(), 2.4)
  const c = new Cloth()
  // the red earth the trees stand in, along the street and to the east
  c.poly([[23.4, 12.6], [31.6, 12.6], [60.6, 16.2], [62.2, -4.6], [70.9, -4], [69.9, 22.6], [17.4, 12.4]], '#A4552E')
  // artificial grass beside the hall
  c.poly([HALL.on(35, -21.5), HALL.on(38.6, -21.5), HALL.on(38.6, 1), HALL.on(35, 1)], '#6C8E3E')
  // rubber under the slides, asphalt under the balls
  c.poly([[23.2, -8.4], [31.9, -7.4], [31.7, 12.2], [21.8, 11.4]], '#B49A72')
  const slab = SLAB
  c.poly(slab, '#D2BD9D')
  c.line(slab, 0.24, '#8C5A46', true)
  c.poly([[17.5, -11.9], [52.3, -7.7], [52, -6.2], [17.4, -10.4]], SUNNY)
  c.poly([[52.2, -8], [64.4, -6.4], [64, -4.1], [52, -5.4]], '#BC8E50')
  const LINE = '#EFEDE4'
  /** half a court each way: the keys, the bows and the suns under the baskets */
  const court = (a: P2, b: P2, d: P2) => {
    const [w, h] = [far(a, b), far(a, d)]
    const on = (u: number, v: number): P2 => [a[0] + ((b[0] - a[0]) * u) / w + ((d[0] - a[0]) * v) / h, a[1] + ((b[1] - a[1]) * u) / w + ((d[1] - a[1]) * v) / h]
    const m = w / 2
    for (const s of [0, 1]) {
      const v = (y: number) => (s ? h - y : y)
      const bow = (r: number, y: number, n = 26) => Array.from({ length: n + 1 }, (_, i): P2 => on(m + Math.cos((i / n) * Math.PI) * r, v(y + Math.sin((i / n) * Math.PI) * r * (r > 3 ? 0.98 : 1))))
      const arc = bow(m, 1.95)
      c.poly([on(0, v(0)), on(w, v(0)), ...arc], '#99968B')
      c.poly([on(m - 2.45, v(0)), on(m + 2.45, v(0)), on(m + 2.45, v(5.1)), on(m - 2.45, v(5.1))], '#D2BD9D')
      c.disc(on(m, v(5.1)), 1.72, SUNNY, ...((x) => (s ? [x - Math.PI, x] : [x, x + Math.PI]))(Math.atan2(b[1] - a[1], b[0] - a[0])) as [number, number], 20)
      c.line([on(0, v(0)), ...arc.slice().reverse(), on(w, v(0))], 0.07, LINE)
      c.line([on(m - 2.45, v(0)), on(m - 2.45, v(5.1)), on(m + 2.45, v(5.1)), on(m + 2.45, v(0))], 0.07, LINE)
      c.line(bow(1.72, 5.1, 18), 0.07, LINE)
    }
    c.line([a, b, on(w, h), d], 0.08, LINE, true)
  }
  court([35.1, -4.9], [45.7, -3.7], [33.6, 9.6])
  court([48, -3.4], [58.6, -2.1], [46.5, 11.1])
  c.disc([46.1, 3.8], 1.02, SUNNY)
  // two games beside the way in: ours, the photos have none there
  GAMES[0].draw(c, [17.7, -6.9], [0.2, -0.98])
  GAMES[1].draw(c, [18.7, -0.9], [1, 0])
  c.done(group, -6, grit(), 2.6)

  // ---- the fence: steel wire in frames. Under the house it stands back behind the columns, and there is the gate
  const m = new Mass()
  const H = 2.05
  const run = (a: P2, b: P2) => {
    net.run(m, a, b, H, BRONZE)
    const n = Math.ceil(far(a, b))
    for (let i = 0; i < n; i++) fence.push([a[0] + ((b[0] - a[0]) * (i + 0.5)) / n, a[1] + ((b[1] - a[1]) * (i + 0.5)) / n])
  }
  const h = HOUSE.on
  run(h(-9.2, BACK), h(-6.9, BACK))
  run(h(-3.4, BACK), h(DOOR0, BACK))
  run(h(DOOR1, BACK), h(SIDE, BACK))
  const [sw, , se, ne, n2, nw] = [ring[1], null, ring[2], ring[3], ring[4], ring[0]]
  const street = (x: number): P2 => [x, sw[1] + ((x - sw[0]) * (se[1] - sw[1])) / (se[0] - sw[0])]
  const corner = street(h(SIDE, 3)[0])
  run(h(SIDE, BACK), corner)
  run(corner, se)
  run(se, ne)
  run(ne, n2)
  run(n2, nw)
  run(nw, h(-27.6, -1.5))
  run(h(-27.6, -1.5), h(-21.2, -1.5))
  // the leaves stand open; the edge of the inner one is yellow
  const leaf = (at: P2, to: P2, edge: string) => {
    net.panel(m, at, to, H, BRONZE)
    m.wall(at, to)
    const n = far(at, to)
    m.box('metal', n - 0.04, n + 0.02, 0.05, H, -0.03, 0.03, edge)
  }
  leaf(h(-6.9, BACK), h(-6.7, BACK - 1.7), OCHRE)
  leaf(h(-3.4, BACK), h(-3.6, BACK - 1.7), OCHRE)
  leaf(h(DOOR0, BACK), h(DOOR0 - 0.25, BACK - 1.6), OCHRE)
  leaf(h(DOOR1, BACK), h(DOOR1 + 0.25, BACK - 1.6), OCHRE)
  // a long bench of wood along the fence, where one waits
  m.wall(h(SIDE - 0.35, 2.4), h(SIDE - 0.35, BACK + 0.3))
  const wait = far(h(SIDE - 0.35, 2.4), h(SIDE - 0.35, BACK + 0.3))
  for (let i = 0; i < 4; i++) m.box('wood', 0, wait, 0.06 + i * 0.1, 0.14 + i * 0.1, 0.24, 0.27, '#A8693F')
  for (let i = 0; i < 4; i++) m.box('wood', 0, wait, 0.44, 0.48, -0.26 + i * 0.13, -0.15 + i * 0.13, '#B97B4B')

  // ---- the yard
  const put = (at: P2, turn: number, y = 0) => m.at.copy(placed(at[0], y, at[1], turn))
  const down = Math.atan2(-1.5, 14.5) // the courts lean a little
  for (const [at, turn] of [[[40.6, -5.9], down], [[53.7, -4.3], down], [[38.9, 11.9], down + Math.PI], [[51.7, 13.4], down + Math.PI]] as [P2, number][]) put(at, turn), basket(m), hole(square(at, 0.8))
  for (const [at, turn] of [[[32.9, 2.4], Math.PI / 2 + down], [[60.7, 5.4], down - Math.PI / 2]] as [P2, number][]) put(at, turn), goal(m, net), hole(square(at, 1.7))
  const wall = (x: number): P2 => HALL.on(x, 4.3)
  for (const x of [14.8, 19.6, 24.4]) put(wall(x), -HALL.turn * -1), bench(m, 3), hole(square(wall(x), 1.5))
  put(HALL.on(28.4, 1.4), HALL.turn), fountain(m), hole(square(HALL.on(28.4, 1.4), 0.6))
  // logs of wood at the corner of the streets
  for (let i = 0; i < 34; i++) {
    const t = i / 33
    const at: P2 = [64.6 + Math.sin(t * 2.4) * 1.7, -1.5 + t * 17]
    m.at.copy(placed(at[0], 0, at[1]))
    m.rod('wood', [0, 0, 0], [0, 0.34 + roll(i) * 0.16, 0], 0.15, '#B08A5C', 9)
    m.box('wood', -0.1, 0.1, 0.3, 0.345 + roll(i) * 0.16, -0.1, 0.1, '#D9BC8C', 'b')
  }
  // the lights of the court
  for (const at of [[34.2, 13.6], [61.6, 16.6]] as P2[]) {
    m.at.copy(placed(at[0], 0, at[1], down + Math.PI))
    m.rod('metal', [0, 0, 0], [0, 9, 0], 0.11, '#8E9496', 9, 0.07)
    m.box('metal', -1.1, 1.1, 8.95, 9.03, -0.04, 0.04, '#8E9496')
    for (const x of [-0.85, -0.3, 0.3, 0.85]) m.box('metal', x - 0.2, x + 0.2, 8.72, 9.12, 0.05, 0.17, '#3C4246')
  }
  // the slides
  const [T1, T2, T3]: P2[] = [[28.6, 5], [27.7, 0.9], [27.4, -3.6]]
  put(T1, 0), slide(m, '#E8792B', 1.5)
  put(T2, -Math.PI / 2)
  const green = slide(m, '#7DB92F', 1.7, true)
  put(T3, -Math.PI / 2), slide(m, '#E8792B', 1.35)
  // a net to climb between the towers
  m.at.identity()
  for (let i = 0; i <= 5; i++) m.rod('metal', [28.35, 0.25 + i * 0.3, 1.45], [28.35, 0.25 + i * 0.3, 4.45], 0.014, '#2F6FA8', 4)
  for (let i = 0; i <= 8; i++) m.rod('metal', [28.35, 0.05, 1.45 + i * 0.375], [28.35, 1.85, 1.45 + i * 0.375], 0.014, '#2F6FA8', 4)
  m.rod('metal', [28.35, 1.9, 1.4], [28.35, 1.9, 4.5], 0.045, '#77808A', 8)
  hole([[23, -5], [30, -5], [30.4, 9], [22.6, 9]])

  shade(group, m)
  m.done(group, skin)
  net.done(group, '#7A766D', [0.0625, 0.0625])

  // ---- young trees along the hall, each in its square of earth, tied to its stake
  const [trunk, crown, leafs]: [THREE.Matrix4[], THREE.Matrix4[], THREE.Color[]] = [[], [], []]
  for (const [i, x] of [4.4, 12.4, 17.2, 22, 26.8].entries()) {
    const at = HALL.on(x, 3.5)
    trunk.push(placed(at[0], 0, at[1], roll(i) * 6, 1, 1.7 + roll(i + 2) * 0.5, 1))
    for (let k = 0; k < 3; k++) crown.push(placed(at[0] + (roll(i + k * 3.1) - 0.5) * 0.9, 2.1 + k * 0.5, at[1] + (roll(i + k * 5.3) - 0.5) * 0.9, roll(i + k) * 6, 0.72 - k * 0.1)), leafs.push(new THREE.Color('#5F7F45').multiplyScalar(0.85 + roll(i + k * 1.7) * 0.3))
  }
  set.many(new THREE.CylinderGeometry(0.025, 0.05, 1, 7).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: '#8A7A64' }), trunk)
  set.leaves(crownOf(26, 0.62), crown, leafs, true)

  // ---- the children who are here before her
  const mid = h((DOOR0 + DOOR1) / 2, BACK - 2.4)
  const greet: Act = (t, here) => {
    const near = !!here && far(here, mid) < 9
    return { do: near ? 'wave' : 'idle', look: here && far(here, mid) < 16 ? here : [gate[0] + Math.sin(t * 0.3), gate[1]] }
  }
  kids.add(h(5.7, BACK - 2.3), 0.2, greet, { kind: 5 })
  kids.add(h(6.6, BACK - 2.7), 0.6, (_, here) => ({ do: 'idle', look: here && far(here, mid) < 12 ? here : h(5.7, BACK - 2.3) }), { kind: 2, bag: true })
  const hop = (v: number): P2 => [17.7 + 0.2 * v, -6.9 - 0.98 * v]
  kids.add(hop(-2.6), 3, (t) => {
    const k = t % 9
    if (k < 3.6) return { do: 'hop', x: hop(-2.2 + (k / 3.6) * 4.1)[0], z: hop(-2.2 + (k / 3.6) * 4.1)[1], y: Math.abs(Math.sin((k / 3.6) * Math.PI * 7)) * 0.2, look: hop(4) }
    if (k < 4.4) return { do: 'idle', x: hop(1.9)[0], z: hop(1.9)[1], look: hop(-3) }
    const s = Math.min(1, (k - 4.4) / 3.7)
    const [x, z] = hop(1.9 - s * 4.1)
    return { do: s < 1 ? 'walk' : 'idle', x: x + Math.sin(s * Math.PI) * 0.9, z, look: s < 1 ? hop(-4) : hop(3) }
  }, { kind: 3 })
  kids.add([19.3, -7.6], -1.6, () => ({ do: 'idle', look: hop(0) }), { kind: 10 })
  // two who talk where the way ends, and turn to her
  const talk = (at: P2, to: P2): Act => (t, here) => ({ do: here && far(here, at) < 6.5 ? 'wave' : Math.sin(t * 0.7 + at[0]) > 0.5 ? 'reach' : 'idle', look: here && far(here, at) < 11 ? here : to })
  kids.add([14.7, -7.4], 0.4, talk([14.7, -7.4], [15.5, -8]), { kind: 1, bag: true })
  kids.add([15.6, -8], -2, (_, here) => ({ do: 'idle', look: here && far(here, [15.6, -8]) < 9 ? here : [14.7, -7.4] }), { kind: 4 })
  ride(kids, T2, -Math.PI / 2, 1.7, green)
  throwing(group, kids, [20.5, -13.2], [24.6, -13.3])
  kids.add([33.4, -9.7], 0, round([{ at: [31, -10.2], wait: 2, do: 'idle' }, { at: [22, -8.7], wait: 1.4, do: 'wave', look: [15, -3] }, { at: [27, -11.6], wait: 0.5, do: 'idle' }], 2.1), { kind: 12 })

  // the bell is on the column beside the gate
  const [bx, bz] = h(-0.02, -0.55)
  const strike = bell(group, placed(bx + 0.03, 2.75, bz, HOUSE.turn + Math.PI / 2))
  return (t: number, here: P2 | null, ringing: boolean) => (kids.tick(t, here), strike(t, ringing))
}
const square = (at: P2, r: number): P2[] => [[at[0] - r, at[1] - r], [at[0] + r, at[1] - r], [at[0] + r, at[1] + r], [at[0] - r, at[1] + r]]

/** up the steps, a look, down the slide, and round again */
export function ride(kids: Class, at: P2, turn: number, deck: number, s: { long: number; y: (t: number) => number }, kind = 6) {
  const on = (x: number, z: number): P2 => [at[0] + Math.cos(turn) * x + Math.sin(turn) * z, at[1] - Math.sin(turn) * x + Math.cos(turn) * z]
  const foot = -0.55 - deck * 0.42
  kids.add(on(0, foot), turn, (t) => {
    const k = t % 10
    const go = (x: number, z: number, y: number, d: ReturnType<Act>['do'], look: P2) => ((p) => ({ do: d, x: p[0], z: p[1], y, look }))(on(x, z))
    if (k < 2.4) return go(0, foot + (k / 2.4) * (-foot - 0.35), (k / 2.4) * deck, 'walk', on(0, 5))
    if (k < 3.4) return go(0, -0.1 + (k - 2.4) * 0.5, deck, 'wave', on(0, 5))
    if (k < 4.9) return ((v) => go(0, 0.5 + v * s.long, s.y(v) - 0.36 + (1 - v) * 0.02, 'sit', on(0, 9)))(((k - 3.4) / 1.5) ** 1.3)
    if (k < 5.5) return go(0, 0.6 + s.long + (k - 4.9) * 0.9, 0, 'walk', on(0, 9))
    const v = (k - 5.5) / 4.5
    const a: P2 = [Math.sin(v * Math.PI) * 1.5, 1.14 + s.long + (foot - 1.14 - s.long) * v]
    return go(a[0], a[1], 0, 'walk', on(Math.sin((v + 0.05) * Math.PI) * 1.5, 1.14 + s.long + (foot - 1.14 - s.long) * (v + 0.05)))
  }, { kind })
}
/** two and a ball between them */
export function throwing(group: THREE.Group, kids: Class, a: P2, b: P2) {
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), new THREE.MeshStandardMaterial({ color: '#D9662B', roughness: 0.7 }))
  ball.castShadow = false
  group.add(ball)
  const beat = 1.7
  kids.add(a, 0, (t) => {
    const k = (t / beat) % 2
    const [p, q] = k < 1 ? [a, b] : [b, a]
    const v = k % 1
    const fly = Math.min(1, Math.max(0, (v - 0.25) / 0.6))
    const side: P2 = [(q[0] - p[0]) / far(a, b), (q[1] - p[1]) / far(a, b)]
    const [x0, x1] = [0.35, far(a, b) - 0.35]
    const d = x0 + (x1 - x0) * fly
    ball.position.set(p[0] + side[0] * d, 0.95 + Math.sin(fly * Math.PI) * 0.95, p[1] + side[1] * d)
    return { do: k < 0.45 || k > 1.7 ? 'reach' : 'idle', look: b }
  }, { kind: 7 })
  kids.add(b, 0, (t) => ((k) => ({ do: k > 0.7 && k < 1.45 ? ('reach' as const) : ('idle' as const), look: a }))((t / beat) % 2), { kind: 9 })
}

/** the house of classrooms */
function classrooms(group: THREE.Group, skin: ReturnType<typeof skins>) {
  const m = new Mass()
  const h = HOUSE.on
  const [B, T] = [3.35, 17]
  const F = [4.3, 8.1, 11.9] // the floors over the columns
  let seed = 1
  // ---- behind the columns: a grey wall to the street, a glazed way in, ochre further on
  m.wall(h(-21, -0.5), h(-9.2, -0.5))
  m.pierced(0, 11.8, 0, B, GREY, [
    { x0: 1.2, x1: 3, y0: 1.5, y1: 2.5, deep: 0.16, fill: (o) => m.window(o.x0, o.x1, o.y0, o.y1, -0.16, 2, seed++) },
    { x0: 10, x1: 11.3, y0: 1.1, y1: 2.25, deep: 0.16, fill: (o) => m.window(o.x0, o.x1, o.y0, o.y1, -0.16, 1, seed++) },
  ])
  m.wall(h(-9.2, -0.5), h(-9.2, -7))
  m.pierced(0, 6.5, 0, B, STONE, [{ x0: 3.2, x1: 6.1, y0: 0, y1: 2.7, deep: 0.2, fill: (o) => m.window(o.x0, o.x1, o.y0, o.y1, -0.2, 4, seed++, '#23272A', false) }])
  m.wall(h(-9.2, -7), h(-5, -7))
  m.box('plaster', 0, 4.2, 0, B, -0.2, 0, OCHRE, 'kltb')
  m.wall(h(-5, -7), h(-5, -30.1))
  m.pierced(0, 23.1, 0, B, STONE, [2, 6.4, 10.8, 15.2, 19.6].map((x, i): Hole => ({ x0: x, x1: x + 2.6, y0: i % 2 ? 0 : 0.9, y1: 2.6, deep: 0.2, fill: (o) => m.window(o.x0, o.x1, o.y0, o.y1, -0.2, i % 2 ? 2 : 3, seed++, '#23272A', false) })))
  m.box('plaster', 0, 1.6, 0, B, 0, 0.05, OCHRE, 'kltb')
  m.box('plaster', 13.6, 15, 0, B, 0, 0.05, OCHRE, 'kltb')
  // the ceiling of the way under the house, with its round lamps
  m.wall(h(-9.2, 0), h(0, 0))
  const soffit = (x0: number, x1: number, z0: number, z1: number) => m.quad('plaster', [x0, B, z0], [x1, B, z0], [x1, B, z1], [x0, B, z1], '#E9E6DF', 0.92)
  soffit(-0.2, 9.2, -7, 0), soffit(4.2, 9.2, -30.1, -7), soffit(-11.8, 0, -0.5, 0)
  for (const [x, z] of [[2, -2], [6.5, -2], [2, -5], [6.5, -5], [7, -11], [7, -17], [7, -23]]) m.rod('metal', [x, B - 0.05, z], [x, B, z], 0.13, '#F2EFE6', 10), m.quad('metal', [x - 0.1, B - 0.055, z - 0.1], [x + 0.1, B - 0.055, z - 0.1], [x + 0.1, B - 0.055, z + 0.1], [x - 0.1, B - 0.055, z + 0.1], C.glow)
  // beams between the columns
  for (const z of [-3.4]) m.box('plaster', 0, 9.2, B - 0.35, B, z - 0.15, z + 0.15, '#E9E6DF', 't')
  // ---- the columns
  const column = (x: number, z: number, w: number, d: number) => (m.wall(h(x - w / 2, z), h(x + w / 2, z)), m.box('plaster', 0, w, 0, B, -d / 2, d / 2, STONE, 'tb'))
  for (const x of [-0.5, -6.7]) column(x, -0.42, 1, 0.78)
  for (const z of [-6.2, -11.6, -17, -22.4, -29.6]) column(-0.4, z, 0.7, 0.9)
  column(-6.2, -7.6, 0.6, 0.6)

  // ---- to the yard: a blank end, a row of balconies, three bays behind white blades, and balconies again
  m.wall(h(0, 0), h(0, -30.1))
  const blades = (o: Hole, back: string | null, part = 0.55) => {
    const [z, w] = [-(o.deep ?? 0.4), o.x1 - o.x0]
    const cut = back ? o.y0 + (o.y1 - o.y0) * part : o.y0
    if (back) m.quad('plaster', [o.x0, o.y0, z + 0.1], [o.x1, o.y0, z + 0.1], [o.x1, cut, z + 0.1], [o.x0, cut, z + 0.1], back)
    m.window(o.x0, o.x1, cut, o.y1, z, 3, seed++, '#23272A', false)
    const n = 9
    for (let i = 0; i < n; i++) {
      const x = o.x0 + ((i + 0.5) * w) / n
      m.box('metal', x - 0.045, x + 0.045, o.y0, o.y1, -0.2, -0.02, back && i % 3 !== 1 ? back : WHITE, 'tbk')
    }
    m.box('metal', o.x0, o.x1, o.y0 + (o.y1 - o.y0) * 0.5, o.y0 + (o.y1 - o.y0) * 0.5 + 0.05, -0.18, -0.04, WHITE, 'lrk')
  }
  const loggia = (o: Hole, rail: boolean) => {
    const z = -(o.deep ?? 2)
    m.window(o.x0, o.x1, o.y0 + 0.02, o.y1 - 0.25, z, 3, seed++)
    if (!rail) return
    m.box('metal', o.x0, o.x1, o.y0 + 1.05, o.y0 + 1.1, -0.12, -0.07, '#2B2F32', 'lr')
    for (let x = o.x0 + 0.06; x < o.x1; x += 0.13) m.box('metal', x, x + 0.018, o.y0, o.y0 + 1.06, -0.105, -0.087, '#2B2F32', 'tbk')
  }
  const bays: [number, number][] = [[13.55, 16.95], [17.45, 20.85], [21.35, 24.5]]
  const skinsOf = [[null, null, null], [OCHRE, OCHRE, null], [null, null, GREEN]]
  m.pierced(0, 30.1, B, T, WHITE, [
    ...F.flatMap((y, f): Hole[] => bays.map(([x0, x1], i) => ({ x0, x1, y0: y + 0.25, y1: y + 3.45, deep: 0.45, fill: (o) => blades(o, skinsOf[f][i]) }))),
    ...F.map((y): Hole => ({ x0: 8.6, x1: 12.9, y0: y + 0.1, y1: y + 3.4, deep: 1.9, fill: (o) => loggia(o, true) })),
    ...F.map((y, f): Hole => ({ x0: 25, x1: 29.6, y0: y + (f ? 0.1 : 0.05), y1: y + (f ? 3.4 : 3.55), deep: f ? 2 : 0.12, fill: (o) => (f ? loggia(o, true) : m.quad('plaster', [o.x0, o.y0, -0.12], [o.x1, o.y0, -0.12], [o.x1, o.y1, -0.12], [o.x0, o.y1, -0.12], GREEN)) })),
  ])
  // ---- to the street: a grid of white, the panes set back in it, ochre under the last window
  m.wall(h(-21, 0), h(0, 0))
  const glazed = (n: number, under?: string, part = 0.42) => (o: Hole) => {
    const z = -(o.deep ?? 0.35)
    const y = under ? o.y0 + (o.y1 - o.y0) * part : o.y0
    if (under) m.quad('plaster', [o.x0, o.y0, z + 0.16], [o.x1, o.y0, z + 0.16], [o.x1, y, z + 0.16], [o.x0, y, z + 0.16], under), m.box('plaster', o.x0, o.x1, y - 0.04, y, z, z + 0.2, STONE, 'lrkb')
    m.window(o.x0, o.x1, y, o.y1, z, n, seed++)
  }
  const south: [number, number, number][] = [[0.8, 3.2, 2], [4.2, 7, 2], [8, 10, 2], [10.9, 13.4, 2], [14.2, 16.2, 2], [17, 20.4, 3]]
  m.pierced(0, 21, B, T, WHITE, F.flatMap((y, f) => south.map(([x0, x1, n], i): Hole => ({ x0, x1, y0: y + 0.15, y1: y + 3.3, deep: 0.4, fill: glazed(n, i === 5 ? (f === 0 ? OCHRE : GREY) : i === 4 || i % 2 === 0 ? GREY : undefined) }))))
  // ---- the sides nobody photographed: the same grid, plainer
  const plain = (a: P2, b: P2, y0 = B, step = 3.6) => {
    const n = m.wall(a, b)
    const many = Math.floor((n - 0.8) / step)
    const w = (n - 0.8) / Math.max(1, many)
    if (y0 === 0) m.pierced(0, n, 0, B, GREY, Array.from({ length: Math.floor(many / 2) }, (_, i): Hole => ({ x0: 0.9 + i * 2 * w, x1: 0.9 + i * 2 * w + 1.5, y0: 1.5, y1: 2.5, deep: 0.16, fill: glazed(1) })))
    m.pierced(0, n, B, T, WHITE, many < 1 ? [] : F.flatMap((y) => Array.from({ length: many }, (_, i): Hole => ({ x0: 0.4 + i * w + 0.5, x1: 0.4 + (i + 1) * w - 0.5, y0: y + 0.95, y1: y + 3, deep: 0.25, fill: glazed(2) }))))
  }
  plain(h(-20.1, -33.4), h(-21.3, -33.4), 0), plain(h(-20.1, -41), h(-20.1, -33.4), 0), plain(h(-21.3, -33.4), h(-21.3, 0), 0)
  plain(h(-3.8, -41), h(-20.1, -41), 0), plain(h(-3.8, -30.1), h(-3.8, -41), 0), plain(h(0, -30.1), h(-3.8, -30.1))
  m.wall(h(-5, -30.1), h(-3.8, -30.1)), m.box('plaster', 0, 1.2, 0, B, -0.2, 0, GREY, 'kltb')
  m.wall(h(-3.8, -30.1), h(-5, -30.1)), m.box('plaster', 0, 1.2, 0, B, -0.2, 0, GREY, 'kltb')

  // ---- the roof: sand-coloured, its beams, the two houses of the stairs and the machines between them
  const outline: P2[] = [h(0, 0), h(-21.3, 0), h(-21.3, -33.4), h(-20.1, -33.4), h(-20.1, -41), h(-3.8, -41), h(-3.8, -30.1), h(0, -30.1)]
  m.level(outline, 16.1, '#CFC5AE')
  rim(m, outline, 16.1, T, WHITE)
  m.wall(h(-21, 0), h(0, 0))
  // the low white beams that run over the roof, open under them
  const beam = (x0: number, x1: number, z0: number, z1: number) => {
    m.box('plaster', x0, x1, 17.75, 18.1, z0, z1, '#F1EEE6')
    const along = x1 - x0 > z1 - z0
    const n = Math.round((along ? x1 - x0 : z1 - z0) / 3)
    for (let i = 0; i <= n; i++) {
      const [x, z] = along ? [x0 + 0.15 + ((x1 - x0 - 0.3) * i) / n, (z0 + z1) / 2] : [(x0 + x1) / 2, z0 + 0.15 + ((z1 - z0 - 0.3) * i) / n]
      m.box('plaster', x - 0.12, x + 0.12, 16.1, 17.75, z - 0.12, z + 0.12, '#F1EEE6', 'tb')
    }
  }
  beam(16.4, 16.65, -29.4, -5)
  beam(8.6, 8.85, -40.6, -5)
  for (const z of [-30.4, -21.5, -13.5, -5]) beam(8.7, 16.6, z, z + 0.25)
  const box = (x0: number, x1: number, z0: number, z1: number, y: number, tint = '#DAD8D2') => m.box('plaster', x0, x1, 16.1, y, z0, z1, tint, 'b')
  box(0.4, 8.3, -33.2, -29.3, 20.4), box(0.4, 9, -12, -8, 20.4)
  m.quad('plaster', [0.4, 20.41, -29.3], [8.3, 20.41, -29.3], [8.3, 20.41, -33.2], [0.4, 20.41, -33.2], '#A9A8A3'), m.quad('plaster', [0.4, 20.41, -8], [9, 20.41, -8], [9, 20.41, -12], [0.4, 20.41, -12], '#A9A8A3')
  for (let i = 0; i < 12; i++) m.box('metal', 0.9 + (i % 2) * 0.3, 1.8 + (i % 2) * 0.3, 16.1, 17, -28.4 + i * 1.3, -27.6 + i * 1.3, '#DADBD8', 'b')
  for (const [x, z] of [[4.4, -26], [4.8, -20], [4.2, -15.5]]) m.box('metal', x, x + 2, 16.1, 17.5, z, z + 1.3, '#CFD2D1', 'b')
  m.done(group, skin)

  // the name, in black letters on the white beam over the way in, and the hands a class pressed on the column
  const [sx, sz] = h(-4.6, 0.012)
  pin(group, letters([['בית הספר היסודי', 96], ['ארנון', 128]], 760, 260), placed(sx, 3.79, sz, HOUSE.turn), 2.95, 1.01)
  const [px, pz] = h(-0.5, -0.02)
  pin(group, hands(['#2F7FB8', '#2F7FB8', '#4AA3B8']), placed(px, 1.28, pz, HOUSE.turn), 0.52, 0.22)
  // and what they painted on the grey wall: ours
  const [mx, mz] = h(-14.5, -0.49)
  pin(group, mural(3), placed(mx, 1.42, mz, HOUSE.turn), 6.4, 1.6)
}

/** the thickness and the inner side of the wall round a roof */
export function rim(m: Mass, outline: P2[], roof: number, top: number, colour: string, wide = 0.25) {
  const turn = outline.reduce((s, p, i) => s + p[0] * outline[(i + 1) % outline.length][1] - outline[(i + 1) % outline.length][0] * p[1], 0) > 0
  const all = turn ? [...outline].reverse() : outline
  // seen from outside the next corner is to the right
  const corner = all.map((p, i): P2 => {
    const [a, b] = [all[(i + all.length - 1) % all.length], all[(i + 1) % all.length]]
    const [n0, n1] = [far(a, p) || 1, far(p, b) || 1]
    const [u, v]: P2[] = [[(p[1] - a[1]) / n0, -(p[0] - a[0]) / n0], [(b[1] - p[1]) / n1, -(b[0] - p[0]) / n1]]
    const k = 1 + u[0] * v[0] + u[1] * v[1]
    return k < 0.2 ? [p[0] + u[0] * wide, p[1] + u[1] * wide] : [p[0] + ((u[0] + v[0]) / k) * wide, p[1] + ((u[1] + v[1]) / k) * wide]
  })
  m.at.identity()
  all.forEach((p, i) => {
    const [q, a, b] = [all[(i + 1) % all.length], corner[i], corner[(i + 1) % all.length]]
    m.quad('plaster', [p[0], top, p[1]], [q[0], top, q[1]], [b[0], top, b[1]], [a[0], top, a[1]], colour)
    m.quad('plaster', [b[0], roof, b[1]], [a[0], roof, a[1]], [a[0], top, a[1]], [b[0], top, b[1]], colour, 0.9)
  })
}

/** the hall of 2022: classes below, the gym above, and sun panels over it all */
function hall(group: THREE.Group, skin: ReturnType<typeof skins>) {
  const m = new Mass()
  const h = HALL.on
  const [L, T] = [33.7, 14.3]
  let seed = 200
  /** white boards on edge, one over the other, in front of dark panes */
  const boards = (o: Hole) => {
    const n = Math.round((o.y1 - o.y0) / 0.37)
    m.window(o.x0, o.x1, o.y0, o.y1, -0.5, Math.max(1, Math.round((o.x1 - o.x0) / 1.5)), seed++, '#1E2224', false)
    for (let i = 0; i <= n; i++) {
      const y = o.y0 + ((o.y1 - o.y0 - 0.12) * i) / n
      m.box('metal', o.x0, o.x1, y, y + 0.12, -0.2, 0, '#F1F0EC', 'lrk')
    }
    for (let x = o.x0 + 0.02; x < o.x1; x += Math.max(1.4, (o.x1 - o.x0) / Math.round((o.x1 - o.x0) / 1.9))) m.box('metal', x, x + 0.05, o.y0, o.y1, -0.26, -0.2, '#D9DAD6', 'tbk')
  }
  const bars = (o: Hole, step = 0.33) => {
    for (let x = o.x0 + step / 2; x < o.x1; x += step) m.box('metal', x - 0.025, x + 0.025, o.y0, o.y1 + 0.25, -0.14, -0.06, '#EDEDE9', 'b')
    for (const y of [o.y0 + 0.9, o.y0 + 2.9, o.y1 - 0.9]) m.box('metal', o.x0, o.x1, y, y + 0.04, -0.17, -0.14, '#DADBD8', 'lr')
  }
  m.wall(h(0, 0), h(L, 0))
  const strip = { x0: 30.6, x1: 31.8 }
  m.pierced(0, L, 0, T, WHITE, [
    { x0: 0, x1: 13.8, y0: 0, y1: 3.95, deep: 0.02 },
    { x0: 0.25, x1: 13.6, y0: 3.95, y1: 7.3, deep: 0.5, fill: boards },
    { x0: 14.4, x1: 18.6, y0: 3.95, y1: 7.3, deep: 0.5, fill: boards },
    { x0: 19.2, x1: 26.3, y0: 3.95, y1: 7.3, deep: 0.5, fill: boards },
    { x0: 26.9, x1: 29.2, y0: 3.95, y1: 7.3, deep: 0.5, fill: boards },
    { x0: 14.2, x1: 16.2, y0: 1.1, y1: 3.6, deep: 0.5, fill: boards },
    { x0: 16.8, x1: 21.9, y0: 1.1, y1: 3.6, deep: 0.5, fill: boards },
    { x0: 22.4, x1: 29.3, y0: 1.1, y1: 3.6, deep: 0.5, fill: boards },
    { x0: 3.7, x1: 4.9, y0: 8, y1: T, deep: 0.4, sky: true, fill: (o) => (m.quad('glass', [o.x0, o.y0, -0.4], [o.x1, o.y0, -0.4], [o.x1, 12.4, -0.4], [o.x0, 12.4, -0.4], '#2B3338'), bars(o, 0.24)) },
    { x0: 17, x1: 20.9, y0: 8.4, y1: T, deep: 0.35, sky: true, fill: bars },
    { x0: 22.1, x1: 28.8, y0: 8.4, y1: T, deep: 0.35, sky: true, fill: bars },
    { ...strip, y0: 0, y1: T, deep: 0.2, sky: true, reveal: OCHRE, fill: ({ x0, x1 }) => {
      m.quad('plaster', [x0, 0, -0.12], [x1, 0, -0.12], [x1, 3.1, -0.12], [x0, 3.1, -0.12], OCHRE)
      m.window(x0, x1, 3.1, 6.9, -0.18, 1, seed++, OCHRE), m.quad('plaster', [x0, 6.9, -0.12], [x1, 6.9, -0.12], [x1, 7.6, -0.12], [x0, 7.6, -0.12], OCHRE)
      m.window(x0, x1, 7.6, 10.3, -0.18, 1, seed++, OCHRE), m.quad('plaster', [x0, 10.3, -0.12], [x1, 10.3, -0.12], [x1, 11.5, -0.12], [x0, 11.5, -0.12], OCHRE)
      m.quad('plaster', [x0, 11.5, -0.17], [x1, 11.5, -0.17], [x1, T, -0.17], [x0, T, -0.17], '#A8742A')
      for (let y = 11.6; y < T; y += 0.17) m.box('metal', x0, x1, y, y + 0.09, -0.17, -0.1, '#C08A35', 'lrk')
    } },
  ])
  // ---- the terrace behind the bars: machines and their silver pipes, and the wall of the gym
  const floor = 8.3
  m.quad('plaster', [6, floor, 0], [L, floor, 0], [L, floor, -4.6], [6, floor, -4.6], '#B9B6AE')
  m.pierced(6, L, floor, T, '#C9C7C1', [{ x0: 16.5, x1: 29.5, y0: 8.9, y1: 10.5, deep: 0.2, fill: (o) => m.window(o.x0, o.x1, o.y0, o.y1, -4.8, 9, seed++) }], -4.6)
  m.quad('plaster', [L - 0.3, floor, 0], [L - 0.3, floor, -4.6], [L - 0.3, T, -4.6], [L - 0.3, T, 0], '#D9D7D1', 0.85)
  m.quad('plaster', [6, floor, -4.6], [6, floor, 0], [6, T - 1, 0], [6, T - 1, -4.6], '#D9D7D1', 0.85)
  m.box('plaster', 6, 16, floor, 12.7, -4.6, -0.3, '#CFC9BB', 'bk')
  for (const x of [18.2, 24.6]) {
    m.box('metal', x, x + 2.5, floor + 2.6, floor + 4.1, -3.6, -2, '#C6CBCB'), m.box('metal', x, x + 2.5, floor + 2.5, floor + 2.6, -3.7, -1.9, '#50585C')
    for (const k of [0.1, 2.3]) m.box('metal', x + k, x + k + 0.1, floor, floor + 2.5, -3.5, -3.4, '#8A9092', 'tb'), m.box('metal', x + k, x + k + 0.1, floor, floor + 2.5, -2.2, -2.1, '#8A9092', 'tb')
    // a pipe as wide as a child is tall, that bends to the wall
    let was: V3 = [x + 2.5, floor + 3.4, -2.7]
    for (let i = 1; i <= 6; i++) {
      const a = (i / 6) * (Math.PI / 2)
      const now: V3 = [x + 2.5 + Math.sin(a) * 1.3, floor + 3.4, -2.7 - (1 - Math.cos(a)) * 1.3]
      m.rod('metal', was, now, 0.5, '#D3D7D6', 14)
      was = now
    }
    m.rod('metal', was, [was[0], was[1], -4.6], 0.5, '#D3D7D6', 14)
  }
  // ---- under it, where one plays when it rains
  m.quad('plaster', [0, 3.95, -5], [13.8, 3.95, -5], [13.8, 3.95, 0], [0, 3.95, 0], '#E6E3DC', 0.9)
  m.pierced(0, 13.8, 0, 3.95, '#7A5B4A', [{ x0: 2.2, x1: 4.2, y0: 0, y1: 2.6, deep: 0.15, fill: (o) => m.window(o.x0, o.x1, 0, o.y1, -5.15, 2, seed++, '#23272A', false) }, { x0: 8, x1: 11.4, y0: 0, y1: 2.6, deep: 0.15, fill: (o) => m.window(o.x0, o.x1, 0, o.y1, -5.15, 3, seed++, '#23272A', false) }], -5)
  m.quad('plaster', [13.8, 0, -5], [13.8, 0, 0], [13.8, 3.95, 0], [13.8, 3.95, -5], '#7A5B4A', 0.95)
  m.rod('plaster', [5.8, 0, -0.7], [5.8, 3.95, -0.7], 0.27, '#E4E1DA', 14)
  bench(((m.at.copy(placed(...((p) => [p[0], 0, p[1]] as V3)(h(11, -3.9)), HALL.turn))), m), 3.2)

  // ---- the side to the house of classrooms, the side to the street, and the back
  const plain = (a: P2, b: P2, y0: number, holes: (n: number) => Hole[]) => ((n) => m.pierced(0, n, y0, T, WHITE, holes(n)))(m.wall(a, b))
  const panes = (n: number) => (o: Hole) => m.window(o.x0, o.x1, o.y0, o.y1, -(o.deep ?? 0.25), n, seed++)
  plain(h(0, -5), h(0, 0), 3.95, (n) => [{ x0: 0.3, x1: n - 0.25, y0: 3.96, y1: 7.3, deep: 0.5, fill: boards }])
  plain(h(0, -17.6), h(0, -5), 0, () => [{ x0: 1, x1: 11.8, y0: 3.95, y1: 7.3, deep: 0.5, fill: boards }, { x0: 5.4, x1: 6.3, y0: 8, y1: 13, deep: 0.4, fill: panes(1) }, { x0: 2, x1: 3.2, y0: 0, y1: 2.3, deep: 0.2, fill: panes(1) }, { x0: 6.6, x1: 10.2, y0: 1.1, y1: 2.6, deep: 0.25, fill: panes(3) }])
  plain(h(L, 0), h(L, -21.9), 0, () => [{ x0: 3, x1: 4.4, y0: 3.6, y1: 6.7, deep: 0.3, fill: panes(1) }, { x0: 6.4, x1: 7.4, y0: 7.8, y1: 10.8, deep: 0.3, fill: panes(1) }, { x0: 3, x1: 4.2, y0: 0.9, y1: 2.6, deep: 0.3, fill: panes(1) }, { x0: 10, x1: 16.6, y0: 4.2, y1: 6.2, deep: 0.3, fill: panes(5) }])
  plain(h(L, -21.9), h(6, -21.9), 0, (n) => [{ x0: 3, x1: n - 3, y0: 11, y1: 12.4, deep: 0.25, fill: panes(14) }, ...[3, 9, 15, 21].map((x): Hole => ({ x0: x, x1: x + 3, y0: 1.2, y1: 2.8, deep: 0.25, fill: panes(2) }))])
  plain(h(6, -21.9), h(6, -17.6), 0, () => [])
  plain(h(6, -17.6), h(0, -17.6), 0, () => [{ x0: 2, x1: 4, y0: 4.4, y1: 6.6, deep: 0.25, fill: panes(2) }])

  // ---- over it: tin on the gym, gravel on the rest, and the panels in five double rows
  const gym: P2[] = [h(6, -4.6), h(6, -21.9), h(L, -21.9), h(L, -4.6)]
  m.level(gym, T + 0.02, '#E6E8E8', 'metal')
  m.level([h(0, 0), h(0, -17.6), h(6, -17.6), h(6, 0)], 13.1, '#BDB6A6')
  rim(m, [h(0, 0), h(0, -17.6), h(6, -17.6), h(6, -21.9), h(L, -21.9), h(L, 0)], 13, T, WHITE)
  m.wall(h(0, 0), h(L, 0))
  for (let r = 0; r < 5; r++) for (let c = 0; c < 23; c++) for (const k of [0, 1]) {
    const [x, z] = [7.3 + c * 1.13, -20.9 + r * 3.35 + k * 1.02]
    m.quad('glass', [x, T + 0.18, z + 1], [x + 1.1, T + 0.18, z + 1], [x + 1.1, T + 0.26, z], [x, T + 0.26, z], new THREE.Color('#1D2B45').multiplyScalar(0.9 + roll(r * 31 + c + k * 0.4) * 0.25))
  }
  for (let r = 0; r < 5; r++) m.box('metal', 7.2, 7.4 + 23 * 1.13, T + 0.05, T + 0.16, -20.9 + r * 3.35, -18.86 + r * 3.35, '#C4C8CA', 'b')
  m.done(group, skin)
}

/** two low sheds at the back of the yard */
function sheds(group: THREE.Group, skin: ReturnType<typeof skins>) {
  const m = new Mass()
  for (const [x0, x1, z0, z1] of [[17.3, 22.9, -42.3, -37.2], [14.4, 16.8, -39.7, -36.8]]) {
    m.at.copy(placed(0, 0, 0))
    m.box('plaster', x0, x1, 0, 2.7, z0, z1, '#DDD9CF', 'b'), m.box('metal', x0 - 0.15, x1 + 0.15, 2.7, 2.8, z0 - 0.15, z1 + 0.15, '#C9CBC8'), m.box('metal', x0 + 0.6, x0 + 1.6, 0, 2.1, z1, z1 + 0.04, '#6E7A70')
  }
  m.done(group, skin)
}

/** the two sails. Their plan is that of the photo of 2026; how high they stand is judged by the posts beside the slides */
function shade(group: THREE.Group, m: Mass) {
  const at = (x: number, y: number, high: number): V3 => [44 + (x - 800) / 34.78, high, 2 + (y - 591) / 34.78]
  const [WHITE1, YELLOW, PALE, OLIVE] = ['#ECECE8', '#CDB02A', '#E1E4E2', '#C5CB83']
  const pieces: Piece[] = []
  const three = (a: V3, b: V3, c: V3, colour: string, free: number[] = [], hang = 0.5) => pieces.push({ c: [a, b, c], colour, free, hang })
  // the long one: white, with two lozenges
  const slim = [at(115, 270, 4), at(350, 300, 4), at(330, 610, 3.9), at(280, 945, 4), at(35, 915, 4), at(80, 600, 3.9)]
  const [p1, p2] = [at(215, 435, 5.2), at(185, 765, 5.2)]
  const waist = at(205, 595, 4.3)
  for (const [top, four, side] of [[p1, [slim[0], slim[1], slim[2], slim[5]], 0], [p2, [slim[5], slim[2], slim[3], slim[4]], 1]] as [V3, V3[], number][]) {
    const mid = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.12, (a[2] + b[2]) / 2]
    const half = four.map((p, i) => (side ? i === 0 : i === 2) ? waist : mid(p, four[(i + 1) % 4]))
    four.forEach((p, i) => {
      const [a, b] = [half[(i + 3) % 4], half[i]]
      three(top, a, b, OLIVE, [], 0.3)
      three(p, b, a, WHITE1, [], 0.2)
    })
  }
  for (const p of [slim[0], slim[1], slim[3], slim[4]]) mast(m, p)
  for (const p of [slim[2], slim[5]]) mast(m, p)
  // the big one: two white peaks, eight yellow points round them, pale cloth out to the posts
  const [H0, H1, H2] = [5.2, 6.6, 8.3]
  const out = { a: at(445, 320, H0), b: at(745, 350, H0), c: at(1055, 385, H0), d: at(1315, 430, H0), e: at(1415, 755, H0), f: at(1245, 1055, H0), g: at(965, 1040, H0), h: at(715, 1025, H0), i: at(395, 975, H0), j: at(370, 610, H0) }
  const inn = { p: at(540, 495, H1), q: at(880, 525, H1), r: at(1220, 570, H1), s: at(1185, 920, H1), t: at(845, 875, H1), u: at(505, 840, H1) }
  for (const [a, tip, b] of [[inn.p, out.b, inn.q], [inn.q, out.c, inn.r], [inn.r, out.e, inn.s], [inn.s, out.g, inn.t], [inn.t, out.h, inn.u], [inn.u, out.j, inn.p]]) three(a, tip, b, YELLOW)
  for (const [k, q, b, side] of [[inn.p, out.j, out.a, 1], [inn.p, out.a, out.b, 1], [inn.q, out.b, out.c, 1], [inn.r, out.c, out.d, 1], [inn.r, out.d, out.e, 1], [inn.s, out.e, out.f, 1], [inn.s, out.f, out.g, 1], [inn.t, out.g, out.h, 1], [inn.u, out.h, out.i, 1], [inn.u, out.i, out.j, 1]] as [V3, V3, V3, number][]) three(k, q, b, PALE, [side], 0.4)
  for (const [top, four] of [[at(695, 688, H2), [inn.p, inn.q, inn.t, inn.u]], [at(1030, 730, H2), [inn.q, inn.r, inn.s, inn.t]]] as [V3, V3[]][]) four.forEach((p, i) => three(top, p, four[(i + 1) % 4], WHITE1, [], 2.2))
  for (const p of Object.values(out)) mast(m, p, 0.09)
  m.at.identity()
  const pipe = (a: V3, b: V3) => m.rod('metal', [a[0], a[1] + 0.05, a[2]], [b[0], b[1] + 0.05, b[2]], 0.05, '#7F8B92', 6)
  const I = Object.values(inn)
  I.forEach((p, i) => pipe(p, I[(i + 1) % 6]))
  pipe(inn.q, inn.t)
  for (const [a, all] of [[inn.p, [out.j, out.a, out.b]], [inn.q, [out.b, out.c]], [inn.r, [out.c, out.d, out.e]], [inn.s, [out.e, out.f, out.g]], [inn.t, [out.g, out.h]], [inn.u, [out.h, out.i, out.j]]] as [V3, V3[]][]) for (const b of all) pipe(a, b)
  sails(group, pieces)
}
export const mast = (m: Mass, p: V3, r = 0.07) => (m.at.copy(placed(p[0], 0, p[2])), m.rod('metal', [0, 0, 0], [0, p[1] + 0.18, 0], r, '#8B9296', 9, r * 0.85))
