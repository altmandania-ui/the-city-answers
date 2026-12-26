// "שכבות מורמות": the project's eight layers rise off the very map they are about. The map, its tilt and the panel stay as they
// were. The drawing is the knowledge map's own: a thin plane for every layer, a clear column at every stop with a band where the
// layer is there, a coloured thread between the bands, and over each column a lens with the drawings that stand at the stop.
import { useEffect, useMemo, useRef, useState } from 'react'
import { cells, data } from '../data'
import { catalogItems } from '../catalog/catalogData'
import { layerColours } from '../theme'
import { STATION_LINKS } from '../web/links'
import { STATION_AT } from '../web/places'
import type { School } from '../sheets/schoolTypes'
import type { Answer, P2 } from './api'
import type { Cam } from './FindMap'

const INK = '#2F2C2A'
const PAPER = '#fdfaeb'
const LAYERS = data.layers.map((l) => ({ id: l.id as string, name: l.id === 'explanation' ? 'הסבר' : l.name }))
export type Stop = { id: string; name: string; at: P2; count: Record<string, number>; items: { n: number; img: string; name: string }[] }

/** ארנון's five stops are the board's own. The route map they are drawn on is another drawing of the same ground: moved here by the
 *  seven gardens both maps name (least squares; none is more than 31 units, 4 metres, off) */
const HERE = ([x, y]: readonly number[]): P2 => [0.74979 * x + 0.51816 * y - 376.4, -0.28573 * x + 0.74789 * y + 994]
const ARNON = ['door', 'tama', 'stone-fence', 'crossing', 'gate']
const ARNON_AT = Object.fromEntries(ARNON.map((id) => [id, HERE(STATION_AT[id])])) // read before another school's stations take their place
const arnon = (): Stop[] => ARNON.map((id) => ({
  id,
  name: data.stations.find((s) => s.id === id)?.name ?? id,
  at: ARNON_AT[id],
  count: Object.fromEntries(LAYERS.map((l) => [l.id, cells.filter((c) => c.kind === 'square' && c.stationId === id && c.layerIds.includes(l.id)).length])),
  items: (STATION_LINKS.find((s) => s.stationId === id)?.bySquare.flatMap((b) => b.items) ?? []).map((n) => ({ n, img: `catalog/${n}.svg`, name: catalogItems.find((c) => c.n === n)?.name ?? '' })),
}))
/** every other school: the places the plan chose on the way, with what it puts there and the layers that gives */
function chosen(answer: Answer): Stop[] {
  const stops: Stop[] = []
  for (const p of answer.picks) {
    let s = stops.find((x) => x.id === p.place.id)
    if (!s) stops.push((s = { id: p.place.id, name: p.place.title, at: p.place.at, count: {}, items: [] }))
    if (s.items.length < 4) s.items.push({ n: p.item, img: p.img, name: p.name })
    for (const l of p.layers) s.count[l] = (s.count[l] ?? 0) + 1
  }
  const far = (s: Stop) => Math.hypot(s.at[0] - answer.gate[0], (s.at[1] - answer.gate[1]) / 0.74)
  return stops.sort((a, b) => far(b) - far(a))
}
export const stopsOf = (school: School, answer: Answer | null): Stop[] => (school.slug === 'school-arnon' ? arnon() : answer ? chosen(answer) : [])

/** the patch of ground under the stops: one pair of sides runs with the stops, the other as the city's north–south streets do */
function patchOf(stops: Stop[]): P2[] {
  const mx = stops.reduce((t, p) => t + p.at[0], 0) / stops.length
  const my = stops.reduce((t, p) => t + p.at[1], 0) / stops.length
  const run = stops.reduce((t, p) => t + (p.at[0] - mx) ** 2, 0)
  const slope = run ? Math.max(-0.22, Math.min(0.22, stops.reduce((t, p) => t + (p.at[0] - mx) * (p.at[1] - my), 0) / run)) : 0
  const N = [0.24, -0.97] // north, on this map
  const det = N[1] - slope * N[0]
  const ab = stops.map(({ at: [x, y] }) => [((x - mx) * N[1] - (y - my) * N[0]) / det, (y - my - slope * (x - mx)) / det])
  const [a0, a1] = [Math.min(...ab.map((q) => q[0])) - 190, Math.max(...ab.map((q) => q[0])) + 190]
  const bs = ab.map((q) => q[1])
  const edge = Math.max(...bs) - Math.min(...bs) < 600 ? 210 : 110 // stops that already lie far apart need less ground around them
  const [b0, b1] = [Math.min(...bs) - edge, Math.max(...bs) + edge]
  return [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]): P2 => [mx + a + b * N[0], my + a * slope + b * N[1]])
}

/** sizes on the screen, in pixels */
const sizes = (small: boolean) => (small ? { step: 12, r: 24, core: 7, name: 11, room: 8 } : { step: 30, r: 50, core: 11, name: 14.5, room: 96 })

export const liftView = (stops: Stop[]) => ({ w, h }: { w: number; h: number }): Cam => {
  const z = sizes(w < 600)
  const p = patchOf(stops)
  const [x0, x1] = [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0]))]
  const y1 = Math.max(...p.map((q) => q[1]))
  const y0 = Math.min(...stops.map((q) => q.at[1])) // the lenses stand over the farthest stop
  const above = 8 * z.step + 2 * z.r + 22 + 2.6 * z.name
  const s = Math.max((x1 - x0) / (w - (w < 600 ? 90 : 230)), (y1 - y0) / Math.max(60, h - above - z.room), 2.2)
  return { w: s * w, cx: (x0 + x1) / 2 - (w < 600 ? 22 : 30) * s, cy: y1 + z.room * s - (h * s) / 2 }
}

export type Held = { kind: 'layer' | 'stop'; id: string } | { kind: 'item'; id: string; n: number }
export function LiftedLayers({ stops, up, s, narrow, still, held, onHold }: { stops: Stop[]; up: boolean; s: number; narrow: boolean; still: () => boolean; held: Held | null; onHold: (h: Held | null) => void }) {
  // one number moves everything: 0 is flat on the map, 1 is lifted
  const [t, setT] = useState(0)
  const now = useRef(0)
  useEffect(() => {
    const to = up ? 1 : 0
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return setT((now.current = to))
    const from = now.current
    const t0 = performance.now()
    let raf = requestAnimationFrame(function go(at: number) {
      const k = Math.min(1, Math.max(0, (at - t0) / (up ? 900 : 520)))
      now.current = from + (to - from) * (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2)
      setT(now.current)
      if (k < 1) raf = requestAnimationFrame(go)
    })
    return () => cancelAnimationFrame(raf)
  }, [up])
  const patch = useMemo(() => patchOf(stops), [stops])
  const z = sizes(narrow)
  const step = z.step * s * t
  const top = LAYERS.length * step
  const R = z.core * s
  const r = z.r * s
  const poly = (dy: number) => patch.map(([x, y]) => `${x},${y - dy}`).join(' ')
  // the lenses stand in one row over their columns, in their order, and never touch
  const caps = useMemo(() => {
    const row = [...stops].sort((a, b) => a.at[0] - b.at[0])
    const gap = 2 * r + 26 * s
    const xs = row.map((p) => p.at[0])
    for (let k = 0; k < 300; k++)
      for (let i = 1; i < xs.length; i++) {
        const miss = gap - (xs[i] - xs[i - 1])
        if (miss > 0) (xs[i - 1] -= miss / 2), (xs[i] += miss / 2)
      }
    const over = Math.min(95 * s, Math.max(0, Math.min(...patch.map((q) => q[0])) - (xs[0] - r))) // clear of the zoom buttons
    return Object.fromEntries(row.map((p, i) => [p.id, xs[i] + (narrow ? 0 : over)]))
  }, [stops, patch, r, s, narrow])
  const roof = Math.min(...stops.map((p) => p.at[1])) - LAYERS.length * z.step * s - r - 22 * s
  const [left, low] = [patch[3], patch[0]].reduce((a, b) => (b[0] < a[0] ? b : a))
  const has = (p: Stop, l: string) => (p.count[l] ?? 0) > 0
  const layerLit = (l: string) => !held || (held.kind === 'layer' ? held.id === l : has(stops.find((p) => p.id === held.id)!, l))
  const stopLit = (p: Stop) => !held || (held.kind === 'layer' ? has(p, held.id) : held.id === p.id)
  const press = (h: Held, label: string) => {
    const same = !!held && held.kind === h.kind && held.id === h.id && (h.kind !== 'item' || (held.kind === 'item' && held.n === h.n))
    const go = () => onHold(same ? null : h)
    return { role: 'button', tabIndex: 0, 'aria-label': label, 'aria-pressed': same, onClick: () => still() && go(), onKeyDown: (e: React.KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), e.stopPropagation(), go()) }
  }
  return (
    <g className="fl">
      <polygon points={poly(0)} fill={PAPER} fillOpacity={0.5 * t} stroke={INK} strokeWidth={1.4 * s} strokeOpacity={t} strokeLinejoin="round" pointerEvents="none" />
      <g opacity={Math.min(1, t * 1.6)}>
        {LAYERS.map((l, i) => {
          const dy = (i + 1) * step
          const on = held?.kind === 'layer' && held.id === l.id
          const line = stops.filter((p) => has(p, l.id)).map((p) => `${p.at[0]},${p.at[1] - dy}`).join(' ')
          return (
            <g key={l.id} className={`fl-part${layerLit(l.id) ? '' : ' is-dim'}`}>
              <polygon points={poly(dy)} fill={on ? layerColours[l.id] : PAPER} fillOpacity={on ? 0.3 : 0.1} stroke={INK} strokeOpacity={on ? 0.9 : 0.5} strokeWidth={(on ? 1.2 : 0.8) * s} strokeLinejoin="round" pointerEvents="none" />
              <polyline points={line} fill="none" stroke={INK} strokeWidth={(narrow ? 3.4 : 4.8) * s} strokeLinejoin="round" strokeLinecap="round" pointerEvents="none" />
              <polyline points={line} fill="none" stroke={layerColours[l.id]} strokeWidth={(narrow ? 2 : 3) * s} strokeLinejoin="round" strokeLinecap="round" pointerEvents="none" />
              <g className="fl-name" {...press({ kind: 'layer', id: l.id }, `שכבה: ${l.name}`)}>
                <rect x={left - 96 * s} y={low - dy - z.step * 0.5 * s} width={96 * s} height={z.step * s} fill="transparent" />
                <text x={left - 9 * s} y={low - dy} fontSize={z.name * s} dominantBaseline="central" textAnchor="start" direction="rtl" fill={INK} stroke={PAPER} strokeWidth={4 * s} paintOrder="stroke" strokeLinejoin="round">{l.name}</text>
              </g>
            </g>
          )
        })}
      </g>
      {stops.map((p) => {
        const [x, y] = p.at
        return (
          <g key={p.id} className={`fl-part${stopLit(p) ? '' : ' is-dim'}`} strokeWidth={0.9 * s} stroke={INK} opacity={Math.min(1, t * 1.6)} {...press({ kind: 'stop', id: p.id }, `תחנה: ${p.name}`)}>
            <rect x={x - R - 4 * s} y={y - top} width={2 * R + 8 * s} height={top} fill="transparent" stroke="none" />
            <ellipse cx={x} cy={y} rx={R} ry={R * 0.6} fill={PAPER} />
            <rect x={x - R} y={y - top} width={2 * R} height={top} fill={PAPER} fillOpacity={0.6} stroke="none" />
            <path d={`M${x - R},${y}V${y - top}M${x + R},${y}V${y - top}`} fill="none" />
            {LAYERS.map((l, i) => {
              const at = y - (i + 1) * step
              if (!has(p, l.id)) return <ellipse key={l.id} cx={x} cy={at} rx={R} ry={R * 0.6} fill="none" strokeWidth={0.6 * s} />
              const h = (narrow ? 3 : 6) * Math.min(3, p.count[l.id]) * s * t
              return (
                <g key={l.id} fill={layerColours[l.id]} className={held?.kind === 'layer' && held.id !== l.id ? 'is-dim' : ''}>
                  <path d={`M${x - R},${at - h}V${at}A${R},${R * 0.6} 0 0 0 ${x + R},${at}V${at - h}`} />
                  <ellipse cx={x} cy={at - h} rx={R} ry={R * 0.6} />
                </g>
              )
            })}
          </g>
        )
      })}
      {stops.map((p) => {
        const [x, y] = p.at
        const cx = caps[p.id]
        const n = p.items.length
        // a stop with no drawing of its own has its name alone
        const cy = roof
        const foot = n ? cy + r : cy - r * 0.1
        const grid = n === 1 ? [[0, 0]] : n === 2 ? [[-0.5, 0], [0.5, 0]] : [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]
        const cw = r * (n === 1 ? 1.5 : n === 2 ? 0.95 : 0.9)
        return (
          <g key={p.id} className={`fl-part${stopLit(p) ? '' : ' is-dim'}`} opacity={Math.max(0, (t - 0.6) / 0.4)}>
            <path d={`M${x},${y - top - R * 0.6}C${x},${y - top - 26 * s} ${cx},${foot + 26 * s} ${cx},${foot}`} fill="none" stroke={INK} strokeWidth={s} pointerEvents="none" />
            <clipPath id={`fl-c-${p.id.replace(/\W/g, '')}`}><circle cx={cx} cy={cy} r={r} /></clipPath>
            {n > 0 && <circle cx={cx} cy={cy} r={r} fill="#fff" stroke={INK} strokeWidth={1.3 * s} {...press({ kind: 'stop', id: p.id }, `תחנה: ${p.name}`)} />}
            <g clipPath={`url(#fl-c-${p.id.replace(/\W/g, '')})`}>
              {p.items.slice(0, 4).map((it, j) => {
                const on = held?.kind === 'item' && held.n === it.n
                const q = { x: cx + grid[j][0] * cw - cw / 2, y: cy + grid[j][1] * cw * 0.95 - cw / 2, width: cw, height: cw }
                return (
                  <g key={it.n} className="fl-item" {...press({ kind: 'item', id: p.id, n: it.n }, `פריט ${it.n}`)}>
                    <rect {...q} fill={on ? '#ffe84f' : 'transparent'} fillOpacity={0.6} />
                    <image href={`${import.meta.env.BASE_URL}${it.img}`} {...q} />
                  </g>
                )
              })}
            </g>
            <text x={cx} y={(n ? cy - r : foot) - 9 * s} fontSize={z.name * s} fontWeight={600} textAnchor="middle" direction="rtl" fill={INK} stroke={PAPER} strokeWidth={4 * s} paintOrder="stroke" strokeLinejoin="round" pointerEvents="none">{p.name}</text>
          </g>
        )
      })}
    </g>
  )
}
