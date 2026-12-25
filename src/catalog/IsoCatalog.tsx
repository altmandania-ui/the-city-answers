// "קטלוג הפרטים" from the Figma frame "פרטים · קטלוג איזומטרי", live.
// Filter by the map's route-element codes (א1–א6), open an item for its details, enlarge the drawing,
// walk through the items with the arrow keys, and jump to the places on the map that carry the item's code.
import { useEffect, useRef, useState } from 'react'
import { Key, SYM } from '../components/Key'
import { routeMap, gateMap } from '../maps/mapData'
import { KeyTitle } from '../maps/MapView'
import { SPECS } from './designSpecs'
import { catalogItems, catalogSubtitle, catalogTitle, isGateItem, itemsForCode, type CatalogItem } from './catalogData'
import { MoreMark } from '../board/signs'
import { newItems } from './newItems'
import { isoSrc } from './ItemStrip'

const NONE = 'none'
/** the caption without its map codes: what is left is the catalog's own note about the detail */
const note = (i: CatalogItem) => i.caption.split(' · ').filter((p) => !/^א\d$/.test(p)).join(' · ')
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

export { src as itemSrc, note as itemNote, placesOnMap }

export function IsoCatalog({ open, onOpen, filter, onFilter }: Pick<Props, 'open' | 'onOpen' | 'filter' | 'onFilter'>) {
  const shown = catalogItems.filter((i) => matches(i, filter)).length + (filter === NONE ? newItems.length : 0)
  return (
    <section className="iso-catalog" aria-labelledby="iso-title">
      <div className="iso-head">
        <KeyTitle text={catalogTitle} id="iso-title" />
        <p className="map-subtitle">{catalogSubtitle}</p>
      </div>
      {/* filtering is a click on a tag under a drawing; the line below only says what is shown */}
      <p className="iso-filter-state" aria-live="polite">
        {filter ? (
          <>
            {filter === NONE ? 'בלי סימון במפה' : <span className="code-tag">{filter}</span>} · {shown} מתוך {catalogItems.length + newItems.length}{' '}
            <button type="button" onClick={() => onFilter(null)}>
              הצגת הכול
            </button>
          </>
        ) : (
          <span className="muted">לחיצה על סימון אדום מראה רק את הפרטים שלו</span>
        )}
      </p>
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
              </button>
              <span className="iso-caption">
                {i.codes.map((c) => (
                  <button key={c} type="button" className="iso-tag" aria-pressed={filter === c} title={`רק ${c}`} onClick={() => onFilter(filter === c ? null : c)}>
                    <span className="code-tag">{c}</span>
                  </button>
                ))}
                {note(i) && <span className="iso-note-small">{note(i)}</span>}
              </span>
            </li>
          )
        })}
        {newItems.map((i) => (
          <li key={i.n} className={filter === null || filter === NONE ? '' : 'is-faded'}>
            <button type="button" className="iso-item" aria-pressed={open === i.n} onClick={() => onOpen(open === i.n ? null : i.n)}>
              <img src={isoSrc(i)} alt="" />
              <span className="iso-name">
                <span className="iso-n">{i.shown}</span> {i.name}
              </span>
            </button>
            <span className="iso-caption">
              <span className="iso-note-small">{i.today}</span>
            </span>
          </li>
        ))}
      </ul>
      <Key
        items={[
          { sym: SYM.people, label: 'ילד · מבוגר' },
          { sym: SYM.tag, label: 'סימון במפה (א1-א6)' },
        ]}
      />
    </section>
  )
}

/** The card for one item: the drawing (which can be enlarged), its caption, and where it sits on the map. */
/** the caption without its map codes: what is left is the catalog's own note about the detail */

export function IsoCard({ open, onOpen, onShowOnMap, onOpenGate }: Pick<Props, 'open' | 'onOpen' | 'onShowOnMap' | 'onOpenGate'>) {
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

  if (!item) return null

  const siblings = item.codes.flatMap((c) => itemsForCode(c)).filter((x) => x.n !== item.n)
  return (
    <section className="iso-detail" aria-labelledby="iso-card-title">
      <div className="iso-detail-body" aria-live="polite">
        <button type="button" className="iso-detail-img" onClick={() => setBig(true)} aria-label={`הגדלה: ${item.name}`}>
          <img src={src(item)} alt="" />
        </button>

        <div className="iso-detail-info">
          {/* the catalog's caption, word for word: map codes become tags, the rest is the note */}
          {note(item) && <p className="iso-note">{note(item)}</p>}

          {SPECS[item.n] && (
            <section className="iso-detail-block" aria-label="חומרים">
              <h3>חומרים · מתוך {SPECS[item.n].from}</h3>
              <ul className="iso-specs">
                {SPECS[item.n].lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </section>
          )}

          <section className="iso-detail-block" aria-label="איפה זה במפה">
            <h3>איפה זה במפה</h3>
            {item.codes.length ? (
              item.codes.map((c) => (
                <button key={c} type="button" className="iso-link" onClick={() => onShowOnMap(c)}>
                  <span className="code-tag">{c}</span>
                  <span>{placesOnMap(c) === 1 ? 'מקום אחד במפה' : `${placesOnMap(c)} מקומות במפה`}</span>
                </button>
              ))
            ) : (
              <p className="muted">לפרט הזה אין סימון א׳ במפה.</p>
            )}
            {isGateItem(item) && (
              <button type="button" className="iso-link" onClick={onOpenGate}>
                <span className="code-tag is-gate">שער</span>
                <span>בתקריב של שער בית הספר</span>
              </button>
            )}
          </section>

          {siblings.length > 0 && (
            <section className="iso-detail-block" aria-label="עוד פרטים באותו סימון">
              <h3>עוד באותו סימון</h3>
              <ul className="iso-siblings">
                {siblings.map((s) => (
                  <li key={s.n}>
                    <button type="button" className="iso-sibling" onClick={() => onOpen(s.n)}>
                      <img src={src(s)} alt="" />
                      <span>
                        {s.n} {s.name}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

        </div>
      </div>

      <dialog ref={dialog} className="iso-dialog" aria-label={item.name} onClose={() => setBig(false)} onClick={(e) => e.target === e.currentTarget && setBig(false)}>
        <img src={src(item)} alt={`${item.name}: ${item.caption}`} />
        <p>
          <strong>
            {item.n} {item.name}
          </strong>{' '}
          {item.caption}
        </p>
        <button type="button" className="sign-btn close-x" aria-label="סגירה" title="סגירה" onClick={() => setBig(false)}>
          <MoreMark open />
        </button>
      </dialog>
    </section>
  )
}
