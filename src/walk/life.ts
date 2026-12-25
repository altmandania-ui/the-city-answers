// What moves: cars that keep to their side, stop at a red light and let the child cross, buses at their real stops, people,
// dogs, cyclists on the real cycle ways, cats where the city feeds them, birds. Nobody counted these: they are drawn, not measured.
import * as THREE from 'three'
import type { P2, Street } from '../find/api'
import type { Land } from './city'
import type { Dressed } from './dress'
import { LANE, PAVED, ZEBRA, even, far, nearestStreet, onLine } from './ground'
import { overs, type Lights, type Over } from './traffic'
import { C, figure, walks } from './kit'
import { COATS, bus, carParts, carSkins, cat, cycle, dog } from './models'
import { placed, roll } from './stagehand'

type Road = { line: P2[]; half: number; lanes: 1 | 2; zebras: { s: number; id: number }[]; lights: { j: number; group: number; stop: { 1: number; '-1': number } }[]; halts: { s: number; dir: 1 | -1 }[] }
type Car = { road: Road; s: number; dir: 1 | -1; v: number; long: number; bus: boolean; wait: number; halted: number; rest: number; go: number; at: P2; head: P2; top: number }

const OFF = new THREE.Color('#4d4844')
const ON = { red: new THREE.Color('#FF5A4E'), amber: new THREE.Color('#FFC04A'), green: new THREE.Color('#5FE08A') }

export class Life {
  private roads: Road[] = []
  private cars: Car[] = []
  private parts: THREE.InstancedMesh[] = []
  private buses: THREE.Group[] = []
  private riders: { g: THREE.Group; f: ReturnType<typeof figure>; line: P2[]; s: number; v: number }[] = []
  private people: { f: ReturnType<typeof figure>; line: P2[]; s: number; v: number; aside: number; dog: THREE.Object3D | null; over: Over[]; met: Over | null }[] = []
  private cats: THREE.Object3D[] = []
  private birds: { m: THREE.InstancedMesh; n: number }
  private group = new THREE.Group()
  private dressed: Dressed
  private law: Lights
  private far: number

  constructor(scene: THREE.Scene, land: Land, real: Street, dressed: Dressed, path: P2[], small: boolean, law: Lights) {
    this.dressed = dressed
    this.law = law
    this.far = small ? 65 : 120
    scene.add(this.group)
    const near = (line: P2[], reach: number) => line.some((p) => onLine(p, path).d < reach)

    // ---- the roads that a car can drive: wide enough between the parked ones
    for (const st of land.streets) {
      if (!/\p{L}/u.test(st.name ?? '') || st.half < 2.4 || /^(שביל|משעול|סמטת)/.test(st.name ?? '')) continue
      const line = even(st.line, 1)
      if (line.length < 45 || !near(line, 130)) continue
      const spot = (p: P2, reach: number) => {
        const o = line.reduce((b, q, i) => (far(q, p) < b.d ? { d: far(q, p), i } : b), { d: reach, i: -1 })
        return o.i
      }
      const zebras = land.crossings.filter((c) => c.street === st).map((c) => ({ s: spot(c.at, 6), id: c.id, lit: c.lit })).filter((z) => z.s >= 0)
      this.roads.push({
        line, half: st.half, lanes: st.half >= 4.4 ? 2 : 1,
        zebras,
        lights: law.junctions.flatMap((o, j) => {
          const i = spot(o.at, 14)
          if (i < 0) return []
          const [a, b] = [line[Math.max(0, i - 3)], line[Math.min(line.length - 1, i + 3)]]
          const n = far(a, b) || 1
          // the line to stop at is before the crossing, when there is one on this side
          const near = zebras.filter((z) => z.lit && Math.abs(z.s - i) < 24).map((z) => z.s)
          return [{ j, group: law.group(j, [(b[0] - a[0]) / n, (b[1] - a[1]) / n]), stop: { 1: Math.min(i - 8, ...near.map((z) => z - 2.6)), '-1': Math.max(i + 8, ...near.map((z) => z + 2.6)) } }]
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
      if (r.halts.length && r.half > 3.6 && this.buses.length < (small ? 1 : 3)) {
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
      const skins = carSkins()
      for (const [g, part] of [[p.body, 'body'], [p.glass, 'glass'], [p.wheels, 'wheels'], [p.hubs, 'hubs'], [p.lights, 'lights'], [p.tails, 'tails'], [shade, null]] as const) {
        const m = new THREE.InstancedMesh(g, !part ? new THREE.MeshBasicMaterial({ color: C.dark, transparent: true, opacity: 0.22, depthWrite: false }) : skins[part], small4.length)
        if (part === 'body') small4.forEach((_, i) => m.setColorAt(i, COATS[Math.floor(roll(i + 131) * COATS.length)]))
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
        return [p[0] - ((b[1] - a[1]) / n) * side * (s.half + 1.15), p[1] + ((b[0] - a[0]) / n) * side * (s.half + 1.15)]
      })
    })).flatMap((l) => {
      // whoever walks here crosses only where it is allowed: a way that does not is cut there
      const out: P2[][] = []
      let from = 0
      for (const o of overs(l, land.floor, land.crossings)) if (!o.on) out.push(l.slice(from, Math.floor(o.a))), (from = Math.ceil(o.b))
      return [...out, l.slice(from)]
    }).filter((l) => l.length > 34 && near(l, 55) && l.filter((p) => land.floor.at(p) !== PAVED && land.floor.at(p) !== ZEBRA && land.floor.at(p) !== LANE).length < l.length * 0.12 && !l.some((p) => land.blocks.busy(p)))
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
      const over = overs(line, land.floor, land.crossings)
      let s = roll(i + 40) * (line.length - 3)
      if (over.some((o) => s > o.a - 1 && s < o.b)) s = 0
      this.people.push({ f, line, s, v: 1 + roll(i + 8) * 0.5, aside: (roll(i + 5) - 0.5) * 1.1, dog: d, over, met: null })
    }

    // ---- cyclists
    const bike = cycle()
    const lanes = real.bikeways.map((w) => even(w.line.map(land.to), 1)).filter((l) => l.length > 40 && near(l, 110)).slice(0, small ? 2 : 6)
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

    // ---- birds
    const wing = new THREE.BufferGeometry()
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.13, 0, 0, -0.13, -0.42, 1, -0.05, 0, 0, 0.13, 0.42, 1, -0.05, 0, 0, -0.13], 3))
    const n = small ? 7 : 11
    const birds = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: '#6F6A63', side: THREE.DoubleSide }), n)
    birds.frustumCulled = false
    this.birds = { m: birds, n }
    this.group.add(birds)
    this.group.visible = false
  }

  /** no car comes at this spot before whoever steps down now is over */
  clear(at: P2, half: number) {
    return !this.cars.some((c) => {
      const [dx, dz] = [at[0] - c.at[0], at[1] - c.at[1]]
      const d = dx * c.head[0] + dz * c.head[1]
      if (Math.abs(dx * -c.head[1] + dz * c.head[0]) > half + 0.5) return false
      return Math.abs(d) < c.long / 2 + 1.2 || (d > 0 && c.v > 0.7 && d - c.long / 2 < c.v * 3 + 2)
    })
  }
  /** a step along a line: down to the road only when it is one's turn. Returns how far along the line one is now. */
  cross(line: P2[], s: number, by: number, over: Over[], clock: number) {
    const to = s + by
    for (const o of over) {
      const c = o.on
      if (s > o.a && s < o.b) {
        if (c) this.claim(c.id)
        return Math.max(to, s)
      }
      if (s > o.a || to <= o.a) continue
      const mid = line[Math.round((o.a + o.b) / 2)]
      if (c?.lit ? this.law.walk(c, clock).go : (c && this.claim(c.id), this.clear(mid, (o.b - o.a) / 2))) {
        if (c) this.claim(c.id)
        return o.a + 0.01
      }
      return s
    }
    return to
  }
  claim(id: number) {
    this.law.claims.set(id, 1)
  }

  /** `here` is where the child is, `on` whether the city has finished rising */
  tick(dt: number, clock: number, here: P2, eye: THREE.Vector3, on: boolean, calm: boolean) {
    this.group.visible = on
    if (!on) return
    const step = calm ? 0 : dt
    if (calm) clock = 0

    // ---- the lights, each junction in its own time
    const { law } = this
    if (this.dressed.lenses) {
      const { red, amber, green, of } = this.dressed.lenses
      of.forEach((o, i) => {
        const now = law.cars(o.j, o.group, clock)
        red.setColorAt(i, now === 'stop' ? ON.red : OFF)
        amber.setColorAt(i, now === 'amber' ? ON.amber : OFF)
        green.setColorAt(i, now === 'go' ? ON.green : OFF)
      })
      red.instanceColor!.needsUpdate = amber.instanceColor!.needsUpdate = green.instanceColor!.needsUpdate = true
    }
    if (this.dressed.men) {
      const { red, green, of } = this.dressed.men
      of.forEach((c, i) => {
        const { go } = law.walk(c, clock)
        red.setColorAt(i, go ? OFF : ON.red)
        green.setColorAt(i, go ? ON.green : OFF)
      })
      red.instanceColor!.needsUpdate = green.instanceColor!.needsUpdate = true
    }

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
      const brake = (d: number) => (c.v * c.v) / (2 * Math.max(0.1, d)) // how hard it would have to brake
      for (const l of c.road.lights) {
        const now = law.cars(l.j, l.group, clock)
        const d = ahead(l.stop[c.dir]) - nose
        if (now !== 'go' && d > -1 && (now === 'stop' || brake(d) < 3.4)) stopAt(d)
      }
      // whoever is at the crossing, or on the road ahead, goes first
      for (const z of c.road.zebras) if (law.claims.get(z.id)) {
        const d = ahead(z.s) - nose - 2.4
        if (d > -1 && brake(d) < 6) stopAt(d)
      }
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

    law.claims.clear()

    // ---- people
    const walk = (line: P2[], s: number, aside: number) => {
      const j = Math.min(line.length - 2, Math.floor(s))
      const [a, z] = [line[j], line[j + 1]]
      const n = far(a, z) || 1
      const h: P2 = [(z[0] - a[0]) / n, (z[1] - a[1]) / n]
      return { x: a[0] + (z[0] - a[0]) * (s - j) - h[1] * aside, z: a[1] + (z[1] - a[1]) * (s - j) + h[0] * aside, h }
    }
    for (const p of this.people) {
      const was = p.s
      p.s = this.cross(p.line, p.s, p.v * step, p.over, clock) % (p.line.length - 2)
      const still = p.s === was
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
      p.f.stride(p.s * 2.7, still ? 0 : 0.5)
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
      r.f.pose('ride', r.s * 1.6)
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
const inkLine = new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.3 })
function ink(points: number[]) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  return new THREE.LineSegments(g, inkLine)
}
