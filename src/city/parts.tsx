// The pieces that both the page of a city and the page of a school in it use: the way back, the credit, and the city's own GIS.
import { useState } from 'react'
import type { City } from './city'
import { connect, KIND_WORD, rootOf, type Gis } from './gis'
import { DOORS } from './known'

export const Back = ({ to, children }: { to: string[]; children: string }) => <p className="cy-back"><a href={['#city', ...to].join('/')}>{children}</a></p>

export const day = (iso: string) => iso.split('-').reverse().join('.')
export const Osm = () => <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" dir="ltr">OpenStreetMap contributors</a>

// ---------- the city's own GIS ----------
export function Connect({ city, gis, link }: { city: City; gis: Gis | null; link: (g: Gis | null) => void }) {
  const door = DOORS[city.id]
  const [typed, setTyped] = useState('')
  const [state, setState] = useState<'idle' | 'wait' | 'address' | 'down'>('idle')
  const start = async (address: string) => {
    if (!rootOf(address)) return setState('address')
    setState('wait')
    try {
      link(await connect(address, `עיריית ${city.name}`))
      setState('idle')
    } catch {
      setState('down')
    }
  }
  const kinds = gis ? [...new Set(gis.layers.map((l) => KIND_WORD[l.kind]))] : []
  return (
    <section className="cy-step" aria-labelledby="cy-gis">
      <h2 id="cy-gis">ה־GIS של העירייה</h2>
      <div role="status">
        {gis && (kinds.length ? <p><b>מחובר.</b> מוסיף לניתוח: {kinds.join(', ')}.{gis.pulled && ` עותק מ־${day(gis.pulled)}.`}</p> : <p><b>המערכת ענתה</b>, אבל אין בה שכבות של דברים שעומדים ברחוב. הניתוח ממשיך לפי OpenStreetMap.</p>)}
        {state === 'wait' && <p>מתחברים, וקוראים אילו שכבות יש</p>}
        {state === 'down' && <p>המערכת לא ענתה לאתר. הניתוח ממשיך לפי OpenStreetMap.</p>}
        {state === 'address' && <p>זאת לא כתובת של ArcGIS. היא צריכה לכלול <span dir="ltr">/rest/services</span>.</p>}
      </div>
      {gis && !gis.pulled && <button type="button" className="fs-link" onClick={() => link(null)}>לנתק</button>}
      {!gis && state !== 'wait' && (
        <>
          {door?.open && <button type="button" className="cy-go" onClick={() => start(door.open!)}>{state === 'down' ? 'לנסות שוב' : `להתחבר ל־GIS של ${city.name}`}</button>}
          {door?.viewer && <p>המפה של עיריית {city.name} <a href={door.viewer} target="_blank" rel="noreferrer">פתוחה לצפייה בלבד</a>, ואי אפשר לקרוא ממנה שכבות.</p>}
          <details className="cy-address" open={!door?.open && !door?.viewer}>
            <summary>יש לי כתובת GIS</summary>
            <form onSubmit={(e) => (e.preventDefault(), start(typed))}>
              <input className="cy-input" type="text" dir="ltr" autoComplete="off" spellCheck={false} aria-label="כתובת של שרת ArcGIS" placeholder="https://.../arcgis/rest/services" value={typed} onChange={(e) => (setTyped(e.target.value), state !== 'idle' && setState('idle'))} />
              <button type="submit">להתחבר</button>
            </form>
          </details>
        </>
      )}
    </section>
  )
}

