// The street as it is: every lamp, stop, hydrant, tree, shop and house number where the city has it. What falls on the road
// or in a wall (the points are good to a metre or two) is moved to the nearest pavement; nothing is added.
import * as THREE from 'three'
import type { P2, Plan, Street } from '../find/api'
import type { Keep, Land } from './city'
import { HOUSE, ROAD, ZEBRA, even, far, nearestStreet, onLine, type Wall } from './ground'
import { C } from './kit'
import type { Crossing, Lights } from './traffic'
import { MODELS, palmHead, type ModelName } from './models'
import { Setter, crownOf, lettering, lines, placed, roll, signs } from './stagehand'

/** what the moving part of the street needs to know */
export type Dressed = { stops: P2[]; cats: P2[]; lenses: { red: THREE.InstancedMesh; amber: THREE.InstancedMesh; green: THREE.InstancedMesh; of: { j: number; group: number }[] } | null; men: { red: THREE.InstancedMesh; green: THREE.InstancedMesh; of: Crossing[] } | null; solid: P2[] }

/** the little man of the light, standing or walking, white on nothing: the light gives him his colour */
function man(walking: boolean) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.strokeStyle = g.fillStyle = '#fff'
  g.lineCap = g.lineJoin = 'round'
  g.beginPath()
  g.arc(64, 22, 12, 0, 7)
  g.fill()
  const line = (w: number, ...p: number[]) => {
    g.lineWidth = w
    g.beginPath()
    for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1])
    g.stroke()
  }
  line(22, 64, 48, 64, 74)
  if (walking) line(12, 62, 76, 46, 98, 32, 114), line(12, 66, 76, 82, 94, 88, 116), line(9, 60, 46, 40, 58, 34, 74), line(9, 68, 46, 86, 60, 98, 56)
  else line(12, 58, 76, 57, 116), line(12, 71, 76, 72, 116), line(9, 52, 46, 46, 78), line(9, 76, 46, 82, 78)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function dress(group: THREE.Group, plan: Plan, real: Street, land: Land, path: P2[], sights: P2[][], keep: Keep, small: boolean, law: Lights): Dressed {
  const set = new Setter(group, path)
  const { to, streets, blocks, floor } = land
  const kept = (p: P2, room: number) => keep.some((k) => far(k.at, p) < k.r + room)
  const wet = (p: P2) => floor.at(p) === ROAD || floor.at(p) === ZEBRA
  const out: Dressed = { stops: [], cats: [], lenses: null, men: null, solid: [] }
  const reach = small ? 170 : 420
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
    const w = onLine(at, path)
    if (w.d < 0.8) {
      const side = Math.sign(-w.dir[1] * (at[0] - w.at[0]) + w.dir[0] * (at[1] - w.at[1])) || 1
      at = [w.at[0] - w.dir[1] * side * 0.85, w.at[1] + w.dir[0] * side * 0.85]
    }
    if (blocks.busy(at) || wet(at) || kept(at, 0.6) || sights.some((l) => onLine(at, l).d < 1)) return null
    const near = nearestStreet(at, streets)
    return { at, turn: near && near.d < 30 ? Math.atan2(near.at[0] - at[0], near.at[1] - at[1]) : roll(at[0]) * 6 }
  }

  // ---- trees: the ones of the city's list by their kind, and the crowns seen from the air
  const [trunks, thin, crowns, soft, cones, fans, palms]: THREE.Matrix4[][] = [[], [], [], [], [], [], []]
  const [crownC, softC]: THREE.Color[][] = [[], []]
  const GREENS: Record<string, string[]> = { round: ['#9DBC66', '#ABC670', '#8FB05E', '#B6CB7C'], ficus: ['#7A9F58', '#86AA62', '#6F9550'], olive: ['#97A385', '#A3AD8F'], pine: ['#7F9F63', '#8BAA6C'], jacaranda: ['#A896DC', '#B9A9E6', '#9DBC66'], flame: ['#9DBC66', '#E08A5C', '#ABC670'] }
  const tint = (kind: string, n: number) => new THREE.Color((GREENS[kind] ?? GREENS.round)[Math.floor(roll(n) * (GREENS[kind] ?? GREENS.round).length)])
  const leafy = (p: P2, r: number, high: number, kind: string, n: number) => {
    const close = onLine(p, path).d < (small ? 28 : 60)
    trunks.push(placed(p[0], 0, p[1], n, 0.7 + r * 0.13, high, 0.7 + r * 0.13))
    const bits = close ? (r > 3 ? 6 : 5) : r > 3 ? 2 : 1
    for (let j = 0; j < bits; j++) {
      const a = roll(n * 3 + j) * 6.3
      const [d, size] = bits === 1 ? [0, r] : j ? [r * 0.55, r * (0.5 + roll(n + j) * 0.14)] : [0, r * 0.7]
      const m = placed(p[0] + Math.cos(a + j * 1.7) * d, high + r * 0.34 + (j ? (roll(n + j * 5) - 0.35) * r * 0.5 : r * 0.25), p[1] + Math.sin(a + j * 1.7) * d, a, size, size * 0.8, size)
      ;(close ? crowns : soft).push(m)
      ;(close ? crownC : softC).push(tint(kind, n + (j % 2) * 0.37))
    }
  }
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
  const listed = (real.missing.includes('city:628') ? null : real.trees) ?? plan.base.trees.map((at) => ({ at, kind: 'round' as const, name: null }))
  listed.forEach((t, i) => {
    const p = clear(to(t.at), 1.2)
    if (!p || !seen(p)) return
    const k = 0.82 + roll(i + 50) * 0.5
    if (t.kind === 'palm' || t.kind === 'fan-palm') {
      const high = (t.kind === 'palm' ? 7 : 9.5) * k
      thin.push(placed(p[0], 0, p[1], i, 1, high, 1))
      ;(t.kind === 'palm' ? palms : fans).push(placed(p[0], high, p[1], i, 0.85 + k * 0.25))
    } else if (t.kind === 'cypress') cones.push(placed(p[0], 0.4, p[1], i, 1.05 * k, 8.5 * k, 1.05 * k))
    else leafy(p, (t.kind === 'ficus' ? 3.7 : t.kind === 'olive' ? 1.9 : 2.7) * k, (t.kind === 'olive' ? 2.1 : t.kind === 'pine' ? 5 : 3.3) * k, t.kind, i)
  })
  real.crowns.forEach((c, i) => {
    const p = clear(to(c.at), 1.2)
    if (p && seen(p)) leafy(p, Math.max(1.5, c.r * 0.94), 2 + c.r * 0.42, 'round', i + 900)
  })
  const bark = () => new THREE.MeshLambertMaterial({ color: '#8B7B68' })
  set.many(new THREE.CylinderGeometry(0.12, 0.19, 1, 8).translate(0, 0.5, 0), bark(), trunks)
  set.many(new THREE.CylinderGeometry(0.13, 0.2, 1, 9).translate(0, 0.5, 0), new THREE.MeshLambertMaterial({ color: '#A3937B' }), thin)
  set.leaves(crownOf(small ? 46 : 74, 0.86), crowns, crownC, true)
  set.leaves(crownOf(small ? 14 : 24, 1.25), soft, softC)
  set.leaves(crownOf(60, 0.7).translate(0, 1, 0).scale(1, 0.5, 1), cones, cones.map(() => new THREE.Color('#4F6B40')))
  const palm = () => new THREE.MeshLambertMaterial({ color: '#7F9A57', side: THREE.DoubleSide, flatShading: true })
  set.many(palmHead(false), palm(), palms, { sways: true })
  set.many(palmHead(true), palm(), fans, { sways: true })
  out.solid.push(...[...trunks, ...thin].map((m): P2 => [m.elements[12], m.elements[14]]))

  // ---- what stands on the pavement
  const lensAt: THREE.Matrix4[] = []
  const lensOf: { j: number; group: number }[] = []
  const put = new Map<ModelName, THREE.Matrix4[]>()
  const add = (kind: ModelName, m: THREE.Matrix4) => (put.get(kind) ?? put.set(kind, []).get(kind)!).push(m)
  const poles: { at: P2; turn: number }[] = []
  const names: { text: string; at: THREE.Matrix4 }[] = []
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
    const [x, z] = s.at
    out.solid.push(s.at)
    const set1 = (kind: ModelName, turn = s.turn) => add(kind, placed(x, 0, z, turn))
    if (t.kind === 'lamp') {
      const st = nearestStreet(s.at, streets)
      if (!st || st.d > st.street.half + 7) set1('lamp-garden')
      else set1(`lamp${st.street.half > 4.6 ? '-high' : ''}${(t.n ?? 1) > 1 ? '-2' : ''}` as ModelName)
    } else if (t.kind === 'wire') set1('wire'), poles.push(s)
    else if (t.kind === 'stop') {
      set1('stop')
      out.stops.push(s.at)
      if (t.name) {
        const m = placed(x, 0, z, s.turn)
        for (const f of [1, -1]) names.push({ text: t.name, at: m.clone().multiply(placed(-2.35 + f * 0.03, 2.56, 0.35, (f * Math.PI) / 2)) })
      }
    } else if (t.kind === 'moto') {
      const n = Math.min(7, t.n ?? 2)
      const along: P2 = [Math.cos(s.turn), -Math.sin(s.turn)]
      for (let j = 0; j < n; j++) {
        const q: P2 = [x + along[0] * (j - (n - 1) / 2) * 0.95, z + along[1] * (j - (n - 1) / 2) * 0.95]
        if (roll(i * 9 + j) < 0.8 && onLine(q, path).d > 1.1 && !blocks.busy(q) && !wet(q) && !wet([q[0] + along[1], q[1] - along[0]]) && !wet([q[0] - along[1], q[1] + along[0]])) add('moto', placed(q[0], 0, q[1], s.turn + (roll(i + j) - 0.5) * 0.25 + (roll(i) > 0.5 ? Math.PI : 0)))
      }
    } else if (t.kind === 'cats') set1('cats'), out.cats.push(s.at)
    else if (t.kind === 'sculpture' || t.kind === 'monument') {
      if (onLine(s.at, path).d < 1.4) continue
      set1(t.kind)
      if (t.name) names.push({ text: t.name, at: placed(x, 0, z, s.turn).multiply(placed(0, t.kind === 'monument' ? 0.45 : 0.28, t.kind === 'monument' ? 0.14 : 0.51)) })
    } else if (t.kind === 'shelter' || t.kind === 'toilet') {
      if (onLine(s.at, path).d > 2.4) set1(t.kind)
    } else if (t.kind in MODELS) set1(t.kind as ModelName)
  }
  for (const [kind, list] of put) set.model(MODELS[kind](), list, { reach: kind === 'bikes' ? 25 : small ? 25 : 45 })

  // ---- the electric company's wires, from each pole to its nearest neighbours
  const wires: number[] = []
  const done = new Set<string>()
  poles.forEach((a, i) => {
    poles.map((b, j) => ({ b, j, d: far(a.at, b.at) })).filter((o) => o.j !== i && o.d > 6 && o.d < 48).sort((o, q) => o.d - q.d).slice(0, 2).forEach(({ b, j, d }) => {
      const key = i < j ? `${i}-${j}` : `${j}-${i}`
      if (done.has(key)) return
      done.add(key)
      for (const side of [-0.65, 0, 0.65]) {
        const [p, q] = [a, b].map((o, n) => [o.at[0] + Math.cos(o.turn) * side * (n && Math.cos(a.turn - b.turn) < 0 ? -1 : 1), o.at[1] - Math.sin(o.turn) * side * (n && Math.cos(a.turn - b.turn) < 0 ? -1 : 1)])
        const at = (t: number) => [p[0] + (q[0] - p[0]) * t, 8.2 - Math.sin(Math.PI * t) * d * 0.022, p[1] + (q[1] - p[1]) * t]
        for (let k = 0; k < 8; k++) wires.push(...at(k / 8), ...at((k + 1) / 8))
      }
    })
  })
  if (wires.length) group.add(lines(wires, 0.55, '#857F77'))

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

  // ---- the shops, on the wall that looks at the street, each with the kind of place it is
  const taken = new Map<string, [number, number][]>()
  const fronts: { m: THREE.Matrix4; says: string; group: string; n: number }[] = []
  real.shops.forEach((s, n) => {
    const p = to(s.at)
    if (!seen(p)) return
    const h = blocks.at(p, 7)
    if (h < 0) return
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
        fronts.push({ m: placed(at[0], 0, at[1], Math.atan2(w.out[0], w.out[1]), wide / 3.4, 1, 1), says: s.says, group: s.group, n })
        return
      }
    }
  })
  if (fronts.length) {
    set.model(MODELS.front(), fronts.map((f) => f.m), { reach: small ? 35 : 80 })
    // the awning, in the colour of its trade
    const cloth = new THREE.BufferGeometry()
    const [z0, y0, z1, y1] = [0.08, 2.52, 1.15, 2.2]
    const v: number[] = []
    const q = (a: number[], b: number[], c: number[], d: number[]) => v.push(...a, ...b, ...c, ...a, ...c, ...d)
    q([-1.65, y0, z0], [-1.65, y1, z1], [1.65, y1, z1], [1.65, y0, z0])
    for (let i = 0; i < 9; i++) q([-1.65 + (i * 3.3) / 9, y1, z1], [-1.65 + ((i + 0.12) * 3.3) / 9, y1 - 0.2, z1], [-1.65 + ((i + 0.88) * 3.3) / 9, y1 - 0.2, z1], [-1.65 + ((i + 1) * 3.3) / 9, y1, z1])
    cloth.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    cloth.computeVertexNormals()
    const TRADE: Record<string, string[]> = { food: ['#E0858B', '#E8B27C', '#D9706F'], grocery: ['#9DBD9B', '#BFDCC6', '#F7DB6E'], shop: ['#A9B5C6', '#EDC4A2', '#C9BDE2', '#F7DB6E'], care: ['#EDA9AD', '#C4D3DA'], service: ['#8C99AB'] }
    set.many(cloth, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), fronts.map((f) => f.m), { colours: fronts.map((f) => new THREE.Color(TRADE[f.group][f.n % TRADE[f.group].length])) })
    const words = [...new Set(fronts.map((f) => f.says))]
    group.add(signs(lettering(words, { size: 50, weight: 600 }), fronts.map((f) => ({ i: words.indexOf(f.says), at: f.m.clone().multiply(placed(0, 2.8, 0.108)) })), 2.45, 0.46))
    const on = (test: (f: (typeof fronts)[number]) => boolean, z: number) => fronts.filter(test).map((f) => f.m).filter((m) => {
      const o = new THREE.Vector3(0, 0, z).applyMatrix4(m)
      const c: P2 = [o.x, o.z]
      return onLine(c, path).d > 1.05 && !kept(c, 0.4) && !sights.some((l) => onLine(c, l).d < 1.2) && !wet(c) && !blocks.busy(c)
    })
    set.model(MODELS.crates(), on((f) => f.says === 'ירקות ופירות', 0.5), { reach: 30 })
    set.model(MODELS.flowers(), on((f) => f.says === 'פרחים', 0.6), { reach: 0 })
    const tables = on((f) => f.says === 'קפה ואוכל' || f.says === 'גלידה', 1.7).flatMap((m) => [-0.95, 0.95].map((x) => m.clone().multiply(placed(x, 0, 1.75, x))))
    set.model(MODELS.cafe(), tables, { reach: 25 })
    out.solid.push(...tables.map((m): P2 => [m.elements[12], m.elements[14]]), ...fronts.flatMap(({ m }) => [-1.3, 0, 1.3].map((x): P2 => { const o = new THREE.Vector3(x, 0, 0.7).applyMatrix4(m); return [o.x, o.z] })))
  }

  // ---- the numbers of the houses
  const plates: { n: number; at: THREE.Matrix4 }[] = []
  for (const h of real.numbers) {
    const p = to(h.at)
    if (onLine(p, path).d > (small ? 40 : 75)) continue
    const i = blocks.at(p, 6)
    if (i < 0) continue
    const w = blocks.walls(i).filter((e) => e.long > 1.6 && e.street < 16).sort((a, b) => onLine(p, [a.a, a.b]).d + a.street - onLine(p, [b.a, b.b]).d - b.street)[0]
    if (!w) continue
    const t = Math.min(w.long - 0.4, Math.max(0.4, far(w.a, onLine(p, [w.a, w.b]).at)))
    const at: P2 = [w.a[0] + ((w.b[0] - w.a[0]) * t) / w.long + w.out[0] * 0.13, w.a[1] + ((w.b[1] - w.a[1]) * t) / w.long + w.out[1] * 0.13]
    if (!plates.some((q) => Math.hypot(q.at.elements[12] - at[0], q.at.elements[14] - at[1]) < 0.7)) plates.push({ n: h.n, at: placed(at[0], 3.3, at[1], Math.atan2(w.out[0], w.out[1])) })
  }
  if (plates.length) {
    const all = [...new Set(plates.map((p) => String(p.n)))]
    group.add(signs(lettering(all, { size: 60, wide: 128, high: 84, back: '#6F7F98', ink: '#FFFFFF', weight: 600 }), plates.map((p) => ({ i: all.indexOf(String(p.n)), at: p.at })), 0.5, 0.33))
  }
  if (names.length) {
    const all = [...new Set(names.map((n) => n.text))]
    group.add(signs(lettering(all, { size: 40, wide: 384, high: 90, back: '#F7DB6E' }), names.map((n) => ({ i: all.indexOf(n.text), at: n.at })), 0.62, 0.17))
  }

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
  set.many(new THREE.BoxGeometry(1, 0.95, 0.2).translate(0, 0.475, 0), new THREE.MeshLambertMaterial({ color: C.stone }), stone)
  const rails = new THREE.BufferGeometry()
  const bar = (x: number, w: number, y: number, h: number) => [[x, y], [x + w, y], [x + w, y + h], [x, y], [x + w, y + h], [x, y + h]].flatMap(([a, b]) => [a, b, 0])
  rails.setAttribute('position', new THREE.Float32BufferAttribute([...bar(-0.5, 1, 0.12, 0.05), ...bar(-0.5, 1, 1.35, 0.05), ...Array.from({ length: 13 }, (_, i) => bar(-0.5 + i / 13, 0.012, 0, 1.45)).flat()], 3))
  rails.computeVertexNormals()
  set.many(rails, new THREE.MeshLambertMaterial({ color: '#6B7672', side: THREE.DoubleSide }), post)

  if (lensAt.length) {
    const ball = new THREE.CircleGeometry(0.1, 18)
    const lens = (y: number) => {
      const m = new THREE.InstancedMesh(ball.clone().translate(0, y, 0.2), new THREE.MeshBasicMaterial(), lensAt.length)
      lensAt.forEach((at, i) => (m.setMatrixAt(i, at), m.setColorAt(i, new THREE.Color('#5f5a55'))))
      m.frustumCulled = false
      group.add(m)
      return m
    }
    out.lenses = { red: lens(3.2), amber: lens(2.91), green: lens(2.62), of: lensOf }
  }
  if (menAt.length) {
    const lamp = (walking: boolean, y: number) => {
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.29, 0.29).translate(0, y, 0.17), new THREE.MeshBasicMaterial({ map: man(walking), transparent: true }), menAt.length)
      menAt.forEach((at, i) => (m.setMatrixAt(i, at), m.setColorAt(i, new THREE.Color('#5f5a55'))))
      m.frustumCulled = false
      group.add(m)
      return m
    }
    out.men = { red: lamp(false, 2.74), green: lamp(true, 2.4), of: menOf }
  }
  return out
}
