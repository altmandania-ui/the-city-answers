// "How we got here": a short path in the board's style, in the order of the brief's milestones (no dates, at Dania's request).
// The stamps come from data.history (exact quotes from project.md, see scripts/build-data.mjs).
import { useMemo, useState } from 'react'
import rough from 'roughjs'
import { data } from '../data'
import { Rich } from './Card'
import { Sources, tagsIn } from './Sources'

const stamps = data.history

const gen = rough.generator()
const W = 1200
const H = 120

/** the wavy path the stamps sit on, right to left */
function usePath() {
  return useMemo(() => {
    const pts: [number, number][] = []
    for (let x = W - 30; x >= 30; x -= 40) pts.push([x, H / 2 + Math.sin((x / W) * Math.PI * 3) * 22])
    const o = { seed: 77, roughness: 0.8, bowing: 1, stroke: '#000', strokeWidth: 1, disableMultiStroke: true }
    return gen
      .toPaths(gen.curve(pts, o))
      .map((p) => p.d)
      .join(' ')
  }, [])
}

export function History({ onBack }: { onBack: () => void }) {
  const d = usePath()
  const [open, setOpen] = useState(0)
  const s = stamps[open]
  // the stamps sit on the band like stations on the board: a number and a name; a click opens its text below
  const at = (i: number) => {
    const x = W - 90 - (i * (W - 180)) / Math.max(1, stamps.length - 1)
    return { x, y: H / 2 + Math.sin((x / W) * Math.PI * 3) * 22 }
  }
  return (
    <section className="history" aria-labelledby="history-title">
      <div className="history-head">
        <h2 id="history-title" className="display">
          איך הגענו לכאן
        </h2>
        <button type="button" className="btn" onClick={onBack}>
          חזרה ללוח
        </button>
      </div>

      <div className="history-path">
        <svg className="history-band" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={d} className="band-edge" vectorEffect="non-scaling-stroke" />
          <path d={d} className="band-fill" vectorEffect="non-scaling-stroke" />
        </svg>
        <ol className="history-stops">
          {stamps.map((st, i) => {
            const p = at(i)
            return (
              <li key={i} style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }}>
                <button type="button" aria-pressed={open === i} onClick={() => setOpen(i)}>
                  <span className="history-dot">{i + 1}</span>
                  <span className="history-name">{st.title}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>
      <div className="history-open" aria-live="polite" style={{ ['--at' as string]: `${(at(open).x / W) * 100}%` }}>
        <h3>{s.title}</h3>
        <p>
          <Rich text={s.text} />
        </p>
        <Sources tags={[...s.sources, ...tagsIn(s.text)]} />
      </div>
    </section>
  )
}
