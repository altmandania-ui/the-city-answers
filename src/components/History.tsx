// "How we got here": a short path in the board's style, with dates instead of clock times.
// The stamps come from data.history (exact quotes from project.md, see scripts/build-data.mjs).
import { useMemo } from 'react'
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
      <p className="history-note">הסדר לפי רשימת אבני הדרך בבריף. רק שני תאריכים מופיעים במסמך; בשאר כתוב שהתאריך חסר.</p>

      <div className="history-path">
        <svg className="history-band" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={d} className="band-edge" vectorEffect="non-scaling-stroke" />
          <path d={d} className="band-fill" vectorEffect="non-scaling-stroke" />
        </svg>
        <ol className="stamps">
          {stamps.map((s, i) => (
            <li key={i} className={`stamp ${i % 2 ? 'is-low' : 'is-high'}`}>
              <p className={`stamp-date${s.date ? '' : ' is-missing'}`}>
                {s.date ? (
                  <>
                    <span className="visually-hidden">תאריך: </span>
                    {s.date}
                  </>
                ) : (
                  'תאריך חסר'
                )}
              </p>
              <div className="stamp-card">
                <h3>{s.title}</h3>
                <p>
                  <Rich text={s.text} />
                </p>
                <Sources tags={[...s.sources, ...tagsIn(s.text)]} />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
