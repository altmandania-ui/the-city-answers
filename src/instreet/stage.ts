// One installation in a photograph. The same model that stands in the 3D walk (src/walk/items.ts) is set on the ground of the picture, seen
// through the camera that took it (camera.ts). It is drawn in two ways: a pencil sketch, at once, while it is moved; and the render, made
// of many pictures laid one over the other, each lit from another point of the sun and the sky, so that the shadows are soft where
// they are soft in the street. Everything is computed here in the browser: the photograph is sent nowhere.
import * as THREE from 'three'
import { build } from '../walk/items'
import type { Kit } from '../walk/kit'
import { lightRoom } from '../walk/matter'
import { groundAt, pointOf, upAt, type P2, type View } from './camera'
import { look, postAt, posts, type Kind, type Post } from './detect'
import { dress, HOSTS } from './dress'
import type { Light, Stand } from './saved'

/** how an installation meets the street. `on`: hangs on the wall, stands with its back to it, stands free, stands at the road, lies in
 *  the paving, or closes the road. `back`: what of it touches the wall, on its own z; `sink`: how deep it is let into the paving */
type Fits = { on: 'wall' | 'fence' | 'free' | 'kerb' | 'path' | 'road'; back?: number; sink?: number; road?: boolean }
export const FITS: Record<number, Fits> = {
  1: { on: 'kerb', road: true }, 2: { on: 'path', sink: 0.037 }, 3: { on: 'fence' }, 4: { on: 'wall', back: -0.71 }, 5: { on: 'wall', back: -0.32 }, 6: { on: 'wall', back: -0.89 },
  7: { on: 'fence' }, 8: { on: 'fence' }, 9: { on: 'fence' }, 10: { on: 'free' }, 11: { on: 'free' }, 12: { on: 'road' },
  207: { on: 'kerb' }, 208: { on: 'kerb' }, 209: { on: 'free' }, 214: { on: 'fence' },
}
export const SAMPLES = 72

const quad = new THREE.PlaneGeometry(2, 2)
const flat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, more: Partial<THREE.ShaderMaterialParameters> = {}) =>
  new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 at;\n${fragmentShader}`, ...more })

const SKETCH = `uniform sampler2D photo, model, deep; uniform vec2 px; uniform float near, far;
float lum(vec3 c) { return dot(c, vec3(0.3, 0.59, 0.11)); }
float grey(vec2 p) { return lum(texture2D(photo, p).rgb) * 0.4 + 0.15 * (lum(texture2D(photo, p + px * vec2(1.4, 0.0)).rgb) + lum(texture2D(photo, p - px * vec2(1.4, 0.0)).rgb) + lum(texture2D(photo, p + px * vec2(0.0, 1.4)).rgb) + lum(texture2D(photo, p - px * vec2(0.0, 1.4)).rgb)); }
float away(vec2 p) { float z = texture2D(deep, p).r; return near * far / (far - z * (far - near)); }
void main() {
  vec2 x = vec2(px.x, 0.0) * 1.3, y = vec2(0.0, px.y) * 1.3;
  vec3 p = pow(texture2D(photo, at).rgb, vec3(1.0 / 2.2));
  float line = length(vec2(sqrt(grey(at + x)) - sqrt(grey(at - x)), sqrt(grey(at + y)) - sqrt(grey(at - y))));
  vec3 paper = vec3(0.992, 0.98, 0.93);
  vec3 c = mix(paper, mix(vec3(lum(p)), p, 0.45), 0.34);
  c = mix(c, vec3(0.42, 0.39, 0.36), smoothstep(0.05, 0.34, line) * 0.6);
  vec4 m = texture2D(model, at);
  float a0 = texture2D(model, at + x).a, a1 = texture2D(model, at - x).a, a2 = texture2D(model, at + y).a, a3 = texture2D(model, at - y).a;
  if (m.a > 0.0) {
    vec3 k = pow(clamp(m.rgb / m.a, 0.0, 1.0), vec3(1.0 / 2.2));
    c = mix(c, mix(vec3(1.0), k, 0.78), m.a);
    float d = away(at);
    float fold = abs(away(at + x) + away(at - x) - 2.0 * d) + abs(away(at + y) + away(at - y) - 2.0 * d);
    c = mix(c, vec3(0.17, 0.15, 0.14), smoothstep(0.004, 0.02, fold / d) * 0.75 * m.a);
  }
  float rim = max(max(a0, a1), max(a2, a3)) - min(min(a0, a1), min(a2, a3));
  c = mix(c, vec3(0.17, 0.15, 0.14), smoothstep(0.3, 0.9, rim) * 0.9);
  gl_FragColor = vec4(c, 1.0);
}`
/** the model takes the brightness and the tint of the picture, and its grain */
const TOGETHER = `uniform sampler2D photo, model; uniform vec3 tint; uniform float gain, grain;
vec3 film(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float luck(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec4 m = texture2D(model, at);
  vec3 p = texture2D(photo, at).rgb;
  vec3 c = m.a > 0.001 ? film(m.rgb / m.a * 0.92) * tint * gain : vec3(0.0);
  c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.95);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.3);
  c = pow(max(p * (1.0 - m.a) + c * m.a, 0.0), vec3(1.0 / 2.2));
  c += (luck(gl_FragCoord.xy) - 0.5) * grain * m.a;
  gl_FragColor = vec4(c, 1.0);
}`

export class Stage {
  readonly canvas = document.createElement('canvas')
  private three = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: false, preserveDrawingBuffer: true })
  private unlight = lightRoom(this.three)
  private scene = new THREE.Scene()
  private sun = new THREE.DirectionalLight('#ffffff', 0)
  private dome = new THREE.HemisphereLight('#EAF1F8', '#A79C8C', 1)
  private floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ depthWrite: false }))
  private deck = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2).translate(0, -0.002, 0), new THREE.MeshBasicMaterial({ colorWrite: false }))
  private side = new THREE.Mesh(new THREE.PlaneGeometry(30, 3).translate(0, 1.5, 0), new THREE.ShadowMaterial({ depthWrite: false }))
  private page = new THREE.Mesh(quad)
  private blank = new THREE.Camera()
  private photo: THREE.Texture | null = null
  private picture: HTMLCanvasElement | null = null
  private look = { gain: 1, tint: new THREE.Vector3(1, 1, 1), grain: 0.02 }
  private size = { w: 1, h: 1 }
  private rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4) })
  private sketch = flat(SKETCH, { photo: { value: null }, model: { value: null }, deep: { value: null }, px: { value: new THREE.Vector2() }, near: { value: 0.05 }, far: { value: 200 } })
  private kit: Kit | null = null
  private item = 0
  private box = new THREE.Box3()
  /** what one could walk into: all of it that is neither flat on the ground nor overhead */
  private bulk = new THREE.Box3()
  /** the same two, without the fence that it is fixed to */
  private bare = { box: new THREE.Box3(), bulk: new THREE.Box3() }
  private hosts: THREE.Object3D[] = []
  /** what is added, on the posts of the picture */
  private worn: { see: THREE.Group; hide: THREE.Group } | null = null
  private shade = new THREE.ShadowMaterial({ opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  private skins = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>()
  private hidden = new THREE.MeshBasicMaterial({ colorWrite: false })
  /** the step of a render that is under way; another call of draw or render ends it */
  private run = 0
  hasSetting = false
  view: View | null = null

  constructor() {
    this.three.outputColorSpace = THREE.LinearSRGBColorSpace // the pages write their own
    this.three.autoClear = false
    this.three.setClearColor(0, 0)
    this.three.shadowMap.enabled = true
    this.three.shadowMap.type = THREE.PCFShadowMap
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0004
    this.sun.shadow.normalBias = 0.012
    this.floor.receiveShadow = this.side.receiveShadow = true
    this.deck.renderOrder = -2
    this.scene.add(this.sun, this.sun.target, this.dome, this.deck, this.floor, this.side)
  }
  setPhoto(img: HTMLCanvasElement) {
    this.photo?.dispose()
    const t = new THREE.CanvasTexture(img)
    t.colorSpace = THREE.SRGBColorSpace
    t.generateMipmaps = true
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.anisotropy = 4
    this.photo = t
    this.picture = img
    this.size = { w: img.width, h: img.height }
    // how light the light parts of the picture are, and of what tint
    const c = document.createElement('canvas')
    ;[c.width, c.height] = [96, Math.max(8, Math.round((96 * img.height) / img.width))]
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.drawImage(img, 0, 0, c.width, c.height)
    const d = g.getImageData(0, 0, c.width, c.height).data
    const all: { l: number; c: number[] }[] = []
    // the sky says nothing of how the street is lit
    for (let i = Math.floor(c.height * 0.35) * c.width; i < c.width * c.height; i++) {
      const v = [0, 1, 2].map((k) => (d[i * 4 + k] / 255) ** 2.2)
      all.push({ l: v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11, c: v })
    }
    all.sort((a, b) => a.l - b.l)
    const light = all.slice(Math.floor(all.length * 0.72), Math.floor(all.length * 0.96))
    const mean = [0, 1, 2].map((k) => light.reduce((s, p) => s + p.c[k], 0) / light.length)
    const l = mean[0] * 0.3 + mean[1] * 0.59 + mean[2] * 0.11 || 1
    this.look.gain = Math.min(1.08, Math.max(0.42, (l / 0.5) ** 0.55))
    this.look.tint.set(...(mean.map((v) => 1 + Math.max(-0.12, Math.min(0.12, (v / l - 1) * 0.5))) as [number, number, number]))
  }
  setItem(item: number) {
    if (item === this.item) return
    this.run++
    if (this.kit) this.scene.remove(this.kit.group)
    this.item = item
    this.skins.clear()
    const k = build(item)
    k.alone = true
    for (let i = 1; i < 4; i++) k.run(i * 0.05, 0)
    if (item === 214) {
      // closed, its flowers are grey: some of them are shown as those who passed left them
      k.alone = false
      for (const [x, y] of [[-1.75, 0.94], [-1.235, 1.03], [-0.977, 0.68], [-0.46, 0.52], [-0.204, 0.93], [0.312, 1.04]]) k.touch(new THREE.Vector3(x, y, -0.2))
      k.alone = true
      for (let i = 1; i < 60; i++) k.run(0.15 + i * 0.05, 0)
    }
    this.kit = k
    this.hasSetting = k.group.children.some((o) => o.userData.setting)
    // measured without the figures that show how it is used, and without what the street has anyway
    k.group.updateMatrixWorld(true)
    this.hosts = []
    k.group.traverse((o) => { if (o.userData.host) this.hosts.push(o) })
    this.measure(this.box, this.bulk, false)
    this.measure(this.bare.box, this.bare.bulk, true)
    this.scene.add(k.group)
  }
  private measure(box: THREE.Box3, bulk: THREE.Box3, bare: boolean) {
    box.makeEmpty()
    bulk.makeEmpty()
    const b = new THREE.Box3()
    for (const top of this.kit!.group.children) {
      if (!top.visible || top.userData.setting || (bare && top.userData.host)) continue
      top.traverseVisible((o) => {
        if (!(o instanceof THREE.Mesh)) return
        b.setFromObject(o)
        if (b.isEmpty()) return
        box.union(b)
        if (b.max.y > 0.08 && b.min.y < 2) bulk.union(b)
      })
    }
    if (bulk.isEmpty()) bulk.copy(box)
  }
  /** the wall and the paving of the drawing itself, or only the installation, on what is there in the picture */
  setSetting(on: boolean) {
    for (const top of this.kit?.group.children ?? []) {
      const as = top.userData.setting as 'wall' | 'gone' | undefined
      if (!as) continue
      if (as === 'gone') top.visible = on
      else top.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        if (!this.skins.has(o)) this.skins.set(o, o.material as THREE.Material)
        o.material = on ? this.skins.get(o)! : this.hidden
        o.castShadow = on
        o.renderOrder = on ? 0 : -1
      })
    }
  }
  private get fits(): Fits { return FITS[this.item] ?? { on: 'free' } }
  private backOf = (bare?: boolean) => this.fits.back ?? (bare ? this.bare.box : this.box).min.z
  /** its line to the wall: as it hangs or leans there */
  atWall = (p: { size: number; bare?: boolean } = { size: 1 }) => -this.backOf(p.bare) * p.size
  /** the turn that shows its front to whoever looks at the picture */
  facing(p: Stand) {
    const [v, q] = [this.view!, pointOf(this.view!, p.s, p.t)]
    const [x, z] = [v.camera.position.x - q.x, v.camera.position.z - q.z]
    const a = ((Math.atan2(x, z) - Math.atan2(v.across.x, v.across.z)) * 180) / Math.PI
    // a traffic light is read from the other side
    return Math.round((((a + (this.item === 1 ? 180 : 0) + 540) % 360) - 180) / 5) * 5
  }
  /** what already stands in the picture that this installation can be put on */
  find(kind: Kind): Post[] {
    if (!this.view || !this.picture) return []
    return posts(look(this.picture, this.view), kind).map(({ k: _, ...p }) => p)
  }
  /** the post that is under a finger */
  pick = (kind: Kind, at: P2, like: Post | null): Post | null => (this.view && this.picture ? postAt(look(this.picture, this.view), kind, at, like) : null)
  /** at the road: its back to the road, or its foot on the kerb */
  atKerb = (size = 1) => (this.view?.width ?? 2) - (this.fits.road ? 0 : Math.max(0.12, -this.bulk.min.z) * size + 0.1)
  /** the ways one would think of first: on what is there already, whole in two places, and with its front to us */
  suggest(found: Post[]): { name: string; stand: Stand; on?: boolean }[] {
    const v = this.view
    if (!v) return []
    const w = v.width
    const host = HOSTS[this.item]
    const at = (t: number, turn: number, from = -Infinity, bare = false): Stand => { const p = { t, turn, size: 1, s: 0, ...(bare && { bare }) }; return { ...p, s: this.near(p, from) } }
    const whole = host ? 'פריט שלם, ' : ''
    const two = (name: string, t: number, turn: number, far: string) => {
      const a = at(t, turn)
      if (v.front) return [{ name: `${whole}${name.replace(', קרוב', '')}`, stand: a }]
      return [{ name: `${whole}${name}`, stand: a }, { name: `${whole}${far}`, stand: at(t, turn, a.s + Math.max(2.2, a.s * 0.45)) }]
    }
    const on = this.fits.on
    let all: { name: string; stand: Stand; on?: boolean }[]
    if (on === 'wall') all = two('על הקיר, קרוב', this.atWall(), 0, 'על הקיר, בהמשך הדרך')
    else if (on === 'fence') all = two('לאורך הגדר, קרוב', this.atWall(), 0, 'לאורך הגדר, בהמשך הדרך')
    else if (on === 'kerb') all = two('ליד הכביש, קרוב', this.atKerb(), v.front ? 0 : this.fits.road ? 0 : 180, 'ליד הכביש, בהמשך הדרך')
    else if (on === 'path') all = [{ name: 'באמצע המדרכה', stand: at(w / 2, 0) }, { name: 'קרוב לקיר', stand: at(Math.min(w / 2, 0.55), 0) }]
    else if (on === 'road') all = [{ name: 'סוגר את הכביש', stand: at(w + 2.6, -90) }, { name: 'סוגר את המדרכה', stand: at(w / 2, -90) }]
    else all = [{ name: 'ליד הקיר', stand: at(this.atWall(), 0) }, { name: 'ליד הכביש', stand: at(this.atKerb(), v.front ? 0 : 180) }]
    if (on !== 'path' && on !== 'road' && !v.front) {
      const p = { t: w / 2, turn: 0, size: 1, s: 0 }
      // the turn depends on the place and the place on the turn
      for (let i = 0; i < 2; i++) (p.s = this.near(p, -Infinity)), (p.turn = this.facing(p))
      all = [...(host ? all.slice(0, 1) : all), { name: `${whole}עם החזית אלינו`, stand: p }]
    }
    if (host?.kind === 'fence') all.unshift({ name: 'על הגדר שבתמונה', stand: at(this.atWall({ size: 1, bare: true }), 0, -Infinity, true), on: true })
    else if (host && found.length) all.unshift({ name: found.length > 1 ? `על ${found.length} ה${host.many} שבתמונה` : `על ה${host.one} שבתמונה`, stand: this.on(found), on: true })
    return all
  }
  /** on the posts of the picture */
  on = (posts: Post[]): Stand => ({ s: posts[0]?.s ?? 3, t: posts[0]?.t ?? 1, turn: this.item === 207 && !this.view?.front ? 180 : 0, size: 1, posts })
  /** the nearest place along the street from which all of it is in the picture, and not larger than half of it */
  private near(p: Stand, from: number) {
    const v = this.view!
    const q = new THREE.Vector3()
    let best = { s: v.front ? 0 : Math.max(from, 5), bad: Infinity }
    const box = p.bare ? this.bare.box : this.box
    // facing the wall there is only right and left: from the middle outwards
    const [first, last] = v.front ? [0, 10] : [Math.max(from, 1.2), Math.max(from + 8, 16)]
    for (let i = first; i < last; i += 0.2) {
      const s = v.front ? (Math.round(i * 5) % 2 ? -i : i) / 2 : i
      this.set({ ...p, s })
      let [x0, x1, y0, y1, behind] = [9, -9, 9, -9, false]
      for (let i = 0; i < 8; i++) {
        q.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : 0, i & 4 ? box.max.z : Math.max(box.min.z, this.backOf(p.bare)))
        this.kit!.group.localToWorld(q)
        if (q.clone().applyMatrix4(v.camera.matrixWorldInverse).z > -0.4) behind = true
        q.project(v.camera)
        ;[x0, x1, y0, y1] = [Math.min(x0, q.x), Math.max(x1, q.x), Math.min(y0, q.y), Math.max(y1, q.y)]
      }
      if (behind) continue
      const out = Math.max(0, -0.94 - x0) + Math.max(0, x1 - 0.94) + Math.max(0, -0.94 - y0) + Math.max(0, y1 - 0.98)
      if (out === 0 && x1 - x0 < 1.1) return s
      if (out < best.bad - 0.02) best = { s, bad: out }
    }
    return best.s
  }
  private set(p: Stand) {
    const [v, g] = [this.view!, this.kit!.group]
    for (const h of this.hosts) h.visible = !p.bare
    if (this.worn) this.scene.remove(this.worn.see, this.worn.hide)
    this.worn = null
    g.visible = !p.posts
    if (p.posts) {
      this.worn = dress(this.item, this.kit!, p, v, this.hidden, this.shade)
      this.scene.add(this.worn.see, this.worn.hide)
      this.side.visible = false
      const c = pointOf(v, p.posts[0]?.s ?? 3, p.posts[0]?.t ?? 1)
      this.floor.position.set(c.x, 0, c.z)
      this.deck.position.copy(this.floor.position)
      return
    }
    pointOf(v, p.s, p.t, g.position)
    g.position.y = -(this.fits.sink ?? 0) * p.size + (p.lift ?? 0)
    g.rotation.y = Math.atan2(v.across.x, v.across.z) + (p.turn * Math.PI) / 180
    g.scale.set(p.mirror ? -p.size : p.size, p.size, p.size)
    g.updateMatrixWorld(true)
    this.side.position.copy(pointOf(v, p.s, 0.004))
    this.side.rotation.y = Math.atan2(v.across.x, v.across.z)
    this.side.visible = (this.fits.on === 'wall' || !!p.bare) && p.turn === 0 && Math.abs(p.t - this.atWall(p)) < 0.3
    this.floor.position.set(g.position.x, 0, g.position.z)
    this.deck.position.copy(this.floor.position)
  }
  /** metres across the sidewalk that it takes, from the wall: what is left on both its sides */
  room(p: Stand): { free: number; over: number; taken: number } {
    const w = this.view?.width ?? 0
    const [c, n] = [Math.cos((p.turn * Math.PI) / 180), Math.sin((p.turn * Math.PI) / 180)]
    if (this.fits.on === 'path') return { free: w, over: 0, taken: 0 }
    if (p.posts) {
      if (!p.posts.length) return { free: w, over: 0, taken: 0 }
      const r = (q: Post) => (this.item === 207 ? 0.25 : this.item === 1 ? 0.19 : (q.d * 0.73)) * p.size
      const [a, b] = [Math.min(...p.posts.map((q) => q.t - r(q))), Math.max(...p.posts.map((q) => q.t + r(q)))]
      return { free: Math.max(0, Math.min(w, a), w - Math.max(0, b)), over: 0, taken: b - a }
    }
    // overhead one walks under it
    if ((p.lift ?? 0) + (p.bare ? this.bare.box : this.box).min.y * p.size > 2.1) return { free: w, over: 0, taken: 0 }
    const bulk = p.bare ? this.bare.bulk : this.bulk
    const back = this.fits.back ?? -Infinity
    const ts = [bulk.min.x, bulk.max.x].flatMap((x) => [Math.max(back, bulk.min.z), bulk.max.z].map((z) => p.t + (z * c - x * n) * p.size))
    const [a, b] = [Math.min(...ts), Math.max(...ts)]
    const free = Math.max(0, Math.min(w, a), w - Math.max(0, b))
    return { free, over: Math.max(0, b - w), taken: Math.max(0, Math.min(w, b) - Math.max(0, a)) }
  }
  /** what a finger on the picture holds: where it is on the ground */
  ground = (at: P2) => (this.view ? groundAt(this.view, at) : null)
  /** the same on the upright plane that it stands in: along, and how high */
  rise = (at: P2, t: number) => (this.view ? upAt(this.view, at, t) : null)
  /** whether a finger there is on the installation */
  hits(at: P2, bare?: boolean) {
    if (!this.view || !this.kit) return false
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(at[0] * 2 - 1, 1 - at[1] * 2), this.view.camera)
    const inv = this.kit.group.matrixWorld.clone().invert()
    return ray.ray.applyMatrix4(inv).intersectsBox((bare ? this.bare.box : this.box).clone().expandByScalar(0.12))
  }

  private show(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.page.material = m
    this.three.setRenderTarget(to)
    this.three.render(this.page, this.blank)
  }
  private sizeTo(long: number) {
    const k = Math.min(1, long / Math.max(this.size.w, this.size.h))
    const [w, h] = [Math.round(this.size.w * k), Math.round(this.size.h * k)]
    this.three.setPixelRatio(1)
    this.three.setSize(w, h, false)
    this.rt.setSize(w, h)
    return [w, h]
  }
  /** the picture alone, for the lines that are laid over it */
  plain(long = 1400) {
    if (!this.photo) return
    this.run++
    this.sizeTo(long)
    const m = flat('uniform sampler2D photo; void main() { gl_FragColor = vec4(pow(texture2D(photo, at).rgb, vec3(1.0 / 2.2)), 1.0); }', { photo: { value: this.photo } })
    this.show(m, null)
    m.dispose()
  }
  /** the pencil sketch, at once */
  draw(p: Stand, long = 1400) {
    if (!this.view || !this.photo || !this.kit) return
    this.run++
    const [w, h] = this.sizeTo(long)
    this.set(p)
    this.floor.visible = this.side.visible = false
    this.sun.castShadow = false
    this.aim(new THREE.Vector3(-0.4, 0.8, 0.45).applyQuaternion(this.view.camera.quaternion).setY(0.8))
    this.sun.color.set('#ffffff')
    this.sun.intensity = 1.5
    this.dome.intensity = 2
    this.three.setRenderTarget(this.rt)
    this.three.clear()
    this.three.render(this.scene, this.view.camera)
    const u = this.sketch.uniforms
    u.photo.value = this.photo
    u.model.value = this.rt.texture
    u.deep.value = this.rt.depthTexture
    u.px.value.set(1 / w, 1 / h)
    this.show(this.sketch, null)
    this.sun.castShadow = true
    this.floor.visible = true
  }
  private aim(d: THREE.Vector3) {
    const b = this.worn ? new THREE.Box3().setFromObject(this.worn.see) : new THREE.Box3().copy(this.box).applyMatrix4(this.kit!.group.matrixWorld)
    if (b.isEmpty()) b.set(new THREE.Vector3(-1, 0, -4), new THREE.Vector3(1, 1, -2))
    const [c, r] = [b.getCenter(new THREE.Vector3()), b.getSize(new THREE.Vector3()).length() / 2 + 0.4]
    this.sun.target.position.copy(c)
    this.sun.position.copy(c).addScaledVector(d.normalize(), 14)
    const s = this.sun.shadow.camera
    ;[s.left, s.right, s.top, s.bottom, s.near, s.far] = [-r, r, r, -r, 14 - r, 14 + r * 2.5]
    s.updateProjectionMatrix()
  }
  /** the render: `SAMPLES` pictures, a few to a frame, and then the whole as a JPEG. null: something else was asked for meanwhile */
  async render(p: Stand, light: Light, told: (k: number) => void, long = 2400): Promise<Blob | null> {
    if (!this.view || !this.photo || !this.kit) return null
    const mine = ++this.run
    const [w, h] = this.sizeTo(long)
    this.set(p)
    const sum = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false })
    const lay = flat('uniform sampler2D one; uniform float k; void main() { gl_FragColor = texture2D(one, at) * k; }', { one: { value: this.rt.texture }, k: { value: 1 / SAMPLES } }, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation })
    const camera = this.view.camera.clone()
    const [floor, side] = [this.floor.material, this.side.material]
    const ways: Record<Light, number[] | null> = { soft: null, left: [-0.75, 0.85, 0.25], right: [0.75, 0.85, 0.25], back: [-0.25, 0.8, 0.8], front: [0.2, 0.8, -0.75] }
    const flatWay = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-this.view.along.x, -this.view.along.z))
    const [d, u, v] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    // what hangs on a wall is in the shade of that wall when the sun is behind it
    const sun = ways[light] && d.set(...(ways[light] as [number, number, number])).applyQuaternion(flatWay)
    const from = sun && (this.fits.on === 'wall' || !!p.bare) && !p.turn && sun.dot(this.view.across) < 0.05 ? null : ways[light]
    // points that fill a square evenly, however many of them there are
    const even = (i: number): P2 => [(0.5 + i * 0.7548776662) % 1, (0.5 + i * 0.5698402910) % 1]
    this.three.setRenderTarget(sum)
    this.three.clear()
    try {
      for (let i = 0; i < SAMPLES; i++) {
        const sunny = !!from && i % 3 !== 2
        const [a, b] = even(!from ? i : sunny ? i - Math.floor(i / 3) : Math.floor(i / 3))
        if (sunny) {
          // the sun is not a point: its shadow is sharp at the foot of a thing and soft at its head
          d.set(...(from as [number, number, number])).normalize()
          u.set(0, 1, 0).cross(d).normalize()
          v.copy(d).cross(u)
          const [r, q] = [0.022 * Math.sqrt(a), b * Math.PI * 2]
          d.addScaledVector(u, r * Math.cos(q)).addScaledVector(v, r * Math.sin(q))
          this.sun.color.set('#FFF1DC')
          this.sun.intensity = 5.4
          this.dome.intensity = 0.42
        } else {
          // the sky, as much of it as each place sees: more from above
          const [r, q] = [Math.sqrt(a * 0.97), b * Math.PI * 2]
          d.set(r * Math.cos(q), Math.sqrt(1 - r * r), r * Math.sin(q))
          this.sun.color.set('#E9F0F8')
          this.sun.intensity = from ? 2.4 : 3.3
          this.dome.intensity = from ? 0.42 : 0.6
        }
        floor.opacity = side.opacity = sunny ? 0.88 : from ? 0.95 : 0.7
        this.aim(d.applyQuaternion(flatWay))
        const [x, y] = even(i + 7)
        camera.setViewOffset(w, h, x - 0.5, y - 0.5, w, h)
        this.three.setRenderTarget(this.rt)
        this.three.clear()
        this.three.render(this.scene, camera)
        this.show(lay, sum)
        if (i % 3 === 2) {
          told((i + 1) / SAMPLES)
          await new Promise((f) => setTimeout(f, 0))
          if (this.run !== mine) return null
        }
      }
      const end = flat(TOGETHER, { photo: { value: this.photo }, model: { value: sum.texture }, tint: { value: this.look.tint }, gain: { value: this.look.gain }, grain: { value: this.look.grain } })
      this.show(end, null)
      end.dispose()
      return await new Promise<Blob | null>((f) => this.canvas.toBlob(f, 'image/jpeg', 0.93))
    } finally {
      sum.dispose()
      lay.dispose()
    }
  }
  /** a small copy of what is on the canvas now */
  small(wide = 480) {
    const c = document.createElement('canvas')
    ;[c.width, c.height] = [wide, Math.round((wide * this.size.h) / this.size.w)]
    c.getContext('2d')!.drawImage(this.canvas, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.82)
  }
  end() {
    this.run++
    this.unlight()
    for (const t of [this.photo, this.rt, this.sketch, this.hidden, this.shade]) t?.dispose()
    this.three.dispose()
    this.three.forceContextLoss()
  }
}
