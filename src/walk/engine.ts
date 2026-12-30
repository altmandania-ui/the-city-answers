// The walk itself: the camera at a child's height, the installations that open as she comes near, and the way there.
import * as THREE from 'three'
import type { Answer, P2, Parking, Pick, Plan, Street, Trip } from '../find/api'
import { doorway, homeOf, outOf, wayFrom, type Home } from './home'
import { city, survey, type Keep, type Land } from './city'
import { dress } from './dress'
import { heads, inside, GARDEN, HOUSE, LANE, OTHER, PAVED, ROAD, SCHOOL, ZEBRA, even, far, nearestStreet, onLine, wayThrough } from './ground'
import { UNDERFOOT, WAITING, build } from './items'
import { Cells, idle } from './cells'
import { blocks as lightBlocks, crowns } from './light'
import { along as more } from './more'
import { Ahead, alike, pause } from './ahead'
import { Noise } from './noise'
import { ringBell } from './yard'
import { works } from './works'
import { carLight } from './carlight'
import { Blooms } from './blooms'
import { C, Kit, figure, walks, type Hold } from './kit'
import { Life } from './life'
import type { Making } from './Opening'
import { Cast, Person } from './people'
import { lightRoom, roomLight } from './matter'
import { gateOf, school, type Gate } from './school'
import { air, setHour } from './air'
import { Film } from './film'
import { openTo } from './open'
import { FOLDED, bend, foldedAt, teach } from './fold'
import { dim } from './matter'
import { SKY, SUN, sky } from './sky'
import { Pulse, STEPS, guess, keep as remember, type Power } from './power'
import { Sharp } from './sharp'
import { Lights, STRIDE, overs, squared, type Crossing, type Over } from './traffic'
import { breeze, lettering, placed, rise, signs } from './stagehand'
import { FLAT } from './flat'

export type Eyes = 'along' | 'child' | 'adult' | 'above' | 'fold'
export type Stop = { key: string; s: number; n: number }
/** at the kerb: the light is red, or green; she looks both ways; or nobody painted a crossing here */
export type Kerb = 'red' | 'green' | 'look' | 'bare'
export type Said = { /** the installation one plays with, close to it */ close: string | null; word: string | null; cross: boolean; kerb: Kerb | null; touched: string | null; ready: boolean; s: number; playing: boolean; stop: string | null; ended: boolean }
const EYE = { child: 1.12, adult: 1.66 }
const [PACE, REST] = [1.9, 10] // metres a second between stops, seconds at a stop
const AWAY = 17 // and how long the cars have, when nobody stands on it
const HOLD = 5 // seconds on the red square until its light is green
/** children walk to school with the sun still low in the east */
export const MORNING = 8
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const settle = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

/** how far round her door everything is ready before the walk begins, in metres */
const FIRST = 40
/** a thing and all that hangs in it, but not what is left out */
function within(o: THREE.Object3D, not?: Set<THREE.Object3D>, out: THREE.Object3D[] = []) {
  if (not?.has(o)) return out
  if ((o as THREE.Mesh).material) out.push(o)
  for (const c of o.children) within(c, not, out)
  return out
}
type Stand = { /** the machine knows its things */ known?: boolean; key: string; item: number; n: number; s: number; at: THREE.Vector3; kit: Kit; open: number; /** until when it still answers a touch */ warm: number; met: number }

const FOV = 62

const UP3 = new THREE.Vector3(0, 1, 0)
const [v3a, v3b, v3c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]

export class Walk {
  stops: Stop[] = []
  length = 1
  private three: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.08, 2600)
  private sun = new THREE.DirectionalLight(SKY.sun, 3.1)
  /** the sharp shadows round the walk; a phone does without */
  private sharp: Sharp | null = null
  private fog = new THREE.Fog(SKY.haze, 900, 2400)
  private path: P2[] = []
  private stands: Stand[] = []
  private others: { ear: { at: P2; child: boolean }; over: Over[]; f: ReturnType<typeof figure>; line: P2[]; s: number; go: number; pace: number; aside: number }[] = []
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
  private film!: Film
  private fill = new THREE.HemisphereLight('#DCE9F6', '#D8C8A8', 2.05)
  private pools: THREE.InstancedMesh | null = null
  private hour = MORNING
  private reach = 400
  /** how far the city is folded, 0 to 1 */
  private folded = 0
  private wave: { at: P2; born: number; high: number } | null = null
  private pulse = new Pulse()
  /** how much this machine can do: 0 everything, 3 the least */
  power: Power = 0
  private flutter: (t: number, here?: P2 | null, ringing?: boolean) => void = () => {}
  /** until when the bell of the school rings, in the watcher's seconds; it rings once, as she comes in */
  private bell = 0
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
  /** how far the picture stands aside for an open page, in pixels */
  private leanBy = 0
  private intro = 0
  /** the house she sets out from, and its door */
  home: Home | null = null
  private ajar = 1
  private porchSide = 0
  private door: ReturnType<typeof doorway> | null = null
  private ended = false
  private frame = 0
  private last = 0
  private clock = 0
  private walked = 0
  private eyeAt = new THREE.Vector3()
  private aimAt = new THREE.Vector3()
  private eyeWas = new THREE.Vector3()
  private aimWas = new THREE.Vector3()
  private eyeV = new THREE.Vector3()
  private aimV = new THREE.Vector3()
  /** from which side each installation is seen with nothing in between */
  private sideOf = new Map<string, number>()
  private audio: AudioContext | null = null
  private noise: Noise | null = null
  private sites: P2[][] = []
  private box!: ResizeObserver
  private life!: Life
  private law!: Lights
  /** the roads on her way, and the ones she already went down to */
  private over: Over[] = []
  private begun = new Set<Over>()
  /** the crossings that a waiting square belongs to. Where the city has no light, the one it brings is a proposal */
  private waiting = new Map<Over, string>()
  get proposed() {
    return [...this.waiting.keys()].some((o) => !o.on?.lit)
  }
  /** the proposed lights: how long each is as it is now, and whether that is green */
  /** the same light, as the drivers see it */
  private blooms: Blooms | null = null
  private forCars = new Map<Over, ReturnType<typeof carLight>>()
  private lights = new Map<Over, { go: boolean; t: number; long: number; here: boolean }>()
  private kerbed = 0
  /** the installation under her hands, and what a finger holds of it */
  private close: Stand | null = null
  private grip: { stand: Stand; hold: Hold; plane: THREE.Plane } | null = null
  private hopped = 0
  private even = 1 / 60
  private owed = 0
  private held: Over | null = null
  /** how many seconds of the street pass in one of the watcher's */
  private rate = 1
  private touched: string | null = null
  private hints: { stand: Stand; m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> }[] = []
  private solid: P2[] = []
  private fence: P2[] = []
  private phone = matchMedia('(max-width: 760px)').matches
  /** drawn sparingly: on a phone, and on a weak computer */
  private get small() {
    return this.phone || this.power > 1
  }
  private darken: () => void
  private told = ''

  private host: HTMLElement
  private say: (s: Said) => void
  private calm: boolean

  constructor(host: HTMLElement, plan: Plan, say: (s: Said) => void, calm: boolean) {
    this.host = host
    this.plan0 = plan
    this.say = say
    this.calm = calm
    Kit.cast = this.cast
    Kit.turn = 0
    this.girl = walks(figure(C.child, 1.22, true, -1))
    this.three = new THREE.WebGLRenderer({ antialias: false, stencil: false, powerPreference: 'high-performance' })
    this.power = guess(this.three.getContext())
    this.ahead = new Ahead(this.three)
    this.three.setPixelRatio(Math.min(devicePixelRatio, 1.5) * (this.power > 1 ? STEPS[this.power].points : 1))
    this.cells.reach = STEPS[this.power].reach
    this.three.shadowMap.enabled = true
    this.three.shadowMap.type = THREE.PCFShadowMap
    this.three.shadowMap.autoUpdate = false
    this.three.domElement.setAttribute('aria-hidden', 'true')
    host.append(this.three.domElement)
    this.darken = lightRoom(this.three)
    this.three.toneMapping = THREE.NeutralToneMapping
    this.three.toneMappingExposure = 1.02
    this.scene.fog = this.fog
    this.scene.add(this.sky.mesh, this.fill, this.sun, this.sun.target)

    this.scene.environment = roomLight()

  }
  private plan0: Plan
  private cells = new Cells()
  private shaded = 0
  private stale = false
  /** the camera at her door, before anything moves */
  private settleAt() {
    const [a, b] = [this.point(this.s + 1.2), this.point(this.s - 1.2)]
    this.cut = true
    this.shoot(0, this.point(this.s), Math.atan2(a[0] - b[0], a[1] - b[1]))
    this.camera.updateMatrixWorld()
  }
  /** the whole neighbourhood at once and in full, for a machine that can; or only what is round the walk */
  fine(on: boolean) {
    this.pulse.stop()
    this.setPower(on ? 0 : this.power, on)
    this.cells.reach = on ? Infinity : STEPS[this.power].reach
  }
  /** a step down, or back: fewer points, fewer passers-by, less of the city whole. The street itself stays as it is */
  private setPower(p: Power, fine = false) {
    const step = STEPS[p]
    if (!fine) this.power = p
    this.cells.reach = step.reach
    this.film.power = p
    Person.sparing = p > 1
    this.life.share = step.people
    const points = fine ? Math.min(devicePixelRatio, 2) : p < 2 ? Math.min(devicePixelRatio, step.points) : step.points
    if (points !== this.three.getPixelRatio()) this.three.setPixelRatio(points)
    this.fit()
  }
  private gone = false
  /** builds the street a little at a time, so that the page stays awake. False when it was closed meanwhile */
  async raise(answer: Answer, trip: Trip, parking: Parking | null, street: Street, /** how far it is, for the drawing that is shown meanwhile */ making: Making, /** it stands; and then: when the drawing has been seen */ stands: () => Promise<void>) {
    this.making = making
    let rested = performance.now()
    const breathe = async () => {
      if (performance.now() - rested < 16) return
      await pause()
      rested = performance.now()
    }
    for (const _ of this.make(answer, trip, parking, street)) {
      void _
      await breathe()
      if (this.gone) return false
    }
    making.k = 0.82
    // first only what is round her door. The rest comes while she stands there and walks: see `rest`
    const { ahead, cells } = this
    const door = this.point(0)
    cells.known = cells.round(door, FIRST)
    for (const k of this.stands) k.known = far([k.at.x, k.at.z], door) < FIRST
    const all = [...this.loose(), ...cells.ground, ...[...cells.known].flatMap((k) => cells.inside(k)), ...this.stands.filter((k) => k.known).flatMap((k) => within(k.kit.group))]
    this.lasting = new Set(cells.ground)
    // and of that, first what can be seen from the door. The others are there too, but nobody draws them yet
    this.settleAt()
    this.scene.updateMatrixWorld()
    const first = all.filter((o) => this.atDoor(o))
    this.late = all.filter((o) => !first.includes(o))
    for (const o of this.late) o.layers.disable(0)
    await ahead.programs(first, this.scene, this.camera, this.film.sheet, (part) => (making.k = 0.82 + part * 0.1))

    await ahead.pictures(first)
    for (const [o, to] of this.film.passes()) await ahead.programs([o], this.scene, this.camera, to)

    this.seed = this.film.seed()
    cells.tick(door, this.camera, true)
    await ahead.paint(first, this.scene, this.camera, this.seed, this.sun)

    if (this.gone) return false
    // now that everything stands, the place to come down to is known for good
    this.porchSide = 0
    this.settleAt()
    // it already lives behind the drawing, so that nothing is new to the machine when that goes
    this.playing = false
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
    making.k = 1
    await stands()
    if (this.gone) return false
    this.playing = !this.home
    void this.rest()
    return true
  }
  private seed: THREE.WebGLRenderTarget | null = null
  /** what was not seen from the door, and waits until the machine knows it */
  private late: THREE.Object3D[] = []
  private atDoor(o: THREE.Object3D) {
    if (this.lasting.has(o)) return true
    const own = o as THREE.InstancedMesh
    if (!own.geometry || !own.isMesh) return true
    for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q === this.girl.group || q === this.door?.group || q === this.sky.mesh || q === this.ribbon) return true
    const ball = new THREE.Sphere()
    if (own.isInstancedMesh) {
      // whoever drives and walks comes by later
      if (own.instanceMatrix.usage !== THREE.StaticDrawUsage) return false
      if (!own.boundingSphere) own.computeBoundingSphere()
      ball.copy(own.boundingSphere!)
    } else {
      if (!own.geometry.boundingSphere) own.geometry.computeBoundingSphere()
      ball.copy(own.geometry.boundingSphere!)
    }
    ball.applyMatrix4(o.matrixWorld)
    if (ball.center.distanceTo(this.camera.position) - ball.radius > 55) return false
    ball.radius += 1.5
    return this.eye1.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse)).intersectsSphere(ball)
  }
  private eye1 = new THREE.Frustum()
  /** the ground and the light form of the city: without them there is a hole */
  private lasting = new Set<THREE.Object3D>()
  /** all that hangs in the street and is neither a piece of it nor an installation */
  private loose() {
    const not = new Set<THREE.Object3D>([...this.cells.all, ...this.stands.map((k) => k.kit.group)])
    return within(this.scene, not)
  }
  /** what is further along comes one square and one installation at a time, always the nearest to her. Until then the light form of the houses stands there */
  private async rest() {
    const { ahead, cells } = this
    ahead.rest = 60
    const middle = (o: THREE.Object3D) => (o as THREE.InstancedMesh).boundingSphere?.center ?? new THREE.Vector3().setFromMatrixPosition(o.matrixWorld)
    const late = this.late.map((o) => ({ o, d: middle(o).distanceTo(this.camera.position) })).sort((a, b) => a.d - b.d).map((x) => x.o)
    this.late = []
    for (let i = 0; i < late.length && !this.gone; i += 24) {
      const some = late.slice(i, i + 24)
      await ahead.programs(some, this.scene, this.camera, this.film.sheet)
      await ahead.pictures(some)
      if (this.gone) return
      await ahead.paint(some, this.scene, this.camera, this.seed!, null)
      for (const o of some) o.layers.enable(0)
      this.stale = true
    }
    const todo: { at: P2; things: () => THREE.Object3D[]; done: () => void }[] = this.stands.filter((k) => !k.known).map((k) => ({ at: [k.at.x, k.at.z], things: () => within(k.kit.group), done: () => (k.known = true) }))
    const keys = new Set(this.path.filter((_, i) => i % 20 === 0).flatMap((p) => [...cells.round(p, STEPS[this.power].reach)]))
    for (const key of keys) if (!cells.known?.has(key)) todo.push({ at: key.split(',').map((v) => (+v + 0.5) * 72) as P2, things: () => cells.inside(key), done: () => cells.known?.add(key) })
    while (todo.length && !this.gone) {
      const here = this.point(this.s)
      const next = todo.reduce((b, t) => (far(t.at, here) < far(b.at, here) ? t : b))
      todo.splice(todo.indexOf(next), 1)
      const things = next.things()
      await ahead.programs(things, this.scene, this.camera, this.film.sheet)
      await ahead.pictures(things)
      await ahead.paint(things, this.scene, this.camera, this.seed!, null)
      next.done()
    }
    if (this.gone) return
    cells.known = null
    this.seed?.dispose()
    this.seed = null
  }
  /** while the street is still being built the machine already gets ready for what stands */
  private soon(root: THREE.Object3D) {
    alike(root)
    teach(root)
    void this.ahead.programs(within(root), this.scene, this.camera, this.film.sheet)
  }
  private ahead: Ahead
  private making: Making = { k: 0, path: null, stands: [] }
  private *make(answer: Answer, trip: Trip, parking: Parking | null, street: Street) {
    const plan = this.plan0
    this.intro = 1
    rise.value = 1
    this.box = new ResizeObserver(() => this.fit())
    this.box.observe(this.host)
    this.fit()
    yield
    const land = survey(plan, parking?.cars ?? [], street)
    this.land = land
    yield
    this.law = new Lights(street.things.filter((t) => t.kind === 'signal').map((t) => land.to(t.at)), land.crossings, land.streets)
    // the waiting square belongs to one crossing: the walk goes over that very one
    const waits = answer.picks.find((p) => WAITING.has(p.item) && p.place.kind === 'crossing')
    yield* this.route(trip.line.map(land.to), waits ? land.to(waits.place.at) : null, trip === answer.example, street, answer.picks.map((p) => land.to(p.place.at)))
    this.lay()
    this.settleAt()
    this.making.path = this.path
    this.making.k = 0.12
    yield
    // the ones that were chosen, and more of the catalog where this way has a place for them
    const extra = more(plan, land, street, this.path, this.over, this.gateS, answer.picks)
    const cross = extra.find((x) => WAITING.has(x.pick.item))
    if (cross) {
      const was = this.path.length
      this.path = this.straight(this.path, land.to(cross.pick.place.at))
      const by = this.path.length - was
      for (const x of extra) if (x.s > cross.s) x.s += by
      this.length += by
      this.gateS += by
      this.over = overs(this.path, land.floor, land.crossings)
      this.scene.remove(this.ribbon)
      this.ribbon.geometry.dispose()
      this.lay()
    }
    this.picks = [...answer.picks, ...extra.map((x) => x.pick)]
    yield* this.furnish(new Map(extra.map((x) => [x.pick.key, x.s])), trip, land)
    const { small } = this
    // every lamp hangs from the beginning: how many there are is part of every program
    this.sun.castShadow = true
    this.scene.add(...this.near1)
    this.film = new Film(this.three, this.phone ? 2 : STEPS[this.power].edges)
    this.film.power = this.power
    Person.sparing = this.power > 1
    if (!small) this.scene.add(...(this.sharp = new Sharp(this.sun, this.three)).parts)
    this.fit()
    // her own things, and the installations near her door
    this.soon(this.girl.group)
    const keep: Keep = [{ at: this.gate?.at ?? this.point(this.length), r: 3.2 }, ...(this.home ? [...outOf(this.home), this.home.at].map((at) => ({ at, r: 2.4 })) : []), ...this.stands.map((k) => ({ at: [k.at.x, k.at.z] as P2, r: UNDERFOOT.has(k.item) ? 1.6 : 3.3 })),
      // and nothing between her eyes and an installation she stops at
      ...this.stands.filter((k) => k.s >= 0 && !UNDERFOOT.has(k.item)).flatMap((k) => [3, 5, 7].map((b) => ({ at: ((q) => [q[0] + (k.at.x - q[0]) * 0.5, q[1] + (k.at.z - q[1]) * 0.5] as P2)(this.point(k.s - b)), r: 1.7 })))]
    this.making.stands = this.stands.filter((k) => k.n).map((k) => ({ n: k.n, at: [k.at.x, k.at.z] as P2, key: k.key }))
    this.making.k = 0.3
    this.making.tell?.()
    const town = yield* city(plan, land, street, this.path, this.sights, keep)
    yield
    this.making.k = 0.5
    this.soon(town.group)
    const dressed = yield* dress(town.group, plan, street, land, this.path, this.sights, keep, small, this.law)
    yield
    const street1 = new Set(town.group.children)
    if (this.gate) this.flutter = school(town.group, plan.school.name, plan.school.id, land, this.gate, this.path, keep, town.heights, this.fence)
    else town.group.add(this.sign(plan.school.name))
    for (const o of town.group.children) if (!street1.has(o)) o.userData.whole = true
    yield
    const work = works(town.group, plan, land, this.path, keep, street)
    this.sites = work.rings
    yield
    this.making.k = 0.62
    this.soon(town.group)
    // cut into pieces: whole round the walk, light further away
    const held = new Set<THREE.Object3D>([dressed.pools, ...Object.values(dressed.lenses ?? {}), ...Object.values(dressed.men ?? {})].filter((o): o is THREE.InstancedMesh => o instanceof THREE.Object3D))
    const round = new THREE.Box2().setFromPoints(this.path.map((p) => new THREE.Vector2(...p)))
    const mid1 = round.getCenter(new THREE.Vector2())
    this.cells.heart = { at: [mid1.x, mid1.y], r: round.min.distanceTo(round.max) / 2 + 60 }
    yield* this.cells.take(town.group, false, held)
    const lite = new THREE.Group()
    lite.add(lightBlocks(plan, land, town.heights, false), crowns(street, land, plan.school.id))
    for (const o of lite.children) o.castShadow = true
    yield* this.cells.take(lite, true)
    yield* this.cells.pack()
    this.scene.add(this.cells.still, lite, town.group)
    for (const k of this.stands) k.kit.group.updateMatrixWorld(), idle(k.kit.group)
    yield
    this.solid = dressed.solid
    this.pools = dressed.pools
    if (this.pools) {
      const m = new THREE.Matrix4()
      for (let i = 0; i < this.pools.count; i++) this.pools.getMatrixAt(i, m), this.lampAt.push([m.elements[12], m.elements[14]])
    }
    if (this.home) this.scene.add((this.door = doorway(this.home)).group)
    this.pin()
    yield
    this.life = new Life(this.scene, land, dressed, this.path, small, this.law)
    yield* this.life.fill(this.scene, land, street, this.path, small, work.crew)
    this.life.share = STEPS[this.power].people
    yield
    // the flowers of the catalog are on the fences of the whole way, not only at the gate
    if (this.stands.some((k) => k.item === 214)) this.scene.add((this.blooms = new Blooms(land.ledges, this.path, this.over, this.stands.map((k): P2 => [k.at.x, k.at.z]))).group)
    for (const o of this.waiting.keys()) {
      if (!o.on || o.on.lit) continue
      const { ways, lanes } = this.life.driven(o.on)
      const post = carLight(o.on, ways, lanes, (p) => land.floor.at(p) === PAVED && onLine(p, this.path).d > 0.7 && !land.blocks.busy(p))
      this.forCars.set(o, post)
      this.scene.add(post.group)
    }
    this.scene.add(this.girl.group)
    yield
    this.making.k = 0.74
    yield* this.crowd(answer, land)
    Kit.cast = null
    yield

    // the shadows are drawn once: nothing that throws a long one moves
    const reach = plan.frame.radius
    this.reach = reach
    const size = Math.min(this.three.capabilities.maxTextureSize, small ? 2048 : 4096)
    this.sun.shadow.mapSize.set(size, size)
    // only the part of the city that the walk sees needs fine shadows
    const box = new THREE.Box2().setFromPoints([...this.path.map((p) => new THREE.Vector2(...p)), ...this.stands.map((k) => new THREE.Vector2(k.at.x, k.at.z)), ...(land.school?.ring ?? []).map((p) => new THREE.Vector2(...p))])
    const mid = box.getCenter(new THREE.Vector2())
    const half = Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2 + 60
    this.sun.target.position.set(mid.x, 0, mid.y)
    Object.assign(this.sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 10, far: reach * 3 })
    this.trees = dressed.crowns
    const open = yield* openTo(land, town.heights, dressed.crowns, this.path)
    this.film.sky.map.value = open.map
    this.film.sky.frame.value.copy(open.frame)
    this.at(this.hour)
    alike(this.scene)
    teach(this.scene)
    this.sun.shadow.normalBias = 0.12
    this.sun.shadow.intensity = 0.92
    this.sun.shadow.autoUpdate = false
    if (!small) this.cast.real = 24
    this.fit()
  }

  private fit() {
    const { clientWidth: w, clientHeight: h } = this.host
    if (!w || !h) return
    this.three.setSize(w, h)
    this.film?.fit()
    this.camera.aspect = w / h
    // a narrow screen sees a little wider, so that an installation fits in it
    this.camera.fov = FOV + Math.max(0, 0.8 - w / h) * 34
    this.camera.updateProjectionMatrix()
  }
  /** the hour of the day, 6 to 21: the sun goes to its place and all the colours with it */
  at(hour: number) {
    this.hour = hour
    setHour(hour)
    const { look } = this.sky
    for (const k of ['top', 'mid', 'haze', 'cloud'] as const) look[k].value.copy(air[k])
    look.warm.value.copy(air.sun)
    look.night.value = air.night
    this.fog.color.copy(air.haze)
    this.fill.color.copy(air.above)
    this.fill.groundColor.copy(air.below)
    this.fill.intensity = air.fill
    this.sun.color.copy(air.sun)
    this.sun.intensity = air.shine
    this.scene.environmentIntensity = 0.38 * (0.18 + 0.82 * air.day)
    dim(0.25 + 0.75 * air.day)
    if (this.pools) ((this.pools.material as THREE.MeshBasicMaterial).opacity = air.night * 0.85), (this.pools.visible = air.night > 0.02)
    this.sun.position.copy(SUN).multiplyScalar(this.reach * 1.4).add(this.sun.target.position)
    this.sun.shadow.needsUpdate = true
  }
  /** the street answers: a wave goes out through the ground and the houses */
  private answer(at: P2, high = 0.8) {
    if (!this.calm && this.folded < 0.01) this.wave = { at, born: this.clock1, high }
  }
  /** the watcher's own seconds, whatever the pace of the street */
  private clock1 = 0
  private stir(dt: number, here: P2) {
    this.clock1 += dt
    const w = this.wave
    if (w) {
      const t = this.clock1 - w.born
      const high = w.high * Math.exp(-t * 0.75) * Math.min(1, t * 4)
      bend.ring.value.set(w.at[0], w.at[1], t * 30, t > 0.4 && high < 0.03 ? 0 : high)
      if (t > 0.4 && high < 0.03) this.wave = null
    } else bend.ring.value.w = 0
    if (this.film.reach.value < 1e4) {
      this.film.reach.value += dt * (40 + this.film.reach.value * 1.4)
      if (this.film.reach.value > 900) (this.film.was.value = this.film.colour.value), (this.film.reach.value = 1e5)
    }
    // the fold: before the walk the city opens like a book, and afterwards what is ahead can be raised
    const { foldA, foldB } = bend
    if (!this.ready) {
      const g = this.gate
      const a = (g ? Math.atan2(-g.into[0], -g.into[1]) : 0) + 0.5
      const k = this.calm ? 0 : Math.pow(1 - Math.min(1, this.intro / 0.4), 2)
      foldA.value.set(this.heart.x, this.heart.z, Math.cos(a), -Math.sin(a))
      foldB.value.set(this.wide * 0.55, k / Math.max(46, this.wide * 1.1), 1)
      return
    }
    const to = this.eyes === 'fold' && !this.ended && !this.visit ? 1 : 0
    this.folded += (to - this.folded) * (this.calm ? 1 : settle(1.7, dt))
    if (to === 0 && this.folded < 0.004) return void ((this.folded = 0), foldB.value.set(0, 0, 0))
    const way: P2 = [this.heart.x - here[0], this.heart.z - here[1]]
    const long = Math.hypot(...way) || 1
    const want = Math.atan2(way[0], way[1])
    this.foldTurn = this.folded < 0.02 || this.foldTurn === null ? want : this.foldTurn + Math.atan2(Math.sin(want - this.foldTurn), Math.cos(want - this.foldTurn)) * settle(1.5, dt)
    const flat = Math.min(24, long * 0.25)
    foldA.value.set(here[0], here[1], Math.sin(this.foldTurn), Math.cos(this.foldTurn))
    foldB.value.set(flat, ease(this.folded) / Math.max(56, (long + this.wide * 0.5 - flat) / 1.2), 0)
  }
  private taught = 0
  /** the numbers of the installations, over the roofs of the folded city */
  private pins: { m: THREE.Sprite; at: THREE.Vector3 }[] = []
  private pin() {
    for (const k of this.stands) {
      if (k.s < 0) continue
      const c = document.createElement('canvas')
      c.width = c.height = 128
      const g = c.getContext('2d', FLAT)!
      g.fillStyle = '#ffe84f'
      g.strokeStyle = '#2F2C2A'
      g.lineWidth = 7
      g.beginPath()
      g.arc(64, 64, 56, 0, 7)
      g.fill()
      g.stroke()
      g.fillStyle = '#2F2C2A'
      g.font = '700 68px Heebo, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(String(k.n), 64, 69)
      const map = new THREE.CanvasTexture(c)
      map.colorSpace = THREE.SRGBColorSpace
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, transparent: true, sizeAttenuation: false, fog: false }))
      m.renderOrder = 60
      m.visible = false
      this.scene.add(m)
      this.pins.push({ m, at: k.at })
    }
  }
  /** the two lights near her by night: the lamp of the street, and the installation itself */
  private near1 = [new THREE.PointLight('#FFC68A', 0, 17, 1.6), new THREE.PointLight('#FFD9A0', 0, 13, 1.5)]
  private lampAt: P2[] = []
  private shineNear(seat: P2) {
    const [lamp, own] = this.near1
    const by = (ps: P2[]) => ps.reduce<P2 | null>((b, p) => (!b || far(p, seat) < far(b, seat) ? p : b), null)
    const [a, b] = [by(this.lampAt), by(this.stands.map((k) => [k.at.x, k.at.z] as P2))]
    const fade = (p: P2 | null, r: number) => (p ? air.night * Math.min(1, Math.max(0, (r - far(p, seat)) / 8)) : 0)
    if (a) lamp.position.set(a[0], 5.4, a[1])
    lamp.intensity = fade(a, 30) * 46
    if (b) {
      const n = far(b, seat) || 1
      const k = Math.min(1.8, n * 0.5) / n
      own.position.set(b[0] + (seat[0] - b[0]) * k, 2.9, b[1] + (seat[1] - b[1]) * k)
    }
    own.intensity = fade(b, 26) * 9 * this.plan
  }
  private foldTurn: number | null = null
  /** a machine that cannot keep up gets a plainer picture, not a slower one */
  private ease1(real: number) {
    if (!this.ready || document.hidden || !this.film.shown) return
    const by = this.pulse.beat(real, this.power, (this.each * this.gap1) / 1000)
    if (!by) return
    this.setPower(Math.min(3, Math.max(0, this.power + by)) as Power)
    remember(this.power)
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
  private *route(trip: P2[], wait: P2 | null, free: boolean, real: Street, picks: P2[]) {
    const land = this.land
    this.gate = gateOf(land)
    let { gate } = this
    const walkable = [PAVED, ZEBRA, GARDEN, LANE]
    // nobody sets out from the middle of a crossing
    const home = (this.home = land.home = yield* homeOf(land, real, trip, this.gate?.at ?? trip[trip.length - 1], wait && this.crossingAt(wait), picks))
    if (home) free = false
    const out = home ? outOf(home) : []
    const from = home?.foot ?? this.porch(trip) ?? land.floor.nearest(trip[0], [PAVED, GARDEN], 30) ?? land.floor.nearest(trip[0], walkable, 30) ?? trip[0]
    const ring = land.school?.ring
    if (ring) {
      const c: P2 = [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length]
      this.heart.set(c[0], 0, c[1])
      this.wide = Math.max(28, ...ring.map((p) => far(p, c)))
    } else this.heart.set(trip[trip.length - 1][0], 0, trip[trip.length - 1][1])
    if (!gate) {
      this.path = even([...out, ...squared(even(wayThrough(land.floor, trip, from, trip[trip.length - 1]), 1), land.floor, land.crossings)], 1)
      this.over = overs(this.path, land.floor, land.crossings)
      this.gateS = this.length = this.path.length - 1
      return
    }
    const door = (g: Gate): P2 => [g.at[0] - g.into[0] * 1.4, g.at[1] - g.into[1] * 1.4]
    const go = (g: Gate) => (home ? wayFrom(land, trip, home, door(g)) : wayThrough(land.floor, trip, from, door(g)))
    let way = go(gate)
    // where nobody knows the gate, it is where the way first meets the school
    const met = land.school && !land.school.sure ? way.findIndex((p, i) => i > 10 && i < way.length - 20 && inside(p, land.school!.ring)) : -1
    if (met > 0) {
      land.school!.gate = way[met]
      gate = this.gate = gateOf(land)!
      way = go(gate)
    }
    if (wait) way = even(this.over1(way, wait, free), 1)
    way = squared(way, land.floor, land.crossings)
    if (wait) way = this.straight(way, wait)
    this.path = even([...out, ...way, gate.at, [gate.at[0] + gate.into[0] * gate.deep, gate.at[1] + gate.into[1] * gate.deep]], 1)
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
  private ways = new Map<string, number | null>()
  private lead(p: P2, q: P2, from?: P2) {
    const turn = Math.atan2(q[0] - p[0], q[1] - p[1])
    const off = (o: P2, a: number, k: number): P2 => [o[0] - Math.sin(a) * k, o[1] - Math.cos(a) * k]
    const { floor } = this.land
    let back = 0
    while (back < 5 && [0.4, 0.85, 1.3].some((k) => [-0.45, 0, 0.45].some((w) => floor.at(((o): P2 => [o[0] + Math.cos(turn) * w, o[1] - Math.sin(turn) * w])(off(p, turn, back + k))) === LANE))) back += 0.25
    if (back >= 5) back = 0
    const red = off(p, turn, back + 0.85)
    const free = (a: number) => {
      let k = 0.6
      while (k < 8 && [HOUSE, ROAD, ZEBRA].every((x) => floor.at(off(red, a, k)) !== x)) k += 0.3
      return k
    }
    const paved = (a: number) => {
      let k = 0.55
      while (k < 5 && [-0.25, 0.25].every((w) => floor.at(((o): P2 => [o[0] + Math.cos(a) * w, o[1] - Math.sin(a) * w])(off(red, a, k))) === PAVED)) k += 0.15
      return k
    }
    const key = p.join()
    if (from || !this.ways.has(key)) {
      const come = from ? Math.atan2(red[0] - from[0], red[1] - from[1]) : turn
      const off1 = (b: number) => Math.abs(Math.atan2(Math.sin(turn + b - come), Math.cos(turn + b - come))) + Math.abs(b) * 0.4
      this.ways.set(key, Array.from({ length: 27 }, (_, i) => (i - 13) * 0.12).filter((b) => paved(turn + b) > 2.45).sort((a, b) => off1(a) - off1(b))[0] ?? null)
    }
    const own = this.ways.get(key)
    if (own != null) return { turn, back, bend: own, long: back + 0.85 + Math.max(4.1, free(turn + own)), at: (k: number) => (k <= back + 0.85 ? off(p, turn, k) : off(red, turn + own, k - back - 0.85)) }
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
    const { long, at, back } = this.lead(p, q, way[Math.max(0, i - 9)])
    const red = back + 0.85
    const spare = [3.2, 2.6, 2.2].map((k) => red + k).find((k) => k < long - 0.3)
    const via = () => even([...way.slice(0, Math.max(1, i - 2)), at(red), p, ...way.slice(i + 2)], 1)
    if (!spare) return via()
    const come = way.slice(0, Math.max(1, i - Math.ceil(spare) - 2)).filter((o) => far(o, at(spare)) > 0.6)
    // never a short cut over a road to get to the squares
    const last = come[come.length - 1]
    if (last && even([last, at(spare)], 0.5).some((o) => [HOUSE, ROAD].includes(this.land.floor.at(o) as never))) return via()
    return even([...come, at(spare), at(red), p, ...way.slice(i + 2)], 1)
  }
  /** the way there, as a ribbon on the pavement: what was walked is solid, what is left runs ahead */
  private lay() {
    const [at, along, idx, out]: number[][] = [[], [], [], []]
    this.path.forEach((p, i) => {
      const [a, b] = [this.path[Math.max(0, i - 1)], this.path[Math.min(this.length, i + 1)]]
      const n = far(a, b) || 1
      const [nx, nz] = [(-(b[1] - a[1]) / n) * 0.12, ((b[0] - a[0]) / n) * 0.12]
      at.push(p[0] + nx, 0.055, p[1] + nz, p[0] - nx, 0.055, p[1] - nz)
      along.push(i, i)
      out.push(nx, nz, -nx, -nz)
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1))
    g.setAttribute('out1', new THREE.Float32BufferAttribute(out, 2))
    g.setIndex(idx)
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      uniforms: { foldA: bend.foldA, foldB: bend.foldB, ring: bend.ring, s: { value: 0 }, t: { value: 0 }, wide: { value: 0 }, broad: { value: 0 }, colour: { value: new THREE.Color(C.walk) } },
      vertexShader: `attribute float along; attribute vec2 out1; varying float a; uniform float broad; ${FOLDED} void main() { a = along; gl_Position = projectionMatrix * viewMatrix * vec4(folded(position + vec3(out1.x, 0.0, out1.y) * broad), 1.0); }`,
      fragmentShader: 'uniform float s, t, wide; uniform vec3 colour; varying float a; void main() { if (a > s && wide < 0.5 && fract((a - t * 0.9) / 1.5) > 0.55) discard; gl_FragColor = vec4(colour * (1.0 + wide * 0.35), 1.0);\n#include <colorspace_fragment>\n}',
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
    kit.fit?.(back, side, bend, (x, z) => {
      const on = land.floor.at([p[0] + x * Math.cos(turn) + z * Math.sin(turn), p[1] - x * Math.sin(turn) + z * Math.cos(turn)])
      return on === PAVED ? 2 : on === OTHER || on === GARDEN ? 1 : 0
    })
    if (!over) return { at: p, turn, s: -1, over: null }
    const kerb = this.path.reduce((b, o, j) => (Math.abs(j - over.a) < 6 && far(o, p) < far(this.path[b], p) ? j : b), Math.round(over.a))
    return { at: p, turn, s: Math.max(0, kerb - 0.85 - back), over }
  }
  /** everything that stands on or near this walk */
  picks: Pick[] = []
  private *furnish(extra: Map<string, number>, trip: Trip, land: ReturnType<typeof survey>) {
    const met = new Map(trip.stops.filter((s) => s.pick).map((s) => [s.pick!, s]))
    // the waiting squares have their places already: the others keep away from them
    const taken: { s: number }[] = [...this.picks].filter((p) => WAITING.has(p.item) && extra.has(p.key)).map((p) => ({ s: extra.get(p.key)! }))
    for (const [i, p] of this.picks.entries()) {
      yield
      let kit: Kit
      try {
        kit = build(p.item)
      } catch (e) {
        // one installation that fails is left out; the walk goes on without it
        console.error(p.item, e)
        continue
      }
      yield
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
        continue
      }
      const own = p.place.ring ?? p.place.line
      const spots = own ? own.map(land.to) : [land.to(p.place.at)]
      const near = spots.length > 1 ? spots.map((q) => onLine(q, this.path)).reduce((b, o, j) => (o.d < b.d ? { d: o.d, j } : b), { d: Infinity, j: 0 }).j : 0
      const spot = spots[near]
      let s = this.path.reduce((b, q, j) => (far(q, spot) < far(this.path[b], spot) ? j : b), 0)
      const stop = met.get(p.key)
      s = extra.get(p.key) ?? s
      const onWay = p.place.kind === 'gate' || extra.has(p.key) || (!!stop && far(this.path[s], spot) < 60)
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
        const give = extra.has(p.key) ? 7 : 26
        for (let j = Math.max(Math.min(low, home), home - (last ? 22 : give)); j <= Math.min(high, home + give); j += 1) {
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
            if (this.gate && far(o, this.gate.at) < 8) bad += 25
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
        this.sights.push([at, this.point(Math.max(0, s - 6)), this.point(Math.max(0, s - 12))])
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
    }
    this.stops.sort((a, b) => a.s - b.s)
    // on the walk they are counted as one meets them
    const order = new Map(this.stops.map((k, i) => [k.key, i + 1]))
    for (const k of [...this.stops, ...this.stands]) k.n = order.get(k.key) ?? 0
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
  private *crowd(answer: Answer, land: ReturnType<typeof survey>) {
    const gate = land.to(answer.gate)
    const lines = answer.walks.map((w) => ({ line: w.line.map(land.to), share: w.share })).filter((w) => w.share > 0.05 && w.line.length > 1)
    lines.sort((a, b) => b.share - a.share)
    const own = ({ line }: { line: P2[] }) => {
      const on = far(line[0], gate) < far(line[line.length - 1], gate) ? [...line].reverse() : line
      const from = land.floor.nearest(on[0], [PAVED, ZEBRA], 25)
      if (!from) return []
      const g = this.gate
      if (!g) return squared(even(wayThrough(land.floor, on, from, on[on.length - 1]), 1), land.floor, land.crossings)
      return even([...squared(wayThrough(land.floor, on, from, [g.at[0] - g.into[0] * 1.4, g.at[1] - g.into[1] * 1.4]), land.floor, land.crossings), g.at, [g.at[0] + g.into[0] * g.deep, g.at[1] + g.into[1] * g.deep]], 1)
    }
    const ways: P2[][] = [this.path, this.path, this.path, this.path]
    for (const l of lines.slice(0, 9)) {
      const way = own(l)
      if (way.length > 14) ways.push(way)
      yield
    }
    ways.push(...this.playground())
    for (const [i, line] of ways.entries()) {
      yield
      const f = walks(figure(C.child, 1.08 + ((i * 7) % 5) * 0.07, true, i))
      f.group.visible = false
      this.scene.add(f.group)
      const over = overs(line, land.floor, land.crossings)
      let s = ((i * 37) % 97) / 97 * (line.length - 3)
      if (over.some((o) => s > o.a - 1 && s < o.b)) s = 0
      this.others.push({ ear: { at: [0, 0], child: true }, f, line, over, s, go: 1, pace: 1 + ((i * 3) % 5) * 0.12, aside: i < 4 ? (i % 2 ? 0.75 : -0.75) : 0.3 })
    }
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
  /** a step of another child. Whoever has come to the school stays in its yard until nobody looks, and only then sets out again */
  private goOn(o: Walk['others'][number], dt: number) {
    const end = o.line.length - 2
    const to = this.life.cross(o.line, o.s, o.pace * o.go * dt, o.over, this.clock)
    if (to < end) return void (o.s = to)
    const [a, z] = [o.line[0], o.line[o.line.length - 1]]
    if (far(a, z) < 1.5) o.s = to - end
    else if (this.life.unseen(a[0], a[1], this.camera) && this.life.unseen(z[0], z[1], this.camera)) o.s = 0
    else o.s = Math.max(o.s, end - 0.001)
  }
  /** what stands or walks near her, for the ear */
  private trees: { at: P2; r: number }[] = []
  private around(here: P2) {
    let tree: { at: P2; away: number } | null = null
    for (const t of this.trees) {
      const away = Math.max(0, far(t.at, here) - t.r)
      if (!tree || away < tree.away) tree = { at: t.at, away }
    }
    return { walkers: [...this.life.afoot, ...this.others.map((o) => o.ear)], tree }
  }
  private move(dt: number, here: P2) {
    for (const o of this.others) {
      const was = o.s
      if (!this.calm) this.goOn(o, dt), (o.go = o.s === was ? 0.12 : Math.min(1, o.go + dt * 2.4))
      const i = Math.floor(o.s)
      const [a, b] = [o.line[i], o.line[i + 1]]
      const k = o.s - i
      const h = heads(o.line, o.s)
      const [x, z] = [a[0] + (b[0] - a[0]) * k - h[1] * o.aside, a[1] + (b[1] - a[1]) * k + h[0] * o.aside]
      ;[o.ear.at[0], o.ear.at[1]] = [x, z]
      const d = Math.hypot(x - here[0], z - here[1])
      const shut = !!this.close && Math.hypot(x - this.close.at.x, z - this.close.at.z) < 3.4
      // never in her face
      o.f.group.visible = this.ready && !shut && d < 110 && (d > (this.eyes === 'above' ? 0 : this.eyes === 'along' ? 0.75 : 3.4)) && (this.eyes !== 'along' || Math.hypot(x - this.camera.position.x, z - this.camera.position.z) > 2.4)
      if (!o.f.group.visible) continue
      o.f.group.position.set(x, 0.03, z)
      o.f.group.rotation.y = Math.atan2(h[0], h[1])
      o.f.group.scale.setScalar(1.2 / 1.11)
      o.f.stride(o.s * 3.4, o.s === was ? 0 : 0.6)
    }
  }

  /** the walk from above, for the small map: metres, x to the east and z to the south */
  /** where an installation is seen on the screen, from the corner of the picture; null when it is not in it */
  spot(key: string): { x: number; y: number } | null {
    const k = this.stands.find((o) => o.key === key)
    if (!k) return null
    // the red square is where she stands, not the road behind it
    const [x, z] = WAITING.has(k.item) && k.s >= 0 ? this.point(k.s - 0.9) : [k.at.x, k.at.z]
    const p = new THREE.Vector3(x, WAITING.has(k.item) || UNDERFOOT.has(k.item) ? 0.05 : 0.9, z).project(this.camera)
    if (p.z > 1 || Math.abs(p.x) > 0.96 || Math.abs(p.y) > 0.9) return null
    return { x: ((p.x + 1) / 2) * this.host.clientWidth, y: ((1 - p.y) / 2) * this.host.clientHeight }
  }
  get atlas() {
    const { road, school: s, houses } = this.land
    return { path: this.path, road, school: s?.ring ?? null, houses: houses.filter((h) => h.some((p) => onLine(p, this.path).d < 60)), ours: houses.filter((_, i) => this.land.ours[i]), stops: this.stops.map((k) => ({ ...k, at: this.point(k.s) })), over: this.over.filter((o) => o.on).map((o) => ({ from: this.point(o.a), to: this.point(o.b), lit: o.on!.lit, s: (o.a + o.b) / 2 })) }
  }

  // ---- what the page asks for
  play(on = !this.playing) {
    if (!this.ready) return this.skip()
    this.leave()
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
    this.leave()
    this.visit = stop ? null : (this.stands.find((k) => k.key === key) ?? null)
    if (this.visit) this.playing = false
    if (!stop) return
    this.ended = false
    this.playing = false
    this.goal = this.before(stop.s)
    this.look = { yaw: 0, pitch: 0 }
    if (this.calm) return void (this.s = this.goal)
    // far away: the page turns, and she is a few steps before it
    if (Math.abs(this.goal - this.s) > 14) this.turnTo(Math.max(0, this.goal - 5))
  }
  private turning = 0
  private turnTo(s: number) {
    const page = this.three.domElement.style
    page.transition = 'opacity 0.2s'
    page.opacity = '0'
    clearTimeout(this.turning)
    this.turning = window.setTimeout(() => {
      this.s = s
      this.pace = 0
      for (const o of this.over) o.b < s ? this.begun.add(o) : this.begun.delete(o)
      this.facing = null
      this.cut = true
      page.opacity = '1'
    }, 210)
  }
  /** the picture starts afresh: nothing glides over from where it was */
  private cut = false
  /** she goes up to it, and it is hers to play with */
  approach(key: string, near = false) {
    const k = this.stands.find((o) => o.key === key)
    if (!k || !this.ready || this.planTo < 1) return
    this.playing = false
    // the red square is not looked at from the side: one stands on it
    const road = [...this.waiting].find(([, own]) => own === key)?.[0]
    if (road && !near) return this.leave(), this.begun.delete(road), void (this.goal = road.a)
    this.goal = null
    this.close = k
    k.kit.alone = true
    k.warm = this.clock + 1e6
    this.look = { yaw: 0, pitch: 0 }
    // hands wait for what is asked of them
    if (!this.muted) this.sound(true)
  }
  leave() {
    if (!this.close) return
    this.close.kit.alone = false
    this.close.warm = this.clock + 14
    this.close = null
    this.grip = null
    this.look = { yaw: 0, pitch: 0 }
  }
  step(by: number) {
    if (!this.ready) return
    if (this.close) return this.leave()
    this.visit = null
    this.playing = false
    this.ended = false
    let to = Math.min(this.length, Math.max(0, (this.goal ?? this.s) + by))
    // her own steps, too, stop at the kerb until it is her turn
    const o = by > 0 ? this.over.find((x) => !this.begun.has(x) && x.a >= this.s - 0.1 && x.a < to) : undefined
    if (o) this.s > o.a - 0.3 && this.may(o) ? (this.begun.add(o), (to = Math.max(to, o.b))) : (to = o.a)
    this.goal = to
  }
  /** a key is held: she walks for as long as it is, on or back, and comes to rest when it is let go */
  private lead1 = 0
  private leadFor = 0
  private swing = 0
  private swingV = 0
  stroll(way: -1 | 0 | 1) {
    if (!this.ready || way === this.lead1) return
    if (way) {
      this.leave()
      this.visit = null
      this.playing = false
      this.ended = false
      this.goal = null
      this.leadFor = 0
    } else {
      // nobody stops in the middle of the road; elsewhere it is a step more, and a tap is one good step
      const road = this.over.find((x) => this.s > x.a + 0.05 && this.s < x.b)
      const to = road ? (this.lead1 > 0 ? road.b + 0.3 : road.a - 0.4) : this.s + this.lead1 * (this.leadFor < 0.25 ? 1 : 0.4)
      const kerb = this.over.find((x) => !this.begun.has(x) && x.a >= this.s - 0.3 && x.a < to)
      this.goal = Math.min(this.length, Math.max(0, kerb ? kerb.a : to))
    }
    this.lead1 = way
  }
  /** and looks round for as long as one is held */
  sway(way: -1 | 0 | 1) {
    this.swing = way
  }
  turn(dx: number, dy: number) {
    this.look.yaw += dx
    this.look.pitch = Math.min(0.9, Math.max(-0.7, this.look.pitch + dy))
  }
  see(eyes: Eyes) {
    // she steps back or forward with the eyes, and stays at the installation she stands at
    const at = this.stops.find((k) => Math.abs(this.s - this.before(k.s)) < 0.6)
    this.leave()
    this.eyes = eyes
    if (at && eyes !== 'above' && eyes !== 'fold') this.goal = this.before(at.s)
    this.look = { yaw: 0, pitch: 0 }
  }
  /** one second a second, or three */
  fast(on: boolean) {
    this.rate = on ? 3 : 1
  }
  /** the installation under a finger, if there is one near enough to touch */
  private under(x: number, y: number) {
    const box = this.three.domElement.getBoundingClientRect()
    const ray = new THREE.Raycaster(undefined, undefined, 0.1, this.eyes === 'above' || this.eyes === 'fold' || this.ended ? 200 : 16)
    ray.setFromCamera(new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), this.camera)
    if (!this.ready || this.planTo < 1) return null
    let best: { stand: Stand; at: THREE.Vector3; d: number; what: THREE.Object3D; ray: THREE.Ray } | null = null
    for (const stand of this.close ? [this.close] : this.stands) {
      if (!stand.kit.group.visible) continue
      const meshes: THREE.Object3D[] = []
      stand.kit.group.traverseVisible((o) => o instanceof THREE.Mesh && meshes.push(o))
      const hit = ray.intersectObjects(meshes, false)[0]
      if (hit && (!best || hit.distance < best.d)) best = { stand, at: stand.kit.group.worldToLocal(hit.point.clone()), d: hit.distance, what: hit.object, ray: ray.ray }
    }
    return best
  }
  over3d(x: number, y: number) {
    return !!this.under(x, y)
  }
  /** a finger goes down: whether there is something under it to take hold of */
  grab(x: number, y: number) {
    const u = this.under(x, y)
    if (!u || this.eyes === 'above' || this.eyes === 'fold') return false
    const within = (o: THREE.Object3D | null, on: THREE.Object3D[]): boolean => !!o && (on.includes(o) || within(o.parent, on))
    const hold = u.stand.kit.holds.find((h) => within(u.what, h.on))
    if (!hold) return false
    if (this.close !== u.stand) this.approach(u.stand.key)
    const g = u.stand.kit.group
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(...((hold.plane === 'wall' ? [0, 0, 1] : [0, 1, 0]) as [number, number, number])).transformDirection(g.matrixWorld), g.localToWorld(u.at.clone()))
    this.grip = { stand: u.stand, hold, plane }
    this.touched = u.stand.key
    hold.start?.(u.at, u.what)
    return true
  }
  private held3(x: number, y: number) {
    const box = this.three.domElement.getBoundingClientRect()
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2), this.camera)
    const at = ray.ray.intersectPlane(this.grip!.plane, new THREE.Vector3())
    return at && this.grip!.stand.kit.group.worldToLocal(at)
  }
  private last3 = new THREE.Vector3()
  drag(x: number, y: number) {
    const at = this.grip && this.held3(x, y)
    if (at) this.grip!.hold.move?.(this.last3.copy(at))
  }
  drop(x: number, y: number) {
    const at = this.grip && this.held3(x, y)
    if (this.grip) this.grip.hold.end?.(at || this.last3)
    this.grip = null
  }
  /** a finger on the street: the installation it meets answers */
  tap(x: number, y: number) {
    const u = this.under(x, y)
    if (!u) return !!this.close?.kit.onAway.some((f) => f())
    if (!this.muted) this.sound(true)
    // the red square is a place to stand on: a tap there is a step on it, and at green the step over
    const road = [...this.waiting].find(([, key]) => key === u.stand.key)?.[0]
    if (road && this.held === road && !this.close) {
      if (this.signal(road)?.go) return this.cross(), true
      const l = this.lights.get(road)
      if (l && !l.go) l.t = Math.min(l.long - 0.6, l.t + 1.6)
    } else if (!road && this.close !== u.stand && this.eyes !== 'above' && this.eyes !== 'fold' && !this.ended) this.approach(u.stand.key)
    u.stand.kit.touch(u.at)
    if (this.close !== u.stand) u.stand.warm = this.clock + 14
    this.touched = u.stand.key
    // whoever plays is not hurried on
    if (this.rested > 0) this.rested = Math.max(this.rested, 6)
    return true
  }
  /** the street with the plan, or as it is today */
  today(on: boolean) {
    if (this.planTo === (on ? 0 : 1)) return
    this.planTo = on ? 0 : 1
    // the colour comes with the installations, from her outwards, and goes with them
    const { film } = this
    const here = this.visit ? ([this.visit.at.x, this.visit.at.z] as P2) : this.point(this.s)
    film.was.value = film.colour.value
    film.colour.value = on ? 0.45 : 1
    film.heart.value.set(here[0], 0, here[1])
    film.reach.value = this.calm ? 1e5 : 0
    if (this.calm) film.was.value = film.colour.value
    if (!on) this.answer(here, 1.1)
  }
  private muted = false
  get hushed() {
    return this.muted
  }
  sound(on: boolean) {
    this.muted = !on
    if (on) {
      this.audio ??= new AudioContext()
      void this.audio.resume()
      if (!this.noise) {
        const out = this.audio.createGain()
        // the recordings have their loudness; only what would crack is held down
        const held = this.audio.createDynamicsCompressor()
        held.threshold.value = -7
        held.knee.value = 6
        held.ratio.value = 12
        held.attack.value = 0.004
        held.release.value = 0.18
        out.connect(held).connect(this.audio.destination)
        this.noise = new Noise(this.audio, out)
      }
    } else void this.audio?.suspend()
  }
  skip() {
    if (!this.ready) this.arrive()
  }
  restart() {
    this.bell = 0
    this.leave()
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
    this.gone = true
    this.ahead.gone = true
    this.seed?.dispose()
    Kit.cast = null
    cancelAnimationFrame(this.frame)
    clearTimeout(this.turning)
    this.box?.disconnect()
    this.noise?.dispose()
    void this.audio?.close()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      if (o instanceof THREE.InstancedMesh) o.dispose()
      for (const x of m.material ? [m.material].flat() : []) (x as THREE.MeshLambertMaterial).map?.dispose(), x.dispose()
    })
    this.cast.dispose()
    this.film?.dispose()
    bend.foldB.value.set(0, 0, 0)
    bend.ring.value.w = 0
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
    this.sun.shadow.needsUpdate = true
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
    g.gain.setValueAtTime((drum ? 4 : 1) * loud * 3, a.currentTime)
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
    const l = this.lights.get(o)
    return l ? { go: l.go, part: 1 - Math.min(1, l.t / l.long) } : { go: false, part: 1 }
  }
  /** A light that the project proposes answers whoever stands on its square, playing or not: a few seconds of red, then
   *  green for longer than the crossing takes, then red again. */
  private shine(dt: number) {
    this.life.shut.clear()
    for (const o of this.waiting.keys()) {
      if (o.on?.lit) {
        // nobody watches a real light for a whole minute: while she stands there its time runs faster
        if (this.held === o && this.law.walk(o.on, this.clock).left > 4) this.law.hurry(o.on, dt * 3)
        // and the square holds the green for as long as she is on the road
        const w = this.law.walk(o.on, this.clock)
        if (this.plan > 0.5 && this.begun.has(o) && this.s >= o.a - 0.05 && this.s < o.b && w.go && w.left < 2.5) this.law.hurry(o.on, -dt)
        continue
      }
      const on = this.begun.has(o) && this.s >= o.a - 0.05 && this.s < o.b
      const here = Math.abs(this.s - o.a) < 0.6
      const over = (o.b - o.a) / STRIDE
      let l = this.lights.get(o)
      if (!l) this.lights.set(o, (l = { go: false, t: 0, long: AWAY, here: false }))
      // it works all day, for everybody. A child's weight on the square calls the green, or makes it longer
      if (here && !l.here && !this.begun.has(o)) l.go ? (l.t = Math.min(l.t, 0.5)) : (l.long = Math.min(l.long, Math.max(l.t, 0) + HOLD))
      l.here = here
      l.t += dt
      // the cars stop first, and then it is green: green means go
      const empty = () => !o.on || this.life.clear(this.point((o.a + o.b) / 2), (o.b - o.a) / 2)
      if (!l.go && l.t >= l.long && (l.t > l.long + 6 || empty())) {
        Object.assign(l, { go: true, t: 0, long: over + 7 })
        if (here) this.pluck(4, 0.06), this.pluck(7, 0.05)
      } else if (l.go && l.t >= l.long && !on) Object.assign(l, { go: false, t: 0, long: here ? HOLD + 2 : AWAY })
      else if (on) l.t = Math.min(l.t, l.long - 0.4)
      if (!o.on) continue
      if (this.plan < 0.5) {
        this.law.ours.delete(o.on.id)
        continue
      }
      // nobody else steps down on red, or when little of the green is left; and the cars have their own three lamps
      if (!(l.go && l.long - l.t > over)) this.life.shut.add(o.on.id)
      const cars = l.go || l.t > l.long - 2.6 ? 'stop' : l.t > l.long - 4.6 ? 'amber' : 'go'
      this.law.ours.set(o.on.id, cars)
      this.forCars.get(o)?.show(cars)
    }
  }
  private may(o: Over) {
    if (o.on?.lit) return this.law.walk(o.on, this.clock).go
    const clear = () => this.life.clear(this.point((o.a + o.b) / 2), (o.b - o.a) / 2)
    const l = this.lights.get(o)
    if (this.waiting.has(o) && this.plan > 0.5) return !!l?.go && l.t > 0.35 && (clear() || l.t > 2.5)
    return this.kerbed > 2.2 && (clear() || this.kerbed > 9)
  }
  /** it is green, and she goes over */
  cross() {
    const o = this.held
    if (!o || !this.may(o)) return
    this.leave()
    this.begun.add(o)
    this.goal = Math.min(this.length, o.b + 0.3)
  }
  /** the ones behind stay met, the ones ahead are new again */
  private meet() {
    for (const k of this.stops) this.before(k.s) <= this.s + 0.3 ? this.passed.add(k.key) : this.passed.delete(k.key)
    for (const x of this.over) if (x.b < this.s) this.begun.add(x)
    else if (x.a > this.s + 0.3) this.begun.delete(x)
  }
  private advance(dt: number) {
    // at the kerb, and on the road
    const o = this.over.find((x) => !this.begun.has(x) && Math.abs(x.a - this.s) < 0.3) ?? null
    this.kerbed = o && o === this.held ? this.kerbed + dt : 0
    this.held = o
    if (o?.on && !o.on.lit && !this.signal(o)) this.life.claim(o.on.id)
    this.shine(dt)
    const on = this.over.find((x) => this.s >= x.a - 0.05 && this.s < x.b && this.begun.has(x))
    if (on?.on) this.life.claim(on.on.id)
    const next = this.stops.find((k) => !this.passed.has(k.key) && this.before(k.s) >= this.s - 0.2)
    if (this.lead1) {
      const way = this.lead1
      this.leadFor += dt
      if (way > 0 && o) {
        // the key stays down at the kerb: she sets out as soon as she may
        if (!this.may(o)) return void (this.pace = 0)
        this.begun.add(o)
      }
      const road = way > 0 ? this.over.find((x) => !this.begun.has(x) && x.a > this.s) : undefined
      const want = Math.min(on ? STRIDE * 1.15 : 3, (road ? road.a - this.s : Infinity) * 2.4 + 0.16)
      this.pace += (want - this.pace) * settle(want < this.pace ? 10 : 6, dt)
      this.s = Math.min(road ? road.a : this.length, Math.max(0, this.s + way * this.pace * dt))
      return this.meet()
    }
    if (this.goal !== null) {
      // she walks there, faster when it is far, and comes to rest
      const d = this.goal - this.s
      const want = Math.min(on ? STRIDE * 1.15 : 4.2, Math.abs(d) * 2.4 + 0.12)
      this.pace += (want - this.pace) * settle(want < this.pace ? 9 : 4, dt)
      this.s += Math.sign(d) * Math.min(Math.abs(d), this.pace * dt)
      if (Math.abs(this.goal - this.s) < 0.02) (this.goal = null), (this.pace = 0)
      return this.meet()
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
      if (this.plan > 0.5) this.answer(((k) => (k ? [k.at.x, k.at.z] : this.point(this.s)) as P2)(this.stands.find((k) => k.key === next.key)))
      this.rested = [...this.waiting.keys()].some((o) => o.a === next.s) ? 0.2 : this.stops.length > 5 ? REST * 0.6 : REST
      return
    }
    if (o) {
      if (!this.may(o)) return void (this.pace = 0)
      this.begun.add(o)
    }
    const road = this.over.find((x) => !this.begun.has(x) && x.a > this.s)
    const kerb = road ? road.a - this.s : Infinity
    const want = Math.min(on ? STRIDE : PACE, room * 1.3 + 0.16, kerb * 1.3 + 0.16)
    this.pace += (want - this.pace) * settle(want < this.pace ? 10 : 2.6, dt)
    this.s = Math.min(this.length, this.s + this.pace * dt, next && room > 0 ? this.before(next.s) : Infinity, road ? road.a : Infinity)
    if (this.s >= this.length - 0.05 && (!next || this.passed.has(next.key))) {
      this.playing = false
      this.ended = true
    }
  }

  private beats: number[] = []
  private each = 1
  private skipped = 0
  private gap1 = 16.7
  private beat = 0
  /** a screen of 120 or 144 pictures a second asks for twice the work and shows hardly more: there every second or third one is drawn */
  private due(now: number) {
    const gap = now - this.beat
    this.beat = now
    if (gap > 2 && gap < 40) this.beats.push(gap)
    if (this.beats.length >= 40) {
      // a machine that is late misses some: the short gaps tell what the screen can do
      this.gap1 = this.beats.sort((a, b) => a - b)[6]
      const rate = 1000 / this.gap1
      const n = Math.max(1, Math.ceil(rate / 66))
      this.each = n > 1 && rate / n < 45 ? n - 1 : n
      this.beats = []
    }
    // what came late anyway is drawn at once
    if (++this.skipped < this.each && now - this.last < 15.5) return false
    this.skipped = 0
    return true
  }
  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    if (!this.due(now)) return
    // frames are shown evenly though they are not made evenly: time is dealt out in even steps, and what is owed is paid back slowly
    const took = (now - this.last) / 1000
    const real = Math.min(0.05, Math.max(0, took))
    this.last = now
    this.even += (real - this.even) * 0.12
    this.owed += real - this.even
    const repaid = this.owed * 0.08
    this.owed -= repaid
    const dt = Math.max(0, this.even + repaid)
    const sim = dt * (this.ready ? this.rate : 1)
    this.clock += sim
    const was = this.s
    if (!this.ready) {
      this.intro = Math.min(1, this.intro + dt / 9)
      rise.value = Math.min(1, Math.max(0, (this.intro - 0.02) / 0.3))
      if (this.ready) {
        this.arrive()
        this.playing = !this.home
      }
    } else this.advance(sim)
    this.swingV += (this.swing * 1.5 - this.swingV) * settle(9, dt)
    if (Math.abs(this.swingV) > 0.002) this.look.yaw += this.swingV * dt
    const moved = Math.abs(this.s - was)
    this.walked += moved
    this.sun.shadow.intensity += ((rise.value >= 1 ? 0.95 : 0) - this.sun.shadow.intensity) * settle(2.5, dt)
    if (rise.value >= 1 && this.sun.shadow.intensity < 0.02) this.sun.shadow.needsUpdate = true

    if (this.door) this.ajar += ((this.s < 3.6 ? 1 : 0) - this.ajar) * settle(3, dt), this.door.open(this.ajar)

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
    const hop = moved && !this.calm && this.plan > 0.5 ? [...this.waiting.keys()].find((o) => !this.begun.has(o) && this.s > o.a - 2.02 && this.s < o.a - 0.1) : undefined
    const high = hop ? Math.abs(Math.sin(((this.s - hop.a + 0.1) / 0.64) * Math.PI)) : 0
    this.hopped += (high * 0.17 - this.hopped) * settle(18, dt)
    this.girl.group.position.y += this.hopped
    // in the air her legs are drawn up, on the ground she walks on
    if (hop && high > 0.35) this.girl.pose('hop', this.clock)
    else this.girl.stride(this.walked * 2.4, moved > dt * 0.12 ? 0.65 : 0)
    if (this.playing && this.held && !this.signal(this.held)) this.girl.look(this.looks)

    breeze.value = this.calm ? 0 : this.clock
    if (this.gate && !this.bell && this.s > this.gateS + 1) {
      this.bell = this.clock1 + 1.7
      if (this.audio?.state === 'running' && !this.muted) ringBell(this.audio, 0.05, 1.7)
    }
    this.flutter(breeze.value, here, !this.calm && this.clock1 < this.bell)
    this.move(sim, seat)
    if (this.noise && !this.muted) {
      const d = (p: P2) => far(p, here)
      const cars = this.life.passing
      const o = this.over.find((x) => this.s > x.a - 12 && this.s < x.b + 3)
      const light = o && this.signal(o)
      this.noise.tick({ dt, her: here, heading, step: moved, hour: this.hour, cars: cars.filter((c) => !c.bus), bus: cars.filter((c) => c.bus).sort((a, b) => d(a.at) - d(b.at))[0] ?? null, signal: light ? (light.go ? 'green' : 'red') : null, horn: this.life.horn, words: this.life.words, wide: nearestStreet(here, this.land.streets)?.street.half ?? 3, schoolDistance: Math.max(0, this.length - this.s), siteDistance: this.sites.length ? Math.min(...this.sites.flat().map(d)) : null, ...this.around(here) })
    }
    this.life.hour = this.hour
    this.life.tick(sim, this.clock, seat, this.camera, rise.value >= 1, this.calm)

    // the installations open like a page as she comes, and fold when the street is shown as it is today
    this.plan += (this.planTo - this.plan) * settle(5, dt)
    if (this.blooms?.tick(dt, this.s, this.plan, this.camera.position)) this.pluck(5, 0.05), this.pluck(9, 0.035)
    let changed = false
    for (const k of this.stands) {
      const d = Math.hypot(k.at.x - seat[0], k.at.z - seat[1])
      const open = this.ready && (this.eyes === 'above' || this.eyes === 'fold' || d < 30 || this.ended || k.open > 0.5) && k.known ? 1 : 0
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
        k.kit.run(this.clock, k === this.close ? 1 : this.calm && k.warm < this.clock ? 0 : Math.max(k.warm > this.clock ? 1 : 0, Math.min(1, (16 - d) / 9)))
        if (this.calm) k.met = 0
        // what answers whoever walks by, answers her
        if (d < 9 && moved && !this.close) {
          const p = k.kit.group.worldToLocal(new THREE.Vector3(here[0], 0, here[1]))
          if (Math.abs(p.z) < 3.4 || WAITING.has(k.item)) for (const f of k.kit.onPass) f(p.x, p.z)
        }
      }
    }
    if (changed || Math.abs(this.planTo - this.plan) > 0.01) this.sun.shadow.needsUpdate = true

    for (const { stand, m } of this.hints) {
      const d = Math.hypot(stand.at.x - seat[0], stand.at.z - seat[1])
      m.visible = this.ready && stand.key !== this.touched && this.close === stand && d < 7.5 && this.planTo === 1 && this.eyes !== 'above' && this.eyes !== 'fold' && !this.ended
      if (!m.visible) continue
      const p = this.calm ? 0.4 : (this.clock * 0.8 + m.id * 0.37) % 1
      m.scale.setScalar(0.6 + p * 0.9)
      m.material.opacity = 1 - p
    }
    this.stir(dt, here)
    this.shineNear(seat)
    for (const { m, at } of this.pins) {
      m.visible = this.folded > 0.3
      if (!m.visible) continue
      foldedAt(m.position.set(at.x, 3, at.z))
      m.material.color.setScalar(1 - 0.55 * air.night)
      m.scale.setScalar(0.062 * Math.min(1, (this.folded - 0.3) * 2.5))
    }
    this.film.air = this.ready ? 1 - this.folded * 0.75 : 0.35
    this.film.sky.tell.value = Math.max(0, 1 - this.folded * 8) * (rise.value >= 1 ? 1 : 0)
    this.ribbon.material.depthTest = this.folded < 0.3
    this.ribbon.visible = !this.close
    this.ribbon.renderOrder = this.folded < 0.3 ? 0 : 50
    this.ribbon.material.uniforms.broad.value = this.folded * 7
    if (this.clock1 > this.taught) (this.taught = this.clock1 + 1.5), teach(this.scene)
    this.shoot(dt, here, heading)
    this.ribbon.material.uniforms.s.value = this.s
    this.ribbon.material.uniforms.t.value = this.calm ? 0 : this.clock
    this.sky.tick(breeze.value, this.camera.position)
    Kit.eye = this.eyes === 'along' && !this.close ? this.camera.position : null
    this.cast.seen(this.camera.position, this.small)
    this.film.tilt.value += ((this.eyes === 'above' || !this.ready ? 0.8 : 0) - this.film.tilt.value) * settle(2, dt)
    if (this.film.tilt.value < 0.01) this.film.tilt.value = 0
    this.camera.updateMatrixWorld()
    if (this.cells.tick(this.ended ? [this.heart.x, this.heart.z] : seat, this.camera, this.folded > 0.002 || !!this.wave)) this.stale = true
    // the shadows follow what came, but not at every step
    if (this.stale && this.clock1 - this.shaded > (this.ready ? 2.5 : 0.5)) (this.stale = false), (this.shaded = this.clock1), (this.sun.shadow.needsUpdate = true)
    // the wide sheet is drawn when something came or went, without whoever moves; the sharp one in every other picture, with them
    const wide = this.sun.shadow.needsUpdate
    const near = !wide && this.power < 2 && !!this.sharp?.follow(this.camera, this.power > 0)
    this.life.casts(near)
    this.cast.casts(near)
    if (wide || near) this.cells.whole(this.eyes === 'above' || this.folded > 0.002 || !this.ready ? undefined : seat)
    this.three.shadowMap.needsUpdate ||= wide || near
    this.film.take(this.scene, this.camera, this.eyeAt.distanceTo(this.aimAt))
    this.ease1(took)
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
  /** from which side the door is seen best: how far round from her back */
  private sideOfDoor() {
    const q = this.point(0)
    const bad = (a: number) => {
      // the whole swing, from before the door to behind her back
      const swing = [0, 1.5, 3, 4.5, 6, 7.5].map((s) => {
        const [k, p, n] = [ease(1 - s / 9), this.point(s), this.point(s + 1.2)]
        const [turn, r] = [Math.atan2(n[0] - p[0], n[1] - p[1]) + Math.PI + a * k, 3.1 + 2 * k]
        return { p, eye: [p[0] + Math.sin(turn) * r, p[1] + Math.cos(turn) * r] as P2 }
      })
      return this.solid.filter((o) => onLine(o, [swing[0].eye, q]).d < 0.9).length * 2 + swing.filter(({ p, eye }) => [0.55, 1, 1.15].some((k) => this.land.blocks.at([p[0] + (eye[0] - p[0]) * k, p[1] + (eye[1] - p[1]) * k], 0.5) >= 0)).length * 3 + Math.abs(Math.abs(a) - 2.5)
    }
    // the open door hides her from its own side, unless one stands almost before it
    return [2.5, 2.1, 2.9, -2.9].reduce((b, a) => (bad(a) < bad(b) ? a : b))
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
    if (this.close) {
      const { group, view } = this.close.kit
      const a = this.look.yaw * 0.55 + (this.sideOf.get(this.close.key) ?? this.clear3(this.close))
      const back = this.camera.aspect < 0.75 ? 1.42 : 1
      aim.set(...view.aim)
      eye.set(...view.eye).sub(aim).multiplyScalar(back)
      eye.applyAxisAngle(UP3, a)
      eye.y = Math.max(0.35 - aim.y, eye.y - this.look.pitch * 1.6)
      eye.add(aim)
      // on a narrow screen the page lies under the picture: it moves up to be seen whole
      if (this.camera.aspect < 0.75) (aim.y -= 0.42), (eye.y -= 0.1)
      group.localToWorld(eye)
      group.localToWorld(aim)
    } else if (this.eyes === 'above' || (this.ended && !this.visit && this.goal === null)) {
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
    } else if (this.eyes === 'fold') {
      // over the roofs behind her: the way ahead stands up like a wall, with the school at its top
      const a = (this.foldTurn ?? heading) + this.look.yaw
      const tall = this.camera.aspect < 0.75 ? 1.75 : 1
      const out = 46 * tall
      eye.add(new THREE.Vector3(-Math.sin(a) * out, 34 * tall * (1 + this.look.pitch * 0.5), -Math.cos(a) * out))
      aim.set(here[0] + Math.sin(a) * 50, 21, here[1] + Math.cos(a) * 50)
    } else if (this.eyes === 'along') {
      // a few steps behind her, on the way she has just walked: nothing can stand there
      const w = near && this.plan > 0.3 ? ease(Math.max(0, 1 - Math.abs(near.s - this.s - this.gap) / 4.5)) : 0
      const tall = this.camera.aspect < 0.75 ? 1.25 : 1
      let far1 = (3.1 + w * 0.9) * tall
      const b = this.point(Math.max(0, this.s - far1))
      const f = this.point(this.s + 6)
      let away = Math.atan2(b[0] - here[0], b[1] - here[1])
      if (far(b, here) < 1.2) away = heading + Math.PI
      // at an installation, from the other side of it, so that she and it are both in the picture
      if (near && w) {
        away += this.aside(near, here, heading, away, far1) * w
      }
      // out of the door she comes towards us; then we are behind her
      const out = this.home && this.s < 9 ? ease(1 - this.s / 9) : 0
      if (out) (away += (this.porchSide ||= this.sideOfDoor()) * out), (far1 += out * (this.camera.aspect < 0.75 ? 2.6 : 2))
      away += this.look.yaw
      eye.set(here[0] + Math.sin(away) * far1, 1.72 + w * 0.12 + Math.max(-1.2, Math.min(2.5, -this.look.pitch * 2.6)), here[1] + Math.cos(away) * far1)
      const c: P2 = this.look.yaw ? [here[0] - Math.sin(away) * 6, here[1] - Math.cos(away) * 6] : f
      aim.set(here[0], 1.0, here[1]).add(new THREE.Vector3(c[0] - here[0], 0.1, c[1] - here[1]).setLength(1.7))
      if (out && !this.look.yaw) aim.lerp(new THREE.Vector3(here[0], this.camera.aspect < 0.75 ? 0.15 : 1.45, here[1]), out)
      if (near && w) aim.lerp(new THREE.Vector3(near.at.x, 0.95, near.at.z).lerp(new THREE.Vector3(here[0], 0.95, here[1]), 0.35), w * (this.look.yaw ? 0.4 : 0.9))
      // a wall behind her: it comes closer, and does not go in
      const wall = (r: number) => this.land.blocks.at([here[0] + Math.sin(away) * r, here[1] + Math.cos(away) * r], 0.35) >= 0
      if (!out) for (let r = 0.6; r <= far1; r += 0.25) if (wall(r)) {
        const near1 = Math.max(1.4, r - 0.3)
        eye.set(here[0] + Math.sin(away) * near1, eye.y + (far1 - near1) * 0.3, here[1] + Math.cos(away) * near1)
        break
      }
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
      const behind = this.home && this.eyes === 'along' ? eye : (this.perch ??= this.free(here, heading))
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
      // It goes with her as if tied to her, and whatever sets it apart from its place melts away: nothing snaps, nothing lags.
      const slow = this.eyes === 'above' || this.eyes === 'fold' || this.ended
      const along = (at: THREE.Vector3, to: THREE.Vector3, was: THREE.Vector3, speed: THREE.Vector3, rate: number) => {
        const by = to.distanceTo(was) < Math.max(0.12, dt * 7) ? v3a.subVectors(to, was) : v3a.set(0, 0, 0)
        at.add(by)
        // a spring with no swing in it
        const h = Math.min(dt, 0.05)
        const off = v3b.subVectors(at, to)
        const push = v3c.copy(speed).addScaledVector(off, rate).multiplyScalar(h)
        const fade = Math.exp(-rate * h)
        speed.addScaledVector(push, -rate).multiplyScalar(fade)
        at.copy(to).add(off.add(push).multiplyScalar(fade))
        was.copy(to)
      }
      if (this.calm || this.cut) {
        for (const [at, to] of [[this.eyeAt, eye], [this.eyeWas, eye], [this.aimAt, aim], [this.aimWas, aim]]) at.copy(to)
        this.eyeV.set(0, 0, 0)
        this.aimV.set(0, 0, 0)
        this.cut = false
      } else {
        const rate = this.close ? 4.2 : slow ? 3 : 5.5
        along(this.eyeAt, eye, this.eyeWas, this.eyeV, this.look.yaw || this.look.pitch ? 11 : rate)
        along(this.aimAt, aim, this.aimWas, this.aimV, this.look.yaw || this.look.pitch ? 13 : rate)
      }
    }
    this.camera.position.copy(this.eyeAt)
    // whoever walks behind her holds the picture in the hand: it sinks a little with every step and never stands quite still
    const held = this.eyes === 'along' && this.ready && !this.calm && !this.close ? this.plan : 0
    if (held > 0) {
      const [t, step] = [this.clock1, this.walked * 2.3]
      const go = Math.min(1, this.pace / 1.2)
      this.camera.position.y += held * (Math.sin(step * 2) * 0.011 * go + Math.sin(t * 0.83) * 0.006)
      this.camera.position.x += held * (Math.sin(step) * 0.009 * go + Math.sin(t * 0.61 + 1.3) * 0.007)
    }
    this.camera.lookAt(this.aimAt)
    if (held > 0) this.camera.rotateZ(held * (Math.sin(this.walked * 2.3 + 0.6) * 0.0016 * Math.min(1, this.pace / 1.2) + Math.sin(this.clock1 * 0.47) * 0.0016))
    // beside an open page the picture moves over, so that the page never lies on the thing it tells about
    const [w1, h1] = [this.host.clientWidth, this.host.clientHeight]
    const told = this.ready && this.plan > 0.5 && !this.ended && this.eyes !== 'fold' && (!!this.close || !!this.visit || (this.s > 1 && this.stops.some((k) => Math.abs(this.s - this.before(k.s)) < 3.2)))
    // on a phone the page lies below: there the picture moves up
    const small1 = w1 <= 760
    const door = small1 && this.ready && !!this.home && this.s < 1 && !this.playing && this.eyes === 'along'
    this.leanBy += ((told || door ? (small1 ? h1 * (door ? 0.27 : 0.17) : 185) : 0) - this.leanBy) * (this.calm ? 1 : settle(3, dt))
    if (this.leanBy > 0.5) this.camera.setViewOffset(w1, h1, small1 ? 0 : this.leanBy, small1 ? this.leanBy : 0, w1, h1)
    else if (this.camera.view?.enabled) this.camera.clearViewOffset()
    const height = this.camera.position.y
    this.girl.group.visible = !this.close && this.eyeAt.distanceTo(new THREE.Vector3(here[0], EYE.child, here[1])) > 1.3
    this.fog.near = 80 + height * 1.4
    this.fog.near += this.folded * 160
    this.fog.far = 330 + height * 2.1 + this.folded * 500
    const closest = Math.max(0.08, height * 0.04)
    if (Math.abs(closest - this.camera.near) > closest * 0.1) {
      this.camera.near = closest
      this.camera.updateProjectionMatrix()
    }
    const wide = Math.min(1, Math.max(0, (height - 12) / 60))
    this.ribbon.scale.y = 1
    this.ribbon.material.uniforms.wide.value = wide
  }

  private clear3(k: Stand) {
    const { group, view } = k.kit
    const [e, m] = [new THREE.Vector3(...view.eye), new THREE.Vector3(...view.aim)]
    const bad = (a: number) => {
      const at = group.localToWorld(e.clone().sub(m).applyAxisAngle(UP3, a).add(m))
      const to = group.localToWorld(m.clone())
      const line: P2[] = [[at.x, at.z], [to.x, to.z]]
      return this.solid.filter((o) => onLine(o, line).d < 0.4 && far(o, line[1]) > 1.2).length * 2 + (this.land.blocks.busy(line[0]) ? 9 : 0) + (this.fence.some((o) => onLine(o, line).d < 0.4) ? 4 : 0) + Math.abs(a)
    }
    const best = [0.18, 0, -0.18, 0.4, -0.4, 0.65, -0.65, 0.9, -0.9].reduce((b, a) => (bad(a) < bad(b) ? a : b))
    this.sideOf.set(k.key, best)
    return best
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
    const near = { close: this.close?.key ?? null, word: this.close?.kit.word ?? null, cross: !this.playing && this.goal === null && !!this.held && this.may(this.held) }
    if (this.visit) return this.send({ ...near, kerb: null, touched: this.touched, ready: true, s: Math.round(this.s), playing: false, stop: this.visit.key, ended: false })
    this.send({ ...near, kerb: this.kerb(), touched: this.touched, ready: this.ready, s: Math.round(this.s), playing: this.playing, stop: this.ready ? (this.close?.key ?? at?.key ?? null) : null, ended: this.ended })
  }
  /** what the kerb says to whoever stands at it */
  private kerb(): Kerb | null {
    if (!this.ready || this.visit || this.ended || this.close) return null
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
