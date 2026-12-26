// The backs of old books that neighbours gave away. Nothing on them can be read: the letters were rubbed off long ago.
import * as THREE from 'three'

const luck = (i: number) => ((v) => v - Math.floor(v))(Math.sin(i * 57.3 + 9.1) * 43758.5453)
/** cloth on boards, soft covers, old leather, and the thin ones for small children */
export type Kind = 'cloth' | 'soft' | 'leather' | 'thin'
export type Back = { kind: Kind; colour: string; band: string }
const INKS: [string, string][] = [['#B9545C', '#EBD9A8'], ['#5E8C76', '#EBD9A8'], ['#E3C04E', '#8C4A55'], ['#40607C', '#EBD9A8'], ['#EFE6D2', '#8C4A55'], ['#C9854A', '#F2E4C0'], ['#7A9A8A', '#F2E8CE'], ['#8C4A55', '#E2C584'], ['#D9A7A0', '#7A3F48'], ['#4B5548', '#D8BE82']]
const [COLS, ROWS, W, H] = [20, 2, 64, 512]
const FULL = COLS * W + 256
export const BACKS: Back[] = Array.from({ length: COLS * ROWS }, (_, i) => {
  const kind: Kind = (['cloth', 'soft', 'cloth', 'thin', 'soft', 'leather', 'cloth', 'soft'] as const)[i % 8]
  const [colour, band] = kind === 'leather' ? [['#6E4A34', '#D2AE6C'], ['#4F3A30', '#CDAA6A'], ['#7B3B36', '#D8B878']][i % 3] : INKS[Math.floor(luck(i * 3 + 1) * INKS.length)]
  // years near a window: no colour stays as loud as it was printed
  const old = '#' + new THREE.Color(colour).lerp(new THREE.Color('#A4977F'), 0.12 + luck(i * 9 + 2) * 0.3).getHexString()
  return { kind, colour: old, band }
})
/** where on the sheet: the back of one book, the edges of its pages, the cloth of its boards */
export const spot = {
  back: (i: number) => [((i % COLS) * W + 1) / FULL, 1 - (Math.floor(i / COLS) * H + H - 1) / (H * ROWS), (W - 2) / FULL, (H - 2) / (H * ROWS)] as const,
  paper: [(COLS * W + 4) / FULL, 0.5 + 0.01, 248 / FULL, 0.48] as const,
  board: [(COLS * W + 4) / FULL, 0.01, 248 / FULL, 0.48] as const,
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

let sheet: THREE.CanvasTexture | null = null
export function bindings() {
  if (sheet) return sheet
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [FULL, H * ROWS]
  const g = c.getContext('2d')!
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
    /** letters that hands have rubbed away: strokes, and gaps among them */
    const letters = (from: number, to: number, wide: number, colour: string) => {
      g.fillStyle = colour
      for (let at = from * H; at < to * H; at += r(6, 11)) {
        if (r() < 0.2) continue
        g.globalAlpha = r(0.25, 0.85)
        const off = r(-1, 1)
        g.fillRect(x + W / 2 - wide / 2 + off, y + at, wide * r(0.35, 1), 2.2)
        if (r() < 0.6) g.fillRect(x + W / 2 - wide / 2 + r(0, wide * 0.8), y + at, 2.2, r(3, 7))
      }
      g.globalAlpha = 1
    }
    if (b.kind === 'cloth') {
      const plan = i % 3
      if (plan === 0) line(0.07, 5), line(0.095, 2), line(0.9, 5), letters(0.16, 0.62, 20, b.band)
      else if (plan === 1) line(0.12, H * 0.15), line(0.88, 3), letters(0.14, 0.25, 34, b.colour), letters(0.74, 0.8, 18, b.band)
      else line(0.05, 3), line(0.3, 3), line(0.93, 3), letters(0.36, 0.8, 24, b.band)
    } else if (b.kind === 'soft') {
      const other = INKS[(i * 7) % INKS.length][0]
      g.fillStyle = i % 2 ? '#EFE9DA' : other
      const cut = r(0.12, 0.4)
      g.fillRect(x, y + (i % 4 > 1 ? 0 : (1 - cut) * H), W, cut * H)
      letters(0.42, 0.58 + r(0, 0.14), 28, b.band)
      letters(i % 4 > 1 ? 0.8 : 0.06, i % 4 > 1 ? 0.9 : 0.14, 16, b.band)
      // a back that was bent open too often
      for (let j = 0; j < 5; j++) {
        const at = x + r(10, W - 10)
        for (let q = 0; q < H; q += r(8, 30)) (g.fillStyle = `rgba(255,252,244,${r(0, 0.6)})`), g.fillRect(at + r(-1, 1), y + q, 1.5, r(8, 34))
      }
    } else if (b.kind === 'leather') {
      for (const at of [0.12, 0.3, 0.48, 0.66, 0.84]) {
        wash(x, y + at * H - 9, W, 18, [[0, 'rgba(0,0,0,0.05)'], [0.35, 'rgba(255,230,200,0.35)'], [0.7, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']])
        line(at + 0.03, 1.6, 0.6)
      }
      letters(0.33, 0.45, 36, b.band)
    } else {
      line(0, 26), line(0.95, 26)
      for (let j = 0; j < 4; j++) (g.fillStyle = INKS[(i + j * 3) % INKS.length][0]), g.beginPath(), g.arc(x + W / 2, y + (0.2 + j * 0.2) * H, r(8, 18), 0, 7), g.fill()
    }
    // the sun took some of the colour, more from the middle of the back
    const pale = r(0.03, 0.28)
    wash(x, y, W, H, [[0, 'rgba(238,226,200,0)'], [0.5, `rgba(238,226,200,${pale})`], [1, 'rgba(238,226,200,0)']], true)
    wash(x, y, W, H, [[0, `rgba(240,230,206,${pale})`], [0.5, 'rgba(240,230,206,0)'], [0.9, 'rgba(50,36,24,0.05)'], [1, 'rgba(50,36,24,0.35)']])
    // head and foot are rubbed to the board
    for (const end of [0, 1]) for (let j = 0; j < 46; j++) {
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
  g.fillRect(px, H, 256, H)
  for (let y = 0; y < H; y += 3) (g.fillStyle = `rgba(0,0,0,${r(0.02, 0.1)})`), g.fillRect(px, H + y, 256, 1.4)
  for (let j = 0; j < 50; j++) (g.fillStyle = `rgba(60,44,30,${r(0.05, 0.25)})`), g.fillRect(px + r(0, 256), H + r(0, H), r(2, 40), r(0.8, 2))
  sheet = new THREE.CanvasTexture(c)
  sheet.colorSpace = THREE.SRGBColorSpace
  sheet.anisotropy = 8
  return sheet
}
