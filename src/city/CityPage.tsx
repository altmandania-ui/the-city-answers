// "עכשיו תורכם": choose a city, connect its GIS if it has an open one, choose a school, and see what its streets have and
// which of the catalog's items fit there. Addresses: #city, #city/haifa, #city/haifa/<school>, and #city/r1382460/... for a
// city that was not saved, by the number of its boundary in OpenStreetMap.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ToArnon } from '../components/ToArnon'
import type { Plan, PlanPlace } from '../find/api'
import { FindMap, SignIcon, type Shown } from '../find/FindMap'
import '../find/find.css'
import { planAround, RADIUS, type CityThing } from './around'
import { isHigh, openCity, savedCities, savedPlanUrl, type City, type CityRow, type CitySchool } from './city'
import { CityMap, schoolName } from './CityMap'
import './city.css'
import { connect, KIND_WORD, rootOf, thingsAround, type Gis } from './gis'
import { DOORS } from './known'
import { askAround, findCity, type Element } from './osm'
import { unpack, type Packed } from './pack'

const parts = () => location.hash.replace(/^#/, '').split('/').slice(1).map((x) => { try { return decodeURIComponent(x) } catch { return '' } })
const go = (...to: string[]) => (location.hash = ['#city', ...to.map(encodeURIComponent)].join('/'))
const NARROW = '(max-width: 760px)'

/** the names of cities that were opened by typing: the address holds only their number */
const NAMES = 'city-names'
const nameOf = (id: string): string | null => { try { return JSON.parse(sessionStorage.getItem(NAMES) ?? '{}')[id] ?? null } catch { return null } }
const keepName = (id: string, name: string) => { try { sessionStorage.setItem(NAMES, JSON.stringify({ ...JSON.parse(sessionStorage.getItem(NAMES) ?? '{}'), [id]: name })) } catch { /* the page works without it */ } }

/** the systems that were connected in this visit, by city */
const connected = new Map<string, Gis>()

export function CityPage() {
  const [[city = '', school = ''], setAt] = useState(parts)
  useEffect(() => {
    const on = () => location.hash.startsWith('#city') && setAt(parts())
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  useEffect(() => void scrollTo({ top: 0 }), [city, school])
  return city ? <InCity key={city} id={city} school={school} /> : <Choose />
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
      <h1>עכשיו תורכם</h1>
      <p className="cy-lead">בוחרים עיר, ומתחילים לנתח את הרחובות סביב בתי הספר שלה.</p>
      <ul className="cy-cities" aria-busy={!rows}>
        {rows?.map((r) => <li key={r.id}><a href={`#city/${r.id}`}><b>{r.name}</b><span>{r.schools} בתי ספר</span></a></li>)}
        <li><a href="#find"><b>תל אביב־יפו</b><span>העיר שחקרנו</span></a></li>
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
function InCity({ id, school }: { id: string; school: string }) {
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
  return at ? <AtSchool key={at.id} city={city} school={at} gis={gis} link={link} /> : <Schools city={city} gis={gis} link={link} />
}
const Back = ({ to, children }: { to: string[]; children: string }) => <p className="cy-back"><a href={['#city', ...to].join('/')}>{children}</a></p>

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
          <h2 id="cy-schools">מאיזה בית ספר מתחילים?</h2>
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
const day = (iso: string) => iso.split('-').reverse().join('.')
const Osm = () => <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" dir="ltr">OpenStreetMap contributors</a>

// ---------- the city's own GIS ----------
function Connect({ city, gis, link }: { city: City; gis: Gis | null; link: (g: Gis | null) => void }) {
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

// ---------- a school ----------
type Ground = { elements: Element[]; pulled: string; things?: CityThing[] }
const grounds = new Map<string, Promise<Ground>>()
function groundOf(city: City, s: CitySchool): Promise<Ground> {
  const key = `${city.id}/${s.id}`
  let g = grounds.get(key)
  if (!g) {
    g = /^r\d+$/.test(city.id)
      ? askAround(s.at, RADIUS)
      : fetch(savedPlanUrl(city.id, s.id)).then((r) => (r.ok ? (r.json() as Promise<Packed>) : Promise.reject(new Error(String(r.status))))).then((p) => ({ elements: unpack(p), pulled: p.pulled, things: p.things }))
    grounds.set(key, g)
    g.catch(() => grounds.delete(key))
  }
  return g
}

const KIND_NAME: Partial<Record<PlanPlace['kind'], [one: string, many: string]>> = {
  gate: ['שער בית הספר', ''], crossing: ['מעבר חצייה', 'מעברי חצייה'], site: ['אתר בנייה', 'אתרי בנייה'], shop: ['חנות אוכל', 'חנויות אוכל'], garden: ['גינה או גן משחקים', 'גינות וגני משחקים'], kinder: ['גן ילדים', 'גני ילדים'],
  bench: ['ספסל', 'ספסלים'], lamp: ['רחוב עם עמודי תאורה', 'רחובות עם עמודי תאורה'], bollards: ['שורת עמודונים', 'שורות עמודונים'], fence: ['גדר', 'גדרות'],
}
const inCatalog = (n: number) => n <= 12 || n > 200
function Drawing({ item, img }: { item: number; img: string }) {
  const [tries, setTries] = useState(0)
  const all = item > 200 ? [img.replace(/\.svg$/, '-iso.svg'), img] : [img]
  return tries >= all.length ? <span className="fs-blank" aria-hidden="true" /> : <img src={`${import.meta.env.BASE_URL}${all[tries]}`} alt="" onError={() => setTries((n) => n + 1)} />
}

function AtSchool({ city, school, gis, link }: { city: City; school: CitySchool; gis: Gis | null; link: (g: Gis | null) => void }) {
  const [ground, setGround] = useState<Ground | 'wait' | 'down'>('wait')
  const [things, setThings] = useState<{ gis: Gis; got: CityThing[]; silent: number } | null>(null)
  const [tries, setTries] = useState(0)
  const [kind, setKind] = useState<PlanPlace['kind'] | null>(null)
  const [place, setPlace] = useState<string | null>(null)
  const [arriving, setArriving] = useState(false)
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches)
  useEffect(() => {
    const mq = matchMedia(NARROW)
    const on = () => setNarrow(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  useEffect(() => {
    let live = true
    setGround('wait')
    groundOf(city, school).then((g) => live && (setArriving(true), setGround(g)), () => live && setGround('down'))
    return () => void (live = false)
  }, [city, school, tries])
  useEffect(() => {
    if (!gis || gis.pulled) return setThings(null)
    let live = true
    thingsAround(gis, school.at).then(({ things: got, silent }) => live && setThings({ gis, got, silent: silent.length }))
    return () => void (live = false)
  }, [gis, school])

  const ready = typeof ground === 'object' ? ground : null
  const own = gis?.pulled ? ready?.things : things?.gis === gis ? things?.got : undefined
  const plan: Plan | null = useMemo(() => (ready ? planAround(school, ready.elements, ready.pulled, own && gis ? { things: own, name: gis.name, pulled: gis.pulled ?? new Date().toISOString().slice(0, 10) } : undefined) : null), [ready, own, gis, school])
  const kinds = useMemo(() => {
    const out = new Map<PlanPlace['kind'], PlanPlace[]>()
    for (const p of plan?.places ?? []) out.set(p.kind, [...(out.get(p.kind) ?? []), p])
    // the kinds that something of the catalog fits come first, the richest of them at the top
    const fits = (k: PlanPlace['kind']) => plan!.suggestions.filter((s) => plan!.places.some((p) => p.kind === k && s.places.includes(p.id)))
    return [...out].map(([k, places]) => ({ kind: k, places, items: fits(k) })).sort((a, b) => Number(b.kind === 'gate') - Number(a.kind === 'gate') || Number(!!b.items.length) - Number(!!a.items.length) || b.places.length - a.places.length)
  }, [plan])
  const open = kinds.find((k) => k.kind === kind)
  const order = open ? (open.items[0]?.places ?? []).map((id) => open.places.find((p) => p.id === id)!).filter(Boolean) : []
  const listed = order.length === open?.places.length ? order : (open?.places ?? [])
  const marks: Shown[] = useMemo(() => {
    if (!plan) return []
    return plan.places
      .map((p) => ({ place: p, sign: p.kind, unsure: p.kind === 'gate', lit: p.id === place || (!place && p.kind === kind), open: p.id === place, small: !!kind && p.kind !== kind && p.kind !== 'gate', faint: !!kind && p.kind !== kind }))
      .sort((a, b) => Number(a.lit) - Number(b.lit) || Number(a.open) - Number(b.open))
  }, [plan, kind, place])
  const chosen = plan?.places.find((p) => p.id === place)
  const focus = useMemo(() => (chosen && plan ? [plan.school.at, chosen.at] : null), [chosen, plan])
  const press = (k: PlanPlace['kind']) => (setPlace(null), setKind(k === kind ? null : k))
  const cityCount = plan?.places.filter((p) => p.source === 'city').length ?? 0
  const list = useRef<HTMLUListElement>(null)
  const fromMap = (id: string) => {
    const p = plan?.places.find((x) => x.id === id)
    if (!p) return
    setKind(p.kind)
    setPlace(place === id ? null : id)
    if (!narrow) requestAnimationFrame(() => list.current?.querySelector(`[data-kind="${p.kind}"]`)?.scrollIntoView({ block: 'nearest' }))
  }
  const crossings = plan?.places.filter((p) => p.kind === 'crossing') ?? []
  const unknown = crossings.filter((p) => p.fast === null).length
  return (
    <main className="stage sch-page fs-page cy-page">
      <FindMap plan={plan} name={schoolName(school)} marks={marks} dim={!!kind} focus={focus} narrow={narrow} arriving={arriving} onPlace={fromMap} onHover={() => {}} />
      <div className="sch-side fs-side cy-side">
        <Back to={[city.id]}>{`לבתי הספר של ${city.name}`}</Back>
        <h1 className="page-title">{schoolName(school)}</h1>
        <p className="sch-grey">{[school.name && school.street, city.name].filter(Boolean).join(' · ')}</p>
        {ground === 'wait' && <p role="status">{/^r\d/.test(city.id) ? 'מביאים את הרחובות סביב בית הספר מ־OpenStreetMap. זה לוקח עד דקה.' : 'מציירים את הסביבה'}</p>}
        {ground === 'down' && <div role="status" className="fs-error"><p>הרחובות סביב בית הספר לא נטענו.</p><button type="button" className="cy-go" onClick={() => setTries((n) => n + 1)}>לנסות שוב</button></div>}
        {plan && (
          <>
            <h2 className="cy-h">מה יש ברחוב, ומה מתאים לו</h2>
            <ul className="fs-units" ref={list}>
              {kinds.map(({ kind: k, places, items }) => (
                <li key={k} data-kind={k} className={`fs-unit${k === kind ? ' is-on' : ''}`}>
                  <button type="button" className="fs-unithead" aria-expanded={k === kind} onClick={() => press(k)}>
                    <SignIcon kind={k} unsure={k === 'gate'} />
                    <span className="fs-unitname"><b>{k === 'gate' || places.length === 1 ? KIND_NAME[k]?.[0] : `${places.length} ${KIND_NAME[k]?.[1]}`}</b>{k === 'gate' && <span className="sch-grey">מיקום השער המדויק לא ידוע</span>}</span>
                    {k !== kind && <span className="fs-minis" aria-hidden="true">{items.slice(0, 3).map((it) => <Drawing key={it.item} item={it.item} img={it.img} />)}</span>}
                  </button>
                  {k === kind && (
                    <div className="fs-open">
                      {items.length ? (
                        <div className="fs-thumbs">{items.map((it) => <figure key={it.item} className="fs-figure">{inCatalog(it.item) ? <a href={`#catalog/${it.item}`}><Drawing item={it.item} img={it.img} /><span>{it.name}</span></a> : <><Drawing item={it.item} img={it.img} /><figcaption>{it.name}</figcaption></>}</figure>)}</div>
                      ) : <p className="sch-grey">אין בקטלוג פרט שתוכנן רק למקום כזה.</p>}
                      {k !== 'gate' && <div className="fs-chips">{listed.slice(0, 12).map((p) => <button key={p.id} type="button" className="km-chip" aria-pressed={p.id === place} onClick={() => setPlace(p.id === place ? null : p.id)}>{[p.label, `${p.metres} מ׳`].filter(Boolean).join(' · ')}</button>)}{listed.length > 12 && <span className="sch-grey">ועוד {listed.length - 12} על המפה</span>}</div>}
                      {chosen && chosen.kind === k && <p className="cy-said"><b>{chosen.title}</b>{chosen.body && `, ${chosen.body}`} <span className="sch-grey">לפי {chosen.source === 'city' ? gis?.name : 'OpenStreetMap'}</span></p>}
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {things && things.gis === gis && <p role="status" className="sch-grey">{cityCount ? `${cityCount} מהמקומות נוספו מה־GIS של העירייה.` : 'ל־GIS של העירייה אין כאן מקומות להוסיף.'}{things.silent > 0 && ` ${things.silent} שכבות לא ענו.`}</p>}
            {gis?.pulled && cityCount > 0 && <p className="sch-grey">{cityCount} מהמקומות הם מה־GIS של העירייה.</p>}
            {gis && !gis.pulled && !things && gis.layers.length > 0 && <p role="status" className="sch-grey">מביאים את הנתונים של העירייה</p>}
            {!gis && <Connect city={city} gis={gis} link={link} />}
            <details className="fs-unplaced">
              <summary>מה לא מצאנו לו מקום</summary>
              <ul>{plan.unplaced.map((it) => <li key={it.item}><figure className="fs-figure"><Drawing item={it.item} img={it.img} /><figcaption>{it.name}</figcaption></figure><span className="sch-grey">{it.why}</span></li>)}</ul>
            </details>
            <details className="fs-unplaced">
              <summary>על הנתונים</summary>
              <p className="sch-grey">עד 300 מ׳ מבית הספר, בקו אוויר. ההתאמה היא לפי סוג המקום, כמו בתל אביב.</p>
              <p className="sch-grey">מה שלא מופיע במפה אולי קיים ברחוב: ב־OpenStreetMap מתנדבים מסמנים, וזה לא מלא. כדאי ללכת ולבדוק.</p>
              {unknown > 0 && <p className="sch-grey">ב־{unknown} מתוך {crossings.length} מעברי החצייה לא רשום כמה מהר מותר לנסוע ברחוב.</p>}
            </details>
          </>
        )}
        <ToArnon small />
        {plan && <p className="cy-credit sch-grey"><Osm />, {day(plan.sources[0].pulled)}{plan.sources[1] && ` · ${plan.sources[1].name}, ${day(plan.sources[1].pulled)}`}</p>}
      </div>
    </main>
  )
}
