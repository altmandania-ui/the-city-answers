// "אפשרויות עיצוב": a simple, to-scale plan of one catalog detail on the sidewalk.
// Only the project's own numbers are used (content/project.md and the 1:20 sheet):
//  – the walking strip is 2.4–4.8 m [ע״י 130], and it stays whole;
//  – each detail stands where it belongs (SPOT): in the fence, at the curb, painted in the path, or across the road;
//  – the detail's own sizes, where the proposal gives them. Where it does not, that is said, not invented.
import { useId, useState, type ReactNode } from 'react'
import { catalogItems, type CatalogItem } from './catalogData'

type Paving = 'squares' | 'bond' | 'herringbone' | 'hex' | 'strips' | 'play'
type Place = 'fence' | 'curb'
type Choice = { walk: number; place: Place; paving: Paving }

/** the walking strip, from the project: 2.4–4.8 m [ע״י 130] */
const WALKS = [2.4, 3.6, 4.8]
const PLACES: { id: Place; label: string }[] = [
  { id: 'fence', label: 'ליד הגדר' },
  { id: 'curb', label: 'ליד שפת המדרכה' },
]

/** Where each detail stands, from what it is. Only 10 and 11 are not placed by the proposal, so only they get a choice.
 *  fence: in the fence or the building line · curb: at the crossing · path: painted inside the walking strip ·
 *  road: closes the road, not the sidewalk · open: not decided */
type Spot = Place | 'path' | 'road' | 'open'
const SPOT: Record<number, { spot: Spot; why: string }> = {
  1: { spot: 'curb', why: 'במעבר: "הקו נגמר במשבצות קלאס לפני שפת המדרכה" [הצעה שלנו]' },
  2: { spot: 'path', why: 'על המדרכה עצמה: "פס על המדרכה יוצא מפתח הבניין" [הצעה שלנו]' },
  3: { spot: 'fence', why: 'בגדר אתר התמ״א' },
  4: { spot: 'fence', why: 'בפנייה, צמוד לקיר, כמו בציור בקטלוג' },
  5: { spot: 'fence', why: 'בקיר הבניין של הדייר' },
  6: { spot: 'fence', why: 'בשער בית הספר, בקו הגדר' },
  7: { spot: 'fence', why: 'בגדר אתר התמ״א' },
  8: { spot: 'fence', why: 'בשער בית הספר, בקו הגדר' },
  9: { spot: 'fence', why: 'בקיר הבניין של הדייר' },
  10: { spot: 'open', why: 'המיקום על המדרכה לא נקבע בהצעה' },
  11: { spot: 'open', why: 'המיקום על המדרכה לא נקבע בהצעה' },
  12: { spot: 'road', why: 'סוגר את הכביש, לא את המדרכה: "רחוב השער סגור 07:30–08:15"' },
}
const PAVINGS: { id: Paving; label: string }[] = [
  { id: 'squares', label: 'אריחים' },
  { id: 'bond', label: 'אבן משתלבת' },
  { id: 'herringbone', label: 'אדרה' },
  { id: 'hex', label: 'משושים' },
  { id: 'strips', label: 'בטון בפסים' },
  { id: 'play', label: 'ריצוף משחק' },
]

/** the detail's sizes as the proposal states them, word for word, with their source */
const SIZES: Record<number, string> = {
  4: 'דמות בגובה 1.1 מטר [הצעה שלנו]',
  7: 'חלון ילד, פוליקרבונט 30×40; חלון מבוגר, ומדרך 15 ס״מ [פרטים 1:20]',
  9: 'נישת דייר 15×15 [פרטים 1:20]',
}

const m = (v: number) => `${String(v).replace(/\.0$/, '')} מ׳`
const L = 10 // metres of street shown
const BAND = 0.7 // the strip the detail stands in, drawn only, not measured
const FRONT = 0.4
const ROAD = 1.2

function Patterns({ id }: { id: string }) {
  const line = { fill: 'none', stroke: 'var(--ink)', strokeOpacity: 0.3, strokeWidth: 0.012 }
  return (
    <defs>
      <pattern id={`${id}-squares`} width={0.4} height={0.4} patternUnits="userSpaceOnUse">
        <rect width={0.4} height={0.4} fill="#ebe6dc" />
        <path d="M 0.4 0 L 0 0 0 0.4" {...line} />
      </pattern>
      <pattern id={`${id}-bond`} width={0.4} height={0.2} patternUnits="userSpaceOnUse">
        <rect width={0.4} height={0.2} fill="#e4ddd0" />
        <path d="M 0 0 H 0.4 M 0 0.1 H 0.4 M 0 0 V 0.1 M 0.2 0.1 V 0.2" {...line} />
      </pattern>
      <pattern id={`${id}-herringbone`} width={0.3} height={0.3} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width={0.3} height={0.3} fill="#f0d2c4" />
        <path d="M 0 0 H 0.15 V 0.3 M 0.15 0.15 H 0.3 M 0 0 V 0.15 H 0.3" {...line} />
      </pattern>
      <pattern id={`${id}-hex`} width={0.3} height={0.52} patternUnits="userSpaceOnUse">
        <rect width={0.3} height={0.52} fill="#ebe6dc" />
        <path d="M 0 0.087 L 0.15 0 L 0.3 0.087 L 0.3 0.26 L 0.15 0.346 L 0 0.26 Z M 0.15 0.346 V 0.52" {...line} />
      </pattern>
      <pattern id={`${id}-strips`} width={1.2} height={6} patternUnits="userSpaceOnUse">
        <rect width={1.2} height={6} fill="#f4f1ea" />
        <path d="M 1.2 0 V 6" {...line} strokeWidth={0.02} />
      </pattern>
      <pattern id={`${id}-play`} width={0.8} height={0.8} patternUnits="userSpaceOnUse">
        <rect width={0.8} height={0.8} fill="#f4f1ea" />
        <rect width={0.4} height={0.4} fill="var(--chalk0)" />
        <rect x={0.4} y={0.4} width={0.4} height={0.4} fill="var(--chalk1)" />
        <rect x={0.4} width={0.4} height={0.4} fill="var(--chalk2)" />
        <path d="M 0.8 0 L 0 0 0 0.8 M 0.4 0 V 0.8 M 0 0.4 H 0.8" {...line} />
      </pattern>
    </defs>
  )
}

/** The plan, from above, in metres: fence, the detail's strip, the walking strip, curb, road. */
function Plan({ c, name, spot, big = false }: { c: Choice; name: string; spot: Spot; big?: boolean }) {
  const id = useId().replace(/:/g, '')
  const place: Place = spot === 'fence' || spot === 'curb' ? spot : c.place
  const band = spot === 'path' || spot === 'road' ? 0 : BAND // these take no strip of the sidewalk
  const W = c.walk + band
  const bandY = place === 'fence' ? 0 : c.walk
  const walkY = place === 'fence' ? band : 0
  const ink = { stroke: 'var(--ink)', vectorEffect: 'non-scaling-stroke' as const }
  const mid = walkY + c.walk / 2
  const boxW = Math.max(2.2, name.length * 0.17 + 0.5) // drawn, not measured: wide enough for the name
  return (
    <svg
      className={`plan${big ? ' is-big' : ''}`}
      viewBox={`0 ${-FRONT} ${L} ${FRONT + W + ROAD}`}
      {...(big ? { role: 'img', 'aria-label': `מבט מלמעלה: ${name}, רצועת הליכה ${m(c.walk)}` } : { 'aria-hidden': true })}
    >
      <Patterns id={id} />
      <rect x={0} y={-FRONT} width={L} height={FRONT} fill="var(--ink)" fillOpacity={0.14} />
      <line x1={0} y1={0} x2={L} y2={0} {...ink} strokeWidth={2.2} />
      <rect x={0} y={0} width={L} height={W} fill={`url(#${id}-${c.paving})`} />
      {/* the detail: a strip beside the walking strip, a line painted inside it, or (below) a gate across the road */}
      {band > 0 && (
        <g>
          <rect x={0} y={bandY} width={L} height={BAND} fill="var(--ink)" fillOpacity={0.07} />
          <rect x={4.5 - boxW / 2} y={bandY + 0.08} width={boxW} height={BAND - 0.16} fill="var(--path)" {...ink} strokeWidth={1.6} />
          {big && (
            <text x={4.5} y={bandY + BAND / 2 + 0.09} className="plan-label" textAnchor="middle" style={{ direction: 'ltr', unicodeBidi: 'plaintext' }}>
              {name}
            </text>
          )}
        </g>
      )}
      {spot === 'path' && (
        <g>
          <rect x={0} y={walkY + c.walk * 0.32 - 0.15} width={L} height={0.3} fill="var(--path)" {...ink} strokeWidth={1.2} />
          {[1, 2.6, 4.2, 5.8, 7.4].map((x) => (
            <rect key={x} x={x} y={walkY + c.walk * 0.32 - 0.15} width={0.3} height={0.3} fill="var(--accent)" />
          ))}
          {big && (
            <text x={3.4} y={walkY + c.walk * 0.32 - 0.25} className="plan-label" textAnchor="middle" style={{ direction: 'ltr', unicodeBidi: 'plaintext' }}>
              {name}
            </text>
          )}
        </g>
      )}
      <line x1={0} y1={W} x2={L} y2={W} {...ink} strokeWidth={3} />
      <rect x={0} y={W} width={L} height={ROAD} fill="#8a857e" />
      <line x1={0.3} y1={W + 0.6} x2={L - 0.3} y2={W + 0.6} stroke="#fdfaeb" strokeWidth={0.06} strokeDasharray="0.6 0.45" />
      {spot === 'road' && (
        <g>
          <rect x={4.4} y={W + 0.05} width={0.22} height={ROAD - 0.1} fill="var(--path)" {...ink} strokeWidth={1.6} />
          {big && (
            <text x={2.6} y={W + 0.42} className="plan-label is-light" textAnchor="middle" style={{ direction: 'ltr', unicodeBidi: 'plaintext' }}>
              {name}
            </text>
          )}
        </g>
      )}
      {/* the walking strip, kept whole, with a child and an adult walking side by side */}
      <path
        d={`M ${L - 0.7} ${walkY + 0.16} L ${L - 0.55} ${walkY + 0.03} L ${L - 0.4} ${walkY + 0.16} M ${L - 0.55} ${walkY + 0.03} V ${walkY + c.walk - 0.03} M ${L - 0.7} ${walkY + c.walk - 0.16} L ${L - 0.55} ${walkY + c.walk - 0.03} L ${L - 0.4} ${walkY + c.walk - 0.16}`}
        fill="none"
        {...ink}
        strokeWidth={big ? 1.8 : 1.2}
      />
      <circle cx={7} cy={mid - 0.3} r={0.17} fill="var(--yellow)" {...ink} strokeWidth={1} />
      <circle cx={7} cy={mid + 0.3} r={0.24} fill="var(--blue)" {...ink} strokeWidth={1} />
      {big && (
        <g>
          <text x={L - 0.8} y={mid + 0.1} className="plan-dim" textAnchor="end" style={{ direction: 'ltr' }}>
            {m(c.walk)}
          </text>
          <text x={L - 0.15} y={-0.12} textAnchor="end" className="plan-label">
            גדר / קו הבניין
          </text>
          <text x={L - 0.15} y={W + 0.4} textAnchor="end" className="plan-label is-light">
            כביש
          </text>
        </g>
      )}
    </svg>
  )
}

function Strip<T extends string | number>({
  title,
  options,
  value,
  onPick,
  preview,
}: {
  title: string
  options: { id: T; label: string }[]
  value: T
  onPick: (v: T) => void
  preview: (v: T) => ReactNode
}) {
  return (
    <section className="opt-row" aria-label={title}>
      <h4>{title}</h4>
      <ul className="opt-strip">
        {options.map((o) => (
          <li key={String(o.id)}>
            <button type="button" className="opt" aria-pressed={value === o.id} onClick={() => onPick(o.id)}>
              {preview(o.id)}
              <span>{o.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function DesignOptions({ item, onPick, onBack }: { item: CatalogItem; onPick: (n: number) => void; onBack: () => void }) {
  const [choices, setChoices] = useState<Record<number, Choice>>({})
  const c: Choice = choices[item.n] ?? { walk: 2.4, place: 'fence', paving: 'squares' }
  const set = (p: Partial<Choice>) => setChoices({ ...choices, [item.n]: { ...c, ...p } })
  const { spot, why } = SPOT[item.n]
  const say =
    spot === 'path'
      ? 'הקו מסומן בתוך רצועת ההליכה ולא תופס ממנה רוחב.'
      : spot === 'road'
        ? 'השער סוגר את הכביש, והמדרכה נשארת פתוחה.'
        : `הפרט עומד ${PLACES.find((p) => p.id === (spot === 'open' ? c.place : spot))!.label}, מחוץ לרצועה.`

  return (
    <section className="design-options" aria-labelledby="opt-title">
      <div className="opt-head">
        <button type="button" className="btn" onClick={onBack}>
          חזרה לכל הפרטים
        </button>
        <h2 id="opt-title" className="display">
          אפשרויות עיצוב: {item.name}
        </h2>
      </div>
      <ul className="opt-items" aria-label="בחירת פרט">
        {catalogItems.map((i) => (
          <li key={i.n}>
            <button type="button" aria-pressed={i.n === item.n} onClick={() => onPick(i.n)}>
              {i.n} {i.name}
            </button>
          </li>
        ))}
      </ul>

      <div className="opt-body">
        <div className="opt-preview">
          <Plan c={c} name={item.name} spot={spot} big />
          <p className="opt-say" aria-live="polite">
            רצועת הליכה של <strong>{m(c.walk)}</strong>. {say}
          </p>
          <p className="opt-size">איפה: {why}</p>
          <p className="opt-size">{SIZES[item.n] ? `מידות מההצעה: ${SIZES[item.n]}` : 'המידות של הפרט עוד לא נקבעו בהצעה.'}</p>
        </div>
        <div className="opt-rows">
          <Strip
            title="רוחב רצועת ההליכה (2.4–4.8 מ׳, לפי ההצעה)"
            options={WALKS.map((w) => ({ id: w, label: m(w) }))}
            value={c.walk}
            onPick={(walk) => set({ walk })}
            preview={(walk) => <Plan c={{ ...c, walk }} name={item.name} spot={spot} />}
          />
          {spot === 'open' && (
            <Strip title="איפה הפרט עומד (לא נקבע בהצעה)" options={PLACES} value={c.place} onPick={(place) => set({ place })} preview={(place) => <Plan c={{ ...c, place }} name={item.name} spot={spot} />} />
          )}
          <Strip title="ריצוף" options={PAVINGS} value={c.paving} onPick={(paving) => set({ paving })} preview={(paving) => <Plan c={{ ...c, paving }} name={item.name} spot={spot} />} />
        </div>
      </div>
    </section>
  )
}
