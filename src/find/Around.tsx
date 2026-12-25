// "הסביבה": what stands around the school, as a picture. Every place is one small sign, set at its distance from the
// school: the same rings as the map, pulled straight. A sign and its place on the map light each other.
import { useMemo } from 'react'
import type { P2, Parking, PlaceKind, Plan, PlanPlace } from './api'
import { Answer, Answers, Ask, over, pointed, type Board, type Key } from './Facts'
import { Sign, SignIcon } from './FindMap'

const NAME: Partial<Record<PlaceKind, string>> = {
  crossing: 'מקומות חצייה',
  site: 'אתרי בנייה',
  shop: 'כתובות עם חנות',
  garden: 'גינות',
  kinder: 'גני ילדים',
  bench: 'ספסלים',
  bollards: 'שורות עמודונים',
  lamp: 'רחובות עם עמודי תאורה',
  fence: 'גדרות',
  quiet: 'קטעים בלי עסק',
}
/** the same, for one */
const ONE: Partial<Record<PlaceKind, string>> = { crossing: 'מקום חצייה', site: 'אתר בנייה', shop: 'כתובת עם חנות', garden: 'גינה', kinder: 'גן ילדים', bench: 'ספסל', bollards: 'שורת עמודונים', lamp: 'רחוב עם עמודי תאורה', fence: 'גדר', quiet: 'קטע בלי עסק' }
const RINGS = [100, 200, 300]
const FIRST = 6 // the places an open answer names before "עוד"
const CENTRE: P2 = [2442, 1807]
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
export const ROAD = (kmh: number) => (kmh <= 30 ? '#A9CDAA' : kmh < 50 ? '#EFCB6B' : '#DD8574')

// ---------- the line: 300 metres, the school at its left end ----------
const W = 236
const H = 42
const X0 = 12
const at = (m: number) => X0 + (Math.min(m, 300) / 300) * (W - X0 - 4)
/** signs on the line, piled where they are close */
function piled<T extends { metres: number }>(list: T[]) {
  const step = (W - X0 - 4) / 26
  const bins = new Map<number, T[]>()
  for (const p of [...list].sort((a, b) => a.metres - b.metres)) {
    const i = Math.min(25, Math.floor((at(p.metres) - X0) / step))
    bins.set(i, [...(bins.get(i) ?? []), p])
  }
  return [...bins].flatMap(([i, ps]) => {
    const up = Math.min(8.6, 30 / Math.max(1, ps.length - 1))
    return ps.map((p, j) => ({ p, x: X0 + (i + 0.5) * step, y: H - 7 - j * up }))
  })
}
function Mark({ kind, fast }: { kind: PlaceKind | 'cars'; fast?: boolean | null }) {
  switch (kind) {
    case 'crossing':
      return <>{fast && <circle r={5} fill="#fdfaeb" stroke="#C4473A" strokeWidth={1.6} />}{[-2.7, -0.6, 1.5].map((x) => <rect key={x} x={x} y={-2.8} width={1.2} height={5.6} fill="#2F2C2A" />)}</>
    case 'site':
      return <rect x={-3.2} y={-2.8} width={6.4} height={5.6} fill="#F7D9D2" stroke="#C4473A" strokeWidth={1} strokeDasharray="1.8 1.1" />
    case 'shop':
      return <path d="M-2.6,-0.4 H2.6 V3 H-2.6 Z M-3.3,-0.4 L-2.3,-3 H2.3 L3.3,-0.4 Z" fill="#fff" stroke="#2F2C2A" strokeWidth={0.9} strokeLinejoin="round" />
    case 'garden':
      return <circle r={3} fill="#DCE7DA" stroke="#5F7F58" strokeWidth={1.2} />
    case 'kinder':
      return <circle r={2.7} fill="#fff" stroke="#56657D" strokeWidth={1.3} />
    case 'quiet':
      return <line x1={-3.4} x2={3.4} stroke="#2F2C2A" strokeWidth={1.6} strokeDasharray="2.6 1.6" />
    case 'cars':
      return <rect x={-3.6} y={-1.9} width={7.2} height={3.8} rx={1.3} fill="#56657D" />
    default:
      return <g transform="scale(0.6)"><Sign kind={kind} /></g>
  }
}
function Line({ b, kind, list }: { b: Board; kind: PlaceKind | 'cars'; list: { id?: string; metres: number; fast?: boolean | null }[] }) {
  return (
    <svg className="fq-line" viewBox={`0 0 ${W} ${H}`}>
      {RINGS.map((m) => <line key={m} x1={at(m)} x2={at(m)} y1={4} y2={H} stroke="#C9C3B8" strokeWidth={0.8} />)}
      <line x1={X0} x2={W} y1={H - 1.5} y2={H - 1.5} stroke="#8A847A" strokeWidth={1} />
      <path d={`M1,${H - 1.5} V${H - 8} H5 V${H - 11} H10 V${H - 1.5} Z`} fill="#9AA6B6" stroke="#56657D" strokeWidth={0.8} strokeLinejoin="round" />
      {/* the lit one is drawn last, over its pile */}
      {piled(list).sort((p, q) => Number(b.lit === `${kind}/${p.p.id}`) - Number(b.lit === `${kind}/${q.p.id}`)).map(({ p, x, y }, i) => {
        const key: Key | null = p.id ? `${kind}/${p.id}` : null
        const hot = key !== null && b.lit === key
        return (
          <g key={p.id ?? i} transform={`translate(${x} ${y})`} {...(key ? { onPointerMove: over(b, key), onPointerLeave: () => b.point(kind) } : {})}>
            <rect x={-4.3} y={-4} width={8.6} height={8} fill="transparent" />
            {hot && <circle r={6.4} fill="#FFE84F" stroke="#2F2C2A" strokeWidth={1} />}
            <g transform="scale(1.22)"><Mark kind={kind} fast={p.fast} /></g>
          </g>
        )
      })}
    </svg>
  )
}
/** the line's own numbers, once for every question. A ring pointed at is lit on the map */
const Rings = ({ b }: { b: Board }) => (
  <span className="fq-rings">
    {RINGS.map((m) => (
      <button key={m} type="button" style={{ left: `${(at(m) / W) * 100}%` }} aria-label={`עד ${m} מ׳`} aria-pressed={b.pin === `ring/${m}`} className={b.lit === `ring/${m}` ? 'is-lit' : undefined} onClick={(e) => b.press(`ring/${m}`, e.currentTarget)} {...pointed(b, `ring/${m}`)}>{m === 300 ? `${m} מ׳` : m}</button>
    ))}
  </span>
)

type Props = { plan: Plan; parking: Parking | null; b: Board; labelOf: (p: PlanPlace) => string | null; /** whether the catalog has something for such a place */ fits: (p: PlanPlace) => boolean; onOpen: (id: string) => void; all: boolean; onAll: () => void }
export function Around({ plan, parking, b, labelOf, fits, onOpen, all, onAll }: Props) {
  const cars = useMemo(() => (parking?.cars ?? []).map((c) => metresOf([(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2], CENTRE)).filter((m) => m <= 300).sort((x, y) => x - y), [parking])
  const speeds = useMemo(() => speedsOf(plan), [plan])
  const street = speeds.reduce((a, [, m]) => a + m, 0)
  const main = [...speeds].sort((x, y) => y[1] - x[1])[0]
  const by = (kind: PlaceKind) => plan.places.filter((p) => p.kind === kind).sort((x, y) => x.metres - y.metres)

  const kind = (k: PlaceKind) => {
    const list = by(k)
    if (!list.length) return null
    const picked = list.find((p) => b.pin === `${k}/${p.id}`)
    const shown = all ? list : list.slice(0, FIRST)
    if (picked && !shown.includes(picked)) shown.push(picked)
    const fast = list.filter((p) => p.fast).length
    return (
      <Answer key={k} b={b} k={k} n={list.length} words={(list.length === 1 ? ONE : NAME)[k]} say={RINGS.map((m) => `עד ${m} מ׳: ${list.filter((p) => p.metres <= m).length}`).join(', ')} draw={<Line b={b} kind={k} list={list} />}>
        {fast > 0 && <p className="fq-red"><SignIcon kind="crossing" fast /><b>{fast}</b> ברחוב של 50 קמ״ש, בלי רמזור</p>}
        <div className="fq-chips">
          {shown.map((p) => (
            <button key={p.id} type="button" className={`fq-chip${b.lit === `${k}/${p.id}` ? ' is-lit' : ''}${p.fast ? ' is-red' : ''}`} data-fig={`${k}/${p.id}`} aria-pressed={p === picked} onClick={(e) => b.press(`${k}/${p.id}`, e.currentTarget)} {...pointed(b, `${k}/${p.id}`)}>
              {[labelOf(p) ?? (p.title !== ONE[k] && list.some((q) => q.title !== p.title) ? p.title : null), `${p.metres} מ׳`].filter(Boolean).join(' · ')}
            </button>
          ))}
          {shown.length < list.length && <button type="button" className="fq-chip is-more" onClick={onAll}>עוד {list.length - shown.length}</button>}
        </div>
        {picked && (
          <p className="fq-picked">
            <b>{picked.title}</b>
            {picked.body && <span>{picked.body}</span>}
            {fits(picked) && <button type="button" className="fs-link" data-chip={picked.id} onClick={() => onOpen(picked.id)}>מה מתאים כאן</button>}
          </p>
        )}
      </Answer>
    )
  }
  const ask = (title: string, answers: React.ReactNode[], rings = true) => (answers.some(Boolean) ? <Ask title={title} aside={rings ? <Rings b={b} /> : undefined}><Answers>{answers}</Answers></Ask> : null)

  return (
    <div className="fq-board">
      {ask('איך חוצים כאן', [
        kind('crossing'),
        street > 0 && (
          <Answer key="speed" b={b} k="speed" n={main[0]} words={main[1] / street > 0.5 ? 'קמ״ש ברוב הרחובות' : 'קמ״ש, הנפוץ ברחובות'} say={speeds.map(([kmh, m]) => `${kmh} קמ״ש: ${Math.round(m / 10) * 10} מ׳ של רחוב`).join(', ')} draw={
            <span className="fq-road">
              {speeds.map(([kmh, m]) => (
                <i key={kmh} style={{ flexGrow: m, background: ROAD(kmh) }} className={b.lit === `speed/${kmh}` ? 'is-lit' : undefined} onPointerMove={over(b, `speed/${kmh}`)} onPointerLeave={() => b.point('speed')}>{m / street > 0.1 ? kmh : ''}</i>
              ))}
            </span>
          }>
            <p>המהירות המותרת ברחובות סביב</p>
            <div className="fq-chips">
              {speeds.map(([kmh, m]) => (
                <button key={kmh} type="button" className={`fq-chip${b.lit === `speed/${kmh}` ? ' is-lit' : ''}`} aria-pressed={b.pin === `speed/${kmh}`} onClick={(e) => b.press(`speed/${kmh}`, e.currentTarget)} {...pointed(b, `speed/${kmh}`)}>
                  <i style={{ background: ROAD(kmh) }} />{kmh} קמ״ש · {(Math.round(m / 10) * 10).toLocaleString('he')} מ׳ של רחוב
                </button>
              ))}
            </div>
          </Answer>
        ),
        parking && cars.length > 0 && (
          <Answer key="cars" b={b} k="cars" n={`${cars.length}+`} words="מכוניות חונות" say={`לפחות. ${RINGS.map((m) => `עד ${m} מ׳: ${cars.filter((x) => x <= m).length}`).join(', ')}`} draw={<Line b={b} kind="cars" list={cars.filter((_, i) => i % 10 === 5 || cars.length < 10).map((metres) => ({ metres }))} />}>
            {cars.length >= 10 && <p className="fq-red"><svg className="fs-sign" viewBox="-11 -10 22 20" aria-hidden="true"><g transform="scale(2)"><Mark kind="cars" /></g></svg>10 מכוניות</p>}
            <p className="fq-note">לפחות: מתוך צילומי האוויר של העירייה, {parking.photo} וארבע השנים שלפניה. מתחת לעצים וליד רמזורים לא רואים.</p>
          </Answer>
        ),
      ])}
      {ask('מה יש מסביב', [kind('shop'), kind('garden'), kind('kinder'), kind('bench'), kind('lamp'), kind('bollards'), kind('fence')])}
      {ask('מה מפריע בדרך', [kind('site'), kind('quiet')])}
    </div>
  )
}
