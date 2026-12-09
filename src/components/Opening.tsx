// The board's title block, like a map's: under the site title, one quiet sentence on what this board is.
// The full text behind "+" is the project's own summary, thesis and research question, as written.
import { useState } from 'react'
import { data, type Board, type Mode } from '../data'
import { firstSentence, untag } from './Note'
import { SourceList, tagsIn } from './Sources'
import { MoreMark } from '../board/signs'
import '@fontsource/heebo/300.css'
import './opening.css'

// Every line is the project's own text (content/project.md through data.json), untagged for reading:
// today: the research question · where the city answers: the summary's first sentence · night and Shabbat: the time layer's rule.
const rule = untag(data.timeModes.rule.split(':')[1]?.split('.')[0] ?? '') + '.'
const line = (board: Board, mode: Mode) => (board === 'today' ? untag(data.intro.researchQuestion) : mode !== 'weekday' ? rule : firstSentence(data.intro.summary))

export function Opening({ board, mode }: { board: Board; mode: Mode }) {
  const [more, setMore] = useState(false)
  const { summary, thesis, researchQuestion } = data.intro
  const full = [summary, thesis, researchQuestion].filter(Boolean)
  const tags = [...new Set(full.flatMap(tagsIn))]
  return (
    <span className="note opening">
      <span className="note-lead opening-lead">
        <span className="opening-dot" aria-hidden="true" />
        <span>
          {line(board, mode)}{' '}
          <button type="button" className="sign-btn is-quiet" aria-expanded={more} aria-label={more ? 'סגירה' : 'על הפרויקט: המלא ומקורות'} title={more ? 'סגירה' : 'על הפרויקט'} onClick={() => setMore((m) => !m)}>
            <MoreMark open={more} />
          </button>
        </span>
      </span>
      {more && (
        <span className="note-full">
          {full.map((f) => (
            <span key={f} className="note-full-p">
              {untag(f)}
            </span>
          ))}
          {tags.length > 0 && <SourceList tags={tags} />}
        </span>
      )}
    </span>
  )
}
