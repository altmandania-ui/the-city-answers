// "קטלוג הפרטים" from the Figma frame "פרטים · קטלוג איזומטרי", live.
// Filter by the map's route-element codes (א1–א6), open an item for its details, enlarge the drawing,
// walk through the items with the arrow keys, and jump to the places on the map that carry the item's code.
import { useEffect, useRef, useState } from 'react'
import { Key, SYM } from '../components/Key'
import { routeMap, gateMap } from '../maps/mapData'
import { KeyTitle } from '../maps/MapView'
import { catalogCodes, catalogItems, catalogSubtitle, catalogTitle, isGateItem, itemsForCode, type CatalogItem } from './catalogData'

const NONE = 'none'
const src = (i: CatalogItem) => `${import.meta.env.BASE_URL}${i.image}`
const placesOnMap = (code: string) => routeMap.tags.filter((t) => t.label === code).length + gateMap.tags.filter((t) => t.label === code).length

type Props = {
  open: number | null
  onOpen: (n: number | null) => void
  filter: string | null
  onFilter: (f: string | null) => void
  onShowOnMap: (code: string) => void
  onOpenGate: () => void
  onOptions: () => void
  optionsOpen?: boolean
}

const matches = (i: CatalogItem, f: string | null) => f === null || (f === NONE ? i.codes.length === 0 : i.codes.includes(f))

export function IsoCatalog({ open, onOpen, filter, onFilter }: Pick<Props, 'open' | 'onOpen' | 'filter' | 'onFilter'>) {
  const shown = catalogItems.filter((i) => matches(i, filter)).length
  return (
    <section className="iso-catalog" aria-labelledby="iso-title">
      <div className="iso-head">
        <KeyTitle text={catalogTitle} id="iso-title" />
        <p className="map-subtitle">{catalogSubtitle}</p>
      </div>
      <div className="iso-filter" role="group" aria-label="סינון לפי סימון במפה">
        <button type="button" aria-pressed={filter === null} onClick={() => onFilter(null)}>
          הכול
        </button>
        {catalogCodes.map((c) => (
          <button key={c} type="button" aria-pressed={filter === c} onClick={() => onFilter(filter === c ? null : c)}>
            <span className="code-tag">{c}</span> {itemsForCode(c).length === 1 ? itemsForCode(c)[0].name : `${itemsForCode(c).length} פרטים`}
          </button>
        ))}
        <button type="button" aria-pressed={filter === NONE} onClick={() => onFilter(filter === NONE ? null : NONE)}>
          בלי סימון במפה
        </button>
        <span className="iso-count" aria-live="polite">
          {filter === null ? `${catalogItems.length} פרטים` : `${shown} מתוך ${catalogItems.length}`}
        </span>
      </div>
      <ul className="iso-grid">
        {catalogItems.map((i) => {
          const on = matches(i, filter)
          return (
            <li key={i.n} className={on ? '' : 'is-faded'}>
              <button type="button" className="iso-item" aria-pressed={open === i.n} onClick={() => onOpen(open === i.n ? null : i.n)}>
                <img src={src(i)} alt="" />
                <span className="iso-name">
                  <span className="iso-n">{i.n}</span> {i.name}
                </span>
                <span className="iso-caption">
                  {i.codes.length > 0 && i.caption === i.codes.join('') ? (
                    <span className="code-tag">{i.caption}</span>
                  ) : (
                    i.caption
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <Key
        items={[
          { sym: SYM.people, label: 'ילד · מבוגר' },
          { sym: SYM.tag, label: 'סימון במפה (א1–א6)' },
        ]}
      />
    </section>
  )
}

/** The card for one item: the drawing (which can be enlarged), its caption, and where it sits on the map. */
/** the caption without its map codes: what is left is the catalog's own note about the detail */
const note = (i: CatalogItem) => i.caption.split(' · ').filter((p) => !/^א\d$/.test(p)).join(' · ')

export function IsoCard({ open, onOpen, onShowOnMap, onOpenGate, onOptions, optionsOpen = false }: Pick<Props, 'open' | 'onOpen' | 'onShowOnMap' | 'onOpenGate' | 'onOptions' | 'optionsOpen'>) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [big, setBig] = useState(false)
  const item = open ? catalogItems.find((i) => i.n === open)! : null

  // arrow keys walk through the catalog (Hebrew reads right to left, so the left arrow is "next")
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select, dialog[open]')) return
      const at = open ?? 0
      if (e.key === 'ArrowLeft') onOpen(Math.min(catalogItems.length, at + 1))
      else if (e.key === 'ArrowRight') onOpen(Math.max(1, at - 1))
      else if (e.key === 'Escape' && open && !big) onOpen(null)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onOpen, big])

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (big && !d.open) d.showModal()
    if (!big && d.open) d.close()
  }, [big])

  if (!item)
    return (
      <section className="card iso-card">
        <div className="card-head">
          <p className="card-station">קטלוג</p>
          <h2 className="display">{catalogSubtitle}</h2>
        </div>
        <div className="card-body">
          <p>בחרו פרט כדי לראות אותו בגדול ולמצוא אותו על המפה.</p>
          <p className="muted">אפשר לעבור בין הפרטים בחיצים במקלדת, ולסנן לפי הסימון שלהם במפה (א1–א6).</p>
        </div>
      </section>
    )

  const siblings = item.codes.flatMap((c) => itemsForCode(c)).filter((x) => x.n !== item.n)
  return (
    <section className="card iso-card" aria-labelledby="iso-card-title">
      <div className="card-head">
        <p className="card-station">
          פרט {item.n} מתוך {catalogItems.length}
        </p>
        <h2 id="iso-card-title" className="display">
          {item.name}
        </h2>
      </div>
      <div className="card-body" aria-live="polite">
        <button type="button" className="iso-big" onClick={() => setBig(true)} aria-label={`הגדלה: ${item.name}`}>
          <img src={src(item)} alt="" />
          <span className="iso-zoom">הגדלה</span>
        </button>
        {/* the catalog's caption, word for word: map codes become tags, the rest is the note */}
        {note(item) && <p className="iso-note">{note(item)}</p>}
        <button type="button" className={`btn opt-open${optionsOpen ? ' is-on' : ''}`} aria-pressed={optionsOpen} onClick={onOptions}>
          {optionsOpen ? 'סגירת אפשרויות העיצוב' : 'אפשרויות עיצוב: רוחב, מיקום וריצוף'}
        </button>

        <section className="iso-facts" aria-label="איפה זה במפה">
          <h3>איפה זה במפה</h3>
          {item.codes.length ? (
            item.codes.map((c) => (
              <button key={c} type="button" className="iso-fact" onClick={() => onShowOnMap(c)}>
                <span className="code-tag">{c}</span>
                <span>{placesOnMap(c) === 1 ? 'מקום אחד במפה' : `${placesOnMap(c)} מקומות במפה`}</span>
                <span className="iso-go">הצגה במפה</span>
              </button>
            ))
          ) : (
            <p className="muted">לפרט הזה אין סימון א׳ במפה.</p>
          )}
          {isGateItem(item) && (
            <button type="button" className="iso-fact" onClick={onOpenGate}>
              <span className="code-tag is-gate">שער</span>
              <span>בתקריב של שער בית הספר</span>
              <span className="iso-go">לתקריב</span>
            </button>
          )}
        </section>

        {siblings.length > 0 && (
          <section className="iso-facts" aria-label="עוד פרטים באותו סימון">
            <h3>עוד באותו סימון</h3>
            <ul className="iso-siblings">
              {siblings.map((s) => (
                <li key={s.n}>
                  <button type="button" className="iso-sibling" onClick={() => onOpen(s.n)}>
                    <img src={src(s)} alt="" />
                    <span>
                      <b>{s.n}</b> {s.name}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <div className="step-nav">
        <button type="button" className="btn" onClick={() => onOpen(Math.max(1, item.n - 1))} disabled={item.n === 1}>
          הקודם
        </button>
        <span className="step-count">
          {item.n} / {catalogItems.length}
        </span>
        <button type="button" className="btn" onClick={() => onOpen(Math.min(catalogItems.length, item.n + 1))} disabled={item.n === catalogItems.length}>
          הבא
        </button>
      </div>

      <dialog ref={dialog} className="iso-dialog" aria-label={item.name} onClose={() => setBig(false)} onClick={(e) => e.target === e.currentTarget && setBig(false)}>
        <img src={src(item)} alt={`${item.name}: ${item.caption}`} />
        <p>
          <strong>
            {item.n} {item.name}
          </strong>{' '}
          {item.caption}
        </p>
        <button type="button" className="btn" onClick={() => setBig(false)}>
          סגירה
        </button>
      </dialog>
    </section>
  )
}
