// Sources in plain words instead of bracket codes.
// The exact tags stay in data.json (and in each item's tooltip); here they are shown as readable names,
// built only from the document's own legend and source list.
import { data } from '../data'

const TAG = /\[([^\]]+)\]/g

/** The tags written inside a text, in order. */
export function tagsIn(text: string): string[] {
  return [...text.matchAll(TAG)].map((m) => m[1].trim())
}

/** The text without its [tags], with the punctuation tidied. */
export function stripTags(text: string): string {
  return text
    .replace(/\s*\[[^\]]+\](?:\s*,\s*\[[^\]]+\])*/g, '')
    .replace(/\s+([.,;:])/g, '$1')
    .replace(/;\./g, '.')
    .trim()
}

const legend = (code: string) => data.sources.legend.find((l) => l.code === code)?.text

function academic(n: number): string {
  const a = data.sources.academic.find((s) => s.n === n)
  if (!a) return `מקור ${n}`
  const text = a.text.replace(/\*/g, '')
  const author = text.split(',')[0].split('(')[0].trim()
  const year = /\((\d{4})\)/.exec(text)?.[1]
  const title = year ? text.split(`(${year}). `)[1]?.split(/[.?]\s/)[0] : undefined
  return [author + (year ? ` ${year}` : ''), title].filter(Boolean).join(', ')
}

/** One tag in plain words. A tag like "12, 13" gives two names. */
export function sourceLabels(tag: string): string[] {
  const t = tag.trim()
  if (/^\d+(\s*,\s*\d+)*$/.test(t)) return t.split(',').map((n) => academic(Number(n)))
  for (const code of ['ע״י', 'ת״א']) {
    if (t === code) return [data.sources.policy.find((p) => p.code === code)!.text.replace(/\*/g, '')]
    if (t.startsWith(code + ' ')) {
      const pages = t.slice(code.length + 1)
      return [legend(`${code} n`)!.replace(/עמוד n$/, `עמוד ${pages}`)]
    }
  }
  if (t.startsWith('תקדים')) {
    const rest = t.replace(/^תקדים:?\s*/, '')
    return [rest ? `${legend('תקדים')}: ${rest}` : legend('תקדים')!]
  }
  for (const code of ['הצעה שלנו', 'איה', 'יורם', 'פגישה', 'עדכון']) {
    if (t === code) return [legend(code)!]
    if (t.startsWith(code)) return [`${legend(code)} (${t.slice(code.length).replace(/^[:,]\s*/, '')})`]
  }
  return [t]
}

/** A closed "sources" line that opens into a readable list. */
export function Sources({ tags }: { tags: string[] }) {
  const unique = [...new Set(tags.map((t) => t.trim()))]
  if (!unique.length) return null
  const items = unique.flatMap((tag) => sourceLabels(tag).map((label) => ({ tag, label })))
  return (
    <details className="sources">
      <summary>מקורות ({items.length})</summary>
      <ul>
        {items.map(({ tag, label }, i) => (
          <li key={i} title={`[${tag}]`}>
            {label}
          </li>
        ))}
      </ul>
    </details>
  )
}

/** The same names as a plain list, for a note that is already open. */
export function SourceList({ tags }: { tags: string[] }) {
  const unique = [...new Set(tags.map((t) => t.trim()))]
  if (!unique.length) return null
  const items = unique.flatMap((tag) => sourceLabels(tag).map((label) => ({ tag, label })))
  return (
    <ul className="source-list">
      {items.map(({ tag, label }, i) => (
        <li key={i} title={`[${tag}]`}>
          {label}
        </li>
      ))}
    </ul>
  )
}
