// The street of the third part: one long drawing from the door to the gate, in four states. Today the street is grey and silent;
// when the city answers, the answers are what has colour. What each state holds is the document's own table (data.timeModes).
import type { CSSProperties, ReactNode } from 'react'
import { Bird, Bloom, Cat, Cloud, Crown, INK, Notes, Palm, Person, Washing, Chair, pace, seat } from './art'

export type When = 'today' | 'answers' | 'night' | 'shabbat'
const G = 372 // where the houses meet the pavement
// one scale for the whole street: a metre is 62 units. An adult is 1.70, the girl 1.10, a car 4.30 long and 1.45 high, a floor about 2.70
const M = 62
const line = { stroke: INK, strokeWidth: 1.5, strokeLinejoin: 'round' as const }

const Window = ({ x, y, w = 30, h = 34, lit }: { x: number; y: number; w?: number; h?: number; lit?: boolean }) => <g><rect x={x} y={y} width={w} height={h} fill={lit ? '#FFE07A' : 'var(--glass)'} {...line} /><path d={`M${x + 3},${y + 3} h${w / 2 - 5} q-1,${h * 0.4} ${-w / 2 + 5},${h * 0.62} Z`} fill="#fff" opacity={0.55} /><path d={`M${x + w * 0.6},${y + h - 5} l${w * 0.26},${-h * 0.6}`} stroke="#fff" strokeWidth={2} opacity={0.6} strokeLinecap="round" /><path d={`M${x + w / 2},${y} v${h} M${x},${y + h * 0.3} h${w}`} {...line} strokeWidth={0.9} fill="none" /></g>
const Balcony = ({ x, y, w }: { x: number; y: number; w: number }) => <g>{Array.from({ length: Math.floor(w / 13) }, (_, i) => <path key={i} d={`M${x + 8 + i * 13},${y} v50`} stroke={INK} strokeWidth={1.4} />)}<path d={`M${x + 2},${y + 50} V${y} H${x + w - 2} V${y + 50}`} fill="none" {...line} strokeWidth={2.4} /><rect x={x - 6} y={y + 50} width={w + 12} height={12} fill="var(--wall2)" {...line} /></g>
const Tree = ({ x, h = 120, r = 40 }: { x: number; h?: number; r?: number }) => (
  <g><path d={`M${x},${G} C${x - 3},${G - h * 0.4} ${x + 4},${G - h * 0.6} ${x},${G - h} M${x},${G - h * 0.5} l${r * 0.55},${-r * 0.7} M${x},${G - h * 0.62} l${-r * 0.5},${-r * 0.5}`} fill="none" stroke="var(--trunk)" strokeWidth={6} strokeLinecap="round" />
    <g transform={`translate(${x} ${G - h})`}><Crown r={r * 1.06} tone={['var(--leaf)', 'var(--leaf2)', 'var(--leaf2)']} /></g></g>
)
/** a family car from the side, nose to the left, drawn in metres and stood on its wheels at y */
const Car = ({ x, y = 476, c }: { x: number; y?: number; c: string }) => (
  <g transform={`translate(${x} ${y}) scale(${M} ${-M})`} strokeLinejoin="round" strokeLinecap="round">
    <ellipse cx={2.15} cy={0} rx={2.35} ry={0.09} fill="#2F3A4A" opacity={0.16} />
    <path d="M0.03,0.27 C-0.03,0.5 -0.01,0.7 0.14,0.77 C0.45,0.88 0.8,0.92 1.12,0.95 C1.35,1.15 1.58,1.35 1.78,1.41 C2.2,1.48 2.8,1.47 3.06,1.41 C3.35,1.3 3.6,1.1 3.78,0.98 L4.18,0.93 C4.31,0.85 4.33,0.55 4.27,0.27 Z" fill={c} stroke={INK} strokeWidth={0.026} />
    <path d="M0.02,0.42 L0.03,0.27 H4.27 L4.29,0.42 Z" fill="#2F3A4A" opacity={0.3} />
    <path d="M1.3,0.96 C1.5,1.15 1.68,1.29 1.84,1.34 L2.32,1.38 V0.96 Z M2.42,0.96 V1.38 L2.98,1.34 C3.2,1.25 3.4,1.1 3.54,0.96 Z" fill="var(--glass)" stroke={INK} strokeWidth={0.018} />
    <path d="M1.98,0.97 v0.13 h0.17 v-0.13 M2.86,0.97 v0.13 h0.17 v-0.13" fill={INK} opacity={0.4} />
    <path d="M1.52,0.99 L1.86,1.31 H2.02 L1.72,0.99 Z M2.54,0.99 L2.72,1.34 H2.86 L2.7,0.99 Z" fill="#fff" opacity={0.6} />
    <path d="M1.24,0.93 C1.18,0.75 1.2,0.55 1.26,0.42 H2.37 V0.96 M2.37,0.42 H3.02 C3.1,0.62 3.4,0.72 3.52,0.94" fill="none" stroke={INK} strokeWidth={0.015} />
    <path d="M2.08,0.83 h0.17 M3.04,0.84 h0.17" stroke={INK} strokeWidth={0.04} /><path d="M0.4,0.77 C1.4,0.88 2.6,0.88 3.9,0.85" fill="none" stroke="#fff" strokeWidth={0.03} opacity={0.45} />
    <path d="M0.04,0.72 C0.12,0.77 0.26,0.8 0.36,0.8 C0.36,0.7 0.24,0.64 0.02,0.62 Z" fill="#FFE9A0" stroke={INK} strokeWidth={0.016} /><path d="M4.27,0.86 H4.04 V0.68 H4.3 Z" fill="#C4473A" stroke={INK} strokeWidth={0.016} />
    <path d="M1.42,0.97 l-0.13,0.03 v0.11 l0.17,-0.02 Z" fill={c} stroke={INK} strokeWidth={0.018} />
    {[0.85, 3.42].map((q) => <g key={q}><path d={`M${q - 0.4},0.27 a0.4,0.4 0 0 0 0.8,0 Z`} fill="#453F39" /><circle cx={q} cy={0.32} r={0.32} fill="#453F39" /><circle cx={q} cy={0.32} r={0.2} fill="#EFEBE3" stroke={INK} strokeWidth={0.016} />{[0, 72, 144, 216, 288].map((a) => <path key={a} d="M0,0.04 V0.17" transform={`translate(${q} 0.32) rotate(${a})`} stroke={INK} strokeWidth={0.035} />)}</g>)}
  </g>
)
const Lamp = ({ x, on }: { x: number; on: boolean }) => <g>{on && <path d={`M${x - 26},${G - 228} L${x - 84},${G + 26} H${x + 32} Z`} fill="#FFE84F" opacity={0.2} />}<path d={`M${x},${G + 6} V${G - 236} H${x - 26}`} fill="none" stroke={INK} strokeWidth={4} strokeLinejoin="round" /><rect x={x - 42} y={G - 240} width={26} height={8} rx={3} fill={on ? '#FFE84F' : '#fff'} {...line} /></g>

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
      <Show on={!night}><g><Cloud x={540} y={92} s={0.9} /><Cloud x={700} y={56} s={0.75} /><Bird x={282} y={168} s={0.9} /><Bird x={308} y={150} s={0.7} /><Bird x={1098} y={92} s={0.8} /></g></Show>
      {/* far roofs */}
      <path d={`M0,${G} V236 H70 V206 H150 V250 H330 V214 H398 V188 H452 V262 H580 V226 H652 V250 H820 V206 H872 V${G} Z M1090,${G} V180 H1160 V${G} Z`} fill="var(--farwall)" />

      {/* 1. the door */}
      <g>
        <rect x={1150} y={50} width={262} height={G - 50} fill="var(--wall)" {...line} /><path d="M1144,50 H1418 V38 H1144 Z" fill="var(--wall2)" {...line} />
        <rect x={1180} y={6} width={18} height={32} fill="#8EA2B8" {...line} /><rect x={1202} y={18} width={52} height={20} rx={9} fill="#fff" {...line} />
        <Window x={1168} y={92} w={58} h={74} /><rect x={1250} y={74} width={148} height={130} fill="var(--glass)" {...line} /><path d="M1324,74 V204" {...line} strokeWidth={1.2} /><path d="M1258,196 L1290,82 h16 L1274,196 Z" fill="#fff" opacity={0.35} />
        <Window x={1300} y={280} w={46} h={48} lit={night} />
        <path d={`M1194,${G} V256 H1248 V${G} Z`} fill="var(--door)" {...line} /><path d={`M1202,265 H1240 V305 H1202 Z M1202,314 H1240 V362 H1202 Z`} fill="none" stroke={INK} strokeWidth={0.9} /><path d="M1206,269 h13 v32 h-13 Z M1223,269 h13 v32 h-13 Z" fill="var(--glass)" stroke={INK} strokeWidth={0.8} /><path d="M1208,298 l9,-26 M1225,298 l9,-26" stroke="#fff" strokeWidth={1.4} opacity={0.7} /><circle cx={1237} cy={318} r={2.8} fill="#FFE84F" stroke={INK} /><path d="M1184,250 H1260 V242 H1184 Z" fill="var(--wall2)" {...line} />
        <Show on={answers || night}><g><rect x={1294} y={328} width={58} height={9} fill="#FBE58B" {...line} /><path d="M1306,328 q2,-15 10,-15 q8,0 9,15 Z" fill="#C4574F" /><circle cx={1336} cy={321} r={7} fill="#5F9A72" /><clipPath id="sr-win"><rect x={1301} y={281} width={44} height={47} /></clipPath><g clipPath="url(#sr-win)"><Person x={1322} y={388} h={100} who="adult" /></g><rect x={1294} y={328} width={58} height={9} fill="#FBE58B" {...line} /></g></Show>
      </g>
      {/* light and life on the house: shade under the balconies, washing, a bougainvillea */}
      <rect x={1250} y={74} width={148} height={14} fill="#2F3A4A" opacity={0.16} /><rect x={1250} y={216} width={148} height={10} fill="#2F3A4A" opacity={0.14} /><rect x={1150} y={50} width={262} height={9} fill="#2F3A4A" opacity={0.14} />
      <path d={`M1150,${G} h-34 l34,-60 Z`} fill="#2F3A4A" opacity={0.08} />
      <rect x={1162} y={166} width={70} height={8} fill="var(--wall2)" {...line} strokeWidth={1} />{[1168, 1186, 1204].map((x) => <path key={x} d={`M${x},166 q5,-15 11,0 q5,-18 11,0 Z`} fill="var(--leaf)" stroke={INK} strokeWidth={0.8} />)}
      <Washing a={[1254, 92]} b={[1394, 92]} s={2.4} /><Balcony x={1244} y={154} w={160} /><Bloom x={1386} y={206} s={1.35} /><Bloom x={1262} y={158} s={1} />
      <g><path d="M1166,372 V300 M1160,300 h14 v16 h-14 Z" stroke={INK} strokeWidth={1.4} fill="var(--wall2)" /></g>
      <Tree x={1112} h={196} r={54} />

      {/* 2. the building site */}
      <g>
        <path d="M876,372 V204 H1068 V372" fill="var(--site)" {...line} />{[882, 940, 998, 1050].map((x) => <g key={x}><rect x={x} y={134} width={12} height={238} fill="var(--site)" {...line} /><path d={`M${x + 3},134 v-16 M${x + 9},134 v-16`} stroke={INK} strokeWidth={1.2} /></g>)}<rect x={866} y={194} width={212} height={13} fill="var(--wall2)" {...line} />
        <path d="M968,194 V14 M978,194 V14 M968,24 l10,14 l-10,14 l10,14 l-10,14 l10,14 l-10,14 l10,14 l-10,14 l10,14 M850,22 H1096 V32 H850 Z M973,0 L870,22 M973,0 L1080,22 M888,32 V92" fill="none" stroke="var(--crane)" strokeWidth={3} strokeLinejoin="round" /><rect x={876} y={92} width={24} height={16} fill="var(--wall2)" {...line} />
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
      <Palm x={400} y={G} h={248} r={74} /><path d={`M590,${G} q10,-30 26,-34 q14,-22 34,-8 q20,-20 40,0 q22,-18 42,2 q22,-14 40,8 q20,2 26,32 Z`} fill="var(--leaf2)" {...line} />
      <Tree x={730} h={226} r={62} /><Tree x={640} h={176} r={50} />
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
        <path d={`M-4,${G} V150 H196 V${G} Z`} fill="var(--wall)" {...line} /><path d="M-4,150 H204 V136 H-4 Z" fill="var(--wall2)" {...line} />{[10, 72, 134].map((x) => <g key={x}><Window x={x} y={166} w={50} h={46} /></g>)}<rect x={0} y={150} width={196} height={8} fill="#2F3A4A" opacity={0.14} /><Bloom x={184} y={164} s={1.2} /><path d="M176,136 V84 M176,86 l-34,10 l34,10" fill="#fff" {...line} />
        <rect x={44} y={222} width={100} height={78} fill={answers || shabbat ? '#fff' : 'var(--fence)'} {...line} className="sr-tint" />
        <Show on={answers || shabbat}><g>{[[60, 240], [82, 262], [104, 236], [124, 270], [70, 282], [96, 284], [116, 252]].map(([x, y], i) => <circle key={x} cx={x} cy={y} r={5.5} fill={i % 3 ? '#FFE84F' : '#C4473A'} {...line} strokeWidth={0.8} />)}<path d="M52,254 Q84,226 100,262 T138,244" fill="none" stroke={INK} strokeWidth={1.4} strokeDasharray="3 4" /></g></Show>
        <path d={`M204,${G} V262 h12 V${G} Z M316,${G} V262 h12 V${G} Z`} fill="var(--wall2)" {...line} />
        <Show on={!answers}><g>{Array.from({ length: 8 }, (_, i) => <path key={i} d={`M${222 + i * 12.5},${G} V282`} stroke={INK} strokeWidth={2.4} />)}<path d={`M216,288 H316 M216,362 H316`} stroke={INK} strokeWidth={2.4} /></g></Show>
        <Show on={answers}><g>{[0, 1, 2, 3].map((i) => <path key={i} d={`M${216 + i * 25},${276 + (i % 2) * 8} L${241 + i * 25},${284 - (i % 2) * 8} V${G + 6 - (i % 2) * 4} L${216 + i * 25},${G + 2 + (i % 2) * 4} Z`} fill="#A5CDAE" fillOpacity={0.8} {...line} />)}<path d="M206,262 L330,236" stroke="#C99A2E" strokeWidth={6} strokeLinecap="round" /></g></Show>
      </g>

      {/* who is in the street */}
      <Show on={today}><g><Car x={96} c="#96A4B8" /><Car x={-186} c="#C9C3B8" /><Car x={598} c="#C9C3B8" /><Car x={1160} c="#B7ABA0" /><Goes x={1096} to={890} y={G + 80} h={104} who="adult" speed={44} lag={36} /><Goes x={1096} to={890} y={G + 84} h={68} speed={44} /></g></Show>
      <Show on={answers}><g>
        {Array.from({ length: 15 }, (_, i) => <path key={i} d={`M${1216 - i * 24},${G + 16} h16 l-5,14 h-16 Z`} fill="#FFE84F" {...line} strokeWidth={0.9} />)}<Notes x={1130} y={G - 26} />
        <Person x={1226} y={G + 14} h={106} who="adult" /><Goes x={1190} to={884} y={G + 34} h={70} speed={46} />
        <Person x={446} y={G + 26} h={70} /><Person x={268} y={G + 38} h={66} pose="stride" look={{ short: true }} /><Car x={606} c="#C9C3B8" />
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
