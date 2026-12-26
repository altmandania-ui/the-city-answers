// The houses of the city, as they stand: their real outlines, heights and floors, and for each the kind of Tel Aviv house it is, by
// what the city knows of it (server/app/houses.py: the year, the open columns, the preserving, the strengthening). What nobody
// wrote down (which balcony was closed, who hung out washing) is chance by the house's own number, the same on every visit.
import * as THREE from 'three'
import type { HouseFact as Fact, P2, Plan, Street as Real } from '../find/api'
import type { Land } from './city'
import { HOUSE, ROAD, far, inside, onLine } from './ground'
import { keepFor } from './cars'
import type { Home } from './home'
import { C } from './kit'
import { GAP, type Front } from './lobby'
import { MODELS, thingSkin } from './models'
import { Sheet, facade } from './schoolwalls'
import { type Setter, depthOf, placed, rising, roll } from './stagehand'
import { CELL, FINISH, Faces, HOLE, LACE, M, laceSkin, lacePart, part, wallSkin, type Style } from './walls'

type P3 = [number, number, number]
const FLOOR = 3.1
const BASE = 3.2 // the ground floor
const LIP = 0.9 // the wall around a roof
export type Kind = 'bauhaus' | 'block' | 'deep' | 'late' | 'new' | 'tower' | 'low' | 'shed' | 'public'

const hues = (...all: string[]) => all.map((c) => new THREE.Color(c))
const PAINT: Record<Kind, THREE.Color[]> = {
  bauhaus: hues('#EAE4D6', '#E2D5BC', '#EFEAE0', '#D3CDC0', '#E6D2A6', '#DCC6A6', '#E0BFAB', '#CDCBC2', '#E9DFC9', '#E0CC96'),
  block: hues('#DDD5C6', '#C9C2B4', '#E6E2D8', '#BDB6AA', '#DCC8A4', '#CFCCC4', '#D9BA9C', '#BDC1B2', '#D9C0B2', '#D3C59C', '#ECE9E1', '#B7AFA3'),
  deep: hues('#CDBC9A', '#C0AC88', '#D3C8B0', '#B8AA92', '#C8C0B0', '#B3AA9A', '#D0C3A8', '#DCD4C4'),
  late: hues('#E6CBA2', '#E0B896', '#E2CFAE', '#DBB680', '#E3D6BE'),
  new: hues('#F0EEE8', '#E9E6DF', '#DFDCD4', '#F2F0EB'),
  tower: hues('#E3E1DB', '#D6D3CB', '#ECEAE4'),
  low: hues('#EADFC8', '#E3C89D', '#DFB7A0', '#E6D28E', '#BFD0C2', '#B4C8D0', '#EEE7D9', '#D7AE8C', '#D2C5AE', '#E9DCC6', '#F0EADD'),
  shed: hues('#C9C3B6', '#B9B4A8', '#D6CFBF', '#BFC4BE'),
  public: hues('#DDD4C3', '#E8E2D5', '#D2CBBE', '#D8C7A8'),
}
const APRON = hues('#8E5E43', '#77775F', '#AE8150', '#80483A', '#5C6A70', '#E9E3D5', '#9A8B70', '#6E7F6B') // parapets of the seventies
const TRIS = hues('#F1EEE6', '#E6E0D2', '#D8D2C4', '#C9C5BB', '#B9A88C', '#EDEBE5', '#A9B0AC') // rolling shutters, as they were ordered over the years
const CLOTH = hues('#D9D2BF', '#7FA07C', '#C98A55', '#6F8FA8', '#B9554A', '#E3DCCB', '#8C8F86')
const POT = hues('#A65A38', '#E6E0D2', '#7C8B8C', '#5F6F52')
const BIKE = hues('#3F6F8C', '#A03A34', '#2F3237', '#D9A441', '#5E8C6A')
const LEAF = hues('#5E7F78', '#4F7193', '#6F5A43', '#7D9A74', '#8C3F35') // old shutters and doors
const SOFFIT = new THREE.Color('#E6EAF0') // the light from the ground is yellow enough
const GLAZE = new THREE.Color('#A9BCC0')
const [WHITE, GREY, CONCRETE, STEEL, INK, PIPE, LAMP] = hues('#F3F0E8', '#8D8B86', '#BDB6A8', '#D7D6D1', '#2B2C2C', '#9DA09D', C.glow)

/** the smallest box around a house, turned as the house is */
function boxOf(ring: P2[], area: number) {
  let best = { size: Infinity, e: [1, 0] as P2, o: [0, 1] as P2, a0: 0, a1: 0, b0: 0, b1: 0 }
  ring.forEach((p, j) => {
    const q = ring[(j + 1) % ring.length]
    const n = far(p, q)
    if (n < 1) return
    const e: P2 = [(q[0] - p[0]) / n, (q[1] - p[1]) / n]
    const o: P2 = [-e[1], e[0]]
    const [a, b] = [ring.map((r) => r[0] * e[0] + r[1] * e[1]), ring.map((r) => r[0] * o[0] + r[1] * o[1])]
    const [a0, a1, b0, b1] = [Math.min(...a), Math.max(...a), Math.min(...b), Math.max(...b)]
    const size = (a1 - a0) * (b1 - b0)
    if (size < best.size) best = { size, e, o, a0, a1, b0, b1 }
  })
  const at = (u: number, v: number): P2 => [best.e[0] * u + best.o[0] * v, best.e[1] * u + best.o[1] * v]
  return { ...best, fill: area / best.size, at }
}
/** the part of a house behind a line */
function behind(ring: P2[], at: P2, into: P2): P2[] {
  const d = (p: P2) => (p[0] - at[0]) * into[0] + (p[1] - at[1]) * into[1]
  return ring.flatMap((p, j) => {
    const q = ring[(j + 1) % ring.length]
    const [a, b] = [d(p), d(q)]
    const cut: P2[] = a > 0 !== b > 0 ? [[p[0] + ((q[0] - p[0]) * a) / (a - b), p[1] + ((q[1] - p[1]) * a) / (a - b)]] : []
    return a > 0 ? [p, ...cut] : cut
  })
}

/** one wall, looked at from outside: x to the right along it, y up, z out of it */
type Side = { l: P2; e: P2; o: P2; n: number; street: number; front: boolean; back: boolean; close: boolean; /** it is seen from somewhere on the way, near or far */ seen?: boolean; at: (x: number, y: number, z?: number) => P3 }

const TANK = new THREE.Color('#4A4C4E')
const CABLE = new THREE.Color('#5B5750')
export function* housesOf(plan: Plan, land: Land, real: Real, path: P2[], set: Setter, group: THREE.Group, heights: Map<number, number>): Generator<void, void> {
  const { to, houses, blocks } = land
  const small = matchMedia('(max-width: 760px)').matches
  const [NEAR, MID] = small ? [16, 60] : [34, 95]
  const facts = new Map<number, Fact>()
  for (const f of real.houses?.houses ?? []) {
    const i = blocks.at(to(f.at))
    if (i >= 0) facts.set(i, f)
  }
  const tallOf = new Map<number, number>()
  for (const h of real.heights) {
    const i = blocks.at(to(h.at))
    if (i >= 0) tallOf.set(i, h.metres)
  }
  const marks = (points: P2[], reach: number) => {
    const by = new Map<number, P2[]>()
    for (const p of points) {
      const i = blocks.at(p, reach)
      if (i >= 0) by.set(i, [...(by.get(i) ?? []), p])
    }
    return by
  }
  const shops = marks(real.shops.map((s) => to(s.at)), 7)
  const numbers = marks(real.numbers.map((n) => to(n.at)), 6)
  const home = land.home
  const athome = (p: P3, r = 3) => !!home && Math.hypot(p[0] - home.at[0], p[2] - home.at[1]) < r

  const walls = new Faces()
  const lace = new Faces()
  const panes = new Faces()
  const own = { walls: new Sheet(), roofs: new Sheet() }
  const boilers: THREE.Matrix4[] = []
  /** the lamp over the door the walk begins at; far below when there is none */
  const porch = new THREE.Vector3(0, -999, 0)
  const cars: THREE.Matrix4[] = []
  const bikes: THREE.Matrix4[] = []
  /** which colours the houses around already have */
  const wears: { at: P2; kind: Kind; tint: THREE.Color; apron: number; shut: number }[] = []

  const box = (s: Side, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, o: Style, front: Style = o, under = true) => {
    walls.quad(s.at(x0, y0, z1), s.at(x1, y0, z1), s.at(x1, y1, z1), s.at(x0, y1, z1), front)
    walls.quad(s.at(x0, y0, z0), s.at(x0, y0, z1), s.at(x0, y1, z1), s.at(x0, y1, z0), o)
    walls.quad(s.at(x1, y0, z1), s.at(x1, y0, z0), s.at(x1, y1, z0), s.at(x1, y1, z1), o)
    walls.quad(s.at(x0, y1, z1), s.at(x1, y1, z1), s.at(x1, y1, z0), s.at(x0, y1, z0), o)
    // what stands free has a back too
    if (!s.n) walls.quad(s.at(x1, y0, z0), s.at(x0, y0, z0), s.at(x0, y1, z0), s.at(x1, y1, z0), o)
    if (under) walls.quad(s.at(x0, y0, z0), s.at(x1, y0, z0), s.at(x1, y0, z1), s.at(x0, y0, z1), { ...o, shade: [0.6, 0.6, 0.6, 0.6] })
  }
  const flat = (f: Faces, s: Side, x0: number, x1: number, y0: number, y1: number, z: number, o: Style) => f.quad(s.at(x0, y0, z), s.at(x1, y0, z), s.at(x1, y1, z), s.at(x0, y1, z), o)

  // what is seen from the way decides what a wall is given, and not only how near it is
  const stops = path.filter((_, j) => j % Math.max(1, Math.round(path.length / 42)) === 0)
  const tallAbout = (j: number) => tallOf.get(j) ?? (plan.base.buildings[j].floors ?? 2) * 3.2
  const sighted = (c: P2, o: P2, high: number, me: number) => stops.some((p) => {
    const [dx, dz] = [p[0] - c[0], p[1] - c[1]]
    const d = Math.hypot(dx, dz)
    if (d > 150 || (dx * o[0] + dz * o[1]) / (d || 1) < 0.08) return false
    // a house between hides it, unless its top is still over that one
    for (let t = d - 4; t > 2; t -= 5) {
      const q: P2 = [p[0] - (dx * t) / d, p[1] - (dz * t) / d]
      if (land.floor.at(q) !== HOUSE) continue
      const j = blocks.at(q)
      if (j >= 0 && j !== me && 1.5 + ((high - 1.5) * t) / d < tallAbout(j)) return false
    }
    return true
  })
  const raise = (b: Plan['base']['buildings'][number], i: number) => {
    let ring = houses[i]
    if (ring.length > 1 && far(ring[0], ring[ring.length - 1]) < 0.05) ring = ring.slice(0, -1)
    if (ring.length < 3) return
    const signed = ring.reduce((a, p, j) => a + p[0] * ring[(j + 1) % ring.length][1] - ring[(j + 1) % ring.length][0] * p[1], 0) / 2
    const area = Math.abs(signed)
    if (area < 3) return
    if (signed < 0) ring = [...ring].reverse()
    const mids: P2 = [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length]
    const away = Math.min(1, Math.hypot(...mids) / land.radius)
    walls.away = lace.away = panes.away = away
    if (land.ours[i]) return schoolHouse(ring, b.floors, tallOf.get(i), away, i)

    const f = facts.get(i)
    let k = i * 7.31 + 0.17
    const dice = () => roll((k += 1.618))
    const pick = <T,>(all: T[]) => all[Math.min(all.length - 1, Math.floor(dice() * all.length))]

    // ---- how high: the city's measure, when it is of this house (what was built since was measured before it was there)
    const year = f?.tama?.new && f.tama.stage === 'done' ? Math.max(f.year ?? 0, 2012) : f?.year
    const measured = (year ?? 0) >= 2019 ? undefined : tallOf.get(i)
    let stilts = f?.stilts ?? 0
    const told = Math.max(1, b.floors ?? (measured ? Math.round(measured / FLOOR) : 2))
    let levels = told + (stilts && told > 1 ? 1 : 0)
    let h = levels * FLOOR + LIP
    let crown = 0 // the height of a smaller storey on the roof
    if (measured && measured > 2.4) {
      const fits = Math.round((measured - LIP) / 3.25)
      if (fits > levels && levels > 2) (crown = 2.9), (levels = Math.max(levels, fits - 1))
      else if (measured / levels < 2.55) levels = Math.max(1, Math.min(levels, Math.round((measured - 0.3) / 3)))
      else if (fits > levels) levels = levels === 1 && measured < 5.4 ? 1 : fits
      h = measured
    }
    heights.set(i, h)

    // ---- what kind of house
    const d0 = Math.min(...ring.map((p) => onLine(p, path).d), onLine(mids, path).d)
    const bx = boxOf(ring, area)
    const kind: Kind =
      f?.sort === 'shed' || area < 22 ? 'shed'
      : h > 33 && levels > 9 ? 'tower'
      : f?.sort === 'public' ? 'public'
      : levels <= 2 && (year ?? 0) < 1990 ? 'low'
      : year === undefined ? (stilts ? 'block' : levels > 6 ? 'deep' : roll(i + 3) > 0.45 ? 'block' : f?.white || f?.kept ? 'bauhaus' : 'deep')
      : year < 1949 || (f?.kept && year < 1956) ? 'bauhaus'
      : year < 1969 ? 'block'
      : year < 1993 ? 'deep'
      : year < 2005 ? 'late'
      : 'new'
    const grown = !!f?.tama && !f.tama.new && f.tama.stage === 'done' && levels > 3 // an old house with new floors on it
    const works = f?.tama?.stage === 'work' || f?.sort === 'work'
    if (kind === 'shed' || kind === 'low' || shops.get(i)?.length) stilts = 0
    if (home && blocks.at([home.at[0] - home.out[0] * 0.5, home.at[1] - home.out[1] * 0.5], 0.3) === i) stilts = 0
    if (levels < 3) stilts = 0
    const detail = d0 < NEAR ? 2 : d0 < MID ? 1 : 0

    const around = wears.filter((o) => far(o.at, mids) < 45)
    /** no two neighbours alike: of a few that chance offers, the one farthest from what stands beside it */
    const other = (all: THREE.Color[], has: (o: (typeof wears)[number]) => THREE.Color) => {
      const gap = (c: THREE.Color) => Math.min(9, ...around.map((o) => { const h = has(o); return Math.hypot(h.r - c.r, h.g - c.g, h.b - c.b) * (0.6 + far(o.at, mids) / 45) }))
      return [pick(all), pick(all), pick(all), pick(all)].reduce((a, c) => (gap(c) > gap(a) + 0.02 ? c : a))
    }
    const paint = other(PAINT[kind], (o) => o.tint)
    const shutC = Math.floor(dice() * TRIS.length)
    wears.push({ at: mids, kind, tint: paint, apron: 0, shut: shutC })
    const age = kind === 'new' ? 0.08 + dice() * 0.1 : kind === 'late' || kind === 'tower' ? 0.25 : f?.kept && dice() > 0.45 ? 0.2 : 0.45 + dice() * 0.55
    const finish = kind === 'deep' ? pick([FINISH.stone, FINISH.pebble, FINISH.pebble, FINISH.stone, FINISH.render]) : kind === 'block' && dice() > 0.72 ? FINISH.pebble : kind === 'public' ? pick([FINISH.pebble, FINISH.render, FINISH.stone]) : FINISH.render
    const skin: Style = { tint: paint, finish, age }
    const foot: Style = kind === 'late' || (kind === 'new' && dice() > 0.4) ? { tint: pick(hues('#DCD0B8', '#D3C6AC', '#C4BFB4', '#E0D8C8')), finish: FINISH.stone, age: 0.3 } : kind === 'block' && dice() > 0.6 ? { ...skin, tint: paint.clone().multiplyScalar(0.86), finish: FINISH.stone } : skin
    const apron: Style = kind === 'deep' ? { tint: pick(APRON), finish: dice() > 0.5 ? FINISH.pebble : FINISH.render, age } : kind === 'block' && dice() > 0.62 ? { tint: pick(APRON).clone().lerp(paint, 0.45), age } : { ...skin, finish: FINISH.render, tint: paint.clone().lerp(WHITE, 0.2) }
    const plain: Style = { tint: paint, finish: FINISH.render, age: age * 0.8 }
    const bare = (c: THREE.Color): Style => ({ tint: c, finish: FINISH.bare })

    // ---- low houses under red tiles
    const tiled = kind === 'low' && bx.fill > 0.84 && area > 34 && area < 330 && Math.min(bx.a1 - bx.a0, bx.b1 - bx.b0) > 4.5 && ((year ?? 1945) < 1960 ? roll(i + 0.7) > 0.4 : roll(i + 0.7) > 0.8)
    const half = Math.min(bx.a1 - bx.a0, bx.b1 - bx.b0) / 2 + 0.35
    const rise = tiled ? Math.min(half * 0.55, Math.max(1.1, h * 0.36)) : 0
    const top = tiled ? Math.max(levels * 2.9, h - rise) : Math.max(2.3, h - crown) // where the walls end
    const lip = tiled ? 0 : kind === 'shed' ? 0.12 : kind === 'low' ? Math.min(0.6, top * 0.14) : LIP
    const base = levels > 1 ? Math.min(BASE, (top - lip) / levels + 0.25) : top - lip
    const step = levels > 1 ? (top - lip - base) / (levels - 1) : FLOOR

    // ---- its walls, and which of them look at the street
    const known = blocks.walls(i)
    // its own chances: whatever is added must not change what the house already was
    let k2 = i * 5.77 + 0.41
    const dice2 = () => roll((k2 += 1.618))
    const sides = ring.map((p, j): Side => {
      const q = ring[(j + 1) % ring.length]
      const n = far(p, q) || 0.001
      const e: P2 = [(p[0] - q[0]) / n, (p[1] - q[1]) / n]
      const o: P2 = [-e[1], e[0]]
      const c: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      const near = onLine(c, path)
      const street = known.find((w) => Math.abs(w.a[0] + w.b[0] - c[0] * 2) + Math.abs(w.a[1] + w.b[1] - c[1] * 2) < 0.1)?.street ?? Infinity
      return { l: q, e, o, n, street, front: street < 17 && n > 3.6, back: false, close: detail === 2 && near.d < 46 && (near.at[0] - c[0]) * o[0] + (near.at[1] - c[1]) * o[1] > -2, seen: d0 < 150 && n > 2 && sighted(c, o, h, i), at: (x, y, z = 0) => [q[0] + e[0] * x + o[0] * z, y, q[1] + e[1] * x + o[1] * z] }
    })
    const main = sides.filter((s) => s.front).sort((a, c) => c.n - a.n)[0] ?? [...sides].sort((a, c) => c.n - a.n)[0]
    if (!sides.some((s) => s.front)) main.front = true
    for (const s of sides) s.back = !s.front && s.n > 4 && s.o[0] * main.o[0] + s.o[1] * main.o[1] < -0.75
    const bays = (s: Side) => Math.max(1, Math.round(s.n / (kind === 'low' || kind === 'shed' ? 3.4 : M)))
    const alongMain = (p: P2) => (p[0] - main.l[0]) * main.e[0] + (p[1] - main.l[1]) * main.e[1]
    const told2 = numbers.get(i)?.map(alongMain).find((x) => x > 0 && x < main.n)
    const count = bays(main)
    const door = Math.min(count - 1, Math.max(0, told2 !== undefined ? Math.floor((told2 / main.n) * count) : count < 3 ? 0 : 1 + Math.floor(dice() * (count - 2))))
    const doors = new Set([door])
    if (count > 9) for (let x = door % 6; x < count; x += 6) if (Math.abs(x - door) > 3) doors.add(x)
    const shopX = (s: Side) => (shops.get(i) ?? []).map((p) => (p[0] - s.l[0]) * s.e[0] + (p[1] - s.l[1]) * s.e[1])
    const trade = (s: Side, x: number) => s.street < 16 && !!shops.get(i) && (shops.get(i)!.length > 2 || shopX(s).some((t) => Math.abs(Math.min(s.n - 1.7, Math.max(1.7, t)) - x) < 3.7))

    // ---- one bay of one floor
    const lit = () => 0.02 + dice() * 0.98
    const framed = kind === 'block' && dice() > 0.6 // a frame of concrete around every window
    const trim = paint.clone().lerp(WHITE, 0.6)
    /** the shutter of slats: every flat lets it down as it likes, and some have bought another */
    const shutter = (s: Side, a: number, e: number, y0: number, y1: number, z: number, most = 1) => {
      const r = dice()
      const [k, tint] = [Math.min(most, r < 0.2 ? 0.1 : r < 0.42 ? 0.24 : r < 0.72 ? 0.3 + dice() * 0.45 : r < 0.86 ? 0.88 : 1), TRIS[dice() > 0.24 ? shutC : Math.floor(dice() * TRIS.length)]]
      const skin1: Style = { tint, finish: FINISH.bare }
      const [low, two] = [y1 - (y1 - y0) * k, e - a > 1.9 && dice() > 0.35]
      const one = (p: number, q: number, down: number) => {
        flat(walls, s, p, q, down, y1, z, { ...skin1, cell: CELL.trissim, uv: part(CELL.trissim, 0.02, 0, 0.02 + Math.min(M - 0.03, q - p), Math.max(0.05, y1 - down)) })
        walls.quad(s.at(p, down - 0.035, z + 0.012), s.at(q, down - 0.035, z + 0.012), s.at(q, down, z + 0.012), s.at(p, down, z + 0.012), { ...skin1, shade: [0.62, 0.62, 0.8, 0.8] })
      }
      if (!two) return one(a, e, low)
      const m = a + (e - a) * 0.5
      one(a, m - 0.02, low), one(m + 0.02, e, y1 - (y1 - y0) * Math.min(most, dice() > 0.5 ? 0.16 : 0.3 + dice() * 0.7))
      box(s, m - 0.025, m + 0.025, y0, y1, z - 0.03, z + 0.02, bare(WHITE), undefined, false)
    }
    /** what ran down the wall: laid on it, a hair before it */
    const stain = (s: Side, x: number, y0: number, y1: number, wide: number, cell: number, o: Style) => {
      if (!s.close || o.finish === FINISH.stone || (o.age ?? 0) < 0.2 || y1 - y0 < 0.3 || x < 0.02 || x + wide > s.n - 0.02) return
      flat(walls, s, x, x + wide, y0, y1, 0.008, { ...o, cell })
    }
    /** a pipe down the wall, held every two metres and a half */
    const drain = (s: Side, x: number, from: number, to1: number, tint: THREE.Color, r = 0.05) => {
      const z = 0.03 + r
      for (let a = 0; a < 5; a++) {
        const [u, v] = [-1.9 + a * 0.76, -1.9 + (a + 1) * 0.76]
        const k = 0.72 + 0.28 * Math.cos((u + v) / 2 - 0.4)
        walls.quad(s.at(x + Math.sin(u) * r, from, z + Math.cos(u) * r), s.at(x + Math.sin(v) * r, from, z + Math.cos(v) * r), s.at(x + Math.sin(v) * r, to1, z + Math.cos(v) * r), s.at(x + Math.sin(u) * r, to1, z + Math.cos(u) * r), { tint, finish: FINISH.bare, shade: [k, k, k, k] })
      }
      for (let y = from + 0.4; y < to1; y += 2.5) box(s, x - r - 0.018, x + r + 0.018, y, y + 0.045, 0, z + r + 0.008, bare(GREY), undefined, false)
    }
    /** a black cable from here to there, hanging a little */
    const wire = (s: Side, a: P2, e: P2, sag: number, thick = 0.016) => {
      const at1 = (t: number): P2 => [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t - sag * 4 * t * (1 - t)]
      const n = sag ? 4 : 1
      const up = Math.abs(e[0] - a[0]) < Math.abs(e[1] - a[1])
      for (let j = 0; j < n; j++) {
        const [p, q] = [at1(j / n), at1((j + 1) / n)]
        const o: Style = { tint: INK, finish: FINISH.bare }
        if (up) walls.quad(s.at(p[0] - thick / 2, p[1], 0.022), s.at(p[0] + thick / 2, p[1], 0.022), s.at(q[0] + thick / 2, q[1], 0.022), s.at(q[0] - thick / 2, q[1], 0.022), o)
        else walls.quad(s.at(p[0], p[1] - thick / 2, 0.022), s.at(q[0], q[1] - thick / 2, 0.022), s.at(q[0], q[1] + thick / 2, 0.022), s.at(p[0], p[1] + thick / 2, 0.022), o)
      }
    }
    const windowIn = (s: Side, x0: number, x1: number, y: number, tall: number, cell: number, o: Style, deep = 0.16) => {
      const hole = HOLE[cell]
      const who = lit()
      if (!s.close || !hole) return flat(walls, s, x0, x1, y, y + tall, 0, { ...o, cell, who })
      const fit = Math.min(1, (x1 - x0) / 2.7)
      const [w, c] = [(hole[2] - hole[0]) * fit, (x0 + x1) / 2 + ((hole[0] + hole[2]) / 2 - M / 2) * fit]
      const [a, e, y0, y1] = [c - w / 2, c + w / 2, y + hole[1], Math.min(y + tall - 0.1, y + hole[3])]
      // under it the wall keeps what ran down from the sill
      const wet = [CELL.open, CELL.half, CELL.shut, CELL.slide, CELL.wide, CELL.wideHalf, CELL.steel, CELL.barred].includes(cell as never) && o.finish !== FINISH.stone
      flat(walls, s, x0, x1, y, y0, 0, wet ? { ...o, cell, uv: part(cell, 0, 0, M, hole[1]) } : o)
      flat(walls, s, x0, x1, y1, y + tall, 0, o)
      flat(walls, s, x0, a, y0, y1, 0, o)
      flat(walls, s, e, x1, y0, y1, 0, o)
      const dim = (v: number): Style => ({ ...o, finish: FINISH.render, shade: [v, v, v, v] })
      walls.quad(s.at(a, y0, 0), s.at(a, y0, -deep), s.at(a, y1, -deep), s.at(a, y1, 0), dim(0.8))
      walls.quad(s.at(e, y0, -deep), s.at(e, y0, 0), s.at(e, y1, 0), s.at(e, y1, -deep), dim(0.8))
      walls.quad(s.at(a, y1, -deep), s.at(e, y1, -deep), s.at(e, y1, 0), s.at(a, y1, 0), dim(0.6))
      walls.quad(s.at(a, y0, 0), s.at(e, y0, 0), s.at(e, y0, -deep), s.at(a, y0, -deep), dim(0.95))
      const rolls = ([CELL.open, CELL.half, CELL.shut, CELL.slide, CELL.wide, CELL.wideHalf] as number[]).includes(cell) || (cell === CELL.tall && dice() < 0.62)
      const bare1 = cell === CELL.half || cell === CELL.shut ? CELL.slide : cell === CELL.wideHalf ? CELL.steel : cell
      flat(walls, s, a, e, y0, y1, -deep, { cell: rolls ? bare1 : cell, uv: part(rolls ? bare1 : cell, ...HOLE[rolls ? bare1 : cell]), who })
      if (rolls) shutter(s, a, e, y0, y1, -deep + 0.055)
      if (framed) for (const [p, q, u, v] of [[a - 0.12, a, y0 - 0.06, y1 + 0.1], [e, e + 0.12, y0 - 0.06, y1 + 0.1], [a, e, y1, y1 + 0.1]]) box(s, p, q, u, v, 0, 0.13, { ...plain, tint: trim })
      if (hole[1] > 0.5 && kind !== 'new') box(s, a - 0.08, e + 0.08, y0 - 0.06, y0, 0, 0.09, bare(WHITE))
      if (cell === CELL.leaves) for (const x of [a - 0.64, e + 0.02]) box(s, x, x + 0.62, y0 - 0.03, y1 + 0.02, 0.01, 0.05, bare(leafC), { cell: CELL.jalousie, uv: part(CELL.jalousie, 0.2, 0, 0.9, 1.7), tint: leafC })
    }
    const leafC = pick(LEAF)
    const cooler = (s: Side, x: number, y: number) => {
      if (s.n < 2 || detail === 0) return
      const o = bare(STEEL)
      box(s, x, x + 0.84, y, y + 0.56, 0.1, 0.4, o, { cell: CELL.cooler, uv: part(CELL.cooler, 0, 0.5, M, 2.6) })
      if (!s.close) return
      box(s, x + 0.1, x + 0.14, y - 0.06, y, 0, 0.4, bare(GREY))
      box(s, x + 0.7, x + 0.74, y - 0.06, y, 0, 0.4, bare(GREY))
      const pipe = Math.max(0.2, y - 1.6 - dice() * 3)
      box(s, x + 0.9, x + 0.95, pipe, y + 0.4, 0, 0.05, bare(CONCRETE), undefined, false)
      const drop = 0.7 + dice() * 1.5
      wire(s, [x + 0.3, y + 0.02], [x + 0.3, Math.max(0.3, y - drop)], 0, 0.011)
      stain(s, x - 0.3, Math.max(0.05, y - drop - 1.2), y - 0.02, 1.3, CELL.drip, skin)
    }
    const std = kind === 'low' ? [CELL.leaves, CELL.leaves, CELL.barred, CELL.half, CELL.louvre] : kind === 'new' ? [CELL.tall, CELL.half, CELL.tall] : [CELL.open, CELL.half, CELL.shut, CELL.slide, CELL.half, CELL.louvre, CELL.open]
    const glassOf = (wide: boolean) => (wide ? pick([CELL.wide, CELL.wideHalf, CELL.wide, CELL.steel]) : pick(std))

    /** a balcony whose edge is any line from wall to wall; `under` is all of it seen from below */
    const gallery = (line: P2[], under: P2[], y: number, tall: number, s: Side, o: { front: 'solid' | 'slot' | number | 'glass'; closed: number | null; paint: Style; low?: boolean }) => {
      const fine = s.close
      const thick = 0.17
      if (!detail) {
        // from afar: its floor, its edge, and what it was closed with
        walls.level(under, y, true, { tint: CONCRETE, finish: FINISH.bare })
        line.slice(1).forEach((q, j) => {
          const p = line[j]
          walls.quad([p[0], y - thick, p[1]], [q[0], y - thick, q[1]], [q[0], y + 0.98, q[1]], [p[0], y + 0.98, p[1]], o.front === 'glass' ? { tint: GLAZE, finish: FINISH.bare } : typeof o.front === 'number' ? { ...plain, tint: CONCRETE } : o.paint)
          if (o.closed !== null) walls.quad([p[0], y + 0.98, p[1]], [q[0], y + 0.98, q[1]], [q[0], y + tall - thick, q[1]], [p[0], y + tall - thick, p[1]], { cell: o.closed, uv: part(o.closed, 0, 0.5, Math.min(M, far(p, q)), 2.4), who: lit() })
        })
        return
      }
      walls.level(under, y - thick, false, { tint: SOFFIT, finish: FINISH.render, age: age * 0.7, shade: [0.92, 0.92, 0.92, 0.92] })
      if (detail || o.closed === null) walls.level(under, y, true, { tint: CONCRETE, finish: FINISH.floor, age: 0.3 })
      const n = line.length
      for (let j = 0; j < n - 1; j++) {
        const [p, q] = [line[j], line[j + 1]]
        const d = far(p, q)
        if (d < 0.01) continue
        const inn: P2 = [((p[1] - q[1]) / d) * -0.09, ((q[0] - p[0]) / d) * -0.09]
        // the outside is on the right hand of the line as it goes from left to right
        const v = (r: P2, h1: number, z = 0): P3 => [r[0] - inn[0] * z, h1, r[1] - inn[1] * z]
        const edge: Style = o.front === 'solid' ? o.paint : plain
        walls.quad(v(p, y - thick), v(q, y - thick), v(q, y), v(p, y), { ...edge, finish: FINISH.render })
        const rail = 0.98
        if (o.front === 'solid' || o.front === 'slot') {
          const from = o.front === 'slot' ? y + 0.2 : y
          walls.quad(v(p, from), v(q, from), v(q, y + rail), v(p, y + rail), o.paint)
          if (detail) walls.quad(v(p, y + rail), v(q, y + rail), v(q, y + rail, 1), v(p, y + rail, 1), { ...plain, finish: FINISH.bare })
          if (fine) walls.quad(v(q, from, 1), v(p, from, 1), v(p, y + rail, 1), v(q, y + rail, 1), { ...plain, shade: [0.75, 0.75, 0.9, 0.9] })
          if (fine && o.front === 'slot') walls.quad(v(p, from), v(p, from, 1), v(q, from, 1), v(q, from), { ...plain, shade: [0.55, 0.55, 0.55, 0.55] })
        } else if (o.front === 'glass') {
          panes.quad(v(p, y + 0.02), v(q, y + 0.02), v(q, y + 1.02), v(p, y + 1.02))
          walls.quad(v(p, y + 1.0), v(q, y + 1.0), v(q, y + 1.05), v(p, y + 1.05), bare(GREY))
        } else if (detail) {
          for (let m = 0; m < d - 0.05; m += 1) {
            const [t0, t1] = [m / d, Math.min(1, (m + 1) / d)]
            const [r0, r1]: P2[] = [[p[0] + (q[0] - p[0]) * t0, p[1] + (q[1] - p[1]) * t0], [p[0] + (q[0] - p[0]) * t1, p[1] + (q[1] - p[1]) * t1]]
            lace.quad(v(r0, y), v(r1, y), v(r1, y + rail), v(r0, y + rail), { uv: lacePart(o.front, (t1 - t0) * d), tint: o.paint.tint })
          }
        }
        if (o.closed !== null) {
          // it was closed: to the slab above
          const [y0, y1] = [y + rail, y + tall - thick]
          for (let m = 0; m < d - 0.02; m += M) {
            const [t0, t1] = [m / d, Math.min(1, (m + M) / d)]
            const [r0, r1]: P2[] = [[p[0] + (q[0] - p[0]) * t0, p[1] + (q[1] - p[1]) * t0], [p[0] + (q[0] - p[0]) * t1, p[1] + (q[1] - p[1]) * t1]]
            const own1 = o.closed === CELL.slats
            walls.quad(v(r0, y0, 0.5), v(r1, y0, 0.5), v(r1, y1, 0.5), v(r0, y1, 0.5), { cell: own1 ? CELL.trissim : o.closed, uv: part(own1 ? CELL.trissim : o.closed, 0, 0.5, (t1 - t0) * d, 0.5 + (y1 - y0)), who: own1 ? 0 : lit(), shade: [1, 1, 0.8, 0.8], ...(own1 ? { tint: closedC, finish: FINISH.bare } : {}) })
            if (fine) walls.quad(v(r0, y0, 0.2), v(r0, y0, 0.55), v(r0, y1, 0.55), v(r0, y1, 0.2), bare(STEEL))
          }
        }
      }
    }
    /** the corners of a line, rounded */
    const bow = (line: P2[], r: number[]) => {
      const cut = small || detail < 2 ? 3 : 6
      return line.flatMap((p, j) => {
        if (!j || j === line.length - 1 || !r[j]) return [p]
        const [a, c] = [line[j - 1], line[j + 1]]
        const [m, n] = [far(a, p), far(p, c)]
        const w = Math.min(r[j], m * 0.95, n * 0.95)
        const [s, e]: P2[] = [[p[0] + ((a[0] - p[0]) / m) * w, p[1] + ((a[1] - p[1]) / m) * w], [p[0] + ((c[0] - p[0]) / n) * w, p[1] + ((c[1] - p[1]) / n) * w]]
        return Array.from({ length: cut + 1 }, (_, t): P2 => {
          const u = t / cut
          // a quarter of a round, near enough
          const g = 0.5523
          const [c1, c2]: P2[] = [[s[0] + (p[0] - s[0]) * g, s[1] + (p[1] - s[1]) * g], [e[0] + (p[0] - e[0]) * g, e[1] + (p[1] - e[1]) * g]]
          const w4 = [(1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u ** 3]
          return [s[0] * w4[0] + c1[0] * w4[1] + c2[0] * w4[2] + e[0] * w4[3], s[1] * w4[0] + c1[1] * w4[1] + c2[1] * w4[2] + e[1] * w4[3]]
        })
      })
    }
    const p2 = (s: Side, x: number, z: number): P2 => { const p = s.at(x, 0, z); return [p[0], p[2]] }
    const roomFor = (s: Side, x0: number, x1: number, d: number) => [x0 + 0.1, (x0 + x1) / 2, x1 - 0.1].every((x) => { const p = p2(s, x, d + 0.25); return blocks.at(p) < 0 && land.floor.at(p) !== ROAD })

    const chances: Record<Kind, [number, number, number]> = { bauhaus: [0.14, 0.08, 0.05], block: [0.34, 0.16, 0.13], deep: [0.18, 0.18, 0.02], late: [0, 0.04, 0], new: [0, 0, 0], tower: [0, 0, 0], low: [0.2, 0.1, 0.1], shed: [0, 0, 0], public: [0, 0, 0] }
    const [cs, cg, cj] = chances[kind].map((c) => c * (f?.kept ? 0.35 : 1) * (0.7 + dice() * 0.7))
    let closedC = TRIS[0]
    const closing = () => { const r = dice(); return r < cs ? (dice() > 0.5 ? CELL.slats : CELL.slatsHalf) : r < cs + cg ? CELL.glazed : r < cs + cg + cj ? CELL.jalousie : null }
    const railing: 'solid' | 'slot' | number | 'glass' = kind === 'new' ? 'glass' : kind === 'bauhaus' ? pick(['slot', 'solid', 'slot', LACE.rods, 'solid']) : kind === 'late' ? pick([LACE.bars, 'solid', LACE.curls]) : kind === 'low' ? pick([LACE.curls, LACE.bars, 'solid']) : kind === 'block' ? pick(['solid', 'solid', LACE.bars, 'solid', LACE.rounds, 'slot']) : pick(['solid', 'solid', 'solid', LACE.bars])
    const barsC: Style = { tint: pick(hues('#6A706D', '#E2DFD6', '#6F8A84', '#5A605E')) }
    const pierced = railing === LACE.rounds
    const deepB = kind === 'deep' ? 1.55 + dice() * 0.3 : kind === 'new' ? 1.75 : kind === 'bauhaus' ? 1.25 : kind === 'low' ? 1.0 : 1.2
    const rounded = kind === 'bauhaus' ? pick([1.2, 1.2, 0.5, 0]) : kind === 'late' ? pick([1.1, 0.6]) : 0
    const mess = kind === 'block' || kind === 'low' ? 1 : kind === 'deep' ? 0.7 : kind === 'bauhaus' ? 0.5 : 0.1

    const life = (s: Side, x0: number, x1: number, y: number, d: number, closed: boolean, tall: number) => {
      if (!s.close) return
      const long = x1 - x0
      const card = (c: number, x: number, w: number, y0: number, h: number, z: number, o: Style = {}) => flat(lace, s, x, x + w, y0, y0 + h, z, { uv: lacePart(c), ...o })
      const old = kind !== 'new' && kind !== 'late'
      // the edge of the slab weeps
      if (old && dice() < 0.7) flat(walls, s, x0, x1, y - 0.168, y, d + 0.004, { ...plain, cell: CELL.dripWide, uv: part(CELL.dripWide, 0, 2.2, M, M) })
      if (dice() < 0.26 * mess && old && long > 1.6) {
        // washing, on lines out of the balcony
        const w = Math.min(2.1, long - 0.3)
        const x = x0 + 0.15 + dice() * (long - 0.3 - w)
        card(dice() > 0.5 ? LACE.wash : LACE.wash2, x, w, y - 0.12, 0.98, d + 0.28)
        for (const m of [x, x + w - 0.03]) box(s, m, m + 0.03, y + 0.82, y + 0.85, d, d + 0.34, bare(GREY), undefined, false)
      } else if (dice() < (kind === 'new' ? 0.5 : 0.42)) {
        // boxes of flowers on the railing, on its outer side or on its top
        const all = 1 + Math.floor(dice() * Math.min(3, long - 0.4))
        const x = x0 + 0.15 + dice() * Math.max(0, long - 0.3 - all * 0.95)
        for (let j = 0; j < all; j++) {
          const f = dice()
          if (kind === 'new') card(LACE.pots, x + j * 0.95, 0.95, y, 1.05 + f * 0.35, d - 0.25)
          else if (f > 0.82) card(f > 0.9 ? LACE.bougain : LACE.ivy, x + j * 0.95 - 0.15, 1.3, y + 0.02, 1.2, d + 0.09)
          else {
            box(s, x + j * 0.95 + 0.06, x + j * 0.95 + 0.86, y + 0.78, y + 0.94, d + 0.02, d + 0.2, bare(POT[Math.floor(f * 3.9)]))
            card(LACE.ivy, x + j * 0.95, 0.92, y + 0.86, 0.3 + f * 0.3, d + 0.12)
          }
        }
      }
      if (closed) {
        // the cooler of whoever closed his balcony hangs on its front
        if (dice() < 0.3 && old && long > 2.2) cooler({ ...s, at: (x, y1, z = 0) => s.at(x, y1, z + d) }, x0 + 0.25 + dice() * (long - 1.6), y + 0.12)
        return
      }
      const z = Math.max(0.3, d - 0.45)
      const spots = Math.max(1, Math.floor((long - 0.2) / 1.55))
      for (let j = 0; j < spots; j++) {
        const [x, t] = [x0 + 0.12 + (j * (long - 0.2)) / spots, dice()]
        if (t < 0.2) card(LACE.seats, x, 1.4, y + 0.01, 0.98, z)
        else if (t < 0.32 && kind !== 'new') card(LACE.rack, x, 1.35, y + 0.01, 1.15, z)
        else if (t < 0.44) card(LACE.tall, x + 0.2, 1.0, y + 0.01, 1.15 + dice() * 0.5, z)
        else if (t < 0.52) card(LACE.cactus, x + 0.3, 0.8, y + 0.01, 0.95, z)
        else if (t < 0.52 + 0.14 * mess) card(LACE.bags, x, 1.2, y + 0.01, 1.25, 0.24)
        else if (t < 0.72 && t > 0.67) card(LACE.bikeL, x, 1.5, y + 0.01, 1.3, z, { tint: BIKE[Math.floor(dice() * BIKE.length)] })
      }
      const r = dice()
      if (r < 0.15 * mess) lace.quad(s.at(x0 + 0.1, y + 2.05, d + 0.25), s.at(x1 - 0.1, y + 2.05, d + 0.25), s.at(x1 - 0.1, y + 2.55, 0.05), s.at(x0 + 0.1, y + 2.55, 0.05), { uv: lacePart(LACE.stripes), tint: pick(CLOTH) })
      else if (r < 0.15 * mess + 0.13 && kind !== 'tower') {
        // a cloth against the afternoon sun, let down as far as one likes
        const [a, w] = [x0 + (dice() > 0.5 ? 0.06 : long * 0.45), long * (0.45 + dice() * 0.1)]
        const down = 0.7 + dice() * 1.0
        flat(lace, s, a, a + w, y + tall - 0.18 - down, y + tall - 0.17, d - 0.07, { uv: lacePart(LACE.blindC), tint: pick(CLOTH) })
      } else if (old && r < 0.36) flat(lace, s, x0 + 0.05, x1 - 0.05, y + 0.95, y + 2.2, d - 0.06, { uv: lacePart(LACE.reeds) })
      else if (old && r > 0.93) card(LACE.dish, x1 - 0.8, 0.7, y + 0.9, 0.8, d + 0.12)
      if (old && dice() < 0.16) cooler(s, x0 + 0.15, y + tall - 0.95)
    }

    // ---- the upper floors
    const corner = new Map<Side, [number, number]>() // what a balcony around the corner takes of a wall: from its left, from its right
    if (kind === 'bauhaus' && detail && rounded && !works) {
      sides.forEach((s, j) => {
        // `s` is on the right of the corner, the next wall is on its left
        const t = sides[(j + 1) % sides.length]
        if (corner.size || !(s.front || t.front) || s.n < 5 || t.n < 5) return
        const turn = s.o[0] * t.o[0] + s.o[1] * t.o[1]
        const out = s.o[0] * t.e[0] + s.o[1] * t.e[1]
        if (Math.abs(turn) > 0.35 || out < 0.8) return
        const reach = M
        if (!roomFor(s, 0, reach, deepB) || !roomFor(t, t.n - reach, t.n, deepB)) return
        corner.set(s, [reach, 0]).set(t, [0, reach])
        const c = s.l
        const tip: P2 = [c[0] + (s.o[0] + t.o[0]) * deepB, c[1] + (s.o[1] + t.o[1]) * deepB]
        for (let fl = 1; fl < levels; fl++) {
          const y = base + (fl - 1) * step
          if (athome([c[0], 0, c[1]], 5.5) && fl === 1) continue
          const [A, B, C, D] = [p2(t, t.n - reach, 0), p2(t, t.n - reach, deepB), p2(s, reach, deepB), p2(s, reach, 0)]
          const line = bow([A, B, tip, C, D], [0, 0.35, 1.7, 0.35, 0])
          gallery(line, [...line, c], y, step, s.close ? s : t, { front: railing, closed: null, paint: typeof railing === 'number' ? barsC : apron })
          for (const [w, a, e] of [[s, 0, reach], [t, t.n - reach, t.n]] as const) flat(walls, w, a, e, y, y + step, 0, { ...skin, cell: pick([CELL.door, CELL.doorHalf]), who: lit(), shade: [0.9, 0.9, 0.62, 0.62] })
        }
      })
    }
    const stairs = kind === 'bauhaus' ? CELL.stair : kind === 'block' ? pick([CELL.blocks, CELL.blocks, CELL.stair]) : kind === 'deep' && dice() > 0.5 ? CELL.blocks : null
    const run2 = pick([1, 2, 2, 3])
    const first = dice() > 0.5
    // a wall that goes round in short pieces has one long window on every floor
    const bent = new Map<Side, number>()
    if (kind !== 'low' && kind !== 'shed') sides.forEach((s, j) => {
      const next = sides[(j + 1) % sides.length]
      const prev = sides[(j + sides.length - 1) % sides.length]
      if (s.n < 0.35 || s.n >= 1.7) return
      const gentle = (t: Side) => t.n < 2.6 && s.o[0] * t.o[0] + s.o[1] * t.o[1] > 0.72
      if (!gentle(next) && !gentle(prev)) return
      const from = (bent.get(prev) ?? 0) - s.n
      bent.set(s, from < 0 ? M - s.n : from)
    })
    /** walls that chance left without a window to live behind */
    const mute = new Set<Side>()
    for (const s of sides) {
      const y0 = stilts ? base - 0.35 : base
      if (s.n < 0.05) continue
      const [cutL, cutR] = corner.get(s) ?? [0, 0]
      const full = s.n - cutL - cutR
      const n = s.n < 1.7 ? 0 : Math.max(1, Math.round(full / (kind === 'low' ? 3.4 : M)))
      const w = full / Math.max(1, n)
      // the wall around the roof, and the band over open columns
      if (lip) {
        flat(walls, s, 0, s.n, top - lip, top, 0, grown ? { tint: GREY } : skin)
        walls.quad(s.at(0, top, 0), s.at(s.n, top, 0), s.at(s.n, top, -0.18), s.at(0, top, -0.18), bare(WHITE))
        if (detail) flat(walls, { ...s, at: (x, y, z = 0) => s.at(s.n - x, y, -z) }, 0, s.n, top - lip, top, 0.18, { ...plain, shade: [0.8, 0.8, 0.95, 0.95] })
      }
      if (stilts) flat(walls, s, 0, s.n, y0, base, 0, skin)
      if (levels < 2) continue
      if (!n) {
        const u = bent.get(s)
        if (u === undefined) flat(walls, s, 0, s.n, base, top - lip, 0, skin)
        else for (let fl = 1; fl < levels; fl++) flat(walls, s, 0, s.n, base + (fl - 1) * step, base + fl * step, 0, { ...skin, cell: CELL.ribbon, uv: part(CELL.ribbon, u, 0, u + s.n), who: 0.2 + roll(i + fl) * 0.7 })
        continue
      }
      // what stands in each column of the wall, the same on every floor
      const cols: string[] = Array.from({ length: n }, () => 'win')
      const look = s.front || s.back
      const isDoor = (x: number) => s === main && !corner.get(s) && doors.has(x)
      if (kind === 'tower') cols.fill('glass')
      else if (kind === 'public') cols.fill('band')
      else if (kind === 'low' || kind === 'shed') cols.forEach((_, x) => (cols[x] = dice() > (look ? 0.12 : 0.45) ? 'win' : 'plain'))
      else if (look) {
        let run = first ? run2 : 0
        let gap = first ? 0 : 1
        cols.forEach((_, x) => {
          if (isDoor(x) && stairs !== null) return void ((cols[x] = 'stair'), (run = run2), (gap = 0))
          if (run > 0) (cols[x] = 'bal'), (run--, run || (gap = kind === 'deep' ? 1 : 1 + Math.floor(dice() * 1.6)))
          else if (gap-- <= 1) run = run2
          if (cols[x] === 'win' && kind === 'new' && dice() > 0.55) cols[x] = 'safe'
        })
      } else cols.forEach((_, x) => (cols[x] = dice() > 0.45 ? 'win' : dice() > 0.4 ? 'bath' : 'plain'))
      // a wall that is seen has at least the small windows of its bathrooms and stairs
      const extra = new Set<number>()
      const blind = !cols.some((c) => c === 'win' || c === 'bal' || c === 'band' || c === 'glass')
      if (s.seen && blind) mute.add(s)
      if (s.seen && kind !== 'shed' && kind !== 'tower' && kind !== 'public') cols.forEach((c, x) => { if (c === 'plain' && dice2() < (cols[x - 1] === 'plain' || n < 3 ? 1 : 0.6)) (cols[x] = 'bath'), extra.add(x) })
      const wideW = kind === 'bauhaus' && roll(i + 0.31) > 0.25
      for (let x = 0; x < n; ) {
        const x0 = cutL + x * w
        const what = cols[x]
        let e = x + 1
        if (what === 'bal') while (e < n && cols[e] === 'bal') e++
        const x1 = cutL + e * w
        const [bx0, bx1] = [x0 + (kind === 'new' ? 0.05 : 0.18), x1 - (kind === 'new' ? 0.05 : 0.18)]
        const d = s.back ? Math.min(deepB, 1.3) : deepB
        const open = what === 'bal' && d0 < (small ? 90 : 210) && roomFor(s, x0, x1, d)
        const chance = dice()
        for (let fl = 1; fl < levels; fl++) {
          const y = base + (fl - 1) * step
          const added = grown && fl >= levels - 2
          const face: Style = added ? { tint: WHITE, finish: FINISH.render, age: 0.05 } : skin
          if (what === 'bal') {
            const mine = open && !(fl === 1 && athome(s.at((x0 + x1) / 2, 0), 2 + (x1 - x0) / 2))
            const closed = mine && !added ? closing() : null
            closedC = TRIS[Math.floor(dice() * 6)]
            if (detail || mine) {
              if (closed === null) { for (let c = x; c < e; c++) flat(walls, s, cutL + c * w, cutL + (c + 1) * w, y, y + step, 0, { ...face, cell: mine ? (kind === 'new' ? CELL.tall : s.close ? CELL.door : pick([CELL.door, CELL.doorHalf, CELL.door])) : glassOf(wideW), who: lit(), shade: mine ? [0.92, 0.92, 0.6, 0.6] : undefined })
              if (closed === null && mine && s.close) for (let c = x; c < e; c++) if (dice() < (kind === 'new' ? 0.4 : 0.55)) {
                const [a, w1] = [cutL + c * w, w / M]
                shutter(s, a + 0.3 * w1, a + 2.8 * w1, y + 0.05, y + (kind === 'new' ? 2.5 : 2.3), 0.03, 0.97)
              }
              } else flat(walls, s, x0, bx0, y, y + step, 0, face), flat(walls, s, bx1, x1, y, y + step, 0, face)
            } else for (let c = x; c < e; c++) flat(walls, s, cutL + c * w, cutL + (c + 1) * w, y, y + step, 0, { ...face, cell: typeof railing === 'number' ? CELL.rail : CELL.parapet, who: lit() })
            if (!mine) continue
            const line0: P2[] = [p2(s, bx0, 0), p2(s, bx0, d), p2(s, bx1, d), p2(s, bx1, 0)]
            const r = rounded && detail ? (chance > 0.5 ? [0, rounded, 0, 0] : chance > 0.25 ? [0, 0, rounded, 0] : [0, rounded, rounded, 0]) : [0, 0, 0, 0]
            const line = bow(line0, r)
            const front = closed !== null && typeof railing === 'number' && !pierced ? 'solid' : added ? 'glass' : railing
            gallery(line, line, y, step, s, { front, closed, paint: typeof front === 'number' ? (pierced ? plain : barsC) : apron })
            life(s, bx0, bx1, y, d, closed !== null, step)
            if (kind === 'deep' && detail && e - x > 1) for (let c = x + 1; c < e; c++) box(s, cutL + c * w - 0.09, cutL + c * w + 0.09, y, y + step - 0.17, 0, d - 0.05, plain, undefined, false)
          } else if (what === 'stair') {
            if (stairs === CELL.blocks) flat(walls, s, x0, x1, y, y + step, 0, { ...skin, cell: CELL.blocks, who: 0 })
            else flat(walls, s, x0, x1, y, y + step, 0, { ...skin, cell: CELL.stair, who: 0.12 + roll(i) * 0.2 })
          } else if (what === 'glass') {
            const old = (year ?? 2000) < 1996
            flat(walls, s, x0, x1, y, y + step, 0, { ...skin, cell: old ? CELL.ribbon : (x + i) % 5 === 0 ? CELL.plain : CELL.curtain, who: lit() })
          } else if (what === 'band') flat(walls, s, x0, x1, y, y + step, 0, { ...skin, cell: CELL.band, who: 0.4 + dice() * 0.6 })
          else if (what === 'plain') flat(walls, s, x0, x1, y, y + step, 0, face)
          else if (extra.has(x)) {
            // (and what chance gave to the rest of the house stays as it was)
            const was = k
            k = k2 += 3.3
            windowIn(s, x0, x1, y, step, mute.has(s) && (x + i) % 3 < 2 ? glassOf(false) : dice2() > 0.12 ? CELL.bath : CELL.louvre, face)
            if (!s.close && dice2() < 0.16) cooler(s, (x0 + x1) / 2 - 0.4, y + 0.3)
            k = was
          } else {
            const cell = what === 'bath' ? CELL.bath : what === 'safe' ? CELL.safe : glassOf(wideW && look)
            windowIn(s, x0, x1, y, step, cell, face)
            if (what === 'win' && !added && kind !== 'new' && dice() < 0.44) cooler(s, dice() > 0.5 || x1 - x0 < 2.9 ? (x0 + x1) / 2 - 0.4 : x1 - 0.95, y + 0.16)
            else if (s.close && what === 'win' && kind === 'low' && fl === 1 && dice() < 0.3) flat(lace, s, x0 + 0.6, x1 - 0.6, y + 0.9, y + 2.4, 0.16, { uv: lacePart(LACE.grille), tint: barsC.tint })
          }
        }
        // the thin roof over a row of windows, and the ledge under it
        if (kind === 'bauhaus' && what === 'win' && look && detail && wideW)
          for (let fl = 1; fl < levels; fl++) box(s, x0, x1, base + (fl - 1) * step + 2.26, base + (fl - 1) * step + 2.33, 0, 0.34, plain)
        x = e
      }
      if (kind === 'new' && detail && look) for (let fl = 1; fl <= levels; fl += 1) box(s, 0, s.n, base + (fl - 1) * step - 0.06, base + (fl - 1) * step + 0.06, 0, 0.05, bare(GREY), undefined, false)
      // cloth and pipes in front of a house that is being worked on
      if (works && detail && s.front && roomFor(s, 0, s.n, 1.2)) {
        for (let x = 0; x < s.n; x += 2) for (let y = 0; y < top; y += 2) if (dice() > 0.12) flat(lace, s, x, Math.min(s.n, x + 2), y + (y ? 0 : 2.1), y + 2, 1.15, { uv: lacePart(LACE.net), tint: pick(hues('#5F8F78', '#6B9A82')) })
        for (let x = 0; x <= s.n; x += 2) box(s, x - 0.025, x + 0.025, 0, top + 0.6, 1.05, 1.1, bare(GREY), undefined, false)
      }
    }

    // ---- the ground floor
    const entrance = (s: Side, x0: number, x1: number, z = 0) => {
      const c = (x0 + x1) / 2
      const shift: Side = { ...s, at: (x, y, zz = 0) => s.at(x, y, zz + z) }
      if (athome(s.at(c, 0), 4.2)) return flat(walls, shift, x0, x1, 0, base, 0, foot)
      if (kind === 'low' || kind === 'shed') {
        windowIn(shift, x0, x1, 0, base, CELL.gate, foot, 0.12)
        if (s.close) box(shift, c - 0.75, c + 0.75, 0, 0.13, 0, 0.55, bare(CONCRETE), undefined, false)
        return
      }
      windowIn(shift, x0, x1, 0, base, CELL.lobby, foot, 1.0)
      if (!detail) return
      const wide = 1.55
      box(shift, c - wide, c + wide, 2.62, 2.76, 0, 1.25, kind === 'deep' ? { ...apron, finish: FINISH.render } : plain)
      if (!s.close) return
      box(shift, c - 0.13, c + 0.13, 2.55, 2.62, 0.4, 0.62, bare(LAMP))
      // the door stands before its glass: a frame, a pull
      const metal = bare(pick(hues('#4B4F4E', '#8C8F8D', '#5B4A3C', '#E4E3DD')))
      for (const [a, b1, h1] of [[-1.2, -1.13, 2.5], [1.13, 1.2, 2.5], [-0.42, -0.35, 2.08], [0.35, 0.42, 2.08]]) box(shift, c + a, c + b1, 0, h1, -1, -0.93, metal, undefined, false)
      for (const y of [2.05, 2.44]) box(shift, c - 1.2, c + 1.2, y, y + 0.06, -1, -0.93, metal)
      box(shift, c - 0.3, c - 0.27, 0.8, 1.5, -0.93, -0.88, bare(STEEL), undefined, false)
      box(shift, c - 1.2, c + 1.2, 0, 0.1, 0, 0.5, { tint: CONCRETE, finish: FINISH.floor }, undefined, false)
      // the letterboxes on the side of the way in, and the bells
      walls.quad(shift.at(c - 1.185, 0.6, -0.05), shift.at(c - 1.185, 0.6, -0.95), shift.at(c - 1.185, 2.1, -0.95), shift.at(c - 1.185, 2.1, -0.05), { cell: CELL.letters, uv: part(CELL.letters, 0.3, 0.5, 1.6, 2.1) })
      if (x1 - x0 > 2.95) box(shift, c + 1.24, c + 1.42, 1.15, 1.6, 0, 0.03, bare(STEEL))
      if (dice() > 0.45) for (const m of [-1, 1]) if (dice() > 0.35) {
        const [tall1, flower] = [1.1 + dice() * 0.5, dice() > 0.7]
        if (!flower) flat(lace, shift, c + m * 2.1 - 0.7, c + m * 2.1 + 0.7, 0, tall1, 0.4, { uv: lacePart(LACE.pots) })
        // it leans on the wall: one part of it up on the plaster, one before it, none of them alike
        else for (const [a, w1, h1, z1] of [[-0.95, 1.7, 1.5, 0.06], [-0.35, 1.35, 1.12, 0.22], [-0.8, 1.15, 0.85, 0.42]]) flat(lace, shift, c + m * 2.1 + a, c + m * 2.1 + a + w1, 0, tall1 * h1, z1, { uv: lacePart(LACE.bougain) })
      }
    }
    const green = (s: Side, x0: number, x1: number) => {
      // what climbs on the wall and grows at its foot
      if (!s.close || s.street < 1.6) return
      if (dice() < 0.09) {
        const [flower, high] = [dice() > 0.5, 2.2 + dice() * 2.4]
        for (let x = x0 - 0.2; x < x1 - 0.5; x += 0.52) for (let y = -dice() * 0.5; y < high * (0.35 + dice() * 0.65); y += 0.62) flat(lace, s, x + dice() * 0.3, x + 0.8 + dice() * 0.5, y, y + 0.8 + dice() * 0.45, 0.08 + dice() * 0.16, { uv: lacePart(flower && dice() > 0.45 ? LACE.bougain : LACE.ivy) })
      }
      else if (dice() < 0.4) for (const [a, z] of [[0, 0.35], [0.5, 0.6]]) flat(lace, s, x0 + a, x0 + a + 1.9, 0, 0.8 + dice() * 0.7, z, { uv: lacePart(LACE.ivy) })
    }
    const plinth = kind === 'new' || kind === 'tower' ? 0 : dice() > 0.35 ? 0.28 + dice() * 0.5 : 0
    const sole: Style = dice() > 0.5 ? { tint: paint.clone().multiplyScalar(0.66), finish: FINISH.render, age } : { tint: pick(hues('#A9A294', '#8F8A80', '#C2B69E')), finish: dice() > 0.5 ? FINISH.stone : FINISH.pebble, age }
    const groundBay = (s: Side, x0: number, x1: number, /** a window, not a bare piece of wall */ sure = false) => {
      const c = (x0 + x1) / 2
      const w = x1 - x0
      if (trade(s, c)) return flat(walls, s, x0, x1, 0, base, 0, foot)
      if (kind === 'tower' || (kind === 'new' && s.front)) return windowIn(s, x0, x1, 0, base, sure || dice() > 0.3 ? CELL.tall : CELL.plain, foot, 0.2)
      if (kind === 'public') return windowIn(s, x0, x1, 0, base, dice() > 0.2 ? CELL.band : CELL.plain, foot)
      const r1 = sure ? 0.5 + dice() * 0.5 : dice()
      const look = s.front || s.back
      if (r1 < (look ? 0.12 : 0.4) || kind === 'shed') {
        if (r1 < 0.1) windowIn(s, x0, x1, 0, base, CELL.service, foot)
        else {
          flat(walls, s, x0, x1, 0, base, 0, foot)
          stain(s, x0 + 0.05, 0.02, 2.4, w - 0.1, CELL.damp, foot)
          const what = dice()
          if (s.close && s.street < 14 && kind !== 'shed') {
            if (what < 0.4) box(s, c - 0.45, c + 0.45, 0.12, 1.3, 0, 0.26, bare(STEEL), { cell: CELL.cupboard, tint: WHITE, finish: FINISH.bare })
            else if (what < 0.62) flat(walls, s, c - 0.9, c + 0.9, 0.1, 1.35, 0.05, { ...foot, cell: CELL.meters, uv: part(CELL.meters, 0, 0, M, 2.2) })
          }
        }
      } else {
        const cell = kind === 'low' ? pick(std) : pick([CELL.barred, CELL.half, CELL.open, CELL.shut, CELL.slide, CELL.barred])
        windowIn(s, x0, x1, 0, base, cell, foot)
        if (s.close && dice() < 0.5 && w > 2.5 && cell !== CELL.leaves && cell !== CELL.barred) flat(lace, s, c - 0.78, c + 0.78, 0.94, 2.36, framed ? 0.14 : 0.07, { uv: lacePart(LACE.grille), tint: barsC.tint })
        if (dice() < 0.22) cooler(s, x1 - 0.95, 2.3)
        else if (s.close && dice() < 0.3) stain(s, x0 + 0.05, 0.02, 0.9, w - 0.1, CELL.damp, foot)
      }
      if (s.close && plinth && kind !== 'shed') box(s, x0, x1, 0, plinth, 0, 0.03, sole, undefined, false)
      green(s, x0, x1)
    }

    /** the wall that the walk begins at. The door, and what is behind it, are of lobby.ts */
    const homeWall = (s: Side, hx: number) => {
      const fit = Math.min(1, (base - 0.2) / 2.9)
      const [l, e, h1, eaves] = [hx + GAP.l, hx + GAP.r, GAP.h * fit, 2.74 * fit]
      const [wl, wr] = [Math.max(0, hx - 1.75), Math.min(s.n, hx + 1.75)]
      // how much of the house is behind the door
      let deep = 0
      for (let z = 0.6; z < 5.9 && [-1.6, 0, 1.75].every((x) => inside(p2(s, hx + x, -z), ring)); z += 0.15) deep = z - 0.1
      const clear = (way1: 1 | -1) => {
        let x = 1.75
        while (hx + x * way1 > 0.1 && hx + x * way1 < s.n - 0.1 && x < 9 && !trade(s, hx + (x + 0.2) * way1)) x += 0.1
        return x
      }
      const [freeL, freeR] = [clear(-1), clear(1)]
      flat(walls, s, wl, l, 0, base, 0, foot)
      flat(walls, s, e, wr, 0, base, 0, foot)
      flat(walls, s, l, e, h1, base, 0, foot)
      const t = GAP.thick
      const side1: Style = { tint: WHITE, finish: FINISH.render, age: 0.2, shade: [0.85, 0.7, 0.7, 0.85] }
      walls.quad(s.at(l, 0, 0), s.at(l, 0, -t), s.at(l, h1, -t), s.at(l, h1, 0), side1)
      walls.quad(s.at(e, 0, -t), s.at(e, 0, 0), s.at(e, h1, 0), s.at(e, h1, -t), side1)
      walls.quad(s.at(l, h1, -t), s.at(e, h1, -t), s.at(e, h1, 0), s.at(l, h1, 0), side1)
      if (deep <= 1.6) flat(walls, s, l, e, 0, h1, -t - 0.3, { cell: CELL.lobby, uv: part(CELL.lobby, 0.4, 0, 2.7, 2.45), who: 0.1 })
      // the way in is faced with stone, whatever the rest of the wall is
      const stone: Style = { tint: pick(hues('#DCCFB4', '#D6CBB6', '#E2D8C4')), finish: FINISH.stone, age: 0.35 }
      const [z, a, b1] = [0.045, Math.max(0.02, hx - 1.72), Math.min(s.n - 0.02, hx + 1.72)]
      box(s, a, l, 0, eaves, 0, z, stone, undefined, false)
      box(s, e, b1, 0, eaves, 0, z, stone, undefined, false)
      box(s, l, e, h1, eaves, 0, z, stone)
      // the slab over it, its corners rounded, tin along its edge
      const [c0, c1, d, y0, y1] = [Math.max(-0.1, hx - 2), Math.min(s.n + 0.1, hx + 2.05), 1.3, eaves, eaves + 0.15]
      const line = bow([p2(s, c0, 0), p2(s, c0, d), p2(s, c1, d), p2(s, c1, 0)], [0, 0.32, 0.32, 0])
      walls.level(line, y0, false, { tint: SOFFIT, finish: FINISH.render, age: 0.35, shade: [0.95, 0.95, 0.95, 0.95] })
      walls.level(line, y1, true, { tint: CONCRETE, finish: FINISH.deck, age: 0.8 })
      line.slice(1).forEach((q, j) => {
        const p = line[j]
        const from = (j * 0.5) % 2.4
        walls.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], { ...plain, tint: WHITE, age: Math.max(0.35, age), cell: CELL.dripWide, uv: part(CELL.dripWide, from, 2.5, from + 0.5, M) })
        const o2 = (v: P2): P2 => [v[0] + s.o[0] * 0.012, v[1] + s.o[1] * 0.012]
        const [p3, q3] = [o2(p), o2(q)]
        walls.quad([p3[0], y1 - 0.025, p3[1]], [q3[0], y1 - 0.025, q3[1]], [q3[0], y1 + 0.02, q3[1]], [p3[0], y1 + 0.02, p3[1]], bare(GREY))
      })
      // the wall on both sides of it: room for the boxes first, then the windows of whoever lives there
      for (const [from, to1, room] of [[0, wl, true], [wr, s.n, false]] as const) {
        const long = to1 - from
        if (long < 0.05) continue
        const keep = Math.min(long, room && freeL > 3.1 ? 2.75 : 0.25)
        if (long - keep < 1.9) {
          if (long > 1.3 && !trade(s, (from + to1) / 2)) {
            windowIn(s, from, to1, 0, base, CELL.bath, foot)
            if (base > 2.9 && long > 1.5) cooler(s, (from + to1) / 2 - 0.42, base - 0.75)
          } else flat(walls, s, from, to1, 0, base, 0, foot)
          if (plinth) box(s, from, to1, 0, plinth, 0, 0.03, sole, undefined, false)
          stain(s, from + 0.05, plinth + 0.02, 1.2, long - 0.1, CELL.damp, foot)
          continue
        }
        const [k0, k1] = room ? [to1 - keep, to1] : [from, from + keep]
        flat(walls, s, k0, k1, 0, base, 0, foot)
        if (plinth) box(s, k0, k1, 0, plinth, 0, 0.03, sole, undefined, false)
        const [r0, r1] = room ? [from, to1 - keep] : [from + keep, to1]
        const many = Math.max(1, Math.round((r1 - r0) / M))
        for (let x = 0; x < many; x++) groundBay(s, r0 + (x * (r1 - r0)) / many, r0 + ((x + 1) * (r1 - r0)) / many, true)
      }
      const H = home as Home
      H.front = { paint: `#${paint.getHexString()}`, base: base / fit, left: hx, right: s.n - hx, freeL, freeR, deep, upstairs: levels > 1, way: Math.max(1.2, far(H.at, H.foot) - 0.1), canopy: 2.74, fit } satisfies Front
      porch.set(...s.at(hx, 2.5 * fit, 0.62))
    }
    if (!stilts)
      for (const s of sides) {
        if (s.n < 0.05) continue
        const n = s.n < 1.7 ? 0 : bays(s)
        if (!n) {
          flat(walls, s, 0, s.n, 0, base, 0, foot)
          continue
        }
        const hx = home ? (home.at[0] - s.l[0]) * s.e[0] + (home.at[1] - s.l[1]) * s.e[1] : 0
        if (home && s.o[0] * home.out[0] + s.o[1] * home.out[1] > 0.95 && hx > 0 && hx < s.n && Math.abs((home.at[0] - s.l[0]) * s.o[0] + (home.at[1] - s.l[1]) * s.o[1]) < 0.3) {
          homeWall(s, hx)
          continue
        }
        const w = s.n / n
        for (let x = 0; x < n; x++) {
          const [x0, x1] = [x * w, (x + 1) * w]
          const c = (x0 + x1) / 2
          if (athome(s.at(c, 0), 1.9 + w / 2)) flat(walls, s, x0, x1, 0, base, 0, foot)
          else if (s === main && doors.has(x) && !trade(s, c) && !athome(s.at(c, 0), 6)) entrance(s, x0, x1)
          else groundBay(s, x0, x1, s.street < 16 && athome(s.at(c, 0), 8))
        }
      }
    else {
      // ---- open columns: the garden and the cars are seen between them, the stairs come down in the middle
      const into: P2 = [-main.o[0], -main.o[1]]
      const shut = stilts === 1 ? behind(ring, p2(main, main.n / 2, -5.4), into) : []
      const back = shut.length > 2 && Math.abs(shut.reduce((a, p, j) => a + p[0] * shut[(j + 1) % shut.length][1] - shut[(j + 1) % shut.length][0] * p[1], 0) / 2) > 25 ? shut : []
      walls.level(ring, base - 0.12, false, { tint: SOFFIT, finish: FINISH.render, age, shade: [0.8, 0.8, 0.8, 0.8] })
      walls.level(ring, 0.03, true, { tint: pick(hues('#CFC8BA', '#C4BBAA', '#BFBBB2')), finish: FINISH.floor, age: 0.5 })
      const sideOf = (p: P2, q: P2): Side => {
        const n = far(p, q) || 0.001
        const e: P2 = [(p[0] - q[0]) / n, (p[1] - q[1]) / n]
        const o: P2 = [-e[1], e[0]]
        const c: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
        return { l: q, e, o, n, street: 99, front: false, back: false, close: detail === 2 && onLine(c, path).d < 30, at: (x, y, z = 0) => [q[0] + e[0] * x + o[0] * z, y, q[1] + e[1] * x + o[1] * z] }
      }
      back.forEach((p, j) => {
        const s = sideOf(p, back[(j + 1) % back.length])
        const n = s.n < 1.7 ? 0 : Math.max(1, Math.round(s.n / M))
        if (!n) return flat(walls, s, 0, s.n, 0, base, 0, foot)
        for (let x = 0; x < n; x++) dice() > 0.42 ? windowIn(s, (x * s.n) / n, ((x + 1) * s.n) / n, 0, base, pick([CELL.barred, CELL.half, CELL.service]), foot) : flat(walls, s, (x * s.n) / n, ((x + 1) * s.n) / n, 0, base, 0, foot)
      })
      const taken: [number, number][] = []
      const w = main.n / count
      for (const x of doors) {
        const [x0, x1, z0] = [x * w, (x + 1) * w, -1.3]
        let z1 = -5.6
        while (z1 < -2.4 && !(inside(p2(main, x0 + 0.1, z1), ring) && inside(p2(main, x1 - 0.1, z1), ring))) z1 += 0.6
        taken.push([x0, x1])
        entrance({ ...main, n: 0 }, x0, x1, z0)
        for (const [a, e] of [[p2(main, x0, z0), p2(main, x0, z1)], [p2(main, x1, z1), p2(main, x1, z0)], [p2(main, x0, z1), p2(main, x1, z1)]]) flat(walls, sideOf(a, e), 0, far(a, e), 0, base, 0, foot)
      }
      const round = dice() > 0.7
      const col: Style = { ...plain, tint: paint.clone().lerp(CONCRETE, 0.35) }
      const post = (s: Side, x: number, z: number) => {
        const c = p2(s, x, z)
        if (!inside(c, ring) || (back.length && inside(c, back))) return
        const t = alongMain(c)
        const dz = (c[0] - main.l[0]) * main.o[0] + (c[1] - main.l[1]) * main.o[1]
        if (taken.some(([a, e]) => t > a - 0.3 && t < e + 0.3 && dz < -0.9 && dz > -6)) return
        if (!round || detail < 2) return box({ ...s, n: 0 }, x - 0.14, x + 0.14, 0, base, z - 0.24, z + 0.24, col, undefined, false)
        for (let a = 0; a < 10; a++) {
          const [u, v] = [(a / 10) * 6.2832, ((a + 1) / 10) * 6.2832]
          walls.quad(s.at(x + Math.sin(u) * 0.17, 0, z + Math.cos(u) * 0.17), s.at(x + Math.sin(v) * 0.17, 0, z + Math.cos(v) * 0.17), s.at(x + Math.sin(v) * 0.17, base, z + Math.cos(v) * 0.17), s.at(x + Math.sin(u) * 0.17, base, z + Math.cos(u) * 0.17), col)
        }
      }
      for (const s of sides) {
        if (s.n < 1.4) continue
        const n = Math.max(1, Math.round(s.n / 3.6))
        for (let x = 0; x < n; x++) post(s, 0.3 + ((s.n - 0.6) * x) / n, -0.34)
      }
      if (detail) for (let x = 2; x < main.n - 1; x += 4.6) for (let z = -5; z > -16; z -= 4.8) post(main, x, z)
      // the cars of whoever lives above
      if (d0 < 60)
        for (let x = 1.5; x < main.n - 1.2; x += 2.6) {
          if (taken.some(([a, e]) => x > a - 1.2 && x < e + 1.2) || dice() > 0.62) continue
          const c = p2(main, x, -2.7)
          if (![[-0.9, -0.4], [0.9, -0.4], [-0.9, -4.8], [0.9, -4.8]].every(([a, z]) => inside(p2(main, x + a, z), ring) && !(back.length && inside(p2(main, x + a, z), back)))) continue
          cars.push(placed(c[0], 0.05, c[1], Math.atan2(-main.o[1], main.o[0]) + (dice() > 0.3 ? 0 : Math.PI), 0.98, 1 + dice() * 0.12, 1.76))
        }
      if (d0 < 32 && bikes.length < 26) for (let x = 0.9; x < main.n - 1; x += 1.1) {
        if (dice() > 0.3 || taken.some(([a, e]) => x > a - 0.5 && x < e + 0.5)) continue
        const at = p2(main, x, back.length ? -4.6 : -5)
        if (cars.some((m) => Math.hypot(m.elements[12] - at[0], m.elements[14] - at[1]) < 2.9) || !inside(p2(main, x, -5.9), ring)) continue
        bikes.push(placed(at[0], 0.04, at[1], Math.atan2(main.o[0], main.o[1]) + (dice() - 0.5) * 0.5 + (dice() > 0.5 ? Math.PI : 0), 0.82 + dice() * 0.2))
      }
      if (detail === 2) for (const s of sides) if (s.close && s.n > 5 && s !== main && dice() > 0.35) for (let x = 0.4; x < s.n - 2; x += 1.7) if (dice() > 0.3) flat(lace, s, x, x + 1.8, 0, 0.75 + dice() * 0.5, -0.05 - dice() * 0.4, { uv: lacePart(LACE.ivy) })
    }

    // ---- what was hung on the walls since they were built: drains, cables
    for (const s of sides) {
      if (!s.close || s.n < 3 || kind === 'shed' || kind === 'tower') continue
      const at = home && s.street < 25 ? (home.at[0] - s.l[0]) * s.e[0] + (home.at[1] - s.l[1]) * s.e[1] : -99
      const free1 = (x: number) => Math.abs(x - at) > 3.2 && !trade(s, x)
      const tint = pick([PIPE, WHITE, paint])
      const foot1 = stilts ? base - 0.3 : 0.12
      for (const x of [0.16, s.n - 0.16]) if (dice() < (kind === 'new' ? 0.25 : 0.62) && free1(x)) drain(s, x, foot1, top - lip * 0.6, tint)
      if (kind === 'new' || kind === 'late') continue
      // whoever ordered a line got one straight down the wall, and nobody took the old ones away
      for (let j = Math.floor(s.n / 7 + dice() * 2); j > 0; j--) {
        // between two windows, never over one
        const many1 = bays(s)
        const [k1, dx, to1] = [1 + Math.floor(dice() * (many1 - 1)), (dice() - 0.5) * 0.12, base - 0.24]
        const x = (k1 * s.n) / many1
        if (corner.get(s) || k1 >= many1 || !free1(x)) continue
        const bend1 = to1 + (top - to1) * (0.3 + dice() * 0.5)
        wire(s, [x, top], [x + dx * 0.3, bend1], 0, 0.013)
        wire(s, [x + dx * 0.3, bend1], [x + dx, to1], 0, 0.013)
      }
      // cables go from one end of the wall to the other, or not at all
      if (at > -3 && at < s.n + 3 || Array.from({ length: Math.ceil(s.n) }, (_, x) => trade(s, x + 0.5)).some(Boolean)) continue
      const cables = Math.floor(dice() * 3.4)
      const held = Math.max(1, Math.round(s.n / 2.4))
      for (let j = 0; j < cables; j++) for (let x = 0; x < held; x++) {
        const y = base - 0.24 - j * 0.04
        wire(s, [(x * s.n) / held, y], [((x + 1) * s.n) / held, y], 0.015 + dice() * 0.07)
      }
    }

    // ---- and the walls that are seen from further off: the same things, each of a face or two
    const from1 = stilts ? base : 0
    for (const s of sides) {
      if (!s.seen || kind === 'shed') continue
      const [glassy, tint] = [kind === 'tower' || kind === 'public', [PIPE, WHITE, paint, GREY][Math.floor(dice2() * 4)]]
      const old = kind !== 'new' && kind !== 'late'
      // what the rain washed down from the edge of the roof, in some places more
      if (old || glassy) for (let x = 0; x < s.n - 0.5; x += M) if (dice2() < 0.7 && !corner.get(s)) {
        const [e, tall] = [Math.min(s.n, x + M), 0.8 + dice2() * 1.7]
        if (e - x > 0.9) flat(walls, s, x + 0.01, e - 0.01, top - lip * 0.2 - Math.min(tall, lip + 0.95), top - 0.02, 0.012, { ...skin, age: Math.max(0.5, age), cell: CELL.dripWide, uv: part(CELL.dripWide, 0, M - tall, e - x, M) })
      }
      if (s.close || glassy) continue
      const many = bays(s)
      const line = (x: number, y0: number, y1: number, wide: number, z: number, o: Style) => flat(walls, s, x - wide / 2, x + wide / 2, y0, y1, z, o)
      const pipe = (x: number, y0: number, y1: number) => {
        box(s, x - 0.05, x + 0.05, y0, y1, 0.03, 0.13, bare(tint), undefined, false)
      }
      for (const x of [0.18, s.n - 0.18]) if (dice2() < 0.62) pipe(x, from1 + 0.1, top - lip * 0.6)
      // the drains of the kitchens, between two rows of windows, with an arm to every floor
      if (old && many > 2 && dice2() < 0.7) {
        const x = ((1 + Math.floor(dice2() * (many - 1))) * s.n) / many
        pipe(x, from1 + 0.1, top - lip - 0.3)
        for (let fl = 1; fl < levels; fl++) if (dice2() < 0.75) flat(walls, s, x, x + 0.55, base + (fl - 1) * step + 0.32, base + (fl - 1) * step + 0.4, 0.06, bare(tint))
      }
      if (old) for (let j = Math.floor(s.n / 6 + dice2() * 1.6); j > 0; j--) {
        const k1 = 1 + Math.floor(dice2() * (many - 1))
        if (k1 < many) line((k1 * s.n) / many + (dice2() - 0.5) * 0.3, base + (top - base) * dice2() * 0.4, top, 0.045, 0.02, bare(CABLE))
      }
      // the line of every floor's slab, where the plaster cracked along it
      if (kind !== 'new' && dice2() < (mute.has(s) ? 0.9 : 0.5)) for (let fl = 1; fl < levels; fl++) flat(walls, s, 0.02, s.n - 0.02, base + (fl - 1) * step - 0.1, base + (fl - 1) * step + 0.08, 0.014, { ...skin, tint: paint.clone().multiplyScalar(0.72), finish: FINISH.render, age: 1 })
      // machines that were hung on it one by one, each with its hose and what drips from it
      if (old && detail) for (let j = 0; j < many; j++) for (let fl = 1; fl < levels; fl++) if (dice2() < (mute.has(s) ? 0.2 : 0.06)) {
        const [x, y] = [((j + 0.5) * s.n) / many - 0.42, base + (fl - 1) * step + 0.18]
        if (x < 0.3 || x + 1 > s.n || corner.get(s)) continue
        cooler(s, x, y)
        line(x + 0.92, Math.max(from1, y - 1 - dice2() * 4), y + 0.4, 0.05, 0.03, bare(CONCRETE))
        flat(walls, s, x - 0.2, x + 1, y - 1.5, y - 0.03, 0.017, { ...skin, age: 0.8, cell: CELL.drip, uv: part(CELL.drip, 0.95, 1.4, 2.15, 2.9) })
      }
      // the holes that let the air into the kitchens, each with what it left under it
      if (old) for (let j = 0; j < many; j++) if (dice2() < 0.34) for (let fl = 1; fl < levels; fl++) {
        const [x, y] = [((j + 0.88) * s.n) / many, base + fl * step - 0.62]
        if (x < s.n - 0.3) line(x, y, y + 0.17, 0.17, 0.02, bare(CABLE))
        if (dice2() < 0.4 && x < s.n - 0.8 && x > 0.8) flat(walls, s, x - 0.6, x + 0.6, y - 1.5, y - 0.02, 0.016, { ...skin, age: 0.8, cell: CELL.drip, uv: part(CELL.drip, 0.95, 1.4, 2.15, 2.9) })
      }
    }

    // ---- the roof
    if (tiled) {
      const [a0, a1, b0, b1] = [bx.a0 - 0.35, bx.a1 + 0.35, bx.b0 - 0.35, bx.b1 + 0.35]
      const long = a1 - a0 > b1 - b0
      const hip = roll(i + 0.9) > 0.35 ? half : 0.02
      const y = top - 0.05
      const v = (a: number, c: number, h1: number): P3 => { const p = bx.at(a, c); return [p[0], h1, p[1]] }
      const [r0, r1] = long ? [v(a0 + hip, (b0 + b1) / 2, y + rise), v(a1 - hip, (b0 + b1) / 2, y + rise)] : [v((a0 + a1) / 2, b0 + hip, y + rise), v((a0 + a1) / 2, b1 - hip, y + rise)]
      const [A, B, C, D] = [v(a0, b0, y), v(a1, b0, y), v(a1, b1, y), v(a0, b1, y)]
      const tile: Style = { tint: pick(hues('#B4573A', '#A94F36', '#BE6A48', '#9C4A35')), finish: FINISH.roof, age }
      const gable: Style = hip > 0.1 ? tile : skin
      if (long) walls.quad(B, A, r0, r1, tile), walls.quad(D, C, r1, r0, tile), walls.quad(A, D, r0, r0, gable), walls.quad(C, B, r1, r1, gable)
      else walls.quad(A, D, r1, r0, tile), walls.quad(C, B, r0, r1, tile), walls.quad(B, A, r0, r0, gable), walls.quad(D, C, r1, r1, gable)
      walls.level([bx.at(a0, b0), bx.at(a1, b0), bx.at(a1, b1), bx.at(a0, b1)], y, false, { tint: WHITE, finish: FINISH.bare, shade: [0.6, 0.6, 0.6, 0.6] })
      if (detail && roll(i + 0.2) > 0.5) boilers.push(placed(...(bx.at((a0 + a1) / 2 + half * 0.2, (b0 + b1) / 2) as [number, number]).reduce<number[]>((l, c, j) => (j ? [...l, y + rise - 0.35, c] : [c]), []) as P3, 0.05, 0.9))
      return
    }
    let deck = top - lip + 0.04
    if (kind === 'shed') return void walls.level(ring, top - 0.02, true, { tint: pick(hues('#B9B4AA', '#A7A49C', '#9FA8A4')), finish: FINISH.tin, age })
    const wash: Style = { tint: pick(hues('#D5D2CA', '#E3E0D8', '#C8C3B8', '#DAD3C6')), finish: FINISH.deck, age }
    walls.level(ring, deck, true, wash)
    if (kind === 'low' && levels === 1 && area < 60) return
    let on = ring
    if (crown) {
      // the smaller storey on the roof: set in from every side
      const inn = ring.map((p): P2 => [mids[0] + (p[0] - mids[0]) * 0.74, mids[1] + (p[1] - mids[1]) * 0.74])
      if (inside(mids, ring) && inn.every((p) => inside(p, ring))) {
        on = inn
        inn.forEach((p, j) => {
          const q = inn[(j + 1) % inn.length]
          const n = far(p, q)
          if (n < 0.05) return
          const e: P2 = [(p[0] - q[0]) / n, (p[1] - q[1]) / n]
          const s: Side = { l: q, e, o: [-e[1], e[0]], n, street: 99, front: false, back: false, close: false, at: (x, y, z = 0) => [q[0] + e[0] * x - e[1] * z, y, q[1] + e[1] * x + e[0] * z] }
          const m = n < 1.7 ? 1 : Math.round(n / M) || 1
          for (let x = 0; x < m; x++) flat(walls, s, (x * n) / m, ((x + 1) * n) / m, deck, h, 0, { ...skin, finish: FINISH.render, cell: n < 1.7 ? CELL.plain : pick([CELL.door, CELL.open, CELL.plain, CELL.doorHalf]), who: lit() })
        })
        deck = h
        walls.level(inn, h, true, wash)
      }
    }
    const boxed = boxOf(on, 1)
    const [ca, cb] = [(boxed.a0 + boxed.a1) / 2, (boxed.b0 + boxed.b1) / 2]
    const heart = boxed.at(ca, cb)
    const flatSide = (c: P2): Side => ({ l: c, e: boxed.e, o: boxed.o, n: 0, street: 99, front: false, back: false, close: false, at: (x, y, z = 0) => [c[0] + boxed.e[0] * x + boxed.o[0] * z, y, c[1] + boxed.e[1] * x + boxed.o[1] * z] })
    if (levels > 1 && area > 80 && inside(heart, on)) {
      const s = flatSide(heart)
      const [w, d] = [1.5 + roll(i) * 0.7, 1.3 + roll(i + 0.4) * 0.8]
      box(s, -w, w, deck, deck + 2.3, -d, d, { ...plain, cell: CELL.plain }, { ...plain, cell: CELL.service, uv: part(CELL.service, 0, 0, 2.4, 2.9) }, false)
      if (kind === 'tower' || levels > 6) box(s, -w * 0.7, w * 0.7, deck + 2.3, deck + 4, -d * 0.8, d * 0.8, plain, undefined, false)
    }
    // the roofs of the city: sun boilers in rows, aerials, a pergola, the machines of the new ones
    const free = (c: P2, r: number) => inside(c, on) && onLine(c, [...on, on[0]]).d > r && (levels < 2 || far(c, heart) > 2.9)
    if (kind !== 'tower' && kind !== 'public') {
      const want = Math.min(detail === 2 ? 14 : detail ? 9 : d0 < 210 ? 4 : 2, Math.max(1, Math.round((area / 78) * Math.min(5, levels - (stilts ? 1 : 0)) * (kind === 'new' ? 0.35 : 0.72))))
      let got = 0
      const [du, dv] = [2.15, 2.7]
      const from = roll(i + 0.55) * 3
      for (let v = boxed.b0 + 1.6 + from * 0.4; v < boxed.b1 - 1 && got < want; v += dv) for (let u = boxed.a0 + 1.6; u < boxed.a1 - 1 && got < want; u += du) {
        const c = boxed.at(u, v)
        if (!free(c, 1.25) || dice() > 0.8) continue
        boilers.push(placed(c[0], deck, c[1], 0.12 + (dice() - 0.5) * 0.12, 0.95 + dice() * 0.15))
        got++
      }
    }
    // and what gathers on a roof: sheets of tar over old leaks, pipes laid any way, tanks, stubs of vents, forgotten machines
    if (d0 < (small ? 60 : 130) && area > 50) {
      const [u0, v0, lu, lv] = [boxed.a0, boxed.b0, boxed.a1 - boxed.a0, boxed.b1 - boxed.b0]
      const spot = (r: number): P2 | null => { for (let j = 0; j < 5; j++) { const c = boxed.at(u0 + dice2() * lu, v0 + dice2() * lv); if (inside(c, on) && onLine(c, [...on, on[0]]).d > r && far(c, heart) > r + 1.2) return c } return null }
      const tar = hues('#5A5854', '#6B6862', '#8C8880', '#F4F2EC')
      const sheets = Math.min(9, Math.round(area / (kind === 'new' ? 110 : 42)))
      for (let j = 0; j < sheets; j++) {
        const [w, d] = [0.5 + dice2() * 1.1, 0.8 + dice2() * 1.9]
        const c = spot(Math.max(w, d) + 0.25)
        if (!c) continue
        const f1 = flatSide(c)
        const y = deck + 0.02 + j * 0.004
        walls.quad(f1.at(-w, y, d), f1.at(w, y, d + (dice2() - 0.5) * 0.3), f1.at(w + (dice2() - 0.5) * 0.3, y, -d), f1.at(-w, y, -d), { tint: tar[Math.floor(dice2() * 3.99)], finish: FINISH.deck, age: 1 })
      }
      // water and lines go along the roof to the shaft in its middle
      if (levels > 1) for (let j = 0; j < Math.min(5, 1 + area / 90); j++) {
        const c = spot(0.6)
        if (!c) continue
        const f1 = flatSide(c)
        const du = (heart[0] - c[0]) * boxed.e[0] + (heart[1] - c[1]) * boxed.e[1]
        const [x0, x1] = [Math.min(0, du), Math.max(0, du)]
        if (inside(p2(f1, du, 0), on)) box(f1, x0, x1, deck + 0.05, deck + 0.11, -0.03, 0.03, bare([WHITE, GREY, INK][Math.floor(dice2() * 3)]), undefined, false)
      }
      for (let j = 0; j < 2 + area / 80; j++) {
        const c = spot(0.5)
        if (c) box(flatSide(c), -0.09, 0.09, deck, deck + 0.35 + dice2() * 0.5, -0.09, 0.09, bare([CONCRETE, GREY, PIPE][Math.floor(dice2() * 3)]), undefined, false)
      }
      if (kind !== 'new' && kind !== 'tower') {
        for (let j = 0; j < 1 + area / 200; j++) {
          const c = dice2() < 0.75 ? spot(1.1) : null
          if (!c) continue
          // a tank on its stand
          const [f1, w] = [flatSide(c), 0.45 + dice2() * 0.3]
          box(f1, -w, w, deck + 0.3, deck + 1.3 + dice2() * 0.4, -w, w, bare([WHITE, TANK, GREY][Math.floor(dice2() * 2.6)]))
          box(f1, -w - 0.1, w + 0.1, deck, deck + 0.3, -w - 0.1, w + 0.1, bare(CONCRETE), undefined, false)
        }
        for (let j = 0; j < 1 + area / 130; j++) {
          const c = spot(0.8)
          if (c) box(flatSide(c), -0.42, 0.42, deck + 0.08, deck + 0.68, -0.17, 0.17, bare(STEEL), { cell: CELL.cooler, uv: part(CELL.cooler, 0, 0.5, M, 2.6) }, false)
        }
        const c = spot(0.9)
        if (c) flat(lace, flatSide(c), -0.4, 0.4, deck + 0.02, deck + 0.95, 0, { uv: lacePart(LACE.dish) })
      }
    }
    if (detail && kind !== 'new' && kind !== 'tower') for (let j = 0; j < 2; j++) {
      const c = boxed.at(boxed.a0 + 1 + dice() * (boxed.a1 - boxed.a0 - 2), boxed.b0 + 1 + dice() * (boxed.b1 - boxed.b0 - 2))
      if (dice() > 0.6 || !inside(c, on)) continue
      flat(lace, flatSide(c), -0.9, 0.9, deck, deck + 2.6 + dice() * 1.2, 0, { uv: lacePart(LACE.aerial), tint: GREY })
    }
    if (detail && levels > 2 && (kind === 'new' || kind === 'late' || dice() < 0.22)) {
      const c = boxed.at(boxed.a0 + 2.6, boxed.b1 - 2.4)
      const s = flatSide(c)
      if ([[-1.7, -1.4], [1.7, -1.4], [1.7, 1.4], [-1.7, 1.4]].every(([x, z]) => { const p = s.at(x, 0, z); return inside([p[0], p[2]], on) })) {
        const o = bare(kind === 'new' ? GREY : pick(hues('#8A6A48', '#EFEBE0')))
        for (const x of [-1.7, 1.6]) for (const z of [-1.4, 1.3]) box(s, x, x + 0.1, deck, deck + 2.35, z, z + 0.1, o, undefined, false)
        for (let x = -1.8; x < 1.8; x += 0.42) box(s, x, x + 0.07, deck + 2.35, deck + 2.47, -1.6, 1.6, o)
      }
    }
    if (kind === 'new' || kind === 'tower' || kind === 'public') for (let j = 0; j < 7; j++) {
      const c = boxed.at(ca + (j - 3) * 1.25, boxed.b0 + 1.8)
      if (free(c, 0.9)) box(flatSide(c), -0.45, 0.45, deck + 0.1, deck + 0.95, -0.2, 0.2, bare(STEEL), { cell: CELL.cooler, uv: part(CELL.cooler, 0, 0.5, M, 2.6) }, false)
    }
  }

  /** the school's own houses keep their own walls: classrooms behind bands of windows */
  function schoolHouse(ring: P2[], told: number | null, measured: number | undefined, away: number, i: number) {
    const floors = Math.max(1, told ?? (measured ? Math.round(measured / FLOOR) : 2))
    const h = measured && measured / floors > 2.6 && measured / floors < 5.2 ? measured : floors * 3.5 + 0.7
    heights.set(i, h)
    const base = Math.min(FLOOR + 0.1, h)
    const c = new THREE.Color('#FBF8F0')
    let run = Math.floor(roll(i + 9) * 4) * 3.1
    ring.forEach((p, j) => {
      const q = ring[(j + 1) % ring.length]
      const n = far(p, q)
      if (n < 0.05) return
      const bays = Math.max(1, Math.round(n / 3.1))
      const [u0, u1] = n < 1.7 ? [0, 0.02] : [run / 12.4, run / 12.4 + bays / 4]
      run += bays * 3.1
      own.walls.quad([q[0], 0, q[1]], [p[0], 0, p[1]], [p[0], base, p[1]], [q[0], base, q[1]], [[u1, 0], [u0, 0], [u0, 1], [u1, 1]], c, away)
      if (h > base) own.walls.quad([q[0], base, q[1]], [p[0], base, p[1]], [p[0], h, p[1]], [q[0], h, q[1]], [[u1, 0], [u0, 0], [u0, Math.max(1, floors - 1)], [u1, Math.max(1, floors - 1)]], c, away)
      const [ix, iz] = [(p[1] - q[1]) / n, (q[0] - p[0]) / n]
      const [pi, qi] = [[p[0] + ix * 0.2, p[1] + iz * 0.2], [q[0] + ix * 0.2, q[1] + iz * 0.2]]
      own.roofs.quad([q[0], h, q[1]], [p[0], h, p[1]], [pi[0], h, pi[1]], [qi[0], h, qi[1]], null, new THREE.Color('#F2EFE8'), away)
      own.roofs.quad([pi[0], h - 0.7, pi[1]], [qi[0], h - 0.7, qi[1]], [qi[0], h, qi[1]], [pi[0], h, pi[1]], null, c, away)
    })
    const roof = new THREE.Color(roll(i + 2) > 0.5 ? '#D6D3CC' : '#E4E1DA')
    walls.level(ring, h - 0.7, true, { tint: roof, finish: FINISH.deck, age: 0.5 })
  }

  // a few houses at a time, so that no frame waits for the whole street
  let since = performance.now()
  for (const [i, b] of plan.base.buildings.entries()) {
    raise(b, i)
    if (performance.now() - since < 14) continue
    yield
    since = performance.now()
  }
  yield

  // ---- all of it as a few meshes
  const depth = depthOf()
  const add = (g: THREE.BufferGeometry, m: THREE.Material, shade: THREE.Material | null = depth) => {
    const o = new THREE.Mesh(g, m)
    o.castShadow = !!shade
    o.receiveShadow = true
    if (shade) o.customDepthMaterial = shade as THREE.MeshDepthMaterial
    o.frustumCulled = false
    group.add(o)
    return o
  }
  if (walls.count) add(walls.done(), wallSkin(small, porch))
  yield
  if (lace.count) {
    const l = laceSkin()
    add(lace.done(false), l.skin, l.depth)
  }
  if (panes.count) add(panes.done(false), rising(new THREE.MeshStandardMaterial({ color: '#B9CBCB', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })), null)
  if (own.walls.at.length) {
    const light = { side: THREE.DoubleSide, vertexColors: true, envMapIntensity: 0.55 }
    const skin = rising(new THREE.MeshStandardMaterial({ ...light, roughness: 1, ...facade('school', plan.school.id === '30015' ? '#E3BE4C' : '#7F9CC0') }))
    const [before, key] = [skin.onBeforeCompile, skin.customProgramCacheKey()]
    skin.onBeforeCompile = (sh, three) => {
      before.call(skin, sh, three)
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `{
  vec2 room = floor(vEmissiveMapUv * vec2(4.0, 1.0));
  float who = fract(sin(dot(room, vec2(12.9898, 78.233))) * 43758.5453);
  totalEmissiveRadiance *= texture2D(emissiveMap, vEmissiveMapUv).rgb * step(who, 0.22 * night) * (0.7 + 1.1 * fract(who * 57.0));
}`)
    }
    skin.customProgramCacheKey = () => `school ${key}`
    add(own.walls.done(), skin)
    add(own.roofs.done(), rising(new THREE.MeshStandardMaterial({ ...light, roughness: 0.95 })))
  }
  if (bikes.length) {
    const { m, shine } = thingSkin()
    set.many(MODELS.bike(), m, bikes, { colours: bikes.map((_, i) => new THREE.Color(['#FFFFFF', '#FFD9C9', '#C9E6FF', '#E7FFD0'][i % 4])) })
    shine()
  }
  set.many(boiler(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), boilers)
  // the cars under the houses are set down with those of the street
  keepFor(set, cars.map((m, i) => { const e = m.elements; return { x: e[12], y: e[13], z: e[14], turn: Math.atan2(-e[2], e[0]), long: 3.7 + roll(i + 3) * 0.95 } }))
}

/** the sun boiler of every roof in the city: a white drum over a dark slanted panel, on thin legs, looking south */
function boiler() {
  const f = new Faces()
  const [white, panel, rim, leg] = hues('#F1EFE9', '#2C3746', '#C9CBC9', '#9A9B98')
  const n = 7
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * 6.2832, ((i + 1) / n) * 6.2832]
    const v = (t: number, x: number): P3 => [x, 1.42 + Math.cos(t) * 0.29, -0.5 + Math.sin(t) * 0.29]
    f.quad(v(b, -0.66), v(b, 0.66), v(a, 0.66), v(a, -0.66), { tint: white })
    if (i % 2 === 0 && i < 6) for (const s of [-0.66, 0.66]) f.quad([s, 1.42, -0.5], v(a, s), v(b, s), v((((i + 2) % n) / n) * 6.2832, s), { tint: rim })
  }
  const slab = (x0: number, x1: number, lift: number, tint: THREE.Color, e: number) => f.quad([x0 + e, 0.2 + lift + e, 0.95 - e], [x1 - e, 0.2 + lift + e, 0.95 - e], [x1 - e, 1.12 + lift - e, -0.35 + e], [x0 + e, 1.12 + lift - e, -0.35 + e], { tint })
  slab(-0.92, 0.92, 0, rim, 0)
  slab(-0.92, 0, 0.012, panel, 0.04)
  slab(0, 0.92, 0.012, panel, 0.04)
  f.quad([-0.92, 0.1, 0.95], [0.92, 0.1, 0.95], [0.92, 0.2, 0.95], [-0.92, 0.2, 0.95], { tint: rim })
  for (const x of [-0.6, 0.57]) f.quad([x, 0, -0.5], [x + 0.05, 0, -0.5], [x + 0.05, 1.2, -0.5], [x, 1.2, -0.5], { tint: leg }), f.quad([x, 0, 0.9], [x + 0.05, 0, 0.9], [x + 0.05, 0.2, 0.9], [x, 0.2, 0.9], { tint: leg })
  return f.done(false)
}
