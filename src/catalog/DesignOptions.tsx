// "אפשרויות עיצוב": one catalog detail on the real street, to scale, from above (plan) and from the side (section).
// Sizes come from the Figma file (designSpecs.ts): the street from "חתך א־א" (building front 1.0 m, sidewalk 3.0 m,
// extension at the crossing 2.2 m), the detail's heights, materials and sizes from "פרטים · הדמיה איזומטרית".
// The choices are only real numbers: sidewalk 2.4 / 4.8 m (the proposal's range, ע״י 130) and 3.0 m (the street today),
// tree pits of 1.5 m (GDCI). The paving is the existing interlocking stone (חתך א־א), with its paver count. The free path is checked against
// the rules in streetRules.ts. Each detail stands where it belongs (SPOT); only 10 and 11 are not placed by the material.
import { useId, useState } from 'react'
import { catalogItems, type CatalogItem } from './catalogData'
import { SPECS, STREET } from './designSpecs'
import { RULES, TREE_PIT, sources } from './streetRules'
import { Key, SYM, type KeyItem } from '../components/Key'
import { MODULES, PavingModule, PavingPatterns, type Paving } from './pavings'

type Place = 'fence' | 'curb'
type Choice = { width: number; trees: boolean; place: Place; paving: Paving }

const WIDTHS: { id: string; w: number; label: string }[] = [
  { id: '2.4', w: 2.4, label: '2.4 מ׳ · המינימום בהצעה' },
  { id: '3.0', w: STREET.sidewalk, label: '3.0 מ׳ · הרחוב (חתך א־א)' },
  { id: '4.8', w: 4.8, label: '4.8 מ׳ · המקסימום בהצעה' },
]
const PLACES: { id: Place; label: string }[] = [
  { id: 'fence', label: 'ליד הגדר' },
  { id: 'curb', label: 'ליד שפת המדרכה' },
]

/** wall: in the fence or the building's face · crossing: on the extension at the crossing · path: set into the paving ·
 *  road: across the road · gate / open: a detail with no size yet (open: not placed either) */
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

/** heights given in "פרטים · הדמיה איזומטרית", drawn in the section. at: on the fence line, or on the pole at the curb */
type Mark = { y0: number; y1: number; label: string; at: 'fence' | 'curb' }
const HEIGHTS: Record<number, Mark[]> = {
  1: [{ y0: 0.95, y1: 1.25, label: 'פס הזמן 95–125 ס״מ', at: 'curb' }],
  4: [{ y0: 1.05, y1: 1.15, label: 'הקיפוד, מרכז ב־1.10 מ׳', at: 'fence' }],
  7: [
    { y0: 0.95, y1: 1.15, label: 'חלון ילד 0.95–1.15', at: 'fence' },
    { y0: 1.4, y1: 1.6, label: 'חלון מבוגר 1.40–1.60', at: 'fence' },
    { y0: 0, y1: 0.15, label: 'מדרך 15 ס״מ', at: 'fence' },
  ],
}

const m = (v: number) => `${(Math.round(v * 100) / 100).toFixed(v % 1 ? (Math.round(v * 100) % 10 ? 2 : 1) : 1)} מ׳`
const L = 12 // metres of street shown in the plan
const BOX = 0.8 // a detail with no size yet: drawn dashed, not measured
const ROAD = 1.4 // only part of the lane is shown

/** Where everything is across the street, in metres from the fence line (0). */
function layout(c: Choice, spot: Spot) {
  const ext = spot === 'crossing' ? STREET.extension : 0
  const curb = c.width + ext
  const tree = c.trees ? TREE_PIT : 0
  const place: Place = spot === 'open' ? c.place : 'fence'
  const box = spot === 'gate' || spot === 'open' ? { y0: place === 'fence' ? 0 : c.width - tree - BOX, y1: place === 'fence' ? BOX : c.width - tree } : null
  // the free walking path: the sidewalk minus the tree strip (the extension at the crossing is a place to wait, not to walk)
  const w0 = 0
  const w1 = c.width - tree
  const free = Math.max(0, w1 - w0)
  return { ext, curb, tree, box, walk: [w0, w1] as const, free: Math.round(free * 100) / 100 }
}

const ink = { stroke: 'var(--ink)', vectorEffect: 'non-scaling-stroke' as const }
const Label = ({ x, y, t, cls = 'plan-label' }: { x: number; y: number; t: string; cls?: string }) => (
  <text x={x} y={y} className={cls} textAnchor="middle" style={{ direction: 'ltr', unicodeBidi: 'plaintext' }}>
    {t}
  </text>
)

/** The plan from above: building front, sidewalk, (extension), lane. y = 0 is the fence line. */
function Plan({ c, name, spot, big = false }: { c: Choice; name: string; spot: Spot; big?: boolean }) {
  const id = useId().replace(/:/g, '')
  const F = STREET.front
  const g = layout(c, spot)
  const S = c.width
  const mid = (g.walk[0] + g.walk[1]) / 2
  const two = g.free >= 1.5
  const dim = (y0: number, y1: number, t: string, red = false) => (
    <g key={t + y0}>
      <path d={`M ${L - 0.5} ${y0 + 0.05} V ${y1 - 0.05} M ${L - 0.65} ${y0 + 0.05} H ${L - 0.35} M ${L - 0.65} ${y1 - 0.05} H ${L - 0.35}`} fill="none" {...ink} stroke={red ? '#c4473a' : 'var(--ink)'} strokeWidth={big ? 1.4 : 1} />
      {big && (
        <text x={L - 0.75} y={(y0 + y1) / 2 + 0.1} className="plan-dim" textAnchor="end" style={{ direction: 'ltr', fill: red ? '#a33a2f' : undefined }}>
          {t}
        </text>
      )}
    </g>
  )
  return (
    <svg className={`plan${big ? ' is-big' : ''}`} viewBox={`0 ${-F} ${L} ${F + g.curb + ROAD}`} {...(big ? { role: 'img', 'aria-label': `מבט מלמעלה: ${name}, מדרכה ${m(S)}, מעבר פנוי ${m(g.free)}` } : { 'aria-hidden': true })}>
      <PavingPatterns id={id} />
      <rect x={0} y={-F} width={L} height={F} fill="var(--ink)" fillOpacity={0.12} />
      {big && <Label x={1.6} y={-F / 2 + 0.1} t="חזית בניין / גדר" />}
      <line x1={0} y1={0} x2={L} y2={0} {...ink} strokeWidth={2.4} />
      <rect x={0} y={0} width={L} height={S} fill={`url(#${id}-${c.paving})`} />
      {c.trees &&
        [0.4, 4.6, 8.8].map((x) => (
          <g key={x}>
            <rect x={x} y={S - TREE_PIT} width={TREE_PIT} height={TREE_PIT} fill="#cfe0bd" {...ink} strokeWidth={1} />
            <circle cx={x + TREE_PIT / 2} cy={S - TREE_PIT / 2} r={0.6} fill="var(--green)" fillOpacity={0.45} {...ink} strokeWidth={1} />
          </g>
        ))}
      {g.ext > 0 && (
        <g>
          <rect x={0} y={S} width={L} height={g.ext} fill="#dcd6cb" />
          <line x1={0} y1={S} x2={L} y2={S} {...ink} strokeWidth={1} strokeDasharray="4 3" />
        </g>
      )}
      <line x1={0} y1={g.curb} x2={L} y2={g.curb} {...ink} strokeWidth={3} />
      <rect x={0} y={g.curb} width={L} height={ROAD} fill="#8a857e" />
      {big && <Label x={1.6} y={g.curb + ROAD / 2 + 0.1} t="נתיב" cls="plan-label is-light" />}

      {spot === 'wall' && (
        <g>
          <rect x={4} y={-0.12} width={2.4} height={0.24} fill="var(--path)" {...ink} strokeWidth={1.6} />
          {big && <Label x={5.2} y={-0.3} t={name} />}
        </g>
      )}
      {spot === 'path' && (
        <g>
          {Array.from({ length: 19 }, (_, i) => 0.3 + i * 0.6).map((x) => (
            <rect key={x} x={x} y={0.9} width={0.25} height={0.25} fill="#b98a4e" {...ink} strokeWidth={0.8} />
          ))}
          {big && <Label x={5.2} y={0.75} t={name} />}
        </g>
      )}
      {spot === 'crossing' && (
        <g>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={5.6 + (i % 2) * 0.45} y={S + 0.15 + i * 0.45} width={0.4} height={0.4} fill="var(--yellow)" {...ink} strokeWidth={1} />
          ))}
          <rect x={6.6} y={S + g.ext - 0.6} width={0.4} height={0.4} fill="#e05a4f" {...ink} strokeWidth={1.2} />
          <circle cx={7.4} cy={S + g.ext - 0.3} r={0.12} fill="var(--ink)" />
          <line x1={0} y1={g.curb - 0.04} x2={L} y2={g.curb - 0.04} stroke="var(--yellow)" strokeWidth={big ? 3 : 2} vectorEffect="non-scaling-stroke" />
          {big && <Label x={3.2} y={S + g.ext / 2 + 0.1} t={name} />}
        </g>
      )}
      {g.box && (
        <g>
          <rect x={4} y={g.box.y0 + 0.05} width={2.4} height={BOX - 0.1} fill="var(--path)" fillOpacity={0.6} {...ink} strokeWidth={1.4} strokeDasharray="5 3" />
          {big && <Label x={5.2} y={(g.box.y0 + g.box.y1) / 2 + 0.1} t={`${name} (גודל לא נקבע)`} />}
        </g>
      )}
      {spot === 'road' && (
        <g>
          <rect x={5.2} y={g.curb + 0.05} width={0.22} height={ROAD - 0.1} fill="var(--path)" {...ink} strokeWidth={1.6} />
          {big && <Label x={3.4} y={g.curb + 0.55} t={name} cls="plan-label is-light" />}
        </g>
      )}

      {/* a child and an adult: side by side if there is room for two (1.5 m), one behind the other if not */}
      <circle cx={two ? 8.2 : 7.8} cy={two ? mid - 0.3 : mid} r={0.17} fill="var(--yellow)" {...ink} strokeWidth={1} />
      <circle cx={two ? 8.2 : 8.6} cy={two ? mid + 0.3 : mid} r={0.24} fill="var(--blue)" {...ink} strokeWidth={1} />
      {dim(-F, 0, m(F))}
      {c.trees ? dim(0, g.walk[1], `${m(g.free)} פנוי`, g.free < 2.4) : dim(0, S, m(S))}
      {c.trees && dim(g.walk[1], S, m(TREE_PIT))}
      {g.ext > 0 && dim(S, g.curb, m(g.ext))}
    </svg>
  )
}

/** The section: a cut across the street seen from the side, with the heights from the Figma file and the eye band. */
function Section({ c, item, spot }: { c: Choice; item: CatalogItem; spot: Spot }) {
  const g = layout(c, spot)
  const F = STREET.front
  const W = F + 4.8 + STREET.extension + 0.6 // same scale for every choice
  const H = 2.2
  const y = (h: number) => H - 0.3 - h
  const X = (d: number) => d + F // distance from the fence → svg x
  const marks = HEIGHTS[item.n] ?? []
  const kid = X(Math.max(g.walk[0] + 1.1, (g.walk[0] + g.walk[1]) / 2 - 0.2)) // clear of the labels on the fence
  return (
    <svg className="section" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`חתך: ${item.name}`}>
      {/* building / fence */}
      <rect x={0} y={y(1.9)} width={F} height={1.9} fill="var(--ink)" fillOpacity={0.12} />
      <line x1={F} y1={y(0)} x2={F} y2={y(1.9)} {...ink} strokeWidth={2} />
      {/* ground: sidewalk, extension, kerb down to the road */}
      <path d={`M 0 ${y(0)} H ${X(g.curb)} V ${y(-0.15)} H ${W}`} fill="none" {...ink} strokeWidth={2} />
      {c.trees && (
        <g>
          <line x1={X(c.width - TREE_PIT / 2)} y1={y(0)} x2={X(c.width - TREE_PIT / 2)} y2={y(1.4)} {...ink} strokeWidth={2} />
          <circle cx={X(c.width - TREE_PIT / 2)} cy={y(1.7)} r={0.4} fill="var(--green)" fillOpacity={0.4} {...ink} strokeWidth={1} />
        </g>
      )}
      {/* the eye band, 95–130 cm */}
      <rect x={0} y={y(1.3)} width={W} height={0.35} fill="var(--yellow)" fillOpacity={0.25} />
      <text x={W - 0.05} y={y(1.3) - 0.05} textAnchor="end" className="plan-label is-red">
        גובה עיניים 95–130 ס״מ [איה]
      </text>
      {/* the detail's heights, from "פרטים · הדמיה איזומטרית" */}
      {marks.map((mk) => {
        const x = mk.at === 'fence' ? F : X(g.curb) - 0.25
        return (
          <g key={mk.label}>
            <rect x={x - 0.05} y={y(mk.y1)} width={0.1} height={Math.max(0.04, mk.y1 - mk.y0)} fill="var(--path)" {...ink} strokeWidth={1.4} />
            <text x={x + 0.12} y={y((mk.y0 + mk.y1) / 2) + 0.04} className="plan-label" textAnchor="start" style={{ direction: 'ltr', unicodeBidi: 'plaintext' }}>
              {mk.label}
            </text>
          </g>
        )
      })}
      {spot === 'crossing' && <line x1={X(g.curb) - 0.25} y1={y(0)} x2={X(g.curb) - 0.25} y2={y(1.9)} {...ink} strokeWidth={2} />}
      {/* a child (about 1.15 m) and an adult (about 1.70 m) in the free path */}
      {g.free > 0.3 && (
        <g>
          <rect x={kid - 0.12} y={y(1.15)} width={0.24} height={1.15} rx={0.1} fill="var(--yellow)" {...ink} strokeWidth={1} />
          <rect x={kid + 0.35} y={y(1.7)} width={0.36} height={1.7} rx={0.13} fill="var(--blue)" {...ink} strokeWidth={1} />
        </g>
      )}
      <path d={`M ${X(g.walk[0])} ${y(-0.1)} H ${X(g.walk[1])}`} stroke={g.free < 2.4 ? '#c4473a' : 'var(--ink)'} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
      <text x={X((g.walk[0] + g.walk[1]) / 2)} y={y(-0.24)} textAnchor="middle" className="plan-label" style={{ direction: 'ltr', unicodeBidi: 'plaintext' }}>
        {`${m(g.free)} פנוי`}
      </text>
    </svg>
  )
}

/** A row of plain choice buttons, placed right above the drawing it changes. */
function Seg<T extends string>({ label, options, value, onPick }: { label: string; options: { id: T; label: string }[]; value: T; onPick: (v: T) => void }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      <span className="seg-label">{label}</span>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onPick(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** The existing paving (interlocking stone, חתך א־א): its repeating unit and how many pavers 10 m of this sidewalk takes. */
function PavingCount({ c }: { c: Choice }) {
  const md = MODULES.bond
  const perM2 = md.pieces.reduce((a, [n]) => a + n, 0) / (md.w * md.h)
  // 10 m of sidewalk; tree pits (one every 4.2 m, as drawn) are not paved; 5% more for cuts at the edges
  const pits = c.trees ? (10 / 4.2) * TREE_PIT * TREE_PIT : 0
  const paved = c.width * 10 - pits
  const total = Math.ceil(Math.round(paved * perM2 * 1.05 * 1000) / 10000) * 10 // round away float noise, then up to the next 10
  const fmt = (n: number) => n.toLocaleString('he-IL', { maximumFractionDigits: 1 })
  return (
    <details className="opt-spec opt-count-wrap">
      <summary>ריצוף: כמה אבנים</summary>
      <div className="opt-count">
      <PavingModule id="mod" paving="bond" />
      <p>
        <b>ריצוף: אבן משתלבת קיימת</b> (חתך א־א). {md.pieces.map(([n, size]) => `${n} אבנים של ${size}`).join(' + ')} ס״מ חוזרות ביחידה של {Math.round(md.w * 100)}×{Math.round(md.h * 100)}.
        <br />
        {fmt(perM2)} למ״ר · ל־10 מ׳ מדרכה של {m(c.width)}: <b>כ־{fmt(total)} אבנים</b> {c.trees ? '(בלי בורות העצים) ' : ''}
        <span className="muted">כולל 5% לחיתוכים</span>
      </p>
      </div>
    </details>
  )
}

/** the legend of the two drawings: only the symbols that are drawn for this choice */
function keyFor(c: Choice, g: ReturnType<typeof layout>): KeyItem[] {
  // the strips (חזית, נתיב, the detail, the eye band) are named inside the drawings; only the rest is here
  const k: KeyItem[] = [
    { sym: SYM.dot('var(--yellow)', 3.5), label: 'ילד' },
    { sym: SYM.dot('var(--blue)', 4.5), label: 'מבוגר' },
    { sym: SYM.paving, label: 'אבן משתלבת קיימת' },
  ]
  if (c.trees) k.push({ sym: SYM.tree, label: `בור עץ ${m(TREE_PIT)}` })
  if (c.trees && g.free < 2.4) k.push({ sym: SYM.measure(true), label: 'פחות מ־2.4 מ׳ פנויים' })
  return k
}

const SAY = (free: number) =>
  free >= 2.4 ? 'ילד ומבוגר הולכים זה לצד זה, ויש מקום לעגלה ולמי שעוקף.' : free >= 1.5 ? 'ילד ומבוגר הולכים זה לצד זה, אבל צפוף.' : 'צר: הילד והמבוגר הולכים בטור.'

export function DesignOptions({ item, onPick, onBack, compact = false }: { item: CatalogItem; onPick: (n: number) => void; onBack: () => void; compact?: boolean }) {
  const [choices, setChoices] = useState<Record<number, Choice>>({})
  const c: Choice = choices[item.n] ?? { width: STREET.sidewalk, trees: false, place: 'fence', paving: 'bond' }
  const set = (p: Partial<Choice>) => setChoices({ ...choices, [item.n]: { ...c, ...p } })
  const { spot, why } = SPOT[item.n]
  const spec = SPECS[item.n]
  const g = layout(c, spot)
  const tone = g.free >= 2.4 ? 'good' : g.free >= 1.5 ? 'ok' : 'bad'
  const widthId = WIDTHS.find((w) => w.w === c.width)!.id

  return (
    <section className="design-options" aria-labelledby="opt-title">
      {!compact && (
      <div className="opt-head">
        <button type="button" className="btn" onClick={onBack}>
          חזרה לכל הפרטים
        </button>
        <h2 id="opt-title" className="display">
          אפשרויות עיצוב: {item.name}
        </h2>
      </div>
      )}
      {!compact && (
      <ul className="opt-items" aria-label="בחירת פרט">
        {catalogItems.map((i) => (
          <li key={i.n}>
            <button type="button" aria-pressed={i.n === item.n} onClick={() => onPick(i.n)}>
              {i.n} {i.name}
            </button>
          </li>
        ))}
      </ul>
      )}

      <div className="opt-body">
        {/* the drawing, with the choices that change it right above it */}
        <div className="opt-preview">
          <div className="opt-controls">
            <Seg label="רוחב המדרכה" options={WIDTHS.map((w) => ({ id: w.id, label: w.label }))} value={widthId} onPick={(id) => set({ width: WIDTHS.find((w) => w.id === id)!.w })} />
            <Seg
              label={`עצים בשפה (בור ${m(TREE_PIT)})`}
              options={[
                { id: 'no', label: 'בלי' },
                { id: 'yes', label: 'עם עצים' },
              ]}
              value={c.trees ? 'yes' : 'no'}
              onPick={(v) => set({ trees: v === 'yes' })}
            />
            {spot === 'open' && <Seg label="איפה הפרט (לא נקבע)" options={PLACES} value={c.place} onPick={(place) => set({ place })} />}
          </div>
          <Plan c={c} name={item.name} spot={spot} big />
          <Section c={c} item={item} spot={spot} />
          <Key items={keyFor(c, g)} />
        </div>
        {/* what it means: the free path, the paving, the detail's own materials */}
        <div className="opt-side">
          <div className={`opt-verdict-box is-${tone}`} aria-live="polite">
            <p className="opt-verdict-head">
              <strong className="opt-verdict-num">{m(g.free)}</strong>
              <span>
                פנויים להליכה. <b>{SAY(g.free)}</b>
              </span>
            </p>
            <ol className="opt-ladder" aria-label="הכללים, מהרחב לצר">
              {RULES.map((r, i) => {
                const ok = g.free >= r.min
                const here = ok && i > 0 && g.free < RULES[i - 1].min
                return (
                  <li key={r.min} className={ok ? 'is-ok' : 'is-no'} title={r.text}>
                    {here && <span className="opt-here" />}
                    <span className="opt-rung">{m(r.min)}</span>
                    <span className="opt-rule">{r.short}</span>
                    <span className="opt-src">
                      {r.src.map((s) =>
                        sources[s].url ? (
                          <a key={s} href={sources[s].url} target="_blank" rel="noreferrer" title={sources[s].name}>
                            {s}
                          </a>
                        ) : (
                          <span key={s} title={sources[s].name}>
                            ע״י 130
                          </span>
                        ),
                      )}
                    </span>
                  </li>
                )
              })}
            </ol>
          </div>
          <p className="opt-where">
            <b>איפה הפרט:</b> {why}. {spot === 'gate' || spot === 'open' ? 'הגודל שלו לא נקבע, ולכן הוא לא נספר.' : 'הוא לא לוקח מהמעבר.'}
          </p>
          <details className="opt-spec">
            <summary>חומרים ומידות של הפרט</summary>
            {spec ? (
              <>
                <ul>
                  {spec.lines.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
                <p className="opt-size">מתוך ״פרטים · הדמיה איזומטרית״, {spec.from}.</p>
              </>
            ) : (
              <p className="opt-size">בפיגמה עוד אין מידות וחומרים לפרט הזה.</p>
            )}
          </details>
          <PavingCount c={c} />
        </div>
      </div>
    </section>
  )
}
