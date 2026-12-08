import { svgPathProperties } from 'svg-path-properties'
import type { Cell } from '../data'
import type { Layout } from './layouts'

type Pt = { x: number; y: number }
export type Box = { x: number; y: number; w: number; h: number }

export type PlacedCell = {
  cell: Cell
  index: number
  start: number
  end: number
  center: Pt
  tangent: Pt
  normal: Pt
  /** polygon of the square, following the curve */
  points: Pt[]
  /** the same outline with fewer points, for the hand-drawn version */
  sketchPoints: Pt[]
  /** upright box for the text inside the square */
  text: Box
}

export type Placed = {
  cells: PlacedCell[]
  vignettes: { cellIndex: number; id: string; size: 'station' | 'small'; box: Box }[]
  times: { cellIndex: number; time: string; box: Box }[]
}

const norm = (p: Pt) => {
  const l = Math.hypot(p.x, p.y) || 1
  return { x: p.x / l, y: p.y / l }
}

/** lite: only the squares (used while a path point is being dragged; drawings and times are placed on release) */
export function placeBoard(layout: Layout, cells: Cell[], lite = false): Placed {
  const props = new svgPathProperties(layout.d)
  const total = props.getTotalLength()
  const weights = cells.map((c) => (c.kind === 'station' ? layout.stationWeight : 1))
  const unit = total / weights.reduce((a, b) => a + b, 0)
  const hw = layout.band / 2

  const at = (l: number) => {
    const p = props.getPointAtLength(l)
    const t = norm(props.getTangentAtLength(l))
    return { p, t, n: { x: -t.y, y: t.x } }
  }

  let pos = 0
  const placed: PlacedCell[] = cells.map((cell, index) => {
    const start = pos
    const end = pos + weights[index] * unit
    pos = end
    const steps = Math.max(2, Math.ceil((end - start) / 14))
    const left: Pt[] = []
    const right: Pt[] = []
    for (let k = 0; k <= steps; k++) {
      const { p, n } = at(start + ((end - start) * k) / steps)
      left.push({ x: p.x + n.x * hw, y: p.y + n.y * hw })
      right.push({ x: p.x - n.x * hw, y: p.y - n.y * hw })
    }
    const coarse = Math.max(1, Math.ceil((end - start) / 55))
    const sl: Pt[] = []
    const sr: Pt[] = []
    for (let k = 0; k <= coarse; k++) {
      const { p, n } = at(start + ((end - start) * k) / coarse)
      sl.push({ x: p.x + n.x * hw, y: p.y + n.y * hw })
      sr.push({ x: p.x - n.x * hw, y: p.y - n.y * hw })
    }
    const mid = at((start + end) / 2)
    // Text stays upright. Along a horizontal run the box is long and short; along a vertical run, the other way.
    const len = end - start
    const horiz = Math.abs(mid.t.x)
    const w = horiz * (len - 16) + (1 - horiz) * (layout.band - 22)
    const h = horiz * (layout.band - 22) + (1 - horiz) * (len - 16)
    return {
      cell,
      index,
      start,
      end,
      center: mid.p,
      tangent: mid.t,
      normal: mid.n,
      points: [...left, ...right.reverse()],
      sketchPoints: [...sl, ...sr.reverse()],
      text: { x: mid.p.x - w / 2, y: mid.p.y - h / 2, w, h },
    }
  })

  if (lite) return { cells: placed, vignettes: [], times: [] }

  // ---- place vignettes and clock times beside the path, avoiding the path and each other ----
  const samples: Pt[] = []
  for (let l = 0; l <= total; l += 12) samples.push(props.getPointAtLength(l))
  const taken: Box[] = []
  const margin = 10
  const clear = (b: Box, gap = 14) => {
    if (b.x < margin || b.y < margin || b.x + b.w > layout.width - margin || b.y + b.h > layout.height - margin) return false
    for (const s of samples) {
      const dx = Math.max(b.x - s.x, 0, s.x - (b.x + b.w))
      const dy = Math.max(b.y - s.y, 0, s.y - (b.y + b.h))
      if (Math.hypot(dx, dy) < hw + gap) return false
    }
    for (const o of taken)
      if (b.x < o.x + o.w + 14 && b.x + b.w + 14 > o.x && b.y < o.y + o.h + 14 && b.y + b.h + 14 > o.y) return false
    return true
  }
  const place = (pc: PlacedCell, [w, h]: [number, number], tight = false): Box | null => {
    const extent = Math.abs(pc.normal.x) * (w / 2) + Math.abs(pc.normal.y) * (h / 2)
    let best: { box: Box; cost: number } | null = null
    for (const side of [1, -1])
      for (const extra of [10, 24, 50, 80, 120, 170, 240])
        for (const shift of [0, -40, 40, -80, 80, -130, 130, -180, 180, -240, 240, -320, 320]) {
          const d = hw + extra + extent
          const cx = pc.center.x + pc.normal.x * side * d + pc.tangent.x * shift
          const cy = pc.center.y + pc.normal.y * side * d + pc.tangent.y * shift
          const box = { x: cx - w / 2, y: cy - h / 2, w, h }
          if (!clear(box, tight ? 2 : 14)) continue
          const cost = extra + Math.abs(shift) * (tight ? 3 : 0.6)
          if (!best || cost < best.cost) best = { box, cost }
        }
    // fallback: nearest clear spot on a grid around the square
    if (!best)
      for (let gy = -420; gy <= 420; gy += 15)
        for (let gx = -420; gx <= 420; gx += 15) {
          const box = { x: pc.center.x + gx - w / 2, y: pc.center.y + gy - h / 2, w, h }
          if (!clear(box)) continue
          const cost = 1000 + Math.hypot(gx, gy)
          if (!best || cost < best.cost) best = { box, cost }
        }
    if (best) taken.push(best.box)
    return best?.box ?? null
  }

  // a drawing that does not fit at full size tries smaller sizes before giving up
  const placeShrink = (pc: PlacedCell, [w, h]: [number, number]): Box | null => {
    for (const k of [1, 0.8, 0.65]) {
      const box = place(pc, [Math.round(w * k), Math.round(h * k)])
      if (box) return box
    }
    console.warn(`board (${layout.name}): no room for vignette "${(pc.cell as { vignette?: string }).vignette}"`)
    return null
  }

  const vignettes: Placed['vignettes'] = []
  const times: Placed['times'] = []
  // clock times first (small, close to their station), then station vignettes, then small vignettes
  for (const pc of placed)
    if (pc.cell.kind === 'station') {
      const tbox = place(pc, layout.vignette.time, true)
      if (tbox) times.push({ cellIndex: pc.index, time: pc.cell.time, box: tbox })
    }
  for (const pc of placed)
    if (pc.cell.kind === 'station') {
      const box = placeShrink(pc, layout.vignette.station)
      if (box) vignettes.push({ cellIndex: pc.index, id: pc.cell.vignette, size: 'station', box })
    }
  for (const pc of placed)
    if (pc.cell.kind === 'square' && pc.cell.vignette) {
      const box = placeShrink(pc, layout.vignette.small)
      if (box) vignettes.push({ cellIndex: pc.index, id: pc.cell.vignette, size: 'small', box })
    }

  return { cells: placed, vignettes, times }
}
