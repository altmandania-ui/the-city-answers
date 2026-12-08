// The eight layers: a row of chips, and the card that opens when one is turned on.
// Everything shown comes from the layers table in content/project.md (via data.json).
import { cells, data, stationById, type Board } from '../data'
import { cellText } from '../board/Board'
import { sourceLabels } from './Sources'

export const layerById = new Map(data.layers.map((l) => [l.id, l]))

type ChipsProps = { active: string | null; onChange: (id: string | null) => void }

export function LayerChips({ active, onChange }: ChipsProps) {
  return (
    <div className="layer-chips" role="group" aria-label="שכבות">
      {data.layers.map((l) => (
        <button
          key={l.id}
          type="button"
          className="chip"
          title={l.whatCityDoes}
          aria-pressed={active === l.id}
          style={{ ['--lc' as string]: `var(--${l.colour})` }}
          onClick={() => onChange(active === l.id ? null : l.id)}
        >
          <span className="chip-dot" aria-hidden="true" />
          {l.name}
        </button>
      ))}
    </div>
  )
}

type CardProps = { layerId: string; board: Board; current: number; onSelect: (i: number) => void; onClose: () => void }

export function LayerCard({ layerId, board, current, onSelect, onClose }: CardProps) {
  const l = layerById.get(layerId)!
  const squares = cells.map((c, i) => ({ c, i })).filter(({ c }) => c.kind === 'square' && c.layerIds.includes(layerId))

  return (
    <section className="card layer-card" aria-labelledby="layer-title" style={{ ['--lc' as string]: `var(--${l.colour})` }}>
      <div className="card-head">
        <p className="card-station layer-badge">שכבה {l.n} מתוך {data.layers.length}</p>
        <h2 id="layer-title" className="display">
          {l.name}
        </h2>
      </div>
      <div className="card-body" aria-live="polite">
        <h3>מה העיר עושה</h3>
        <p>{l.whatCityDoes}</p>

        <h3>רעיונות שלנו</h3>
        <p>{l.ideas}</p>

        <h3>הבסיס</h3>
        <ul className="basis-list">
          {l.basis.flatMap((b, i) =>
            sourceLabels(b.source).map((label, j) => (
              <li key={`${i}-${j}`} title={`[${b.source}]`}>
                {b.text && <strong>{b.text} </strong>}
                {label}
              </li>
            )),
          )}
        </ul>

        <h3>על הלוח</h3>
        {squares.length ? (
          <ul className="layer-squares">
            {squares.map(({ c, i }) => {
              if (c.kind !== 'square') return null
              const text = cellText(c, board)
              return (
                <li key={c.id}>
                  <button type="button" className="layer-square" aria-current={i === current ? 'step' : undefined} onClick={() => onSelect(i)}>
                    <span className="layer-square-n">{c.number}</span>
                    <span>
                      {text || <span className="muted">בלוח של היום המשבצת ריקה.</span>}
                      <span className="layer-square-station"> {stationById.get(c.stationId)?.name}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="muted">אין משבצת בלוח שמשויכת לשכבה הזו.</p>
        )}

        <h3>מי אחראי</h3>
        <p className="missing">חסר במסמך: אין שיוך אחריות לשכבה הזו בנפרד.</p>

        <h3>אתיקה</h3>
        <p className="missing">חסר במסמך: אין כללי אתיקה לשכבה הזו בנפרד.</p>
      </div>
      <div className="step-nav">
        <button type="button" className="btn" onClick={onClose}>
          סגירת השכבה
        </button>
      </div>
    </section>
  )
}

/** Under the board while a layer is on: its name and what the city does, the rest behind "עוד" */
export function LayerCaption({ layerId, onClose }: { layerId: string; onClose: () => void }) {
  const l = layerById.get(layerId)!
  return (
    <div className="caption is-layer" style={{ ['--lc' as string]: `var(--${l.colour})` }} aria-live="polite">
      <span className="caption-dot" aria-hidden="true" />
      <p className="caption-line">
        <strong>{l.name}</strong>
        <span>{l.whatCityDoes}</span>
      </p>
      <details className="caption-more">
        <summary>עוד</summary>
        <div className="caption-more-body">
          <p>
            <strong>רעיונות שלנו: </strong>
            {l.ideas}
          </p>
        </div>
      </details>
      <button type="button" className="caption-step" onClick={onClose} aria-label="סגירת השכבה">
        ×
      </button>
    </div>
  )
}
