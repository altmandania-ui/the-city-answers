// The details of one place on the board (a drawing and what it stands for), and the catalog of all of them.
// Everything shown comes from data.json; the drawings are the files in public/illustrations/.
import { cells, stationById, type SquareCell } from '../data'
import { Rich } from './Card'
import { layerById } from './Layers'
import { Sources, tagsIn } from './Sources'
import { MoreMark } from '../board/signs'

const ILLUSTRATIONS = `${import.meta.env.BASE_URL}illustrations/`

export type Place = {
  id: string
  cellIndex: number
  title: string
  stationName: string
  squares: SquareCell[]
  /** which drawing files exist for this place, with their labels */
  states: { file: string; label: string }[]
}

// alternative C has its own drawing only where it differs from today (see scripts/draw-vignettes.ts)
const HAS_C = new Set(['tama-fence', 'school-gate'])

export const places: Place[] = cells.flatMap((c, i): Place[] => {
  if (c.kind === 'walk' || !c.vignette) return []
  const s = stationById.get(c.stationId)!
  const squares = cells.filter((x): x is SquareCell => x.kind === 'square' && (c.kind === 'station' ? x.stationId === s.id : x.id === c.id))
  const states = [
    { file: 'today', label: 'היום' },
    { file: 'responsive', label: 'העיר עונה' },
    { file: 'night', label: 'לילה' },
    { file: 'shabbat', label: 'שבת וחג' },
    ...(HAS_C.has(c.vignette) ? [{ file: 'c', label: 'חלופה ג׳' }] : []),
  ].map((st) => ({ ...st, file: `${ILLUSTRATIONS}${c.vignette}.${st.file}.svg` }))
  return [
    {
      id: c.vignette,
      cellIndex: i,
      title: c.kind === 'station' ? `תחנה ${s.n}: ${s.name}` : `משבצת ${c.number}`,
      stationName: s.name,
      squares,
      states,
    },
  ]
})
export const placeById = new Map(places.map((p) => [p.id, p]))

const dirName = { A: 'כיוון א׳', B: 'כיוון ב׳', base: 'בסיס' } as const

/** The details card for one place: the drawings in every state, what is there, and its squares. */
export function PlaceCard({ id, onSelect, onClose }: { id: string; onSelect: (i: number) => void; onClose: () => void }) {
  const p = placeById.get(id)!
  const cell = cells[p.cellIndex]
  const station = cell.kind !== 'walk' ? stationById.get(cell.stationId)! : null
  const layerIds = [...new Set(p.squares.flatMap((s) => s.layerIds))]
  const tags = [...(cell.kind === 'station' && station ? [...station.sources, ...tagsIn(station.sourceNote ?? '')] : []), ...p.squares.flatMap((s) => s.sources)]

  return (
    <section className="card place-card" aria-labelledby="place-title">
      <button type="button" className="iso-back" onClick={onClose}>
        כל המקומות
      </button>
      <div className="card-head">
        <p className="card-station">פרטים</p>
        <h2 id="place-title" className="display">
          {p.title}
        </h2>
        {cell.kind === 'square' && <p className="muted">ליד {p.stationName}</p>}
      </div>
      <div className="card-body">
        <div className="place-states">
          {p.states.map((st) => (
            <figure key={st.file}>
              <img src={st.file} alt="" />
              <figcaption>{st.label}</figcaption>
            </figure>
          ))}
        </div>

        {cell.kind === 'station' && station && (
          <>
            <h3>מה יש שם היום</h3>
            <p>{station.today}</p>
            <h3>מה הילד פוגש</h3>
            <p>{station.childExperience}</p>
            {station.sourceNote && (
              <p className="note">
                <Rich text={station.sourceNote} />
              </p>
            )}
          </>
        )}

        <h3>{p.squares.length === 1 ? 'המשבצת' : 'המשבצות בתחנה'}</h3>
        <ul className="place-squares">
          {p.squares.map((s) => (
            <li key={s.id}>
              <button type="button" className="layer-square" onClick={() => onSelect(cells.indexOf(s))}>
                <span className="layer-square-n">{s.number}</span>
                <span>
                  <span className="place-row">
                    <strong>היום: </strong>
                    {s.today ?? <span className="muted">עוד לא קיים.</span>}
                  </span>
                  <span className="place-row">
                    <strong>העיר עונה: </strong>
                    {s.responsive}
                  </span>
                  <span className="place-dir">{dirName[s.direction]}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        {layerIds.length > 0 && (
          <>
            <h3>שכבות</h3>
            <p className="place-layers">
              {layerIds.map((lid) => {
                const l = layerById.get(lid)!
                return (
                  <span key={lid} className="chip is-static" style={{ ['--lc' as string]: `var(--${l.colour})` }}>
                    <span className="chip-dot" aria-hidden="true" />
                    {l.name}
                  </span>
                )
              })}
            </p>
          </>
        )}

        <Sources tags={tags} />
      </div>
      <div className="step-nav">
        <button type="button" className="sign-btn close-x" aria-label="סגירה" title="סגירה" onClick={onClose}>
          <MoreMark open />
        </button>
      </div>
    </section>
  )
}

/** The catalog page: every place on the board, side by side. */
export function Catalog({ active, onOpen }: { active: string | null; onOpen: (id: string) => void }) {
  return (
    <section className="catalog" aria-labelledby="catalog-title">
      <h2 id="catalog-title" className="display">
        פרטים
      </h2>
      <ul className="catalog-grid">
        {places.map((p) => {
          const cell = cells[p.cellIndex]
          const line = cell.kind === 'station' ? stationById.get(cell.stationId)!.today : p.squares[0]?.responsive
          return (
            <li key={p.id}>
              <button type="button" className="catalog-item" aria-pressed={active === p.id} onClick={() => onOpen(p.id)}>
                <span className="catalog-pics">
                  <img src={p.states[0].file} alt="" />
                  <img src={p.states[1].file} alt="" />
                </span>
                <span className="catalog-title">{p.title}</span>
                <span className="catalog-line">{line}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="muted">לכל מקום ציור של היום וציור של העיר עונה. לחיצה פותחת את הפרטים.</p>
    </section>
  )
}
