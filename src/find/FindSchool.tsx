// "חיפוש בית ספר": type the name of any school in the city, and the page draws its surroundings and shows which catalog
// items have a place there, and where. The rule is the catalog's own (a kind of place for every item); the places come
// from the city's GIS and OpenStreetMap, through the server in server/.
// Address: #find, #find/<school id>, #find/<school id>/<place id>, #find/<school id>/plan?<what was asked> (a plan someone sent).
import { Raising } from './Raising'
import { Suspense, lazy, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { schools as knownSchools } from '../sheets/SchoolView'
import { Around, ROAD } from './Around'
import { AyaGround, AyaKey, AyaMarks, lightsOf } from './aya'
import { rootOf, type Board, type Key } from './Facts'
import { SchoolData } from './SchoolData'
import { ThinkPanel, askOf, useThinking, wordsOfAsk } from './Think'
import { VariantBar } from '../variants/VariantBar'
import { bookKey, openBook } from '../variants/variants'
import { allSchools, canThink, parkingOf, streetOf, type Parking, type Street, heldPlan, planOf, search, typedWords, type Plan, type PlanPlace, type School, type Suggestion } from './api'
import { ID_OF, TAB_EVENT, foundOf, setFrom as leaveFor, bringWalk, takeTab, takeWalk, type Tab } from './back'
import { FIRST_ON, LayersGround, LayersMarks, layersOfSchool, type Said } from './Layers'
import { LiftedLayers, liftView, stopsOf, type Held as InHand } from './Lifted'
import { LayerSwitches } from '../components/LayerSwitches'
import { child } from './child.json'
import { ToArnon } from '../components/ToArnon'
import { SchoolHead, SchoolMaps, Tabs } from '../components/SchoolHead'
import { TAB_SIGN } from '../components/Things'
import { FindMap, SignIcon, type Shown, type SignKind } from './FindMap'
import './find.css'
import './think.css'
import './facts.css'
import '../walk/walk.css'

const WalkView = lazy(() => import('../walk/WalkView'))

const KIND_NAME: Record<PlanPlace['kind'], string> = {
  signal: 'רמזור',
  stop: 'תחנת אוטובוס',
  gate: 'שער בית הספר',
  crossing: 'מעבר חצייה',
  site: 'אתר בנייה',
  shop: 'חנות אוכל',
  garden: 'גינה או גן משחקים',
  kinder: 'גן ילדים',
  quiet: 'קטע בלי עסק',
  bench: 'ספסל',
  lamp: 'עמוד תאורה',
  bollards: 'שורת עמודונים',
  fence: 'גדר',
  turn: 'פנייה בדרך',
  walk: 'מדרכה ישרה',
}
/** 300 m around the school, on the map (server/app/geometry.py) */
const WHOLE: [number, number][] = [[222, 164], [4662, 3450]]
const FIRST = 3 // the places a row shows before "עוד"
const DRAWINGS = 4 // the drawings a closed row shows
type Address = { id: string | null; place: string | null; link: string | null }
const NOWHERE: Address = { id: null, place: null, link: null }
const addressOf = (hash: string): Address => {
  const [first, second, third] = hash.replace(/^#/, '').split('/')
  if (first !== 'find' || !second) return NOWHERE
  try {
    const link = third?.startsWith('plan?') ? decodeURIComponent(third.slice(5)) : null
    return { id: decodeURIComponent(second), place: third && link === null ? decodeURIComponent(third) : null, link }
  } catch {
    return NOWHERE // a broken address opens the search
  }
}
const hashOf = (id: string, place?: string) => `#find/${encodeURIComponent(id)}${place ? `/${encodeURIComponent(place)}` : ''}`
const NARROW = '(max-width: 760px)'
const narrowNow = () => matchMedia(NARROW).matches
const address = (s: School) => [s.street, s.house].filter((x) => x !== null && x !== '' && x !== 0).join(' ')
/** the place's own short name; the city calls some streets only by a number, which says nothing here */
const labelOf = (p: PlanPlace) => {
  const name = p.label ?? p.street
  return name && name !== p.title && !/^\d+$/.test(name) ? name : null
}

/** one row of the answer: a kind of place, the items the catalog puts there, and the places themselves, nearest first */
type Unit = { key: string; kind: PlanPlace['kind']; sign: SignKind; name: string; items: Suggestion[]; places: PlanPlace[]; unsure: boolean }
const needOf = (sg: Suggestion) => (Array.isArray(sg.need) ? sg.need : [sg.need])
function unitsOf(plan: Plan): Unit[] {
  const byId = new Map(plan.places.map((p) => [p.id, p]))
  const units: (Unit & { total: number })[] = []
  for (const sg of plan.suggestions) {
    const places = sg.places.map((id) => byId.get(id)).filter((p): p is PlanPlace => !!p)
    if (!places.length) continue
    const kind = places[0].kind
    // what stands at the gate is one row; otherwise a row is one need (a staying place under a tree is not any garden)
    const key = kind === 'gate' ? 'gate' : needOf(sg).join('+')
    const shade = needOf(sg).includes('shade')
    let u = units.find((x) => x.key === key)
    if (!u) units.push((u = { key, kind, sign: shade ? 'shade' : kind, name: shade ? 'מקום שהייה בצל עץ' : KIND_NAME[kind], items: [], places: [], unsure: kind === 'gate' && !places[0].known, total: 0 }))
    u.items.push(sg)
    for (const p of places) if (!u.places.includes(p)) u.places.push(p)
    u.total = Math.max(u.total, sg.places.length === FIRST ? FIRST + sg.more : sg.places.length)
  }
  // a server that names only the first three still counts the rest: they are the same kind, by distance
  for (const u of units)
    if (u.places.length < u.total && u.sign !== 'shade') {
      const rest = plan.places.filter((p) => p.kind === u.kind && !u.places.includes(p)).sort((a, b) => a.metres - b.metres)
      u.places.push(...rest.slice(0, u.total - u.places.length))
    }
  return units
}

/** items 1–12 and the four new ones have their own page in the catalog */
const inCatalog = (n: number) => n <= 12 || n > 200
/** a catalog drawing: the small isometric one where there is one, else the drawing the server names, else a quiet blank */
function Drawing({ item }: { item: { item: number; img: string } }) {
  const [failed, setFailed] = useState(0)
  const tries = item.item > 200 && !item.img.endsWith('-iso.svg') ? [item.img.replace(/\.svg$/, '-iso.svg'), item.img] : [item.img]
  return failed >= tries.length ? <span className="fs-blank" aria-hidden="true" /> : <img src={`${import.meta.env.BASE_URL}${tries[failed]}`} alt="" onError={() => setFailed((n) => n + 1)} />
}
/** a drawing with its name under it */
function Figure({ item }: { item: { item: number; name: string; img: string } }) {
  return (
    <figure className="fs-figure">
      <Drawing item={item} />
      <figcaption>{item.name}</figcaption>
    </figure>
  )
}

function Search({ schools, onPick, onStatus }: { schools: School[] | null; onPick: (s: School) => void; onStatus: (text: string) => void }) {
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const [open, setOpen] = useState(true)
  const { found, near } = useMemo(() => search(schools ?? [], text), [schools, text])
  const listId = useId()
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  useEffect(() => setActive(0), [text])
  useEffect(() => input.current?.focus({ preventScroll: true }), [])
  useEffect(() => {
    list.current?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' })
  }, [active])
  const shown = open && typedWords(text).length > 0 && !!schools
  const count = found.length === 1 ? 'תוצאה אחת' : `${found.length} תוצאות`
  useEffect(() => {
    onStatus(!shown ? '' : !found.length ? 'לא מצאנו בית ספר בשם הזה' : near ? `אולי התכוונתם ל: ${count}` : count)
  }, [shown, found, near, count, onStatus])
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      setOpen(true)
      setActive((a) => (found.length ? (a + 1) % found.length : 0))
    } else if (e.key === 'ArrowUp') setActive((a) => (found.length ? (a - 1 + found.length) % found.length : 0))
    else if (e.key === 'Enter' && shown && found[active]) onPick(found[active])
    else if (e.key === 'Escape' && shown) setOpen(false)
    else if (e.key === 'Escape') setText('')
    else return
    e.preventDefault()
  }
  /** the typed words in a name, under the marker */
  const marked = (name: string) => {
    const words = text.trim().split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    if (!words.length || near) return name
    return name.split(new RegExp(`(${words.join('|')})`)).map((part, i) => (i % 2 ? <mark key={i} className="fs-match">{part}</mark> : part))
  }
  return (
    <div className="fs-search">
      <label htmlFor={`${listId}-in`}>שם בית הספר או רחוב</label>
      <div className="fs-field">
        <input
          id={`${listId}-in`}
          ref={input}
          className="fs-input"
          dir="rtl"
          type="text"
          autoComplete="off"
          spellCheck={false}
          placeholder="למשל: ביאליק"
          role="combobox"
          aria-expanded={shown && found.length > 0}
          aria-controls={shown && found.length ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={shown && found[active] ? `${listId}-${found[active].id}` : undefined}
          value={text}
          onChange={(e) => (setText(e.target.value), setOpen(true))}
          onKeyDown={onKey}
        />
        {text && (
          <button type="button" className="fs-clear" aria-label="ניקוי" onClick={() => (setText(''), input.current?.focus())}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3,3.4 L13,12.8 M12.8,3 L3.2,13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </div>
      {!schools && typedWords(text).length > 0 && <p className="fs-none">טוענים את רשימת בתי הספר</p>}
      {shown && near && <p className="sch-grey fs-near">אולי התכוונתם ל:</p>}
      {shown &&
        (found.length ? (
          <ul className="fs-list" id={listId} role="listbox" ref={list} aria-label="בתי ספר">
            {found.map((s, i) => (
              <li key={s.id} id={`${listId}-${s.id}`} role="option" aria-selected={i === active} className={`fs-opt${i === active ? ' is-active' : ''}`} onPointerMove={() => setActive(i)} onClick={() => onPick(s)}>
                <span className="fs-optname">{marked(s.name)}</span>
                <span className="fs-optsub">{[address(s), s.stage].filter(Boolean).join(' · ')}</span>
                {s.known && <span className="fs-tag">במפות החקירה</span>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="fs-none">לא מצאנו בית ספר בשם הזה. נסו מילה אחת מהשם.</p>
        ))}
      {!shown && schools && schools.length > 0 && <p className="sch-grey fs-count">{schools.length} בתי ספר בתל אביב־יפו</p>}
    </div>
  )
}

const NONE: Shown[] = []
type Load = { state: 'wait' } | { state: 'ok'; plan: Plan } | { state: 'error' }

/** how the list stood (`used`: the place that was opened) when a place or a catalog sheet was opened, so that coming back finds it the same */
type Held = { id: string | null; unit: string | null; all: boolean; row: string | null; used: string | null; pin: Key | null; side: number; page: number }
let held: Held = { id: null, unit: null, all: false, row: null, used: null, pin: null, side: 0, page: 0 }

/** the streets by the speed that is allowed in them; `only` keeps one speed */
const Speeds = ({ plan, only }: { plan: Plan; only: number }) => (
  <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    {plan.base.streets.filter((s) => s.kmh && (!only || s.kmh === only)).map((s, i) => <polyline key={i} points={s.line.map((p) => p.join(',')).join(' ')} stroke={ROAD(s.kmh!)} strokeWidth={6} />)}
  </g>
)

/** while the street is fetched, and when it did not come */
function Building({ again, name, leave = () => history.back() }: { again?: () => void; name?: string; leave?: () => void }) {
  const box = useRef<HTMLDialogElement>(null)
  useEffect(() => void (box.current?.open || box.current?.showModal()), [])
  return (
    <dialog className={again ? 'wk-wait' : 'wk wk-wait'} ref={box} aria-label="הליכה לבית הספר" onCancel={(e) => (e.preventDefault(), leave())}>
      {again ? (
        <>
          <p role="status">הרחוב לא נטען</p>
          <button type="button" className="pill" onClick={again}>לנסות שוב</button>
          <button type="button" className="pill" onClick={leave}>למפה</button>
        </>
      ) : (
        <>
          {/* the same page the drawing opens on, so that the two are one */}
          <header className="wk-top"><h1 className="title">{name}</h1><span className="wk-ends"><button type="button" className="wk-link" onClick={leave}>חזרה למפה</button></span></header>
          <div className="wk-stage"><div className="wk-title"><h2><span>{name}</span></h2><p role="status">בונים את הרחוב</p></div></div>
          <div className="wk-late"><Raising>{null}</Raising></div>
        </>
      )}
    </dialog>
  )
}

/** the square a new analysis starts on */
const FIRST_MODE: Tab = canThink ? 'think' : 'all'
const BLANK = `${wordsOfAsk(askOf(''))}&m=${FIRST_MODE}`
/** the variants of a new analysis of a school of Tel Aviv */
function NewMap({ plan, words, open, sent }: { plan: Plan; words: string; open: (words: string) => void; sent: string | null }) {
  const at = bookKey('tel-aviv', plan.school.id)
  const [book] = useState(() => openBook(at, { title: plan.school.name, where: 'תל אביב־יפו', href: hashOf(plan.school.id) }, sent === null ? words : BLANK, BLANK, sent === null ? null : `${wordsOfAsk(askOf(sent))}&m=${FIRST_MODE}`))
  return <VariantBar at={at} first={book} words={words} open={open} blank={BLANK} />
}
/** the height of the menu that stays at the top of the window */
const bar = () => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0

export function FindSchool() {
  const [{ id, place: placeId, link }, setAddress] = useState(() => addressOf(location.hash))
  const follow = useCallback(() => {
    if (location.hash.startsWith('#find')) setAddress((was) => {
      const now = addressOf(location.hash)
      return now.id === was.id && now.place === was.place && now.link === was.link ? was : now
    })
  }, [])
  useEffect(() => {
    addEventListener('hashchange', follow)
    addEventListener('popstate', follow)
    return () => (removeEventListener('hashchange', follow), removeEventListener('popstate', follow))
  }, [follow])

  const [schools, setSchools] = useState<School[] | null | 'down'>(null)
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let live = true
    setSchools(null)
    allSchools().then((s) => live && setSchools(s), () => live && setSchools('down'))
    return () => void (live = false)
  }, [tries])
  const [load, setLoad] = useState<Load>(() => {
    const plan = id ? heldPlan(id) : null
    return plan ? { state: 'ok', plan } : { state: 'wait' }
  })
  const [fresh, setFresh] = useState<string | null>(null) // the school whose plan has just come, for the length of its entrance
  useEffect(() => {
    if (!fresh) return
    const t = setTimeout(setFresh, 1300, null)
    return () => clearTimeout(t)
  }, [fresh])
  useEffect(() => {
    if (!id) return
    const plan = heldPlan(id)
    if (plan) return setLoad({ state: 'ok', plan })
    const stop = new AbortController()
    setLoad({ state: 'wait' })
    planOf(id, stop.signal).then((p) => {
      if (stop.signal.aborted) return
      setFresh(id)
      setLoad({ state: 'ok', plan: p })
    }, () => !stop.signal.aborted && setLoad({ state: 'error' }))
    return () => stop.abort()
  }, [id, tries])

  // the open row, and whether it shows all its places; kept when a place or a catalog sheet is opened and closed again
  const [unit, setUnit] = useState<string | null>(held.id === id ? held.unit : null)
  const [all, setAll] = useState(held.id === id && held.all)
  const [hover, setHover] = useState<{ unit?: string; place?: string } | null>(null)
  const [status, setStatus] = useState('')
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches)
  useEffect(() => {
    const mq = matchMedia(NARROW)
    const on = () => setNarrow(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  const plan = id && load.state === 'ok' && load.plan.school.id === id ? load.plan : null
  const listed = Array.isArray(schools) ? schools : null
  const school: School | undefined = plan?.school ?? listed?.find((s) => s.id === id)
  const units = useMemo(() => (plan ? unitsOf(plan) : []), [plan])
  const place = plan?.places.find((p) => p.id === placeId) ?? null
  /** the row a place was opened from; a place pressed on the map belongs to the first row that names it, or to its kind's */
  const placeUnit = place ? (units.find((u) => held.id === id && u.key === held.row && u.places.includes(place)) ?? units.find((u) => u.places.includes(place)) ?? units.find((u) => u.kind === place.kind)) : undefined

  // the two ways to read a school: what is worth putting (the server thinks), and everything that could stand here
  const [mode, setMode] = useState<Tab>(() => {
    const w = takeTab()
    return w && (w !== 'think' || canThink) ? w : canThink ? 'think' : 'all'
  })
  useEffect(() => {
    const go = () => {
      const w = takeTab()
      if (w && (w !== 'think' || canThink)) setMode(w)
    }
    addEventListener(TAB_EVENT, go)
    return () => removeEventListener(TAB_EVENT, go)
  }, [])
  const [laid, setLaid] = useState<Set<string>>(() => new Set(FIRST_ON))
  const [said, setSaid] = useState<Said | null>(null)
  // the layers lifted off this very map; on the way down they stay until they have landed
  const [lift, setLift] = useState<'flat' | 'up' | 'landing'>('flat')
  const [inHand, setInHand] = useState<InHand | null>(null)
  useEffect(() => (setLift('flat'), setInHand(null)), [id, mode])
  useEffect(() => {
    if (lift !== 'landing') return
    const t = setTimeout(setLift, 560, 'flat')
    return () => clearTimeout(t)
  }, [lift])
  useEffect(() => setSaid(null), [id, mode, laid])
  const thinking = mode === 'think' && !!plan && !place
  // the walk is offered on every square, so its way is asked for whenever the map is open
  const t = useThinking(id, canThink && !!plan && !place, link)
  const [aim, setAim] = useState<'gate' | 'home' | null>(null)
  // a school that is not one of the project's is a new analysis: it has variants, and each remembers what was asked, the square and the lamps
  const [lampsHere, setLampsHere] = useState(false)
  const isNew = !!plan && !plan.school.known
  const words = `${wordsOfAsk(t.ask)}&m=${mode}${lampsHere ? '&e=1' : ''}`
  const showWords = (w: string) => {
    const q = new URLSearchParams(w)
    const m = q.get('m') as Tab
    const { home, mine } = t.ask // the home is private, and is not kept
    t.set({ ...askOf(w), home, mine })
    setMode(m === 'around' || m === 'all' ? m : FIRST_MODE)
    setLampsHere(q.get('e') === '1')
  }
  const [picked, setPicked] = useState<string | null>(null)
  // "הנתונים" and "הסביבה": the pressed answer, and the one under the pointer; the map lights what they speak of
  const [pin, setPin] = useState<Key | null>(held.id === id ? held.pin : null)
  const [over, setOver] = useState<Key | null>(null)
  const [reach, setReach] = useState(300)
  const [allOf, setAllOf] = useState(false) // the open answer names all its places
  const lit = over ?? pin
  const point = useCallback((key: Key | null) => setOver(narrowNow() ? null : key), [])
  const shownFor = useRef({ id, mode })
  useEffect(() => {
    if (shownFor.current.id === id && shownFor.current.mode === mode) return
    shownFor.current = { id, mode }
    setAim(null)
    setPicked(null)
    setPin(null)
    setOver(null)
    setAllOf(false)
  }, [id, mode])
  const aimed = (at: [number, number]) => {
    t.set(aim === 'gate' ? { gate: at } : { home: at })
    setAim(null)
  }

  // walking the plan: one step in the browser's history, so that Back returns to the map
  const [walking, setWalking] = useState<{ at: string | null } | null>(null)
  const way = t.answer?.trip ?? t.answer?.example ?? null
  useEffect(() => {
    const back = () => setWalking(null)
    addEventListener('popstate', back)
    return () => removeEventListener('popstate', back)
  }, [])
  const walk = (at: string | null) => (history.pushState({ walk: true }, '', location.hash), setWalking({ at }))
  const walkNow = useRef<boolean | null>(null)
  walkNow.current ??= takeWalk()
  const title3d = school?.name ?? knownSchools.find((k) => k.slug === foundOf(location.hash))?.title
  /** the walk was asked for and its way is not known yet: the waiting page stands there from the first moment */
  const [coming, setComing] = useState(walkNow.current)
  const stay = () => ((walkNow.current = false), setComing(false))
  // the walk can be asked for from this page too, when it is open already
  useEffect(() => {
    const go = () => void (takeWalk() && ((walkNow.current = true), setComing(true)))
    addEventListener(TAB_EVENT, go)
    return () => removeEventListener(TAB_EVENT, go)
  }, [])
  useEffect(() => {
    if (!walkNow.current || !t.answer || !way) return
    walkNow.current = false
    setComing(false)
    walk(null)
  }, [t.answer, way, coming]) // eslint-disable-line react-hooks/exhaustive-deps
  const page = useRef<HTMLElement>(null)
  const side = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  /** on a phone the map stays at the top of the screen; what was opened starts right under it */
  const underMap = useCallback(() => {
    if (!matchMedia(NARROW).matches) return void (side.current && (side.current.scrollTop = 0))
    const map = page.current?.querySelector('.fs-map')
    if (map && body.current) scrollBy({ top: body.current.getBoundingClientRect().top - map.getBoundingClientRect().height - bar() - 8 })
  }, [])

  // where the reader stands after each step: the school's name, the place's name, or the chip that opened the place
  const last = useRef<{ id: string | null; place: string | null }>({ id, place: placeId })
  useLayoutEffect(() => {
    const was = last.current
    if (was.id === id && was.place === placeId) return
    last.current = { id, place: placeId }
    if (was.id !== id) {
      const back = held.id === id
      setUnit(back ? held.unit : null)
      setAll(back && held.all)
      setHover(null)
      if (id) heading.current?.focus({ preventScroll: true })
      scrollTo({ top: 0 })
      if (side.current) side.current.scrollTop = 0
    } else if (placeId) {
      title.current?.focus({ preventScroll: true })
      underMap()
    } else {
      setHover(null)
      if (side.current) side.current.scrollTop = held.side
      scrollTo({ top: held.page })
      const at = held.used && CSS.escape(held.used)
      const used = at && (page.current?.querySelector<HTMLElement>(`[data-chip="${at}"]`) ?? page.current?.querySelector<SVGGElement>(`[data-mark="${at}"]`))
      if (used) used.focus({ preventScroll: true })
      else heading.current?.focus({ preventScroll: true })
    }
  }, [id, placeId, underMap])

  const openPlace = (pid: string, row: string | null) => {
    if (!id) return
    if (!placeId) held = { id, unit, all, row, used: pid, pin, side: side.current?.scrollTop ?? 0, page: scrollY }
    else held = { ...held, row }
    // one step in the browser's history, however many places are looked at: Back closes the place
    if (!placeId) history.pushState({ inPage: true }, '', hashOf(id, pid))
    else history.replaceState(history.state, '', hashOf(id, pid))
    follow()
  }
  const closePlace = useCallback(() => {
    if ((history.state as { inPage?: boolean } | null)?.inPage) return history.back()
    if (id) history.replaceState(null, '', hashOf(id))
    follow()
  }, [id, follow])
  const toSheet = (n: number) => {
    leaveFor({ hash: location.hash, name: school?.name ?? '' })
    location.hash = `#catalog/${n}`
  }
  // Esc steps back: the place, then the open row
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || (e.target as HTMLElement).closest?.('input')) return
      if (aim) setAim(null)
      else if (placeId) closePlace()
      else if (picked) setPicked(null)
      else if (pin) setPin(pin.includes('/') && rootOf(pin) !== 'ring' ? rootOf(pin) : null)
      else if (unit) setUnit(null)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [placeId, unit, closePlace, aim, picked, pin])

  // one row is open at a time; the pressed one stays under the finger while another one closes above it
  const pressed = useRef<{ el: HTMLElement; top: number } | null>(null)
  const toggle = (key: string, el: HTMLElement) => {
    pressed.current = { el, top: el.getBoundingClientRect().top }
    setHover(null)
    setAll(false)
    setUnit(unit === key ? null : key)
  }
  /** an answer is pressed: it opens and stays lit. Pressed again it closes; a thing inside it gives way to the whole answer */
  const press = (key: Key, el?: HTMLElement) => {
    if (el) pressed.current = { el, top: el.getBoundingClientRect().top }
    const root = rootOf(key)
    if (root !== (pin && rootOf(pin))) setAllOf(false)
    setOver(null)
    setPin(pin === key || (key === root && pin && rootOf(pin) === root) ? (key === root || root === 'ring' ? null : root) : key)
  }
  /** something is pressed on the map: its answer opens, and comes to where the reader looks */
  const fromMap = useRef<Key | null>(null)
  const find = (key: Key) => {
    const next = pin === key ? (key.includes('/') ? rootOf(key) : null) : key
    if (rootOf(key) !== (pin && rootOf(pin))) setAllOf(false)
    fromMap.current = next
    setOver(null)
    setPin(next)
  }
  useLayoutEffect(() => {
    const key = fromMap.current
    fromMap.current = null
    if (!key) return
    const el = page.current?.querySelector(`[data-fig="${CSS.escape(rootOf(key))}"]`) ?? page.current?.querySelector(`[data-fig="${CSS.escape(key)}"]`)
    const box = side.current
    if (!el || !box) return
    const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
    const top = el.getBoundingClientRect().top
    if (narrowNow()) scrollBy({ top: top - (page.current?.querySelector('.fs-map')?.getBoundingClientRect().height ?? 0) - bar() - 10, behavior: smooth })
    else {
      const r = box.getBoundingClientRect()
      if (top < r.top + 8 || el.getBoundingClientRect().bottom > r.bottom - 8) box.scrollBy({ top: top - r.top - 48, behavior: smooth })
    }
  }, [pin])
  const board: Board = { pin, lit, press, point }
  useLayoutEffect(() => {
    const p = pressed.current
    pressed.current = null
    if (!p) return
    const by = p.el.getBoundingClientRect().top - p.top
    if (narrow) scrollBy({ top: by })
    else if (side.current) side.current.scrollTop += by
    const row = p.el.closest('li.fq') ?? p.el.closest('li')
    const floor = narrow ? innerHeight : (side.current?.getBoundingClientRect().bottom ?? innerHeight)
    const more = row ? Math.min(row.getBoundingClientRect().bottom - floor, p.el.getBoundingClientRect().top - (narrow ? (page.current?.querySelector('.fs-map')?.getBoundingClientRect().bottom ?? 0) : (side.current?.getBoundingClientRect().top ?? 0))) : 0
    if (more > 0 && narrow) scrollBy({ top: more })
    else if (more > 0 && side.current) side.current.scrollTop += more
  }, [unit, pin]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!id) return
    if (load.state === 'wait') setStatus(`מציירים את הסביבה${school ? ` של ${school.name}` : ''}`)
    else if (load.state === 'error') setStatus('לא הצלחנו לצייר את הסביבה')
    else setStatus(units.length === 1 ? 'סוג מקום אחד' : `${units.length} סוגי מקומות`)
  }, [id, load.state, school?.name, units.length]) // eslint-disable-line react-hooks/exhaustive-deps

  // what the map draws. At rest, the nearest place of every row. An open row shows all its places, the ones listed under
  // the marker with their numbers; the other rows step back. An open place keeps only its own row.
  const marks = useMemo<Shown[]>(() => {
    if (!plan) return []
    const hot = place ? placeUnit?.key : unit
    const out: Shown[] = []
    const add = (m: Shown) => {
      if (!out.some((x) => x.place.id === m.place.id)) out.push(m)
    }
    const on = units.find((u) => u.key === hot)
    const count = on && (all && (!place || held.row === on.key) ? on.places.length : FIRST)
    if (place) add({ place, sign: on?.sign ?? place.kind, n: on && on.places.length > 1 && on.places.indexOf(place) >= 0 && held.row === on.key ? on.places.indexOf(place) + 1 : undefined, lit: true, open: true, unsure: place.kind === 'gate' && !place.known })
    on?.places.forEach((p, i) => add({ place: p, sign: on.sign, n: !place && i < count! && on.places.length > 1 ? i + 1 : undefined, lit: !place && i < count!, unsure: on.unsure }))
    for (const u of units) {
      if (u === on || place) continue
      const p = [...u.places].sort((a, b) => a.metres - b.metres)[0]
      add({ place: p, sign: u.sign, small: !!on, lit: !on && (hover?.unit === u.key || hover?.place === p.id), unsure: u.unsure })
    }
    // the ones in hand are drawn last, over the rest
    return out.map((m) => (m.place.id === hover?.place && !m.lit ? { ...m, small: false, lit: true } : m)).sort((a, b) => Number(!!a.lit) - Number(!!b.lit) || (b.n ?? 0) - (a.n ?? 0))
  }, [plan, units, unit, all, place, placeUnit, hover])
  const thought = useMemo<Shown[]>(() => {
    if (!t.answer) return []
    const out: Shown[] = t.answer.picks.map((p, i) => ({ place: p.place, sign: p.place.kind, n: i + 1, lit: !picked || p.key === picked || p.place.id === hover?.place, small: !!picked && p.key !== picked, open: p.key === picked, unsure: p.place.kind === 'gate' && !p.place.known }))
    if (!out.some((m) => m.place.kind === 'gate')) {
      const gate = plan?.places.find((p) => p.kind === 'gate')
      if (gate) out.unshift({ place: { ...gate, at: t.answer.gate, known: gate.known || !!t.ask.gate }, sign: 'gate', unsure: !gate.known && !t.ask.gate })
    }
    return out.sort((a, b) => Number(!!a.open) - Number(!!b.open) || (b.n ?? 0) - (a.n ?? 0))
  }, [t.answer, t.ask.gate, picked, hover, plan])
  const [parking, setParking] = useState<{ id: string; found: Parking | null } | null>(null)
  useEffect(() => {
    if (!id) return
    let gone = false
    parkingOf(id).then((found) => !gone && setParking({ id, found }))
    return () => void (gone = true)
  }, [id])
  const cars = parking?.id === id ? parking.found : null
  // what stands in the streets, for the walk: asked for as soon as there is a way to walk
  const [real, setReal] = useState<{ id: string; found: Street | null } | null>(null)
  const willWalk = canThink && !!id
  const [again, setAgain] = useState(0)
  useEffect(() => {
    if (!id || !willWalk) return
    let gone = false
    streetOf(id).then((found) => !gone && setReal({ id, found }))
    return () => void (gone = true)
  }, [id, willWalk, again])
  // and the walk itself, once the map is there and rests
  useEffect(() => {
    if (!t.answer) return
    const soon = setTimeout(() => bringWalk(), 600)
    return () => clearTimeout(soon)
  }, [t.answer])
  const known = school?.known ? knownSchools.find((k) => k.slug === school.known) : undefined
  // the layers are Aya's: a school she has not mapped opens on the plan
  useEffect(() => {
    if (mode === 'layers' && plan && !known) setMode(canThink ? 'think' : 'all')
  }, [mode, plan, known])
  const layered = mode === 'layers' && !!plan && !place && known ? known : null
  const stops = useMemo(() => (layered ? stopsOf(layered, t.answer) : []), [layered, t.answer])
  const lifted = lift !== 'flat' && stops.length > 0
  const view = useMemo(() => (lifted && lift === 'up' ? liftView(stops) : null), [lifted, lift, stops])
  const heldItem = lifted && inHand?.kind === 'item' ? inHand.n : null
  const about = (mode === 'around' || mode === 'data') && !!plan && !place
  const aya = about && mode === 'data' && known ? known : null
  // "הסביבה": every place stands in its sign. The kind, the ring or the one place that is spoken of is lit, the rest step back
  const stands = useMemo<Shown[]>(() => {
    const [root, part] = lit?.split(/\/(.*)/) ?? []
    return (plan?.places ?? [])
      .filter((p) => mode !== 'around' || p.metres <= reach || p.kind === 'gate' || p.id === part)
      .filter((p) => (aya ? p.kind === 'gate' : root !== 'cars' && root !== 'speed' ? true : p.kind === 'gate' || p.kind === 'crossing'))
      .map((p) => {
        const gate = p.kind === 'gate'
        const one = !!part && p.id === part
        const on = one || (root === 'ring' ? p.metres <= Number(part) : p.kind === root)
        return { place: p, sign: p.kind, lit: !gate && on && (one || !part || root === 'ring'), open: one, small: !gate && !on, faint: !gate && !!root && !on, unsure: gate && !p.known }
      })
      .sort((a, b) => Number(a.lit) + Number(a.open) - Number(b.lit) - Number(b.open))
  }, [plan, lit, aya, mode, reach])
  const speed = about && !aya && lit && rootOf(lit) === 'speed' ? Number(lit.split('/')[1] ?? 0) : null
  const focus = useMemo(() => {
    if (!plan) return null
    if ((mode === 'around' || mode === 'data') && !place) {
      // one pressed place comes closer, with the school in sight; on a phone the map opens to the whole reach, so that nothing lit stays outside it
      const one = pin?.includes('/') ? plan.places.find((p) => p.id === pin.slice(pin.indexOf('/') + 1)) : null
      if (one) return [plan.school.at, one.at, ...(one.line ?? [])]
      return pin && narrow ? WHOLE : null
    }
    if (mode === 'think' && !place) {
      const p = t.answer?.picks.find((x) => x.key === picked)?.place
      return p ? [p.at, ...(p.line ?? [])] : (t.answer?.trip?.line ?? null)
    }
    if (place) return [place.at, ...(place.line ?? [])]
    return units.find((x) => x.key === unit)?.places.map((p) => p.at) ?? null
  }, [plan, units, unit, place, mode, t.answer, picked, pin, narrow])

  const pick = (s: School) => (location.hash = hashOf(s.id))
  /** a school of the project, from the buttons: it opens here, on its own figures */
  const openKnown = (slug: string) => {
    if (ID_OF[slug] !== id || placeId) location.hash = hashOf(ID_OF[slug])
  }
  const note = (key: string) => plan?.notes.find((n) => n.key === key)?.text
  /** said elsewhere on the page, in its place */
  const placed = ['known', 'known-route', 'no-route', units.some((u) => u.unsure) ? 'gate' : '']

  return (
    <main className={`stage sch-page fs-page${id ? '' : ' is-search'}`} ref={page}>
      {isNew && t.ready && <NewMap key={plan.school.id} plan={plan} words={words} open={showWords} sent={link} />}
      <FindMap {...(isNew ? { lampsOn: lampsHere, onLamps: setLampsHere } : {})} plan={plan} name={school?.name ?? ''} view={view} marks={thinking ? thought : lifted ? NONE : layered ? marks.filter((m) => m.place.kind === 'gate').map((m) => ({ ...m, small: false })) : about ? stands : marks} schoolLit={!!aya && !!lightsOf(lit).school} ring={about && lit?.startsWith('ring/') ? Number(lit.slice(5)) : null} ground={layered ? <g className={lifted ? 'fl-under' : undefined}><LayersGround school={layered} on={laid} /></g> : aya ? <AyaGround school={aya} lit={lit} /> : speed !== null && plan ? <Speeds plan={plan} only={speed} /> : undefined} over={layered ? (s, still) => <><g className={lifted ? 'fl-under' : undefined}><LayersMarks school={layered} on={laid} s={s} narrow={narrow} still={still} said={lifted ? null : said} onSay={setSaid} /></g>{lifted && <LiftedLayers stops={stops} up={lift === 'up'} s={s} narrow={narrow} still={still} held={inHand} onHold={setInHand} />}</> : aya ? (s, still) => <AyaMarks school={aya} lit={lit} s={s} narrow={narrow} still={still} onKey={find} /> : undefined} cars={(about && !aya && lit === 'cars') || (thinking && picked) ? cars?.cars : null} walks={thinking ? t.answer?.walks : undefined} trip={thinking ? t.answer?.trip?.line : null} home={thinking ? t.ask.home : null} aim={thinking ? aim : null} onAim={aimed} dim={thinking || !!layered || about || !!(unit || place)} focus={focus} narrow={narrow} arriving={fresh === id} onPlace={(pid) => layered ? undefined : thinking ? setPicked((was) => { const k = t.answer?.picks.find((p) => p.place.id === pid)?.key ?? null; return k === was ? null : k }) : about ? aya || !plan ? undefined : find(`${plan.places.find((p) => p.id === pid)!.kind}/${pid}`) : openPlace(pid, units.some((u) => u.key === unit && u.places.some((p) => p.id === pid)) ? unit : null)} onHover={(pid) => about ? !aya && point(pid && plan ? `${plan.places.find((p) => p.id === pid)!.kind}/${pid}` : null) : !narrow && setHover(pid ? { place: pid } : null)}>
        {aya && <AyaKey school={aya} lit={lit} />}
        {heldItem !== null && (
          <p className="fs-said" role="status" dir="rtl">
            <b>{stops.flatMap((x) => x.items).find((it) => it.n === heldItem)?.name}</b> {inCatalog(heldItem) && <button type="button" className="fs-link" onClick={() => toSheet(heldItem)}>לפרט המלא</button>}
          </p>
        )}
        {layered && !lifted && said && <p className="fs-said" role="status"><b>{said.title}</b>{said.body && ` · ${said.body}`}</p>}
        {plan && !place && !aim && (way ? way.metres > 40 : canThink && t.state === 'wait') && (
          <button type="button" className="wk-go" onPointerEnter={() => bringWalk()} onFocus={() => bringWalk()} onClick={() => (way ? walk(null) : ((walkNow.current = true), setComing(true)))}>
            <svg viewBox="1100 742 44 138" aria-hidden="true" dangerouslySetInnerHTML={{ __html: child.svg }} />
            {t.ask.home ? 'ללכת מהבית שלי בתלת־ממד' : 'ללכת לבית הספר בתלת־ממד'}
          </button>
        )}
      </FindMap>
      {coming && !walking && <Building name={title3d} leave={stay} again={t.state === 'error' ? t.again : undefined} />}
      {walking && plan && t.answer && way && (
        <Suspense fallback={<Building name={title3d} />}>
          {real?.id !== id ? <Building name={title3d} /> : !real.found ? <Building again={() => (setReal(null), setAgain((n) => n + 1))} /> : <WalkView plan={plan} answer={t.answer} trip={way} parking={cars} street={real.found} start={walking.at} onClose={() => history.back()} drawing={(it) => <Drawing key={it.item} item={it} />} />}
        </Suspense>
      )}
      <div className="sch-side fs-side" ref={side}>
        <p className="fs-live" role="status">{status}</p>
        <SchoolHead current={id ? (foundOf(hashOf(id)) ?? 'found') : 'find'} name={id ? (school?.name ?? 'בית ספר') : 'איזה בית ספר?'} where={id && school ? [address(school), school.stage].filter(Boolean).join(' · ') : undefined} onSchool={openKnown} heading={heading} />
        <div className={`fs-body${plan && fresh === id ? ' is-new' : ''}`} ref={body}>
          {!id ? (
            schools === 'down' ? (
              <div className="fs-error" role="alert">
                <p>השרת לא עונה כרגע.</p>
                <button type="button" className="pill" onClick={() => setTries((t) => t + 1)}>לנסות שוב</button>
              </div>
            ) : (
              <>
                <Search schools={listed} onPick={pick} onStatus={setStatus} />
                <ToArnon small />
              </>
            )
          ) : plan && place ? (
            <section className="fs-place" aria-labelledby="fs-place-title">
              <p className="km-foot"><button type="button" onClick={closePlace}>חזרה</button></p>
              <h2 id="fs-place-title" className="fs-placetitle" tabIndex={-1} ref={title}>
                <SignIcon kind={placeUnit?.sign ?? place.kind} fast={place.fast} unsure={place.kind === 'gate' && !place.known} />
                {place.title}
              </h2>
              <p className="sch-grey">
                {place.kind === 'gate' ? (place.known ? '' : 'מיקום השער לא ידוע') : [labelOf(place), `${place.metres} מ׳ מבית הספר, בקו אוויר`, place.source === 'osm' && 'OpenStreetMap'].filter(Boolean).join(' · ')}
              </p>
              {place.body && <p className="fs-placebody">{place.body}</p>}
              {placeUnit && (
                <>
                  <h3 className="fs-h">מה מתאים כאן</h3>
                  <ul className="fs-fits">
                    {placeUnit.items.map((it) => (
                      <li key={it.item}>
                        <Drawing item={it} />
                        <b>{it.name}</b>
                        {it.fit?.[place.kind] && <p className="sch-grey">{it.fit[place.kind]}</p>}
                        {it.today && <p className="sch-grey">היום ברחוב: {it.today}</p>}
                        {it.sentence && <p className="fs-sentence">{it.sentence}</p>}
                        {inCatalog(it.item) && (
                          <button type="button" className="fs-link" aria-label={`לפרט המלא: ${it.name}`} onClick={() => toSheet(it.item)}>לפרט המלא</button>
                        )}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          ) : plan ? (
            <>
              {plan.school.elementary === false && <p className="sch-grey">הקטלוג נכתב לדרך של ילדים בבית ספר יסודי.</p>}
              <Tabs has={['think', 'around', 'all', ...(known ? (['layers', 'data'] as const) : [])].filter((x) => x !== 'think' || canThink) as Tab[]} tab={mode === 'data' && !known ? 'around' : mode} onTab={setMode} />
              {layered ? (
                <>
                  {known && <SchoolMaps slug={known.slug} now="area" />}
                  <LayerSwitches all={layersOfSchool(layered)} on={laid} set={setLaid} toggle={(k) => setLaid((was) => {
                    const now = new Set(was)
                    if (!now.delete(k)) now.add(k)
                    return now
                  })} />
                  <button type="button" className="fs-lift" aria-pressed={lift === 'up'} disabled={!stops.length} onClick={() => (setSaid(null), setInHand(null), setLift(lift === 'up' ? 'landing' : 'up'))}>
                    <svg viewBox="-24 -14 48 32" aria-hidden="true">{TAB_SIGN.layers}</svg>
                    שכבות מורמות
                  </button>
                </>
              ) : mode === 'data' && known ? (
                <SchoolData key={known.slug} school={known} b={board} onSchool={openKnown} />
              ) : mode === 'around' || mode === 'data' ? (
                <Around reach={reach} setReach={setReach} plan={plan} parking={cars} b={board} labelOf={labelOf} fits={(p) => units.some((u) => u.kind === p.kind)} onOpen={(pid) => openPlace(pid, null)} all={allOf} onAll={() => setAllOf(true)} />
              ) : mode === 'think' ? (
                <ThinkPanel id={plan.school.id} t={t} aim={aim} setAim={setAim} gateKnown={!!plan.places.find((p) => p.kind === 'gate')?.known} open={picked} setOpen={setPicked} onHover={(pid) => setHover(pid ? { place: pid } : null)} drawing={(it) => <Drawing key={it.item} item={it} />} labelOf={labelOf} inCatalog={inCatalog} toSheet={toSheet} stand={way ? walk : undefined} />
              ) : (
              <>
              <h2 className="visually-hidden">מה אפשר להציב כאן, ואיפה</h2>
              {units.length ? (
                <ul className="fs-units">
                  {units.map((u, i) => {
                    const on = unit === u.key
                    const rest = u.places.length - FIRST
                    return (
                      <li key={u.key} className={`fs-unit${on ? ' is-on' : ''}${hover?.place && u.places.some((p) => p.id === hover.place) ? ' is-hover' : ''}`}>
                        <button type="button" className="fs-unithead" aria-expanded={on} aria-controls={on ? `fs-row-${i}` : undefined} onClick={(e) => toggle(u.key, e.currentTarget)} onPointerEnter={(e) => e.pointerType === 'mouse' && setHover({ unit: u.key })} onPointerLeave={() => setHover(null)}>
                          <SignIcon kind={u.sign} unsure={u.unsure} />
                          <span className="fs-unitname">
                            <b>{u.name}</b>
                            {u.unsure && <span className="sch-grey">מיקום השער לא ידוע</span>}
                          </span>
                          {!on && (
                            <span className="fs-minis" aria-hidden="true">
                              {u.items.slice(0, DRAWINGS).map((it) => (
                                <Drawing key={it.item} item={it} />
                              ))}
                            </span>
                          )}
                        </button>
                        {on && (
                          <div className="fs-open" id={`fs-row-${i}`}>
                            <div className="fs-thumbs">
                              {u.items.map((it) => (
                                <Figure key={it.item} item={it} />
                              ))}
                            </div>
                            {u.kind !== 'gate' && <p className="sch-grey">{u.places.length === 1 ? 'מקום אחד' : `${u.places.length} מקומות`}</p>}
                            <div className="fs-chips">
                              {u.places.slice(0, all ? undefined : FIRST).map((p, n) => (
                                <button key={p.id} type="button" className="km-chip" data-chip={p.id} onClick={() => openPlace(p.id, u.key)} onPointerEnter={(e) => e.pointerType === 'mouse' && setHover({ place: p.id })} onPointerLeave={() => setHover(null)}>
                                  {u.places.length > 1 && <span className="fs-chipn">{n + 1}</span>}
                                  {u.kind === 'gate' ? 'מה מתאים בשער' : [labelOf(p), `${p.metres} מ׳`].filter(Boolean).join(' · ')}
                                </button>
                              ))}
                              {!all && rest > 0 && (
                                <button type="button" className="km-chip fs-more" onClick={(e) => {
                                  const box = e.currentTarget.parentElement!
                                  setAll(true)
                                  requestAnimationFrame(() => box.querySelectorAll<HTMLElement>('[data-chip]')[FIRST]?.focus({ preventScroll: true }))
                                }}>
                                  עוד {rest}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className="fs-none">לא מצאנו כאן מקומות בנתונים.</p>
              )}
              {plan.unplaced.length > 0 && (
                <details className="fs-unplaced">
                  <summary>בלי מקום במפה</summary>
                  <ul>
                    {plan.unplaced.map((it) => (
                      <li key={it.item}>
                        <Figure item={it} />
                        <span className="sch-grey">{it.why}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              </>
              )}
              {/* the credit OpenStreetMap's licence (ODbL) asks for always shows; how things were worked out is one press away */}
              <div className="fs-notes">
                <details key={mode}>
                  <summary>על הנתונים</summary>
                  <p className="sch-grey">
                    {mode === 'think' || mode === 'data' ? 'לפי הדרכים מהבתים לשער, עד 300 מ׳ מבית הספר.' : known ? (note('known-route') ?? note('known') ?? 'לבית הספר הזה יש מפה מלאה, עם הדרך. היא תחת לאורך הדרך.') : 'לפי סוג מקום, עד 300 מ׳. לא לפי מסלול הליכה.'}
                  </p>
                  {/* the plan's notes speak of the plan's places, which "הנתונים" does not show */}
                  {mode !== 'data' && plan.notes.filter((n) => !placed.includes(n.key)).map((n) => (
                    <p key={n.key} className="sch-grey">{n.text}</p>
                  ))}
                  {plan.sources.length > 0 && <p className="sch-grey">{[...plan.sources.filter((s) => !s.name.startsWith('OpenStreetMap')).map((s) => s.name), plan.sources[0].pulled.slice(0, 10).split('-').reverse().join('.')].join(' · ')}</p>}
                </details>
                {plan.sources.some((s) => s.name.startsWith('OpenStreetMap')) && <a className="sch-grey" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" dir="ltr" lang="en">© OpenStreetMap contributors</a>}
              </div>
            </>
          ) : load.state === 'error' ? (
            <div className="fs-error">
              <p>לא הצלחנו לצייר את הסביבה{school ? ` של ${school.name}` : ''}.</p>
              <button type="button" className="pill" onClick={() => setTries((t) => t + 1)}>לנסות שוב</button>
            </div>
          ) : (
            <p className="sch-grey fs-wait">מציירים את הסביבה</p>
          )}
        </div>
      </div>
    </main>
  )
}
