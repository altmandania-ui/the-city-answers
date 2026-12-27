// A school in any city, in three steps that the person leads: which layers of knowledge to lay on its streets, the analysis,
// and where the project's stations stand. Nothing is analysed before it is asked for, and every station can be moved,
// replaced or taken away. The rules are in layers.ts, the ways to the school in ways.ts.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ToArnon } from '../components/ToArnon'
import type { P2, Plan } from '../find/api'
import { FindMap, SignIcon, type Shown, type SignKind } from '../find/FindMap'
import '../find/think.css'
import { planAround, RADIUS, type CityThing } from './around'
import { CATALOG } from './catalog'
import { savedPlanUrl, type City, type CitySchool } from './city'
import { schoolName } from './CityMap'
import { thingsAround, type Gis } from './gis'
import { bestOf, choiceOf, countOf, fits, isLayer, itemOf, kindOf, LAYERS, placeAt, placesOf, reasonsOf, streetBy, suggest, wordsOf, type Choice, type LayerId, type Stand } from './layers'
import { askAround, type Element } from './osm'
import { unpack, type Packed } from './pack'
import { Back, Connect, day, Osm } from './parts'
import { gap, waysOf } from './ways'
import { VariantBar } from '../variants/VariantBar'
import { bookKey, openBook } from '../variants/variants'

const NARROW = '(max-width: 760px)'
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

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

const EMPTY: Choice = { asked: false, on: [], gate: null, stands: [] }
const oldKey = (city: City, s: CitySchool) => `city-plan/${city.id}/${s.id}`
/** a plan as this browser kept it before a map had variants */
const kept = (key: string): string => { try { const t = localStorage.getItem(key); return t ? wordsOf(choiceOf(t)) : '' } catch { return '' } }
/** all that a person decided here, as one line: the layers they are about to lay, or the whole plan */
const stateOf = (c: Choice, picked: LayerId[] | null) => (c.asked ? wordsOf(c) : picked ? `p=${picked.join(',')}` : '')
const readState = (words: string): { choice: Choice; picked: LayerId[] | null } => {
  if (words.startsWith('p=')) return { choice: EMPTY, picked: words.slice(2).split(',').filter(isLayer) }
  if (!words) return { choice: EMPTY, picked: null }
  const choice = choiceOf(words)
  return { choice, picked: choice.on }
}

const inCatalog = (n: number) => n <= 12 || n > 200
/** a station's drawing; the ones that were drawn as they stand in the street are shown so */
function Drawing({ item }: { item: number }) {
  const [tries, setTries] = useState(0)
  const { img } = itemOf(item)
  const all = item > 200 ? [img.replace(/\.svg$/, '-iso.svg'), img] : [img]
  return tries >= all.length ? <span className="fs-blank" aria-hidden="true" /> : <img src={`${import.meta.env.BASE_URL}${all[tries]}`} alt="" onError={() => setTries((n) => n + 1)} />
}
const SIGN: Partial<Record<LayerId, SignKind>> = { trees: 'shade', ways: 'walk', main: undefined }
const LayerIcon = ({ id }: { id: LayerId }) =>
  id === 'main' || id === 'ways' ? (
    <svg className="fs-sign" width={26} height={24} viewBox="-13 -12 26 24" aria-hidden="true"><path d="M-10,6 C-4,6 -4,-5 2,-5 H10" fill="none" stroke={id === 'main' ? '#8FA0B8' : '#C96A35'} strokeWidth={id === 'main' ? 6 : 3.4} strokeLinecap="round" /></svg>
  ) : <SignIcon kind={SIGN[id] ?? (id as SignKind)} />

/** the next press on the map: marks the gate, puts a station down, or moves one */
type Aim = { do: 'gate' } | { do: 'put'; item: number } | { do: 'move'; key: string }

export function AtSchool({ city, school, gis, link, sent }: { city: City; school: CitySchool; gis: Gis | null; link: (g: Gis | null) => void; sent: string | null }) {
  const [ground, setGround] = useState<Ground | 'wait' | 'down'>('wait')
  const [things, setThings] = useState<{ gis: Gis; got: CityThing[]; silent: number } | null>(null)
  const [tries, setTries] = useState(0)
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches)
  const [book] = useState(() => openBook(bookKey(city.id, school.id), { title: schoolName(school), where: city.name, href: `#city/${city.id}/${school.id}` }, kept(oldKey(city, school)), '', sent === null ? null : wordsOf(choiceOf(sent))))
  const [first] = useState(() => readState(book.list.find((v) => v.id === book.now)!.words))
  const [choice, setChoice] = useState<Choice>(first.choice)
  const [picked, setPicked] = useState<LayerId[] | null>(first.picked) // null: the recommended ones, until the person touches them
  const [entered, setEntered] = useState(first.choice.asked ? 99 : 0) // how many layers have come in
  const [arriving, setArriving] = useState(false)
  const [place, setPlace] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [aim, setAim] = useState<Aim | null>(null)
  const [picker, setPicker] = useState(false)
  const [skip, setSkip] = useState<Set<string>>(new Set())
  const [undo, setUndo] = useState<{ stands: Stand[]; text: string } | null>(null)
  const [said, setSaid] = useState<string | null>(null)
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const list = useRef<HTMLOListElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const map = useRef<HTMLDivElement>(null)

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
  // the plan that was sent is a variant now; from here on the address is the school's
  useEffect(() => void (sent !== null && history.replaceState(null, '', `#city/${city.id}/${school.id}`)), []) // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- what is known ----------
  const ready = typeof ground === 'object' ? ground : null
  const own = gis?.pulled ? ready?.things : things?.gis === gis ? things?.got : undefined
  const whole: Plan | null = useMemo(() => (ready ? planAround(school, ready.elements, ready.pulled, own && gis ? { things: own, name: gis.name, pulled: gis.pulled ?? new Date().toISOString().slice(0, 10) } : undefined) : null), [ready, own, gis, school])
  const gate = choice.gate
  const base = useMemo(() => (whole && gate ? { ...whole, places: whole.places.map((p) => (p.kind === 'gate' ? { ...p, at: gate, known: true } : p)) } : whole), [whole, gate])
  const ways = useMemo(() => (whole ? waysOf(whole, gate ?? whole.school.at) : null), [whole, gate])
  const best = useMemo(() => (whole && ways ? bestOf(whole, ways) : []), [whole, ways])
  const wanted = picked ?? best

  const { asked, stands } = choice
  const on = useMemo(() => new Set(asked ? choice.on.slice(0, entered) : []), [asked, choice.on, entered])
  const coming = asked && entered < choice.on.length ? LAYERS.find((l) => l.id === choice.on[entered]) : null
  useEffect(() => {
    if (!coming) return
    const t = setTimeout(() => setEntered((n) => n + 1), 420)
    return () => clearTimeout(t)
  }, [coming])
  const plan: Plan | null = useMemo(() => (base ? { ...base, base: { ...base.base, trees: on.has('trees') ? base.base.trees : [] } } : null), [base, on])
  const places = useMemo(() => (base && ways ? placesOf(base, ways, on) : []), [base, ways, on])
  const field = useMemo(() => (base && ways ? { plan: base, ways, on, places } : null), [base, ways, on, places])

  // ---------- what the person does ----------
  const flip = (id: LayerId) => {
    const next = LAYERS.map((l) => l.id).filter((x) => (x === id ? !wanted.includes(id) : wanted.includes(x)))
    setPicked(next)
    if (asked) (setEntered(99), setPlace(null), setChoice((c) => ({ ...c, on: next })))
  }
  const analyse = () => {
    setPicked(wanted)
    setEntered(calm() ? 99 : 0)
    setChoice((c) => ({ ...c, asked: true, on: wanted }))
    requestAnimationFrame(() => (narrow ? map.current?.querySelector('.fs-map') : title.current)?.scrollIntoView({ block: narrow ? 'start' : 'nearest', behavior: calm() ? 'auto' : 'smooth' }))
  }
  /** the page as another variant, or another step, has it */
  const show = (words: string) => {
    const next = readState(words)
    ;(setChoice(next.choice), setPicked(next.picked), setEntered(next.choice.asked ? 99 : 0), setOpen(null), setPlace(null), setAim(null), setPicker(false), setSkip(new Set()), setUndo(null), setSaid(null), setCopied(null))
  }
  const [early, setEarly] = useState(false) // the lamps, while no layer was laid yet
  const change = useCallback((next: (s: Stand[]) => Stand[], text?: string) => {
    setCopied(null)
    setChoice((c) => (setUndo(text ? { stands: c.stands, text } : null), { ...c, stands: next(c.stands) }))
  }, [])
  const offer = (count: number) => {
    if (!field) return
    const got = suggest(field, count, stands, skip)
    setSaid(got.length ? null : 'לפי השכבות שבחרתם אין עוד מקומות להציע. אפשר להוסיף שכבות, או להציב תחנה בעצמכם.')
    if (got.length) (setOpen(null), change((s) => [...s, ...got]))
  }
  const put = (item: number, at: P2) => {
    const key = `y${Date.now()}`
    change((s) => [...s, { key, item, at, by: 'you' }])
    setSaid(null)
    setPicker(false)
    setPlace(null)
    setOpen(key)
  }
  const move = (key: string, at: P2) => change((s) => s.map((x) => (x.key === key ? { ...x, at, by: 'you' } : x)))
  const remove = (s: Stand) => {
    const p = field && placeAt(s.at, field.places, kindOf(itemOf(s.item)))
    if (p) setSkip((was) => new Set(was).add(`${s.item}@${p.id}`))
    setOpen(null)
    change((all) => all.filter((x) => x.key !== s.key), `${itemOf(s.item).name} ירדה מהמפה.`)
  }
  const swap = (s: Stand, item: number) => change((all) => all.map((x) => (x.key === s.key ? { ...x, item, by: 'you' } : x)), `${itemOf(s.item).name} הוחלפה.`)
  const aimed = (at: P2) => {
    if (!aim) return
    if (aim.do === 'gate') setChoice((c) => ({ ...c, gate: at }))
    // a press close to a sign means the sign itself
    const near = placeAt(at, places.filter((p) => aim.do !== 'put' || fits(itemOf(aim.item), p)))
    if (aim.do === 'put') put(aim.item, near && gap(near.at, at) < 9 ? near.at : at)
    if (aim.do === 'move') move(aim.key, at)
    setAim(null)
  }
  const toMap = () => narrow && map.current?.querySelector('.fs-map')?.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' })
  const start = (a: Aim) => (setAim(a), setPlace(null), toMap())
  const select = (key: string | null) => (setOpen(key), setPlace(null), setAim(null))
  useEffect(() => {
    if (open && !narrow) list.current?.querySelector(`[data-stand="${CSS.escape(open)}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, narrow])
  useEffect(() => {
    if (!aim) return
    const stop = (e: KeyboardEvent) => e.key === 'Escape' && setAim(null)
    addEventListener('keydown', stop)
    return () => removeEventListener('keydown', stop)
  }, [aim])
  const copy = () => navigator.clipboard.writeText(address()).then(() => setCopied('yes'), () => setCopied('no'))
  const address = () => `${location.origin}${location.pathname}#city/${city.id}/${school.id}/plan?${wordsOf(choice)}`

  // ---------- the map ----------
  const hot = aim?.do === 'put' ? itemOf(aim.item) : aim?.do === 'move' ? itemOf(stands.find((s) => s.key === aim.key)!.item) : null
  const marks: Shown[] = useMemo(() => places
    .filter((p) => !stands.some((s) => gap(s.at, p.at) < 3) || p.id === place)
    .map((p) => {
      const lit = p.id === place || (!!hot && fits(hot, p))
      return { place: p, sign: p.kind, unsure: p.kind === 'gate' && !p.known, lit, open: p.id === place, small: p.kind !== 'gate' && !lit, faint: !!hot && !lit }
    })
    .sort((a, b) => Number(a.lit) - Number(b.lit) || Number(a.open) - Number(b.open)), [places, place, stands, hot])
  const chosen = places.find((p) => p.id === place)
  const stand = stands.find((s) => s.key === open)
  const focus = useMemo(() => (chosen && plan ? [plan.school.at, chosen.at] : null), [chosen, plan])
  const under = plan && on.has('main') && (
    <g className="cy-main" opacity={0.5}>{plan.base.streets.filter((s) => s.main).map((s, i) => <polyline key={i} points={s.line.map((p) => p.join(',')).join(' ')} fill="none" stroke="#8FA0B8" strokeWidth={s.wide} strokeLinecap="round" strokeLinejoin="round" />)}</g>
  )
  const drag = useRef<{ key: string; moved: boolean; x: number; y: number } | null>(null)
  const [held, setHeld] = useState<{ key: string; at: P2 } | null>(null)
  const pointOf = (e: React.PointerEvent<SVGGElement>): P2 => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.ownerSVGElement!.getScreenCTM()!.inverse())
    return [Math.round(p.x), Math.round(p.y)]
  }
  const pins = (s: number) => (
    <g className="cy-pins" style={aim ? { pointerEvents: 'none' } : undefined}>
      {stands.map((x, i) => ({ ...x, n: i + 1, at: held?.key === x.key ? held.at : x.at })).sort((a, b) => Number(a.key === open) - Number(b.key === open) || a.at[1] - b.at[1]).map((x) => (
        <g key={x.key} className={`cy-pin${x.key === open ? ' is-on' : ''}`} transform={`translate(${x.at[0]} ${x.at[1]}) scale(${s})`} role="button" tabIndex={0} aria-pressed={x.key === open} aria-label={`${x.n}. ${itemOf(x.item).name}`}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), e.stopPropagation(), select(x.key === open ? null : x.key))}
          onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = { key: x.key, moved: false, x: e.clientX, y: e.clientY } }}
          onPointerMove={(e) => {
            const d = drag.current
            if (!d || d.key !== x.key || (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5)) return
            d.moved = true
            setHeld({ key: x.key, at: pointOf(e) })
          }}
          onPointerUp={(e) => {
            const d = drag.current
            drag.current = null
            setHeld(null)
            if (d?.moved) move(x.key, pointOf(e))
            else select(x.key === open ? null : x.key)
          }}
          onPointerCancel={() => (drag.current = null, setHeld(null))}
          onClick={(e) => e.stopPropagation()}
        >
          {narrow ? <circle r={20} fill="transparent" /> : (
            <>
              <path d="M-31,-62 H31 V-13 H7 L0,-3 L-7,-13 H-31 Z" fill="#fdfaeb" stroke="#2F2C2A" strokeWidth={x.key === open ? 2.6 : 1.4} strokeLinejoin="round" />
              <image href={`${import.meta.env.BASE_URL}${x.item > 200 ? itemOf(x.item).img.replace(/\.svg$/, '-iso.svg') : itemOf(x.item).img}`} x={-27} y={-59} width={54} height={43} preserveAspectRatio="xMidYMid meet" />
            </>
          )}
          <circle cx={narrow ? 0 : 31} cy={narrow ? 0 : -62} r={narrow ? 12 : 11} fill={x.key === open ? '#2b2624' : '#FFE84F'} stroke="#2F2C2A" strokeWidth={1.6} />
          <text x={narrow ? 0 : 31} y={narrow ? 0 : -62} fontSize={12} fontWeight={600} textAnchor="middle" dominantBaseline="central" fill={x.key === open ? '#fff' : '#2b2624'}>{x.n}</text>
        </g>
      ))}
    </g>
  )

  const cityCount = whole?.places.filter((p) => p.source === 'city').length ?? 0
  const choices = (item?: number) => {
    // the stations planned for this very place come first
    const at = item === undefined ? chosen : stand && field ? placeAt(stand.at, places) : null
    const rows = CATALOG.filter((c) => c.item !== item)
    return at ? [...rows.filter((c) => fits(c, at)), ...rows.filter((c) => !fits(c, at))].map((c) => ({ c, good: fits(c, at) })) : rows.map((c) => ({ c, good: false }))
  }
  const row = (id: LayerId) => {
    const l = LAYERS.find((x) => x.id === id)!
    const n = whole && ways ? countOf(id, whole, ways) : 0
    return (
      <li key={id}>
        <label className={`cy-layer${n ? '' : ' is-none'}`}>
          <input type="checkbox" checked={wanted.includes(id) && n > 0} disabled={!n} onChange={() => flip(id)} />
          <LayerIcon id={id} />
          <span><b>{l.name}</b><small>{!n ? 'אין כאן במפה' : l.why}</small></span>
          {asked && n > 0 && <em aria-hidden="true">{id === 'ways' ? '' : n}</em>}
        </label>
      </li>
    )
  }
  const [recommended, more] = [LAYERS.filter((l) => best.includes(l.id)), LAYERS.filter((l) => !best.includes(l.id))]
  const live = /^r\d/.test(city.id)
  return (
    <main className="stage sch-page fs-page cy-page cy-school" ref={map}>
      <VariantBar at={bookKey(city.id, school.id)} first={book} words={stateOf(choice, picked)} open={show} blank="" />
      <FindMap lampsOn={asked ? on.has('lamp') : early} onLamps={(v) => (asked ? flip('lamp') : setEarly(v))} plan={plan} name={schoolName(school)} marks={marks} dim={asked} focus={focus} narrow={narrow} arriving={arriving} onHover={() => {}} ring={null}
        onPlace={(id) => (setOpen(null), setPlace(place === id ? null : id))}
        ground={under} walks={on.has('ways') ? ways?.ways : undefined} aim={aim ? 'gate' : null} onAim={aimed} pins={pins}>
        {aim && <p className="cy-aim" role="status">{aim.do === 'gate' ? 'לחצו על המפה במקום של השער' : aim.do === 'put' ? `לחצו איפה להציב: ${itemOf(aim.item).name}` : 'לחצו על המקום החדש'} <button type="button" onClick={() => setAim(null)}>ביטול</button></p>}
        {coming && <p className="cy-aim" role="status">נכנסת השכבה: {coming.name}</p>}
      </FindMap>
      <div className="sch-side fs-side cy-side">
        <Back to={[city.id]}>{`לבתי הספר של ${city.name}`}</Back>
        <h1 className="page-title">{schoolName(school)}</h1>
        <p className="sch-grey">{[school.name && school.street, city.name].filter(Boolean).join(' · ')}</p>
        {ground === 'wait' && <p role="status">{live ? 'מביאים את הרחובות סביב בית הספר מ־OpenStreetMap. זה לוקח עד דקה.' : 'מציירים את הרחובות'}</p>}
        {ground === 'down' && <div role="status" className="fs-error"><p>הרחובות סביב בית הספר לא נטענו.</p><button type="button" className="cy-go" onClick={() => setTries((n) => n + 1)}>לנסות שוב</button></div>}
        {whole && (
          <>
            <section className="cy-step" aria-labelledby="cy-layers">
              <h2 id="cy-layers">{asked ? 'השכבות שעל המפה' : 'אילו שכבות ידע להכניס?'}</h2>
              {!asked && <p>סימנו מראש את השכבות שכדאי להתחיל מהן. אפשר לשנות.</p>}
              {asked ? (
                <div className="ft-chips" role="group" aria-label="שכבות">
                  {LAYERS.filter((l) => ways && countOf(l.id, whole, ways) > 0).map((l) => <button key={l.id} type="button" className="ft-chip cy-chip" aria-pressed={wanted.includes(l.id)} onClick={() => flip(l.id)}><LayerIcon id={l.id} />{l.name}{l.id !== 'ways' && ` ${countOf(l.id, whole, ways!)}`}</button>)}
                </div>
              ) : (
                <>
                  <h3>מומלצות</h3>
                  <ul className="cy-layers">{recommended.map((l) => row(l.id))}</ul>
                  <h3>עוד שכבות</h3>
                  <ul className="cy-layers">{more.map((l) => row(l.id))}</ul>
                </>
              )}
              <div className={asked ? 'ft-row' : 'ft-row cy-ask'}>
                {!asked && <button type="button" className="cy-go" disabled={!wanted.length} onClick={analyse}>לנתח את האזור</button>}
                {picked && picked.join() !== best.join() && <button type="button" className="fs-link" onClick={() => (setPicked(best), asked && (setEntered(99), setChoice((c) => ({ ...c, on: best }))))}>רק המומלצות</button>}
              </div>
              {things && things.gis === gis && <p role="status" className="sch-grey">{cityCount ? `${cityCount} מהמקומות נוספו מה־GIS של העירייה.` : 'ל־GIS של העירייה אין כאן מקומות להוסיף.'}{things.silent > 0 && ` ${things.silent} שכבות לא ענו.`}</p>}
              {gis?.pulled && cityCount > 0 && <p className="sch-grey">{cityCount} מהמקומות הם מה־GIS של העירייה.</p>}
              {gis && !gis.pulled && !things && gis.layers.length > 0 && <p role="status" className="sch-grey">מביאים את הנתונים של העירייה</p>}
            </section>

            {chosen && (
              <section className="cy-step cy-here" aria-labelledby="cy-here">
                <h2 id="cy-here">{chosen.title}</h2>
                <p>{[chosen.body !== chosen.title && chosen.body, chosen.label !== chosen.body && chosen.label !== chosen.title && chosen.label, chosen.metres > 0 && `${chosen.metres} מ׳ מבית הספר`].filter(Boolean).join(' · ')}</p>
                {chosen.kind === 'gate' && !gate && <p className="sch-grey">המיקום המדויק של השער לא ידוע. אפשר לסמן אותו.</p>}
                <h3>להציב כאן תחנה</h3>
                <Stations rows={choices()} onPick={(n) => put(n, chosen.at)} />
              </section>
            )}

            {asked && !coming && (
              <section className="cy-step" aria-labelledby="cy-stands">
                <h2 id="cy-stands" ref={title}>איפה לשים את התחנות?</h2>
                {!stands.length && <p>אפשר לקבל הצעות לפי השכבות, או לבחור תחנה ולהציב אותה בעצמכם. לחיצה על סימן במפה מראה מה מתאים לו.</p>}
                <div className="ft-row">
                  <button type="button" className="cy-go" onClick={() => offer(stands.length ? 1 : 5)}>{stands.length ? 'להציע עוד תחנה' : 'להציע לי מקומות'}</button>
                  <button type="button" className="cy-go is-quiet" aria-expanded={picker} onClick={() => (setPicker(!picker), setPlace(null))}>לבחור תחנה</button>
                </div>
                {picker && <Stations rows={CATALOG.map((c) => ({ c, good: places.some((p) => fits(c, p)) }))} onPick={(n) => (setPicker(false), start({ do: 'put', item: n }))} />}
                {said && <p role="status">{said}</p>}
                {undo && <p className="ft-undo" role="status">{undo.text} <button type="button" className="fs-link" onClick={() => (setChoice((c) => ({ ...c, stands: undo.stands })), setUndo(null))}>להחזיר</button></p>}
                {stands.length > 0 && (
                  <ol className="cy-stands" ref={list}>
                    {stands.map((s, i) => {
                      const it = itemOf(s.item)
                      const near = placeAt(s.at, places, kindOf(it)) ?? placeAt(s.at, places)
                      const where = [near?.title ?? 'מקום שבחרתם', plan && streetBy(s.at, plan)].filter((x, j, all) => x && all.indexOf(x) === j).join(' · ')
                      return (
                        <li key={s.key} data-stand={s.key} className={s.key === open ? 'is-on' : undefined}>
                          <button type="button" className="ft-head" aria-expanded={s.key === open} onClick={() => select(s.key === open ? null : s.key)}>
                            <span className="ft-n">{i + 1}</span>
                            <span className="ft-text"><b>{it.name}</b><span className="sch-grey">{where}</span></span>
                            <Drawing item={s.item} />
                          </button>
                          {s.key === open && field && (
                            <div className="cy-open">
                              <ul className="ft-reasons">{reasonsOf(s.item, s.at, field).map((w) => <li key={w}>{w}</li>)}</ul>
                              <div className="ft-row">
                                <button type="button" className="ft-chip" onClick={() => start({ do: 'move', key: s.key })}>להזיז</button>
                                <button type="button" className="ft-chip" onClick={() => remove(s)}>להוריד</button>
                                {inCatalog(s.item) && <a className="fs-link" href={`#catalog/${s.item}`}>לפרט המלא</a>}
                              </div>
                              <details><summary>להחליף בתחנה אחרת</summary><Stations rows={choices(s.item)} onPick={(n) => swap(s, n)} /></details>
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ol>
                )}
                {stands.length > 0 && (
                  <>
                    <p className="sch-grey">אפשר גם לגרור תחנה על המפה.</p>
                    <div className="ft-row">
                      <button type="button" className="ft-chip" onClick={copy}>{copied === 'yes' ? 'הקישור הועתק' : 'להעתיק קישור לתוכנית'}</button>
                      <button type="button" className="fs-link" onClick={() => (setOpen(null), change(() => [], 'כל התחנות ירדו מהמפה.'))}>להוריד את כולן</button>
                    </div>
                    {copied === 'no' && <p className="sch-grey cy-link" dir="ltr">{address()}</p>}
                  </>
                )}
              </section>
            )}

            {asked && !coming && (
              <div className="ft-row cy-tools">
                <button type="button" className="ft-tool" aria-pressed={aim?.do === 'gate'} onClick={() => (aim?.do === 'gate' ? setAim(null) : start({ do: 'gate' }))}><SignIcon kind="gate" unsure={!gate} />{gate ? 'להזיז את השער' : 'לסמן את השער'}</button>
              </div>
            )}
            {!gis && <Connect city={city} gis={gis} link={link} />}
            <details className="fs-unplaced">
              <summary>על הנתונים</summary>
              <p className="sch-grey">עד 300 מ׳ מבית הספר, בקו אוויר.</p>
              <p className="sch-grey">דרכי ההגעה מחושבות, לא נספרו: הדרך הקצרה ברחוב מכל בניין במפה אל השער. קו עבה: יותר בניינים. לא כל בניין הוא בית מגורים.</p>
              <p className="sch-grey">מה שלא מופיע במפה אולי קיים ברחוב: ב־OpenStreetMap מתנדבים מסמנים, וזה לא מלא. כדאי ללכת ולבדוק.</p>
            </details>
          </>
        )}
        <ToArnon small />
        {plan && <p className="cy-credit sch-grey"><Osm />, {day(plan.sources[0].pulled)}{plan.sources[1] && ` · ${plan.sources[1].name}, ${day(plan.sources[1].pulled)}`}</p>}
      </div>
    </main>
  )
}

/** the project's stations, to choose one from */
function Stations({ rows, onPick }: { rows: { c: (typeof CATALOG)[number]; good: boolean }[]; onPick: (item: number) => void }) {
  const [all, setAll] = useState(false)
  const good = rows.filter((r) => r.good)
  const shown = all || !good.length ? rows : good
  return (
    <div className="cy-pick">
      <ul>{shown.map(({ c }) => <li key={c.item}><button type="button" onClick={() => onPick(c.item)}><Drawing item={c.item} /><span>{c.name}</span></button></li>)}</ul>
      {shown.length < rows.length && <button type="button" className="fs-link" onClick={() => setAll(true)}>כל התחנות ({rows.length})</button>}
    </div>
  )
}
