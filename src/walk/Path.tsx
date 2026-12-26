// The way, as the board of the front page draws it: squares from the house to the school. A square of the street with nothing in
// it is pink; when the city answers, it turns yellow as the child passes.
import { useMemo, useState } from 'react'
import { child } from '../find/child.json'
import type { Stop } from './engine'

const [BAND, SIDE, MID] = [17, 7, 74]
type Props = {
  wide: number
  length: number
  s: number
  stops: Stop[]
  names: Map<string, string>
  /** the middles of the crossings, along the way */
  over: number[]
  now: string | null
  today: boolean
  night: boolean
  onStop: (key: string) => void
}
export function Path({ wide, length, s, stops, names, over, now, today, night, onStop }: Props) {
  const row = useMemo(() => {
    const n = Math.max(stops.length + 4, Math.round(wide / (wide < 500 ? 25 : 40)))
    const w = (wide - 8) / n
    // from right to left, on a slow wave, as the board is
    const y = (x: number) => MID + Math.sin((x / wide) * Math.PI * 3) * (wide < 500 ? 3 : 6)
    const at = (cell: number) => wide - 4 - cell * w
    const free = (i: number, taken: Set<number>) => [0, 1, -1, 2, -2, 3, -3].map((d) => i + d).find((k) => k > 0 && k < n - 1 && !taken.has(k))
    const stations = new Map<number, Stop>()
    let last = 0
    stops.forEach((k, i) => {
      const c = Math.min(n - 1 - (stops.length - i), Math.max(last + 1, Math.round((k.s / length) * (n - 1))))
      stations.set((last = c), k)
    })
    const marks = [{ s: 0, c: 0.5 }, ...[...stations].map(([c, k]) => ({ s: Math.max(1, k.s), c: c + 0.5 })), { s: length, c: n - 0.5 }]
    const where = (v: number) => {
      const i = Math.max(1, marks.findIndex((m) => m.s >= v))
      const [a, b] = [marks[i - 1], marks[i]]
      return a.c + (b.c - a.c) * Math.min(1, Math.max(0, (v - a.s) / Math.max(0.1, b.s - a.s)))
    }
    const taken = new Set(stations.keys())
    const zebra = new Set<number>()
    for (const o of over) {
      const c = free(Math.floor(where(o)), taken)
      if (c !== undefined) zebra.add(c), taken.add(c)
    }
    const edge = (c: number, by: number, back = false) => Array.from({ length: 5 }, (_, i) => at(c + (back ? 4 - i : i) / 4)).map((x) => `${x.toFixed(1)},${(y(x) + by).toFixed(1)}`)
    return { n, at, y, w, stations, zebra, where, edge }
  }, [wide, length, stops, over])
  const [over1, setOver] = useState<string | null>(null)
  const { n, at, y, w, stations, zebra, where, edge } = row
  const here = where(s)
  // beside the number, not on it
  const x = at(here) + ([...stations.keys()].some((c) => Math.abs(c + 0.5 - here) < 0.55) ? w * 0.62 : 0)
  return (
    <svg className={`wk-path${today ? ' is-today' : ''}${night ? ' is-night' : ''}`} viewBox={`0 0 ${wide} 108`} role="group" aria-label="הדרך מהבית לבית הספר">
      {Array.from({ length: n }, (_, c) => {
        const k = stations.get(c)
        const end = c === 0 || c === n - 1
        const cls = `wk-cell${k || end ? ' is-stop' : ''}${c + 0.5 <= here ? ' is-past' : ''}${k && k.key === now ? ' is-now' : ''}`
        const m = at(c + 0.5)
        return (
          <g key={c} className={cls} {...(k ? { role: 'button', tabIndex: 0, 'aria-label': `${k.n}. ${names.get(k.key)}`, 'aria-current': k.key === now || undefined, onPointerEnter: (e: React.PointerEvent) => e.pointerType === 'mouse' && setOver(k.key), onPointerLeave: () => setOver(null), onFocus: () => setOver(k.key), onBlur: () => setOver(null), onClick: () => onStop(k.key), onKeyDown: (e: React.KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), e.stopPropagation(), onStop(k.key)) } : {})}>
            <path className="wk-slab" d={`M${edge(c, BAND).join('L')}L${edge(c, BAND + SIDE, true).join('L')}Z`} />
            <path className="wk-face" d={`M${edge(c, -BAND).join('L')}L${edge(c, BAND, true).join('L')}Z`} />
            {zebra.has(c) && [-10, -3.3, 3.4, 10].map((d) => <rect key={d} x={m - w * 0.36} width={w * 0.72} y={y(m) + d - 1.8} height={3.6} fill="#fff" />)}
            {c === 0 && <path className="wk-line" d="M-7,1 L0,-6.5 L7,1 M-5,-0.5 V7 H5 V-0.5" transform={`translate(${m} ${y(m)})`} />}
            {c === n - 1 && <path className="wk-line" d="M-5,8 V-8 M-5,-8 L7,-4.6 L-5,-1" transform={`translate(${m} ${y(m)})`} />}
            {k && (
              <g transform={`translate(${m} ${y(m)})`}>
                {/* a finger is wider than a square */}
                <rect x={-22} y={-24} width={44} height={50} fill="transparent" />
                <circle r={10.5} />
                <text y={0.5} textAnchor="middle" dominantBaseline="central">{k.n}</text>
              </g>
            )}
          </g>
        )
      })}
      <g className="wk-token" transform={`translate(${x} ${y(x) + 5})`} aria-hidden="true">
        <svg viewBox="1100 742 44 138" x={-9.5} y={-59} width={19} height={60} dangerouslySetInnerHTML={{ __html: child.svg }} />
      </g>
      {[...stations].filter(([, k]) => k.key === over1).map(([c, k]) => {
        const name = names.get(k.key) ?? ''
        const long = Math.min(wide - 16, name.length * 8.2 + 26)
        const mid = Math.min(wide - long / 2 - 4, Math.max(long / 2 + 4, at(c + 0.5)))
        return (
          <g key={k.key} className="wk-name" aria-hidden="true">
            <rect x={mid - long / 2} y={8} width={long} height={32} rx={16} />
            <path d={`M${at(c + 0.5) - 7},39 h14 l-7,8 Z`} />
            <text x={mid} y={25} textAnchor="middle" dominantBaseline="central">{name}</text>
          </g>
        )
      })}
    </svg>
  )
}
