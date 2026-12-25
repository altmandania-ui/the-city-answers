// "ללכת לבית הספר": the plan as a street to walk in, at the height of a child's eyes. Loaded only when it is asked for.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Answer, P2, Parking, Plan, Street, Trip } from '../find/api'
import { HomeSign } from '../find/FindMap'
import { Walk, type Eyes, type Kerb, type Said } from './engine'
import './walk.css'

const EYES: { id: Eyes; name: string }[] = [
  { id: 'along', name: 'מאחור' },
  { id: 'child', name: 'ילד' },
  { id: 'adult', name: 'מבוגר' },
  { id: 'above', name: 'מלמעלה' },
]
const START: Said = { kerb: null, touched: null, ready: false, s: 0, playing: false, stop: null, ended: false }

const KERB: Record<Kerb, string> = { red: 'מחכים לירוק', green: 'ירוק, חוצים', look: 'מסתכלים לשני הצדדים', bare: 'אין כאן מעבר חצייה במפה' }
/** the little man of the light, or two eyes where there is none */
function KerbSign({ is }: { is: Kerb }) {
  return (
    <div className={`wk-kerb is-${is}`} role="status">
      <svg width="34" height="44" viewBox="0 0 34 44" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
        {is === 'red' ? <><circle cx="17" cy="7" r="4.6" fill="currentColor" stroke="none" /><path d="M17,16 V25" strokeWidth="8.5" /><path d="M14.6,27 V40 M19.4,27 V40" strokeWidth="4.4" /></>
          : is === 'green' ? <><circle cx="18" cy="7" r="4.6" fill="currentColor" stroke="none" /><path d="M17,16 V25" strokeWidth="7.5" /><path d="M16,27 L11,33 L7,40 M18,27 L23,32 L25,40" strokeWidth="4.2" /><path d="M14,15 L8,20 L6,25 M20,15 L26,20 L30,19" strokeWidth="3.2" /></>
            : is === 'look' ? <><path d="M2,14 L8,8 M2,14 L8,20 M2,14 H14 M32,30 L26,24 M32,30 L26,36 M32,30 H20" strokeWidth="3.4" /></>
              : <><path d="M4,12 H30 M4,22 H30 M4,32 H30" strokeWidth="4.5" strokeDasharray="5 5" /></>}
      </svg>
      {KERB[is]}
    </div>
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
  inCatalog: (n: number) => boolean
  toSheet: (n: number) => void
}
export default function WalkView({ plan, answer, trip, parking, street, start, onClose, drawing, inCatalog, toSheet }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const walk = useRef<Walk | null>(null)
  const [said, setSaid] = useState(START)
  const [road, setRoad] = useState<{ stops: Walk['stops']; length: number; atlas: Walk['atlas'] | null }>({ stops: [], length: 1, atlas: null })
  const [eyes, setEyes] = useState<Eyes>('along')
  const [today, setToday] = useState(false)
  const [sound, setSound] = useState(false)
  const [quick, setQuick] = useState(false)
  const [about, setAbout] = useState(false)
  const [failed, setFailed] = useState(false)
  const [narrow] = useState(() => matchMedia('(max-width: 760px)').matches)
  // one walk is one world: a new answer that comes while walking waits for the next one
  const first = useRef({ plan, answer, trip, parking, street, start })

  useEffect(() => {
    const d = dialog.current!
    if (!d.open) d.showModal()
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const f = first.current
    let w: Walk
    try {
      w = new Walk(host.current!, f.plan, f.answer, f.trip, f.parking, f.street, setSaid, calm)
    } catch (e) {
      console.error(e)
      return setFailed(true)
    }
    walk.current = w
    if (f.start) w.go(f.start)
    if (import.meta.env.DEV) (window as unknown as { __walk: Walk }).__walk = w
    setRoad({ stops: w.stops, length: w.length, atlas: w.atlas })
    return () => {
      w.dispose()
      walk.current = null
    }
  }, [])

  const see = useCallback((e: Eyes) => (setEyes(e), walk.current?.see(e)), [])
  const ago = useCallback((on: boolean) => (setToday(on), walk.current?.today(on)), [])
  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation()
    const w = walk.current
    if (!w) return
    const button = (e.target as HTMLElement).closest('button, a')
    if (e.key === 'ArrowUp') w.step(4)
    else if (e.key === 'ArrowDown') w.step(-4)
    else if (e.key === 'ArrowLeft') w.turn(0.18, 0)
    else if (e.key === 'ArrowRight') w.turn(-0.18, 0)
    else if (e.key === ' ' && !button) w.play()
    else return
    e.preventDefault()
  }
  const held = useRef<{ x: number; y: number; id: number; far: number } | null>(null)
  const pick = answer === first.current.answer || said.stop ? first.current.answer.picks.find((p) => p.key === said.stop) : undefined
  const at = pick && road.stops.find((s) => s.key === pick.key)
  const wide = narrow ? 240 : 400
  const [L, R] = [16, wide - 16]
  /** the numbers keep clear of the home and of each other */
  const spots = new Map<string, number>()
  for (const [i, s] of road.stops.entries()) spots.set(s.key, Math.min(R - 27 * (i + 1), R - (s.s / road.length) * (R - L)))
  for (const [i, s] of [...road.stops].reverse().entries()) spots.set(s.key, Math.max(L + 27 * i, spots.get(s.key)!, i ? spots.get([...road.stops].reverse()[i - 1].key)! + 27 : 0))
  const x = (s: number) => R - (Math.min(s, road.length) / road.length) * (R - L)

  return (
    <dialog ref={dialog} className={`wk${said.ready ? ' is-ready' : ''}`} aria-label={`הליכה לבית הספר ${plan.school.name}`} onCancel={(e) => (e.preventDefault(), onClose())} onKeyDown={onKey}>
      <div
        className="wk-world"
        ref={host}
        onPointerDown={(e) => {
          if (!said.ready) return walk.current?.skip()
          held.current = { x: e.clientX, y: e.clientY, id: e.pointerId, far: 0 }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const h = held.current
          if (!h && e.pointerType === 'mouse') e.currentTarget.classList.toggle('is-over', !!walk.current?.over3d(e.clientX, e.clientY))
          if (!h || h.id !== e.pointerId) return
          walk.current?.turn((e.clientX - h.x) * 0.0042, (e.clientY - h.y) * 0.003)
          held.current = { ...h, x: e.clientX, y: e.clientY, far: h.far + Math.hypot(e.clientX - h.x, e.clientY - h.y) }
        }}
        onPointerUp={(e) => {
          if (held.current && held.current.far < 8 && walk.current?.tap(e.clientX, e.clientY) && !walk.current.hushed) setSound(true)
          held.current = null
        }}
        onPointerCancel={() => (held.current = null)}
        onWheel={(e) => walk.current?.step(Math.max(-60, Math.min(60, e.deltaY)) * 0.06)}
      />
      {failed && <p className="wk-fail" role="alert">הדפדפן הזה לא מצליח להציג תלת־ממד.</p>}

      <div className="wk-top">
        <button type="button" className="wk-close" onClick={onClose}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3,3 L13,13 M13,3 L3,13" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
          למפה
        </button>
        {said.ready && (
          <button type="button" className="wk-about" aria-expanded={about} aria-label="מה אמיתי ברחוב הזה" onClick={() => setAbout(!about)}>?</button>
        )}
        {said.ready && (
          <>
            <div className="wk-seg" role="group" aria-label="מאיפה מסתכלים">
              {EYES.map((e) => <button key={e.id} type="button" aria-pressed={eyes === e.id} onClick={() => see(e.id)}>{e.name}</button>)}
            </div>
            <div className="wk-seg" role="group" aria-label="הרחוב">
              <button type="button" aria-pressed={today} onClick={() => ago(true)}>היום</button>
              <button type="button" aria-pressed={!today} onClick={() => ago(false)}>עם המתקנים</button>
            </div>
          </>
        )}
      </div>

      {about && said.ready && (
        <div className="wk-true" role="note">
          <h2>אמיתי</h2>
          <ul>
            {count(street, parking).map(([n, of]) => <li key={of}><b>{n.toLocaleString('he')}</b> {of}</li>)}
          </ul>
          <h2>מצויר</h2>
          <p>מי שנוסע, הולך ועף, זמני הרמזורים, הצבעים, החלונות, המרפסות, הגדרות והגינות.</p>
          <p className="wk-credit">דמויות: <bdi>Microsoft Rocketbox</bdi></p>
          {walk.current?.proposed && <p>הרמזור של משבצת ההמתנה הוא הצעה. היום אין רמזור במעבר הזה.</p>}
          {!street.ground.school?.sure && <p>מקום השער משוער.</p>}
        </div>
      )}

      {said.ready && road.atlas && eyes !== 'above' && !said.ended && <Atlas of={road.atlas} s={said.s} stop={said.stop} />}

      {!said.ready && !failed && (
        <div className="wk-title">
          <h2>{plan.school.name}</h2>
          <button type="button" onClick={() => walk.current?.skip()}>לדלג</button>
        </div>
      )}

      {said.ready && (
        <div className="wk-foot">
          <div className="wk-say" aria-live="polite">
            {said.kerb && !said.ended && <KerbSign is={said.kerb} />}
            {said.ended ? (
              <div className="wk-card is-end">
                <h2>הגענו</h2>
                <p>{trip.minutes === 1 ? 'דקה' : `${trip.minutes} דק׳`} הליכה, {road.stops.length === 1 ? 'מתקן אחד' : `${road.stops.length} מתקנים`} בדרך</p>
                {!!road.atlas?.over.length && <p>{road.atlas.over.length === 1 ? 'מעבר חצייה אחד' : `${road.atlas.over.length} מעברי חצייה`}{road.atlas.over.some((o) => o.lit) && `, ${road.atlas.over.filter((o) => o.lit).length} עם רמזור`}</p>}
                <button type="button" className="wk-word" onClick={() => (see('along'), walk.current?.play(true))}>ללכת שוב</button>
              </div>
            ) : pick && !today ? (
              <div className="wk-card" key={pick.key}>
                {drawing(pick)}
                <div>
                  <h2>{pick.name}</h2>
                  <p>{pick.why.find((w) => w.includes('חונות')) ?? pick.why[0]}</p>
                  {said.touched !== pick.key && <p className="wk-touch">אפשר לגעת בו</p>}
                  {inCatalog(pick.item) && <button type="button" className="wk-link" onClick={() => toSheet(pick.item)}>לפרט המלא</button>}
                </div>
              </div>
            ) : null}
          </div>
          <div className="wk-bar">
            <button type="button" className="wk-play" aria-label={said.playing ? 'לעצור' : 'ללכת'} onClick={() => walk.current?.play()}>
              <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">{said.playing ? <path d="M7.5,5 V19 M16.5,5 V19" stroke="currentColor" strokeWidth="4" strokeLinecap="round" /> : <path d="M17,5 L6,12 L17,19 Z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />}</svg>
            </button>
            <svg className="wk-way" viewBox={`0 0 ${wide} 40`} role="group" aria-label="הדרך מהבית לבית הספר">
              <line x1={L} x2={R} y1={20} y2={20} stroke="#D9BBA6" strokeWidth={4} strokeLinecap="round" />
              <line x1={x(said.s)} x2={R} y1={20} y2={20} stroke="#C96A35" strokeWidth={4} strokeLinecap="round" />
              <g transform={`translate(${R} 20)`} aria-hidden="true"><circle r={12} fill="#fdfaeb" stroke="#2F2C2A" strokeWidth={1.4} /><g transform="scale(0.8)"><HomeSign /></g></g>
              {road.stops.map((s) => (
                <g key={s.key} className="wk-dot" role="button" tabIndex={0} aria-label={`${s.n}. ${first.current.answer.picks[s.n - 1].name}`} aria-current={at?.key === s.key || undefined} onClick={() => (eyes === 'above' || see(eyes), walk.current?.go(s.key))} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), e.stopPropagation(), walk.current?.go(s.key))}>
                  <circle cx={spots.get(s.key)} cy={20} r={18} fill="transparent" />
                  <circle className="wk-ring" cx={spots.get(s.key)} cy={20} r={11.5} fill={at?.key === s.key ? '#2b2624' : '#ffe84f'} stroke="#2F2C2A" strokeWidth={1.5} />
                  <text x={spots.get(s.key)} y={20} fontSize={13} fontWeight={600} textAnchor="middle" dominantBaseline="central" fill={at?.key === s.key ? '#fff' : '#2F2C2A'}>{s.n}</text>
                </g>
              ))}
              {said.s > 5 && !(at && Math.abs(at.s - said.s) < 9) && <circle cx={x(said.s)} cy={20} r={5} fill="#C96A35" stroke="#fff" strokeWidth={1.5} pointerEvents="none" />}
            </svg>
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
