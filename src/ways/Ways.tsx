// The sidewalks by their width, and the two kinds of crossing, drawn the same way on every map of the site.
import { memo, useMemo, useState, type ReactElement } from 'react'
import { EDGES, layOn, place, type Fit, type Level, type P2, type Street, type Ways } from './data'
import { LampSign } from './Lamps'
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

/** the lamps that say a crossing has a light, around 0,0 in screen pixels */
const Lamps = () => (
  <>
    <rect x={-3.1} y={-5.2} width={6.2} height={10.4} rx={2} fill={INK} stroke={PAPER} strokeWidth={1} />
    <circle cy={-2.3} r={1.7} fill="#FF6A55" />
    <circle cy={2.3} r={1.7} fill="#6FD37A" />
  </>
)
/** a crossing as a sign around 0,0, for a list or where nobody knows from where to where it goes: bars on white, or bars on black and lamps */
export const CrossingSign = ({ lit }: { lit: boolean }): ReactElement => (
  <>
    <rect x={-10} y={-4.5} width={20} height={9} fill={lit ? INK : '#fff'} stroke={INK} strokeWidth={1.2} />
    {[-8, -4, 0, 4].map((x) => <rect key={x} x={x + 1} y={-3.2} width={lit ? 2 : 1.6} height={6.4} fill={lit ? '#fff' : INK} />)}
    {lit && <g transform="translate(12.5 0)"><Lamps /></g>}
  </>
)
export const ShopSign = () => <path d="M-6,-1 H6 V6 H-6 Z M-7.5,-1 L-5,-6.5 H5 L7.5,-1 Z M-1.6,6 V2 H1.6 V6" fill="#fff" stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />

const HALF = 2 // metres: half of how wide a painted crossing is
/** one crossing as it lies on the road, from kerb to kerb: its body, its bars, and where its lamps stand. From far away it is drawn a
 *  little wider and longer than it is, so that its bars can still be told apart; its middle and its direction stay true */
function lay({ ends, lit }: { ends: [P2, P2]; lit: boolean }, fit: Fit, s: number, small: boolean) {
  const [a, b] = ends
  const unit = (Math.hypot(fit.a, fit.b) + Math.hypot(fit.c, fit.d)) / 2 / s // pixels in a metre
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  const u: P2 = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
  const mid: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const l = Math.max(long, (small ? 10 : 13) / unit) / 2
  const w = Math.max(HALF, (small ? 2.8 : 3.8) / unit)
  const at = (along: number, side: number) => place(fit, [mid[0] + u[0] * along - u[1] * side, mid[1] + u[1] * along + u[0] * side])
  const quad = (from: number, to: number, side: number) => `M${[at(from, -side), at(to, -side), at(to, side), at(from, side)].map((p) => p.map((n) => n.toFixed(1)).join(',')).join('L')}Z`
  const n = Math.max(3, Math.round((2 * l) / Math.max(1.2, 3.4 / unit)))
  const step = (2 * l) / n
  const thick = lit ? 0.25 : 0.19 // without a light the white leads, with one the black does
  let bars = ''
  for (let i = 0; i < n; i++) bars += quad(-l + (i + 0.5 - thick) * step, -l + (i + 0.5 + thick) * step, w * 0.8)
  return { body: quad(-l, l, w), bars, lamps: at(l + 3.4 / unit, 0) }
}
/** every crossing, lying across its street: whoever looks sees from which side to which side one crosses */
export const Crossings = memo(function Crossings({ ways, fit, s, small = false }: { ways: Ways; fit: Fit; s: number; small?: boolean }) {
  const drawn = useMemo(() => {
    const of = (lit: boolean) => {
      const all = ways.crossings.flatMap((c) => (c.lit === lit && c.ends ? [lay({ ends: c.ends, lit }, fit, s, small)] : []))
      return { lit, body: all.map((x) => x.body).join(''), bars: all.map((x) => x.bars).join(''), lamps: lit ? all.map((x) => x.lamps) : [] }
    }
    return [of(false), of(true)]
  }, [ways, fit, s, small])
  const k = s * (small ? 0.75 : 1)
  return (
    <g className="wy-crossings" pointerEvents="none" aria-hidden="true">
      {drawn.map((d) => (
        <g key={String(d.lit)}>
          <path d={d.body} fill={d.lit ? INK : '#fff'} stroke={INK} strokeWidth={1.1 * s} strokeLinejoin="round" />
          <path d={d.bars} fill={d.lit ? '#fff' : INK} />
          {d.lamps.map(([x, y], i) => <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k})`}><Lamps /></g>)}
        </g>
      ))}
      {ways.crossings.filter((c) => !c.ends).map((c, i) => {
        const [x, y] = place(fit, c.at)
        return <g key={i} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k * 0.75})`}><CrossingSign lit={c.lit} /></g>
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
/** the lamps in the legend. `some`: this map has any; `ours`: the list is the city of Tel Aviv's */
export type LampsKey = { on: boolean; set: (on: boolean) => void; some: boolean; wall: boolean; ours: boolean }
/** the legend of these marks, the same strip under every map. The two headings switch their marks on and off.
 *  `widths` false: the crossings are here, and nobody has the widths (a city outside Tel Aviv). `folds`: it starts as one button */
export function WaysKey({ shown, set, lamps, widths = true, folds }: { shown: Shown; set: (s: Shown) => void; lamps: LampsKey; widths?: boolean; folds?: boolean }) {
  const [open, setOpen] = useState(!folds)
  if (!open) return <button type="button" className="wy-open" aria-expanded={false} onClick={() => setOpen(true)}><i /><i /><i />מקרא: מדרכות, מעברי חצייה ותאורה</button>
  return (
    <section className="wy-key" aria-label="מקרא: מדרכות, מעברי חצייה ותאורה">
      <div className="wy-part">
        <button type="button" aria-pressed={shown.walks} disabled={!widths} onClick={() => set({ ...shown, walks: !shown.walks })}>רוחב מדרכה</button>
        {widths ? (
          <ul className={shown.walks ? '' : 'is-off'}>
            {WIDTHS.map((w) => <li key={w.level}><svg width="24" height="12" aria-hidden="true"><line x1="0" y1="6" x2="24" y2="6" stroke={w.colour} strokeWidth={w.px + 1.4} /></svg>{w.name}</li>)}
            <li><svg width="24" height="12" aria-hidden="true"><line x1="0" y1="6" x2="24" y2="6" stroke={UNKNOWN} strokeWidth="1.6" strokeDasharray="2 3" /></svg>לא נמדד</li>
          </ul>
        ) : (
          <p>אין לעיר הזאת נתון פתוח</p>
        )}
      </div>
      <div className="wy-part">
        <button type="button" aria-pressed={shown.crossings} onClick={() => set({ ...shown, crossings: !shown.crossings })}>מעבר חצייה</button>
        <ul className={shown.crossings ? '' : 'is-off'}>
          <li><svg width="31" height="16" viewBox="-13 -8 31 16" aria-hidden="true"><CrossingSign lit /></svg>עם רמזור</li>
          <li><svg width="24" height="16" viewBox="-12 -8 24 16" aria-hidden="true"><CrossingSign lit={false} /></svg>בלי רמזור</li>
        </ul>
      </div>
      <div className="wy-part">
        <button type="button" aria-pressed={lamps.on && lamps.some} disabled={!lamps.some} onClick={() => lamps.set(!lamps.on)}>עמודי תאורה</button>
        {lamps.some ? (
          <ul className={lamps.on ? '' : 'is-off'}>
            <li><svg width="12" height="18" viewBox="-6 -15 12 18" aria-hidden="true"><LampSign /></svg>עמוד</li>
            {lamps.wall && <li><svg width="12" height="12" viewBox="-6 -6 12 12" aria-hidden="true"><LampSign wall /></svg>פנס על קיר</li>}
          </ul>
        ) : (
          <p>לא מסומנים במפה כאן</p>
        )}
      </div>
      <details className="wy-how">
        <summary>איך יודעים?</summary>
        <div>
          <p>כל מעבר מצויר לרוחב הכביש: חוצים לאורך הסימן, מקצה לקצה.</p>
          {widths && <p>רוחב המדרכה נמדד בתצלום האוויר של העירייה מ־2026, מגבול המגרש עד שפת הכביש. עצים ושביל אופניים על המדרכה נכללים. ייתכן הפרש של חצי מטר, וליד אתרי בנייה גם יותר.</p>}
          <p>{widths ? 'המעברים: מ־OpenStreetMap ומהפסים שנראים בתצלום. ' : 'המעברים: מ־OpenStreetMap, ואולי חסרים. הכיוון לפי הרחוב, והאורך משוער. '}בלי רמזור: לא מצאנו נתון על רמזור.</p>
          {lamps.some && <p>{lamps.ours ? 'עמודי התאורה: מהרשימה של עיריית תל אביב־יפו, 27.12.2026. עמודי חשמל בלי פנס לא נכללים.' : 'עמודי התאורה: מ־OpenStreetMap או מה־GIS של העירייה, ואולי חסרים.'}</p>}
        </div>
      </details>
      {folds && <button type="button" className="wy-close" aria-label="לסגור את המקרא" onClick={() => setOpen(false)}>×</button>}
    </section>
  )
}
