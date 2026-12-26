// The things that stand in the street, each as one small isometric drawing in the catalog's language: a white slab with a side,
// one thin warm line, flat tones. The same drawing stands for the same thing in every panel.
import type { ReactElement } from 'react'

const INK = '#5B5752'
const W = 0.8
export type P = [number, number, number]
export const at = ([x, y, z]: P) => `${((x - y) * 0.866).toFixed(1)},${((x + y) * 0.5 - z).toFixed(1)}`
export const poly = (...ps: P[]) => ps.map(at).join(' ')
export type Tone = [top: string, left: string, right: string]
export const WHITE: Tone = ['#FCFBF7', '#F1ECE4', '#E4DCD1']
export const GREEN: Tone = ['#D5E6D6', '#BAD5BE', '#A4C5AA']
export const ROSE: Tone = ['#EFA9AE', '#E18890', '#D2737D']
export const YELLOW: Tone = ['#F8DF86', '#F0CD5C', '#DDB843']
export const DARK: Tone = ['#6B645C', '#575049', '#453F39']
export const GREY: Tone = ['#D6D1C8', '#C4BEB4', '#B2ABA0']
export const BLUE: Tone = ['#B4BFCE', '#96A4B8', '#7E8EA5']

export const Face = ({ p, fill }: { p: string; fill: string }) => <polygon points={p} fill={fill} stroke={INK} strokeWidth={W} strokeLinejoin="round" />
/** a box from (x, y, z), as long as w and d on the ground and h high */
export function Box({ x, y, z = 0, w, d, h, t = WHITE }: { x: number; y: number; z?: number; w: number; d: number; h: number; t?: Tone }) {
  return (
    <>
      <Face p={poly([x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h])} fill={t[1]} />
      <Face p={poly([x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h])} fill={t[2]} />
      <Face p={poly([x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h])} fill={t[0]} />
    </>
  )
}
/** a flat patch on the ground */
export const Flat = ({ x, y, z = 0, w, d, fill }: { x: number; y: number; z?: number; w: number; d: number; fill: string }) => <Face p={poly([x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z])} fill={fill} />
const Slab = ({ t = WHITE }: { t?: Tone }) => <Box x={-30} y={-22} z={-5} w={60} d={44} h={5} t={t} />
const Road = () => <><Slab /><Flat x={-30} y={-12} w={60} d={30} fill="#CFC9BF" /></>
const Post = ({ x, y, h, r = 1.6 }: { x: number; y: number; h: number; r?: number }) => {
  const [px, py] = at([x, y, 0]).split(',').map(Number)
  return <rect x={px - r} y={py - h} width={r * 2} height={h} fill={DARK[1]} stroke={INK} strokeWidth={0.5} />
}
const Tree = ({ x, y, r = 11, h = 14 }: { x: number; y: number; r?: number; h?: number }) => {
  const [px, py] = at([x, y, 0]).split(',').map(Number)
  return <><line x1={px} x2={px} y1={py} y2={py - h} stroke={INK} strokeWidth={1.8} /><circle cx={px} cy={py - h - r * 0.7} r={r} fill={GREEN[0]} stroke={INK} strokeWidth={W} /></>
}
const Car = ({ x, y, t = ROSE }: { x: number; y: number; t?: Tone }) => <><Box x={x} y={y} z={2} w={26} d={12} h={6} t={t} /><Box x={x + 6} y={y + 1} z={8} w={13} d={10} h={5} /></>

const Bike = () => (
  <g transform="translate(0 -4)" fill="none" stroke={DARK[2]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round">
    <circle cx={-13} cy={-1} r={9} fill="#fff" fillOpacity={0.700} /><circle cx={13} cy={1} r={9} fill="#fff" fillOpacity={0.700} />
    <path d="M-13,-1 L-5,-15 L8,-14 L0,0 Z M8,-14 L13,1 M8,-14 L6,-20 H11 M-5,-15 L-6,-19 M-10,-19 H-2" />
  </g>
)

const DRAW: Record<string, () => ReactElement> = {
  crossing: () => <><Road />{[-20, -10, 0, 10, 20].map((x) => <Flat key={x} x={x - 3} y={-12} w={6} d={30} fill="#FFFEFA" />)}</>,
  light: () => <><Slab /><Post x={0} y={0} h={24} /><g transform="translate(0 -44)"><rect x={-6.500} y={0} width={13} height={24} rx={2.500} fill={DARK[1]} stroke={INK} strokeWidth={W} /><circle cy={7} r={3.600} fill={ROSE[1]} /><circle cy={17} r={3.600} fill={GREEN[1]} /></g></>,
  speed: () => <><Road /></>,
  cars: () => <><Road /><Car x={-27} y={-8} t={BLUE} /><Car x={3} y={-8} t={ROSE} /></>,
  bus: () => <><Slab /><Box x={-18} y={-12} w={38} d={2.500} h={24} t={BLUE} /><Box x={-14} y={-8} z={4} w={28} d={6} h={2.500} t={YELLOW} /><Box x={-20} y={-13} z={24} w={42} d={16} h={2.500} t={ROSE} /></>,
  shop: () => <><Slab /><Box x={-20} y={-18} w={38} d={24} h={26} /><Face p={poly([-15, 6, 4], [-1, 6, 4], [-1, 6, 16], [-15, 6, 16])} fill="#D9E5EA" /><Face p={poly([4, 6, 0], [12, 6, 0], [12, 6, 16], [4, 6, 16])} fill={YELLOW[1]} /><Face p={poly([-20, 6, 23], [18, 6, 23], [18, 14, 17], [-20, 14, 17])} fill={ROSE[1]} /></>,
  garden: () => <><Slab t={GREEN} /><Tree x={-16} y={-10} /><Tree x={2} y={-14} r={9} /><Box x={6} y={2} w={9} d={9} h={12} t={YELLOW} /><Face p={poly([6, 3, 12], [6, 10, 12], [-14, 10, 0], [-14, 3, 0])} fill={ROSE[0]} /></>,
  kinder: () => <><Slab /><Box x={-20} y={-16} w={32} d={22} h={15} t={YELLOW} /><Face p={poly([-20, 6, 15], [12, 6, 15], [12, -5, 25], [-20, -5, 25])} fill={ROSE[0]} /><Face p={poly([12, 6, 15], [12, -16, 15], [12, -5, 25])} fill={YELLOW[2]} /><Face p={poly([-8, 6, 0], [0, 6, 0], [0, 6, 10], [-8, 6, 10])} fill="#fff" /><circle cx={14} cy={12} r={4} fill={GREEN[1]} stroke={INK} strokeWidth={W} /></>,
  bench: () => <><Slab /><Box x={-18} y={-8} z={16} w={36} d={2} h={6} t={DARK} /><Box x={-15} y={-6} w={3} d={9} h={8} t={GREY} /><Box x={12} y={-6} w={3} d={9} h={8} t={GREY} /><Box x={-18} y={-6} z={8} w={36} d={10} h={2.500} t={DARK} /></>,
  bollards: () => <><Slab />{[-22, -11, 0, 11, 22].map((x) => <Box key={x} x={x - 2} y={6} w={4} d={4} h={13} t={DARK} />)}</>,
  lamp: () => <><Slab /><Post x={0} y={4} h={48} /><path d="M0,-44 H16 V-41 H0" fill={DARK[1]} stroke={INK} strokeWidth={W} /><path d="M9,-41 L-2,2 H26 L16,-41 Z" fill="#FFE84F" opacity={0.45} /></>,
  fence: () => <><Slab />{[-26, -19, -12, -5, 2, 9, 16, 23].map((x) => <Box key={x} x={x} y={0} w={2.400} d={2} h={20} t={GREY} />)}<Box x={-28} y={0.500} z={14} w={56} d={1.500} h={2} t={GREY} /></>,
  site: () => <><Slab /><Box x={-22} y={-18} w={20} d={16} h={14} t={GREY} /><line x1={14} x2={14} y1={2} y2={-52} stroke={YELLOW[2]} strokeWidth={3} /><path d="M-24,-50 H28 M14,-58 L-22,-50 M14,-58 L27,-50 M14,-58 V-50 M-14,-50 V-34" fill="none" stroke={INK} strokeWidth={1.1} /><path d="M-24,-51.500 H28 V-48.500 H-24 Z" fill={YELLOW[1]} stroke={INK} strokeWidth={0.600} /><Box x={-28} y={12} w={56} d={2} h={14} t={ROSE} /></>,
  quiet: () => <><Slab /><Box x={-28} y={-10} w={56} d={8} h={24} /></>,
  cameras: () => <><Slab /><Post x={0} y={4} h={44} /><g transform="translate(0 -44)"><path d="M-2,2 L-20,8 L-17,17 L2,11 Z" fill="#fff" stroke={INK} strokeWidth={W} strokeLinejoin="round" /><circle cx={-18.500} cy={12.500} r={3.400} fill={DARK[2]} /></g></>,
  defib: () => <><Slab /><Box x={-9} y={-6} w={18} d={9} h={34} /><path transform="translate(-4 -14)" d="M0,8 L-7,1 C-10,-4 -3,-8 0,-3 C3,-8 10,-4 7,1 Z" fill={ROSE[2]} stroke={INK} strokeWidth={0.600} /></>,
  fountains: () => <><Slab /><Box x={-6} y={-6} w={12} d={12} h={22} t={GREY} /><Box x={-9} y={-9} z={22} w={18} d={18} h={4} t={BLUE} /><path d="M0,-27 C1,-40 13,-40 14,-26" fill="none" stroke="#4E7FA0" strokeWidth={2.200} strokeLinecap="round" /></>,
  shelters: () => <><Slab /><Box x={-20} y={-14} w={36} d={24} h={20} t={GREY} /><Face p={poly([-14, 10, 0], [-4, 10, 0], [-4, 10, 13], [-14, 10, 13])} fill={DARK[1]} /><path transform="translate(1 -1)" d="M0,-9 L6,-7 V-1 C6,3 3,5 0,6.500 C-3,5 -6,3 -6,-1 V-7 Z" fill="#3E8E6B" stroke={INK} strokeWidth={0.600} /></>,
  scooters: () => <><Slab />{[-12, 10].map((x) => <g key={x} transform={`translate(${x} ${x / 3})`} fill="none" stroke={DARK[1]} strokeWidth={2.200} strokeLinecap="round" strokeLinejoin="round"><path d="M-9,4 H7 L3,-24 M-2,-24 H7" /><circle cx={-9} cy={6} r={3} fill="#fff" strokeWidth={1.600} /><circle cx={8} cy={6} r={3} fill="#fff" strokeWidth={1.600} /></g>)}</>,
  bikeshare: () => <><Slab /><Box x={-24} y={4} w={48} d={4} h={4} t={GREEN} /><Bike /></>,
  bike: () => <><Slab /><Flat x={-30} y={-9} w={60} d={18} fill={GREEN[1]} /><Bike /></>,
  transit: () => <><Slab /><Flat x={-30} y={-13} w={60} d={26} fill={YELLOW[0]} /><Box x={-19} y={-8} z={3} w={40} d={15} h={17} t={BLUE} />{[-15, -3, 9].map((x) => <Face key={x} p={poly([x, 7, 9], [x + 9, 7, 9], [x + 9, 7, 17], [x, 7, 17])} fill="#fff" />)}</>,
  shade: () => <><Slab /><Face p={poly([-6, 6, 0], [30, 6, 0], [30, -18, 0], [-6, -18, 0])} fill="#A9ADB2" /><Box x={-24} y={-18} w={22} d={24} h={36} /></>,
  noise: () => <><Slab t={['#F3C9C4', '#E8AAA5', '#DD918C']} /><Car x={-24} y={-8} />{[8, 14, 20].map((r) => <path key={r} transform="translate(14 -10)" d={`M${r * 0.5},${-r} A${r},${r} 0 0 1 ${r},${r * 0.35}`} fill="none" stroke="#C4473A" strokeWidth={1.800} strokeLinecap="round" />)}</>,
  accidents: () => <><Road /><Car x={-27} y={-8} t={BLUE} /><path transform="translate(17 -8) scale(1.100)" d="M0,-13 L3,-4 L12,-6 L5,0 L11,8 L2,5 L-2,13 L-4,4 L-13,5 L-6,-1 L-11,-9 L-3,-5 Z" fill="#C4473A" stroke={INK} strokeWidth={0.700} strokeLinejoin="round" /></>,
  risk: () => <><Road /><path d="M0,-36 L20,-3 H-20 Z" fill="#C96A35" stroke={INK} strokeWidth={W} strokeLinejoin="round" /><path d="M0,-26 V-14" stroke="#fff" strokeWidth={3.400} strokeLinecap="round" /><circle cy={-8.500} r={2} fill="#fff" /></>,
  danger: () => <><Slab /><Box x={-20} y={-14} w={34} d={22} h={30} t={GREY} /><path d="M-14,-26 L-9,-14 L-15,-8 L-8,4" fill="none" stroke={DARK[2]} strokeWidth={1.800} /></>,
  trees: () => <><Slab /><Tree x={-18} y={4} r={12} /><Tree x={-2} y={-14} r={10} /><Tree x={14} y={2} r={13} /></>,
  boundary: () => <><Slab /><polygon points={poly([-22, -15, 0], [22, -15, 0], [22, 15, 0], [-22, 15, 0])} fill="none" stroke={DARK[2]} strokeWidth={1.800} strokeDasharray="5 3" /><Box x={-9} y={-8} w={18} d={14} h={13} t={BLUE} /></>,
  rings: () => <><Slab />{[24, 15, 7].map((r) => <ellipse key={r} rx={r * 1.200} ry={r * 0.690} fill="none" stroke="#6F7F98" strokeWidth={1.400} />)}<circle r={2.500} fill="#C96A35" /></>,
  walk: () => <><Slab /><polyline points={poly([-25, 12, 0], [-4, 12, 0], [-4, -10, 0], [20, -10, 0])} fill="none" stroke="#C96A35" strokeWidth={4.500} strokeLinejoin="round" strokeLinecap="round" /><Box x={14} y={-17} w={13} d={12} h={11} t={BLUE} /></>,
  routes: () => <><Slab /><g fill="none" stroke="#C96A35" strokeLinecap="round" strokeLinejoin="round"><polyline points={poly([-26, 16, 0], [-6, 16, 0], [-6, -2, 0], [18, -2, 0])} strokeWidth={5} /><polyline points={poly([-26, -14, 0], [-6, -14, 0], [-6, -2, 0])} strokeWidth={2.200} /><polyline points={poly([8, 18, 0], [8, -2, 0])} strokeWidth={1.300} /></g><Box x={15} y={-9} w={12} d={12} h={11} t={BLUE} /></>,
  fastcross: () => <><Road />{[-20, -10, 0, 10, 20].map((x) => <Flat key={x} x={x - 3} y={-12} w={6} d={30} fill="#FFFEFA" />)}<ellipse cy={1} rx={33} ry={19} fill="none" stroke="#C4473A" strokeWidth={3} /></>,
  business: () => <><Slab />{[-26, -4].map((x) => <g key={x}><Box x={x} y={-14} w={22} d={18} h={20} /><Face p={poly([x, 4, 18], [x + 22, 4, 18], [x + 22, 11, 13], [x, 11, 13])} fill="#5FA3A0" /></g>)}</>,
  closed: () => <><Slab /><Box x={-20} y={-18} w={38} d={24} h={26} t={GREY} />{[4, 8, 12, 16, 20].map((z) => <path key={z} d={`M${at([-16, 6, z])} L${at([14, 6, z])}`} stroke={INK} strokeWidth={1} />)}</>,
  night: () => <><Slab t={['#4A4358', '#3B3547', '#2F2A39']} /><Box x={-20} y={-14} w={30} d={20} h={22} t={['#6A6180', '#574F6B', '#474057']} /><Face p={poly([-12, 6, 0], [-3, 6, 0], [-3, 6, 13], [-12, 6, 13])} fill="#FFE84F" /><path d="M26,-50 A10,10 0 1 0 34,-34 A8,8 0 0 1 26,-50 Z" fill="#FFE84F" stroke={INK} strokeWidth={0.600} /></>,
  police: () => <><Slab /><Box x={-20} y={-14} w={36} d={22} h={22} t={BLUE} /><Face p={poly([-10, 8, 0], [0, 8, 0], [0, 8, 12], [-10, 8, 12])} fill="#fff" /><Box x={-6} y={-6} z={22} w={8} d={6} h={4} t={['#4E7FA0', '#3F6B8A', '#345A75']} /></>,
  measure: () => <><Slab /><path d={`M${at([-24, 10, 0])} L${at([24, 10, 0])}`} stroke={ROSE[2]} strokeWidth={2} /><path d={`M${at([-24, 5, 0])} L${at([-24, 15, 0])} M${at([24, 5, 0])} L${at([24, 15, 0])}`} stroke={ROSE[2]} strokeWidth={2} /></>,
}
/** one thing of the street */
export function Thing({ kind, kmh }: { kind: string; kmh?: number }) {
  const Draw = DRAW[kind] ?? DRAW.quiet
  return (
    <svg className="thing" viewBox="-52 -60 104 94" aria-hidden="true">
      <Draw />
      {kind === 'speed' && <><Post x={0} y={-6} h={22} /><circle cy={-36} r={15} fill="#fff" stroke="#C4473A" strokeWidth={5} /><text y={-30.500} textAnchor="middle" fontSize={15.5} fontWeight={700} fill="#2F2C2A">{kmh}</text></>}
    </svg>
  )
}

/** the four ways to read a school: small signs for the squares that switch between them */
export const TAB_SIGN: Record<string, ReactElement> = {
  layers: <g>{['#E8E2D6', '#A9CFE8', '#FFE84F', '#F47B5C'].map((c, i) => <path key={c} d="M0,-7 L19,0 L0,7 L-19,0 Z" transform={`translate(0 ${9 - i * 5.5})`} fill={c} stroke={INK} strokeWidth={1.1} strokeLinejoin="round" />)}</g>,
  think: <g transform="translate(0 4) scale(0.52)"><Slab /><Box x={-12} y={-8} w={16} d={16} h={16} t={YELLOW} /><Post x={16} y={-8} h={26} /></g>,
  data: <g transform="translate(0 15)">{[-18, -6, 6].map((x, i) => <g key={x}><rect x={x} y={-[12, 24, 18][i]} width={9} height={[12, 24, 18][i]} fill={['#fff', '#E0A33A', '#C96A35'][i]} stroke={INK} strokeWidth={1.1} /></g>)}<line x1={-22} x2={20} stroke={INK} strokeWidth={1.3} /></g>,
  around: <g transform="translate(0 4)">{[20, 12].map((r) => <ellipse key={r} rx={r} ry={r * 0.6} fill={r > 15 ? '#fff' : 'none'} stroke={INK} strokeWidth={1.1} />)}<g transform="translate(0 2) scale(0.3)"><Box x={-11} y={-11} w={22} d={22} h={22} t={BLUE} /></g></g>,
  all: <g transform="translate(0 2)">{[[-11, -6], [11, -6], [-11, 8], [11, 8]].map(([x, y], i) => <g key={i} transform={`translate(${x} ${y}) scale(0.3)`}><Box x={-14} y={-14} w={28} d={28} h={10} t={[YELLOW, GREEN, ROSE, WHITE][i]} /></g>)}</g>,
}
