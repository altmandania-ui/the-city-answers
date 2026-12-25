// The school: its real grounds and houses, the fence around them, the gate with its name, and the yard behind it. ארנון, where
// the project began, also has what the city's photo shows from above: the yellow sail, the courts, the panels on the hall.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2 } from '../find/api'
import { railing, type Keep, type Land } from './city'
import { HOUSE, ROAD, SCHOOL, even, far, inside, onLine } from './ground'
import { C, Kit, bake } from './kit'
import { grain, matter } from './matter'
import { Setter, lettering, placed, rising, roll, signs } from './stagehand'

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
  while (deep < 11 && [-0.7, 0, 0.7].every((w) => { const p: P2 = [o.at[0] + into[0] * (deep + 1.4) + o.dir[0] * w, o.at[1] + into[1] * (deep + 1.4) + o.dir[1] * w]; return land.floor.at(p) !== HOUSE && inside(p, s.ring) })) deep += 0.5
  // room to look at the school from, not a wall in the face
  const open = [2, 4, 6, 8].findIndex((d) => land.floor.at([o.at[0] + into[0] * (deep + d), o.at[1] + into[1] * (deep + d)]) === HOUSE)
  if (open >= 0) deep = Math.max(2, deep - 6 + open * 2)
  return { at: o.at, into, along: o.dir, deep }
}

const flag = () => {
  const c = document.createElement('canvas')
  c.width = 220
  c.height = 160
  const g = c.getContext('2d')!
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

/** a cloth held up at its corners: `edge` is its outline, high at the posts and lower between them */
function sail(edge: P2[], middle: P2, high: number, paints: [string, string]) {
  const [p, colour]: number[][] = [[], []]
  const rim: [number, number, number][] = []
  edge.forEach((a, i) => {
    const b = edge[(i + 1) % edge.length]
    for (let k = 0; k < 6; k++) {
      const t = k / 6
      const pull = Math.sin(Math.PI * t) * 0.1
      const q: P2 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      rim.push([q[0] + (middle[0] - q[0]) * pull, high - Math.sin(Math.PI * t) * 0.35, q[1] + (middle[1] - q[1]) * pull])
    }
  })
  const [c0, c1] = paints.map((c) => new THREE.Color(c))
  const at = (i: number, r: number) => {
    const e = rim[i % rim.length]
    return [middle[0] + (e[0] - middle[0]) * r, e[1] + (1 - r) * 2.1 - Math.sin(Math.PI * r) * 0.5, middle[1] + (e[2] - middle[1]) * r]
  }
  rim.forEach((_, i) => {
    for (let k = 0; k < 6; k++) {
      const [r0, r1] = [k / 6, (k + 1) / 6]
      const c = k < 3 || Math.floor(i / 6) % 2 ? c1 : c0
      for (const v of [at(i, r0), at(i, r1), at(i + 1, r1), at(i, r0), at(i + 1, r1), at(i + 1, r0)]) p.push(...v), colour.push(c.r, c.g, c.b)
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3))
  g.setAttribute('away', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3).fill(0.1), 1))
  g.computeVertexNormals()
  return g
}

export function school(group: THREE.Group, name: string, id: string, land: Land, gate: Gate, path: P2[], keep: Keep, heights: Map<number, number>, /** where the fence stands */ fence: P2[]) {
  const set = new Setter(group, path)
  const s = land.school!
  const own = new THREE.Color(id === '30015' ? '#E3BE4C' : '#7F9CC0')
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
  set.many(railing(1.55, 8), new THREE.MeshStandardMaterial({ color: '#F1F0EB', roughness: 0.5 }), bars)

  // ---- the gate: two pillars, its leaves open, and the name over them
  const face = Math.atan2(-gate.into[0], -gate.into[1])
  const frame = placed(gate.at[0], 0, gate.at[1], face)
  const k = new Kit()
  const wide = Math.max(GATE_WIDE, Math.min(5.2, name.length * 0.3))
  for (const e of [-1, 1]) {
    k.box(0.5, 2.9, 0.5, '#E9E3D6', e * (GATE_WIDE / 2 + 0.25), 0, 0, { of: 'plaster', round: 0.02 })
    k.box(0.6, 0.08, 0.6, '#F6F3EC', e * (GATE_WIDE / 2 + 0.25), 2.9, 0, { of: 'concrete' })
    // a leaf of the gate, opened into the yard
    const leaf = new THREE.Group()
    const l = new Kit()
    l.box(1.55, 0.06, 0.05, '#F1F0EB', 0.78, 0.12, 0, { of: 'enamel' })
    l.box(1.55, 0.06, 0.05, '#F1F0EB', 0.78, 1.95, 0, { of: 'enamel' })
    for (let i = 0; i < 9; i++) l.box(0.028, 1.9, 0.028, '#F1F0EB', 0.06 + i * 0.18, 0.1, 0, { of: 'enamel', ink: false })
    leaf.add(l.group)
    leaf.position.set(e * (GATE_WIDE / 2), 0, -0.1)
    leaf.rotation.y = e > 0 ? 1.85 : 1.29
    k.add(leaf)
    k.tube(0.045, 7, '#D8DAD8', e * (GATE_WIDE / 2 + 0.95), 0, -0.7, { of: 'steel', top: 0.03 })
  }
  k.box(wide + 1.1, 0.86, 0.16, '#FDFBF6', 0, 3, 0, { of: 'enamel', round: 0.03 })
  k.box(wide + 1.1, 0.09, 0.18, `#${own.getHexString()}`, 0, 2.94, 0, { of: 'enamel', round: 0.01 })
  k.group.applyMatrix4(frame)
  group.add(k.group)
  // the sheet is as long as the name
  const long = Math.min(2048, name.length * 58 + 90)
  const board = Math.min(wide + 0.7, (0.74 * long) / 150)
  const label = lettering([name], { size: 112, wide: long, high: 150, weight: 800, ink: '#2F2C2A' })
  group.add(signs(label, [{ i: 0, at: frame.clone().multiply(placed(0, 3.46, 0.09)) }, { i: 0, at: frame.clone().multiply(placed(0, 3.46, -0.09, Math.PI)) }], board, (board * 150) / long))
  // the flags
  const cloth = new THREE.PlaneGeometry(1.35, 0.98, 14, 1).translate(0.7, 0, 0)
  const wind = { value: 0 }
  const m = new THREE.MeshLambertMaterial({ map: flag(), side: THREE.DoubleSide })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.wind = wind
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float wind;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += sin(position.x * 4.6 - wind * 4.2) * 0.13 * position.x;\ntransformed.y -= position.x * position.x * 0.07;')
  }
  for (const e of [-1, 1]) {
    const f = new THREE.Mesh(cloth, m)
    f.position.set(e * (GATE_WIDE / 2 + 0.95), 6.4, -0.7).applyMatrix4(frame)
    f.rotation.y = 0.5
    group.add(f)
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
      if (!best || score > best.score) best = { score, w: Math.min(w.long * 0.72, 11), at: placed(c[0] + w.out[0] * 0.14, h - 1.45, c[1] + w.out[1] * 0.14, Math.atan2(w.out[0], w.out[1])) }
    }
  })
  if (best) {
    const b = best as { at: THREE.Matrix4; w: number }
    const w = Math.min(b.w, (1.5 * long) / 150)
    group.add(signs(label, [{ i: 0, at: b.at }], w, (w * 150) / long))
  }

  // ---- the yard: a bench or two in the shade, where there is room
  const seats: THREE.Matrix4[] = []
  for (let i = 0; i < 60 && seats.length < 5; i++) {
    const p: P2 = [gate.at[0] + gate.into[0] * (4 + roll(i) * 26) + gate.along[0] * (roll(i + 0.5) - 0.5) * 40, gate.at[1] + gate.into[1] * (4 + roll(i) * 26) + gate.along[1] * (roll(i + 0.5) - 0.5) * 40]
    const room = [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].every(([x, z]) => land.floor.at([p[0] + x, p[1] + z]) === SCHOOL)
    if (room && onLine(p, path).d > 2.2 && seats.every((o) => Math.hypot(o.elements[12] - p[0], o.elements[14] - p[1]) > 6)) seats.push(placed(p[0], 0, p[1], face + (roll(i) > 0.5 ? 0 : Math.PI)))
  }
  Kit.simple = true
  const bench = new Kit()
  bench.box(1.9, 0.09, 0.5, own.getStyle(), 0, 0.4, 0)
  for (const x of [-0.7, 0.7]) bench.box(0.16, 0.4, 0.42, '#D9D2C3', x, 0, 0)
  Kit.simple = false
  set.model(bake(bench), seats, { reach: 0 })
  if (id === '30015') arnon(group, set, heights, land)
  return (t: number) => (wind.value = t)
}

/** measured on the city's photo from above, in metres from the school's point: x to the east, z to the south */
function arnon(group: THREE.Group, set: Setter, heights: Map<number, number>, land: Land) {
  const px = (x: number, y: number): P2 => [(x - 850) / 6.8, (y - 850) / 6.8]
  const paint = (g: THREE.BufferGeometry, colour: string, order: number, map?: THREE.Texture) => {
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: colour, map: map ?? null, depthWrite: false, depthTest: false }))
    m.renderOrder = order
    m.receiveShadow = true
    m.frustumCulled = false
    group.add(m)
  }
  const shape = (r: P2[]) => new THREE.ShapeGeometry(new THREE.Shape(r.map((p) => new THREE.Vector2(p[0], -p[1])))).rotateX(-Math.PI / 2)
  const rubber = grain('road.jpg', 0.5)
  rubber.repeat.setScalar(0.4)
  // the courts under the big sail: two halves side by side, as the older photo has them
  const [a, b, c, d] = [px(1066, 800), px(1262, 826), px(1246, 948), px(1050, 922)]
  const on = (u: number, v: number): P2 => [a[0] + (b[0] - a[0]) * u + (d[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (d[1] - a[1]) * v]
  paint(shape([a, b, c, d]), '#9CA57F', -6, rubber)
  const [w, h] = [far(a, b), far(a, d)]
  const lines: THREE.BufferGeometry[] = []
  const stroke = (pts: P2[], close = false) => (close ? [...pts, pts[0]] : pts).forEach((p, i, all) => {
    if (!i) return
    const q = all[i - 1]
    const n = far(p, q)
    lines.push(new THREE.PlaneGeometry(n + 0.06, 0.07).rotateX(-Math.PI / 2).rotateY(Math.atan2(-(p[1] - q[1]), p[0] - q[0])).translate((p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2))
  })
  const round = (cu: number, cv: number, r: number, from: number, to: number) => Array.from({ length: 19 }, (_, i) => on(cu + (Math.cos(from + ((to - from) * i) / 18) * r) / w, cv + (Math.sin(from + ((to - from) * i) / 18) * r) / h))
  const hoops: THREE.Matrix4[] = []
  const lie = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
  for (const u of [0.25, 0.75]) for (const [v, up] of [[0.04, 1], [0.96, -1]] as const) {
    paint(shape([on(u - 1.8 / w, v), on(u + 1.8 / w, v), on(u + 1.8 / w, v + (up * 4.2) / h), on(u - 1.8 / w, v + (up * 4.2) / h)]), '#DDB93F', -5)
    stroke([on(u - 1.8 / w, v), on(u - 1.8 / w, v + (up * 4.2) / h), on(u + 1.8 / w, v + (up * 4.2) / h), on(u + 1.8 / w, v)])
    stroke(round(u, v + (up * 4.2) / h, 1.8, 0, up * Math.PI))
    const p = on(u, v)
    hoops.push(placed(p[0], 0, p[1], lie + (up > 0 ? 0 : Math.PI)))
  }
  stroke([on(0.01, 0.02), on(0.99, 0.02), on(0.99, 0.98), on(0.01, 0.98)], true)
  stroke([on(0.5, 0.02), on(0.5, 0.98)])
  paint(mergeGeometries(lines), '#F4F2EC', -4)
  // the yellow strip between the hall and the courts
  paint(shape([px(968, 770), px(1282, 800), px(1282, 814), px(968, 784)]), '#E3B83A', -5)
  Kit.simple = true
  const hoop = new Kit()
  hoop.tube(0.08, 3.1, '#6C7379', 0, 0, -0.5)
  hoop.rod(0.05, [0, 3, -0.5], [0, 3.1, 0.35], '#6C7379')
  hoop.box(1.7, 1.05, 0.05, '#F4F2EC', 0, 2.75, 0.38)
  hoop.ring(0.23, 0.018, '#D0603A', 0, 2.95, 0.66).rotation.x = Math.PI / 2
  Kit.simple = false
  set.model(bake(hoop), hoops, { reach: 0 })

  // ---- the two sails, on their posts
  const big = [px(1078, 798), px(1165, 812), px(1252, 820), px(1266, 885), px(1236, 946), px(1180, 940), px(1118, 942), px(1068, 896)]
  const slim = [px(1012, 788), px(1062, 797), px(1056, 926), px(1003, 920)]
  const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#F3E7C0', emissiveIntensity: 0.16 })
  const mast: THREE.Matrix4[] = []
  for (const [edge, high, paints] of [[big, 6.2, ['#D3AE2F', '#E9E8E2']], [slim, 5.4, ['#DDE3BE', '#EDECE4']]] as [P2[], number, [string, string]][]) {
    const mid: P2 = [edge.reduce((s, p) => s + p[0], 0) / edge.length, edge.reduce((s, p) => s + p[1], 0) / edge.length]
    const o = new THREE.Mesh(sail(edge, mid, high, paints), rising(cloth))
    o.castShadow = o.receiveShadow = true
    o.frustumCulled = false
    group.add(o)
    for (const p of edge) mast.push(placed(p[0], 0, p[1], 0, 1, high + 0.25, 1))
  }
  set.many(new THREE.CylinderGeometry(0.07, 0.09, 1, 10).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#C9CCCB', roughness: 0.4, metalness: 0.5 }), mast)

  // ---- the sun panels on the roof of the hall
  const hall = land.blocks.at(px(1160, 660))
  const top = heights.get(hall)
  if (hall >= 0 && top && land.floor.at(px(1160, 660)) === HOUSE) {
    const [p0, p1, p3] = [px(1078, 590), px(1258, 606), px(1062, 698)]
    const tilt = Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0])
    const panel: THREE.Matrix4[] = []
    for (let row = 0; row < 7; row++) for (let col = 0; col < 12; col++) {
      const [u, v] = [(col + 0.5) / 12, (row + 0.4) / 7]
      const p: P2 = [p0[0] + (p1[0] - p0[0]) * u + (p3[0] - p0[0]) * v, p0[1] + (p1[1] - p0[1]) * u + (p3[1] - p0[1]) * v]
      panel.push(placed(p[0], top - 0.4, p[1], tilt))
    }
    set.many(new THREE.BoxGeometry(2.05, 0.05, 1.5).rotateX(0.2).translate(0, 0.25, 0), new THREE.MeshStandardMaterial({ color: '#28374F', roughness: 0.18, metalness: 0.4, envMap: matter('glass', C.white).envMap }), panel)
  }
}
