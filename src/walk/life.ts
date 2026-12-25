// What moves: cars that keep to their side, stop at a red light and let the child cross, buses at their real stops, people,
// dogs, cyclists on the real cycle ways, cats where the city feeds them, birds. Nobody counted these: they are drawn, not measured.
import * as THREE from 'three'
import type { P2, Plan, Street } from '../find/api'
import type { Land } from './city'
import type { Dressed } from './dress'
import { even, far, nearestStreet, onLine } from './ground'
import { C, figure, walks } from './kit'
import { COATS, bus, carParts, cat, cycle, dog } from './models'
import { placed, roll } from './stagehand'

type Road = { line: P2[]; half: number; lanes: 1 | 2; zebras: number[]; lights: { s: number; group: number }[]; halts: { s: number; dir: 1 | -1 }[] }
type Car = { road: Road; s: number; dir: 1 | -1; v: number; long: number; bus: boolean; wait: number; halted: number; rest: number; go: number; at: P2; head: P2; top: number }
const GREEN = 9

export class Life {
  private roads: Road[] = []
  private cars: Car[] = []
  private parts: THREE.InstancedMesh[] = []
  private buses: THREE.Group[] = []
  private riders: { g: THREE.Group; f: ReturnType<typeof figure>; line: P2[]; s: number; v: number }[] = []
  private people: { f: ReturnType<typeof figure>; line: P2[]; s: number; v: number; aside: number; dog: THREE.Object3D | null }[] = []
  private cats: THREE.Object3D[] = []
  private birds: { m: THREE.InstancedMesh; n: number }
  private clouds: THREE.Group
  private group = new THREE.Group()
  private dressed: Dressed
  private phase = -1
  private far: number

  constructor(scene: THREE.Scene, land: Land, plan: Plan, real: Street | null, dressed: Dressed, path: P2[], small: boolean) {
    this.dressed = dressed
    this.far = small ? 65 : 120
    scene.add(this.group)
    const near = (line: P2[], reach: number) => line.some((p) => onLine(p, path).d < reach)

    // ---- the roads that a car can drive: wide enough between the parked ones
    const crossings = plan.places.filter((p) => p.kind === 'crossing').map((p) => land.to(p.at))
    for (const st of land.streets) {
      if (!/\p{L}/u.test(st.name ?? '') || st.half < 3 || /^(שביל|משעול|סמטת)/.test(st.name ?? '')) continue
      const line = even(st.line, 1)
      if (line.length < 45 || !near(line, 130)) continue
      const spot = (p: P2, reach: number) => {
        const o = line.reduce((b, q, i) => (far(q, p) < b.d ? { d: far(q, p), i } : b), { d: reach, i: -1 })
        return o.i
      }
      this.roads.push({
        line, half: st.half, lanes: st.half >= 4.9 ? 2 : 1,
        zebras: crossings.map((c) => spot(c, st.half + 3)).filter((i) => i >= 0),
        lights: dressed.junctions.flatMap((j) => {
          const i = spot(j.at, 11)
          if (i < 0) return []
          const [a, b] = [line[Math.max(0, i - 3)], line[Math.min(line.length - 1, i + 3)]]
          const n = far(a, b) || 1
          return [{ s: i, group: Math.abs(((b[0] - a[0]) * j.axis[0] + (b[1] - a[1]) * j.axis[1]) / n) > 0.6 ? 0 : 1 }]
        }),
        halts: dressed.stops.flatMap((p) => {
          const o = nearestStreet(p, land.streets)
          if (o?.street !== st) return []
          const i = spot(p, st.half + 8)
          if (i < 1 || i > line.length - 12) return []
          const d: P2 = [line[i + 1][0] - line[i - 1][0], line[i + 1][1] - line[i - 1][1]]
          // it stops at its right
          return [{ s: i, dir: (-d[1] * (p[0] - line[i][0]) + d[0] * (p[1] - line[i][1]) > 0 ? 1 : -1) as 1 | -1 }]
        }).filter((h, i, all) => !all.slice(0, i).some((o) => o.dir === h.dir && Math.abs(o.s - h.s) < 14)),
      })
    }
    const total = this.roads.reduce((n, r) => n + r.line.length * r.lanes, 0)
    const want = Math.min(small ? 14 : 30, Math.round(total / 55))
    let k = 0
    for (const r of this.roads) {
      const n = Math.max(r.line.length > 90 ? 1 : 0, Math.round((want * r.line.length * r.lanes) / (total || 1)))
      const one = roll(k + 3) > 0.5 ? 1 : -1
      for (let i = 0; i < n; i++, k++) {
        const dir = (r.lanes === 2 ? (i % 2 ? 1 : -1) : one) as 1 | -1
        this.cars.push({ road: r, s: ((i + roll(k)) / n) * (r.line.length - 1), dir, v: 5, long: 4.2, bus: false, wait: 0, halted: -1, rest: 0, go: 0, at: [0, 0], head: [1, 0], top: r.lanes === 2 ? 9.5 : 6.5 })
      }
      if (r.halts.length && r.half > 4.2 && this.buses.length < (small ? 1 : 3)) {
        this.cars.push({ road: r, s: roll(k + 9) * r.line.length, dir: r.halts[0].dir, v: 5, long: 11.4, bus: true, wait: 0, halted: -1, rest: 0, go: 0, at: [0, 0], head: [1, 0], top: 8 })
        const g = new THREE.Group()
        const b = bus()
        g.add(new THREE.Mesh(b.body, new THREE.MeshLambertMaterial({ vertexColors: true })), ink(b.ink))
        this.buses.push(g)
        this.group.add(g)
      }
    }
    const small4 = this.cars.filter((c) => !c.bus)
    if (small4.length) {
      const p = carParts()
      const shade = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(2.45, 1, 0.62).translate(0, 0.012, 0)
      for (const [g, colour] of [[p.body, null], [p.glass, '#66707E'], [p.wheels, C.dark], [p.hubs, '#C9CCCB'], [p.lights, '#FFF3CF'], [p.tails, '#C76F6B'], [shade, 'shade']] as const) {
        const m = new THREE.InstancedMesh(g, colour === 'shade' ? new THREE.MeshBasicMaterial({ color: C.dark, transparent: true, opacity: 0.22, depthWrite: false }) : new THREE.MeshLambertMaterial({ color: colour ?? '#ffffff' }), small4.length)
        if (!colour) small4.forEach((_, i) => m.setColorAt(i, COATS[Math.floor(roll(i + 131) * COATS.length)]))
        m.frustumCulled = false
        this.parts.push(m)
        this.group.add(m)
      }
    }

    // ---- people on the pavements, some with a dog
    const COLOURS = [C.adult, '#A9B5C6', '#C7A6A0', '#A8BDA9', '#CDB58F', '#B3A9BD']
    const pup = dog()
    const ways = land.streets.filter((s) => s.line.length > 1).flatMap((s) => [1, -1].map((side) => {
      const l = even(s.line, 1)
      return l.map((p, i): P2 => {
        const [a, b] = [l[Math.max(0, i - 2)], l[Math.min(l.length - 1, i + 2)]]
        const n = far(a, b) || 1
        return [p[0] - ((b[1] - a[1]) / n) * side * (s.half + 1.7), p[1] + ((b[0] - a[0]) / n) * side * (s.half + 1.7)]
      })
    })).filter((l) => l.length > 34 && near(l, 55) && l.filter((p) => land.blocks.busy(p)).length === 0)
    const crowd = Math.min(small ? 12 : 26, ways.length * 2)
    for (let i = 0; i < crowd; i++) {
      const w = ways[(i * 7) % ways.length]
      const line = i % 2 ? [...w].reverse() : w
      const f = walks(figure(COLOURS[i % COLOURS.length], 1.62 + roll(i) * 0.2, false, i))
      let d: THREE.Object3D | null = null
      if (i % 5 === 2) {
        d = new THREE.Mesh(pup.body, new THREE.MeshLambertMaterial({ vertexColors: true }))
        this.group.add(d)
      }
      this.group.add(f.group)
      this.people.push({ f, line, s: roll(i + 40) * (line.length - 3), v: 1 + roll(i + 8) * 0.5, aside: (roll(i + 5) - 0.5) * 1.1, dog: d })
    }

    // ---- cyclists
    const bike = cycle()
    const lanes = (real?.bikeways ?? []).map((w) => even(w.line.map(land.to), 1)).filter((l) => l.length > 40 && near(l, 110)).slice(0, small ? 2 : 6)
    lanes.forEach((l, i) => {
      const g = new THREE.Group()
      const b = new THREE.Mesh(bike.body, new THREE.MeshLambertMaterial({ vertexColors: true }))
      const f = walks(figure(COLOURS[(i + 1) % COLOURS.length], 1.7, false, i * 2 + 1))
      f.group.position.set(-0.2, 0.08, 0)
      f.group.rotation.set(0, Math.PI / 2, 0)
      f.wave(0.2)
      g.add(b, f.group)
      this.group.add(g)
      this.riders.push({ g, f, line: i % 2 ? [...l].reverse() : l, s: roll(i + 60) * (l.length - 3), v: 3.6 + roll(i) })
    })

    // ---- cats, at the feeding places of the city's list
    const c = cat()
    for (const p of dressed.cats.flatMap((q) => [q, q, q])) {
      const m = new THREE.Mesh(c.body, new THREE.MeshLambertMaterial({ vertexColors: true }))
      const a = roll(this.cats.length + p[0]) * 6.3
      m.position.set(p[0] + Math.cos(a) * 1.1, 0, p[1] + Math.sin(a) * 1.1)
      m.rotation.y = a + 2
      this.cats.push(m)
      this.group.add(m)
    }

    // ---- birds and clouds
    const wing = new THREE.BufferGeometry()
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.13, 0, 0, -0.13, -0.42, 1, -0.05, 0, 0, 0.13, 0.42, 1, -0.05, 0, 0, -0.13], 3))
    const n = small ? 7 : 11
    const birds = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: '#6F6A63', side: THREE.DoubleSide }), n)
    birds.frustumCulled = false
    this.birds = { m: birds, n }
    this.group.add(birds)
    this.clouds = new THREE.Group()
    for (let i = 0; i < 7; i++) {
      const g = new THREE.Group()
      const w = 26 + roll(i) * 30
      for (let j = 0; j < 5; j++) {
        const m = new THREE.Mesh(new THREE.CircleGeometry(1, 30), new THREE.MeshBasicMaterial({ color: '#FFFFFF', fog: false }))
        const r = w * (0.2 + 0.16 * Math.sin((j / 4) * Math.PI))
        m.scale.set(r * 1.35, r, 1)
        m.position.set((j - 2) * w * 0.33, Math.sin((j / 4) * Math.PI) * w * 0.12, j * 0.02)
        g.add(m)
      }
      const a = (i / 7) * Math.PI * 2 + roll(i + 2)
      g.position.set(Math.cos(a) * 520, 150 + roll(i + 4) * 110, Math.sin(a) * 520)
      g.lookAt(0, g.position.y, 0)
      this.clouds.add(g)
    }
    this.group.add(this.clouds)
    this.group.visible = false
  }

  /** `here` is where the child is, `on` whether the city has finished rising */
  tick(dt: number, clock: number, here: P2, eye: THREE.Vector3, on: boolean, calm: boolean) {
    this.group.visible = on
    if (!on) return
    const step = calm ? 0 : dt
    if (calm) clock = 0
    this.clouds.rotation.y = calm ? 0 : clock * 0.004

    // ---- the lights change together
    const phase = Math.floor(clock / GREEN) % 2
    if (phase !== this.phase && this.dressed.lenses) {
      const { red, green, group } = this.dressed.lenses
      group.forEach((g, i) => (red.setColorAt(i, new THREE.Color(g === phase ? '#6b5450' : '#E8605A')), green.setColorAt(i, new THREE.Color(g === phase ? '#5FBF7F' : '#56645a'))))
      red.instanceColor!.needsUpdate = green.instanceColor!.needsUpdate = true
    }
    this.phase = phase

    // ---- cars and buses
    const v3 = new THREE.Vector3()
    let [i, b] = [0, 0]
    for (const c of this.cars) {
      const { line } = c.road
      const L = line.length - 1
      const ahead = (s: number) => (s - c.s) * c.dir
      let room = Infinity
      const stopAt = (d: number) => d > -1 && d < 40 && (room = Math.min(room, d))
      const nose = c.long / 2
      for (const o of this.cars) if (o !== c && o.road === c.road && o.dir === c.dir && ahead(o.s) > 0) stopAt(ahead(o.s) - o.long / 2 - nose - 2.2)
      for (const l of c.road.lights) if (l.group !== phase && ahead(l.s) > 7) stopAt(ahead(l.s) - 9.5 - nose)
      // whoever is on the crossing, or on the road ahead, goes first
      for (const z of c.road.zebras) if (far(line[z], here) < c.road.half + 2.4 && ahead(z) > nose) stopAt(ahead(z) - nose - 3)
      const o = onLine(here, line)
      if (o.d < c.road.half + 0.4 && far(here, c.at) < 26) {
        const d = (here[0] - c.at[0]) * c.head[0] + (here[1] - c.at[1]) * c.head[1]
        if (d > 0) stopAt(d - nose - 3.4)
      }
      // a car of another street that is already in the way
      const p: P2 = [c.at[0] + c.head[0] * (nose + 4), c.at[1] + c.head[1] * (nose + 4)]
      if (c.go <= 0 && this.cars.some((q) => q.road !== c.road && far(q.at, p) < 3 + q.long / 2 && (q.v > 0.5 || q.wait > c.wait))) stopAt(0)
      if (c.bus) {
        for (const [j, h] of c.road.halts.entries()) if (h.dir === c.dir && c.halted !== j && ahead(h.s) > -1 && ahead(h.s) < 30) {
          stopAt(ahead(h.s))
          if (ahead(h.s) < 0.6 && (c.rest += step) > 4.5) (c.halted = j), (c.rest = 0)
        }
      }
      const want = room < 0.4 ? 0 : Math.min(c.top, Math.sqrt(2 * 2.6 * Math.max(0, room)))
      c.v += Math.max(-7 * step, Math.min(2.4 * step, want - c.v))
      // whoever has waited gets a clear turn, long enough to pass
      c.wait = c.v < 0.3 ? c.wait + step : 0
      c.go = Math.max(0, c.go - step)
      if (c.wait > 2.5 + ((c.road.line.length + c.dir) % 5) * 0.4) (c.wait = 0), (c.go = 4)
      c.s += c.v * step * c.dir
      if (c.s < 0 || c.s > L) {
        c.s = c.dir > 0 ? 0 : L
        c.halted = -1
      }
      const at = Math.min(L - 1, Math.max(0, Math.floor(c.s)))
      const [q0, q1] = [line[Math.max(0, at - 1)], line[Math.min(L, at + 2)]]
      const n = far(q0, q1) || 1
      c.head = [((q1[0] - q0[0]) / n) * c.dir, ((q1[1] - q0[1]) / n) * c.dir]
      const f = c.s - at
      const off = c.road.lanes === 2 ? (c.bus ? c.road.half * 0.36 : 1.5) : 0
      c.at = [line[at][0] + (line[at + 1][0] - line[at][0]) * f - c.head[1] * off, line[at][1] + (line[at + 1][1] - line[at][1]) * f + c.head[0] * off]
      const edge = Math.min(1, Math.min(c.s, L - c.s) / 7)
      const turn = Math.atan2(-c.head[1], c.head[0])
      if (c.bus) {
        const g = this.buses[b++]
        g.position.set(c.at[0], 0.02, c.at[1])
        g.rotation.y = turn
        g.scale.setScalar(Math.max(0.001, edge))
        continue
      }
      const size = v3.set(c.at[0], 0, c.at[1]).distanceTo(eye) < 2.6 ? 0.0001 : Math.max(0.0001, edge)
      const m = placed(c.at[0], 0.02, c.at[1], turn, size, size * (1 + roll(i + 21) * 0.12), size * 1.78)
      for (const part of this.parts) part.setMatrixAt(i, m)
      i++
    }
    for (const part of this.parts) part.instanceMatrix.needsUpdate = true

    // ---- people
    const walk = (line: P2[], s: number, aside: number) => {
      const j = Math.min(line.length - 2, Math.floor(s))
      const [a, z] = [line[j], line[j + 1]]
      const n = far(a, z) || 1
      const h: P2 = [(z[0] - a[0]) / n, (z[1] - a[1]) / n]
      return { x: a[0] + (z[0] - a[0]) * (s - j) - h[1] * aside, z: a[1] + (z[1] - a[1]) * (s - j) + h[0] * aside, h }
    }
    for (const p of this.people) {
      p.s = (p.s + p.v * step) % (p.line.length - 2)
      const o = walk(p.line, p.s, p.aside)
      const d = Math.hypot(o.x - eye.x, o.z - eye.z)
      const size = Math.min(1, Math.max(0, (Math.min(p.s, p.line.length - 2 - p.s) - 0.3) * 4))
      const show = d < this.far + eye.y && d > 1.5 && size > 0.05
      p.f.group.visible = show
      if (p.dog) p.dog.visible = show
      if (!show) continue
      const turn = Math.atan2(o.h[0], o.h[1])
      p.f.group.position.set(o.x, 0.02, o.z)
      p.f.group.rotation.y = turn
      p.f.stride(p.s * 2.7, 0.5)
      if (p.dog) {
        const e = walk(p.line, Math.min(p.line.length - 2.01, p.s + 0.7), p.aside + 0.55)
        p.dog.position.set(e.x, 0.02 + Math.abs(Math.sin(p.s * 6)) * 0.02, e.z)
        p.dog.rotation.y = turn + Math.sin(clock + p.v * 9) * 0.2
      }
    }
    for (const r of this.riders) {
      r.s = (r.s + r.v * step) % (r.line.length - 2)
      const o = walk(r.line, r.s, 0)
      const size = Math.min(1, r.s / 3, (r.line.length - 2 - r.s) / 3)
      r.g.visible = size > 0.05 && Math.hypot(o.x - eye.x, o.z - eye.z) > 2
      r.g.position.set(o.x, 0.02, o.z)
      r.g.rotation.y = Math.atan2(-o.h[1], o.h[0])
      r.g.scale.setScalar(Math.max(0.05, size))
      r.f.stride(r.s * 1.6, 0.55)
      r.f.wave(0.17)
    }
    this.cats.forEach((c, j) => (c.rotation.z = Math.sin(clock * 0.9 + j) * 0.03))

    // ---- a flock that circles over the roofs near her
    this.birds.m.visible = eye.y < 14
    const m = new THREE.Matrix4()
    const q4 = new THREE.Quaternion()
    for (let j = 0; j < this.birds.n; j++) {
      const flock = j % 2
      const a = (calm ? 1 : clock) * (flock ? 0.16 : -0.21) + flock * 2 + (j >> 1) * 0.07
      const r = 34 + flock * 26 + Math.sin(j * 2.4) * 5
      v3.set(here[0] + Math.cos(a) * r, 24 + flock * 9 + Math.sin(a * 3 + j) * 1.6 + (j % 5) * 0.7, here[1] + Math.sin(a) * r)
      q4.setFromEuler(new THREE.Euler(0, -a + (flock ? 0 : Math.PI), 0))
      m.compose(v3, q4, new THREE.Vector3(1, 0.1 + 0.32 * Math.sin((calm ? 0 : clock) * 9 + j * 1.7), 1))
      this.birds.m.setMatrixAt(j, m)
    }
    this.birds.m.instanceMatrix.needsUpdate = true
  }
}
const inkLine = new THREE.LineBasicMaterial({ color: C.ink })
function ink(points: number[]) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  return new THREE.LineSegments(g, inkLine)
}
