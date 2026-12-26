// The neighbourhood in its lightest form: every house at its own outline and height, the roads, the gardens and the trees, and
// nothing else. The film before the walk is taken in it while the street itself is being made, and later it stands wherever the
// walk is not: what is far away needs no more than this.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2, Plan, Street } from '../find/api'
import { inside, metresIn } from './ground'
import { bare } from './school'
import { roll } from './stagehand'

/** as much of the ground as the light form needs: outlines, and nothing worked out from them */
export function sketch(plan: Plan, real: Street) {
  const to = metresIn(plan.frame)
  const rings = (all: P2[][][]) => all.map((r) => r.map((q) => q.map(to)))
  const houses = plan.base.buildings.map((b) => b.ring.map(to))
  const school = real.ground.school && { ring: real.ground.school.ring.map(to) }
  const ours = houses.map((r) => !!school && r.length > 3 && inside([r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length], school.ring))
  return { to, houses, ours, school, road: rings(real.ground.road), paved: rings(real.ground.paved), gardens: plan.base.green.map((g) => g.ring.map(to)).filter((r) => r.length > 3) }
}
type Sketch = Pick<ReturnType<typeof sketch>, 'to' | 'houses' | 'ours'>
const WALLS = ['#F1ECE0', '#E9E2D3', '#F5F1E8', '#E3DACA', '#EDE6DC', '#DDD6CA']
let paper: THREE.CanvasTexture | null = null
/** four by four windows of a house, 3.4 by 3.1 metres each, no two of them alike */
const FOUR = 4
function windows() {
  if (paper) return paper
  const c = document.createElement('canvas')
  c.width = c.height = 128 * FOUR
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, c.width, c.height)
  for (let i = 0; i < FOUR * FOUR; i++) {
    const [x, y, a, b] = [(i % FOUR) * 128, Math.floor(i / FOUR) * 128, roll(i + 0.3), roll(i + 0.7)]
    const put = (f: string, u: number, v: number, w: number, h: number) => ((g.fillStyle = f), g.fillRect(x + u, y + v, w, h))
    const wide = a > 0.68
    const [l, w, t, h] = a < 0.2 ? [48, 30, 36, 30] : wide ? [14, 100, 30, 62] : [34, 60, 36, 48]
    put('#66737C', l, t, w, h)
    put('#8A98A0', l + w * 0.52, t + 3, w * 0.4, h - 6)
    // the shutter of each hangs where its owner left it
    if (a >= 0.2) put(['#DCD6C8', '#CFC9BC', '#B9B6AE'][i % 3], l, t, w * (b > 0.5 ? 1 : 0.5), h * (0.1 + 0.8 * roll(i + 0.9) ** 1.5))
    put('#CFC8BB', l - 5, t + h, w + 10, 5)
    if (wide) put('#D9D2C4', 6, 92, 116, 24), put('rgba(60,56,50,0.35)', 6, 116, 116, 5)
    else if (b > 0.45) put('#E6E4DE', l + 8, t + h + 8, 26, 17), put('#7F8584', l + 12, t + h + 11, 12, 11)
    // what ran down from the sill
    g.fillStyle = 'rgba(104,94,80,0.16)'
    for (let j = 0; j < 4; j++) g.fillRect(x + l + roll(i + j * 0.21) * w, y + t + h + 5, 3 + roll(i + j) * 5, 12 + roll(i * 3 + j) * 22)
    put('rgba(120,112,100,0.28)', 0, 122, 128, 4)
  }
  paper = new THREE.CanvasTexture(c)
  paper.wrapS = paper.wrapT = THREE.RepeatWrapping
  paper.colorSpace = THREE.SRGBColorSpace
  paper.anisotropy = 4
  return paper
}
const pen = () => new THREE.MeshLambertMaterial({ map: windows(), vertexColors: true })

/** a triangle on the ground, turned to look up */
const up = (r: P2[], [a, b, c]: number[]) => ((r[b][0] - r[a][0]) * (r[c][1] - r[a][1]) - (r[b][1] - r[a][1]) * (r[c][0] - r[a][0]) > 0 ? [a, c, b] : [a, b, c])

/** the houses as blocks. `high` gives a house its height; without it, by its floors */
export function blocks(plan: Plan, land: Sketch, high?: Map<number, number>, ours = true) {
  const [p, n, u, c]: number[][] = [[], [], [], []]
  const colour = new THREE.Color()
  land.houses.forEach((ring, i) => {
    if (ring.length < 3 || (!ours && land.ours[i])) return
    const h = high?.get(i) ?? Math.max(1, plan.base.buildings[i].floors ?? 3) * 3.1 + 1
    colour.set(land.ours[i] ? '#F6C3D9' : WALLS[Math.floor(roll(i) * WALLS.length)])
    const turn = Math.sign(ring.reduce((a, q, j) => a + q[0] * ring[(j + 1) % ring.length][1] - ring[(j + 1) % ring.length][0] * q[1], 0)) || 1
    ring.forEach((a, j) => {
      const b = ring[(j + 1) % ring.length]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (long < 0.05) return
      const out = [((b[1] - a[1]) / long) * turn, (-(b[0] - a[0]) / long) * turn]
      const wide = Math.max(1, Math.round(long / 3.4)) * (long > 2.4 ? 1 : 0)
      const tall = Math.max(1, Math.round(h / 3.1))
      const face: [P2, number, number][] = [[a, 0, 0], [b, 1, 0], [b, 1, 1], [a, 0, 0], [b, 1, 1], [a, 0, 1]]
      // the side that is seen is the outer one
      for (const [q, x, y] of turn > 0 ? face.reverse() : face) {
        p.push(q[0], y * h, q[1])
        n.push(out[0], 0, out[1])
        u.push((x * wide + (wide ? Math.floor(roll(i * 1.3 + j) * FOUR) : 0.02)) / FOUR, (y * tall + Math.floor(roll(i * 2.1 + j + 0.4) * FOUR)) / FOUR)
        c.push(colour.r, colour.g, colour.b)
      }
    })
    for (const t of THREE.ShapeUtils.triangulateShape(ring.map((q) => new THREE.Vector2(...q)), [])) for (const j of up(ring, t)) {
      p.push(ring[j][0], h, ring[j][1])
      n.push(0, 1, 0)
      u.push(0.005, 0.12)
      c.push(colour.r * 0.96, colour.g * 0.95, colour.b * 0.92)
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
  return new THREE.Mesh(g, pen())
}
/** the trees as crowns on their stems */
export function crowns(real: Street, land: Sketch, id: string) {
  const paint = (g: THREE.BufferGeometry, a: string) => {
    const [o, k] = [g.index ? g.toNonIndexed() : g, new THREE.Color(a)]
    o.deleteAttribute('uv')
    o.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: o.getAttribute('position').count }, () => [k.r, k.g, k.b]).flat(), 3))
    return o
  }
  const g = mergeGeometries([paint(new THREE.IcosahedronGeometry(2.5, 1).scale(1, 0.8, 1).translate(0, 5, 0), '#5E8347'), paint(new THREE.CylinderGeometry(0.16, 0.22, 3.4, 5, 1, true).translate(0, 1.7, 0), '#8A7258')])
  const at = real.trees.map((t) => land.to(t.at)).filter((p) => !bare(id, p))
  const o = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }), Math.max(1, at.length))
  o.count = at.length
  const [m, q, up] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0)]
  const k = new THREE.Color()
  at.forEach((p, i) => {
    const s = 0.72 + roll(i + 5) * 0.6
    o.setMatrixAt(i, m.compose(new THREE.Vector3(p[0], 0, p[1]), q.setFromAxisAngle(up, roll(i) * 6.28), new THREE.Vector3(s, s * (0.9 + roll(i + 9) * 0.3), s)))
    o.setColorAt(i, k.setHSL(0, 0, 0.86 + roll(i + 3) * 0.14))
  })
  return o
}
const flat = (all: P2[][][], colour: string, y: number) => {
  const shapes = all.filter((r) => r[0]?.length > 2).map((rings) => {
    const s = new THREE.Shape(rings[0].map((q) => new THREE.Vector2(q[0], -q[1])))
    s.holes.push(...rings.slice(1).filter((r) => r.length > 2).map((r) => new THREE.Path(r.map((q) => new THREE.Vector2(q[0], -q[1])))))
    return s
  })
  return new THREE.Mesh(new THREE.ShapeGeometry(shapes).rotateX(-Math.PI / 2).translate(0, y, 0), new THREE.MeshLambertMaterial({ color: colour, side: THREE.DoubleSide }))
}

const ease = (x: number) => x * x * (3 - 2 * x)
/** the film: once round the school, then over the way she will walk, back to her door */
export class Flight {
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(46, 1, 1, 1600)
  private town: THREE.Object3D[]
  private line: THREE.Mesh
  private path: P2[] | null = null
  private since = 0
  private heart: THREE.Vector3
  private wide: number
  private last = 0
  /** seconds since it began, and since the street was ready */
  t = 0
  private down = -1
  private calm: boolean
  constructor(plan: Plan, real: Street, calm: boolean) {
    const land = sketch(plan, real)
    const ring = land.school?.ring ?? [[0, 0] as P2]
    this.heart = new THREE.Vector3(ring.reduce((a, p) => a + p[0], 0) / ring.length, 0, ring.reduce((a, p) => a + p[1], 0) / ring.length)
    this.wide = Math.max(28, ...ring.map((p) => Math.hypot(p[0] - this.heart.x, p[1] - this.heart.z)))
    this.calm = calm
    const { scene } = this
    scene.background = new THREE.Color('#D6E6EF')
    scene.fog = new THREE.Fog('#E2E6E2', 260, 900)
    const sun = new THREE.DirectionalLight('#FFF0D2', 2.6)
    sun.position.set(-0.62, 0.86, 0.62)
    scene.add(new THREE.HemisphereLight('#E6F0FA', '#D8C8A8', 1.9), sun)
    const ground = new THREE.Mesh(new THREE.CircleGeometry(1500, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#E7DECB' }))
    this.town = [blocks(plan, land), crowns(real, land, plan.school.id)]
    for (const o of this.town) o.frustumCulled = false
    this.line = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#E2691B', side: THREE.DoubleSide }))
    this.line.frustumCulled = false
    scene.add(ground, flat(land.paved, '#D9CFBE', 0.06), flat(land.gardens.map((r) => [r]), '#A9BE86', 0.1), ...(land.school ? [flat([[land.school.ring]], '#FBE58B', 0.14)] : []), flat(land.road, '#8E8F92', 0.18), ...this.town, this.line)
  }
  /** the way she will walk, as soon as it is found: it is drawn as it is flown over */
  along(path: P2[]) {
    this.path = path
    this.since = Math.max(1.8, this.t)
    const p: number[] = []
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1], path[i]]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const [x, z] = [(-(b[1] - a[1]) / long) * 1.1, ((b[0] - a[0]) / long) * 1.1]
      p.push(a[0] + x, 0.3, a[1] + z, a[0] - x, 0.3, a[1] - z, b[0] + x, 0.3, b[1] + z, b[0] + x, 0.3, b[1] + z, a[0] - x, 0.3, a[1] - z, b[0] - x, 0.3, b[1] - z)
    }
    this.line.geometry.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  }
  /** the street is ready: down to her */
  land() {
    if (this.down < 0) this.down = this.t
  }
  /** false when it has come down */
  take(three: THREE.WebGLRenderer, now: number, to: THREE.PerspectiveCamera) {
    const dt = Math.min(0.05, this.last ? (now - this.last) / 1000 : 0)
    this.last = now
    this.t += dt
    const { heart, wide, t, camera } = this
    const path = this.path ?? [[heart.x, heart.z] as P2, [heart.x + 1, heart.z] as P2]
    const up = this.calm ? 1 : Math.min(1, t / 1.5)
    for (const o of this.town) o.scale.y = Math.max(0.01, 1 - Math.pow(1 - up, 3))
    // over the school, and round it
    const tall = to.aspect < 1 ? 1.45 : 1
    const a = 0.7 + (this.calm ? 0 : t * 0.16)
    const r = Math.max(70, wide * 1.7) * tall
    const eye = new THREE.Vector3(heart.x + Math.sin(a) * r, r * 0.85, heart.z + Math.cos(a) * r)
    const aim = heart.clone().setY(4)
    // then over the whole way, from its end to its beginning, and there it waits in a slow turn
    const over = !this.path ? 0 : this.calm ? 1 : ease(Math.min(1, Math.max(0, (t - this.since) / 4.2)))
    const s = Math.round((path.length - 1) * (1 - over))
    const q = path[s]
    const ahead = path[Math.min(path.length - 1, s + 40)]
    const way = Math.atan2(ahead[0] - q[0], ahead[1] - q[1])
    const b = way + Math.PI + (this.calm ? 0 : Math.sin((t - 6) * 0.22) * 0.5 * over)
    const [out, high] = [46 * tall, (34 + 12 * (1 - over)) * tall]
    const join = ease(Math.min(1, over * 2.4))
    eye.lerp(new THREE.Vector3(q[0] + Math.sin(b) * out, high, q[1] + Math.cos(b) * out), join)
    aim.lerp(new THREE.Vector3(q[0] + Math.sin(way) * 12, 2, q[1] + Math.cos(way) * 12), join)
    // and down to her
    const k = this.down < 0 ? 0 : this.calm ? 1 : ease(Math.min(1, Math.max(0, (t - Math.max(this.down, this.since + 1.6)) / 1.5)))
    const see = new THREE.Vector3(0, 0, -6).applyQuaternion(to.quaternion).add(to.position)
    eye.lerp(to.position, k)
    aim.lerp(see, k)
    camera.fov = 46 + (to.fov - 46) * k
    camera.aspect = to.aspect
    camera.updateProjectionMatrix()
    camera.position.copy(eye)
    camera.lookAt(aim)
    const n = path.length - 1
    this.line.geometry.setDrawRange(Math.floor((s / n) * n) * 6, Infinity)
    this.line.visible = !!this.path
    three.setRenderTarget(null)
    three.render(this.scene, camera)
    // the rest of the way down the street itself comes in
    return k < 0.62
  }
  dispose() {
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      for (const x of m.material ? [m.material].flat() : []) x.dispose()
    })
  }
}
