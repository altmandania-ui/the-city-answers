// What moves: cars that keep to their side, stop at a red light and let the child cross, buses at their real stops, people,
// cyclists on the real cycle ways, street cats, birds. Nobody counted these: they are drawn, not measured.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2, Street } from '../find/api'
import type { Land } from './city'
import type { Dressed } from './dress'
import { heads, LANE, PAVED, ZEBRA, even, far, nearestStreet, onLine } from './ground'
import { overs, type Crossing, type Lights, type Over } from './traffic'
import { C, figure, walks } from './kit'
import { LINE } from './carlight'
import { Traffic } from './cars'
import { BESIDE, rowsOf } from './kerbside'
import { Form, bag, cycle, thingSkin } from './models'
import { onBag, printed, type House } from './prints'
import { CREW } from './people'
import type { Crew } from './works'
import { Shouts, type Loud } from './shouts'
import { Cats } from './cats'
import { roll } from './stagehand'

type Road = { /** how far to one side of the middle it is driven, seen along the line */ aside: number; line: P2[]; half: number; lanes: 1 | 2; /** the way it is driven where there is one lane */ way: 1 | -1; zebras: { s: number; id: number }[]; lights: { j: number; group: number; stop: { 1: number; '-1': number } }[]; halts: { s: number; dir: 1 | -1 }[] }
type Car = { road: Road; s: number; dir: 1 | -1; v: number; long: number; bus: boolean; /** brings somebody's food, on a scooter */ food?: House; wait: number; halted: number; rest: number; go: number; at: P2; head: P2; top: number; /** metres since it set out, for its wheels */ gone: number; brake: number; /** how far its body still is from the line it turned into, and how it still stands */ slip: P2; skew: number; turn: number }

/** the shortest way from one direction to another */
const bend1 = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** the same crossings, met from the other end */
const back = (over: Over[], n: number): Over[] => over.map((o) => ({ ...o, a: n - 1 - o.b, b: n - 1 - o.a })).reverse()

const OFF = new THREE.Color('#4d4844')
const ON = { red: new THREE.Color('#FF5A4E'), amber: new THREE.Color('#FFC04A'), green: new THREE.Color('#5FE08A') }

export class Life {
  private roads: Road[] = []
  private cars: Car[] = []
  private traffic: Traffic
  private riders: { g: THREE.Group; f: ReturnType<typeof figure>; line: P2[]; s: number; v: number; turn: number }[] = []
  private people: { f: ReturnType<typeof figure>; line: P2[]; s: number; go: number; v: number; aside: number; over: Over[]; met: Over | null; turn: number; child: boolean }[] = []
  private shouts = new Shouts()
  /** where a horn is heard, for this one tick */
  get horn() {
    return this.shouts.horn
  }
  private waiting: { f: ReturnType<typeof figure>; t: number }[] = []
  cats!: Cats
  hour = 8
  /** what is said just now, for the ear */
  get words() {
    return this.shouts.words
  }
  private birds!: { m: THREE.InstancedMesh; n: number }
  private group = new THREE.Group()
  private dressed: Dressed
  private law: Lights
  private far: number

  constructor(scene: THREE.Scene, land: Land, dressed: Dressed, path: P2[], small: boolean, law: Lights) {
    this.dressed = dressed
    this.law = law
    this.far = small ? 65 : 120
    scene.add(this.group)
    const near = (line: P2[], reach: number) => line.some((p) => onLine(p, path).d < reach)

    // ---- the roads that a car can drive: wide enough between the parked ones
    for (const [n0, st] of land.streets.entries()) {
      if (!/\p{L}/u.test(st.name ?? '') || st.half < 2.4 || /^(שביל|משעול|סמטת)/.test(st.name ?? '')) continue
      const line = even(st.line, 1)
      if (line.length < 45 || !near(line, 130)) continue
      const spot = (p: P2, reach: number) => {
        const o = line.reduce((b, q, i) => (far(q, p) < b.d ? { d: far(q, p), i } : b), { d: reach, i: -1 })
        return o.i
      }
      const zebras = land.crossings.filter((c) => c.street === st).map((c) => ({ s: spot(c.at, 6), id: c.id, lit: c.lit })).filter((z) => z.s >= 0)
      this.roads.push({
        line, aside: land.drawn && Math.abs(rowsOf(st, n0)) === 1 ? -rowsOf(st, n0) * BESIDE : 0, half: st.half, lanes: st.half >= 4.4 ? 2 : 1, way: 1,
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
    const want = Math.min(small ? 16 : 48, Math.round(total / 34))
    let k = 0
    let buses = 0
    for (const r of this.roads) {
      const n = Math.max(r.line.length > 90 ? 1 : 0, Math.round((want * r.line.length * r.lanes) / (total || 1)))
      const one = (r.way = roll(k + 3) > 0.5 ? 1 : -1)
      for (let i = 0; i < n; i++, k++) {
        const dir = (r.lanes === 2 ? (i % 2 ? 1 : -1) : one) as 1 | -1
        this.cars.push({ road: r, s: ((i + roll(k)) / n) * (r.line.length - 1), dir, v: 5, long: 4.2, bus: false, wait: 0, halted: -1, rest: 0, go: 0, at: [0, 0], head: [1, 0], top: r.lanes === 2 ? 9.5 : 6.5, gone: 0, brake: 0, slip: [0, 0], skew: 0, turn: 0 })
      }
      if (r.halts.length && r.half > 3.6 && buses < (small ? 1 : 3)) {
        this.cars.push({ road: r, s: roll(k + 9) * r.line.length, dir: r.halts[0].dir, v: 5, long: 11.4, bus: true, wait: 0, halted: -1, rest: 0, go: 0, at: [0, 0], head: [1, 0], top: 8, gone: 0, brake: 0, slip: [0, 0], skew: 0, turn: 0 })
        buses++
      }
    }
    // ---- and between them those who bring the food: orange, turquoise, orange, turquoise
    const busy = this.roads.filter((r) => r.line.length > 40 && near(r.line, 60)).sort((a, b) => Math.min(...a.line.map((p) => onLine(p, path).d)) - Math.min(...b.line.map((p) => onLine(p, path).d)))
    for (let i = 0; busy.length && i < (small ? 3 : 8); i++) {
      const r = busy[(i * 2) % Math.min(busy.length, 5)]
      const dir = (r.lanes === 2 ? (i % 2 ? 1 : -1) : r.way) as 1 | -1
      this.cars.push({ road: r, s: roll(i + 77.3) * (r.line.length - 2), dir, v: 5, long: 1.95, bus: false, food: i % 2 ? 'wolt' : 'bis', wait: 0, halted: -1, rest: 0, go: 0, at: [0, 0], head: [1, 0], top: 9 + roll(i + 5) * 2, gone: 0, brake: 0, slip: [0, 0], skew: 0, turn: 0 })
    }
    this.traffic = new Traffic(this.group, this.cars.map((c) => c.food ?? c.bus))
    this.cars.forEach((c, i) => (c.long = this.traffic.long(i)))
    this.group.visible = false
  }
  /** how many of those who walk are there: a weak machine has a quieter street */
  share = 1;
  /** those who walk, wait, build and ride, and the cats, a few at a time */
  *fill(scene: THREE.Scene, land: Land, real: Street, path: P2[], small: boolean, crew: Crew) {
    const { dressed } = this
    const near = (line: P2[], reach: number) => line.some((p) => onLine(p, path).d < reach)
    yield

    // ---- people on the pavements
    const COLOURS = [C.adult, '#A9B5C6', '#C7A6A0', '#A8BDA9', '#CDB58F', '#B3A9BD']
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
    // most of them on the pavements that she walks on
    const beside = ways.filter((l) => l.filter((p) => onLine(p, path).d < 7).length > 20)
    const crowd = Math.min(small ? 20 : 50, ways.length * 6)
    for (let i = 0; i < crowd; i++) {
      if (i % 4 === 3) yield
      // half of them go with somebody: children in twos and threes, or a child beside a grown one
      const with1 = i % 5 === 2 || i % 5 === 3 ? this.people[this.people.length - 1] : null
      const w = beside.length && i % 10 < 6 ? beside[Math.floor(i / 5) % beside.length] : ways[(i * 7) % ways.length]
      const line = with1 ? with1.line : i % 2 ? [...w].reverse() : w
      // it is the hour of school: more than every second one is a child with a bag
      const child = i % 5 !== 0 && i % 5 !== 4
      const f = walks(figure(COLOURS[i % COLOURS.length], child ? 1.18 + roll(i) * 0.34 : 1.62 + roll(i) * 0.2, child, i))
      this.group.add(f.group)
      const over = overs(line, land.floor, land.crossings)
      let s = roll(i + 40) * (line.length - 3)
      if (with1) s = Math.min(line.length - 3, Math.max(0, with1.s - 0.12))
      if (over.some((o) => s > o.a - 1 && s < o.b)) s = 0
      if (with1 && i % 5 === 2) with1.aside = -0.36
      this.people.push({ f, line, s, go: 1, v: with1 ? with1.v : 1 + roll(i + 8) * 0.5, aside: with1 ? (i % 5 === 2 ? 0.36 : 0) : (roll(i + 5) - 0.5) * 1.1, over, met: null, turn: NaN, child })
      // the third one comes a step behind the two
      if (with1 && i % 5 === 3) this.people[this.people.length - 1].s = Math.max(0, with1.s - 1.1)
    }

    yield
    // ---- who builds: before the fence and up on the newest floor
    for (const [i, c] of crew.filter((c) => onLine(c.at, path).d < 60).slice(0, small ? 5 : 14).entries()) {
      const f = walks(figure('#D3E02A', 1.7 + roll(i) * 0.12, false, CREW + i))
      f.group.position.set(c.at[0], c.y, c.at[1])
      f.group.rotation.y = c.turn
      this.group.add(f.group)
      this.waiting.push({ f, t: roll(i + 3) * 9 })
    }

    // ---- and those who wait for the bus
    for (const [j, h] of dressed.halts.filter((h) => onLine(h.at, path).d < 75).slice(0, small ? 2 : 4).entries()) for (let i = 0; i < 2 + Math.floor(roll(j + 0.7) * 3); i++) {
      const [x, z] = [[-0.95, 0.35], [0.85, 0.6], [-2.5, 0.1], [2.9, 0.5]][i]
      const f = walks(figure(COLOURS[(i + j) % COLOURS.length], 1.62 + roll(i + j * 5) * 0.2, false, i + j * 4 + 3))
      f.group.position.set(h.at[0] + Math.cos(h.turn) * x + Math.sin(h.turn) * z, 0.02, h.at[1] - Math.sin(h.turn) * x + Math.cos(h.turn) * z)
      // they look to where the bus comes from
      f.group.rotation.y = h.turn + 0.35 + roll(i + j * 3) * 0.6
      this.group.add(f.group)
      this.waiting.push({ f, t: roll(i + j) * 9 })
    }

    yield
    // ---- cyclists
    const bike = cycle()
    const [cloth, print] = [thingSkin(), printed()]
    cloth.shine()
    const packs = (['wolt', 'bis'] as const).map((h) => { const k = new Form(); bag(k, h === 'wolt' ? '#0E9FC4' : '#F2701D'); return { body: k.done().rotateY(Math.PI / 2), print: mergeGeometries(onBag(h)).rotateY(Math.PI / 2) } })
    const lanes = real.bikeways.map((w) => even(w.line.map(land.to), 1)).filter((l) => l.length > 40 && near(l, 110)).slice(0, small ? 2 : 6)
    lanes.forEach((l, i) => {
      const g = new THREE.Group()
      const b = new THREE.Mesh(bike.body, new THREE.MeshLambertMaterial({ vertexColors: true }))
      const f = walks(figure(i % 2 ? COLOURS[(i + 1) % COLOURS.length] : i % 4 ? '#EE6A1A' : '#0D93B5', 1.7, false, i * 2 + 1))
      f.group.position.set(-0.2, 0.08, 0)
      f.group.rotation.set(0, Math.PI / 2, 0)
      f.wave(0.2)
      g.add(b, f.group)
      // every second one brings somebody's breakfast
      if (i % 2 === 0) {
        const pack = packs[(i / 2) % 2]
        const box = new THREE.Group()
        box.add(new THREE.Mesh(pack.body, cloth.m), new THREE.Mesh(pack.print, print))
        box.position.set(-0.2, 0.09, 0)
        box.rotation.z = -0.25
        g.add(box)
      }
      this.group.add(g)
      this.riders.push({ g, f, line: i % 2 ? [...l].reverse() : l, s: roll(i + 60) * (l.length - 3), v: 3.6 + roll(i), turn: NaN })
    })

    // ---- cats, on the walls and beside the bins and the cars, and where the city's list feeds them
    this.cats = new Cats(scene, land, path, dressed.cats, small, this.group)
    this.group.add(this.cats.group)

    // ---- birds
    const wing = new THREE.BufferGeometry()
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.13, 0, 0, -0.13, -0.42, 1, -0.05, 0, 0, 0.13, 0.42, 1, -0.05, 0, 0, -0.13], 3))
    const n = small ? 7 : 11
    const birds = new THREE.InstancedMesh(wing, new THREE.MeshBasicMaterial({ color: '#6F6A63', side: THREE.DoubleSide }), n)
    birds.frustumCulled = false
    this.birds = { m: birds, n }
    this.group.add(birds)
    this.group.add(this.shouts.sprite)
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
      if (c && this.shut.has(c.id)) return s
      const mid = line[Math.round((o.a + o.b) / 2)]
      if (c?.lit ? this.law.walk(c, clock).go : (c && this.claim(c.id), this.clear(mid, (o.b - o.a) / 2))) {
        if (c) this.claim(c.id)
        return o.a + 0.01
      }
      return s
    }
    return to
  }
  /** crossings where a light of ours stands on red */
  shut = new Set<number>()
  /** which ways the road of a crossing is really driven, seen along the crossing's own `dir`, and in how many lanes */
  /** what drives by just now, for the ear */
  get passing() {
    return this.cars.map((c) => ({ who: c, at: c.at, speed: c.v, bus: c.bus, two: !!c.food }))
  }
  /** who walks and who rides, for the ear: the same objects every time */
  readonly afoot: { at: P2; child: boolean }[] = []
  readonly wheels: P2[] = []
  driven(c: Crossing): { ways: (1 | -1)[]; lanes: 1 | 2 } {
    const road = this.roads.find((r) => r.zebras.some((z) => z.id === c.id))
    if (!road) return { ways: [1, -1], lanes: 2 }
    const at = Math.round(road.zebras.find((o) => o.id === c.id)!.s)
    const [a, b] = [road.line[Math.max(0, at - 1)], road.line[Math.min(road.line.length - 1, at + 1)]]
    const same = (b[0] - a[0]) * c.dir[0] + (b[1] - a[1]) * c.dir[1] > 0 ? 1 : -1
    const ways = [...new Set(this.cars.filter((o) => o.road === road).map((o) => (o.dir * same) as 1 | -1))]
    return { ways: ways.length ? ways : [1, -1], lanes: road.lanes }
  }
  claim(id: number) {
    this.law.claims.set(id, 1)
  }

  /** where a car is on its line, and which way it looks */
  private stand(c: Car) {
    const { line } = c.road
    const L = line.length - 1
    const at = Math.min(L - 1, Math.max(0, Math.floor(c.s)))
    const [q0, q1] = [line[Math.max(0, at - 1)], line[Math.min(L, at + 2)]]
    const n = far(q0, q1) || 1
    c.head = [((q1[0] - q0[0]) / n) * c.dir, ((q1[1] - q0[1]) / n) * c.dir]
    const f = c.s - at
    const off = c.road.lanes === 2 ? (c.bus ? c.road.half * 0.36 : 1.5) : c.road.aside * c.dir
    c.at = [line[at][0] + (line[at + 1][0] - line[at][0]) * f - c.head[1] * off, line[at][1] + (line[at + 1][1] - line[at][1]) * f + c.head[0] * off]
  }
  /** whoever moves throws a shadow into the sharp sheet that follows the walk, never into the one that is drawn once */
  casts(on: boolean) {
    this.traffic.casts(on)
    for (const r of this.riders) (r.g.children[0] as THREE.Mesh).castShadow = on
  }
  /** nobody looks there now: behind the watcher, or too far to be made out */
  unseen(x: number, z: number, camera: THREE.Camera) {
    const [dx, dz] = [x - camera.position.x, z - camera.position.z]
    const d = Math.hypot(dx, dz)
    if (camera.position.y > 14) return d > 260
    if (d > 115) return true
    const e = camera.matrixWorld.elements
    const n = Math.hypot(e[8], e[10]) || 1
    return d > 7 && (-dx * e[8] - dz * e[10]) / (d * n) < 0.3
  }
  /** at the end of its street a car goes on into one that meets it there, to the side on which more of it is left */
  private onward(c: Car): boolean {
    const end = c.road.line[c.dir > 0 ? c.road.line.length - 1 : 0]
    let best: { road: Road; s: number; dir: 1 | -1; left: number } | null = null
    for (const r of this.roads) {
      if (r === c.road || (c.bus && r.half < 3.6)) continue
      const near = r.line.reduce((b, q, i) => (far(q, end) < b.d ? { d: far(q, end), i } : b), { d: 16, i: -1 })
      if (near.i < 0) continue
      const ways: (1 | -1)[] = r.lanes === 2 ? [1, -1] : [r.way]
      for (const dir of ways) {
        const left = dir > 0 ? r.line.length - 1 - near.i : near.i
        const [a, b] = [r.line[near.i], r.line[Math.max(0, Math.min(r.line.length - 1, near.i + dir * 5))]]
        // it does not turn back on itself
        const on = ((b[0] - a[0]) * c.head[0] + (b[1] - a[1]) * c.head[1]) / (far(a, b) || 1)
        if (left < 35 || on < -0.45) continue
        if (this.cars.some((o) => o !== c && o.road === r && o.dir === dir && Math.abs(o.s - near.i) < (o.long + c.long) / 2 + 5)) continue
        if (!best || left + on * 60 > best.left) best = { road: r, s: near.i, dir, left: left + on * 60 }
      }
    }
    if (!best) return false
    Object.assign(c, { road: best.road, s: best.s + best.dir * 4, dir: best.dir, halted: -1, v: Math.min(c.v, 4) })
    return true
  }
  /** `here` is where the child is, `on` whether the city has finished rising */
  tick(dt: number, clock: number, here: P2, camera: THREE.Camera, on: boolean, calm: boolean) {
    const eye = camera.position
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
    this.traffic.begin()
    for (const [i, c] of this.cars.entries()) {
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
      for (const z of c.road.zebras) {
        const now = law.ours.get(z.id)
        if (!now || now === 'go') continue
        const d = ahead(z.s) - nose - LINE - 0.3
        if (d > -1 && (now === 'stop' ? brake(d) < 9 : brake(d) < 3.4)) stopAt(d)
      }
      for (const z of c.road.zebras) if (law.claims.get(z.id) && !law.ours.has(z.id)) {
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
      const was = c.v
      c.v += Math.max(-7 * step, Math.min(2.4 * step, want - c.v))
      // the red lamps behind: while it slows down, and while it waits
      c.brake += ((c.v < was - 0.25 * step || c.v < 0.2 ? 1 : 0) - c.brake) * Math.min(1, step * 9)
      c.gone += c.v * step
      // whoever has waited gets a clear turn, long enough to pass
      c.wait = c.v < 0.3 ? c.wait + step : 0
      c.go = Math.max(0, c.go - step)
      if (c.wait > 2.5 + ((c.road.line.length + c.dir) % 5) * 0.4) (c.wait = 0), (c.go = 4)
      c.s += c.v * step * c.dir
      const was1 = c.at
      const stood = c.turn
      let moved = false
      if (c.s < 0 || c.s > L) {
        const [from, to] = c.dir > 0 ? [0, L] : [L, 0]
        moved = this.onward(c)
        if (!moved) {
          // nothing goes on from here: it waits at the corner until nobody looks, and only then comes in again at the other end
          c.s = to
          if (this.unseen(c.at[0], c.at[1], camera) && this.unseen(line[from][0], line[from][1], camera) && !this.cars.some((o) => o !== c && o.road === c.road && o.dir === c.dir && Math.abs(o.s - from) < 16)) (c.s = from), (c.halted = -1), (c.slip = [0, 0]), (c.skew = 0)
          else c.v = 0
        }
      }
      this.stand(c)
      if (moved) (c.slip = [was1[0] - c.at[0], was1[1] - c.at[1]]), (c.skew = bend1(stood - Math.atan2(-c.head[1], c.head[0])))
      // round a corner the body follows, metre by metre
      const ease = Math.exp((-c.v * step) / 3.6)
      c.slip = [c.slip[0] * ease, c.slip[1] * ease]
      c.skew *= ease
      c.at = [c.at[0] + c.slip[0], c.at[1] + c.slip[1]]
      c.turn = Math.atan2(-c.head[1], c.head[0]) + c.skew
      const away = v3.set(c.at[0], 0, c.at[1]).distanceTo(eye)
      this.traffic.set(i, c.at[0], c.at[1], c.turn, !c.bus && away < 2.6 ? 0.0001 : 1, c.gone, c.brake, away)
    }
    this.traffic.end()

    law.claims.clear()

    // ---- people
    const walk = (line: P2[], s: number, aside: number) => {
      const j = Math.min(line.length - 2, Math.floor(s))
      const [a, z] = [line[j], line[j + 1]]
      const h = heads(line, s)
      return { x: a[0] + (z[0] - a[0]) * (s - j) - h[1] * aside, z: a[1] + (z[1] - a[1]) * (s - j) + h[0] * aside, h }
    }
    const some = Math.ceil(this.people.length * this.share)
    for (const [k, p] of this.people.entries()) {
      if (k >= some) {
        p.f.group.visible = false
        if (this.afoot[k]) this.afoot[k].at = [1e6, 1e6]
        continue
      }
      const was = p.s
      p.s = this.cross(p.line, p.s, p.v * p.go * step, p.over, clock)
      // at the end of the way they turn round and walk back
      const turned = p.s >= p.line.length - 2
      if (turned) (p.line = [...p.line].reverse()), (p.over = back(p.over, p.line.length)), (p.aside = -p.aside), (p.s = 1)
      // nobody starts at full speed
      p.go = p.s === was ? 0.12 : Math.min(1, p.go + step * 2.4)
      const still = p.s === was
      const o = walk(p.line, p.s, p.aside)
      const d = Math.hypot(o.x - eye.x, o.z - eye.z)
      const ear = (this.afoot[k] ??= { at: [0, 0], child: p.child })
      ;[ear.at[0], ear.at[1]] = [o.x, o.z]
      const show = d < this.far + eye.y && d > 1.5
      p.f.group.visible = show
      if (!show) continue
      const turn = Math.atan2(o.h[0], o.h[1])
      p.turn = Number.isNaN(p.turn) ? turn : p.turn + bend1(turn - p.turn) * Math.min(1, step * 4)
      p.f.group.position.set(o.x, 0.02, o.z)
      p.f.group.rotation.y = p.turn
      p.f.stride(p.s * 2.7, still ? 0 : 0.5)
    }
    for (const w of this.waiting) {
      const d = w.f.group.position.distanceTo(eye)
      w.f.group.visible = d < this.far && d > 1.5
      if (w.f.group.visible) w.f.pose('idle', w.t + (calm ? 0 : clock))
    }
    for (const [k, r] of this.riders.entries()) {
      r.s += r.v * step
      if (r.s >= r.line.length - 2) (r.line = [...r.line].reverse()), (r.s = 1)
      const o = walk(r.line, r.s, 0)
      const ear = (this.wheels[k] ??= [0, 0])
      ;[ear[0], ear[1]] = [o.x, o.z]
      r.g.visible = Math.hypot(o.x - eye.x, o.z - eye.z) > 2
      r.g.position.set(o.x, 0.02, o.z)
      const turn = Math.atan2(-o.h[1], o.h[0])
      r.turn = Number.isNaN(r.turn) ? turn : r.turn + bend1(turn - r.turn) * Math.min(1, step * 2.6)
      r.g.rotation.y = r.turn
      r.f.pose('ride', r.s * 1.6)
    }
    this.cats.tick(step, clock, here, eye, calm)

    // ---- somebody is always calling somebody
    this.shouts.tick(step, eye, () => {
      const look = camera.getWorldDirection(new THREE.Vector3())
      const ahead = (p: P2) => { const [x, z] = [p[0] - eye.x, p[1] - eye.z]; const d = Math.hypot(x, z); return d > 3.5 && d < 26 && (x * look.x + z * look.z) / d > 0.8 }
      const out: Loud[] = []
      for (const c of this.cars) if (!c.bus && c.v < 1.2 && ahead(c.at)) out.push({ at: c.at, y: c.food ? 1.95 : 1.7, wheel: true, child: false })
      for (const p of this.people) { const o = p.f.group; const at: P2 = [o.position.x, o.position.z]; if (far(at, here) < 20 && far(at, here) > 1.2) out.push({ at: [o.position.x, o.position.z], y: p.child ? 1.6 : 1.95, wheel: false, child: p.child }) }
      for (const w of this.waiting) { const o = w.f.group.position; if (Math.hypot(o.x - here[0], o.z - here[1]) < 26) out.push({ at: [o.x, o.z], y: o.y + 1.95, wheel: false, child: false }) }
      return out
    }, calm, this.hour)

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
