// The sidewalks by their width, and the two kinds of crossing, drawn the same way on every map of the site.
import { memo, useMemo, useState, type ReactElement } from 'react'
import { EDGES, layOn, place, type Fit, type Level, type Street, type Ways } from './data'
import './ways.css'

const INK = '#2F2C2A'
const PAPER = '#fdfaeb'
/** each class has its own colour and its own thickness, so the two say the same thing */
export const WIDTHS: { level: Level; colour: string; metres: number; px: number; name: string }[] = [
  { level: 1, colour: '#C2264B', metres: 1.6, px: 2.2, name: `עד ${EDGES[0]} מ׳` },
  { level: 2, colour: '#E9A820', metres: 2.7, px: 3.4, name: `${EDGES[0]} עד ${EDGES[1]} מ׳` },
  { level: 3, colour: '#1F7F8C', metres: 4.2, px: 5, name: `יותר מ־${EDGES[1]} מ׳` },
]
const UNKNOWN = '#8A857D'

/** `s`: how many units of the drawing one pixel of the screen is. `street`: a street whose own drawn sidewalks carry the lines */
export const Sidewalks = memo(function Sidewalks({ ways, fit, s, street }: { ways: Ways; fit: Fit; s: number; street?: Street }) {
  const paths = useMemo(() => {
    const d = ['', '', '', '']
    for (const w of ways.walks) {
      const line = w.line.map((p) => place(fit, p))
      d[w.level] += `M${(street ? layOn(street, line) : line).map((p) => p.map((n) => n.toFixed(1)).join(',')).join('L')}`
    }
    return d
  }, [ways, fit, street])
  const unit = (Math.hypot(fit.a, fit.b) + Math.hypot(fit.c, fit.d)) / 2
  return (
    <g className="wy-walks" fill="none" strokeLinejoin="round" pointerEvents="none" aria-hidden="true">
      <path d={paths[0]} stroke={UNKNOWN} strokeWidth={1.4 * s} strokeDasharray={`${1.6 * s} ${3 * s}`} />
      {[...WIDTHS].reverse().map((w) => <path key={w.level} d={paths[w.level]} stroke={w.colour} strokeWidth={Math.max(w.metres * unit, w.px * s)} />)}
    </g>
  )
})

/** a crossing, drawn around 0,0 in screen pixels: bars on white; with a light, bars on black and its two lamps beside them */
export const CrossingSign = ({ lit }: { lit: boolean }): ReactElement =>
  lit ? (
    <>
      <rect x={-10} y={-6.5} width={20} height={13} rx={2.6} fill={INK} stroke={PAPER} strokeWidth={1.2} />
      {[-7, -3.6, -0.2].map((x) => <rect key={x} x={x} y={-4} width={1.9} height={8} fill="#fff" />)}
      <circle cx={6} cy={-2.7} r={2.1} fill="#FF6A55" />
      <circle cx={6} cy={2.7} r={2.1} fill="#6FD37A" />
    </>
  ) : (
    <>
      <rect x={-7.5} y={-6} width={15} height={12} rx={2.6} fill="#fff" stroke={INK} strokeWidth={1.3} />
      {[-4.7, -1, 2.7].map((x) => <rect key={x} x={x} y={-3.6} width={2} height={7.2} fill={INK} />)}
    </>
  )
export const ShopSign = () => <path d="M-6,-1 H6 V6 H-6 Z M-7.5,-1 L-5,-6.5 H5 L7.5,-1 Z M-1.6,6 V2 H1.6 V6" fill="#fff" stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />

/** every crossing, at one size on the screen */
export const Crossings = memo(function Crossings({ ways, fit, s, small }: { ways: Ways; fit: Fit; s: number; small?: boolean }) {
  const k = s * (small ? 0.62 : 0.85)
  return (
    <g className="wy-crossings" pointerEvents="none" aria-hidden="true">
      {[...ways.crossings].sort((a, b) => Number(a.lit) - Number(b.lit)).map((c, i) => {
        const [x, y] = place(fit, c.at)
        return <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k})`}><CrossingSign lit={c.lit} /></g>
      })}
    </g>
  )
})
/** a shop with its name under it; `toward`: near an edge of the map the name stands beside the sign, on the inner side */
export function NamedShop({ x, y, s, name, toward }: { x: number; y: number; s: number; name: string; toward?: 'left' | 'right' }) {
  return (
    <g className="wy-shop" transform={`translate(${x} ${y}) scale(${s})`}>
      <circle r={11} fill={PAPER} stroke={INK} strokeWidth={1.2} />
      <ShopSign />
      <text x={toward === 'left' ? -15 : toward === 'right' ? 15 : 0} y={toward ? 4.5 : 23} textAnchor={toward === 'left' ? 'start' : toward === 'right' ? 'end' : 'middle'} fontSize={12.5} fontWeight={600} fill={INK} stroke={PAPER} strokeWidth={3.6} paintOrder="stroke" strokeLinejoin="round" direction="rtl">{name}</text>
    </g>
  )
}

export type Shown = { walks: boolean; crossings: boolean }
export const ALL: Shown = { walks: true, crossings: true }
/** the legend of these marks, the same on every map. The two headings switch their marks on and off.
 *  `ways` null: the crossings are here, and nobody has the widths (a city outside Tel Aviv) */
export function WaysKey({ shown, set, widths = true, folds }: { shown: Shown; set: (s: Shown) => void; widths?: boolean; /** over a small map it starts as one button */ folds?: boolean }) {
  const [open, setOpen] = useState(!folds)
  if (!open) return <button type="button" className="wy-open" aria-expanded={false} onClick={() => setOpen(true)}><i /><i /><i />מדרכות ומעברים</button>
  return (
    <section className="wy-key" aria-label="מקרא: מדרכות ומעברי חצייה">
      {folds && <button type="button" className="wy-close" aria-label="לסגור את המקרא" onClick={() => setOpen(false)}>×</button>}
      <button type="button" aria-pressed={shown.walks} disabled={!widths} onClick={() => set({ ...shown, walks: !shown.walks })}>רוחב מדרכה</button>
      {widths ? (
        <ul className={shown.walks ? '' : 'is-off'}>
          {WIDTHS.map((w) => <li key={w.level}><svg width="26" height="12" aria-hidden="true"><line x1="1" y1="6" x2="25" y2="6" stroke={w.colour} strokeWidth={w.px + 1.4} /></svg>{w.name}</li>)}
          <li><svg width="26" height="12" aria-hidden="true"><line x1="1" y1="6" x2="25" y2="6" stroke={UNKNOWN} strokeWidth="1.6" strokeDasharray="2 3" /></svg>לא נמדד</li>
        </ul>
      ) : (
        <p>אין לעיר הזאת נתון פתוח</p>
      )}
      <button type="button" aria-pressed={shown.crossings} onClick={() => set({ ...shown, crossings: !shown.crossings })}>מעבר חצייה</button>
      <ul className={shown.crossings ? '' : 'is-off'}>
        <li><svg width="26" height="16" viewBox="-13 -8 26 16" aria-hidden="true"><CrossingSign lit /></svg>עם רמזור</li>
        <li><svg width="26" height="16" viewBox="-13 -8 26 16" aria-hidden="true"><CrossingSign lit={false} /></svg>בלי רמזור</li>
      </ul>
      <details className="wy-how">
        <summary>איך יודעים?</summary>
        {widths && <p>הרוחב נמדד בתצלום האוויר של העירייה מ־2026, מגבול המגרש עד שפת הכביש. עצים ושביל אופניים על המדרכה נכללים. ייתכן הפרש של חצי מטר, וליד אתרי בנייה גם יותר.</p>}
        <p>{widths ? 'המעברים: מ־OpenStreetMap ומהפסים שנראים בתצלום. ' : 'המעברים: מ־OpenStreetMap, ואולי חסרים. '}בלי רמזור: לא מצאנו נתון על רמזור.</p>
      </details>
    </section>
  )
}
