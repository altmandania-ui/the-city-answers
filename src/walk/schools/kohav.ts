// כוכב הצפון, אבא קובנר 19 (Auerbach Halevy, 2015). The city's outline is the same as the plan the architects published, with one
// wing more. From their photographs: smooth white, fronts of dark steel with fins in teal, green, yellow and orange, and a long
// skylight over the corridor. The third wing, built later, and the walls to the north are drawn after the rest.
import * as THREE from 'three'
import type { P2 } from '../../find/api'
import { far } from '../ground'
import { roll } from '../stagehand'
import { Cloth, pavers } from '../yard'
import { rim } from './arnon'
import { Mass, skins, type Hole } from './mass'

const [WHITE, STEEL] = ['#F6F5F1', '#3A4046']
const FINS = ['#2F9A8C', '#4F9A5B', '#E9AE22', '#EE9327', '#4F8F3C', '#7FAE84']
const HIGH = 8.7

export function kohav(group: THREE.Group, ring: P2[], grounds: P2[], gate: { at: P2; into: P2; along: P2 }) {
  const m = new Mass()
  const all = far(ring[0], ring[ring.length - 1]) < 0.05 ? ring.slice(0, -1) : ring
  let seed = 5
  /** a front: deep in its white frame stand shelves and posts of steel, and a coloured fin on each post */
  const front = (n: number): Hole => ({ x0: 0.55, x1: n - 0.55, y0: 1, y1: 8.05, deep: 1.35, fill: (o) => {
    const [Y, z] = [[1, 3.55, 5.75, 7.55], -1.35]
    const cols: number[] = [o.x0]
    while (cols[cols.length - 1] < o.x1 - 1.9) cols.push(cols[cols.length - 1] + 1.15 + roll(seed++) * 1.75)
    cols.push(o.x1)
    m.window(o.x0, o.x1, 1.35, 3.2, z, Math.round(n / 1.3), seed++), m.window(o.x0, o.x1, 5.9, 7.4, z, Math.round(n / 1.3), seed++)
    for (const [a, b] of [[1, 1.35], [3.2, 5.9], [7.4, 8.05]]) m.quad('plaster', [o.x0, a, z + 0.02], [o.x1, a, z + 0.02], [o.x1, b, z + 0.02], [o.x0, b, z + 0.02], WHITE)
    for (const y of Y.slice(1)) m.box('metal', o.x0, o.x1, y, y + 0.16, -1.2, -0.04, STEEL, 'lrk')
    cols.forEach((x, i) => {
      if (i && i < cols.length - 1) m.box('metal', x - 0.09, x + 0.09, 1, 8.05, -0.22, -0.02, STEEL, 'tb')
      if (i === cols.length - 1) return
      for (let r = 0; r < 3; r++) {
        const k = roll(seed++)
        const [y0, y1] = [Y[r] + (r ? 0.16 : 0), Y[r + 1]]
        if (i && k > 0.22) m.box('metal', x + 0.02, x + 0.08, y0, y1, -1.28, -0.2, FINS[Math.floor(roll(seed++) * FINS.length)], 'tbk')
        // lying slats, mostly in the row between the two rows of windows
        if (roll(seed++) < (r === 1 ? 0.5 : r === 2 ? 0.15 : 0)) for (let y = y0 + 0.12; y < y1 - 0.05; y += 0.24) m.box('metal', x + 0.09, cols[i + 1] - 0.09, y, y + 0.09, -0.2, -0.07, STEEL, 'lrk')
      }
    })
  } })
  const pane = (x: number, w: number, y0: number, y1: number, framed = false): Hole => ({ x0: x, x1: x + w, y0, y1, deep: framed ? 0.1 : 0.3, fill: (o) => {
    m.window(o.x0, o.x1, o.y0, o.y1, -(o.deep ?? 0.3), Math.max(1, Math.round(w / 1.2)), seed++, '#23272A', false)
    if (framed) for (const [a, b, c, d] of [[x - 0.14, x + w + 0.14, y1, y1 + 0.14], [x - 0.14, x + w + 0.14, y0 - 0.14, y0], [x - 0.14, x, y0, y1], [x + w, x + w + 0.14, y0, y1]]) m.box('plaster', a, b, c, d, 0, 0.32, WHITE, 'k')
  } })
  all.forEach((_, i) => {
    const [p, q] = [all[(i + 1) % all.length], all[i]]
    const n = m.wall(p, q)
    let holes: Hole[] = []
    if (i === 23 || i === 15 || i === 9) holes = [front(n)]
    else if (i === 26) {
      // the way in: a dark roof over the door, a square window over it
      holes = [pane(n * 0.62, 2.3, 0, 2.5), pane(n * 0.36, 1.9, 4, 6.2, true)]
      m.box('metal', n * 0.24, n * 0.92, 2.95, 3.25, 0, 1.9, STEEL, 'k')
    } else if (i === 27) holes = [pane(n * 0.42, 2.7, 2, 4)]
    else if (i === 19 || i === 13) holes = [pane(1.2, 2.2, 0.7, 3.1, true), pane(n / 2 - 1.3, 2.6, 0, 2.6), pane(n - 3.4, 2.1, 5, 6.7), pane(n * 0.28, 0.8, 4.2, 5)]
    else if (i === 25) holes = [pane(1.1, 2.3, 0.9, 3.4), pane(1.1, 2.3, 4.6, 7.1)]
    else if (i === 3 || i === 7) for (let x = 1.4; x < n - 2.4; x += 4.2) holes.push(pane(x, 2.2, 1.1, 2.9), pane(x, 2.2, 5, 6.8))
    else if (n > 6 && i !== 24 && i !== 22 && i !== 14 && i !== 16 && i !== 10) holes = [pane(n * 0.25, 1.8, 1.1, 2.9), pane(n * 0.6, 1.8, 5, 6.8)]
    m.pierced(0, n, 0, HIGH, WHITE, holes)
  })
  m.level(all, HIGH - 0.6, '#D2D0C8')
  rim(m, all, HIGH - 0.6, HIGH, WHITE)
  // the skylight that runs over the corridor from end to end
  const [a, b] = [all[3], all[4]]
  const u: P2 = [(b[0] - a[0]) / far(a, b), (b[1] - a[1]) / far(a, b)]
  const on = (x: number, z: number): P2 => [a[0] + u[0] * x - u[1] * z, a[1] + u[1] * x + u[0] * z]
  const box = [on(-5, 13.4), on(44, 13.4), on(44, 8.7), on(-5, 8.7)]
  box.forEach((p, i) => {
    const n = m.wall(p, box[(i + 1) % 4])
    m.pierced(0, n, HIGH - 0.6, 10.3, WHITE, [{ x0: 0.35, x1: n - 0.35, y0: 8.95, y1: 9.95, deep: 0.2, fill: (o) => m.window(o.x0, o.x1, o.y0, o.y1, -0.2, Math.round(n / 1.7), seed++, '#23272A', false) }])
  })
  m.level(box, 10.3, '#EDEBE5')
  m.done(group, skins(), 0.08)

  // ---- the ground of the photographs: sand-coloured stones between bands of dark ones, and a chequer of greys inside the gate
  const lay = new Cloth()
  lay.poly(grounds, '#D8BC86')
  const lo = [Math.min(...grounds.map((p) => p[0])), Math.min(...grounds.map((p) => p[1]))]
  const inn = (p: P2) => grounds.reduce((k, g, i) => ((h) => (g[1] > p[1] !== h[1] > p[1] && p[0] < ((h[0] - g[0]) * (p[1] - g[1])) / (h[1] - g[1]) + g[0] ? !k : k))(grounds[(i + 1) % grounds.length]), false)
  const band = (p: P2, d: P2) => {
    let from: P2 | null = null
    for (let t = 0; t < 160; t += 0.5) {
      const at: P2 = [p[0] + d[0] * t, p[1] + d[1] * t]
      if (inn(at)) from ??= at
      else if (from) lay.line([from, at], 0.55, '#6A6A6A'), (from = null)
    }
  }
  for (let k = 0; k < 16; k++) band([lo[0], lo[1] + k * 7.5 - 20], u), band([lo[0] + k * 8.5, lo[1]], [-u[1], u[0]])
  for (let r = 0; r < 20; r++) for (let c = -7; c < 12; c++) {
    const at: P2 = [gate.at[0] + gate.into[0] * (r * 0.95 + 0.5) + gate.along[0] * c * 0.95, gate.at[1] + gate.into[1] * (r * 0.95 + 0.5) + gate.along[1] * c * 0.95]
    if (!inn(at)) continue
    const [e, f] = [gate.into, gate.along].map((d): P2 => [d[0] * 0.475, d[1] * 0.475])
    lay.poly([[at[0] - e[0] - f[0], at[1] - e[1] - f[1]], [at[0] + e[0] - f[0], at[1] + e[1] - f[1]], [at[0] + e[0] + f[0], at[1] + e[1] + f[1]], [at[0] - e[0] + f[0], at[1] - e[1] + f[1]]], ['#8E8F90', '#C9C5BC', '#E4DFD3', '#A9A8A5'][Math.floor(roll(r * 23 + c * 7.3 + 90) * 4)])
  }
  lay.done(group, -8, pavers(), 2.4)
}
