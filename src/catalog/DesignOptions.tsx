// "אפשרויות עיצוב": for every catalog detail, a scrollable strip of design options to compare side by side.
// The drawings are plan views (from above) of one stretch of sidewalk: the fence line, the sidewalk, the curb and the road.
// What changes: how wide the sidewalk is, where the detail stands on it, and what it is paved with.
// These are sketches for discussion, not Aya's material: widths are relative, with no measurements.
import { useId, useState, type ReactNode } from 'react'
import { catalogItems, type CatalogItem } from './catalogData'

type Width = 'narrow' | 'regular' | 'wide'
type Place = 'fence' | 'middle' | 'curb'
type Paving = 'squares' | 'herringbone' | 'hex' | 'strips' | 'bond' | 'play'
type Choice = { width: Width; place: Place; paving: Paving }

const WIDTHS: { id: Width; label: string; depth: number }[] = [
  { id: 'narrow', label: 'מדרכה צרה', depth: 78 },
  { id: 'regular', label: 'מדרכה רגילה', depth: 118 },
  { id: 'wide', label: 'מדרכה רחבה', depth: 168 },
]
const PLACES: { id: Place; label: string }[] = [
  { id: 'fence', label: 'צמוד לגדר' },
  { id: 'middle', label: 'באמצע המדרכה' },
  { id: 'curb', label: 'צמוד לשפת המדרכה' },
]
const PAVINGS: { id: Paving; label: string }[] = [
  { id: 'squares', label: 'אריחים מרובעים' },
  { id: 'bond', label: 'אבן משתלבת' },
  { id: 'herringbone', label: 'לבנים בדגם אדרה' },
  { id: 'hex', label: 'משושים' },
  { id: 'strips', label: 'בטון יצוק בפסים' },
  { id: 'play', label: 'ריצוף משחק צבעוני' },
]

const W = 400
const FENCE = 26
const ROAD = 60
const FOOT = { w: 116, d: 44 } // the detail's footprint, the same in every option

/** how much room is left to walk past the detail, as a share of the sidewalk */
function freeBand(c: Choice) {
  const depth = WIDTHS.find((w) => w.id === c.width)!.depth
  const left = depth - FOOT.d
  return c.place === 'middle' ? left / 2 : left
}
function verdict(c: Choice) {
  const f = freeBand(c)
  if (f < 30) return { tone: 'bad', text: 'נשאר מעבר צר מאוד: ילד ומלווה לא עוברים זה לצד זה, ומי שעוצר חוסם.' }
  if (f < 70) return { tone: 'ok', text: 'נשאר מקום לעבור בזוג, אבל מי שעוצר ליד הפרט מצר את המעבר.' }
  return { tone: 'good', text: 'יש מקום גם לעצור ליד הפרט וגם לעבור לידו בלי לחכות.' }
}

function PavingDefs({ id }: { id: string }) {
  const line = { fill: 'none', stroke: 'var(--ink)', strokeOpacity: 0.32, strokeWidth: 0.8 }
  return (
    <defs>
      <pattern id={`${id}-squares`} width={18} height={18} patternUnits="userSpaceOnUse">
        <rect width={18} height={18} fill="var(--placeholder)" />
        <path d="M 18 0 L 0 0 0 18" {...line} />
      </pattern>
      <pattern id={`${id}-bond`} width={24} height={16} patternUnits="userSpaceOnUse">
        <rect width={24} height={16} fill="var(--placeholder)" />
        <path d="M 0 0 H 24 M 0 8 H 24 M 0 0 V 8 M 12 8 V 16" {...line} />
      </pattern>
      <pattern id={`${id}-herringbone`} width={16} height={16} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width={16} height={16} fill="var(--peach)" fillOpacity={0.28} />
        <path d="M 0 0 H 8 V 16 M 8 8 H 16 M 0 0 V 8 H 16" {...line} />
      </pattern>
      <pattern id={`${id}-hex`} width={21} height={36.4} patternUnits="userSpaceOnUse">
        <rect width={21} height={36.4} fill="var(--placeholder)" />
        <path d="M 0 6 L 10.5 0 L 21 6 L 21 18.2 L 10.5 24.2 L 0 18.2 Z M 10.5 24.2 V 36.4" {...line} />
      </pattern>
      <pattern id={`${id}-strips`} width={64} height={400} patternUnits="userSpaceOnUse">
        <rect width={64} height={400} fill="var(--paper)" />
        <path d="M 64 0 V 400" {...line} strokeWidth={1.4} />
      </pattern>
      <pattern id={`${id}-play`} width={36} height={36} patternUnits="userSpaceOnUse">
        <rect width={36} height={36} fill="var(--paper)" />
        <rect x={0} y={0} width={18} height={18} fill="var(--chalk0)" />
        <rect x={18} y={18} width={18} height={18} fill="var(--chalk1)" />
        <rect x={18} y={0} width={18} height={18} fill="var(--chalk2)" fillOpacity={0.6} />
        <path d="M 36 0 L 0 0 0 36 M 18 0 V 36 M 0 18 H 36" {...line} />
      </pattern>
    </defs>
  )
}

/** A plan view of the sidewalk with the detail on it. */
function Plan({ c, name, label, big = false }: { c: Choice; name: string; label?: string; big?: boolean }) {
  const id = useId().replace(/:/g, '')
  const depth = WIDTHS.find((w) => w.id === c.width)!.depth
  const H = FENCE + 168 + ROAD // the same height in every option, so narrow and wide compare at one scale
  const top = FENCE
  const curb = top + depth
  const fy = c.place === 'fence' ? top : c.place === 'curb' ? curb - FOOT.d : top + (depth - FOOT.d) / 2
  const fx = (W - FOOT.w) / 2
  // the free band where people walk past, and two figures walking in it
  const bands = c.place === 'middle' ? [[top, fy], [fy + FOOT.d, curb]] : c.place === 'fence' ? [[fy + FOOT.d, curb]] : [[top, fy]]
  const walk = bands.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a))
  const midY = (walk[0] + walk[1]) / 2
  const room = walk[1] - walk[0]
  const v = verdict(c)
  return (
    <svg className={`plan${big ? ' is-big' : ''}`} viewBox={`0 0 ${W} ${H}`} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <PavingDefs id={id} />
      {/* fence or building line */}
      <rect x={0} y={0} width={W} height={FENCE} fill="var(--ink)" fillOpacity={0.12} />
      <path d={`M 0 ${FENCE} H ${W}`} stroke="var(--ink)" strokeWidth={2.2} />
      {big && (
        <text x={W - 8} y={17} className="plan-label">
          גדר / קו הבניין
        </text>
      )}
      {/* sidewalk */}
      <rect x={0} y={top} width={W} height={depth} fill={`url(#${id}-${c.paving})`} />
      {/* curb and road */}
      <path d={`M 0 ${curb} H ${W}`} stroke="var(--ink)" strokeWidth={3} />
      <rect x={0} y={curb + 1.5} width={W} height={H - curb} fill="var(--ink)" fillOpacity={0.55} />
      <path d={`M 20 ${curb + 34} H ${W - 20}`} stroke="var(--paper)" strokeWidth={2} strokeDasharray="22 16" />
      {big && (
        <text x={W - 8} y={curb + 22} className="plan-label is-light">
          כביש
        </text>
      )}
      {/* the detail */}
      <rect x={fx} y={fy} width={FOOT.w} height={FOOT.d} fill="var(--path)" stroke="var(--ink)" strokeWidth={1.6} />
      <path d={`M ${fx} ${fy} L ${fx + FOOT.w} ${fy + FOOT.d} M ${fx + FOOT.w} ${fy} L ${fx} ${fy + FOOT.d}`} stroke="var(--ink)" strokeOpacity={0.25} />
      {big && (
        <foreignObject x={fx} y={fy} width={FOOT.w} height={FOOT.d}>
          <div className="plan-foot">{name}</div>
        </foreignObject>
      )}
      {/* free band */}
      {room > 6 && (
        <>
          <path
            d={`M 34 ${walk[0] + 2} V ${walk[1] - 2} M 28 ${walk[0] + 8} L 34 ${walk[0] + 2} L 40 ${walk[0] + 8} M 28 ${walk[1] - 8} L 34 ${walk[1] - 2} L 40 ${walk[1] - 8}`}
            stroke={v.tone === 'bad' ? '#c4473a' : 'var(--ink)'}
            strokeWidth={1.6}
            fill="none"
          />
          {/* a child and an adult walking past: side by side if there is room, one behind the other if not */}
          {room >= 40 ? (
            <>
              <circle cx={300} cy={midY - 9} r={6} fill="var(--yellow)" stroke="var(--ink)" />
              <circle cx={300} cy={midY + 10} r={8.5} fill="var(--blue)" stroke="var(--ink)" />
            </>
          ) : (
            <>
              <circle cx={290} cy={midY} r={Math.min(6, room / 2 - 1)} fill="var(--yellow)" stroke="var(--ink)" />
              <circle cx={318} cy={midY} r={Math.min(8.5, room / 2 - 1)} fill="var(--blue)" stroke="var(--ink)" />
            </>
          )}
        </>
      )}
    </svg>
  )
}

function Strip<T extends string>({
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
  // each detail keeps its own choice while you move between details
  const [choices, setChoices] = useState<Record<number, Choice>>({})
  const c: Choice = choices[item.n] ?? { width: 'regular', place: 'fence', paving: 'squares' }
  const set = (p: Partial<Choice>) => setChoices({ ...choices, [item.n]: { ...c, ...p } })
  const v = verdict(c)
  const sum = `${WIDTHS.find((w) => w.id === c.width)!.label}, ${PLACES.find((p) => p.id === c.place)!.label}, ${PAVINGS.find((p) => p.id === c.paving)!.label}`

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
        <figure className="opt-preview">
          <Plan c={c} name={item.name} label={`מבט מלמעלה: ${item.name}, ${sum}`} big />
          <figcaption>
            <strong>{sum}.</strong> <span className={`opt-verdict is-${v.tone}`}>{v.text}</span>
          </figcaption>
          <p className="opt-key">
            <span className="dot is-child" /> ילד <span className="dot is-adult" /> מלווה <span className="dot is-foot" /> הפרט · החץ מסמן את המקום שנשאר להליכה
          </p>
        </figure>
        <div className="opt-rows">
          <Strip title="רוחב המדרכה" options={WIDTHS} value={c.width} onPick={(width) => set({ width })} preview={(width) => <Plan c={{ ...c, width }} name={item.name} label="" />} />
          <Strip title="איפה הפרט עומד" options={PLACES} value={c.place} onPick={(place) => set({ place })} preview={(place) => <Plan c={{ ...c, place }} name={item.name} label="" />} />
          <Strip title="ריצוף" options={PAVINGS} value={c.paving} onPick={(paving) => set({ paving })} preview={(paving) => <Plan c={{ ...c, paving }} name={item.name} label="" />} />
        </div>
      </div>
      <p className="opt-note">סקיצות לבחינה ולשיחה, לא מתוך החומר של איה. הרוחבים יחסיים, בלי מידות; הפרט מצויר כמלבן באותו גודל בכל האפשרויות.</p>
    </section>
  )
}
