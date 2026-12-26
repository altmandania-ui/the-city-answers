// A school that nobody of us has photographed: its outline and its height are the city's, and its walls are drawn as the schools of
// Tel Aviv are built. One of three ways for a whole school, by chance that never changes.
import * as THREE from 'three'
import type { P2 } from '../../find/api'
import { far, onLine } from '../ground'
import { placed, roll } from '../stagehand'
import type { Land } from '../city'
import { Mass, skins, type Hole } from './mass'
import { rim } from './arnon'

/** what each school is painted with, beside its white */
export const ACCENTS = ['#3F7FA8', '#D9862F', '#6E9A45', '#C6533F', '#2F8F8A', '#D8A62B', '#7A6AA5']

export function houses(group: THREE.Group, land: Land, heights: Map<number, number>, path: P2[], seed: number, accent: string, /** walls that have few windows */ quiet?: (a: P2, b: P2) => boolean) {
  const skin = skins()
  const way = quiet ? 0 : Math.floor(roll(seed + 0.3) * 3)
  const white = ['#F3F0E8', '#EFEAE0', '#F4F2EC'][Math.floor(roll(seed + 0.7) * 3)]
  land.houses.forEach((r0, i) => {
    if (!land.ours[i]) return
    const ring = far(r0[0], r0[r0.length - 1]) < 0.05 ? r0.slice(0, -1) : r0
    const area = Math.abs(ring.reduce((s, p, j) => s + p[0] * ring[(j + 1) % ring.length][1] - ring[(j + 1) % ring.length][0] * p[1], 0) / 2)
    const h = heights.get(i) ?? 7
    if (ring.length < 3 || area < 3) return
    const m = new Mass()
    const near = Math.min(...ring.map((p) => onLine(p, path).d)) < 75
    const floors = Math.max(1, Math.round((h - 0.9) / 3.7))
    const top = h
    const storey = floors > 1 || h > 3.6 ? (h - 0.95) / floors : h - 0.4
    let n = i * 17 + seed
    const turn = ring.reduce((s, p, j) => s + p[0] * ring[(j + 1) % ring.length][1] - ring[(j + 1) % ring.length][0] * p[1], 0) > 0
    const all = turn ? [...ring].reverse() : ring
    all.forEach((p, j) => {
      const q = all[(j + 1) % all.length]
      const long = far(p, q)
      if (long < 0.05) return
      // the corners run so that the wall is on the right hand: from the left as one looks at it
      m.wall(p, q)
      if (long < 3.4 || area < 30) return m.pierced(0, long, 0, top, white, area < 30 && long > 1.8 ? [{ x0: 0.5, x1: 1.4, y0: 0, y1: Math.min(2.1, h - 0.4), deep: 0.1, fill: (o) => m.box('metal', o.x0, o.x1, 0, o.y1, -0.1, -0.05, accent, 'k') }] : [])
      const many = Math.max(1, Math.round((long - 0.8) / (way === 1 ? 3.4 : 4.4)))
      const w = (long - 0.8) / many
      const holes: Hole[] = []
      for (let f = 0; f < floors; f++) for (let b = 0; b < many; b++) {
        const [x0, x1, y] = [0.4 + b * w + 0.32, 0.4 + (b + 1) * w - 0.32, f * storey]
        const k = roll(n++)
        if (quiet?.(p, q) && b < many - 1) continue
        const door = f === 0 && b === Math.floor(many / 2) && long > 9
        if (door) {
          holes.push({ x0, x1, y0: 0, y1: Math.min(2.9, storey - 0.4), deep: 0.7, reveal: accent, fill: (o) => m.window(o.x0, o.x1, 0, o.y1, -0.7, 4, n + 0.5, '#23272A', false) })
          continue
        }
        const [y0, y1] = way === 1 ? [y + 0.35, y + storey - 0.35] : [y + 0.95, y + Math.min(3, storey - 0.4)]
        const deep = way === 1 ? 0.55 : way === 2 ? 0.45 : 0.22
        holes.push({ x0, x1, y0, y1, deep, fill: (o) => {
          const under = way === 1 ? y0 + 0.75 : y0
          if (way === 1) m.quad('plaster', [x0, y0, -deep + 0.12], [x1, y0, -deep + 0.12], [x1, under, -deep + 0.12], [x0, under, -deep + 0.12], k > 0.62 ? accent : '#CFCBC2'), m.quad('plaster', [x0, under, -deep + 0.12], [x1, under, -deep + 0.12], [x1, under, -deep], [x0, under, -deep], '#CFCBC2')
          m.window(o.x0, o.x1, under, o.y1, -deep, Math.max(2, Math.round(w / 1.3)), n + k, way === 0 ? '#F0EFEA' : '#23272A')
          if (!near) return
          // blades against the sun: upright in one school, lying in another
          if (way === 1) for (let x = x0 + 0.55; x < x1 - 0.2; x += 0.62) m.box('plaster', x, x + 0.07, y0, y1, -0.42, -0.02, white, 'tbk')
          if (way === 2) for (let y2 = y0 + 0.1; y2 < y1; y2 += 0.34) m.box('metal', x0, x1, y2, y2 + 0.07, -0.18, -0.02, k > 0.75 ? accent : '#EDECE7', 'lrk')
        } })
      }
      m.pierced(0, long, 0, top, white, holes)
      if (!near) return
      // the edges of the floors, the coloured field under some of the windows, the drain at the end of the wall
      for (let f = 1; f <= floors; f++) m.box('plaster', 0, long, f * storey - 0.12, f * storey + 0.1, 0, way === 0 ? 0.16 : 0.05, white, 'lrk')
      if (way === 0) for (const o of holes) if (o.y0 > 0.5) {
        m.box('plaster', o.x0 - 0.06, o.x1 + 0.06, o.y0 - 0.07, o.y0, 0, 0.09, '#E3DFD5', 'k')
        if (roll(o.x0 + o.y0 * 3.3 + n) > 0.55) m.box('plaster', o.x0, o.x1, o.y0 - 0.78, o.y0 - 0.1, 0, 0.03, accent, 'k')
      }
      m.rod('metal', [0.2, 0.1, 0.07], [0.2, top - 0.6, 0.07], 0.05, '#DAD7CF', 6)
      if (floors > 1 && roll(n + 0.4) > 0.4) for (let b = 1; b < many; b += 3) m.box('metal', 0.4 + b * w - 0.3, 0.4 + b * w + 0.42, storey + 0.2, storey + 0.8, 0.02, 0.32, '#E9E8E3')
    })
    m.level(ring, top - 0.75, roll(i + 2) > 0.5 ? '#C9C3B4' : '#D5D2CA')
    rim(m, ring, top - 0.75, top, white, 0.2)
    if (area > 160) {
      // on the roof: the room of the stairs, tanks
      const mid: P2 = [ring.reduce((s, p) => s + p[0], 0) / ring.length, ring.reduce((s, p) => s + p[1], 0) / ring.length]
      if (land.blocks.at(mid) === i) m.at.copy(placed(mid[0], top - 0.75, mid[1], Math.atan2(-(ring[1][1] - ring[0][1]), ring[1][0] - ring[0][0]))), m.box('plaster', -2.2, 2.2, 0, 2.7, -1.6, 1.6, white, 'b'), m.box('metal', 3, 4.6, 0, 1.2, -1, 0.4, '#DADBD8', 'b')
    }
    m.done(group, skin, 0.08)
  })
}
