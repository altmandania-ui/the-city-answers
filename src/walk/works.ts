// The building sites, where the city says there is one now and no house stands on it: the fence that the city asks for round it (hoarding.ts), dug earth behind,
// cabins, a drill and a crane over the roofs. The outline is the city's. What stands inside is drawn.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2, Plan, Street as Real } from '../find/api'
import { LONG, board, boardFrame, footPole, jersey, leaf, panel, sheetOf, small, temporary, warnings } from './hoarding'
import { barrier, cone, mixer, pallet, plot, sack, silo, skeleton, skip } from './building'
import type { Keep, Land } from './city'
import { HOUSE, LANE, ROAD, ZEBRA, even, far, inside, onLine } from './ground'
import { Setter, placed, roll } from './stagehand'

const flat = (p: P2): [number, number, number] => [p[0], 0.01, p[1]]
class Build {
  private all: THREE.BufferGeometry[] = []
  box(w: number, h: number, d: number, x: number, y: number, z: number, colour: string, turn: [number, number, number] = [0, 0, 0]) {
    return this.put(new THREE.BoxGeometry(w, h, d), new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(x, y, z), colour)
  }
  /** from one place to another */
  bar(a: number[], b: number[], thick: number, colour: string) {
    const [u, v] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().sub(u).normalize())
    return this.put(new THREE.BoxGeometry(thick, u.distanceTo(v), thick), new THREE.Matrix4().compose(u.clone().add(v).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)), colour)
  }
  put(g: THREE.BufferGeometry, m: THREE.Matrix4, colour: string) {
    const o = (g.index ? g.toNonIndexed() : g).applyMatrix4(m)
    o.deleteAttribute('uv')
    const c = new THREE.Color(colour)
    o.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: o.getAttribute('position').count }, () => [c.r, c.g, c.b]).flat(), 3))
    this.all.push(o)
    return this
  }
  lattice(a: number[], b: number[], half: number, step: number, colour: string) {
    const [u, v] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const way = v.clone().sub(u)
    const n = Math.max(1, Math.round(way.length() / step))
    const side = Math.abs(way.y) > way.length() * 0.7 ? [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1)] : [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)]
    const at = (t: number, i: number) => u.clone().addScaledVector(way, t / n).addScaledVector(side[0], half * [1, 1, -1, -1][i % 4]).addScaledVector(side[1], half * [1, -1, -1, 1][i % 4]).toArray()
    for (let i = 0; i < 4; i++) {
      this.bar(at(0, i), at(n, i), half * 0.16, colour)
      for (let t = 0; t < n; t++) this.bar(at(t, i + (t % 2)), at(t + 1, i + 1 - (t % 2)), half * 0.09, colour)
    }
    return this
  }
  done = () => mergeGeometries(this.all)
}
const [YELLOW, DARK, WHITE, , STEEL, GLASS, EARTH] = ['#E8B33A', '#3A3B3D', '#ECEBE5', '#B8493C', '#9EA3A3', '#5A6B78', '#B99468']
const TOWER = 38
const MAST = '#D9A437'
const crane = () => {
  const k = new Build().box(3.4, 1, 3.4, 0, 0.5, 0, '#BDB8AE').lattice([0, 1, 0], [0, TOWER, 0], 0.8, 1.9, MAST).box(2, 1.6, 2, 0, TOWER + 0.8, 0, MAST).box(1.3, 1.9, 1.4, 1.2, TOWER + 0.7, 1.3, WHITE).box(0.06, 0.9, 1.2, 1.88, TOWER + 0.9, 1.3, GLASS)
  k.lattice([1, TOWER + 2, 0], [42, TOWER + 2, 0], 0.6, 1.9, MAST).lattice([-1, TOWER + 2, 0], [-13, TOWER + 2, 0], 0.6, 1.9, MAST).lattice([0, TOWER + 1.6, 0], [0, TOWER + 8, 0], 0.5, 1.6, MAST)
  k.box(2.6, 2.4, 1.5, -12, TOWER + 0.7, 0, '#A9A69E').bar([0, TOWER + 8, 0], [30, TOWER + 2.6, 0], 0.09, DARK).bar([0, TOWER + 8, 0], [-12, TOWER + 2.6, 0], 0.09, DARK)
  return k.box(1.4, 0.5, 1.2, 24, TOWER + 1.1, 0, DARK).bar([24, TOWER + 1, 0], [24, 17, 0], 0.05, DARK).box(0.5, 0.8, 0.3, 24, 16.6, 0, YELLOW).done()
}
const tracks = (k: Build, long: number, wide: number) => [-1, 1].forEach((s) => k.box(long, 0.75, 0.6, 0, 0.42, (s * wide) / 2, DARK))
const drill = () => {
  const k = new Build()
  tracks(k, 4.4, 3)
  return k.box(4.6, 1.9, 2.8, -0.7, 1.9, 0, YELLOW).box(1.5, 1.7, 1, 1.2, 2.2, 1.1, GLASS).lattice([2.6, 0.6, 0], [2.6, 19, 0], 0.4, 1.3, YELLOW).bar([-0.6, 2.8, 0], [2.5, 12, 0], 0.22, YELLOW).put(new THREE.CylinderGeometry(0.34, 0.34, 11, 10), new THREE.Matrix4().setPosition(3.4, 6.4, 0), STEEL).box(1, 1.3, 1, 3.3, 12.6, 0, DARK).done()
}
const digger = () => {
  const k = new Build()
  tracks(k, 3.6, 2.4)
  return k.box(3.4, 1.3, 2.4, -0.4, 1.6, 0, YELLOW).box(1.4, 1.5, 1, 0.5, 2.6, 0.6, GLASS).box(1.5, 0.1, 1.1, 0.5, 3.4, 0.6, YELLOW).bar([1.1, 1.9, -0.4], [3.9, 4.4, -0.4], 0.42, YELLOW).bar([3.9, 4.4, -0.4], [5.4, 1.7, -0.4], 0.32, YELLOW).box(0.9, 0.8, 1, 5.3, 1.2, -0.4, DARK, [0, 0, 0.4]).done()
}
const cabin = () => {
  const k = new Build().box(6, 2.6, 2.44, 0, 1.4, 0, WHITE).box(6.06, 0.12, 2.5, 0, 2.72, 0, '#7E9BB0').box(6.06, 0.12, 2.5, 0, 0.12, 0, '#7E9BB0')
  for (const s of [-1, 1]) k.box(1.1, 0.8, 0.04, -1.6, 1.7, s * 1.23, GLASS).box(0.85, 2, 0.04, 1.5, 1.2, s * 1.23, '#8FA3AE')
  return k.done()
}
const rods = () => {
  const k = new Build()
  for (let i = 0; i < 26; i++) k.bar([-5.5, 0.14 + (i % 4) * 0.09, (i % 7) * 0.16 - 0.5], [5.5, 0.14 + (i % 4) * 0.09, (i % 7) * 0.16 - 0.45], 0.05, '#8C5A3C')
  return k.box(0.2, 0.12, 1.5, -3, 0.06, 0, '#C9A877').box(0.2, 0.12, 1.5, 3, 0.06, 0, '#C9A877').done()
}
const heap = () => {
  const g = new THREE.IcosahedronGeometry(1, 3)
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    const r = Math.hypot(x, z)
    p.setXYZ(i, x * 1.1, y > 0 ? Math.max(0, 1 - r) * 0.75 + Math.sin(x * 9 + z * 7) * 0.03 : -0.2, z)
  }
  g.computeVertexNormals()
  return new Build().put(g, new THREE.Matrix4(), EARTH).done()
}

type Part = { at: P2; out: P2; look: number; wide: number; seen: number }
/** who works there: where each stands, how high, and which way they look */
export type Crew = { at: P2; y: number; turn: number }[]
/** how many storeys stand at each stage that the city writes; at a stage it does not name, a few */
const CAST: [RegExp, number][] = [[/עפר|ביסוס|פתיחת/, 0], [/תחילת/, 3], [/גמר שלד/, 7], [/שלד/, 5], [/גמר/, 7]]
export function works(group: THREE.Group, plan: Plan, land: Land, path: P2[], keep: Keep, real: Real): { rings: P2[][]; crew: Crew } {
  const crew: Crew = []
  const set = new Setter(group, path)
  const rings = plan.places.filter((p) => p.kind === 'site' && p.ring).map((p) => p.ring!.map(land.to)).filter((ring) => {
    const c: P2 = [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length]
    if (onLine(c, path).d > 150) return false
    // the houses that are being strengthened stand in theirs: those are drawn as houses
    let [all, built] = [0, 0]
    const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])]
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 1.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 1.5) if (inside([x, z], ring)) all++, (built += +(land.floor.at([x, z]) === HOUSE))
    return all > 180 && built / all < 0.06
  })
  if (!rings.length) return { rings, crew }
  const [tin, high, held, gates, frames, poles, notes, sheets]: THREE.Matrix4[][] = [[], [], [], [], [], [], [], []]
  const boards: THREE.Matrix4[][] = [[], [], []]
  const told: THREE.Matrix4[][] = [[], []]
  const more = { silo: [] as THREE.Matrix4[], mixer: [] as THREE.Matrix4[], pallet: [] as THREE.Matrix4[], sack: [] as THREE.Matrix4[], red: [] as THREE.Matrix4[], white: [] as THREE.Matrix4[], cone: [] as THREE.Matrix4[], skip: [] as THREE.Matrix4[] }
  const thing = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide })
  const kinds = { crane: [] as THREE.Matrix4[], drill: [] as THREE.Matrix4[], digger: [] as THREE.Matrix4[], cabin: [] as THREE.Matrix4[], rods: [] as THREE.Matrix4[], heap: [] as THREE.Matrix4[] }
  const earth: number[] = []
  rings.forEach((ring, n) => {
    const mid: P2 = [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length]
    const good = (p: P2) => ![ROAD, ZEBRA, LANE, HOUSE].includes(land.floor.at(p) as never) && onLine(p, path).d > 2.6
    // the outline runs over the pavement in places: there the fence steps back until people and bicycles have their way
    const line = even([...ring, ring[0]], 1).map((p): P2 | null => {
      const d = far(p, mid) || 1
      for (let k = 0; k < Math.min(14, d * 0.7); k += 0.4) {
        const q: P2 = [p[0] + ((mid[0] - p[0]) * k) / d, p[1] + ((mid[1] - p[1]) * k) / d]
        if (good(q)) return q
      }
      return null
    })
    const calm = line.map((p, i): P2 | null => {
      const near = [-3, -2, -1, 0, 1, 2, 3].map((k) => line[(i + k + line.length) % line.length]).filter((q): q is P2 => !!q)
      const q: P2 = [near.reduce((a, o) => a + o[0], 0) / near.length, near.reduce((a, o) => a + o[1], 0) / near.length]
      return p && near.length > 4 && good(q) ? q : p
    })
    const inner = calm.filter((p): p is P2 => !!p)
    // a pit is held by concrete; where the house already stands, the fence stands on the ground
    const said = (real.facts?.sites ?? []).filter((s) => inside(land.to(s.at), ring)).map((s) => CAST.find(([r]) => r.test(s.stage))?.[1] ?? 3)
    const floors = said.length ? Math.max(...said) : 3
    const own1: Part[] = []
    let from: P2 | null = null
    // the dug ground ends where the fence stands
    const edge: P2[] = []
    for (const p of [...calm, calm[0]]) {
      if (!p || !from) {
        if (p) edge.push(p)
        from = p
        continue
      }
      const long = far(from, p)
      if (long < LONG * 0.92) continue
      const at: P2 = [(p[0] + from[0]) / 2, (p[1] + from[1]) / 2]
      if (long < 6 && !rings.some((r, j) => j !== n && inside(at, r)) && !keep.some((k) => far(k.at, at) < k.r + 0.6)) {
        const v: P2 = [(p[0] - from[0]) / long, (p[1] - from[1]) / long]
        let out: P2 = [-v[1], v[0]]
        if (inside([at[0] + out[0] * 0.7, at[1] + out[1] * 0.7], inner)) out = [-out[0], -out[1]]
        const look = Math.atan2(out[0], out[1])
        own1.push({ at, out, look, wide: long / LONG, seen: onLine(at, path).d })
      }
      edge.push(p)
      from = p
    }
    const ground = edge.length > 2 ? edge : inner
    for (const t of THREE.ShapeUtils.triangulateShape(ground.map((p) => new THREE.Vector2(...p)), [])) for (const i of [t[0], t[2], t[1]]) earth.push(ground[i][0], 0.045 + n * 0.004, ground[i][1])
    // the gate, the board and the warnings are where one sees them from the way
    const seen = own1.map((o, i) => ({ o, i })).filter(({ o, i }) => o.wide < 1.4 && own1[i + 1] && Math.cos(own1[i + 1].look - o.look) > 0.97 && far(own1[i + 1].at, o.at) < 2.9)
    const toWay = ({ o }: (typeof seen)[number]) => { const w = onLine(o.at, path).at; return (o.out[0] * (w[0] - o.at[0]) + o.out[1] * (w[1] - o.at[1])) / (o.seen || 1) }
    seen.sort((a, b) => a.o.seen - 6 * toWay(a) - b.o.seen + 6 * toWay(b))
    const gate = seen[0]?.i ?? -9
    const away = (i: number, from: number) => Math.min(Math.abs(i - from), own1.length - Math.abs(i - from))
    const big = seen.find(({ i }) => away(i, gate) >= 3 && away(i, gate) < 8)?.i ?? -9
    const paper = seen.find(({ i }) => away(i, gate) === 2 && away(i, big) > 1)?.i ?? -9
    own1.forEach((o, i) => {
      const on = (z: number, along = 0, y = 0) => placed(o.at[0] + o.out[0] * z + Math.cos(o.look) * along, y, o.at[1] + o.out[1] * z - Math.sin(o.look) * along, o.look)
      const m = placed(o.at[0], 0, o.at[1], o.look, o.wide)
      if (i === gate || i === gate + 1) return void gates.push(m)
      if (floors) tin.push(m)
      else high.push(m), held.push(m)
      const front = floors ? 0.035 : 0.12
      if (i === big) frames.push(on(front + 0.12, 1)), boards[n % 3].push(on(front + 0.12, 1))
      else if (i === paper) sheets.push(on(front))
      else if (i % 5 === 2 && away(i, big) > 1) notes.push(on(front))
      // and before the fence what found no place behind it
      const by = (z: number, along = 0): P2 => [o.at[0] + o.out[0] * z + Math.cos(o.look) * along, o.at[1] + o.out[1] * z - Math.sin(o.look) * along]
      const free = (q: P2, r: number) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => ![ROAD, ZEBRA, LANE, HOUSE].includes(land.floor.at([q[0] + a, q[1] + b]) as never)) && onLine(q, path).d > r + 1.1 && !keep.some((k) => far(k.at, q) < k.r + r)
      const kind = [gate, gate + 1, big, big + 1, paper].some((k) => away(i, k) < 2) ? -1 : i % 11
      if (kind === 3 && free(by(0.95), 0.6)) more.pallet.push(placed(...flat(by(0.95)), o.look + 0.06))
      else if (kind === 4 && free(by(0.9), 0.5)) more.sack.push(placed(...flat(by(0.9)), o.look + 0.3))
      else if ((kind === 7 || kind === 8) && free(by(0.7), 0.5)) more.red.push(placed(...flat(by(0.7, -0.5)), o.look)), more.white.push(placed(...flat(by(0.7, 0.5)), o.look))
      else if (kind === 9 && free(by(0.8), 0.3)) more.cone.push(placed(...flat(by(0.8)), o.look))
      if (kind === 5 && crew.length < 30 && free(by(0.8), 0.35)) crew.push({ at: by(0.8), y: 0.02, turn: o.look + (roll(i) - 0.5) * 1.6 })
      // for the time of the works there are other signs too
      if (away(i, gate) === 4 && kind >= 0 && away(i, big) > 1) {
        const at: P2 = [o.at[0] + o.out[0] * 0.95, o.at[1] + o.out[1] * 0.95]
        if (![ROAD, ZEBRA, LANE, HOUSE].includes(land.floor.at(at) as never) && onLine(at, path).d > 1.1 && !keep.some((k) => far(k.at, at) < k.r)) poles.push(on(0.95)), told[i > gate ? 1 : 0].push(on(0.95))
      }
    })
    // what a test looks at
    ;(group.userData.gates ??= []).push(...[gate, big, paper].map((i) => own1[i]).filter(Boolean))
    // what stands inside, each where there is most room
    const taken: { at: P2; r: number }[] = []
    const [xs, zs] = [inner.map((p) => p[0]), inner.map((p) => p[1])]
    const spot = (r: number, seed: number): P2 | null => {
      for (let i = 0; i < 160; i++) {
        const p: P2 = [Math.min(...xs) + roll(seed + i * 1.7) * (Math.max(...xs) - Math.min(...xs)), Math.min(...zs) + roll(seed + i * 2.3 + 0.5) * (Math.max(...zs) - Math.min(...zs))]
        if (inside(p, inner) && onLine(p, [...inner, inner[0]]).d > r && taken.every((t) => far(t.at, p) > t.r + r)) return taken.push({ at: p, r }), p
      }
      return null
    }
    const size = Math.abs(inner.reduce((a, p, j) => a + p[0] * inner[(j + 1) % inner.length][1] - inner[(j + 1) % inner.length][0] * p[1], 0) / 2)
    const put = (kind: keyof typeof kinds, r: number, s: number, big = 1) => {
      const p = spot(r, n * 31 + s * 7.3)
      if (p) kinds[kind].push(placed(p[0], 0.05, p[1], roll(n * 5 + s) * 6.28, big, big, big))
    }
    // the house, as far as the city says it has come
    const own = plot(inner, () => true, n * 17 + 3)
    if (own) {
      const { at, turn, w, d } = own
      const m = placed(at[0], 0.05, at[1], turn)
      set.many(skeleton(w, d, floors, n), thing, [m])
      const on = (x: number, z: number): P2 => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(m); return [v.x, v.z] }
      for (let x = -w / 2; x <= w / 2 + 0.01; x += d / 2) taken.push({ at: on(x, 0), r: d / 2 })
      const top = 0.3 + floors * 3
      for (const [x, z] of [[-w * 0.3, d * 0.42], [w * 0.12, d * 0.42], [w * 0.3, -d * 0.4]]) crew.push({ at: on(x, z), y: top, turn: turn + (z > 0 ? 0 : Math.PI) + (roll(x + n) - 0.5) })
    }
    put('crane', 2.4, 1)
    if (!floors && size > 500) put('drill', 4, 2)
    const extra = (kind: 'silo' | 'mixer' | 'skip', r: number, s: number) => { const p = spot(r, n * 41 + s); if (p) more[kind].push(placed(p[0], 0.05, p[1], roll(n * 3 + s) * 6.28)) }
    if (size > 260) extra('silo', 1.8, 1)
    if (size > 420) extra('mixer', 3.6, 2)
    extra('skip', 2.2, 3)
    if (!floors || size > 700) put('digger', 3.6, 3)
    put('cabin', 3.4, 4)
    put('rods', 3.2, 5)
    for (let i = 0; i < Math.min(5, size / 180); i++) put('heap', 2.6, 6 + i, 2 + roll(n + i) * 1.4)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(earth, 3))
  g.computeVertexNormals()
  const dug = new THREE.MeshStandardMaterial({ color: EARTH, roughness: 1, side: THREE.DoubleSide })
  set.many(g, dug, [new THREE.Matrix4()], { shadow: false })
  for (const [make, list] of [[() => panel(), tin], [() => panel(0.8), high], [jersey, held], [leaf, gates], [boardFrame, frames], [footPole, poles]] as const) if (list.length) set.many(make(), thing, list)
  const hang = (list: THREE.Matrix4[], what: () => ReturnType<typeof sheetOf>) => { if (list.length) { const [g, m] = what(); set.many(g, m, list, { shadow: false }) } }
  boards.forEach((list, i) => hang(list, () => sheetOf(board(i), 3.2, 2.4, 1.54, 0.01)))
  hang(sheets, () => sheetOf(warnings(), 1, 1.3, 0.55, 0.012))
  hang(notes, () => sheetOf(small(), 0.6, 0.45, 1.2, 0.012))
  told.forEach((list, i) => hang(list, () => sheetOf(temporary(i), 0.66, 0.99, 1.52, 0.04, true)))
  const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.1 })
  for (const [k, make] of Object.entries({ silo, mixer, pallet, sack, cone, skip, red: () => barrier('#C8372D'), white: () => barrier('#ECEAE3') })) set.many(make(), thing, more[k as keyof typeof more])
  for (const [k, make] of Object.entries({ crane, drill, digger, cabin, rods, heap })) set.many(make(), skin, kinds[k as keyof typeof kinds])
  return { rings, crew }
}
