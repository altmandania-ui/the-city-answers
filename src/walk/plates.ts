// The signs of the street, each where it belongs and with its own words: the blue plates with the names at the corners, the lit
// numbers of the houses, and the signs of the law. What they say is the city's and OpenStreetMap's (server/app/signposts.py).
// Where the city does not publish the place of a sign, it stands where the law puts it: before the crossing, at the mouth of a
// one-way street, on the way to a school.
import * as THREE from 'three'
import type { P2, Street as Real } from '../find/api'
import type { Land } from './city'
import { PAVED, far, nearestStreet, onLine } from './ground'
import { roomLight } from './matter'
import { bend } from './fold'
import { depthOf, placed, rising } from './stagehand'
import { FLAT } from './flat'

type G = CanvasRenderingContext2D
export type Box = [number, number, number, number]
const BLUE = '#1B4C9C'
const RED = '#C4231F'

/** a big sheet on which many small pictures are drawn one after the other */
export class Album {
  c = document.createElement('canvas')
  private g: G
  private x = 4
  private y = 4
  private row = 0
  private held = new Map<string, Box>()
  private k: number
  constructor(high: number, k: number) {
    this.k = k
    this.c.width = 2048 * k
    this.c.height = high * k
    this.g = this.c.getContext('2d', FLAT)!
    this.g.scale(k, k)
    this.g.fillStyle = '#8b8d8c'
    this.g.fillRect(0, 0, 2048, high)
  }
  /** draws once, and gives the place on the sheet; null when it is full */
  add(key: string, w: number, h: number, draw: (g: G, w: number, h: number) => void): Box | null {
    const old = this.held.get(key)
    if (old) return old
    if (this.x + w + 4 > 2048) (this.x = 4), (this.y += this.row + 8), (this.row = 0)
    const high = this.c.height / this.k
    if (this.y + h + 4 > high) return null
    this.g.save()
    this.g.translate(this.x, this.y)
    this.g.beginPath()
    this.g.rect(-2, -2, w + 4, h + 4)
    this.g.clip()
    draw(this.g, w, h)
    this.g.restore()
    const box: Box = [this.x / 2048, 1 - (this.y + h) / high, (this.x + w) / 2048, 1 - this.y / high]
    this.held.set(key, box)
    this.x += w + 8
    this.row = Math.max(this.row, h)
    return box
  }
  texture() {
    const t = new THREE.CanvasTexture(this.c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
}
const poly = (g: G, p: number[][], fill: string) => {
  g.fillStyle = fill
  g.beginPath()
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fill()
}
const disc = (g: G, x: number, y: number, r: number, fill: string) => ((g.fillStyle = fill), g.beginPath(), g.arc(x, y, r, 0, 7), g.fill())
const limb = (g: G, w: number, ...p: number[]) => {
  g.lineWidth = w
  g.lineCap = g.lineJoin = 'round'
  g.beginPath()
  for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1])
  g.stroke()
}
const say = (g: G, text: string, x: number, y: number, size: number, wide: number, weight = 700, align: CanvasTextAlign = 'center') => {
  g.textAlign = align
  g.textBaseline = 'alphabetic'
  let s = size
  do g.font = `${weight} ${s}px Heebo, "Arial Hebrew", Arial, sans-serif`
  while (g.measureText(text).width > wide && (s -= 2) > 12)
  g.fillText(text, x, y)
  return g.measureText(text).width
}
/** somebody walking to the left, 100 high with the feet at y = 0 */
const walker = (g: G, x: number, y: number, k: number, colour: string, child = false) => {
  g.save()
  g.translate(x, y)
  g.scale(k, k)
  g.fillStyle = g.strokeStyle = colour
  disc(g, -4, child ? -86 : -91, child ? 11.5 : 9, colour)
  poly(g, [[-9, -78], [6, -79], [12, -72], [10, -42], [-6, -42], [-11, -70]], colour)
  limb(g, 8.5, -2, -44, -13, -24, -27, -2, -33, -3)
  limb(g, 8.5, 5, -44, 9, -22, 23, -4)
  limb(g, 6.5, -6, -73, -21, -60, -31, -52)
  limb(g, 6.5, 8, -73, 18, -57, 27, -48)
  if (child) poly(g, [[8, -76], [20, -73], [20, -51], [9, -51]], colour)
  g.restore()
}
/** a triangle with soft corners, as its outline from -1 to 1 */
const soft = (corners: number[][], r: number) => {
  const out: number[][] = []
  corners.forEach((p, i) => {
    const [a, b] = [corners[(i + corners.length - 1) % corners.length], corners[(i + 1) % corners.length]]
    const to = (q: number[]) => { const n = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + ((q[0] - p[0]) / n) * r, p[1] + ((q[1] - p[1]) / n) * r] }
    const [s, e] = [to(a), to(b)]
    for (let j = 0; j <= 4; j++) {
      const t = j / 4
      out.push([0, 1].map((k) => s[k] * (1 - t) ** 2 + 2 * p[k] * t * (1 - t) + e[k] * t * t))
    }
  })
  return out
}
export const RECT = soft([[-1, -1], [1, -1], [1, 1], [-1, 1]], 0.1)
const UP3 = soft([[-1, -0.866], [1, -0.866], [0, 0.866]], 0.16)
const DOWN3 = UP3.map(([x, y]) => [-x, -y])
const ROUND = Array.from({ length: 32 }, (_, i) => [Math.cos((i / 32) * 6.2832), Math.sin((i / 32) * 6.2832)])
const EIGHT = Array.from({ length: 8 }, (_, i) => [Math.cos(((i + 0.5) / 8) * 6.2832) * 1.08, Math.sin(((i + 0.5) / 8) * 6.2832) * 1.08])

/** the signs of the law, drawn after the Israeli tables: 512 to a side */
const LAW: Record<'cross' | 'school' | 'oneway' | 'noentry' | 'stop' | 'giveway' | 'thirty' | 'nopark' | 'bike' | 'park' | 'ahead' | 'right' | 'left', (g: G) => void> = {
  // the crossing: a blue square, a white triangle, somebody on the stripes
  cross: (g: G) => {
    g.fillStyle = BLUE
    g.fillRect(0, 0, 512, 512)
    poly(g, soft([[256, 40], [482, 452], [30, 452]], 26), '#FFFFFF')
    for (let i = 0; i < 5; i++) poly(g, [[118 + i * 62, 430], [152 + i * 62, 430], [172 + i * 47, 372], [146 + i * 47, 372]], '#161616')
    walker(g, 258, 398, 2.62, '#161616')
  },
  // children: a white triangle in a red edge, two of them running
  school: (g: G) => {
    g.fillStyle = RED
    g.fillRect(0, 0, 512, 512)
    poly(g, soft([[256, 128], [432, 432], [80, 432]], 22), '#FFFFFF')
    walker(g, 220, 420, 1.72, '#161616', true)
    walker(g, 305, 420, 1.45, '#161616', true)
    g.strokeStyle = '#161616'
    limb(g, 10, 262, 338, 276, 346)
  },
  oneway: (g: G) => {
    g.fillStyle = BLUE
    g.fillRect(0, 0, 512, 512)
    poly(g, [[256, 58], [392, 214], [314, 214], [314, 454], [198, 454], [198, 214], [120, 214]], '#FFFFFF')
  },
  noentry: (g: G) => {
    g.fillStyle = '#FFFFFF'
    g.fillRect(0, 0, 512, 512)
    disc(g, 256, 256, 246, RED)
    g.fillStyle = '#FFFFFF'
    g.fillRect(82, 208, 348, 96)
  },
  // the red eight-sided one has an open hand here, not a word
  stop: (g: G) => {
    g.fillStyle = '#FFFFFF'
    g.fillRect(0, 0, 512, 512)
    poly(g, EIGHT.map(([x, y]) => [256 + x * 236, 256 + y * 236]), RED)
    g.fillStyle = g.strokeStyle = '#FFFFFF'
    poly(g, soft([[180, 250], [330, 250], [326, 372], [290, 424], [222, 424], [184, 376]], 22), '#FFFFFF')
    limb(g, 33, 198, 262, 190, 150)
    limb(g, 34, 238, 262, 236, 112)
    limb(g, 34, 277, 262, 282, 116)
    limb(g, 31, 314, 268, 324, 156)
    limb(g, 36, 318, 356, 372, 270)
  },
  giveway: (g: G) => {
    g.fillStyle = RED
    g.fillRect(0, 0, 512, 512)
    poly(g, soft([[256, 384], [80, 80], [432, 80]], 22), '#FFFFFF')
  },
  thirty: (g: G) => {
    g.fillStyle = '#FFFFFF'
    g.fillRect(0, 0, 512, 512)
    disc(g, 256, 256, 252, RED)
    disc(g, 256, 256, 196, '#FFFFFF')
    g.fillStyle = '#161616'
    say(g, '30', 256, 343, 246, 330, 800)
  },
  nopark: (g: G) => {
    g.fillStyle = RED
    g.fillRect(0, 0, 512, 512)
    disc(g, 256, 256, 204, BLUE)
    g.strokeStyle = RED
    limb(g, 52, 118, 118, 394, 394)
  },
  // after a photograph of the sign: a square P under a roof on two legs that open a little. It is drawn for a plate wider than high
  park: (g: G) => {
    g.fillStyle = '#FFFFFF'
    g.fillRect(0, 0, 512, 512)
    g.fillStyle = BLUE
    g.fillRect(6, 8, 500, 496)
    g.strokeStyle = '#FFFFFF'
    g.lineWidth = 8
    g.beginPath()
    g.roundRect(17, 21, 478, 470, 10)
    g.stroke()
    poly(g, [[84, 81], [427, 81], [437, 431], [393, 431], [386, 127], [160, 127], [163, 431], [115, 431], [109, 127], [86, 127]], '#FFFFFF')
    g.fillStyle = '#FFFFFF'
    g.beginPath()
    g.roundRect(196, 165, 154, 146, [8, 30, 30, 0])
    g.rect(196, 300, 52, 131)
    g.fill()
    g.fillStyle = BLUE
    g.beginPath()
    g.roundRect(248, 209, 54, 56, 8)
    g.fill()
  },
  ahead: (g: G) => {
    g.fillStyle = BLUE
    g.fillRect(0, 0, 512, 512)
    poly(g, [[256, 78], [360, 200], [292, 200], [292, 430], [220, 430], [220, 200], [152, 200]], '#FFFFFF')
  },
  right: (g: G) => {
    g.fillStyle = BLUE
    g.fillRect(0, 0, 512, 512)
    poly(g, [[434, 222], [312, 326], [312, 258], [232, 258], [232, 420], [160, 420], [160, 186], [312, 186], [312, 118]], '#FFFFFF')
  },
  left: (g: G) => {
    g.translate(512, 0)
    g.scale(-1, 1)
    LAW.right(g)
  },
  bike: (g: G) => {
    g.fillStyle = BLUE
    g.fillRect(0, 0, 512, 512)
    g.strokeStyle = '#FFFFFF'
    g.lineWidth = 17
    for (const x of [148, 364]) g.beginPath(), g.arc(x, 304, 72, 0, 7), g.stroke()
    limb(g, 17, 148, 304, 214, 196, 326, 196, 246, 304, 148, 304)
    limb(g, 17, 246, 304, 204, 172)
    limb(g, 17, 176, 170, 230, 170)
    limb(g, 17, 364, 304, 318, 152, 362, 144)
  },
}
type Law = keyof typeof LAW
const SHAPE: Record<Law, number[][]> = { cross: RECT, school: UP3, oneway: RECT, noentry: ROUND, stop: EIGHT, giveway: DOWN3, thirty: ROUND, nopark: ROUND, bike: ROUND, park: RECT, ahead: ROUND, right: ROUND, left: ROUND }

/** triangles gathered in the world's own metres: the printed faces, and the metal behind them */
export class Heap {
  p: number[] = []
  n: number[] = []
  t: number[] = []
  c: number[] = []
  i: number[] = []
  private v = new THREE.Vector3()
  private m = new THREE.Matrix3()
  put(g: THREE.BufferGeometry, at: THREE.Matrix4, colour: THREE.Color, uv?: (x: number, y: number) => [number, number]) {
    const base = this.p.length / 3
    const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')]
    this.m.getNormalMatrix(at)
    for (let i = 0; i < p.count; i++) {
      const [x, y] = [p.getX(i), p.getY(i)]
      this.v.fromBufferAttribute(p, i).applyMatrix4(at)
      this.p.push(this.v.x, this.v.y, this.v.z)
      this.v.fromBufferAttribute(n, i).applyMatrix3(this.m).normalize()
      this.n.push(this.v.x, this.v.y, this.v.z)
      this.c.push(colour.r, colour.g, colour.b)
      if (uv) this.t.push(...uv(x, y))
    }
    const index = g.index
    for (let i = 0; i < (index ? index.count : p.count); i++) this.i.push(base + (index ? index.getX(i) : i))
  }
  done() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    if (this.t.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2))
    g.setAttribute('away', new THREE.Float32BufferAttribute(new Float32Array(this.p.length / 3).fill(0.55), 1))
    g.setIndex(this.i)
    return g
  }
}
const sheetOf = new Map<number[][], { face: THREE.BufferGeometry; back: THREE.BufferGeometry; edge: THREE.BufferGeometry }>()
/** a plate one unit to each side: its face, its back, and the thin edge of the metal */
export function cut(outline: number[][]) {
  let s = sheetOf.get(outline)
  if (s) return s
  const turn = outline.reduce((a, p, i) => a + p[0] * outline[(i + 1) % outline.length][1] - outline[(i + 1) % outline.length][0] * p[1], 0) > 0
  const o = turn ? outline : [...outline].reverse()
  const flat = (z: number, way: 1 | -1) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, z, ...o.flatMap(([x, y]) => [x, y, z])], 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: o.length + 1 }, () => [0, 0, way]).flat(), 3))
    g.setIndex(o.flatMap((_, i) => { const [a, b] = [i + 1, ((i + 1) % o.length) + 1]; return way > 0 ? [0, a, b] : [0, b, a] }))
    return g
  }
  const [p, n, idx]: number[][] = [[], [], []]
  o.forEach(([x, y], i) => {
    const [u, v] = o[(i + 1) % o.length]
    const l = Math.hypot(u - x, v - y) || 1
    const b = p.length / 3
    for (const [a, c, z] of [[x, y, 0], [u, v, 0], [u, v, 1], [x, y, 1]]) p.push(a, c, z), n.push((v - y) / l, (x - u) / l, 0)
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
  })
  const edge = new THREE.BufferGeometry()
  edge.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  edge.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3))
  edge.setIndex(idx)
  sheetOf.set(outline, (s = { face: flat(1, 1), back: flat(0, -1), edge }))
  return s
}

/** one mesh of a heap. What is printed gives back the light of the street at night, a box of light has its own: `night` says how much */
export function sheen(group: THREE.Group, heap: Heap, album: Album | null, night: number[] | null, glows: boolean, own?: THREE.MeshStandardMaterial) {
  if (!heap.p.length) return
  const g = heap.done()
  if (night) g.setAttribute('glows', new THREE.Float32BufferAttribute(night, 1))
  const m = rising(own ?? new THREE.MeshStandardMaterial({ vertexColors: true, map: album?.texture() ?? null, roughness: album ? 0.78 : 0.46, metalness: album ? 0 : 0.55, envMap: roomLight(), envMapIntensity: album ? 0.35 : 0.9 }))
  if (glows) {
    const [before, key] = [m.onBeforeCompile, m.customProgramCacheKey()]
    m.onBeforeCompile = (s, three) => {
      before.call(m, s, three)
      s.uniforms.dark = bend.night
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${night ? 'attribute float glows;' : ''}\nvarying float lamp;`).replace('#include <begin_vertex>', `#include <begin_vertex>\nlamp = ${night ? 'glows' : '0.16'};`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float lamp;\nuniform float dark;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * lamp * dark;')
    }
    m.customProgramCacheKey = () => `plate ${!!night} ${key}`
  }
  const o = new THREE.Mesh(g, m)
  o.castShadow = o.receiveShadow = true
  o.customDepthMaterial = depthOf()
  o.frustumCulled = false
  o.name = 'plate'
  group.add(o)
}

const TIN = new THREE.Color('#A9ADAE')
const POST = new THREE.Color('#9A9E9F')
const WHITE = new THREE.Color('#ffffff')
const post = new THREE.CylinderGeometry(0.03, 0.03, 1, 10).translate(0, 0.5, 0)
const cap = new THREE.CylinderGeometry(0.034, 0.034, 0.025, 10)
const foot = new THREE.CylinderGeometry(0.05, 0.075, 0.05, 10).translate(0, 0.025, 0)
const clamp = new THREE.BoxGeometry(0.1, 0.035, 0.075)

export type Room = {
  small: boolean
  /** whether a post may stand here */
  free: (p: P2) => boolean
  /** the stretches of a wall that shops have taken */
  taken: (house: number, a: P2) => [number, number][]
  solid: P2[]
}
const SHORT: Record<string, string> = { רחוב: "רח'", שדרות: "שד'", סמטת: "סמ'", כיכר: 'כיכר', דרך: 'דרך' }

export function plates(group: THREE.Group, real: Real, land: Land, path: P2[], { small, free, taken, solid }: Room) {
  const { to, streets, blocks, floor, crossings } = land
  const facts = real.signs ?? null
  const reach = small ? 45 : 85
  const near = (p: P2) => onLine(p, path).d
  const k = small ? 0.5 : 1
  const laws = new Album(2088, k)
  const words = new Album(4096, k)
  const [face, told, metal] = [new Heap(), new Heap(), new Heap()]
  const night: number[] = [] // how much of its own light each point of `told` has

  /** a plate on the sheet: `at` is its middle, looking to +z */
  const board = (heap: Heap, box: Box | null, outline: number[][], w: number, h: number, at: THREE.Matrix4, o: { thick?: number; both?: boolean; glow?: number; tin?: THREE.Color } = {}) => {
    if (!box) return
    const { face: f, back, edge } = cut(outline)
    const t = o.thick ?? 0.006
    const m = at.clone().multiply(new THREE.Matrix4().makeScale(w / 2, h / 2, t))
    const uv = (x: number, y: number): [number, number] => [box[0] + ((x + 1) / 2) * (box[2] - box[0]), box[1] + ((y + 1) / 2) * (box[3] - box[1])]
    const from = heap.p.length / 3
    heap.put(f, m, WHITE, uv)
    if (o.both) heap.put(f, m.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeTranslation(0, 0, -1)), WHITE, uv)
    else metal.put(back, m, TIN)
    metal.put(edge, m, o.tin ?? TIN)
    if (heap === told) for (let i = from; i < heap.p.length / 3; i++) night.push(o.glow ?? 0)
  }
  const stand = (p: P2, high: number) => {
    metal.put(post, placed(p[0], 0, p[1], 0, 1, high, 1), POST)
    metal.put(cap, placed(p[0], high, p[1]), POST)
    metal.put(foot, placed(p[0], 0, p[1]), POST)
    solid.push(p)
    posts.push(p)
  }
  const posts: P2[] = []
  /** what was put where, and the way it looks */
  const signs: { what: string; at: P2; out: P2 }[] = (group.userData.signs = [])
  const open = (p: P2) => free(p) && !posts.some((q) => far(p, q) < 0.9)
  /** signs on one post, one under the other, looking the way `out` */
  const law = (p: P2, out: P2, all: { law?: Law; box?: Box | null; w: number; h?: number; both?: Law }[], low = 2.15, gap = 0.04) => {
    const turn = Math.atan2(out[0], out[1])
    signs.push({ what: all.some((a) => a.law === 'park') ? 'park' : (all[0].law ?? 'words'), at: p, out })
    const tall = all.reduce((s, a) => s + (a.h ?? a.w) + gap, 0)
    stand(p, low + tall + 0.02)
    let y = low + tall
    for (const a of all) {
      const h = a.h ?? a.w
      const m = placed(p[0], y - h / 2, p[1], turn)
      const on = a.law ? laws.add(a.law, 512, 512, LAW[a.law]) : a.box!
      board(a.law ? face : told, on, a.law ? SHAPE[a.law] : RECT, a.w, a.law === 'school' || a.law === 'giveway' ? a.w : h, m.clone().multiply(placed(0, 0, 0.042)), { glow: 0.05 })
      if (a.both) board(face, laws.add(a.both, 512, 512, LAW[a.both]), SHAPE[a.both], a.w, h, m.clone().multiply(placed(0, 0, -0.042, Math.PI)))
      for (const d of [0.3, -0.3]) metal.put(clamp, m.clone().multiply(placed(0, h * d, 0.008)), TIN)
      y -= h + gap
    }
  }

  // ---- which way a street is driven, and how fast: the city's own axes
  const axes = (facts?.streets ?? []).map((s) => ({ ...s, line: s.line.map(to) }))
  const axisAt = (p: P2, dir: P2) => axes.reduce<{ s: (typeof axes)[number]; o: ReturnType<typeof onLine> } | null>((b, s) => {
    const o = onLine(p, s.line)
    return o.d < 7 && Math.abs(o.dir[0] * dir[0] + o.dir[1] * dir[1]) > 0.85 && (!b || o.d < b.o.d) ? { s, o } : b
  }, null)
  /** the directions in which cars come along a road at a point */
  const flows = (p: P2, dir: P2): P2[] => {
    const a = axisAt(p, dir)
    return a?.s.oneway ? [a.o.dir] : [dir, [-dir[0], -dir[1]]]
  }
  const plateOf = (name: string) => {
    const s = axes.find((a) => a.name === name && a.says) ?? axes.find((a) => a.name === name)
    const sort = s?.sort ?? null
    let text = s?.says ?? name
    if (sort && text.startsWith(`${sort} `)) text = text.slice(sort.length + 1)
    return { text, sort: sort ? (SHORT[sort] ?? null) : null, en: s?.en ?? null, ar: s?.ar ?? null }
  }
  /** the blue enamel plate of a street */
  const nameplate = (name: string) => words.add(`name ${name}`, 512, 218, (g) => {
    g.scale(0.8, 0.8)
    const [w, h] = [640, 272]
    const { text, sort, en, ar } = plateOf(name)
    g.fillStyle = '#17479A'
    g.fillRect(-2, -2, w + 4, h + 4)
    g.strokeStyle = '#FFFFFF'
    g.lineWidth = 5
    g.beginPath()
    g.roundRect(13, 13, w - 26, h - 26, 16)
    g.stroke()
    g.fillStyle = '#FFFFFF'
    g.direction = 'rtl'
    const y = ar ? 104 : 132
    let side = 0
    if (sort) {
      g.font = '500 44px Heebo, "Arial Hebrew", sans-serif'
      side = g.measureText(sort).width + 16
    }
    let s = ar ? 88 : 102
    do g.font = `700 ${s}px Heebo, "Arial Hebrew", sans-serif`
    while (g.measureText(text).width + side > w - 76 && (s -= 2) > 30)
    const all = g.measureText(text).width + side
    g.textAlign = 'right'
    const from = w / 2 + all / 2
    g.fillText(text, from - side, y)
    if (sort) (g.font = '500 44px Heebo, "Arial Hebrew", sans-serif'), g.fillText(sort, from, y)
    if (ar) say(g, ar, w / 2, 164, 52, w - 80, 600)
    g.direction = 'ltr'
    if (en) say(g, en, w / 2, ar ? 228 : 218, ar ? 44 : 54, w - 72, 600)
  })

  /** the lit box at a corner, as it stands all over the city: white, black letters in three tongues, a black frame with round corners */
  const lightbox = (name: string) => words.add(`box ${name}`, 512, 300, (g) => {
    const [w, h] = [512, 300]
    const { text, sort, en, ar } = plateOf(name)
    g.fillStyle = '#141416'
    g.fillRect(-2, -2, w + 4, h + 4)
    g.fillStyle = '#F7F6F0'
    g.beginPath()
    g.roundRect(13, 13, w - 26, h - 26, 40)
    g.fill()
    g.fillStyle = '#101012'
    // the letters stand high and narrow
    const line = (big: string, small: string | null, y: number, size: number, serif: boolean, rtl: boolean) => {
      const font = (s: number, k: number) => `${k} ${s}px ${serif ? '"Times New Roman", "Frank Ruehl", serif' : 'Heebo, "Arial Hebrew", sans-serif'}`
      g.save()
      g.direction = rtl ? 'rtl' : 'ltr'
      g.textBaseline = 'alphabetic'
      g.font = font(size, 800)
      const a = g.measureText(big).width
      g.font = font(size * 0.56, 700)
      const b = small ? g.measureText(small).width + 14 : 0
      const k = Math.min(1.02, (w - 84) / (a + b))
      g.translate(w / 2, y)
      g.scale(k, 1)
      const from = (a + b) / 2
      g.textAlign = rtl ? 'right' : 'left'
      if (small) g.fillText(small, rtl ? from : from - b + 14, 0)
      g.font = font(size, 800)
      g.fillText(big, rtl ? from - b : -from, 0)
      g.restore()
    }
    line(text, sort, ar ? 116 : 136, ar ? 90 : 104, false, true)
    if (ar) line(ar, null, 180, 50, false, true)
    if (en) {
      const m = /^(.*?)[ ,]*\b(st|street|blvd|boulevard|ave|road|rd|sq|square|alley|lane)\.?$/i.exec(en)
      const short: Record<string, string> = { street: 'ST.', st: 'ST.', boulevard: 'BLVD.', blvd: 'BLVD.', road: 'RD.', rd: 'RD.', square: 'SQ.', sq: 'SQ.' }
      line((m ? m[1] : en).toUpperCase(), m ? (short[m[2].toLowerCase()] ?? m[2].toUpperCase()) : 'ST.', ar ? 252 : 240, 66, true, false)
    }
  })

  const onStilts = new Set((real.houses?.houses ?? []).filter((h) => (h.stilts ?? 0) > 0).map((h) => blocks.at(to(h.at))))
  // ---- the corners: where two streets of different names meet
  type Corner = { at: P2; a: Street2; b: Street2; da: P2; db: P2 }
  type Street2 = (typeof streets)[number]
  const corners: Corner[] = []
  const named = streets.filter((s) => s.name && !/^\d+$/.test(s.name) && s.line.length > 1)
  const cutOf = (p: P2, q: P2, r: P2, s: P2, slack: number): { at: P2; da: P2; db: P2 } | null => {
    const [ax, ay, bx, by] = [q[0] - p[0], q[1] - p[1], s[0] - r[0], s[1] - r[1]]
    const [la, lb] = [Math.hypot(ax, ay), Math.hypot(bx, by)]
    const d = ax * by - ay * bx
    if (la < 0.5 || lb < 0.5 || Math.abs(d) / (la * lb) < 0.45) return null
    const t = ((r[0] - p[0]) * by - (r[1] - p[1]) * bx) / d
    const u = ((r[0] - p[0]) * ay - (r[1] - p[1]) * ax) / d
    if (t * la < -slack || t * la > la + slack || u * lb < -slack || u * lb > lb + slack) return null
    return { at: [p[0] + ax * t, p[1] + ay * t], da: [ax / la, ay / la], db: [bx / lb, by / lb] }
  }
  named.forEach((a, i) => named.slice(i + 1).forEach((b) => {
    if (a.name === b.name) return
    for (let m = 1; m < a.line.length; m++) for (let n = 1; n < b.line.length; n++) {
      const x = cutOf(a.line[m - 1], a.line[m], b.line[n - 1], b.line[n], Math.max(a.half, b.half) + 3)
      if (x && near(x.at) < reach && !corners.some((c) => far(c.at, x.at) < 16 && [c.a.name, c.b.name].includes(a.name) && [c.a.name, c.b.name].includes(b.name))) corners.push({ ...x, a, b })
    }
  }))
  corners.sort((p, q) => near(p.at) - near(q.at))
  for (const c of corners) {
    // on a post: as near the walk as there is room, and across from it as well where she passes
    const sin = Math.abs(c.da[0] * c.db[1] - c.da[1] * c.db[0])
    const spots: { p: P2; x: number; y: number; d: number }[] = []
    for (const x of [1, -1]) for (const y of [1, -1])
      for (const out of [0.7, 1.4, 2.2, 3.2, 4.4]) {
        const [u, v] = [(x * (c.b.half + out)) / sin, (y * (c.a.half + out)) / sin]
        const p: P2 = [c.at[0] + c.da[0] * u + c.db[0] * v, c.at[1] + c.da[1] * u + c.db[1] * v]
        if (floor.at(p) !== PAVED || !open(p)) continue
        spots.push({ p, x, y, d: near(p) })
        break
      }
    spots.sort((p, q) => p.d - q.d)
    const first = spots[0]
    const across = first && spots.find((s) => s.x === -first.x && s.y === -first.y)
    for (const s of first ? [first, ...(across && near(c.at) < 26 ? [across] : [])] : []) {
      stand(s.p, 3.3)
      signs.push({ what: 'corner', at: s.p, out: [-c.da[1], c.da[0]] })
      const flag = (name: string, dir: P2, side: number, y: number) => {
        const m = placed(s.p[0], y, s.p[1], Math.atan2(-dir[1], dir[0])).multiply(placed(side * 0.5, 0, -0.07))
        board(told, lightbox(name), RECT, 0.88, 0.515, m, { thick: 0.14, both: true, glow: 0.34, tin: new THREE.Color('#17181A') })
        for (const h of [0.12, -0.12]) metal.put(clamp, placed(s.p[0], y + h, s.p[1], Math.atan2(-dir[1], dir[0])).multiply(placed(side * 0.05, 0, 0)), TIN)
      }
      flag(c.a.name!, c.da, s.x, 2.95)
      flag(c.b.name!, c.db, s.y, 2.95)
    }
    // on the walls of the houses at the corner, a plate for each of the two streets
    for (const st of [c.a, c.b]) {
      let best: { d: number; at: P2; out: P2 } | null = null
      const seen = new Set<number>()
      for (let r = 6; r < 24; r += 4) for (let a = 0; a < 8; a++) {
        const h = blocks.at([c.at[0] + Math.cos(a * 0.785) * r, c.at[1] + Math.sin(a * 0.785) * r], 3)
        // not under the balconies of a house on stilts: there it would hang in the dark, cut by the beam
        if (h < 0 || seen.has(h) || land.ours[h] || onStilts.has(h)) continue
        seen.add(h)
        for (const w of blocks.walls(h)) {
          if (w.long < 2.6 || w.street > 13) continue
          const m: P2 = [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2]
          if (nearestStreet([m[0] + w.out[0] * 2, m[1] + w.out[1] * 2], streets)?.street.name !== st.name) continue
          for (const [e, f] of [[w.a, w.b], [w.b, w.a]] as const) {
            const at: P2 = [e[0] + ((f[0] - e[0]) / w.long) * 0.75, e[1] + ((f[1] - e[1]) / w.long) * 0.75]
            const t = far(at, w.a)
            if (taken(h, w.a).some(([p, q]) => t > p - 0.45 && t < q + 0.45) || (land.home && far(land.home.at, at) < 3)) continue
            const d = far(e, c.at) + w.street * 0.7 + near(at) * 0.15
            if (d < 24 && (!best || d < best.d)) best = { d, at, out: w.out }
          }
        }
      }
      if (best) signs.push({ what: 'wall', at: best.at, out: best.out }), board(told, nameplate(st.name!), RECT, 0.78, 0.33, placed(best.at[0] + best.out[0] * 0.012, 3.02, best.at[1] + best.out[1] * 0.012, Math.atan2(best.out[0], best.out[1])), { thick: 0.014, glow: 0.1 })
    }
  }

  // ---- the numbers of the houses: a box of light by the way in, with the number and the street
  const boxes: P2[] = []
  const stilts = new Map<number, boolean>()
  for (const h of real.houses?.houses ?? []) if ((h.stilts ?? 0) > 0) stilts.set(blocks.at(to(h.at)), true)
  for (const h of [...real.numbers].map((n) => ({ ...n, p: to(n.at) })).sort((a, b) => near(a.p) - near(b.p))) {
    if (near(h.p) > (small ? 35 : 60)) break
    if (land.home && land.home.n === h.n && (land.home.street ?? null) === (h.street ?? null)) continue
    const i = blocks.at(h.p, 6)
    if (i < 0) continue
    const w = blocks.walls(i).filter((e) => e.long > 1.6 && e.street < 16).sort((a, b) => onLine(h.p, [a.a, a.b]).d + a.street - onLine(h.p, [b.a, b.b]).d - b.street)[0]
    if (!w) continue
    const t0 = far(w.a, onLine(h.p, [w.a, w.b]).at)
    const shops = taken(i, w.a)
    // beside the door, not over it
    const t = [t0 + 2.05, t0 - 2.05, t0 + 2.6, t0 - 2.6, w.long - 0.4, 0.4].map((x) => Math.min(w.long - 0.4, Math.max(0.4, x)))[w.long > 5 ? (t0 > w.long / 2 ? 1 : 0) : 4]
    const at: P2 = [w.a[0] + ((w.b[0] - w.a[0]) * t) / w.long, w.a[1] + ((w.b[1] - w.a[1]) * t) / w.long]
    if (boxes.some((q) => far(q, at) < 0.8) || (land.home && far(land.home.at, at) < 2)) continue
    boxes.push(at)
    const street = h.street ? plateOf(h.street).text : null
    const box = words.add(`no ${h.n} ${street}`, 160, 160, (g) => {
      g.scale(0.8, 0.8)
      g.fillStyle = '#F7F7F2'
      g.fillRect(-2, -2, 204, 204)
      g.fillStyle = BLUE
      g.fillRect(9, 9, 182, street ? 132 : 182)
      g.fillStyle = '#FFFFFF'
      say(g, String(h.n), 100, street ? 118 : 140, 118, 166, 700)
      g.fillStyle = '#17386F'
      g.direction = 'rtl'
      if (street) say(g, street, 100, 178, 38, 178, 700)
    })
    const y = shops.some(([a, b]) => t > a - 0.3 && t < b + 0.3) ? 3.34 : stilts.get(i) ? 2.79 : 2.5
    signs.push({ what: 'number', at, out: w.out })
    board(told, box, RECT, 0.4, 0.4, placed(at[0], y, at[1], Math.atan2(w.out[0], w.out[1])), { thick: 0.085, glow: 1.5, tin: WHITE })
  }

  // ---- the crossings without a light: a sign on the right of whoever drives up to it, and its other face for who comes back
  const right = (d: P2): P2 => [-d[1], d[0]]
  const beside = (p: P2, d: P2, half: number, side: 1 | -1, back: number[]): P2 | null => {
    const r = right(d)
    for (const b of back) for (const o of [0.55, 0.8, 1.15]) {
      const q: P2 = [p[0] - d[0] * b + r[0] * side * (half + o), p[1] - d[1] * b + r[1] * side * (half + o)]
      if (open(q)) return q
    }
    return null
  }
  for (const c of crossings) {
    if (c.lit || near(c.at) > reach) continue
    for (const d of flows(c.at, c.dir)) {
      const q = beside(c.at, d, c.half, 1, [2.1, 2.5, 1.9])
      if (q) law(q, [-d[0], -d[1]], [{ law: 'cross', both: 'cross', w: 0.6 }])
    }
  }

  // ---- the way to a school: children, on every road that comes near it
  const ring = land.school && [...land.school.ring, land.school.ring[0]]
  if (land.school && ring) {
    const put: { p: P2; d: P2 }[] = []
    for (const s of streets) {
      if (s.half < 2) continue
      for (let i = 1; i < s.line.length; i++) {
        const [a, b] = [s.line[i - 1], s.line[i]]
        const n = far(a, b)
        for (let t = 0; t < n; t += 4) {
          const p: P2 = [a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n]
          const g = onLine(p, ring).d - s.half
          if (g > 34 || g < 16 || near(p) > reach) continue
          const dir: P2 = [(b[0] - a[0]) / n, (b[1] - a[1]) / n]
          for (const d of flows(p, dir)) {
            // only on the way towards it
            const ahead: P2 = [p[0] + d[0] * 12, p[1] + d[1] * 12]
            if (onLine(ahead, ring).d > onLine(p, ring).d - 7 || put.some((q) => far(q.p, p) < 45 && q.d[0] * d[0] + q.d[1] * d[1] > 0.5)) continue
            const q = beside(p, d, s.half, 1, [0, 1])
            if (q) put.push({ p, d }), law(q, [-d[0], -d[1]], [{ law: 'school', w: 0.7 }])
          }
        }
      }
    }
  }

  // ---- one-way streets: the arrow at the mouth, and no entry at the other end, for both sides of the road
  for (const a of axes) {
    if (!a.oneway || a.line.length < 2) continue
    const st = nearestStreet(a.line[Math.floor(a.line.length / 2)], streets)
    const half = st && st.d < 7 ? st.street.half : 3
    const same = (p: P2) => axes.some((o) => o !== a && o.name === a.name && o.oneway && Math.min(far(o.line[0], p), far(o.line[o.line.length - 1], p)) < 3)
    const [s, e] = [a.line[0], a.line[a.line.length - 1]]
    const d0 = onLine([s[0] + (a.line[1][0] - s[0]) * 0.2, s[1] + (a.line[1][1] - s[1]) * 0.2], a.line).dir
    const last = a.line[a.line.length - 2]
    const n = far(last, e) || 1
    const d1: P2 = [(e[0] - last[0]) / n, (e[1] - last[1]) / n]
    if (near(s) < reach && !same(s)) {
      const q = beside(s, d0, half, 1, [-8, -10, -12])
      if (q) law(q, [-d0[0], -d0[1]], [{ law: 'oneway', w: 0.5 }, ...(a.speed === 30 ? [{ law: 'thirty' as const, w: 0.5 }] : [])])
    }
    if (near(e) < reach && !same(e)) {
      const q = beside(e, d1, half, -1, [8, 10, 12])
      if (q) law(q, d1, [{ law: 'noentry', w: 0.55 }])
    }
  }

  // ---- what OpenStreetMap and the city have at a place of its own
  for (const s of facts?.signs ?? []) {
    if (s.kind !== 'stop' && s.kind !== 'give_way') continue
    const p = to(s.at)
    const st = nearestStreet(p, streets)
    if (!st || st.d > st.street.half + 3 || near(p) > reach) continue
    // it is meant for whoever leaves this road: towards the nearer junction
    const j = corners.filter((c) => c.a === st.street || c.b === st.street).sort((a, b) => far(a.at, p) - far(b.at, p))[0]
    const flow = flows(st.at, st.dir)
    const d = flow.length === 1 || !j ? flow[0] : (j.at[0] - st.at[0]) * st.dir[0] + (j.at[1] - st.at[1]) * st.dir[1] > 0 ? st.dir : ([-st.dir[0], -st.dir[1]] as P2)
    const q = beside(st.at, d, st.street.half, 1, [0, 0.8, 1.6])
    if (q) law(q, [-d[0], -d[1]], [{ law: s.kind === 'stop' ? 'stop' : 'giveway', w: 0.65 }])
  }
  for (const s of facts?.loading ?? []) {
    const p = to(s.at)
    const st = nearestStreet(p, streets)
    if (!st || near(p) > reach) continue
    const side = Math.sign((p[0] - st.at[0]) * -st.dir[1] + (p[1] - st.at[1]) * st.dir[0]) || 1
    const q = beside(st.at, st.dir, st.street.half, side as 1 | -1, [0, 1, -1, 2])
    if (!q) continue
    // the words of the sign as the city has them, line by line
    const tall = Math.min(420, 60 + s.says.length * 32)
    const box = words.add(`load ${s.says.join()}`, 300, tall, (g, w, h) => {
      g.fillStyle = '#F4B81F'
      g.fillRect(-2, -2, w + 4, h + 4)
      g.strokeStyle = '#1a1a1a'
      g.lineWidth = 4
      g.strokeRect(8, 8, w - 16, h - 16)
      g.fillStyle = '#1a1a1a'
      g.direction = 'rtl'
      const step = (h - 44) / s.says.length
      s.says.forEach((l, i) => say(g, l, w / 2, 30 + step * (i + 0.72), Math.min(27, step * 0.86), w - 34, 600))
    })
    const f = flows(st.at, st.dir)[0]
    const way: P2 = f[0] * st.dir[0] + f[1] * st.dir[1] > 0 === side > 0 ? [-f[0], -f[1]] : f
    if (box) law(q, way, [{ law: 'nopark', w: 0.5 }, { box, w: 0.5, h: (0.5 * tall) / 300 }], 1.95)
  }
  // where a way for bicycles begins
  for (const w of real.bikeways) {
    const line = w.line.map(to)
    const [a, b] = [line[0], line[1]]
    if (!b || near(a) > reach) continue
    const n = far(a, b) || 1
    const d: P2 = [(b[0] - a[0]) / n, (b[1] - a[1]) / n]
    const q = beside(a, d, 1.2, 1, [-1, -2.5]) ?? beside(a, d, 1.2, -1, [-1, -2.5])
    if (q) law(q, [-d[0], -d[1]], [{ law: 'bike', w: 0.45 }], 2.1)
  }

  // ---- the signs of the bus stops, by the shelters that dress.ts has set down
  const stopAt = (p: P2, name: string, turn: number) => {
    const n = facts?.stops.filter((s) => s.name === name).sort((a, b) => far(to(a.at), p) - far(to(b.at), p))[0]?.n ?? null
    const buses = real.facts?.lines.find((l) => l.n === String(n))?.lines ?? []
    // white and blue above with its name and number, and under it the yellow table of the buses that stop here
    const box = words.add(`stop ${name} ${n}`, 384, 360, (g, w, h) => {
      g.fillStyle = '#F3AE1C'
      g.fillRect(-2, -2, w + 4, h + 4)
      g.fillStyle = '#FFFFFF'
      g.fillRect(-2, -2, w + 4, 122)
      g.fillStyle = '#23479A'
      g.fillRect(-2, -2, 96, 122)
      // the bus from in front
      g.fillStyle = '#FFFFFF'
      g.beginPath()
      g.roundRect(22, 20, 52, 66, 9)
      g.fill()
      for (const x of [28, 58]) g.fillRect(x, 84, 10, 11)
      g.fillStyle = '#23479A'
      g.beginPath()
      g.roundRect(28, 33, 40, 27, 4)
      g.fill()
      for (const x of [33, 63]) disc(g, x, 73, 4, '#23479A')
      g.fillStyle = '#1d2a4a'
      g.direction = 'rtl'
      const [one, two] = name.split('/')
      const mid = (w + 94) / 2
      say(g, one, mid, two ? 38 : 52, 34, w - 112, 700)
      if (two) say(g, two, mid, 72, 30, w - 112, 600)
      if (n) say(g, String(n), mid, 107, 27, w - 112, 700)
      const rows = Math.max(4, Math.ceil(buses.length / 3))
      const tall = (h - 126) / rows
      g.strokeStyle = 'rgba(30,24,10,0.55)'
      g.lineWidth = 2
      for (let i = 0; i <= rows; i++) g.beginPath(), g.moveTo(10, 124 + i * tall), g.lineTo(w - 10, 124 + i * tall), g.stroke()
      g.fillStyle = '#17140d'
      g.direction = 'ltr'
      buses.forEach((l, i) => say(g, l, w - 64 - (i % 3) * 124, 124 + (Math.floor(i / 3) + 0.76) * tall, Math.min(46, tall * 0.8), 112, 800))
    })
    stand(p, 3.35)
    signs.push({ what: 'stop flag', at: p, out: [Math.sin(turn + 1.57), Math.cos(turn + 1.57)] })
    board(told, box, RECT, 0.74, 0.69, placed(p[0], 2.95, p[1], turn + Math.PI / 2).multiply(placed(0.42, 0, -0.012)), { thick: 0.024, both: true, glow: 0.18, tin: new THREE.Color('#3b3f42') })
    // the lit poster of the shelter: our own, on both of its sides
    const poster = words.add('poster', 300, 460, (g, w, h) => {
      g.fillStyle = '#FFD54A'
      g.fillRect(-2, -2, w + 4, h + 4)
      g.fillStyle = '#FBF7E8'
      g.fillRect(-2, h * 0.74, w + 4, h)
      // she goes to school, as in the drawings: ochre, with a red bag
      const shape = (f: string, d: string) => ((g.fillStyle = f), g.fill(new Path2D(d)))
      shape('#B9791F', 'M128 296L116 352L104 386L124 388L140 350L152 306L168 350L184 386L204 382L188 344L178 292Z')
      shape('#D9962F', 'M126 196Q152 184 178 196L186 300Q152 310 118 300Z')
      shape('#C9503F', 'M120 200Q96 204 98 236L102 272Q104 284 124 282Z')
      shape('#E8B66A', 'M174 204Q200 222 214 252L204 258Q186 238 172 228Z')
      disc(g, 153, 160, 27, '#E8B66A')
      shape('#8A5418', 'M126 164Q122 130 154 130Q182 132 180 156Q160 146 142 152Q136 170 118 192Q108 190 112 176Z')
      g.fillStyle = '#231F18'
      g.direction = 'rtl'
      say(g, 'העיר עונה', w / 2, 62, 60, w - 40, 800)
      say(g, 'לילד', w / 2, 112, 60, w - 40, 800)
    })
    const own = placed(p[0], 0, p[1], turn).multiply(placed(2.5, 0, -0.55))
    for (const k of [1, -1]) board(told, poster, RECT, 1.18, 1.86, own.clone().multiply(placed(1.98 + k * 0.088, 1.27, -0.02, (k * Math.PI) / 2)), { thick: 0.004, glow: 0.9 })
    for (const y of [3.16, 2.74]) metal.put(clamp, placed(p[0], y, p[1], turn + Math.PI / 2).multiply(placed(0.03, 0, 0)), TIN)
  }

  const finish = () => {
    sheen(group, face, laws, null, true)
    sheen(group, told, words, night, true)
    sheen(group, metal, null, null, false)
  }
  return { stopAt, finish, law, words, board, flows, told, /** whether a post may stand here */ may: open }
}
