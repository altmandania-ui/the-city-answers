// "ניתוח מפה חדשה": choose a city, connect its GIS if it has an open one, choose a school, and ask to have the area around it
// analysed (AtSchool.tsx). Addresses: #city, #city/haifa, #city/haifa/<school>, .../plan?<layers and stations> for a plan that
// was sent, and #city/r1382460/... for a city that was not saved, by the number of its boundary in OpenStreetMap.
import { useEffect, useState } from 'react'
import { SavedMaps } from '../variants/SavedMaps'
import { ToArnon } from '../components/ToArnon'
import '../find/find.css'
import { AtSchool } from './AtSchool'
import { isHigh, openCity, savedCities, type City, type CityRow, type CitySchool } from './city'
import { CityMap, schoolName } from './CityMap'
import './city.css'
import type { Gis } from './gis'
import { findCity } from './osm'
import { Back, Connect, day, Osm } from './parts'

const parts = () => location.hash.replace(/^#/, '').split('/').slice(1).map((x) => { try { return decodeURIComponent(x) } catch { return '' } })
const go = (...to: string[]) => (location.hash = ['#city', ...to.map(encodeURIComponent)].join('/'))

/** the names of cities that were opened by typing: the address holds only their number */
const NAMES = 'city-names'
const nameOf = (id: string): string | null => { try { return JSON.parse(sessionStorage.getItem(NAMES) ?? '{}')[id] ?? null } catch { return null } }
const keepName = (id: string, name: string) => { try { sessionStorage.setItem(NAMES, JSON.stringify({ ...JSON.parse(sessionStorage.getItem(NAMES) ?? '{}'), [id]: name })) } catch { /* the page works without it */ } }

/** the systems that were connected in this visit, by city */
const connected = new Map<string, Gis>()

export function CityPage() {
  const [[city = '', school = '', sent = ''], setAt] = useState(parts)
  useEffect(() => {
    const on = () => location.hash.startsWith('#city') && setAt(parts())
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  useEffect(() => void scrollTo({ top: 0 }), [city, school])
  return city ? <InCity key={city} id={city} school={school} sent={sent} /> : <Choose />
}

// ---------- which city ----------
function Choose() {
  const [rows, setRows] = useState<CityRow[] | null>(null)
  const [text, setText] = useState('')
  const [found, setFound] = useState<Awaited<ReturnType<typeof findCity>> | 'wait' | 'down' | null>(null)
  useEffect(() => void savedCities().then(setRows), [])
  const look = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = text.trim()
    if (!name) return
    const saved = rows?.find((r) => r.name === name || r.name.split(/[-־]/)[0] === name)
    if (saved) return go(saved.id)
    if (/^תל.אביב/.test(name)) return void (location.hash = '#find')
    setFound('wait')
    findCity(name).then(setFound, () => setFound('down'))
  }
  return (
    <main className="stage cy-choose">
      <h1>ניתוח מפה חדשה</h1>
      <p className="cy-lead">בוחרים עיר ובית ספר, מנתחים את הסביבה שלו לפי השכבות שתבחרו, ומציבים בה תחנות.</p>
      <SavedMaps />
      <ul className="cy-cities" aria-busy={!rows}>
        <li><a href="#find"><b>תל אביב־יפו</b><span>בתי ספר שעוד לא ניתחנו</span></a></li>
        {rows?.map((r) => <li key={r.id}><a href={`#city/${r.id}`}><b>{r.name}</b><span>{r.schools} בתי ספר</span></a></li>)}
      </ul>
      <form className="cy-other" onSubmit={look}>
        <label htmlFor="cy-name">עיר אחרת</label>
        <div><input id="cy-name" type="text" autoComplete="off" value={text} placeholder="למשל: כפר סבא" onChange={(e) => (setText(e.target.value), setFound(null))} /><button type="submit">לחפש</button></div>
        <div role="status">
          {found === 'wait' && <p>מחפשים</p>}
          {found === 'down' && <p>החיפוש לא ענה. נסו שוב בעוד דקה.</p>}
          {Array.isArray(found) && (found.length ? (
            <ul className="cy-found">{found.map((f) => <li key={f.relation}><button type="button" onClick={() => (keepName(`r${f.relation}`, f.name), go(`r${f.relation}`))}>{f.name}<span>{f.where}</span></button></li>)}</ul>
          ) : <p>לא מצאנו עיר בשם הזה.</p>)}
        </div>
      </form>
      <ToArnon />
    </main>
  )
}

// ---------- a city ----------
function InCity({ id, school, sent }: { id: string; school: string; sent: string }) {
  const [city, setCity] = useState<City | 'wait' | 'down'>('wait')
  const [tries, setTries] = useState(0)
  const [gis, setGis] = useState<Gis | null>(connected.get(id) ?? null)
  useEffect(() => {
    let live = true
    setCity('wait')
    openCity(id, nameOf(id)).then((c) => {
      if (!live) return
      setCity(c)
      if (c.gis) setGis((was) => was ?? c.gis!)
    }, () => live && setCity('down'))
    return () => void (live = false)
  }, [id, tries])
  const link = (g: Gis | null) => {
    if (g) connected.set(id, g)
    else connected.delete(id)
    setGis(g)
  }
  if (city === 'wait' || city === 'down')
    return (
      <main className="stage cy-choose">
        <Back to={[]}>לכל הערים</Back>
        <div role="status">{city === 'wait' ? <p className="cy-lead">{/^r\d/.test(id) ? 'מביאים את בתי הספר של העיר מ־OpenStreetMap. זה לוקח עד דקה.' : 'פותחים את העיר'}</p> : <><p className="cy-lead">העיר לא נטענה.</p><button type="button" className="cy-go" onClick={() => setTries((n) => n + 1)}>לנסות שוב</button></>}</div>
      </main>
    )
  const at = city.schools.find((s) => s.id === school)
  return at ? <AtSchool key={`${at.id}${sent}`} city={city} school={at} gis={gis} link={link} sent={sent.startsWith('plan?') ? sent.slice(5) : null} /> : <Schools city={city} gis={gis} link={link} />
}
function Schools({ city, gis, link }: { city: City; gis: Gis | null; link: (g: Gis | null) => void }) {
  const [text, setText] = useState('')
  const [lit, setLit] = useState<string | null>(null)
  const pick = (s: CitySchool) => go(city.id, s.id)
  const words = text.trim().replace(/["'״׳]/g, '').split(/\s+/).filter(Boolean)
  const fits = city.schools.filter((s) => words.every((w) => `${schoolName(s)} ${s.street ?? ''}`.replace(/["'״׳]/g, '').includes(w)))
  const [young, old] = [fits.filter((s) => !isHigh(s)), fits.filter(isHigh)]
  const row = (s: CitySchool) => (
    <li key={s.id}>
      <button type="button" className={lit === s.id ? 'is-lit' : undefined} onClick={() => pick(s)} onPointerEnter={(e) => e.pointerType === 'mouse' && setLit(s.id)} onPointerLeave={() => setLit(null)} onFocus={() => setLit(s.id)} onBlur={() => setLit(null)}>
        <b>{schoolName(s)}</b>{s.name && s.street && <span>{s.street}</span>}
      </button>
    </li>
  )
  return (
    <main className="stage sch-page fs-page cy-page">
      {city.schools.length ? <CityMap city={city} lit={lit} onLight={setLit} onPick={pick} /> : <div className="sch-map cy-map" />}
      <div className="sch-side fs-side cy-side">
        <Back to={[]}>לכל הערים</Back>
        <h1 className="page-title">{city.name}</h1>
        <Connect city={city} gis={gis} link={link} />
        <section className="cy-step" aria-labelledby="cy-schools">
          <h2 id="cy-schools">באיזה בית ספר בוחרים?</h2>
          {city.schools.length ? (
            <>
              {city.schools.length > 8 && <input className="cy-input" type="text" autoComplete="off" aria-label="חיפוש בית ספר או רחוב" placeholder="שם בית ספר או רחוב" value={text} onChange={(e) => setText(e.target.value)} />}
              <ul className="cy-schools">{young.map(row)}</ul>
              {!fits.length && <p className="sch-grey">לא מצאנו בית ספר בשם הזה.</p>}
              {old.length > 0 && <details className="cy-old" open={words.length > 0 && !young.length}><summary>חטיבות ותיכונים, לפי השם ({old.length})</summary><ul className="cy-schools">{old.map(row)}</ul></details>}
            </>
          ) : <p>ב־OpenStreetMap אין בתי ספר מסומנים בעיר הזאת.</p>}
        </section>
        <ToArnon small />
        <p className="cy-credit sch-grey">בתי הספר לפי <Osm />, {day(city.pulled)}. ייתכן שחסרים.</p>
      </div>
    </main>
  )
}
