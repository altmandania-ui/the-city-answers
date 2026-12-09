// The board's title block, like a map's: under the site title, one quiet sentence on what this board is.
// The full text behind "+" is the project's own summary, thesis and research question, as written.
import { useState } from 'react'
import { data, type Board, type Mode } from '../data'
import { firstSentence, untag } from './Note'
import { SourceList, tagsIn } from './Sources'
import { MoreMark } from '../board/signs'
import '@fontsource/heebo/300.css'
import './opening.css'

// Every line is the project's own text (content/project.md through data.json), untagged for reading, never rewritten:
// the hook is the summary's closing words ("הילד משחק, והרחוב עונה."); night and Shabbat take the time layer's rule.
const sentences = untag(data.intro.summary).split(/(?<=\.)\s+/)
const hook = sentences[sentences.length - 1]?.split(': ').pop() ?? firstSentence(data.intro.summary)
/** the summary's sentence on play as the street's language */
const language = sentences.find((x) => x.startsWith('המשחק הוא השפה'))
const rule = untag(data.timeModes.rule.split(':')[1]?.split('.')[0] ?? '') + '.'
const line = (board: Board, mode: Mode) => (board === 'responsive' && mode !== 'weekday' ? rule : hook)

export function Opening({ board, mode }: { board: Board; mode: Mode }) {
  const [more, setMore] = useState(false)
  const [all, setAll] = useState(false)
  const { summary, thesis, researchQuestion } = data.intro
  const full = [summary, thesis].filter(Boolean)
  const tags = [...new Set([...full, researchQuestion].flatMap(tagsIn))]
  return (
    <span className="note opening">
      <span className="note-lead opening-lead">
        <span className="opening-dot" aria-hidden="true" />
        <span>
          {line(board, mode)}{' '}
          <button type="button" className="sign-btn is-quiet" aria-expanded={more} aria-label={more ? 'סגירה' : 'על הפרויקט'} title={more ? 'סגירה' : 'על הפרויקט'} onClick={() => setMore((m) => !m)}>
            <MoreMark open={more} />
          </button>
        </span>
      </span>
      {more && (
        <span className="note-full about">
          {/* the project in three looks, not a wall of text: its question, its one idea, and the eight layers in their colours */}
          <span className="about-q">{untag(researchQuestion)}</span>
          {language && <span className="about-idea">{language}</span>}
          <span className="about-layers">
            {data.layers.map((l) => (
              <span key={l.id} className="about-layer">
                <i style={{ background: `var(--${l.colour})` }} />
                <b>{l.name}</b>
                <span>{untag(l.whatCityDoes)}</span>
              </span>
            ))}
          </span>
          {all &&
            full.map((f) => (
              <span key={f} className="note-full-p">
                {untag(f)}
              </span>
            ))}
          {all && tags.length > 0 && <SourceList tags={tags} />}
          <button type="button" className="say-more-link about-all" aria-expanded={all} onClick={() => setAll((x) => !x)}>
            {all ? 'פחות' : 'המלא ומקורות'}
          </button>
        </span>
      )}
    </span>
  )
}
