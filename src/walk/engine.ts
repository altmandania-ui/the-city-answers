// The walk itself: the camera at a child's height, the installations that open as she comes near, and the way there.
import * as THREE from 'three'
import type { Answer, P2, Parking, Plan, Street, Trip } from '../find/api'
import { city, survey, type Keep, type Land } from './city'
import { dress } from './dress'
import { inside, GARDEN, HOUSE, LANE, OTHER, PAVED, ROAD, SCHOOL, ZEBRA, even, far, nearestStreet, onLine, wayThrough } from './ground'
import { UNDERFOOT, WAITING, build } from './items'
import { C, Kit, figure, walks } from './kit'
import { Life } from './life'
import { Cast } from './people'
import { lightRoom, roomLight } from './matter'
import { gateOf, school, type Gate } from './school'
import { SKY, SUN, sky } from './sky'
import { Lights, STRIDE, overs, squared, type Crossing, type Over } from './traffic'
import { breeze, lettering, placed, rise, signs } from './stagehand'

export type Eyes = 'along' | 'child' | 'adult' | 'above'
export type Stop = { key: string; s: number; n: number }
/** at the kerb: the light is red, or green; she looks both ways; or nobody painted a crossing here */
export type Kerb = 'red' | 'green' | 'look' | 'bare'
export type Said = { kerb: Kerb | null; touched: string | null; ready: boolean; s: number; playing: boolean; stop: string | null; ended: boolean }
const EYE = { child: 1.12, adult: 1.66 }
const [PACE, SLOW, REST] = [1.9, 1.2, 9] // metres a second between stops and near one, seconds at a stop
const HOLD = 6 // seconds on the red square until its light is green
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const settle = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

type Stand = { key: string; item: number; n: number; s: number; at: THREE.Vector3; kit: Kit; open: number; /** until when it still answers a touch */ warm: number; met: number }

const FOV = 62
/** whoever comes or goes is there at once, never a tiny person on the way to being one */
export const grown = (metres: number) => Math.min(1, Math.max(0, (metres - 0.3) * 4))

export class Walk {
  stops: Stop[] = []
  length = 1
  private three: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.08, 2600)
  private sun = new THREE.DirectionalLight(SKY.sun, 3.1)
  private fog = new THREE.Fog(SKY.haze, 900, 2400)
  private path: P2[] = []
  private stands: Stand[] = []
  private others: { over: Over[]; f: ReturnType<typeof figure>; line: P2[]; s: number; pace: number; aside: number }[] = []
  /** an installation that is not on this walk, looked at in its own street */
  private visit: Stand | null = null
  /** from where the ones off the walk are looked at: no car is drawn right in front of the eyes */
  private sights: P2[][] = []
  private perch: THREE.Vector3 | null = null
  private land!: ReturnType<typeof survey>
  private gate: Gate | null = null
  /** how far along the way the gate is: what is left after it is inside the yard */
  private gateS = 0
  private sky = sky()
  private flutter: (t: number) => void = () => {}
  private heart = new THREE.Vector3()
  private wide = 40
  private cast = new Cast()
  private girl: ReturnType<typeof figure>
  private ribbon!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private eyes: Eyes = 'along'
  private facing: number | null = null
  private plan = 1
  private planTo = 1
  private playing = false
  private s = 0
  private pace = 0
  private goal: number | null = null
  private rested = 0
  private passed = new Set<string>()
  private look = { yaw: 0, pitch: 0 }
  private intro = 0
  private ended = false
  private frame = 0
  private last = 0
  private clock = 0
  private walked = 0
  private eyeAt = new THREE.Vector3()
  private aimAt = new THREE.Vector3()
  private audio: AudioContext | null = null
  private box: ResizeObserver
  private life: Life
  private law: Lights
  /** the roads on her way, and the ones she already went down to */
  private over: Over[] = []
  private begun = new Set<Over>()
  /** the crossings that a waiting square belongs to. Where the city has no light, the one it brings is a proposal */
  private waiting = new Map<Over, string>()
  get proposed() {
    return [...this.waiting.keys()].some((o) => !o.on?.lit)
  }
  private kerbed = 0
  private held: Over | null = null
  /** how many seconds of the street pass in one of the watcher's */
  private rate = 1
  private touched: string | null = null
  private hints: { stand: Stand; m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> }[] = []
  private solid: P2[] = []
  private fence: P2[] = []
  private small = matchMedia('(max-width: 760px)').matches
  private darken: () => void
  private told = ''

  private host: HTMLElement
  private say: (s: Said) => void
  private calm: boolean

  constructor(host: HTMLElement, plan: Plan, answer: Answer, trip: Trip, parking: Parking | null, street: Street, say: (s: Said) => void, calm: boolean) {
    this.host = host
    this.say = say
    this.calm = calm
    Kit.cast = this.cast
    Kit.turn = 0
    this.girl = walks(figure(C.child, 1.22, true, -1))
    this.three = new THREE.WebGLRenderer({ antialias: true, stencil: true, powerPreference: 'high-performance' })
    this.three.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.three.shadowMap.enabled = true
    this.three.shadowMap.type = THREE.PCFShadowMap
    this.three.shadowMap.autoUpdate = false
    this.three.domElement.setAttribute('aria-hidden', 'true')
    host.append(this.three.domElement)
    this.darken = lightRoom(this.three)
    this.three.toneMapping = THREE.NeutralToneMapping
    this.three.toneMappingExposure = 1.02
    this.scene.fog = this.fog
    this.scene.add(this.sky.mesh, new THREE.HemisphereLight('#DCE9F6', '#D8C8A8', 2.05), this.sun, this.sun.target)

    this.scene.environment = roomLight()
    this.scene.environmentIntensity = 0.38

    const land = survey(plan, parking?.cars ?? [], street)
    this.land = land
    this.law = new Lights(street.things.filter((t) => t.kind === 'signal').map((t) => land.to(t.at)), land.crossings, land.streets)
    // the waiting square belongs to one crossing: the walk goes over that very one
    const waits = answer.picks.find((p) => WAITING.has(p.item) && p.place.kind === 'crossing')
    this.route(trip.line.map(land.to), waits ? land.to(waits.place.at) : null, trip === answer.example)
    this.lay()
    this.furnish(answer, trip, land)
    const small = matchMedia('(max-width: 760px)').matches
    const keep: Keep = [{ at: this.gate?.at ?? this.point(this.length), r: 3.2 }, ...this.stands.map((k) => ({ at: [k.at.x, k.at.z] as P2, r: UNDERFOOT.has(k.item) ? 1.6 : 3.3 })),
      // and nothing between her eyes and an installation she stops at
      ...this.stands.filter((k) => k.s >= 0 && !UNDERFOOT.has(k.item)).flatMap((k) => [3, 5, 7].map((b) => ({ at: ((q) => [q[0] + (k.at.x - q[0]) * 0.5, q[1] + (k.at.z - q[1]) * 0.5] as P2)(this.point(k.s - b)), r: 1.7 })))]
    const town = city(plan, land, street, this.path, this.sights, keep)
    const dressed = dress(town.group, plan, street, land, this.path, this.sights, keep, small, this.law)
    if (this.gate) this.flutter = school(town.group, plan.school.name, plan.school.id, land, this.gate, this.path, keep, town.heights, this.fence)
    else town.group.add(this.sign(plan.school.name))
    this.scene.add(town.group)
    this.solid = dressed.solid
    this.life = new Life(this.scene, land, street, dressed, this.path, small, this.law)
    this.scene.add(this.girl.group)
    this.crowd(answer, land)
    Kit.cast = null

    // the shadows are drawn once: nothing that throws a long one moves
    const reach = plan.frame.radius
    this.sun.position.copy(SUN).multiplyScalar(reach * 1.4)
    this.sun.castShadow = true
    const size = Math.min(this.three.capabilities.maxTextureSize, small ? 2048 : 4096)
    this.sun.shadow.mapSize.set(size, size)
    // only the part of the city that the walk sees needs fine shadows
    const box = new THREE.Box2().setFromPoints([...this.path.map((p) => new THREE.Vector2(...p)), ...this.stands.map((k) => new THREE.Vector2(k.at.x, k.at.z)), ...(land.school?.ring ?? []).map((p) => new THREE.Vector2(...p))])
    const mid = box.getCenter(new THREE.Vector2())
    const half = Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2 + 60
    this.sun.target.position.set(mid.x, 0, mid.y)
    this.sun.position.add(this.sun.target.position)
    Object.assign(this.sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 10, far: reach * 3 })
    this.sun.shadow.normalBias = 0.12
    this.sun.shadow.intensity = 0

    this.box = new ResizeObserver(() => this.fit())
    this.box.observe(host)
    this.fit()
    rise.value = calm ? 1 : 0
    if (calm) this.arrive()
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  private fit() {
    const { clientWidth: w, clientHeight: h } = this.host
    if (!w || !h) return
    this.three.setSize(w, h)
    this.camera.aspect = w / h
    // a narrow screen sees a little wider, so that an installation fits in it
    this.camera.fov = FOV + Math.max(0, 0.8 - w / h) * 34
    this.camera.updateProjectionMatrix()
  }
  /** the nearest spot that is well on the pavement, with no road at its feet */
  private porch(trip: P2[]): P2 | null {
    const [p, end] = [trip[0], trip[trip.length - 1]]
    const { floor, crossings } = this.land
    const all: { at: P2; r: number }[] = []
    for (let r = 0; r < 26; r += 0.7) for (let k = 0; k < 24; k++) {
      const [x, y] = [p[0] + Math.cos((k / 24) * 6.283) * r, p[1] + Math.sin((k / 24) * 6.283) * r]
      if (floor.at([x, y]) === PAVED && Array.from({ length: 8 }, (_, i) => floor.at([x + Math.cos(i * 0.785) * 1.5, y + Math.sin(i * 0.785) * 1.5])).every((q) => q !== ROAD && q !== ZEBRA && q !== HOUSE) && all.length < 4 && all.every((o) => far(o.at, [x, y]) > 6) && (!all.length || r < all[0].r + 14)) all.push({ at: [x, y], r })
    }
    // both sides of the street are as near: the one from which she crosses only where it is allowed
    const cost = (o: { at: P2; r: number }) => {
      const way = wayThrough(floor, trip, o.at, end)
      return overs(way, floor, crossings).filter((x) => !x.on).length * 400 + way.length + o.r * 2
    }
    return all.length > 1 ? all.map((o) => ({ o, c: cost(o) })).reduce((b, x) => (x.c < b.c ? x : b)).o.at : (all[0]?.at ?? null)
  }
  /** the way on foot: from the pavement nearest to where it starts, by pavements and crossings, to the school's own gate and in */
  private route(trip: P2[], wait: P2 | null, free: boolean) {
    const land = this.land
    this.gate = gateOf(land)
    let { gate } = this
    const walkable = [PAVED, ZEBRA, GARDEN, LANE]
    // nobody sets out from the middle of a crossing
    const from = this.porch(trip) ?? land.floor.nearest(trip[0], [PAVED, GARDEN], 30) ?? land.floor.nearest(trip[0], walkable, 30) ?? trip[0]
    const ring = land.school?.ring
    if (ring) {
      const c: P2 = [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length]
      this.heart.set(c[0], 0, c[1])
      this.wide = Math.max(28, ...ring.map((p) => far(p, c)))
    } else this.heart.set(trip[trip.length - 1][0], 0, trip[trip.length - 1][1])
    if (!gate) {
      this.path = squared(even(wayThrough(land.floor, trip, from, trip[trip.length - 1]), 1), land.floor, land.crossings)
      this.over = overs(this.path, land.floor, land.crossings)
      this.gateS = this.length = this.path.length - 1
      return
    }
    const door = (g: Gate): P2 => [g.at[0] - g.into[0] * 1.4, g.at[1] - g.into[1] * 1.4]
    let way = wayThrough(land.floor, trip, from, door(gate))
    // where nobody knows the gate, it is where the way first meets the school
    const met = land.school && !land.school.sure ? way.findIndex((p, i) => i > 10 && i < way.length - 20 && inside(p, land.school!.ring)) : -1
    if (met > 0) {
      land.school!.gate = way[met]
      gate = this.gate = gateOf(land)!
      way = wayThrough(land.floor, trip, from, door(gate))
    }
    if (wait) way = even(this.over1(way, wait, free), 1)
    way = squared(way, land.floor, land.crossings)
    if (wait) way = this.straight(way, wait)
    this.path = even([...way, gate.at, [gate.at[0] + gate.into[0] * gate.deep, gate.at[1] + gate.into[1] * gate.deep]], 1)
    this.length = this.path.length - 1
    this.over = overs(this.path, land.floor, land.crossings)
    this.gateS = this.path.reduce((b, p, i) => (far(p, gate.at) < far(this.path[b], gate.at) ? i : b), 0)
  }
  private crossingAt(p: P2) {
    // of two that run into each other on the road, the one that begins and ends on a pavement
    const near = this.land.crossings.filter((o) => far(o.at, p) < 14).sort((a, b) => far(a.at, p) - far(b.at, p))
    const dry = (o: Crossing) => [o.ends, [o.ends[1], o.ends[0]]].every(([a, b]) => this.lead(a, b).long > 3)
    const c = near.find(dry) ?? near[0] ?? null
    return c
  }
  /** How one comes to a crossing from its end `p`: the red square stands `back` from the kerb, behind the bicycles if they pass
   *  there, and the way to it bends about it to where there is pavement. `at(k)` is k metres before the kerb. */
  private lead(p: P2, q: P2) {
    const turn = Math.atan2(q[0] - p[0], q[1] - p[1])
    const off = (o: P2, a: number, k: number): P2 => [o[0] - Math.sin(a) * k, o[1] - Math.cos(a) * k]
    const { floor } = this.land
    let back = 0
    while (back < 5 && [0.4, 0.85, 1.3].some((k) => floor.at(off(p, turn, back + k)) === LANE)) back += 0.25
    if (back >= 5) back = 0
    const red = off(p, turn, back + 0.85)
    const free = (a: number) => {
      let k = 0.6
      while (k < 8 && [HOUSE, ROAD, ZEBRA].every((x) => floor.at(off(red, a, k)) !== x)) k += 0.3
      return k
    }
    const bends = [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75, 1, -1, 1.25, -1.25]
    const bend = bends.find((b) => free(turn + b) > 3) ?? bends.reduce((a, b) => (free(turn + b) > free(turn + a) ? b : a))
    return { turn, back, bend, long: back + 0.85 + free(turn + bend), at: (k: number) => (k <= back + 0.85 ? off(p, turn, k) : off(red, turn + bend, k - back - 0.85)) }
  }
  /** a walk that begins beside the crossing of the waiting square begins on its other side, so that it is crossed there */
  private over1(way: P2[], wait: P2, free: boolean): P2[] {
    const c = this.crossingAt(wait)
    if (!c) return way
    const i = way.reduce((b, p, j) => (far(p, c.at) < far(way[b], c.at) ? j : b), 0)
    const crossed = far(way[i], c.at) < c.half * 0.6
    if (i > 70 || (!crossed && (!free || Math.min(...c.ends.map((e) => far(e, way[i]))) > 14))) return way
    // she goes up on the side the rest of the way is on
    const after = way[Math.min(way.length - 1, i + 14)]
    const [q, p] = far(c.ends[0], after) < far(c.ends[1], after) ? c.ends : [c.ends[1], c.ends[0]]
    if (!free || (crossed && i >= 32)) return way
    const { long, at } = this.lead(p, q)
    if (long < 3) return way
    // from the far kerb she joins the rest of the way a little further on, not back at the corner
    const j = way.reduce((b, o, m) => (m >= i && far(o, q) < far(way[b], q) ? m : b), Math.min(way.length - 1, i)) + 4
    return [at(Math.min(9, long - 0.6)), at(Math.min(2.4, long - 0.6)), at(0.85), p, q, ...way.slice(Math.min(way.length - 1, j))]
  }
  /** the last steps before it run straight to the crossing, over the yellow squares */
  private straight(way: P2[], wait: P2): P2[] {
    const c = this.crossingAt(wait)
    if (!c) return way
    const o = overs(way, this.land.floor, this.land.crossings).find((x) => x.on === c)
    if (!o) return way
    const i = Math.floor(o.a)
    const [p, q] = far(way[i], c.ends[0]) < far(way[i], c.ends[1]) ? c.ends : [c.ends[1], c.ends[0]]
    const { long, at } = this.lead(p, q)
    const spare = [4, 3.2, 2.6].find((k) => k < long - 0.3)
    if (!spare) return way
    const come = way.slice(0, Math.max(1, i - Math.ceil(spare) - 2)).filter((o) => far(o, at(spare)) > 0.6)
    // never a short cut over a road to get to the squares
    const last = come[come.length - 1]
    if (last && even([last, at(spare)], 0.5).some((o) => [HOUSE, ROAD].includes(this.land.floor.at(o) as never))) return way
    return even([...come, at(spare), at(0.85), p, ...way.slice(i + 2)], 1)
  }
  /** the way there, as a ribbon on the pavement: what was walked is solid, what is left runs ahead */
  private lay() {
    const [at, along, idx]: number[][] = [[], [], []]
    this.path.forEach((p, i) => {
      const [a, b] = [this.path[Math.max(0, i - 1)], this.path[Math.min(this.length, i + 1)]]
      const n = far(a, b) || 1
      const [nx, nz] = [(-(b[1] - a[1]) / n) * 0.12, ((b[0] - a[0]) / n) * 0.12]
      at.push(p[0] + nx, 0.055, p[1] + nz, p[0] - nx, 0.055, p[1] - nz)
      along.push(i, i)
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1))
    g.setIndex(idx)
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { s: { value: 0 }, t: { value: 0 }, wide: { value: 0 }, colour: { value: new THREE.Color(C.walk) } },
      vertexShader: 'attribute float along; varying float a; void main() { a = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float s, t, wide; uniform vec3 colour; varying float a; void main() { if (a > s && wide < 0.5 && fract((a - t * 0.9) / 1.5) > 0.55) discard; gl_FragColor = vec4(colour, 1.0);\n#include <colorspace_fragment>\n}',
    })
    this.ribbon = new THREE.Mesh(g, material)
    this.ribbon.frustumCulled = false
    this.scene.add(this.ribbon)
  }
  private point(s: number): P2 {
    const c = Math.min(this.length, Math.max(0, s))
    const i = Math.min(this.length - 1, Math.floor(c))
    const [a, b] = [this.path[i], this.path[i + 1]]
    return [a[0] + (b[0] - a[0]) * (c - i), a[1] + (b[1] - a[1]) * (c - i)]
  }

  /** how wrong it is to stand on a point */
  private costOf(p: P2) {
    const k = this.land.floor.at(p)
    return k === PAVED ? 0 : k === GARDEN || k === SCHOOL ? 0.35 : k === OTHER ? 0.9 : k === LANE ? 3 : k === HOUSE ? 9 : 5
  }
  /** every chosen installation at its own place, turned to whoever walks by */
  /** the waiting square lies in the line of its crossing, on the side she comes from; its post stands at the kerb */
  private await(kit: Kit, spot: P2, land: Land): { at: P2; turn: number; s: number; over: Over | null } | null {
    const over = this.over.find((o) => o.on === this.crossingAt(spot)) ?? this.over.filter((o) => o.on && Math.abs(o.a - this.path.reduce((b, q, j) => (far(q, spot) < far(this.path[b], spot) ? j : b), 0)) < 60)[0] ?? null
    const c = over?.on ?? this.crossingAt(spot)
    if (!c) return null
    const from = over ? this.point(over.a - 1) : this.path.reduce((b, q) => (far(q, c.at) < far(b, c.at) ? q : b))
    const [p, q] = far(from, c.ends[0]) < far(from, c.ends[1]) ? c.ends : [c.ends[1], c.ends[0]]
    const n = far(p, q) || 1
    const on: P2 = [(q[0] - p[0]) / n, (q[1] - p[1]) / n]
    const spotAt = (k: number, w = 0): P2 => [p[0] - on[0] * k + on[1] * w, p[1] - on[1] * k - on[0] * w]
    const { back, turn, bend } = this.lead(p, q)
    const side = [1, -1].find((k) => ((o: P2) => ![HOUSE, ROAD].includes(land.floor.at(o) as never) && onLine(o, this.path).d > 0.7)(spotAt(0.2, 1.95 * k))) ?? 1
    kit.fit?.(back, side, bend)
    if (!over) return { at: p, turn, s: -1, over: null }
    const kerb = this.path.reduce((b, o, j) => (Math.abs(j - over.a) < 6 && far(o, p) < far(this.path[b], p) ? j : b), Math.round(over.a))
    return { at: p, turn, s: Math.max(0, kerb - 0.85 - back), over }
  }
  private furnish(answer: Answer, trip: Trip, land: ReturnType<typeof survey>) {
    const met = new Map(trip.stops.filter((s) => s.pick).map((s) => [s.pick!, s]))
    const taken: { s: number }[] = []
    answer.picks.forEach((p, i) => {
      const kit = build(p.item)
      const waits = WAITING.has(p.item) ? this.await(kit, land.to(p.place.at), land) : null
      if (waits) {
        const { at, turn, s, over } = waits
        if (over) {
          over.a = s
          this.waiting.set(over, p.key)
          this.stops.push({ key: p.key, s, n: i + 1 })
          taken.push({ s })
        }
        const face: P2 = [Math.sin(turn), Math.cos(turn)]
        this.sights.push([[at[0] - face[0] * 6, at[1] - face[1] * 6], at])
        kit.group.position.set(at[0], 0.03, at[1])
        kit.group.rotation.y = turn
        this.scene.add(kit.group)
        kit.sound = (n, kind) => this.pluck(n, 0.07, kind)
        this.stands.push({ key: p.key, item: p.item, n: i + 1, s, at: new THREE.Vector3(at[0], 0, at[1]), kit, open: 0, warm: 0, met: -1 })
        return
      }
      const own = p.place.ring ?? p.place.line
      const spots = own ? own.map(land.to) : [land.to(p.place.at)]
      const near = spots.length > 1 ? spots.map((q) => onLine(q, this.path)).reduce((b, o, j) => (o.d < b.d ? { d: o.d, j } : b), { d: Infinity, j: 0 }).j : 0
      const spot = spots[near]
      let s = this.path.reduce((b, q, j) => (far(q, spot) < far(this.path[b], spot) ? j : b), 0)
      const stop = met.get(p.key)
      const onWay = p.place.kind === 'gate' || (!!stop && far(this.path[s], spot) < 60)
      let at: P2 = spot
      let turn = 0
      if (onWay) {
        const last = p.place.kind === 'gate'
        const [low, high] = [Math.min(8, this.gateS / 3), Math.max(1, this.gateS - (last ? 6 : 12))]
        s = last ? high : Math.min(high, Math.max(low, s))
        let least = Infinity
        let lies: { at: P2; turn: number } = { at, turn: 0 }
        const home = s
        // along the pavement around its own place: all of it on ground that is free, out of the walking line, facing it
        for (let j = Math.max(Math.min(low, home), home - (last ? 22 : 26)); j <= Math.min(high, home + 26); j += 1) {
          const [q, a, b] = [this.point(j), this.point(j - 2.5), this.point(j + 2.5)]
          const n = far(a, b) || 1
          const d: P2 = [(b[0] - a[0]) / n, (b[1] - a[1]) / n]
          const bend = 1 - n / 5
          const near = Math.abs(j - home) * 0.35 + bend * 30 + taken.reduce((c, t) => c + Math.max(0, 9.5 - Math.abs(t.s - j)) * 12, 0)
          if (UNDERFOOT.has(p.item)) {
            let bad = near
            for (let k = -4; k <= 4; k++) bad += this.costOf([q[0] + d[0] * k, q[1] + d[1] * k]) * 2 + onLine([q[0] + d[0] * k, q[1] + d[1] * k], this.path).d * 3
            if (bad < least) (least = bad), (s = j), (lies = { at: q, turn: Math.atan2(-d[1], d[0]) + (this.costOf([q[0] + d[1], q[1] - d[0]]) + this.costOf([q[0] + d[1] * 1.6, q[1] - d[0] * 1.6]) > this.costOf([q[0] - d[1], q[1] + d[0]]) + this.costOf([q[0] - d[1] * 1.6, q[1] + d[0] * 1.6]) ? Math.PI : 0) })
            continue
          }
          for (const side of [1, -1]) for (const off of [1.7, 2, 2.4, 2.9]) {
            const o: P2 = [q[0] - d[1] * side * off, q[1] + d[0] * side * off]
            let bad = near + (off - 1.7) * 1.5 + far(o, spot) * 0.06
            for (const w of [-2.5, -1.7, -0.85, 0, 0.85, 1.7, 2.5]) for (const back of [-1, 0, 0.8]) bad += this.costOf([o[0] + d[0] * w - d[1] * side * back, o[1] + d[1] * w + d[0] * side * back])
            if (this.gate && far(o, this.gate.at) < 5) bad += 25
            if (bad >= least) continue
            least = bad
            s = j
            // its face, +z, looks at the walk, and a little at whoever comes
            const flat: P2 = [d[1] * side - d[0] * 0.22, -d[0] * side - d[1] * 0.22]
            lies = { at: o, turn: Math.atan2(flat[0], flat[1]) }
          }
        }
        at = lies.at
        turn = lies.turn
        taken.push({ s })
        this.sights.push([at, this.point(Math.max(0, s - 6))])
        this.stops.push({ key: p.key, s, n: i + 1 })
      } else {
        // off this walk: it stands at the edge of its own street, with room in front of it to look from
        const busy = (o: P2) => land.floor.at(o) === HOUSE
        const road = nearestStreet(at, land.streets)
        const to = road && road.d < 45 ? road.at : onLine(at, this.path).at
        const n = far(at, to) || 1
        const cars = (o: P2) => land.mid.some((c) => far(c, o) < 2.3)
        const wet = (o: P2) => land.floor.at(o) === ROAD
        if (busy(at) || p.place.kind === 'site') {
          const k = Math.min(1, (road ? Math.max(0, road.d - road.street.half - 1.6) : 0) / n)
          at = [at[0] + (to[0] - at[0]) * k, at[1] + (to[1] - at[1]) * k]
        } else if (road && p.item !== 111 && wet(at)) {
          // a child waits on the pavement, not on the road: beside the crossing, on the side with more room
          const sides = [1, -1].map((k): P2 => [road.at[0] - road.dir[1] * k * (road.street.half + 1.7), road.at[1] + road.dir[0] * k * (road.street.half + 1.7)])
          const bad = (o: P2) => (busy(o) ? 4 : 0) + (wet(o) ? 2 : 0) + (cars(o) ? 1 : 0)
          at = bad(sides[0]) <= bad(sides[1]) ? sides[0] : sides[1]
        }
        // seen from where nothing stands between, and from the pavement if there is a way
        const face = Math.atan2(to[0] - at[0], to[1] - at[1])
        const dry = p.item !== 111 // that one is painted on the crossing itself
        const spoilt = (o: P2, a: number) => {
          const p = (d: number, w: number): P2 => [o[0] + Math.sin(a) * d + Math.cos(a) * w, o[1] + Math.cos(a) * d - Math.sin(a) * w]
          const line = [1.5, 2.6, 3.8, 5].map((d) => p(d, 0))
          const room = [p(0, 0), p(0, 1.7), p(0, -1.7), p(-0.9, 1.6), p(-0.9, -1.6), p(1.8, 1.4), p(1.8, -1.4), p(4, 0.9), p(4, -0.9)]
          return line.filter(busy).length * 6 + room.filter(busy).length * 3 + line.filter(cars).length * 0.7 + (cars(o) ? 1.5 : 0) + (dry && wet(o) ? 4 : 0) + (wet(line[3]) ? 0.5 : 0)
        }
        let best = { at, turn: face, bad: Infinity }
        for (const r of [0, 1, 2, 3.2])
          for (let b = 0; b < (r ? 8 : 1); b++) {
            const o: P2 = [at[0] + Math.cos((b * Math.PI) / 4) * r, at[1] + Math.sin((b * Math.PI) / 4) * r]
            for (let d = 0; d < 12; d++) {
              const a = face + (d * Math.PI) / 6
              const bad = spoilt(o, a) + r * 0.6 + Math.min(d, 12 - d) * 0.12
              if (bad < best.bad) best = { at: o, turn: a, bad }
            }
          }
        at = best.at
        turn = best.turn
        this.sights.push([at, [at[0] + Math.sin(turn) * 5.6, at[1] + Math.cos(turn) * 5.6]])
      }
      kit.group.position.set(at[0], 0.03, at[1])
      kit.group.rotation.y = turn
      this.scene.add(kit.group)
      kit.sound = (n, kind) => this.pluck(n, 0.07, kind)
      this.stands.push({ key: p.key, item: p.item, n: i + 1, s: onWay ? s : -1, at: new THREE.Vector3(at[0], 0, at[1]), kit, open: 0, warm: 0, met: -1 })
    })
    this.stops.sort((a, b) => a.s - b.s)
    for (const k of this.stands) if (k.s >= 0 && UNDERFOOT.has(k.item)) this.long.add(k.s)
    // where to put a finger
    const ring = new THREE.RingGeometry(0.1, 0.135, 32)
    for (const stand of this.stands) for (const at of stand.kit.hot) {
      const m = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, depthTest: false }))
      m.position.set(...at)
      if (at[1] < 0.2) m.rotation.x = -Math.PI / 2
      m.renderOrder = 60
      m.visible = false
      m.raycast = () => {}
      stand.kit.group.add(m)
      this.hints.push({ stand, m })
    }
  }

  /** the end of the way where the school's grounds are not known: two posts, and its name between them */
  private sign(name: string) {
    const k = new Kit()
    const wide = Math.min(4.6, Math.max(2.6, name.length * 0.19))
    for (const x of [-wide / 2, wide / 2]) k.box(0.13, 2.75, 0.13, C.dark, x, 0, 0)
    k.box(wide + 0.3, 0.56, 0.1, C.white, 0, 2.62, 0)
    const words = signs(lettering([name], { size: 66, wide: 1024, high: 112, weight: 700 }), [{ i: 0, at: placed(0, 2.9, 0.055) }], wide, (wide * 112) / 1024)
    k.group.add(words)
    const [q, a] = [this.point(this.length), this.point(this.length - 3)]
    k.group.position.set(q[0], 0.03, q[1])
    k.group.rotation.y = Math.atan2(a[0] - q[0], a[1] - q[1])
    return k.group
  }
  /** the other children: some on this walk, the rest on the walks of the neighbourhood, more of them where more homes lead */
  private crowd(answer: Answer, land: ReturnType<typeof survey>) {
    const gate = land.to(answer.gate)
    const lines = answer.walks.map((w) => ({ line: w.line.map(land.to), share: w.share })).filter((w) => w.share > 0.05 && w.line.length > 1)
    lines.sort((a, b) => b.share - a.share)
    const ways = [this.path, this.path, this.path, this.path, ...lines.slice(0, 9).map(({ line }) => {
      const on = far(line[0], gate) < far(line[line.length - 1], gate) ? [...line].reverse() : line
      const from = land.floor.nearest(on[0], [PAVED, ZEBRA], 25)
      if (!from) return []
      const g = this.gate
      if (!g) return squared(even(wayThrough(land.floor, on, from, on[on.length - 1]), 1), land.floor, land.crossings)
      return even([...squared(wayThrough(land.floor, on, from, [g.at[0] - g.into[0] * 1.4, g.at[1] - g.into[1] * 1.4]), land.floor, land.crossings), g.at, [g.at[0] + g.into[0] * g.deep, g.at[1] + g.into[1] * g.deep]], 1)
    })].filter((l) => l.length > 14)
    ways.push(...this.playground())
    ways.forEach((line, i) => {
      const f = walks(figure(C.child, 1.08 + ((i * 7) % 5) * 0.07, true, i))
      f.group.visible = false
      this.scene.add(f.group)
      const over = overs(line, land.floor, land.crossings)
      let s = ((i * 37) % 97) / 97 * (line.length - 3)
      if (over.some((o) => s > o.a - 1 && s < o.b)) s = 0
      this.others.push({ f, line, over, s, pace: 1 + ((i * 3) % 5) * 0.12, aside: i < 4 ? (i % 2 ? 0.75 : -0.75) : 0.3 })
    })
  }
  /** the ones already in the yard: each runs its own round, where the yard is free */
  private playground() {
    const { school: s, floor } = this.land
    if (!s || !this.gate) return []
    const out: P2[][] = []
    const [g, r] = [this.gate, (n: number) => (Math.abs(Math.sin(n * 91.7 + 3.1)) * 9301) % 1]
    for (let i = 0; i < 260 && out.length < 11; i++) {
      const [far1, side, size] = [5 + r(i) * 26, (r(i + 0.3) - 0.5) * 44, 2.2 + r(i + 0.6) * 4]
      const c: P2 = [g.at[0] + g.into[0] * far1 + g.along[0] * side, g.at[1] + g.into[1] * far1 + g.along[1] * side]
      const ring = Array.from({ length: 49 }, (_, k): P2 => [c[0] + Math.cos((k / 48) * Math.PI * 6) * size, c[1] + Math.sin((k / 48) * Math.PI * 6) * size * 0.7])
      if (ring.every((p) => floor.at(p) === SCHOOL) && out.every((o) => far(o[0], ring[0]) > 3)) out.push(even(ring, 1))
    }
    return out
  }
  private move(dt: number, here: P2) {
    for (const o of this.others) {
      const was = o.s
      if (!this.calm) o.s = this.life.cross(o.line, o.s, o.pace * dt, o.over, this.clock) % (o.line.length - 2)
      const i = Math.floor(o.s)
      const [a, b] = [o.line[i], o.line[i + 1]]
      const n = far(a, b) || 1
      const k = o.s - i
      const [x, z] = [a[0] + (b[0] - a[0]) * k - ((b[1] - a[1]) / n) * o.aside, a[1] + (b[1] - a[1]) * k + ((b[0] - a[0]) / n) * o.aside]
      const d = Math.hypot(x - here[0], z - here[1])
      const size = grown(Math.min(o.s, o.line.length - 2 - o.s))
      // never in her face
      o.f.group.visible = this.ready && d < 110 && size > 0.05 && (d > (this.eyes === 'above' ? 0 : this.eyes === 'along' ? 0.75 : 3.4)) && (this.eyes !== 'along' || Math.hypot(x - this.camera.position.x, z - this.camera.position.z) > 1.5)
      if (!o.f.group.visible) continue
      o.f.group.position.set(x, 0.03, z)
      o.f.group.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1])
      o.f.group.scale.setScalar((size * 1.2) / 1.11)
      o.f.stride(o.s * 3.4, o.s === was ? 0 : 0.6)
    }
  }

  /** the walk from above, for the small map: metres, x to the east and z to the south */
  get atlas() {
    const { road, school: s, houses } = this.land
    return { path: this.path, road, school: s?.ring ?? null, houses: houses.filter((h) => h.some((p) => onLine(p, this.path).d < 60)), ours: houses.filter((_, i) => this.land.ours[i]), stops: this.stops.map((k) => ({ ...k, at: this.point(k.s) })), over: this.over.filter((o) => o.on).map((o) => ({ from: this.point(o.a), to: this.point(o.b), lit: o.on!.lit })) }
  }

  // ---- what the page asks for
  play(on = !this.playing) {
    if (!this.ready) return this.skip()
    if (on && this.ended) this.restart()
    this.goal = null
    this.visit = null
    this.playing = on
    this.rested = 0
  }
  /** to an installation, a few steps before it */
  go(key: string) {
    const stop = this.stops.find((s) => s.key === key)
    this.skip()
    this.visit = stop ? null : (this.stands.find((k) => k.key === key) ?? null)
    if (this.visit) this.playing = false
    if (!stop) return
    this.ended = false
    this.playing = false
    this.goal = this.before(stop.s)
    this.look = { yaw: 0, pitch: 0 }
    if (this.calm) this.s = this.goal
  }
  step(by: number) {
    if (!this.ready) return
    this.visit = null
    this.playing = false
    this.ended = false
    let to = Math.min(this.length, Math.max(0, (this.goal ?? this.s) + by))
    // her own steps, too, stop at the kerb until it is her turn
    const o = by > 0 ? this.over.find((x) => !this.begun.has(x) && x.a >= this.s - 0.1 && x.a < to) : undefined
    if (o) this.s > o.a - 0.3 && this.may(o) ? (this.begun.add(o), (to = Math.max(to, o.b))) : (to = o.a)
    this.goal = to
  }
  turn(dx: number, dy: number) {
    this.look.yaw += dx
    this.look.pitch = Math.min(0.9, Math.max(-0.7, this.look.pitch + dy))
  }
  see(eyes: Eyes) {
    // she steps back or forward with the eyes, and stays at the installation she stands at
    const at = this.stops.find((k) => Math.abs(this.s - this.before(k.s)) < 0.6)
    this.eyes = eyes
    if (at && eyes !== 'above') this.goal = this.before(at.s)
    this.look = { yaw: 0, pitch: 0 }
  }
  /** one second a second, or three */
  fast(on: boolean) {
    this.rate = on ? 3 : 1
  }
  /** the installation under a finger, if there is one near enough to touch */
  private under(x: number, y: number) {
    const box = this.three.domElement.getBoundingClientRect()
    const ray = new THREE.Raycaster(undefined, undefined, 0.1, this.eyes === 'above' || this.ended ? 200 : 16)
    ray.setFromCamera(new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), this.camera)
    if (!this.ready || this.planTo < 1) return null
    let best: { stand: Stand; at: THREE.Vector3; d: number } | null = null
    for (const stand of this.stands) {
      if (!stand.kit.group.visible) continue
      const meshes: THREE.Object3D[] = []
      stand.kit.group.traverseVisible((o) => o instanceof THREE.Mesh && meshes.push(o))
      const hit = ray.intersectObjects(meshes, false)[0]
      if (hit && (!best || hit.distance < best.d)) best = { stand, at: stand.kit.group.worldToLocal(hit.point.clone()), d: hit.distance }
    }
    return best
  }
  over3d(x: number, y: number) {
    return !!this.under(x, y)
  }
  /** a finger on the street: the installation it meets answers */
  tap(x: number, y: number) {
    const u = this.under(x, y)
    if (!u) return false
    if (!this.muted) (this.audio ??= new AudioContext()), void this.audio.resume()
    u.stand.kit.touch(u.at)
    u.stand.warm = this.clock + 14
    this.touched = u.stand.key
    // whoever plays is not hurried on
    if (this.rested > 0) this.rested = Math.max(this.rested, 6)
    return true
  }
  /** the street with the plan, or as it is today */
  today(on: boolean) {
    this.planTo = on ? 0 : 1
  }
  private muted = false
  get hushed() {
    return this.muted
  }
  sound(on: boolean) {
    this.muted = !on
    this.birds = on
    if (on) {
      this.audio ??= new AudioContext()
      void this.audio.resume()
    } else void this.audio?.suspend()
  }
  private birds = false
  skip() {
    if (!this.ready) this.arrive()
  }
  restart() {
    this.s = 0
    this.pace = 0
    this.goal = null
    this.ended = false
    this.passed.clear()
    this.begun.clear()
  }
  get ready() {
    return this.intro >= 1
  }
  dispose() {
    cancelAnimationFrame(this.frame)
    this.box.disconnect()
    void this.audio?.close()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      if (o instanceof THREE.InstancedMesh) o.dispose()
      for (const x of m.material ? [m.material].flat() : []) (x as THREE.MeshLambertMaterial).map?.dispose(), x.dispose()
    })
    this.cast.dispose()
    this.sun.dispose()
    this.darken()
    this.three.dispose()
    this.three.forceContextLoss()
    this.three.domElement.remove()
  }

  /** how far before an installation she stops: seen from behind her, she stands right at it */
  private get gap() {
    return this.eyes === 'along' ? 2 : this.camera.aspect < 0.75 ? 6.4 : 4.6
  }
  /** the ones that lie along the pavement are played by somebody else first: she waits before them */
  private long = new Set<number>()
  private before = (s: number) => {
    if ([...this.waiting.keys()].some((o) => o.a === s)) return s
    const at = Math.max(0, s - this.gap - (this.eyes === 'along' && this.long.has(s) ? 3.2 : 0))
    // nobody stops on the road to look at something: she goes on to the pavement, or waits before it
    const o = this.over.find((x) => at > x.a && at < x.b)
    return !o ? at : o.b + 0.4 <= s + 0.6 ? o.b + 0.4 : Math.max(0, o.a - 0.5)
  }
  private arrive() {
    this.intro = 1
    rise.value = 1
    this.three.shadowMap.needsUpdate = true
  }
  private song = 2
  /** a small bird, somewhere in the trees */
  private chirp() {
    const a = this.audio!
    this.song = this.clock + 1.5 + Math.random() * 5
    const [high, notes] = [2300 + Math.random() * 1500, 2 + Math.floor(Math.random() * 4)]
    const side = a.createStereoPanner()
    side.pan.value = Math.random() * 1.6 - 0.8
    side.connect(a.destination)
    for (let i = 0; i < notes; i++) {
      const at = a.currentTime + 0.05 + i * 0.13
      const [o, g] = [a.createOscillator(), a.createGain()]
      o.frequency.setValueAtTime(high, at)
      o.frequency.exponentialRampToValueAtTime(high * (i % 2 ? 0.8 : 1.3), at + 0.08)
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(0.012, at + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.1)
      o.connect(g).connect(side)
      o.start(at)
      o.stop(at + 0.12)
    }
  }
  private pluck(n: number, loud = 0.05, kind: 'bell' | 'drum' = 'bell') {
    const a = this.audio
    if (!a || a.state !== 'running') return
    const [o, g] = [a.createOscillator(), a.createGain()]
    const drum = kind === 'drum'
    const long = drum ? 0.34 : 0.9
    const high = (drum ? 98 : 392) * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][((n % 8) + 8) % 8] / 12)
    o.type = drum ? 'sine' : 'triangle'
    o.frequency.setValueAtTime(drum ? high * 2.2 : high, a.currentTime)
    if (drum) o.frequency.exponentialRampToValueAtTime(high, a.currentTime + 0.07)
    g.gain.setValueAtTime(drum ? loud * 4 : loud, a.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + long)
    o.connect(g).connect(a.destination)
    o.start()
    o.stop(a.currentTime + 0.95)
  }

  /** is it her turn to go down to this road */
  /** what the light says to her: the city's own, or the one that the waiting square brings and that a child's weight turns green */
  private signal(o: Over): { go: boolean; part: number } | null {
    if (o.on?.lit) return this.law.walk(o.on, this.clock)
    if (!this.waiting.has(o) || this.plan < 0.5) return null
    if (this.begun.has(o)) return this.s < o.b ? { go: true, part: Math.max(0.05, (o.b - this.s) / (o.b - o.a)) } : { go: false, part: 1 }
    return { go: false, part: 1 - Math.min(1, this.kerbed / HOLD) }
  }
  private may(o: Over) {
    if (o.on?.lit) return this.law.walk(o.on, this.clock).go
    const mid = this.point((o.a + o.b) / 2)
    return this.kerbed > (this.signal(o) ? HOLD : 2.2) && this.life.clear(mid, (o.b - o.a) / 2)
  }
  private advance(dt: number) {
    // at the kerb, and on the road
    const o = this.over.find((x) => !this.begun.has(x) && Math.abs(x.a - this.s) < 0.3) ?? null
    this.kerbed = o && o === this.held ? this.kerbed + dt : 0
    this.held = o
    if (o?.on && !o.on.lit && (!this.signal(o) || this.kerbed > HOLD - 3)) this.life.claim(o.on.id)
    const on = this.over.find((x) => this.s >= x.a - 0.05 && this.s < x.b && this.begun.has(x))
    if (on?.on) this.life.claim(on.on.id)
    const next = this.stops.find((k) => !this.passed.has(k.key) && this.before(k.s) >= this.s - 0.2)
    if (this.goal !== null) {
      const d = this.goal - this.s
      this.s += Math.sign(d) * Math.min(Math.abs(d), Math.max(1.2, Math.min(60, Math.abs(d) * 2.6)) * dt)
      if (Math.abs(this.goal - this.s) < 0.02) this.goal = null
      // the ones behind stay met, the ones ahead are new again
      for (const k of this.stops) this.before(k.s) <= this.s + 0.3 ? this.passed.add(k.key) : this.passed.delete(k.key)
      for (const x of this.over) if (x.b < this.s) this.begun.add(x)
      else if (x.a > this.s + 0.3) this.begun.delete(x)
      return
    }
    if (!this.playing) return void (this.pace = 0)
    const room = next ? this.before(next.s) - this.s : Infinity
    if (this.rested > 0) {
      this.rested -= dt
      this.pace = 0
      return
    }
    if (next && room <= 0.05) {
      this.passed.add(next.key)
      this.rested = [...this.waiting.keys()].some((o) => o.a === next.s) ? 1.5 : REST
      return
    }
    if (o) {
      if (!this.may(o)) return void (this.pace = 0)
      this.begun.add(o)
    }
    const road = this.over.find((x) => !this.begun.has(x) && x.a > this.s)
    const kerb = road ? road.a - this.s : Infinity
    const want = Math.min(on ? STRIDE : PACE, Math.max(SLOW, room * 0.75), Math.max(0.7, kerb * 0.8))
    this.pace += (want - this.pace) * settle(2.6, dt)
    this.s = Math.min(this.length, this.s + this.pace * dt, next && room > 0 ? this.before(next.s) : Infinity, road ? road.a : Infinity)
    if (this.s >= this.length - 0.05 && (!next || this.passed.has(next.key))) {
      this.playing = false
      this.ended = true
    }
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000))
    this.last = now
    const sim = dt * (this.ready ? this.rate : 1)
    this.clock += sim
    const was = this.s
    if (!this.ready) {
      this.intro = Math.min(1, this.intro + dt / 9)
      rise.value = Math.min(1, Math.max(0, (this.intro - 0.02) / 0.3))
      if (this.ready) {
        this.arrive()
        this.playing = true
      }
    } else this.advance(sim)
    const moved = Math.abs(this.s - was)
    this.walked += moved
    this.sun.shadow.intensity += ((rise.value >= 1 ? 0.92 : 0) - this.sun.shadow.intensity) * settle(2.5, dt)
    if (rise.value >= 1 && this.sun.shadow.intensity < 0.02) this.three.shadowMap.needsUpdate = true

    // the girl
    const here = this.point(this.s)
    const seat: P2 = this.visit ? [this.visit.at.x, this.visit.at.z] : here
    const ahead = this.point(this.s + 1.2)
    const back = this.point(this.s - 1.2)
    const heading = Math.atan2(ahead[0] - back[0], ahead[1] - back[1])
    this.girl.group.position.set(here[0], 0.03, here[1])
    // standing at an installation, she turns to it
    const met = !moved && this.ready && !this.held ? this.stands.find((k) => k.s >= 0 && Math.abs(this.before(k.s) - this.s) < 0.7 && !UNDERFOOT.has(k.item) && !WAITING.has(k.item)) : undefined
    const to = met && this.plan > 0.5 ? Math.atan2(met.at.x - here[0], met.at.z - here[1]) : heading
    this.facing ??= to
    this.facing += Math.atan2(Math.sin(to - this.facing), Math.cos(to - this.facing)) * settle(6, dt)
    this.girl.group.rotation.y = this.facing
    // over the yellow squares nobody just walks
    const hop = moved && !this.calm && this.plan > 0.5 ? [...this.waiting.keys()].find((o) => this.s > o.a - 2.4 && this.s < o.a - 0.1) : undefined
    if (hop) this.girl.pose('hop', this.clock), (this.girl.group.position.y += Math.abs(Math.sin(((this.s - hop.a) / 0.64) * Math.PI)) * 0.2)
    else this.girl.stride(this.walked * 2.4, moved ? 0.65 : 0)
    if (this.playing && this.held && !this.signal(this.held)) this.girl.look(this.looks)

    breeze.value = this.calm ? 0 : this.clock
    this.flutter(breeze.value)
    this.move(sim, seat)
    if (this.birds && this.audio?.state === 'running' && this.clock > this.song) this.chirp()
    this.life.tick(sim, this.clock, seat, this.camera.position, rise.value >= 1, this.calm)

    // the installations open like a page as she comes, and fold when the street is shown as it is today
    this.plan += (this.planTo - this.plan) * settle(5, dt)
    let changed = false
    for (const k of this.stands) {
      const d = Math.hypot(k.at.x - seat[0], k.at.z - seat[1])
      const open = this.ready && (this.eyes === 'above' || d < 30 || this.ended || k.open > 0.5) ? 1 : 0
      if (open && !k.open) this.pluck(k.n, 0.06)
      if (open !== k.open) k.open += Math.sign(open - k.open) * Math.min(Math.abs(open - k.open), dt * (this.calm ? 99 : 1.5)), (changed = true)
      const p = k.open
      const pop = p >= 1 ? 1 : p <= 0 ? 0 : 1 + 2.4 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2)
      const size = Math.max(0.0001, pop * this.plan)
      k.kit.group.visible = size > 0.01
      k.kit.group.scale.set(size > 0.3 ? 1 : size / 0.3, size, size > 0.3 ? 1 : size / 0.3)
      if (k.kit.group.visible && d < 70 && (!this.calm || k.warm > this.clock || k.met < 0)) {
        const by = this.over.find((o) => this.waiting.get(o) === k.key)
        k.kit.light = by ? this.signal(by) : null
        k.kit.run(this.clock, this.calm && k.warm < this.clock ? 0 : Math.max(k.warm > this.clock ? 1 : 0, Math.min(1, (16 - d) / 9)))
        if (this.calm) k.met = 0
        // what answers whoever walks by, answers her
        if (d < 9 && moved) {
          const p = k.kit.group.worldToLocal(new THREE.Vector3(here[0], 0, here[1]))
          if (Math.abs(p.z) < 3.4) for (const f of k.kit.onPass) f(p.x)
        }
      }
    }
    if (changed || Math.abs(this.planTo - this.plan) > 0.01) this.three.shadowMap.needsUpdate = true

    for (const { stand, m } of this.hints) {
      const d = Math.hypot(stand.at.x - seat[0], stand.at.z - seat[1])
      m.visible = this.ready && stand.key !== this.touched && d < 7.5 && this.planTo === 1 && this.eyes !== 'above' && !this.ended
      if (!m.visible) continue
      const p = this.calm ? 0.4 : (this.clock * 0.8 + m.id * 0.37) % 1
      m.scale.setScalar(0.6 + p * 0.9)
      m.material.opacity = 1 - p
    }
    this.shoot(dt, here, heading)
    this.ribbon.material.uniforms.s.value = this.s
    this.ribbon.material.uniforms.t.value = this.calm ? 0 : this.clock
    this.sky.tick(breeze.value, this.camera.position)
    this.cast.seen(this.camera.position, this.small)
    this.three.render(this.scene, this.camera)
    this.tell()
  }
  private asides = new Map<string, number>()
  /** how far around her the watcher goes at an installation: to where no trunk, pole or house is in between */
  private aside(k: Stand, here: P2, heading: number, away: number, r: number) {
    const known = this.asides.get(k.key)
    if (known !== undefined) return known
    const side = Math.sign((k.at.x - here[0]) * Math.cos(heading) - (k.at.z - here[1]) * Math.sin(heading)) || 1
    const [q, turn] = [this.point(this.before(k.s)), away]
    const bad = (a: number) => {
      const eye: P2 = [q[0] + Math.sin(turn + a) * r, q[1] + Math.cos(turn + a) * r]
      const sees = [q, [k.at.x, k.at.z] as P2].flatMap((t) => this.solid.filter((o) => onLine(o, [eye, t]).d < 0.55 && far(o, [k.at.x, k.at.z]) > 0.8))
      const bars = this.fence.some((o) => onLine(o, [eye, q]).d < 0.55)
      return sees.length * 2 + (bars ? 7 : 0) + (this.land.blocks.busy(eye) ? 9 : 0) + Math.abs(a - side * 0.42)
    }
    const best = [0.42, 0.7, 0.2, 0, -0.25, -0.5, 1].map((a) => a * side).reduce((b, a) => (bad(a) < bad(b) ? a : b))
    this.asides.set(k.key, best)
    return best
  }
  /** where there is no light she looks to one side, to the other, and again */
  private get looks() {
    return this.playing && !this.calm && this.held && !this.signal(this.held) ? Math.sin(Math.min(1, this.kerbed / 2.2) * Math.PI * 2) * 0.95 : 0
  }
  private shoot(dt: number, here: P2, heading: number) {
    const dir = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading))
    const eye = new THREE.Vector3(here[0], 0, here[1])
    const aim = new THREE.Vector3()
    const near = this.stands.filter((k) => k.s >= 0).reduce<Stand | null>((b, k) => (Math.abs(k.s - this.s - this.gap) < Math.abs((b?.s ?? 1e9) - this.s - this.gap) ? k : b), null)
    if (this.eyes === 'above' || (this.ended && !this.visit && this.goal === null)) {
      const tall = this.host.clientWidth < this.host.clientHeight ? 1.35 : 1
      const spin = heading + this.look.yaw + (this.ended && !this.calm ? Math.sin(this.clock * 0.16) * 0.5 : 0)
      const out = this.ended ? 20 : 19
      eye.add(new THREE.Vector3(-Math.sin(spin) * out * tall, (this.ended ? 44 : 33) * tall * (1 + this.look.pitch * 0.6), -Math.cos(spin) * out * tall))
      aim.set(here[0], 0, here[1]).addScaledVector(dir, 5)
      if (this.ended && !this.visit) {
        // the school itself, from above its street
        const g = this.gate
        const a = (g ? Math.atan2(-g.into[0], -g.into[1]) : heading + Math.PI) + 0.45 + this.look.yaw + (this.calm ? 0 : Math.sin(this.clock * 0.13) * 0.35)
        const r = this.wide * 1.15 * tall
        eye.set(this.heart.x + Math.sin(a) * r, this.wide * 0.8 * tall * (1 + this.look.pitch * 0.6), this.heart.z + Math.cos(a) * r)
        aim.copy(this.heart)
      }
      if (this.visit) {
        const by = this.visit.at.clone().sub(new THREE.Vector3(here[0], 0, here[1]))
        eye.add(by)
        aim.copy(this.visit.at)
      }
    } else if (this.visit) {
      const v = this.visit
      const a = v.kit.group.rotation.y + this.look.yaw
      const out = Math.max(2.4, 5 - Math.max(0, this.look.pitch) * 2)
      eye.set(v.at.x + Math.sin(a) * out, this.eyes === 'adult' ? EYE.adult : EYE.child, v.at.z + Math.cos(a) * out)
      aim.set(v.at.x, 1.05 + this.look.pitch, v.at.z)
    } else if (this.eyes === 'along') {
      // a few steps behind her, on the way she has just walked: nothing can stand there
      const w = near && this.plan > 0.3 ? ease(Math.max(0, 1 - Math.abs(near.s - this.s - this.gap) / 4.5)) : 0
      const tall = this.camera.aspect < 0.75 ? 1.25 : 1
      const far1 = (3.1 + w * 0.9) * tall
      const b = this.point(Math.max(0, this.s - far1))
      const f = this.point(this.s + 6)
      let away = Math.atan2(b[0] - here[0], b[1] - here[1])
      if (far(b, here) < 1.2) away = heading + Math.PI
      // at an installation, from the other side of it, so that she and it are both in the picture
      if (near && w) {
        away += this.aside(near, here, heading, away, far1) * w
      }
      away += this.look.yaw
      eye.set(here[0] + Math.sin(away) * far1, 1.72 + w * 0.12 + Math.max(-1.2, Math.min(2.5, -this.look.pitch * 2.6)), here[1] + Math.cos(away) * far1)
      const c: P2 = this.look.yaw ? [here[0] - Math.sin(away) * 6, here[1] - Math.cos(away) * 6] : f
      aim.set(here[0], 1.0, here[1]).add(new THREE.Vector3(c[0] - here[0], 0.1, c[1] - here[1]).setLength(1.7))
      if (near && w) aim.lerp(new THREE.Vector3(near.at.x, 0.95, near.at.z).lerp(new THREE.Vector3(here[0], 0.95, here[1]), 0.35), w * (this.look.yaw ? 0.4 : 0.9))
      if (this.playing && !this.rested) (this.look.yaw *= 1 - settle(1.4, dt)), (this.look.pitch *= 1 - settle(1.4, dt))
    } else {
      const adult = this.eyes === 'adult'
      const step = this.pace > 0.3 && !this.calm ? Math.sin(this.walked * 2.4) * 0.018 : 0
      eye.y = (adult ? EYE.adult : EYE.child) + step
      const front = this.point(this.s + 8)
      const flat = new THREE.Vector3(front[0] - here[0], 0, front[1] - here[1])
      if (flat.lengthSq() < 4) flat.copy(dir).multiplyScalar(8)
      aim.copy(eye).add(flat)
      aim.y = eye.y + 0.18
      if (near && this.plan > 0.3) {
        const w = Math.max(0, 1 - Math.abs(near.s - this.s - this.gap) / 5)
        aim.lerp(new THREE.Vector3(near.at.x, 0.95, near.at.z), ease(w) * 0.82)
      }
      const v = aim.clone().sub(eye)
      const r = v.length()
      const yaw = Math.atan2(v.x, v.z) + this.look.yaw + this.looks
      const pitch = Math.max(-1.2, Math.min(1.2, Math.asin(v.y / r) + this.look.pitch))
      aim.set(eye.x + Math.sin(yaw) * Math.cos(pitch) * r, eye.y + Math.sin(pitch) * r, eye.z + Math.cos(yaw) * Math.cos(pitch) * r)
      if (this.playing && !this.rested) (this.look.yaw *= 1 - settle(1.4, dt)), (this.look.pitch *= 1 - settle(1.4, dt))
    }

    if (!this.ready) {
      // the school first, as its houses rise; then back over the roofs to where the way starts, down behind her, into her eyes
      const behind = (this.perch ??= this.free(here, heading))
      const g = this.gate
      const t0 = (g ? Math.atan2(-g.into[0], -g.into[1]) : 0) + 0.5
      const tall = this.camera.aspect < 1 ? 1.5 : 1
      const round = t0 + Math.min(this.intro, 0.5) * 1.1
      const r = this.wide * 1.35 * tall
      const over = new THREE.Vector3(this.heart.x + Math.sin(round) * r, this.wide * 1.05 * tall, this.heart.z + Math.cos(round) * r)
      const a = ease(Math.min(1, Math.max(0, (this.intro - 0.42) / 0.42)))
      const b = ease(Math.min(1, Math.max(0, (this.intro - 0.84) / 0.16)))
      this.eyeAt.lerpVectors(over, behind, a)
      this.eyeAt.y = over.y * Math.pow(1 - a, 1.4) + behind.y * (1 - Math.pow(1 - a, 1.4)) + Math.sin(Math.PI * a) * 26
      this.eyeAt.lerp(eye, b)
      this.aimAt.lerpVectors(this.heart.clone().setY(4), new THREE.Vector3(here[0], 1.1, here[1]).addScaledVector(dir, 3), ease(Math.min(1, a * 1.25))).lerp(aim, b)
    } else {
      const jump = this.goal !== null && Math.abs(this.goal - this.s) > 1
      const k = this.calm ? 1 : settle(this.eyes === 'above' || this.ended ? 2.2 : jump ? 12 : 9, dt)
      const gap = this.eyeAt.distanceTo(eye)
      this.eyeAt.lerp(eye, gap < 1.2 && this.eyes !== 'above' ? Math.max(k, 0.5) : k)
      this.aimAt.lerp(aim, this.calm ? 1 : settle(this.look.yaw || this.look.pitch ? 14 : 4, dt))
    }
    this.camera.position.copy(this.eyeAt)
    this.camera.lookAt(this.aimAt)
    const height = this.camera.position.y
    this.girl.group.visible = this.eyeAt.distanceTo(new THREE.Vector3(here[0], EYE.child, here[1])) > 1.3
    this.fog.near = 45 + height * 1.4
    this.fog.far = 230 + height * 2.1
    const closest = Math.max(0.08, height * 0.04)
    if (Math.abs(closest - this.camera.near) > closest * 0.1) {
      this.camera.near = closest
      this.camera.updateProjectionMatrix()
    }
    const wide = Math.min(1, Math.max(0, (height - 12) / 60))
    this.ribbon.scale.y = 1
    this.ribbon.material.uniforms.wide.value = wide
  }

  /** a place behind her to come down to, with no house in it or on the way to her */
  private free(here: P2, heading: number) {
    const clear = (p: P2) => ![0.3, 0.6, 1, 1.25].some((k) => ((o: P2) => this.land.blocks.busy(o) || this.solid.some((t) => far(t, o) < 1.25))([here[0] + (p[0] - here[0]) * k, here[1] + (p[1] - here[1]) * k]))
    for (const out of [5.2, 3.6, 2.6])
      for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, Math.PI]) {
        const p: P2 = [here[0] - Math.sin(heading + a) * out, here[1] - Math.cos(heading + a) * out]
        if (clear(p)) return new THREE.Vector3(p[0], 1.9, p[1])
      }
    return new THREE.Vector3(here[0], 3, here[1])
  }

  private tell() {
    const at = this.stops.find((k) => Math.abs(this.s - this.before(k.s)) < 3.2)
    if (this.visit) return this.send({ kerb: null, touched: this.touched, ready: true, s: Math.round(this.s), playing: false, stop: this.visit.key, ended: false })
    this.send({ kerb: this.kerb(), touched: this.touched, ready: this.ready, s: Math.round(this.s), playing: this.playing, stop: this.ready ? (at?.key ?? null) : null, ended: this.ended })
  }
  /** what the kerb says to whoever stands at it */
  private kerb(): Kerb | null {
    if (!this.ready || this.visit || this.ended) return null
    const on = this.over.find((o) => this.signal(o) && this.begun.has(o) && this.s >= o.a - 0.05 && this.s < o.b - 1)
    if (on) return 'green'
    const o = this.over.find((x) => !this.begun.has(x) && x.a >= this.s - 0.3 && x.a - this.s < 2.5)
    if (!o) return null
    const light = this.signal(o)
    return o.on ? (light ? (light.go ? 'green' : 'red') : 'look') : o.b - o.a > 5 ? 'bare' : null
  }
  private send(said: Said) {
    const key = JSON.stringify(said)
    if (key === this.told) return
    this.told = key
    this.say(said)
  }
}
