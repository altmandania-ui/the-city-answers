// An address that is not there. The path of the board says it: 4, 0, 4, and the middle square has come out.
// Whoever presses it puts it back, and the child goes on. The child plays, and the street answers.
import { useEffect, useRef, useState } from 'react'
import { child } from '../find/child.json'
import { Cat, GREEN, INK, IsoHouse, IsoTree, ROSE, WHITE, YELLOW, spot, type P } from './art'
import { Box, Flat, type Tone } from './Things'
import './lost.css'

const PALE: Tone = ['#F8D9DC', '#EFC0C5', '#E2A6AD']
/** the path runs along y, from the far right to the near left; HALF is half its width, HIGH its thickness */
const [HALF, HIGH, SMALL, BIG] = [42, 10, 46, 88]
const FIRST = -132 // where the first 4 begins
const mid = (n: number) => FIRST + BIG * (n + 0.5)
const small = [...Array.from({ length: 5 }, (_, i) => FIRST - SMALL * (5 - i)), ...Array.from({ length: 5 }, (_, i) => FIRST + BIG * 3 + SMALL * i)]
/** a figure that is painted on the square: it reads along the path */
const Painted = ({ y, children }: { y: number; children: string }) => {
  const [a, b] = spot([0, y, HIGH])
  return <text className="lost-n" transform={`matrix(0.866 -0.5 0.866 0.5 ${a} ${b})`} textAnchor="middle" dominantBaseline="central">{children}</text>
}
const Tile = ({ y, d, t }: { y: number; d: number; t: Tone }) => <Box x={-HALF} y={y} w={HALF * 2} d={d} h={HIGH} t={t} />
const LAST = small[9] + SMALL / 2
/** where she sets her feet: over the three big squares, and then along the small ones */
const STEPS = [mid(0), mid(1), mid(2), ...small.slice(5).map((y) => y + SMALL / 2)]
const foot = (y: number) => spot([-26, y, HIGH] as P) // behind the figures, so that they can be read

export function Lost() {
  const [mended, setMended] = useState(false)
  const kid = useRef<SVGGElement>(null)
  useEffect(() => {
    if (!mended) return
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const [ax, ay] = foot(STEPS[0])
    const frames: Keyframe[] = []
    const time: number[] = [0]
    STEPS.slice(1).forEach((y, i) => time.push(time[i] + (Math.abs(y - STEPS[i]) > 60 ? 480 : 330)))
    const all = time[time.length - 1]
    STEPS.forEach((y, i) => {
      const [x, v] = foot(y)
      frames.push({ transform: `translate(${x - ax}px, ${v - ay}px)`, offset: time[i] / all, easing: 'cubic-bezier(0.2, 0.7, 0.5, 1)' })
      if (i === STEPS.length - 1) return
      const [u, w] = foot((y + STEPS[i + 1]) / 2)
      frames.push({ transform: `translate(${u - ax}px, ${w - ay - (i < 2 ? 34 : 15)}px)`, offset: (time[i] + time[i + 1]) / 2 / all, easing: 'cubic-bezier(0.5, 0, 0.8, 0.3)' })
    })
    // she waits until the square lies in its place
    const run = kid.current?.animate(frames, { duration: calm ? 0 : all, delay: calm ? 0 : 900, fill: 'forwards' })
    return () => run?.cancel()
  }, [mended])
  const [kx, ky] = foot(STEPS[0])
  const mend = () => setMended(true)
  return (
    <main className={`lost${mended ? ' is-mended' : ''}`}>
      <div className="lost-say">
        <h2>{mended ? 'הדרך שלמה שוב' : 'כאן הדרך נקטעת'}</h2>
        <p role="status">{mended ? 'אפשר להמשיך ללכת.' : 'הדף הזה לא קיים. חסרה כאן משבצת.'}</p>
        <p className="lost-ways">
          {!mended && <button type="button" onClick={mend}>להחזיר את המשבצת</button>}
          <a href="#board">חזרה ללוח</a>
        </p>
      </div>
      <svg className="lost-art" viewBox="-400 -345 800 610" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" role="img" aria-label="שביל משבצות שכתוב עליו 404. המשבצת האמצעית יצאה ממקומה">
        <IsoHouse x={-250} y={-250} w={96} d={120} floors={3} tone={WHITE} />
        <IsoTree p={[-120, -270, 0]} r={22} />
        <IsoTree p={[-140, 40, 0]} r={26} tone={GREEN} />
        <IsoTree p={[-120, 230, 0]} r={20} />
        {/* the hole */}
        <Flat x={-HALF} y={FIRST + BIG} w={HALF * 2} d={BIG} fill="#E9E1CF" />
        {small.slice(0, 5).map((y) => <Tile key={y} y={y} d={SMALL} t={PALE} />)}
        <Tile y={FIRST} d={BIG} t={ROSE} /><Painted y={mid(0)}>4</Painted>
        <g className="lost-out" onClick={mend}>
          <Tile y={FIRST + BIG} d={BIG} t={mended ? ROSE : YELLOW} /><Painted y={mid(1)}>0</Painted>
        </g>
        <Tile y={FIRST + BIG * 2} d={BIG} t={ROSE} /><Painted y={mid(2)}>4</Painted>
        {small.slice(5).map((y) => <Tile key={y} y={y} d={SMALL} t={y === LAST - SMALL / 2 ? YELLOW : PALE} />)}
        <Cat x={spot([-98, mid(1) + 26, 0])[0]} y={spot([-98, mid(1) + 26, 0])[1]} h={30} />
        <g ref={kid}><svg x={kx - 17} y={ky - 103} width={34} height={106} viewBox="1100 742 44 138" stroke="none" dangerouslySetInnerHTML={{ __html: child.svg }} /></g>
        <IsoTree p={[150, -230, 0]} r={24} />
        <IsoTree p={[130, 210, 0]} r={22} />
      </svg>
    </main>
  )
}
