// The two ways to wait at a crossing: a square that weighs whoever stands on it, and a hopscotch that ends in a song.
// Both lie on the pavement behind the kerb: the road is at +z, the child comes from -z.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Kit } from '../kit'
import { pole, wear } from './wear'
import { matter, type Matter } from '../matter'
import { man } from '../stagehand'
import { FLAT } from '../flat'

type V3 = [number, number, number]
const TAU = Math.PI * 2
/** the middle of the place where one waits, before the kerb. The walk stops exactly there */
const WAIT = -0.85
const YELLOW = '#F2BE22'
const RED = '#C3271F'
const WARM = '#FFC56B'
const GO = '#4FD98A'
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => ((v = clamp((v - a) / (b - a), 0, 1)), v * v * (3 - 2 * v))
const hash = (n: number) => ((n = Math.sin(n * 127.1 + 11.7) * 43758.5453), n - Math.floor(n))
const noise = (x: number, y: number) => {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [a, b] = [x - i, y - j].map((v) => v * v * (3 - 2 * v))
  const h = (p: number, q: number) => hash((i + p) * 1.31 + (j + q) * 57.7)
  return (h(0, 0) * (1 - a) + h(1, 0) * a) * (1 - b) + (h(0, 1) * (1 - a) + h(1, 1) * a) * b
}

// ---- road paint

/** the sole and the heel of a child's shoe, about its own middle: 1 inside */
const sole = (x: number, y: number) => ((x / 0.036) ** 2 + ((y - 0.035) / 0.056) ** 2 < 1 || (x / 0.028) ** 2 + ((y + 0.062) / 0.033) ** 2 < 1 ? 1 : 0)
const sheets = new Map<string, THREE.CanvasTexture>()
/** Thermoplastic paint, w by d metres: grit in it, its edge a little broken, thin where it is walked on. What shows through
 *  the chips is whatever lies under it: the paving, or the steel of the plate. */
const paint = (name: string, w: number, d: number, colour: string, o: { feet?: boolean; bare?: string; seed: number }) => {
  const had = sheets.get(name)
  if (had) return had
  const per = 170
  const [W, H] = [Math.round(w * per), Math.round(d * per)]
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [W, H]
  const g = c.getContext('2d', FLAT)!
  const px = g.createImageData(W, H)
  const rgb = (s: string) => ((n) => [n >> 16, (n >> 8) & 255, n & 255])(parseInt(s.slice(1), 16))
  const [ink, bare] = [rgb(colour), rgb(o.bare ?? '#000000')]
  const { seed } = o
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      const [x, y] = [i / per, j / per]
      const edge = Math.min(x, w - x, y, d - y)
      const [big, mid, fine] = [noise(x * 5 + seed, y * 5), noise(x * 26, y * 26 + seed), noise(x * 95 + seed, y * 95)]
      // broken at the rim, and here and there a flake
      const chip = Math.max(smooth(0.02, 0, edge + (mid - 0.5) * 0.015 + (fine - 0.5) * 0.01), smooth(0.86, 0.9, mid * 0.7 + big * 0.34 + (fine - 0.5) * 0.1))
      const grit = hash(i * 1.7 + j * 311.3 + seed)
      let tone = 0.9 + (big - 0.5) * 0.12 + (mid - 0.5) * 0.07 + (fine - 0.5) * 0.12 + (grit > 0.94 ? 0.12 : grit < 0.07 ? -0.14 : 0)
      const at = (j * W + i) * 4
      let col = ink
      if (o.feet) {
        const [u, v] = [x - w / 2, d / 2 - y]
        const lean = (k: number) => sole((u - k * 0.075) * Math.cos(k * 0.12) + v * Math.sin(k * 0.12), v * Math.cos(k * 0.12) - (u - k * 0.075) * Math.sin(k * 0.12))
        if ((lean(1) || lean(-1)) && fine * 0.6 + mid * 0.5 < 0.72) (col = [246, 240, 228]), (tone = 0.92 + (tone - 0.9) * 0.6)
      }
      for (let k = 0; k < 3; k++) px.data[at + k] = clamp(o.bare ? col[k] * tone * (1 - chip) + bare[k] * (0.85 + fine * 0.3) * chip : col[k] * tone, 0, 255)
      px.data[at + 3] = o.bare ? 255 : (1 - chip) * 250
    }
  g.putImageData(px, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  // the picture lies once over the whole of it; the grit underneath repeats by the metre
  t.channel = 1
  sheets.set(name, t)
  return t
}
/** a painted patch lying on y=0 */
const patch = (w: number, d: number) => {
  const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2)
  const uv = g.getAttribute('uv')
  g.setAttribute('uv1', uv.clone())
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / 0.45, (uv.getY(i) * d) / 0.45)
  return g
}
const painted = (map: THREE.Texture, glow: string, over: boolean) => {
  const m = matter('rubber', '#ffffff').clone()
  m.color.set('#ffffff')
  m.map = map
  m.roughnessMap = null
  m.roughness = 0.82
  m.normalScale.setScalar(0.7)
  m.emissive.set(glow)
  m.emissiveIntensity = 0
  if (over) Object.assign(m, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })
  return m
}

// ---- small helpers

/** still parts of one stuff and one colour become one body */
class Heap {
  private all = new Map<string, { of: Matter; colour: string; g: THREE.BufferGeometry[] }>()
  put(of: Matter, colour: string, g: THREE.BufferGeometry) {
    const key = of + colour
    if (!this.all.has(key)) this.all.set(key, { of, colour, g: [] })
    this.all.get(key)!.g.push(g.index ? g.toNonIndexed() : g)
    return this
  }
  /** a box standing on y */
  box(of: Matter, colour: string, w: number, h: number, d: number, x: number, y: number, z: number, round = 0.004) {
    const r = Math.min(round, Math.min(w, h, d) * 0.45)
    return this.put(of, colour, (r > 0.0015 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d)).translate(x, y + h / 2, z))
  }
  tube(of: Matter, colour: string, r: number, h: number, x: number, y: number, z: number, top = r, sides = 28) {
    return this.put(of, colour, new THREE.CylinderGeometry(top, r, h, sides).translate(x, y + h / 2, z))
  }
  down(k: Kit, to: THREE.Object3D) {
    for (const p of this.all.values()) to.add(k.solid(mergeGeometries(p.g), p.colour, [0, 0, 0], { of: p.of }))
  }
}
/** a lamp of its own light: how bright is only its colour */
const lamp = () => new THREE.MeshBasicMaterial({ color: '#ffffff' })
/** sand and dust that jump off the ground and fall back */
const dust = (k: Kit, to: THREE.Object3D, n = 44) => {
  const m = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshLambertMaterial({ color: '#CDB78F' }), n)
  m.frustumCulled = false
  m.raycast = () => {}
  const p = new Float32Array(n * 6)
  const life = new Float32Array(n)
  const m4 = new THREE.Matrix4()
  let next = 0
  let moving = 1
  to.add(m)
  let was = 0
  k.ticks.push((t) => {
    const dt = clamp(t - was, 0, 0.05)
    was = t
    if (!moving) return
    moving = 0
    for (let i = 0; i < n; i++) {
      const j = i * 6
      if (life[i] > 0) {
        moving = 1
        life[i] -= dt
        p[j + 4] -= 9.8 * dt
        for (let q = 0; q < 3; q++) p[j + q] += p[j + 3 + q] * dt
        if (p[j + 1] < 0.006) (p[j + 1] = 0.006), (p[j + 4] *= -0.25), (p[j + 3] *= 0.5), (p[j + 5] *= 0.5)
      }
      const r = life[i] > 0 ? (0.0045 + hash(i) * 0.006) * Math.min(1, life[i] * 4) : 0
      m.setMatrixAt(i, m4.makeRotationY(i + t * 5).scale(ax.set(r, r, r)).setPosition(p[j], p[j + 1], p[j + 2]))
    }
    m.instanceMatrix.needsUpdate = true
  })
  /** `at` gives a place for each grain, `much` how hard it was hit */
  return (count: number, at: (i: number) => V3, much: number) => {
    moving = 1
    for (let c = 0; c < count; c++) {
      const i = next++ % n
      const [x, y, z] = at(c)
      p.set([x, y, z, (hash(next * 3.1) - 0.5) * 0.7 * much, (0.75 + hash(next * 5.3) * 1.05) * much, (hash(next * 7.7) - 0.5) * 0.7 * much], i * 6)
      life[i] = 0.55 + hash(next) * 0.5
    }
  }
}
const ax = new THREE.Vector3()
/** somewhere along the rim of a square of half `r` */
const rim = (i: number, r: number, z: number): V3 => {
  const [a, u] = [i % 4, (hash(i * 9.1 + 2) - 0.5) * 2 * r]
  return a === 0 ? [u, 0.012, z - r] : a === 1 ? [u, 0.012, z + r] : a === 2 ? [-r, 0.012, z + u] : [r, 0.012, z + u]
}

/** the two lamps for whoever walks: black, round, each under its hood, facing -z */
const lights = (k: Kit, to: THREE.Object3D, y: number, z: number, shell: string) => {
  const h = new Heap()
  h.box('enamel', shell, 0.31, 0.64, 0.17, 0, y, z, 0.03)
  for (const i of [0, 1]) {
    const c = y + 0.47 - i * 0.3
    h.put('enamel', shell, new THREE.TorusGeometry(0.112, 0.012, 8, 32).translate(0, c, z - 0.086))
    // the hood: a sheet bent over the upper half of the lamp
    const hood = new THREE.CylinderGeometry(0.121, 0.121, 0.17, 24, 1, true, -Math.PI * 0.62, Math.PI * 1.24).rotateX(Math.PI / 2)
    h.put('enamel', shell, mergeGeometries([hood.toNonIndexed().translate(0, c, z - 0.16), inside(hood).translate(0, c, z - 0.16)]))
    h.put('enamel', '#1B1917', new THREE.CircleGeometry(0.108, 32).rotateY(Math.PI).translate(0, c, z - 0.087))
  }
  h.down(k, to)
  const men = [false, true].map((walking, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.19).rotateY(Math.PI).translate(0, y + 0.47 - i * 0.3, z - 0.09), new THREE.MeshBasicMaterial({ map: man(walking), transparent: true }))
    m.raycast = () => {}
    to.add(m)
    return m.material
  })
  const [off, stop, go] = ['#2E2A27', '#FF4433', '#43E88B'].map((c) => new THREE.Color(c))
  return (green: boolean) => (men[0].color.copy(green ? off : stop), men[1].color.copy(green ? go : off))
}
/** the same sheet seen from its other side */
const inside = (g: THREE.BufferGeometry) => {
  const o = g.toNonIndexed()
  for (const [name, a] of Object.entries(o.attributes) as [string, THREE.BufferAttribute][]) {
    const n = a.itemSize
    for (let i = 0; i < a.count; i += 3) for (let q = 0; q < n; q++) {
      const [p, r] = [a.array[(i + 1) * n + q], a.array[(i + 2) * n + q]]
      ;(a.array[(i + 1) * n + q] = r), (a.array[(i + 2) * n + q] = p)
    }
    if (name === 'normal') for (let i = 0; i < a.array.length; i++) a.array[i] *= -1
  }
  return o
}
/** what lies there: 2 pavement, 1 open ground, 0 a road, a bicycle lane or a house */
type Clear = (x: number, z: number) => number
type Step = { at: THREE.Vector2; m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; w: number; d: number }
/** The squares of paint, in a row that turns about the place where one waits. They glint when a foot comes down on them:
 *  there is glass in road paint. `on(i)` is called for a foot or a finger on the i-th. */
const hopscotch = (k: Kit, spots: { x: number; z: number; w: number; d: number; sheet: number; pale?: boolean }[], puff: ReturnType<typeof dust>, wide: number, from: number) => {
  const row = new THREE.Group()
  row.position.z = WAIT
  const steps: Step[] = spots.map(({ x, z, w, d, sheet, pale }) => {
    const colour = pale ? '#F0D27A' : YELLOW
    const m = new THREE.Mesh(patch(w, d), painted(paint(`${w}${d}${colour}${sheet}`, w, d, colour, { seed: sheet * 7.3 + 3 }), '#FFD75A', true))
    m.position.set(x, 0.004, z)
    m.receiveShadow = true
    m.renderOrder = 2
    row.add(m)
    return { at: new THREE.Vector2(x, z), m, w, d }
  })
  // where the pavement ends too soon it is widened, as the plan has it at crossings: cast concrete of the same tone
  const slab = new THREE.Group()
  const cast = new Heap()
  const far = Math.min(...spots.map((s) => s.z - s.d / 2)) - 0.14
  for (let i = 0; i < 2; i++) cast.box('concrete', '#A29B8F', wide, 0.05, (from - far) / 2 - 0.008, 0, -0.038, from - ((i + 0.5) * (from - far)) / 2, 0.006)
  cast.down(k, slab)
  row.add(slab)
  const glint = k.heat(steps.length, 0.75)
  k.ticks.push(() => steps.forEach((s, i) => (s.m.material.emissiveIntensity = glint[i] * glint[i] * 0.55)))
  const here = new THREE.Vector3()
  /** the square under a place of the lane, or -1 */
  const under = (x: number, z: number, more = 0.05) => {
    here.set(x, 0, z - WAIT).applyAxisAngle(ax.set(0, 1, 0), -row.rotation.y)
    return steps.findIndex((s) => s.m.visible && Math.abs(here.x - s.at.x) < s.w / 2 + more && Math.abs(here.z - s.at.y) < s.d / 2 + more)
  }
  const hit = (i: number, much = 1) => {
    glint[i] = 1
    const s = steps[i]
    const p = here.set(s.at.x, 0, s.at.y).applyAxisAngle(ax.set(0, 1, 0), row.rotation.y)
    const [x, z] = [p.x, p.z + WAIT]
    puff(9, (c) => [x + (hash(c * 3.7 + i) - 0.5) * 0.3, 0.008, z + (hash(c * 5.9 + i) - 0.5) * 0.26], 0.55 * much)
  }
  return {
    row, steps, glint, under, hit,
    /** the row turns with the pavement, and ends where the pavement does */
    lie: (bend: number, back: number, clear?: Clear) => {
      row.rotation.y = bend
      let ground = 2
      const fits = (x: number, z: number, w: number, d: number) => {
        let least = 2
        if (clear) for (const [a, b] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          const p = here.set(x + (a * w) / 2, 0, z + (b * d) / 2).applyAxisAngle(ax.set(0, 1, 0), bend)
          least = Math.min(least, clear(p.x, p.z + WAIT - back))
        }
        if (least) ground = Math.min(ground, least)
        return least > 0
      }
      let open = true
      for (const z of [...new Set(spots.map((s) => s.z))].sort((a, b) => b - a)) {
        const pair = steps.filter((_, i) => spots[i].z === z)
        const own = spots.filter((s) => s.z === z)
        // where the pavement is too narrow for two side by side there is one, in the middle
        const all = own.every((s) => fits(s.x, z, s.w, s.d))
        open &&= all || fits(0, z, own[0].w, own[0].d)
        pair.forEach((s, i) => {
          s.at.x = s.m.position.x = all ? own[i].x : 0
          s.m.visible = open && (all || !i)
        })
      }
      slab.visible = ground < 2 && steps[steps.length - 1].m.visible
      for (const s of steps) s.m.position.y = slab.visible ? 0.0145 : 0.004
    },
  }
}
/** who is on it: the walk tells where her feet are, in the station's own metres */
const feetOf = (k: Kit) => {
  const who = { x: 0, z: 99 }
  k.onPass.push((x: number, z?: number) => void (z !== undefined && ((who.x = x), (who.z = z))))
  return who
}
const clock = (k: Kit, t: number) => k.light ?? { go: t % 14 > 10, part: t % 14 > 10 ? 1 - ((t % 14) - 10) / 4 : 1 - (t % 14) / 10 }

export const CROSSING: Record<number, (k: Kit) => void> = {
  /** Three hops end on the red square. It is a scale: it gives under her, and the post counts what is left. */
  1(k) {
    const lane = k.add(new THREE.Group())
    const puff = dust(k, lane)
    const hops = hopscotch(k, [{ x: 0, z: -0.74, w: 0.58, d: 0.54, sheet: 1 }, { x: 0, z: -1.38, w: 0.58, d: 0.54, sheet: 2, pale: true }, { x: 0, z: -2.02, w: 0.58, d: 0.54, sheet: 3 }], puff, 0.94, -0.455)
    lane.add(hops.row)

    // ---- the scale: a steel frame let into the paving, a dark gap, and the plate in it on its four cells
    const [frame, gap, half] = [0.445, 0.425, 0.408]
    const still = new Heap()
    for (const s of [-1, 1]) {
      still.box('steel', '#A9ACA9', frame * 2, 0.012, 0.02, 0, 0, WAIT + s * (frame - 0.01), 0.002)
      still.box('steel', '#A9ACA9', 0.02, 0.012, (frame - 0.02) * 2, s * (frame - 0.01), 0, WAIT, 0.002)
    }
    still.box('rubber', '#23201E', gap * 2, 0.002, gap * 2, 0, 0, WAIT, 0)
    still.down(k, lane)
    // the light in the gap: it is seen only as a line around the plate
    const line = lamp()
    const strips = [-1, 1].flatMap((s) => [new THREE.BoxGeometry(gap * 2 - 0.004, 0.002, 0.012).translate(0, 0.004, s * (gap - 0.009)), new THREE.BoxGeometry(0.012, 0.002, gap * 2 - 0.004).translate(s * (gap - 0.009), 0.004, 0)])
    lane.add(new THREE.Mesh(mergeGeometries(strips).translate(0, 0, WAIT), line))
    const plate = new THREE.Group()
    plate.position.z = WAIT
    lane.add(plate)
    const steel = new Heap().box('steel', '#B4B7B4', half * 2, 0.008, half * 2, 0, 0.006, 0, 0.002)
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      steel.tube('steel', '#D2D4D1', 0.0125, 0.002, x * (half - 0.04), 0.0135, z * (half - 0.04), 0.0115, 20)
      steel.tube('rubber', '#2A2725', 0.0052, 0.0006, x * (half - 0.04), 0.0155, z * (half - 0.04), 0.0052, 6)
    }
    steel.down(k, plate)
    const coat = new THREE.Mesh(patch(half * 2 - 0.012, half * 2 - 0.012), painted(paint('plate', half * 2 - 0.012, half * 2 - 0.012, RED, { feet: true, bare: '#A9ABA8', seed: 5 }), '#FF5038', false))
    coat.position.y = 0.0146
    coat.receiveShadow = true
    plate.add(coat)

    // ---- the light in the kerb, for whoever drives and whoever crosses: a milky line in its metal channel
    const n = 30
    const long = 2.7
    const kerb = new Heap()
    for (const s of [-1, 1]) kerb.box('steel', '#8E918F', long + 0.06, 0.012, 0.012, 0, 0, -0.1 + s * 0.041, 0.002).box('steel', '#8E918F', 0.02, 0.012, 0.07, s * (long / 2 + 0.02), 0, -0.1, 0.002)
    // a little proud of the stone, or the ribbed paving before it swallows it
    const sill = k.add(new THREE.Group())
    sill.position.y = 0.006
    kerb.down(k, sill)
    const led = new THREE.InstancedMesh(new THREE.BoxGeometry(long / n - 0.004, 0.009, 0.068), lamp(), n)
    for (let i = 0; i < n; i++) led.setMatrixAt(i, new THREE.Matrix4().setPosition((i - (n - 1) / 2) * (long / n), 0.0045, -0.1)), led.setColorAt(i, new THREE.Color(WARM))
    sill.add(led)

    // ---- the post: two lamps above, and at a child's height the bar of time
    const post = k.add(new THREE.Group())
    post.userData.part = 'post'
    const pole = new Heap()
    pole.box('steel', '#9DA09D', 0.26, 0.012, 0.26, 0, 0, 0, 0.003)
    for (const x of [-1, 1]) for (const z of [-1, 1]) pole.tube('steel', '#C9CBC8', 0.013, 0.014, x * 0.1, 0.012, z * 0.1, 0.013, 6)
    pole.box('steel', '#B9BBB7', 0.11, 2.95, 0.11, 0, 0.012, 0, 0.012)
    pole.box('steel', '#9DA09D', 0.12, 0.012, 0.12, 0, 2.962, 0, 0.004)
    k.host(() => pole.down(k, post), post)
    const p = new Heap()
    // the eye and the voice of it: a flat radar behind plastic, and a round grille
    p.box('enamel', '#33302D', 0.13, 0.15, 0.05, 0, 2.02, -0.075, 0.014)
    p.box('enamel', '#D9D5CB', 0.09, 0.05, 0.006, 0, 2.105, -0.1, 0.003)
    for (let i = 0; i < 19; i++) p.put('rubber', '#141210', new THREE.CircleGeometry(0.0042, 8).rotateY(Math.PI).translate(((i * 0.618) % 1) ** 0.5 * 0 + Math.cos(i * 2.4) * Math.sqrt(i) * 0.0082, 2.062 + Math.sin(i * 2.4) * Math.sqrt(i) * 0.0082, -0.1006))
    // the bar: a dark aluminium case with a milky window for each part of the time
    const [low, high, cells] = [0.46, 1.66, 8]
    const each = (high - low - 0.08) / cells
    p.box('enamel', '#37332F', 0.34, high - low, 0.075, 0, low, -0.115, 0.016)
    p.box('steel', '#8E918F', 0.09, 0.05, 0.06, 0, low + 0.12, -0.06, 0.004).box('steel', '#8E918F', 0.09, 0.05, 0.06, 0, high - 0.17, -0.06, 0.004)
    p.down(k, post)
    const time = new THREE.InstancedMesh(new RoundedBoxGeometry(0.27, each - 0.02, 0.014, 2, 0.006), lamp(), cells)
    for (let i = 0; i < cells; i++) time.setMatrixAt(i, new THREE.Matrix4().setPosition(0, low + 0.04 + (i + 0.5) * each, -0.155)), time.setColorAt(i, new THREE.Color('#fff'))
    post.add(time)
    let show!: ReturnType<typeof lights>
    k.host(() => { show = lights(k, post, 2.27, -0.12, '#2B2826') }, post)

    // ---- how it answers
    const who = feetOf(k)
    const [warm, green, dark] = [new THREE.Color(WARM), new THREE.Color(GO), new THREE.Color('#5D5852')]
    const c = new THREE.Color()
    const hit = k.heat(1, 1.1)
    let [y, v, lean, tip, leanV, tipV] = [0, 0, 0, 0, 0, 0]
    let was = 0
    let trod = -1
    let back = 0
    let since = 0
    let went = false
    const press = (x: number, z: number, much: number) => {
      v -= 0.32 * much
      leanV += clamp(z / half, -1, 1) * 0.3 * much
      tipV -= clamp(x / half, -1, 1) * 0.3 * much
      hit[0] = 1
      puff(34, (i) => rim(i, gap, WAIT), much)
    }
    let weighs = false
    k.ticks.push((t, near) => {
      const dt = clamp(t - was, 0, 0.05)
      was = t
      const now = clock(k, t)
      if (now.go !== went) (went = now.go), (since = t)
      // her feet
      const z = who.z + back
      const on = Math.abs(who.x) < half + 0.06 && Math.abs(z - WAIT) < half + 0.02
      if (on && !weighs) press(who.x, z - WAIT, 1), k.sound(0, 'drum')
      weighs = on
      const step = on ? -1 : hops.under(who.x, z, 0.02)
      if (step >= 0 && step !== trod) hops.hit(step), k.sound(3 - step)
      trod = step
      // the plate on its springs
      for (let q = 0; q < 2; q++) {
        const h = dt / 2
        v += ((on ? -0.0065 : 0) - y) * 1500 * h - v * 13 * h
        y += v * h
        leanV += -lean * 1700 * h - leanV * 12 * h
        tipV += -tip * 1700 * h - tipV * 12 * h
        lean += leanV * h
        tip += tipV * h
      }
      y = clamp(y, -0.0095, 0.004)
      plate.position.y = y
      plate.rotation.set(clamp(lean, -0.016, 0.016), 0, clamp(tip, -0.016, 0.016))
      coat.material.emissiveIntensity = hit[0] * hit[0] * 0.22
      // the light: a thin warm line while one waits, full when the plate is trodden, green to go
      line.color.copy(now.go ? green : warm).multiplyScalar(0.35 + (on ? 0.55 : 0) + hit[0] * 0.5 + (now.go ? 0.4 : 0))
      const left = now.part * cells
      for (let i = 0; i < cells; i++) time.setColorAt(i, c.copy(dark).lerp(now.go ? green : warm, clamp(left - i, 0, 1)))
      time.instanceColor!.needsUpdate = true
      // at green the light runs in from both ends to where she goes down
      const run = (t - since) * 1.5
      for (let i = 0; i < n; i++) {
        const far = Math.abs(i - (n - 1) / 2) / (n / 2)
        const lead = now.go ? smooth(0.3, 0, Math.abs(((far + run) % 1) - 0.5)) : 0
        led.setColorAt(i, now.go ? c.copy(green).multiplyScalar(0.45 + lead * 0.75) : c.copy(warm).multiplyScalar(0.8 + 0.1 * near))
      }
      led.instanceColor!.needsUpdate = true
      show(now.go)
    })
    k.fit = (b, side, bend, clear?: Clear) => {
      back = b
      lane.position.z = -b
      hops.lie(bend, b, clear)
      post.position.set(1.95 * side, 0, -0.3)
      // the bar looks at the square, not at the road
      post.rotation.y = 0.62 * side
      k.hot = [[0, 0.03, WAIT - b], [1.95 * side, 1.3, -0.5]]
      k.view = { eye: [-0.75 * side, 1.5, WAIT - b - 1.75], aim: [0.55 * side, 0.42, WAIT - b + 0.35] }
    }
    k.fit(0, 1, 0)
    k.onTouch.push((at) => {
      const z = at.z + back
      if (Math.abs(at.x) < frame + 0.03 && Math.abs(z - WAIT) < frame + 0.03 && at.y < 0.2) return void (press(at.x, z - WAIT, 1.15), k.sound(0, 'drum'))
      const i = hops.under(at.x, z)
      if (i >= 0 && at.y < 0.2) return void (hops.hit(i, 1.2), k.sound(3 - i))
      if (at.y > 0.4) k.sound(5)
    })
  },

  /** The old hopscotch, one foot, two, one: it ends at a red bar of paint. When it is green a song comes out of the post. */
  111(k) {
    const lane = k.add(new THREE.Group())
    const puff = dust(k, lane, 36)
    const hops = hopscotch(k, [
      { x: 0, z: -0.72, w: 0.5, d: 0.52, sheet: 4 },
      { x: -0.28, z: -1.36, w: 0.5, d: 0.52, sheet: 5 },
      { x: 0.28, z: -1.36, w: 0.5, d: 0.52, sheet: 6 },
      { x: 0, z: -2.0, w: 0.5, d: 0.52, sheet: 7 },
    ], puff, 1.36, -0.33)
    lane.add(hops.row)
    const [w, d] = [1.3, 0.5]
    const bar = new THREE.Mesh(patch(w, d), painted(paint('bar', w, d, RED, { seed: 9 }), '#FF5038', true))
    bar.position.set(0, 0.004, WAIT)
    bar.receiveShadow = true
    bar.renderOrder = 2
    lane.add(bar)

    // ---- the post of the city's own lights, round and galvanised, and on it at a child's height the drum that sings
    const post = k.add(new THREE.Group())
    const p = new Heap()
    p.tube('steel', '#9DA09D', 0.13, 0.014, 0, 0, 0)
    for (let i = 0; i < 4; i++) p.tube('steel', '#C9CBC8', 0.012, 0.014, Math.cos((i + 0.5) * TAU / 4) * 0.1, 0.014, Math.sin((i + 0.5) * TAU / 4) * 0.1, 0.012, 6)
    p.tube('steel', '#B9BBB7', 0.05, 2.95, 0, 0.014, 0).tube('steel', '#9DA09D', 0.054, 0.02, 0, 2.964, 0, 0.03)
    wear(k, [...pole(0, 0, 0.0505, 0.014, 0.9, 11), ...pole(0, 0, 0.0505, 1.25, 2.3, 12).filter((m) => m.m !== 'soil'), { m: 'rust', at: [0, 0.0145, 0.09], w: 0.14, h: 0.1, on: 'top', k: 0.9 }], post)
    for (const y of [2.37, 2.77, 0.96, 1.16]) p.tube('steel', '#8E918F', 0.056, 0.03, 0, y, 0)
    // the drum lies on its side: a yellow shell, a ring with its screws, a grille with the cone behind it
    const [r, mid, face] = [0.17, 1.075, -0.2]
    p.put('enamel', YELLOW, new THREE.CylinderGeometry(r, r, 0.14, 48, 1, true).rotateX(Math.PI / 2).translate(0, mid, face + 0.07))
    p.put('enamel', YELLOW, new THREE.CircleGeometry(r, 48).translate(0, mid, face + 0.14))
    p.put('steel', '#A9ACA9', new THREE.TorusGeometry(r, 0.012, 10, 48).translate(0, mid, face))
    for (let i = 0; i < 8; i++) p.put('steel', '#D2D4D1', new THREE.CylinderGeometry(0.007, 0.007, 0.012, 8).rotateX(Math.PI / 2).translate(Math.cos((i / 8) * TAU) * r, mid + Math.sin((i / 8) * TAU) * r, face - 0.01))
    p.put('rubber', '#23201E', new THREE.CircleGeometry(r - 0.004, 40).rotateY(Math.PI).translate(0, mid, face + 0.06))
    for (let i = -4; i <= 4; i++) {
      const [at, half] = [i * 0.034, Math.sqrt(r * r - (i * 0.034) ** 2)]
      for (const up of [0, 1]) p.put('enamel', '#4A4540', new THREE.CylinderGeometry(0.0032, 0.0032, half * 2, 6).rotateZ(up ? 0 : Math.PI / 2).translate(up ? at : 0, up ? mid : mid + at, face - 0.002 - up * 0.005))
    }
    p.down(k, post)
    // the cone, which can be seen to move
    const cone = new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0.052], [0.04, 0.05], [0.052, 0.028], [0.125, 0.004], [0.142, 0.014], [0.156, 0.002]].map(([x, y]) => new THREE.Vector2(x, y)), 40).rotateX(Math.PI / 2).rotateY(Math.PI), matter('enamel', RED).clone())
    ;(cone.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide
    cone.position.set(0, mid, face + 0.058)
    post.add(cone)
    const show = lights(k, post, 2.27, -0.13, '#3A3733')

    // ---- the song: our own few bars, a step for each note, over and over while it is green
    const SONG = [0, 2, 4, 2, 5, 4, 2, -1, 1, 3, 5, 3, 4, 2, 0, -1]
    const BEAT = 0.34
    const ORDER = [[3], [1, 2], [0], []]
    const beat = k.heat(2, 0.42)
    const who = feetOf(k)
    let back = 0
    let went = false
    let since = 0
    let last = -1
    let trod = -1
    let stood = false
    k.ticks.push((t, near) => {
      const now = clock(k, t)
      if (now.go !== went) (went = now.go), (since = t), (last = -1)
      const z = who.z + back
      const on = Math.abs(who.x) < w / 2 && Math.abs(z - WAIT) < d / 2 + 0.1
      if (on && !stood) (beat[1] = 1), k.sound(1, 'drum')
      stood = on
      const step = on ? -1 : hops.under(who.x, z, 0.02)
      if (step >= 0 && step !== trod) hops.hit(step), k.sound([4, 3, 5, 2][step])
      trod = step
      if (now.go && near > 0.05) {
        const i = Math.floor((t - since) / BEAT)
        if (i !== last && i >= 0) {
          last = i
          const note = SONG[i % SONG.length]
          if (note >= 0) k.sound(note), (beat[0] = 1)
          // the squares take the beat, one after the other, towards the road
          for (const q of ORDER[i % 4]) hops.glint[q] = 1
          if (i % 4 === 3) beat[1] = 1
        }
      }
      cone.position.z = face + 0.058 - beat[0] * beat[0] * 0.02 * Math.cos(t * 48)
      cone.scale.setScalar(1 + beat[0] * 0.03)
      bar.material.emissiveIntensity = beat[1] * beat[1] * 0.3
      show(now.go)
    })
    k.fit = (b, side, bend, clear?: Clear) => {
      back = b
      lane.position.z = -b
      hops.lie(bend, b, clear)
      post.position.set(1.95 * side, 0, -0.3)
      post.rotation.y = 0.62 * side
      k.hot = [[0, 0.03, WAIT - b], [1.8 * side, 1.08, -0.52]]
      k.view = { eye: [-0.55 * side, 1.5, WAIT - b - 2.1], aim: [0.75 * side, 0.5, WAIT - b + 0.35] }
    }
    k.fit(0, 1, 0)
    k.onTouch.push((at) => {
      const z = at.z + back
      if (at.y > 0.4) return void ((beat[0] = 1), k.sound(at.y > 2 ? 5 : 0, at.y > 2 ? 'bell' : 'drum'))
      const i = hops.under(at.x, z)
      if (i >= 0) return void (hops.hit(i, 1.2), k.sound([4, 3, 5, 2][i]))
      if (Math.abs(z - WAIT) < d / 2 + 0.05) (beat[1] = 1), k.sound(1, 'drum'), puff(12, (c) => [at.x + (hash(c) - 0.5) * 0.3, 0.008, z + (hash(c * 3) - 0.5) * 0.2], 0.55)
    })
  },
}
