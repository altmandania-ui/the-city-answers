// The finder chooses a few installations for a whole neighbourhood. One child's walk has more places than that: here the rest of the
// catalog is laid along this very way, each only where its own rule is met by what is really there.
import type { P2, Pick, Plan, PlanPlace, Street, Suggestion, Unplaced } from '../find/api'
import type { Land } from './city'
import { LANE, PAVED, far, inside, onLine } from './ground'
import type { Over } from './traffic'

export type Extra = { pick: Pick; s: number }
type Spot = { s: number; kind: PlanPlace['kind']; at: P2; ring?: P2[]; items: number[]; why: string; w: number }

/** how many metres of the way one installation has for itself */
const EACH = 32
const [ROOM, MOST] = [15, 7]

export function along(plan: Plan, land: Land, street: Street, path: P2[], over: Over[], gateS: number, picks: Pick[]): Extra[] {
  const f = plan.frame
  const back = (p: P2): P2 => [p[0] * f.unitsPerMetre + f.width / 2, p[1] * f.unitsPerMetre * f.squash + f.height / 2]
  const close = (p: P2) => path.reduce((b, q, i) => (far(q, p) < b.d ? { d: far(q, p), s: i } : b), { d: Infinity, s: 0 })
  const spots: Spot[] = []
  const add = (s: number, kind: Spot['kind'], at: P2, items: number[], why: string, w: number, ring?: P2[]) => void (s > 7 && s < gateS - 15 && spots.push({ s, kind, at, ring, items, why, w }))
  // ---- places the plan already knows
  for (const p of plan.places) {
    if (p.kind === 'site' && p.ring) {
      const ring = p.ring.map(land.to)
      // every stretch of its fence that the way passes
      for (let s = 8; s < gateS - 15; s += 8) {
        const e = onLine(path[s], ring)
        if (e.d < 13 || inside(path[s], ring)) add(s, 'site', e.at, [3, 7, 104], 'כאן אתר בנייה פעיל. הדרך עוברת לאורך הגדר שלו.', 1.25, p.ring)
      }
    } else if (['shop', 'garden', 'quiet', 'bench', 'bollards'].includes(p.kind)) {
      const line = (p.line ?? [p.at]).map(land.to)
      const c = line.map(close).reduce((b, x) => (x.d < b.d ? x : b))
      if (c.d > 14) continue
      const [items, why] = p.kind === 'shop' ? [[107], 'חנות בדרך.'] : p.kind === 'garden' ? [[108, 109, 11], 'הדרך עוברת ליד גינה.'] : p.kind === 'bench' ? [[209], 'כאן כבר עומד ספסל.'] : p.kind === 'bollards' ? [[208], 'כאן כבר עומדת שורת עמודונים.'] : [[5, 9], 'קטע ארוך בלי עסק.']
      add(c.s, p.kind, land.to(p.at), items as number[], why as string, 1)
    }
  }
  // ---- and what only the walk itself knows
  for (const o of over) if (o.on) {
    const s = Math.round(o.a)
    add(Math.max(8, s), 'crossing', o.on.at, [111, 1], o.on.lit ? 'חוצים כאן ברמזור.' : 'חוצים כאן, ואין רמזור.', 1.5)
    add(Math.round(o.b) + 3, 'bollards', path[Math.min(path.length - 1, Math.round(o.b) + 3)], [208], 'ליד מעבר החצייה, איפה שמחכים.', 0.8)
  }
  const lamps = street.things.filter((t) => t.kind === 'lamp').map((t) => land.to(t.at)).map((p) => ({ p, ...close(p) })).filter((l) => l.d < 5).sort((a, b) => a.s - b.s)
  for (const l of lamps) add(l.s, 'lamp', l.p, [207], 'עמוד תאורה עומד כאן, ממש ליד הדרך.', 0.95)
  for (let s = 9; s < gateS - 15; s += 3) {
    const [a, b] = [path[s - 2], path[s + 2]]
    const n = far(a, b) || 1
    const d: P2 = [(b[0] - a[0]) / n, (b[1] - a[1]) / n]
    // room for a bench, and still for whoever passes
    for (const k of [1, -1]) {
      const free = [1, 2, 3, 4, 5].every((w) => [-1.2, 0, 1.2].every((l) => land.floor.at([path[s][0] - d[1] * k * w + d[0] * l, path[s][1] + d[0] * k * w + d[1] * l]) === PAVED))
      if (free) add(s, 'bench', [path[s][0] - d[1] * k * 2.4, path[s][1] + d[0] * k * 2.4], [209], 'המדרכה רחבה כאן, ויש מקום לספסל.', 3)
    }
    if (s > 12 && s < path.length - 10) {
      const [p, q] = [path[s - 7], path[s + 7]]
      const [u, v] = [Math.atan2(path[s][1] - p[1], path[s][0] - p[0]), Math.atan2(q[1] - path[s][1], q[0] - path[s][0])]
      if (Math.abs(Math.atan2(Math.sin(v - u), Math.cos(v - u))) > 0.9) add(s, 'turn', path[s], [5, 4], 'כאן הדרך פונה.', 1.7)
    }
  }
  // ---- those the finder chose stay where they are, and the others keep their distance
  const held: number[] = []
  const used = new Set<number>()
  for (const p of picks) {
    const place = (p.place.ring ?? p.place.line ?? [p.place.at]).map(land.to).map(close).reduce((b, x) => (x.d < b.d ? x : b))
    if (p.place.kind === 'gate') held.push(gateS)
    if (place.d > 16 && p.place.kind !== 'gate') continue
    used.add(p.item)
    if (p.place.kind !== 'gate') held.push(place.s)
  }
  const cards = new Map<number, Suggestion | Unplaced>([...plan.suggestions, ...plan.unplaced].map((c) => [c.item, c]))
  const out: Extra[] = []
  const most = Math.min(MOST, Math.floor(gateS / EACH) - held.length + 1)
  while (out.length < most) {
    let best: { x: Spot; item: number; v: number } | null = null
    for (const x of spots) {
      const gap = Math.min(...held.map((h) => Math.abs(h - x.s)), 45)
      if (gap < ROOM) continue
      // nobody stops on the road, and nothing but its own is put at a crossing
      if (x.kind !== 'crossing' && over.some((o) => x.s > o.a - 5 && x.s < o.b + (x.kind === 'bollards' ? 1 : 4))) continue
      if (x.kind === 'crossing' ? false : land.floor.at(path[x.s]) === LANE) continue
      const item = x.items.find((i) => !used.has(i) && cards.has(i))
      if (!item) continue
      const v = (20 + gap) * x.w
      if (!best || v > best.v) best = { x, item, v }
    }
    if (!best) break
    const { x, item } = best
    const c = cards.get(item)!
    used.add(item)
    held.push(x.s)
    const key = `way-${x.s}:${item}`
    const place = { id: `way-${x.s}`, kind: x.kind, title: c.name, body: null, at: back(x.at), metres: 0, source: 'computed', fast: false, shade: null, street: null, label: '', line: null, ring: x.ring ?? null, known: null } as unknown as PlanPlace
    out.push({ s: x.s, pick: { seen: { photo: '', street: '' }, key, place, item, name: c.name, img: c.img, layers: c.layers as Pick['layers'], proposedLayers: [], fit: '', why: [x.why], kept: false, swaps: [] } })
  }
  return out
}
