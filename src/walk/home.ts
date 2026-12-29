// Where the walk begins: the front door of a real house near the start of the way, with its own number and street.
import type { P2, Street as Real } from '../find/api'
import type { Land } from './city'
import { even, far, GARDEN, HOUSE, onLine, OTHER, PAVED, ROAD, wayThrough, ZEBRA } from './ground'
import { overs, type Crossing } from './traffic'
import type { Front } from './lobby'

/** `at` is on the wall, `out` is away from it, `foot` is the first place on the pavement in front of it */
export type Home = { at: P2; out: P2; n: number; street: string | null; foot: P2; /** the crossing it goes by, first the end on this side */ by?: [P2, P2]; /** what the house tells of the wall around it (houses.ts) */ front?: Front }

const DOOR = 1.75 // half the width that a door and its frame take
/** the way from its door to where it ends, by the crossing it has to go by */
export const wayFrom = (land: Land, trip: P2[], h: Pick<Home, 'foot' | 'by'>, end: P2): P2[] =>
  even(h.by ? [...wayThrough(land.floor, [h.foot, h.by[0]], h.foot, h.by[0]), ...wayThrough(land.floor, trip, h.by[1], end)] : wayThrough(land.floor, trip, h.foot, end), 1)
/** the house to set out from: near the start, its door on a pavement, and no road to cross where one may not */
export function* homeOf(land: Land, real: Real, trip: P2[], end: P2, /** the crossing of the waiting square: a house from which it is really crossed is better */ wait: Crossing | null, /** the installations: the way should pass them, and not begin on top of one */ picks: P2[]): Generator<void, Home | null> {
  const start = trip[0]
  type Found = Home & { d: number; house: number }
  const all: Found[] = []
  const spots = [start, ...(wait ? wait.ends : [])]
  for (const h of real.numbers) {
    const p = land.to(h.at)
    const d = Math.min(...spots.map((q) => far(p, q)))
    if (d > 90) continue
    const i = land.blocks.at(p, 6)
    if (i < 0 || land.ours[i]) continue
    for (const w of land.blocks.walls(i)) {
      if (w.long < DOOR * 2 + 0.6 || w.street > 20) continue
      const t = Math.min(w.long - DOOR - 0.2, Math.max(DOOR + 0.2, far(w.a, onLine(p, [w.a, w.b]).at)))
      const at: P2 = [w.a[0] + ((w.b[0] - w.a[0]) * t) / w.long, w.a[1] + ((w.b[1] - w.a[1]) * t) / w.long]
      const go = (k: number): P2 => [at[0] + w.out[0] * k, at[1] + w.out[1] * k]
      let k = 0.7
      let open = true
      for (; k < 17; k += 0.3) {
        const on = land.floor.at(go(k))
        if (on === PAVED && k > 1.2) break
        if (![OTHER, GARDEN, PAVED, HOUSE].includes(on as never) || (on === HOUSE && k > 1) || land.blocks.at(go(k)) >= 0) open = false
      }
      if (!open || k >= 17) continue
      // well on the pavement, not on its first tile
      const foot = [1.1, 0.6, 0].map((m) => go(k + m)).find((q) => land.floor.at(q) === PAVED)!
      all.push({ at, out: w.out, n: h.n, street: h.street ?? null, foot, house: i, d: d + far(at, p) * 0.5 + (k < 2.6 ? 60 : 0) })
    }
  }
  all.sort((a, b) => a.d - b.d)
  // one door to a house
  const near = all.filter((a, i) => all.findIndex((b) => b.house === a.house && b.n === a.n) === i).slice(0, wait ? 26 : 22)
  const cost = (o: Found) => {
    const reckon = (steps: P2[]) => {
      const over = overs(steps, land.floor, land.crossings)
      const met = picks.filter((p) => onLine(p, steps).d < 13).length
      // to pass one before the door has shut behind her
      const soon = picks.some((p) => steps.slice(0, 16).some((q) => far(p, q) < 17))
      return -met * 90 + (soon ? 240 : 0) + (wait && !over.some((x) => x.on === wait) ? 400 : 0) + over.filter((x) => !x.on).length * 400 + steps.filter((q) => [ROAD, ZEBRA].includes(land.floor.at(q) as never)).length * 0.5 + steps.length * 0.6 + Math.max(0, 130 - steps.length) * 2 + o.d * 2
    }
    let c = reckon(wayFrom(land, trip, o, end))
    // it lies across the road: by way of the crossing where one waits, if that is no great way round
    const by = wait && ([...wait.ends].sort((a, b) => far(b, end) - far(a, end)) as [P2, P2])
    if (by && far(o.foot, by[0]) < far(o.foot, by[1])) {
      const c2 = reckon(wayFrom(land, trip, { ...o, by }, end))
      if (c2 < c) (c = c2), (o.by = by)
    }
    return c
  }
  let best: { o: Found; c: number } | null = null
  for (const o of near) {
    yield
    const c = cost(o)
    if (!best || c < best.c) best = { o, c }
  }
  return best && best.o
}

/** out through the door, which is to the side of the middle, and straight to the pavement */
export const outOf = (h: Home): P2[] => {
  const at = (k: number, side: number): P2 => [h.at[0] + h.out[0] * k + h.out[1] * side, h.at[1] + h.out[1] * k - h.out[0] * side]
  return [at(0.35, 0.58), at(1.5, 0.5), h.foot]
}

/** the entrance itself: the door, the stairwell behind it, the letterboxes, the lit number */
export { doorway } from './lobby'
