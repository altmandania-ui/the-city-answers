// The cars of a Tel Aviv street and its bus. No make and no number: a small hatchback, a crossover, a sedan (and, in white with a
// yellow lamp, a taxi) and a small van, each bent from one sheet (hull.ts). They drive towards +x, their own size in metres.
// Where they stand comes from the city's photo; which car it is, and its colour, is ours.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2 } from '../find/api'
import { BUS, bendBus, bus, person } from './bus'
import { bend } from './fold'
import { onLine } from './ground'
import { Hull, bendy, Pile, outline, stuff, type Cut, type Stuff, type V3 } from './hull'
import { NUMBERS_GLSL, numbers } from './numbers'
import { bag, rider, scooter, thingSkin, Form as Body } from './models'
import { onBag, onBox, onCoat, plate, printed, type House } from './prints'
import { Setter, placed, roll } from './stagehand'
import { FLAT } from './flat'

export type Kind = 'hatch' | 'cross' | 'sedan' | 'van' | 'taxi'
/** 0 is looked at from two metres, 1 from over the road, 2 from the end of the street */
export type Level = 0 | 1 | 2
type Look = { body: THREE.BufferGeometry; glass: THREE.BufferGeometry | null }

// ---- what it is made of. The last number is what a point does: 1 turns with its wheel, 2 and 3 are the
// lamps in front and behind, 4 is lit from inside by night
const PAINT = stuff('#ffffff', 0.13, 0, 1)
const TRIM = stuff('#17181a', 0.62)
const GLOSS = stuff('#08090a', 0.24)
/** the gap between two panels: the paint in its own shade, and from afar hardly there */
const GAP = stuff('#ffffff', 0.9, 0, 1, 5)
const DEEP = stuff('#070708', 0.95)
const SEAM = stuff('#0a0a0b', 0.8)
const CHROME = stuff('#c9cdd0', 0.16, 0.95)
const LAMP = stuff('#f3f4f2', 0.12, 0.1, 0, 2)
const TAIL = stuff('#8f0d10', 0.09, 0, 0, 3)
const CLEAR = stuff('#4b5156', 0.12, 0.3, 0, 2)
const PLATE = stuff('#e9b61c', 0.45)
const TYRE = stuff('#1c1c1d', 0.88, 0, 0, 1)
const TREAD = stuff('#161617', 0.95, 0, 0, 1)
const RIM = stuff('#7f8488', 0.3, 0.7, 0, 1)
const CAP = stuff('#8b8f92', 0.4, 0.45, 0, 1)
const HOLE = stuff('#0c0c0d', 0.8, 0, 0, 1)
const DISC = stuff('#6c6e70', 0.4, 0.8, 0, 1)
const CLOTH = stuff('#232427', 0.95)
const DASH = stuff('#17181a', 0.85)
/** glass: the paint is how much of the light it holds back */
const PANE = stuff('#0d1412', 0.03, 0, 0.26)
const DARK = stuff('#090c0c', 0.03, 0, 0.6)
const REDLENS = stuff('#78090b', 0.05, 0, 0.42, 3)
const REDBED = stuff('#5a0709', 0.3, 0.35)
const LENS = stuff('#20262a', 0.03, 0, 0.1)

// ---- the lines
type Wheel = { x: number; r: number; spokes: number; cap?: boolean; twin?: boolean }
type Form = {
  /** nose, tail, half the width */
  F: number; R: number; W: number
  front: number; back: number; r: number
  floor: number
  /** the height of the shoulder, from the front corner to the back one */
  shoulder: number[]
  /** the edge of the bonnet, its middle, and the foot and head of the windscreen: x and y in the middle of the car */
  lip: [number, number]; cowl: [number, number]; head: [number, number]
  /** the head and the foot of the rear window, and the edge under it */
  top: [number, number]; foot: [number, number]; deck: [number, number]
  belt: number[]
  roof: number[]
  /** how far in the foot of the glass and the edge of the roof are */
  waist: number; brow: number; crown: number
  wheel: Omit<Wheel, 'x' | 'r'>
}
const FORMS: Record<Exclude<Kind, 'taxi'>, Form> = {
  hatch: {
    F: 1.84, R: -1.84, W: 0.83, front: 1.18, back: -1.2, r: 0.292, floor: 0.17,
    shoulder: [0.69, 0.755, 0.82, 0.845, 0.865, 0.885, 0.9], lip: [1.71, 0.77], cowl: [0.98, 0.985], head: [0.28, 1.475],
    top: [-1.5, 1.455], foot: [-1.76, 1.02], deck: [-1.84, 0.93],
    belt: [0.95, 0.955, 0.96, 0.965, 0.975, 0.99, 1.02], roof: [1.445, 1.47, 1.482, 1.484, 1.478, 1.465, 1.445],
    waist: 0.055, brow: 0.18, crown: 0.045, wheel: { spokes: 7, cap: true },
  },
  cross: {
    F: 2.13, R: -2.13, W: 0.91, front: 1.31, back: -1.32, r: 0.352, floor: 0.23,
    shoulder: [0.86, 0.935, 0.99, 1.005, 1.015, 1.03, 1.045], lip: [2.01, 0.955], cowl: [1.0, 1.13], head: [0.3, 1.63],
    top: [-1.82, 1.625], foot: [-2.05, 1.18], deck: [-2.12, 1.08],
    belt: [1.09, 1.095, 1.1, 1.105, 1.112, 1.125, 1.15], roof: [1.61, 1.642, 1.655, 1.657, 1.652, 1.642, 1.622],
    waist: 0.055, brow: 0.195, crown: 0.045, wheel: { spokes: 5, twin: true },
  },
  sedan: {
    F: 2.24, R: -2.24, W: 0.89, front: 1.38, back: -1.25, r: 0.322, floor: 0.17,
    shoulder: [0.74, 0.8, 0.85, 0.87, 0.89, 0.91, 0.93], lip: [2.1, 0.81], cowl: [1.06, 1.0], head: [0.3, 1.49],
    top: [-1.18, 1.475], foot: [-1.78, 1.075], deck: [-2.16, 1.01],
    belt: [0.96, 0.962, 0.965, 0.97, 0.978, 0.992, 1.015], roof: [1.455, 1.487, 1.502, 1.502, 1.496, 1.474, 1.434],
    waist: 0.055, brow: 0.205, crown: 0.045, wheel: { spokes: 10 },
  },
  van: {
    F: 2.2, R: -2.2, W: 0.92, front: 1.4, back: -1.32, r: 0.315, floor: 0.19,
    shoulder: [0.79, 0.87, 0.94, 0.955, 0.96, 0.965, 0.97], lip: [2.03, 0.9], cowl: [1.3, 1.11], head: [0.62, 1.79],
    top: [-2.05, 1.8], foot: [-2.16, 1.12], deck: [-2.19, 1.03],
    belt: [1.05, 1.055, 1.06, 1.06, 1.06, 1.06, 1.07], roof: [1.76, 1.8, 1.812, 1.815, 1.815, 1.812, 1.795],
    waist: 0.04, brow: 0.16, crown: 0.04, wheel: { spokes: 9, cap: true },
  },
}
/** how high the plate behind sits */
const REAR = { hatch: 4.6, cross: 4.4, sedan: 3.6, van: 4.2 }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** from the floor up: thirteen points on every line, from the middle of the nose round the right side to the middle of the tail */
function linesOf(f: Form): V3[][] {
  const { F, R, W } = f
  const X = [F - 0.36, f.front, f.front - 0.75, (f.front + f.back) / 2, f.back + 0.72, f.back, R + 0.32]
  const plan = [0.93, 0.985, 1, 1.002, 1, 0.985, 0.93]
  const low = (fx: number, rx: number, y: number | number[], z: number, nose = y as number, tail = y as number): V3[] => {
    const at = (i: number) => (typeof y === 'number' ? y : y[i])
    return [[fx, nose, 0], [fx - 0.03, nose, W * 0.4], [fx - 0.13, mix(nose, at(0), 0.4), W * 0.82 * (0.4 + z * 0.6)], ...X.map((x, i): V3 => [x, at(i), W * plan[i] * z]), [rx + 0.1, mix(tail, at(6), 0.4), W * 0.84 * (0.4 + z * 0.6)], [rx + 0.025, tail, W * 0.4], [rx, tail, 0]]
  }
  const high = (front: [number, number], rear: [number, number], y: number[], z: number, drop: number, corner = 0.62): V3[] => {
    const [a, b] = [front[0] - 0.3, rear[0] + 0.22]
    return [[front[0], front[1], 0], [front[0] - 0.025, front[1] - drop * 0.25, z * 0.42], [front[0] - 0.12, mix(front[1] - drop, y[0], 0.35), z * (corner + 0.2)], ...y.map((h, i): V3 => [mix(a, b, i / 6), h, z * [0.965, 0.99, 1, 1, 0.995, 0.985, 0.95][i]]), [rear[0] + 0.07, mix(rear[1] - drop, y[6], 0.35), z * (corner + 0.22)], [rear[0] + 0.015, rear[1] - drop * 0.25, z * 0.42], [rear[0], rear[1], 0]]
  }
  const s = f.shoulder
  const under = s[3] - f.floor
  const edge = low(f.lip[0], f.deck[0], s.map((h) => h + 0.045), 0.972, f.lip[1], f.deck[1])
  const base = high(f.cowl, f.foot, f.belt, W - f.waist, 0.02)
  const brow = high(f.head, f.top, f.roof.map((h) => h - 0.03), W - f.brow, 0.035)
  // the bonnet and the boot are lifted a little between their edges
  const hood = edge.map((p, i): V3 => [mix(p[0], base[i][0], 0.52), mix(p[1], base[i][1], 0.55) + [0.03, 0.03, 0.025, 0.015, 0.005, 0, 0, 0, 0, 0, 0.012, 0.02, 0.02][i], mix(p[2], base[i][2], 0.5)])
  const pane = (k: number) => base.map((p, i): V3 => [mix(p[0], brow[i][0], k), mix(p[1], brow[i][1], k) + (i < 3 || i > 9 ? 0.012 : 0), mix(p[2], brow[i][2], k) + 0.018 * Math.min(1, p[2] * 2)])
  const over = brow.map((p, i): V3 => [i < 3 ? p[0] - 0.1 : i > 9 ? p[0] + 0.1 : p[0], p[1] + 0.034, p[2] * 0.86])
  const ridge = brow.map((p, i): V3 => [i < 3 ? p[0] - 0.24 : i > 9 ? p[0] + 0.24 : p[0], f.roof[Math.min(6, Math.max(0, i - 3))] + f.crown * 0.6 + (i < 3 || i > 9 ? 0.02 : 0), p[2] * 0.45])
  return [
    low(F - 0.2, R + 0.2, f.floor + 0.01, 0.86),
    low(F - 0.07, R + 0.06, f.floor, 0.945),
    low(F - 0.015, R + 0.015, f.floor + under * 0.18, 0.985),
    low(F + 0.005, R - 0.01, f.floor + under * 0.44, 1),
    low(F - 0.015, R, s.map((h) => mix(f.floor, h, 0.74)), 0.998, mix(f.floor, f.lip[1], 0.7), mix(f.floor, f.deck[1], 0.72)),
    low(F - 0.055, mix(R, f.deck[0], 0.6), s, 0.995, f.lip[1] - 0.075, f.deck[1] - 0.07),
    edge, hood, base, pane(0.36), pane(0.72), brow, over, ridge, ridge.map((p, i): V3 => [p[0], f.roof[Math.min(6, Math.max(0, i - 3))] + f.crown + (i < 3 || i > 9 ? 0.01 : 0), 0]),
  ]
}

// ---- wheels. `z` is how far out its face is
function wheel(to: Pile, w: Wheel, z: number, level: Level) {
  to.turn = [w.x, w.r]
  const { r } = w
  const put = (list: [number, number, Stuff?][], n: number) => to.lathe(w.x, w.r, list, n)
  if (level === 2) {
    put([[r, z, TYRE], [r * 0.66, z + 0.004, CAP], [0.001, z + 0.004]], 8)
    to.turn = null
    return
  }
  const near = level === 0
  const n = near ? 20 : 12
  const rim = r * 0.68
  put(near ? [[r * 0.97, z - 0.2, TREAD], [r, z - 0.16, TREAD], [r, z - 0.035, TYRE], [r * 0.955, z - 0.004, TYRE], [r * 0.83, z + 0.006, TYRE], [rim + 0.012, z - 0.012]] : [[r, z - 0.2, TREAD], [r, z - 0.01, TYRE], [rim, z - 0.005]], n)
  const metal = w.cap ? CAP : RIM
  if (!near) {
    put([[rim, z - 0.012, metal], [rim * 0.86, z - 0.02]], n)
    put([[rim * 0.3, z - 0.02, metal], [0.001, z - 0.015]], 6)
    const on = (rad: number, i: number): V3 => [w.x + Math.cos((i / 20) * Math.PI * 2) * rad, r + Math.sin((i / 20) * Math.PI * 2) * rad, z - 0.02]
    for (let i = 0; i < 20; i++) to.quad(on(rim * 0.3, i), on(rim * 0.88, i), on(rim * 0.88, i + 1), on(rim * 0.3, i + 1), i % 4 > 1 ? HOLE : metal)
  } else {
    put([[rim + 0.012, z - 0.012, metal], [rim + 0.004, z - 0.002, metal], [rim - 0.012, z - 0.008, metal], [rim - 0.024, z - (w.cap ? 0.03 : 0.1), w.cap ? HOLE : DISC], [0.03, z - (w.cap ? 0.03 : 0.1)]], n)
    put([[0.052, z - 0.06, metal], [0.05, z - 0.016, metal], [0.034, z - 0.012, metal], [0.001, z - 0.012]], 10)
  }
  if (near) for (let i = 0; i < w.spokes; i++) for (const side of w.twin ? [-1, 1] : [0]) {
    const a = (i / w.spokes) * Math.PI * 2 + 0.3
    const [w0, w1, d] = w.cap ? [0.013, 0.036, 0.016] : w.twin ? [0.013, 0.012, 0.05] : [0.013, 0.013, 0.05]
    const [b0, b1] = [a + side * 0.3, a + side * 0.13]
    const on = (rad: number, ang: number, off: number, out: number): V3 => [w.x + Math.cos(ang) * rad - Math.sin(ang) * off, w.r + Math.sin(ang) * rad + Math.cos(ang) * off, out]
    const [ri, ro] = [0.034, rim - 0.008]
    const [fi, fo] = [z - 0.022, z - 0.01]
    const q = [on(ri, b0, -w0, fi), on(ro, b1, -w1, fo), on(ro, b1, w1, fo), on(ri, b0, w0, fi)]
    const k = q.map((p): V3 => [p[0], p[1], p[2] - d])
    to.quad(q[0], q[1], q[2], q[3], metal)
    to.quad(k[0], k[1], q[1], q[0], metal), to.quad(q[3], q[2], k[2], k[3], metal)
  }
  to.turn = null
}

/** what the press leaves in the panels: an edge along the doors with a hollow under it, a sill that stands out, lips round the
 * wheels, and the ledge of the bumpers. And the lines along which the light has to break */
function pressing(f: Form, type: Exclude<Kind, 'taxi'>) {
  const wheels = [f.front, f.back]
  const van = type === 'van'
  const lip = f.r + (type === 'cross' || van ? 0.055 : 0.045)
  const soft = (a: number, b: number, k: number) => ((t) => t * t * (3 - 2 * t))(Math.min(1, Math.max(0, (k - a) / (b - a))))
  // the edge rises a little towards the tail
  const edge = (x: number) => f.shoulder[3] - (van ? 0.1 : 0.115) + (x + 0.4) * -0.022
  const sill = f.floor + (van ? 0.24 : 0.215)
  const ledge = { hatch: 0.585, cross: 0.66, sedan: 0.62, van: 0.6 }[type]
  const nose = f.lip[1] - 0.2
  const along = (x: number) => soft(f.F - 0.25, f.F - 0.75, x) * soft(f.R + 0.1, f.R + 0.5, x)
  const between = (x: number) => soft(f.back + lip - 0.02, f.back + lip + 0.2, x) * soft(f.front - lip + 0.02, f.front - lip - 0.2, x)
  const press = (x: number, y: number, _z: number, n: V3) => {
    let d = 0
    const side = soft(0.55, 0.85, Math.abs(n[2]))
    if (side > 0 && y < f.belt[3]) {
      const s = edge(x) - y
      if (s > 0) d -= side * along(x) * 0.0105 * (s / 0.055) * Math.exp(1 - s / 0.055)
      const t = sill - y
      d += side * between(x) * 0.016 * soft(-0.012, 0.03, t)
      for (const w of wheels) d += side * 0.013 * Math.exp(-Math.max(0, Math.hypot(x - w, y - f.r) - lip) / 0.028)
    }
    const end = soft(0.4, 0.8, Math.abs(n[0]) + Math.abs(n[2]) * soft(Math.abs(f.R) - 0.55, Math.abs(f.R) - 0.25, Math.abs(x)))
    if (end > 0) d += end * (x < 0 ? 0.02 * soft(ledge + 0.012, ledge - 0.02, y) : 0.012 * soft(nose + 0.012, nose - 0.02, y))
    return d
  }
  const off = 9
  const on = (g: (x: number, y: number) => number) => (p: { x: number; y: number; u: number; v: number }) => (p.v > 7.9 || p.u < 2.2 || p.u > 9.9 ? off : g(p.x, p.y))
  const ends = (y: number, back: boolean) => (p: { x: number; y: number; v: number }) => (p.v > 7 || (back ? p.x > f.back - lip * 0.8 : p.x < f.front + lip * 0.8) ? off : p.y - y)
  return {
    press,
    lines: [
      ...[-0.006, 0.008, 0.06].map((k) => on((x, y) => edge(x) - y - k)),
      ...[-0.012, 0.009, 0.03].map((k) => on((x, y) => (x > f.front - lip || x < f.back + lip ? off : sill - y - k))),
      ...wheels.map((w) => on((x, y) => (y < f.r ? off : Math.hypot(x - w, y - f.r) - lip - 0.035))),
      ...[0.012, -0.004, -0.02].flatMap((k) => [ends(ledge + k, true), ends(nose + k, false)]),
    ],
  }
}

/** white, with a yellow lamp on the roof, the word on the doors in front and its number on those behind: so are the taxis here */
function doors(k: Pile, f: Form) {
  const h = new Hull(linesOf(f), Array(12).fill(1), Array(14).fill(1))
  const all: V3[] = []
  for (let u = 3; u < 10; u += 0.06) for (let v = 1; v < 5; v += 0.06) all.push(h.at(u, v).p)
  const on = (x: number, y: number) => all.reduce((b, p) => ((p[0] - x) ** 2 + (p[1] - y) ** 2 < (b[0] - x) ** 2 + (b[1] - y) ** 2 ? p : b))[2] + 0.007
  for (const [what, mid, y0, y1, wide] of [[1, 0.42, 0.53, 0.67, 0.63], [2, -0.52, 0.56, 0.665, 0.46]]) for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
    const [a, b] = [i / 4, (i + 1) / 4]
    const at = (t: number, y: number): V3 => { const x = mid + (t - 0.5) * wide * s; return [x, y, on(x, y) * s] }
    k.plate(at(a, y0), at(b, y0), at(b, y1), at(a, y1), [a, b], what)
  }
}

const made = new Map<string, Look>()
export function car(kind: Kind, level: Level, /** with somebody at the wheel */ driven = false): Look {
  const name = kind + level + driven
  let o = made.get(name)
  if (o) return o
  if (driven && level === 0) {
    const { body, glass } = car(kind, 0)
    const f = FORMS[kind === 'taxi' ? 'sedan' : kind]
    const who = new Pile()
    person(who, f.cowl[0] - (kind === 'van' ? 1.4 : 1.36), f.floor + 0.42, -0.37, stuff(kind === 'van' ? '#5d6b76' : '#8a8f8c', 0.95))
    o = { body: mergeGeometries([body, who.done()]), glass }
  } else if (kind === 'taxi') {
    // the same body, with a sign on it
    const { body, glass } = car('sedan', level)
    const sign = new Pile()
    if (level < 2) {
      const f = FORMS.sedan
      const y = f.roof[2] + f.crown * 0.6
      sign.box([-0.3, -0.16], [y, y + 0.03], [-0.17, 0.17], TRIM)
      doors(sign, f)
      sign.lump([-0.23, y + 0.1, 0], [0.075, 0.09, 0.19], stuff('#f2c21a', 0.3, 0, 0, 2), { square: 0.75, around: 8, up: 6 })
    }
    o = level < 2 ? { body: mergeGeometries([body, sign.done()]), glass } : { body, glass }
  } else o = finished(build(kind, level))
  made.set(name, o)
  return o
}

const finished = (steps: Generator<void, Look>): Look => {
  let step = steps.next()
  while (!step.done) step = steps.next()
  return step.value
}
/** the same as `car`, a little at a time */
function* shape(kind: Exclude<Kind, 'taxi'>, level: Level): Generator<void> {
  const name = `${kind}|${level}|false`
  if (!made.has(name)) made.set(name, yield* build(kind, level))
}

function* build(type: Exclude<Kind, 'taxi'>, level: Level): Generator<void, Look> {
  const f = FORMS[type]
  const near = level === 0
  const p0 = near ? pressing(f, type) : null
  const h = new Hull(linesOf(f), near ? [2, 2, 3, 2, 2, 2, 2, 2, 2, 3, 2, 2] : level === 1 ? [0, 1, 2, 1, 1, 1, 1, 1, 1, 2, 0, 1] : [0, 1, 1, 1, 0, 1, 0, 1, 1, 1, 0, 1], near ? [1, 1, 1, 1, 1, 1, 2, 2, 1, 1, 1, 2, 1, 1] : level === 1 ? [0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1] : [0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1], p0?.press)
  if (level === 1) h.seek = 0.4
  const van = type === 'van'
  const tough = type === 'cross' || van
  const [su, sv] = [0.36, 0.13]
  const flat = (p: [number, number][], r = 0) => outline(p.map(([a, b]): [number, number] => [a, b]), su, sv, r)
  const rear = (p: [number, number][], r = 0) => outline(p, su, sv, r, (s) => [12 - s.u, s.v])
  const arch = f.r + (tough ? 0.055 : 0.045)
  const wheels = [f.front, f.back]
  const round = (grow: number) => (p: { x: number; y: number; z: number; v: number }) => (p.v > 8 || p.z < 0.4 ? 1 : Math.min(...wheels.map((x) => Math.hypot(p.x - x, (p.y - f.r) * (p.y < f.r ? 0.6 : 1)) - arch - grow)))

  // ---- the shapes, from the big ones to the small ones that lie in them
  const lamp = { hatch: [[1.35, 4.75], [2.3, 4.35], [3.05, 5.1], [3.55, 5.75], [2.6, 5.75], [1.5, 5.4]], cross: [[1.25, 5], [2.3, 4.8], [3.05, 5.2], [3.3, 5.6], [2.6, 5.7], [1.25, 5.5]], sedan: [[1.2, 4.75], [2.3, 4.5], [3.05, 5.05], [3.45, 5.7], [2.6, 5.7], [1.3, 5.25]], van: [[1.5, 4.5], [2.4, 4.3], [3.05, 5], [3.3, 5.8], [2.7, 5.9], [1.65, 5.5]] }[type] as [number, number][]
  const tail = { hatch: [[1.75, 5], [2.9, 4.8], [3.3, 6], [2.95, 7.6], [2.3, 7.7], [2.05, 6]], cross: [[1.1, 5.35], [2.7, 4.9], [3.6, 5.4], [3.45, 5.95], [2.4, 6.1], [1.1, 5.95]], sedan: [[0.95, 5.05], [2.6, 4.75], [3.4, 5.2], [3.35, 5.8], [2.4, 5.85], [0.95, 5.75]], van: [[2.15, 4.3], [2.85, 4.3], [2.95, 7.9], [2.35, 7.9]] }[type] as [number, number][]
  const [pillarA, pillarB, pillarC, pillarD] = { hatch: [2.95, 6.05, 8.55, 9.35], cross: [2.95, 6.05, 8.25, 9.45], sedan: [2.95, 6.05, 8.65, 9.15], van: [2.95, 5.05, 7.35, 9.1] }[type]
  const pane = (a: number, b: number, a1 = a, b1 = b): [number, number][] => [[a, 8.35], [b, 8.35], [b1, 10.75], [a1, 10.75]]
  const lower = { hatch: 2.6, cross: 3, sedan: 2.4, van: 3.2 }[type]
  const cuts: Cut[] = []
  const cut = (name: string, at: Cut['at']) => cuts.push({ name, at })
  if (tough) cut('trim', (p) => (p.v > 7 ? 1 : Math.min(p.y - (f.floor + 0.13), Math.min(...wheels.map((x) => Math.hypot(p.x - x, p.y - f.r) - arch - 0.06)))))
  else if (near) cut('trim', (p) => p.y - (f.floor + (p.u < 2.4 || p.u > 9.6 ? 0.07 : 0.035)))
  cut('arch', round(0))
  cut('cowl', flat([[-2, 7.75], [2.5, 7.75], [2.62, 8.3], [-2, 8.3]]))
  cut('band', flat([[-2, 8.15], [2.5, 8.15], [2.42, 11.1], [-2, 11.1]]))
  cut('screen', flat([[-2, 8.45], [2.28, 8.45], [2.22, 10.8], [-2, 10.8]], near ? 0.02 : 0))
  cut('band', rear(van ? [[-2, 8.2], [2.1, 8.2], [2.05, 10.9], [-2, 10.9]] : [[-2, 8.05], [2.45, 8.05], [2.4, 11], [-2, 11]], near ? 0.03 : 0))
  cut('rear', rear(van ? [[-2, 8.4], [1.95, 8.4], [1.9, 10.7], [-2, 10.7]] : [[-2, 8.35], [2.25, 8.35], [2.2, 10.7], [-2, 10.7]], near ? 0.02 : 0))
  const over = type === 'cross' || type === 'van' ? 11 : 10.95
  if (van) cut('band', flat([[2.85, 8.1], [5.25, 8.1], [5.15, over], [3.02, over]], near ? 0.02 : 0)), cut('band', flat([[5.35, 8.1], [9.2, 8.1], [9.2, over], [5.35, over]], near ? 0.02 : 0))
  else cut('band', flat([[2.8, 8.05], [pillarD + 0.12, 8.05], [pillarD - 0.05, over], [3.02, over]], near ? 0.02 : 0))
  const gap = van ? 0.12 : 0.13
  cut('side', flat(pane(pillarA + 0.1, pillarB - gap, pillarA + 0.24), near ? 0.026 : 0))
  cut('back', flat(pane(pillarB + gap, pillarC - 0.1, pillarB + gap, pillarC - 0.14), near ? 0.026 : 0))
  if (type !== 'hatch') cut('back', flat(pane(pillarC + 0.06, pillarD - 0.08, pillarC + 0.02, pillarD - (type === 'sedan' ? 0.32 : 0.22)), near ? 0.012 : 0))
  if (level < 2) {
    // the mouth, and the one under it
    if (type === 'cross') cut('grille', flat([[-2, 3.7], [1.15, 3.7], [1.3, 5.3], [-2, 5.3]], near ? 0.02 : 0)), level || cut('mouth', flat([[-2, 2.2], [1.4, 2.2], [1.25, 2.9], [-2, 2.9]], 0))
    else cut('grille', flat(van ? [[-2, 4.55], [1.3, 4.55], [1.35, 5.1], [-2, 5.1]] : [[-2, 4.75], [1.05, 4.75], [1.1, 5.1], [-2, 5.1]], 0)), cut('mouth', flat([[-2, lower - 0.9], [1.7, lower - 0.9], [1.35, lower + 0.55], [-2, lower + 0.55]], near ? 0.02 : 0))
    if (near) cut('nook', flat([[2.05, lower - 0.5], [2.8, lower - 0.5], [2.75, lower + 0.35], [2.25, lower + 0.45]], 0.012))
  }
  cut('lamp', flat(lamp, near ? 0.01 : 0))
  cut('tail', rear(tail, near ? 0.008 : 0))
  if (near) {
    cut('skirt', rear([[-2, 1], [2.3, 1], [2.05, 2.5], [-2, 2.5]], 0.02))
  }
  // the creases first, while the net is still wide: later they would run through every small triangle
  if (p0) yield, h.score(p0.lines), yield
  if (near) for (const [i, c] of cuts.entries()) i % 5 === 4 && (yield), h.cut([c], c.name === 'arch' ? 0.09 : ['lamp', 'tail', 'side', 'back'].includes(c.name) ? 0.07 : ['trim', 'cowl', 'skirt', 'grille'].includes(c.name) ? 0.16 : 0.12)
  else if (level === 1) for (const c of cuts) h.cut([c], c.name === 'arch' ? 0.3 : ['lamp', 'tail', 'mouth', 'grille'].includes(c.name) ? 0.15 : c.name === 'trim' ? 0.32 : 9)
  else h.cut([...cuts.filter((c) => ['screen', 'rear', 'lamp', 'tail'].includes(c.name)), { name: 'side', at: (p) => Math.max(8 - p.v, p.v - 11, 3 - p.u, p.u - pillarD - 0.2) }], 9)

  if (near) yield

  // ---- put together
  const [k, g] = [new Pile(), new Pile()]
  h.emit(k, ['skin'], PAINT)
  h.emit(k, ['trim', 'cowl', 'skirt'], TRIM)
  h.emit(k, ['band'], GLOSS)
  if (near) {
    h.emit(k, ['screen', 'rear', 'side', 'back'], null, 0.009, DEEP)
    h.emit(g, ['screen', 'side'], PANE, 0.008)
    h.emit(g, ['rear', 'back'], DARK, 0.008)
    h.emit(k, ['grille', 'mouth', 'nook'], DEEP, 0.045, TRIM)
    h.emit(k, ['lamp'], stuff('#3b3e41', 0.25, 0.6), 0.05, stuff('#26282a', 0.3, 0.3))
    h.emit(g, ['lamp'], LENS)
    // a red glass over a lit bed
    h.emit(k, ['tail'], REDBED, 0.04, stuff('#2a0506', 0.4))
    h.emit(g, ['tail'], REDLENS, 0.001)
    const lip = h.emit(k, ['arch'], null, 0.03, tough ? TRIM : PAINT, [0, 0, 1])
    // the dark of the wheel's house
    for (const [a, b] of lip) {
      const x = Math.abs(a[0] - f.front) < 0.7 ? f.front : f.back
      k.quad(a, b, [b[0], b[1], 0.42], [a[0], a[1], 0.42], DEEP)
      k.tri([a[0], a[1], 0.42], [b[0], b[1], 0.42], [x, f.r, 0.42], DEEP)
    }
  } else {
    h.emit(k, ['screen', 'rear', 'side', 'back'], stuff('#10161a', 0.05))
    h.emit(k, ['grille', 'mouth', 'nook'], DEEP)
    h.emit(k, ['lamp'], CLEAR)
    if (level === 1) h.band(k, lamp.slice(0, 3), 0.03, LAMP, 0.012, 0.3)
    h.emit(k, ['tail'], TAIL)
    const lip = h.emit(k, ['arch'], null, 0.001, DEEP, [0, 0, 1])
    for (const [a, b] of lip) k.tri(a, b, [Math.abs(a[0] - f.front) < 0.7 ? f.front : f.back, f.r, 0.5], DEEP)
  }
  const z = f.W - (level === 2 ? -0.005 : 0.05)
  for (const x of wheels) wheel(k, { ...f.wheel, x, r: f.r }, z, level)
  // the floor
  k.quad([f.F - 0.2, f.floor + 0.02, 0], [f.R + 0.2, f.floor + 0.02, 0], [f.R + 0.2, f.floor + 0.02, f.W * 0.84], [f.F - 0.2, f.floor + 0.02, f.W * 0.84], DEEP)

  if (near) yield
  if (near) fittings(k, g, h, f, type, { lamp, tail, pillarB, pillarC, lower })
  else if (level === 1) k.lump([f.cowl[0] - 0.36, f.belt[0] + 0.07, f.W + 0.07], [0.06, 0.07, 0.1], PAINT, { around: 5, up: 4 })
  k.mirror()
  if (near) g.mirror()
  plates(k, h, f, type, level)
  if (near) k.put(new THREE.TorusGeometry(0.185, 0.015, 4, 14), DASH, new THREE.Matrix4().makeRotationY(Math.PI / 2).premultiply(new THREE.Matrix4().makeRotationZ(-0.38)).setPosition(f.cowl[0] - 0.72, f.belt[0] - 0.02, -0.36))
  if (near) yield
  return { body: k.done(), glass: near ? g.done() : null }
}

/** what is only seen from near: joints, handles, mirrors, wipers, what is inside */
function fittings(k: Pile, g: Pile, h: Hull, f: Form, type: Exclude<Kind, 'taxi'>, o: { lamp: [number, number][]; tail: [number, number][]; pillarB: number; pillarC: number; lower: number }) {
  const van = type === 'van'
  const joint = (way: [number, number][], wide = 0.005, soft = true) => h.band(k, way, wide, GAP, 0.002, 0.09, 0, soft)
  // what is told in metres is bent in metres, and laid down a step at a time
  const side = (way: [number, number][]) => bendy(way).flatMap(([x, y], i, all) => {
    if (!i) return [h.find(x, y, 8.4)]
    const [a, b] = all[i - 1]
    const n = Math.ceil(Math.hypot(x - a, y - b) / 0.16)
    return Array.from({ length: n }, (_, j) => h.find(a + ((x - a) * (j + 1)) / n, b + ((y - b) * (j + 1)) / n, 8.4))
  })
  // over the shoulder the sheet lies almost flat, and there it is the height on the net that is known
  const over = (x: number, vs = [5.4, 6.1, 6.8, 7.5, 8.08]) => vs.map((v): [number, number] => {
    let [a, b] = [2.5, 10]
    for (let i = 0; i < 14; i++) h.at((a + b) / 2, v).p[0] > x ? (a = (a + b) / 2) : (b = (a + b) / 2)
    return [a, v]
  })
  const door = (way: [number, number][]) => joint(side(way), 0.005, false)
  const foot = f.floor + (type === 'cross' ? 0.14 : 0.075)
  const xB = h.at(o.pillarB, 8.1).p[0]
  const xA = f.front - f.r - (type === 'hatch' ? 0.2 : 0.24)
  // the doors
  const front0 = [xA + 0.03, f.shoulder[2] - 0.05]
  const front = side([[front0[0], front0[1]], [xA, foot + 0.12], [xA - 0.05, foot]])
  joint([...over(front0[0]).reverse(), ...front], 0.005, false)
  door([[xA - 0.05, foot], [xB, foot]])
  joint([...over(xB).reverse(), ...side([[xB, f.shoulder[3] - 0.03], [xB - 0.01, foot]])], 0.005, false)
  const [xC, bend1] = [f.back + f.r + 0.12, f.back + f.r * 0.62]
  if (van) {
    // a sliding door, and the rail it runs on
    joint([...side([[xB, foot], [xC + 0.02, foot], [xC + 0.02, f.shoulder[4] - 0.03]]), ...over(xC + 0.02)], 0.005, false)
    h.band(k, side([[xC, f.shoulder[4] - 0.045], [f.R + 0.42, f.shoulder[5] - 0.045]]), 0.028, SEAM, 0.003, 0.15)
    h.band(k, side([[f.front - f.r - 0.14, 0.52], [f.back + f.r + 0.14, 0.52]]), 0.07, TRIM, 0.012, 0.4, 0.012)
  } else {
    joint([...side([[xB, foot], [xC + 0.03, foot], [xC - 0.03, foot + 0.12], [bend1 + 0.05, f.r * 2 + 0.05], [bend1 - 0.03, f.shoulder[4] - 0.03]]), ...over(bend1 - 0.04)], 0.005, false)
  }
  // the bonnet, the bumpers, the tail door
  joint([[0, 5.75], [1.2, 5.8], [2.5, 5.95], [3.15, 6.35], [3.2, 7], [2.85, 7.8]])
  const arch = f.r * 1.15
  const at = (x: number, y: number) => h.find(x, y, 8)
  const up = at(f.front + arch * 0.75, f.r + arch * 0.98)
  joint([[o.lamp[2][0], o.lamp[2][1] - 0.1], up])
  const down = at(f.back - arch * 0.8, f.r + arch * 0.95)
  if (type === 'sedan') {
    joint([[12, 5.05], [11, 5.02], [10.3, 5.0]]), joint([[12, 6.35], [10.6, 6.35], [9.6, 6.6], [9.35, 7.4], [9.5, 8]])
    joint([down, [10, 4.1], [12, 4.1]])
  } else {
    joint([down, [10, 3.75], [12, 3.75]])
    joint(van ? [[10.15, 3.75], [10.1, 8.1], [10.05, 11.15], [12, 11.2]] : [[10.2, 3.75], [10.1, 5], [9.75, 7.9], [9.72, 8.1]])
    if (van) joint([[11.97, 3.75], [11.97, 11.2]], 0.012)
  }
  // the lid of the tank
  if (!van) {
    const [cx, cy] = [f.back - 0.02, f.shoulder[5] - 0.075]
    joint(Array.from({ length: 15 }, (_, i): [number, number] => { const a = (i / 14) * Math.PI * 2; return at(cx + Math.cos(a) * 0.075, cy + Math.sin(a) * 0.07) }), 0.004, false)
  }
  // handles
  const grip = (x: number, y: number) => {
    const [u, v] = at(x, y)
    const { p, n } = h.at(u, v)
    k.lump([p[0], p[1] - 0.004, p[2] - 0.001], [0.07, 0.022, 0.004], SEAM, { around: 8, up: 3 })
    k.lump([p[0] - 0.005 * n[0], p[1] + 0.004, p[2] + 0.017], [0.092, 0.0125, 0.011], van ? TRIM : PAINT, { square: 0.6, around: 8, up: 4 })
  }
  const high = f.shoulder[3] - 0.055
  grip(xB + 0.17, high), grip(van ? xB - 0.17 : bend1 + 0.17, high + 0.012)

  // the mirror on its foot
  const m: V3 = [f.cowl[0] - 0.4, f.belt[0] + 0.085, f.W + 0.075]
  k.lump(m, [0.062, van ? 0.1 : 0.07, 0.105], PAINT, { square: 0.55, around: 10, up: 6 })
  k.lump([m[0] + 0.012, m[1] - (van ? 0.09 : 0.06), m[2] - 0.035], [0.045, 0.022, 0.085], TRIM, { square: 0.5, around: 6, up: 4 })
  k.quad([m[0] - 0.061, m[1] - 0.05, m[2] - 0.085], [m[0] - 0.061, m[1] - 0.05, m[2] + 0.085], [m[0] - 0.061, m[1] + 0.05, m[2] + 0.085], [m[0] - 0.061, m[1] + 0.05, m[2] - 0.085], stuff('#aeb9c2', 0.02, 1))

  // the wipers lie at the foot of the glass
  const wiper = (way: [number, number][], lift: number) => h.band(k, way, 0.016, SEAM, lift, 0.2, 0.012)
  wiper([[0.25, 8.52], [1.1, 8.62], [1.9, 8.66]], 0.02)
  // lamps behind their clear glass: a round eye, a smaller one, and a line of light under them
  const inside = (u: number, v: number, deep: number): V3 => {
    const { p, n } = h.at(u, v)
    return [p[0] - n[0] * deep, p[1] - n[1] * deep, p[2] - n[2] * deep]
  }
  const mid = o.lamp.reduce((a, p) => [a[0] + p[0] / o.lamp.length, a[1] + p[1] / o.lamp.length], [0, 0])
  for (const [du, r] of [[-0.28, 0.036], [0.32, 0.042]]) {
    const u = mid[0] + du
    const { n } = h.at(u, mid[1])
    const to = new THREE.Vector3(n[0] + 1.2, n[1] * 0.3, n[2] * 0.7).normalize()
    const q = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), to))
    const [c, d] = [inside(u, mid[1] + 0.08, 0.038), inside(u, mid[1] + 0.08, 0.044)]
    k.put(new THREE.RingGeometry(r * 0.72, r * 1.12, 12), CHROME, q.clone().setPosition(...c))
    k.put(new THREE.SphereGeometry(r * 0.78, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.6), stuff('#aeb8be', 0.04, 0.45, 0, 2), q.clone().setPosition(...d))
  }
  const low = o.lamp.slice(0, 3).map(([u, v]): [number, number] => [mix(mid[0], u, 0.84), mix(mid[1], v, 0.74)])
  h.band(k, low, 0.014, LAMP, -0.016, 0.1)
  // bars across the mouths
  const bars = (list: number[], wide: number, to: number, of: Stuff) => list.forEach((v) => h.band(k, [[0, v], [to, v]], wide, of, -0.008, 0.2, 0.03))
  if (type === 'cross') bars([3.98, 4.28, 4.58, 4.88, 5.14], 0.014, 1.16, GLOSS), h.band(k, [[0, 5.3], [1.28, 5.3], [1.14, 3.7], [0, 3.7]], 0.016, GLOSS, 0.004, 0.2, 0.01), bars([2.55], 0.014, 1.3, TRIM)
  else bars([4.92], 0.016, 1.03, van ? TRIM : CHROME), bars([o.lower - 0.6, o.lower - 0.3, o.lower, o.lower + 0.3], 0.012, 1.45, TRIM)
  // the fog lamp in its corner
  const { n: fn } = h.at(2.42, o.lower)
  k.put(new THREE.CircleGeometry(0.028, 10), stuff('#aab1b5', 0.06, 0.5), new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...fn))).setPosition(...inside(2.42, o.lower, 0.03)))
  // what shines in the lamps behind: a line of light, and the clear one for going back
  const t = o.tail
  const [tu, tv] = [0, 1].map((i) => t.reduce((a, p) => a + p[i] / t.length, 0))
  const up1 = Math.max(...t.map((p) => p[1])) - Math.min(...t.map((p) => p[1])) > 2
  h.band(k, up1 ? [[12 - tu, tv - 1.05], [12 - tu, tv + 1.05]] : [[12 - tu - 0.62, tv + 0.12], [12 - tu + 0.75, tv + 0.1]], 0.022, stuff('#ff4a3c', 0.2, 0, 0, 3), -0.022, 0.12)
  h.band(k, up1 ? [[12 - tu - 0.16, tv - 0.62], [12 - tu + 0.16, tv - 0.62]] : [[12 - tu + 0.3, tv - 0.2], [12 - tu + 0.75, tv - 0.18]], up1 ? 0.05 : 0.026, stuff('#f2ece8', 0.15), -0.012, 0.12)
  // red eyes low in the bumper behind
  h.band(k, [[9.8, 2.75], [10.4, 2.75]], 0.035, stuff('#9c1416', 0.12), 0.004)
  // a third lamp over the rear window
  h.band(k, [[11.55, 11.35], [12, 11.35]], 0.02, stuff('#7c1012', 0.15, 0, 0, 3), 0.004)
  // rails on the roof
  if (type === 'cross') h.band(k, [[4, 11.55], [8.6, 11.55]], 0.028, stuff('#2a2b2d', 0.35, 0.4), 0.034, 0.3, 0.03)

  // ---- inside
  const floor = f.floor + 0.1
  const seat = (x: number, zz: number, wide: number, back = 0.6) => {
    k.lump([x + 0.02, floor + 0.29, zz], [0.26, 0.085, wide], CLOTH, { square: 0.55, around: 6, up: 4 })
    k.lump([x - 0.27, floor + 0.32 + back / 2, zz], [0.075, back / 2, wide], CLOTH, { square: 0.6, around: 10, up: 6, lean: 0.2 })
    k.lump([x - 0.36, floor + 0.38 + back, zz], [0.045, 0.085, wide * 0.5], CLOTH, { square: 0.7, around: 10, up: 6, lean: 0.12 })
  }
  const row = f.cowl[0] - (van ? 1.32 : 1.28)
  seat(row, 0.37, 0.235, type === 'cross' || van ? 0.62 : 0.55)
  if (!van) seat(row - 0.86, 0.33, 0.33, type === 'cross' ? 0.56 : 0.48)
  k.lump([f.cowl[0] - 0.42, f.belt[0] - 0.09, 0], [0.24, 0.11, f.W - 0.14], DASH, { square: 0.6, around: 8, up: 5 })
  k.box([row - 0.2, f.cowl[0] - 0.5], [floor, floor + 0.32], [0, 0.1], DASH, [2])
  k.quad([f.cowl[0] - 0.2, floor, 0], [f.R + 0.3, floor, 0], [f.R + 0.3, floor, f.W - 0.1], [f.cowl[0] - 0.2, floor, f.W - 0.1], DASH)
  void g
}

/** the plates in the yellow of the country, the wiper of the rear window and the fin on the roof: these have no mirror */
function plates(k: Pile, h: Hull, f: Form, type: Exclude<Kind, 'taxi'>, level: Level) {
  if (level === 2) return
  const v0 = { hatch: 3.55, cross: 3.3, sedan: 3.45, van: 3.75 }[type]
  const vr = REAR[type]
  for (const [u, v, way] of [[0, v0, 1], [h.us, vr, -1]]) {
    const { p, n } = h.at(u, v)
    const lean = new THREE.Matrix4().makeRotationZ(Math.atan2(n[1] * way, Math.abs(n[0]))).setPosition(p[0], p[1], 0)
    const flat = (z0: number, z1: number, hh: number, out: number, of: Stuff) => {
      const q = [[out, -hh, z0], [out, -hh, z1], [out, hh, z1], [out, hh, z0]].map(([x, y, z]) => new THREE.Vector3(x * way, y, -z * way).applyMatrix4(lean).toArray() as V3)
      if (of === PLATE) k.plate(q[0], q[1], q[2], q[3])
      else k.quad(q[0], q[1], q[2], q[3], of)
    }
    if (level === 0) flat(-0.272, 0.272, 0.069, 0.02, TRIM)
    flat(-0.26, 0.26, 0.0575, 0.024, PLATE)
  }
  if (level) return
  if (type !== 'sedan' && type !== 'van') h.band(k, [[12, 8.5], [11.2, 8.55], [10.7, 8.6]], 0.014, SEAM, 0.016, 0.2, 0.01), k.lump(h.at(12, 8.35).p, [0.03, 0.025, 0.035], SEAM, { around: 6, up: 4 })
  if (type === 'cross' || type === 'sedan') {
    const [x, y] = [f.top[0] + 0.3, f.roof[4] + f.crown * 0.7]
    const [a, c]: V3[] = [[x + 0.08, y, 0], [x - 0.06, y + 0.038, 0]]
    for (const s of [1, -1]) k.tri(a, s > 0 ? c : [x - 0.06, y - 0.01, -0.022], s > 0 ? [x - 0.06, y - 0.01, 0.022] : c, PAINT)
  }
}

// ---- the skin of all of them
/** the street that lies on the lacquer: sky, a row of houses and trees all round, asphalt below */
let mirror: THREE.CanvasTexture | null = null
function street() {
  if (mirror) return mirror
  const [w, hh] = [1024, 512]
  const c = document.createElement('canvas')
  c.width = w
  c.height = hh
  const g = c.getContext('2d', FLAT)!
  const line = hh / 2
  const sky = g.createLinearGradient(0, 0, 0, line)
  for (const [at, col] of [[0, '#5f9bd3'], [0.45, '#8fc0e6'], [0.8, '#d3e4ee'], [1, '#f1ede2']] as const) sky.addColorStop(at, col)
  g.fillStyle = sky
  g.fillRect(0, 0, w, line)
  const ground = g.createLinearGradient(0, line, 0, hh)
  for (const [at, col] of [[0, '#8d8a85'], [0.08, '#6d6c6b'], [0.4, '#4e4e50'], [1, '#1d1d1f']] as const) ground.addColorStop(at, col)
  g.fillStyle = ground
  g.fillRect(0, line, w, hh)
  g.filter = 'blur(1.2px)'
  const cols = ['#d9d0c0', '#c9bfae', '#e4ddd0', '#bdb3a4', '#cfc8bd', '#d6c7ae']
  for (let x = -10, i = 0; x < w + 20; i++) {
    const wide = 34 + roll(i + 0.3) * 46
    const high = 34 + roll(i + 0.7) * 46
    if (roll(i + 0.1) > 0.12) {
      g.fillStyle = cols[i % cols.length]
      g.fillRect(x, line - high, wide - 5, high)
      g.fillStyle = 'rgba(50,58,66,0.55)'
      for (let y = line - high + 6; y < line - 14; y += 11) for (let q = x + 5; q < x + wide - 12; q += 13) g.fillRect(q, y, 6, 6)
    }
    x += wide
  }
  for (let i = 0; i < 26; i++) {
    const [x, r] = [roll(i + 5) * w, 9 + roll(i + 9) * 15]
    g.fillStyle = i % 2 ? '#3f5a2c' : '#54703a'
    g.beginPath()
    g.ellipse(x, line - 8 - r, r * 1.3, r, 0, 0, 7)
    g.fill()
  }
  // parked cars and the kerb of the other side close the foot of it
  g.fillStyle = '#4a4a4c'
  g.fillRect(0, line - 7, w, 9)
  mirror = new THREE.CanvasTexture(c)
  mirror.mapping = THREE.EquirectangularReflectionMapping
  mirror.colorSpace = THREE.SRGBColorSpace
  return mirror
}
/** `drives`: its wheels turn, and its lamps are lit when it gets dark. Call `finish` after the last rising() */
export function carSkin(drives = false) {
  const body = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMap: street(), envMapIntensity: 2.3, roughness: 1, metalness: 1 })
  const glass = new THREE.MeshStandardMaterial({ vertexColors: true, envMap: street(), envMapIntensity: 1.35, roughness: 1, metalness: 0, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
  const finish = () => {
    for (const m of [body, glass]) {
      const [before, key] = [m.onBeforeCompile, m.customProgramCacheKey()]
      m.onBeforeCompile = (s, three) => {
        before.call(m, s, three)
        s.uniforms.dusk = bend.night
        s.uniforms.plates = { value: numbers() }
        const head = `#include <common>\nattribute vec4 shine; varying vec4 vShine; varying vec3 vOn; varying float vUp; varying vec2 vWho;${drives ? '\nattribute vec2 hub; attribute vec3 going; varying float vBrake;' : '\nattribute vec2 hub;'}`
        s.vertexShader = s.vertexShader.replace('#include <common>', head)
          .replace('#include <color_vertex>', `vColor = vec4(color, 1.0);
#ifdef USE_INSTANCING_COLOR
vColor.rgb = mix(color, color * instanceColor.rgb, shine.z);
#endif`)
          .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>${drives ? '\nvec2 rolls = shine.w == 1.0 ? vec2(cos(going.x), sin(going.x)) : vec2(1.0, 0.0);\nobjectNormal.xy = vec2(objectNormal.x * rolls.x + objectNormal.y * rolls.y, objectNormal.y * rolls.x - objectNormal.x * rolls.y);' : ''}`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>\nvShine = shine; vOn = position; vUp = normal.y;\n#ifdef USE_INSTANCING\nvWho = fract(instanceMatrix[3].xz * vec2(0.137, 0.271));\n#else\nvWho = vec2(0.5);\n#endif${drives ? '\nvWho = vec2(going.z, fract(going.z * 7.3));\nvBrake = going.y;\nif (shine.w == 1.0) { vec2 o = position.xy - hub; transformed.xy = hub + vec2(o.x * rolls.x + o.y * rolls.y, o.y * rolls.x - o.x * rolls.y); }' : `\nif (shine.w == 1.0 && hub.x > 0.0) { float a = (fract(vWho.x * 7.3 + vWho.y * 3.1) - 0.5) * 0.42; a *= abs(a) * 4.0; float zc = sign(position.z) * 0.74; vec2 o = transformed.xz - vec2(hub.x, zc); transformed.xz = vec2(hub.x, zc) + vec2(o.x * cos(a) + o.y * sin(a), o.y * cos(a) - o.x * sin(a)); }`}`)
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float dusk; varying vec4 vShine; varying vec3 vOn; varying float vUp; varying vec2 vWho;${drives ? '\nvarying float vBrake;' : ''}\nuniform sampler2D plates;\n${NUMBERS_GLSL}`)
        if (m === glass) s.fragmentShader = s.fragmentShader
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vShine.x;')
          .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, clamp(vShine.z + 0.7 * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 4.0), 0.0, 1.0));')
        else s.fragmentShader = s.fragmentShader
          .replace('#include <roughnessmap_fragment>', `float roughnessFactor = vShine.x;
// the dust of the street: on the sills and behind the wheels, and a thin even coat on whatever looks up. No two cars have as much
float spots = 0.5 + 0.25 * sin(vOn.x * 5.1 + vWho.x * 40.0 + 2.0 * sin(vOn.z * 3.7)) + 0.25 * sin(vOn.z * 9.0 + vOn.x * 2.3 + vWho.y * 30.0);
float dirt = 0.45 + 0.75 * vWho.x;
float dust = vShine.z * dirt * (0.42 * smoothstep(0.66, 0.18, vOn.y) * (0.75 + 0.25 * spots) + 0.16 * smoothstep(0.55, 0.95, vUp) * (0.55 + 0.45 * spots) + 0.03) + step(vShine.z, 0.01) * 0.14 * dirt * smoothstep(0.55, 0.1, vOn.y);
if (vShine.w == 5.0) { dust = 0.0; diffuseColor.rgb *= mix(0.1, 0.72, smoothstep(2.5, 13.0, length(vViewPosition))); }
if (vShine.w == 6.0) {
  if (vColor.b > 0.2) { vec4 word = doorOf(plates, vColor.rg, vColor.b > 0.7 ? 1.0 : 0.0); if (word.a < 0.5) discard; diffuseColor.rgb = word.rgb; }
  else diffuseColor.rgb = plateOf(plates, vColor.rg, vWho.x);
}
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.38, 0.335, 0.27), dust);
roughnessFactor = min(1.0, roughnessFactor + dust * 0.6);
if (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.035); roughnessFactor = 0.95; }`)
          .replace('#include <metalnessmap_fragment>', `float metalnessFactor = vShine.y;
// colours other than white have metal in them
metalnessFactor = max(metalnessFactor, vShine.z * 0.42 * smoothstep(0.75, 0.45, max(vColor.r, max(vColor.g, vColor.b))) * (1.0 - dust));
if (!gl_FrontFacing) metalnessFactor = 0.0;`)
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>${drives ? '\nif (vShine.w == 2.0) totalEmissiveRadiance += vec3(3.4, 3.1, 2.5) * dusk;\nif (vShine.w == 3.0) totalEmissiveRadiance += vec3(1.5, 0.05, 0.04) * (dusk * 0.55 + vBrake);\nif (vShine.w == 4.0) totalEmissiveRadiance += vColor.rgb * vec3(0.62, 0.58, 0.5) * dusk;' : ''}`)
        s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `vec3 hemi = irradiance;
#include <lights_fragment_maps>
float lit = 1.0 - 0.86 * dusk;
${m === body ? 'lit *= mix(0.35, 1.0, smoothstep(0.05, 0.5, vOn.y));' : ''}
radiance *= lit; irradiance = hemi + (irradiance - hemi) * lit * 0.4;`)
      }
      m.customProgramCacheKey = () => `car ${m === glass} ${drives} ${key}`
      m.needsUpdate = true
    }
  }
  return { body, glass, finish }
}
/** as they are in the streets here: nearly half of them white, then silver and greys, now and then a colour */
export const COATS = ['#D2D3D0', '#CFD0CC', '#D6D7D4', '#CBCCC8', '#D0D1CD', '#D4D5D2', '#A3A7AA', '#A3A7AA', '#74797E', '#474B50', '#5E6266', '#1B1D20', '#23262A', '#2A4260', '#7A2422'].map((c) => new THREE.Color(c))

/** the soft dark under a car, one unit long and wide */
function shade() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d', FLAT)!
  const d = g.createImageData(64, 64)
  const soft = (k: number) => { const t = Math.min(1, Math.max(0, (0.5 - Math.abs(k)) / 0.13)); return t * t * (3 - 2 * t) }
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) d.data[(y * 64 + x) * 4 + 3] = 255 * soft((x + 0.5) / 64 - 0.5) * soft((y + 0.5) / 64 - 0.5)
  g.putImageData(d, 0, 0)
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
}
const sheet = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
const sizeOf = (k: Kind | 'bus' | House) => { if (k === 'bis' || k === 'wolt') return { long: 1.95, wide: 0.62 }; if (k === 'bus') return { long: BUS.F - BUS.R, wide: BUS.W * 2 }; const f = FORMS[k === 'taxi' ? 'sedan' : k]; return { long: f.F - f.R, wide: f.W * 2 } }

// ---- where they stand
/** one car that stands: where its middle is, how it is turned, and how long the photo has it */
export type Stand = { x: number; y: number; z: number; turn: number; long: number }
const yards = new WeakMap<Setter, Stand[]>()
/** the cars under a house wait here until those of the street are set down, so that all are drawn together */
export function keepFor(set: Setter, cars: Stand[]) {
  yards.set(set, [...(yards.get(set) ?? []), ...cars])
}
export function* park(set: Setter, path: P2[], street: Stand[], small: boolean): Generator<void> {
  const stands = [...street, ...(yards.get(set) ?? [])]
  const away = stands.map((s) => onLine([s.x, s.z], path).d)
  // the full ones are for whoever is walked past, and there are never more than so many
  const reach = Math.min(small ? 9 : 16, [...away].sort((a, b) => a - b)[small ? 10 : 24] ?? Infinity)
  const all = stands.map((s, i) => {
    const r = roll(i + 31)
    const kind: Kind = s.long > 4.75 ? (r > 0.7 ? 'van' : r > 0.35 ? 'cross' : 'sedan') : s.long > 4.15 ? (r > 0.95 ? 'taxi' : r > 0.87 ? 'van' : r > 0.32 ? 'cross' : 'sedan') : s.long > 3.9 ? (r > 0.5 ? 'cross' : 'hatch') : 'hatch'
    const { long } = sizeOf(kind)
    const k = Math.min(1.025, Math.max(0.96, s.long / long))
    const d = away[i]
    return { kind, at: placed(s.x, s.y, s.z, s.turn, k, 1 + (roll(i + 21) - 0.5) * 0.03, 1), level: (d < (i < street.length ? reach : Math.min(reach, 9)) ? 0 : d < 42 ? 1 : 2) as Level, colour: kind === 'taxi' ? COATS[0] : COATS[Math.floor(roll(i + 131) * COATS.length)] }
  })
  // every body is bent once, a little at a time; those that drive (Traffic) are made of the same
  for (const kind of ['hatch', 'cross', 'sedan', 'van', 'taxi'] as const) for (const level of [0, 1, 2] as const) {
    if (kind !== 'taxi') yield* shape(kind, level)
    car(kind, level)
    yield
  }
  yield* bendBus()
  const skin = carSkin()
  for (const kind of ['hatch', 'cross', 'sedan', 'van', 'taxi'] as const) for (const level of [0, 1, 2] as const) {
    const some = all.filter((c) => c.kind === kind && c.level === level)
    if (!some.length) continue
    const { body, glass } = car(kind, level)
    set.many(body, skin.body, some.map((c) => c.at), { colours: some.map((c) => c.colour) })
    if (glass) set.many(glass, skin.glass, some.map((c) => c.at), { shadow: false })
    yield
  }
  skin.finish()
  const under = shade()
  set.many(sheet(), under, all.filter((c) => c.level < 2).map((c) => { const s = sizeOf(c.kind); return c.at.clone().multiply(placed(0, 0.012, 0, 0, s.long * 1.05, 1, s.wide * 1.22)) }), { shadow: false })
}

// ---- those that drive
/** somebody on a scooter with food behind them, driving towards +x: all of one piece, and what is printed on it */
const courier = (h: House) => {
  const k = new Body()
  const orange = h === 'bis'
  scooter(k, orange ? '#F2701D' : '#24282B', orange ? '#F2701D' : null, false)
  rider(k, orange ? '#EE6A1A' : '#0D93B5', orange ? '#1B1D20' : '#E4E6E3', null, orange ? '#23272C' : '#39465A')
  if (!orange) bag(k, '#0E9FC4')
  return {
    body: k.done().rotateY(Math.PI / 2),
    print: mergeGeometries([plate(0, true), ...(orange ? [...onBox(h), ...onCoat()] : onBag(h))]).rotateY(Math.PI / 2),
  }
}
type Goes = Kind | 'bus' | House
const isFood = (k: Goes): k is House => k === 'bis' || k === 'wolt'
export class Traffic {
  private skin = carSkin(true)
  private sets: { kind: Goes; near: boolean; list: { m: THREE.InstancedMesh; going: THREE.InstancedBufferAttribute }[]; n: number }[] = []
  private under: THREE.InstancedMesh
  private kinds: Goes[]
  private coats: THREE.Color[]
  private n = 0
  /** for each of them, whether it is a bus, or somebody with food */
  constructor(group: THREE.Group, buses: (boolean | House)[]) {
    this.kinds = buses.map((b, i) => { const r = roll(i + 57); return typeof b === 'string' ? b : b ? 'bus' : r > 0.86 ? 'taxi' : r > 0.76 ? 'van' : r > 0.52 ? 'sedan' : r > 0.24 ? 'cross' : 'hatch' })
    this.coats = this.kinds.map((k, i) => (k === 'taxi' ? COATS[0] : COATS[Math.floor(roll(i + 131) * COATS.length)]))
    this.skin.finish()
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material, most: number) => {
      const own = g.clone()
      const going = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3)
      own.setAttribute('going', going)
      const o = new THREE.InstancedMesh(own, m, most)
      o.frustumCulled = false
      o.receiveShadow = true
      o.count = 0
      group.add(o)
      return { m: o, going }
    }
    const [paint, print] = [thingSkin(), printed(true)]
    paint.shine()
    for (const kind of new Set(this.kinds)) for (const near of [true, false]) {
      if (isFood(kind)) {
        if (!near) continue
        const [g, most] = [courier(kind), this.kinds.filter((k) => k === kind).length]
        this.sets.push({ kind, near, list: [mesh(g.body, paint.m, most), mesh(g.print, print, most)], n: 0 })
        continue
      }
      const most = this.kinds.filter((k) => k === kind).length
      const { body, glass } = kind === 'bus' ? bus(near ? 0 : 1) : car(kind, near ? 0 : 1, near)
      const list = [mesh(body, this.skin.body, most), ...(glass ? [mesh(glass, this.skin.glass, most)] : [])]
      list[0].m.setColorAt(0, COATS[0])
      this.sets.push({ kind, near, list, n: 0 })
    }
    this.under = new THREE.InstancedMesh(sheet(), shade(), Math.max(1, buses.length))
    this.under.frustumCulled = false
    group.add(this.under)
  }
  long(i: number) {
    return sizeOf(this.kinds[i]).long
  }
  casts(on: boolean) {
    for (const s of this.sets) s.list[0].m.castShadow = on
  }
  begin() {
    this.n = 0
    for (const s of this.sets) s.n = 0
  }
  /** `turned`: how far it has gone, in metres; `brake`: 0 to 1; `away`: from the eye */
  set(i: number, x: number, z: number, turn: number, size: number, turned: number, brake: number, away: number) {
    const kind = this.kinds[i]
    const s = this.sets.find((o) => o.kind === kind && (isFood(kind) || o.near === away < (kind === 'bus' ? 45 : 24)))!
    const at = placed(x, 0.02, z, turn, size)
    const angle = (turned / (kind === 'bus' ? BUS.r : isFood(kind) ? 0.24 : FORMS[kind === 'taxi' ? 'sedan' : kind].r)) % (Math.PI * 2)
    for (const { m, going } of s.list) m.setMatrixAt(s.n, at), going.setXYZ(s.n, angle, brake, roll(i + 0.37))
    if (!isFood(kind)) s.list[0].m.setColorAt(s.n, this.coats[i])
    s.n++
    const o = sizeOf(kind)
    this.under.setMatrixAt(this.n++, at.multiply(placed(0, 0.012, 0, 0, o.long * 1.05, 1, o.wide * 1.22)))
  }
  end() {
    for (const s of this.sets) for (const { m, going } of s.list) {
      m.count = s.n
      m.visible = s.n > 0
      m.instanceMatrix.needsUpdate = going.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
    this.under.count = this.n
    this.under.instanceMatrix.needsUpdate = true
  }
}
