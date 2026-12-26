// The one system of the side panel's infographics ("הנתונים", "הסביבה"): plain questions, and under each a few drawn answers.
// An answer is a number, two or three words and a small drawing, all on one grid. Pointing at it lights the same things on the
// map; pressing it keeps them lit and opens everything known about it, in place.
// In every drawing of a distance the school stands at the left end, as a walk to school is read in Hebrew.
import { useId, type ReactNode } from 'react'

/** what is lit: the key of an answer, or `answer/part` for one thing inside it */
export type Key = string
export const rootOf = (key: Key) => key.split('/')[0]
export type Board = {
  /** the pressed answer: open here, lit on the map */
  pin: Key | null
  /** what is lit now: what the pointer is on, else the pressed one */
  lit: Key | null
  press: (key: Key, el?: HTMLElement) => void
  point: (key: Key | null) => void
}
const holds = (key: Key | null, of: Key) => key === of || !!key?.startsWith(`${of}/`)

/** what a moving mouse is on; the innermost thing wins. (Moving, not entering: a panel that scrolls under a still mouse points at nothing.) */
export const over = (b: Board, key: Key) => (e: React.PointerEvent) => {
  if (e.pointerType !== 'mouse') return
  e.stopPropagation()
  b.point(key)
}
/** pointing with a mouse, or reaching with the keyboard, shows a thing on the map before it is pressed */
export const pointed = (b: Board, key: Key, after: Key | null = null) => ({
  onPointerMove: over(b, key),
  onPointerLeave: () => b.point(after),
  onFocus: (e: React.FocusEvent) => void ((e.target as HTMLElement).matches(':focus-visible') && b.point(key)),
  onBlur: () => b.point(null),
})

export function Ask({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  const id = useId()
  return (
    <section className="fq-ask" aria-labelledby={id}>
      <header className="fq-title">
        <h2 id={id}>{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  )
}
export const Answers = ({ children, look = 'rows' }: { children: ReactNode; /** tiles: a drawing over its number, two in a row. rows: a line as wide as the panel. things: three in a row. names: what is kept folded */ look?: 'rows' | 'tiles' | 'things' | 'names' }) => <ul className={`fq-list is-${look}`}>{children}</ul>

const Arrow = () => (
  <svg className="fq-arrow" width="12" height="8" viewBox="0 0 12 8" aria-hidden="true">
    <path d="M1.5,1.5 L6,6 L10.5,1.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

type AnswerProps = { b: Board; k: Key; n: ReactNode; words: ReactNode; draw?: ReactNode; /** the drawing in words */ say?: string; children?: ReactNode }
export function Answer({ b, k, n, words, draw, say, children }: AnswerProps) {
  const id = useId()
  const open = holds(b.pin, k)
  return (
    <li className={`fq${open ? ' is-open' : ''}${holds(b.lit, k) ? ' is-lit' : ''}`} data-fig={k}>
      <button type="button" className="fq-head" aria-expanded={open} aria-controls={open ? id : undefined} onClick={(e) => b.press(k, e.currentTarget)} {...pointed(b, k)}>
        <span className="fq-say">
          <b>{n}</b>
          <span>{words}</span>
          {say && <span className="fs-live">{say}</span>}
        </span>
        <span className="fq-draw" aria-hidden="true">{draw}</span>
        <Arrow />
      </button>
      {open && <div className="fq-open" id={id}>{children}</div>}
    </li>
  )
}
/** a quieter line for what is kept folded: one name, no number */
export function Fold({ b, k, name, children }: { b: Board; k: Key; name: string; children: ReactNode }) {
  const id = useId()
  const open = holds(b.pin, k)
  return (
    <li className={`fq is-fold${open ? ' is-open' : ''}`} data-fig={k}>
      <button type="button" className="fq-head" aria-expanded={open} aria-controls={open ? id : undefined} onClick={(e) => b.press(k, e.currentTarget)} {...pointed(b, k)}>
        <span>{name}</span>
        <Arrow />
      </button>
      {open && <div className="fq-open" id={id}>{children}</div>}
    </li>
  )
}

/** counts of the same sort, three in a row: a sign, a number, a name. One that is on the map can be pressed. */
export type Count = { k: Key | null; sign?: ReactNode; n: string; name: string; /** the name in full, when the panel shows one word */ full?: string }
export function Counts({ b, list, parent = null }: { b: Board; list: Count[]; parent?: Key | null }) {
  return (
    <ul className="fq-counts">
      {list.map(({ k, sign, n, name, full }) => {
        const inner = (
          <>
            <span className="fq-count"><b>{n}</b>{sign}</span>
            <span>{name}</span>
          </>
        )
        return (
          <li key={name} data-fig={k ?? undefined}>
            {k ? (
              <button type="button" title={full} aria-pressed={b.pin === k} className={b.lit === k ? 'is-lit' : undefined} onClick={(e) => b.press(k, e.currentTarget)} {...pointed(b, k, parent && b.pin && holds(b.pin, parent) ? null : parent)}>{inner}</button>
            ) : (
              <div title={full}>{inner}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** a part of a whole. The thin ticks are the other schools, the orange one is ארנון */
export function Track({ frac, color, others = [], arnon = null }: { frac: number; color: string; others?: number[]; arnon?: number | null }) {
  return (
    <span className="fq-track">
      <i style={{ width: `${frac}%`, background: color }} />
      {others.map((o, i) => <em key={i} style={{ right: `${o}%` }} />)}
      {arnon !== null && <em className="is-arnon" style={{ right: `${arnon}%` }} />}
    </span>
  )
}
/** the gate, where every distance ends */
export const GateDot = () => (
  <svg className="fq-gate" width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true">
    <circle r="5.6" fill="#fdfaeb" stroke="#C96A35" strokeWidth="1.8" />
    <circle r="2" fill="#C96A35" />
  </svg>
)
export const Notes = ({ notes }: { notes: string[] }) => <>{notes.map((n) => <p key={n} className="fq-note">{n}</p>)}</>
