// What can lie on a school's map: a drawing and one word for each layer. A press lays it on the map, another takes it off.
import { useState } from 'react'
import { Thing } from './Things'

export type Switch = { key: string; label: string }
const FIRST = ['walk', 'k:crossing', 'k:site', 'k:risk', 'shade', 'noise', 'accidents', 'shelter']
/** one word and one drawing for each; the full name, in Aya's words, is the tooltip */
const FACE: Record<string, [word: string, thing: string]> = {
  walk: ['הדרך', 'walk'], routes: ['מסלולים', 'routes'], rings: ['מרחקים', 'rings'], boundary: ['המגרש', 'boundary'], canopies: ['עצים', 'trees'],
  'k:risk': ['סיכון', 'risk'], 'k:measure': ['מדידה', 'measure'], 'k:crossing': ['חצייה', 'crossing'], 'k:light': ['רמזור', 'light'], 'k:bus': ['אוטובוס', 'bus'], 'k:site': ['בנייה', 'site'], 'k:danger': ['מבנה מסוכן', 'danger'], 'k:playground': ['משחקים', 'garden'], 'k:kinder': ['גן', 'kinder'], 'k:shop': ['חנויות', 'shop'], 'k:gap': ['בלי עסק', 'quiet'],
  'o:fastcross': ['חצייה מהירה', 'fastcross'], 'o:business': ['עסקים', 'business'], 'o:closed': ['סגור', 'closed'], 'o:night': ['לילה', 'night'], 'o:police': ['משטרה', 'police'],
  shade: ['צל', 'shade'], noise: ['רעש', 'noise'], shelter: ['מקלט', 'shelters'], bike: ['אופניים', 'bike'], transit: ['נת״צ', 'transit'], lights: ['פנסים', 'lamp'], cameras: ['מצלמות', 'cameras'], scooters: ['קורקינט', 'scooters'], defib: ['דפיברילטור', 'defib'], accidents: ['תאונות', 'accidents'], fountains: ['ברזייה', 'fountains'],
}
export function LayerSwitches({ all, on, toggle, set }: { all: Switch[]; on: Set<string>; toggle: (key: string) => void; set: (s: Set<string>) => void }) {
  const [more, setMore] = useState(false)
  const first = FIRST.flatMap((k) => all.find((w) => w.key === k) ?? [])
  const rest = all.filter((w) => !first.includes(w))
  return (
    <div className="km-signs">
      <ul>
        {[...first, ...(more ? rest : rest.filter((w) => on.has(w.key)))].map((w) => (
          <li key={w.key}>
            <button type="button" aria-pressed={on.has(w.key)} aria-label={w.label} title={w.label} onClick={() => toggle(w.key)}>
              <Thing kind={FACE[w.key]?.[1] ?? 'quiet'} />
              {FACE[w.key]?.[0] ?? w.label}
            </button>
          </li>
        ))}
      </ul>
      <p>
        <button type="button" aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'פחות' : `עוד ${rest.length}`}</button>
        <button type="button" onClick={() => set(new Set())} disabled={on.size === 0}>ניקוי</button>
      </p>
    </div>
  )
}
