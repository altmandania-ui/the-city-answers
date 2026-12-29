// One catalog item on one screen, read like the map: a big drawing with numbers on it, and beside it a short
// name for every number; a click opens the full text. The same item can be drawn three ways (its rendering,
// the 1:20 detail, the design options on the street): a switch above the drawing changes the drawing and
// the list beside it, in the same layout and the same words. Nothing opens as a separate page.
import { lazy, Suspense, useState } from 'react'
import { catalogItems, isGateItem } from './catalogData'
import { itemNote, itemSrc, placesOnMap } from './IsoCatalog'
import { itemMaterials } from './itemMaterials'
import { ItemStrip } from './ItemStrip'
import { Swatch } from './Swatch'
import { defaultChoice, OptionsChoices, OptionsDrawing, type Choice } from './DesignOptions'
import { DetailSheet } from '../details/DetailSheet'
import { detailsSheet } from '../details/detailsData'
import { vignettesSheet } from '../details/vignettesData'

// it brings the 3D models with it, so it comes only when it is asked for
const InStreet = lazy(() => import('../instreet/InStreet'))

type View = 'drawing' | 'options' | 'street'
type Props = {
  open: number
  onOpen: (n: number | null) => void
  onShowOnMap: (code: string) => void
  onOpenGate: () => void
}

export function ItemView({ open, onOpen, onShowOnMap, onOpenGate }: Props) {
  const [view, setView] = useState<View>('drawing')
  const [mark, setMark] = useState<number | null>(null)
  /** the catalog's own drawing opens big, as in the catalog; the close-up and the 1:20 detail wait small in the corner */
  const [big, setBig] = useState<'item' | 'vig' | 'sheet'>('item')
  /** the test in the street writes its own side */
  const [side, setSide] = useState<HTMLElement | null>(null)
  const [mat, setMat] = useState<number | null>(null)
  const [peek, setPeek] = useState<Partial<Choice> | null>(null)
  const [choices, setChoices] = useState<Record<number, Choice>>({})
  const item = catalogItems.find((i) => i.n === open)!
  const vig = vignettesSheet.details.find((d) => d.catalog.includes(open))
  const sheet = detailsSheet.details.find((d) => d.catalog.includes(open))
  const c = choices[open] ?? defaultChoice
  const views: { id: View; label: string }[] = [
    { id: 'drawing', label: 'הפרט' },
    { id: 'options', label: 'אפשרויות עיצוב' },
    { id: 'street', label: 'בדיקה ברחוב' },
  ]
  const shown: View = views.some((v) => v.id === view) ? view : 'drawing'
  const go = (v: View) => {
    setPeek(null)
    setMark(null)
    setMat(null)
    setBig('item')
    setView(v)
  }
  const pick = (n: number) => {
    setPeek(null)
    setMark(null)
    setMat(null)
    setBig('item')
    onOpen(n)
  }

  return (
    <section className="item-view" aria-labelledby="item-title">
      <ItemStrip open={open} onOpen={(n) => (n === null ? onOpen(null) : pick(n))} />

      <div className="item-main">
        <div className="item-drawing">
          <div className="map-tabs item-views" role="group" aria-label="איך לראות את הפרט">
            {views.map((v) => (
              <button key={v.id} type="button" aria-pressed={shown === v.id} onClick={() => go(v.id)}>
                {v.label}
              </button>
            ))}
          </div>
          {shown === 'drawing' && (
            <div className="item-pair">
              {(() => {
                const main =
                  big === 'sheet' && sheet ? (
                    <DetailSheet compact labelled sheet={detailsSheet} detail={sheet.id} onDetail={() => {}} mark={mark} onMark={setMark} />
                  ) : big === 'vig' && vig ? (
                    <DetailSheet compact labelled sheet={vignettesSheet} detail={vig.id} onDetail={() => {}} mark={mark} onMark={setMark} />
                  ) : (
                    <img className="item-img" src={itemSrc(item)} alt={item.name} />
                  )
                const others: { id: 'item' | 'vig' | 'sheet'; src: string; label: string }[] = [
                  { id: 'item' as const, src: item.image, label: 'בקטלוג' },
                  ...(vig ? [{ id: 'vig' as const, src: vig.image, label: 'הדמיה' }] : []),
                  ...(sheet ? [{ id: 'sheet' as const, src: sheet.image, label: '1:20' }] : []),
                ].filter((o) => o.id !== big)
                return (
                  <>
                    {main}
                    {others.length > 0 ? (
                      <div className="item-insets">
                        {others.map((o) => (
                          <button
                            key={o.id}
                            type="button"
                            className="item-inset"
                            aria-label={o.label}
                            onClick={() => {
                              setMark(null)
                              setBig(o.id)
                            }}
                          >
                            <img src={`${import.meta.env.BASE_URL}${o.src}`} alt="" />
                            <span>{o.label}</span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                  </>
                )
              })()}
            </div>
          )}
          {shown === 'options' && <OptionsDrawing item={item} c={peek ? { ...c, ...peek } : c} set={(p) => setChoices({ ...choices, [open]: { ...c, ...p } })} />}
          {shown === 'street' && <Suspense fallback={<p role="status">נטען</p>}><InStreet item={item.n} name={item.name} side={side} /></Suspense>}
        </div>

        <aside className="item-side">
          <h2 id="item-title" className="display">
            <span className="item-n">{item.n}</span> {item.name}
          </h2>
          {shown === 'street' && <div ref={setSide} />}

          {shown === 'drawing' && (
            <>
              {vig?.intro ? <p className="item-intro">{vig.intro}</p> : itemNote(item) && <p className="item-intro">{itemNote(item)}</p>}
            </>
          )}
          {shown === 'drawing' && itemMaterials(item.n).length > 0 && (() => {
            const mats = itemMaterials(item.n)
            const on = mat !== null ? mats[mat] : null
            return (
              <div className="item-mats">
                {on && (
                  <figure className="item-mat-big">
                    <span className="mat-circle is-big">
                      <Swatch p={on.photo} />
                    </span>
                    <figcaption>
                      <strong>{on.name}</strong>
                      {on.material && <span>{on.material}</span>}
                    </figcaption>
                  </figure>
                )}
                <ul role="group" aria-label="החומרים">
                  {mats.map((mt, i) => (
                    <li key={i}>
                      <button type="button" aria-pressed={mat === i} onClick={() => setMat(mat === i ? null : i)}>
                        <span className="mat-circle">
                          <Swatch p={mt.photo} />
                        </span>
                        <span>{mt.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )
          })()}
          {shown === 'drawing' && big === 'sheet' && detailsSheet.missingMarks.length > 0 && (
            <p className="item-missing">חסר בפיגמה: פריט {detailsSheet.missingMarks.join(', ')}</p>
          )}
          {shown === 'options' && (
            <>
              <OptionsChoices item={item} c={c} peek={setPeek} set={(p) => setChoices({ ...choices, [open]: { ...c, ...p } })} />
            </>
          )}

          {shown === 'drawing' && (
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
