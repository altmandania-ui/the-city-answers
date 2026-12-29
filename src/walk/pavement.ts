// The ground of the walk: the pavements, their kerbs, the road and what is painted on it, and the front gardens beside them.
// Where they lie is the city's (server/app/lots.py). How a street is paved, what its walls are made of and what grows behind them
// nobody publishes: it is drawn as such streets are, a little different in each, and the same at every visit.
import * as THREE from 'three'
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2, Street as Real } from '../find/api'
import { type Keep, type Land } from './city'
import { bend } from './fold'
import { HOUSE, PAVED, ROAD, SCHOOL, ZEBRA, even, far, nearestStreet, onLine } from './ground'
import { BAND, DEEP, DOTS, FOOT, Ground, IRON, LANE1, Low, PAINT, SLAB, SOIL, STONES, TILES, framesOf, sheetsOf, type Yard } from './paving'
import { gardens } from './gardens'
import { type Setter, roll } from './stagehand'
import { FLAT } from './flat'

type V3 = [number, number, number]
export const paint = (hex: string) => new THREE.Color(hex)
/** pieces with their own colour, kind and metres, as one body */
export class Sheet {
  at: number[] = []
  uv: number[] = []
  colour: number[] = []
  what: number[] = []
  quad(a: V3, b: V3, c: V3, d: V3, uv: [P2, P2, P2, P2], col: THREE.Color, what = 0) {
    for (const [p, t] of [[a, uv[0]], [b, uv[1]], [c, uv[2]], [a, uv[0]], [c, uv[2]], [d, uv[3]]] as [V3, P2][]) this.at.push(...p), this.uv.push(...t), this.colour.push(col.r, col.g, col.b), this.what.push(what)
  }
  /** a flat piece on the ground: its middle, which way it runs, how long and how wide */
  flat(at: P2, dir: P2, long: number, wide: number, col: THREE.Color, what: number, y = 0) {
    const n = Math.max(1, Math.ceil(long / 5))
    for (let i = 0; i < n; i++) {
      const [u, v] = [-long / 2 + (long * i) / n, -long / 2 + (long * (i + 1)) / n]
      const p = (a: number, b: number): V3 => [at[0] + dir[0] * a - dir[1] * b, y, at[1] + dir[1] * a + dir[0] * b]
      this.quad(p(u, -wide / 2), p(v, -wide / 2), p(v, wide / 2), p(u, wide / 2), [[u, -wide / 2], [v, -wide / 2], [v, wide / 2], [u, wide / 2]], col, what)
    }
  }
  done() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colour, 3))
    g.setAttribute('what', new THREE.Float32BufferAttribute(this.what, 1))
    g.setAttribute('away', new THREE.Float32BufferAttribute(new Float32Array(this.what.length).fill(0.55), 1))
    g.computeVertexNormals()
    return g
  }
}

/** where light does not reach: at the foot of the houses and under the trees */
function dusk(land: Land, crowns: { at: P2; r: number }[]) {
  const n = 1024
  const k = n / (land.radius * 2)
  const at = (p: P2) => [(p[0] + land.radius) * k, (p[1] + land.radius) * k] as const
  const sheet = () => {
    const c = document.createElement('canvas')
    c.width = c.height = n
    return { c, g: c.getContext('2d', FLAT)! }
  }
  const { c, g } = sheet()
  g.fillStyle = '#fff'
  g.fillRect(0, 0, n, n)
  // each kind is drawn sharp on its own sheet, and the whole sheet is blurred once
  const soft = (blur: number, colour: string, draw: (g: CanvasRenderingContext2D) => void) => {
    const own = sheet()
    own.g.fillStyle = colour
    own.g.beginPath()
    draw(own.g)
    own.g.fill()
    g.filter = `blur(${blur * k}px)`
    g.drawImage(own.c, 0, 0)
    g.filter = 'none'
  }
  soft(2.4, 'rgba(38,44,62,0.42)', (o) => {
    for (const h of land.houses) h.forEach((p, i) => (i ? o.lineTo(...at(p)) : o.moveTo(...at(p))))
  })
  soft(1.6, 'rgba(48,58,50,0.26)', (o) => {
    for (const t of crowns) o.moveTo(...at([t.at[0] + t.r * 0.8, t.at[1]])), o.arc(...at(t.at), t.r * 0.8 * k, 0, 7)
  })
  const t = new THREE.CanvasTexture(c)
  t.flipY = false
  return t
}

/** the word that tells who drives to go slowly */
function slowly() {
  // the last fifth of the sheet: what is painted there wears off
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [1420, 400]
  const g = c.getContext('2d', FLAT)!
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const go = () => {
    g.clearRect(0, 0, c.width, c.height)
    ;[g.fillStyle, g.font, g.textAlign, g.textBaseline, g.direction] = ['#E9E6DD', '800 150px Heebo, "Arial Hebrew", sans-serif', 'center', 'middle', 'rtl']
    // long letters, for who comes driving
    g.save(), g.translate(1292, 212), g.scale(0.92, 2.5), g.fillText('לאט', 0, 0), g.restore()
    t.needsUpdate = true
  }
  go()
  void document.fonts?.load('800 40px Heebo').then(go, () => {})
  return t
}
/** iron and other small things that lie in the ground, on one sheet: 0 a round lid, 1 a square one, 2 a water meter, 3 a drain, 4 a bicycle */
function lids() {
  const c = document.createElement('canvas')
  c.width = 1280
  c.height = 256
  const g = c.getContext('2d', FLAT)!
  const at = (i: number, draw: () => void) => (g.save(), g.translate(i * 256 + 128, 128), draw(), g.restore())
  const iron = (light: number) => `rgb(${[86, 82, 78].map((v) => Math.round(v * light)).join(',')})`
  const speck = (w: number, h: number, n: number) => {
    for (let i = 0; i < n; i++) (g.fillStyle = `rgba(${roll(i) > 0.5 ? '30,24,18' : '150,128,104'},${0.05 + roll(i + 0.3) * 0.12})`), g.fillRect((roll(i + 0.1) - 0.5) * w, (roll(i + 0.2) - 0.5) * h, 2 + roll(i + 0.4) * 12, 2 + roll(i + 0.6) * 9)
  }
  at(0, () => {
    g.beginPath(), g.arc(0, 0, 122, 0, 7), g.clip()
    g.fillStyle = '#8d877d', g.fillRect(-128, -128, 256, 256)
    speck(250, 250, 200)
    g.fillStyle = '#17140f', g.beginPath(), g.arc(0, 0, 101, 0, 7), g.fill()
    g.fillStyle = iron(1), g.beginPath(), g.arc(0, 0, 97, 0, 7), g.fill()
    g.beginPath(), g.arc(0, 0, 90, 0, 7), g.clip()
    for (let x = -6; x <= 6; x++) for (let y = -6; y <= 6; y++) {
      const [px, py] = [x * 15, y * 15]
      const up = (x + y) % 2 === 0
      g.fillStyle = iron(0.6), g.fillRect(px - 5, py - 5, 12, 12)
      g.fillStyle = iron(1.35), g.fillRect(px - 6 + (up ? 0 : 2), py - 6 + (up ? 2 : 0), up ? 11 : 6, up ? 6 : 11)
    }
    speck(200, 200, 160)
    for (const k of [-1, 1]) (g.fillStyle = '#0d0b09'), g.beginPath(), g.arc(k * 70, 0, 6, 0, 7), g.fill()
  })
  for (const [i, n] of [[1, 7], [2, 4]]) at(i, () => {
    g.fillStyle = '#8a847a', g.fillRect(-124, -124, 248, 248)
    speck(246, 246, 150)
    g.fillStyle = '#15120e', g.fillRect(-106, -106, 212, 212)
    g.fillStyle = iron(i === 1 ? 1.05 : 0.8), g.fillRect(-101, -101, 202, 202)
    const u = 190 / n
    for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
      g.save(), g.translate(-95 + (x + 0.5) * u, -95 + (y + 0.5) * u), g.rotate(((x + y) % 2 ? 1 : -1) * 0.785)
      g.fillStyle = iron(0.5), g.fillRect(-u * 0.32, -u * 0.06 + 2, u * 0.64, u * 0.16)
      g.fillStyle = iron(1.4), g.fillRect(-u * 0.32, -u * 0.08, u * 0.64, u * 0.13), g.restore()
    }
    speck(200, 200, 160)
  })
  at(3, () => {
    g.fillStyle = '#7f796f', g.fillRect(-126, -126, 252, 252)
    g.fillStyle = iron(0.95), g.fillRect(-116, -116, 232, 232)
    for (let k = 0; k < 9; k++) for (const s of [-1, 1]) (g.fillStyle = '#080706'), g.fillRect(-104 + k * 23.6, s < 0 ? -104 : 6, 13, 98), (g.fillStyle = iron(1.5)), g.fillRect(-106 + k * 23.6, s < 0 ? -104 : 6, 2, 98)
    speck(230, 230, 120)
  })
  at(4, () => {
    g.strokeStyle = '#f1eee6', g.lineWidth = 11, g.lineCap = g.lineJoin = 'round'
    for (const x of [-62, 62]) g.beginPath(), g.arc(x, 34, 42, 0, 7), g.stroke()
    g.beginPath()
    for (const [x, y, to] of [[-62, 34, 0], [-28, -34, 1], [44, -34, 1], [2, 34, 1], [-62, 34, 1], [2, 34, 0], [-34, -56, 1], [-52, -56, 0], [-16, -56, 1], [62, 34, 0], [38, -62, 1], [64, -66, 1]]) to ? g.lineTo(x, y) : g.moveTo(x, y)
    g.stroke()
  })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
export const scan = (file: string, colour = false) => {
  const t = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}materials/pbr/${file}.webp`)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  if (colour) t.colorSpace = THREE.SRGBColorSpace
  return t
}
export const across = (d: P2): P2 => [-d[1], d[0]]
/** which way a line turns away at each of its points: to its left, corners halved */
export const normals = (line: P2[], round = false): P2[] =>
  line.map((_, i) => {
    const n = line.length
    const [a, b] = round ? [line[(i + n - 1) % n], line[(i + 1) % n]] : [line[Math.max(0, i - 1)], line[Math.min(n - 1, i + 1)]]
    const d = far(a, b) || 1
    return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]
  })
/** a way in between two front walls: from the pavement to the house */
export type Run = { line: P2[]; into: P2[]; n: number; kind: string; open: [boolean, boolean] }
export type Way = { at: P2; into: P2; wide: number; deep: number; n: number; drive: boolean; near: number }

export function* pavement(group: THREE.Group, land: Land, real: Real, path: P2[], sights: P2[][], keep: Keep, small: boolean, set: Setter) {
  const { to, streets, blocks, floor } = land
  const R = land.radius
  const offWalk = (p: P2) => onLine(p, path).d
  const kept = (p: P2, room: number) => keep.some((k) => far(k.at, p) < k.r + room)

  // ---- the street trees, each at the place where dress.ts plants it
  const wet = (p: P2) => floor.at(p) === ROAD || floor.at(p) === ZEBRA
  const planted = (p: P2): P2 | null => {
    const o = onLine(p, path)
    let at = p
    if (o.d < 1.2) {
      const k = o.d > 0.05 ? 1.2 / o.d : 0
      at = k ? [o.at[0] + (p[0] - o.at[0]) * k, o.at[1] + (p[1] - o.at[1]) * k] : [p[0] - o.dir[1] * 1.2, p[1] + o.dir[0] * 1.2]
    }
    if (wet(at) || floor.at(at) === HOUSE) {
      const st = nearestStreet(at, streets)
      if (!st || !wet(at)) return null
      const e = (st.street.half + 0.8) / Math.max(0.2, st.d)
      at = [st.at[0] + (at[0] - st.at[0]) * e, st.at[1] + (at[1] - st.at[1]) * e]
      if (wet(at) || offWalk(at) < 0.7) return null
    }
    return sights.some((l) => onLine(at, l).d < 1.35) || kept(at, -0.5) || blocks.busy(at) ? null : at
  }
  const trees = [
    ...((real.missing.includes('city:628') ? null : real.trees) ?? []).map((t) => ({ at: planted(to(t.at)), r: t.kind === 'ficus' ? 3.7 : t.kind.includes('palm') || t.kind === 'cypress' ? 1.2 : 2.6, fruit: t.kind === 'ficus' })),
    ...real.crowns.map((c) => ({ at: planted(to(c.at)), r: c.r, fruit: false })),
  ].filter((t): t is { at: P2; r: number; fruit: boolean } => !!t.at)

  yield
  // ---- the fronts of the plots: where a wall stands, and where one goes in
  const runs: Run[] = []
  const ways: Way[] = []
  const shopping = new Set<number>()
  const ring = land.school && [...land.school.ring, land.school.ring[0]]
  real.ground.fronts.forEach((f, n) => {
    const line = even(f.line.map(to), 1)
    const d0 = offWalk(line[0])
    if (d0 > (small ? 90 : 200)) return
    // the garden is on the side that is not the pavement
    const inward = (p: P2, q: P2): P2 => {
      const long = far(p, q) || 1
      const [x, z] = [-(p[1] - q[1]) / long, (p[0] - q[0]) / long]
      const c: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      return floor.at([c[0] + x * 0.9, c[1] + z * 0.9]) === PAVED ? [-x, -z] : [x, z]
    }
    if (f.kind === 'shop') {
      for (let i = 1; i < line.length; i += 3) {
        const v = inward(line[i], line[i - 1])
        for (let d = 0.5; d < 8; d += 1) {
          const h = blocks.at([line[i][0] + v[0] * d, line[i][1] + v[1] * d])
          if (h >= 0) { shopping.add(h); break }
        }
      }
      return
    }
    const door = 2 + Math.floor(roll(n + 0.6) * 5)
    const drives = roll(n + 0.27) > 0.68 && f.kind === 'home'
    const gap = drives ? 3 : 2
    let run: P2[] = []
    let into: P2[] = []
    let open = false
    const close = (more: boolean) => {
      if (run.length > 1) runs.push({ line: run, into, n, kind: f.kind, open: [open, more] })
      run = []
      into = []
      open = more
    }
    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i], line[i - 1]]
      const long = far(p, q)
      const c: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      const v = inward(p, q)
      const side = [[0, 0], [v[0] * 0.7, v[1] * 0.7], [-v[0] * 0.7, -v[1] * 0.7]].filter(([x, z]) => wet([c[0] + x, c[1] + z])).length
      // no garden wall over a road or a crossing, whatever the line of the plot does there, and none in the school's fence
      if (long < 0.3 || side > (floor.at(c) === ROAD ? 0 : 1) || offWalk(c) < 0.75 || land.crossings.some((k) => far(k.at, c) < k.half + 0.5) || kept(c, 0) || (ring && onLine(c, ring).d < 2)) { close(false); continue }
      const slot = (i + door) % 13
      if (line.length > 6 && slot < gap) {
        close(true)
        if (slot === Math.floor(gap / 2) && i + gap < line.length + 1) {
          const at: P2 = gap === 3 ? c : q
          let deep = 0.5
          while (deep < 17 && blocks.at([at[0] + v[0] * deep, at[1] + v[1] * deep]) < 0 && ![ROAD, PAVED, ZEBRA, SCHOOL].includes(floor.at([at[0] + v[0] * (deep + 0.6), at[1] + v[1] * (deep + 0.6)]) as never)) deep += 0.25
          const car = drives && deep > 4.6 && !land.mid.some((m) => far(m, [at[0] - v[0] * 3, at[1] - v[1] * 3]) < 3.4)
          ways.push({ at, into: v, wide: car ? 2.9 : drives ? 1.5 : 1.35, deep: deep > 16.5 ? 7 : deep, n: n * 7 + i, drive: car, near: offWalk(at) })
        }
        continue
      }
      if (!run.length) run.push(q), into.push(v)
      run.push(p)
      into.push(v)
    }
    close(false)
  })

  yield
  // ---- the ground: each sheet is painted over the one before, and all else stands on them
  const frames = framesOf(land)
  const yards = land.houses.map((h, i): Yard => {
    let [best, dir]: [number, P2] = [0, [1, 0]]
    h.forEach((p, j) => {
      const q = h[(j + 1) % h.length]
      const d = far(p, q)
      if (d > best) [best, dir] = [d, [(q[0] - p[0]) / d, (q[1] - p[1]) / d]]
    })
    return { kind: shopping.has(i) ? 5 : [1, 2, 1, 1, 0, 3, 1, 4, 1][Math.floor(roll(i + 0.31) * 9)], dir }
  })
  const low = new Low(land)
  yield
  const spread = yield* sheetsOf(land, frames, yards, trees)
  yield
  const ground = new Ground(group, land, dusk(land, trees), spread, low)
  yield
  // it is cut into small pieces, so that it can fold: fine where the plan is, wide where there is only haze
  const yard = new THREE.PlaneGeometry(2, 2, small ? 90 : 130, small ? 90 : 130).rotateX(-Math.PI / 2)
  const lies = yard.getAttribute('position') as THREE.BufferAttribute
  const out1 = (t: number) => Math.sign(t) * (Math.abs(t) < 0.86 ? (Math.abs(t) / 0.86) * R * 1.25 : R * 1.25 + ((Math.abs(t) - 0.86) / 0.14) ** 2 * R * 11)
  for (let i = 0; i < lies.count; i++) lies.setXYZ(i, out1(lies.getX(i)), 0, out1(lies.getZ(i)))
  const shape = (rings: P2[][]) => {
    const s = new THREE.Shape(rings[0].map((p) => new THREE.Vector2(p[0], -p[1])))
    s.holes.push(...rings.slice(1).map((r) => new THREE.Path(r.map((p) => new THREE.Vector2(p[0], -p[1])))))
    return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2)
  }
  const sheets = (all: P2[][][]) => new TessellateModifier(small ? 16 : 9, 12).modify(mergeGeometries(all.map(shape)))
  yield
  ground.lay(yard, 'yard')
  if (land.gardens.length) ground.lay(sheets(land.gardens.map((g) => [g])), 'park')
  if (land.school) ground.lay(sheets([[land.school.ring]]), 'school')
  if (land.road.length) ground.lay(sheets(land.road), 'road', true)

  yield
  // ---- what is painted on the road
  const [marks, laid] = [new Sheet(), new Sheet()]
  const white = paint('#E9E6DD')
  const [lidsLow, lidsUp] = [new Sheet(), new Sheet()]
  const lid = (i: number, at: P2, dir: P2, long: number, wide: number, down: boolean) => {
    const n = across(dir)
    const p = (a: number, b: number): V3 => [at[0] + (dir[0] * a * long) / 2 + (n[0] * b * wide) / 2, 0, at[1] + (dir[1] * a * long) / 2 + (n[1] * b * wide) / 2]
    ;(down ? lidsLow : lidsUp).quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), [[(i + 0.01) / 5, 1], [(i + 0.99) / 5, 1], [(i + 0.99) / 5, 0], [(i + 0.01) / 5, 0]], white)
  }
  for (const [n, st] of streets.entries()) {
    if (n % 6 === 5) yield
    const line = even(st.line, 3)
    line.forEach((p, i) => {
      if (!i) return
      const q = line[i - 1]
      const d = far(p, q) || 1
      const dir: P2 = [(p[0] - q[0]) / d, (p[1] - q[1]) / d]
      const c: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      if (floor.at(c) !== ROAD) return
      const junction = streets.some((o) => o !== st && onLine(c, o.line).d < o.half + 2)
      if (st.half >= 4.2 && !junction) {
        // whole before a crossing, broken elsewhere
        const near = land.crossings.some((k) => far(k.at, c) < 14 && far(k.at, c) > 2.6)
        if (near || i % 2) marks.flat(c, dir, near ? d + 0.02 : d, 0.12, white, PAINT)
      }
      // the small lids of the water and the gas, one here and one there
      if (roll(n * 17 + i * 1.3) < 0.2) {
        const o = (roll(n * 3 + i * 1.9) - 0.5) * st.half * 1.5
        const small1 = 0.2 + roll(i + n) * 0.14
        lid(roll(i * 2.1 + n) < 0.5 ? 1 : 2, [c[0] - dir[1] * o, c[1] + dir[0] * o], dir, small1, small1, true)
      }
      if (roll(n * 31 + i) < 0.13) {
        const o = (roll(n + i * 3) - 0.5) * st.half
        lid(0, [c[0] - dir[1] * o, c[1] + dir[0] * o], [Math.cos(i), Math.sin(i)], 0.82, 0.82, true)
      }
    })
  }
  yield
  for (const c of land.crossings) {
    const n = across(c.dir)
    for (let x = -c.half + 0.45; x < c.half - 0.2; x += 1) {
      const at: P2 = [c.at[0] + n[0] * x, c.at[1] + n[1] * x]
      // where two crossings meet, the second begins where the first ends
      const taken = [-1.5, 0, 1.5].some((a) => land.crossings.some((k) => {
        const v: P2 = [at[0] + c.dir[0] * a - k.at[0], at[1] + c.dir[1] * a - k.at[1]]
        return k.id < c.id && Math.abs(v[0] * k.dir[0] + v[1] * k.dir[1]) < 1.75 && Math.abs(v[1] * k.dir[0] - v[0] * k.dir[1]) < k.half + 0.2
      }))
      if (low.wet(at) && !taken) marks.flat(at, c.dir, 3.2, 0.5, white, PAINT)
    }
  }
  yield
  // ---- which way it is driven: arrows on the road, the squares where one waits before a crossing, and a word before the school
  const axes = (real.signs?.streets ?? []).map((a) => ({ ...a, line: a.line.map(to) }))
  /** the ways this place is driven: the city knows which streets have only one */
  const driven = (p: P2, d: P2): P2[] => {
    const a = axes.map((x) => ({ x, o: onLine(p, x.line) })).filter((x) => x.o.d < 7 && Math.abs(x.o.dir[0] * d[0] + x.o.dir[1] * d[1]) > 0.8).sort((x, y) => x.o.d - y.o.d)[0]
    if (!a?.x.oneway) return [d, [-d[0], -d[1]]]
    return [a.o.dir[0] * d[0] + a.o.dir[1] * d[1] > 0 ? d : [-d[0], -d[1]]]
  }
  const clearOf = (p: P2, room: number) => floor.at(p) === ROAD && land.crossings.every((k) => far(k.at, p) > room)
  const arrow = (p: P2, d: P2) => {
    const n = across(d)
    const at = (a: number, b: number): V3 => [p[0] + d[0] * a + n[0] * b, 0, p[1] + d[1] * a + n[1] * b]
    const uv: [P2, P2, P2, P2] = [[0, 0], [1, 0], [1, 1], [0, 1]]
    marks.quad(at(-2, -0.08), at(0.5, -0.08), at(0.5, 0.08), at(-2, 0.08), uv, white, PAINT)
    marks.quad(at(0.5, -0.36), at(2, 0), at(2, 0), at(0.5, 0.36), uv, white, PAINT)
  }
  const arrows: P2[] = []
  for (const [n, st] of streets.entries()) {
    if (st.half < 2.6) continue
    const line = even(st.line, 4)
    line.forEach((p, i) => {
      if (i < 3 || i > line.length - 3 || i % 8 !== 4 || offWalk(p) > 90) return
      const q = line[i - 1]
      const l = far(p, q) || 1
      const d: P2 = [(p[0] - q[0]) / l, (p[1] - q[1]) / l]
      const ways1 = driven(p, d)
      // where both ways share a narrow road nobody paints arrows
      if (ways1.length > 1 && st.half < 4.2) return
      for (const w of ways1) {
        const o = ways1.length > 1 ? st.half / 2 : 0
        // one drives on the right
        const at: P2 = [p[0] - w[1] * o, p[1] + w[0] * o]
        if ([-2, 0, 2].every((k) => clearOf([at[0] + w[0] * k, at[1] + w[1] * k], 6)) && arrows.every((a) => far(a, at) > 9)) arrows.push(at), arrow(at, w)
      }
    })
    void n
  }
  for (const c of land.crossings) {
    // by a traffic light the line is that of carlight.ts
    if (c.lit || offWalk(c.at) > 110) continue
    const ways1 = driven(c.at, c.dir)
    for (const w of ways1) {
      const [n, two] = [[-w[1], w[0]] as P2, ways1.length > 1]
      for (let x = two ? 0.3 : -c.half + 0.35; x < c.half - 0.4; x += 0.9) {
        const at: P2 = [c.at[0] - w[0] * 2.85 + n[0] * (x + 0.25), c.at[1] - w[1] * 2.85 + n[1] * (x + 0.25)]
        if (low.wet(at) && land.crossings.every((k) => k === c || far(k.at, at) > k.half + 1)) marks.flat(at, w, 0.4, 0.5, white, PAINT)
      }
    }
  }
  const [slow, slowAt] = [new Sheet(), [] as P2[]]
  if (land.school) for (const c of land.crossings.filter((k) => ring && onLine(k.at, ring).d < 45)) for (const w of driven(c.at, c.dir)) {
    const two = driven(c.at, c.dir).length > 1
    const o = two ? c.half / 2 : 0
    const at: P2 = [c.at[0] - w[0] * 13 - w[1] * o, c.at[1] - w[1] * 13 + w[0] * o]
    if (slowAt.length > 3 || slowAt.some((s) => far(s, at) < 25) || ![-1.6, 0, 1.6].every((k) => clearOf([at[0] + w[0] * k, at[1] + w[1] * k], 5)) || arrows.some((a) => far(a, at) < 4.5)) continue
    slowAt.push(at)
    const n: P2 = [-w[1], w[0]]
    const p = (a: number, b: number): V3 => [at[0] + w[0] * a + n[0] * b, 0, at[1] + w[1] * a + n[1] * b]
    slow.quad(p(-1.5, -0.95), p(1.5, -0.95), p(1.5, 0.95), p(-1.5, 0.95), [[0.82, 0], [0.82, 1], [1, 1], [1, 0]], white)
  }
  // ---- the ways for bicycles, on the road or on the pavement as the city has them
  const green = paint('#86AD8C')
  const laneOn = new Sheet()
  real.bikeways.forEach((w, n) => {
    const line = even(w.line.map(to), 2)
    const half = Math.min(3.5, Math.max(1.2, w.width ?? 2)) / 2
    const out = normals(line)
    line.forEach((p, i) => {
      if (!i) return
      const q = line[i - 1]
      const down = low.wet([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2])
      const strip = (a: number, b: number, col: THREE.Color, what: number) => (down ? marks : laneOn).quad([q[0] + out[i - 1][0] * a, 0, q[1] + out[i - 1][1] * a], [p[0] + out[i][0] * a, 0, p[1] + out[i][1] * a], [p[0] + out[i][0] * b, 0, p[1] + out[i][1] * b], [q[0] + out[i - 1][0] * b, 0, q[1] + out[i - 1][1] * b], [[i * 2 - 2, a], [i * 2, a], [i * 2, b], [i * 2 - 2, b]], col, what)
      strip(-half, half, green, LANE1)
      strip(half - 0.1, half, white, PAINT)
      strip(-half, -half + 0.1, white, PAINT)
      if (w.both && i % 2) strip(-0.05, 0.05, white, PAINT)
      if (i % 14 === 6) {
        const d = far(p, q) || 1
        const dir: P2 = [(p[0] - q[0]) / d, (p[1] - q[1]) / d]
        for (const s of w.both && half > 0.9 ? [-1, 1] : [0]) lid(4, [p[0] + out[i][0] * s * half * 0.5, p[1] + out[i][1] * s * half * 0.5], [-dir[1] * (s || 1), dir[0] * (s || 1)], Math.min(1, half * 0.9), Math.min(1, half * 0.9), down)
      }
    })
    void n
  })

  // ---- the kerbs: stones a metre long, painted red and white by the crossings, low where one crosses or drives in
  const cars = ways.filter((w) => w.drive).flatMap((w) => {
    for (let d = 0; d < 7; d += 0.25) {
      const p: P2 = [w.at[0] - w.into[0] * d, w.at[1] - w.into[1] * d]
      if (low.wet(p)) return [{ at: p, way: w, d }]
    }
    return []
  })
  const RAMP = 1
  /** half of a garden wall */
  const WALL = 0.1
  // where she walks over a road that has no crossing, its kerb is low as well
  const over = path.filter((p) => low.wet(p) && !land.crossings.some((k) => far(k.at, p) < k.half + 2))
  const kerb = new Sheet()
  const stone = paint('#C9C3B7')
  const [red, chalk] = [paint('#A2443A'), paint('#ECE8DE')]
  // what the rules of parking paint on them, where the city's data knows the rule
  const COATS = { 'blue-white': [paint('#4C7FA8'), chalk], 'red-white': [red, chalk], 'red-yellow': [red, paint('#D8B04A')] }
  const told = real.facts?.kerbs.map((k) => ({ coat: COATS[k.paint], line: k.line.map(to) })).filter((k) => k.line.some((p) => offWalk(p) < 150))
  const coatOf = (c: P2) => told?.reduce<{ d: number; coat: THREE.Color[] | null }>((b, k) => {
    const d = onLine(c, k.line).d
    return d < b.d ? { d, coat: k.coat } : b
  }, { d: 1.7, coat: null }).coat ?? null
  const [yellow, pale] = [paint('#D2A63A'), paint('#B9B5AB')]
  const dark = [paint('#A29D94'), paint('#ADA79B'), paint('#9A958D')]
  for (const rings of land.road) for (const r of rings) {
    yield
    const open = far(r[0], r[r.length - 1]) < 0.05 ? r.slice(0, -1) : r
    const line = even([...open, open[0]], 1).slice(0, -1)
    const turn = open.reduce((s, p, j) => s + p[0] * open[(j + 1) % open.length][1] - open[(j + 1) % open.length][0] * p[1], 0) > 0 === (r === rings[0]) ? -1 : 1 // away from the asphalt, on the inside of a block as well
    const out = normals(line, true).map((o): P2 => [o[0] * turn, o[1] * turn])
    // no stone where the road runs out of the plan or into a house
    const none = line.map((c, i) => {
      const o: P2 = [c[0] + out[i][0] * 0.5, c[1] + out[i][1] * 0.5]
      return Math.max(Math.abs(c[0]), Math.abs(c[1])) > R - 2 || floor.at(o) === ROAD || floor.at(o) === HOUSE
    })
    const down = line.map((c) => {
      const z = land.crossings.find((k) => far(k.at, c) < k.half + 1.6 && Math.abs((c[0] - k.at[0]) * k.dir[0] + (c[1] - k.at[1]) * k.dir[1]) < 1.85)
      return z ? 2 : over.some((k) => far(k, c) < 1.3) ? 1 : cars.some((k) => far(k.at, c) < k.way.wide / 2 + 0.3) ? 1 : 0
    })
    let since = Math.floor(roll(line.length) * 20)
    line.forEach((p, i) => {
      const j = (i + line.length - 1) % line.length
      if (none[i] || none[j]) return
      const q = line[j]
      const c: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      const away = offWalk(c)
      const [y0, y1] = [down[j] ? 0.022 - DEEP : 0, down[i] ? 0.022 - DEEP : 0]
      const corner = !down[i] && !down[j] && land.crossings.some((z) => far(z.at, c) < z.half + 9)
      const coat = told ? (away < 130 && !down[i] && !down[j] ? coatOf(c) : null) : corner ? COATS['red-white'] : null
      const col = coat ? coat[i % 2] : stone
      const old = coat ? 10 : 0
      const at = (k: 0 | 1, o: number, y: number): V3 => [(k ? p : q)[0] + out[k ? i : j][0] * o, y, (k ? p : q)[1] + out[k ? i : j][1] * o]
      const rise = (k: 0 | 1, o: number) => { const y = k ? y1 : y0; return y * Math.max(0, 1 - Math.max(0, o - 0.15) / RAMP) }
      const face = (o0: number, h0: number, o1: number, h1: number, v0: number, v1: number, paintIt = true) => kerb.quad(at(0, o0, y0 + h0), at(1, o0, y1 + h0), at(1, o1, y1 + h1), at(0, o1, y0 + h1), [[i, v0 + (paintIt ? old : 0)], [i + 1, v0 + (paintIt ? old : 0)], [i + 1, v1 + (paintIt ? old : 0)], [i, v1 + (paintIt ? old : 0)]], paintIt ? col : stone)
      const strip = (o0: number, o1: number, col1: THREE.Color, what: number) => laid.quad(at(0, o0, rise(0, o0)), at(1, o0, rise(1, o0)), at(1, o1, rise(1, o1)), at(0, o1, rise(0, o1)), [[i, o0], [i + 1, o0], [i + 1, o1], [i, o1]], col1, what)
      if (away < 80) face(0, -DEEP, 0, -0.018, 0, 0.11), face(0, -0.018, 0.018, 0, 0.11, 0.13), face(0.018, 0, 0.15, 0, 0.13, 0.26)
      else face(0, -DEEP, 0, 0, 0, 0.13), face(0, 0, 0.15, 0, 0.13, 0.26)
      const o: P2 = [c[0] + out[i][0] * 0.6, c[1] + out[i][1] * 0.6]
      const walk = floor.at(o) === PAVED || floor.at(o) === ZEBRA
      if (y0 || y1) {
        low.slope(c, out[i], 1, RAMP)
        strip(0.15, 0.15 + RAMP, pale, down[i] === 1 || down[j] === 1 ? SLAB : TILES)
        if (walk && down[i] === 2 && down[j] === 2) strip(0.3, 0.9, roll(Math.round(far(c, [0, 0]) / 30)) > 0.45 ? yellow : paint('#8F8B85'), DOTS)
      } else if (walk && away < 130) strip(0.15, 0.35, dark[Math.floor(roll(rings.length + r.length) * 3)], BAND)
      // now and then a drain in the gutter
      if (++since > 27 && !down[i] && !down[j] && away < 120) (since = 0), lid(3, [c[0] - out[i][0] * 0.2, c[1] - out[i][1] * 0.2], [out[i][1], -out[i][0]], 0.62, 0.36, true)
      // and the lids of the pavement
      if (walk && !down[i] && away < 90) {
        const luck = roll(i * 1.7 + r.length)
        const in1 = (d: number): P2 => [c[0] + out[i][0] * d, c[1] + out[i][1] * d]
        const along: P2 = [out[i][1], -out[i][0]]
        if (luck < 0.035 && floor.at(in1(1.3)) === PAVED) lid(1, in1(0.95), along, 0.78, 0.62, false)
        else if (luck > 0.93 && floor.at(in1(1.6)) === PAVED) lid(2, in1(1.25), along, 0.38, 0.27, false)
        else if (luck > 0.5 && luck < 0.512 && floor.at(in1(2)) === PAVED) lid(0, in1(1.35), along, 0.8, 0.8, false)
      }
    })
  }
  yield
  ground.lay(marks.done(), 'laid', true)
  const irons = lids()
  if (lidsLow.at.length) ground.lay(lidsLow.done(), 'decal', true, irons)
  if (slow.at.length) ground.lay(slow.done(), 'decal', true, slowly())
  if (land.paved.length) ground.lay(sheets(land.paved), 'paved')
  if (laneOn.at.length) ground.lay(laneOn.done(), 'laid')

  yield
  // ---- the ways to the houses, and the pits of the trees
  const grass: { at: P2; high: number; col: THREE.Color }[] = []
  for (const w of ways) {
    const long = w.deep + 0.35
    const mid: P2 = [w.at[0] + w.into[0] * (long / 2 - 0.35), w.at[1] + w.into[1] * (long / 2 - 0.35)]
    const what = w.drive ? SLAB : [SLAB, TILES, STONES][Math.floor(roll(w.n) * 3)]
    laid.flat(mid, w.into, long, w.drive ? w.wide + 0.2 : w.wide, paint(w.drive ? '#A8A196' : ['#B8AF9F', '#C2B49A', '#A9A297', '#B79C84'][Math.floor(roll(w.n + 0.2) * 4)]), what)
    if (!w.drive) for (const s of [-1, 1]) laid.flat([mid[0] - w.into[1] * s * (w.wide / 2 + 0.04), mid[1] + w.into[0] * s * (w.wide / 2 + 0.04)], w.into, long, 0.08, paint('#C9C3B6'), SLAB)
  }
  // a car goes over the pavement on concrete
  for (const { at, way, d } of cars) if (d > 1.4) laid.flat([at[0] + way.into[0] * (d / 2 + 0.55), at[1] + way.into[1] * (d / 2 + 0.55)], way.into, d - 1.1, way.wide, paint('#ADA79C'), SLAB)
  for (const [i, t] of trees.entries()) {
    const st = nearestStreet(t.at, streets)
    if (floor.at(t.at) !== PAVED || !st) continue
    const d = st.dir
    const n = across(d)
    // a ficus lifts the paving around it, so its pit is wide
    const half = [...(t.fruit ? [1.05, 0.8] : []), roll(i + 0.4) > 0.6 ? 0.6 : 0.5, 0.4, 0.3].find((half) => ![[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => [ROAD, ZEBRA, HOUSE].includes(floor.at([t.at[0] + d[0] * a * half + n[0] * b * half, t.at[1] + d[1] * a * half + n[1] * b * half]) as never)))
    if (!half) continue
    const way = roll(i + 0.9)
    laid.flat(t.at, d, half * 2 + 0.2, half * 2 + 0.2, paint('#B4AEA3'), SLAB)
    laid.flat(t.at, d, half * 2 + 0.02, half * 2 + 0.02, paint('#2A241D'), SOIL)
    laid.flat(t.at, d, half * 2 - 0.05, half * 2 - 0.05, paint(way < 0.7 ? '#86725A' : '#A79C89'), SOIL)
    if (way > 0.8 && !t.fruit) laid.flat(t.at, d, 1, 1, paint('#5B5650'), IRON)
    else if (way < 0.42) for (let k = 0; k < 7; k++) {
      const [a, b] = [(roll(i * 3 + k) - 0.5) * 1.6 * half, (roll(i * 5 + k) - 0.5) * 1.6 * half]
      grass.push({ at: [t.at[0] + d[0] * a + n[0] * b, t.at[1] + d[1] * a + n[1] * b], high: 0.12 + roll(i + k) * 0.16, col: paint(['#93A35A', '#B5A867', '#7E964D'][k % 3]) })
    }
  }
  // where the paving meets a wall: a rim of cement and earth, and the dirt that gathers there
  const dirt = new Sheet()
  for (const w of runs) {
    let far0 = 0
    w.line.forEach((p, i) => {
      if (!i) return
      const [q, a, b] = [w.line[i - 1], w.into[i - 1], w.into[i]]
      const u = far0 + far(p, q)
      const piece = (s: Sheet, o0: number, o1: number, col: THREE.Color, what: number) => s.quad([q[0] - a[0] * o0, 0, q[1] - a[1] * o0], [p[0] - b[0] * o0, 0, p[1] - b[1] * o0], [p[0] - b[0] * o1, 0, p[1] - b[1] * o1], [q[0] - a[0] * o1, 0, q[1] - a[1] * o1], [[far0, o0 - WALL], [u, o0 - WALL], [u, o1 - WALL], [far0, o1 - WALL]], col, what)
      if (offWalk(p) < 60) piece(laid, 0, WALL + 0.24, white, FOOT), piece(dirt, WALL, WALL + 0.75, white, 0)
      far0 = u
    })
  }
  ground.lay(laid.done(), 'laid')
  if (dirt.at.length) ground.lay(dirt.done(), 'dust')
  if (lidsUp.at.length) ground.lay(lidsUp.done(), 'decal', false, irons)
  bend.low.value = low.sheet()
  bend.lowOf.value.set(R, DEEP)

  const cement = scan('brushed_concrete_03-diff', true)
  const stones = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, side: THREE.DoubleSide, envMapIntensity: 0.6, map: cement })
  stones.userData.low = 0
  stones.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
float dot1(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft1(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(dot1(i), dot1(i + vec2(1.0, 0.0)), f.x), mix(dot1(i + vec2(0.0, 1.0)), dot1(i + 1.0), f.x), f.y); }`).replace('#include <color_fragment>', `{
  float painted = step(5.0, vMapUv.y); vec2 q = vMapUv - vec2(0.0, painted * 10.0); float px = fwidth(q.x);
  vec3 g = texture2D(map, q * vec2(0.8, 1.7)).rgb; 
  vec3 bare = ${`vec3(${stone.toArray().map((v) => v.toFixed(3)).join(', ')})`};
  // the paint comes off in flakes, first along the edge where wheels rub, and one stone is older than the next
  float flake = soft1(q * vec2(7.0, 16.0)) * 0.5 + soft1(q * vec2(23.0, 41.0)) * 0.32 + soft1(q * 90.0) * 0.18;
  flake += 0.2 * smoothstep(0.035, 0.0, abs(q.y - 0.125)) + 0.12 * smoothstep(0.05, 0.0, q.y) + 0.16 * (dot1(vec2(floor(q.x), 3.0)) - 0.5);
  vec3 c = mix(vColor.rgb * (0.85 + 0.25 * soft1(q * 3.0)), bare, painted * smoothstep(0.67, 0.67 + max(0.04, px * 6.0), flake) * 0.9);
  c *= 1.0 - 0.3 * smoothstep(0.55, 0.8, soft1(q * vec2(1.3, 5.0) + 20.0));
  c *= 0.5 + g; c *= mix(0.62, 1.0, smoothstep(0.0, 0.07, q.y));
  float e = abs(fract(q.x + 0.5) - 0.5); c *= 1.0 - 0.72 * clamp((min(e + px * 0.5, 0.006) - max(e - px * 0.5, -0.006)) / max(px, 1e-4), 0.0, 1.0);
  diffuseColor.rgb = c;
}`).replace('#include <map_fragment>', '')
  }
  stones.customProgramCacheKey = () => 'kerb'
  const kerbs = new THREE.Mesh(kerb.done(), stones)
  kerbs.receiveShadow = true
  kerbs.frustumCulled = false
  group.add(kerbs)
  yield
  yield* gardens(group, land, { runs, ways, grass, cement, yards: yards.map((y) => y.kind) }, path, small, set)
}
