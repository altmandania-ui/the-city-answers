// One catalog item on one screen, read like the map: a big drawing with numbers on it, and beside it a short
// name for every number; a click opens the full text. The same item can be drawn three ways (its rendering,
// the 1:20 detail, the design options on the street): a switch above the drawing changes the drawing and
// the list beside it, in the same layout and the same words. Nothing opens as a separate page.
import { useState } from 'react'
import { catalogItems, isGateItem } from './catalogData'
import { itemNote, itemSrc, placesOnMap } from './IsoCatalog'
import { defaultChoice, OptionsDrawing, OptionsSide, type Choice } from './DesignOptions'
import { DetailSheet } from '../details/DetailSheet'
import { detailsSheet, type Detail } from '../details/detailsData'
import { vignettesSheet } from '../details/vignettesData'

type View = 'drawing' | 'sheet' | 'options'
type Props = {
  open: number
  onOpen: (n: number | null) => void
  onShowOnMap: (code: string) => void
  onOpenGate: () => void
}

/** the part's name: its text up to " · " (or the first comma); the full text, word for word, opens on a click */
const short = (t: string) => (t.includes(' · ') ? t.split(' · ')[0] : t.split(',')[0])

function Parts({ d, mark, onMark }: { d: Detail; mark: number | null; onMark: (n: number | null) => void }) {
  return (
    <ol className="item-parts">
      {d.marks.map((m) => (
        <li key={m.n} className={mark === m.n ? 'is-open' : ''}>
          <button type="button" aria-expanded={mark === m.n} onClick={() => onMark(mark === m.n ? null : m.n)}>
            <span className="item-part-n">{m.n}</span>
            <span>{short(m.text)}</span>
          </button>
          {mark === m.n && <p className="item-part-text">{m.text}</p>}
        </li>
      ))}
    </ol>
  )
}

export function ItemView({ open, onOpen, onShowOnMap, onOpenGate }: Props) {
  const [view, setView] = useState<View>('drawing')
  const [mark, setMark] = useState<number | null>(null)
  const [choices, setChoices] = useState<Record<number, Choice>>({})
  const item = catalogItems.find((i) => i.n === open)!
  const vig = vignettesSheet.details.find((d) => d.catalog.includes(open))
  const sheet = detailsSheet.details.find((d) => d.catalog.includes(open))
  const c = choices[open] ?? defaultChoice
  const views: { id: View; label: string }[] = [
    { id: 'drawing', label: vig ? 'הדמיה' : 'הפרט' },
    ...(sheet ? [{ id: 'sheet' as const, label: 'פרט 1:20' }] : []),
    { id: 'options', label: 'אפשרויות עיצוב' },
  ]
  const shown: View = views.some((v) => v.id === view) ? view : 'drawing'
  const go = (v: View) => {
    setMark(null)
    setView(v)
  }
  const pick = (n: number) => {
    setMark(null)
    onOpen(n)
  }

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

      <div className="item-main">
        <div className="item-drawing">
          <div className="map-tabs item-views" role="group" aria-label="איך לראות את הפרט">
            {views.map((v) => (
              <button key={v.id} type="button" aria-pressed={shown === v.id} onClick={() => go(v.id)}>
                {v.label}
              </button>
            ))}
          </div>
          {shown === 'drawing' &&
            (vig ? (
              <DetailSheet compact sheet={vignettesSheet} detail={vig.id} onDetail={() => {}} mark={mark} onMark={setMark} />
            ) : (
              <img className="item-img" src={itemSrc(item)} alt={item.name} />
            ))}
          {shown === 'sheet' && sheet && <DetailSheet compact sheet={detailsSheet} detail={sheet.id} onDetail={() => {}} mark={mark} onMark={setMark} />}
          {shown === 'options' && <OptionsDrawing item={item} c={c} />}
        </div>

        <aside className="item-side">
          <h2 id="item-title" className="display">
            <span className="item-n">{item.n}</span> {item.name}
          </h2>

          {shown === 'drawing' && (
            <>
              {vig?.intro ? <p className="item-intro">{vig.intro}</p> : itemNote(item) && <p className="item-intro">{itemNote(item)}</p>}
              {vig && <Parts d={vig} mark={mark} onMark={setMark} />}
            </>
          )}
          {shown === 'sheet' && sheet && (
            <>
              <p className="item-intro">{sheet.title}</p>
              <Parts d={sheet} mark={mark} onMark={setMark} />
              {detailsSheet.missingMarks.length > 0 && (
                <p className="item-missing">חסר: פריט {detailsSheet.missingMarks.join(', ')} במקרא. הוא לא מופיע במסגרת בפיגמה.</p>
              )}
            </>
          )}
          {shown === 'options' && <OptionsSide item={item} c={c} set={(p) => setChoices({ ...choices, [open]: { ...c, ...p } })} />}

          {shown !== 'options' && (
            <>
              <ul className="item-links">
                {item.codes.map((code) => (
                  <li key={code}>
                    <button type="button" onClick={() => onShowOnMap(code)}>
                      <span className="code-tag">{code}</span> במפה · {placesOnMap(code) === 1 ? 'מקום אחד' : `${placesOnMap(code)} מקומות`}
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
              </ul>
              {vig?.question && (
                <details className="item-question">
                  <summary>שאלה פתוחה</summary>
                  <p>{vig.question}</p>
                </details>
              )}
            </>
          )}
        </aside>
      </div>
    </section>
  )
}
