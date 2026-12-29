// The school: its real grounds and houses, the fence around them, the gate, and the yard one comes into. ארנון, where the project
// began, is built from photographs (schools/arnon.ts); the others have the city's outlines and heights (schools/plain.ts).
import * as THREE from 'three'
import type { P2 } from '../find/api'
import { railing, type Keep, type Land } from './city'
import { HOUSE, OTHER, ROAD, SCHOOL, even, far, inside, onLine } from './ground'
import { SLAB, arnon, ride, throwing } from './schools/arnon'
import { kohav } from './schools/kohav'
import { Mass, skins, type V3 } from './schools/mass'
import { ACCENTS, houses } from './schools/plain'
import { Setter, lettering, placed, roll, signs } from './stagehand'
import { Class, Cloth, GAMES, Net, bell, bench, grit, letters, mural, pin, sails, slide, type Piece } from './yard'
import { FLAT } from './flat'

/** what moves in the yard: the time, and where she is if the walk tells it; `ringing` while the bell sounds */
export type Yard = (t: number, here?: P2 | null, ringing?: boolean) => void
export type Gate = { at: P2; into: P2; along: P2; deep: number }
export const GATE_WIDE = 3.4
/** the gate on the edge of the grounds, the way into the yard, and how far one can go in */
export function gateOf(land: Land): Gate | null {
  const s = land.school
  if (!s) return null
  const o = onLine(s.gate, [...s.ring, s.ring[0]])
  let into: P2 = [-o.dir[1], o.dir[0]]
  if (!inside([o.at[0] + into[0] * 0.8, o.at[1] + into[1] * 0.8], s.ring)) into = [-into[0], -into[1]]
  let deep = 1
  const most = s.ring.length > 4 && far(s.gate, [12.4, 11.6]) < 0.6 ? 15 : 13
  while (deep < most && [-0.7, 0, 0.7].every((w) => { const p: P2 = [o.at[0] + into[0] * (deep + 1.4) + o.dir[0] * w, o.at[1] + into[1] * (deep + 1.4) + o.dir[1] * w]; return land.floor.at(p) !== HOUSE && inside(p, s.ring) })) deep += 0.5
  // room to look at the school from, not a wall in the face
  const open = [2, 4, 6, 8].findIndex((d) => land.floor.at([o.at[0] + into[0] * (deep + d), o.at[1] + into[1] * (deep + d)]) === HOUSE)
  if (open >= 0) deep = Math.max(2, deep - 6 + open * 2)
  return { at: o.at, into, along: o.dir, deep }
}

const flag = () => {
  const c = document.createElement('canvas')
  c.width = 220
  c.height = 160
  const g = c.getContext('2d', FLAT)!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 220, 160)
  g.fillStyle = '#1E4FA3'
  g.fillRect(0, 15, 220, 25)
  g.fillRect(0, 120, 220, 25)
  g.strokeStyle = '#1E4FA3'
  g.lineWidth = 5.5
  for (const k of [1, -1]) {
    g.beginPath()
    for (let i = 0; i < 3; i++) g.lineTo(110 + Math.sin((i * 2 * Math.PI) / 3) * 29, 80 - k * Math.cos((i * 2 * Math.PI) / 3) * 29)
    g.closePath()
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** a place where the photographs show open ground, though the city's list has a tree there (for dress.ts and pavement.ts) */
export const bare = (id: string, p: P2) => id === '30015' && inside(p, SLAB)

export function school(group: THREE.Group, name: string, id: string, land: Land, gate: Gate, path: P2[], keep: Keep, heights: Map<number, number>, /** where the fence stands */ fence: P2[]): Yard {
  // the plain blocks that houses.ts put on these outlines make room for the real ones
  for (const o of [...group.children]) if (o instanceof THREE.Mesh && o.geometry.name === 'school shell') {
    group.remove(o)
    o.geometry.dispose()
  }
  const set = new Setter(group, path)
  const s = land.school!
  /** nobody runs through what stands in the yard */
  const hole = (ring: P2[]) => {
    const [x, z] = [ring.map((p) => p[0]), ring.map((p) => p[1])]
    for (let u = Math.min(...x); u <= Math.max(...x); u += 0.25) for (let v = Math.min(...z); v <= Math.max(...z); v += 0.25) {
      const i = land.floor.cell([u, v])
      if (i >= 0 && land.floor.kind[i] === SCHOOL && inside([u, v], ring)) land.floor.kind[i] = OTHER
    }
  }
  if (id === '30015') {
    const run = arnon(group, set, hole, fence, s.ring, gate.at)
    // the forecourt is the street's, and through the wire nobody passes
    hole([[-12, 3], [17.5, 10], [17.5, 13], [-19, 8]])
    fence.forEach((p) => hole([[p[0] - 0.7, p[1] - 0.7], [p[0] + 0.7, p[1] - 0.7], [p[0] + 0.7, p[1] + 0.7], [p[0] - 0.7, p[1] + 0.7]]))
    return (t, here = null, ringing = false) => run(t, here, ringing)
  }
  const seed = [...id].reduce((n, c) => n * 7 + c.charCodeAt(0), 3) % 997
  // two more were photographed: כוכב הצפון by its architects, and the gate of שפירא from the street
  const [star, shapira] = [id === '30031', id === '30262']
  const accent = star ? '#2F9A8C' : shapira ? '#3E9A54' : ACCENTS[Math.floor(roll(seed) * ACCENTS.length)]
  const [bright, pale] = star ? ['#1D5FB4', '#1F8F9A'] : ['#E4C46A', '#ECE9E0']
  const main = star ? land.houses.findIndex((_, i) => land.ours[i]) : -1
  if (star && land.houses[main].length > 29) {
    kohav(group, land.houses[main], s.ring, gate)
    heights.set(main, 8.7)
  } else houses(group, land, heights, path, seed, accent, shapira ? (a, b) => a[1] > -1 && b[1] > -1 && far(a, b) > 12 : undefined)

  // ---- the fence on the edge of the grounds, open at the gate, and not where a house of the school is the edge itself
  const ring = even([...s.ring, s.ring[0]], 1)
  const [low, bars]: THREE.Matrix4[][] = [[], []]
  const stands = keep.slice(1)
  ring.forEach((p, i) => {
    if (!i) return
    const q = ring[i - 1]
    const c: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
    if (far(c, gate.at) < GATE_WIDE / 2 + 0.35 || land.blocks.at(c, 0.25) >= 0 || onLine(c, path).d < 0.8 || stands.some((k) => far(k.at, c) < Math.min(2.4, k.r)) || land.floor.at(c) === ROAD) return
    const turn = Math.atan2(-(p[1] - q[1]), p[0] - q[0])
    fence.push(c)
    low.push(placed(c[0], 0, c[1], turn, far(p, q) + 0.02, 1, 1))
    bars.push(placed(c[0], 0.45, c[1], turn, far(p, q), 1, 1))
  })
  set.many(new THREE.BoxGeometry(1, 0.45, 0.22).translate(0, 0.225, 0), new THREE.MeshLambertMaterial({ color: '#D9D2C3' }), low)
  set.many(railing(1.55, 8), new THREE.MeshStandardMaterial({ color: shapira ? '#9BA0A2' : '#E9E7DF', roughness: 0.5 }), bars)

  // ---- the gate: two pillars in the colour of the school, a slab over them with the name, the leaves open, the bell
  const face = Math.atan2(-gate.into[0], -gate.into[1])
  const frame = placed(gate.at[0], 0, gate.at[1], face)
  const m = new Mass()
  const wide = Math.max(GATE_WIDE, Math.min(5.2, name.length * 0.3))
  const half = GATE_WIDE / 2
  m.at.copy(frame)
  if (!shapira) {
    m.box('plaster', -wide / 2 - 0.75, wide / 2 + 0.75, 2.75, 3.6, -0.24, 0.24, '#F4F1EA')
    m.box('metal', -wide / 2 - 0.77, wide / 2 + 0.77, 2.69, 2.76, -0.26, 0.26, accent)
  }
  const steel = shapira ? '#9BA0A2' : accent
  for (const e of [-1, 1]) {
    if (shapira) m.box('metal', e * (half + 0.12) - 0.05, e * (half + 0.12) + 0.05, 0, 3.5, -0.05, 0.05, steel, 'b')
    else {
      m.box('plaster', e < 0 ? -half - 0.55 : half, e < 0 ? -half : half + 0.55, 0, 2.7, -0.24, 0.24, e < 0 ? accent : '#E9E4D8', 'b')
      m.rod('metal', [e * (half + 1.05), 0, -0.7], [e * (half + 1.05), 7, -0.7], 0.045, '#D8DAD8', 8, 0.03)
    }
    // a leaf, opened into the yard
    m.at.copy(frame).multiply(placed(e * half, 0, -0.2, e > 0 ? 1.85 : 1.29))
    for (const y of [0.1, 0.9, 1.95]) m.box('metal', 0, 1.6, y, y + 0.05, -0.02, 0.03, steel)
    for (let i = 0; i <= 13; i++) m.box('metal', i * 0.12, i * 0.12 + 0.025, 0.1, 2, -0.012, 0.013, steel, 'b')
    m.at.copy(frame)
  }
  if (shapira) {
    // a white plate over the fence, the hut of the guard in green and yellow, and a high net against the balls
    pin(group, letters([['בית הספר', 104], ['השכונתי שפירא', 104]], 760, 320), frame.clone().multiply(placed(-half - 1.1, 2.75, 0.09)), 1.9, 0.8)
    m.box('metal', -half - 2.15, -half - 0.05, 2.28, 3.22, 0.02, 0.07, '#F4F5F3')
    m.box('metal', -half - 2.15, -half - 2.07, 0, 3.22, -0.04, 0.02, steel, 'b')
    const [x0, x1, z0, z1] = [-half - 2.9, -half - 1.3, -2.5, -0.9]
    m.box('metal', x0, x1, 0, 0.95, z0, z1, '#E3C22E', 'b'), m.box('glass', x0 + 0.04, x1 - 0.04, 0.95, 1.95, z0 + 0.04, z1 - 0.04, '#33403F', 'tb'), m.box('metal', x0 - 0.15, x1 + 0.15, 2.1, 2.22, z0 - 0.15, z1 + 0.2, accent)
    m.box('metal', x0, x1, 1.95, 2.1, z0, z1, accent, 'tb')
    for (const x of [x0, x1 - 0.12]) for (const z of [z0, z1 - 0.12]) m.box('metal', x, x + 0.12, 0.95, 1.95, z, z + 0.12, accent, 'tb')
    const net = new Net()
    const [a, b]: P2[] = [[gate.at[0] + gate.along[0] * (half + 0.4), gate.at[1] + gate.along[1] * (half + 0.4)], [gate.at[0] + gate.along[0] * (half + 9), gate.at[1] + gate.along[1] * (half + 9)]].map(([x, z]): P2 => [x + gate.into[0] * 0.35, z + gate.into[1] * 0.35]) as P2[]
    net.run(m, a, b, 4.6, steel)
    net.done(group, '#A6ABAD', [0.09, 0.09])
  }
  // the sheet is as long as the name
  const long = Math.min(2048, name.length * 58 + 90)
  const board = Math.min(wide + 0.9, (0.74 * long) / 150)
  const label = lettering([name], { size: 112, wide: long, high: 150, weight: 800, ink: '#2F2C2A', back: '#F4F1EA' })
  if (!shapira) group.add(signs(label, [{ i: 0, at: frame.clone().multiply(placed(0, 3.18, 0.25)) }, { i: 0, at: frame.clone().multiply(placed(0, 3.18, -0.25, Math.PI)) }], board, (board * 150) / long))
  const strike = bell(group, frame.clone().multiply(placed(half + (shapira ? 0.12 : 0.28), 2.3, shapira ? 0.06 : 0.25)))
  // the flags
  const cloth = new THREE.PlaneGeometry(1.35, 0.98, 14, 1).translate(0.7, 0, 0)
  const wind = { value: 0 }
  const linen = new THREE.MeshLambertMaterial({ map: flag(), side: THREE.DoubleSide })
  linen.onBeforeCompile = (sh) => {
    sh.uniforms.wind = wind
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin(position.x * 4.6 - wind * 4.2) * 0.13 * position.x;\ntransformed.y -= position.x * position.x * 0.07;')
  }
  if (!shapira) for (const e of [-1, 1]) {
    const f = new THREE.Mesh(cloth, linen)
    f.position.set(e * (half + 1.05), 6.4, -0.7).applyMatrix4(frame)
    f.rotation.y = 0.5
    group.add(f)
  }

  // ---- a wall that the children painted, beside the gate, on the side with more room. Drawn by us: no photo says it is there
  const beside = (e: number, d: number, back = 0): P2 => [gate.at[0] + gate.along[0] * e * d + gate.into[0] * back, gate.at[1] + gate.along[1] * e * d + gate.into[1] * back]
  const room = (e: number) => [3, 4, 5, 6, 7, 8].filter((d) => land.floor.at(beside(e, d, 0.8)) === SCHOOL && onLine(beside(e, d), [...s.ring, s.ring[0]]).d < 0.5 && onLine(beside(e, d), path).d > 0.9 && !stands.some((k) => far(k.at, beside(e, d)) < 2.6)).length
  const side = room(1) >= room(-1) ? 1 : -1
  if (room(side) > 3) {
    const [a, b] = [beside(side, 2.9, 0.18), beside(side, 8.3, 0.18)]
    const flip = Math.sign((b[0] - a[0]) * -gate.into[1] + (b[1] - a[1]) * gate.into[0]) > 0
    const n = m.wall(flip ? a : b, flip ? b : a)
    m.box('plaster', 0, n, 0, 1.95, -0.09, 0.09, '#F2EDE2', 'b')
    m.box('plaster', -0.04, n + 0.04, 1.95, 2.02, -0.13, 0.13, '#D9D2C3')
    const [paint, at] = [mural(seed, 1536, 512), m.at.clone()]
    pin(group, paint, at.clone().multiply(placed(n / 2, 0.98, 0.1)), n - 0.1, 1.78)
    pin(group, paint, at.multiply(placed(n / 2, 0.98, -0.1, Math.PI)), n - 0.1, 1.78)
  }

  // ---- the name on the school's own house, on the wall that is seen best from the gate
  let best: { score: number; at: THREE.Matrix4; w: number } | null = null
  land.houses.forEach((_, i) => {
    if (!land.ours[i]) return
    const h = heights.get(i) ?? 7
    if (h < 5) return
    for (const w of land.blocks.walls(i)) {
      if (w.long < 6) continue
      const c: P2 = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]
      const eye: P2 = [gate.at[0] - gate.into[0] * 9, gate.at[1] - gate.into[1] * 9]
      const d = far(c, eye)
      const looks = ((eye[0] - c[0]) * w.out[0] + (eye[1] - c[1]) * w.out[1]) / d
      if (looks < 0.25) continue
      const score = looks * 30 + Math.min(16, w.long) - d * 0.55
      if (!best || score > best.score) best = { score, w: Math.min(w.long * 0.72, 9), at: placed(c[0] + w.out[0] * 0.2, h - 0.5, c[1] + w.out[1] * 0.2, Math.atan2(w.out[0], w.out[1])) }
    }
  })
  if (best && !star && !shapira) {
    const b = best as { at: THREE.Matrix4; w: number }
    const w = Math.min(b.w, (0.9 * long) / 150)
    group.add(signs(label, [{ i: 0, at: b.at }], w, (w * 150) / long))
  }

  // ---- the yard she comes into: what stands and is painted near the end of the way, wherever there is room for it
  const kids = new Class(group)
  const lay = new Cloth()
  const on = (d: number, w: number): P2 => [gate.at[0] + gate.into[0] * d + gate.along[0] * w, gate.at[1] + gate.into[1] * d + gate.along[1] * w]
  const taken: { at: P2; r: number }[] = []
  /** the free place nearest to a wished one */
  const spot = (d0: number, w0: number, r: number, off = 1.1): P2 | null => {
    let [at, least]: [P2 | null, number] = [null, Infinity]
    for (let d = 2.5; d < 30; d += 0.75) for (let w = -20; w <= 20; w += 0.75) {
      const cost = Math.hypot(d - d0, w - w0)
      if (cost >= least) continue
      const p = on(d, w)
      if (land.floor.at(p) !== SCHOOL || taken.some((o) => far(o.at, p) < o.r + r) || onLine(p, path).d < r + off || !Array.from({ length: 13 }, (_, i): P2 => (i ? [p[0] + Math.cos(i * 0.5236) * r, p[1] + Math.sin(i * 0.5236) * r] : p)).every((q) => land.floor.at(q) === SCHOOL)) continue
      at = p
      least = cost
    }
    if (at) taken.push({ at, r })
    return at
  }
  const end = gate.deep
  // the side with more room gets the slide and its shade
  const free = (e: number) => Array.from({ length: 80 }, (_, i) => on(3 + (i % 8) * 3, e * (2 + Math.floor(i / 8) * 1.6))).filter((p) => land.floor.at(p) === SCHOOL).length
  const big = free(1) >= free(-1) ? 1 : -1
  const play = spot(end + 4, big * 6.5, 4.6, 0.6) ?? spot(end + 4, big * 6.5, 3.4, 0.6)
  if (play) {
    const r = taken[taken.length - 1].r
    const back = Math.atan2(-gate.into[0], -gate.into[1])
    lay.disc(play, r - 0.1, '#A9764F', 0, 6.2832, 40)
    lay.disc(play, r - 0.5, accent, 0, 6.2832, 40)
    const foot: P2 = [play[0] + gate.into[0] * 1.3, play[1] + gate.into[1] * 1.3]
    m.at.copy(placed(foot[0], 0, foot[1], back))
    ride(kids, foot, back, 1.5, slide(m, '#E8792B', 1.5))
    const post = (a: number, high: number): V3 => [play[0] + Math.cos(back + a) * (r + 0.2), high, play[1] - Math.sin(back + a) * (r + 0.2)]
    const four = [0.785, 2.356, 3.927, 5.498].map((a, i) => post(a, i % 2 ? 3.5 : 4.3))
    const top: V3 = [play[0], 4.7, play[1]]
    sails(group, four.map((p, i): Piece => ({ c: [top, p, four[(i + 1) % 4]], colour: i % 2 ? pale : bright, free: [1], hang: 0.8 })))
    for (const p of four) m.at.copy(placed(p[0], 0, p[2])), m.rod('metal', [0, 0, 0], [0, p[1] + 0.15, 0], 0.065, '#8B9296', 9, 0.05)
    hole(Array.from({ length: 16 }, (_, i): P2 => [play[0] + Math.cos(i * 0.3927) * r, play[1] + Math.sin(i * 0.3927) * r]))
  }
  const hopping = spot(end + 0.5, -big * 2.8, 2.2, 0.2)
  if (hopping) {
    GAMES[0].draw(lay, hopping, gate.into)
    const at = (v: number): P2 => [hopping[0] + gate.into[0] * v, hopping[1] + gate.into[1] * v]
    kids.add(at(-2.4), face + Math.PI, (t) => {
      const k = t % 9
      if (k < 3.6) return ((p) => ({ do: 'hop' as const, x: p[0], z: p[1], y: Math.abs(Math.sin((k / 3.6) * Math.PI * 7)) * 0.2, look: at(5) }))(at(-2.1 + (k / 3.6) * 3.9))
      if (k < 4.4) return ((p) => ({ do: 'idle' as const, x: p[0], z: p[1], look: at(-3) }))(at(1.8))
      const v = Math.min(1, (k - 4.4) / 3.7)
      const p = at(1.8 - v * 3.9)
      return { do: v < 1 ? 'walk' : 'idle', x: p[0] + gate.along[0] * Math.sin(v * Math.PI) * 0.9, z: p[1] + gate.along[1] * Math.sin(v * Math.PI) * 0.9, look: v < 1 ? at(-5) : at(4) }
    }, { kind: 3 })
    kids.add([hopping[0] - gate.along[0] * big * 1.3, hopping[1] - gate.along[1] * big * 1.3], 0, () => ({ do: 'idle', look: hopping }), { kind: 10 })
  }
  for (const [i, w] of [[1, big * 3], [3, -big * 7], [2, -big * 4]] as const) {
    const at = spot(end + 3 + i * 1.5, w, GAMES[i].r, 0.1)
    if (at) GAMES[i].draw(lay, at, gate.into)
  }
  const pair = spot(end + 8, -big * 4, 2.7, 0.1)
  if (pair) throwing(group, kids, [pair[0] - gate.along[0] * 2.2, pair[1] - gate.along[1] * 2.2], [pair[0] + gate.along[0] * 2.2, pair[1] + gate.along[1] * 2.2])
  // somebody waits for her inside the gate
  const friend = on(Math.min(5.5, end), 1.5)
  if (land.floor.at(friend) === SCHOOL) kids.add(friend, face, (t, here) => ({ do: here && far(here, friend) < 9 ? 'wave' : 'idle', look: here && far(here, friend) < 16 ? here : on(-2, Math.sin(t * 0.3)) }), { kind: 5 })
  for (let i = 0; i < 4; i++) {
    const at = spot(end - 1 + i * 4, (i % 2 ? 1 : -1) * 5, 1.2, 0.6)
    if (at) m.at.copy(placed(at[0], 0, at[1], face + (i % 2 ? -1.57 : 1.57))), bench(m, 1.9, 0.44, 0.44, true)
  }
  for (const o of taken) hole(Array.from({ length: 12 }, (_, i): P2 => [o.at[0] + Math.cos(i * 0.5236) * o.r * 0.9, o.at[1] + Math.sin(i * 0.5236) * o.r * 0.9]))
  lay.done(group, -6, grit(), 2.6)
  m.done(group, skins(), 0.1)
  return (t, here = null, ringing = false) => {
    wind.value = t
    kids.tick(t, here)
    strike(t, ringing)
  }
}
