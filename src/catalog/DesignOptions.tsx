// "אפשרויות עיצוב": for every catalog detail, design options on a real sidewalk, drawn to scale in metres.
// A plan (from above) and a section (from the side) show the fence, the sidewalk, an optional strip of trees by the curb,
// the detail, and the walking path that is left. The checklist tests that path against published rules (streetRules.ts).
// The detail's real size is not in the catalog frame: its depth is a slider, marked as an assumption.
import { useId, useState, type ReactNode } from 'react'
import { catalogItems, type CatalogItem } from './catalogData'
import { CHILD_EYE, RULES, TREE_PIT, sources } from './streetRules'

type Paving = 'squares' | 'bond' | 'herringbone' | 'hex' | 'strips' | 'play'
type Place = 'fence' | 'middle' | 'curb'
type Choice = { width: number; trees: boolean; place: Place; depth: number; paving: Paving }

const WIDTHS = [1.5, 2.4, 3.5, 5]
const PLACES: { id: Place; label: string }[] = [
  { id: 'fence', label: 'צמוד לגדר' },
  { id: 'middle', label: 'באמצע המדרכה' },
  { id: 'curb', label: 'ליד שפת המדרכה' },
]
const PAVINGS: { id: Paving; label: string }[] = [
  { id: 'squares', label: 'אריחים מרובעים' },
  { id: 'bond', label: 'אבן משתלבת' },
  { id: 'herringbone', label: 'לבנים בדגם אדרה' },
  { id: 'hex', label: 'משושים' },
  { id: 'strips', label: 'בטון יצוק בפסים' },
  { id: 'play', label: 'ריצוף משחק צבעוני' },
]
const m = (v: number) => `${v.toFixed(2).replace(/\.?0+$/, '')} מ׳`

/** Where everything sits across the sidewalk, from the fence (0) to the curb (width), in metres. */
function layout(c: Choice) {
  const treeStrip = c.trees ? TREE_PIT : 0
  const walkTo = c.width - treeStrip // the walking area ends where the tree strip begins
  const d = Math.min(c.depth, c.width)
  // the detail stands by the fence, in the middle of the walking area, or by the curb (inside the tree strip if there is one)
  const y0 = c.place === 'fence' ? 0 : c.place === 'middle' ? Math.max(0, (walkTo - d) / 2) : c.width - d
  const y1 = y0 + d
  // free bands of the walking area that the detail does not cover
  const bands: [number, number][] = []
  if (y0 > 0) bands.push([0, Math.min(y0, walkTo)])
  if (y1 < walkTo) bands.push([Math.max(y1, 0), walkTo])
  if (!bands.length) bands.push([0, 0])
  const walk = bands.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a))
  const clear = Math.max(0, walk[1] - walk[0])
  return { treeStrip, walkTo, y0, y1, walk, clear: Math.round(clear * 100) / 100 }
}

const SAY = {
  good: () => 'ילד ומבוגר הולכים זה לצד זה, ונשאר מקום לעגלה ולמי שעוקף.',
  ok: () => 'ילד ומבוגר הולכים זה לצד זה, אבל צפוף.',
  bad: (c: number) => (c >= 1.1 ? 'צר: הילד והמבוגר הולכים בטור.' : 'צר מדי: לא עומד בתקנות הנגישות.'),
}

function grade(clear: number) {
  const met = RULES.find((r) => clear >= r.min)
  const tone: keyof typeof SAY = clear >= 2.4 ? 'good' : clear >= 1.5 ? 'ok' : 'bad'
  return { met, tone }
}

function Patterns({ id }: { id: string }) {
  const line = { fill: 'none', stroke: 'var(--ink)', strokeOpacity: 0.35, strokeWidth: 0.012 }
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

const L = 10 // metres of street shown
const ROAD = 1.3
const FRONT = 0.45

/** The plan, from above, in metres. */
function Plan({ c, name, big = false }: { c: Choice; name: string; big?: boolean }) {
  const id = useId().replace(/:/g, '')
  const g = layout(c)
  const v = grade(g.clear)
  const H = FRONT + c.width + ROAD // same scale in every plan: a wider sidewalk makes a taller drawing
  const ink = { stroke: 'var(--ink)', vectorEffect: 'non-scaling-stroke' as const }
  const dx = 2.9 // where the detail starts along the street
  const len = 1.6 // the detail's length along the street, as drawn
  const midY = (g.walk[0] + g.walk[1]) / 2
  const side = g.clear >= 1.5
  return (
    <svg className={`plan${big ? ' is-big' : ''}`} viewBox={`0 ${-FRONT} ${L} ${H}`} {...(big ? { role: 'img', 'aria-label': `מבט מלמעלה: ${name}` } : { 'aria-hidden': true })}>
      <Patterns id={id} />
      <rect x={0} y={-FRONT} width={L} height={FRONT} fill="var(--ink)" fillOpacity={0.14} />
      <line x1={0} y1={0} x2={L} y2={0} {...ink} strokeWidth={2.2} />
      <rect x={0} y={0} width={L} height={c.width} fill={`url(#${id}-${c.paving})`} />
      {c.trees && (
        <g>
          <rect x={0} y={c.width - g.treeStrip} width={L} height={g.treeStrip} fill="#dfe9d3" />
          {[0.3, 7.8].map((x) => (
            <g key={x}>
              <rect x={x} y={c.width - TREE_PIT} width={TREE_PIT} height={TREE_PIT} fill="#cfe0bd" {...ink} strokeWidth={1} />
              <circle cx={x + TREE_PIT / 2} cy={c.width - TREE_PIT / 2} r={0.85} fill="var(--green)" fillOpacity={0.35} {...ink} strokeWidth={1} />
            </g>
          ))}
        </g>
      )}
      <line x1={0} y1={c.width} x2={L} y2={c.width} {...ink} strokeWidth={3} />
      <rect x={0} y={c.width} width={L} height={ROAD} fill="#8a857e" />
      <line x1={0.3} y1={c.width + 0.75} x2={L - 0.3} y2={c.width + 0.75} stroke="#fdfaeb" strokeWidth={0.06} strokeDasharray="0.6 0.45" />
      {/* the detail */}
      <rect x={dx} y={g.y0} width={len} height={g.y1 - g.y0} fill="var(--path)" {...ink} strokeWidth={1.6} />
      {big && (
        <foreignObject x={dx} y={g.y0} width={len} height={Math.max(0.3, g.y1 - g.y0)}>
          <div className="plan-foot">{name}</div>
        </foreignObject>
      )}
      {/* the clear path and its width */}
      {g.clear > 0.05 && (
        <g>
          <line x1={L - 0.55} y1={g.walk[0] + 0.04} x2={L - 0.55} y2={g.walk[1] - 0.04} stroke={v.tone === 'bad' ? '#c4473a' : 'var(--ink)'} strokeWidth={big ? 1.8 : 1.2} vectorEffect="non-scaling-stroke" />
          <path fill="none" d={`M ${L - 0.7} ${g.walk[0] + 0.18} L ${L - 0.55} ${g.walk[0] + 0.04} L ${L - 0.4} ${g.walk[0] + 0.18} M ${L - 0.7} ${g.walk[1] - 0.18} L ${L - 0.55} ${g.walk[1] - 0.04} L ${L - 0.4} ${g.walk[1] - 0.18}`} {...ink} stroke={v.tone === 'bad' ? '#c4473a' : 'var(--ink)'} strokeWidth={big ? 1.8 : 1.2} />
          {big && (
            <text x={L - 0.8} y={midY + 0.1} className="plan-dim" textAnchor="end" style={{ direction: 'ltr' }}>
              {m(g.clear)}
            </text>
          )}
          {/* a child and an adult walking past: side by side if there is room for two (1.5 m), one behind the other if not */}
          {side ? (
            <>
              <circle cx={6.8} cy={midY - 0.32} r={0.17} fill="var(--yellow)" {...ink} strokeWidth={1} />
              <circle cx={6.8} cy={midY + 0.3} r={0.24} fill="var(--blue)" {...ink} strokeWidth={1} />
            </>
          ) : (
            <>
              <circle cx={6.4} cy={midY} r={Math.min(0.17, g.clear / 2)} fill="var(--yellow)" {...ink} strokeWidth={1} />
              <circle cx={7.1} cy={midY} r={Math.min(0.24, g.clear / 2)} fill="var(--blue)" {...ink} strokeWidth={1} />
            </>
          )}
        </g>
      )}
      {big && (
        <g className="plan-scale">
          <text x={L - 0.15} y={-0.15} textAnchor="end" className="plan-label">
            גדר / קו הבניין
          </text>
          <text x={L - 0.15} y={c.width + 0.45} textAnchor="end" className="plan-label is-light">
            כביש
          </text>
          {/* scale bar: 0–1–2 m */}
          <g transform={`translate(0.25 ${c.width + ROAD - 0.3})`}>
            <rect x={0} y={0} width={1} height={0.08} fill="#fdfaeb" />
            <rect x={1} y={0} width={1} height={0.08} fill="var(--ink)" />
            <text x={2.1} y={0.1} className="plan-label is-light" textAnchor="start">
              2 מ׳
            </text>
          </g>
        </g>
      )}
    </svg>
  )
}

/** The section: a cut across the sidewalk, seen from the side, in metres. Heights of the details are not known, so the
 *  detail is drawn as a dashed box; the line that matters is the child's eye level, 95 cm (Urban95). */
function Section({ c, name }: { c: Choice; name: string }) {
  const g = layout(c)
  const W = 5.9
  const H = 2.55
  const ink = { stroke: 'var(--ink)', vectorEffect: 'non-scaling-stroke' as const }
  const kerb = 0.15
  const y = (h: number) => H - 0.45 - h // height above the sidewalk → svg y
  const midX = (g.walk[0] + g.walk[1]) / 2
  return (
    <svg className="section" viewBox={`-0.5 0 ${W + 0.5} ${H}`} role="img" aria-label={`חתך: ${name}, מדרכה ${m(c.width)}, מעבר פנוי ${m(g.clear)}`}>
      {/* the fence */}
      <rect x={-0.5} y={y(2)} width={0.5} height={2} fill="var(--ink)" fillOpacity={0.14} {...ink} strokeWidth={1.2} />
      {/* sidewalk and road */}
      <path d={`M 0 ${y(0)} H ${c.width} V ${y(-kerb)} H ${W}`} fill="none" {...ink} strokeWidth={2} />
      <rect x={0} y={y(0)} width={c.width} height={0.08} fill="#e4ddd0" />
      {c.trees && (
        <g>
          <line x1={c.width - TREE_PIT / 2} y1={y(0)} x2={c.width - TREE_PIT / 2} y2={y(1.5)} {...ink} strokeWidth={2} />
          <circle cx={c.width - TREE_PIT / 2} cy={y(1.75)} r={0.45} fill="var(--green)" fillOpacity={0.35} {...ink} strokeWidth={1} />
        </g>
      )}
      {/* the detail: footprint known (the slider), height not */}
      <rect x={g.y0} y={y(1.1)} width={g.y1 - g.y0} height={1.1} fill="var(--path)" fillOpacity={0.55} {...ink} strokeWidth={1.2} strokeDasharray="5 4" />
      {/* the child's eye level */}
      <line x1={-0.5} y1={y(CHILD_EYE)} x2={W} y2={y(CHILD_EYE)} stroke="#c4473a" strokeWidth={1.2} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
      <text x={W - 0.05} y={y(CHILD_EYE) - 0.06} textAnchor="end" className="plan-label is-red">
        95 ס״מ: גובה העיניים של ילד בן 3 (Urban95)
      </text>
      {/* people in the clear path, to scale */}
      {g.clear > 0.2 && (
        <g>
          <rect x={midX - 0.13} y={y(0.95)} width={0.26} height={0.95} rx={0.1} fill="var(--yellow)" {...ink} strokeWidth={1} />
          {g.clear >= 1.5 && <rect x={midX + 0.25} y={y(1.7)} width={0.4} height={1.7} rx={0.14} fill="var(--blue)" {...ink} strokeWidth={1} />}
        </g>
      )}
      {/* the clear width */}
      <path d={`M ${g.walk[0]} ${y(-0.12)} H ${g.walk[1]}`} stroke="#c4473a" strokeWidth={1.4} vectorEffect="non-scaling-stroke" />
      <text x={midX} y={y(-0.24) + 0.08} textAnchor="middle" className="plan-label">
        {m(g.clear)} פנוי
      </text>
    </svg>
  )
}

function Strip<T extends string | number | boolean>({
  title,
  options,
  value,
  onPick,
  preview,
  disabled,
}: {
  title: string
  options: { id: T; label: string }[]
  value: T
  onPick: (v: T) => void
  preview: (v: T) => ReactNode
  disabled?: (v: T) => boolean
}) {
  return (
    <section className="opt-row" aria-label={title}>
      <h4>{title}</h4>
      <ul className="opt-strip">
        {options.map((o) => (
          <li key={String(o.id)}>
            <button type="button" className="opt" aria-pressed={value === o.id} onClick={() => onPick(o.id)} disabled={disabled?.(o.id)}>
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
  const c: Choice = choices[item.n] ?? { width: 2.4, trees: false, place: 'fence', depth: 0.6, paving: 'squares' }
  const set = (p: Partial<Choice>) => setChoices({ ...choices, [item.n]: { ...c, ...p } })
  const g = layout(c)
  const v = grade(g.clear)
  const fits = (w: number, trees: boolean) => !trees || w - TREE_PIT >= 0.89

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
          <Plan c={c} name={item.name} big />
          <Section c={c} name={item.name} />
          <div className={`opt-verdict-box is-${v.tone}`} aria-live="polite">
            <p className="opt-verdict-head">
              <strong className="opt-verdict-num">{m(g.clear)}</strong>
              <span>
                פנויים להליכה. <b>{SAY[v.tone](g.clear)}</b>
              </span>
            </p>
            {/* a ladder of the rules, widest at the top; the pink line is where this design stands */}
            <ol className="opt-ladder" aria-label="הכללים, מהרחב לצר">
              {RULES.map((r, i) => {
                const ok = g.clear >= r.min
                const here = ok && (i === 0 || g.clear < RULES[i - 1].min)
                return (
                  <li key={r.min} className={ok ? 'is-ok' : 'is-no'} title={r.text}>
                    {here && i > 0 && <span className="opt-here">כאן: {m(g.clear)}</span>}
                    <span className="opt-rung">{m(r.min)}</span>
                    <span className="opt-rule">{r.short}</span>
                    <span className="opt-src">
                      {r.src.map((s) => (
                        <a key={s} href={sources[s].url} target="_blank" rel="noreferrer" title={sources[s].name}>
                          {s}
                        </a>
                      ))}
                    </span>
                  </li>
                )
              })}
              {g.clear < RULES[RULES.length - 1].min && <li className="opt-here-row"><span className="opt-here">כאן: {m(g.clear)}</span></li>}
            </ol>
          </div>
        </div>
        <div className="opt-rows">
          <Strip
            title="רוחב המדרכה"
            options={WIDTHS.map((w) => ({ id: w, label: m(w) }))}
            value={c.width}
            onPick={(width) => set({ width, trees: fits(width, c.trees) ? c.trees : false })}
            preview={(width) => <Plan c={{ ...c, width, trees: fits(width, c.trees) && c.trees }} name={item.name} />}
          />
          <Strip
            title={`רצועת עצים ליד שפת המדרכה (בור עץ ${m(TREE_PIT)} לפחות, GDCI)`}
            options={[
              { id: false, label: 'בלי עצים' },
              { id: true, label: 'עם עצים' },
            ]}
            value={c.trees}
            onPick={(trees) => set({ trees })}
            disabled={(trees) => !fits(c.width, trees)}
            preview={(trees) => <Plan c={{ ...c, trees: trees && fits(c.width, trees) }} name={item.name} />}
          />
          <Strip title="איפה הפרט עומד" options={PLACES} value={c.place} onPick={(place) => set({ place })} preview={(place) => <Plan c={{ ...c, place }} name={item.name} />} />
          <label className="opt-depth">
            <span>
              עומק הפרט: <strong>{m(c.depth)}</strong> <span className="muted">(הנחה: המידה לא מופיעה בקטלוג)</span>
            </span>
            <input type="range" min={0.2} max={1.5} step={0.1} value={c.depth} onChange={(e) => set({ depth: Number(e.target.value) })} />
          </label>
          <Strip title="ריצוף" options={PAVINGS} value={c.paving} onPick={(paving) => set({ paving })} preview={(paving) => <Plan c={{ ...c, paving }} name={item.name} />} />
        </div>
      </div>
      <p className="opt-note">
        שרטוט בקנה מידה, במטרים. המידות של הכללים מהמקורות (לחצו על שם המקור); עומק הפרט והגובה שלו בחתך הם הנחה, כי הקטלוג לא נותן מידות.
      </p>
    </section>
  )
}
