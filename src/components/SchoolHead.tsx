// The head of a school, the same over the knowledge map and over the search page's map: the schools, the name, and the path of
// squares that says how the school is read. So the two maps are one place, and moving between them keeps the school.
import type { Ref } from 'react'
import { TAB_SIGN } from './Things'
import { SchoolPills } from '../sheets/SchoolView'
import type { Tab } from '../find/back'

const TABS: [Tab, string, string][] = [
  ['layers', 'שכבות', 'השכבות: מפת הידע'],
  ['think', 'מה לשים', 'מה כדאי לשים'],
  ['data', 'נתונים', 'הנתונים'],
  ['around', 'סביבה', 'הסביבה'],
  ['all', 'הכול', 'כל האפשרויות'],
]
export function Tabs({ has, tab, onTab }: { has: Tab[]; tab: Tab; onTab: (t: Tab) => void }) {
  return (
    <div className="ft-tabs" role="group" aria-label="איך לקרוא את בית הספר">
      {TABS.filter(([t]) => has.includes(t)).map(([t, word, full]) => (
        <button key={t} type="button" aria-label={full} title={full} aria-pressed={tab === t} onClick={() => onTab(t)}>
          <svg viewBox="-24 -14 48 32" aria-hidden="true">{TAB_SIGN[t]}</svg>
          {word}
        </button>
      ))}
    </div>
  )
}
export function SchoolHead({ current, name, where, onSchool, heading }: { current: string; name: string; where?: string; onSchool: (slug: string) => void; heading?: Ref<HTMLHeadingElement> }) {
  return (
    <div className="fs-head">
      <SchoolPills current={current} onSchool={onSchool} />
      <h1 className="page-title fs-title" tabIndex={-1} ref={heading}>{name}</h1>
      {where && <p className="sch-grey fs-where">{where}</p>}
    </div>
  )
}
