// What the houses of Tel Aviv are covered with: one painted sheet of windows, shutters, doors and closed balconies (each cell is
// 3.1 metres of wall, floor to floor), one sheet of things that are seen through, and the plaster, stone and tiles, which are
// reckoned in the shader from the place on the wall, so that no two walls repeat.
import * as THREE from 'three'
import { rising, roll } from './stagehand'
import { noise, SUN } from './sky'
import { FLAT } from './flat'

export const M = 3.1
const [COLS, ROWS] = [8, 5]
/** the cells of the sheet */
export const CELL = {
  plain: 0, open: 1, half: 2, shut: 3, slide: 4, louvre: 5, wide: 6, wideHalf: 7, steel: 8, bath: 9, door: 10, doorHalf: 11, parapet: 12, rail: 13, slats: 14, slatsHalf: 15,
  glazed: 16, jalousie: 17, stair: 18, blocks: 19, lobby: 20, letters: 21, service: 22, tall: 23, safe: 24, curtain: 25, leaves: 26, gate: 27, ribbon: 28, band: 29, barred: 30, cooler: 31,
  /** white, and the colour of whoever lives there on it */ trissim: 32, /** what runs down a wall under a pipe, a sill, a slab: wall, with stains on it */ drip: 33, dripWide: 34, cupboard: 35, meters: 36, damp: 37,
} as const
/** where the opening is in each kind of cell, in metres: left, bottom, right, top */
export const HOLE: Record<number, [number, number, number, number]> = {}
const [STD, WIDE, SMALL, DOOR]: [number, number, number, number][] = [[0.82, 0.98, 2.28, 2.32], [0.3, 1.1, 2.8, 2.18], [1.2, 1.5, 1.9, 2.25], [0.3, 0.04, 2.8, 2.3]]
for (const c of [1, 2, 3, 4, 5, 30]) HOLE[c] = STD
for (const c of [6, 7, 8]) HOLE[c] = WIDE
HOLE[9] = SMALL
for (const c of [10, 11]) HOLE[c] = DOOR
HOLE[20] = [0.35, 0, 2.75, 2.5]
HOLE[23] = [0.25, 0.04, 2.85, 2.5]
HOLE[24] = [0.95, 0.95, 2.05, 2.1]
HOLE[26] = [0.95, 0.75, 2.15, 2.4]
HOLE[27] = [0.95, 0, 2.05, 2.35]

/** a part of a cell as corners of the sheet; metres from its lower left */
export const part = (c: number, x0 = 0, y0 = 0, x1 = M, y1 = M): [number, number, number, number] => {
  const e = 0.014
  const [cx, cy] = [c % COLS, Math.floor(c / COLS)]
  const u = (x: number) => (cx + Math.min(M - e, Math.max(e, x)) / M) / COLS
  const v = (y: number) => 1 - (cy + 1 - Math.min(M - e, Math.max(e, y)) / M) / ROWS
  return [u(x0), v(y0), u(x1), v(y1)]
}

function sheets(small: boolean) {
  const S = small ? 256 : 512
  const sheet = (k: number) => {
    const c = document.createElement('canvas')
    c.width = S * COLS * k
    c.height = S * ROWS * k
    return { c, g: c.getContext('2d', FLAT)!, k: k * S }
  }
  const [col, deep, lamp] = [sheet(1), sheet(1), sheet(0.5)]
  col.g.fillStyle = '#fff'
  col.g.fillRect(0, 0, col.c.width, col.c.height)
  deep.g.fillStyle = 'rgb(176,242,255)'
  deep.g.fillRect(0, 0, deep.c.width, deep.c.height)
  lamp.g.fillStyle = '#000'
  lamp.g.fillRect(0, 0, lamp.c.width, lamp.c.height)
  const g = col.g
  /** begins a cell: from here on all is in metres, upwards */
  const cell = (c: number) => {
    for (const s of [col, deep, lamp]) s.g.setTransform(s.k / M, 0, 0, -s.k / M, (c % COLS) * s.k, (Math.floor(c / COLS) + 1) * s.k)
  }
  /** a flat thing: its colour, how rough, how far out, and how much of the house's own paint is on it */
  const put = (x0: number, y0: number, x1: number, y1: number, colour: string | CanvasGradient, rough = 0.9, out = 0.7, tint = 0) => {
    g.fillStyle = colour
    g.fillRect(x0, y0, x1 - x0, y1 - y0)
    deep.g.fillStyle = `rgb(${Math.round(out * 255)},${Math.round(rough * 255)},${Math.round(tint * 255)})`
    deep.g.fillRect(x0, y0, x1 - x0, y1 - y0)
    lamp.g.fillStyle = '#000'
    lamp.g.fillRect(x0, y0, x1 - x0, y1 - y0)
  }
  const veil = (x0: number, y0: number, x1: number, y1: number, colour: string | CanvasGradient) => ((g.fillStyle = colour), g.fillRect(x0, y0, x1 - x0, y1 - y0))
  const fade = (y0: number, y1: number, a: string, b: string) => {
    const s = g.createLinearGradient(0, y0, 0, y1)
    s.addColorStop(0, a)
    s.addColorStop(1, b)
    return s
  }
  const glass = (x0: number, y0: number, x1: number, y1: number, n: number, curtain = 0) => {
    const s = g.createLinearGradient(x0, y1, x0 + (x1 - x0) * 0.5, y0)
    const k = roll(n + 0.2)
    s.addColorStop(0, ['#33414A', '#47575F', '#2B363D'][Math.floor(k * 3)])
    s.addColorStop(0.55, ['#55656C', '#6B7C82', '#414E55'][Math.floor(k * 3)])
    s.addColorStop(1, ['#3B474D', '#56656B', '#2F3A40'][Math.floor(k * 3)])
    put(x0, y0, x1, y1, s, 0.1, 0.25)
    const warm = lamp.g.createLinearGradient(0, y1, 0, y0)
    warm.addColorStop(0, k > 0.5 ? '#FFD9A0' : '#FFC27A')
    warm.addColorStop(1, k > 0.5 ? '#B98A52' : '#94602F')
    lamp.g.fillStyle = warm
    lamp.g.fillRect(x0, y0, x1 - x0, y1 - y0)
    if (curtain) {
      const w = (x1 - x0) * curtain
      for (let i = 0; i < 7; i++) veil(x0 + (w * i) / 7, y0, x0 + (w * (i + 0.75)) / 7, y1, `rgba(${i % 2 ? '232,224,208' : '214,205,188'},0.75)`)
    }
    veil(x0, y1 - 0.09, x1, y1, 'rgba(12,14,18,0.5)')
  }
  const frame = (x0: number, y0: number, x1: number, y1: number, panes: number, colour = '#EDEBE6', t = 0.05) => {
    const bar = (a: number, b: number, c: number, d: number) => put(a, b, c, d, colour, 0.55, 0.5)
    bar(x0, y0, x1, y0 + t)
    bar(x0, y1 - t, x1, y1)
    for (let i = 0; i <= panes; i++) bar(x0 + ((x1 - x0 - t) * i) / panes, y0, x0 + ((x1 - x0 - t) * i) / panes + t, y1)
  }
  /** a shutter of slats, let down from the top */
  const blind = (x0: number, y0: number, x1: number, y1: number, colour: string, step = 0.05, line = 'rgba(70,64,54,0.42)', tint = 0) => {
    put(x0, y0, x1, y1, colour, 0.7, 0.58, tint)
    for (let y = y0 + step; y < y1; y += step) veil(x0, y, x1, y + step * 0.24, line), veil(x0, y + step * 0.24, x1, y + step * 0.42, 'rgba(255,255,255,0.28)')
  }
  const sill = (x0: number, y0: number, x1: number, n: number) => {
    put(x0 - 0.07, y0 - 0.07, x1 + 0.07, y0, '#EFEBE1', 0.9, 0.95, 0.6)
    veil(x0 - 0.05, y0 - 0.13, x1 + 0.05, y0 - 0.07, 'rgba(50,44,34,0.24)')
    // what the rain leaves under a sill
    for (let i = 0; i < 22; i++) {
      const [x, w, l] = [x0 - 0.05 + roll(n + i) * (x1 - x0 + 0.05), 0.01 + roll(i + n * 2) * 0.1, 0.2 + roll(n * 3 + i) * 0.7]
      veil(x, y0 - 0.07 - l, x + w, y0 - 0.07, fade(y0 - 0.07, y0 - 0.07 - l, 'rgba(62,54,42,0.15)', 'rgba(74,64,48,0)'))
    }
  }
  // ---- windows
  const std = (c: number, draw: () => void, panes = 2, colour = '#EDEBE6') => {
    cell(c)
    const [x0, y0, x1, y1] = HOLE[c]
    glass(x0, y0, x1, y1, c * 3.3, [0, 0.4, 0, 0, 0.25][c % 5])
    frame(x0, y0, x1, y1, panes, colour)
    draw()
    sill(x0, y0, x1, c)
  }
  const [sx0, sy0, sx1, sy1] = STD
  std(CELL.open, () => blind(sx0, sy1 - 0.22, sx1, sy1, '#D9D3C5'))
  std(CELL.half, () => blind(sx0, sy0 + 0.55, sx1, sy1, '#E3DED2'))
  std(CELL.shut, () => blind(sx0, sy0 + 0.03, sx1, sy1, '#CFC8B9'))
  std(CELL.slide, () => (veil(sx0 + 0.72, sy0 + 0.05, sx1 - 0.05, sy1 - 0.05, 'rgba(120,124,122,0.4)'), blind(sx0, sy1 - 0.16, sx1, sy1, '#B9B6AE')), 2, '#C9C8C4')
  std(CELL.louvre, () => {
    for (const [a, b] of [[sx0, 1.54], [1.56, sx1]]) blind(a + 0.02, sy0 + 0.04, b, sy1 - 0.04, '#8D9A86', 0.075, 'rgba(30,36,28,0.55)')
  }, 2, '#7C8876')
  std(CELL.barred, () => {
    blind(sx0, sy0 + 0.75, sx1, sy1, '#D9D3C5')
    for (let i = 0; i <= 9; i++) put(sx0 + (i * (sx1 - sx0)) / 9 - 0.01, sy0 - 0.02, sx0 + (i * (sx1 - sx0)) / 9 + 0.01, sy1, '#8A8882', 0.6, 0.9)
    for (const y of [sy0 + 0.1, 1.65, sy1 - 0.1]) put(sx0 - 0.03, y, sx1 + 0.03, y + 0.025, '#8A8882', 0.6, 0.9)
  })
  const [wx0, wy0, wx1, wy1] = WIDE
  std(CELL.wide, () => blind(wx0, wy1 - 0.2, 1.55, wy1, '#E2DDD0'), 3)
  std(CELL.wideHalf, () => (blind(wx0, wy0 + 0.02, 1.12, wy1, '#E2DDD0'), blind(1.17, wy0 + 0.5, wx1, wy1, '#E2DDD0')), 3)
  std(CELL.steel, () => {
    for (let i = 1; i < 6; i++) put(wx0 + (i * (wx1 - wx0)) / 6 - 0.012, wy0, wx0 + (i * (wx1 - wx0)) / 6 + 0.012, wy1, '#5E6B66', 0.5, 0.5)
    for (const y of [1.45, 1.82]) put(wx0, y, wx1, y + 0.022, '#5E6B66', 0.5, 0.5)
  }, 1, '#5E6B66')
  std(CELL.bath, () => {
    for (let y = 1.58; y < 2.2; y += 0.13) put(1.25, y, 1.85, y + 0.09, '#B9C6C6', 0.35, 0.5)
  }, 1)
  std(CELL.safe, () => {
    // the window of the safe room: its steel leaf is slid aside on a rail
    veil(0.95, 0.95, 2.05, 2.1, 'rgba(30,36,40,0.2)')
    put(0.25, 2.12, 2.85, 2.18, '#9A9A97', 0.5, 0.9)
    put(2.0, 0.9, 2.95, 2.13, '#D5D4CF', 0.6, 0.95)
    for (const y of [1.2, 1.8]) veil(2.05, y, 2.9, y + 0.02, 'rgba(60,60,58,0.35)')
  }, 2, '#8E8F8D')
  std(CELL.leaves, () => {
    for (const [a, b] of [[0.28, 0.93], [2.17, 2.82]]) {
      blind(a, 0.72, b, 2.42, '#FFFFFF', 0.07, 'rgba(20,26,24,0.5)', 0)
      put(a, 0.72, b, 0.8, '#E8ECE6', 0.8, 0.95)
      veil(a, 0.72, b, 2.42, 'rgba(66,104,96,0.82)')
      for (let y = 0.8; y < 2.36; y += 0.07) veil(a + 0.06, y, b - 0.06, y + 0.02, 'rgba(16,30,28,0.55)')
      veil(a, 0.66, b, 0.72, 'rgba(50,44,34,0.25)')
    }
    put(0.95, 1.9, 2.15, 1.94, '#E9E5DA', 0.6, 0.5)
  }, 2, '#E9E5DA')

  // ---- doors to the balconies, and balconies as they look from far away
  const [dx0, dy0, dx1, dy1] = DOOR
  std(CELL.door, () => blind(dx0, dy1 - 0.24, dx1, dy1, '#D9D3C5'), 3)
  std(CELL.doorHalf, () => (blind(dx0, dy0, 1.1, dy1, '#DDD7CA'), blind(1.13, 1.15, dx1, dy1, '#DDD7CA')), 3)
  for (const c of [CELL.parapet, CELL.rail]) {
    cell(c)
    put(0, 0, M, 2.86, '#A79F92', 0.95, 0.35, 0.8)
    glass(0.4, 0.1, 2.5, 2.3, c + 5, 0.3)
    frame(0.4, 0.1, 2.5, 2.3, 3)
    veil(0, 1.5, M, 2.86, fade(2.86, 1.5, 'rgba(26,24,24,0.72)', 'rgba(26,24,24,0.12)'))
    put(0, 2.86, M, M, '#E9E5DC', 0.95, 0.9, 1)
    if (c === CELL.parapet) put(0, 0, M, 0.98, fade(0.98, 0, '#FFFFFF', '#E6E1D6'), 0.95, 1, 1), put(0, 0.94, M, 1, '#FBFAF6', 0.95, 1, 1)
    else {
      put(0, 0.96, M, 1.02, '#5C625F', 0.6, 0.9)
      for (let x = 0.06; x < M; x += 0.14) put(x, 0, x + 0.028, 0.96, '#5C625F', 0.6, 0.9)
    }
  }
  // ---- balconies that were closed: white plastic slats, old louvres, sliding glass
  cell(CELL.slats)
  blind(0, 0, M, M, '#EDEAE2', 0.058, 'rgba(96,90,78,0.4)')
  cell(CELL.slatsHalf)
  glass(0, 0, M, M, 71, 0.2)
  blind(0, 0.9, M, M, '#E4E0D6', 0.058, 'rgba(96,90,78,0.4)')
  blind(0, 0, 1.0, M, '#EFECE5', 0.058, 'rgba(96,90,78,0.4)')
  cell(CELL.jalousie)
  blind(0, 0, M, M, '#B9BDB2', 0.11, 'rgba(38,42,38,0.6)')
  for (const c of [CELL.slats, CELL.slatsHalf, CELL.jalousie]) {
    cell(c)
    for (const x of [0, 1.02, 2.05, M - 0.05]) put(x, 0, x + 0.05, M, c === CELL.jalousie ? '#8F958A' : '#D6D3CB', 0.7, 0.8)
    for (let i = 0; i < 10; i++) veil(roll(i + c) * 3, 0, roll(i + c) * 3 + 0.02 + roll(i) * 0.05, M, 'rgba(92,80,58,0.09)')
  }
  cell(CELL.glazed)
  glass(0, 0, M, M, 33, 0.45)
  frame(0, 0, M, M, 4, '#DCDAD4', 0.055)

  // ---- the stairs
  cell(CELL.stair)
  glass(1.0, 0, 2.1, M, 12)
  for (const x of [1.0, 1.52, 2.05]) put(x, 0, x + 0.05, M, '#6A746F', 0.55, 0.5)
  for (let y = 0; y < M; y += 0.3875) put(1.0, y, 2.1, y + 0.04, '#6A746F', 0.55, 0.5)
  for (const x of [0.9, 2.1]) put(x, 0, x + 0.1, M, '#F6F3EB', 0.95, 1, 1)
  cell(CELL.blocks)
  for (let i = 0; i < 8; i++) for (let j = 0; j < 12; j++) {
    const [x, y, s] = [0.518 + i * 0.2583, j * 0.2583, 0.2583]
    put(x, y, x + s, y + s, '#EFEBE1', 0.95, 0.95, 1)
    put(x + 0.04, y + 0.04, x + s - 0.04, y + s - 0.04, '#3B3733', 0.95, 0.1)
    veil(x + 0.04, y + 0.04, x + 0.09, y + s - 0.04, '#8C857A')
    put(x + s / 2 - 0.014, y, x + s / 2 + 0.014, y + s, '#D9D3C7', 0.95, 0.7, 1)
  }

  // ---- the ground floor
  cell(CELL.lobby)
  glass(0.35, 0, 2.75, 2.5, 4)
  veil(0.35, 0, 2.75, 1.4, 'rgba(210,190,150,0.16)')
  frame(0.35, 0, 2.75, 2.5, 3, '#4B4F4E', 0.055)
  put(0.35, 2.05, 2.75, 2.11, '#4B4F4E', 0.5, 0.6)
  put(1.15, 0, 1.95, 0.28, '#4B4F4E', 0.5, 0.6)
  put(1.24, 0.85, 1.28, 1.4, '#C9C6BE', 0.3, 0.9)
  put(2.32, 1.15, 2.52, 1.62, '#B9BAB6', 0.4, 0.9)
  for (let i = 0; i < 8; i++) put(2.36 + (i % 2) * 0.075, 1.2 + Math.floor(i / 2) * 0.07, 2.4 + (i % 2) * 0.075, 1.235 + Math.floor(i / 2) * 0.07, '#F2EFE6', 0.5, 1)
  put(0.38, 1.45, 0.86, 2.0, '#EDE9DD', 0.9, 0.6)
  for (let i = 0; i < 4; i++) veil(0.43, 1.52 + i * 0.12, 0.6 + roll(i) * 0.22, 1.545 + i * 0.12, 'rgba(60,60,60,0.5)')
  cell(CELL.letters)
  put(0, 0, M, M, '#D9D2C3', 0.8, 0.6)
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    const [x, y] = [0.35 + i * 0.4, 0.75 + j * 0.3]
    put(x, y, x + 0.37, y + 0.27, ['#A9ADA9', '#B6BAB5', '#9DA19D', '#C2A46A'][Math.floor(roll(i * 7 + j) * 3.2)], 0.4, 0.95)
    veil(x + 0.05, y + 0.19, x + 0.32, y + 0.215, 'rgba(20,20,20,0.75)')
    veil(x + 0.05, y + 0.07, x + 0.2, y + 0.13, 'rgba(244,240,228,0.9)')
  }
  cell(CELL.service)
  put(0.3, 0, 1.35, 2.2, '#8E9691', 0.6, 0.5)
  for (let y = 0.15; y < 2.1; y += 0.08) veil(0.38, y, 1.27, y + 0.03, 'rgba(30,34,32,0.4)')
  put(1.75, 0.35, 2.75, 1.9, '#B4B3AC', 0.6, 0.9)
  veil(2.24, 0.35, 2.26, 1.9, 'rgba(40,40,38,0.6)')
  veil(1.95, 1.45, 2.12, 1.62, 'rgba(210,170,50,0.9)')
  cell(CELL.gate)
  put(0.87, 0, 2.13, 2.43, '#E9E3D5', 0.9, 0.9, 0.7)
  put(0.95, 0, 2.05, 2.35, '#6E5238', 0.7, 0.45)
  for (const [a, b] of [[1.0, 1.47], [1.53, 2.0]]) for (const [c, d] of [[0.15, 0.95], [1.05, 1.6]]) put(a, c, b, d, '#7F6145', 0.7, 0.6), veil(a, d - 0.03, b, d, 'rgba(30,20,10,0.4)')
  glass(1.0, 1.72, 2.0, 2.3, 8)
  put(1.86, 1.0, 1.95, 1.05, '#C9B27A', 0.3, 0.95)

  // ---- the new houses and the towers
  std(CELL.tall, () => {
    // what is seen of the room: a curtain drawn aside, a lamp, the back of a sofa
    const [x0, y0, x1, y1] = HOLE[CELL.tall]
    for (let i = 0; i < 9; i++) veil(x0 + 0.06 + i * 0.085, y0 + 0.05, x0 + 0.06 + i * 0.085 + 0.066, y1 - 0.05, `rgba(${i % 2 ? '236,230,216' : '214,206,190'},0.66)`)
    for (let i = 0; i < 4; i++) veil(x1 - 0.4 + i * 0.085, y0 + 0.05, x1 - 0.4 + i * 0.085 + 0.066, y1 - 0.05, `rgba(${i % 2 ? '236,230,216' : '214,206,190'},0.6)`)
    veil(1.2, y0 + 0.05, 2.35, 0.62, 'rgba(150,128,104,0.5)')
    veil(2.0, 1.5, 2.24, 1.72, 'rgba(240,214,160,0.55)')
    put(1.52, y0, 1.58, y1, '#4C5052', 0.55, 0.5)
  }, 2, '#4C5052')
  cell(CELL.curtain)
  glass(0, 0, M, M, 21, 0)
  veil(0, 0, M, M, 'rgba(120,150,168,0.22)')
  frame(0, 0, M, M, 2, '#8D9498', 0.05)
  put(0, 0, M, 0.42, '#C7CACA', 0.5, 0.8, 0.5)
  cell(CELL.ribbon)
  put(0, 0, M, 1.0, '#FFFFFF', 0.95, 1, 1)
  glass(0, 1.0, M, 2.35, 27, 0.2)
  frame(0, 1.0, M, 2.35, 3, '#6D6A64', 0.05)
  put(0, 2.35, M, M, '#F4F0E8', 0.95, 1, 1)
  veil(0, 2.2, M, 2.35, 'rgba(10,12,14,0.45)')
  cell(CELL.band)
  glass(0.12, 0.95, M - 0.12, 2.45, 41, 0.3)
  frame(0.12, 0.95, M - 0.12, 2.45, 4, '#D9D7D1')
  blind(0.12, 2.05, M - 0.12, 2.45, '#D8D2C4')
  sill(0.12, 0.95, M - 0.12, 5)
  put(0, 0, 0.07, M, '#F2EEE5', 0.95, 1, 1)
  put(M - 0.07, 0, M, M, '#F2EEE5', 0.95, 1, 1)
  // ---- the outside half of an air conditioner
  cell(CELL.cooler)
  put(0, 0, M, M, '#E6E4DD', 0.6, 0.8)
  g.fillStyle = '#5B5D5B'
  g.beginPath()
  g.arc(1.2, 1.55, 0.98, 0, 7)
  g.fill()
  g.strokeStyle = '#D8D6CF'
  for (let r = 0.12; r < 1; r += 0.16) (g.lineWidth = 0.045), g.beginPath(), g.arc(1.2, 1.55, r, 0, 7), g.stroke()
  for (let i = 0; i < 9; i++) veil(2.4, 0.5 + i * 0.25, 2.9, 0.58 + i * 0.25, 'rgba(60,60,58,0.45)')
  veil(0, 0, M, 0.4, 'rgba(110,84,50,0.2)')

  // ---- shutters without a colour of their own
  cell(CELL.trissim)
  blind(0, 0, M, M, '#FFFFFF', 0.052, 'rgba(64,60,54,0.5)', 1)
  for (let i = 0; i < 14; i++) veil(roll(i + 3) * 3, 0, roll(i + 3) * 3 + 0.03 + roll(i) * 0.12, M, 'rgba(92,80,58,0.05)')
  // ---- stains: they fade out before the edges, so that nobody sees where the piece was laid on
  const streaks = (n: number, x0: number, x1: number, hue: string, most: number, seed: number) => {
    for (let i = 0; i < n; i++) {
      const [x, w, l] = [x0 + roll(seed + i) * (x1 - x0), 0.02 + roll(seed + i * 2.3) * 0.09, (0.25 + 0.75 * roll(seed + i * 3.7)) * 2.9]
      const s = g.createLinearGradient(0, M - 0.02, 0, M - l)
      s.addColorStop(0, `rgba(${hue},${most * (0.4 + 0.6 * roll(seed + i * 5.1))})`)
      s.addColorStop(1, `rgba(${hue},0)`)
      g.fillStyle = s
      g.beginPath()
      g.moveTo(x, M - 0.02), g.lineTo(x + w, M - 0.02), g.lineTo(x + w * 0.62, M - l), g.lineTo(x + w * 0.3, M - l)
      g.fill()
    }
  }
  for (const c of [CELL.drip, CELL.dripWide, CELL.damp]) cell(c), put(0, 0, M, M, '#FFFFFF', 0.95, 0.69, 1)
  cell(CELL.drip)
  streaks(12, 1.0, 1.9, '96,62,30', 0.3, 5)
  streaks(8, 1.2, 1.7, '60,52,40', 0.24, 9)
  cell(CELL.dripWide)
  streaks(44, 0.08, 2.9, '58,52,42', 0.32, 17)
  cell(CELL.damp)
  // paint that came off by the damp of the ground: the older coat and the cement are seen
  for (let i = 0; i < 46; i++) {
    // a few old wounds, each of many small ones that ran together, and a pale tide line over them
    const k = Math.floor(i / 9)
    const [cx, cy] = [0.5 + roll(k + 40) * 2.1, 0.25 + roll(k * 3 + 41) * 0.75]
    const [x, y, w] = [cx + (roll(i + 7) - 0.5) * 0.46, cy + (roll(i * 2 + 9) - 0.5) * 0.3, 0.025 + roll(i + 90) * 0.075]
    g.fillStyle = i % 2 ? 'rgba(168,158,142,0.34)' : 'rgba(142,134,118,0.3)'
    g.beginPath()
    for (let a = 0; a < 14; a++) { const q = w * (0.5 + 0.5 * roll(i * 14 + a)); g[a ? 'lineTo' : 'moveTo'](x + Math.cos(a * 0.449) * q * 1.3, y + Math.sin(a * 0.449) * q) }
    g.fill()
  }
  // ---- what hangs on a wall of the ground floor
  cell(CELL.cupboard)
  put(0, 0, M, M, '#C6C9C1', 0.55, 0.6)
  for (const x of [0.06, M / 2 + 0.03]) {
    put(x, 0.1, x + M / 2 - 0.09, M - 0.1, '#CDD0C8', 0.5, 0.8)
    for (let i = 0; i < 6; i++) veil(x + 0.3, M - 0.8 + i * 0.09, x + M / 2 - 0.4, M - 0.765 + i * 0.09, 'rgba(30,32,30,0.75)')
  }
  veil(M / 2 + 0.1, M / 2 - 0.2, M / 2 + 0.18, M / 2 + 0.2, '#5B605D')
  cell(CELL.meters)
  put(0, 0, M, M, '#FFFFFF', 0.95, 0.5, 1)
  for (let i = 0; i < 5; i++) {
    const x = 0.35 + i * 0.55
    put(x, 0.1, x + 0.07, 2.9, '#8F9694', 0.5, 0.9)
    put(x - 0.1, 0.9 + (i % 2) * 0.35, x + 0.17, 1.2 + (i % 2) * 0.35, ['#3F6E9A', '#B58A3C'][i % 2], 0.5, 1)
    put(x - 0.06, 0.62, x + 0.13, 0.68, '#A3342C', 0.5, 1)
  }
  put(0.2, 0.35, 2.9, 0.44, '#8F9694', 0.5, 0.9)

  const tex = (c: HTMLCanvasElement, colour = false) => {
    const t = new THREE.CanvasTexture(c)
    if (colour) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  return { map: tex(col.c, true), data: tex(deep.c), lamps: tex(lamp.c, true) }
}

/** the walls' own finishes */
export const FINISH = { render: 0, pebble: 1, stone: 2, tiles: 3, roof: 4, tin: 5, deck: 6, floor: 7, bare: 8, brick: 9 } as const

/** plaster thrown on by hand, as half of the city has it: which way every grain looks (red, green) and how high it is (blue). It repeats. */
function thrown() {
  const n = 512
  const high = new Float32Array(n * n)
  for (let i = 0; i < 3400; i++) {
    const [cx, cy, rad, top, flat] = [roll(i) * n, roll(i * 1.9 + 3) * n, 4 + Math.pow(roll(i * 2.7 + 1), 2.2) * 11, 0.35 + roll(i * 3.3) * 0.65, 0.7 + roll(i * 4.7) * 0.6]
    for (let y = Math.floor(cy - rad); y <= cy + rad; y++) for (let x = Math.floor(cx - rad); x <= cx + rad; x++) {
      const d = ((x - cx) ** 2 * flat + (y - cy) ** 2 / flat) / (rad * rad)
      if (d >= 1) continue
      const at = ((y + n) % n) * n + ((x + n) % n)
      high[at] = Math.max(high[at], top * Math.sqrt(1 - d) * Math.min(1, rad / 9))
    }
  }
  const d = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const h = (a: number, b: number) => high[((b + n) % n) * n + ((a + n) % n)]
    const i = (y * n + x) * 4
    d[i] = 128 + Math.max(-127, Math.min(127, (h(x - 1, y) - h(x + 1, y)) * 210))
    d[i + 1] = 128 + Math.max(-127, Math.min(127, (h(x, y - 1) - h(x, y + 1)) * 210))
    d[i + 2] = h(x, y) * 255
    d[i + 3] = 255
  }
  const t = new THREE.DataTexture(d, n, n)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  t.needsUpdate = true
  return t
}

/** the light that reaches a wall that stands among others; wants vOut, vAt, sunAt and night */
const AMONG = `#include <lights_fragment_end>
{
  vec3 n = normalize(vOut);
  float upright = 1.0 - abs(n.y);
  float open = mix(0.72, 1.12, smoothstep(-1.0, 15.0, vAt.y));
  float faces = dot(n.xz, normalize(sunAt.xz + 1e-4));
  vec3 sky = mix(vec3(1.04, 0.99, 0.92), vec3(0.98, 1.0, 1.04), 0.5 + 0.5 * faces) * (0.94 + 0.2 * faces) * open;
  sky += vec3(0.34, 0.27, 0.18) * exp(-max(vAt.y, 0.0) * 0.28) * smoothstep(0.0, 0.7, vAt.y) * (1.0 - night);
  vec3 ceiling = vec3(0.72, 0.66, 0.58);
  reflectedLight.indirectDiffuse *= n.y < -0.5 ? ceiling : mix(vec3(1.0), sky, upright);
}`

export function wallSkin(small: boolean, /** the lamp over the door the walk begins at */ porch: THREE.Vector3 | null = null) {
  const flat1 = document.createElement('canvas')
  flat1.width = flat1.height = 1
  const g1 = flat1.getContext('2d', FLAT)!
  g1.fillStyle = 'rgb(128,128,255)'
  g1.fillRect(0, 0, 1, 1)
  // level until the scan is here
  const grain: THREE.Texture = new THREE.Texture<HTMLCanvasElement | HTMLImageElement>(flat1)
  grain.needsUpdate = true
  const img = new Image()
  img.onload = () => (grain.dispose(), (grain.image = img), (grain.needsUpdate = true))
  img.src = `${import.meta.env.BASE_URL}materials/pbr/white_plaster_rough_01-nor.webp`
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping
  grain.anisotropy = 4
  const { map, data, lamps } = sheets(small)
  const m = rising(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, vertexColors: true, envMapIntensity: 0.55, roughness: 1, map, roughnessMap: data, bumpMap: data, bumpScale: 3, emissiveMap: lamps, emissive: new THREE.Color('#ffffff') }))
  const spray = thrown()
  const [before, key] = [m.onBeforeCompile, m.customProgramCacheKey()]
  m.onBeforeCompile = (s, three) => {
    before.call(m, s, three)
    Object.assign(s.uniforms, { mist: { value: noise() }, spray: { value: spray }, grain: { value: grain }, sunAt: { value: SUN }, porch: { value: porch ?? new THREE.Vector3(0, -999, 0) } })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 skin;\nvarying vec3 vSkin, vAt, vOut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin = skin; vAt = position; vOut = normal;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vSkin, vAt, vOut;
uniform sampler2D mist, spray, grain;
uniform vec3 porch, sunAt;
float cloud(vec2 p) { return texture2D(mist, p / 128.0).r; }
float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`)
      .replace('#include <color_fragment>', `
{
  float own = texture2D(roughnessMap, vMapUv).b;
  vec3 tone = vColor.rgb;
  float flatness = length(vOut.xz);
  vec2 side = flatness > 0.05 ? vec2(-vOut.z, vOut.x) / flatness : vec2(1.0, 0.0);
  vec2 q = flatness > 0.25 ? vec2(dot(vAt.xz, side), vAt.y / max(flatness, 0.3)) : vAt.xz;
  float kind = floor(vSkin.x * 16.0 + 0.5);
  float age = vSkin.y;
  float blur = max(fwidth(q.x), fwidth(q.y));
  vec2 gx = dFdx(q), gy = dFdy(q);
  float mottle = cloud(q * 0.55) * 0.6 + cloud(q * 1.9 + 9.0) * 0.4;
  if (kind == 1.0) {
    // pebbles thrown on wet plaster
    float close = 1.0 - blur * 60.0;
    tone *= 0.9;
    if (close > 0.0) tone *= mix(1.0, (0.58 + 0.62 * textureGrad(spray, q / 0.85, gx / 0.85, gy / 0.85).b) / 0.9, close) * (1.0 + 0.12 * close * (cloud(q * 9.0) - 0.5));
  } else if (kind == 2.0 || kind == 3.0 || kind == 9.0) {
    vec2 size = kind == 2.0 ? vec2(0.56, 0.28) : kind == 3.0 ? vec2(0.6, 0.6) : vec2(0.24, 0.075);
    vec2 b = q / size;
    float row = floor(b.y);
    if (kind != 3.0) b.x += 0.5 * mod(row, 2.0) + (kind == 2.0 ? 0.31 * chance(vec2(row, 3.0)) : 0.0);
    vec2 f = fract(b);
    float who = chance(floor(b));
    float seen = clamp(1.0 - blur / size.y * 2.2, 0.0, 1.0);
    float joint = (1.0 - smoothstep(0.0, 0.012, min(f.x, 1.0 - f.x) * size.x)) + (1.0 - smoothstep(0.0, 0.012, min(f.y, 1.0 - f.y) * size.y));
    tone *= 1.0 + ((kind == 3.0 ? 0.07 : 0.2) * (who - 0.5) + (kind == 2.0 ? 0.08 : 0.03) * (cloud(q * 14.0) - 0.5)) * mix(0.35, 1.0, seen);
    if (kind == 2.0 && blur < 0.0066) {
      // sawn limestone: pits, and a grain that lies the way the stone lay in the ground
      float pit = smoothstep(0.62, 0.95, textureGrad(spray, q / 0.31 + who, gx / 0.31, gy / 0.31).b) * clamp(1.0 - blur * 150.0, 0.0, 1.0);
      tone *= (1.0 - 0.2 * pit) * (1.0 + clamp(1.0 - blur * 150.0, 0.0, 1.0) * (0.12 * (textureGrad(mist, (q * vec2(11.0, 46.0) + who * 60.0) / 128.0, gx * 0.36, gy * 0.36).r - 0.5) + 0.07 * (textureGrad(mist, q * 0.94, gx * 0.94, gy * 0.94).r - 0.5)));
    }
    tone *= 1.0 - (kind == 2.0 ? 0.24 : 0.38) * min(1.0, joint) * seen;
  } else if (kind == 4.0) {
    // red tiles, row over row
    vec2 b = q / vec2(0.22, 0.34);
    float seen = clamp(1.0 - blur * 7.0, 0.0, 1.0);
    tone *= mix(0.86, (0.72 + 0.34 * sin(fract(b.x) * 3.1416)) * (0.62 + 0.38 * smoothstep(0.0, 0.28, fract(b.y))), seen);
    tone *= 0.78 + 0.44 * mix(0.5, chance(floor(b)), mix(0.4, 1.0, seen));
    tone = mix(tone, vec3(0.16, 0.14, 0.1), 0.35 * smoothstep(0.5, 0.8, mottle));
  } else if (kind == 5.0) {
    float seen = clamp(1.0 - blur * 9.0, 0.0, 1.0);
    tone *= mix(0.84, 0.66 + 0.36 * abs(sin(q.x * 20.0)), seen);
    tone = mix(tone, vec3(0.32, 0.17, 0.09), 0.5 * smoothstep(0.52, 0.72, mottle) * age);
  } else if (kind == 6.0) {
    // a roof under white wash, in sheets, with what the wind brings
    vec2 b = q / vec2(1.0, 6.0);
    float close6 = clamp(1.0 - blur * 5.0, 0.0, 1.0);
    float seam = smoothstep(0.035, 0.0, min(fract(b.x), 1.0 - fract(b.x))) + smoothstep(0.008, 0.0, min(fract(b.y + 0.37 * mod(floor(b.x), 2.0)), 1.0 - fract(b.y + 0.37 * mod(floor(b.x), 2.0))));
    tone *= (0.72 + 0.42 * mottle) * (1.0 - 0.3 * min(1.0, seam) * close6) * (0.9 + 0.15 * chance(floor(b)));
    // where the wash has worn off the tar is seen; where water stood, a brown ring and grey dust in it
    float worn = smoothstep(0.56, 0.7, cloud(q * 0.42 + 50.0) * 0.65 + cloud(q * 2.6) * 0.35);
    tone = mix(tone, vec3(0.2, 0.195, 0.185), worn * (0.2 + 0.5 * age));
    float pool = cloud(q * 0.3 + 90.0) + 0.08 * (cloud(q * 3.0) - 0.5);
    tone *= mix(vec3(1.0), vec3(0.74, 0.7, 0.62), smoothstep(0.56, 0.6, pool) * (0.4 + 0.4 * age));
    tone *= 1.0 - 0.3 * age * smoothstep(0.022, 0.0, abs(pool - 0.575));
  } else if (kind == 7.0) {
    vec2 f = fract(q / 0.3);
    float joint = smoothstep(0.03, 0.0, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y))) * clamp(1.0 - blur * 9.0, 0.0, 1.0);
    tone *= (0.94 + 0.1 * chance(floor(q / 0.3)) + 0.1 * (cloud(q * 40.0) - 0.5)) * (1.0 - 0.2 * joint);
  }
  if (kind != 8.0 && flatness > 0.25) {
    float old = age * (kind == 0.0 || kind == 1.0 ? 1.0 : 0.55);
    // the years: sun and damp in clouds, soot that runs down, repairs that were never painted over, the splash of the street
    tone *= 1.0 + old * 0.42 * (mottle - 0.58);
    // the grey of the traffic, in broad weather marks: more of it on one part of the wall than on another
    tone = mix(tone, mix(vec3(dot(tone, vec3(0.333))), tone, 0.6) * vec3(0.78, 0.75, 0.7), old * 0.6 * smoothstep(0.42, 0.72, cloud(vec2(q.x * 0.23 + 7.0, q.y * 0.11)) * 0.65 + cloud(q * 0.8 + 3.0) * 0.35));
    float run = smoothstep(0.5, 0.86, cloud(vec2(q.x * 4.2, q.y * 0.16)) * 0.7 + cloud(vec2(q.x * 13.0, q.y * 0.3)) * 0.3);
    // it runs from the top of the wall, here and there, and fades on its way down
    float where = smoothstep(0.42, 0.66, cloud(vec2(q.x * 0.5, q.y * 0.2 + 31.0)));
    tone = mix(tone, tone * vec3(0.68, 0.65, 0.59), run * where * old * 0.95);
    if (kind == 0.0) {
      // a mended place: somewhere in its cell, its edges as the trowel left them
      vec2 patch1 = q / vec2(2.3, 1.7);
      vec2 cell = floor(patch1);
      float mend = step(1.0 - 0.15 * old, chance(cell + 5.0));
      if (mend > 0.0) {
        vec2 f = abs(fract(patch1) - 0.5 + 0.12 * (vec2(chance(cell + 2.0), chance(cell + 7.0)) - 0.5)) - vec2(0.16 + 0.16 * chance(cell), 0.14 + 0.2 * chance(cell + 9.0));
        float edge = max(f.x, f.y) + 0.07 * (mottle - 0.5);
        tone = mix(tone, mix(tone * 0.82, vec3(dot(tone, vec3(0.333))) * 1.08, chance(cell + 3.0)), 0.55 * smoothstep(0.012, -0.012, edge));
      }
      tone *= 0.97 + 0.06 * cloud(q * 26.0);
      // hair cracks, where the wall has worked
      if (blur < 0.011 && old > 0.2) {
      float hair = abs(textureGrad(mist, (q * 1.3 + 40.0) / 128.0, gx / 98.0, gy / 98.0).r * 0.6 + textureGrad(mist, q * 5.0 / 128.0, gx / 25.0, gy / 25.0).r * 0.4 - 0.5);
      tone *= 1.0 - 0.3 * old * smoothstep(0.007, 0.002, hair) * smoothstep(0.58, 0.72, textureGrad(mist, (q * 0.45 + 17.0) / 128.0, gx / 280.0, gy / 280.0).r) * clamp(1.0 - blur * 90.0, 0.0, 1.0);
      }
    }
    float low = (1.0 - smoothstep(0.0, 0.9, vAt.y + 0.5 * mottle)) * (0.12 + 0.28 * old);
    tone = mix(tone, tone * vec3(0.6, 0.55, 0.47), low);
  }
  diffuseColor.rgb *= mix(vec3(1.0), tone, own);
  vec4 made = texture2D(roughnessMap, vMapUv);
  if (made.g < 0.2 && made.b < 0.1) {
    // glass: the sky and the houses across the street lie on it, the more the flatter one looks
    vec3 n = normalize(vOut);
    vec3 v = normalize(cameraPosition - vAt);
    vec3 b = reflect(-v, n);
    float k = 0.1 + 0.75 * pow(1.0 - min(1.0, abs(dot(n, v))), 2.2);
    float roof = 0.2 + 0.16 * step(0.5, fract(atan(b.x, b.z) * 2.9 + q.x * 0.07)) + 0.07 * step(0.4, fract(atan(b.x, b.z) * 7.3));
    vec3 town = vec3(0.5, 0.45, 0.38) * (0.75 + 0.35 * step(0.35, fract(b.y * 14.0)));
    vec3 sky = mix(vec3(0.82, 0.87, 0.88), vec3(0.3, 0.5, 0.74), clamp(b.y * 1.3, 0.0, 1.0)) + 0.1 * cloud(b.xz * 9.0 + 30.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(town, sky, smoothstep(roof - 0.015, roof + 0.015, b.y)), k * (0.35 + 0.65 * vColor.a));
  }
  // light does not reach into the corners, whoever painted them
  diffuseColor.rgb *= vColor.a;
  diffuseColor.a = 1.0;
}`)
      // the relief of the wall itself, as fine as it is in the hand
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  float own1 = texture2D(roughnessMap, vMapUv).b;
  float level = length(vOut.xz);
  vec2 run = level > 0.05 ? vec2(-vOut.z, vOut.x) / level : vec2(1.0, 0.0);
  vec2 q = level > 0.25 ? vec2(dot(vAt.xz, run), vAt.y) : vAt.xz;
  float blur = max(fwidth(q.x), fwidth(q.y));
  float kind = floor(vSkin.x * 16.0 + 0.5);
  vec2 gx = dFdx(q), gy = dFdy(q);
  float seen = clamp(1.0 - blur * (kind == 1.0 ? 70.0 : 110.0), 0.0, 1.0) * step(0.5, own1);
  if (seen > 0.0 && level > 0.6 && kind < 4.0) {
    vec2 rough1 = kind == 3.0 || kind == 0.0 ? vec2(0.0) : textureGrad(spray, q / 0.85, gx / 0.85, gy / 0.85).rg - 0.5;
    vec2 lean = kind == 1.0 ? rough1 * 1.7 : (textureGrad(grain, q / 1.15, gx / 1.15, gy / 1.15).rg - 0.5) * (kind == 0.0 ? 1.6 : 1.1);
    if (kind == 2.0) {
      // every stone is cut round at its joints
      vec2 size = vec2(0.56, 0.28);
      vec2 b = q / size;
      float row = floor(b.y);
      b.x += 0.5 * mod(row, 2.0) + 0.31 * chance(vec2(row, 3.0));
      vec2 f = (fract(b) - 0.5) * size;
      lean += sign(f) * smoothstep(0.022, 0.004, size * 0.5 - abs(f)) * 0.75 + rough1 * 0.35;
    }
    normal = normalize(normal + mat3(viewMatrix) * vec3(run.x * lean.x, lean.y, run.y * lean.x) * seen * faceDirection);
  }
}`)
      // the light of the sky and of the street: less of it between the houses, warm from the ground that lies in the sun, none under a slab
      .replace('#include <lights_fragment_end>', AMONG)
      // each window by its own chance: not everybody is at home
      .replace('#include <emissivemap_fragment>', `{
  float who = vSkin.z;
  totalEmissiveRadiance *= texture2D(emissiveMap, vEmissiveMapUv).rgb * step(who, 0.55 * night) * step(0.004, who) * (0.7 + 1.1 * fract(who * 57.0));
  vec3 to = porch - vAt;
  float off = length(to);
  if (night > 0.0 && off < 9.0) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.76, 0.47) * night * 1.5 * (0.25 + 0.75 * max(0.0, dot(normalize(vOut), to / off))) / (1.0 + 0.8 * off * off);
}`)
  }
  m.customProgramCacheKey = () => `walls ${key}`
  return m
}

/** what is seen through: railings, perforated blocks, laundry, climbing plants, grilles, aerials */
export const LACE = { bars: 0, rods: 1, curls: 2, rounds: 3, crosses: 4, wash: 5, wash2: 6, ivy: 7, bougain: 8, pots: 9, grille: 10, aerial: 11, net: 12, slats: 13, reeds: 14, stripes: 15, seats: 16, rack: 17, dish: 18, bikeL: 19, tall: 20, cactus: 21, bags: 22, blindC: 23 } as const
const DEEP = 6
export const lacePart = (c: number, u = 1, v = 1): [number, number, number, number] => {
  const e = 0.004
  const [x, y] = [c % 4, Math.floor(c / 4)]
  return [x / 4 + e, 1 - (y + 1) / DEEP + e, (x + Math.min(1, u)) / 4 - e, 1 - (y + 1 - Math.min(1, v)) / DEEP - e]
}
export function laceSkin() {
  const n = 256
  const c = document.createElement('canvas')
  const fine = matchMedia('(max-width: 760px)').matches ? 1 : 1.75
  c.width = n * 4 * fine
  c.height = n * DEEP * fine
  const g = c.getContext('2d', FLAT)!
  g.scale(fine, fine)
  const cell = (i: number, draw: () => void) => {
    g.save()
    g.beginPath()
    g.rect((i % 4) * n, Math.floor(i / 4) * n, n, n)
    g.clip()
    g.translate((i % 4) * n, Math.floor(i / 4) * n)
    draw()
    g.restore()
  }
  const box = (x: number, y: number, w: number, h: number, f = '#fff') => ((g.fillStyle = f), g.fillRect(x, y, w, h))
  cell(LACE.bars, () => {
    box(0, 0, n, 14)
    box(0, n - 26, n, 9)
    for (let i = 0; i < 8; i++) box(12 + i * 32, 0, 7, n)
  })
  cell(LACE.rods, () => {
    for (let i = 0; i < 6; i++) box(0, i * 42 + 2, n, i ? 7 : 14)
    for (const x of [0, 122, 246]) box(x, 0, 10, n)
  })
  cell(LACE.curls, () => {
    box(0, 0, n, 14)
    box(0, n - 20, n, 9)
    g.strokeStyle = '#fff'
    g.lineWidth = 7
    for (let i = 0; i < 4; i++) {
      box(i * 64 + 1, 0, 7, n)
      g.beginPath()
      g.ellipse(i * 64 + 36, 74, 22, 44, 0, 0, 7)
      g.ellipse(i * 64 + 36, 174, 22, 44, 0, 0, 7)
      g.stroke()
    }
  })
  const pierced = (hole: (x: number, y: number) => void) => {
    box(0, 0, n, n)
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      box(i * 64, j * 64, 64, 2, '#c9c9c9')
      box(i * 64, j * 64, 2, 64, '#c9c9c9')
      g.globalCompositeOperation = 'destination-out'
      hole(i * 64, j * 64)
      g.globalCompositeOperation = 'source-over'
    }
  }
  cell(LACE.rounds, () => pierced((x, y) => (g.beginPath(), g.arc(x + 32, y + 32, 23, 0, 7), g.fill())))
  cell(LACE.crosses, () => pierced((x, y) => [[8, 8], [35, 8], [8, 35], [35, 35]].forEach(([a, b]) => g.fillRect(x + a, y + b, 21, 21))))
  const wash = (s: number) => () => {
    box(0, 6, n, 4, '#dcdcdc')
    box(0, 18, n, 3, '#cfcfcf')
    const cloth = ['#F4F1EA', '#8FB0C8', '#D98B7E', '#EFD98C', '#5E7391', '#E9E6DF', '#A9C2A0', '#C7A7C0', '#3E4650']
    for (let x = 6, i = 0; x < n - 26; i++) {
      const [w, h] = [22 + roll(i + s) * 46, 70 + roll(i * 3 + s) * 130]
      const f = cloth[Math.floor(roll(i * 7 + s) * cloth.length)]
      if (roll(i + s * 3) > 0.62 && w > 36) {
        // a shirt, hung by its hem
        box(x, 8, w, h * 0.62, f)
        box(x - 5, 8 + h * 0.36, w + 10, h * 0.2, f)
      } else box(x, 8, w, h, f)
      for (let k = 0; k < 3; k++) box(x + w * (0.2 + k * 0.28), 10, 3, h * 0.55, 'rgba(40,40,50,0.12)')
      x += w + 4 + roll(i + s * 5) * 12
    }
  }
  cell(LACE.wash, wash(1))
  cell(LACE.wash2, wash(12))
  const leaves = (flowers: string[] | null, count: number, within: (x: number, y: number) => boolean) => () => {
    for (let i = 0; i < count; i++) {
      const [x, y] = [roll(i * 1.3 + 2) * n, roll(i * 2.1 + 5) * n]
      if (!within(x, y)) continue
      // those that lie on top were drawn last, and have the light
      const up = i / count
      // they come in bunches
      const f = flowers && up > 0.25 && roll(i + 0.4) > 0.3 + 0.6 * (y / n) + 0.6 * (roll(Math.floor(x / 23) * 7 + Math.floor(y / 21) * 3 + 60) - 0.35)
      const l = 0.55 + 0.45 * up + (roll(i + 0.7) - 0.5) * 0.22
      const c = new THREE.Color(f ? flowers[Math.floor(roll(i + 3.3) * flowers.length)] : ['#3F6B2E', '#4F7D38', '#5F8C42', '#35592B', '#6E9447'][Math.floor(roll(i + 3) * 5)]).multiplyScalar(l)
      const [long, wide, a] = [f ? 5 + roll(i + 9) * 3 : 7 + roll(i + 9) * 6, f ? 3.4 : 2.6 + roll(i + 8) * 1.8, roll(i + 6) * 6.283]
      const [dx, dy] = [Math.cos(a), Math.sin(a)]
      g.fillStyle = `#${c.getHexString()}`
      g.beginPath()
      g.moveTo(x - dx * long, y - dy * long)
      g.quadraticCurveTo(x - dy * wide * 1.6, y + dx * wide * 1.6, x + dx * long, y + dy * long)
      g.quadraticCurveTo(x + dy * wide * 1.6, y - dx * wide * 1.6, x - dx * long, y - dy * long)
      g.fill()
    }
  }
  cell(LACE.ivy, leaves(null, 3000, (x, y) => y > 12 + 44 * roll(Math.floor(x / 15)) + 26 * roll(Math.floor(x / 44) + 5) && Math.abs(x - 128) < 108 + 13 * roll(Math.floor(y / 12))))
  // a bougainvillea: long shoots out of one old foot, each going its own way and hanging over at its end, the flowers mostly out there
  const shoots = Array.from({ length: 15 }, (_, i) => {
    const [side, high] = [(i / 14 - 0.5) * 2 + (roll(i + 21) - 0.5) * 0.3, 0.42 + 0.58 * roll(i * 1.7 + 4)]
    return Array.from({ length: 13 }, (_, k): [number, number, number] => {
      const t = k / 12
      return [128 + side * 92 * Math.pow(t, 0.8) + Math.sin(t * 5 + i) * 7, Math.max(26 + 14 * roll(i + 71), 252 - 232 * high * t + (60 + 60 * roll(i + 33)) * Math.abs(side) * t * t * t), 4 + 14 * Math.sin(Math.min(1, t * 1.25) * 2.7) * (0.6 + 0.6 * roll(i * 3 + k))]
    })
  })
  cell(LACE.bougain, () => {
    g.strokeStyle = '#5D4A38'
    g.lineCap = 'round'
    for (const s of shoots) for (let k = 1; k < 13; k++) (g.lineWidth = 6 - k * 0.38), g.beginPath(), g.moveTo(s[k - 1][0], s[k - 1][1]), g.lineTo(s[k][0], s[k][1]), g.stroke()
    leaves(['#B93A78', '#C94A8C', '#A92F6C', '#D268A2'], 6500, (x, y) => shoots.some((s) => s.some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 < r * r)))()
  })
  cell(LACE.pots, () => {
    for (let i = 0; i < 4; i++) {
      const [x, h] = [i * 62 + 10, 60 + roll(i + 4) * 90]
      for (let j = 0; j < 60; j++) {
        g.fillStyle = roll(j + i * 5) > 0.86 && i % 2 ? ['#D9605A', '#E8B23E'][i >> 1] : `hsl(${88 + roll(j) * 30},36%,${24 + roll(j + 3) * 22}%)`
        g.beginPath()
        g.ellipse(x + 22 + (roll(j + i) - 0.5) * 62, n - 60 - roll(j * 2 + i) * h, 12, 6, roll(j) * 6, 0, 7)
        g.fill()
      }
      box(x, n - 58, 46, 58, ['#B0623C', '#E6E0D2', '#A65A38', '#7C8B8C'][i])
      box(x - 3, n - 62, 52, 10, ['#BD6E47', '#F0EBDF', '#B2663F', '#8A999A'][i])
    }
  })
  cell(LACE.grille, () => {
    g.strokeStyle = '#fff'
    g.lineWidth = 6
    g.strokeRect(3, 3, n - 6, n - 6)
    for (let i = 1; i < 8; i++) box(i * 32 - 3, 0, 5, n)
    for (const y of [64, 128, 192]) box(0, y - 3, n, 6)
  })
  cell(LACE.aerial, () => {
    box(124, 30, 7, n - 30)
    box(30, 60, 196, 5)
    for (let i = 0; i < 9; i++) box(36 + i * 22, 60 - (46 - i * 3), 4, (46 - i * 3) * 2)
    box(60, 128, 130, 4)
    for (let i = 0; i < 6; i++) box(66 + i * 22, 110, 4, 40)
  })
  cell(LACE.net, () => {
    for (let i = 0; i < 128; i++) (box(i * 2, 0, i % 2 ? 0 : 2, n, '#fff'), box(0, i * 2, n, i % 2 ? 0 : 2, '#eee'))
    for (let i = 0; i < 5; i++) box(0, i * 60, n, 5, '#fff')
  })
  cell(LACE.slats, () => {
    for (let i = 0; i < 11; i++) box(0, i * 23.5, n, 13)
  })
  cell(LACE.reeds, () => {
    for (let i = 0; i < 64; i++) box(i * 4, 4 + roll(i) * 8, 3.4, n, `hsl(36,${16 + roll(i) * 10}%,${50 + roll(i + 4) * 20}%)`)
    for (const y of [40, 128, 216]) box(0, y, n, 3, '#6b5638')
  })
  cell(LACE.stripes, () => {
    for (let i = 0; i < 8; i++) box(i * 32, 0, 32, n - (i % 2) * 14, i % 2 ? '#F4EFE3' : '#C9C0AE')
  })
  const line = (w: number, f: string, ...p: number[]) => {
    g.strokeStyle = f
    g.lineWidth = w
    g.lineCap = g.lineJoin = 'round'
    g.beginPath()
    for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1])
    g.stroke()
  }
  const green = (x: number, y: number, a: number, long: number, wide: number, f: string) => {
    g.save()
    g.translate(x, y)
    g.rotate(a)
    g.fillStyle = f
    g.beginPath()
    g.moveTo(0, 0), g.quadraticCurveTo(long * 0.4, -wide, long, 0), g.quadraticCurveTo(long * 0.4, wide, 0, 0)
    g.fill()
    g.restore()
  }
  cell(LACE.seats, () => {
    // two plastic chairs and a little table: a metre and a half
    for (const [x, k, f] of [[14, 1, '#F1EFE8'], [242, -1, '#E9E6DC']] as const) {
      line(13, f, x + k * 6, 92, x + k * 14, 178, x + k * 72, 178)
      for (let i = 0; i < 4; i++) line(5, '#CFCBC0', x + k * (10 + i * 2), 104 + i * 18, x + k * 24, 104 + i * 18)
      line(9, f, x + k * 16, 176, x + k * 4, 252)
      line(9, f, x + k * 66, 178, x + k * 78, 252)
      line(8, f, x + k * 14, 142, x + k * 62, 142, x + k * 66, 178)
    }
    line(10, '#8A6A48', 96, 152, 162, 152)
    line(7, '#6F5338', 104, 154, 98, 252)
    line(7, '#6F5338', 154, 154, 160, 252)
    box(118, 126, 14, 24, '#C9573F')
    box(136, 132, 10, 18, '#EDEAE0')
  })
  cell(LACE.rack, () => {
    line(5, '#C9CCCA', 20, 60, 236, 60)
    line(5, '#C9CCCA', 20, 90, 236, 90)
    line(6, '#B4B8B6', 40, 252, 212, 66)
    line(6, '#B4B8B6', 212, 252, 40, 66)
    const cloth = ['#F4F1EA', '#7FA3C0', '#D98B7E', '#4F6079', '#E8D9A8', '#A9C2A0', '#F0EDE6', '#8E6A86']
    for (let i = 0; i < 8; i++) box(24 + i * 26, i % 2 ? 60 : 90, 23, 62 + roll(i + 4) * 66, cloth[i]), box(24 + i * 26 + 10, i % 2 ? 62 : 92, 3, 50, 'rgba(30,30,40,0.13)')
  })
  cell(LACE.dish, () => {
    line(9, '#8D9190', 128, 252, 128, 150, 104, 122)
    g.fillStyle = '#D9D9D4'
    g.beginPath()
    g.ellipse(120, 100, 82, 92, 0.25, 0, 7)
    g.fill()
    g.fillStyle = '#C2C3BE'
    g.beginPath()
    g.ellipse(128, 104, 66, 76, 0.25, 0, 7)
    g.fill()
    line(6, '#7E8281', 128, 178, 226, 122)
    box(212, 106, 26, 26, '#5E6261')
  })
  cell(LACE.bikeL, () => {
    // a bicycle from its side, 1.75 m long
    for (const x of [56, 200]) {
      g.strokeStyle = '#1F2022'
      g.lineWidth = 8
      g.beginPath()
      g.arc(x, 200, 48, 0, 7)
      g.stroke()
      g.strokeStyle = '#A9ADAE'
      g.lineWidth = 2.5
      g.beginPath()
      for (let i = 0; i < 9; i++) g.moveTo(x - Math.cos(i * 0.35) * 46, 200 - Math.sin(i * 0.35) * 46), g.lineTo(x + Math.cos(i * 0.35) * 46, 200 + Math.sin(i * 0.35) * 46)
      g.stroke()
    }
    line(8, '#fff', 56, 200, 116, 204, 176, 118, 92, 122, 116, 204)
    line(7, '#fff', 56, 200, 92, 122)
    line(8, '#fff', 200, 200, 172, 96)
    line(6, '#2B2D2E', 172, 96, 186, 84, 164, 82)
    line(6, '#2B2D2E', 92, 122, 86, 98)
    line(11, '#2B2D2E', 72, 96, 104, 96)
    line(6, '#8D9190', 116, 204, 128, 230)
    box(186, 92, 46, 30, '#4A4038')
  })
  cell(LACE.tall, () => {
    // a rubber plant in a pot, as tall as a child
    line(5, '#6B5638', 128, 210, 124, 120, 132, 30)
    for (let i = 0; i < 30; i++) green(128, 24 + i * 5.6, (i % 2 ? 0 : Math.PI) + (roll(i) - 0.62) * 1.5, 62 + roll(i + 3) * 40, 15, `hsl(${100 + roll(i) * 22},${34 + roll(i + 1) * 14}%,${19 + roll(i + 5) * 18}%)`)
    g.fillStyle = '#B0623C'
    g.beginPath()
    g.moveTo(86, 196), g.lineTo(170, 196), g.lineTo(158, 256), g.lineTo(98, 256)
    g.fill()
    box(82, 190, 92, 14, '#BD6E47')
  })
  cell(LACE.cactus, () => {
    for (let i = 0; i < 46; i++) green(128, 196, -Math.PI * (0.08 + 0.84 * roll(i * 1.7 + 2)), 90 + roll(i) * 90, 10, `hsl(${88 + roll(i) * 30},${26 + roll(i + 2) * 14}%,${24 + roll(i + 7) * 20}%)`)
    box(84, 194, 88, 62, '#E4DDCE')
    box(80, 188, 96, 14, '#EFE9DC')
  })
  cell(LACE.bags, () => {
    // what is kept on a balcony: a cupboard of plastic, a broom, a crate, a bucket
    box(20, 70, 96, 186, '#D8D6CE')
    box(66, 74, 3, 178, '#A9A79F')
    box(58, 150, 5, 22, '#7E7C76')
    line(6, '#C79A5C', 140, 40, 150, 220)
    box(136, 216, 32, 36, '#C0483A')
    box(176, 196, 66, 58, '#3E6C8E')
    for (let i = 0; i < 4; i++) box(180, 204 + i * 12, 58, 4, '#2F5570')
    g.fillStyle = '#6F9A56'
    g.beginPath()
    g.arc(206, 178, 26, 0, 7)
    g.fill()
  })
  cell(LACE.blindC, () => {
    // a cloth let down before a balcony, with its hem
    for (let i = 0; i < 32; i++) box(i * 8, 0, 8, 246 - Math.sin(i * 0.8) * 3, i % 2 ? '#f4f4f4' : '#dedede')
    box(0, 236, n, 7, '#b9b9b9')
  })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  const m = rising(new THREE.MeshLambertMaterial({ map: t, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.4 }))
  const [before, key] = [m.onBeforeCompile, m.customProgramCacheKey()]
  m.onBeforeCompile = (s, three) => {
    before.call(m, s, three)
    // thin bars do not vanish in the distance
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 a = dFdx(vMapUv) * 1024.0, b = dFdy(vMapUv) * 1024.0; diffuseColor.a *= 1.0 + 0.24 * max(0.0, 0.5 * log2(max(dot(a, a), dot(b, b)))); }`)
  }
  m.customProgramCacheKey = () => `lace ${key}`
  const depth = rising(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, map: t, alphaTest: 0.4 }))
  return { skin: m, depth }
}

type P3 = [number, number, number]
export type Style = { cell?: number; uv?: [number, number, number, number]; tint?: THREE.Color; finish?: number; age?: number; who?: number; shade?: [number, number, number, number] }
/** faces, gathered into one mesh. Corners go: lower left, lower right, upper right, upper left, as one looks at them. */
export class Faces {
  private at: number[] = []
  private out: number[] = []
  private uv: number[] = []
  private hue: number[] = []
  private skin: number[] = []
  private far: number[] = []
  private index: number[] = []
  /** how far from the school the house is, 0 to 1: it rises by it */
  away = 0.5
  get count() {
    return this.index.length / 3
  }
  private static PLAIN = part(0, 1, 1, 1.4, 1.4)
  private corner(p: P3, n: P3, u: number, v: number, t: THREE.Color, k: number, o: Style) {
    this.at.push(p[0], p[1], p[2])
    this.out.push(n[0] * 127, n[1] * 127, n[2] * 127)
    this.uv.push(u, v)
    this.hue.push(Math.min(1, t.r) * 255, Math.min(1, t.g) * 255, Math.min(1, t.b) * 255, k * 255)
    this.skin.push((o.finish ?? 0) * 16, (o.age ?? 0.5) * 255, Math.max(o.who ?? 0, 0) * 255)
    this.far.push(this.away * 255)
  }
  private static WHITE = new THREE.Color('#ffffff')
  quad(a: P3, b: P3, c: P3, d: P3, o: Style = {}) {
    // a quad may come to a point on its left
    const t3 = Math.abs(d[0] - a[0]) + Math.abs(d[1] - a[1]) + Math.abs(d[2] - a[2]) < 1e-4 ? c : d
    const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], t3[0] - a[0], t3[1] - a[1], t3[2] - a[2]]
    const n: P3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
    const l = Math.hypot(...n) || 1
    n[0] /= l
    n[1] /= l
    n[2] /= l
    const [u0, v0, u1, v1] = o.uv ?? (o.cell ? part(o.cell) : Faces.PLAIN)
    const i = this.at.length / 3
    const [t, s] = [o.tint ?? Faces.WHITE, o.shade]
    this.corner(a, n, u0, v0, t, s?.[0] ?? 1, o)
    this.corner(b, n, u1, v0, t, s?.[1] ?? 1, o)
    this.corner(c, n, u1, v1, t, s?.[2] ?? 1, o)
    this.corner(d, n, u0, v1, t, s?.[3] ?? 1, o)
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  /** a level piece with any outline, looking up or down */
  level(ring: [number, number][], y: number, up: boolean, o: Style = {}, tris?: number[][]) {
    const i = this.at.length / 3
    const n: P3 = [0, up ? 1 : -1, 0]
    const [u, v] = Faces.PLAIN
    for (const p of ring) this.corner([p[0], y, p[1]], n, u, v, o.tint ?? Faces.WHITE, o.shade?.[0] ?? 1, o)
    for (const t of tris ?? THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(...p)), [])) {
      const [a, b, c] = t.map((k) => ring[k])
      const turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 !== up
      this.index.push(i + t[0], i + t[turn ? 1 : 2], i + t[turn ? 2 : 1])
    }
  }
  done(skins = true) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(this.out), 3, true))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(this.hue), 4, true))
    if (skins) g.setAttribute('skin', new THREE.BufferAttribute(new Uint8Array(this.skin), 3, true))
    g.setAttribute('away', new THREE.BufferAttribute(new Uint8Array(this.far), 1, true))
    g.setIndex(this.index)
    return g
  }
}
