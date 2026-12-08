import { cells, data, stationById, stepFor, type Board, type Direction, type Mode } from '../data'
import { cellText } from '../board/Board'
import { Sources, stripTags, tagsIn } from './Sources'

/** Text as written in the document, without its [source tags]: they are listed under "מקורות" instead. */
export function Rich({ text }: { text: string }) {
  return <>{stripTags(text)}</>
}

type Props = { index: number; board: Board; mode?: Mode; direction?: Direction; onStep: (i: number) => void }

function isDirectional(i: number) {
  const c = cells[i]
  return c.kind === 'square' && c.direction !== 'base'
}

export function Card({ index, board, mode = 'weekday', direction = 'both', onStep }: Props) {
  // alternative C: a square of direction A or B is empty there
  const emptyInC = board === 'responsive' && direction === 'C' && isDirectional(index)
  const cell = cells[index]
  const station = cell.kind === 'walk' ? null : stationById.get(cell.stationId)
  const text = cellText(cell, board, direction)

  let heading: string
  let body: React.ReactNode = null
  let tags: string[] = []

  if (cell.kind === 'station') {
    const s = station!
    heading = `תחנה ${s.n}: ${s.name}`
    if (board === 'today') {
      body = (
        <>
          <p>
            <strong>מה יש שם היום. </strong>
            {s.today}
          </p>
          <p>
            <strong>מה הילד פוגש. </strong>
            {s.childExperience}
          </p>
          {s.sourceNote && (
            <p className="note">
              <Rich text={s.sourceNote} />
            </p>
          )}
        </>
      )
      tags = [...s.sources, ...tagsIn(s.sourceNote ?? '')]
    } else {
      const here = cells.filter((c) => c.kind === 'square' && c.stationId === s.id && !(direction === 'C' && c.direction !== 'base'))
      body = (
        <>
          <p>
            <strong>מה העיר עונה בתחנה הזו:</strong>
          </p>
          <ul>
            {here.map((c) => c.kind === 'square' && <li key={c.id}>{c.responsive}</li>)}
          </ul>
        </>
      )
      tags = [...new Set(here.flatMap((c) => (c.kind === 'square' ? c.sources : [])))]
    }
  } else if (cell.kind === 'square') {
    heading = `משבצת ${cell.number}`
    const step = stepFor(cell.step)
    body = (
      <>
        <p className="square-text">
          {text ||
            (emptyInC ? (
              <span className="muted">בחלופה ג׳ המשבצת הזו ריקה: היא שייכת לכיוון {cell.direction === 'A' ? 'א׳' : 'ב׳'}.</span>
            ) : (
              <span className="muted">בלוח של היום המשבצת הזו ריקה: הדבר הזה עוד לא קיים.</span>
            ))}
        </p>
        {board === 'responsive' && step && !emptyInC && (
          <div className="why">
            {step.title && <p className="why-title">{step.title}</p>}
            {step.why.map((w, i) => (
              <p key={i}>
                {w.label && <strong>{w.label}: </strong>}
                <Rich text={w.text} />
              </p>
            ))}
          </div>
        )}
      </>
    )
    tags = emptyInC ? [] : [...cell.sources, ...(board === 'responsive' && step ? step.why.flatMap((w) => tagsIn(w.text)) : [])]
  } else {
    heading = `משבצת ${cell.number}`
    body = <p className="muted">משבצת הליכה.</p>
  }

  // night and Shabbat: what this square's layers do in that mode (the time-mode table in project.md)
  const modeRows =
    mode !== 'weekday' && cell.kind === 'square' ? data.timeModes.table.filter((r) => cell.layerIds.includes(r.layerId)) : []
  const modeName = mode === 'night' ? 'בלילה' : 'בשבת וחג'

  return (
    <section className="card" aria-labelledby="card-title">
      <div className="card-head">
        <h2 id="card-title" className="display">
          {heading}
        </h2>
        {station && cell.kind !== 'station' && <p className="card-station">תחנה {station.n}: {station.name}</p>}
      </div>
      <div className="card-body" aria-live="polite">
        {body}
        {mode !== 'weekday' && cell.kind === 'square' && (
          <div className="mode-rows">
            <p className="why-title">{modeName}</p>
            {modeRows.length ? (
              modeRows.map((r) => (
                <p key={r.layer}>
                  <strong>{r.layer}: </strong>
                  {r[mode]}
                </p>
              ))
            ) : (
              <p className="muted">לשכבות של המשבצת הזו אין שורה בטבלת מצבי הזמן.</p>
            )}
          </div>
        )}
        <Sources tags={tags} />
      </div>
      <div className="step-nav">
        <button type="button" className="btn" onClick={() => onStep(index - 1)} disabled={index === 0}>
          צעד אחורה
        </button>
        <span className="step-count">
          {index + 1} / {cells.length}
        </span>
        <button type="button" className="btn btn-primary" onClick={() => onStep(index + 1)} disabled={index === cells.length - 1}>
          צעד הבא
        </button>
      </div>
    </section>
  )
}

/** Under the board, one line: back, the square's name and its one main sentence, forward. Everything else is behind "עוד",
 *  because the squares already carry their own text on the board. */
export function Caption({ index, board, mode = 'weekday', direction = 'both', onStep }: Props) {
  const cell = cells[index]
  const station = cell.kind === 'walk' ? null : stationById.get(cell.stationId)
  const text = cellText(cell, board, direction)
  const name = cell.kind === 'station' ? `${station!.n} · ${station!.name}` : `משבצת ${cell.number}`
  const main = cell.kind === 'station' ? (board === 'today' ? station!.childExperience : null) : cell.kind === 'square' ? text || null : null
  return (
    <div className="caption" aria-live="polite">
      <button type="button" className="caption-step" onClick={() => onStep(index - 1)} disabled={index === 0} aria-label="צעד אחורה">
        ›
      </button>
      <p className="caption-line">
        <strong>{name}</strong>
        {main && <span>{main}</span>}
      </p>
      <details className="caption-more">
        <summary>עוד</summary>
        <div className="caption-more-body">
          <Card index={index} board={board} mode={mode} direction={direction} onStep={onStep} />
        </div>
      </details>
      <span className="caption-count">
        {index + 1}/{cells.length}
      </span>
      <button type="button" className="caption-step" onClick={() => onStep(index + 1)} disabled={index === cells.length - 1} aria-label="צעד הבא">
        ‹
      </button>
    </div>
  )
}
