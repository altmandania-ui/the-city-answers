// "איך הגענו לכאן": the project as a walk. The board's path runs down the side of the page and the girl walks it with the reader;
// beside every square stands one question the project asked, and a scene that answers it (storyScenes.tsx).
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { City, Crossing, Eyes, Layers, Licence, Six, Stations, Teachers } from './storyScenes'
import { Person } from './art'
import { ToArnon } from './ToArnon'
import './history.css'

type Chapter = { id: string; name: string; ask: string; scene: ReactElement; to?: [string, string] }
const CHAPTERS: Chapter[] = [
  { id: 'pace', name: 'הקצב', ask: 'למי הירוק מספיק?', scene: <Crossing /> },
  { id: 'eyes', name: 'הגובה', ask: 'מה היא רואה?', scene: <Eyes /> },
  { id: 'licence', name: 'הניסיון', ask: 'מי צריך להוכיח?', scene: <Licence /> },
  { id: 'teachers', name: 'המורים', ask: 'ממי למדנו?', scene: <Teachers /> },
  { id: 'stations', name: 'הרחוב', ask: 'ואם הרחוב יענה?', scene: <Stations />, to: ['#catalog', 'לפרטים'] },
  { id: 'layers', name: 'השכבות', ask: 'מה העיר עושה?', scene: <Layers /> },
  { id: 'six', name: 'השכונות', ask: 'ומה קורה בבתי ספר נבחרים ברחבי העיר תל אביב?', scene: <><Six /><ToArnon /></> },
  { id: 'city', name: 'העיר', ask: 'ובכל העיר?', scene: <City /> },
]
const N = CHAPTERS.length
// the path: a band that sways down the side, a square for every chapter
const [W, STEP, BAND] = [120, 64, 50]
const H = N * STEP
const sway = (y: number) => 62 + Math.sin((y / H) * Math.PI * 3) * 13
const run = (a: number, b: number, d: number) => Array.from({ length: 9 }, (_, i) => a + ((b - a) * i) / 8).map((y) => `${(sway(y) + d).toFixed(1)},${y.toFixed(1)}`).join(' L')

export function History() {
  const [now, setNow] = useState(0)
  const [seen, setSeen] = useState<Set<number>>(() => new Set([0]))
  const page = useRef<HTMLElement>(null)
  useEffect(() => {
    let raf = 0
    const read = () => {
      raf = 0
      const line = innerHeight * 0.45
      const all = [...(page.current?.querySelectorAll<HTMLElement>('.st-chapter') ?? [])]
      const i = Math.max(0, all.findLastIndex((el) => el.getBoundingClientRect().top < line))
      setNow(i)
      setSeen((s) => (all.every((el, j) => s.has(j) || el.getBoundingClientRect().top > innerHeight * 0.85) ? s : new Set([...s, ...all.flatMap((el, j) => (el.getBoundingClientRect().top <= innerHeight * 0.85 ? [j] : []))])))
    }
    const on = () => void (raf ||= requestAnimationFrame(read))
    read()
    addEventListener('scroll', on, { passive: true })
    addEventListener('resize', on)
    return () => (cancelAnimationFrame(raf), removeEventListener('scroll', on), removeEventListener('resize', on))
  }, [])
  const go = (i: number) => {
    const el = page.current?.querySelectorAll<HTMLElement>('.st-chapter')[i]
    if (!el) return
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
    el.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true })
  }
  const y = (now + 0.5) * STEP
  return (
    <section className="st" aria-labelledby="history-title" ref={page}>
      <nav className="st-path" aria-label="הדרך של הפרויקט">
        <svg viewBox={`0 0 ${W} ${H + 12}`}>
          {CHAPTERS.map((c, i) => {
            const [a, b] = [i * STEP, (i + 1) * STEP]
            return (
              <a key={c.id} href="#history" aria-label={c.name} aria-current={i === now ? 'step' : undefined} onClick={(e) => (e.preventDefault(), go(i))}>
                <path className="st-edge" d={`M${run(a, b, -BAND / 2 - 7)} L${run(b, a, -BAND / 2)} Z`} />
                <path className={`st-sq${i <= now ? ' is-walked' : ''}`} d={`M${run(a, b, -BAND / 2)} L${run(b, a, BAND / 2)} Z`} />
                <text x={sway((a + b) / 2)} y={(a + b) / 2 + 5} textAnchor="middle">{i === now ? '' : c.name}</text>
              </a>
            )
          })}
          <g className="st-girl" style={{ transform: `translate(${sway(y)}px, ${y + 24}px)` }} aria-hidden="true"><Person h={62} /></g>
        </svg>
      </nav>
      <div className="st-chapters">
        <h2 id="history-title" className="hs-title">איך הגענו לכאן</h2>
        <p className="hs-line">למי העיר באמת מתאימה ואיך היא יכולה להתאים גם לילדים?</p>
        {CHAPTERS.map((c, i) => (
          <article key={c.id} className={`st-chapter is-${c.id}${seen.has(i) ? ' is-in' : ''}`} aria-labelledby={`st-${c.id}`}>
            <h3 id={`st-${c.id}`} tabIndex={-1}>{c.ask}</h3>
            {c.scene}
            {c.to && <a className="st-act" href={c.to[0]}>{c.to[1]}</a>}
          </article>
        ))}
        <a className="st-end" href="#city">
          <svg viewBox="0 0 520 210" aria-hidden="true">
            {[0, 1, 2, 3, 4, 5, 6].map((i) => <path key={i} d={`M${20 + i * 68},150 h60 l-16,42 h-60 Z`} fill={i === 0 ? '#FFE84F' : i % 2 ? '#F5D3D6' : '#EBA3AA'} stroke="#5B5752" strokeWidth={1.6} strokeLinejoin="round" />)}
            <Person x={300} y={176} h={150} pose="stride" />
          </svg>
          עכשיו תורכם<small>לבחור עיר ולנתח את הרחובות סביב בתי הספר שלה</small>
        </a>
      </div>
    </section>
  )
}
