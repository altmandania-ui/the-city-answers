// The neighbourhood as a paper model: the city's own houses at their real heights, its streets, kerbs, paving and gardens.
// What stands in the streets is set down by dress.ts, and what moves by life.ts.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2, Plan, Street as Real } from '../find/api'
import { Houses, even, far, inside, metresIn, nearestStreet, onLine, streetsOf } from './ground'
import { C } from './kit'
import { grain } from './matter'
import { COATS, MODELS, carParts } from './models'
import { Setter, depthOf, lines, placed, rising, roll } from './stagehand'

const FLOOR = 3.1
/** pavements here are about three metres (the section of the catalog, src/catalog/designSpecs.ts) */
export const PAVED = 3
const PAPERS = ['#F8F6F0', '#F3ECE0', '#F1F1EA', '#F9F1DF', '#EAEFEA', '#F5E9DF']

function facade(ground: boolean) {
  const [w, h] = [1024, ground ? 256 : 1024]
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, w, h)
  g.lineWidth = 3.5
  g.strokeStyle = '#8D877F'
  const box = (x: number, y: number, bw: number, bh: number, fill: string) => (g.fillStyle = fill, g.fillRect(x, y, bw, bh), g.strokeRect(x, y, bw, bh))
  for (let row = 0; row < h / 256; row++)
    for (let col = 0; col < 4; col++) {
      const [x, y, k] = [col * 256, row * 256, roll(row * 4 + col + (ground ? 40 : 3))]
      if (ground) {
        if (col === 1) {
          box(x + 74, y + 62, 108, 192, '#DDE3E1')
          box(x + 128, y + 62, 54, 192, '#CBD5D6')
          box(x + 50, y + 44, 156, 14, '#F2EEE7')
        } else box(x + 62, y + 78, 132, 78, '#D8E0E0'), g.beginPath(), g.moveTo(x + 128, y + 78), g.lineTo(x + 128, y + 156), g.stroke()
      } else if (k < 0.24) {
        // a balcony set into the house: the deep opening, and its rail in front
        box(x + 34, y + 56, 188, 122, '#CFD6D6')
        box(x + 22, y + 138, 212, 62, '#FBF9F4')
        g.lineWidth = 1.6
        for (let i = 1; i < 12; i++) g.beginPath(), g.moveTo(x + 22 + i * 17.6, y + 144), g.lineTo(x + 22 + i * 17.6, y + 196), g.stroke()
        g.lineWidth = 3.5
      } else {
        box(x + 62, y + 66, 132, 116, k > 0.76 ? '#E9E3D8' : '#D3DCDD')
        if (k > 0.76) for (let i = 1; i < 8; i++) g.beginPath(), g.moveTo(x + 62, y + 66 + i * 14.5), g.lineTo(x + 194, y + 66 + i * 14.5), g.stroke()
        else g.beginPath(), g.moveTo(x + 128, y + 66), g.lineTo(x + 128, y + 182), g.stroke()
        box(x + 54, y + 182, 148, 9, '#F2EEE7')
        // the box of an air conditioner under some windows
        if (k > 0.5 && k < 0.66) box(x + 150, y + 198, 56, 34, '#EFEBE3'), g.beginPath(), g.arc(x + 178, y + 215, 11, 0, 7), g.stroke()
      }
    }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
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

/** the streets and houses, before anything is drawn: the walk is laid on them first */
export function survey(plan: Plan, cars: P2[][]) {
  const to = metresIn(plan.frame)
  const stand = cars.map((c) => c.map(to))
  const mid = stand.map((c): P2 => [(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2])
  const names = plan.base.streets.filter((s) => s.line.length > 1)
  const streets = streetsOf(names.map((s) => ({ line: s.line.map(to), alley: !/\p{L}/u.test(s.name ?? '') })), mid).map((s, i) => ({ ...s, name: names[i].name, kmh: names[i].kmh }))
  const houses = plan.base.buildings.map((b) => b.ring.map(to))
  const zebras = plan.places.filter((p) => p.kind === 'crossing').map((p) => to(p.at))
  return { to, zebras, stand, mid, streets, houses, blocks: new Houses(houses, streets), radius: plan.frame.radius }
}
export type Land = ReturnType<typeof survey>

export function city(plan: Plan, land: Land, real: Real | null, path: P2[], sights: P2[][]): THREE.Group {
  const { to, stand, mid, streets, houses, blocks } = land
  const group = new THREE.Group()
  const R = land.radius
  const near = (p: P2) => Math.min(1, Math.hypot(...p) / R)
  const set = new Setter(group, path)

  // ---- the ground, painted in layers: each lies on the one before, and all else stands on them
  let layer = -20
  const flat = (g: THREE.BufferGeometry, m: THREE.MeshLambertMaterial | THREE.MeshBasicMaterial, y = 0) => {
    m.depthWrite = false
    m.depthTest = false
    m.side = THREE.DoubleSide
    const n = g.getAttribute('normal')
    if (n) for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0)
    const o = new THREE.Mesh(g, m)
    o.position.y = y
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
  const soil = scanned('#F3ECDD', 'curb.jpg', 0.3, 2.4)
  // past the edge of the plan there is only the paper
  soil.onBeforeCompile = (sh) => {
    sh.uniforms.paper = { value: new THREE.Color('#FDFAEB') }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 out2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nout2 = position.xz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 out2;\nuniform vec3 paper;').replace('#include <opaque_fragment>', `#include <opaque_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, paper, smoothstep(${(R * 0.96).toFixed(1)}, ${(R * 1.25).toFixed(1)}, max(abs(out2.x), abs(out2.y))));`)
  }
  flat(yard, soil)
  const shape = (ring: P2[]) => new THREE.ShapeGeometry(new THREE.Shape(ring.map((p) => new THREE.Vector2(p[0], -p[1])))).rotateX(-Math.PI / 2)
  const gardens = plan.base.green.map((g) => g.ring.map(to)).filter((r) => r.length > 3)

  const one = new THREE.Color('#ffffff')
  /** a band along each street, its ends round, `reach` past the kerb */
  const band = (reach: number, only: (s: (typeof streets)[number]) => boolean = () => true) => {
    const m = new Sheet()
    for (const st of streets.filter(only)) {
      const line = even(st.line, 3)
      const half = st.half + reach
      line.forEach((p, i) => {
        if (i === 0 || i === line.length - 1 || i % 2 === 0)
          for (let k = 0; k < 14; k++) {
            const [a, b] = [(k / 14) * Math.PI * 2, ((k + 1) / 14) * Math.PI * 2]
            m.tri([[p[0], 0, p[1]], [p[0] + Math.cos(b) * half, 0, p[1] + Math.sin(b) * half], [p[0] + Math.cos(a) * half, 0, p[1] + Math.sin(a) * half]], null, one, 0)
          }
        if (!i) return
        const q = line[i - 1]
        const n = far(p, q) || 1
        const [nx, nz] = [(-(p[1] - q[1]) / n) * half, ((p[0] - q[0]) / n) * half]
        m.quad([q[0] - nx, 0, q[1] - nz], [q[0] + nx, 0, q[1] + nz], [p[0] + nx, 0, p[1] + nz], [p[0] - nx, 0, p[1] - nz], null, one, 0)
      })
    }
    return m.done()
  }
  if (gardens.length) flat(mergeGeometries(gardens.map(shape)), plain('#CFE0CB'))
  flat(band(PAVED + 0.14), plain('#CFC7B8'))
  flat(band(PAVED), scanned('#EFE6D6', 'pave-bond.jpg', 0.85, 2.4))
  flat(band(0.2), plain('#B7AFA2'))
  flat(band(0), scanned('#CDC9C1', 'road.jpg', 0.55, 5))

  // ---- the kerbs, the lines on the road, the ways for bicycles
  const kerb = new Sheet()
  const stone = new THREE.Color('#F7F4EC')
  const dashes = new Sheet()
  for (const st of streets) {
    const line = even(st.line, 3)
    line.forEach((p, i) => {
      if (!i) return
      const q = line[i - 1]
      const n = far(p, q) || 1
      const [nx, nz] = [-(p[1] - q[1]) / n, (p[0] - q[0]) / n]
      const side = (o: P2, k: number, y = 0) => [o[0] + nx * k, y, o[1] + nz * k]
      const c: P2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
      const open = (m: P2, room: number) => !streets.some((o) => o !== st && onLine(m, o.line).d < o.half + room)
      if (st.half >= 4.9 && i % 2 && open(c, 2)) dashes.quad(side(q, -0.07), side(q, 0.07), side(p, 0.07), side(p, -0.07), null, one, 0)
      for (const k of [-1, 1]) {
        const m: P2 = [c[0] + nx * k * st.half, c[1] + nz * k * st.half]
        // no kerb inside another street, and none where the walk goes down to cross
        if (onLine(m, path).d < 1.25 || !open(m, 0.4)) continue
        const [h, w] = [0.12, 0.17]
        const [i0, o0] = [k * st.half, k * (st.half + w)]
        kerb.quad(side(q, i0, h), side(q, o0, h), side(p, o0, h), side(p, i0, h), null, stone, 0)
        kerb.quad(side(q, i0, 0), side(q, i0, h), side(p, i0, h), side(p, i0, 0), null, stone, 0)
        kerb.quad(side(q, o0, 0), side(q, o0, h), side(p, o0, h), side(p, o0, 0), null, stone, 0)
      }
    })
  }
  const lane = new Sheet()
  const laneEdge = new Sheet()
  for (const w of real?.bikeways ?? []) {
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
  if (lane.at.length) flat(lane.done(), plain('#C4D3DA')), flat(laneEdge.done(), plain('#FFFFFF'))
  if (dashes.at.length) flat(dashes.done(), plain('#FFFFFF'))
  const kerbs = new THREE.Mesh(kerb.done(), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))
  kerbs.receiveShadow = true
  group.add(kerbs)

  // ---- zebra crossings, where OpenStreetMap has one
  const stripes: THREE.BufferGeometry[] = []
  for (const p of plan.places) {
    if (p.kind !== 'crossing') continue
    const at = to(p.at)
    const st = nearestStreet(at, streets)
    if (!st || st.d > st.street.half + 3) continue
    const turn = Math.atan2(-st.dir[1], st.dir[0])
    for (let x = -st.street.half + 0.5; x < st.street.half - 0.2; x += 1) stripes.push(new THREE.PlaneGeometry(3.2, 0.52).rotateX(-Math.PI / 2).translate(0, 0, x).rotateY(turn).translate(st.at[0], 0, st.at[1]))
  }
  if (stripes.length) flat(mergeGeometries(stripes), plain('#FFFFFF'))

  // ---- the names of the streets, painted on the road
  for (const l of plan.base.labels) {
    const at = to(l.at)
    const st = nearestStreet(at, streets)
    if (!st || Math.hypot(...at) > R || !/\p{L}/u.test(l.name)) continue // some small streets have only a number
    const c = document.createElement('canvas')
    const g = c.getContext('2d')!
    g.font = '500 64px Heebo, "Arial Hebrew", sans-serif'
    c.width = Math.ceil(g.measureText(l.name).width) + 24
    c.height = 88
    g.font = '500 64px Heebo, "Arial Hebrew", sans-serif'
    g.fillStyle = '#6F685E'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(l.name, c.width / 2, 46)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    const m = flat(new THREE.PlaneGeometry((c.width / 88) * 2.3, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true }))
    m.position.set(st.at[0], 0, st.at[1])
    let turn = Math.atan2(-st.dir[1], st.dir[0])
    if (Math.cos(turn) < 0) turn += Math.PI
    m.rotation.y = turn
  }

  // ---- the houses
  const tallOf = new Map<number, number>()
  for (const h of real?.heights ?? []) {
    const i = blocks.at(to(h.at))
    if (i >= 0) tallOf.set(i, h.metres)
  }
  const walls = new Sheet()
  const feet = new Sheet()
  const roofs = new Sheet()
  const ink: number[] = []
  const inkAway: number[] = []
  const boilers: THREE.Matrix4[] = []
  const balconies: [THREE.Matrix4[], THREE.Matrix4[]] = [[], []]
  const small = matchMedia('(max-width: 760px)').matches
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
    else if (measured && measured > h) (h = measured), (floors = Math.round(measured / FLOOR))
    const base = Math.min(FLOOR + 0.1, h)
    const step = floors > 1 ? (h - base) / (floors - 1) : FLOOR
    const c = new THREE.Color(b.school ? '#A9B5C6' : PAPERS[Math.floor(roll(i) * PAPERS.length)])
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
      feet.quad([q[0], 0, q[1]], [p[0], 0, p[1]], [p[0], base, p[1]], [q[0], base, q[1]], [[u1, 0], [u0, 0], [u0, 1], [u1, 1]], c, k)
      if (h > base) {
        const top = Math.max(1, floors - 1) / 4
        walls.quad([q[0], base, q[1]], [p[0], base, p[1]], [p[0], h, p[1]], [q[0], h, q[1]], [[u1, 0], [u0, 0], [u0, top], [u1, top]], c, k)
      }
      ink.push(p[0], h, p[1], q[0], h, q[1])
      const before = ring[(j - 1 + ring.length) % ring.length]
      const bend = Math.abs(((p[0] - before[0]) * (q[1] - p[1]) - (p[1] - before[1]) * (q[0] - p[0])) / (far(p, before) * n || 1))
      inkAway.push(k, k)
      if (bend > 0.3) ink.push(p[0], 0, p[1], p[0], h, p[1]), inkAway.push(k, k)
    })
    // balconies stand out of the walls that look at a street, along the walk
    if (!b.school && floors > 1 && floors < 12 && onLine(mids, path).d < (small ? 45 : 80))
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
    const roof = c.clone().lerp(new THREE.Color('#ffffff'), 0.45)
    for (const f of THREE.ShapeUtils.triangulateShape(pts, [])) roofs.tri([f[2], f[1], f[0]].map((v) => [pts[v].x, h, pts[v].y]), null, roof, k)
    // the stair heads and the sun boilers of the city's roofs
    if (!b.school && Math.abs(area) > 90 && floors > 1) {
      if (inside(mids, ring)) {
        const [w, d, t] = [2.2 + roll(i + 3), 1.8, 1.9]
        const [x0, x1, z0, z1] = [mids[0] - w / 2, mids[0] + w / 2, mids[1] - d / 2, mids[1] + d / 2]
        const corner = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]
        corner.forEach((a, j) => {
          const e = corner[(j + 1) % 4]
          roofs.quad([e[0], h, e[1]], [a[0], h, a[1]], [a[0], h + t, a[1]], [e[0], h + t, e[1]], null, c, k)
          ink.push(a[0], h + t, a[1], e[0], h + t, e[1], a[0], h, a[1], a[0], h + t, a[1])
          inkAway.push(k, k, k, k)
        })
        roofs.quad([x0, h + t, z1], [x1, h + t, z1], [x1, h + t, z0], [x0, h + t, z0], null, roof, k)
      }
      if (floors < 9)
        for (let j = 0, left = Math.min(6, Math.floor(Math.abs(area) / 55)); j < 30 && left; j++) {
          const p: P2 = [mids[0] + (roll(i * 31 + j) - 0.5) * 22, mids[1] + (roll(i * 17 + j + 0.5) - 0.5) * 22]
          if (!inside(p, ring) || onLine(p, [...ring, ring[0]]).d < 1.5 || far(p, mids) < 2.6 || boilers.slice(-6).some((m) => Math.hypot(m.elements[12] - p[0], m.elements[14] - p[1]) < 2.4)) continue
          boilers.push(placed(p[0], h, p[1], 0.1))
          left--
        }
    }
  })
  const depth = depthOf()
  for (const [m, map] of [[walls, facade(false)], [feet, facade(true)], [roofs, null]] as const) {
    if (!m.at.length) continue
    const o = new THREE.Mesh(m.done(), rising(new THREE.MeshLambertMaterial({ vertexColors: true, map, side: THREE.DoubleSide })))
    o.castShadow = o.receiveShadow = true
    o.customDepthMaterial = depth
    o.frustumCulled = false
    group.add(o)
  }
  group.add(lines(ink, inkAway, '#8A847B'))
  set.model(MODELS.boiler(), boilers, { reach: 60 })
  // they appear once their house has risen
  set.model(MODELS.balcony(), balconies[0], { reach: small ? 22 : 40 })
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
  set.many(car.body, new THREE.MeshLambertMaterial(), cars, { colours: cars.map((_, i) => COATS[Math.floor(roll(i + 31) * COATS.length)]) })
  for (const [g, c] of [[car.glass, '#66707E'], [car.wheels, C.dark], [car.hubs, '#C9CCCB'], [car.lights, '#FFF3CF'], [car.tails, '#C76F6B']] as const) set.many(g, new THREE.MeshLambertMaterial({ color: c }), cars, { shadow: false })
  const drawn: number[] = []
  const pt = new THREE.Vector3()
  for (const m of cars) for (let i = 0; i < car.ink.count; i++) pt.fromBufferAttribute(car.ink, i).applyMatrix4(m), drawn.push(pt.x, pt.y, pt.z)
  if (drawn.length) group.add(lines(drawn, 0.55))
  return group
}
