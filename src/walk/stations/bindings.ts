// The backs of the books that neighbours gave away, every one with its own name, colour and age.
import * as THREE from 'three'
import { FLAT } from '../flat'
import { SUBJECTS, front, inkOn, type } from './library'

const luck = (i: number) => ((v) => v - Math.floor(v))(Math.sin(i * 57.3 + 9.1) * 43758.5453)
/** cloth on boards, soft covers, old leather, and the thin ones for small children */
export type Kind = 'cloth' | 'soft' | 'leather' | 'thin'
export type Back = { kind: Kind; colour: string; band: string; subject: number; name: string }
const INKS: [string, string][] = [['#C8323C', '#F6E3B4'], ['#F4EFE3', '#C8323C'], ['#1F4E8C', '#F2C230'], ['#F2B51D', '#23272A'], ['#2A2A2E', '#E9A23B'], ['#2F8F83', '#F6EFDC'], ['#EC7A2C', '#FBF6E8'], ['#8EC1DC', '#1F3560'], ['#5B3A78', '#F2C6CE'], ['#E99AB0', '#7A2440'], ['#3C7A45', '#F2DE9E'], ['#D9CDB6', '#40607C'], ['#7B2438', '#E2C584'], ['#FBF8F0', '#2F8F83'], ['#3FA7C9', '#FBF6E8'], ['#B7C94A', '#2E4A2E']]
const [COLS, ROWS, W, H] = [20, 3, 80, 512]
const FULL = COLS * W + 256 + 512
/** those that stand with their face to the street */
export const FACES = 5
export const BACKS: Back[] = Array.from({ length: COLS * ROWS }, (_, i) => {
  const kind: Kind = i % 19 === 11 ? 'leather' : (['soft', 'thin', 'cloth', 'soft', 'cloth', 'thin', 'soft'] as const)[(i * 3) % 7]
  const [colour, band] = kind === 'leather' ? [['#6E4A34', '#D2AE6C'], ['#3E3A44', '#CDAA6A'], ['#7B3B36', '#D8B878']][i % 3] : INKS[(i * 7 + Math.floor(i / 16)) % INKS.length]
  // some stood in the sun for years, others came last week
  const old = '#' + new THREE.Color(colour).lerp(new THREE.Color('#B4A88F'), luck(i * 9 + 2) ** 2 * 0.3).getHexString()
  const subject = i % SUBJECTS.length
  const { names } = SUBJECTS[subject]
  return { kind, colour: old, band, subject, name: names[Math.floor(i / SUBJECTS.length) % names.length] }
})
/** where on the sheet: the back of one book, the edges of its pages, the cloth of its boards */
export const spot = {
  back: (i: number) => [((i % COLS) * W + 1) / FULL, 1 - (Math.floor(i / COLS) * H + H - 1) / (H * ROWS), (W - 2) / FULL, (H - 2) / (H * ROWS)] as const,
  paper: [(COLS * W + 4) / FULL, 1 - 0.99 / ROWS, 248 / FULL, 0.98 / ROWS] as const,
  board: [(COLS * W + 4) / FULL, 1 - 1.99 / ROWS, 248 / FULL, 0.98 / ROWS] as const,
  face: (i: number) => [(COLS * W + 256 + (i % 2) * 256 + 1) / FULL, 1 - (Math.floor(i / 2) * 384 + 383) / (H * ROWS), 254 / FULL, 382 / (H * ROWS)] as const,
}
/** a part of a book takes its place on the sheet */
export const on = (g: THREE.BufferGeometry, r: readonly [number, number, number, number], turned = false) => {
  const uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = turned ? [uv.getY(i), uv.getX(i)] : [uv.getX(i), uv.getY(i)]
    uv.setXY(i, r[0] + u * r[2], r[1] + v * r[3])
  }
  return g
}

/** which book the n-th of them is */
export const faceOf = (i: number) => [1, 0, 3, 24, 27][i]

let sheet: THREE.CanvasTexture | null = null
export function bindings() {
  if (sheet) return sheet
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [FULL, H * ROWS]
  const g = c.getContext('2d', FLAT)!
  let seed = 3
  const r = (a = 0, b = 1) => a + luck((seed += 1)) * (b - a)
  const wash = (x: number, y: number, w: number, h: number, stops: [number, string][], across = false) => {
    const f = g.createLinearGradient(x, y, across ? x + w : x, across ? y : y + h)
    for (const [at, s] of stops) f.addColorStop(at, s)
    g.fillStyle = f
    g.fillRect(x, y, w, h)
  }
  BACKS.forEach((b, i) => {
    const [x, y] = [(i % COLS) * W, Math.floor(i / COLS) * H]
    g.save()
    g.beginPath()
    g.rect(x, y, W, H)
    g.clip()
    g.fillStyle = b.colour
    g.fillRect(x, y, W, H)
    // threads of the cloth, or the grain of the leather
    if (b.kind !== 'soft') for (let j = 0; j < H; j += 2) (g.fillStyle = `rgba(${j % 4 ? '0,0,0' : '255,255,255'},${r(0.01, 0.06)})`), g.fillRect(x, y + j, W, 1)
    const line = (at: number, tall: number, k = 1) => ((g.fillStyle = b.band), (g.globalAlpha = k), g.fillRect(x, y + at * H, W, tall), (g.globalAlpha = 1))
    const s = SUBJECTS[b.subject]
    /** the name along the back, up or down as each printer liked it, or across when the word is short */
    const name = (from: number, to: number, colour: string, big = 0.62) => {
      const [mid, long] = [(from + to) / 2, (to - from) * H]
      g.save()
      g.translate(x + W / 2, y + mid * H)
      g.rotate(i % 5 < 3 ? Math.PI / 2 : -Math.PI / 2)
      let px = W * big
      g.font = type(px, s.serif || i % 4 === 1)
      const wide = g.measureText(b.name).width
      // the sheet is laid over a back that is narrower than it is drawn: the letters are drawn that much wider
      const slim = b.kind === 'thin' ? 0.62 : 1
      if (wide * slim > long) (px *= long / (wide * slim)), (g.font = type(px, s.serif || i % 4 === 1))
      g.scale(slim, 1)
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.direction = 'rtl'
      g.fillStyle = colour
      g.fillText(b.name, 0, 0)
      g.restore()
    }
    const fill = (from: number, to: number, c: string) => ((g.fillStyle = c), g.fillRect(x, y + from * H, W, (to - from) * H))
    const mark = (at: number, c: string, r0 = 13) => ((g.fillStyle = c), g.beginPath(), i % 3 ? g.arc(x + W / 2, y + at * H, r0, 0, 7) : g.rect(x + W / 2 - r0, y + at * H - r0, r0 * 2, r0 * 2), g.fill())
    const on = inkOn(b.colour)
    if (b.kind === 'cloth') {
      const plan = i % 4
      if (plan === 0) line(0.07, 5), line(0.095, 2), line(0.9, 5), name(0.14, 0.86, b.band)
      else if (plan === 1) fill(0.14, 0.66, b.band), line(0.88, 3), name(0.16, 0.64, inkOn(b.band)), mark(0.79, b.band)
      else if (plan === 2) line(0.05, 3), line(0.93, 3), name(0.22, 0.9, on), mark(0.13, b.band)
      else fill(0, 0.2, b.band), name(0.24, 0.94, on, 0.54)
    } else if (b.kind === 'soft') {
      const plan = i % 5
      if (plan === 0) fill(0.76, 1, b.band), name(0.05, 0.73, on, 0.7), mark(0.88, b.colour)
      else if (plan === 1) name(0.06, 0.8, on, 0.8), mark(0.9, b.band, 16)
      else if (plan === 2) fill(0, 0.5, b.band), name(0.04, 0.47, inkOn(b.band), 0.6), mark(0.9, b.band)
      else if (plan === 3) (g.fillStyle = b.band), g.fillRect(x, y, W * 0.24, H), name(0.1, 0.9, on, 0.5)
      else { for (let j = 0; j < 6; j++) if (j % 2) fill(0.7 + j * 0.05, 0.75 + j * 0.05, b.band); name(0.05, 0.68, on, 0.66) }
      // a back that was bent open too often
      for (let j = 0; j < 2 + (i % 3); j++) {
        const at = x + r(10, W - 10)
        for (let q = 0; q < H; q += r(12, 60)) (g.fillStyle = `rgba(255,252,244,${r(0, 0.4)})`), g.fillRect(at + r(-1, 1), y + q, 1.3, r(8, 34))
      }
    } else if (b.kind === 'leather') {
      for (const at of [0.12, 0.3, 0.66, 0.84]) {
        wash(x, y + at * H - 9, W, 18, [[0, 'rgba(0,0,0,0.05)'], [0.35, 'rgba(255,230,200,0.35)'], [0.7, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']])
        line(at + 0.03, 1.6, 0.6)
      }
      name(0.35, 0.63, b.band, 0.6)
    } else {
      fill(0, 0.06, b.band), fill(0.94, 1, b.band)
      name(0.1, 0.9, on, 0.86)
    }
    // the sun took some of the colour, more from the middle of the back
    const pale = r(0, 0.14)
    wash(x, y, W, H, [[0, 'rgba(238,226,200,0)'], [0.5, `rgba(238,226,200,${pale})`], [1, 'rgba(238,226,200,0)']], true)
    wash(x, y, W, H, [[0, `rgba(240,230,206,${pale})`], [0.5, 'rgba(240,230,206,0)'], [0.9, 'rgba(50,36,24,0.05)'], [1, 'rgba(50,36,24,0.35)']])
    // head and foot are rubbed to the board
    for (const end of [0, 1]) for (let j = 0; j < 22; j++) {
      const deep = r() ** 3 * 22 + 1
      g.fillStyle = `rgba(${r() > 0.35 ? '216,200,170' : '110,84,58'},${r(0.15, 0.6)})`
      g.fillRect(x + r(0, W), y + (end ? H - deep : 0), r(0.8, 3), deep)
    }
    for (const side of [2, W - 3]) for (let q = 0; q < H; q += r(7, 40)) (g.fillStyle = `rgba(230,216,188,${r(0.05, 0.6)})`), g.fillRect(x + side, y + q, r(1, 2.6), r(3, 22))
    for (let j = 0; j < 9; j++) (g.fillStyle = `rgba(${r() > 0.5 ? '248,240,222' : '44,32,24'},${r(0.1, 0.45)})`), g.fillRect(x + r(0, W), y + r(0, H), r(1, 14), r(0.8, 2.4))
    g.restore()
  })
  // the pages, edge on, yellow towards the outside
  const px = COLS * W
  g.fillStyle = '#EADFC4'
  g.fillRect(px, 0, 256, H)
  for (let x = 0; x < 256; x += 2) (g.fillStyle = r() > 0.5 ? `rgba(120,96,62,${r(0.05, 0.42)})` : `rgba(255,250,236,${r(0.1, 0.6)})`), g.fillRect(px + x, 0, r(0.8, 2), H)
  wash(px, 0, 256, H, [[0, 'rgba(150,112,62,0.4)'], [0.2, 'rgba(150,112,62,0.06)'], [0.8, 'rgba(150,112,62,0.06)'], [1, 'rgba(150,112,62,0.4)']])
  for (let j = 0; j < 40; j++) (g.fillStyle = `rgba(140,96,48,${r(0.08, 0.3)})`), g.beginPath(), g.arc(px + r(0, 256), r(0, H), r(1, 5), 0, 7), g.fill()
  // the cloth of the boards, white: each book lends it its colour
  g.fillStyle = '#F2EFE8'
  g.fillRect(px, H, 256, H * 2)
  for (let y = 0; y < H; y += 3) (g.fillStyle = `rgba(0,0,0,${r(0.02, 0.1)})`), g.fillRect(px, H + y, 256, 1.4)
  for (let j = 0; j < 50; j++) (g.fillStyle = `rgba(60,44,30,${r(0.05, 0.25)})`), g.fillRect(px + r(0, 256), H + r(0, H), r(2, 40), r(0.8, 2))
  // the ones that stand with their face out
  for (let i = 0; i < FACES; i++) {
    const b = BACKS[faceOf(i)]
    g.save()
    g.translate(px + 256 + (i % 2) * 256, Math.floor(i / 2) * 384)
    front(g, 256, 384, b.subject, b.name, b.colour, b.band, faceOf(i))
    g.restore()
  }
  sheet = new THREE.CanvasTexture(c)
  sheet.colorSpace = THREE.SRGBColorSpace
  sheet.anisotropy = 8
  return sheet
}
