// The scenes of "איך הגענו לכאן". Each one is something to do, not a picture to look at: the project's own numbers, drawings and
// maps answer the reader's hand. The figures are the document's (content/project.md), the schools' (src/sheets) and the city's list.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { data } from '../data'
import { layerColours } from '../theme'
import { schools } from '../sheets/SchoolView'
import { ID_OF } from '../find/back'
import { Rich } from './Card'
import { Sources, tagsIn } from './Sources'
import { Big, pace, seat, Bird, Bloom, Cat, Cloud, Crown, Palm, Shade, Washing, Box, DARK, Face, FarTree, Flat, GREEN as LEAF, GREY, INK, IsoCar, IsoHouse, IsoTree, Notes, ORANGE, Person, ROSE, SideCar, View, WHITE, YELLOW, poly, see, spot, type Eye, type Look, type P, type Pose } from './art'
import { PINS, Street, type When } from './storyStreet'
import dots from './cityDots.json'
import cityMap from './cityMap.json'

/** the document's own words, with where they come from */
export const Said = ({ text, tags = [] }: { text: string; tags?: string[] }) => (
  <div className="st-said"><p><Rich text={text} /></p><Sources tags={[...new Set([...tags, ...tagsIn(text)])]} /></div>
)
export function Choice<T extends string>({ list, now, onPick, label }: { list: readonly (readonly [T, string])[]; now: T; onPick: (v: T) => void; label: string }) {
  return (
    <div className="st-choice" role="group" aria-label={label}>
      {list.map(([v, name]) => <button key={v} type="button" aria-pressed={v === now} onClick={() => onPick(v)}>{name}</button>)}
    </div>
  )
}

// ---------- 1. the green light: planned for 1.2 m/s, the child walks 0.88 [5]
const PLANNED = 1.2
const CHILD = 0.88
const GREEN = 4 // seconds the light needs for this road, on the screen
const [NEAR, FAR] = [112, -112] // the two kerbs she walks between
const BLUE_CAR: [string, string, string] = ['#B4BFCE', '#96A4B8', '#7E8EA5']
/** one walker of the crossing, and the steps left behind */
function Walker({ y, h, who, seconds, reach, steps, run }: { y: number; h: number; who: 'girl' | 'adult'; seconds: number; reach: number; steps: number; run: boolean }) {
  const [walking, setWalking] = useState(run)
  useEffect(() => {
    if (!run) return
    const t = setTimeout(() => setWalking(false), seconds * 1000)
    return () => clearTimeout(t)
  }, [run, seconds])
  const [a, b] = [spot([NEAR, y, 0]), spot([NEAR + (FAR - NEAR) * reach, y, 0])]
  return (
    <g>
      {run && Array.from({ length: steps }, (_, i) => {
        const [x, q] = spot([NEAR + ((FAR - NEAR) * reach * i) / steps, y + (i % 2 ? 4 : -4), 0])
        return <ellipse key={i} className="st-step" cx={x} cy={q} rx={4.6} ry={2.6} fill={who === 'girl' ? ORANGE : '#8F867A'} style={{ animationDelay: `${(seconds * i) / steps}s` }} />
      })}
      <g className={run ? 'st-walker' : undefined} style={{ '--dx': `${b[0] - a[0]}px`, '--dy': `${b[1] - a[1]}px`, '--for': `${seconds}s` } as CSSProperties}>
        <ellipse cx={a[0]} cy={a[1]} rx={h * 0.17} ry={h * 0.07} fill="#2F3A4A" opacity={0.18} />
        <Person x={a[0]} y={a[1]} h={h} who={who} look={{ short: who === 'adult' }} walk={walking ? pace(h, Math.hypot(b[0] - a[0], b[1] - a[1]) / seconds) : undefined} />
      </g>
    </g>
  )
}
export function Crossing() {
  const [city, setCity] = useState<'today' | 'answers'>('today')
  const [run, setRun] = useState(0)
  const go = (c: typeof city) => (setCity(c), setRun((n) => n + 1))
  const long = city === 'answers'
  const need = (GREEN * PLANNED) / CHILD
  const green = long ? need : GREEN
  return (
    <div className="st-crossing">
      <svg key={run} className={`st-cross${run ? ' is-on' : ''}${long ? ' is-long' : ''}`} style={{ '--green': `${green}s`, '--late': `${GREEN}s` } as CSSProperties} viewBox="-512 -452 926 700" role="img" aria-label={!run ? 'ילדה ומבוגר לפני מעבר החצייה' : long ? 'הרמזור מחכה, הילדה מגיעה לצד השני' : 'הרמזור מתחלף לפני שהילדה מגיעה לצד השני'}>
        {/* the ground: far pavement, road, near pavement */}
        <Box x={-300} y={-270} z={-14} w={490} d={540} h={14} />
        <Flat x={-90} y={-270} z={-3} w={180} d={540} fill="#CFC9BF" />
        <Face p={poly([-90, -270, 0], [-90, 270, 0], [-90, 270, -3], [-90, -270, -3])} fill="#B2ABA0" />
        {Array.from({ length: 17 }, (_, i) => <path key={i} d={`M${spot([-150, -255 + i * 32, 0]).join()} L${spot([-90, -255 + i * 32, 0]).join()} M${spot([90, -255 + i * 32, 0]).join()} L${spot([190, -255 + i * 32, 0]).join()}`} stroke={INK} strokeWidth={0.6} opacity={0.35} />)}
        {[-262, -222, -182, -142, -102, 78, 118, 158, 198, 238].map((y) => <Flat key={y} x={-2} y={y} z={-3} w={4} d={22} fill="#FFFEFA" />)}
        {[[-290, -262, 120, 120], [-290, -122, 112, 104], [-290, 130, 116, 126]].map(([x, y, w, d]) => <Shade key={y} x={x} y={y} w={w} d={d} s={62} />)}
        {/* the houses across the road */}
        <Big x={-290} y={-262} k={1.36}><IsoHouse x={0} y={0} w={88} d={88} floors={3} shop tone={['#FCFBF7', '#F6EBD3', '#EADBBB']} awning="#8FB0C4" /></Big>
        <Big x={-290} y={-122} k={1.36}><IsoHouse x={0} y={0} w={82} d={77} floors={2} tone={['#FCFBF7', '#F6E3DF', '#E9CFC9']} /></Big>
        <Flat x={-298} y={-2} w={140} d={116} fill={LEAF[0]} />
        {[[-280, 96], [-236, 20], [-176, 60], [-190, 100]].map(([x, y]) => { const [a, b] = spot([x, y, 0]); return <path key={x} d={`M${a - 5},${b} l2,-7 l3,7 l3,-8 l2,8`} fill="none" stroke="#8FB598" strokeWidth={1.4} /> })}<IsoTree p={[-262, 24, 0]} r={34} /><IsoTree p={[-214, 82, 0]} r={26} />{(() => { const [x, y] = spot([-184, 30, 0]); return <Cat x={x} y={y} h={22} /> })()}
        <Big x={-290} y={130} k={1.36}><IsoHouse x={0} y={0} w={85} d={92} floors={3} shop /></Big>
        <IsoTree p={[-116, -196, 0]} r={24} /><IsoTree p={[-116, -84, 0]} r={21} />
        {/* the zebra */}
        {Array.from({ length: 7 }, (_, i) => <Flat key={i} x={-84 + i * 25} y={-48} z={-3} w={15} d={96} fill="#FFFEFA" />)}
        {Array.from({ length: 7 }, (_, i) => <g key={i} className="st-hold" style={{ animationDelay: `calc(var(--late) + ${i * 0.09}s)` }}><Flat x={-84 + i * 25} y={-48} z={-3} w={15} d={96} fill="#FFE84F" /></g>)}
        {(() => { const [x, y] = spot([-128, 168, 0]); return <><Person x={x} y={y} h={84} who="adult" /><Person x={x + 20} y={y + 9} h={52} look={{ short: true }} /></> })()}
        {/* they drive on the right: this lane comes to the zebra and waits before it, the other one waits on its other side */}
        <Big x={-62} y={-242} k={1.42}><IsoCar x={0} y={0} t={ROSE} /></Big><Big x={-62} y={-142} k={1.42}><IsoCar x={0} y={0} t={BLUE_CAR} /></Big>
        {/* the light, on the far kerb */}
        {(() => { const [x, y] = spot([-102, -62, 0]); return <g transform={`translate(${x} ${y})`}><path d="M0,0 V-96" stroke={INK} strokeWidth={4} /><path d="M-13,-150 L-8,-156 H18 L13,-150 Z M13,-150 L18,-156 V-96 L13,-90 Z" fill="#575049" stroke={INK} /><rect x={-13} y={-150} width={26} height={60} rx={3} fill="#453F39" stroke={INK} /><circle className="st-red" cy={-134} r={9} /><circle className="st-grn" cy={-107} r={9} /></g> })()}
        {long && [0, 1, 2].map((i) => <Flat key={i} x={100 + i * 28} y={6} w={24} d={26} fill={i ? '#EFA9AE' : '#FFE84F'} />)}
        <Walker y={-20} h={88} who="adult" seconds={GREEN} reach={1} steps={10} run={run > 0} />
        <Walker y={20} h={62} who="girl" seconds={green} reach={long ? 1 : CHILD / PLANNED} steps={long ? 15 : 11} run={run > 0} />
        <Big x={26} y={60} k={1.42}><IsoCar x={0} y={0} t={YELLOW} away /></Big><Big x={26} y={160} k={1.42}><IsoCar x={0} y={0} t={GREY as [string, string, string]} away /></Big>
        <IsoTree p={[158, -150, 0]} r={27} /><IsoTree p={[158, 120, 0]} r={30} /><IsoTree p={[158, 206, 0]} r={24} />
        <Bird x={-150} y={-392} s={0.8} /><Bird x={-118} y={-376} s={0.6} /><Bird x={196} y={-262} s={0.7} />
        <Box x={152} y={-88} w={10} d={5} h={13} t={DARK} /><Box x={152} y={-45} w={10} d={5} h={13} t={DARK} /><Box x={148} y={-94} z={13} w={18} d={60} h={4} t={YELLOW} />
        {(() => { const [x, y] = spot([157, -64, 17]); return <Person x={x} y={y + seat(66)} h={66} who="adult" pose="sit" look={{ short: true, grey: true }} /> })()}
      </svg>
      <div className="st-side">
        <Choice label="איזה רמזור" now={run ? city : ('' as 'today')} onPick={go} list={[['today', 'ירוק של היום'], ['answers', 'ירוק שמחכה']]} />
        <p className="st-nums"><span className="is-girl"><b>0.88</b> הילדה</span><span><b>1.2</b> הרמזור</span><small>מטר בשנייה</small></p>
        <Said text="ילד בגן שחוצה לבד הולך כ־0.88 מטר בשנייה, בעוד שהרמזור מתוכנן ל־1.2 [5]." />
      </div>
    </div>
  )
}

// ---------- 2. the eye height: the same street in true perspective, seen from as high as her eyes are [איה]
const [CAR_BLUE, CAR_ROSE] = [['#B4BFCE', '#96A4B8', '#75869D'], ['#EFA9AE', '#E18890', '#C96570']] as [string, string, string][]
function Seen({ h }: { h: number }) {
  const eye: Eye = { h: h / 100, f: 560, cx: 500, horizon: 236 }
  const to = see(eye)
  const [friend, mate] = [to(3.1, 0.12, 11.6), to(-3.6, 0.12, 11.8)]
  const m = (z: number) => eye.f / z
  return (
    <View eye={eye}>
      {({ quad, box }) => (
        <>
          <rect width={1000} height={560} fill="#D3E6EC" /><circle cx={842} cy={58} r={44} fill="#FBEFC0" /><circle cx={842} cy={58} r={29} fill="#FFE07A" /><Cloud x={300} y={46} s={0.9} /><Cloud x={640} y={74} s={0.62} /><Bird x={486} y={42} /><Bird x={530} y={58} s={0.7} />
          {/* the houses behind, with what hangs and grows on their balconies */}
          {([[-19, 7.4, 8.4, ['#FCFBF7', '#F6EBD3', '#E3D2AE']], [-10.8, 6.4, 6.6, ['#FCFBF7', '#F6E3DF', '#E5C9C3']], [-3.6, 7.2, 7.9, WHITE], [4.4, 6, 6.3, ['#FCFBF7', '#F3E9D6', '#E0CFAE']], [11.2, 8, 8.8, ['#FCFBF7', '#F6E3DF', '#E5C9C3']]] as [number, number, number, [string, string, string]][]).map(([x, w, top, c], n) => (
            <g key={x}>{box(x, 23, w, 5, top, c)}
              {box(x + w * 0.2, 23.6, 0.9, 1, 0.8, ['#8EA2B8', '#7E93AB', '#6E839B'], top)}
              {[1.2, 3.4, 5.6].filter((y) => y < top - 1.6).map((y, k) => (
                <g key={y}>
                  {quad([[x + 0.5, y, 22.98], [x + w * 0.62, y, 22.98], [x + w * 0.62, y + 1.7, 22.98], [x + 0.5, y + 1.7, 22.98]], '#C9DAE1')}
                  {quad([[x + 0.5, y + 1.25, 22.97], [x + w * 0.62, y + 1.25, 22.97], [x + w * 0.62, y + 1.7, 22.97], [x + 0.5, y + 1.7, 22.97]], 'rgba(47,58,74,0.2)', null)}
                  {quad([[x + w * 0.72, y + 0.3, 22.98], [x + w * 0.9, y + 0.3, 22.98], [x + w * 0.9, y + 1.5, 22.98], [x + w * 0.72, y + 1.5, 22.98]], (n + k) % 2 ? '#E4DCD1' : '#C9DAE1')}
                  {(n + k) % 3 === 0 && (() => { const [a, b] = [to(x + 0.7, y + 1.5, 22.3), to(x + w * 0.58, y + 1.5, 22.3)]; return <Washing a={a} b={b} s={1.2} /> })()}
                  {box(x + 0.3, 22.2, w * 0.66, 0.8, 0.6, c, y - 0.25)}
                  {(n + k) % 3 === 1 && (() => { const [a, b] = to(x + w * 0.45, y + 0.4, 22.2); return <Bloom x={a} y={b} s={0.62} /> })()}
                </g>
              ))}
            </g>
          ))}
          {(() => { const [a, b] = to(-6.8, 0, 17); const c = to(-6.8, 5.6, 17); return <Palm x={a} y={b} h={b - c[1]} r={46} /> })()}
          <FarTree eye={eye} x={-9.6} z={16} h={3.7} r={1.7} /><FarTree eye={eye} x={9.4} z={16} h={3.5} r={1.6} />
          {/* the ground */}
          {quad([[-40, 0, 40], [40, 0, 40], [40, 0, 11], [-40, 0, 11]], '#EFE9DD', null)}
          {quad([[-30, 0, 11], [30, 0, 11], [30, 0, 1], [-30, 0, 1]], '#CFC9BF', null)}
          {quad([[-30, 0, 11], [30, 0, 11], [30, 0.12, 11], [-30, 0.12, 11]], '#B2ABA0')}
          {[0, 1, 2, 3, 4, 5].map((i) => <g key={i}>{quad([[1.7, 0, 4.7 + i * 1.05], [4.7, 0, 4.7 + i * 1.05], [4.7, 0, 5.25 + i * 1.05], [1.7, 0, 5.25 + i * 1.05]], '#FFFEFA', null)}</g>)}
          {/* the school across the road, its gate open */}
          {box(-4.2, 15.5, 10.2, 2, 4.3, ['#FCFBF7', '#FBF4E2', '#E4DCD1'])}
          {box(-4.5, 15.3, 10.8, 2.2, 0.3, ROSE, 4.3)}
          {[-3.4, -1.8, -0.2, 4.6].map((x) => <g key={x}>{quad([[x, 2.4, 15.4], [x + 1.1, 2.4, 15.4], [x + 1.1, 3.6, 15.4], [x, 3.6, 15.4]], '#CFDDE2')}</g>)}
          {quad([[2.3, 0, 15.4], [4, 0, 15.4], [4, 2.4, 15.4], [2.3, 2.4, 15.4]], '#F0CD5C')}
          {[...Array(13)].map((_, i) => -6 + i * 0.6).filter((x) => x < 1.7).concat([4.9, 5.5, 6.1, 6.7, 7.3]).map((x) => <g key={x}>{box(x, 13, 0.1, 0.1, 1.5, LEAF)}</g>)}
          {quad([[-6, 1.32, 13], [1.6, 1.32, 13], [1.6, 1.42, 13], [-6, 1.42, 13]], LEAF[1])}{quad([[4.9, 1.32, 13], [7.4, 1.32, 13], [7.4, 1.42, 13], [4.9, 1.42, 13]], LEAF[1])}
          {box(1.5, 12.9, 0.26, 0.26, 2.3, WHITE)}{box(4.6, 12.9, 0.26, 0.26, 2.3, WHITE)}
          {/* paper chains over the school's gate, and what the children painted on its wall */}
          {(() => { const [a, b] = [to(1.6, 2.3, 12.9), to(4.7, 2.3, 12.9)]; return <g><path d={`M${a.join()} Q${(a[0] + b[0]) / 2},${a[1] + 22} ${b.join()}`} fill="none" stroke={INK} />{[0.12, 0.31, 0.5, 0.69, 0.88].map((q, i) => { const [x, y] = [a[0] + (b[0] - a[0]) * q, a[1] + 44 * q * (1 - q)]; return <path key={q} d={`M${x - 6},${y} h12 l-6,12 Z`} fill={['#EFA9AE', '#FFE84F', '#8FB0C4', '#8FB598', '#EFA9AE'][i]} stroke={INK} strokeWidth={0.8} /> })}</g> })()}
          {[[-3.5, '#FFE07A'], [-2.6, '#EFA9AE'], [-1.7, '#8FB0C4'], [-0.8, '#A4C5AA']].map(([x, c]) => { const [a, b] = to(x as number, 1.25, 15.3); return <g key={x}><path d={`M${a},${b + 26} V${b + 6}`} stroke="#5F9A72" strokeWidth={2} />{[0, 72, 144, 216, 288].map((d) => <circle key={d} cx={a + 6 * Math.cos((d * Math.PI) / 180)} cy={b + 6 * Math.sin((d * Math.PI) / 180)} r={4.4} fill={c as string} />)}<circle cx={a} cy={b} r={3} fill="#fff" /></g> })}
          {/* a friend who waves, and one with a grown-up */}
          <Person x={friend[0]} y={friend[1]} h={1.16 * m(11.6)} pose="up" look={{ short: true }} />
          <Person x={mate[0]} y={mate[1]} h={1.1 * m(11.8)} flip /><Person x={mate[0] - 24} y={mate[1]} h={1.7 * m(11.8)} who="adult" flip />
          {/* the car that is coming, in the far lane: from the right to the left, nose first */}
          <g className="st-coming"><SideCar eye={eye} x={-1.9} z={6.6} colour={CAR_ROSE} /></g>
          {/* and the parked one, right in front of her */}
          <SideCar eye={eye} x={-2.55} z={2.35} colour={CAR_BLUE} flip />
          {/* her side: the kerb and its paving. Whoever looks from low sees the cat; from high up it is gone */}
          {quad([[-6, 0.02, 2.13], [6, 0.02, 2.13], [6, 0.02, 0.9], [-6, 0.02, 0.9]], '#F6F1E6', null)}
          {quad([[-6, 0.02, 2.2], [6, 0.02, 2.2], [6, 0.02, 2.06], [-6, 0.02, 2.06]], '#DDD5C7')}
          {[-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2].map((x) => { const [a, b] = [to(x, 0.02, 2.06), to(x, 0.02, 1.1)]; return <path key={x} d={`M${a.join()} L${b.join()}`} stroke={INK} strokeWidth={0.9} opacity={0.5} /> })}
          {(() => { const [x, y] = to(-0.62, 0.02, 1.98); return <g><ellipse cx={x + 6} cy={y} rx={42} ry={7} fill="#2F3A4A" opacity={0.18} /><Cat x={x} y={y} h={94} /></g> })()}
          {(() => { const [x, y] = to(1.36, 0.02, 2.0); return <g>{[[-9, -26, '#FFE07A'], [3, -36, '#D65C8E'], [13, -22, '#FFE07A']].map(([a, b, c]) => <g key={a}><path d={`M${x},${y} q${(a as number) / 2},${(b as number) / 2} ${a},${b}`} fill="none" stroke="#5F9A72" strokeWidth={2.4} /><circle cx={x + (a as number)} cy={y + (b as number)} r={5.6} fill={c as string} stroke={INK} strokeWidth={0.8} /></g>)}<path d={`M${x},${y} q-14,-4 -17,-14 q14,0 17,14 q12,-5 18,-12 q-14,-2 -18,12`} fill="#8FB598" stroke={INK} strokeWidth={0.8} /></g> })()}
        </>
      )}
    </View>
  )
}
export function Eyes() {
  const [h, setH] = useState(95)
  const y = (cm: number) => 372 - cm * 2
  const child = h < 130
  return (
    <div className="st-eyes">
      <div className="st-roller">
        <p><b>{h}</b> ס״מ</p>
        <input type="range" min={80} max={165} step={1} value={h} aria-label="גובה העיניים בסנטימטרים" style={{ '--at': `${((h - 80) / 85) * 100}%` } as CSSProperties} onChange={(e) => setH(Number(e.target.value))} />
      </div>
      <svg viewBox="0 0 1000 560" role="img" aria-label={h >= 130 ? 'רואים את המכונית שבאה, את המעבר ואת החבר ליד השער' : 'רואים בעיקר מכונית חונה'}><Seen h={h} /></svg>
      <div className="st-height">
        <svg viewBox="0 0 200 384" aria-hidden="true">
          <rect x={6} y={y(110)} width={188} height={60} fill="#FBE58B" /><path d={`M6,${y(130)} H194`} stroke="#4E8FB0" strokeWidth={2.4} strokeDasharray="7 6" />
          <text x={12} y={y(130) - 7}>130</text><text x={12} y={y(110) + 17}>110</text><text x={12} y={y(80) - 6}>80</text>
          <path d="M2,373 H198" stroke={INK} strokeWidth={2} />
          <Person x={122} y={372} h={(h * 2) / 0.915} who={child ? 'girl' : 'adult'} look={{ short: !child }} />
        </svg>
      </div>
      <Said text="עולם הראייה של ילד הוא בגובה 80–110 ס״מ, ורק מ־130–140 ס״מ רואים מעל רוב המכשולים [איה]." />
    </div>
  )
}

// ---------- 3. the idea that fell: a street that asks a child for papers
export function Licence() {
  const [fell, setFell] = useState(false)
  const [going, setGoing] = useState(false) // she walks only while she moves
  useEffect(() => {
    if (!fell) return
    const [a, b] = [setTimeout(() => setGoing(true), 400), setTimeout(() => setGoing(false), 3000)]
    return () => (clearTimeout(a), clearTimeout(b), setGoing(false))
  }, [fell])
  const line = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: 'round' as const }
  return (
    <div className="st-fall">
      <svg className={fell ? 'is-open' : undefined} viewBox="0 0 860 440" role="img" aria-label={fell ? 'המחסום פתוח, הילדה הולכת' : 'הילדה עומדת מול מחסום ומראה רישיון רחוב'}>
        {/* the street behind the barrier: every stone, pane and leaf */}
        <g className="st-behind">
          <path d="M20,330 V120 H150 V330 Z" fill="#F8F3E9" {...line} /><path d="M14,120 H156 V108 H14 Z" fill="#EFE8DB" {...line} />
          {[142, 206].map((y) => [40, 98].map((x) => <g key={`${x}${y}`}><rect x={x} y={y} width={32} height={38} fill="#CFDDE2" {...line} /><path d={`M${x + 2},${y + 2} h12 q-1,16 -12,24 Z M${x + 30},${y + 2} h-8 q1,12 8,18 Z`} fill="#fff" opacity={0.75} /><path d={`M${x + 16},${y} v38 M${x},${y + 12} h32`} stroke={INK} strokeWidth={1} /><path d={`M${x - 3},${y + 38} h38 v6 h-38 Z`} fill="#EFE8DB" {...line} strokeWidth={1.2} /><path d={`M${x + 2},${y + 38} q4,-10 8,0 q4,-12 9,0 q4,-9 9,0 Z`} fill="#8FB598" stroke={INK} strokeWidth={0.8} />{[7, 15, 24].map((q, i) => <circle key={q} cx={x + q} cy={y + 33 - (i % 2) * 2} r={2.2} fill={i % 2 ? '#FFE84F' : '#D65C8E'} />)}</g>))}<path d="M66,330 V268 H106 V330 Z" fill="#F0CD5C" {...line} /><path d="M72,275 H84 V298 H72 Z M88,275 H100 V298 H88 Z M72,304 H100 V324 H72 Z" fill="#FBE9B4" stroke={INK} strokeWidth={0.9} /><circle cx={101} cy={302} r={2.2} fill="#fff" stroke={INK} /><path d="M60,268 H112 V262 H60 Z" fill="#EFE8DB" {...line} /><rect x={112} y={282} width={12} height={9} rx={1.5} fill="#8FB0C4" stroke={INK} />
          <path d="M150,330 V262 H330 V330 Z" fill="#E9E1D3" {...line} />{[0, 1, 2].map((r) => <path key={r} d={`M150,${285 + r * 22} H330 M${178 + (r % 2) * 18},${262 + r * 22} v22 M${222 + (r % 2) * 18},${262 + r * 22} v22 M${266 + (r % 2) * 18},${262 + r * 22} v22`} fill="none" stroke={INK} strokeWidth={0.9} />)}{Array.from({ length: 15 }, (_, i) => <path key={i} d={`M${158 + (i % 5) * 35},${268 + Math.floor(i / 5) * 22} h${7 + (i % 3) * 4} M${168 + (i % 5) * 34},${277 + Math.floor(i / 5) * 22} l4,2`} stroke={i % 2 ? INK : '#fff'} strokeWidth={1.3} strokeLinecap="round" opacity={0.5} />)}
          <path d="M232,262 C228,220 238,196 232,160" stroke="#8A7B69" strokeWidth={8} fill="none" /><g transform="translate(234 172)"><Crown r={62} /></g><Bloom x={300} y={264} s={1.25} /><path d="M30,108 V70 M140,108 V70" stroke={INK} strokeWidth={2.4} /><Washing a={[30, 72]} b={[140, 72]} s={1.8} /><Cat x={184} y={262} h={40} /><Palm x={404} y={330} h={176} r={56} />
        </g>
        <Cloud x={330} y={52} s={0.8} fill="#fff" /><Bird x={452} y={50} /><Bird x={486} y={66} s={0.7} />
        <path d="M0,330 H860 V376 H0 Z" fill="#F6F1E6" {...line} /><path d="M0,376 H860 V390 H0 Z" fill="#DDD5C7" {...line} />
        {Array.from({ length: 9 }, (_, i) => <path key={i} className="st-lay" style={{ transitionDelay: `${0.25 + (8 - i) * 0.06}s` }} d={`M${30 + i * 62},340 h44 l-9,26 h-44 Z`} fill={i % 3 === 2 ? '#FFE84F' : '#EFA9AE'} {...line} strokeWidth={1.2} />)}
        {/* the booth and its barrier */}
        <path d="M700,352 V120 H826 V352 Z" fill="#E3DDD2" {...line} /><path d="M688,120 L704,92 H824 L840,120 Z" fill="#96A4B8" {...line} /><rect x={716} y={146} width={94} height={86} fill="#CFDDE2" {...line} /><path d="M706,232 H820 V244 H706 Z" fill="#fff" {...line} />
        <Person x={768} y={296} h={132} who="adult" /><path d="M716,232 H810 V346 H716 Z" fill="#E3DDD2" stroke="none" /><path d="M706,232 H820 V244 H706 Z" fill="#fff" {...line} />
        <path d="M703,254 H823 M703,316 H823 M703,334 H823" stroke={INK} strokeWidth={0.9} opacity={0.5} />{[726, 746, 766, 786, 806].map((x, i) => <path key={x} d={`M${x},92 L${x - 8 + i * 4},120`} stroke={INK} strokeWidth={0.9} opacity={0.6} />)}<path d="M763,92 V84 a9,9 0 0 1 18,0 V92 Z" fill="#D2737D" {...line} /><path d="M722,146 l-1,28 q12,-6 14,-28 Z M804,146 l1,28 q-12,-6 -14,-28 Z" fill="#EFA9AE" stroke={INK} strokeWidth={1} /><path d="M724,232 h22 v-3 h-22 Z M727,229 h17 v-3 h-17 Z" fill="#fff" stroke={INK} strokeWidth={0.9} /><path d="M792,232 h12 v-4 h-3 v-7 h-6 v7 h-3 Z" fill="#8A4F24" stroke={INK} strokeWidth={0.9} /><path d="M722,262 h78 v44 h-78 Z" fill="#fff" {...line} />{[[727, 267], [795, 267], [727, 301], [795, 301]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={1.8} fill="#B2ABA0" />)}<text x={761} y={282} textAnchor="middle" className="st-lictext">רישיון</text><text x={761} y={299} textAnchor="middle" className="st-lictext">רחוב</text>
        <g transform="translate(-172 0)"><g className="st-bar-arm"><rect x={440} y={266} width={242} height={17} rx={3} fill="#fff" {...line} />{Array.from({ length: 4 }, (_, i) => <path key={i} d={`M${456 + i * 54},266 h26 l-9,17 h-26 Z`} fill="#D2737D" />)}</g>
        <path d="M664,352 V256 H694 V352 Z" fill="#6B645C" {...line} /><circle cx={679} cy={275} r={6} fill="#F0CD5C" {...line} /></g>
        {/* she, and the card she had to show */}
        <g className="st-shegoes"><Person x={604} y={362} h={148} walk={going ? pace(148, 100) : undefined} pose={fell ? 'stand' : 'show'} /></g>
        <g className="st-licence"><g transform="translate(16 14)"><rect x={474} y={176} width={76} height={50} rx={4} fill="#fff" {...line} /><path d="M474,190 V180 a4,4 0 0 1 4,-4 h68 a4,4 0 0 1 4,4 V190 Z" fill="#EFA9AE" {...line} /><rect x={526} y={196} width={17} height={22} fill="#F6EFDC" stroke={INK} /><Person x={535} y={217} h={19} /><path d="M482,201 h34 M482,210 h26" stroke="#B2ABA0" strokeWidth={4} /></g></g>
      </svg>
      <div className="st-side">
        <button type="button" className="st-act" aria-pressed={fell} onClick={() => setFell(!fell)}>{fell ? 'להחזיר לה' : 'לקחת ממנה'}</button>
        <Said text={data.history[0].text} />
        {fell && <p className="st-turn">העיר צריכה להגיב לילדים, ולא הילדים לעיר.</p>}
      </div>
    </div>
  )
}

// ---------- 4. who taught us: every source is a pop-up book, and a street stands up out of it
const Low = ({ x, y, n }: { x: number; y: number; n: number }) => <>{Array.from({ length: n }, (_, i) => <g key={i}><Box x={x + i * 22} y={y} w={22} d={13} h={24 + (i % 3) * 3} t={i % 4 === 2 ? YELLOW : GREY} />{[[4, 17, 6], [11, 12, 5], [5, 7, 4], [14, 19, 3]].map(([a, z, l]) => <path key={a} d={`M${spot([x + i * 22 + a, y + 13, z]).join()} L${spot([x + i * 22 + a + l, y + 13, z]).join()}`} stroke={a % 2 ? INK : '#fff'} strokeWidth={1.1} strokeLinecap="round" opacity={0.7} />)}</g>)}</>
const Kid = ({ p, h = 46, ...more }: { p: P; h?: number; pose?: Pose; flip?: boolean; look?: Look }) => { const [x, y] = spot(p); return <Person x={x} y={y} h={h} {...more} /> }
const Tall = ({ p, h = 72, ...more }: { p: P; h?: number; flip?: boolean; look?: Look }) => { const [x, y] = spot(p); return <Person x={x} y={y} h={h} who="adult" {...more} /> }
const BOY = { short: true }
const TEACH: { id: string; name: string; page: [string, string, string]; text: string; tags?: string[]; pop: ReactNode }[] = [
  {
    id: 'edu', name: 'ערים ידידותיות', page: ['#DDEBDD', '#BAD5BE', '#A4C5AA'], text: 'משרד החינוך ממליץ על "עיר סודית" של ילדים בתוך הרחוב [ע״י 46, 136].',
    pop: <><IsoTree p={[-110, -70, 0]} r={40} /><IsoTree p={[10, -84, 0]} r={44} /><IsoTree p={[108, -72, 0]} r={34} />
      <Box x={-70} y={-62} w={52} d={42} h={40} t={YELLOW} /><Face p={poly([-76, -16, 40], [-12, -16, 40], [-12, -41, 66], [-76, -41, 66])} fill={ROSE[0]} /><Face p={poly([-12, -16, 40], [-12, -66, 40], [-12, -41, 66])} fill={YELLOW[2]} /><Face p={poly([-52, -20, 0], [-34, -20, 0], [-34, -20, 26], [-52, -20, 26])} fill="#453F39" />
      <Kid p={[36, -18, 0]} h={50} pose="up" /><Kid p={[74, -26, 0]} h={46} look={BOY} flip /><Low x={-124} y={30} n={5} /><Low x={26} y={30} n={4} /><Kid p={[4, 46, 0]} h={50} pose="stride" /></>,
  },
  {
    id: 'tlv', name: 'הנחיות העיר', page: ['#FCF1C4', '#F0CD5C', '#DDB843'], text: 'עיריית תל אביב כבר ממליצה על משחקיות "על הדרך" ליד מוסדות חינוך [ת״א 72–73].',
    pop: <><Box x={-130} y={-92} w={150} d={46} h={62} /><Box x={-134} y={-96} z={62} w={158} d={54} h={5} t={ROSE} />{[-112, -76, -40].map((x) => <Face key={x} p={poly([x, -46, 24], [x + 22, -46, 24], [x + 22, -46, 48], [x, -46, 48])} fill="#CFDDE2" />)}<Face p={poly([-4, -46, 0], [14, -46, 0], [14, -46, 34], [-4, -46, 34])} fill={YELLOW[1]} />
      <IsoTree p={[72, -66, 0]} r={38} />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (i % 3 === 1 ? [-15, 15] : [0]).map((d) => <Flat key={`${i}${d}`} x={96 - i * 32} y={6 + d} w={28} d={28} fill={i % 3 === 1 ? '#EFA9AE' : i % 3 === 2 ? '#FFFEFA' : '#FFE84F'} />))}
      <Kid p={[52, 24, 0]} h={52} pose="stride" /><Kid p={[-52, 20, 0]} h={48} pose="stride" look={BOY} /><Tall p={[122, 90, 0]} /><Box x={-116} y={62} z={12} w={74} d={14} h={5} t={YELLOW} /><Box x={-112} y={64} w={6} d={10} h={12} t={DARK} /><Box x={-54} y={64} w={6} d={10} h={12} t={DARK} /></>,
  },
  {
    id: 'gibson', name: 'גיבסון, לא לינץ׳', page: ['#FCFBF7', '#F1ECE4', '#E4DCD1'], text: data.history[1].text,
    pop: <><Box x={-126} y={-86} w={60} d={34} h={14} /><Box x={-66} y={-86} w={44} d={34} h={26} t={YELLOW} /><Box x={-22} y={-86} w={44} d={34} h={38} /><IsoTree p={[84, -60, 0]} r={42} />
      <Kid p={[-40, -58, 26]} h={48} pose="up" />
      <Low x={-14} y={2} n={6} /><Kid p={[50, 10, 26]} h={48} pose="stride" look={BOY} />
      {[0, 1, 2, 3, 4].map((i) => { const [x, y] = spot([-116 + i * 27, 58, 0]); return <ellipse key={i} cx={x} cy={y} rx={13} ry={7.5} fill={i % 2 ? '#EFA9AE' : '#FFE84F'} stroke={INK} /> })}<Kid p={[-88, 58, 6]} h={48} pose="stride" /></>,
  },
  {
    id: 'urban', name: 'Urban95', page: ['#3B4351', '#2F3742', '#262D37'], text: data.history[4].text, tags: data.history[4].sources,
    pop: <><Box x={-130} y={-92} w={92} d={60} h={96} t={['#5A6373', '#4B5463', '#414957']} />{[[-114, 58], [-78, 58], [-114, 18]].map(([x, z]) => <Face key={`${x}${z}`} p={poly([x, -32, z], [x + 20, -32, z], [x + 20, -32, z + 22], [x, -32, z + 22])} fill="#4B5463" />)}<Face p={poly([-78, -32, 18], [-54, -32, 18], [-54, -32, 42], [-78, -32, 42])} fill="#FFE07A" /><Face p={poly([-78, -32, 0], [-54, -32, 0], [-10, 44, 0], [-96, 44, 0])} fill="rgba(255,224,122,0.28)" />
      {Array.from({ length: 7 }, (_, i) => <Box key={i} x={-22 + i * 21} y={-44} w={21} d={6} h={42} t={['#667081', '#566071', '#4A5362']} />)}
      {Array.from({ length: 10 }, (_, i) => <Flat key={i} x={104 - i * 24} y={30} w={18} d={12} fill={i > 2 && i < 8 ? '#FFE84F' : '#7C7A5C'} />)}
      <g>{(() => { const [x, y] = spot([44, -38, 26]); return <Notes x={x - 6} y={y - 34} colour="#FFE84F" /> })()}</g><Tall p={[20, 34, 0]} h={80} /><Kid p={[-6, 44, 0]} h={52} pose="stride" /></>,
  },
]
const Book = ({ t }: { t: (typeof TEACH)[number] }) => (
  <svg className="st-book" viewBox="-270 -212 540 372" role="img" aria-label={t.name}>
    <Box x={-154} y={-112} z={-20} w={308} d={224} h={5} t={t.page} />
    {[0, 1, 2].map((i) => <Box key={i} x={-148 + i} y={-108} z={-15 + i * 4} w={296 - i * 2} d={214} h={4} />)}
    <Face p={poly([-146, -108, 0], [146, -108, 0], [146, 106, 0], [-146, 106, 0])} fill={t.page[0]} />
    <path d={`M${spot([0, -108, 0]).join()} L${spot([0, 106, 0]).join()}`} stroke={INK} strokeWidth={1.2} strokeDasharray="5 5" opacity={0.6} />
    <g className="st-pop">{t.pop}</g>
  </svg>
)
export function Teachers() {
  const [on, setOn] = useState(0)
  const t = TEACH[on]
  return (
    <div className="st-teach">
      <div className="st-open" key={t.id}><Book t={t} /></div>
      <div className="st-side">
        <Choice label="ממי" now={t.id} onPick={(id) => setOn(TEACH.findIndex((x) => x.id === id))} list={TEACH.map((x) => [x.id, x.name] as const)} />
        <Said text={t.text} tags={t.tags} />
      </div>
    </div>
  )
}

// ---------- 5. one street, four times; when it answers, every answer carries its number in the catalog
const TIMES = [['today', 'היום'], ['answers', 'העיר עונה'], ['night', 'לילה'], ['shabbat', 'שבת']] as const
const AT = [1262, 966, 676, 474, 262] // where the five stations stand along the drawing
export function Stations() {
  const [m, setM] = useState<When>('today')
  return (
    <div className="st-stations">
      <Choice label="מתי" now={m} onPick={setM} list={TIMES} />
      <div className="st-scroll" dir="rtl">
        <div className="st-long">
          <div className="st-drawn"><Street when={m} />
          {m === 'answers' && PINS.map((p) => <a key={p.n} className="st-pin" href={`#catalog/${p.n}`} style={{ left: `${(p.x / 1440) * 100}%`, top: `${(p.y / 500) * 100}%` }} aria-label={p.name}>{p.n}<span>{p.name}</span></a>)}</div>
          <ol>{data.stations.map((s, i) => <li key={s.id} style={{ left: `${(AT[i] / 1440) * 100}%` }}><b>{s.name}</b>{m === 'today' && <small>{s.childExperience}</small>}</li>)}</ol>
        </div>
      </div>
      {(m === 'night' || m === 'shabbat') && <Said text={data.history[5].text} />}
    </div>
  )
}

// ---------- 6. the eight layers: one street corner taken apart, and what each layer puts on it
const ON: Record<string, ReactNode> = {
  safety: <>{[0, 1, 2, 3, 4].map((i) => <Flat key={i} x={-46 + i * 20} y={-26} z={1} w={12} d={64} fill="#FFFEFA" />)}<Box x={-72} y={-30} w={5} d={5} h={44} t={DARK} /><Box x={-75} y={-33} z={44} w={11} d={11} h={24} t={DARK} />{(() => { const [x, y] = spot([-66, -22, 52]); return <circle cx={x - 2} cy={y - 1} r={5} fill="#7CC08A" /> })()}</>,
  orientation: <>{[[-70, -30, '#A9CFE8'], [54, 24, '#FBE58B']].map(([x, y, c]) => { const [a, b] = spot([x as number, y as number, 0]); return <g key={a} transform={`translate(${a} ${b})`}><path d="M0,0 V-34" stroke={INK} strokeWidth={4} /><path d="M-13,-40 l-3,-20 l10,8 h12 l10,-8 l-3,20 a13,13 0 0 1 -26,0 Z" fill={c as string} stroke={INK} strokeWidth={1.3} strokeLinejoin="round" /><circle cx={-5} cy={-41} r={1.8} fill={INK} /><circle cx={5} cy={-41} r={1.8} fill={INK} /></g> })}</>,
  play: <>{[0, 1, 2, 3, 4].map((i) => (i % 2 ? [-13, 13] : [0]).map((d) => <Flat key={`${i}${d}`} x={52 - i * 28} y={-12 + d} z={1} w={24} d={24} fill={i % 2 ? '#EFA9AE' : '#FFFEFA'} />))}<Kid p={[10, 2, 0]} h={52} pose="stride" /></>,
  sound: <><Low x={-66} y={-8} n={6} />{(() => { const [x, y] = spot([0, 0, 40]); return <Notes x={x - 26} y={y - 6} n={4} /> })()}</>,
  explanation: <>{Array.from({ length: 6 }, (_, i) => <Box key={i} x={-66 + i * 22} y={-10} w={22} d={5} h={44} t={i % 2 ? ROSE : WHITE} />)}{[[-34, 24], [24, 32]].map(([x, z]) => { const [a, b] = spot([x, -5, z]); return <g key={x}><circle cx={a} cy={b} r={11} fill="#FBE58B" stroke={INK} /><circle cx={a} cy={b} r={6.5} fill="#8FB0C4" stroke={INK} /></g> })}<Kid p={[30, 22, 0]} h={46} pose="up" /></>,
  community: <><Box x={-60} y={-40} w={70} d={40} h={52} /><Face p={poly([-50, 0, 18], [-6, 0, 18], [-6, 0, 42], [-50, 0, 42])} fill="#FFE07A" /><Face p={poly([-64, 0, 52], [14, 0, 52], [14, 18, 44], [-64, 18, 44])} fill={ROSE[0]} /><Tall p={[32, -6, 0]} h={66} /><Kid p={[24, 34, 0]} h={46} pose="up" /></>,
  voice: <><Box x={-44} y={-6} w={5} d={5} h={22} t={DARK} /><Box x={34} y={-6} w={5} d={5} h={22} t={DARK} /><Box x={-52} y={-6} z={18} w={98} d={5} h={46} />{[[-38, 32], [-20, 48], [-4, 28], [12, 50], [28, 36]].map(([x, z], i) => { const [a, b] = spot([x, -1, z]); return <circle key={x} cx={a} cy={b} r={5} fill={i % 2 ? '#C4473A' : '#FFE84F'} stroke={INK} /> })}<Kid p={[6, 34, 0]} h={46} pose="up" /></>,
  time: <>{(() => { const [x, y] = spot([-30, 10, 34]); const [a, b] = spot([40, -20, 34]); return <><circle cx={x} cy={y} r={21} fill="#FBE58B" stroke={INK} strokeWidth={1.2} />{[0, 45, 90, 135, 180, 225, 270, 315].map((d) => <path key={d} d="M0,-27 V-34" transform={`translate(${x} ${y}) rotate(${d})`} stroke={INK} strokeWidth={2} strokeLinecap="round" />)}<path d={`M${a + 4},${b - 23} a23,23 0 1 0 19,34 a19,19 0 0 1 -19,-34 Z`} fill="#56657D" stroke={INK} strokeWidth={1.2} /></> })()}</>,
}
export function Layers() {
  const [on, setOn] = useState(2)
  const l = data.layers[on]
  const n = data.layers.length
  return (
    <div className="st-layers">
      <svg viewBox="-190 -586 380 698" role="group" aria-label="שמונה השכבות">
        <Box x={-110} y={-90} z={-10} w={220} d={180} h={10} /><Flat x={-70} y={-90} w={90} d={180} fill="#CFC9BF" /><path d={`M${spot([100, 74, 0]).join()} L${spot([-24, 74, 0]).join()} L${spot([-24, -60, 0]).join()} L${spot([-96, -60, 0]).join()}`} fill="none" stroke={ORANGE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
        {data.layers.map((x, i) => {
          const y = -44 - i * 44 - (i > on ? 122 : 0)
          return (
            <g key={x.id} className={`st-plane${i === on ? ' is-on' : ''}`} role="button" tabIndex={0} aria-label={x.name} aria-pressed={i === on} onClick={() => setOn(i)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setOn(i))} style={{ transform: `translateY(${y}px)` }}>
              <polygon points={poly([-110, -90, 0], [110, -90, 0], [110, 90, 0], [-110, 90, 0])} fill={layerColours[x.id]} fillOpacity={i === on ? 1 : 0.55} stroke={INK} strokeWidth={i === on ? 2 : 1} strokeLinejoin="round" />
              <g className="st-on">{ON[x.id]}</g>
            </g>
          )
        })}
      </svg>
      <div className="st-side">
        <ol style={{ gridTemplateRows: `repeat(${n / 2}, auto)` }}>{data.layers.map((x, i) => <li key={x.id}><button type="button" aria-pressed={i === on} onClick={() => setOn(i)}><i style={{ background: layerColours[x.id] }} />{x.name}</button></li>)}</ol>
        <div className="st-layer"><p className="st-turn">{l.whatCityDoes}</p><Sources tags={l.basis.map((b) => b.source)} /></div>
      </div>
    </div>
  )
}

// ---------- 7. six schools: the walk to each one, drawn to one scale. A square is a hundred metres
const num = (v = '') => Number(v.replace(/[^\d.]/g, ''))
const cardOf = (s: (typeof schools)[number], re: RegExp) => s.strip.cards.find((c) => c.kind === 'measure' && re.test(c.title))
const card = (s: (typeof schools)[number], re: RegExp) => cardOf(s, re)?.big ?? '0'
const ASK = {
  walk: { name: 'כמה הולכים', of: (s: (typeof schools)[number]) => s.board.sections[2].stats![1].value },
  shade: { name: 'צל', of: (s: (typeof schools)[number]) => card(s, /צל/) },
  noise: { name: 'רעש', of: (s: (typeof schools)[number]) => card(s, /רעש/) },
  crash: { name: 'תאונות', of: (s: (typeof schools)[number]) => card(s, /תאונות/) },
}
type Ask = keyof typeof ASK
/** the way as a band of board squares: the gate at the left end, she at the right end */
function Way({ metres, k, v }: { metres: number; k: Ask; v: number }) {
  const [L, M] = [74, 0.485]
  const end = L + metres * M
  const base = (x: number) => 82 + Math.sin(x / 74) * 5
  const n = Math.ceil(metres / 100)
  const part = k === 'shade' || k === 'noise' ? v / 100 : 0
  return (
    <svg viewBox="0 0 960 124" aria-hidden="true">
      {k !== 'crash' && Array.from({ length: n }, (_, i) => {
        const [a, b] = [L + i * 100 * M, Math.min(end, L + (i + 1) * 100 * M)]
        return <g key={i}><path d={`M${a},${base(a) + 24} L${b},${base(b) + 24} v7 L${a},${base(a) + 31} Z`} fill="#DD7C86" stroke={INK} /><path d={`M${a},${base(a)} L${b},${base(b)} v24 L${a},${base(a) + 24} Z`} fill={i % 2 ? '#F5D3D6' : '#EFB4BA'} stroke={INK} strokeWidth={1.2} strokeLinejoin="round" /></g>
      })}
      {k === 'shade' && part > 0 && (() => { const w = (end - L) * part; const c = Math.max(1, Math.round(w / 34)); return <g><path d={`M${L},${base(L) + 2} ${Array.from({ length: 13 }, (_, i) => L + (w * i) / 12).map((x) => `L${x},${base(x) + 2}`).join(' ')} V${base(L + w) + 22} H${L} Z`} fill="#2F3A4A" opacity={0.3} />{Array.from({ length: c }, (_, i) => { const x = L + (w * (i + 0.5)) / c; const r = Math.min(20, w / c / 1.7); return <g key={i}><path d={`M${x},${base(x)} V${base(x) - 26}`} stroke="#8A7B69" strokeWidth={3} /><path d={`M${x - r},${base(x) - 24} a${r * 0.62},${r * 0.62} 0 0 1 ${r * 0.5},${-r * 0.9} a${r * 0.66},${r * 0.66} 0 0 1 ${r * 1.1},0 a${r * 0.6},${r * 0.6} 0 0 1 ${r * 0.4},${r * 0.9} Z`} fill="#BAD5BE" stroke={INK} strokeLinejoin="round" /></g> })}</g> })()}
      {k === 'noise' && Array.from({ length: Math.floor((end - L) / 9) }, (_, i) => { const x = L + 5 + i * 9; const loud = (x - L) / (end - L) < part; const h = loud ? 20 + ((i * 7) % 5) * 7 : 4; return <path key={i} d={`M${x},${base(x) - 6} v${-h}`} stroke={loud ? '#C4574F' : '#B2ABA0'} strokeWidth={4} strokeLinecap="round" /> })}
      {/* accidents are counted around the gate, not along the way: one mark for each */}
      {k === 'crash' && Array.from({ length: v }, (_, i) => <path key={i} transform={`translate(${96 + Math.floor(i / 5) * 21} ${20 + (i % 5) * 21}) scale(0.8)`} d="M0,-13 L3,-5 L11,-8 L7,0 L13,6 L4,6 L1,14 L-3,6 L-12,8 L-7,0 L-12,-7 L-3,-5 Z" fill="#C4473A" />)}
      {/* the school */}
      <path d={`M6,${base(20) + 24} V38 H66 V${base(20) + 24} Z`} fill="#FCFBF7" stroke={INK} strokeWidth={1.4} /><path d="M2,38 H70 V30 H2 Z" fill="#96A4B8" stroke={INK} strokeWidth={1.4} /><path d="M58,30 V8 L42,13 L58,18" fill="#FFE84F" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />{[14, 32, 50].map((x) => <rect key={x} x={x - 4} y={48} width={11} height={13} fill="#CFDDE2" stroke={INK} />)}<path d={`M28,${base(20) + 24} V76 H46 V${base(20) + 24} Z`} fill="#F0CD5C" stroke={INK} />
      {k !== 'crash' && <Person x={end + 6} y={base(end) + 20} h={66} />}
    </svg>
  )
}
export function Six() {
  const [k, setK] = useState<Ask>('walk')
  return (
    <>
      <Choice label="מה להשוות" now={k} onPick={setK} list={(Object.keys(ASK) as Ask[]).map((x) => [x, ASK[x].name] as const)} />
      <p className="st-what">{k === 'walk' ? schools[0].board.sections[2].stats![1].label : cardOf(schools[0], { shade: /צל/, noise: /רעש/, crash: /תאונות/ }[k])?.desc}</p>
      <ul className="st-six">
        {schools.map((s) => (
          <li key={s.slug}><a href={`#find/${ID_OF[s.slug]}`}><b>{s.title}</b><Way metres={num(ASK.walk.of(s))} k={k} v={num(ASK[k].of(s))} /><em>{ASK[k].of(s)}</em></a></li>
        ))}
      </ul>
    </>
  )
}

// ---------- 8. the whole city: its coast, its river, its parks and roads, and every school where it stands
const DOTS = dots as [string, string, number, number][]
const M = cityMap as unknown as { small: [number, number][][]; land: [number, number][]; river: [number, number][][]; fast: [number, number][][]; main: [number, number][][]; parks: [number, number][][]; marks: Record<string, [number, number]> }
const S = 0.072
const px = ([x, y]: [number, number]) => `${(x * S).toFixed(1)},${(y * S).toFixed(1)}`
const way = (l: [number, number][]) => `M${l.map(px).join(' L')}`
const Mark = ({ at: k, dx = 0, dy = 0, children }: { at: string; dx?: number; dy?: number; children: ReactNode }) => <g transform={`translate(${M.marks[k][0] * S + dx} ${M.marks[k][1] * S + dy})`} stroke={INK} strokeWidth={1.1} strokeLinejoin="round">{children}</g>
/** places on the sand, taken from the coast line itself, south of the river */
const BEACH = Array.from({ length: 15 }, (_, i) => 290 + i * 21).flatMap((y) => {
  for (let i = 1; i < M.land.length; i++) {
    const [a, b] = [M.land[i - 1], M.land[i]]
    const [p, q] = [a[1] * S, b[1] * S]
    if ((p - y) * (q - y) <= 0 && p !== q) { const x = (a[0] + ((b[0] - a[0]) * (y - p)) / (q - p)) * S; if (x < 300) return [[x, y]] }
  }
  return []
})
export function City() {
  const [name, setName] = useState<string | null>(null)
  const ours = new Set(Object.values(ID_OF))
  return (
    <div className="st-city">
      <svg viewBox="-128 -58 800 850" role="group" aria-label={`${DOTS.length} בתי ספר בתל אביב־יפו`}>
        <clipPath id="st-map"><rect x={-128} y={-58} width={800} height={850} rx={18} /></clipPath>
        <g clipPath="url(#st-map)">
          <rect x={-128} y={-58} width={800} height={850} fill="#CFE1E6" />
          {[[-92, 60], [-30, 150], [36, 40], [-96, 260], [-20, 330], [40, 250], [-88, 440], [-24, 500], [-96, 590], [-70, 700]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x},${y} q7,-8 14,0 t14,0 t14,0`} fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" />)}
          <path d={`${way(M.land)} Z`} fill="none" stroke="#DCEBEE" strokeWidth={52} strokeLinejoin="round" /><path className="st-foam" d={`${way(M.land)} Z`} fill="none" stroke="#fff" strokeWidth={20} strokeLinejoin="round" />
          <clipPath id="st-land"><path d={`${way(M.land)} Z`} /></clipPath>
          <path d={`${way(M.land)} Z`} fill="#D9CDB4" stroke={INK} strokeWidth={1.2} transform="translate(-6 6)" /><path d={`${way(M.land)} Z`} fill="#FBF6E8" />
          <g clipPath="url(#st-land)">{M.small.map((l, i) => <path key={i} d={way(l)} fill="none" stroke="#EEE5D3" strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />)}<path d={`${way(M.land)} Z`} fill="none" stroke="#F3DFA6" strokeWidth={17} strokeLinejoin="round" /></g>
          <path d={`${way(M.land)} Z`} fill="none" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
          {M.parks.map((p, i) => <path key={i} d={`${way(p)} Z`} fill="#D5E6D6" stroke="#A4C5AA" strokeWidth={1} />)}
          <g fill="none" strokeLinejoin="round" strokeLinecap="round">
            {M.main.map((l, i) => <path key={i} d={way(l)} stroke="#E6DDCB" strokeWidth={5} />)}
            {M.fast.map((l, i) => <path key={i} d={way(l)} stroke="#D3C8B5" strokeWidth={8} />)}{M.fast.map((l, i) => <path key={i} d={way(l)} stroke="#fff" strokeWidth={1.2} strokeDasharray="7 7" />)}
            {M.river.map((l, i) => <path key={i} d={way(l)} stroke={INK} strokeWidth={9} />)}{M.river.map((l, i) => <path key={i} d={way(l)} stroke="#CFE1E6" strokeWidth={6.6} />)}
          </g>
          {/* parasols on the sand, boats, gulls */}
          {BEACH.map(([x, y], i) => <g key={y} transform={`translate(${x + 5} ${y})`} stroke={INK} strokeWidth={0.8}><path d="M0,3 V-7" /><path d="M-7,-6 a7,7 0 0 1 14,0 Z" fill={['#EFA9AE', '#FFE84F', '#8FB0C4'][i % 3]} /></g>)}
          {[[-66, 150, 1], [22, 232, 0.8], [-84, 520, 1.1]].map(([x, y, s]) => <g key={y} transform={`translate(${x} ${y})`}><g className="st-boat"><g transform={`scale(${s})`} stroke={INK} strokeWidth={1.1} strokeLinejoin="round"><path d="M-17,0 H17 L10,9 H-11 Z" fill="#C96A35" /><path d="M0,-3 V-38 L-15,-3 Z" fill="#fff" /><path d="M3,-3 V-31 L14,-3 Z" fill="#EFA9AE" /></g></g></g>)}
          <Bird x={60} y={106} s={0.8} colour="#fff" /><Bird x={92} y={122} s={0.6} colour="#fff" /><Bird x={-40} y={410} s={0.8} colour="#fff" />
          <Mark at="park">{[[-34, -6, 10], [2, 4, 14], [34, 12, 11], [62, -8, 13]].map(([x, y, r]) => <g key={x} transform={`translate(${x} ${y})`}><path d={`M0,0 V${-r}`} stroke="#8A7B69" strokeWidth={2} /><g transform={`translate(0 ${-r})`}><Crown r={r} /></g></g>)}<path d="M-66,16 c0,-20 26,-20 26,0 c0,6 -8,10 -13,16 c-5,-6 -13,-10 -13,-16 Z" transform="translate(-10 -46)" fill="#EFA9AE" /><path d="M-70,-14 l3,7 h8 l3,-7" fill="none" /></Mark>
          <Mark at="reading"><path d="M-9,0 V-22 H15 V0 Z" fill="#fff" /><path d="M-3,-22 L-1,-62 H5 L7,-22 Z" fill="#F1ECE4" /><path d="M-1.600,-50 H5.600 L6,-42 H-2 Z" fill="#D2737D" /></Mark>
          <Mark at="marina" dx={-26} dy={8}>{[[0, 0], [-22, 13], [-4, 27]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><path d="M-9,0 H10 L6,6 H-6 Z" fill="#fff" /><path d="M0,-2 V-24 L-9,-2 Z M2,-2 V-19 L9,-2 Z" fill="#FFE84F" /></g>)}</Mark>
          <Mark at="azrieli" dx={6} dy={4}><path d="M-26,0 V-64 H-11 V0 Z" fill="#DCE6EA" /><path d="M-26,-64 l4,-4 h15 l-4,4 Z M-11,-64 l4,-4 V-3 l-4,3 Z" fill="#B4BFCE" /><path d="M-5,2 V-78 a8,3.500 0 0 1 17,0 V2 Z" fill="#DCE6EA" /><path d="M16,0 V-56 L30,-64 V-6 Z" fill="#DCE6EA" /><path d="M30,-64 L36,-54 V0 L30,-6 Z" fill="#B4BFCE" />{[-56, -46, -36, -26, -16].map((y) => <path key={y} d={`M-24,${y} h11 M-3,${y - 6} h13 M18,${y + 6} h10`} strokeWidth={0.8} />)}</Mark>
          <Mark at="jaffa" dx={-4} dy={4}><path d="M-8,0 V-32 H8 V0 Z M-6,-32 V-50 H6 V-32 Z M-7,-50 L0,-62 L7,-50 Z" fill="#F0D9A8" /><circle cy={-41} r={4} fill="#fff" /><path d="M-3.500,0 V-13 a3.500,3.500 0 0 1 7,0 V0 Z" fill="#6B645C" /></Mark>
          <text x={-74} y={402} className="st-sea">הים</text><text x={M.marks.jaffa[0] * S - 34} y={M.marks.jaffa[1] * S - 24}>יפו</text><text x={M.marks.park[0] * S + 2} y={M.marks.park[1] * S - 40}>הירקון</text>
          {[...DOTS].sort((a, b) => Number(ours.has(a[0])) - Number(ours.has(b[0]))).map(([id, n, x, y]) => (
            <a key={id} href={`#find/${id}`} aria-label={n} onPointerEnter={() => setName(n)} onPointerLeave={() => setName(null)} onFocus={() => setName(n)} onBlur={() => setName(null)}>
              <g transform={`translate(${(x * S).toFixed(1)} ${(y * S).toFixed(1)})`}><circle r={11} cy={-4} fill="transparent" /><path d="M-6,3 V-5 L0,-11 L6,-5 V3 Z" fill={ours.has(id) ? ORANGE : '#FFE84F'} stroke={INK} strokeWidth={1} strokeLinejoin="round" transform={ours.has(id) ? 'scale(1.600)' : undefined} /></g>
            </a>
          ))}
        </g>
      </svg>
      <div className="st-side">
        <p className="st-big"><b>{DOTS.length}</b> בתי ספר</p>
        <p className="st-turn" aria-live="polite">{name ?? 'בחרו אחד'}</p>
        <a className="st-act" href="#find">לחפש בשם</a>
        <a className="st-osm" href="https://www.openstreetmap.org/copyright" dir="ltr">© OpenStreetMap contributors</a>
      </div>
    </div>
  )
}
