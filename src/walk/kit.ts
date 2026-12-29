// Paper and ink in three dimensions: flat colours, thin ink on every edge, the same palette as the drawings of the catalog.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { C } from './colours'
import { matter, tileOf, type Matter } from './matter'
import { Person, type Cast, type Pose } from './people'
import { prop, type PropName } from './props'

export { C } from './colours'
const paints = new Map<string, THREE.MeshLambertMaterial>()
export function paint(colour: string, see = 1) {
  const key = colour + see
  let m = paints.get(key)
  if (!m) paints.set(key, (m = new THREE.MeshLambertMaterial({ color: colour, emissive: colour, emissiveIntensity: colour === C.white || colour === C.stone ? 0.1 : 0.26, transparent: see < 1, opacity: see, depthWrite: see === 1, side: see < 1 ? THREE.DoubleSide : THREE.FrontSide })))
  return m
}
const inkLine = new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: 0.35 })

export type Tick = (t: number, near: number) => void
export type Look = { see?: number; ink?: boolean; own?: boolean; of?: Matter; round?: number }
type Spot = [number, number, number]
/** something a finger can take hold of. `wall`: it slides on the upright face it was taken on; `floor`: on its own level */
export type Hold = { on: THREE.Object3D[]; plane: 'wall' | 'floor'; start?: (at: THREE.Vector3, what: THREE.Object3D) => void; move?: (at: THREE.Vector3) => void; end?: (at: THREE.Vector3) => void }
export type Key = { t: number; x: number; z: number; y?: number; turn?: number; do?: Pose; hit?: Spot }

/** the scan goes round a pipe without a seam, in metres as well */
export function around(g: THREE.BufferGeometry, r: number, h: number, of: Matter = 'enamel') {
  if (Kit.simple) return g
  const uv = g.getAttribute('uv')
  const [u, v] = [Math.max(1, Math.round((Math.PI * 2 * r) / tileOf(of))), h / tileOf(of)]
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v)
  g.userData.metres = true
  return g
}
/** the scan lies in metres on every side of a box, whatever its size */
export function inMetres(g: THREE.BufferGeometry, tile: number) {
  g.userData.metres = true
  const [p, n, uv] = [g.getAttribute('position'), g.getAttribute('normal'), g.getAttribute('uv')]
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))]
    if (y >= x && y >= z) uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile)
    else if (x >= z) uv.setXY(i, p.getZ(i) / tile, p.getY(i) / tile)
    else uv.setXY(i, p.getX(i) / tile, p.getY(i) / tile)
  }
  return g
}

/** what an installation is built from. Its long side runs along x, and it faces the child, at +z. */
export class Kit {
  /** things set down by the hundred are cut simply: sharp corners, fewer sides */
  static simple = false
  /** the real people of the walk that is being built; without it the drawn figures stay */
  static cast: Cast | null = null
  /** another child shows every installation */
  /** where the picture is taken from: nobody stands right before it */
  static eye: THREE.Vector3 | null = null
  static readonly spot = new THREE.Vector3()
  static turn = 0
  group = new THREE.Group()
  ticks: Tick[] = []
  /** what happens when a hand, a foot or a finger on the screen meets it: where, in its own metres */
  onTouch: ((at: THREE.Vector3) => void)[] = []
  /** a finger went down beside it; true if something was let go by that */
  onAway: (() => boolean)[] = []
  /** what happens when somebody just walks by: where along it */
  onPass: ((x: number, z: number) => void)[] = []
  /** where to touch it, shown until somebody does */
  hot: Spot[] = []
  /** the light of the crossing it stands at, if there is one */
  light: { go: boolean; part: number } | null = null
  /** the one that stands at a road is told how far from the kerb there is room for it, and on which side the post is */
  fit: ((back: number, side: number, bend: number, clear?: (x: number, z: number) => number) => void) | null = null
  sound: (n: number, kind?: 'bell' | 'drum') => void = () => {}
  holds: Hold[] = []
  /** from where one plays with it, and what one looks at then, in its own metres */
  view: { eye: Spot; aim: Spot } = { eye: [0, 1.4, 2.7], aim: [0, 1, -0.5] }
  /** a few words it has to say now: a count, an answer. Written beside it on the screen */
  word: string | null = null
  /** the finger is here: whoever was showing how it works steps aside */
  alone = false
  private actors: THREE.Object3D[] = []
  /** a real thing, scanned: it appears when it has loaded. `size` is a scale, `ready` runs once it is there */
  prop(name: PropName, x: number, y: number, z: number, o: { turn?: number; size?: number; ready?: (g: THREE.Group) => void } = {}) {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.rotation.y = o.turn ?? 0
    g.scale.setScalar(o.size ?? 1)
    void prop(name).then((m) => (g.add(m), o.ready?.(g)), () => {})
    return this.add(g)
  }
  hold(on: THREE.Object3D | THREE.Object3D[], o: Omit<Hold, 'on'>) {
    this.holds.push({ on: [on].flat(), ...o })
  }
  private heats: { of: Float32Array; seconds: number }[] = []
  private last = 0
  private film = 0
  private step = 0
  /** things that belong to the show: they are told its seconds */
  onFilm: ((t: number) => void)[] = []
  touch(at: THREE.Vector3) {
    for (const f of this.onTouch) f(at)
  }
  /** `n` places that warm up at once when they are touched and cool down in `seconds` */
  heat(n: number, seconds: number) {
    const of = new Float32Array(n)
    this.heats.push({ of, seconds })
    return of
  }
  run(t: number, near: number) {
    const dt = Math.min(0.2, Math.max(0, t - this.last))
    this.last = t
    // whoever shows how it works begins again for whoever comes
    this.film = near > 0.1 && !this.alone ? this.film + dt : 0
    this.step = dt
    for (const a of this.actors) a.visible = !this.alone && !(Kit.eye && a.getWorldPosition(Kit.spot).setY(Kit.eye.y).distanceTo(Kit.eye) < 2.4)
    for (const h of this.heats) for (let i = 0; i < h.of.length; i++) h.of[i] = Math.max(0, h.of[i] - dt / h.seconds)
    for (const f of this.onFilm) f(this.film)
    for (const f of this.ticks) f(t, near)
  }
  /** Somebody who uses it, over and over: at each second a place, and there something to do. `hit` is what the hand meets. */
  play(loop: number, keys: Key[], o: { colour?: string; tall?: number; bag?: boolean; kind?: number } = {}) {
    const f = walks(figure(o.colour ?? C.child, o.tall ?? 1.22, o.bag ?? true, o.kind ?? Kit.turn++))
    this.add(f.group)
    this.actors.push(f.group)
    let was = 0
    const spot = new THREE.Vector3(NaN, 0, 0)
    const to = new THREE.Vector3()
    this.ticks.push((_, near) => {
      if (this.alone) return void ((was = 0), spot.setX(NaN))
      const now = this.film % loop
      let i = 0
      while (i < keys.length - 1 && keys[i + 1].t <= now) i++
      const a = keys[i]
      const b = keys[i + 1] ?? { ...keys[0], t: loop }
      const k = Math.min(1, Math.max(0, (now - a.t) / Math.max(0.01, b.t - a.t)))
      const [dx, dz] = [b.x - a.x, b.z - a.z]
      const way = Math.hypot(dx, dz)
      const hop = a.do === 'hop' && way > 0.05
      const y = (a.y ?? 0) + ((b.y ?? 0) - (a.y ?? 0)) * k + (hop ? Math.sin(k * Math.PI) * 0.26 : 0)
      // nobody starts, stops or turns a corner in an instant
      to.set(a.x + dx * k, 0.04 + y, a.z + dz * k)
      if (Number.isNaN(spot.x) || near <= 0.1 || spot.distanceTo(to) > 2.5) spot.copy(to)
      spot.lerp(to, 1 - Math.exp(-9 * this.step))
      f.group.position.set(spot.x, hop ? to.y : spot.y, spot.z)
      const turn = way > 0.05 ? Math.atan2(dx, dz) : (a.turn ?? Math.PI)
      f.group.rotation.y += Math.atan2(Math.sin(turn - f.group.rotation.y), Math.cos(turn - f.group.rotation.y)) * (near > 0.1 ? 1 - Math.exp(-8 * this.step) : 1)
      // the hand goes to the very place it is about to meet
      const meet = near > 0.1 ? keys.find((h) => h.hit && h.hit[1] > 0.45 && h.do !== 'hop' && now > h.t - 0.45 && now < h.t + 0.4) : undefined
      f.toward(meet ? f.group.worldToLocal(this.group.localToWorld(new THREE.Vector3(...meet.hit!))) : null)
      f.pose(way > 0.05 ? (hop ? 'hop' : 'walk') : (a.do ?? 'idle'), way > 0.05 && !hop ? k * way * 5 : this.film)
      if (near > 0.1) for (const h of keys) if (h.hit && (was <= now ? h.t > was && h.t <= now : h.t > was || h.t <= now)) this.touch(new THREE.Vector3(...h.hit))
      was = now
    })
    return f
  }
  /** What the street already has where it stands: a wall that it hangs on, paving round it. In a photograph (src/instreet) the real one
   *  is there instead. `wall`: what is behind it stays hidden, and what is let into it is seen through its holes; `gone`: not drawn */
  setting(as: 'wall' | 'gone', f: () => void) {
    const n = this.group.children.length
    f()
    for (const o of this.group.children.slice(n)) o.userData.setting = as
  }
  /** The piece of street furniture that the installation is fixed to: a bollard, a lamp post, a fence. Where the street has one of its own
   *  (src/instreet), only what is added is drawn, on the real one */
  host(f: () => void, in_: THREE.Object3D = this.group) {
    const n = in_.children.length
    f()
    for (const o of in_.children.slice(n)) o.userData.host = true
  }
  add<T extends THREE.Object3D>(o: T) {
    this.group.add(o)
    return o
  }
  solid(g: THREE.BufferGeometry, colour: string, at: Spot, { see = 1, ink = true, own = false, of }: Look = {}, lines?: THREE.BufferGeometry) {
    // the small things of the street stay paper and ink; an installation is made of something
    if (!Kit.simple) (of ??= see < 1 ? 'glass' : 'enamel'), (ink = false)
    const m0 = of ? matter(of, colour, see) : paint(colour, see)
    if (of && g.getAttribute('uv') && !g.userData.metres) inMetres(g, tileOf(of))
    const m = new THREE.Mesh(g, own ? m0.clone() : m0)
    m.position.set(...at)
    m.castShadow = see === 1
    m.receiveShadow = true
    if (ink) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(lines ?? g, 28), inkLine))
    return this.add(m)
  }
  /** a box standing on y, its corners softened as a hand would leave them */
  box(w: number, h: number, d: number, colour: string, x: number, y: number, z: number, o: Look = {}) {
    const plain = new THREE.BoxGeometry(w, h, d)
    const r = Math.min(o.round ?? 0.022, Math.min(w, h, d) * 0.45)
    const g = r > (Kit.simple ? 0.045 : 0.006) ? new RoundedBoxGeometry(w, h, d, Kit.simple ? 1 : r > 0.05 ? 4 : 2, r) : plain
    if (o.of) inMetres(g, tileOf(o.of))
    // a big curve has no sharp edge to draw
    return this.solid(g, colour, [x, y + h / 2, z], { ...o, ink: (o.ink ?? true) && r < 0.05 }, plain)
  }
  tube(r: number, h: number, colour: string, x: number, y: number, z: number, o: Look & { top?: number; sides?: number } = {}) {
    return this.solid(around(new THREE.CylinderGeometry(o.top ?? r, r, h, Kit.simple ? Math.min(o.sides ?? 12, 12) : (o.sides ?? 36)), r, h, o.of), colour, [x, y + h / 2, z], o)
  }
  /** a rod between two points */
  rod(r: number, a: Spot, b: Spot, colour: string, o: Look = {}) {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const m = this.solid(around(new THREE.CylinderGeometry(r, r, p.distanceTo(q), Kit.simple ? 5 : 16), r, p.distanceTo(q), o.of), colour, [0, 0, 0], { ink: false, ...o })
    m.position.copy(p).lerp(q, 0.5)
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize())
    return m
  }
  ball(r: number, colour: string, x: number, y: number, z: number, o: Look = {}) {
    return this.solid(new THREE.SphereGeometry(r, Kit.simple ? 9 : 22, Kit.simple ? 7 : 16), colour, [x, y, z], { ink: false, ...o })
  }
  /** a flat shape facing the child */
  disc(rx: number, ry: number, colour: string, x: number, y: number, z: number, o: Look = {}) {
    const m = this.solid(new THREE.CylinderGeometry(1, 1, 0.04, Kit.simple ? 16 : 36), colour, [x, y, z], o)
    m.rotation.x = Math.PI / 2
    m.scale.set(rx, 1, ry)
    return m
  }
  /** a ring facing the child */
  ring(r: number, thick: number, colour: string, x: number, y: number, z: number, o: Look = {}) {
    return this.solid(new THREE.TorusGeometry(r, thick, Kit.simple ? 5 : 12, Kit.simple ? 18 : 48), colour, [x, y, z], { ink: false, ...o })
  }
  /** any outline, cut from a sheet and facing the child */
  cut(points: [number, number][], thick: number, colour: string, x: number, y: number, z: number, o: Look & { curve?: boolean } = {}) {
    const v = points.map((p) => new THREE.Vector2(...p))
    const shape = o.curve ? new THREE.Shape(new THREE.SplineCurve([...v, v[0]]).getPoints(points.length * 6)) : new THREE.Shape(v)
    return this.solid(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }), colour, [x, y, z], o)
  }
  /** leaves in a planter: a few soft rounds, a little apart */
  leaves(w: number, d: number, x: number, y: number, z: number, n = 9) {
    const g = mergeGeometries(Array.from({ length: n }, (_, i) => {
      const r = 0.13 + ((i * 37) % 10) * 0.009
      return new THREE.IcosahedronGeometry(r, 2).scale(1, 1.15, 1).translate((n > 1 ? i / (n - 1) - 0.5 : 0) * (w - 0.2), r * 0.6 + ((i * 53) % 7) * 0.018, (((i * 29) % 10) / 10 - 0.5) * (d - 0.15))
    }))
    const m = this.solid(g, C.leaf, [x, y, z], { ink: false })
    const shaken = this.heat(1, 1.6)
    this.onTouch.push((p) => Math.abs(p.x - x) < w / 2 + 0.1 && Math.abs(p.z - z) < d / 2 + 0.2 && Math.abs(p.y - y) < 0.7 && (shaken[0] = 1))
    this.ticks.push((t) => (m.rotation.z = Math.sin(t * 0.9 + x) * 0.012 + Math.sin(t * 17) * shaken[0] * 0.03))
    return m
  }
  child(x: number, z: number, turn = 0) {
    const f = figure(C.child, 1.22, true, Kit.turn++)
    f.group.position.set(x, 0, z)
    f.group.rotation.y = turn
    f.wave(0.25)
    this.ticks.push((t) => f.nod(t + x))
    this.actors.push(f.group)
    return this.add(f.group)
  }
  adult(x: number, z: number, turn = 0) {
    const f = figure(C.adult, 1.72, false, Kit.turn++)
    f.group.position.set(x, 0, z)
    f.group.rotation.y = turn
    this.ticks.push((t) => f.nod(t * 0.7 + x))
    this.actors.push(f.group)
    return this.add(f.group)
  }
}

/** one colour and its lighter and darker neighbours */
const shade = (c: string, to: string, k: number) => new THREE.Color(c).lerp(new THREE.Color(to), k)
const tinted = (g: THREE.BufferGeometry, c: THREE.Color) => {
  const o = g.index ? g.toNonIndexed() : g
  const n = o.getAttribute('position').count
  const a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  o.setAttribute('color', new THREE.BufferAttribute(a, 3))
  o.deleteAttribute('uv')
  return o
}
const skinned = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0.0 })
const lathe = (points: [number, number][], squash = 0.72) => new THREE.LatheGeometry([...points].reverse().map((p) => new THREE.Vector2(...p)), 22).scale(1, 1, squash)
const bodies = new Map<string, { legs: THREE.BufferGeometry[]; arms: THREE.BufferGeometry[]; trunk: THREE.BufferGeometry; head: THREE.BufferGeometry }>()

/** a person in one family of colour, as in the drawings; it faces +z. Children carry a schoolbag. */
const blot = new THREE.CircleGeometry(0.2, 18).rotateX(-Math.PI / 2).translate(0, 0.012, 0)
/** whoever walks takes the shadow along: the sun's own shadows are drawn once and stay where they are */
export function walks<F extends { group: THREE.Group }>(f: F): F {
  f.group.traverse((o) => (o.castShadow = false))
  // a real body brings its own shadow
  f.group.add(new THREE.Mesh(blot.clone(), new THREE.MeshBasicMaterial({ color: C.dark, transparent: true, opacity: 0.2, depthWrite: false })))
  return f
}
export function figure(colour: string, tall: number, schoolbag = true, kind = 0) {
  const key = `${colour}${schoolbag}${kind}`
  let b = bodies.get(key)
  if (!b) {
    const [skin, hair, shirt, legs, shoe] = [shade(colour, '#FFF3DF', 0.42), shade(colour, '#5a3d22', schoolbag ? 0.42 : 0.5), new THREE.Color(colour), shade(colour, '#4A4541', 0.34), shade(colour, '#3a3430', 0.68)]
    const skirt = kind % 2 === 0
    const leg = () => mergeGeometries([tinted(new THREE.CapsuleGeometry(0.047, 0.32, 5, 12).translate(0, -0.2, 0), skirt ? skin : legs), tinted(new THREE.CapsuleGeometry(0.043, 0.075, 5, 10).rotateX(Math.PI / 2).translate(0, -0.435, 0.032), shoe)])
    const arm = () => mergeGeometries([tinted(new THREE.CapsuleGeometry(0.041, 0.13, 5, 10).translate(0, -0.075, 0), shirt), tinted(new THREE.CapsuleGeometry(0.029, 0.17, 5, 10).translate(0, -0.215, 0), skin), tinted(new THREE.SphereGeometry(0.034, 10, 8).translate(0, -0.325, 0), skin)])
    const trunk = [
      tinted(lathe([[0.001, 0.83], [0.07, 0.825], [0.125, 0.79], [0.138, 0.74], [0.128, 0.6], [0.135, 0.5], [0.14, 0.46], [0.001, 0.45]]), shirt),
      tinted(new THREE.CylinderGeometry(0.036, 0.042, 0.08, 12).translate(0, 0.85, 0), skin),
    ]
    if (skirt) trunk.push(tinted(lathe([[0.132, 0.54], [0.195, 0.33], [0.2, 0.31], [0.001, 0.34]]), schoolbag ? shade(colour, '#FFFFFF', 0.2) : legs))
    if (schoolbag) {
      const bag = new THREE.Color(kind % 3 === 1 ? C.red : kind % 3 === 2 ? C.green : '#FBE58B')
      trunk.push(tinted(new RoundedBoxGeometry(0.23, 0.29, 0.13, 3, 0.05).translate(0, 0.655, -0.15), bag), tinted(new RoundedBoxGeometry(0.17, 0.12, 0.05, 2, 0.02).translate(0, 0.59, -0.225), shade('#' + bag.getHexString(), '#4A4541', 0.18)))
      for (const k of [-1, 1]) trunk.push(tinted(new THREE.TorusGeometry(0.1, 0.014, 6, 16, Math.PI).rotateY(Math.PI / 2).translate(k * 0.075, 0.71, 0), shade('#' + bag.getHexString(), '#4A4541', 0.3)))
    } else if (kind % 3 === 1) trunk.push(tinted(new RoundedBoxGeometry(0.06, 0.17, 0.2, 2, 0.025).translate(0.19, 0.44, 0.02), shoe))
    const head = [
      tinted(new THREE.SphereGeometry(0.108, 22, 18).scale(0.93, 1.1, 0.97).translate(0, 0.985, 0), skin),
      tinted(new THREE.SphereGeometry(0.118, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.96, 1.1, 1).rotateX(-0.42).translate(0, 0.992, -0.008), hair),
      tinted(new THREE.SphereGeometry(0.014, 8, 6).translate(-0.036, 0.985, 0.099), shoe),
      tinted(new THREE.SphereGeometry(0.014, 8, 6).translate(0.036, 0.985, 0.099), shoe),
    ]
    if (schoolbag && skirt) head.push(tinted(new THREE.SphereGeometry(0.044, 12, 10).translate(0, 1.05, -0.118), hair), tinted(new THREE.CapsuleGeometry(0.03, 0.12, 5, 10).rotateX(0.28).translate(0, 0.965, -0.165), hair))
    else if (skirt) head.push(tinted(new THREE.SphereGeometry(0.06, 14, 10).translate(0, 1.04, -0.115), hair))
    bodies.set(key, (b = { legs: [leg(), leg()], arms: [arm(), arm()], trunk: mergeGeometries(trunk), head: mergeGeometries(head) }))
  }
  const group = new THREE.Group()
  const part = (g: THREE.BufferGeometry, x: number, y: number) => {
    const m = new THREE.Mesh(g, skinned)
    m.position.set(x, y, 0)
    m.castShadow = true
    group.add(m)
    return m
  }
  const legs = b.legs.map((g, i) => part(g, (i ? 1 : -1) * 0.066, 0.478))
  const arms = b.arms.map((g, i) => {
    const m = part(g, (i ? 1 : -1) * 0.155, 0.775)
    m.rotation.z = (i ? 1 : -1) * 0.16
    return m
  })
  part(b.trunk, 0, 0)
  const head = part(b.head, 0, 0)
  group.scale.setScalar(tall / 1.11)
  const real = new Person(group)
  void Kit.cast?.bring(real, schoolbag || tall < 1.5, kind, schoolbag)
  const drawn = {
    stride: (p: number, much: number) => legs.concat(arms).forEach((l, i) => (l.rotation.x = Math.sin(p) * much * (i % 2 ? -1 : 1) * (i > 1 ? -0.8 : 1))),
    pose: (p: Pose, t: number) => {
      if (p === 'ride') return drawn.stride(t, 0.55), drawn.wave(0.17)
      const set = (l: number, r: number, a: number, b: number) => ((legs[0].rotation.x = l), (legs[1].rotation.x = r), (arms[0].rotation.x = a), (arms[1].rotation.x = b))
      if (p === 'walk') set(Math.sin(t) * 0.5, -Math.sin(t) * 0.5, -Math.sin(t) * 0.4, Math.sin(t) * 0.4)
      else if (p === 'hop') set(-0.35, 0.25, -0.8, -0.8)
      else if (p === 'sit') set(-1.45, -1.45, -0.7, -0.7)
      else if (p === 'reach') set(0, 0, 0, -1.35)
      else if (p === 'high') set(0, 0, 0, -2.3)
      else if (p === 'low') set(0, 0, -0.2, -0.75)
      else if (p === 'wave') set(0, 0, 0, -2.6 + Math.sin(t * 9) * 0.35)
      else if (p === 'drum') set(0, 0, -1.25 + Math.max(0, Math.sin(t * 11)) * 0.35, -1.25 + Math.max(0, -Math.sin(t * 11)) * 0.35)
      else set(0, 0, 0, 0)
      head.rotation.y = p === 'walk' || p === 'hop' ? 0 : Math.sin(t * 0.8) * 0.18
    },
    /** a hand held out to what is in front */
    wave: (k: number) => (arms[1].rotation.x = -Math.PI * k * 1.5),
    nod: (t: number) => (head.rotation.y = Math.sin(t * 0.8) * 0.22),
  }
  let held = false
  return {
    group,
    stride: (p: number, much: number) => (real.real ? real.pose(much > 0 ? 'walk' : 'idle', performance.now() / 1000 + kind, much) : void drawn.stride(p, much)),
    pose: (p: Pose, t: number) => (real.real ? real.pose(p, p === 'walk' ? 0 : t) : void drawn.pose(p, t)),
    wave: (k: number) => ((held = true), void drawn.wave(k)),
    nod: (t: number) => (real.real ? real.pose(held ? 'reach' : 'idle', t) : void drawn.nod(t)),
    toward: (at: THREE.Vector3 | null) => void (real.goal = at),
    look: (by: number) => (real.real ? real.look(by) : void (head.rotation.y = by)),
  }
}

/** a model built once and set down many times: its colours go into its corners, its ink into one list of lines */
export function bake(k: Kit) {
  k.group.updateMatrixWorld(true)
  const bodies: THREE.BufferGeometry[] = []
  const ink: number[] = []
  const v = new THREE.Vector3()
  k.group.traverse((o) => {
    if (o instanceof THREE.LineSegments) {
      const p = o.geometry.getAttribute('position')
      for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld), ink.push(v.x, v.y, v.z)
    } else if (o instanceof THREE.Mesh) {
      const g = tinted((o.geometry as THREE.BufferGeometry).clone(), (o.material as THREE.MeshLambertMaterial).color).applyMatrix4(o.matrixWorld)
      bodies.push(g)
    }
  })
  return { body: mergeGeometries(bodies), ink }
}
