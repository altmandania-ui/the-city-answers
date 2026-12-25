// "הסביבה": what stands around the school, as a picture. One row for a kind of place, one column for each ring of the map, and a
// sign for every place, so the count is seen and not read. A pressed row lights its places on the map.
import { useMemo } from 'react'
import type { P2, Parking, PlaceKind, Plan, PlanPlace } from './api'
import { SignIcon } from './FindMap'

const ROWS: { kind: PlaceKind; name: string }[] = [
  { kind: 'crossing', name: 'מקומות חצייה' },
  { kind: 'site', name: 'אתרי בנייה' },
  { kind: 'shop', name: 'כתובות עם חנות' },
  { kind: 'garden', name: 'גינות' },
  { kind: 'kinder', name: 'גני ילדים' },
  { kind: 'bench', name: 'ספסלים' },
  { kind: 'bollards', name: 'שורות עמודונים' },
  { kind: 'lamp', name: 'רחובות עם עמודי תאורה' },
  { kind: 'fence', name: 'גדרות' },
  { kind: 'quiet', name: 'קטעים בלי עסק' },
]
const MOST = 12 // signs in one cell; the rest is said as a number
const RINGS = [100, 200, 300]
const CENTRE: P2 = [2442, 1807]
const ringOf = (p: PlanPlace) => (p.metres <= 100 ? 0 : p.metres <= 200 ? 1 : 2)
// the map's units (server/app/geometry.py): 7.4 to a metre, the north squeezed to 0.74
const metresOf = (a: P2, b: P2) => Math.hypot((a[0] - b[0]) / 7.4, (a[1] - b[1]) / (7.4 * 0.74))

/** metres of street within 300 m of the school, by the speed that is allowed there */
function speedsOf(plan: Plan) {
  const by = new Map<number, number>()
  for (const s of plan.base.streets) {
    if (!s.kmh) continue
    for (let i = 1; i < s.line.length; i++) {
      const [a, b] = [s.line[i - 1], s.line[i]]
      const parts = Math.max(1, Math.ceil(metresOf(a, b) / 10))
      for (let j = 0; j < parts; j++) {
        const t = (j + 0.5) / parts
        if (metresOf([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], CENTRE) <= 300) by.set(s.kmh, (by.get(s.kmh) ?? 0) + metresOf(a, b) / parts)
      }
    }
  }
  return [...by].sort((a, b) => a[0] - b[0])
}
const ROAD = (kmh: number) => (kmh <= 30 ? '#CFE3CF' : kmh < 50 ? '#F3DDA0' : '#E39A8C')

export type Row = PlaceKind | 'cars'
const CarIcon = () => (
  <svg className="fs-sign" viewBox="-11 -10 22 20" aria-hidden="true">
    <rect x={-8} y={-4} width={16} height={8} rx={2.6} fill="#56657D" stroke="#2F2C2A" />
    <path d="M-3.5,-3 V3 M3,-3 V3" stroke="#fff" strokeWidth={1.8} />
  </svg>
)
type Props = { plan: Plan; parking: Parking | null; row: Row | null; setRow: (k: Row | null) => void }
export function Around({ plan, parking, row, setRow }: Props) {
  const cars = useMemo(() => {
    const far = (parking?.cars ?? []).map((c) => metresOf([(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2], CENTRE)).filter((m) => m <= 300)
    return RINGS.map((r) => far.filter((m) => m <= r && m > r - 100).length)
  }, [parking])
  const parked = cars.reduce((a, n) => a + n, 0)
  const rows = useMemo(() => ROWS.map((r) => ({ ...r, places: plan.places.filter((p) => p.kind === r.kind) })).filter((r) => r.places.length), [plan])
  const speeds = useMemo(() => speedsOf(plan), [plan])
  const street = speeds.reduce((a, [, m]) => a + m, 0)
  const fast = plan.places.some((p) => p.kind === 'crossing' && p.fast)
  return (
    <div className="fa">
      <div className="fa-heads" aria-hidden="true">
        <span />
        {RINGS.map((r, i) => (
          <span key={r}>
            <svg width={34} height={20} viewBox="-17 -13 34 20">
              {RINGS.map((q, j) => <ellipse key={q} rx={5 + j * 5} ry={(5 + j * 5) * 0.74} fill={j === i ? '#FFE84F' : 'none'} fillOpacity={0.8} stroke="#56657D" strokeWidth={j === i ? 1.4 : 0.8} />).reverse()}
              <circle r={2} fill="#56657D" />
            </svg>
            עד {r} מ׳
          </span>
        ))}
      </div>
      <ul className="fa-rows">
        {rows.map((r) => (
          <li key={r.kind}>
            <button type="button" className="fa-row" aria-pressed={row === r.kind} aria-label={`${r.name}: ${r.places.length}. ${RINGS.map((m, i) => `עד ${m} מ׳: ${r.places.filter((p) => ringOf(p) === i).length}`).join(', ')}`} onClick={() => setRow(row === r.kind ? null : r.kind)}>
              <span className="fa-name"><b>{r.places.length}</b> {r.name}</span>
              {RINGS.map((m, i) => {
                const here = r.places.filter((p) => ringOf(p) === i).sort((a, b) => Number(b.fast) - Number(a.fast))
                return (
                  <span key={m} className="fa-cell">
                    {here.slice(0, MOST).map((p) => <SignIcon key={p.id} kind={r.kind} fast={p.fast} />)}
                    {here.length > MOST && <small>+{here.length - MOST}</small>}
                  </span>
                )
              })}
            </button>
          </li>
        ))}
        {parking && parked > 0 && (
          <li>
            <button type="button" className="fa-row" aria-pressed={row === 'cars'} aria-label={`מכוניות חונות: לפחות ${parked}. ${RINGS.map((m, i) => `עד ${m} מ׳: ${cars[i]}`).join(', ')}`} onClick={() => setRow(row === 'cars' ? null : 'cars')}>
              <span className="fa-name"><b>{parked}+</b> מכוניות חונות</span>
              {cars.map((n, i) => (
                <span key={RINGS[i]} className="fa-cell is-cars">
                  {Array.from({ length: Math.round(n / 10) }, (_, k) => <CarIcon key={k} />)}
                  {n > 0 && n < 5 && <small>{n}</small>}
                </span>
              ))}
            </button>
          </li>
        )}
      </ul>
      {parking && parked > 0 && <p className="fa-key"><CarIcon /> 10 מכוניות. לפחות: מתוך צילומי האוויר של העירייה, {parking.photo} וארבע השנים שלפניה. מתחת לעצים וליד רמזורים לא רואים.</p>}
      {fast && <p className="fa-key"><SignIcon kind="crossing" fast /> חוצים רחוב של 50 קמ״ש, בלי רמזור</p>}
      {street > 0 && (
        <figure className="fa-fig">
          <figcaption>המהירות המותרת ברחובות סביב</figcaption>
          <div className="fa-road">
            {speeds.map(([kmh, m]) => (
              <span key={kmh} style={{ flexGrow: m, background: ROAD(kmh) }} title={`${kmh} קמ״ש: ${Math.round(m / 10) * 10} מ׳ של רחוב`}>{m / street > 0.09 && <b>{kmh}</b>}</span>
            ))}
          </div>
        </figure>
      )}
    </div>
  )
}
