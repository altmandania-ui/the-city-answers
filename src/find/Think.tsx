// "מה כדאי": the server works out how children walk to this gate and which few installations do the most for them.
// Here the person steers it: what matters to them, how many, where the gate really is, the walk from their own home, and for
// every choice whether it stays, goes, or is replaced. Every change is a new question; nothing is decided in the page.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { data } from '../data'
import { thinkOf, type Answer, type Ask, type LayerId, type P2, type Pick, type PlanPlace } from './api'
import { HomeSign, SignIcon } from './FindMap'

const LAYERS: LayerId[] = ['safety', 'orientation', 'play', 'sound', 'explanation', 'community', 'voice', 'time']
const layerOf = (id: string) => data.layers.find((l) => l.id === id)!
const MOST = 12
const START: Ask = { count: 5, care: [], gate: null, home: null, mine: false, keep: [], skip: [] }

/** the plan as an address, to send to someone. The home is left out: it is private. */
export const wordsOfAsk = (a: Ask) => {
  const q = [`n=${a.count}`, a.care.length && `c=${a.care.join(',')}`, a.gate && `g=${a.gate.join(',')}`, a.keep.length && `k=${a.keep.join(',')}`, a.skip.length && `s=${a.skip.join(',')}`]
  return q.filter(Boolean).join('&')
}
export const linkOf = (id: string, a: Ask) => `${location.origin}${location.pathname}#find/${encodeURIComponent(id)}/plan?${wordsOfAsk(a)}`
export function askOf(text: string): Ask {
  const q = new URLSearchParams(text)
  const words = (k: string, most: number) => (q.get(k) ?? '').split(',').filter((w) => /^[\w:-]+$/.test(w)).slice(0, most)
  const gate = (q.get('g') ?? '').split(',').map(Number)
  return {
    ...START,
    count: Math.min(MOST, Math.max(1, Math.round(Number(q.get('n'))) || START.count)),
    care: LAYERS.filter((l) => words('c', 8).includes(l)),
    gate: gate.length === 2 && gate.every(Number.isFinite) ? (gate as P2) : null,
    keep: words('k', MOST),
    skip: words('s', 80),
  }
}

const kept = new Map<string, Ask>() // what was asked about each school in this visit

export type Thinking = {
  ask: Ask
  set: (change: Partial<Ask>) => void
  answer: Answer | null
  state: 'wait' | 'ok' | 'error'
  said: string
  again: () => void
  reset: () => void
  /** what was asked before about this school is in place */
  ready: boolean
}
export function useThinking(id: string | null, on: boolean, link: string | null): Thinking {
  const [ask, setAsk] = useState<Ask>(START)
  const [forId, setForId] = useState<string | null>(null)
  const [got, setGot] = useState<{ id: string; answer: Answer } | null>(null)
  const [state, setState] = useState<Thinking['state']>('wait')
  const [said, setSaid] = useState('')
  const [tries, setTries] = useState(0)
  useEffect(() => {
    if (!id) return
    setAsk(link !== null ? askOf(link) : (kept.get(id) ?? START))
    setForId(id)
  }, [id, link])
  useEffect(() => {
    if (!id || !on || forId !== id) return
    kept.set(id, ask)
    const stop = new AbortController()
    setState('wait')
    thinkOf(id, ask, stop.signal).then(
      (answer) => !stop.signal.aborted && (setGot({ id, answer }), setState('ok')),
      (e: Error) => !stop.signal.aborted && (setSaid(e instanceof TypeError ? '' : e.message), setState('error')),
    )
    return () => stop.abort()
  }, [id, on, forId, ask, tries])
  const set = useCallback((change: Partial<Ask>) => setAsk((a) => ({ ...a, ...change })), [])
  return { ask, set, answer: got && got.id === id ? got.answer : null, state, said, again: () => setTries((t) => t + 1), reset: () => setAsk(START), ready: forId === id }
}

/** one child's walk pulled straight: the home, the minutes, what is met on the way, the gate */
function Strip({ answer, open, onOpen }: { answer: Answer; open: string | null; onOpen: (key: string) => void }) {
  const t = answer.trip!
  const [L, R] = [18, 302]
  const x = (m: number) => R - (Math.min(m, t.metres) / Math.max(1, t.metres)) * (R - L) // from home at the right to the gate at the left
  let last = Infinity
  let up = false
  return (
    <svg className="ft-strip" viewBox="0 0 320 74" role="group" aria-label={`הדרך מהבית: ${t.minutes} דק׳ הליכה`}>
      <line x1={L} x2={R} y1={46} y2={46} stroke="#C96A35" strokeWidth={3} strokeLinecap="round" />
      {Array.from({ length: t.minutes - 1 }, (_, i) => (
        <line key={i} x1={x(((i + 1) * t.metres) / t.minutes)} x2={x(((i + 1) * t.metres) / t.minutes)} y1={51} y2={55} stroke="#5B5752" strokeWidth={1} />
      ))}
      <text x={(L + R) / 2} y={69} textAnchor="middle" fontSize={12} fill="#5B6473" direction="rtl">{t.minutes === 1 ? 'דקה' : `${t.minutes} דק׳`}</text>
      <g transform={`translate(${R} 46)`} aria-hidden="true"><circle r={12} fill="#fdfaeb" stroke="#2F2C2A" strokeWidth={1.4} /><g transform="scale(0.8)"><HomeSign /></g></g>
      <circle cx={L} cy={46} r={8} fill="#fdfaeb" stroke="#C96A35" strokeWidth={2} />
      <circle cx={L} cy={46} r={2.6} fill="#C96A35" />
      {t.stops.map((s) => {
        const at = Math.min(R - 22, Math.max(L, x(s.metres)))
        up = last - at < 22 ? !up : false
        last = at
        const y = up ? 14 : 46
        const n = s.pick ? answer.picks.findIndex((p) => p.key === s.pick) + 1 : 0
        if (!s.pick) return <circle key={s.place} cx={at} cy={46} r={6} fill="#fdfaeb" stroke="#C4473A" strokeWidth={2.4}><title>{s.title}</title></circle>
        return (
          <g key={s.pick} className="ft-stop" role="button" tabIndex={0} aria-pressed={open === s.pick} aria-label={`${n}. ${s.title}, אחרי ${s.minute} דק׳`} onClick={() => onOpen(s.pick!)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen(s.pick!))}>
            {up && <line x1={at} x2={at} y1={24} y2={44} stroke="#2F2C2A" strokeWidth={1} />}
            <circle cx={at} cy={y} r={20} fill="transparent" />
            <circle cx={at} cy={y} r={10} fill={open === s.pick ? '#2b2624' : '#ffe84f'} stroke="#2F2C2A" strokeWidth={1.5} />
            <text x={at} y={y} fontSize={12} fontWeight={600} textAnchor="middle" dominantBaseline="central" fill={open === s.pick ? '#fff' : '#2F2C2A'}>{n}</text>
          </g>
        )
      })}
    </svg>
  )
}

type Props = {
  id: string
  t: Thinking
  aim: 'gate' | 'home' | null
  setAim: (a: 'gate' | 'home' | null) => void
  gateKnown: boolean
  open: string | null
  setOpen: (key: string | null) => void
  onHover: (place: string | null) => void
  drawing: (item: { item: number; img: string }) => React.ReactNode
  labelOf: (p: PlanPlace) => string | null
  inCatalog: (n: number) => boolean
  toSheet: (n: number) => void
  /** stand at an installation in the 3D street; absent when there is no walk to stand on */
  stand?: (key: string) => void
}
export function ThinkPanel({ id, t, aim, setAim, gateKnown, open, setOpen, onHover, drawing, labelOf, inCatalog, toSheet, stand }: Props) {
  const { ask, set, answer, state } = t
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const [undo, setUndo] = useState<{ ask: Ask; text: string } | null>(null)
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    if (open) list.current?.querySelector(`[data-pick="${CSS.escape(open)}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open])
  const changed = useMemo(() => JSON.stringify(ask) !== JSON.stringify(START), [ask])
  const change = (next: Partial<Ask>, text?: string) => {
    setUndo(text ? { ask, text } : null)
    setCopied(null)
    set(next)
  }
  const without = (key: string) => ask.keep.filter((k) => k !== key)
  const keep = (p: Pick) => change({ keep: ask.keep.includes(p.key) ? without(p.key) : [...without(p.key), p.key] })
  const remove = (p: Pick) => (setOpen(null), change({ keep: without(p.key), skip: [...ask.skip, p.key] }, `${p.name} ירד מהתוכנית.`))
  const swap = (p: Pick, key: string) => (setOpen(key), change({ keep: [...without(p.key), key], skip: ask.skip.filter((k) => k !== key) }, `${p.name} הוחלף.`))
  const copy = () => navigator.clipboard.writeText(linkOf(id, ask)).then(() => setCopied('yes'), () => setCopied('no'))
  return (
    <div className="ft">
      <div className="ft-care" role="group" aria-label="מה חשוב לכם בדרך">
        <h3 className="fs-h">מה חשוב לכם בדרך?</h3>
        <div className="ft-chips">
          {LAYERS.map((l) => (
            <button key={l} type="button" className="ft-chip" aria-pressed={ask.care.includes(l)} onClick={() => change({ care: ask.care.includes(l) ? ask.care.filter((x) => x !== l) : [...ask.care, l] })}>
              <i style={{ background: `var(--${layerOf(l).colour})` }} />
              {l === 'explanation' ? 'הסבר' : layerOf(l).name}
            </button>
          ))}
        </div>
      </div>
      <div className="ft-tools">
        <div className="ft-count" role="group" aria-label="כמה מתקנים">
          <button type="button" aria-label="מתקן אחד פחות" disabled={ask.count <= 1} onClick={() => change({ count: ask.count - 1 })}>−</button>
          <span aria-live="polite" aria-label={ask.count === 1 ? 'מתקן אחד' : `${ask.count} מתקנים`}>{ask.count}</span>
          <button type="button" aria-label="עוד מתקן" disabled={ask.count >= MOST} onClick={() => change({ count: ask.count + 1 })}>+</button>
        </div>
        <button type="button" className="ft-tool" aria-pressed={aim === 'home'} onClick={() => setAim(aim === 'home' ? null : 'home')}>
          <svg width={22} height={20} viewBox="-11 -10 22 20" aria-hidden="true"><HomeSign /></svg>
          {ask.home ? 'בית אחר' : 'מהבית שלי'}
        </button>
        <button type="button" className="ft-tool" title="להזיז את השער" aria-pressed={aim === 'gate'} onClick={() => setAim(aim === 'gate' ? null : 'gate')}>
          <SignIcon kind="gate" unsure={!gateKnown && !ask.gate} />
          {ask.gate || gateKnown ? 'השער' : 'לסמן את השער'}
        </button>
      </div>
      {aim && <p className="ft-aimline" role="status">{aim === 'gate' ? 'לחצו על המפה במקום של השער.' : 'לחצו על הבית שלכם במפה. הוא לא נשמר.'} <button type="button" className="fs-link" onClick={() => setAim(null)}>ביטול</button></p>}
      {ask.home && answer?.far && <p className="ft-aimline" role="status">אין רחוב ליד הנקודה הזו. נסו נקודה אחרת.</p>}
      {ask.home && answer?.trip && (
        <div className="ft-trip">
          <Strip answer={answer} open={open} onOpen={(k) => setOpen(open === k ? null : k)} />
          <div className="ft-row">
            <button type="button" className="ft-chip" aria-pressed={ask.mine} onClick={() => change({ mine: !ask.mine })}>לתכנן רק לדרך הזו</button>
            <button type="button" className="fs-link" onClick={() => change({ home: null, mine: false })}>בלי הבית</button>
          </div>
        </div>
      )}
      {state === 'error' ? (
        <div className="fs-error" role="alert">
          <p>{t.said || 'השרת לא עונה כרגע.'}</p>
          <button type="button" className="pill" onClick={t.again}>לנסות שוב</button>
        </div>
      ) : !answer ? (
        <p className="sch-grey fs-wait" role="status">מחשבים את הדרכים לבית הספר</p>
      ) : (
        <>
          {undo && <p className="ft-undo" role="status">{undo.text} <button type="button" className="fs-link" onClick={() => (set(undo.ask), setUndo(null))}>להחזיר</button></p>}
          {answer.picks.length ? (
            <ol className={`ft-picks${state === 'wait' ? ' is-wait' : ''}`} ref={list} aria-busy={state === 'wait'}>
              {answer.picks.map((p, i) => {
                const on = open === p.key
                return (
                  <li key={p.key} data-pick={p.key} className={on ? 'is-on' : ''} onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(p.place.id)} onPointerLeave={() => onHover(null)}>
                    <button type="button" className="ft-head" aria-expanded={on} onClick={() => setOpen(on ? null : p.key)}>
                      <span className="ft-n">{i + 1}</span>
                      <span className="ft-text">
                        <b>{p.name}</b>
                        {on && <span className="sch-grey">{[p.place.title, p.place.kind !== 'gate' && labelOf(p.place)].filter(Boolean).join(' · ')}</span>}
                      </span>
                      {!on && drawing(p)}
                    </button>
                    {on && (
                      <div className="ft-open">
                        {drawing(p)}
                        {stand && <button type="button" className="ft-stand" onClick={() => stand(p.key)}>לעמוד שם בתלת־ממד</button>}
                        <ul className="ft-reasons">
                          {[...p.why, p.fit].filter(Boolean).map((w) => <li key={w}>{w}</li>)}
                        </ul>
                        <figure className="ft-seen">
                          <img src={p.seen.photo} alt={`${p.place.title} מלמעלה`} width={720} height={450} loading="lazy" onError={(e) => (e.currentTarget.style.display = 'none')} />
                          <figcaption>
                            <span className="sch-grey">כך זה נראה וכך חונים שם. צילום אוויר 2026: עיריית תל־אביב–יפו</span>
                            <a className="fs-link" href={p.seen.street} target="_blank" rel="noreferrer">לעמוד ברחוב<span className="visually-hidden"> (Google Street View, חלון חדש)</span></a>
                          </figcaption>
                        </figure>
                        <p className="ft-layers">
                          {p.layers.map((l) => <span key={l}><i style={{ background: `var(--${layerOf(l).colour})` }} />{layerOf(l).name}{p.proposedLayers.some((x) => x.layer === l) && ' (הצעה)'}</span>)}
                        </p>
                        {p.swaps.length > 0 && (
                          <div className="ft-swaps" role="group" aria-label="להחליף במתקן אחר שמתאים לאותו מקום">
                            <span className="sch-grey">במקומו, באותו מקום:</span>
                            {p.swaps.map((s) => <button key={s.key} type="button" aria-label={`להחליף ב${s.name}`} onClick={() => swap(p, s.key)}>{drawing(s)}<span>{s.name}</span></button>)}
                          </div>
                        )}
                        <div className="ft-row">
                          <button type="button" className="ft-chip" aria-pressed={ask.keep.includes(p.key)} onClick={() => keep(p)}>{ask.keep.includes(p.key) ? 'נשאר בתוכנית' : 'להשאיר תמיד'}</button>
                          <button type="button" className="ft-chip" onClick={() => remove(p)}>להוריד</button>
                          {inCatalog(p.item) && <button type="button" className="fs-link" aria-label={`לפרט המלא: ${p.name}`} onClick={() => toSheet(p.item)}>לפרט המלא</button>}
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="fs-none">{answer.note ?? 'לא מצאנו כאן מקום שמתאים.'}</p>
          )}
          {answer.picks.length > 0 && answer.note && <p className="sch-grey">{answer.note}</p>}
          {answer.picks.length > 0 && answer.short && <p className="sch-grey">אין כאן עוד מקומות שמתאימים לבחירה.</p>}
          <div className="ft-row ft-out">
            <button type="button" className="ft-chip" onClick={copy}>{copied === 'yes' ? 'הקישור הועתק' : 'להעתיק קישור'}</button>
            <button type="button" className="ft-chip" onClick={() => print()}>להדפיס</button>
            {changed && <button type="button" className="fs-link" onClick={() => (setOpen(null), setAim(null), change(START, 'התחלנו מחדש.'))}>להתחיל מחדש</button>}
          </div>
          {copied === 'no' && <p className="sch-grey" dir="ltr">{linkOf(id, ask)}</p>}
          <details className="ft-note"><summary>איך חישבנו</summary><p className="sch-grey">הדרכים על המפה מחושבות, לא נספרו: הדרך הקצרה לשער מכל בית {answer.assigned ? 'ששייך לבית הספר לפי העירייה, ' : ''}עד 600 מ׳. קו עבה: יותר בתים הולכים בו.</p></details>
        </>
      )}
    </div>
  )
}
