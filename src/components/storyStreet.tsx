// The street of the third part: one long drawing from the door to the gate, in four states. Today the street is grey and silent;
// when the city answers, the answers are what has colour. What each state holds is the document's own table (data.timeModes).
import type { CSSProperties, ReactNode } from 'react'
import { Bird, Bloom, Cat, Cloud, Crown, INK, Notes, Palm, Person, Washing, Chair, pace, seat } from './art'

export type When = 'today' | 'answers' | 'night' | 'shabbat'
const G = 372 // where the houses meet the pavement
const line = { stroke: INK, strokeWidth: 1.5, strokeLinejoin: 'round' as const }

const Window = ({ x, y, w = 30, h = 34, lit }: { x: number; y: number; w?: number; h?: number; lit?: boolean }) => <g><rect x={x} y={y} width={w} height={h} fill={lit ? '#FFE07A' : 'var(--glass)'} {...line} /><path d={`M${x + 3},${y + 3} h${w / 2 - 5} q-1,${h * 0.4} ${-w / 2 + 5},${h * 0.62} Z`} fill="#fff" opacity={0.55} /><path d={`M${x + w * 0.6},${y + h - 5} l${w * 0.26},${-h * 0.6}`} stroke="#fff" strokeWidth={2} opacity={0.6} strokeLinecap="round" /><path d={`M${x + w / 2},${y} v${h} M${x},${y + h * 0.3} h${w}`} {...line} strokeWidth={0.9} fill="none" /></g>
const Balcony = ({ x, y, w }: { x: number; y: number; w: number }) => <g><rect x={x} y={y} width={w} height={16} rx={1} fill="var(--wall2)" {...line} />{Array.from({ length: Math.floor(w / 13) }, (_, i) => <path key={i} d={`M${x + 8 + i * 13},${y + 3} v10`} stroke={INK} strokeWidth={0.8} />)}</g>
const Tree = ({ x, h = 120, r = 40 }: { x: number; h?: number; r?: number }) => (
  <g><path d={`M${x},${G} C${x - 3},${G - h * 0.4} ${x + 4},${G - h * 0.6} ${x},${G - h} M${x},${G - h * 0.5} l${r * 0.55},${-r * 0.7} M${x},${G - h * 0.62} l${-r * 0.5},${-r * 0.5}`} fill="none" stroke="var(--trunk)" strokeWidth={6} strokeLinecap="round" />
    <g transform={`translate(${x} ${G - h})`}><Crown r={r * 1.06} tone={['var(--leaf)', 'var(--leaf2)', 'var(--leaf2)']} /></g></g>
)
const Car = ({ x, y = 474, c, s = 1 }: { x: number; y?: number; c: string; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><ellipse cx={52} cy={3} rx={58} ry={5} fill="#2F3A4A" opacity={0.14} /><path d="M0,-8 V-22 L10,-27 L28,-29 L42,-46 H74 L90,-29 L104,-25 V-8 Z" fill={c} {...line} /><path d="M34,-29 L45,-42 H57 V-29 Z M61,-29 V-42 H72 L83,-29 Z" fill="var(--glass)" {...line} strokeWidth={1} /><path d="M36,-31 L45,-41 H50 L40,-31 Z M63,-31 V-41 H67 V-31 Z" fill="#fff" opacity={0.7} /><path d="M33,-28 L36,-10 H60 V-29 M60,-29 L61,-10 H76 L82,-28" fill="none" stroke={INK} strokeWidth={0.9} /><path d="M50,-24 h6 M66,-24 h6" stroke={INK} strokeWidth={2} strokeLinecap="round" /><path d="M0,-13 H104" stroke="#2F3A4A" strokeWidth={3} opacity={0.22} /><path d="M0,-22 l7,-3 v7 h-7 Z" fill="#FFE9A0" {...line} strokeWidth={0.9} /><path d="M104,-23 h-6 v7 h6 Z" fill="#C4473A" {...line} strokeWidth={0.9} /><path d="M29,-31 l-5,-1 v-5 l6,1 Z" fill={c} {...line} strokeWidth={0.9} />
    {[22, 82].map((q) => <g key={q}><circle cx={q} cy={-7} r={9.5} fill="#453F39" /><circle cx={q} cy={-7} r={5.4} fill="#EFEBE3" stroke={INK} strokeWidth={0.8} />{[0, 72, 144, 216, 288].map((a) => <path key={a} d="M0,-1 V-4.600" transform={`translate(${q} -7) rotate(${a})`} stroke={INK} strokeWidth={1.3} />)}</g>)}</g>
)
const Lamp = ({ x, on }: { x: number; on: boolean }) => <g>{on && <path d={`M${x - 26},${G - 176} L${x - 84},${G + 26} H${x + 32} Z`} fill="#FFE84F" opacity={0.2} />}<path d={`M${x},${G + 6} V${G - 184} H${x - 26}`} fill="none" stroke={INK} strokeWidth={4} strokeLinejoin="round" /><rect x={x - 42} y={G - 188} width={26} height={8} rx={3} fill={on ? '#FFE84F' : '#fff'} {...line} /></g>

/** what only one state of the street holds: it fades, so it must stay mounted */
const Show = ({ on, children }: { on: boolean; children: ReactNode }) => <g className={`sr-part${on ? ' is-on' : ''}`} aria-hidden={!on}>{children}</g>

/** someone who really walks: from x to `to`, at a speed that fits the steps, and again */
const Goes = ({ x, to, y, h, who, speed, lag = 0 }: { x: number; to: number; y: number; h: number; who?: 'girl' | 'adult'; speed: number; lag?: number }) => (
  <g className="sr-goes" style={{ '--dx': `${to - x}px`, '--for': `${(Math.abs(to - x) / speed).toFixed(1)}s` } as CSSProperties}><Person x={x + lag} y={y} h={h} who={who} look={{ short: who === 'adult' }} walk={pace(h, speed)} /></g>
)

/** a child on a bicycle, nose to the left: the hip on the saddle, the hands on the bar, a foot on each pedal */
const Bike = () => (
  <g fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
    <ellipse cx={0} cy={1} rx={46} ry={4} fill="#2F3A4A" opacity={0.14} stroke="none" />
    {[-27, 25].map((x) => <g key={x}><circle cx={x} cy={-14} r={14} />{[0, 45, 90, 135].map((a) => <path key={a} d="M-13,0 H13" transform={`translate(${x} -14) rotate(${a})`} strokeWidth={0.7} />)}</g>)}
    <path d="M25,-14 L0,-14 L8,-36 Z M0,-14 L-18,-38 L8,-36 M-27,-14 L-17,-44" stroke="#C4574F" strokeWidth={3} /><path d="M-17,-44 l-6,-3 M3,-39 h11" strokeWidth={3} /><circle cx={0} cy={-14} r={3.6} fill="#fff" />
    <g stroke="none"><Person x={RIDE.x} y={RIDE.y} h={RIDE.h} pose="ride" look={{ bag: false }} /></g>
  </g>
)
const RIDE = { x: 7, y: -7, h: 74 }

export const PINS: { n: number; name: string; x: number; y: number }[] = [
  { n: 2, name: 'הקו המזמר', x: 1255, y: 408 }, { n: 5, name: 'חלון הדייר', x: 1323, y: 262 }, { n: 7, name: 'מדף ההצצה בגדר', x: 1008, y: 256 }, { n: 3, name: 'גדר האתר כספרייה', x: 908, y: 256 },
  { n: 4, name: 'הדמות בפנייה', x: 795, y: 272 }, { n: 1, name: 'קלאס ומשבצת ההמתנה', x: 508, y: 426 }, { n: 12, name: 'השער המתקפל', x: 268, y: 232 }, { n: 8, name: 'לוח הסימון בשער', x: 94, y: 214 },
]

export function Street({ when }: { when: When }) {
  const [today, answers, night, shabbat] = [when === 'today', when === 'answers', when === 'night', when === 'shabbat']
  return (
    <svg className={`sr is-${when}`} viewBox="0 0 1440 500" role="img" aria-label="רחוב אחד, מהדלת בצד ימין עד השער בצד שמאל">
      <rect className="sr-sky" width={1440} height={G + 40} />
      <Show on={night}><g><path d="M214,54 a30,30 0 1 0 26,46 a25,25 0 0 1 -26,-46 Z" fill="#FFE84F" />{[[340, 60], [470, 34], [610, 80], [760, 40], [1140, 36], [60, 110], [540, 130]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={2.2} fill="#FDFAEB" />)}</g></Show>
      <Show on={!night}><circle cx={228} cy={74} r={30} fill="#FBE58B" /></Show>
      <Show on={!night}><g><Cloud x={420} y={96} s={1.1} /><Cloud x={700} y={56} s={0.75} /><Bird x={360} y={150} s={0.9} /><Bird x={396} y={134} s={0.7} /><Bird x={1098} y={92} s={0.8} /></g></Show>
      {/* far roofs */}
      <path d={`M0,${G} V236 H70 V206 H150 V250 H330 V214 H398 V188 H452 V262 H580 V226 H652 V250 H820 V206 H872 V${G} Z M1090,${G} V180 H1160 V${G} Z`} fill="var(--farwall)" />

      {/* 1. the door */}
      <g>
        <rect x={1150} y={66} width={262} height={G - 66} fill="var(--wall)" {...line} /><path d="M1144,66 H1418 V54 H1144 Z" fill="var(--wall2)" {...line} />
        <rect x={1180} y={30} width={14} height={24} fill="#8EA2B8" {...line} /><rect x={1198} y={36} width={34} height={13} rx={6} fill="#fff" {...line} />
        {[92, 182].map((y) => <g key={y}><Window x={1172} y={y} /><Window x={1212} y={y} /><rect x={1274} y={y - 6} width={108} height={50} fill="var(--glass)" {...line} /><Balcony x={1262} y={y + 38} w={130} /></g>)}
        <Window x={1300} y={280} w={46} h={48} lit={night} />
        <path d={`M1194,${G} V256 H1248 V${G} Z`} fill="var(--door)" {...line} /><path d={`M1202,265 H1240 V305 H1202 Z M1202,314 H1240 V362 H1202 Z`} fill="none" stroke={INK} strokeWidth={0.9} /><path d="M1206,269 h13 v32 h-13 Z M1223,269 h13 v32 h-13 Z" fill="var(--glass)" stroke={INK} strokeWidth={0.8} /><path d="M1208,298 l9,-26 M1225,298 l9,-26" stroke="#fff" strokeWidth={1.4} opacity={0.7} /><circle cx={1237} cy={318} r={2.8} fill="#FFE84F" stroke={INK} /><path d="M1184,250 H1260 V242 H1184 Z" fill="var(--wall2)" {...line} />
        <Show on={answers || night}><g><rect x={1294} y={328} width={58} height={9} fill="#FBE58B" {...line} /><path d="M1306,328 q2,-15 10,-15 q8,0 9,15 Z" fill="#C4574F" /><circle cx={1336} cy={321} r={7} fill="#5F9A72" /><clipPath id="sr-win"><rect x={1301} y={281} width={44} height={47} /></clipPath><g clipPath="url(#sr-win)"><Person x={1322} y={388} h={100} who="adult" /></g><rect x={1294} y={328} width={58} height={9} fill="#FBE58B" {...line} /></g></Show>
      </g>
      {/* light and life on the house: shade under the balconies, washing, a bougainvillea */}
      {[98, 188].map((y) => <rect key={y} x={1274} y={y - 12} width={108} height={12} fill="#2F3A4A" opacity={0.16} />)}<rect x={1150} y={66} width={262} height={9} fill="#2F3A4A" opacity={0.14} />
      <path d={`M1150,${G} h-34 l34,-60 Z`} fill="#2F3A4A" opacity={0.08} />
      {[1172, 1212].map((x) => [92, 182].map((y) => <g key={`${x}${y}`}><rect x={x - 3} y={y + 34} width={36} height={6} fill="var(--wall2)" {...line} strokeWidth={1} /><path d={`M${x + 1},${y + 34} q4,-10 8,0 q4,-12 9,0 q4,-9 8,0 Z`} fill="var(--leaf)" stroke={INK} strokeWidth={0.8} /></g>))}
      <Washing a={[1278, 96]} b={[1378, 96]} s={1.7} /><Bloom x={1378} y={222} s={1.35} /><Bloom x={1284} y={132} s={0.9} />
      <g><path d="M1166,372 V300 M1160,300 h14 v16 h-14 Z" stroke={INK} strokeWidth={1.4} fill="var(--wall2)" /></g>
      <Tree x={1112} h={150} r={50} />

      {/* 2. the building site */}
      <g>
        <path d="M876,372 V150 H1068 V372" fill="var(--site)" {...line} />
        {[150, 214].map((y) => <path key={y} d={`M876,${y + 6} H1068`} {...line} />)}{[908, 956, 1004, 1048].map((x) => <path key={x} d={`M${x},150 V372`} stroke={INK} strokeWidth={0.9} />)}
        <path d="M968,150 V14 M978,150 V14 M968,24 l10,14 l-10,14 l10,14 l-10,14 l10,14 l-10,14 l10,14 M850,22 H1096 V32 H850 Z M973,0 L870,22 M973,0 L1080,22 M888,32 V92" fill="none" stroke="var(--crane)" strokeWidth={3} strokeLinejoin="round" /><rect x={876} y={92} width={24} height={16} fill="var(--wall2)" {...line} />
        {/* the fence that closes the pavement */}
        {Array.from({ length: 8 }, (_, i) => <rect key={i} x={862 + i * 27} y={268} width={27} height={G - 262} fill={answers ? ['#F5D3D6', '#EFA9AE'][i % 2] : 'var(--fence)'} {...line} className="sr-tint" />)}
        <Show on={today}><g><path d="M880,300 h54 M880,310 h38" stroke={INK} strokeWidth={2} opacity={0.4} /><path d="M1010,290 l12,20 h-24 Z" fill="#fff" {...line} /></g></Show>
        <Show on={answers}><g>
          {[[1020, 332, 13], [990, 294, 11]].map(([x, y, r]) => <g key={x}><circle cx={x} cy={y} r={r + 4} fill="#FBE58B" {...line} /><circle cx={x} cy={y} r={r - 2} fill="#8FB0C4" {...line} /></g>)}
          <rect x={872} y={300} width={72} height={46} fill="#FBE58B" {...line} /><path d="M872,323 H944" {...line} />{[878, 886, 895, 906, 914, 924, 933].map((x, i) => <g key={x}><rect x={x} y={304 + (i % 3) * 2} width={6} height={19 - (i % 3) * 2} fill={['#C96A35', '#4E7FA0', '#5F9A72'][i % 3]} /><rect x={x} y={328 + (i % 2) * 3} width={6} height={18 - (i % 2) * 3} fill={['#5F9A72', '#fff', '#C4574F'][i % 3]} /></g>)}
          <Person x={1046} y={G + 14} h={64} pose="up" />
        </g></Show>
        <Show on={shabbat}><g>{[[880, 292, -3], [930, 288, 2], [980, 293, -2], [1030, 289, 3]].map(([x, y, a], i) => <g key={x} transform={`rotate(${a} ${x} ${y})`}><rect x={x - 6} y={y} width={40} height={32} fill="#fff" {...line} />{i % 2 ? <><circle cx={x + 6} cy={y + 12} r={6} fill="#FFE07A" /><path d={`M${x},${y + 26} q12,-14 28,0 Z`} fill="#9CC3A3" /></> : <><path d={`M${x + 4},${y + 26} v-10 l9,-8 l9,8 v10 Z`} fill="#EFA9AE" /><circle cx={x + 29} cy={y + 8} r={3} fill="#4E7FA0" /></>}</g>)}</g></Show>
      </g>

      {/* 3. the garden's stone wall */}
      <Palm x={400} y={G} h={190} r={62} /><path d={`M590,${G} q10,-30 26,-34 q14,-22 34,-8 q20,-20 40,0 q22,-18 42,2 q22,-14 40,8 q20,2 26,32 Z`} fill="var(--leaf2)" {...line} />
      <Tree x={730} h={176} r={56} /><Tree x={640} h={140} r={44} />
      <g>
        {Array.from({ length: 24 }, (_, i) => {
          const row = i % 2
          const x = 604 + Math.floor(i / 2) * 18 + row * 9
          const key = answers && [3, 8, 13, 18].includes(i)
          const y = key ? 324 + row * 24 : 328 + row * 24
          return <g key={i}><rect x={x} y={y} width={18} height={24} rx={5} fill={key ? '#FFE84F' : 'var(--stone)'} {...line} className="sr-tint" /><path d={`M${x + 4},${y + 5} h${5 + (i % 3) * 2}`} stroke="#fff" strokeWidth={1.6} strokeLinecap="round" opacity={0.6} /><path d={`M${x + 5 + (i % 4)},${y + 12} l3,2 M${x + 11},${y + 17} h3 M${x + 5},${y + 18} h1`} stroke={INK} strokeWidth={0.9} strokeLinecap="round" opacity={0.55} /></g>
        })}
        <Show on={answers}><g><Notes x={650} y={304} n={4} /><g transform="translate(795 0)"><rect x={-3} y={318} width={6} height={58} fill={INK} /><circle cy={306} r={14} fill="#A9CFE8" {...line} /><path d="M-10,296 l3,-12 l7,7 l7,-7 l3,12 Z" fill="#A9CFE8" {...line} /><circle cx={-5} cy={305} r={1.8} fill={INK} /><circle cx={5} cy={305} r={1.8} fill={INK} /></g></g></Show>
        <Show on={shabbat}><g><Person x={680} y={328} h={60} pose="stride" /><Person x={738} y={328 + seat(58)} h={58} pose="sit" look={{ short: true, bag: false }} /></g></Show>
      </g>
      <Cat x={612} y={329} h={34} colour={night ? '#2b2f38' : '#6B645C'} /><Bloom x={770} y={332} s={1} />
      <Lamp x={846} on={night} />

      {/* the pavement and the road */}
      <rect y={G} width={1440} height={44} fill="var(--pave)" {...line} /><path d={`M0,${G + 44} H1440 V${G + 52} H0 Z`} fill="var(--curb)" {...line} />
      {Array.from({ length: 35 }, (_, i) => <path key={i} d={`M${20 + i * 42},${G} l-12,44`} stroke={INK} strokeWidth={0.6} opacity={0.35} />)}
      <rect y={G + 52} width={1440} height={90} fill="var(--road)" /><rect y={G + 52} width={1440} height={7} fill="#2F3A4A" opacity={0.12} />
      {[[1112, 64], [730, 74], [640, 56], [400, 60]].map(([x, r]) => <ellipse key={x} cx={x + 26} cy={G + 22} rx={r} ry={13} fill="#2F3A4A" opacity={0.1} />)}
      {/* 4. the crossing */}
      {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${394 + i * 32},${G + 54} h20 l-10,74 h-24 Z`} fill="var(--zebra)" />)}
      <g><path d={`M586,${G + 30} V244`} stroke={INK} strokeWidth={5} /><rect x={572} y={196} width={28} height={54} rx={7} fill="#453F39" /><circle cx={586} cy={211} r={8.5} fill="#C4473A" opacity={today || night ? 1 : 0.25} /><circle cx={586} cy={235} r={8.5} fill="#7CC08A" opacity={answers || shabbat ? 1 : 0.25} /></g>
      <Show on={answers || night}><g>{[0, 1, 2, 3].map((i) => <path key={i} d={`M${540 - i * 36},${G + 8} h30 l-9,27 h-30 Z`} fill={i === 3 ? '#FFE84F' : night ? '#4B4F5B' : '#EFA9AE'} {...line} />)}</g></Show>

      {/* 5. the school and its gate */}
      <g>
        <path d={`M-4,${G} V150 H196 V${G} Z`} fill="var(--wall)" {...line} /><path d="M-4,150 H204 V136 H-4 Z" fill="var(--wall2)" {...line} />{[20, 66, 112, 158].map((x) => <g key={x}><Window x={x - 6} y={172} w={34} h={30} /></g>)}<rect x={0} y={150} width={196} height={8} fill="#2F3A4A" opacity={0.14} /><Bloom x={184} y={164} s={1.2} /><path d="M176,136 V84 M176,86 l-34,10 l34,10" fill="#fff" {...line} />
        <rect x={44} y={222} width={100} height={78} fill={answers || shabbat ? '#fff' : 'var(--fence)'} {...line} className="sr-tint" />
        <Show on={answers || shabbat}><g>{[[60, 240], [82, 262], [104, 236], [124, 270], [70, 282], [96, 284], [116, 252]].map(([x, y], i) => <circle key={x} cx={x} cy={y} r={5.5} fill={i % 3 ? '#FFE84F' : '#C4473A'} {...line} strokeWidth={0.8} />)}<path d="M52,254 Q84,226 100,262 T138,244" fill="none" stroke={INK} strokeWidth={1.4} strokeDasharray="3 4" /></g></Show>
        <path d={`M204,${G} V262 h12 V${G} Z M316,${G} V262 h12 V${G} Z`} fill="var(--wall2)" {...line} />
        <Show on={!answers}><g>{Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${222 + i * 12.5},${G} V282`} stroke={INK} strokeWidth={2.4} />)}<path d={`M216,288 H316 M216,362 H316`} stroke={INK} strokeWidth={2.4} /></g></Show>
        <Show on={answers}><g>{[0, 1, 2, 3].map((i) => <path key={i} d={`M${216 + i * 25},${276 + (i % 2) * 8} L${241 + i * 25},${284 - (i % 2) * 8} V${G + 6 - (i % 2) * 4} L${216 + i * 25},${G + 2 + (i % 2) * 4} Z`} fill="#A5CDAE" fillOpacity={0.8} {...line} />)}<path d="M206,262 L330,236" stroke="#C99A2E" strokeWidth={6} strokeLinecap="round" /></g></Show>
      </g>

      {/* who is in the street */}
      <Show on={today}><g><Car x={196} c="#96A4B8" /><Car x={82} c="#C9C3B8" /><Car x={-30} c="#B7ABA0" /><Car x={612} c="#96A4B8" /><Car x={742} c="#C9C3B8" /><Car x={1200} c="#B7ABA0" /><Goes x={1096} to={890} y={G + 80} h={104} who="adult" speed={44} lag={36} /><Goes x={1096} to={890} y={G + 84} h={68} speed={44} /></g></Show>
      <Show on={answers}><g>
        {Array.from({ length: 15 }, (_, i) => <path key={i} d={`M${1216 - i * 24},${G + 16} h16 l-5,14 h-16 Z`} fill="#FFE84F" {...line} strokeWidth={0.9} />)}<Notes x={1130} y={G - 26} />
        <Person x={1226} y={G + 14} h={106} who="adult" /><Goes x={1190} to={884} y={G + 34} h={70} speed={46} />
        <Person x={446} y={G + 26} h={70} /><Person x={268} y={G + 38} h={66} pose="stride" look={{ short: true }} /><Car x={700} c="#C9C3B8" />
      </g></Show>
      <Show on={night}><g><path d={`M1216,${G + 23} H560`} stroke="#FFE84F" strokeWidth={5} strokeLinecap="round" opacity={0.75} /><Goes x={1180} to={620} y={G + 32} h={106} who="adult" speed={72} />{[16, 28, 40].map((r) => <path key={r} d={`M${904 - r * 0.7},${330 - r * 0.7} A${r},${r} 0 0 0 ${904 - r * 0.7},${330 + r * 0.7}`} fill="none" stroke="#FFE84F" strokeWidth={2} strokeLinecap="round" />)}</g></Show>
      <Show on={shabbat}><g>
        <path d={`M1040,${G + 74} q26,-22 52,0 t52,0 M960,${G + 98} l16,-26 l16,26 Z M880,${G + 84} a15,9 0 1 0 1,0`} fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        <Chair x={1262} y={G + 26} h={106} flip /><Person x={1262} y={G + 26} h={106} who="adult" pose="sit" flip /><Chair x={1404} y={G + 26} h={104} /><Person x={1404} y={G + 26} h={104} who="adult" pose="sit" look={{ short: true, grey: true }} />
        <path d={`M1284,${G - 19} H1382 V${G - 13} H1284 Z M1296,${G - 13} V${G + 22} M1370,${G - 13} V${G + 22}`} fill="#fff" stroke={INK} strokeWidth={3} /><path d={`M1320,${G - 19} v-14 h9 v14 M1344,${G - 19} a7,7 0 0 1 14,0`} fill="#EFA9AE" {...line} />
        <Person x={1010} y={G + 68} h={66} pose="up" look={{ bag: false }} /><Person x={1100} y={G + 86} h={64} pose="stride" look={{ short: true, bag: false }} />
        <g transform={`translate(470 ${G + 100}) scale(0.9)`}><Bike /></g>
      </g></Show>
    </svg>
  )
}
