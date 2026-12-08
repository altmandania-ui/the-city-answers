// "אפשרויות עיצוב": one catalog detail on the real street, drawn to scale from above.
// Every size comes from the Figma file (designSpecs.ts): the street from "חתך א־א" (building front 1.0 m, sidewalk 3.0 m,
// the sidewalk extension at the crossing 2.2 m, lane 3.0 m), the detail's materials and sizes from "פרטים · הדמיה איזומטרית".
// Each detail stands where it belongs (SPOT). Only 10 and 11 are not placed anywhere in the material, so only they get a choice.
import { useId, useState, type ReactNode } from 'react'
import { catalogItems, type CatalogItem } from './catalogData'
import { SPECS, STREET } from './designSpecs'

type Paving = 'bond' | 'squares' | 'herringbone' | 'hex' | 'play'
type Place = 'fence' | 'curb'
type Choice = { place: Place; paving: Paving }

const PAVINGS: { id: Paving; label: string }[] = [
  { id: 'bond', label: 'אבן משתלבת (קיים)' },
  { id: 'squares', label: 'אריחים' },
  { id: 'herringbone', label: 'אדרה' },
  { id: 'hex', label: 'משושים' },
  { id: 'play', label: 'ריצוף משחק' },
]
const PLACES: { id: Place; label: string }[] = [
  { id: 'fence', label: 'ליד הגדר' },
  { id: 'curb', label: 'ליד שפת המדרכה' },
]

/** wall: in the fence or the building's face, takes no sidewalk · crossing: on the extension at the crossing ·
 *  path: set into the paving · road: across the road · gate: a strip by the school gate, size unknown · open: not placed */
type Spot = 'wall' | 'crossing' | 'path' | 'road' | 'gate' | 'open'
const SPOT: Record<number, { spot: Spot; why: string }> = {
  1: { spot: 'crossing', why: 'על הרחבת המדרכה במעבר (2.2 מ׳, חתך א־א)' },
  2: { spot: 'path', why: 'לוחות שקועים במפלס הריצוף, לאורך המדרכה' },
  3: { spot: 'wall', why: 'בגדר אתר התמ״א' },
  4: { spot: 'wall', why: 'תבליט על קיר הבניין בפנייה' },
  5: { spot: 'wall', why: 'בחזית הבניין של הדייר' },
  6: { spot: 'gate', why: 'בשער בית הספר' },
  7: { spot: 'wall', why: 'בגדר אתר התמ״א' },
  8: { spot: 'wall', why: 'על גדר בית הספר הקיימת' },
  9: { spot: 'wall', why: 'בחזית הבניין של הדייר' },
  10: { spot: 'open', why: 'המיקום לא נקבע' },
  11: { spot: 'open', why: 'המיקום לא נקבע' },
  12: { spot: 'road', why: 'סוגר את הכביש, לא את המדרכה' },
}

const m = (v: number) => `${v.toFixed(1)} מ׳`
const L = 12 // metres of street shown
const BOX = 0.8 // a detail whose size is not in the material: drawn, not measured

function Patterns({ id }: { id: string }) {
  const line = { fill: 'none', stroke: 'var(--ink)', strokeOpacity: 0.3, strokeWidth: 0.012 }
  return (
    <defs>
      <pattern id={`${id}-bond`} width={0.4} height={0.2} patternUnits="userSpaceOnUse">
        <rect width={0.4} height={0.2} fill="#e4ddd0" />
        <path d="M 0 0 H 0.4 M 0 0.1 H 0.4 M 0 0 V 0.1 M 0.2 0.1 V 0.2" {...line} />
      </pattern>
      <pattern id={`${id}-squares`} width={0.4} height={0.4} patternUnits="userSpaceOnUse">
        <rect width={0.4} height={0.4} fill="#ebe6dc" />
        <path d="M 0.4 0 L 0 0 0 0.4" {...line} />
      </pattern>
      <pattern id={`${id}-herringbone`} width={0.3} height={0.3} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width={0.3} height={0.3} fill="#f0d2c4" />
        <path d="M 0 0 H 0.15 V 0.3 M 0.15 0.15 H 0.3 M 0 0 V 0.15 H 0.3" {...line} />
      </pattern>
      <pattern id={`${id}-hex`} width={0.3} height={0.52} patternUnits="userSpaceOnUse">
        <rect width={0.3} height={0.52} fill="#ebe6dc" />
        <path d="M 0 0.087 L 0.15 0 L 0.3 0.087 L 0.3 0.26 L 0.15 0.346 L 0 0.26 Z M 0.15 0.346 V 0.52" {...line} />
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

/** The plan from above, in metres: building front, sidewalk, (extension at the crossing), lane. y = 0 is the fence line. */
function Plan({ c, name, spot, big = false }: { c: Choice; name: string; spot: Spot; big?: boolean }) {
  const id = useId().replace(/:/g, '')
  const { front: F, sidewalk: S, extension: E } = STREET
  const R = 1.4 // only part of the 3.0 m lane is shown
  const ext = spot === 'crossing' ? E : 0
  const curb = S + ext
  const ink = { stroke: 'var(--ink)', vectorEffect: 'non-scaling-stroke' as const }
  const label = (x: number, y: number, t: string, cls = 'plan-label') =>
    big && (
      <text x={x} y={y} className={cls} textAnchor="middle" style={{ direction: 'ltr', unicodeBidi: 'plaintext' }}>
        {t}
      </text>
    )
  // what the detail takes from the sidewalk (only the gate pocket and the unplaced ones take any)
  const takes = spot === 'gate' || spot === 'open' ? BOX : 0
  const boxY = spot === 'open' && c.place === 'curb' ? S - BOX : 0
  const free = S - takes
  const freeY = boxY === 0 ? takes : 0
  const dim = (y0: number, y1: number, t: string) => (
    <g key={t + y0}>
      <path d={`M ${L - 0.5} ${y0 + 0.05} V ${y1 - 0.05} M ${L - 0.65} ${y0 + 0.05} H ${L - 0.35} M ${L - 0.65} ${y1 - 0.05} H ${L - 0.35}`} fill="none" {...ink} strokeWidth={big ? 1.4 : 1} />
      {big && (
        <text x={L - 0.75} y={(y0 + y1) / 2 + 0.1} className="plan-dim" textAnchor="end" style={{ direction: 'ltr' }}>
          {t}
        </text>
      )}
    </g>
  )
  return (
    <svg className={`plan${big ? ' is-big' : ''}`} viewBox={`0 ${-F} ${L} ${F + curb + R}`} {...(big ? { role: 'img', 'aria-label': `מבט מלמעלה: ${name}` } : { 'aria-hidden': true })}>
      <Patterns id={id} />
      {/* building front 1.0 m */}
      <rect x={0} y={-F} width={L} height={F} fill="var(--ink)" fillOpacity={0.12} />
      {label(1.6, -F / 2 + 0.1, 'חזית בניין / גדר')}
      <line x1={0} y1={0} x2={L} y2={0} {...ink} strokeWidth={2.4} />
      {/* sidewalk 3.0 m, and the extension at the crossing in cast concrete */}
      <rect x={0} y={0} width={L} height={S} fill={`url(#${id}-${c.paving})`} />
      {ext > 0 && (
        <g>
          <rect x={0} y={S} width={L} height={E} fill="#dcd6cb" />
          <line x1={0} y1={S} x2={L} y2={S} {...ink} strokeWidth={1} strokeDasharray="4 3" />
          {/* the zebra crossing beyond the extension */}
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={5.2} y={curb + 0.3 + i * 0.7} width={2.6} height={0.4} fill="#fdfaeb" fillOpacity={0.85} />
          ))}
        </g>
      )}
      <line x1={0} y1={curb} x2={L} y2={curb} {...ink} strokeWidth={3} />
      <rect x={0} y={curb} width={L} height={R} fill="#8a857e" />
      {label(2.2, curb + R / 2 + 0.1, 'נתיב', 'plan-label is-light')}

      {/* the detail */}
      {spot === 'wall' && (
        <g>
          <rect x={4} y={-0.12} width={2.4} height={0.24} fill="var(--path)" {...ink} strokeWidth={1.6} />
          {label(5.2, -0.3, name)}
        </g>
      )}
      {spot === 'path' && (
        <g>
          {Array.from({ length: 19 }, (_, i) => 0.3 + i * 0.6).map((x) => (
            <rect key={x} x={x} y={1.1} width={0.25} height={0.25} fill="#b98a4e" {...ink} strokeWidth={0.8} />
          ))}
          {label(5.2, 0.95, name)}
        </g>
      )}
      {spot === 'crossing' && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={5.6 + (i % 2) * 0.45} y={S - 1.6 + i * 0.45} width={0.4} height={0.4} fill="var(--yellow)" {...ink} strokeWidth={1} />
          ))}
          <rect x={5.8} y={S + E - 0.6} width={0.4} height={0.4} fill="#e05a4f" {...ink} strokeWidth={1.2} />
          <circle cx={6.8} cy={S + E - 0.35} r={0.12} fill="var(--ink)" />
          <line x1={0} y1={curb - 0.04} x2={L} y2={curb - 0.04} stroke="var(--yellow)" strokeWidth={big ? 3 : 2} vectorEffect="non-scaling-stroke" />
          {label(3.3, S + E / 2, name)}
        </g>
      )}
      {(spot === 'gate' || spot === 'open') && (
        <g>
          <rect x={4} y={boxY + 0.05} width={2.4} height={BOX - 0.1} fill="var(--path)" {...ink} strokeWidth={1.4} strokeDasharray="5 3" />
          {label(5.2, boxY + BOX / 2 + 0.1, name)}
        </g>
      )}
      {spot === 'road' && (
        <g>
          <rect x={5.2} y={curb + 0.05} width={0.22} height={R - 0.1} fill="var(--path)" {...ink} strokeWidth={1.6} />
          {label(3.4, curb + 0.6, name, 'plan-label is-light')}
        </g>
      )}

      {/* a child and an adult side by side in the free sidewalk */}
      <circle cx={8.6} cy={freeY + free / 2 - 0.3} r={0.17} fill="var(--yellow)" {...ink} strokeWidth={1} />
      <circle cx={8.6} cy={freeY + free / 2 + 0.3} r={0.24} fill="var(--blue)" {...ink} strokeWidth={1} />
      {dim(-F, 0, m(F))}
      {dim(0, S, m(S))}
      {ext > 0 && dim(S, curb, m(E))}
    </svg>
  )
}

function Strip<T extends string>({ title, options, value, onPick, preview }: { title: string; options: { id: T; label: string }[]; value: T; onPick: (v: T) => void; preview: (v: T) => ReactNode }) {
  return (
    <section className="opt-row" aria-label={title}>
      <h4>{title}</h4>
      <ul className="opt-strip">
        {options.map((o) => (
          <li key={o.id}>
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
  const c: Choice = choices[item.n] ?? { place: 'fence', paving: 'bond' }
  const set = (p: Partial<Choice>) => setChoices({ ...choices, [item.n]: { ...c, ...p } })
  const { spot, why } = SPOT[item.n]
  const spec = SPECS[item.n]
  const say =
    spot === 'wall' || spot === 'path' || spot === 'road'
      ? `המדרכה של ${m(STREET.sidewalk)} נשארת פנויה כולה.`
      : spot === 'crossing'
        ? `הקלאס על המדרכה, ומשבצת ההמתנה על ההרחבה של ${m(STREET.extension)}, בלי לגעת בנתיבים.`
        : 'הגודל של הפרט לא נקבע, ולכן הוא מסומן בקו מקווקו.'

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
            <b>{why}.</b> {say}
          </p>
          {spec ? (
            <div className="opt-spec">
              <h4>חומרים ומידות</h4>
              <ul>
                {spec.lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
              <p className="opt-size">מתוך ״פרטים · הדמיה איזומטרית״, {spec.from}. רוחב הרחוב: ״חתך א־א״.</p>
            </div>
          ) : (
            <p className="opt-size">בפיגמה עוד אין מידות וחומרים לפרט הזה. רוחב הרחוב: ״חתך א־א״.</p>
          )}
        </div>
        <div className="opt-rows">
          {spot === 'open' && (
            <Strip title="איפה הפרט עומד (לא נקבע)" options={PLACES} value={c.place} onPick={(place) => set({ place })} preview={(place) => <Plan c={{ ...c, place }} name={item.name} spot={spot} />} />
          )}
          <Strip title="ריצוף המדרכה" options={PAVINGS} value={c.paving} onPick={(paving) => set({ paving })} preview={(paving) => <Plan c={{ ...c, paving }} name={item.name} spot={spot} />} />
        </div>
      </div>
    </section>
  )
}
