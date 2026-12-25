// The neighbourhood as it stands: the city's own houses at their real heights, on its own plots, roads and pavements.
// What stands in the streets is set down by dress.ts, what moves by life.ts, and the school's own grounds by school.ts.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2, Plan, Street as Real } from '../find/api'
import type { Crossing } from './traffic'
import { Floor, GARDEN, HOUSE, Houses, LANE, PAVED, ROAD, SCHOOL, ZEBRA, even, far, inside, metresIn, nearestStreet, onLine } from './ground'
import { grain } from './matter'
import { COATS, MODELS, carParts, carSkins } from './models'
import { Setter, depthOf, placed, rising, roll } from './stagehand'
import { SKY, noise } from './sky'

const FLOOR = 3.1
const PLASTER = ['#F6F2E9', '#F2EBDC', '#FAF8F3', '#F3E8D2', '#ECE9E2', '#F3E4CF', '#EBE4D6', '#FBF9F5']

/** the walls of the city: painted sheets of four windows by four floors, with how smooth and how deep each part is */
function facade(of: 'home' | 'foot' | 'school', accent: string) {
  const small = matchMedia('(max-width: 760px)').matches
  const u = small ? 256 : 512
  const rows = of === 'home' ? 4 : 1
  const sheet = () => {
    const c = document.createElement('canvas')
    c.width = u * 4
    c.height = u * rows
    const g = c.getContext('2d')!
    g.scale(u / 256, u / 256)
    return { c, g }
  }
  const [col, rough, deep] = [sheet(), sheet(), sheet()]
  const all = (f: string, r: string, d: string, x: number, y: number, w: number, h: number) => {
    for (const [s, v] of [[col, f], [rough, r], [deep, d]] as const) (s.g.fillStyle = v), s.g.fillRect(x, y, w, h)
  }
  all('#ffffff', '#f2f2f2', '#b0b0b0', 0, 0, 1024, 256 * rows)
  // the weather on the plaster
  for (let i = 0; i < 900 * rows; i++) {
    const [x, y, a] = [roll(i) * 1024, roll(i + 0.3) * 256 * rows, roll(i + 0.7)]
    col.g.fillStyle = `rgba(${a > 0.5 ? '90,80,64' : '255,255,255'},${0.006 + a * 0.008})`
    col.g.beginPath()
    col.g.ellipse(x, y, 6 + a * 34, 4 + roll(i + 0.9) * 22, 0, 0, 7)
    col.g.fill()
  }
  const glass = (x: number, y: number, w: number, h: number, n: number) => {
    const s = col.g.createLinearGradient(x, y, x + w * 0.4, y + h)
    const k = roll(n + 0.2)
    s.addColorStop(0, k > 0.6 ? '#3E4A52' : '#52616A')
    s.addColorStop(1, k > 0.6 ? '#69777D' : '#8A989C')
    all('#000', '#2a2a2a', '#4a4a4a', x, y, w, h)
    col.g.fillStyle = s
    col.g.fillRect(x, y, w, h)
    // a curtain behind some of them
    if (k > 0.35 && k < 0.62) (col.g.fillStyle = 'rgba(238,230,214,0.55)'), col.g.fillRect(x, y, w * (0.25 + roll(n) * 0.3), h)
    // the depth of the wall above and beside it
    col.g.fillStyle = 'rgba(20,20,24,0.38)'
    col.g.fillRect(x, y, w, 9)
    col.g.fillRect(x, y, 5, h)
  }
  const window = (x: number, y: number, w: number, h: number, n: number, panes = 2) => {
    glass(x, y, w, h, n)
    all('#F4F3F0', '#9a9a9a', '#8a8a8a', x, y, w, 4)
    all('#F4F3F0', '#9a9a9a', '#8a8a8a', x, y + h - 5, w, 5)
    for (let i = 0; i <= panes; i++) all('#F4F3F0', '#9a9a9a', '#8a8a8a', x + (i / panes) * (w - 5), y, 5, h)
    const k = roll(n + 0.55)
    if (k > 0.42) {
      // the shutter, let down part of the way
      const d = h * (k > 0.8 ? 1 : 0.3 + k * 0.35)
      all('#DAD5CB', '#d0d0d0', '#9a9a9a', x, y, w, d)
      col.g.fillStyle = 'rgba(80,74,64,0.28)'
      for (let i = 4; i < d; i += 6.5) col.g.fillRect(x, y + i, w, 1.6)
    }
    all('#FBFAF7', '#f0f0f0', '#f5f5f5', x - 7, y + h, w + 14, 8)
    col.g.fillStyle = 'rgba(60,54,44,0.22)'
    col.g.fillRect(x - 5, y + h + 8, w + 10, 5)
    // what the rain leaves under a sill
    for (let i = 0; i < 4; i++) (col.g.fillStyle = 'rgba(90,80,64,0.05)'), col.g.fillRect(x + roll(n + i) * w, y + h + 8, 3 + roll(i + n) * 7, 20 + roll(n * 2 + i) * 40)
  }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < 4; c++) {
      const [x, y, k] = [c * 256, r * 256, roll(r * 4 + c + (of === 'home' ? 3 : 40))]
      if (of === 'school') {
        // classrooms: a long band of windows, a coloured panel under every other one, a fin between two rooms
        window(x + 10, y + 52, 236, 112, c + 90 + r * 4, 4)
        if (c % 2) all(accent, '#c8c8c8', '#b8b8b8', x + 10, y + 176, 236, 42)
        all('#E4E0D8', '#e8e8e8', '#f2f2f2', x - 5, y, 10, 256)
        all('#D9D4CA', '#e8e8e8', '#e4e4e4', x, y + 236, 256, 20)
        col.g.fillStyle = 'rgba(50,46,38,0.2)'
        col.g.fillRect(x, y, 256, 5)
      } else if (of === 'foot') {
        if (c === 1) {
          // the lobby, set back under the house
          all('#8D8880', '#e0e0e0', '#404040', x + 30, y + 34, 196, 222)
          col.g.fillStyle = 'rgba(30,28,26,0.42)'
          col.g.fillRect(x + 30, y + 34, 196, 60)
          glass(x + 84, y + 70, 96, 186, c)
          for (const fx of [84, 128, 176]) all('#3C3A38', '#707070', '#707070', x + fx, y + 70, 5, 186)
          all('#3C3A38', '#707070', '#707070', x + 84, y + 70, 96, 5)
          all('#EDE9E0', '#d0d0d0', '#ffffff', x + 22, y + 24, 212, 12)
        } else if (c === 3) {
          // where the cars stand, between the columns
          all('#A39C90', '#f0f0f0', '#202020', x + 18, y + 26, 220, 230)
          const s = col.g.createLinearGradient(0, y + 26, 0, y + 256)
          s.addColorStop(0, 'rgba(20,19,18,0.6)')
          s.addColorStop(1, 'rgba(20,19,18,0.15)')
          col.g.fillStyle = s
          col.g.fillRect(x + 18, y + 26, 220, 230)
        } else window(x + 62, y + 70, 132, 88, c + 7)
        // the splash of the rain at the foot of the wall
        const s = col.g.createLinearGradient(0, y + 200, 0, y + 256)
        s.addColorStop(0, 'rgba(84,74,58,0)')
        s.addColorStop(1, 'rgba(84,74,58,0.24)')
        col.g.fillStyle = s
        col.g.fillRect(x, y + 200, 256, 56)
      } else {
        window(x + (k > 0.7 ? 38 : 60), y + 64, k > 0.7 ? 180 : 136, 116, r * 4 + c, k > 0.7 ? 3 : 2)
        if (k > 0.3 && k < 0.55) {
          // an air conditioner, with its pipe
          all('#EFEDE8', '#c0c0c0', '#ffffff', x + 160, y + 200, 58, 38)
          for (const s of [col]) (s.g.strokeStyle = '#A9A59D'), (s.g.lineWidth = 2), s.g.beginPath(), s.g.arc(x + 182, y + 219, 13, 0, 7), s.g.stroke()
          col.g.fillStyle = 'rgba(50,46,38,0.25)'
          col.g.fillRect(x + 162, y + 238, 58, 5)
        }
        // the edge of the floor slab shows a little through the plaster
        col.g.fillStyle = 'rgba(70,62,50,0.07)'
        col.g.fillRect(x, y + 246, 256, 3)
      }
    }
  const tex = (c: HTMLCanvasElement, colour = false) => {
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    if (colour) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  return { map: tex(col.c, true), roughnessMap: tex(rough.c), bumpMap: tex(deep.c), bumpScale: 3 }
}

class Sheet {
  at: number[] = []
  uv: number[] = []
  colour: number[] = []
  away: number[] = []
  tri(ps: number[][], uvs: number[][] | null, c: THREE.Color, away: number) {
    ps.forEach((p, i) => (this.at.push(p[0], p[1], p[2]), this.uv.push(...(uvs?.[i] ?? [p[0], p[2]])), this.colour.push(c.r, c.g, c.b), this.away.push(away)))
  }
  quad(a: number[], b: number[], c: number[], d: number[], uv: number[][] | null, col: THREE.Color, away: number) {
    this.tri([a, b, c], uv && [uv[0], uv[1], uv[2]], col, away)
    this.tri([a, c, d], uv && [uv[0], uv[2], uv[3]], col, away)
  }
  done() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colour, 3))
    g.setAttribute('away', new THREE.Float32BufferAttribute(this.away, 1))
    g.computeVertexNormals()
    return g
  }
}

/** the ground, the streets and the houses, before anything is drawn: the walk is laid on them first */
export function survey(plan: Plan, cars: P2[][], real: Real) {
  const to = metresIn(plan.frame)
  const stand = cars.map((c) => c.map(to))
  const mid = stand.map((c): P2 => [(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2])
  const streets = real.ground.ways.map((w) => ({ line: w.line.map(to), half: w.half, name: w.name }))
  const houses = plan.base.buildings.map((b) => b.ring.map(to))
  const [road, paved] = [real.ground.road, real.ground.paved].map((all) => all.map((rings) => rings.map((r) => r.map(to))))
  const school = real.ground.school && { ring: real.ground.school.ring.map(to), gate: to(real.ground.school.gate), sure: real.ground.school.sure }
  // the school's own houses, not whatever stands near it
  const centre = (r: P2[]): P2 => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length]
  const ours = houses.map((r) => !!school && r.length > 3 && inside(centre(r), school.ring))
  const wet = new Floor(plan.frame.radius, road.map((r) => ({ kind: ROAD, rings: r })))
  const crossings: Crossing[] = []
  for (const z of real.crossings) {
    const st = nearestStreet(to(z.at), streets)
    if (!st || st.d > st.street.half + 3) continue
    let at = st.at
    // out of the middle of a junction, to its own road
    for (let k = 0; k < 12 && streets.some((o) => o !== st.street && onLine(at, o.line).d < o.half + 1.9 && Math.abs(onLine(at, o.line).dir[0] * st.dir[0] + onLine(at, o.line).dir[1] * st.dir[1]) < 0.8); k++) {
      const o = nearestStreet(at, streets.filter((s) => s !== st.street))!
      const away = Math.sign((at[0] - o.at[0]) * st.dir[0] + (at[1] - o.at[1]) * st.dir[1]) || 1
      at = [at[0] + st.dir[0] * away * 0.7, at[1] + st.dir[1] * away * 0.7]
    }
    const on = onLine(at, st.street.line)
    if (crossings.some((c) => c.street === st.street && far(c.at, on.at) < 3.6)) continue
    // as wide as the asphalt is there, not as the street is on the whole
    const edge = (k: number) => {
      const p = (d: number): P2 => [on.at[0] - on.dir[1] * k * d, on.at[1] + on.dir[0] * k * d]
      let d = Math.max(1, st.street.half - 1.5)
      while (d < st.street.half + 4 && wet.at(p(d)) === ROAD) d += 0.25
      return d
    }
    const [l, r] = [edge(-1), edge(1)]
    const at2: P2 = [on.at[0] - on.dir[1] * (r - l) / 2, on.at[1] + on.dir[0] * (r - l) / 2]
    const half = (l + r) / 2
    const end = (k: number): P2 => [at2[0] - on.dir[1] * k * (half + 0.7), at2[1] + on.dir[0] * k * (half + 0.7)]
    crossings.push({ id: crossings.length, at: at2, dir: on.dir, half, ends: [end(-1), end(1)], lit: z.lit, street: st.street })
  }
  const gardens = plan.base.green.map((g) => g.ring.map(to)).filter((r) => r.length > 3)
  const floor = new Floor(plan.frame.radius, [
    ...gardens.map((g) => ({ kind: GARDEN, rings: [g] })),
    ...(school ? [{ kind: SCHOOL, rings: [school.ring] }] : []),
    ...paved.map((r) => ({ kind: PAVED, rings: r })),
    ...real.bikeways.map((w) => ({ kind: LANE, rings: [w.line.map(to)], line: Math.min(3.5, Math.max(1.2, w.width ?? 2)) })),
    ...road.map((r) => ({ kind: ROAD, rings: r })),
    ...crossings.map((c) => ({ kind: ZEBRA, line: 3, rings: [[-1, 1].map((k): P2 => [c.at[0] - c.dir[1] * k * (c.half + 0.4), c.at[1] + c.dir[0] * k * (c.half + 0.4)])] })),
    ...houses.map((r) => ({ kind: HOUSE, rings: [r] })),
  ])
  return { to, crossings, stand, mid, streets, houses, ours, gardens, road, paved, school, floor, blocks: new Houses(houses, streets), radius: plan.frame.radius }
}
export type Land = ReturnType<typeof survey>
/** what keeps to itself: no front wall, no tree and no lamp is put where one of these stands */
export type Keep = { at: P2; r: number }[]

/** where light does not reach: at the foot of the houses and under the trees */
function dusk(land: Land, crowns: { at: P2; r: number }[]) {
  const n = 1024
  const k = n / (land.radius * 2)
  const at = (p: P2) => [(p[0] + land.radius) * k, (p[1] + land.radius) * k] as const
  const sheet = () => {
    const c = document.createElement('canvas')
    c.width = c.height = n
    return { c, g: c.getContext('2d')! }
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
  soft(2.4, 'rgba(38,44,62,0.62)', (o) => {
    for (const h of land.houses) h.forEach((p, i) => (i ? o.lineTo(...at(p)) : o.moveTo(...at(p))))
  })
  soft(1.6, 'rgba(48,58,50,0.34)', (o) => {
    for (const t of crowns) o.moveTo(...at([t.at[0] + t.r * 0.8, t.at[1]])), o.arc(...at(t.at), t.r * 0.8 * k, 0, 7)
  })
  const t = new THREE.CanvasTexture(c)
  t.flipY = false
  return t
}

export function city(plan: Plan, land: Land, real: Real, path: P2[], sights: P2[][], keep: Keep): { group: THREE.Group; heights: Map<number, number> } {
  const heights = new Map<number, number>()
  const { to, stand, mid, streets, houses, blocks, floor } = land
  const group = new THREE.Group()
  const R = land.radius
  const near = (p: P2) => Math.min(1, Math.hypot(...p) / R)
  const set = new Setter(group, path)
  const small = matchMedia('(max-width: 760px)').matches

  // ---- the ground, painted in layers: each lies on the one before, and all else stands on them
  let layer = -30
  const shade = { value: dusk(land, real.crowns.map((c) => ({ at: to(c.at), r: c.r }))) }
  const flat = (g: THREE.BufferGeometry, m: THREE.MeshLambertMaterial | THREE.MeshBasicMaterial, extra = '') => {
    m.depthWrite = false
    m.depthTest = false
    m.side = THREE.DoubleSide
    m.onBeforeCompile = (sh) => {
      sh.uniforms.dusk = shade
      sh.uniforms.mist = { value: noise() }
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 on;').replace('#include <begin_vertex>', '#include <begin_vertex>\non = position.xz;')
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec2 on;
uniform sampler2D dusk;
uniform sampler2D mist;
float cloud(vec2 p) { return texture2D(mist, p / 128.0).r; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb *= 0.9 + 0.2 * (cloud(on * 0.35) * 0.6 + cloud(on * 1.7) * 0.4);
${extra}
vec2 du = on / ${(R * 2).toFixed(1)} + 0.5;
if (du.x > 0.0 && du.y > 0.0 && du.x < 1.0 && du.y < 1.0) diffuseColor.rgb *= texture2D(dusk, du).rgb;`)
    }
    m.customProgramCacheKey = () => `flat${extra}`
    const n = g.getAttribute('normal')
    if (n) for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0)
    const o = new THREE.Mesh(g, m)
    o.renderOrder = layer++
    o.receiveShadow = true
    o.frustumCulled = false
    group.add(o)
    return o
  }
  const plain = (colour: string) => new THREE.MeshLambertMaterial({ color: colour })
  const scanned = (colour: string, file: string, much: number, metres: number) => {
    const t = grain(file, much)
    t.repeat.setScalar(1 / metres)
    return new THREE.MeshLambertMaterial({ color: colour, map: t })
  }
  const yard = new THREE.PlaneGeometry(R * 24, R * 24).rotateX(-Math.PI / 2)
  const spread = yard.getAttribute('uv') as THREE.BufferAttribute
  for (let i = 0; i < spread.count; i++) spread.setXY(i, spread.getX(i) * R * 24, spread.getY(i) * R * 24)
  // between the houses: tiles, beds and grass, as it comes. Past the edge of the plan there is only haze.
  flat(yard, scanned('#CFC5B2', 'curb.jpg', 0.5, 2.4), `float g0 = smoothstep(0.42, 0.58, cloud(on * 0.16 + 7.0) * 0.7 + cloud(on * 0.6) * 0.3);
vec3 lawn = mix(vec3(0.27, 0.34, 0.17), vec3(0.42, 0.47, 0.25), cloud(on * 3.1));
diffuseColor.rgb = mix(diffuseColor.rgb, lawn, g0 * 0.8);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${new THREE.Color(SKY.haze).toArray().map((v) => v.toFixed(3)).join(', ')}), smoothstep(${(R * 0.96).toFixed(1)}, ${(R * 1.2).toFixed(1)}, max(abs(on.x), abs(on.y))));`)
  const shape = (rings: P2[][]) => {
    const s = new THREE.Shape(rings[0].map((p) => new THREE.Vector2(p[0], -p[1])))
    s.holes.push(...rings.slice(1).map((r) => new THREE.Path(r.map((p) => new THREE.Vector2(p[0], -p[1])))))
    return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2)
  }
  const sheets = (all: P2[][][]) => mergeGeometries(all.map(shape))
  if (land.gardens.length) flat(sheets(land.gardens.map((g) => [g])), scanned('#8FA06A', 'curb.jpg', 0.8, 1.7), 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.24, 0.31, 0.14), cloud(on * 2.3) * 0.55);')
  if (land.school) flat(sheets([[land.school.ring]]), scanned('#D8CBB4', 'pave-concrete.jpg', 0.8, 2.2))
  if (land.paved.length) flat(sheets(land.paved), scanned('#C9BFAF', 'pave-bond.jpg', 1.15, 2.4))
  if (land.road.length) flat(sheets(land.road), scanned('#77757A', 'road.jpg', 1.1, 4), 'diffuseColor.rgb *= 0.92 + 0.12 * smoothstep(0.5, 0.7, cloud(on * 0.22));')

  // ---- the kerbs, the lines on the road, the ways for bicycles
  const one = new THREE.Color('#ffffff')
  const kerb = new Sheet()
  const stone = new THREE.Color('#CFCAC0')
  const [red, white] = [new THREE.Color('#B4483F'), new THREE.Color('#EDEAE3')]
  for (const rings of land.road) for (const r of rings) {
    const line = even([...r, r[0]], 1)
    const turn = r.reduce((s, p, j) => s + p[0] * r[(j + 1) % r.length][1] - r[(j + 1) % r.length][0] * p[1], 0) > 0 ? 1 : -1
    const out = r === rings[0] ? turn : turn
    line.forEach((p, i) => {
      if (!i) return
      const q = line[i - 1]
      const n = far(p, q) || 1
      const [nx, nz] = [((p[1] - q[1]) / n) * out, (-(p[0] - q[0]) / n) * out]
      const c: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      const o: P2 = [c[0] + nx * 0.5, c[1] + nz * 0.5]
      // no stone where the road runs out of the plan or into a house, and a low one where people cross
      if (Math.max(Math.abs(c[0]), Math.abs(c[1])) > R - 2 || floor.at(o) === ROAD || floor.at(o) === HOUSE) return
      const cross = onLine(c, path).d < 1.2 || land.crossings.some((z) => far(z.at, c) < z.half + 1.4 && Math.abs((c[0] - z.at[0]) * z.dir[0] + (c[1] - z.at[1]) * z.dir[1]) < 1.9)
      const [h, w] = [cross ? 0.025 : 0.13, 0.16]
      const corner = !cross && land.crossings.some((z) => far(z.at, c) < z.half + 9)
      const col = corner ? (i % 2 ? red : white) : stone
      const at = (e: P2, k: number, y: number) => [e[0] + nx * k, y, e[1] + nz * k]
      kerb.quad(at(q, 0, h), at(q, w, h), at(p, w, h), at(p, 0, h), null, col, 0)
      kerb.quad(at(q, 0, 0), at(q, 0, h), at(p, 0, h), at(p, 0, 0), null, col, 0)
      kerb.quad(at(q, w, 0), at(q, w, h), at(p, w, h), at(p, w, 0), null, stone, 0)
    })
  }
  const dashes = new Sheet()
  for (const st of streets) {
    if (st.half < 4.2) continue
    const line = even(st.line, 3)
    line.forEach((p, i) => {
      if (!i || !(i % 2)) return
      const q = line[i - 1]
      const n = far(p, q) || 1
      const [nx, nz] = [(-(p[1] - q[1]) / n) * 0.06, ((p[0] - q[0]) / n) * 0.06]
      const c: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      if (floor.at(c) !== ROAD || streets.some((o) => o !== st && onLine(c, o.line).d < o.half + 2)) return
      dashes.quad([q[0] - nx, 0, q[1] - nz], [q[0] + nx, 0, q[1] + nz], [p[0] + nx, 0, p[1] + nz], [p[0] - nx, 0, p[1] - nz], null, one, 0)
    })
  }
  const [lane, laneEdge] = [new Sheet(), new Sheet()]
  for (const w of real.bikeways) {
    const line = even(w.line.map(to), 2)
    const half = Math.min(3.5, Math.max(1.2, w.width ?? 2)) / 2
    line.forEach((p, i) => {
      if (!i) return
      const q = line[i - 1]
      const n = far(p, q) || 1
      const [nx, nz] = [-(p[1] - q[1]) / n, (p[0] - q[0]) / n]
      const strip = (m: Sheet, a: number, b: number) => m.quad([q[0] + nx * a, 0, q[1] + nz * a], [q[0] + nx * b, 0, q[1] + nz * b], [p[0] + nx * b, 0, p[1] + nz * b], [p[0] + nx * a, 0, p[1] + nz * a], null, one, 0)
      strip(lane, -half, half)
      strip(laneEdge, half - 0.09, half)
      strip(laneEdge, -half, -half + 0.09)
      if (w.both && i % 2) strip(laneEdge, -0.04, 0.04)
    })
  }
  if (lane.at.length) flat(lane.done(), plain('#8E8378')), flat(laneEdge.done(), plain('#E9E6DF'))
  if (dashes.at.length) flat(dashes.done(), plain('#E9E6DF'))
  const kerbs = new THREE.Mesh(kerb.done(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))
  kerbs.receiveShadow = true
  group.add(kerbs)

  // ---- zebra crossings, where OpenStreetMap has one
  const stripes: THREE.BufferGeometry[] = []
  for (const c of land.crossings) {
    const turn = Math.atan2(-c.dir[1], c.dir[0])
    for (let x = -c.half + 0.45; x < c.half - 0.2; x += 1) stripes.push(new THREE.PlaneGeometry(3.2, 0.5).rotateX(-Math.PI / 2).translate(0, 0, x).rotateY(turn).translate(c.at[0], 0, c.at[1]))
  }
  if (stripes.length) flat(mergeGeometries(stripes), plain('#EFEDE7'), 'diffuseColor.rgb *= 0.86 + 0.2 * smoothstep(0.25, 0.5, cloud(on * 5.0));')

  // ---- the low walls and hedges of the front gardens, on the line where each plot meets the pavement
  const [wall, cap, hedge, rail]: THREE.Matrix4[][] = [[], [], [], []]
  const [wallC, hedgeC]: THREE.Color[][] = [[], []]
  real.ground.fronts.forEach((f, n) => {
    if (f.kind === 'shop') return
    const line = even(f.line.map(to), 1)
    if (onLine(line[0], path).d > (small ? 90 : 190)) return
    const kind = roll(n + 0.4)
    const high = f.kind === 'public' ? 0.5 : 0.45 + Math.round(kind * 3) * 0.18
    const paint = new THREE.Color(['#DDD6C8', '#C9BDA6', '#E8E4DA', '#D3CBBB'][Math.floor(roll(n + 0.8) * 4)])
    const green = new THREE.Color(['#86A862', '#94B36C', '#7A9C58'][Math.floor(roll(n + 0.1) * 3)])
    const door = 2 + Math.floor(roll(n + 0.6) * 5)
    line.forEach((p, i) => {
      if (!i) return
      const q = line[i - 1]
      const long = far(p, q)
      const c: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      // a gap for the way in
      if (long < 0.3 || (line.length > 6 && (i + door) % 13 < 2) || onLine(c, path).d < 0.75) return
      // no garden wall over a road or a crossing, whatever the line of the plot does there
      const [ax, az] = [(-(p[1] - q[1]) / long) * 0.7, ((p[0] - q[0]) / long) * 0.7]
      if ([[0, 0], [ax, az], [-ax, -az]].filter(([x, z]) => [ROAD, ZEBRA].includes(floor.at([c[0] + x, c[1] + z]) as never)).length > (floor.at(c) === ROAD ? 0 : 1) || land.crossings.some((k) => far(k.at, c) < k.half + 0.5)) return
      if (keep.some((k) => far(k.at, c) < k.r)) return
      if (land.school && onLine(c, [...land.school.ring, land.school.ring[0]]).d < 2) return
      const turn = Math.atan2(-(p[1] - q[1]), p[0] - q[0])
      // the garden is on the side that is not the pavement
      let [ox, oz] = [-(p[1] - q[1]) / long, (p[0] - q[0]) / long]
      if (floor.at([c[0] + ox * 0.9, c[1] + oz * 0.9]) === PAVED) (ox = -ox), (oz = -oz)
      wall.push(placed(c[0], 0, c[1], turn, long + 0.02, high, 1))
      cap.push(placed(c[0], high, c[1], turn, long + 0.02, 1, 1))
      wallC.push(paint)
      const back: P2 = [c[0] + ox * 0.55, c[1] + oz * 0.55]
      if (blocks.at(back, 0.4) >= 0) return
      if (f.kind === 'public') rail.push(placed(c[0], high, c[1], turn, long, 1, 1))
      else if (kind > 0.28) {
        const h = 0.85 + kind * 0.75 + roll(n * 3 + i) * 0.1
        hedge.push(placed(back[0], 0, back[1], turn + roll(i) * 0.08, 1.1, h, 0.8 + roll(i + n) * 0.15))
        hedgeC.push(green.clone().multiplyScalar(0.9 + roll(n + i * 0.7) * 0.2))
      }
    })
  })
  set.many(new THREE.BoxGeometry(1, 1, 0.18).translate(0, 0.5, 0), new THREE.MeshLambertMaterial(), wall, { colours: wallC })
  set.many(new THREE.BoxGeometry(1, 0.06, 0.25).translate(0, 0.03, 0), new THREE.MeshLambertMaterial({ color: '#EAE6DC' }), cap)
  set.hedge(hedge, hedgeC)
  set.many(railing(1.1), new THREE.MeshLambertMaterial({ color: '#5E6A66', side: THREE.DoubleSide }), rail)

  // ---- the houses
  const tallOf = new Map<number, number>()
  for (const h of real.heights) {
    const i = blocks.at(to(h.at))
    if (i >= 0) tallOf.set(i, h.metres)
  }
  const walls = new Sheet()
  const feet = new Sheet()
  const school = new Sheet()
  const roofs = new Sheet()
  const boilers: THREE.Matrix4[] = []
  const balconies: [THREE.Matrix4[], THREE.Matrix4[]] = [[], []]
  plan.base.buildings.forEach((b, i) => {
    let ring = houses[i]
    if (ring.length > 1 && far(ring[0], ring[ring.length - 1]) < 0.05) ring = ring.slice(0, -1)
    if (ring.length < 3) return
    const area = ring.reduce((a, p, j) => a + p[0] * ring[(j + 1) % ring.length][1] - ring[(j + 1) % ring.length][0] * p[1], 0) / 2
    if (Math.abs(area) < 3) return
    if (area < 0) ring = [...ring].reverse()
    // the measured height, when the city has one that fits the number of floors
    const measured = tallOf.get(i)
    let floors = Math.max(1, b.floors ?? (measured ? Math.round(measured / FLOOR) : 2))
    let h = floors * FLOOR + 0.5
    if (measured && measured / floors > 2.6 && measured / floors < 5.2) h = measured
    else if (land.ours[i]) h = floors * 3.5 + 0.7 // a height that does not fit the floors of a school is not of this house
    else if (measured && measured > h) (h = measured), (floors = Math.round(measured / FLOOR))
    heights.set(i, h)
    const base = Math.min(FLOOR + 0.1, h)
    const step = floors > 1 ? (h - base) / (floors - 1) : FLOOR
    const ours = land.ours[i]
    const c = new THREE.Color(ours ? '#FBF8F0' : PLASTER[Math.floor(roll(i) * PLASTER.length)])
    const mids: P2 = [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length]
    const k = near(mids)
    let run = Math.floor(roll(i + 9) * 4) * 3.1
    ring.forEach((p, j) => {
      const q = ring[(j + 1) % ring.length]
      const n = far(p, q)
      if (n < 0.05) return
      // whole windows on every wall
      const bays = Math.max(1, Math.round(n / 3.1))
      const [u0, u1] = n < 1.7 ? [0, 0.02] : [run / 12.4, run / 12.4 + bays / 4]
      run += bays * 3.1
      ;(ours ? school : feet).quad([q[0], 0, q[1]], [p[0], 0, p[1]], [p[0], base, p[1]], [q[0], base, q[1]], [[u1, 0], [u0, 0], [u0, 1], [u1, 1]], c, k)
      if (h > base) {
        const top = Math.max(1, floors - 1) / (ours ? 1 : 4)
        ;(ours ? school : walls).quad([q[0], base, q[1]], [p[0], base, p[1]], [p[0], h, p[1]], [q[0], h, q[1]], [[u1, 0], [u0, 0], [u0, top], [u1, top]], c, k)
      }
      // the parapet around the roof: its top, and its inner side
      const [ix, iz] = [(p[1] - q[1]) / n, (q[0] - p[0]) / n]
      const [pi, qi] = [[p[0] + ix * 0.2, p[1] + iz * 0.2], [q[0] + ix * 0.2, q[1] + iz * 0.2]]
      roofs.quad([q[0], h, q[1]], [p[0], h, p[1]], [pi[0], h, pi[1]], [qi[0], h, qi[1]], null, new THREE.Color('#F2EFE8'), k)
      roofs.quad([pi[0], h - 0.7, pi[1]], [qi[0], h - 0.7, qi[1]], [qi[0], h, qi[1]], [pi[0], h, pi[1]], null, c, k)
    })
    // balconies stand out of the walls that look at a street, along the walk
    if (!ours && floors > 1 && floors < 12 && onLine(mids, path).d < (small ? 45 : 80))
      for (const w of blocks.walls(i)) {
        if (w.long < 4.4 || w.street > 14) continue
        const bays = Math.max(1, Math.round(w.long / 3.1))
        const turn = Math.atan2(w.out[0], w.out[1])
        for (let x = 0; x < bays; x++) {
          const col = roll(i * 7 + x * 3 + w.long)
          if (col > 0.42) continue
          const t = (x + 0.5) / bays
          const at: P2 = [w.a[0] + (w.b[0] - w.a[0]) * t, w.a[1] + (w.b[1] - w.a[1]) * t]
          for (let f = 1; f < floors; f++) balconies[roll(i + 5) > 0.5 ? 1 : 0].push(placed(at[0], base + (f - 1) * step + 0.12, at[1], turn, Math.min(1, w.long / bays / 2.9), 1, 1))
        }
      }
    const pts = ring.map((p) => new THREE.Vector2(p[0], p[1]))
    const roof = new THREE.Color(roll(i + 2) > 0.5 ? '#D6D3CC' : '#E4E1DA')
    const deck = h - 0.7
    for (const f of THREE.ShapeUtils.triangulateShape(pts, [])) roofs.tri([f[2], f[1], f[0]].map((v) => [pts[v].x, deck, pts[v].y]), null, roof, k)
    // the stair heads and the sun boilers of the city's roofs
    if (!ours && Math.abs(area) > 90 && floors > 1) {
      if (inside(mids, ring)) {
        const [w, d, t] = [2.2 + roll(i + 3), 1.8, 1.9]
        const [x0, x1, z0, z1] = [mids[0] - w / 2, mids[0] + w / 2, mids[1] - d / 2, mids[1] + d / 2]
        const corner = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
        corner.forEach((a, j) => {
          const e = corner[(j + 1) % 4]
          roofs.quad([e[0], deck, e[1]], [a[0], deck, a[1]], [a[0], h + t, a[1]], [e[0], h + t, e[1]], null, c, k)
        })
        roofs.quad([x0, h + t, z1], [x1, h + t, z1], [x1, h + t, z0], [x0, h + t, z0], null, roof, k)
      }
      if (floors < 9)
        for (let j = 0, left = Math.min(6, Math.floor(Math.abs(area) / 55)); j < 30 && left; j++) {
          const p: P2 = [mids[0] + (roll(i * 31 + j) - 0.5) * 22, mids[1] + (roll(i * 17 + j + 0.5) - 0.5) * 22]
          if (!inside(p, ring) || onLine(p, [...ring, ring[0]]).d < 1.5 || far(p, mids) < 2.6 || boilers.slice(-6).some((m) => Math.hypot(m.elements[12] - p[0], m.elements[14] - p[1]) < 2.4)) continue
          boilers.push(placed(p[0], deck, p[1], 0.1))
          left--
        }
    }
  })
  const depth = depthOf()
  const light = { side: THREE.DoubleSide, vertexColors: true, envMapIntensity: 0.55 }
  const skins = [[walls, facade('home', ''), 1], [feet, facade('foot', ''), 1], [school, facade('school', plan.school.id === '30015' ? '#E3BE4C' : '#7F9CC0'), 1], [roofs, {}, 0.95]] as const
  for (const [m, skin, r] of skins) {
    if (!m.at.length) continue
    const o = new THREE.Mesh(m.done(), rising(new THREE.MeshStandardMaterial({ ...light, roughness: r, ...skin })))
    o.castShadow = o.receiveShadow = true
    o.customDepthMaterial = depth
    o.frustumCulled = false
    group.add(o)
  }
  set.model(MODELS.boiler(), boilers, { reach: 0 })
  // they appear once their house has risen
  set.model(MODELS.balcony(), balconies[0], { reach: 0 })
  set.model(MODELS['balcony-rail'](), balconies[1], { reach: 0 })

  // ---- the cars, each where the photo has it. Their colours are ours: the photo's are not kept.
  const free = stand.filter((_, i) => onLine(mid[i], path).d > 1.5 && !sights.some((l) => onLine(mid[i], l).d < 2.7))
  const car = carParts()
  const cars = free.map((c, i) => {
    const [l, w] = [far(c[1], c[2]), far(c[0], c[1])]
    const [a, b, long, wide] = l > w ? [c[1], c[2], l, w] : [c[0], c[1], w, l]
    const turn = Math.atan2(-(b[1] - a[1]), b[0] - a[0]) + (roll(i + 77) > 0.5 ? Math.PI : 0)
    return placed((c[0][0] + c[2][0]) / 2, 0.02, (c[0][1] + c[2][1]) / 2, turn, Math.min(long, 7) / 4.24, long > 5.6 ? 1.35 : 1 + roll(i + 21) * 0.14, Math.min(2.1, Math.max(1.65, wide)))
  })
  const skins4 = carSkins()
  set.many(car.body, skins4.body, cars, { colours: cars.map((_, i) => COATS[Math.floor(roll(i + 31) * COATS.length)]) })
  for (const part of ['glass', 'wheels', 'hubs', 'lights', 'tails'] as const) set.many(car[part], skins4[part], cars, { shadow: false })
  return { group, heights }
}

/** a metre of metal fence, to be stretched along its line */
export function railing(high: number, bars = 9) {
  const parts = [new THREE.BoxGeometry(1, 0.05, 0.04).translate(0, high - 0.04, 0), new THREE.BoxGeometry(1, 0.05, 0.04).translate(0, 0.12, 0)]
  for (let i = 0; i < bars; i++) parts.push(new THREE.BoxGeometry(0.022, high, 0.022).translate(-0.5 + (i + 0.5) / bars, high / 2, 0))
  parts.push(new THREE.BoxGeometry(0.06, high + 0.05, 0.06).translate(-0.5, high / 2, 0))
  return mergeGeometries(parts)
}
