// "פרטים · 1:20" from the Figma frame of the same name: three details at a child's height.
// One drawing at a time, large and sharp (vector). Its numbers are buttons: a click marks the part
// and shows what it is made of, in the legend's own words. The card lists the same parts and links to the catalog.
import { useEffect } from 'react'
import { KeyTitle } from '../maps/MapView'
import { catalogItems } from '../catalog/catalogData'
import type { Sheet } from './detailsData'
import { Key, SYM } from '../components/Key'

const base = import.meta.env.BASE_URL
const INK = '#2f2c2a'

type Props = {
  sheet: Sheet
  detail: number
  onDetail: (d: number) => void
  mark: number | null
  onMark: (n: number | null) => void
  /** inside an opened catalog item: no title and no tabs of its own */
  compact?: boolean
  /** like the map: each number carries its short name on the drawing, and a click opens the full text beside it */
  labelled?: boolean
}

/** the part's name: its text up to " · " (or the first comma) */
export const shortName = (t: string) => (t.includes(' · ') ? t.split(' · ')[0] : t.split(',')[0])

export function DetailSheet({ sheet, detail, onDetail, mark, onMark, compact = false, labelled = false }: Props) {
  const { details } = sheet
  const d = details.find((x) => x.id === detail)!
  const open = d.marks.find((m) => m.n === mark) ?? null

  // the arrow keys move between the three details (Hebrew reads right to left: left is next)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (compact) return
      if ((e.target as HTMLElement).closest('input, textarea, select, dialog[open]')) return
      const at = details.findIndex((x) => x.id === detail)
      const next = e.key === 'ArrowLeft' ? at + 1 : e.key === 'ArrowRight' ? at - 1 : -1
      if (e.key === 'Escape') return onMark(null)
      if (next < 0 || next >= details.length) return
      e.preventDefault()
      onDetail(details[next].id)
      onMark(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [details, detail, onDetail, onMark, compact])

  return (
    <section className="sheet" aria-labelledby="sheet-title">
      {!compact && (
      <div className="iso-head">
        <KeyTitle text={sheet.title} id="sheet-title" />
        <p className="map-subtitle">{sheet.subtitle}</p>
      </div>
      )}
      {!compact && (
      <div className="sheet-tabs" role="group" aria-label="איזה פרט">
        {details.map((x) => (
          <button
            key={x.id}
            type="button"
            aria-pressed={x.id === detail}
            onClick={() => {
              onDetail(x.id)
              onMark(null)
            }}
          >
            {x.title}
          </button>
        ))}
      </div>
      )}
      <figure className="sheet-figure">
        <svg
          className="sheet-svg"
          viewBox={`-20 -20 ${d.w + 40} ${d.h + 40}`}
          role="group"
          aria-label={d.title}
          onClick={(e) => {
            if (!(e.target as Element).closest('[role="button"]')) onMark(null)
          }}
        >
          <image href={`${base}${d.image}`} x={0} y={0} width={d.w} height={d.h} />
          {d.marks.map((m) => {
            const on = m.n === mark
            return (
              <g
                key={m.n}
                className={`sheet-mark${on ? ' is-on' : ''}`}
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={`${m.n}: ${m.text}`}
                onClick={() => onMark(on ? null : m.n)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onMark(on ? null : m.n)
                  }
                }}
              >
                <circle cx={m.at[0]} cy={m.at[1]} r={d.r * 1.8} fill="transparent" />
                {on && <circle cx={m.at[0]} cy={m.at[1]} r={d.r * 1.55} fill="none" stroke="#c4473a" strokeWidth={d.r * 0.16} />}
                <circle cx={m.at[0]} cy={m.at[1]} r={d.r} fill={on ? INK : '#fff'} stroke={INK} strokeWidth={d.r * 0.1} />
                <text x={m.at[0]} y={m.at[1] + d.r * 0.36} className="sheet-num" style={{ fontSize: d.r * 1.05, fill: on ? '#fff' : INK }}>
                  {m.n}
                </text>
                {labelled && (() => {
                  // the label sits on the open side of the number: to its left in the right half, to its right in the left half
                  const left = m.at[0] > d.w / 2
                  const W = d.r * 16
                  const x = left ? m.at[0] - d.r * 1.5 - W : m.at[0] + d.r * 1.5
                  return (
                    <foreignObject x={x} y={m.at[1] - d.r * 0.8} width={W} height={on ? d.r * 9 : d.r * 1.8} overflow="visible" style={{ fontSize: d.r * 0.95 }}>
                      <div className={`sheet-label${left ? ' is-left' : ''}${on ? ' is-on' : ''}`}>
                        <span className="sheet-label-name">{shortName(m.text)}</span>
                        {on && <span className="sheet-label-text">{m.text}</span>}
                      </div>
                    </foreignObject>
                  )
                })()}
              </g>
            )
          })}
        </svg>
        {open && (
          <figcaption className="sheet-pop" aria-live="polite">
            <span className="sheet-pop-n">{open.n}</span> {open.text}
          </figcaption>
        )}
      </figure>
      <Key
        items={[
          { sym: SYM.num, label: 'חלק בפרט: לחיצה מראה ממה הוא עשוי' },
          { sym: SYM.people, label: 'ילד · מבוגר' },
        ]}
      />
    </section>
  )
}

export function DetailCard({ sheet, detail, mark, onMark, onOpenCatalog }: Pick<Props, 'sheet' | 'detail' | 'mark' | 'onMark'> & { onOpenCatalog: (n: number) => void }) {
  const { details, missingMarks, legendTitle, palette } = sheet
  const d = details.find((x) => x.id === detail)!
  return (
    <section className="card sheet-card" aria-labelledby="sheet-card-title">
      <div className="card-head">
        <p className="card-station">
          פרט {d.id} מתוך {details.length}
        </p>
        <h2 id="sheet-card-title" className="display">
          {d.title.replace(/^פרט \d · /, '')}
        </h2>
      </div>
      <div className="card-body">
        {d.intro && <p className="sheet-intro">{d.intro}</p>}
        <h3>{legendTitle}</h3>
        <ol className="sheet-legend">
          {d.marks.map((m) => (
            <li key={m.n}>
              <button type="button" aria-pressed={m.n === mark} onClick={() => onMark(m.n === mark ? null : m.n)}>
                <span className="sheet-legend-n">{m.n}</span>
                <span>{m.text}</span>
              </button>
            </li>
          ))}
        </ol>
        {d.question && (
          <div className="sheet-question">
            <h3>שאלה פתוחה</h3>
            <p>{d.question}</p>
          </div>
        )}
        {palette && (
          <details className="sheet-palette">
            <summary>{palette.title}</summary>
            <p>{palette.text}</p>
            <p>{palette.names.join(' · ')}</p>
          </details>
        )}
        {missingMarks.length > 0 && (
          <p className="missing">
            חסר: פריט {missingMarks.join(', ')} במקרא. הוא לא מופיע במסגרת בפיגמה, לא במקרא ולא על הציורים.
          </p>
        )}
        <h3>בקטלוג הפרטים</h3>
        <ul className="iso-siblings">
          {d.catalog.map((n) => {
            const it = catalogItems.find((i) => i.n === n)!
            return (
              <li key={n}>
                <button type="button" className="iso-sibling" onClick={() => onOpenCatalog(n)}>
                  <img src={`${base}${it.image}`} alt="" />
                  <span>
                    {it.n} {it.name}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
