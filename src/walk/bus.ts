// The city bus of Tel Aviv: twelve metres, a low floor, blue with black glass all round. No operator, no line, no number.
// Bent from a sheet like the cars (hull.ts); its doors are on its right, at +z, and it drives towards +x.
import * as THREE from 'three'
import { Hull, Pile, outline, stuff, type Cut, type Shape, type Stuff, type V3 } from './hull'

export const BUS = { F: 5.95, R: -5.95, W: 1.275, r: 0.48, front: 3.15, back: -2.85, tall: 3.12 }
const COAT = stuff('#24509c', 0.1, 0.1)
const TOP = stuff('#d9dcdb', 0.45)
const BLACK = stuff('#0b0c0e', 0.08)
const TRIM = stuff('#17181a', 0.6)
const DEEP = stuff('#070708', 0.95)
const SEAM = stuff('#08090b', 0.8)
const RUBBER = stuff('#1c1c1d', 0.9, 0, 0, 1)
const RIM = stuff('#9ea3a6', 0.4, 0.6, 0, 1)
const NUT = stuff('#55595c', 0.5, 0.5, 0, 1)
const LAMP = stuff('#eef0ee', 0.08, 0.2, 0, 2)
const TAIL = stuff('#a01214', 0.1, 0, 0, 3)
const AMBER = stuff('#c8701a', 0.15)
const PLATE = stuff('#e9b61c', 0.45)
const POLE = stuff('#f0b51c', 0.35, 0, 0, 4)
const SEAT = stuff('#2b4a86', 0.9, 0, 0, 4)
const SHELL = stuff('#4b5058', 0.7, 0, 0, 4)
const INSIDE = stuff('#8e9193', 0.8, 0, 0, 4)
const PANE = stuff('#0c1312', 0.03, 0, 0.5)
const SCREEN = stuff('#0c1312', 0.03, 0, 0.3)

function lines(): V3[][] {
  const { F, R, W } = BUS
  const X = [4.1, 2.2, 0.2, -1.8, -3.9]
  const line = (y: number, front: number, back: number, w: number, corner = 1.02, drop = 0): V3[] => [
    [front, y, 0], [front - 0.02, y, 0.5], [front - 0.1, y - drop * 0.3, corner * (w / W)], [front - 0.42, y - drop, w - 0.01],
    ...X.map((x): V3 => [x, y - drop, w]), [R + 0.36, y - drop, w - 0.01], [back + 0.06, y - drop * 0.3, corner * 1.05 * (w / W)], [back + 0.01, y, 0.5], [back, y, 0],
  ]
  return [
    line(0.27, F - 0.16, R + 0.12, W - 0.1), line(0.27, F - 0.06, R + 0.05, W - 0.025), line(0.42, F, R + 0.01, W), line(0.86, F + 0.02, R, W), line(1.1, F, R, W),
    line(1.9, F - 0.07, R + 0.02, W - 0.01), line(2.6, F - 0.15, R + 0.06, W - 0.03), line(2.9, F - 0.22, R + 0.1, W - 0.06), line(3.04, F - 0.34, R + 0.2, W - 0.16), line(3.09, F - 0.6, R + 0.4, W - 0.45),
    line(3.11, F - 0.8, R + 0.6, W * 0.4), line(3.12, F - 1, R + 0.8, W * 0.2).map((p): V3 => [p[0], p[1], 0]),
  ]
}

const cache: { body: THREE.BufferGeometry; glass: THREE.BufferGeometry | null }[] = []
export function bus(level: 0 | 1) {
  for (const _ of bendBus()) void _
  return cache[level]
}
/** makes both of them, in small steps */
export function* bendBus(): Generator<void> {
  for (const level of [0, 1]) if (!cache[level]) cache[level] = yield* build(level === 0)
}
function* build(near: boolean): Generator<void, (typeof cache)[number]> {
  const { F, R, W, r, front, back } = BUS
  const [body, glass] = [new Pile(), new Pile()]
  const DOORS = [[4.12, 5.3], [-0.35, 1.0]]
  for (const doors of [true, false]) {
    const [k, g] = [new Pile(), new Pile()]
    const h = new Hull(lines(), near ? [1, 2, 3, 1, 1, 1, 1, 1, 1, 3, 2, 1] : [1, 1, 2, 1, 1, 1, 1, 1, 1, 2, 1, 1], near ? [1, 1, 1, 1, 1, 1, 1, 2, 2, 1, 1] : [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    // shapes on the side are given in metres along and up, those on the face by how far from the middle they are
    const side = (p: [number, number][], round = 0): Shape => { const s = outline(p, 1, 1, round, (q) => [q.x, q.y]); return (q) => (q.u < 2.5 || q.u > 9.6 ? Math.max(0.2, s(q)) : s(q)) }
    const face = (p: [number, number][], round = 0): Shape => { const s = outline(p, 1, 1, round, (q) => [q.z, q.y]); return (q) => (q.u > 2.8 ? Math.max(0.2, s(q)) : s(q)) }
    const tail = (p: [number, number][], round = 0): Shape => { const s = outline(p, 1, 1, round, (q) => [q.z, q.y]); return (q) => (q.u < 9.3 ? Math.max(0.2, s(q)) : s(q)) }
    const box = (a: number, b: number, c: number, d: number): [number, number][] => [[a, c], [b, c], [b, d], [a, d]]
    const cuts: [string, Shape, number][] = [
      ['roof', (p) => 2.965 - p.y, 9],
      ['trim', (p) => p.y - 0.4, 9],
      ['band', side(box(R + 0.42, F - 0.5, 1.02, 2.86), 0.02), 0.6],
      ['band', (p) => (p.u > 3.6 ? 1 : Math.max(1.0 - p.y, p.y - 2.92, F - 0.52 - p.x)), 0.3],
      ['screen', face([[-2, 1.06], [1.04, 1.06], [1.1, 2.46], [-2, 2.46]], 0.04), 0.25],
      ['sign', face(box(-2, 0.86, 2.56, 2.84), 0.02), 0.25],
      ['grille', face([[-2, 0.72], [0.52, 0.72], [0.44, 0.5], [-2, 0.5]], 0.03), 0.2],
      ['lampbed', face([[0.62, 0.5], [1.08, 0.56], [1.14, 0.8], [0.7, 0.72]], 0.03), 0.16],
      ['band', tail(box(-2, 1.02, 1.5, 2.86), 0.04), 0.3],
      ['rear', tail(box(-2, 0.94, 1.95, 2.72), 0.03), 0.25],
      ['grille', tail(box(-2, 0.78, 0.62, 1.3), 0.03), 0.25],
      ['tail', tail(box(1.0, 1.14, 0.75, 1.25), 0.02), 0.16],
      ['arch', (p) => (p.y > 1.3 || p.z < 1 ? 1 : Math.min(...[front, back].map((x) => Math.hypot(p.x - x, p.y - r) - r - 0.075))), 0.13],
    ]
    // the windows, between their posts
    const panes = doors ? [[1.1, 2.5], [2.56, 4.02], [-1.75, -0.45], [-3.2, -1.81], [-4.5, -3.26]] : [[4.0, 5.2], [2.56, 3.94], [1.1, 2.5], [-0.35, 1.04], [-1.75, -0.41], [-3.2, -1.81], [-4.5, -3.26]]
    for (const [a, b] of panes) cuts.push(['side', side(box(a + 0.03, b - 0.03, 1.12, 2.74), near ? 0.03 : 0), 0.4])
    if (doors) for (const [a, b] of DOORS) {
      cuts.push(['door', side(box(a, b, 0.36, 2.8), 0.01), 0.5])
      for (const [c, d] of [[a, (a + b) / 2], [(a + b) / 2, b]]) cuts.push(['leaf', side(box(c + 0.07, d - 0.07, 0.52, 2.68), near ? 0.03 : 0), 0.4])
    }
    for (const [i, [name, at, fine]] of cuts.entries()) {
      h.cut([{ name, at } as Cut], near ? fine : fine * 2.5)
      if (i % 7 === 6) yield
    }
    yield
    h.emit(k, ['skin'], COAT)
    h.emit(k, ['roof'], TOP)
    h.emit(k, ['trim'], TRIM)
    h.emit(k, ['band', 'door'], BLACK)
    if (near) {
      h.emit(k, ['screen', 'side', 'leaf', 'rear'], null, 0.012, DEEP)
      h.emit(g, ['screen'], SCREEN, 0.01), h.emit(g, ['side', 'leaf', 'rear'], PANE, 0.01)
      h.emit(k, ['grille', 'lampbed'], TRIM, 0.03, DEEP), h.emit(k, ['sign'], stuff('#050506', 0.3), 0.015, DEEP), h.emit(k, ['tail'], TAIL, 0.006, SEAM)
    } else h.emit(k, ['screen', 'side', 'leaf', 'rear'], stuff('#12181b', 0.05)), h.emit(k, ['grille', 'lampbed', 'sign'], TRIM), h.emit(k, ['tail'], TAIL)
    for (const [a, b] of h.emit(k, ['arch'], null, 0.04, TRIM, [0, 0, 1])) {
      const x = a[0] > 0 ? front : back
      k.quad(a, b, [b[0], b[1], 0.75], [a[0], a[1], 0.75], DEEP), k.tri([a[0], a[1], 0.75], [b[0], b[1], 0.75], [x, r, 0.75], DEEP)
    }
    for (const x of [front, back]) {
      k.turn = [x, r]
      const z = W - 0.05
      k.lathe(x, r, [[r, z - 0.28, RUBBER], [r, z - 0.03, RUBBER], [r * 0.93, z + 0.002, RUBBER], [r * 0.66, z - 0.01, RIM], [r * 0.61, z - 0.02, RIM], [r * 0.54, z - (x === front ? 0.02 : 0.13), RIM], [r * 0.3, z - (x === front ? 0.0 : 0.13), RIM], [r * 0.27, z + (x === front ? 0.04 : -0.02), RIM], [0.001, z + (x === front ? 0.045 : -0.015)]], near ? 24 : 14)
      if (near) for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.put(new THREE.CircleGeometry(0.018, 5), NUT, new THREE.Matrix4().makeTranslation(x + Math.cos(a) * r * 0.42, r + Math.sin(a) * r * 0.42, z + (x === front ? 0.002 : -0.115))) }
      k.turn = null
    }
    k.quad([F - 0.2, 0.3, 0], [R + 0.2, 0.3, 0], [R + 0.2, 0.3, W - 0.1], [F - 0.2, 0.3, W - 0.1], DEEP)
    if (near) details(k, h, doors, DOORS)
    // the lamps: two round eyes and a line
    for (const [z, y, s] of [[0.98, 0.665, 0.06], [0.8, 0.625, 0.055]]) k.put(new THREE.SphereGeometry(s, near ? 10 : 6, 4, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(0.5, 1, 1), LAMP, new THREE.Matrix4().makeTranslation(F - (z > 0.9 ? 0.15 : 0.085), y, z))
    if (!doors) {
      // the other side is its mirror, without the doors
      for (const q of [k, g]) {
        const n = q.p.length / 3
        q.mirror()
        for (const a of ['p', 'n', 'c'] as const) q[a] = q[a].slice(n * 3)
        q.s = q.s.slice(n * 4), q.hub = q.hub.slice(n * 2)
      }
    }
    for (const [to, from] of [[body, k], [glass, g]]) for (const a of ['p', 'n', 'c', 's', 'hub'] as const) for (const v of from[a]) to[a].push(v)
  }
  yield
  // plates, and what stands on the roof
  for (const [x, y, s] of [[F + 0.035, 0.44, 1], [R - 0.02, 0.5, -1]]) body.quad([x, y - 0.055, 0.26 * s], [x, y - 0.055, -0.26 * s], [x, y + 0.055, -0.26 * s], [x, y + 0.055, 0.26 * s], PLATE)
  for (const [a, b, t] of [[1.4, 3.9, 0.2], [-4.4, -0.6, 0.24]]) body.lump([(a + b) / 2, 3.08 + t / 2, 0], [(b - a) / 2, t / 2 + 0.02, 0.84], TOP, { square: 0.94, around: near ? 12 : 8, up: near ? 8 : 4 })
  if (near) inside(body)
  return { body: body.done(), glass: near ? glass.done() : null }
}

function details(k: Pile, h: Hull, doors: boolean, DOORS: number[][]) {
  const { F, R, W } = BUS
  const line = (a: V3, b: V3, wide: number, up: boolean, of: Stuff) => k.quad(...(up ? [[a[0] - wide, a[1], a[2]], [a[0] + wide, a[1], a[2]], [b[0] + wide, b[1], b[2]], [b[0] - wide, b[1], b[2]]] : [[a[0], a[1] - wide, a[2]], [b[0], b[1] - wide, b[2]], [b[0], b[1] + wide, b[2]], [a[0], a[1] + wide, a[2]]]) as [V3, V3, V3, V3], of)
  const z = W + 0.003
  // the flaps along the sill
  for (const x of [2.2, 1.3, 0.3, -0.9, -1.9, -3.9, -4.7]) if (!doors || !DOORS.some(([a, b]) => x > a - 0.1 && x < b + 0.1)) line([x, 0.42, z], [x, 0.98, z], 0.004, true, SEAM)
  if (!doors) line([R + 0.5, 0.75, z], [-3.5, 0.75, z], 0.004, false, SEAM)
  else {
    for (const [a, b] of DOORS) {
      line([(a + b) / 2, 0.38, z], [(a + b) / 2, 2.78, z - 0.02], 0.012, true, SEAM)
      // the rails one holds, on the inside of the leaves
      for (const s of [-1, 1]) { const x = (a + b) / 2 + s * 0.12; k.put(new THREE.CylinderGeometry(0.014, 0.014, 1.15, 6), POLE, new THREE.Matrix4().makeTranslation(x, 1.35, W - 0.08)) }
    }
    // the little sign by the front door, left empty
    k.quad([2.72, 2.44, W - 0.018], [3.86, 2.44, W - 0.018], [3.86, 2.7, W - 0.026], [2.72, 2.7, W - 0.026], stuff('#050506', 0.35))
  }
  // amber eyes along the side
  for (const x of [4.0, 1.1, -1.5, -4.9]) if (!doors || !DOORS.some(([a, b]) => x > a && x < b)) k.box([x - 0.05, x + 0.05], [0.8, 0.84], [W - 0.01, W + 0.012], AMBER, [4])
  // the mirrors hang from the top on an arm
  const top = F - 0.35
  k.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[top - 0.3, 2.88, W - 0.16], [top + 0.12, 2.9, W - 0.02], [top + 0.38, 2.7, W + 0.12], [top + 0.4, 2.3, W + 0.14]].map((p) => new THREE.Vector3(...p))), 8, 0.02, 6), TRIM)
  k.lump([top + 0.4, 2.08, W + 0.14], [0.06, 0.24, 0.11], TRIM, { square: 0.6, around: 8, up: 6 })
  k.quad([top + 0.338, 1.9, W + 0.05], [top + 0.338, 1.9, W + 0.23], [top + 0.338, 2.26, W + 0.23], [top + 0.338, 2.26, W + 0.05], stuff('#aeb9c2', 0.02, 1))
  // the wipers, large ones
  const on = (zz: number, y: number) => { let [u, v] = [(zz / 1.05) * 2, 4.2]; for (let i = 0; i < 12; i++) { const p = h.at(u, v).p; u = Math.max(0, u + (zz - p[2]) * 1.4), (v += (y - p[1]) * 1.6) } return [u, v] as [number, number] }
  h.band(k, [on(0.2, 1.1), on(0.95, 1.22)], 0.022, SEAM, 0.03, 0.2, 0.014)
  h.band(k, [on(0.45, 1.0), on(0.6, 1.17)], 0.02, SEAM, 0.035, 0.2, 0.014)
  for (const y of [0.56, 0.61, 0.66]) k.box([F - 0.02, F + 0.03], [y, y + 0.014], [0, 0.45], TRIM, [0, 4])
  for (let y = 0.7; y < 1.28; y += 0.08) k.box([R - 0.012, R + 0.02], [y, y + 0.02], [0, 0.76], TRIM, [1, 4])
  // the joint between the bumper and the face, the flap over the engine
  h.band(k, [on(0, 0.88), on(0.6, 0.88), on(1.02, 0.88)], 0.008, SEAM, 0.004, 0.2)
  k.box([R - 0.008, R + 0.01], [0.56, 0.568], [0, 1.02], SEAM, [1, 4])
}

/** seen through the glass: a floor, rows of seats, yellow poles, whoever drives */
function inside(k: Pile) {
  const { F, R, W } = BUS
  k.quad([F - 0.4, 0.38, W - 0.06], [F - 0.4, 0.38, -W + 0.06], [R + 0.2, 0.38, -W + 0.06], [R + 0.2, 0.38, W - 0.06], stuff('#5c5f61', 0.8, 0, 0, 4))
  k.box([R + 0.4, R + 0.95], [0.38, 1.45], [-W + 0.2, W - 0.2], SHELL, [0, 2])
  // the ceiling and its lamps
  k.quad([F - 0.6, 2.82, -W + 0.2], [F - 0.6, 2.82, W - 0.2], [R + 0.4, 2.82, W - 0.2], [R + 0.4, 2.82, -W + 0.2], INSIDE)
  for (const z of [-0.55, 0.55]) k.quad([F - 1.2, 2.815, z - 0.05], [F - 1.2, 2.815, z + 0.05], [R + 0.8, 2.815, z + 0.05], [R + 0.8, 2.815, z - 0.05], LAMP)
  for (let x = 2.2; x > -5; x -= 0.84) for (const z of [-0.82, 0.82]) {
    if (z > 0 && x > -0.7 && x < 1.4) continue
    const y = Math.abs(x - BUS.back) < 0.8 || x < -3.6 ? 0.62 : 0.4
    k.lump([x + 0.03, y + 0.42, z], [0.22, 0.05, 0.4], SEAT, { square: 0.7, around: 6, up: 4 })
    k.lump([x - 0.2, y + 0.78, z], [0.05, 0.38, 0.4], SEAT, { square: 0.75, around: 6, up: 5, lean: 0.12 })
  }
  for (const [x, z] of [[3.9, 0.55], [3.9, -0.35], [2.6, 0.42], [2.6, -0.42], [1.05, 0.95], [-0.4, 0.95], [0.3, -0.42], [-1.5, 0.42], [-1.5, -0.42], [-3.4, 0.42], [-3.4, -0.42]]) k.put(new THREE.CylinderGeometry(0.017, 0.017, 2.42, 5, 1, true), POLE, new THREE.Matrix4().makeTranslation(x, 1.6, z))
  for (const z of [-0.42, 0.42]) k.put(new THREE.CylinderGeometry(0.015, 0.015, 6.6, 5, 1, true).rotateZ(Math.PI / 2), POLE, new THREE.Matrix4().makeTranslation(-0.6, 2.2, z))
  // where the driver sits, and the driver
  k.box([3.95, 4.0], [0.4, 2.0], [-W + 0.08, -0.4], SHELL)
  k.lump([5.15, 0.98, -0.05], [0.26, 0.14, W - 0.2], stuff('#1f2022', 0.8), { square: 0.7, around: 10, up: 5 })
  k.put(new THREE.TorusGeometry(0.23, 0.017, 5, 18).rotateY(Math.PI / 2).rotateZ(-0.75), TRIM, new THREE.Matrix4().makeTranslation(4.95, 1.27, -0.68))
  person(k, 4.42, 1.06, -0.68, stuff('#6f8fb5', 0.95))
}
/** whoever sits behind the wheel, as dark glass shows him: head and shoulders, both hands forward. `y` is the seat */
export function person(k: Pile, x: number, y: number, z: number, shirt: Stuff) {
  const skin = stuff('#8d5f45', 0.75)
  k.lump([x, y + 0.3, z], [0.13, 0.32, 0.2], shirt, { square: 0.35, around: 8, up: 6, lean: 0.12 })
  k.put(new THREE.CylinderGeometry(0.052, 0.06, 0.14, 7), skin, new THREE.Matrix4().makeTranslation(x - 0.01, y + 0.62, z))
  k.lump([x + 0.015, y + 0.74, z], [0.1, 0.125, 0.08], skin, { square: 0.15, around: 8, up: 7 })
  k.lump([x - 0.018, y + 0.775, z], [0.102, 0.115, 0.088], stuff('#1b1512', 0.9), { square: 0.15, around: 8, up: 6 })
  for (const s of [-1, 1]) {
    const [a, b, c] = [new THREE.Vector3(x, y + 0.5, z + s * 0.2), new THREE.Vector3(x + 0.16, y + 0.25, z + s * 0.23), new THREE.Vector3(x + 0.4, y + 0.36, z + s * 0.13)]
    for (const [p, q, of] of [[a, b, shirt], [b, c, skin]] as const) {
      const g = new THREE.CapsuleGeometry(of === skin ? 0.036 : 0.052, p.distanceTo(q), 2, 6)
      k.put(g, of, new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize())).setPosition(p.clone().lerp(q, 0.5)))
    }
  }
}
