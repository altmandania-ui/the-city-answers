// Items 13–16 of the catalog (newItems.ts), in ItemView's own layout. The sheet's texts are drawn: the four steps are a
// storyboard, "איך זה עובד" is numbers on the thing itself, the reasons are small picture-figures. Every text of the sheet
// is here word for word, under what it says; the short labels are cut from it.
import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import './items.css'
import { data } from '../data'
import { ItemStrip, isoSrc } from './ItemStrip'
import { MaterialArt } from './MaterialArt'
import { drawn } from './newDrawings'
import { CHECK_TITLE, IDEAS_TITLE, STEPS_TITLE, TODAY_LABEL, WHY_TITLE, newItem, type NewItem } from './newItems'
import { KindSign, Rewards, WhyPicture } from './newSigns'

const flatSrc = (i: NewItem) => `${import.meta.env.BASE_URL}${i.image}`
const layerOf = (id: string) => data.layers.find((l) => l.id === id)!
/** where things stand on the item's drawings */
const spots = (i: NewItem) => drawn[i.image.replace(/^catalog\/|\.svg$/g, '')]

const InStreet = lazy(() => import('../instreet/InStreet'))

type View = 'drawing' | 'play' | 'how' | 'street'
const VIEWS: { id: View; label: string }[] = [
  { id: 'drawing', label: 'הפרט' },
  { id: 'play', label: 'איך משחקים' },
  { id: 'how', label: 'איך זה עובד' },
  { id: 'street', label: 'בדיקה ברחוב' },
]

/** the sheet's flat drawing, placed in the page itself so its words are set in the site's typeface */
function SheetDrawing({ item }: { item: NewItem }) {
  const [svg, setSvg] = useState<{ n: number; text: string } | null>(null)
  useEffect(() => {
    let live = true
    fetch(flatSrc(item))
      .then((r) => (r.ok ? r.text() : ''))
      .then((text) => live && setSvg({ n: item.n, text: text.includes('<svg') ? text.slice(text.indexOf('<svg')) : '' }), () => live && setSvg({ n: item.n, text: '' }))
    return () => void (live = false)
  }, [item])
  return (
    <>
      {/* one of the site's own four files (public/catalog), never a text from outside */}
      <div className="new-sheet" role="img" aria-label={`${item.name}. ${item.onDrawing.join('. ')}`} dangerouslySetInnerHTML={{ __html: svg?.n === item.n ? svg.text : '' }} />
      {/* on a phone the words inside the drawing are too small to read; the picture's own label already says them */}
      <p className="new-words" aria-hidden="true">{item.onDrawing.join(' · ')}</p>
    </>
  )
}

/** a heading or a picture that opens its full text under it */
function Press({ on, set, id, children, className, label }: { on: boolean; set: () => void; id: string; children: ReactNode; className?: string; label?: string }) {
  return (
    <button type="button" className={className} aria-expanded={on} aria-controls={on ? id : undefined} aria-label={label} onClick={set}>
      {children}
    </button>
  )
}

function Play({ item }: { item: NewItem }) {
  const [step, setStep] = useState<number | null>(null)
  const at = spots(item)
  const kinds = [...new Set(item.ideas.map((d) => d.kind))]
  return (
    <>
      <h3 className="new-h">{STEPS_TITLE}</h3>
      <ol className="new-story">
        {item.steps.map((s, i) => {
          const [n, head] = s.head.split(' · ')
          const spot = at.scenes[i].head
          return (
            <li key={s.head}>
              <Press on={step === i} set={() => setStep(step === i ? null : i)} id={`new-step-${i}`}>
                <span className="new-scene">
                  <img src={isoSrc(item, String(i + 1))} alt="" width={at.scenes[i].size[0]} height={at.scenes[i].size[1]} />
                  {/* what the child asks is the step's whole text: it is said in the drawing */}
                  {spot && <q className="new-bubble" style={{ left: `${spot[0]}%`, bottom: `${100 - spot[1]}%` }}>{s.text.replace(/"/g, '')}</q>}
                </span>
                <span className="new-stephead">
                  <span className="item-part-n">{n}</span>
                  <span>{head}</span>
                </span>
              </Press>
              {step === i && <p id={`new-step-${i}`} className="new-text">{s.text}</p>}
            </li>
          )
        })}
      </ol>
      <h3 className="new-h">{IDEAS_TITLE}</h3>
      <ul className="new-kinds">
        {kinds.map((k) => (
          <li key={k}>
            <KindSign kind={k} />
            <span>
              <b>{k}</b>
              <ul>
                {item.ideas.filter((d) => d.kind === k).map((d) => (
                  <li key={d.text}>{d.text}</li>
                ))}
              </ul>
            </span>
          </li>
        ))}
      </ul>
    </>
  )
}

function How({ item, part, setPart }: { item: NewItem; part: number | null; setPart: (n: number | null) => void }) {
  const at = spots(item).how
  return (
    <div className="new-how" style={{ '--r': at.size[0] / at.size[1] } as React.CSSProperties}>
      <img src={isoSrc(item, 'how')} alt="" />
      {item.how.map((h, i) => {
        const [x, y] = at[String(i + 1) as '1']
        return (
          <button key={h.head} type="button" className="new-pin" style={{ left: `${x}%`, top: `${y}%` }} aria-pressed={part === i} aria-label={`${i + 1} ${h.head}`} title={h.head} onClick={() => setPart(part === i ? null : i)}>
            <span>{i + 1}</span>
          </button>
        )
      })}
    </div>
  )
}

export function NewItemView({ open, onOpen }: { open: number; onOpen: (n: number | null) => void }) {
  const item = newItem(open)!
  const [view, setView] = useState<View>('drawing')
  const [side, setSide] = useState<HTMLElement | null>(null)
  const [flat, setFlat] = useState(false) // the sheet's flat drawing is the big one
  const [mat, setMat] = useState<number | null>(null)
  const [part, setPart] = useState<number | null>(null)
  const [why, setWhy] = useState<number | null>(null)
  const [more, setMore] = useState(false)
  // another item opens closed, in the same view
  const [was, setWas] = useState(open)
  if (was !== open) {
    setWas(open)
    setFlat(false)
    setMat(null)
    setPart(null)
    setWhy(null)
    setMore(false)
  }
  const cut = item.sentence.indexOf('. ') + 1
  const [first, rest] = cut ? [item.sentence.slice(0, cut), item.sentence.slice(cut)] : [item.sentence, '']

  return (
    <section className="item-view new-item" aria-labelledby="item-title">
      <ItemStrip open={item.n} onOpen={onOpen} />
      <div className={`item-main is-${view}`}>
        <div className="item-drawing">
          <div className="map-tabs item-views" role="group" aria-label="איך לראות את הפרט">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => setView(v.id)}>
                {v.label}
              </button>
            ))}
          </div>
          {view === 'drawing' && (
            <div className="item-pair">
              {flat ? <SheetDrawing key={item.n} item={item} /> : <img className="item-img" src={isoSrc(item)} alt={item.name} />}
              <div className="item-insets">
                <button type="button" className="item-inset" onClick={() => setFlat(!flat)}>
                  <img src={flat ? isoSrc(item) : flatSrc(item)} alt="" />
                  <span>{flat ? 'בקטלוג' : 'איור'}</span>
                </button>
              </div>
            </div>
          )}
          {view === 'play' && <Play key={item.n} item={item} />}
          {view === 'how' && <How item={item} part={part} setPart={setPart} />}
          {view === 'street' && <Suspense fallback={<p role="status">נטען</p>}><InStreet item={item.n} name={item.name} side={side} /></Suspense>}
        </div>

        <aside className="item-side">
          <h2 id="item-title" className="display">
            <span className="item-n">{item.shown}</span> {item.name}
          </h2>
          {view === 'street' && <div ref={setSide} />}

          {view === 'drawing' && (
            <>
              <p className="item-intro">
                {first}
                {more && rest}{' '}
                {rest && (
                  <button type="button" className="new-more" aria-expanded={more} onClick={() => setMore(!more)}>
                    {more ? 'פחות' : 'עוד'}
                  </button>
                )}
              </p>
              <div className="item-mats">
                {mat !== null && (
                  <figure className="item-mat-big">
                    <span className="mat-circle is-big">
                      <MaterialArt kind={item.materials[mat][1]} />
                    </span>
                    <figcaption>
                      <strong>{item.materials[mat][0]}</strong>
                    </figcaption>
                  </figure>
                )}
                <ul role="group" aria-label="החומרים">
                  {item.materials.map(([name, art], i) => (
                    <li key={name}>
                      <button type="button" aria-pressed={mat === i} onClick={() => setMat(mat === i ? null : i)}>
                        <span className="mat-circle">
                          <MaterialArt kind={art} />
                        </span>
                        <span>{name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <ul className="new-layers" aria-label="שכבות">
                {item.layers.map((id) => (
                  <li key={id}>
                    <i style={{ background: `var(--${layerOf(id).colour})` }} />
                    {layerOf(id).name}
                  </li>
                ))}
                {item.proposed.map((p) => (
                  <li key={p.layer} className="is-proposed">
                    <i style={{ background: `var(--${layerOf(p.layer).colour})` }} />
                    {layerOf(p.layer).name} · הצעה: {p.why}
                  </li>
                ))}
              </ul>
              <p className="new-today">
                {TODAY_LABEL} {item.today}
              </p>
              <details className="item-question" key={`q${item.n}`}>
                <summary>שאלה פתוחה</summary>
                <p>
                  {CHECK_TITLE}: {item.check}
                </p>
              </details>
              <details className="item-question is-quiet" key={`s${item.n}`}>
                <summary>מקורות</summary>
                <p>
                  {item.sources} <span className="new-code">גיליון {item.code}</span>
                </p>
              </details>
            </>
          )}

          {view === 'play' && (
            <>
              {item.n === 214 && <Rewards words={item.onDrawing} />}
              <h3 className="new-h">{WHY_TITLE}</h3>
              <ul className="new-why">
                {item.why.map((w, i) => (
                  <li key={w.big}>
                    <Press on={why === i} set={() => setWhy(why === i ? null : i)} id={`new-why-${i}`}>
                      <span className="new-whyhead">
                        <b>{w.big}</b> {w.label}
                      </span>
                      <WhyPicture item={item.n} i={i} />
                    </Press>
                    {why === i && (
                      <p id={`new-why-${i}`} className="new-text">
                        {w.text} <small>{w.source}</small>
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}

          {view === 'how' && (
            <>
              <ol className="item-parts">
                {item.how.map((h, i) => (
                  <li key={h.head} className={part === i ? 'is-open' : ''}>
                    <Press on={part === i} set={() => setPart(part === i ? null : i)} id={`new-how-${i}`}>
                      <span className="item-part-n">{i + 1}</span>
                      <span>{h.head}</span>
                    </Press>
                    {part === i && <p id={`new-how-${i}`} className="item-part-text">{h.text}</p>}
                  </li>
                ))}
              </ol>
              <p className="new-not">{item.not}</p>
            </>
          )}
        </aside>
      </div>
    </section>
  )
}
