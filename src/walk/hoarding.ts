// The edge of a building site as the city asks for it (הנחיות לתכנון ולארגון אתרי בנייה, עיריית תל אביב-יפו): a smooth closed fence of one
// colour, two metres high, whose posts do not stand over it; a deep pit is held by concrete barriers; the gate is part of the fence;
// a board that tells what is built, by what permit and who answers for it; and the warnings. Who really builds there is not written:
// where a name, a number or a telephone belongs there is only a grey line. One name is written: the architect is איה אליסר, of this project.
import * as THREE from 'three'
import { Form } from './models'
import { FLAT } from './flat'

type M = [number, number]
const [SMOOTH, ROUGH, STEEL]: M[] = [[0.42, 0.12], [0.95, 0], [0.5, 0.45]]
export const HIGH = 2
export const LONG = 2
type G = CanvasRenderingContext2D
const FACE = 'Heebo, "Arial Hebrew", sans-serif'
const [RED, INK, YELLOW, BLUE, ORANGE] = ['#C4231C', '#191919', '#F6C915', '#1B5AA6', '#F08A24']

/** panels of two metres, seen from both sides: smooth, a thin seam at every metre, a rail on top */
export function panel(low = 0.05) {
  const k = new Form()
  k.box(LONG, HIGH - low - 0.05, 0.035, 0, low, 0, '#ECEBE5', SMOOTH)
  for (const x of [-0.995, 0]) k.box(0.012, HIGH - low - 0.05, 0.041, x, low, 0, '#B9B8B1', SMOOTH)
  k.box(LONG, 0.05, 0.06, 0, HIGH - 0.05, 0, '#D5D4CD', SMOOTH)
  if (low < 0.2) k.box(LONG, 0.12, 0.05, 0, 0, 0, '#8F8D86', ROUGH)
  // held from inside
  k.box(0.06, HIGH - 0.06, 0.06, -0.97, 0, -0.05, '#8C9090', STEEL)
  for (const y of [0.55, 1.5]) k.box(LONG, 0.05, 0.04, 0, Math.max(low, y), -0.04, '#8C9090', STEEL)
  k.rod(0.025, [-0.97, 1.6, -0.06], [-0.97, 0.05, -1], '#8C9090', STEEL, 5)
  return k.done()
}
/** the concrete one that holds the edge of a pit */
export function jersey() {
  const k = new Form()
  k.slab([[-0.29, 0], [0.29, 0], [0.29, 0.08], [0.17, 0.32], [0.1, 0.81], [-0.1, 0.81], [-0.17, 0.32], [-0.29, 0.08]], 1.97, 0, '#BDB9AF', ROUGH, 0.01)
  for (const x of [-0.55, 0.55]) k.box(0.32, 0.07, 0.6, x, 0, 0, '#6F6C66', ROUGH)
  return k.done()
}
/** half a gate: a frame of steel, closed with the same smooth sheet */
export function leaf() {
  const k = new Form()
  k.box(1.9, 1.78, 0.03, 0, 0.14, 0, '#ECEBE5', SMOOTH)
  for (const x of [-0.95, 0.95]) k.box(0.07, 1.86, 0.08, x, 0.1, 0, '#6E7578', STEEL)
  for (const y of [0.1, 1.9]) k.box(1.97, 0.07, 0.08, 0, y, 0, '#6E7578', STEEL)
  k.rod(0.026, [-0.92, 0.16, 0.035], [0.92, 1.9, 0.035], '#6E7578', STEEL, 5)
  k.tube(0.05, 0.07, 0.8, 0.02, 0, '#33363A', STEEL)
  return k.done()
}
/** what the big board hangs on */
export function boardFrame() {
  const k = new Form()
  for (const x of [-1.35, 1.35]) k.box(0.09, 3.9, 0.09, x, 0, -0.09, '#7C8285', STEEL)
  return k.box(3.24, 2.44, 0.05, 0, 1.52, -0.03, '#D9D9D4', SMOOTH).done()
}
/** a pole on a rubber foot, as they are put down for the time of the works */
export function footPole() {
  const k = new Form()
  return k.box(0.62, 0.12, 0.42, 0, 0, 0, '#26272A', ROUGH).tube(0.03, 2.45, 0, 0.1, 0, '#B9BDBE', STEEL).done()
}

function print(w: number, h: number, draw: (g: G) => void) {
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [w, h]
  const g = c.getContext('2d', FLAT)!
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const go = () => {
    g.clearRect(0, 0, w, h)
    g.direction = 'rtl'
    g.lineJoin = g.lineCap = 'round'
    draw(g)
    t.needsUpdate = true
  }
  go()
  void document.fonts?.load(`800 40px Heebo`).then(go, () => {})
  return t
}
const say = (g: G, s: string, x: number, y: number, size: number, colour: string, align: CanvasTextAlign = 'center', wide = 9999) => {
  ;[g.fillStyle, g.font, g.textAlign, g.textBaseline] = [colour, `800 ${size}px ${FACE}`, align, 'middle']
  g.fillText(s, x, y, wide)
}
const path = (g: G, pts: number[][], close = true) => (g.beginPath(), pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))), close && g.closePath())
/** a yellow triangle with something in it */
const warn = (g: G, x: number, y: number, r: number, inside: () => void) => {
  path(g, [[x, y - r], [x + r * 1.05, y + r * 0.8], [x - r * 1.05, y + r * 0.8]])
  ;[g.fillStyle, g.strokeStyle, g.lineWidth] = [YELLOW, INK, r * 0.15]
  g.fill(), g.stroke()
  g.fillStyle = g.strokeStyle = INK
  inside()
}
const man = (g: G, x: number, y: number, s: number, legs: number[][][], arms: number[][][]) => {
  g.beginPath(), g.arc(x, y - s * 0.78, s * 0.17, 0, 7), g.fill()
  g.lineWidth = s * 0.26
  path(g, [[x, y - s * 0.42], [x, y]], false), g.stroke()
  g.lineWidth = s * 0.15
  for (const l of [...legs, ...arms]) path(g, l.map(([a, b]) => [x + a * s, y + b * s]), false), g.stroke()
}
const disc = (g: G, x: number, y: number, r: number, fill: string, ring?: string) => {
  g.beginPath(), g.arc(x, y, r, 0, 7), (g.fillStyle = ring ?? fill), g.fill()
  if (ring) g.beginPath(), g.arc(x, y, r * 0.8, 0, 7), (g.fillStyle = fill), g.fill()
}
/** no way in, a helmet, shoes, a load overhead, a fall, a current */
const PICTURES: ((g: G, x: number, y: number, r: number) => void)[] = [
  (g, x, y, r) => {
    disc(g, x, y, r, '#FFFFFF', RED)
    g.fillStyle = g.strokeStyle = INK
    man(g, x, y + r * 0.1, r * 0.62, [[[0, 0], [-0.25, 0.7]], [[0, 0], [0.25, 0.7]]], [[[0, -0.45], [-0.38, 0]], [[0, -0.45], [0.38, 0]]])
    ;[g.strokeStyle, g.lineWidth] = [RED, r * 0.19]
    path(g, [[x - r * 0.62, y - r * 0.62], [x + r * 0.62, y + r * 0.62]], false), g.stroke()
  },
  (g, x, y, r) => {
    disc(g, x, y, r, BLUE)
    g.fillStyle = '#FFFFFF'
    g.beginPath(), g.arc(x, y + r * 0.12, r * 0.4, 0, 7), g.fill()
    g.beginPath(), g.arc(x, y - r * 0.02, r * 0.52, Math.PI, 0), g.lineTo(x + r * 0.68, y + r * 0.1), g.lineTo(x - r * 0.68, y + r * 0.1), g.fill()
    ;[g.strokeStyle, g.lineWidth] = [BLUE, r * 0.07]
    path(g, [[x - r * 0.6, y + r * 0.12], [x + r * 0.6, y + r * 0.12]], false), g.stroke()
  },
  (g, x, y, r) => {
    disc(g, x, y, r, BLUE)
    g.fillStyle = '#FFFFFF'
    path(g, [[x - r * 0.4, y - r * 0.5], [x + r * 0.02, y - r * 0.5], [x + r * 0.06, y], [x + r * 0.6, y + r * 0.2], [x + r * 0.6, y + r * 0.42], [x - r * 0.42, y + r * 0.42]]), g.fill()
  },
  (g, x, y, r) => warn(g, x, y, r, () => {
    g.lineWidth = r * 0.09
    path(g, [[x, y - r * 0.55], [x, y - r * 0.12]], false), g.stroke()
    path(g, [[x, y - r * 0.12], [x - r * 0.3, y + r * 0.2]], false), g.stroke(), path(g, [[x, y - r * 0.12], [x + r * 0.3, y + r * 0.2]], false), g.stroke()
    g.fillRect(x - r * 0.42, y + r * 0.2, r * 0.84, r * 0.3)
  }),
  (g, x, y, r) => warn(g, x, y, r, () => {
    man(g, x + r * 0.05, y + r * 0.18, r * 0.5, [[[0, 0], [0.42, 0.3]], [[0, 0], [0.1, 0.56]]], [[[0, -0.4], [0.5, -0.5]], [[0, -0.4], [-0.4, -0.65]]])
    g.fillRect(x - r * 0.62, y + r * 0.4, r * 0.5, r * 0.2)
  }),
  (g, x, y, r) => warn(g, x, y, r, () => (path(g, [[x + r * 0.12, y - r * 0.55], [x - r * 0.24, y + r * 0.12], [x, y + r * 0.08], [x - r * 0.12, y + r * 0.62], [x + r * 0.27, y - r * 0.1], [x + r * 0.02, y - r * 0.06]]), g.fill())),
]
/** the sheet of warnings beside the gate, 1 by 1.3 */
export const warnings = () => print(512, 666, (g) => {
  ;[g.fillStyle] = ['#FFFFFF'], g.fillRect(0, 0, 512, 666)
  g.fillStyle = RED, g.fillRect(0, 0, 512, 156)
  say(g, 'סכנה', 256, 52, 74, '#FFFFFF'), say(g, 'כאן בונים', 256, 117, 54, '#FFFFFF')
  PICTURES.forEach((p, i) => p(g, 92 + (i % 3) * 164, 250 + Math.floor(i / 3) * 168, 68))
  g.fillStyle = YELLOW, g.fillRect(0, 528, 512, 138)
  say(g, 'הכניסה אסורה', 256, 575, 58, INK), say(g, 'לאנשים זרים', 256, 632, 40, INK)
  ;[g.strokeStyle, g.lineWidth] = ['#8E8E8A', 5], g.strokeRect(2, 2, 508, 662)
})
/** the small one that comes back along the fence, 0.6 by 0.45 */
export const small = () => print(320, 240, (g) => {
  g.fillStyle = YELLOW, g.fillRect(0, 0, 320, 240)
  ;[g.strokeStyle, g.lineWidth] = [INK, 9], g.strokeRect(9, 9, 302, 222)
  say(g, 'סכנה', 160, 70, 74, RED), say(g, 'כאן בונים', 160, 136, 50, INK), say(g, 'הכניסה אסורה', 160, 192, 38, INK, 'center', 280)
})
const ARCHITECT = 'אדריכלית'
const ROWS = ['יזם', ARCHITECT, 'קונסטרוקטור', 'קבלן מבצע', 'מנהל עבודה', 'בטיחות', 'חשמל', 'תנועה']
/** the big board, 3.2 by 2.4: the house as it will be, the permits, and the table of who answers for what */
export const board = (n: number) => print(1280, 960, (g) => {
  g.fillStyle = '#FBFBF8', g.fillRect(0, 0, 1280, 960)
  const line = (x: number, y: number, w: number) => ((g.fillStyle = '#B9BCBC'), g.beginPath(), g.roundRect(x - w, y - 8, w, 16, 8), g.fill())
  // the picture: sky, ground, and a white house of the kind that is built now
  const [sky, wall, side, rail] = [['#BFDDEB', '#F4F1E9', '#D5CFC2', '#8FB4C2'], ['#CFE3EA', '#EFE6D6', '#CDBFA8', '#7FA3B2'], ['#C6DFE4', '#F7F6F2', '#D3D4D1', '#98A8AE']][n % 3]
  g.fillStyle = sky, g.fillRect(0, 0, 600, 960), (g.fillStyle = '#A9C08A'), g.fillRect(0, 790, 600, 170), (g.fillStyle = '#C9C7C1'), g.fillRect(0, 860, 600, 100)
  const floors = 7
  const [x0, x1, x2, low, step] = [120, 390, 500, 820, 88]
  g.fillStyle = wall, g.fillRect(x0, low - floors * step, x1 - x0, floors * step)
  path(g, [[x1, low], [x2, low - 34], [x2, low - floors * step + 26], [x1, low - floors * step]]), (g.fillStyle = side), g.fill()
  for (let f = 0; f < floors; f++) {
    const y = low - f * step
    for (const x of [x0 + 24, x0 + 160]) (g.fillStyle = '#6F8F9E'), g.fillRect(x, y - 66, 84, 50)
    if (f) (g.fillStyle = '#FFFFFF'), g.fillRect(x0 - 22, y - 10, 170, 12), (g.fillStyle = rail), (g.globalAlpha = 0.7), g.fillRect(x0 - 18, y - 42, 162, 32), (g.globalAlpha = 1)
    path(g, [[x1 + 30, y - 24], [x1 + 78, y - 38], [x1 + 78, y - 82], [x1 + 30, y - 70]]), (g.fillStyle = '#5D7986'), g.fill()
  }
  for (const [x, r] of [[60, 58], [548, 52], [470, 40]]) (g.fillStyle = '#7A6047'), g.fillRect(x - 5, 780, 10, 70), (g.fillStyle = '#6F9560'), g.beginPath(), g.arc(x, 760, r, 0, 7), g.fill()
  // the words
  g.fillStyle = '#23466E', g.fillRect(600, 0, 680, 150)
  say(g, 'כאן נבנה בניין', 1240, 78, 78, '#FFFFFF', 'right')
  for (const [i, t] of ['היתר בנייה מס׳', 'רישיון התחלת בנייה מס׳'].entries()) say(g, t, 1240, 205 + i * 62, 36, INK, 'right'), line(i ? 830 : 970, 205 + i * 62, i ? 170 : 190)
  const top = 320
  g.fillStyle = '#E3E8EC', g.fillRect(630, top, 620, 56)
  for (const [t, x] of [['מקצוע', 1236], ['שם', 1000], ['טלפון', 790]] as const) say(g, t, x, top + 29, 30, INK, 'right')
  ROWS.forEach((r, i) => {
    const y = top + 56 + i * 68
    say(g, r, 1236, y + 35, 31, INK, 'right')
    if (r === ARCHITECT) say(g, 'איה אליסר', 1000, y + 35, 34, INK, 'right', 180)
    else line(1000, y + 35, 150 - ((i * 37) % 44))
    line(790, y + 35, 128)
    g.fillStyle = '#C5C9CB', g.fillRect(630, y + 67, 620, 2)
  })
  for (const x of [630, 806, 1016, 1248]) (g.fillStyle = '#C5C9CB'), g.fillRect(x, top, 2, 56 + 68 * ROWS.length)
})
/** the round one and the triangle that are put on the road for the time of the works, each with its orange plate. 0.7 by 1.05 */
export const temporary = (kind: number) => print(384, 576, (g) => {
  if (kind) {
    path(g, [[192, 16], [372, 330], [12, 330]])
    ;[g.fillStyle, g.strokeStyle, g.lineWidth] = [ORANGE, RED, 34]
    g.save(), g.translate(192, 230), g.scale(0.9, 0.9), g.translate(-192, -230)
    g.stroke(), g.fill(), g.restore()
    g.fillStyle = g.strokeStyle = INK
    // who digs
    man(g, 178, 232, 104, [[[0, 0], [-0.3, 0.62]], [[0, 0], [0.3, 0.62]]], [[[0, -0.42], [0.42, -0.1]]])
    g.lineWidth = 9, path(g, [[172, 180], [262, 262]], false), g.stroke()
    g.beginPath(), g.ellipse(272, 296, 40, 22, 0, Math.PI, 0), g.fill()
  } else {
    disc(g, 192, 172, 164, BLUE, RED)
    ;[g.strokeStyle, g.lineWidth] = [RED, 30]
    path(g, [[98, 78], [286, 266]], false), g.stroke(), path(g, [[286, 78], [98, 266]], false), g.stroke()
  }
  g.fillStyle = ORANGE, g.beginPath(), g.roundRect(22, 372, 340, 180, 14), g.fill()
  ;[g.strokeStyle, g.lineWidth] = [INK, 8], g.beginPath(), g.roundRect(32, 382, 320, 160, 10), g.stroke()
  say(g, kind ? 'יציאת' : 'אתר', 192, 430, 58, INK), say(g, kind ? 'משאיות' : 'בנייה', 192, 494, 58, INK)
})
/** what is printed, on its sheet, standing against the fence or on its pole */
export const sheetOf = (map: THREE.Texture, w: number, h: number, y: number, z: number, cut = false): [THREE.BufferGeometry, THREE.Material] => [
  new THREE.PlaneGeometry(w, h).translate(0, y + h / 2, z),
  new THREE.MeshStandardMaterial({ map, roughness: 0.6, alphaTest: cut ? 0.5 : 0, side: cut ? THREE.DoubleSide : THREE.FrontSide }),
]
