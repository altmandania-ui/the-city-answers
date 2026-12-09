// One structure for every "למה?" note, so they all read the same way:
//   the name · one leading sentence · the ideas as pills · and, quiet at the bottom, the full text with its sources.
// Every word is Aya's: the lead and the pills are selected from her text (sentences, list items), never rewritten;
// the [tags] leave the reading text and wait, with the full text, behind "המלא ומקורות".
import { useState, type ReactNode } from 'react'
import { SourceList, tagsIn } from './Sources'

/** Aya's text without its [tags], for reading */
export const untag = (t = '') =>
  t
    .replace(/\s*\[[^\]]*\]/g, '')
    .replace(/\s+([.,:;])/g, '$1')
    // where a tag stood between two marks, or opened the text, only its punctuation is left: keep the last mark, drop the orphans
    .replace(/[,;:]+(?=[.,:;])/g, '')
    .replace(/^[.,:;\s]+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim()
/** the first sentence of a text, as written */
export const firstSentence = (t = '') => {
  const u = untag(t)
  const m = u.match(/^.*?[.!?](\s|$)/)
  return (m ? m[0] : u).trim()
}

export function Note({ title, lead, pills, full, tags, action }: { title: string; lead?: string[]; pills?: string[]; full?: string[]; tags: string[]; action?: ReactNode }) {
  const [more, setMore] = useState(false)
  const allTags = [...new Set([...tags, ...(full ?? []).flatMap(tagsIn)])]
  return (
    <span className="note">
      <strong className="note-title">{title}</strong>
      {lead?.filter(Boolean).map((l) => (
        <span key={l} className="note-lead">
          {l}
        </span>
      ))}
      {pills && pills.length > 0 && (
        <span className="note-pills">
          {pills.map((p) => (
            <span key={p} className="note-chip">
              {p}
            </span>
          ))}
        </span>
      )}
      {action}
      {(full?.length || allTags.length > 0) && (
        <button type="button" className="note-more" aria-expanded={more} onClick={() => setMore((m) => !m)}>
          {more ? 'פחות' : 'המלא ומקורות'}
        </button>
      )}
      {more && (
        <span className="note-full">
          {full?.map((f) => (
            <span key={f} className="note-full-p">
              {untag(f)}
            </span>
          ))}
          {allTags.length > 0 && <SourceList tags={allTags} />}
        </span>
      )}
    </span>
  )
}
