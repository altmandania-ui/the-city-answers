// The four new installations (newItems.ts), as their own group under the catalog's twelve, and one sheet opened in place.
// The texts are the sheets' own; the page only lays them out.
import { useEffect, useState } from 'react'
import '../find/find.css'
import { data } from '../data'
import { CHECK_TITLE, HOW_TITLE, IDEAS_TITLE, STEPS_TITLE, TODAY_LABEL, WHY_TITLE, newItems, type NewItem } from './newItems'

const srcOf = (image: string) => `${import.meta.env.BASE_URL}${image}`
const layerOf = (id: string) => data.layers.find((l) => l.id === id)!

/** the small drawing: isometric, like the twelve; the sheet's own flat drawing if it is missing, and then a quiet blank */
function SmallDrawing({ item }: { item: NewItem }) {
  const [failed, setFailed] = useState(0)
  const tries = [item.image.replace(/\.svg$/, '-iso.svg'), item.image]
  return failed >= tries.length ? <span className="fs-blank" aria-hidden="true" /> : <img src={srcOf(tries[failed])} alt="" onError={() => setFailed((n) => n + 1)} />
}

/** the sheet's flat drawing, placed in the page itself so its words are set in the site's typeface */
function SheetDrawing({ item }: { item: NewItem }) {
  const [svg, setSvg] = useState<{ n: number; text: string } | null>(null)
  useEffect(() => {
    let live = true
    fetch(srcOf(item.image))
      .then((r) => (r.ok ? r.text() : ''))
      .then((text) => live && setSvg({ n: item.n, text: text.includes('<svg') ? text.slice(text.indexOf('<svg')) : '' }), () => live && setSvg({ n: item.n, text: '' }))
    return () => void (live = false)
  }, [item])
  const label = `${item.name}. ${item.onDrawing.join('. ')}`
  if (svg?.n !== item.n) return <div className="new-sheet" />
  // one of the site's own four files (public/catalog), never a text from outside
  return svg.text ? <div className="new-sheet" role="img" aria-label={label} dangerouslySetInnerHTML={{ __html: svg.text }} /> : <span className="fs-blank item-img" role="img" aria-label={label} />
}

export function NewItemsGroup({ onOpen }: { onOpen: (n: number) => void }) {
  return (
    <section className="new-items" aria-label="מתקנים חדשים">
      <ul className="iso-grid">
        {newItems.map((i) => (
          <li key={i.n}>
            <button type="button" className="iso-item" onClick={() => onOpen(i.n)}>
              <SmallDrawing item={i} />
              <span className="iso-name">
                <span className="iso-n">{i.code}</span> {i.name}
              </span>
            </button>
            <span className="iso-caption">
              <span className="iso-note-small">{i.today}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Layers({ item }: { item: NewItem }) {
  return (
    <p className="new-layers">
      {item.layers.map((id) => (
        <span key={id} className="new-layer">
          <i style={{ background: `var(--${layerOf(id).colour})` }} />
          {layerOf(id).name}
        </span>
      ))}
      {item.proposed.map((p) => (
        <span key={p.layer} className="new-layer is-proposed" title={p.why}>
          <i style={{ background: `var(--${layerOf(p.layer).colour})` }} />
          {layerOf(p.layer).name} · הצעה: {p.why}
        </span>
      ))}
    </p>
  )
}

export function NewItemView({ open, onOpen }: { open: number; onOpen: (n: number | null) => void }) {
  const item = newItems.find((i) => i.n === open)!
  return (
    <section className="item-view new-item" aria-labelledby="new-item-title">
      <nav className="item-strip" aria-label="המתקנים החדשים">
        <button type="button" className="item-strip-all" onClick={() => onOpen(null)}>
          כל הפרטים
        </button>
        <ul>
          {newItems.map((i) => (
            <li key={i.n}>
              <button type="button" aria-pressed={i.n === open} aria-label={`${i.code} ${i.name}`} title={i.name} onClick={() => onOpen(i.n)}>
                <SmallDrawing item={i} />
                <span>{i.code}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="item-main">
        <header className="item-side new-top">
          <p className="sch-grey">
            {TODAY_LABEL} {item.today}
          </p>
          <h2 id="new-item-title" className="display">
            <span className="item-n">{item.code}</span> {item.name}
          </h2>
          <p className="new-lead">{item.sentence}</p>
          <Layers item={item} />
        </header>
        <div className="item-drawing">
          <SheetDrawing item={item} />
          {/* on a phone the words inside the drawing are too small to read; the picture's own label already says them */}
          <p className="new-words" aria-hidden="true">{item.onDrawing.join(' · ')}</p>
          <h3 className="new-h">{STEPS_TITLE}</h3>
          <ol className="new-steps">
            {item.steps.map((s) => (
              <li key={s.head}>
                <b>{s.head}</b>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
          <h3 className="new-h">{IDEAS_TITLE}</h3>
          <ul className="new-ideas">
            {item.ideas.map((d) => (
              <li key={d.text}>
                {d.text}
                <small>{d.kind}</small>
              </li>
            ))}
          </ul>
        </div>
        <aside className="item-side new-side">
          <h3 className="new-h">{HOW_TITLE}</h3>
          <dl className="new-how">
            {item.how.map((h) => (
              <div key={h.head}>
                <dt>{h.head}</dt>
                <dd>{h.text}</dd>
              </div>
            ))}
          </dl>
          <p className="new-not">{item.not}</p>
          <h3 className="new-h">{WHY_TITLE}</h3>
          <ul className="new-why">
            {item.why.map((w) => (
              <li key={w.big}>
                <b>{w.big}</b>
                <span>{w.text}</span>
                <small>{w.source}</small>
              </li>
            ))}
          </ul>
          {item.check && (
            <>
              <h3 className="new-h">{CHECK_TITLE}</h3>
              <p className="new-check">{item.check}</p>
            </>
          )}
          {item.sources && <p className="new-sources">{item.sources}</p>}
        </aside>
      </div>
    </section>
  )
}
