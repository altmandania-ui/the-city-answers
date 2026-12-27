// The head of a school, the same over the knowledge map and over the search page's map: the schools, the name, and the path of
// squares that says how the school is read. So the two maps are one place, and moving between them keeps the school.
import type { Ref } from 'react'
import { TAB_SIGN } from './Things'
import { SchoolPills } from '../sheets/SchoolView'
import { openTab, type Tab } from '../find/back'

const TABS: [Tab, string, string][] = [
  ['layers', 'שכבות', 'השכבות'],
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
      {/* a school that is not one of the project's belongs to the new analysis: it has a way back there instead of the project's schools */}
      {current === 'find' ? <p className="fs-backline"><a href="#city">לכל הערים</a></p>
        : current === 'found' ? <p className="fs-backline"><a href="#find">לבית ספר אחר בתל אביב־יפו</a></p>
        : <SchoolPills current={current} onSchool={onSchool} />}
      <h1 className="page-title fs-title" tabIndex={-1} ref={heading}>{name}</h1>
      {where && <p className="sch-grey fs-where">{where}</p>}
    </div>
  )
}

/** every map we made of a school, in one row. ארנון, the research school, has more of them */
export type SchoolMap = 'area' | 'way' | 'stations' | 'route' | 'gate'
const MAPS: [SchoolMap, string, (slug: string) => string | null][] = [
  ['area', 'השכונה', () => null],
  ['way', 'לאורך הדרך', (slug) => `#web/${slug}`],
  ['stations', 'התחנות', () => '#web'],
  ['route', 'הזרמים והסיכונים', () => '#map'],
  ['gate', 'השער', () => '#gate'],
]
export function SchoolMaps({ slug, now }: { slug: string; now: SchoolMap }) {
  return (
    <div className="km-two" role="group" aria-label="איזו מפה">
      {MAPS.filter(([m]) => slug === 'school-arnon' || m === 'area' || m === 'way').map(([m, name, to]) => (
        <button key={m} type="button" aria-pressed={m === now} onClick={() => {
          const hash = to(slug)
          if (hash) location.hash = hash
          else openTab(slug, 'layers')
        }}>{name}</button>
      ))}
    </div>
  )
}
