// The street as it is: every lamp, stop, hydrant, tree, shop and house number where the city has it. What falls on the road
// or in a wall (the points are good to a metre or two) is moved to the nearest pavement. Litter bins, benches and bollards nobody
// publishes: a few are drawn where such streets have them, the same at every visit. Which houses have bins for paper and packaging and
// which have a transformer room is the city's (server/app/facts.py); where by the house they stand, and the other cupboards, is ours.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2, Plan, Street } from '../find/api'
import type { Keep, Land } from './city'
import { HOUSE, LANE, PAVED, ROAD, ZEBRA, even, far, nearestStreet, onLine, type Wall } from './ground'
import type { Crossing, Lights } from './traffic'
import { LAMPS, MAST, MODELS, thingSkin, type ModelName } from './models'
import { onBox, onCoat, plate, printed } from './prints'
import { bare } from './school'
import { plates } from './plates'
import { shops, type Front } from './shops'
import { facts, ironPole, litterfall, paperBin, papers, woodLamp, type Pole } from './signs'
import { guess, plant, sortOf, type Palm, type Planted } from './trees'
import { Setter, lettering, placed, roll, signs, man } from './stagehand'
import { FLAT } from './flat'

const MOTOS: ModelName[] = ['moto', 'moto-bis', 'moto-dark', 'moto-wolt', 'moto', 'moto-red', 'moto-bis', 'moto-dark', 'moto-work', 'moto-wolt']
/** what the moving part of the street needs to know */
export type Dressed = { /** the trees: where, and how wide */ crowns: { at: P2; r: number }[]; stops: P2[]; /** and how each looks at the road */ halts: { at: P2; turn: number }[]; cats: P2[]; lenses: { red: THREE.InstancedMesh; amber: THREE.InstancedMesh; green: THREE.InstancedMesh; of: { j: number; group: number }[] } | null; men: { red: THREE.InstancedMesh; green: THREE.InstancedMesh; of: Crossing[] } | null; solid: P2[]; /** the light of the lamps on the ground */ pools: THREE.InstancedMesh | null }


export function* dress(group: THREE.Group, plan: Plan, real: Street, land: Land, path: P2[], sights: P2[][], keep: Keep, small: boolean, law: Lights): Generator<void, Dressed> {
  const set = new Setter(group, path)
  const { to, streets, blocks, floor } = land
  const kept = (p: P2, room: number) => keep.some((k) => far(k.at, p) < k.r + room)
  const wet = (p: P2) => floor.at(p) === ROAD || floor.at(p) === ZEBRA
  const out: Dressed = { crowns: [], stops: [], halts: [], cats: [], lenses: null, men: null, solid: [], pools: null }
  const reach = small ? 170 : 420
  const skin = thingSkin()
  /** one kind of thing, wherever it stands */
  const many = (g: THREE.BufferGeometry, list: THREE.Matrix4[], colours?: THREE.Color[], name = 'thing') => {
    if (!list.length) return
    set.many(g, skin.m, list, { colours })
    skin.shine()
    group.children[group.children.length - 1].name = name
  }
  const seen = (p: P2) => onLine(p, path).d < reach

  /** to the pavement beside the road, off the walk itself, out of the installations' way */
  const settle = (p: P2, room = 0.55): { at: P2; turn: number } | null => {
    const st = nearestStreet(p, streets)
    let at = p
    if (st && st.d < st.street.half + room) {
      const n = st.d > 0.15 ? st.d : 1
      const [x, z] = st.d > 0.15 ? [(p[0] - st.at[0]) / n, (p[1] - st.at[1]) / n] : [-st.dir[1], st.dir[0]]
      at = [st.at[0] + x * (st.street.half + room), st.at[1] + z * (st.street.half + room)]
      if (wet(at)) return null
    }
    // nor on the way of the bicycles: past it, if there is room
    if (st && floor.at(at) === LANE) {
      const [x, z] = [(at[0] - st.at[0]) / (far(at, st.at) || 1), (at[1] - st.at[1]) / (far(at, st.at) || 1)]
      for (let k = 0.4; k < 3.6; k += 0.4) {
        const q: P2 = [at[0] + x * k, at[1] + z * k]
        if (floor.at(q) === LANE) continue
        if (!wet(q) && !blocks.busy(q)) at = [q[0] + x * (room - 0.3), q[1] + z * (room - 0.3)]
        break
      }
    }
    const w = onLine(at, path)
    if (w.d < 0.8) {
      const side = Math.sign(-w.dir[1] * (at[0] - w.at[0]) + w.dir[0] * (at[1] - w.at[1])) || 1
      at = [w.at[0] - w.dir[1] * side * 0.85, w.at[1] + w.dir[0] * side * 0.85]
    }
    if (blocks.busy(at) || wet(at) || kept(at, 0.6) || sights.some((l) => onLine(at, l).d < 1)) return null
    const near = nearestStreet(at, streets)
    return { at, turn: near && near.d < 30 ? Math.atan2(near.at[0] - at[0], near.at[1] - at[1]) : roll(at[0]) * 6 }
  }

  // ---- trees: the ones of the city's list by their names, and the crowns seen from the air. pavement.ts cuts the pits by the same rule
  const clear = (p: P2, room: number): P2 | null => {
    const o = onLine(p, path)
    let at = p
    if (o.d < room) {
      const k = o.d > 0.05 ? room / o.d : 0
      at = k ? [o.at[0] + (p[0] - o.at[0]) * k, o.at[1] + (p[1] - o.at[1]) * k] : [p[0] - o.dir[1] * room, p[1] + o.dir[0] * room]
    }
    // a trunk does not stand in the road, though a crown hangs over it
    if (wet(at) || floor.at(at) === HOUSE) {
      const st = nearestStreet(at, streets)
      if (!st || !wet(at)) return null
      const n = Math.max(0.2, st.d)
      const e = (st.street.half + 0.8) / n
      at = [st.at[0] + (at[0] - st.at[0]) * e, st.at[1] + (at[1] - st.at[1]) * e]
      if (wet(at) || onLine(at, path).d < 0.7) return null
    }
    return sights.some((l) => onLine(at, l).d < 1.35) || kept(at, -0.5) || blocks.busy(at) ? null : at
  }
  const listed = ((real.missing.includes('city:628') ? null : real.trees) ?? plan.base.trees.map((at) => ({ at, kind: 'round' as const, name: null }))).filter((t) => !bare(plan.school.id, to(t.at)))
  const [trees, palms]: [Planted[], Palm[]] = [[], []]
  // a crown stops at the walls of the houses, or just over them
  const room = (p: P2, r: number) => {
    const h = blocks.at(p, r)
    return h < 0 ? r : Math.max(Math.min(r, 1.7), Math.min(r, onLine(p, [...blocks.rings[h], blocks.rings[h][0]]).d + 0.5))
  }
  const grown = (p: P2, sort: ReturnType<typeof sortOf>, r: number, n: number) => trees.push({ at: p, sort, r: room(p, r), n, d: onLine(p, path).d })
  listed.forEach((t, i) => {
    const p = clear(to(t.at), 1.2)
    if (!p || !seen(p)) return
    const k = 0.84 + roll(i + 50) * 0.32
    if (t.kind === 'palm' || t.kind === 'fan-palm') palms.push({ at: p, fan: t.kind === 'fan-palm', high: t.name?.includes('צייקס') ? 1.1 : (t.kind === 'palm' ? 7.5 : 10.5) * k, n: i, d: onLine(p, path).d })
    else {
      const sort = sortOf(t.name, t.kind)
      grown(p, sort, sort.r * k, i)
    }
  })
  real.crowns.forEach((c, i) => {
    const p = clear(to(c.at), 1.2)
    if (!p || !seen(p)) return
    const sort = guess(c.r, i + 900)
    grown(p, sort, Math.max(1.5, sort.r), i + 900)
  })
  plant(group, trees, palms, small)
  out.solid.push(...[...trees, ...palms].map((t) => t.at))
  out.crowns = trees

  yield
  // ---- what stands on the pavement
  const lensAt: THREE.Matrix4[] = []
  const lensOf: { j: number; group: number }[] = []
  const put = new Map<ModelName, THREE.Matrix4[]>()
  // small things are not set down where nobody comes near enough to see them
  const add = (kind: ModelName, m: THREE.Matrix4) => (kind.startsWith('lamp') || kind === 'wire' || onLine([m.elements[12], m.elements[14]], path).d < (small ? 60 : 110)) && (put.get(kind) ?? put.set(kind, []).get(kind)!).push(m)
  const shine: THREE.Matrix4[] = []
  const poles: { at: P2; turn: number }[] = []
  /** what a paper can be glued to: every pole near the walk, and how thick it is at that height */
  const bare1: Pole[] = []
  const iron: THREE.Matrix4[] = []
  const wood: THREE.Matrix4[] = []
  const made = (real.facts?.poles ?? []).map((o) => ({ at: to(o.at), made: o.made }))
  const known = real.facts
  const names: { text: string; at: THREE.Matrix4 }[] = []
  const halts: { at: P2; name: string; turn: number }[] = []
  const lampsAt: { at: P2; turn: number }[] = []
  const containers = (real.signs?.recycling ?? []).map((r) => ({ at: to(r.at), sort: r.sort }))
  for (const [i, t] of real.things.entries()) {
    const p = to(t.at)
    if (!seen(p)) continue
    if (t.kind === 'wall-lamp') {
      const h = blocks.at(p, 3)
      const w = h < 0 ? null : blocks.walls(h).filter((e) => e.long > 1).reduce<Wall | null>((b, e) => (!b || onLine(p, [e.a, e.b]).d < onLine(p, [b.a, b.b]).d ? e : b), null)
      if (!w) continue
      const o = onLine(p, [w.a, w.b]).at
      add('wall-lamp', placed(o[0], 3.5, o[1], Math.atan2(w.out[0], w.out[1])))
      continue
    }
    if (t.kind === 'signal') continue
    const s = settle(p, t.kind === 'stop' ? 1.15 : t.kind === 'scooter' || t.kind === 'bikes' || t.kind === 'moto' ? 0.95 : 0.55)
    if (!s) continue
    // the bicycles and the scooters are often at one point of the list: side by side then
    if (t.kind === 'bikes' || t.kind === 'scooter') {
      const side = [0, 3.4, -3.4, 6.8].map((k): P2 => [s.at[0] + Math.cos(s.turn) * k, s.at[1] - Math.sin(s.turn) * k]).find((q) => !wet(q) && !blocks.busy(q) && floor.at(q) !== LANE && onLine(q, path).d > 0.8 && !kept(q, 0.6) && !out.solid.some((o) => far(o, q) < 1.7))
      if (!side) continue
      s.at = side
      for (const f of [-1.2, 1.2]) out.solid.push([side[0] + Math.cos(s.turn) * f, side[1] - Math.sin(s.turn) * f])
    }
    const [x, z] = s.at
    out.solid.push(s.at)
    const set1 = (kind: ModelName, turn = s.turn) => add(kind, placed(x, 0, z, turn))
    if (t.kind === 'lamp') {
      shine.push(placed(x + Math.sin(s.turn) * 1.1, 0.05, z + Math.cos(s.turn) * 1.1))
      const st = nearestStreet(s.at, streets)
      lampsAt.push(s)
      // a plain pole of wood with a lamp on it, where the city says so
      if (made.some((o) => o.made === 'wood' && far(o.at, p) < 0.6)) {
        wood.push(placed(x, 0, z, s.turn))
        bare1.push({ ...s, r: 0.133 })
        continue
      }
      bare1.push({ ...s, r: 0.093 })
      if (!st || st.d > st.street.half + 7 || /^(שדרות|שד'|שדרת) /.test(st.street.name ?? '')) set1('lamp-garden')
      else set1(`lamp${st.street.half > 4.6 ? '-high' : ''}${(t.n ?? 1) > 1 ? '-2' : ''}` as ModelName)
    } else if (t.kind === 'wire') {
      if (made.some((o) => o.made === 'iron' && far(o.at, p) < 0.6)) iron.push(placed(x, 0, z, s.turn))
      else set1('wire')
      poles.push(s)
      bare1.push({ ...s, r: 0.133 })
    }
    else if (t.kind === 'stop') {
      // the shelter stands back from the kerb, its flag before it
      set1('stop')
      add('panes', placed(x, 0, z, s.turn))
      out.stops.push(s.at)
      out.halts.push(s)
      for (const f of [-3.3, -2, -1, 1, 2]) out.solid.push([x + Math.cos(s.turn) * f, z - Math.sin(s.turn) * f])
      if (t.name) {
        const m = placed(x, 0, z, s.turn).multiply(placed(-2.5, 0, 0.55))
        halts.push({ at: [m.elements[12], m.elements[14]], name: t.name, turn: s.turn })
      }
    } else if (t.kind === 'moto') {
      const n = Math.min(7, t.n ?? 2)
      const along: P2 = [Math.cos(s.turn), -Math.sin(s.turn)]
      for (let j = 0; j < n; j++) {
        const q: P2 = [x + along[0] * (j - (n - 1) / 2) * 0.95, z + along[1] * (j - (n - 1) / 2) * 0.95]
        if (roll(i * 9 + j) < 0.8 && onLine(q, path).d > 1.1 && !blocks.busy(q) && !wet(q) && !wet([q[0] + along[1], q[1] - along[0]]) && !wet([q[0] - along[1], q[1] + along[0]])) add(MOTOS[Math.floor(roll(i * 5 + j) * MOTOS.length)], placed(q[0], 0, q[1], s.turn + (roll(i + j) - 0.5) * 0.25 + (roll(i) > 0.5 ? Math.PI : 0)))
      }
    } else if (t.kind === 'cats') set1('cats'), out.cats.push(s.at)
    else if (t.kind === 'sculpture' || t.kind === 'monument') {
      if (onLine(s.at, path).d < 1.4) continue
      set1(t.kind)
      if (t.name) names.push({ text: t.name, at: placed(x, 0, z, s.turn).multiply(placed(0, t.kind === 'monument' ? 0.45 : 0.28, t.kind === 'monument' ? 0.14 : 0.51)) })
    } else if (t.kind === 'shelter' || t.kind === 'toilet') {
      if (onLine(s.at, path).d > 2.4) set1(t.kind)
    } else if (t.kind === 'recycling') {
      const sort = containers.filter((c) => far(c.at, p) < 6).sort((a, b) => far(a.at, p) - far(b.at, p))[0]?.sort
      set1(({ battery: 'electronics', glass: 'glass', carton: 'carton', paper: 'paper', packaging: 'packaging', electronics: 'electronics', textile: 'textile', waste: 'waste' } as const)[sort ?? 'packaging'])
    } else if (t.kind in MODELS) set1(t.kind as ModelName)
  }

  land.motos.forEach((m, i) => add(MOTOS[Math.floor(roll(i * 3.3) * MOTOS.length)], placed(m.at[0], -0.1, m.at[1], m.turn)))

  yield
  // ---- the electric company's wires, from each pole to its nearest neighbours
  // black and thick, with a dip in them, and from many a pole one more over to a house: they are in every picture of these streets
  const wires: THREE.BufferGeometry[] = []
  const hang = (p: number[], q: number[], dip: number, r: number) => {
    const at = (t: number) => new THREE.Vector3(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - Math.sin(Math.PI * t) * dip, p[2] + (q[2] - p[2]) * t)
    wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.17, 0.34, 0.5, 0.66, 0.83, 1].map(at)), 9, r, 4))
  }
  const done = new Set<string>()
  poles.forEach((a, i) => {
    if (onLine(a.at, path).d > 150) return
    poles.map((b, j) => ({ b, j, d: far(a.at, b.at) })).filter((o) => o.j !== i && o.d > 6 && o.d < 48).sort((o, q) => o.d - q.d).slice(0, 2).forEach(({ b, j, d }) => {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`
      if (done.has(key)) return
      done.add(key)
      const over = Math.cos(a.turn - b.turn) < 0 ? -1 : 1
      const end = (o: { at: P2; turn: number }, side: number, y: number) => [o.at[0] + Math.cos(o.turn) * side, y, o.at[1] - Math.sin(o.turn) * side]
      for (const side of [-0.65, -0.2, 0.2, 0.65]) hang(end(a, side, 8.2), end(b, side * over, 8.2), d * (0.02 + roll(i + side) * 0.008), 0.013)
      // the telephone and the television, tied together lower down
      hang(end(a, 0.12, 6.3), end(b, 0.12, 6.3), d * 0.034, 0.026)
    })
    if (roll(i + 0.3) < 0.3) return
    let best: { p: P2; d: number } | null = null
    for (let k = 0; k < 16; k++) for (let d = 3; d < 17; d += 0.5) {
      const p: P2 = [a.at[0] + Math.cos((k / 8) * Math.PI) * d, a.at[1] + Math.sin((k / 8) * Math.PI) * d]
      if (!blocks.busy(p)) continue
      if (!best || d < best.d) best = { p, d }
      break
    }
    if (best) for (const k of [0, 0.35]) hang([a.at[0], 8 - k, a.at[1]], [best.p[0], 6.4 - k, best.p[1]], best.d * 0.05, 0.015)
  })
  if (wires.length) {
    const o = new THREE.Mesh(mergeGeometries(wires), new THREE.MeshLambertMaterial({ color: '#1d1d1f' }))
    o.castShadow = true
    o.name = 'wires'
    group.add(o)
  }

  yield
  // ---- traffic lights: the city has one point a junction; the poles stand at the corners, before the crossing road
  law.junctions.forEach(({ at: p }, j) => {
    if (!seen(p)) return
    const arms = streets.map((s) => ({ s, o: onLine(p, s.line) })).filter((a) => a.o.d < 13).sort((a, b) => a.o.d - b.o.d)
    if (!arms.length) return
    const axis = arms[0].o.dir
    const other = arms.find((a) => Math.abs(a.o.dir[0] * axis[0] + a.o.dir[1] * axis[1]) < 0.6)
    for (const [me, cross] of [[arms[0], other], [other, arms[0]]] as const) {
      if (!me) continue
      for (const k of [1, -1]) {
        const d: P2 = [me.o.dir[0] * k, me.o.dir[1] * k]
        const back = (cross?.s.half ?? 4) + 1.2
        const at: P2 = [p[0] - d[0] * back - d[1] * (me.s.half + 0.5), p[1] - d[1] * back + d[0] * (me.s.half + 0.5)]
        if (blocks.busy(at) || onLine(at, path).d < 0.6 || wet(at) || sights.some((l) => onLine(at, l).d < 0.7) || kept(at, -0.8)) continue
        add('light', placed(at[0], 0, at[1], Math.atan2(-d[0], -d[1])))
        lensAt.push(placed(at[0], 0, at[1], Math.atan2(-d[0], -d[1])))
        lensOf.push({ j, group: law.group(j, me.o.dir) })
        if (me.s.half > 3.9) {
          const m = placed(at[0], 0, at[1], Math.atan2(-d[0], -d[1])).multiply(placed(0.42, 0, 0))
          const foot: P2 = [m.elements[12], m.elements[14]]
          if (!blocks.busy(foot) && !wet(foot) && onLine(foot, path).d > 0.6 && !trees.some((q) => far(q.at, [foot[0] + d[1] * 3.3, foot[1] - d[0] * 3.3]) < 2.4)) add('mast', m), lensAt.push(m.clone().multiply(placed(-3.3, MAST, 0))), lensOf.push({ j, group: law.group(j, me.o.dir) })
        }
      }
    }
  })
  // and the red and the green man, on both sides of every crossing that has a light
  const menAt: THREE.Matrix4[] = []
  const menOf: Crossing[] = []
  for (const c of land.crossings) {
    if (!c.lit || !seen(c.at)) continue
    for (const e of [0, 1]) {
      const [p, q] = [c.ends[e], c.ends[1 - e]]
      const n = far(p, q) || 1
      const out2: P2 = [(p[0] - q[0]) / n, (p[1] - q[1]) / n]
      const at = [1, -1].map((k): P2 => [p[0] + c.dir[0] * 1.95 * k + out2[0] * 0.15, p[1] + c.dir[1] * 1.95 * k + out2[1] * 0.15]).find((o) => !blocks.busy(o) && !wet(o) && onLine(o, path).d > 0.8)
      if (!at) continue
      const m = placed(at[0], 0, at[1], Math.atan2(-out2[0], -out2[1]))
      add('walk-light', m)
      menAt.push(m)
      menOf.push(c)
    }
  }

  yield
  // ---- the shops, on the wall that looks at the street, each with the kind of place it is
  const taken = new Map<string, [number, number][]>()
  const fronts: Front[] = []
  real.shops.forEach((s, n) => {
    const p = to(s.at)
    if (onLine(p, path).d > (small ? 70 : 125)) return
    const h = blocks.at(p, 7)
    if (h < 0) {
      // no house by it: a kiosk by itself, if it is of the kind that is sold from one and there is room
      const st = nearestStreet(p, streets)
      if (!['קיוסק', 'קפה ואוכל', 'מיצים', 'פיס', 'גלידה', 'מזנון', 'פרחים'].includes(s.says) || !st || blocks.at(p, 9) >= 0 || onLine(p, path).d < 4.2 || kept(p, 2.6) || sights.some((l) => onLine(p, l).d < 3.4)) return
      const turn = Math.atan2(st.at[0] - p[0], st.at[1] - p[1])
      if ([[-2, -1.4], [2, -1.4], [-2, 2], [2, 2]].some(([x, z]) => { const o = new THREE.Vector3(x, 0, z).applyMatrix4(placed(p[0], 0, p[1], turn)); return wet([o.x, o.z]) }) || trees.some((q) => far(q.at, p) < 2.6) || fronts.some((f) => f.alone && Math.hypot(f.m.elements[12] - p[0], f.m.elements[14] - p[1]) < 6)) return
      fronts.push({ m: placed(p[0], 0, p[1], turn), says: s.says, name: s.name, group: s.group, n, alone: true })
      return
    }
    const walls = blocks.walls(h).filter((w) => w.long > 3 && w.street < 16).sort((a, b) => onLine(p, [a.a, a.b]).d + a.street - onLine(p, [b.a, b.b]).d - b.street)
    for (const w of walls) {
      const key = `${h}:${w.a[0].toFixed(1)}:${w.a[1].toFixed(1)}`
      const held = taken.get(key) ?? taken.set(key, []).get(key)!
      const wide = Math.min(3.4, w.long)
      const along = Math.min(w.long - wide / 2, Math.max(wide / 2, far(w.a, onLine(p, [w.a, w.b]).at)))
      for (let k = 0; k < 9; k++) {
        const t = along + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * wide
        if (t < wide / 2 - 0.01 || t > w.long - wide / 2 + 0.01 || held.some(([a, b]) => t + wide / 2 > a + 0.05 && t - wide / 2 < b - 0.05)) continue
        const at: P2 = [w.a[0] + ((w.b[0] - w.a[0]) * t) / w.long, w.a[1] + ((w.b[1] - w.a[1]) * t) / w.long]
        if (kept(at, 1)) continue
        held.push([t - wide / 2, t + wide / 2])
        fronts.push({ m: placed(at[0], 0, at[1], Math.atan2(w.out[0], w.out[1]), wide / 3.4, 1, 1), says: s.says, name: s.name, group: s.group, n })
        return
      }
    }
  })
  /** a free place on the ground */
  const free = (p: P2, room: number) => onLine(p, path).d > 0.65 + room && !kept(p, room) && !sights.some((l) => onLine(p, l).d < 0.8 + room) && !wet(p) && !blocks.busy(p) && !out.solid.some((q) => far(p, q) < room + 0.35)
  if (fronts.length) out.solid.push(...shops(group, fronts, path, small, many, free).solid)

  yield
  // ---- the signs, and the numbers of the houses
  const told = plates(group, real, land, path, {
    small,
    // and never in the mouth of a crossing
    free: (p) => !land.crossings.some((c) => c.ends.some((e) => far(e, p) < 1.8)) && !wet(p) && !blocks.busy(p) && onLine(p, path).d > 0.55 && !kept(p, -0.4) && !sights.some((l) => onLine(p, l).d < 0.9) && !out.solid.some((q) => far(p, q) < 0.7),
    taken: (h, a) => taken.get(`${h}:${a[0].toFixed(1)}:${a[1].toFixed(1)}`) ?? [],
    solid: out.solid,
  })
  for (const h of halts) told.stopAt(h.at, h.name, h.turn)
  facts(told, real, plan, land, path, keep)
  told.finish()

  yield
  // ---- and the small things that nobody counts
  const beside = (p: P2, turn: number, x: number, z: number): P2 => [p[0] + Math.cos(turn) * x + Math.sin(turn) * z, p[1] - Math.sin(turn) * x + Math.cos(turn) * z]
  const lay = (kind: ModelName, p: P2, turn: number, room: number) => {
    if (floor.at(p) !== PAVED || !free(p, room)) return false
    add(kind, placed(p[0], 0, p[1], turn))
    out.solid.push(p)
    return true
  }
  const passing = small ? 45 : 95
  halts.forEach((h) => lay('litter', beside(h.at, h.turn, 6.6, -0.7), h.turn, 0.1))
  lampsAt.forEach(({ at, turn }, i) => {
    if (onLine(at, path).d > passing) return
    const r = roll(i * 1.7 + 3)
    if (r < 0.24) lay('litter', beside(at, turn, 0.62, -0.1), turn, 0.05)
    else if (r < 0.36) lay('bike', beside(at, turn, 0.34, -0.25), turn + Math.PI / 2 + 0.12, 0.05)
    // to sit on, where the pavement is broad enough to pass behind it
    if (roll(i + 0.5) < 0.42) {
      const p = beside(at, turn, 2.2, -0.35)
      if ([0.9, 1.7, 2.4].every((z) => floor.at(beside(p, turn, 0, -z)) === PAVED) && [-1, 1].every((x) => floor.at(beside(p, turn, x, 0)) === PAVED && free(beside(p, turn, x, 0), 0.05))) lay('bench', p, turn + (roll(i) > 0.4 ? Math.PI : 0), 0.3)
    }
  })
  for (const s of real.signs?.signs ?? []) if (s.kind === 'waste_basket' || s.kind === 'post_box') { const p = settle(to(s.at)); if (p) lay(s.kind === 'post_box' ? 'post' : 'litter', p.at, p.turn, 0) }
  // the iron posts at the mouths of the crossings, so that nobody parks there
  for (const c of land.crossings) for (const [e, k] of [[c.ends[0], -1], [c.ends[1], 1]] as const) if (onLine(e, path).d < passing)
    for (const side of [-1, 1]) for (const j of [0, 1, 2]) {
      const along = side * (2.35 + j * 1.35)
      const p: P2 = [e[0] + c.dir[0] * along - c.dir[1] * k * -0.22, e[1] + c.dir[1] * along + c.dir[0] * k * -0.22]
      const q: P2 = [p[0] - c.dir[1] * k * 0.35, p[1] + c.dir[0] * k * 0.35]
      const at = [p, q].find((o) => floor.at(o) === PAVED)
      if (at && !out.solid.some((o) => far(o, at) < 1)) lay('bollard', at, 0, -0.12)
    }
  // against the walls: the cupboards of the electric company, the bins of the house
  const seenHouse = new Set<number>()
  const cupboards: { at: P2; turn: number }[] = []
  const paper: THREE.Matrix4[] = []
  const [power, sorted] = [(known?.power ?? []).map(to), (known?.bins ?? []).map((b) => ({ ...b, at: to(b.at) }))]
  real.numbers.forEach((h, i) => {
    const p = to(h.at)
    if (onLine(p, path).d > passing) return
    const b = blocks.at(p, 6)
    if (b < 0 || seenHouse.has(b)) return
    seenHouse.add(b)
    const w = blocks.walls(b).filter((e) => e.long > 5 && e.street < 12).sort((a, c) => a.street - c.street)[0]
    if (!w || taken.get(`${b}:${w.a[0].toFixed(1)}:${w.a[1].toFixed(1)}`)?.length || (land.home && far(land.home.at, [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]) < w.long)) return
    const r = roll(i * 2.3 + 11)
    if (known) {
      // the city says which house has what
      const [volts, sort] = [power.some((q) => far(q, p) < 1.5), sorted.find((q) => far(q.at, p) < 1.5)]
      const along = (t: number, o: number): P2 => [w.a[0] + ((w.b[0] - w.a[0]) * t) / w.long + w.out[0] * o, w.a[1] + ((w.b[1] - w.a[1]) * t) / w.long + w.out[1] * o]
      const turn = Math.atan2(w.out[0], w.out[1])
      const fits = (q: P2, room: number) => !wet(q) && onLine(q, path).d > 1 && !kept(q, 0.4) && !blocks.busy(q) && !out.solid.some((o) => far(o, q) < room)
      const first = roll(i + 0.7) > 0.5
      // a house without a transformer room can still have a plain cupboard: those are drawn, as before
      if (volts || r < 0.26) {
        const q = [first ? w.long - 0.9 : 0.9, first ? w.long - 2 : 2].map((t) => along(t, 0.24)).find((o) => fits(o, 0.6))
        if (q) add('cabinet', placed(q[0], 0, q[1], turn)), cupboards.push({ at: q, turn }), out.solid.push(q)
      }
      const [q, b] = [1, 2.4].map((t) => along(first ? t : w.long - t, 0.5))
      if (sort?.packaging && fits(q, 0.7)) add('bins', placed(q[0], 0, q[1], turn)), out.solid.push(q)
      if (sort?.paper && w.long > 4 && fits(b, 0.7)) paper.push(placed(b[0], 0, b[1], turn + (roll(i) - 0.5) * 0.16)), out.solid.push(b)
      return
    }
    if (r > 0.62) return
    const end = roll(i + 0.7) > 0.5 ? 0.9 : w.long - 0.9
    const at: P2 = [w.a[0] + ((w.b[0] - w.a[0]) * end) / w.long + w.out[0] * (r < 0.26 ? 0.24 : 0.5), w.a[1] + ((w.b[1] - w.a[1]) * end) / w.long + w.out[1] * (r < 0.26 ? 0.24 : 0.5)]
    if (wet(at) || onLine(at, path).d < 1 || kept(at, 0.4) || blocks.busy(at)) return
    add(r < 0.26 ? 'cabinet' : 'bins', placed(at[0], 0, at[1], Math.atan2(w.out[0], w.out[1])))
  })

  for (const b of known?.bottles ?? []) { const s = settle(to(b), 0.9); if (s) add('packaging', placed(s.at[0], 0, s.at[1], s.turn)) }
  many(paperBin(), paper, undefined, 'paper bins')
  many(ironPole(), iron, undefined, 'iron poles')
  many(woodLamp(), wood, undefined, 'wooden lamps')
  papers(group, bare1, cupboards, path)
  if (known) litterfall(set, land, trees, path, known.kerbs.map((l) => even(l.line.map(to), 1)), small)

  // the bins are never alone: bags beside every second, and a bowl for the cats where somebody thinks of them
  for (const [i, m] of [...(put.get('bins') ?? [])].entries()) {
    const side = roll(i + 0.31) > 0.5 ? 1 : -1
    const by = (x: number, z: number) => m.clone().multiply(placed(x, 0, z, (roll(i + 0.6) - 0.5) * 0.9))
    const open = (q: THREE.Matrix4) => free([q.elements[12], q.elements[14]], 0.15)
    if (i % 2 === 0) { const q = [by(side * 1.05, 0), by(-side * 1.05, 0)].find(open); if (q) add('bags', q) }
    const q = [by(-0.35, 0.75), by(0.4, 0.8)].find(open)
    if (i % 3 !== 2 && q) add('bowls', q)
  }
  // the numbers of the scooters, and the names on those that bring food
  const motos = [...put].filter(([k]) => k.startsWith('moto')).flatMap(([k, l]) => l.map((m) => ({ k, m })))
  for (let n = 0; n < 8; n++) set.many(plate(n), printed(), motos.filter((_, i) => i % 8 === n).map((o) => o.m), { shadow: false })
  set.many(mergeGeometries([...onBox('bis'), ...onCoat()]), printed(), put.get('moto-bis') ?? [], { shadow: false })
  set.many(mergeGeometries(onBox('wolt')), printed(), put.get('moto-wolt') ?? [], { shadow: false })

  const panes = put.get('panes')
  put.delete('panes')
  for (const [kind, list] of put) {
    yield
    many(MODELS[kind](), list, undefined, kind)
  }
  if (panes) set.many(MODELS.panes(), new THREE.MeshStandardMaterial({ color: '#DCE8E6', transparent: true, opacity: 0.24, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }), panes, { shadow: false })

  if (names.length) {
    const all = [...new Set(names.map((n) => n.text))]
    group.add(signs(lettering(all, { size: 40, wide: 384, high: 90, back: '#3B3F42', ink: '#F4F1E8' }), names.map((n) => ({ i: all.indexOf(n.text), at: n.at })), 0.62, 0.17))
  }

  yield
  // ---- fences and walls, where OpenStreetMap has them
  const [stone, post]: THREE.Matrix4[][] = [[], []]
  for (const b of real.barriers) {
    const line = even(b.line.map(to), 2)
    line.forEach((p, i) => {
      if (!i || !seen(p)) return
      const q = line[i - 1]
      const m: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      if (onLine(m, path).d < 1.3 || sights.some((l) => onLine(m, l).d < 1.4) || kept(m, 0.8) || wet(m) || (land.school && onLine(m, [...land.school.ring, land.school.ring[0]]).d < 4)) return
      ;(b.wall ? stone : post).push(placed(m[0], 0, m[1], Math.atan2(-(p[1] - q[1]), p[0] - q[0]), far(p, q), 1, 1))
    })
  }
  set.many(new THREE.BoxGeometry(1, 0.95, 0.2).translate(0, 0.475, 0), new THREE.MeshLambertMaterial({ color: '#CFC6B4' }), stone)
  const rails = new THREE.BufferGeometry()
  const bar = (x: number, w: number, y: number, h: number) => [[x, y], [x + w, y], [x + w, y + h], [x, y], [x + w, y + h], [x, y + h]].flatMap(([a, b]) => [a, b, 0])
  rails.setAttribute('position', new THREE.Float32BufferAttribute([...bar(-0.5, 1, 0.12, 0.05), ...bar(-0.5, 1, 1.35, 0.05), ...Array.from({ length: 13 }, (_, i) => bar(-0.5 + i / 13, 0.012, 0, 1.45)).flat()], 3))
  rails.computeVertexNormals()
  set.many(rails, new THREE.MeshLambertMaterial({ color: '#6B7672', side: THREE.DoubleSide }), post)

  if (lensAt.length) {
    const ball = new THREE.CircleGeometry(0.118, 22)
    const lens = (y: number) => {
      const m = new THREE.InstancedMesh(ball.clone().translate(0, y, 0.198), new THREE.MeshBasicMaterial(), lensAt.length)
      lensAt.forEach((at, i) => (m.setMatrixAt(i, at), m.setColorAt(i, new THREE.Color('#5f5a55'))))
      m.frustumCulled = false
      group.add(m)
      return m
    }
    out.lenses = { red: lens(3.2), amber: lens(2.91), green: lens(2.62), of: lensOf }
  }
  if (menAt.length) {
    const lamp = (walking: boolean, y: number) => {
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.29, 0.29).translate(0, y, 0.199), new THREE.MeshBasicMaterial({ map: man(walking), transparent: true }), menAt.length)
      menAt.forEach((at, i) => (m.setMatrixAt(i, at), m.setColorAt(i, new THREE.Color('#5f5a55'))))
      m.frustumCulled = false
      group.add(m)
      return m
    }
    out.men = { red: lamp(false, LAMPS[0]), green: lamp(true, LAMPS[1]), of: menOf }
  }
  // what the lamps throw on the pavement when it is dark
  if (shine.length) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d', FLAT)!
    const soft1 = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [at, k] of [[0, 1], [0.25, 0.62], [0.6, 0.16], [1, 0]]) soft1.addColorStop(at, `rgb(${255 * k},${255 * k},${255 * k})`)
    g.fillStyle = soft1
    g.fillRect(0, 0, 128, 128)
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(15, 15, 24, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: '#FFB765', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40, fog: false, opacity: 0 }), shine.length)
    // light lies on the road as it does on the pavement: it goes down where the ground does
    m.material.userData.sinks = true
    shine.forEach((x, i) => m.setMatrixAt(i, x))
    m.frustumCulled = false
    m.renderOrder = -1
    group.add(m)
    out.pools = m
  }
  return out
}
