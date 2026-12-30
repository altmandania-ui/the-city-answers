// "ללכת לבית הספר": the plan as a street to walk in, at the height of a child's eyes. Loaded only when it is asked for.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Answer, P2, Parking, Plan, Street, Trip } from '../find/api'
import { child } from '../find/child.json'
import { Walk, type Eyes, type Kerb, type Said, MORNING } from './engine'
import { bare } from './power'
import { Opening, type Making } from './Opening'
import { Path } from './Path'
import { StationPage } from './StationPage'
import './walk.css'

const EYES: { id: Eyes; name: string }[] = [
  { id: 'along', name: 'מאחור' },
  { id: 'child', name: 'ילד' },
  { id: 'adult', name: 'מבוגר' },
  { id: 'above', name: 'מלמעלה' },
  { id: 'fold', name: 'מתקפל' },
]
const START: Said = { close: null, word: null, cross: false, kerb: null, touched: null, ready: false, s: 0, playing: false, stop: null, ended: false }

const KERB: Record<Kerb, string> = { red: 'מחכים לירוק', green: 'ירוק, חוצים', look: 'מסתכלים לשני הצדדים', bare: 'אין כאן מעבר חצייה במפה' }
/** the little man of the light, or two eyes where there is none */
function KerbSign({ is, onCross }: { is: Kerb; onCross?: () => void }) {
  const Box = onCross ? 'button' : 'div'
  return (
    <Box className={`wk-kerb is-${is}`} {...(onCross ? { type: 'button' as const, onClick: onCross } : { role: 'status' })}>
      <svg width="34" height="44" viewBox="0 0 34 44" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        {is === 'red' ? <><circle cx="17" cy="7" r="4.6" fill="currentColor" stroke="none" /><path d="M17,16 V25" strokeWidth="8.5" /><path d="M14.6,27 V40 M19.4,27 V40" strokeWidth="4.4" /></>
          : is === 'green' ? <><circle cx="18" cy="7" r="4.6" fill="currentColor" stroke="none" /><path d="M17,16 V25" strokeWidth="7.5" /><path d="M16,27 L11,33 L7,40 M18,27 L23,32 L25,40" strokeWidth="4.2" /><path d="M14,15 L8,20 L6,25 M20,15 L26,20 L30,19" strokeWidth="3.2" /></>
            : is === 'look' ? <><path d="M2,14 L8,8 M2,14 L8,20 M2,14 H14 M32,30 L26,24 M32,30 L26,36 M32,30 H20" strokeWidth="3.4" /></>
              : <><path d="M4,12 H30 M4,22 H30 M4,32 H30" strokeWidth="4.5" strokeDasharray="5 5" /></>}
      </svg>
      {onCross ? 'ירוק! לחצות' : KERB[is]}
    </Box>
  )
}

/** what the city's data and the aerial photo have here; whatever is not on this list is drawn */
const count = (s: Street, p: Parking | null): [number, string][] => {
  const of = (...k: string[]) => s.things.filter((t) => k.includes(t.kind)).length
  const all: [number, string][] = [
    [s.crowns.length || s.trees.length, 'צמרות עצים'],
    [s.crossings.length, 'מעברי חצייה'],
    [of('lamp', 'wall-lamp'), 'פנסי רחוב'],
    [s.shops.length, 'עסקים'],
    [of('stop'), 'תחנות אוטובוס'],
    [of('bikes'), 'תחנות אופניים'],
    [of('hydrant'), 'ברזי כיבוי'],
    [p?.cars.length ?? 0, 'מכוניות חונות'],
  ]
  return all.filter(([n]) => n > 1)
}

const trace = (rings: P2[][]) => rings.map((r) => `M${r.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L')}Z`).join('')
/** where she is: the whole way from above, with the school at its end */
function Atlas({ of, s, stop }: { of: Walk['atlas']; s: number; stop: string | null }) {
  const all = [...of.path, ...(of.school ?? [])]
  const [x0, x1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0]))]
  const [z0, z1] = [Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))]
  const side = Math.max(x1 - x0, z1 - z0) * 1.16 + 12
  const u = side / 100
  const i = Math.min(of.path.length - 2, Math.floor(s))
  const [a, b] = [of.path[i], of.path[i + 1]]
  const roads = useMemo(() => of.road.map(trace).join(''), [of])
  const houses = useMemo(() => trace(of.houses), [of])
  return (
    <svg className="wk-atlas" viewBox={`${(x0 + x1 - side) / 2} ${(z0 + z1 - side) / 2} ${side} ${side}`} aria-hidden="true">
      <path d={roads} fill="#E2DED4" fillRule="evenodd" />
      <path d={houses} fill="#F0EADB" />
      {of.school && <path d={trace([of.school])} fill="#FBE58B" stroke="#2F2C2A" strokeWidth={u * 0.9} />}
      <path d={trace(of.ours)} fill="#fff" stroke="#2F2C2A" strokeWidth={u * 0.6} />
      <path d={`M${of.path.map((p) => p.join(',')).join('L')}`} fill="none" stroke="#C96A35" strokeWidth={u * 2} strokeLinejoin="round" strokeLinecap="round" />
      {of.over.map((o, i) => <line key={i} x1={o.from[0]} y1={o.from[1]} x2={o.to[0]} y2={o.to[1]} stroke="#fff" strokeWidth={u * 3.4} strokeDasharray={`${u * 0.9} ${u * 0.7}`} />)}
      {of.stops.map((k) => <circle key={k.key} cx={k.at[0]} cy={k.at[1]} r={u * 2.6} fill={k.key === stop ? '#2b2624' : '#ffe84f'} stroke="#2F2C2A" strokeWidth={u * 0.8} />)}
      <g transform={`translate(${a[0]} ${a[1]}) rotate(${(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI}) scale(${u})`}><path d="M6,0 L-4,-4.6 L-1.8,0 L-4,4.6 Z" fill="#2F2C2A" stroke="#fff" strokeWidth={1.2} strokeLinejoin="round" /></g>
    </svg>
  )
}

/** the day as an arc, from right to left like the way itself: the sun is pulled along it, and after it the moon */
const [DAWN, DARK] = [6, 21]
function Day({ hour, onHour }: { hour: number; onHour: (h: number) => void }) {
  const k = (hour - DAWN) / (DARK - DAWN)
  const at = (t: number) => [160 - t * 132, 56 - Math.sin(Math.min(1, t / 0.88) * Math.PI) * 38]
  const night = hour >= 19.2
  const [x, y] = night ? [at(k)[0], 34 - (hour - 19.2) * 5] : at(k)
  const says = `${Math.floor(hour)}:${String(Math.round((hour % 1) * 60) % 60).padStart(2, '0')}`
  return (
    <label className="wk-day">
      <svg viewBox="0 0 188 78" aria-hidden="true">
        <path d={`M${Array.from({ length: 41 }, (_, i) => at((i / 40) * 0.88).map((v) => v.toFixed(1)).join(',')).join('L')}`} fill="none" stroke="#D9BBA6" strokeWidth="2.5" strokeDasharray="1 6" strokeLinecap="round" />
        <path d="M14,56 H174" stroke="#2F2C2A" strokeWidth="1.5" strokeLinecap="round" />
        {night ? <path d={`M${x + 4},${y - 10} a10,10 0 1 0 6,15 a8.5,8.5 0 0 1 -6,-15 Z`} fill="#C7D3F2" stroke="#2F2C2A" strokeWidth="1.5" strokeLinejoin="round" /> : <circle cx={x} cy={y} r="10" fill="#FFC94A" stroke="#2F2C2A" strokeWidth="1.5" />}
        <text x="94" y="72" fontSize="14" textAnchor="middle" fill="#2F2C2A" fontWeight="600">{says}</text>
      </svg>
      <input type="range" min={DAWN} max={DARK} step={0.1} value={hour} aria-label="השעה ביום" aria-valuetext={says} onChange={(e) => onHour(+e.target.value)} onKeyDown={(e) => e.key.startsWith('Arrow') && e.stopPropagation()} />
    </label>
  )
}

type Props = {
  plan: Plan
  answer: Answer
  trip: Trip
  parking: Parking | null
  street: Street
  /** the installation to stand at from the start; without one, the walk opens from above */
  start: string | null
  onClose: () => void
  drawing: (item: { item: number; img: string }) => React.ReactNode
}
/** the schools that were drawn after something that was seen, and what is still a guess in them */
const SEEN: Record<string, string> = {
  30015: 'שלטי החניה, מספר הפחים לכל בית, סוג העמודים והכתובות על אתרי הבנייה הם נתוני עירייה ו־OpenStreetMap. צבע אבני השפה הוא לפי כללי החניה, לא לפי תצלום. בית הספר והחצר לפי תצלומים מ־2022 ותצלומי אוויר. הקירות הצפוני והמערבי משוערים. ציור הקיר, המשחקים על הרצפה והפעמון הם תוספת שלנו.',
  30031: 'בית הספר לפי תוכנית של האדריכלים. החצר, השער והאגף השלישי משוערים.',
  30262: 'השלט, הגדר ועמדת השומר לפי תצלום. שאר בית הספר מצויר.',
}
/** whether it is the browser that has no 3D, or a fault of ours */
const noGl = () => !document.createElement('canvas').getContext('webgl2')

export default function WalkView({ plan, answer, trip, parking, street, start, onClose, drawing }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const walk = useRef<Walk | null>(null)
  const [said, setSaid] = useState(START)
  const [road, setRoad] = useState<{ picks: Walk['picks']; stops: Walk['stops']; length: number; atlas: Walk['atlas'] | null; home: Walk['home'] }>({ picks: [], stops: [], length: 1, atlas: null, home: null })
  const [eyes, setEyes] = useState<Eyes>('along')
  const [hour, setHour] = useState(MORNING)
  const [today, setToday] = useState(false)
  const [sound, setSound] = useState(false)
  const [quick, setQuick] = useState(false)
  const [about, setAbout] = useState(false)
  const [failed, setFailed] = useState(false)
  const [built, setBuilt] = useState(false)
  /** a browser without a graphics card is asked first: it would stand still for a long while */
  const [heavy, setHeavy] = useState(bare)
  const [fine, setFine] = useState(false)
  /** the drawing before the walk: how far the street is, whether it stands, and whether the drawing is gone */
  const making = useRef<Making>({ k: 0, path: null, stands: [] })
  const [stands, setStands] = useState(false)
  const [opened, setOpened] = useState(false)
  /** while the street is made: how far it is, and the installation that is asked about */
  const bar = useRef<HTMLDivElement>(null)
  const [asked, setAsked] = useState<string | null>(null)
  const [seen] = useState(() => { let end = () => {}; const over = new Promise<void>((f) => (end = f)); return { end, over } })
  const [narrow] = useState(() => matchMedia('(max-width: 760px)').matches)
  // one walk is one world: a new answer that comes while walking waits for the next one
  const first = useRef({ plan, answer, trip, parking, street, start })

  useEffect(() => {
    const d = dialog.current!
    if (!d.open) d.showModal()
    if (heavy) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const f = first.current
    let w: Walk | null = null
    const fail = (e: unknown) => (console.error(e), setFailed(true))
    const make = async () => {
      try {
        const own = (w = new Walk(host.current!, f.plan, setSaid, calm))
        const tell = () => setRoad({ picks: own.picks, stops: own.stops, length: own.length, atlas: own.atlas, home: own.home })
        // her door and the installations are known long before the street stands: the first page is there to read meanwhile
        making.current.tell = tell
        if (!(await w.raise(f.answer, f.trip, f.parking, f.street, making.current, () => (setStands(true), seen.over)))) return
      } catch (e) {
        return fail(e)
      }
      walk.current = w
      making.current.tell?.()
      if (f.start) w.go(f.start)
      if (import.meta.env.DEV) (window as unknown as { __walk: Walk }).__walk = w
      setBuilt(true)
    }
    // a moment later, so that a page that is opened and closed at once builds nothing
    const soon = setTimeout(() => void make())
    return () => {
      clearTimeout(soon)
      w?.dispose()
      walk.current = null
    }
  }, [heavy, seen])

  const see = useCallback((e: Eyes) => (setEyes(e), walk.current?.see(e)), [])
  const ago = useCallback((on: boolean) => (setToday(on), walk.current?.today(on)), [])
  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation()
    const w = walk.current
    if (!w) return
    const button = (e.target as HTMLElement).closest('button, a')
    if (e.key === 'Escape' && said.close) return e.preventDefault(), w.leave()
    if (e.key === ' ' && !button) e.preventDefault()
  }
  // the keys work wherever the focus is: she walks while an arrow is held, and stops when it is let go
  useEffect(() => {
    if (!built) return
    const down = new Set<string>()
    const tell = () => {
      const both = (a: string, b: string) => (+down.has(a) - +down.has(b)) as -1 | 0 | 1
      walk.current?.stroll(both('ArrowUp', 'ArrowDown'))
      walk.current?.sway(both('ArrowLeft', 'ArrowRight'))
    }
    const press = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || t.closest?.('input')) return
      if (e.key === ' ' && !t.closest?.('button, a, [role=button]')) return e.preventDefault(), void (e.repeat || walk.current?.play())
      if (!e.key.startsWith('Arrow')) return
      e.preventDefault()
      if (!e.repeat) down.add(e.key), tell()
    }
    const lift = (e: KeyboardEvent) => void (down.delete(e.key) && tell())
    const none = () => (down.clear(), tell())
    addEventListener('keydown', press, true)
    addEventListener('keyup', lift, true)
    addEventListener('blur', none)
    return () => (removeEventListener('keydown', press, true), removeEventListener('keyup', lift, true), removeEventListener('blur', none))
  }, [built])
  const held = useRef<{ x: number; y: number; id: number; far: number; grip: boolean } | null>(null)
  const pick = answer === first.current.answer || said.stop ? road.picks.find((p) => p.key === said.stop) : undefined
  const at = pick && road.stops.find((s) => s.key === pick.key)
  const wide = narrow ? 400 : 1120
  const names = useMemo(() => new Map(road.picks.map((p) => [p.key, p.name])), [road])
  const over = useMemo(() => road.atlas?.over.map((o) => o.s) ?? [], [road])
  const night = hour >= 19.2
  // from this door, at the pace the map reckons with
  const minutes = Math.max(1, Math.round((road.length * trip.minutes) / Math.max(1, trip.metres)))
  /** nobody has set out yet: she stands at the door */
  const waiting = !opened && !failed && !heavy && !start && !!road.home
  const atHome = opened && said.ready && !!road.home && said.s < 1 && !said.playing && !said.ended && !said.stop && eyes === 'along'
  const next = said.playing && !today && !said.kerb && !said.stop && said.s > 9 ? road.stops.find((k) => k.s > said.s + 5) : undefined

  const told = waiting && asked ? road.picks.find((p) => p.key === asked) : undefined
  // behind the drawing the page is not there yet
  const ready = said.ready && opened
  return (
    <dialog ref={dialog} className={`wk${ready ? ' is-ready' : ''}`} aria-label={`הליכה לבית הספר ${plan.school.name}`} onCancel={(e) => (e.preventDefault(), said.close ? walk.current?.leave() : onClose())} onKeyDown={onKey}>
      <header className="wk-top">
        <h1 className="title">{plan.school.name}</h1>
        {ready && (
          <div className="board-toggle" role="group" aria-label="הרחוב">
            <button type="button" aria-pressed={today} onClick={() => ago(true)}>היום</button>
            <button type="button" aria-pressed={!today} onClick={() => ago(false)}>העיר עונה</button>
          </div>
        )}
        {ready && (
          <div className="wk-eyes" role="group" aria-label="מאיפה מסתכלים">
            {EYES.map((e) => <button key={e.id} type="button" aria-pressed={eyes === e.id} onClick={() => see(e.id)}>{e.name}</button>)}
          </div>
        )}
        <span className="wk-ends">
          {ready && <button type="button" className="wk-link" aria-pressed={fine} aria-label="לבנות את כל השכונה בפירוט מלא" onClick={() => (setFine(!fine), walk.current?.fine(!fine))}>פירוט מלא</button>}
          {ready && <button type="button" className="wk-link" aria-expanded={about} aria-label="מה אמיתי כאן" onClick={() => setAbout(!about)}>{narrow ? 'מה אמיתי' : 'מה אמיתי כאן'}</button>}
          <button type="button" className="wk-link" onClick={onClose}>{narrow ? 'למפה' : 'חזרה למפה'}</button>
        </span>
      </header>
      <div className="wk-stage">
      <div
        className="wk-world"
        ref={host}
        onPointerDown={(e) => {
          if (!ready) return walk.current?.skip()
          if (held.current) return
          held.current = { x: e.clientX, y: e.clientY, id: e.pointerId, far: 0, grip: !!walk.current?.grab(e.clientX, e.clientY) }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const h = held.current
          if (!h && e.pointerType === 'mouse') e.currentTarget.classList.toggle('is-over', !!walk.current?.over3d(e.clientX, e.clientY))
          if (!h || h.id !== e.pointerId) return
          if (h.grip) walk.current?.drag(e.clientX, e.clientY)
          else walk.current?.turn((e.clientX - h.x) * 0.0042, (e.clientY - h.y) * 0.003)
          held.current = { ...h, x: e.clientX, y: e.clientY, far: h.far + Math.hypot(e.clientX - h.x, e.clientY - h.y) }
        }}
        onPointerUp={(e) => {
          const h = held.current
          if (!h || h.id !== e.pointerId) return
          if (h.grip) walk.current?.drop(e.clientX, e.clientY)
          if (h.far < 8 && walk.current?.tap(e.clientX, e.clientY) && !walk.current.hushed) setSound(true)
          held.current = null
        }}
        onPointerCancel={(e) => {
          if (held.current?.grip) walk.current?.drop(e.clientX, e.clientY)
          held.current = null
        }}
        onWheel={(e) => walk.current?.step(Math.max(-60, Math.min(60, e.deltaY)) * 0.06)}
      />
      {heavy && (
        <div className="wk-heavy" role="alert">
          <p>הדפדפן הזה עובד עכשיו בלי כרטיס המסך, והרחוב ייתקע. בהגדרות הדפדפן, תחת ״מערכת״, מפעילים האצת חומרה ופותחים את הדפדפן מחדש.</p>
          <button type="button" className="wk-link" onClick={() => setHeavy(false)}>לפתוח בכל זאת</button>
        </div>
      )}
      {failed && <p className="wk-fail" role="alert">{noGl() ? 'הדפדפן הזה לא מצליח להציג תלת־ממד.' : 'משהו השתבש בבניית הרחוב. סגרו ופתחו שוב.'}</p>}

      {about && ready && (
        <div className="wk-true" role="note">
          <h2>אמיתי</h2>
          <ul>
            {count(street, parking).map(([n, of]) => <li key={of}><b>{n.toLocaleString('he')}</b> {of}</li>)}
          </ul>
          <p>השמש עומדת במקום שבו היא עומדת בתל אביב ב־1 בספטמבר.</p>
          <h2>מצויר</h2>
          <p>מי שנוסע, הולך, מחכה לאוטובוס ועף, {parking?.cars.length ? 'מי שחונה ברווחים שבין המכוניות שבתצלום, ' : 'המכוניות והקטנועים שחונים, '}מספרי הרישוי, השליחים ומה שכתוב על הארגזים שלהם, הקריאות והצפירות, הסככה והכרזה בתחנות, כבלי החשמל, זמני הרמזורים, הצבעים, החלונות המוארים, החלונות, סוגי הבתים, המרפסות, הריצוף, הגדרות, הגינות, הבניינים שנבנים, העובדים, השלטים והציוד באתרי הבנייה, ובשלט האתר השמות נשארו ריקים, חוץ מאיה אליסר, מיוצרות הפרויקט הזה, שכתובה בו כאדריכלית (כמה קומות כבר עומדות הוא לפי השלב שכתוב בעירייה, כשהוא ידוע), פחי האשפה, רוב הספסלים, החתולים, הספרים שבספריית הגדר (השירים בהם הם של ח״נ ביאליק), החיצים והכתוב על הכביש. הקולות הוקלטו ברחובות אמיתיים, רובם בתל אביב ובסביבה, אבל לא ברחוב הזה. מיקום תמרורי המעבר, הילדים והכיוון הוא לפי הכלל, לא לפי נתון.</p>
          <p className="wk-credit">דמויות: <bdi>Microsoft Rocketbox</bdi>. חתולים: <bdi>guillaume bolis, CC BY 4.0</bdi>. קולות: <bdi>meir.daniel, TOC1, khenshom, nicotep, stifa10; klankbeeld, GiovanniProvenzale, enginesoundman (CC BY 4.0)</bdi> ואחרים</p>
          {walk.current?.proposed && <p>הרמזור של משבצת ההמתנה הוא הצעה. היום אין רמזור במעבר הזה.</p>}
          <p>{SEEN[plan.school.id] ?? 'מידות בית הספר מהעירייה. החזיתות והחצר מצוירות.'}</p>
          {!street.ground.school?.sure && <p>מקום השער משוער.</p>}
        </div>
      )}

      {ready && !said.ended && !(about && narrow) && !(atHome && narrow) && (
        <div className="wk-side">
          {road.atlas && eyes !== 'above' && eyes !== 'fold' && <Atlas of={road.atlas} s={said.s} stop={said.stop} />}
          <Day hour={hour} onHour={(h) => (setHour(h), walk.current?.at(h))} />
        </div>
      )}

      {!opened && !failed && <Opening plan={first.current.plan} street={first.current.street} trip={first.current.trip} making={making} done={stands} leaving={built} onArrived={seen.end} onGone={() => setOpened(true)} page={!first.current.start} bar={bar} asked={asked} />}
      {!built && !failed && !waiting && (
        <div className="wk-title">
          <h2><span>{plan.school.name}</span></h2>
          {!heavy && <p role="status">בונים את הרחוב</p>}
        </div>
      )}

      {(atHome || waiting) && !about && road.home && (
        <section className={`wk-page wk-out${waiting ? ' is-waiting' : ''}`} aria-label="לפני שיוצאים">
          <h2><span className="wk-mark">{[road.home.street, road.home.n].filter(Boolean).join(' ')}</span></h2>
          {told ? <p role="status"><b>{told.name}.</b> {told.why[0]}</p> : <p>מהבית הזה הולכים לבית הספר, {minutes === 1 ? 'דקה' : `${minutes} דק׳`} ברגל. {road.stops.length === 1 ? 'בדרך מתקן אחד' : `בדרך ${road.stops.length} מתקנים`} שהעיר יכולה לשים כאן בשביל הילד:</p>}
          <ol className="wk-row">
            {road.stops.map((k) => {
              const p = road.picks.find((x) => x.key === k.key)!
              return <li key={k.key}><button type="button" aria-pressed={waiting ? asked === k.key : undefined} onClick={() => (waiting ? setAsked(asked === k.key ? null : k.key) : walk.current?.go(k.key))}><span className="wk-pic">{drawing(p)}<b>{k.n}</b></span>{p.name}</button></li>
            })}
          </ol>
          <ul className="wk-how" aria-label="איך מסתובבים">
            {!narrow && <li><svg viewBox="0 0 34 26" aria-hidden="true"><path d="M17,23 V4 M9,11 L17,4 L25,11" /></svg>מחזיקים חץ למעלה והולכים</li>}
            <li><svg viewBox="0 0 34 26" aria-hidden="true"><path d="M4,13 H30 M9,8 L4,13 L9,18 M25,8 L30,13 L25,18" /></svg>גוררים כדי להסתכל סביב</li>
            <li><svg viewBox="0 0 34 26" aria-hidden="true"><path d="M14,15 V5.5 a2,2 0 0 1 4,0 V12 l5,1.2 a2.6,2.6 0 0 1 1.9,3 L24,21 a4,4 0 0 1 -3.9,3 H17 a4,4 0 0 1 -3.2,-1.6 L9,16.5 a1.8,1.8 0 0 1 2.7,-2.3 Z" /></svg>נוגעים במתקן והוא עונה</li>
          </ul>
          {waiting ? (
            <div className="wk-making" ref={bar} role="status">
              <span className="wk-tiles" aria-hidden="true"><svg viewBox="1100 742 44 138" dangerouslySetInnerHTML={{ __html: child.svg }} /></span>
              בונים את הרחוב
            </div>
          ) : (
            <button type="button" className="wk-set" onClick={() => walk.current?.play(true)}>
              <svg viewBox="1100 742 44 138" aria-hidden="true" dangerouslySetInnerHTML={{ __html: child.svg }} />
              לצאת מהבית
            </button>
          )}
        </section>
      )}

      {pick && !atHome && ready && !said.ended && !today && eyes !== 'fold' && !about && (
        <StationPage key={pick.key} n={at?.n ?? null} spot={() => walk.current?.spot(pick.key) ?? null} item={pick.item} name={pick.name} why={pick.why.find((w) => w.includes('חונות')) ?? pick.why[0]} picture={drawing(pick)} close={said.close === pick.key} word={said.word} touched={said.touched === pick.key} onNear={() => (walk.current?.approach(pick.key, true), walk.current?.hushed || setSound(true))} onAway={() => walk.current?.leave()} />
      )}

      </div>

      {ready && (
        <div className={`wk-foot${said.close ? ' is-aside' : ''}`}>
          <div className="wk-say">
            {said.kerb && !said.ended && eyes !== 'fold' && <KerbSign is={said.kerb} onCross={said.cross ? () => walk.current?.cross() : undefined} />}
            {next && eyes !== 'fold' && !about && <p className="wk-next"><b>{next.n}</b>{names.get(next.key)}<span>עוד {Math.max(5, Math.round((next.s - said.s) / 5) * 5)} מ׳</span></p>}
            {said.ended ? (
              <div className="wk-card is-end">
                <h2><span className="wk-mark">הגענו</span></h2>
                <p>{minutes === 1 ? 'דקה' : `${minutes} דק׳`} הליכה, {road.stops.length === 1 ? 'מתקן אחד' : `${road.stops.length} מתקנים`} בדרך</p>
                {!!road.atlas?.over.length && <p>{road.atlas.over.length === 1 ? 'מעבר חצייה אחד' : `${road.atlas.over.length} מעברי חצייה`}{road.atlas.over.some((o) => o.lit) && `, ${road.atlas.over.filter((o) => o.lit).length} עם רמזור`}</p>}
                <button type="button" className="wk-word" onClick={() => (see('along'), walk.current?.play(true))}>ללכת שוב</button>
              </div>
            ) : null}
          </div>
          <div className="wk-bar">
            <button type="button" className="wk-play" aria-label={said.playing ? 'לעצור' : 'ללכת'} onClick={() => walk.current?.play()}>
              <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">{said.playing ? <path d="M7.5,5 V19 M16.5,5 V19" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /> : <path d="M17,5 L6,12 L17,19 Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />}</svg>
            </button>
            {road.length > 1 && <Path wide={wide} length={road.length} s={said.s} stops={road.stops} names={names} over={over} now={said.stop} today={today} night={night} onStop={(k) => walk.current?.go(k)} />}
 <button type="button" className="wk-quick" aria-pressed={quick} aria-label="מהר פי שלושה" onClick={() => (setQuick(!quick), walk.current?.fast(!quick))}>×3</button>
            <button type="button" className="wk-sound" aria-pressed={sound} aria-label="צליל" onClick={() => (setSound(!sound), walk.current?.sound(!sound))}>
              <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5,8.5 H7 L11.5,4.5 V17.5 L7,13.5 H3.5 Z" />{sound ? <path d="M14.5,8 Q16.5,11 14.5,14 M17,5.5 Q20.5,11 17,16.5" /> : <path d="M15,8.5 L20,13.5 M20,8.5 L15,13.5" />}</svg>
            </button>
          </div>
        </div>
      )}
    </dialog>
  )
}
