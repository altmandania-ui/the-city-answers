// The small true things of the street that server/app/facts.py knows: the signs of the paid parking and of the ordered turns, the
// boards on the fences of the building sites, and which bins and poles a house has. And the wear that nobody lists: scraps of paper
// on the poles and dry leaves at the foot of the walls. Those are drawn: they say nothing that can be read.
import * as THREE from 'three'
import type { P2, Plan, Street as Real } from '../find/api'
import type { Keep, Land } from './city'
import { HOUSE, LANE, PAVED, ROAD, ZEBRA, even, far, inside, onLine } from './ground'
import { MODELS } from './models'
import { DEEP } from './paving'
import { Heap, RECT, sheen, type plates } from './plates'
import { Setter, placed, roll } from './stagehand'
import { FLAT } from './flat'

type Told = ReturnType<typeof plates>

/** a model of ours in other colours, or without some of its parts */
function remade(g: THREE.BufferGeometry, keep: (x: number, y: number, z: number) => boolean, tint?: (c: THREE.Color, y: number) => void) {
  const from = g.index ? g.toNonIndexed() : g
  const p = from.getAttribute('position')
  const held: number[] = []
  for (let i = 0; i < p.count; i += 3) {
    const [x, y, z] = [0, 1, 2].map((a) => (p.getComponent(i, a) + p.getComponent(i + 1, a) + p.getComponent(i + 2, a)) / 3)
    if (keep(x, y, z)) held.push(i, i + 1, i + 2)
  }
  const out = new THREE.BufferGeometry()
  const c = new THREE.Color()
  for (const [name, a] of Object.entries(from.attributes)) {
    const size = a.itemSize
    const to = new Float32Array(held.length * size)
    held.forEach((i, j) => {
      for (let k = 0; k < size; k++) to[j * size + k] = a.getComponent(i, k)
      if (name === 'color' && tint) {
        c.setRGB(to[j * size], to[j * size + 1], to[j * size + 2])
        tint(c, p.getY(i))
        ;[to[j * size], to[j * size + 1], to[j * size + 2]] = [c.r, c.g, c.b]
      }
    })
    out.setAttribute(name, new THREE.BufferAttribute(to, size))
  }
  return out
}
/** how light a colour is beside another, laid on a new one: the shading of the model stays */
const recolour = (to: string, by: number) => {
  const next = new THREE.Color(to)
  return (c: THREE.Color) => void c.copy(next).multiplyScalar(Math.min(1.3, Math.max(0.4, (c.r + c.g + c.b) / 3 / by)))
}
/** the blue bin of the paper: the green one of the pair, in its own colour and in the middle */
export const paperBin = () => remade(MODELS.bins(), (x) => x < 0, recolour('#24589A', 0.075)).translate(0.34, 0, 0)
/** the electric company's iron pole, and a lamp on a plain wooden one */
export const ironPole = () => remade(MODELS.wire(), () => true, (c) => { if (c.r > c.b * 1.45 && c.r < 0.35) recolour('#8D9291', 0.1)(c) })
export const woodLamp = () => remade(MODELS.wire(), (x, y) => y < 7.4 || (Math.abs(x) < 0.13 && y < 8.75 && y > 8.65) || (Math.hypot(x) < 0.15 && y < 7.9))

const text = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, wide: number, weight = 700) => {
  g.textAlign = 'center'
  do g.font = `${weight} ${size}px Heebo, "Arial Hebrew", Arial, sans-serif`
  while (g.measureText(s).width > wide && (size -= 2) > 10)
  g.fillText(s, x, y)
}

/** the narrow letters of the yellow plates: a line too long for its place is pressed, not made smaller */
const tight = (g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, wide: number) => {
  g.save()
  g.direction = 'rtl'
  g.textAlign = 'center'
  g.font = `600 ${size}px Heebo, "Arial Hebrew", Arial, sans-serif`
  g.translate(x, y)
  g.scale(Math.min(0.86, wide / g.measureText(s).width), 1)
  g.fillText(s, 0, 0)
  g.restore()
}
const yellow = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = '#DE9A22'
  g.fillRect(-2, -2, w + 4, h + 4)
  g.strokeStyle = g.fillStyle = '#1C140A'
}

export function facts(told: Told, real: Real, plan: Plan, land: Land, path: P2[], keep: Keep) {
  const f = real.facts
  if (!f) return
  const { to, floor } = land
  // ---- paid parking: at the head of each stretch, and again where it is long
  if (f.parking) {
    const { zone, hours } = f.parking
    const strip = told.words.add('paid side', 460, 78, (g, w, h) => {
      yellow(g, w, h)
      g.lineWidth = 4
      g.beginPath()
      g.roundRect(8, 7, w - 16, h - 14, 14)
      g.stroke()
      tight(g, 'חניה בצד זה מוגבלת', w / 2, 57, 50, w - 44)
    })
    // the table under the P: who may stand here, by the tag on the window. The hours are those the city has for the zone
    const rows = hours.map((l) => /^(.*?)\s+(\d\d:\d\d)-(\d\d:\d\d)$/.exec(l)).filter((m) => !!m)
    const tall = 230 + rows.length * 150
    const table = told.words.add(`paid ${zone}`, 460, tall, (g, w, h) => {
      yellow(g, w, h)
      tight(g, `אזור ${zone} - רחבי העיר תל אביב-יפו`, w / 2, 46, 42, w - 20)
      const [x0, x1, y0, y1] = [10, w - 10, 64, h - 10]
      g.lineWidth = 4
      g.beginPath()
      g.roundRect(x0, y0, x1 - x0, y1 - y0, 24)
      g.stroke()
      // from the right: the hours, then the three kinds of tag
      const cuts = [x1, 330, 222, 114, x0]
      for (const x of cuts.slice(1, 4)) g.fillRect(x - 2, y0, 4, y1 - y0)
      const top = y0 + 146
      const step = (y1 - top) / rows.length
      rows.forEach((_, i) => g.fillRect(x0, top + i * step - 2, x1 - x0, 4))
      const cell = (c: number, y: number, lines: string[], size: number) => lines.forEach((l, i) => tight(g, l, (cuts[c] + cuts[c + 1]) / 2, y + (i - (lines.length - 1) / 2) * size * 1.08 + size * 0.36, size, cuts[c] - cuts[c + 1] - 14))
      const head = [['ימים', 'ושעות'], ['תו אזור', zone], ['תו אזור', 'אחר'], ['ללא תו', 'אזור']]
      head.forEach((l, c) => cell(c, y0 + 73, l, 46))
      rows.forEach((m, i) => {
        const y = top + (i + 0.5) * step
        cell(0, y, [m[1], `מ-${m[2]}`, `עד ${m[3]}`], 40)
        ;['חינם', 'תשלום', 'תשלום'].forEach((l, c) => cell(c + 1, y, [l], 46))
      })
    })
    const put: P2[] = []
    const runs = f.kerbs.filter((k) => k.paint === 'blue-white' && k.zone === zone).map((k) => even(k.line.map(to), 1)).filter((l) => l.length > 14)
    for (const line of runs) for (let i = 3; i < line.length - 3; i++) {
      const p = line[i]
      const o = onLine(p, path)
      if (o.d > 15 || put.some((q) => far(p, q) < 38)) continue
      const n = far(line[i - 1], line[i + 1]) || 1
      const d: P2 = [(line[i + 1][0] - line[i - 1][0]) / n, (line[i + 1][1] - line[i - 1][1]) / n]
      const side = [1, -1].find((k) => floor.at([p[0] - d[1] * k * 0.6, p[1] + d[0] * k * 0.6]) === PAVED)
      if (!side) continue
      const at: P2 = [p[0] - d[1] * side * 0.36, p[1] + d[0] * side * 0.36]
      if (!told.may(at)) continue
      // it looks at whoever drives up to it
      const flow = told.flows(p, d)
      const way = flow.length === 1 ? flow[0] : ([d[0] * side, d[1] * side].map((v) => -v) as P2)
      put.push(p)
      // the arrow of a one-way street stands on top, where the street is one
      told.law(at, [-way[0], -way[1]], [...(flow.length === 1 ? [{ law: 'oneway' as const, w: 0.58 }] : []), { box: strip, w: 0.5, h: (0.5 * 78) / 460 }, { law: 'park', w: 0.5, h: 0.385 }, { box: table, w: 0.5, h: (0.5 * tall) / 460 }], 2.05, 0.004)
    }
  }
  // ---- the turns that are ordered, on the right of the road that comes to the junction
  const done: { p: P2; d: P2 }[] = []
  for (const t of f.turns) {
    const [p, q] = [to(t.at), to(t.from)]
    const n = far(p, q) || 1
    const d: P2 = [(p[0] - q[0]) / n, (p[1] - q[1]) / n]
    if (onLine(p, path).d > 40 || done.some((o) => far(o.p, p) < 12 && o.d[0] * d[0] + o.d[1] * d[1] > 0.8)) continue
    const at = [2, 3.5, 5, 7].flatMap((b) => [3.4, 4.2, 5, 6, 7.5].map((o): P2 => [p[0] - d[0] * b - d[1] * o, p[1] - d[1] * b + d[0] * o])).find((s) => floor.at(s) === PAVED && told.may(s))
    if (at) done.push({ p, d }), told.law(at, [-d[0], -d[1]], [{ law: t.only === 'straight' ? 'ahead' : t.only, w: 0.55 }])
  }
  // ---- the building sites: a board on the fence, with the address and the stage the city has for it. The fence is the one of works.ts
  for (const place of plan.places) {
    if (place.kind !== 'site' || !place.ring) continue
    const ring = place.ring.map(to)
    const site = f.sites.find((s) => inside(to(s.at), ring))
    if (!site?.address || onLine(to(site.at), path).d > 60) continue
    const mid: P2 = [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length]
    let [all, built] = [0, 0]
    const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])]
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 1.5) for (let z = Math.min(...zs); z < Math.max(...zs); z += 1.5) if (inside([x, z], ring)) all++, (built += +(floor.at([x, z]) === HOUSE))
    if (all <= 180 || built / all >= 0.06) continue
    const good = (p: P2) => ![ROAD, ZEBRA, LANE, HOUSE].includes(floor.at(p) as never) && onLine(p, path).d > 2.6
    const fence = even([...ring, ring[0]], 1).flatMap((p): P2[] => {
      const d = far(p, mid) || 1
      for (let k = 0; k < Math.min(14, d * 0.7); k += 0.4) {
        const q: P2 = [p[0] + ((mid[0] - p[0]) * k) / d, p[1] + ((mid[1] - p[1]) * k) / d]
        if (good(q)) return [q]
      }
      return []
    })
    const box = told.words.add(`site ${site.address}`, 460, 320, (g, w, h) => {
      g.fillStyle = '#F4F3EE'
      g.fillRect(-2, -2, w + 4, h + 4)
      g.fillStyle = '#E9B21E'
      g.fillRect(-2, -2, w + 4, 92)
      g.fillStyle = '#1a1a1a'
      g.direction = 'rtl'
      text(g, 'סכנה! כאן בונים', w / 2, 64, 54, w - 40, 800)
      text(g, site.address!, w / 2, 164, 56, w - 40, 700)
      text(g, site.stage, w / 2, 218, 36, w - 40, 500)
      g.fillStyle = '#B3261E'
      text(g, 'הכניסה לזרים אסורה', w / 2, 284, 40, w - 40, 700)
    })
    const hung: P2[] = []
    for (let i = 4; i < fence.length - 4; i++) {
      const p = fence[i]
      const [a, b] = [fence[i - 2], fence[i + 2]]
      const n = far(a, b)
      if (onLine(p, path).d > 9 || n < 3.5 || n > 4.3 || hung.length > 1 || hung.some((q) => far(p, q) < 22) || keep.some((k) => far(k.at, p) < k.r + 1)) continue
      const o = onLine(p, path).at
      let out: P2 = [-(b[1] - a[1]) / n, (b[0] - a[0]) / n]
      if (out[0] * (o[0] - p[0]) + out[1] * (o[1] - p[1]) < 0) out = [-out[0], -out[1]]
      // it is read from the street, never from inside
      if (inside([p[0] + out[0], p[1] + out[1]], ring)) continue
      hung.push(p)
      told.board(told.told, box, RECT, 1.15, 0.8, placed(p[0] + out[0] * 0.13, 1.45, p[1] + out[1] * 0.13, Math.atan2(out[0], out[1])), { thick: 0.012, glow: 0.05 })
    }
  }
}

// ---------------------------------------------------------------- what nobody lists
const CELL = 256
/** scraps of old paper and worn stickers: eight of them, torn, bleached, and nothing on them that can be read */
function scraps() {
  const c = document.createElement('canvas')
  c.width = CELL * 4
  c.height = CELL * 2
  const g = c.getContext('2d', FLAT)!
  const torn = (n: number, w: number, h: number, rough: number) => {
    g.beginPath()
    const m = 44
    for (let i = 0; i < m; i++) {
      const t = i / m
      const [x, y] = t < 0.25 ? [t * 4, 0] : t < 0.5 ? [1, (t - 0.25) * 4] : t < 0.75 ? [1 - (t - 0.5) * 4, 1] : [0, 1 - (t - 0.75) * 4]
      const bite = rough * (0.25 + (roll(n * 3 + Math.floor(i / 9)) > 0.55 ? 1 : 0)) * roll(n * 71 + i)
      const [dx, dy] = [0.5 - x, 0.5 - y]
      g.lineTo((x - 0.5) * w + dx * bite * 60, (y - 0.5) * h + dy * bite * 60)
    }
    g.closePath()
  }
  const wear = (n: number, much: number) => {
    // rain has run down it, the sun has taken the colour, and somebody has scratched at it
    g.globalCompositeOperation = 'source-atop'
    for (let i = 0; i < 26; i++) (g.fillStyle = `rgba(${roll(n + i) > 0.5 ? '96,82,58' : '250,246,232'},${0.05 + roll(n * 7 + i) * 0.1})`), g.fillRect(-120 + roll(n * 5 + i) * 240, -120, 3 + roll(i) * 14, 240 * roll(n + i * 3))
    for (let i = 0; i < 500; i++) (g.fillStyle = `rgba(70,62,48,${roll(i + n) * 0.22})`), g.fillRect(-120 + roll(n * 3 + i) * 240, -120 + roll(n * 11 + i * 1.7) * 240, 1.6, 1.6)
    g.globalCompositeOperation = 'destination-out'
    g.strokeStyle = '#000'
    for (let i = 0; i < much; i++) {
      const [x, y] = [-90 + roll(n * 13 + i) * 180, -100 + roll(n * 17 + i) * 200]
      g.lineWidth = 2 + roll(i + n) * 7
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + (roll(n + i * 5) - 0.5) * 60, y + 10 + roll(n + i * 9) * 34)
      g.stroke()
    }
    g.globalCompositeOperation = 'source-over'
  }
  for (let i = 0; i < 8; i++) {
    g.save()
    g.beginPath()
    g.rect((i % 4) * CELL, Math.floor(i / 4) * CELL, CELL, CELL)
    g.clip()
    g.translate((i % 4 + 0.5) * CELL, (Math.floor(i / 4) + 0.5) * CELL)
    if (i < 4) {
      // a page that was taped there: lines too washed out to read, sometimes a fringe of strips below
      torn(i + 1, 168, 226, [0.35, 0.9, 1.5, 0.6][i])
      g.fillStyle = ['#E6E1D2', '#DCD6C4', '#E2DDCF', '#D9CFA8'][i]
      g.fill()
      g.save()
      g.clip()
      g.fillStyle = 'rgba(62,62,72,0.34)'
      if (i !== 2) g.fillRect(-58, -88, 116, 15)
      for (let l = 0; l < 7; l++) for (let x = -66; x < 60; ) {
        const w = 7 + roll(i * 40 + l * 9 + x) * 20
        if (roll(i + l * 3 + x) > 0.25) g.fillStyle = `rgba(62,62,72,${0.12 + roll(x + l) * 0.16})`, g.fillRect(x, -56 + l * 17, w, 5)
        x += w + 5
      }
      g.restore()
      if (i === 0 || i === 3) {
        g.globalCompositeOperation = 'destination-out'
        for (let k = 0; k < 9; k++) g.fillRect(-84 + k * 19, 74, 2, 60), roll(k * 3 + i) > 0.5 && g.fillRect(-84 + k * 19, 76 + roll(k) * 10, 19, 60)
        g.globalCompositeOperation = 'source-over'
      }
      wear(i + 2, i === 2 ? 14 : 4)
      g.fillStyle = 'rgba(203,190,150,0.9)'
      for (const [x, y] of [[-72, -108], [40, -110], ...(i % 2 ? [[-66, 84]] : [])]) g.fillRect(x, y, 34, 17)
    } else {
      const [back, mark] = [['#C9C5B8', '#5A5F66'], ['#3F4B57', '#C8C1AC'], ['#B2705F', '#DCD5C2'], ['#A9B08E', '#454B45']][i - 4]
      g.fillStyle = back
      g.beginPath()
      if (i % 2) g.arc(0, 0, 84, 0, 7)
      else g.roundRect(-104, -66, 208, 132, 12)
      g.fill()
      g.strokeStyle = g.fillStyle = mark
      g.lineWidth = 11
      g.globalAlpha = 0.55
      g.beginPath()
      if (i === 4) g.moveTo(-70, 20), g.lineTo(-20, -30), g.lineTo(20, 24), g.lineTo(72, -26)
      else if (i === 5) g.moveTo(-50, -16), g.lineTo(50, -16), g.moveTo(-34, 18), g.lineTo(34, 18)
      else if (i === 6) g.moveTo(-66, -20), g.lineTo(66, -20), g.moveTo(-66, 14), g.lineTo(20, 14)
      else g.moveTo(-84, 0), g.lineTo(84, 0)
      g.stroke()
      g.globalAlpha = 1
      wear(i + 9, 16)
    }
    g.restore()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
/** a scrap bent round a pole of this radius, or flat where there is none */
const bent = (w: number, h: number, r: number) => {
  const g = new THREE.PlaneGeometry(w, h, r ? 8 : 1, 1)
  const p = g.getAttribute('position')
  if (r) for (let i = 0; i < p.count; i++) p.setXYZ(i, Math.sin(p.getX(i) / r) * r, p.getY(i), Math.cos(p.getX(i) / r) * r)
  g.computeVertexNormals()
  return g
}
export type Pole = { at: P2; turn: number; r: number }
/** old papers and stickers on a few of the poles and the cupboards near the walk, on the side she sees */
export function papers(group: THREE.Group, poles: Pole[], boxes: { at: P2; turn: number }[], path: P2[]) {
  const heap = new Heap()
  const white = new THREE.Color('#ffffff')
  const stick = (m: THREE.Matrix4, cell: number, w: number, h: number, r: number) => {
    const uv = (x: number, y: number): [number, number] => {
      const u = (r ? (Math.asin(Math.max(-1, Math.min(1, x / r))) * r) / w : x / w) + 0.5
      return [((cell % 4) + 0.02 + u * 0.96) / 4, 1 - (Math.floor(cell / 4) + 0.02 + (0.5 - y / h) * 0.96) / 2]
    }
    heap.put(bent(w, h, r), m, white, uv)
  }
  poles.forEach(({ at, r }, i) => {
    const o = onLine(at, path)
    if (o.d > 5 || roll(i * 3.7 + 1) < 0.12) return
    // she comes from behind: it looks back along the way, and a little towards her
    const face = Math.atan2(-o.dir[0] + (o.at[0] - at[0]) * 0.5, -o.dir[1] + (o.at[1] - at[1]) * 0.5)
    const many = 1 + Math.floor(roll(i + 0.4) * 3)
    for (let k = 0; k < many; k++) {
      const page = !k && r > 0.08 && roll(i + 0.2) > 0.2
      const cell = page ? Math.floor(roll(i + 0.6) * 4) : 4 + Math.floor(roll(i * 7 + k) * 4)
      const w = page ? Math.min(0.21, r * 2.3) : 0.085 + roll(i + k) * 0.04
      const y = page ? 1.0 - roll(i + 0.9) * 0.12 : 0.72 + roll(i * 5 + k * 3) * 0.42
      stick(placed(at[0], y, at[1], face + (k ? (roll(i + k * 9) - 0.5) * 1.9 : 0)).multiply(new THREE.Matrix4().makeRotationZ((roll(i + k + 0.3) - 0.5) * (page ? 0.14 : 1.1))), cell, w, page ? w * 1.34 : w, r + 0.0025 + k * 0.001)
    }
  })
  boxes.forEach(({ at, turn }, i) => {
    if (onLine(at, path).d > 14) return
    for (let k = 0; k < 3; k++) {
      const w = k ? 0.09 : 0.2
      stick(placed(at[0], 0, at[1], turn).multiply(placed(-0.3 + roll(i * 3 + k) * 0.6, 0.62 + roll(i + k * 5) * 0.38, 0.168 + k * 0.001)).multiply(new THREE.Matrix4().makeRotationZ((roll(i + k) - 0.5) * 0.2)), k ? 4 + Math.floor(roll(i + k * 2) * 4) : Math.floor(roll(i) * 4), w, k ? w : w * 1.34, 0)
    }
  })
  sheen(group, heap, null, null, false, new THREE.MeshStandardMaterial({ map: scraps(), alphaTest: 0.5, roughness: 0.94, vertexColors: true, side: THREE.DoubleSide }))
}

/** dry leaves, blown against the foot of the walls and into the gutter, more of them under a tree */
export function litterfall(set: Setter, land: Land, trees: { at: P2; r: number }[], path: P2[], kerbs: P2[][], small: boolean) {
  // folded along its rib, with its ends turned up
  const g = new THREE.BufferGeometry()
  const [a, l, r, b] = [[-0.034, 0.007, 0], [0.002, 0.009, 0.015], [0.002, 0.008, -0.015], [0.036, 0.004, 0]]
  const [m1, m2] = [[-0.012, 0.001, 0], [0.016, 0.0005, 0]]
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, m1, l, m1, m2, l, m2, b, l, a, r, m1, m1, r, m2, m2, r, b].flat(), 3))
  g.computeVertexNormals()
  const [list, colours]: [THREE.Matrix4[], THREE.Color[]] = [[], []]
  const BROWN = ['#8A6A3E', '#A5834F', '#6F5434', '#B79A5E', '#7D7440', '#94703F']
  const drop = (p: P2, y: number, n: number) => {
    if (onLine(p, path).d < 0.35) return
    const m = new THREE.Matrix4().compose(new THREE.Vector3(p[0], y, p[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler((roll(n + 0.1) - 0.5) * 0.7, roll(n + 0.2) * 6.28, (roll(n + 0.3) - 0.5) * 0.5)), new THREE.Vector3().setScalar(0.65 + roll(n + 0.4) * 0.75))
    list.push(m)
    colours.push(new THREE.Color(BROWN[Math.floor(roll(n + 0.5) * BROWN.length)]))
  }
  const under = (p: P2) => (trees.some((t) => far(t.at, p) < t.r + 1.5) ? 1 : 0.28)
  // they gather in drifts, with nothing between
  const drift = (s: number) => Math.max(0, Math.sin(s * 0.9) * Math.sin(s * 0.37 + 1) + 0.25)
  land.ledges.forEach(({ at, out }, i) => {
    if (onLine(at, path).d > 4) return
    const n = Math.round(drift(i) * under(at) * (small ? 7 : 16))
    for (let k = 0; k < n; k++) {
      const [u, w] = [roll(i * 31 + k) - 0.5, 0.13 + roll(i * 17 + k * 3) ** 2.4 * 0.42]
      const p: P2 = [at[0] + out[0] * w - out[1] * u, at[1] + out[1] * w + out[0] * u]
      if (floor(p)) drop(p, 0.004, i * 50 + k)
    }
  })
  function floor(p: P2) {
    return land.floor.at(p) === PAVED
  }
  kerbs.forEach((line, j) => line.forEach((p, i) => {
    if (!i || onLine(p, path).d > 3.2) return
    const q = line[i - 1]
    const d = far(p, q) || 1
    const o: P2 = [-(p[1] - q[1]) / d, (p[0] - q[0]) / d]
    const side = [1, -1].find((k) => land.floor.at([p[0] + o[0] * k * 0.6, p[1] + o[1] * k * 0.6]) === ROAD)
    if (!side) return
    const n = Math.round(drift(i + j * 7) * under(p) * (small ? 4 : 9))
    for (let k = 0; k < n; k++) {
      const [u, w] = [roll(i * 13 + k + j), 0.03 + roll(i * 7 + k * 5) ** 2 * 0.26]
      drop([q[0] + (p[0] - q[0]) * u + o[0] * side * w, q[1] + (p[1] - q[1]) * u + o[1] * side * w], GUTTER, 9000 + j * 400 + i * 20 + k)
    }
  }))
  set.many(g, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, side: THREE.DoubleSide }), list, { colours, shadow: false })
  set.group.children[set.group.children.length - 1].name = 'dry leaves'
}
const GUTTER = 0.006 - DEEP
