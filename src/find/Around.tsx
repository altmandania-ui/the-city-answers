// "הסביבה": what stands around the school, as a picture. Every place is one small sign, set at its distance from the
// school: the same rings as the map, pulled straight. A sign and its place on the map light each other.
import { useMemo } from 'react'
import type { P2, Parking, PlaceKind, Plan, PlanPlace } from './api'
import { Answer, Answers, pointed, type Board } from './Facts'
import { SignIcon } from './FindMap'
import { Thing } from '../components/Things'

const NAME: Partial<Record<PlaceKind, string>> = {
  crossing: 'מעברים',
  site: 'בנייה',
  shop: 'חנויות',
  garden: 'גינות',
  kinder: 'גנים',
  bench: 'ספסלים',
  bollards: 'עמודונים',
  lamp: 'תאורה',
  fence: 'גדרות',
  quiet: 'בלי עסק',
}
/** the same, for one */
const ONE: Partial<Record<PlaceKind, string>> = { crossing: 'מעבר', site: 'בנייה', shop: 'חנות', garden: 'גינה', kinder: 'גן', bench: 'ספסל', bollards: 'עמודונים', lamp: 'תאורה', fence: 'גדר', quiet: 'בלי עסק' }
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

/** how far to look: the map's own three rings, one of them chosen. Every count answers it, and the ring is lit on the map */
function Reach({ b, reach, onReach }: { b: Board; reach: number; onReach: (m: number) => void }) {
  return (
    <div className="fq-reach" role="group" aria-label="עד כמה רחוק מבית הספר">
      {RINGS.map((m) => (
        <button key={m} type="button" aria-label={`עד ${m} מ׳`} aria-pressed={reach === m} onClick={() => onReach(m)} {...pointed(b, `ring/${m}`)}>
          <svg viewBox="-30 -19 60 38" aria-hidden="true">
            {[...RINGS].reverse().map((q) => <ellipse key={q} rx={q * 0.093} ry={q * 0.058} fill={q === m ? '#FBE58B' : q < m ? '#FBE58B' : 'none'} stroke={q === m ? '#2F2C2A' : '#B9B2A7'} strokeWidth={q === m ? 1.8 : 1} />)}
            <path d="M-4,3 V-2 L0,-5 L4,-2 V3 Z" fill="#7E8EA5" stroke="#56657D" strokeWidth={0.8} />
          </svg>
          {m} מ׳
        </button>
      ))}
    </div>
  )
}

type Props = { reach: number; setReach: (m: number) => void; plan: Plan; parking: Parking | null; b: Board; labelOf: (p: PlanPlace) => string | null; /** whether the catalog has something for such a place */ fits: (p: PlanPlace) => boolean; onOpen: (id: string) => void; all: boolean; onAll: () => void }
const ORDER: PlaceKind[] = ['shop', 'garden', 'site', 'kinder', 'bench', 'lamp', 'bollards', 'fence', 'quiet']
export function Around({ reach, setReach, plan, parking, b, labelOf, fits, onOpen, all, onAll }: Props) {
  const cars = useMemo(() => (parking?.cars ?? []).map((c) => metresOf([(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2], CENTRE)).filter((m) => m <= 300).sort((x, y) => x - y), [parking])
  const speeds = useMemo(() => speedsOf(plan), [plan])
  const street = speeds.reduce((a, [, m]) => a + m, 0)
  const near = cars.filter((m) => m <= reach)
  const main = [...speeds].sort((x, y) => y[1] - x[1])[0]
  const by = (kind: PlaceKind) => plan.places.filter((p) => p.kind === kind).sort((x, y) => x.metres - y.metres)

  const kind = (k: PlaceKind) => {
    if (!by(k).length) return null
    const list = by(k).filter((p) => p.metres <= reach || b.pin === `${k}/${p.id}`)
    const picked = list.find((p) => b.pin === `${k}/${p.id}`)
    const shown = all ? list : list.slice(0, FIRST)
    if (picked && !shown.includes(picked)) shown.push(picked)
    const fast = list.filter((p) => p.fast).length
    return (
      <Answer key={k} b={b} k={k} n={list.length} words={(list.length === 1 ? ONE : NAME)[k]} say={RINGS.map((m) => `עד ${m} מ׳: ${list.filter((p) => p.metres <= m).length}`).join(', ')} draw={<Thing kind={k} />}>
        {k === 'shop' && <p className="fq-note">כתובות עם חנות</p>}
        {k === 'quiet' && <p className="fq-note">קטעי רחוב בלי עסק</p>}
        {k === 'lamp' && <p className="fq-note">רחובות עם עמודי תאורה</p>}
        {k === 'bollards' && <p className="fq-note">שורות עמודונים</p>}
        {fast > 0 && <p className="fq-red"><SignIcon kind="crossing" fast /><b>{fast}</b> ברחוב של 50 קמ״ש, בלי רמזור</p>}
        <div className="fq-chips">
          {shown.map((p) => (
            <button key={p.id} type="button" className={`fq-chip${b.lit === `${k}/${p.id}` ? ' is-lit' : ''}${p.fast ? ' is-red' : ''}`} data-fig={`${k}/${p.id}`} aria-pressed={p === picked} onClick={(e) => b.press(`${k}/${p.id}`, e.currentTarget)} {...pointed(b, `${k}/${p.id}`)}>
              {[labelOf(p) ?? (list.some((q) => q.title !== p.title) ? p.title : null), `${p.metres} מ׳`].filter(Boolean).join(' · ')}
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
  return (
    <div className="fq-board">
      <Reach b={b} reach={reach} onReach={(m) => (setReach(m), b.pin !== `ring/${m}` && b.press(`ring/${m}`))} />
      <Answers look="things">
        {kind('crossing')}
        {street > 0 && (
          <Answer key="speed" b={b} k="speed" n={main[0]} words="קמ״ש" say={speeds.map(([kmh, m]) => `${kmh} קמ״ש: ${Math.round(m / 10) * 10} מ׳ של רחוב`).join(', ')} draw={<Thing kind="speed" kmh={main[0]} />}>
            <span className="fq-road">
              {speeds.map(([kmh, m]) => (
                <i key={kmh} style={{ flexGrow: m, background: ROAD(kmh) }} className={b.lit === `speed/${kmh}` ? 'is-lit' : undefined} {...pointed(b, `speed/${kmh}`)}>{m / street > 0.1 ? kmh : ''}</i>
              ))}
            </span>
            <p>{main[1] / street > 0.5 ? `${main[0]} קמ״ש ברוב הרחובות` : `${main[0]} קמ״ש, המהירות הנפוצה ברחובות`}</p>
            <div className="fq-chips">
              {speeds.map(([kmh, m]) => (
                <button key={kmh} type="button" className={`fq-chip${b.lit === `speed/${kmh}` ? ' is-lit' : ''}`} aria-pressed={b.pin === `speed/${kmh}`} onClick={(e) => b.press(`speed/${kmh}`, e.currentTarget)} {...pointed(b, `speed/${kmh}`)}>
                  <i style={{ background: ROAD(kmh) }} />{kmh} קמ״ש · {(Math.round(m / 10) * 10).toLocaleString('he')} מ׳ של רחוב
                </button>
              ))}
            </div>
          </Answer>
        )}
        {parking && cars.length > 0 && (
          <Answer key="cars" b={b} k="cars" n={near.length ? `${near.length}+` : 0} words="מכוניות" say={`לפחות. ${RINGS.map((m) => `עד ${m} מ׳: ${cars.filter((x) => x <= m).length}`).join(', ')}`} draw={<Thing kind="cars" />}>
            <p className="fq-note">לפחות: מתוך צילומי האוויר של העירייה, {parking.photo} וארבע השנים שלפניה. מתחת לעצים וליד רמזורים לא רואים.</p>
          </Answer>
        )}
        {ORDER.map(kind)}
      </Answers>
    </div>
  )
}
