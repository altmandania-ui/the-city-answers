// One catalog item on one screen, read like the map: a big drawing with numbers on it, and beside it a short
// name for every number. A click (on the drawing or the list) opens that part's full text. The rest of the item,
// where it is on the map, its open question, the 1:20 detail and the design options, is one line each, to open.
import { useState } from 'react'
import { catalogItems, isGateItem } from './catalogData'
import { itemNote, itemSrc, placesOnMap } from './IsoCatalog'
import { DesignOptions } from './DesignOptions'
import { DetailCard, DetailSheet } from '../details/DetailSheet'
import { detailsSheet } from '../details/detailsData'
import { vignettesSheet } from '../details/vignettesData'

type More = null | 'sheet' | 'options'
type Props = {
  open: number
  onOpen: (n: number | null) => void
  onShowOnMap: (code: string) => void
  onOpenGate: () => void
}

/** the part's name: its text up to " · " (or the first comma); the full text, word for word, opens on a click */
const short = (t: string) => (t.includes(' · ') ? t.split(' · ')[0] : t.split(',')[0])

export function ItemView({ open, onOpen, onShowOnMap, onOpenGate }: Props) {
  const [mark, setMark] = useState<number | null>(null)
  const [more, setMore] = useState<More>(null)
  const [sheetMark, setSheetMark] = useState<number | null>(null)
  const item = catalogItems.find((i) => i.n === open)!
  const vig = vignettesSheet.details.find((d) => d.catalog.includes(open))
  const sheet = detailsSheet.details.find((d) => d.catalog.includes(open))
  const pick = (n: number) => {
    setMark(null)
    setMore(null)
    setSheetMark(null)
    onOpen(n)
  }
  const toggle = (n: number) => setMark(mark === n ? null : n)

  return (
    <section className="item-view" aria-labelledby="item-title">
      <nav className="item-strip" aria-label="כל הפרטים">
        <button type="button" className="item-strip-all" onClick={() => onOpen(null)}>
          כל הפרטים
        </button>
        <ul>
          {catalogItems.map((i) => (
            <li key={i.n}>
              <button type="button" aria-pressed={i.n === open} aria-label={`${i.n} ${i.name}`} title={i.name} onClick={() => pick(i.n)}>
                <img src={itemSrc(i)} alt="" />
                <span>{i.n}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {more ? (
        <div className="item-more">
          <div className="item-more-head">
            <button type="button" className="item-strip-all" onClick={() => setMore(null)}>
              › חזרה לפרט
            </button>
            <h2 className="display">
              <span className="item-n">{item.n}</span> {item.name} · {more === 'sheet' ? 'פרט 1:20' : 'אפשרויות עיצוב'}
            </h2>
          </div>
          {more === 'sheet' && sheet && (
            <div className="sheet-row">
              <DetailSheet compact sheet={detailsSheet} detail={sheet.id} onDetail={() => {}} mark={sheetMark} onMark={setSheetMark} />
              <DetailCard sheet={detailsSheet} detail={sheet.id} mark={sheetMark} onMark={setSheetMark} onOpenCatalog={pick} />
            </div>
          )}
          {more === 'options' && <DesignOptions compact item={item} onPick={pick} onBack={() => setMore(null)} />}
        </div>
      ) : (
        <div className="item-main">
          <div className="item-drawing">
            {vig ? (
              <DetailSheet compact sheet={vignettesSheet} detail={vig.id} onDetail={() => {}} mark={mark} onMark={setMark} />
            ) : (
              <img className="item-img" src={itemSrc(item)} alt={item.name} />
            )}
          </div>

          <aside className="item-side">
            <h2 id="item-title" className="display">
              <span className="item-n">{item.n}</span> {item.name}
            </h2>
            {vig?.intro ? <p className="item-intro">{vig.intro}</p> : itemNote(item) && <p className="item-intro">{itemNote(item)}</p>}

            {vig && (
              <ol className="item-parts">
                {vig.marks.map((m) => (
                  <li key={m.n} className={mark === m.n ? 'is-open' : ''}>
                    <button type="button" aria-expanded={mark === m.n} onClick={() => toggle(m.n)}>
                      <span className="item-part-n">{m.n}</span>
                      <span>{short(m.text)}</span>
                    </button>
                    {mark === m.n && <p className="item-part-text">{m.text}</p>}
                  </li>
                ))}
              </ol>
            )}

            <ul className="item-links">
              {item.codes.map((c) => (
                <li key={c}>
                  <button type="button" onClick={() => onShowOnMap(c)}>
                    <span className="code-tag">{c}</span> במפה · {placesOnMap(c) === 1 ? 'מקום אחד' : `${placesOnMap(c)} מקומות`}
                  </button>
                </li>
              ))}
              {isGateItem(item) && (
                <li>
                  <button type="button" onClick={onOpenGate}>
                    <span className="code-tag is-gate">שער</span> בתקריב של שער בית הספר
                  </button>
                </li>
              )}
              {sheet && (
                <li>
                  <button type="button" onClick={() => setMore('sheet')}>
                    פרט 1:20 ›
                  </button>
                </li>
              )}
              <li>
                <button type="button" onClick={() => setMore('options')}>
                  אפשרויות עיצוב: רוחב, מיקום וריצוף ›
                </button>
              </li>
            </ul>

            {vig?.question && (
              <details className="item-question">
                <summary>שאלה פתוחה</summary>
                <p>{vig.question}</p>
              </details>
            )}
          </aside>
        </div>
      )}
    </section>
  )
}
