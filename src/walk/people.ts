// Real-looking people: the open Rocketbox library of Microsoft (MIT), made light for the web, with its recorded walks.
// Every body stands in for one drawn figure: the drawn one is there until the real one has loaded.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { SUN } from './sky'

export type Pose = 'idle' | 'walk' | 'hop' | 'reach' | 'high' | 'low' | 'sit' | 'wave' | 'drum' | 'ride'
type V3 = [number, number, number]

// the bones of the files, each after the one it hangs from
const [PELVIS, SPINE, SPINE2, HEAD, ARM_L, FORE_L, HAND_L, ARM_R, FORE_R, HAND_R, THIGH_L, CALF_L, FOOT_L, THIGH_R, CALF_R, FOOT_R] = [0, 1, 3, 5, 7, 8, 9, 11, 12, 13, 14, 15, 16, 18, 19, 20]
const FROM = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20]
const N = FROM.length
/** the drawn figure is this many units tall, and whoever places people scales by it */
const UNIT = 1.11

type Head = { n: number; near: number; far: number; tall: number; rest: number[][] }
type Body = { near: THREE.BufferGeometry; far: THREE.BufferGeometry; tall: number; restP: THREE.Vector3[]; restQ: THREE.Quaternion[]; undo: THREE.Matrix4[] }
type Clip = { frames: number; secs: number; q: THREE.Quaternion[]; root: number[] }
type ClipName = 'walkF' | 'walkM' | 'idle' | 'wave' | 'sit'

const url = (file: string) => `${import.meta.env.BASE_URL}people/${file}`
const bodies = new Map<string, Promise<Body>>()
let moves: Promise<Record<ClipName, Clip>> | null = null

async function bodyOf(name: string): Promise<Body> {
  const b = await (await fetch(url(`${name}.bin`))).arrayBuffer()
  const long = new DataView(b).getUint32(0, true)
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, long))) as Head
  let at = 4 + long
  const take = <T>(make: (b: ArrayBuffer, at: number, n: number) => T, n: number, bytes: number) => {
    const o = make(b, at, n)
    at += Math.ceil((n * bytes) / 4) * 4
    return o
  }
  const pos = take((x, a, n) => new Int16Array(x, a, n), h.n * 4, 2)
  const nor = take((x, a, n) => new Int8Array(x, a, n), h.n * 4, 1)
  const uv = take((x, a, n) => new Uint16Array(x, a, n), h.n * 2, 2)
  const skin = take((x, a, n) => new Uint8Array(x, a, n), h.n * 4, 1)
  const weight = take((x, a, n) => new Uint8Array(x, a, n), h.n * 4, 1)
  const near = take((x, a, n) => new Uint16Array(x, a, n), h.near, 2)
  const far = take((x, a, n) => new Uint16Array(x, a, n), h.far, 2)
  const [p, n] = [new Float32Array(h.n * 3), new Float32Array(h.n * 3)]
  for (let i = 0; i < h.n; i++) for (let k = 0; k < 3; k++) (p[i * 3 + k] = pos[i * 4 + k] / 10000), (n[i * 3 + k] = nor[i * 4 + k] / 127)
  const shape = (index: Uint16Array) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true))
    g.setAttribute('skinIndex', new THREE.BufferAttribute(skin, 4))
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true))
    g.setIndex(new THREE.BufferAttribute(index, 1))
    return g
  }
  const restP = h.rest.map((r) => new THREE.Vector3(r[0], r[1], r[2]))
  const restQ = h.rest.map((r) => new THREE.Quaternion(r[3], r[4], r[5], r[6]))
  return { near: shape(near), far: shape(far), tall: h.tall, restP, restQ, undo: restP.map((v, i) => new THREE.Matrix4().compose(v, restQ[i], new THREE.Vector3(1, 1, 1)).invert()) }
}
const loadMoves = () =>
  (moves ??= fetch(url('moves.json')).then((r) => r.json()).then((all: Record<ClipName, { frames: number; secs: number; q: string; root: number[] }>) =>
    Object.fromEntries(Object.entries(all).map(([k, c]) => {
      const raw = new Int16Array(Uint8Array.from(atob(c.q), (x) => x.charCodeAt(0)).buffer)
      return [k, { ...c, q: Array.from({ length: raw.length / 4 }, (_, i) => new THREE.Quaternion(raw[i * 4], raw[i * 4 + 1], raw[i * 4 + 2], raw[i * 4 + 3]).normalize()) }]
    })) as Record<ClipName, Clip>))

// ---- who there is
type Who = { body: string; coat: string; cut?: boolean }
const HER: Who = { body: 'girl-a', coat: 'girl-a-2' }
const KIDS: Who[] = [{ body: 'boy-a', coat: 'boy-a' }, { body: 'girl-b', coat: 'girl-b' }, { body: 'boy-b', coat: 'boy-b' }, { body: 'girl-a', coat: 'girl-a' }, { body: 'boy-a', coat: 'boy-a-2' }, { body: 'boy-b', coat: 'boy-b-2' }]
const GROWN: Who[] = ['woman-a', 'man-a', 'woman-c', 'man-d', 'woman-b', 'man-c', 'man-b'].map((n) => ({ body: n, coat: n, cut: n !== 'man-d' }))
const BAGS = ['#C9503F', '#3E6F8E', '#E2B33C', '#5C8A64', '#7A5C94']

/** the people of one walk: what they share, and who of them is seen */
export class Cast {
  private coats = new Map<string, THREE.MeshStandardMaterial>()
  private bags = new Map<string, THREE.MeshStandardMaterial>()
  private all = new Set<Person>()
  private gone = false
  /** the sun's shadow of somebody who moves: the body itself, laid flat on the ground, and only where the sun reaches */
  private shade = (() => {
    const m = new THREE.ShadowMaterial({ opacity: 0.42, color: '#2b2a33', depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp })
    m.onBeforeCompile = (s) => {
      s.uniforms.toSun = { value: SUN }
      s.vertexShader = 'uniform vec3 toSun;\n' + s.vertexShader.replace('#include <project_vertex>', `vec4 lain = modelMatrix * vec4(transformed, 1.0);
  float foot = modelMatrix[3].y + 0.012;
  lain.xyz -= toSun * (max(0.0, lain.y - foot) / toSun.y);
  lain.y = foot;
  transformed = (inverse(modelMatrix) * lain).xyz;
  #include <project_vertex>`)
      s.fragmentShader = s.fragmentShader.replace('( 1.0 - getShadowMask() )', 'getShadowMask()')
    }
    return m
  })()

  coat(who: Who) {
    let m = this.coats.get(who.coat)
    if (m) return m
    const map = new THREE.TextureLoader().load(url(`${who.coat}.webp`))
    map.colorSpace = THREE.SRGBColorSpace
    map.flipY = false
    map.anisotropy = 4
    this.coats.set(who.coat, (m = new THREE.MeshStandardMaterial({ map, roughness: 0.82, metalness: 0, alphaTest: who.cut ? 0.4 : 0 })))
    return m
  }
  bag(colour: string) {
    let m = this.bags.get(colour)
    if (!m) this.bags.set(colour, (m = new THREE.MeshStandardMaterial({ vertexColors: true, color: colour, roughness: 0.75 })))
    return m
  }
  get shadow() {
    return this.shade
  }
  /** a real body for a drawn figure */
  async bring(p: Person, child: boolean, kind: number, bag: boolean) {
    const who = !child ? GROWN[Math.abs(kind) % GROWN.length] : kind < 0 ? HER : KIDS[kind % KIDS.length]
    try {
      const [body, clips] = await Promise.all([bodies.get(who.body) ?? bodies.set(who.body, bodyOf(who.body)).get(who.body)!, loadMoves()])
      if (this.gone) return
      p.wear(this, body, clips, this.coat(who), bag ? this.bag(BAGS[(kind < 0 ? 0 : kind + 1) % BAGS.length]) : null, !child && who.body.startsWith('man') ? 'walkM' : 'walkF')
      this.all.add(p)
    } catch {
      bodies.delete(who.body) // the drawn one stays; the next walk tries again
    }
  }
  /** fewer corners for whoever is far, nobody where nobody can be seen */
  seen(eye: THREE.Vector3, small: boolean) {
    for (const p of this.all) p.seen(eye, small)
  }
  dispose() {
    this.gone = true
    for (const p of this.all) p.skeleton?.dispose()
    for (const m of this.coats.values()) m.map?.dispose(), m.dispose()
    for (const m of this.bags.values()) m.dispose()
    this.shade.dispose()
    this.all.clear()
  }
}

const tint = (g: THREE.BufferGeometry, v: number) => {
  const o = g.index ? g.toNonIndexed() : g
  o.setAttribute('color', new THREE.BufferAttribute(new Float32Array(o.getAttribute('position').count * 3).fill(v), 3))
  o.deleteAttribute('uv')
  return o
}
let pack: THREE.BufferGeometry | null = null
/** a schoolbag, on the back of a child 1.43 m tall: x across, y up, z forward, from the middle of the back */
const schoolbag = () =>
  (pack ??= mergeGeometries([
    tint(new RoundedBoxGeometry(0.27, 0.36, 0.13, 4, 0.05).translate(0, -0.03, -0.075), 1),
    tint(new RoundedBoxGeometry(0.22, 0.17, 0.06, 3, 0.025).translate(0, -0.1, -0.155), 0.82),
    tint(new THREE.BoxGeometry(0.19, 0.008, 0.004).translate(0, -0.045, -0.186), 0.35),
    tint(new THREE.TorusGeometry(0.035, 0.007, 6, 14, Math.PI).translate(0, 0.15, -0.06), 0.45),
    ...[-1, 1].flatMap((k) => [
      tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.085, 0.13, -0.03], [0.095, 0.185, 0.04], [0.1, 0.13, 0.145], [0.115, 0, 0.155], [0.135, -0.1, 0.09], [0.12, -0.15, -0.02]].map(([x, y, z]) => new THREE.Vector3(x * k, y, z))), 22, 0.013, 6), 0.6),
    ]),
  ]))

const X = new THREE.Vector3(1, 0, 0)
const [v1, v2, v3, q1, q2, m1] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Matrix4()]

export class Person {
  readonly group: THREE.Group
  skeleton: THREE.Skeleton | null = null
  private model = new THREE.Group()
  private body: Body | null = null
  private clips: Record<ClipName, Clip> | null = null
  private gait: 'walkF' | 'walkM' = 'walkF'
  private near: THREE.SkinnedMesh | null = null
  private far: THREE.SkinnedMesh | null = null
  private flat: THREE.SkinnedMesh | null = null
  private bag: THREE.Mesh | null = null
  /** where every bone looks now, in the body's own space */
  private now = Array.from({ length: N }, () => new THREE.Quaternion())
  private want = Array.from({ length: N }, () => new THREE.Quaternion())
  private p = Array.from({ length: N }, () => new THREE.Vector3())
  private high = 0
  private phase = Math.random()
  private was = new THREE.Vector3(NaN, 0, 0)
  private last = 0
  private hidden = false
  /** what the hand is on its way to, in the group's own space */
  goal: THREE.Vector3 | null = null

  constructor(group: THREE.Group) {
    this.group = group
  }
  get real() {
    return !!this.body
  }
  wear(cast: Cast, body: Body, clips: Record<ClipName, Clip>, coat: THREE.Material, bag: THREE.Material | null, gait: 'walkF' | 'walkM') {
    this.body = body
    this.clips = clips
    this.gait = gait
    this.group.clear()
    const bones = body.restP.map(() => new THREE.Bone())
    this.model.add(...bones)
    this.skeleton = new THREE.Skeleton(bones, body.undo)
    const mesh = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const o = new THREE.SkinnedMesh(g, m)
      o.bind(this.skeleton!, new THREE.Matrix4())
      // the bones move it; its own place says well enough whether it is in the picture
      o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, body.tall / 2, 0), body.tall)
      o.raycast = () => {}
      this.model.add(o)
      return o
    }
    this.near = mesh(body.near, coat)
    this.far = mesh(body.far, coat)
    this.flat = mesh(body.far, cast.shadow)
    this.near.receiveShadow = this.far.receiveShadow = this.flat.receiveShadow = true
    this.flat.boundingSphere!.radius *= 1.8
    this.flat.renderOrder = 2
    this.far.visible = false
    if (bag) {
      this.bag = new THREE.Mesh(schoolbag(), bag)
      // behind the back, held by the bone between the shoulders
      const [top, k] = [body.restP[SPINE2], body.tall / 1.43]
      m1.compose(v1.set(0, top.y + 0.02 * k, top.z - 0.075 * k), q1.identity(), v2.setScalar(k)).premultiply(body.undo[SPINE2])
      m1.decompose(this.bag.position, this.bag.quaternion, this.bag.scale)
      this.bag.raycast = () => {}
      bones[SPINE2].add(this.bag)
    }
    this.model.scale.setScalar(UNIT / body.tall)
    this.group.add(this.model)
    this.sample('idle', 0)
    this.now.forEach((q, i) => q.copy(this.want[i]))
    this.high = this.stand
    this.set()
  }
  seen(eye: THREE.Vector3, small: boolean) {
    if (!this.near) return
    const d = Math.hypot(this.group.getWorldPosition(v1).x - eye.x, v1.z - eye.z, v1.y + 1 - eye.y)
    this.hidden = d > 130
    // nobody stands in the watcher's own face
    this.model.visible = d > 1.35
    this.near.visible = d < (small ? 9 : 17)
    this.far!.visible = !this.near.visible && !this.hidden
    this.flat!.visible = d < (small ? 26 : 55)
    if (this.bag) this.bag.visible = d < 60
  }

  private get stand() {
    return this.body!.restP[PELVIS].y
  }
  /** one moment of a recorded movement */
  private sample(name: ClipName, at: number) {
    const c = this.clips![name]
    const f = (((at % 1) + 1) % 1) * c.frames
    const [a, b] = [Math.floor(f) % c.frames, (Math.floor(f) + 1) % c.frames]
    for (let i = 0; i < N; i++) this.want[i].slerpQuaternions(c.q[a * N + i], c.q[b * N + i], f - Math.floor(f))
    return (c.root[a * 3 + 1] / c.root[1]) * this.stand
  }
  private swing(bone: number, by: THREE.Quaternion) {
    for (let i = bone; i < N; i++) {
      let j = i
      while (j > bone) j = FROM[j]
      if (j === bone) this.want[i].premultiply(by)
    }
  }
  /** a limb is pointed: the bones run along their own x */
  private aim(bone: number, to: V3 | THREE.Vector3) {
    v1.copy(X).applyQuaternion(this.want[bone])
    if (Array.isArray(to)) v2.set(...to)
    else v2.copy(to)
    this.swing(bone, q1.setFromUnitVectors(v1, v2.normalize()))
  }
  private lean(by: number) {
    this.swing(SPINE, q1.setFromAxisAngle(X, by))
  }
  /** the hand goes to a point: shoulder and elbow follow */
  private grab(to: THREE.Vector3) {
    const b = this.body!
    this.place(this.want)
    const left = to.x > 0
    const [arm, fore, hand] = left ? [ARM_L, FORE_L, HAND_L] : [ARM_R, FORE_R, HAND_R]
    const [u, f] = [b.restP[arm].distanceTo(b.restP[fore]), b.restP[fore].distanceTo(b.restP[hand]) + 0.07]
    const way = v3.copy(to).sub(this.p[arm])
    const d = Math.min(u + f - 0.004, Math.max(0.12, way.length()))
    way.normalize()
    const cos = (u * u + d * d - f * f) / (2 * u * d)
    const bend = Math.acos(Math.min(1, Math.max(-1, cos)))
    // the elbow hangs down and a little out
    const out = new THREE.Vector3(left ? 0.5 : -0.5, -1, 0)
    out.addScaledVector(way, -out.dot(way)).normalize()
    const upper = way.clone().multiplyScalar(Math.cos(bend)).addScaledVector(out, Math.sin(bend))
    const lower = way.clone().multiplyScalar(d).addScaledVector(upper, -u).normalize()
    this.aim(arm, upper)
    this.aim(fore, lower)
  }
  private place(q: THREE.Quaternion[]) {
    const b = this.body!
    this.p[0].set(0, this.high, 0)
    for (let i = 1; i < N; i++) this.p[i].copy(b.restP[i]).sub(b.restP[FROM[i]]).applyQuaternion(q2.copy(b.restQ[FROM[i]]).invert()).applyQuaternion(q[FROM[i]]).add(this.p[FROM[i]])
  }
  private set() {
    this.place(this.now)
    this.skeleton!.bones.forEach((b, i) => (b.position.copy(this.p[i]), b.quaternion.copy(this.now[i])))
  }

  /** `t` counts seconds, but for `ride`, where it is the turn of the pedals */
  pose(kind: Pose, t: number, much = 1) {
    if (!this.body || this.hidden) return
    const time = performance.now() / 1000
    const dt = Math.min(0.1, time - this.last)
    this.last = time
    // the feet keep to the ground: a step is as long as the way that was really made
    const g = this.group
    const moved = Math.hypot(g.position.x - this.was.x, g.position.z - this.was.z)
    this.was.copy(g.position)
    const size = (g.scale.x * UNIT * (this.gait === 'walkM' ? 1.26 : 1.4525)) / (this.gait === 'walkM' ? 1.8 : 1.74)
    if (moved < 1) this.phase += moved / Math.max(0.2, size)
    let high = this.stand
    let quick = 12
    const tall = this.body.tall
    if (kind === 'walk') (high = this.sample(this.gait, this.phase)), (quick = 30)
    else if (kind === 'sit') {
      this.sample('sit', t / this.clips!.sit.secs)
      high = this.stand * 0.93
    } else if (kind === 'wave') this.sample('wave', t / this.clips!.wave.secs)
    else this.sample('idle', t / this.clips!.idle.secs)
    if (kind === 'reach') this.aim(ARM_L, [0.1, -0.5, 0.85]), this.aim(FORE_L, [-0.12, 0.12, 1])
    else if (kind === 'high') this.aim(ARM_L, [0.15, 0.5, 0.8]), this.aim(FORE_L, [0, 0.9, 0.45])
    else if (kind === 'low') {
      high *= 0.93
      this.lean(0.5)
      for (const [a, b, c, k] of [[THIGH_L, CALF_L, FOOT_L, 1], [THIGH_R, CALF_R, FOOT_R, -1]]) {
        const foot = this.want[c].clone()
        this.aim(a, [0.06 * k, -0.93, 0.36]), this.aim(b, [0, -0.93, -0.36])
        this.swing(c, q1.copy(foot).multiply(q2.copy(this.want[c]).invert()))
      }
      this.aim(ARM_L, [0.1, -0.8, 0.6]), this.aim(FORE_L, [-0.1, -0.35, 0.93])
    } else if (kind === 'hop') {
      this.lean(0.12)
      this.aim(THIGH_L, [0.05, -0.75, 0.66]), this.aim(CALF_L, [0, -0.86, -0.5])
      this.aim(THIGH_R, [-0.05, -0.97, 0.2]), this.aim(CALF_R, [0, -0.6, -0.8])
      this.aim(ARM_L, [0.75, -0.45, 0.35]), this.aim(FORE_L, [0.4, 0.3, 0.85])
      this.aim(ARM_R, [-0.75, -0.45, 0.35]), this.aim(FORE_R, [-0.4, 0.3, 0.85])
      quick = 16
    } else if (kind === 'drum') {
      const [a, b] = [Math.max(0, Math.sin(t * 11)), Math.max(0, -Math.sin(t * 11))]
      this.lean(0.1)
      this.aim(ARM_L, [0.18, -0.85, 0.5]), this.aim(FORE_L, [-0.1, -0.05 + a * 0.75, 0.95])
      this.aim(ARM_R, [-0.18, -0.85, 0.5]), this.aim(FORE_R, [0.1, -0.05 + b * 0.75, 0.95])
      quick = 26
    } else if (kind === 'ride') {
      // on the saddle: each knee goes round with its pedal
      this.lean(0.32)
      const seat = high
      for (const [a, b, k] of [[THIGH_L, CALF_L, 0], [THIGH_R, CALF_R, Math.PI]]) {
        const [u, l] = [this.body.restP[a].distanceTo(this.body.restP[b]), this.body.restP[b].distanceTo(this.body.restP[b + 1])]
        const foot = v3.set(0, -(u + l) * 0.8 + Math.cos(t + k) * 0.15, 0.2 + Math.sin(t + k) * 0.15)
        const d = Math.min(u + l - 0.01, foot.length())
        const bend = Math.acos((u * u + d * d - l * l) / (2 * u * d))
        const down = Math.atan2(foot.z, -foot.y) + bend
        const knee: V3 = [0, -Math.cos(down) * u, Math.sin(down) * u]
        this.aim(a, [0, knee[1], knee[2]]), this.aim(b, [0, foot.y - knee[1], foot.z - knee[2]])
      }
      this.aim(ARM_L, [0.16, -0.62, 0.77]), this.aim(FORE_L, [0.02, -0.36, 0.93])
      this.aim(ARM_R, [-0.16, -0.62, 0.77]), this.aim(FORE_R, [-0.02, -0.36, 0.93])
      high = seat * 1.02
      quick = 40
    }
    if (much < 1 && kind === 'walk') quick = 14
    this.high += (high - this.high) * Math.min(1, dt * quick)
    if (this.goal) {
      const k = tall / UNIT
      const to = v2.copy(this.goal).multiplyScalar(k)
      if (to.y > 0.3 * tall && to.z > -0.1) {
        if (to.y < this.high * 0.95) this.lean(0.35)
        this.grab(new THREE.Vector3().copy(this.goal).multiplyScalar(k))
      }
    }
    const k = 1 - Math.exp(-quick * dt)
    for (let i = 0; i < N; i++) this.now[i].slerp(this.want[i], k)
    this.set()
  }
  /** she looks to one side and to the other */
  look(by: number) {
    if (!this.body || this.hidden) return
    this.skeleton!.bones[HEAD].quaternion.copy(this.now[HEAD]).premultiply(q1.setFromAxisAngle(v1.set(0, 1, 0), by))
  }
}
