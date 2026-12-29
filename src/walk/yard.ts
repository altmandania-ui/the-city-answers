// What is in a school yard: the paint on its ground, the court, the sails, the slide, the bench along the fence, the drawings on
// the wall, the bell, and the children who are already there when she comes in.
import * as THREE from 'three'
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js'
import type { P2 } from '../find/api'
import { far } from './ground'
import { figure } from './kit'
import type { Pose } from './people'
import { rising, roll } from './stagehand'
import { grain, matter } from './matter'
import type { Mass, V3 } from './schools/mass'
import { FLAT } from './flat'

const flat = new THREE.Color()
/** paint on the ground: each piece lies over the one before, and all of it is one sheet */
export class Cloth {
  private p: number[] = []
  private c: number[] = []
  private tri(a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2) {
    const up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0
    for (const v of up ? [a, b, c] : [a, c, b]) this.p.push(v.x, 0, v.y), this.c.push(flat.r, flat.g, flat.b)
  }
  poly(ring: P2[], colour: string, holes: P2[][] = []) {
    flat.set(colour)
    const [r, h] = [ring, ...holes].map((l) => l.map((p) => new THREE.Vector2(...p))).reduce<[THREE.Vector2[], THREE.Vector2[][]]>((o, l, i) => (i ? [o[0], [...o[1], l]] : [l, []]), [[], []])
    const all = [r, ...h].flat()
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(r, h)) this.tri(all[a], all[b], all[c])
  }
  disc(at: P2, r: number, colour: string, from = 0, to = Math.PI * 2, n = 28) {
    const arc = Array.from({ length: n + 1 }, (_, i): P2 => [at[0] + Math.cos(from + ((to - from) * i) / n) * r, at[1] + Math.sin(from + ((to - from) * i) / n) * r])
    this.poly(to - from > 6.28 ? arc.slice(0, -1) : [at, ...arc], colour)
  }
  line(pts: P2[], wide: number, colour: string, close = false) {
    flat.set(colour)
    const all = close ? [...pts, pts[0]] : pts
    const side = (i: number): P2 => {
      const [a, b] = [all[Math.max(0, i - 1)], all[Math.min(all.length - 1, i + 1)]]
      const [u, v] = close && (i === 0 || i === all.length - 1) ? [all[all.length - 2], all[1]] : [a, b]
      const n = far(u, v) || 1
      return [(-(v[1] - u[1]) / n) * (wide / 2), ((v[0] - u[0]) / n) * (wide / 2)]
    }
    for (let i = 1; i < all.length; i++) {
      const [p, q] = [all[i - 1], all[i]]
      // straight pieces keep their own width; a bow shares its corners
      const n = far(p, q) || 1
      const own: P2 = [(-(q[1] - p[1]) / n) * (wide / 2), ((q[0] - p[0]) / n) * (wide / 2)]
      const [s0, s1] = pts.length > 8 ? [side(i - 1), side(i)] : [own, own]
      const v = [[p[0] + s0[0], p[1] + s0[1]], [q[0] + s1[0], q[1] + s1[1]], [q[0] - s1[0], q[1] - s1[1]], [p[0] - s0[0], p[1] - s0[1]]].map(([x, z]) => new THREE.Vector2(x, z))
      this.tri(v[0], v[1], v[2])
      this.tri(v[0], v[2], v[3])
    }
  }
  /** `map` is laid in metres, `tile` of them to a repeat */
  done(group: THREE.Group, order: number, map: THREE.Texture | null, tile: number, rough = 0.92) {
    if (!this.p.length) return
    let g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    // small enough pieces to fold with the city
    g = new TessellateModifier(9, 6).modify(g)
    const at = g.getAttribute('position')
    g.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => [at.getX(i) / tile, at.getZ(i) / tile]).flat(), 2))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: at.count }, () => [0, 1, 0]).flat(), 3))
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map, roughness: rough, envMapIntensity: 0.5, side: THREE.DoubleSide, depthWrite: false, depthTest: false }))
    m.renderOrder = order
    m.receiveShadow = true
    m.frustumCulled = false
    m.name = 'school ground'
    group.add(m)
  }
}

const drawn = (w: number, h: number, by: (g: CanvasRenderingContext2D) => void, tiled = false) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  by(c.getContext('2d', FLAT)!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  if (tiled) t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}
/** concrete pavers, ten by twenty, the mix of sand and grey one lays in a yard. 2.4 metres to a repeat, white in the middle */
export const pavers = () =>
  drawn(1024, 1024, (g) => {
    const [cols, rows] = [12, 24]
    const [w, h] = [1024 / cols, 1024 / rows]
    g.fillStyle = '#8d8579'
    g.fillRect(0, 0, 1024, 1024)
    for (let r = 0; r < rows; r++) for (let c = -1; c < cols; c++) {
      const n = r * 31 + ((c + cols) % cols)
      const v = 214 + (roll(n) - 0.5) * 36
      const warm = 6 + (roll(n + 0.4) - 0.4) * 16
      g.fillStyle = `rgb(${v + warm},${v},${v - warm * 0.8})`
      g.fillRect(c * w + (r % 2) * (w / 2) + 1.5, r * h + 1.5, w - 3, h - 3)
    }
    for (let i = 0; i < 2600; i++) (g.fillStyle = `rgba(${roll(i) > 0.5 ? '60,52,44' : '255,250,240'},${0.03 + roll(i + 0.2) * 0.05})`), g.fillRect(roll(i + 0.5) * 1024, roll(i + 0.7) * 1024, 1 + roll(i + 0.1) * 5, 1 + roll(i + 0.6) * 5)
  }, true)
/** the fine grain of poured rubber and of painted asphalt */
export const grit = () => grain('road.jpg', 0.55)

/** a picture fixed on a wall */
export function pin(group: THREE.Group, map: THREE.Texture, at: THREE.Matrix4, w: number, h: number) {
  const g = new THREE.PlaneGeometry(w, h).applyMatrix4(at)
  g.setAttribute('away', new THREE.Float32BufferAttribute(new Float32Array(4).fill(0.05), 1))
  const m = new THREE.Mesh(g, rising(new THREE.MeshLambertMaterial({ map, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })))
  m.receiveShadow = true
  m.frustumCulled = false
  group.add(m)
}
/** black letters, one line under the other, set to the right */
export const letters = (lines: [string, number][], w: number, h: number) =>
  drawn(w, h, (g) => {
    g.fillStyle = '#1d1c1b'
    g.textAlign = 'right'
    g.direction = 'rtl'
    g.textBaseline = 'alphabetic'
    let y = 0
    for (const [text, size] of lines) {
      let s = size
      do g.font = `800 ${s}px Heebo, "Arial Hebrew", sans-serif`
      while (g.measureText(text).width > w - 12 && (s -= 2) > 14)
      y += s * 0.98
      g.fillText(text, w - 6, y)
    }
  })
/** hands that were dipped in paint and pressed on the wall */
export const hands = (colours: string[]) =>
  drawn(64 * colours.length, 80, (g) =>
    colours.forEach((c, i) => {
      g.save()
      g.translate(32 + i * 64, 46)
      g.rotate((roll(i + 5) - 0.5) * 0.7)
      g.scale(i % 2 ? -1 : 1, 1)
      g.fillStyle = g.strokeStyle = c
      g.lineCap = 'round'
      g.globalAlpha = 0.88
      g.beginPath()
      g.ellipse(0, 6, 12, 13, 0, 0, 7)
      g.fill()
      for (const [a, long, wide] of [[-0.55, 25, 6], [-0.2, 30, 6.4], [0.1, 31, 6.4], [0.42, 27, 6], [1.25, 21, 7]]) (g.lineWidth = wide), g.beginPath(), g.moveTo(Math.sin(a) * 9, 4 - Math.cos(a) * 8), g.lineTo(Math.sin(a) * long, 4 - Math.cos(a) * long), g.stroke()
      g.restore()
    }),
  )

/** a wall that a class has painted: the sea, a house, a bus, a cat, birds, themselves. No words. */
export const mural = (seed: number, w = 2048, h = 512) =>
  drawn(w, h, (g) => {
    const dice = (n: number) => roll(seed * 13.7 + n)
    const pick = (n: number, a: string[]) => a[Math.floor(dice(n) * a.length)]
    const hues = ['#E2574C', '#F0A430', '#2F7FB8', '#4C9A5B', '#8A5BA6', '#E98BA6', '#2C4A6E', '#F4C93B']
    g.lineCap = g.lineJoin = 'round'
    // a brush held by a small hand: the line trembles
    const brush = (pts: number[][], wide: number, colour: string, fill = false) => {
      g.strokeStyle = g.fillStyle = colour
      g.lineWidth = wide
      g.beginPath()
      pts.forEach(([x, y], i) => g.lineTo(x + (dice(i + x) - 0.5) * wide * 0.7, y + (dice(i + y + 0.3) - 0.5) * wide * 0.7))
      if (fill) g.closePath(), g.fill()
      g.stroke()
    }
    const blob = (x: number, y: number, rx: number, ry: number, colour: string, n = 22) => brush(Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.283) * rx * (0.94 + dice(i + x) * 0.12), y + Math.sin((i / n) * 6.283) * ry * (0.94 + dice(i + y) * 0.12)]), 4, colour, true)
    // the ground they stand on, and the sea at one end
    brush([...Array.from({ length: 30 }, (_, i) => [(i / 29) * w, h - 74 - Math.sin(i * 0.7 + seed) * 16]), [w, h + 20], [0, h + 20]], 8, '#6FAE62', true)
    brush([...Array.from({ length: 14 }, (_, i) => [w * 0.7 + (i / 13) * w * 0.32, h - 118 + Math.sin(i * 1.7) * 9]), [w * 1.02, h + 20], [w * 0.73, h + 20]], 8, '#3F9CC9', true)
    for (let i = 0; i < 9; i++) brush([0, 1, 2, 3].map((k) => [w * 0.76 + dice(i) * w * 0.2 + k * 16, h - 78 + dice(i + 0.5) * 52 + (k % 2) * 8]), 5, '#D9EEF5')
    // the sun
    blob(150, 116, 58, 58, '#F6BE2C')
    for (let i = 0; i < 12; i++) brush([[150 + Math.cos(i * 0.5236) * 78, 116 + Math.sin(i * 0.5236) * 78], [150 + Math.cos(i * 0.5236) * 112, 116 + Math.sin(i * 0.5236) * 108]], 10, i % 2 ? '#F0A430' : '#F6BE2C')
    // houses with flat roofs, as the ones they live in
    for (let i = 0; i < 3; i++) {
      const [x, hh, c] = [w * (0.18 + i * 0.075), 150 + dice(i + 9) * 90, pick(i + 3, ['#F2E3C2', '#F3B7A0', '#BFD8E6', '#F6D98B'])]
      brush([[x, h - 86], [x, h - 86 - hh], [x + 116, h - 86 - hh], [x + 116, h - 86]], 7, c, true)
      for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) if (hh > 70 + r * 58) brush([[x + 20 + k * 48, h - 118 - r * 58], [x + 48 + k * 48, h - 118 - r * 58], [x + 48 + k * 48, h - 146 - r * 58], [x + 20 + k * 48, h - 146 - r * 58]], 4, '#3B6C8C', true)
    }
    // a tree, a bus, a cat
    for (const x of [w * 0.135, w * 0.62]) {
      brush([[x, h - 80], [x + 4, h - 210]], 24, '#8A5A34')
      for (let i = 0; i < 7; i++) blob(x + Math.cos(i * 0.9) * 46, h - 250 + Math.sin(i * 0.9) * 40, 42, 38, i % 2 ? '#4C9A5B' : '#64AF5B')
      for (let i = 0; i < 8; i++) blob(x + Math.cos(i * 2.1) * 62, h - 250 + Math.sin(i * 2.1) * 48, 8, 8, '#E2574C', 9)
    }
    const bus = w * 0.45
    brush([[bus, h - 96], [bus, h - 206], [bus + 220, h - 206], [bus + 236, h - 160], [bus + 236, h - 96]], 8, '#4C9A5B', true)
    for (let i = 0; i < 4; i++) brush([[bus + 16 + i * 52, h - 148], [bus + 54 + i * 52, h - 148], [bus + 54 + i * 52, h - 190], [bus + 16 + i * 52, h - 190]], 4, '#E9F2F4', true)
    for (const k of [52, 184]) blob(bus + k, h - 92, 25, 25, '#2B2B30'), blob(bus + k, h - 92, 10, 10, '#D9D9D6', 10)
    const cat = w * 0.665
    blob(cat + 48, h - 118, 48, 27, '#E08B3A'), blob(cat + 104, h - 150, 25, 23, '#E08B3A')
    brush([[cat + 86, h - 166], [cat + 90, h - 192], [cat + 104, h - 172]], 5, '#E08B3A', true), brush([[cat + 106, h - 172], [cat + 122, h - 192], [cat + 124, h - 164]], 5, '#E08B3A', true)
    brush([[cat + 4, h - 124], [cat - 24, h - 158], [cat - 12, h - 186]], 11, '#E08B3A')
    for (const k of [18, 38, 62, 80]) brush([[cat + k, h - 100], [cat + k, h - 74]], 11, '#E08B3A')
    for (const k of [97, 112]) blob(cat + k, h - 153, 3, 4, '#22201E', 8)
    // themselves, hand in hand
    const n = 5
    for (let i = 0; i < n; i++) {
      const [x, y, c] = [w * 0.285 + i * 66, h - 84, pick(i + 21, hues)]
      const tall = 118 + dice(i + 30) * 30
      brush([[x, y], [x + 7, y - tall * 0.38]], 9, '#35507A'), brush([[x + 22, y], [x + 15, y - tall * 0.38]], 9, '#35507A')
      brush(i % 2 ? [[x - 10, y - tall * 0.34], [x + 11, y - tall * 0.76], [x + 32, y - tall * 0.34]] : [[x - 2, y - tall * 0.36], [x, y - tall * 0.74], [x + 22, y - tall * 0.74], [x + 24, y - tall * 0.36]], 6, c, true)
      brush([[x + 2, y - tall * 0.68], [x - 22, y - tall * 0.5]], 7, pick(i + 41, ['#C98F63', '#8A5A3C', '#EBC19D']))
      brush([[x + 20, y - tall * 0.68], [x + 44, y - tall * 0.5]], 7, pick(i + 41, ['#C98F63', '#8A5A3C', '#EBC19D']))
      blob(x + 11, y - tall * 0.92, 17, 18, pick(i + 41, ['#C98F63', '#8A5A3C', '#EBC19D']), 14)
      brush([[x - 5, y - tall * 0.95], [x + 1, y - tall * 1.07], [x + 21, y - tall * 1.07], [x + 27, y - tall * 0.95]], 8, pick(i + 51, ['#2B211C', '#6B4426', '#C99A3E']))
      brush([[x + 5, y - tall * 0.87], [x + 11, y - tall * 0.84], [x + 17, y - tall * 0.87]], 3, '#8A2F2A')
    }
    // fish, a boat, birds, flowers
    for (let i = 0; i < 4; i++) {
      const [x, y, c] = [w * (0.8 + i * 0.05), h - 34 - (i % 2) * 26, pick(i + 61, hues)]
      blob(x, y, 20, 10, c, 12), brush([[x - 17, y], [x - 34, y - 10], [x - 34, y + 10]], 4, c, true)
    }
    const boat = w * 0.86
    brush([[boat, h - 126], [boat + 22, h - 96], [boat + 104, h - 96], [boat + 128, h - 126]], 7, '#E2574C', true), brush([[boat + 62, h - 130], [boat + 62, h - 236]], 7, '#6B4426'), brush([[boat + 70, h - 232], [boat + 70, h - 142], [boat + 124, h - 142]], 5, '#FBF3DF', true)
    for (let i = 0; i < 9; i++) {
      const [x, y] = [w * (0.3 + dice(i + 70) * 0.66), 46 + dice(i + 71) * 100]
      brush([[x - 20, y - 8], [x - 8, y - 14], [x, y], [x + 9, y - 14], [x + 21, y - 8]], 5, pick(i + 72, hues))
    }
    for (let i = 0; i < 16; i++) {
      const [x, y, c] = [w * 0.02 + dice(i + 80) * w * 0.66, h - 34 - dice(i + 81) * 22, pick(i + 82, hues)]
      brush([[x, h], [x, y]], 5, '#2F6B3C')
      for (let k = 0; k < 5; k++) blob(x + Math.cos(k * 1.257) * 11, y + Math.sin(k * 1.257) * 11, 8, 8, c, 9)
      blob(x, y, 5, 5, '#F6E27A', 8)
    }
  })

// ---- things that stand in a yard, built with the tools of the houses

/** woven steel wire in a frame, two metres high: `net` collects the wire */
export class Net {
  private p: number[] = []
  private uv: number[] = []
  panel(m: Mass, a: P2, b: P2, high: number, colour: string, foot = 0.06) {
    const n = m.wall(a, b)
    const t = 0.025
    m.box('metal', -t, t, 0, high, -t, t, colour, 'b')
    m.box('metal', 0, n, foot, foot + 0.04, -0.015, 0.015, colour, 'lr')
    m.box('metal', 0, n, high - 0.05, high - 0.01, -0.015, 0.015, colour, 'lr')
    const v = new THREE.Vector3()
    for (const [x, y] of [[0, foot], [n, foot], [n, high - 0.03], [0, foot], [n, high - 0.03], [0, high - 0.03]]) v.set(x, y, 0).applyMatrix4(m.at), this.p.push(v.x, v.y, v.z), this.uv.push(x / 0.5, y / 0.5)
  }
  run(m: Mass, a: P2, b: P2, high: number, colour: string) {
    const n = Math.max(1, Math.round(far(a, b) / 2.4))
    const on = (i: number): P2 => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]
    for (let i = 0; i < n; i++) this.panel(m, on(i), on(i + 1), high, colour)
    m.wall(b, a)
    m.box('metal', -0.025, 0.025, 0, high, -0.025, 0.025, colour, 'b')
  }
  done(group: THREE.Group, colour: string, wide = [0.05, 0.05]) {
    if (!this.p.length) return
    const map = drawn(256, 256, (g) => {
      g.fillStyle = colour
      const [nx, ny] = [0.5 / wide[0], 0.5 / wide[1]]
      for (let i = 0; i < nx; i++) g.fillRect((i / nx) * 256, 0, 3, 256)
      for (let i = 0; i < ny; i++) g.fillRect(0, (i / ny) * 256, 256, 3)
    }, true)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('away', new THREE.Float32BufferAttribute(new Float32Array(this.p.length / 3).fill(0.1), 1))
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, rising(new THREE.MeshLambertMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false })))
    m.frustumCulled = false
    m.name = 'school net'
    group.add(m)
  }
}

/** boards of wood on dark feet. x along it */
export function bench(m: Mass, long: number, high = 0.45, deep = 0.42, back = false) {
  for (let i = 0; i < 3; i++) m.box('wood', -long / 2, long / 2, high - 0.05, high, -deep / 2 + (i * deep) / 3 + 0.01, -deep / 2 + ((i + 1) * deep) / 3 - 0.01, '#B9824E')
  if (back) for (const y of [high + 0.16, high + 0.31]) m.box('wood', -long / 2, long / 2, y, y + 0.1, -deep / 2 - 0.05, -deep / 2 - 0.02, '#B9824E')
  for (const x of [-long / 2 + 0.25, long / 2 - 0.25]) m.box('metal', x - 0.03, x + 0.03, 0, high - 0.05 + (back ? 0.4 : 0), -deep / 2 - 0.02, -deep / 2 + 0.04, '#2B2D2F', 'b'), m.box('metal', x - 0.03, x + 0.03, 0, high - 0.05, deep / 2 - 0.06, deep / 2, '#2B2D2F', 'b')
}
/** a movable basket: a padded blue foot, an arm that leans in, a clear board. It looks at +z */
export function basket(m: Mass, pad = '#2B86DC') {
  m.box('metal', -0.31, 0.31, 0.06, 2, -0.42, 0.24, pad)
  m.box('metal', -0.5, 0.5, 0, 0.06, -0.6, 0.6, '#5E666B')
  m.rod('metal', [0, 1.95, -0.15], [0, 3.3, 1.4], 0.12, '#B9BDBE', 4)
  const z = 1.55
  m.rod('metal', [0, 3.2, 1.3], [0, 3.2, z], 0.06, '#C9CDCE', 4)
  for (const [x0, x1, y0, y1] of [[-0.9, 0.9, 2.86, 2.92], [-0.9, 0.9, 3.86, 3.92], [-0.9, -0.84, 2.86, 3.92], [0.84, 0.9, 2.86, 3.92]]) m.box('metal', x0, x1, y0, y1, z, z + 0.05, pad)
  for (const [x0, x1, y0, y1] of [[-0.3, 0.3, 3.05, 3.09], [-0.3, 0.3, 3.46, 3.5], [-0.3, -0.26, 3.05, 3.5], [0.26, 0.3, 3.05, 3.5]]) m.box('metal', x0, x1, y0, y1, z + 0.01, z + 0.06, '#F4F4F0')
  const on = (i: number, r: number, y: number): V3 => [Math.cos(i * 0.6283) * r, y, z + 0.36 + Math.sin(i * 0.6283) * r]
  for (let i = 0; i < 10; i++) m.rod('metal', on(i, 0.225, 3.05), on(i + 1, 0.225, 3.05), 0.016, '#E0632F', 4), m.rod('metal', on(i, 0.22, 3.05), on(i + 0.5, 0.13, 2.68), 0.006, '#F4F4F0', 3)
}
/** a steel goal with its net. It looks at +z */
export function goal(m: Mass, net: Net) {
  const s = '#6F7779'
  const [w, h] = [1.5, 2]
  for (const x of [-w, w]) m.rod('metal', [x, 0, 0], [x, h, 0], 0.045, s), m.rod('metal', [x, h, 0], [x, h, -0.5], 0.03, s), m.rod('metal', [x, h, -0.5], [x, 0.03, -1], 0.03, s), m.rod('metal', [x, 0.03, 0], [x, 0.03, -1], 0.03, s)
  m.rod('metal', [-w, h, 0], [w, h, 0], 0.045, s)
  m.rod('metal', [-w, 0.03, -1], [w, 0.03, -1], 0.03, s)
  const at = m.at.clone()
  const p = (x: number, z: number): P2 => ((v) => [v.x, v.z] as P2)(new THREE.Vector3(x, 0, z).applyMatrix4(at))
  net.panel(m, p(-w, -0.75), p(w, -0.75), h, s)
  net.panel(m, p(-w, 0), p(-w, -0.75), h, s)
  net.panel(m, p(w, -0.75), p(w, 0), h, s)
  m.at.copy(at)
}
/** a tower with a roof of nothing but sky: steps up one side, a slide down the other. It looks at +z, where the slide ends */
export function slide(m: Mass, colour: string, deck: number, waves = false) {
  const post = '#77808A'
  for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) m.rod('metal', [x, 0, z], [x, deck + 1.05, z], 0.045, post, 8)
  m.box('metal', -0.52, 0.52, deck - 0.06, deck, -0.52, 0.52, '#4E555A')
  for (const x of [-0.5, 0.5]) m.box('plaster', x - 0.02, x + 0.02, deck + 0.12, deck + 0.85, -0.44, 0.44, x < 0 ? '#E9A23B' : '#8FB23C')
  for (let i = 1; i <= Math.round(deck / 0.26); i++) m.rod('metal', [-0.34, i * 0.26, -0.5 - (deck - i * 0.26) * 0.42], [0.34, i * 0.26, -0.5 - (deck - i * 0.26) * 0.42], 0.022, '#C9CDCE', 6)
  for (const x of [-0.36, 0.36]) m.rod('metal', [x, 0, -0.5 - deck * 0.42], [x, deck + 0.9, -0.42], 0.028, post, 6)
  const long = deck * 1.62
  const y = (t: number) => deck * (1 - t) * (waves ? 1 + 0.11 * Math.sin(t * Math.PI * 3) : 1) ** 1 + 0.3 * t * t + (t > 0.86 ? 0 : 0)
  const n = 10
  for (let i = 0; i < n; i++) {
    const [a, b] = [i / n, (i + 1) / n]
    const [z0, z1, y0, y1] = [0.5 + a * long, 0.5 + b * long, y(a), y(b)]
    m.quad('plaster', [-0.27, y1, z1], [0.27, y1, z1], [0.27, y0, z0], [-0.27, y0, z0], colour)
    m.quad('plaster', [0.27, y1 - 0.03, z1], [-0.27, y1 - 0.03, z1], [-0.27, y0 - 0.03, z0], [0.27, y0 - 0.03, z0], colour, 0.7)
    for (const x of [-0.27, 0.27]) for (const s of [1, -1]) m.quad('plaster', ...(s > 0 ? ([[x + 0.02, y1 - 0.03, z1], [x + 0.02, y0 - 0.03, z0], [x + 0.02, y0 + 0.17, z0], [x + 0.02, y1 + 0.17, z1]] as [V3, V3, V3, V3]) : ([[x - 0.02, y0 - 0.03, z0], [x - 0.02, y1 - 0.03, z1], [x - 0.02, y1 + 0.17, z1], [x - 0.02, y0 + 0.17, z0]] as [V3, V3, V3, V3])), colour, 0.9)
  }
  return { long, y }
}
/** a small three-legged thing for drinking: a concrete post with a bowl */
export function fountain(m: Mass) {
  m.box('plaster', -0.13, 0.13, 0, 0.72, -0.13, 0.13, '#BDB8AE')
  m.box('plaster', -0.3, 0.3, 0.72, 0.84, -0.22, 0.22, '#CFCAC0')
  m.rod('metal', [0, 0.84, -0.12], [0, 0.94, -0.06], 0.014, '#C9CDCE', 6)
}

/** cloth over the yard: every piece has three corners with their heights; `free` sides are pulled in between their posts */
export type Piece = { c: [V3, V3, V3]; colour: string; free?: number[]; hang?: number }
export function sails(group: THREE.Group, pieces: Piece[]) {
  const [p, colour]: number[][] = [[], []]
  const k = new THREE.Color()
  const n = 7
  for (const s of pieces) {
    k.set(s.colour)
    const at = (i: number, j: number): V3 => {
      const w = [i / n, j / n, 1 - i / n - j / n]
      const v: V3 = [0, 1, 2].map((d) => s.c[0][d] * w[0] + s.c[1][d] * w[1] + s.c[2][d] * w[2]) as V3
      v[1] -= (w[0] * w[1] + w[1] * w[2] + w[2] * w[0]) * (s.hang ?? 0.9)
      // side q is between corners q and q+1: it bows towards the third
      for (const q of s.free ?? []) {
        const [a, b, c] = [w[q], w[(q + 1) % 3], w[(q + 2) % 3]]
        const pull = 4 * a * b * (1 - c) * 0.14
        for (const d of [0, 2]) v[d] += (s.c[(q + 2) % 3][d] - v[d]) * pull
      }
      return v
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
      for (const t of [[at(i, j), at(i + 1, j), at(i, j + 1)], ...(i + j < n - 1 ? [[at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]] : [])]) for (const v of t) p.push(...v), colour.push(k.r, k.g, k.b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3))
  g.setAttribute('away', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3).fill(0.1), 1))
  g.computeVertexNormals()
  const m = rising(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: '#F3EBD2', emissiveIntensity: 0.14 }))
  const o = new THREE.Mesh(g, m)
  o.castShadow = o.receiveShadow = true
  o.frustumCulled = false
  o.name = 'school sail'
  group.add(o)
}

// ---- games painted on the ground. Each has its middle and the way it runs, and how much room it takes

const turned = (at: P2, dir: P2) => (u: number, v: number): P2 => [at[0] + dir[0] * u - dir[1] * v, at[1] + dir[1] * u + dir[0] * v]
const PAINT = ['#E0A92E', '#D8604A', '#3D86B8', '#5E9E5C', '#F1EEE6']
export const GAMES: { r: number; draw: (c: Cloth, at: P2, dir: P2) => void }[] = [
  // hopscotch: one, two, one, two, one, and home
  { r: 2.2, draw: (c, at, dir) => {
    const on = turned(at, dir)
    const box = (u: number, v: number, colour: string) => c.poly([on(u, v - 0.24), on(u + 0.48, v - 0.24), on(u + 0.48, v + 0.24), on(u, v + 0.24)], colour)
    ;[0, 1, 2, 2, 3, 4, 4, 5].forEach((row, i, all) => {
      const pair = all.filter((r) => r === row).length === 2
      const v = pair ? (all[i - 1] === row ? 0.27 : -0.27) : 0
      box(-1.9 + row * 0.54, v, PAINT[4])
      c.poly([on(-1.86 + row * 0.54, v - 0.2), on(-1.46 + row * 0.54, v - 0.2), on(-1.46 + row * 0.54, v + 0.2), on(-1.86 + row * 0.54, v + 0.2)], PAINT[i % 4])
    })
    c.disc(on(1.72, 0), 0.52, PAINT[4]), c.disc(on(1.72, 0), 0.46, PAINT[0])
  } },
  // a snail to walk in
  { r: 1.7, draw: (c, at, dir) => {
    const on = turned(at, dir)
    const n = 90
    const spiral = (k: number) => Array.from({ length: n + 1 }, (_, i) => on(Math.cos((i / n) * 6.283 * 2.6) * (0.22 + (i / n) * 1.3) * k, Math.sin((i / n) * 6.283 * 2.6) * (0.22 + (i / n) * 1.3) * k))
    c.disc(at, 1.62, PAINT[2])
    c.line(spiral(1), 0.11, PAINT[4])
    c.disc(at, 0.2, PAINT[0])
  } },
  // dots to jump between
  { r: 1.8, draw: (c, at, dir) => {
    const on = turned(at, dir)
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) c.disc(on(-1.4 + i * 0.7, -1.05 + j * 0.7), 0.24, PAINT[(i + j * 2) % 4], 0, 6.2832, 18)
  } },
  // four squares for a ball
  { r: 1.9, draw: (c, at, dir) => {
    const on = turned(at, dir)
    for (const [i, [u, v]] of [[-1.5, -1.5], [0, -1.5], [0, 0], [-1.5, 0]].entries()) c.poly([on(u, v), on(u + 1.5, v), on(u + 1.5, v + 1.5), on(u, v + 1.5)], ['#C9A24A', '#7FA56B', '#C98A62', '#6E9BB8'][i])
    c.line([on(-1.5, -1.5), on(1.5, -1.5), on(1.5, 1.5), on(-1.5, 1.5)], 0.08, PAINT[4], true)
    c.line([on(-1.5, 0), on(1.5, 0)], 0.08, PAINT[4]), c.line([on(0, -1.5), on(0, 1.5)], 0.08, PAINT[4])
  } },
]

// ---- who is there

type Doing = { do: Pose; x?: number; z?: number; y?: number; turn?: number; t?: number; look?: P2 }
export type Act = (t: number, here: P2 | null) => Doing
/** the children of the yard, each with something to do. They are told where she is, if somebody tells them */
export class Class {
  private all: { f: ReturnType<typeof figure>; act: Act; x: number; z: number; turn: number; go: number }[] = []
  private group: THREE.Group
  private was = 0
  constructor(group: THREE.Group) {
    this.group = group
  }
  add(at: P2, turn: number, act: Act, o: { tall?: number; bag?: boolean; kind?: number } = {}) {
    const f = figure('#E0A33A', o.tall ?? 1.18 + roll(at[0]) * 0.14, o.bag ?? false, o.kind ?? this.all.length * 3 + 2)
    f.group.position.set(at[0], 0.03, at[1])
    f.group.rotation.y = turn
    this.group.add(f.group)
    this.all.push({ f, act, x: at[0], z: at[1], turn, go: turn })
  }
  tick(t: number, here: P2 | null) {
    const dt = Math.min(0.1, Math.max(0, t - this.was))
    this.was = t
    for (const c of this.all) {
      const d = c.act(t, here)
      const [x, z] = [d.x ?? c.x, d.z ?? c.z]
      const want = d.look ? Math.atan2(d.look[0] - x, d.look[1] - z) : (d.turn ?? c.turn)
      c.go += Math.atan2(Math.sin(want - c.go), Math.cos(want - c.go)) * (dt ? 1 - Math.exp(-6 * dt) : 1)
      c.f.group.position.set(x, 0.03 + (d.y ?? 0), z)
      c.f.group.rotation.y = c.go
      c.f.pose(d.do, d.t ?? t + c.x)
    }
  }
}
/** back and forth between places on the ground, on foot; at each a while of something else */
export const round = (stops: { at: P2; wait: number; do: Pose; look?: P2 }[], pace = 1.15, shift = 0): Act => {
  const legs = stops.map((s, i) => far(s.at, stops[(i + 1) % stops.length].at) / pace)
  const all = stops.reduce((n, s, i) => n + s.wait + legs[i], 0)
  return (t) => {
    let k = (t + shift) % all
    for (let i = 0; i < stops.length; i++) {
      const [s, q] = [stops[i], stops[(i + 1) % stops.length]]
      if (k < s.wait) return { do: s.do, x: s.at[0], z: s.at[1], look: s.look }
      k -= s.wait
      if (k < legs[i]) return { do: 'walk', x: s.at[0] + ((q.at[0] - s.at[0]) * k) / legs[i], z: s.at[1] + ((q.at[1] - s.at[1]) * k) / legs[i], look: q.at }
      k -= legs[i]
    }
    return { do: 'idle' }
  }
}

/** the round steel bell over a gate, and the hammer that shakes when it rings */
export function bell(group: THREE.Group, at: THREE.Matrix4) {
  const o = new THREE.Group()
  o.applyMatrix4(at)
  const [red, dark] = [matter('enamel', '#C23B2E'), matter('steel', '#5E666B')]
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const q = new THREE.Mesh(g, m)
    q.position.set(x, y, z)
    o.add(q)
    return q
  }
  add(new THREE.SphereGeometry(0.14, 20, 8, 0, 6.2832, 0, 1.25).rotateX(Math.PI / 2).scale(1, 1, 0.55), red, 0, 0, 0.03)
  add(new THREE.CylinderGeometry(0.15, 0.15, 0.02, 24).rotateX(Math.PI / 2), dark, 0, 0, 0.02)
  add(new THREE.BoxGeometry(0.1, 0.16, 0.08), dark, 0, -0.2, 0.04)
  const hammer = add(new THREE.SphereGeometry(0.026, 10, 8), dark, 0, -0.145, 0.12)
  group.add(o)
  return (t: number, ringing: boolean) => {
    hammer.position.x = ringing ? Math.sin(t * 90) * 0.02 : 0
    o.rotation.z = ringing ? Math.sin(t * 70) * 0.012 : 0
  }
}
/** what it sounds like: a hammer on steel, quick and even, dying away. The way in must have let the sound be heard already */
export function ringBell(a: AudioContext, loud = 0.05, seconds = 1.7) {
  const [out, t0] = [a.createGain(), a.currentTime + 0.02]
  out.connect(a.destination)
  out.gain.setValueAtTime(loud, t0)
  out.gain.setValueAtTime(loud, t0 + seconds)
  out.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds + 0.9)
  const beat = a.createGain()
  beat.connect(out)
  // eighteen strokes a second
  beat.gain.setValueAtTime(0, t0)
  for (let k = 0; k < seconds * 18; k++) beat.gain.setValueAtTime(1, t0 + k / 18), beat.gain.exponentialRampToValueAtTime(0.35, t0 + (k + 0.92) / 18)
  for (const [high, much] of [[1180, 0.5], [2030, 0.32], [3170, 0.2], [4480, 0.1]]) {
    const [o, g] = [a.createOscillator(), a.createGain()]
    o.frequency.value = high
    g.gain.value = much
    o.connect(g).connect(beat)
    o.start(t0)
    o.stop(t0 + seconds + 1)
  }
}
