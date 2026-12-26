// The drawing kit of "איך הגענו לכאן": people who walk, streets in the catalog's isometric, and a street in true perspective.
// Everything is drawn here, for this page: warm-grey line, flat tones, and the catalog's own two figures.
import type { CSSProperties, ReactNode } from 'react'
import { Box, DARK, Face, Flat, GREEN, GREY, ROSE, WHITE, YELLOW, at, poly, type P, type Tone } from './Things'

export const INK = '#5B5752'
export const ORANGE = '#C96A35'
export const spot = (p: P) => at(p).split(',').map(Number) as [number, number]

export type Look = { short?: boolean; bag?: boolean; grey?: boolean }
export type Pose = 'stand' | 'stride' | 'sit' | 'ride' | 'up' | 'show'
/** the catalog's own two figures (public/illustrations/child-catalog.svg): the child in one ochre, the adult in one grey.
 *  What is drawn inside them is a shade of that same colour, never another one: [body, far side, dark, light] */
const TONE = { girl: ['#E0A33A', '#CD9230', '#B67A20', '#F0C678'], adult: ['#BFB7AA', '#AEA598', '#8F867A', '#DDD7CC'] } as const
/** the joints: thigh, shin, upper arm, forearm, for the near side and the far one. Forward (left) is plus; `lean` tips the body */
const POSES: Record<Pose, { n: [number, number, number, number]; f: [number, number, number, number]; lean?: number }> = {
  stand: { n: [6, -7, 13, -11], f: [-3, 0, -8, 12] },
  stride: { n: [23, -7, -22, 14], f: [-17, -13, 22, 16] },
  sit: { n: [86, -86, 34, 32], f: [80, -78, 26, 34] },
  ride: { n: [74, -68, 58, 14], f: [38, -60, 54, 16], lean: -14 },
  up: { n: [6, -7, 138, 16], f: [-3, 0, -8, 12] },
  show: { n: [6, -7, 104, 14], f: [-3, 0, -8, 12] },
}
const [THIGH, SHIN, HIP] = [23.4, 24, -52.4]
const reach = (a: number, b: number) => THIGH * Math.cos((a * Math.PI) / 180) + SHIN * Math.cos(((a + b) * Math.PI) / 180)
/** how far under the standing hip the hip of a pose is, so that the lower foot always stands on the ground */
const drop = (p: Pose) => THIGH + SHIN - Math.max(reach(POSES[p].n[0], POSES[p].n[1]), reach(POSES[p].f[0], POSES[p].f[1]))
/** seconds for two steps, so that the feet of a walker `h` high do not slide at `speed` units a second */
export const pace = (h: number, speed: number) => (0.74 * h) / speed
/** the height of the seat under someone `h` high who sits with the feet on the ground */
export const seat = (h: number) => (h * (-HIP - drop('sit') - 4)) / 100
/** the catalog's figure, a hundred units high, feet at 0,0, facing left. `walk` is the seconds of two steps: only who moves walks */
export function Person({ x = 0, y = 0, h, who = 'girl', walk, pose = 'stand', flip, look = {} }: { x?: number; y?: number; h: number; who?: 'girl' | 'adult'; walk?: number; pose?: Pose; flip?: boolean; look?: Look }) {
  const [body, far, dark, light] = TONE[who]
  const child = who === 'girl'
  const bag = look.bag ?? child
  const p = POSES[pose]
  const turn = (a: number) => (walk ? undefined : `rotate(${a})`)
  const bar = (c: string, w: number, l: number) => <path d={`M0,0 V${l}`} stroke={c} strokeWidth={w} strokeLinecap="round" />
  const Leg = ({ side }: { side: 'n' | 'f' }) => {
    const near = side === 'n'
    const c = near ? body : far
    return (
      <g transform={`translate(${near ? 0.4 : 4} ${HIP})`}><g className={`art-thigh is-${side}`} transform={turn(p[side][0])}>
        <g transform={`translate(0 ${THIGH})`}><g className={`art-shin is-${side}`} transform={turn(p[side][1])}>
          {bar(c, 5.7, SHIN)}
          {child && <path d={`M-2.600,${SHIN - 5.5} h5.200 M-2.600,${SHIN - 3} h5.200`} stroke={near ? light : body} strokeWidth={0.9} />}
          <path d={`M2.700,${SHIN - 1} C3.400,${SHIN + 2.500} 3,${SHIN + 4.900} 2,${SHIN + 4.900} H-8.600 C-9.600,${SHIN + 2.600} -5,${SHIN + 2} -2.800,${SHIN - 1} Z`} fill={near ? dark : far} />
          <path d={`M2.200,${SHIN + 4.500} H-8.600 M-4.600,${SHIN + 1.400} l1.500,1.400`} stroke={light} strokeWidth={0.9} strokeLinecap="round" />
        </g></g>
        {bar(c, 7.9, THIGH)}
        {/* the hem of the shorts, or the crease of the trousers */}
        {child ? <path d={`M-3.900,${THIGH - 6} q3.900,1.400 7.800,0`} fill="none" stroke={dark} strokeWidth={0.9} opacity={near ? 0.8 : 0.4} /> : near && <path d={`M-0.600,4 V${THIGH - 1}`} stroke={dark} strokeWidth={0.6} opacity={0.5} />}
      </g></g>
    )
  }
  const Arm = ({ side }: { side: 'n' | 'f' }) => {
    const near = side === 'n'
    const c = near ? body : far
    return (
      <g transform={`translate(${near ? -0.6 : 4.5} -79.500)`}><g className={`art-upper is-${side}`} transform={turn(p[side][2])}>
        <g transform="translate(0 16.500)"><g className={`art-fore is-${side}`} transform={turn(p[side][3])}>{bar(c, 3.9, 14.5)}<circle cy={15.4} r={2.3} fill={c} /></g></g>
        {near && <path d="M0,0 V15.500" stroke={dark} strokeWidth={6.1} strokeLinecap="round" opacity={0.42} />}{bar(c, 5.1, 16)}
        <path d={`M-2.500,${child ? 11 : 15.5} h5`} stroke={near ? dark : body} strokeWidth={0.8} opacity={0.8} />
      </g></g>
    )
  }
  const d = walk ? 0 : drop(pose)
  return (
    <g transform={`translate(${x} ${y}) scale(${((flip ? -1 : 1) * h) / 100} ${h / 100})`} className={`art-person${walk ? ' is-walking' : ''}`} style={walk ? ({ '--two': `${walk.toFixed(2)}s` } as CSSProperties) : undefined}>
      <g className="art-bob" transform={d ? `translate(0 ${d.toFixed(1)})` : undefined}>
        <Leg side="f" />
        <g transform={p.lean && !walk ? `rotate(${p.lean} 2 ${HIP})` : undefined}><Arm side="f" />
          {/* the bag: flap, pocket, buckle, and a strip that shines */}
          {bag && <g><rect x={6.4} y={-81.5} width={8.4} height={18.500} rx={2.600} fill={dark} /><path d="M7,-75.500 q4,2.600 7.600,0 M9.400,-70.500 h5" fill="none" stroke={body} strokeWidth={0.9} /><path d="M9.400,-67 h5" stroke={light} strokeWidth={1.300} /><path d="M10.800,-75 v2.600" stroke={light} strokeWidth={1.200} /></g>}
        </g>
        <Leg side="n" />
        <g transform={p.lean && !walk ? `rotate(${p.lean} 2 ${HIP})` : undefined}>
          <path d="M0,-84 L1.500,-90" stroke={far} strokeWidth={3.8} strokeLinecap="round" />
          <path d={`M7,-80.400 C3.600,-84.400 0.600,-84.700 -2,-81.400 V${HIP} H6 Z`} fill={body} stroke={body} strokeWidth={4} strokeLinejoin="round" />
          {/* the shirt: the child's stripes, the adult's buttons and collar */}
          {child ? [-75, -70.500, -66, -61.500, -57].map((v) => <path key={v} d={`M-3.700,${v} q5.500,1.700 ${11.800 - (v + 75) * 0.05},0`} fill="none" stroke={light} strokeWidth={1.100} />)
            : <><path d="M-2.200,-82.500 l2.200,3.600 l3.600,-3.800" fill="none" stroke={light} strokeWidth={1.300} strokeLinejoin="round" />{[-75, -69, -63, -57].map((v) => <circle key={v} cx={-2.400} cy={v} r={0.600} fill={dark} />)}<path d="M1.500,-71 h4 v4.500 h-4 Z" fill="none" stroke={dark} strokeWidth={0.600} opacity={0.700} /></>}
          <path d={`M-3.900,${HIP + 0.500} H7.900`} stroke={dark} strokeWidth={1.200} />
          {bag && <path d="M4.600,-82.500 C-0.500,-78 0,-69 7,-65" fill="none" stroke={dark} strokeWidth={1.700} strokeLinecap="round" />}
          {/* the head: no face, as everywhere on the site; the hair is a shade of it, combed back into the knot */}
          {!look.short && <g><ellipse cx={8.200} cy={-91.500} rx={3.300} ry={5.100} fill={dark} /><path d="M7.600,-95 q2.600,3 1,7 M9.400,-94.600 q1.400,2.600 0.400,5.600" fill="none" stroke={body} strokeWidth={0.600} /></g>}
          <ellipse cy={-91.500} rx={6.900} ry={8.500} fill={body} />
          <path d={look.short ? 'M-5.600,-96.500 C-3.500,-101 4,-101.500 6.300,-95.500 C7.500,-92 7,-88.500 5.200,-85.800 C4,-88 4,-90 2.600,-91.500 C2.500,-94.500 -1.500,-96.200 -5.600,-96.500 Z' : 'M-5.600,-96.500 C-3.500,-101 4,-101.500 6.300,-95.500 C7.300,-92.500 7,-89 5.600,-86.500 C4.600,-88.600 4.200,-90.200 3,-91.600 C2.400,-94.500 -1.500,-96.200 -5.600,-96.500 Z'} fill={look.grey ? light : dark} />
          <path d="M-2.500,-98 C1,-98.500 4,-96.500 5.400,-92.500 M0.500,-99.200 C3.500,-98.500 5.600,-96 6.300,-92.500" fill="none" stroke={look.grey ? dark : body} strokeWidth={0.550} opacity={0.900} />
          {!look.short && <path d="M6,-95.200 q1.300,3.600 0,7.200" fill="none" stroke={light} strokeWidth={1.100} />}
          <path d="M1.200,-91.300 c2.400,-0.700 2.600,3.200 0.300,3.500" fill={body} stroke={dark} strokeWidth={0.600} />
          <Arm side="n" />
        </g>
      </g>
    </g>
  )
}
/** the same thing drawn larger, standing at a place of the isometric ground: what is inside starts from 0,0 */
export const Big = ({ x, y, k, children }: { x: number; y: number; k: number; children: ReactNode }) => { const [a, b] = spot([x, y, 0]); return <g transform={`translate(${a} ${b}) scale(${k})`}>{children}</g> }
/** a simple chair for who sits `h` high at x, y */
export const Chair = ({ x, y, h, flip }: { x: number; y: number; h: number; flip?: boolean }) => { const s = seat(h); return <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`} fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round"><path d={`M${-h * 0.13},${-s} H${h * 0.13} L${h * 0.17},${-s - h * 0.27} M${-h * 0.12},${-s} V0 M${h * 0.12},${-s} V0`} /></g> }

/** a leafy crown round 0,0 (its foot), r wide: dark mass, light mass, a few leaves of light */
export const Crown = ({ r, tone = GREEN, line = INK }: { r: number; tone?: Tone; line?: string }) => (
  <g className="art-crown" strokeLinejoin="round">
    <path d={`M${-r},${-r * 0.2} a${r * 0.7},${r * 0.7} 0 0 1 ${r * 0.6},${-r * 0.9} a${r * 0.72},${r * 0.72} 0 0 1 ${r * 1.15},${r * 0.12} a${r * 0.62},${r * 0.62} 0 0 1 ${r * 0.1},${r * 1.15} q${-r * 0.9},${r * 0.45} ${-r * 1.85},${-r * 0.37} Z`} fill={tone[2]} stroke={line} strokeWidth={0.9} />
    <path d={`M${-r * 0.94},${-r * 0.36} a${r * 0.64},${r * 0.64} 0 0 1 ${r * 0.56},${-r * 0.72} a${r * 0.66},${r * 0.66} 0 0 1 ${r * 1},${r * 0.06} q${r * 0.16},${r * 0.34} ${-r * 0.2},${r * 0.56} q${-r * 0.4},${r * 0.1} ${-r * 0.56},${r * 0.24} q${-r * 0.5},${r * 0.1} ${-r * 0.8},${-r * 0.14} Z`} fill={tone[0]} />
    {r > 14 && [[-0.7, -0.4], [-0.55, -0.85], [-0.3, -1.02], [0, -1.08], [0.05, -0.7], [-0.4, -0.25], [-0.05, -0.3], [0.3, -0.42], [0.45, -0.95], [-0.7, -0.6]].map(([x, y], i) => <path key={`l${i}`} d={`M${x * r},${y * r} q${r * 0.05},${-r * 0.1} ${r * 0.14},${-r * 0.06} q${-r * 0.02},${r * 0.1} ${-r * 0.14},${r * 0.06} Z`} fill={tone[1]} />)}{r > 14 && [[0.62, -0.72], [0.8, -0.3], [0.6, 0.06], [0.36, 0.2], [0, 0.18], [-0.3, 0.16], [-0.62, 0.05], [0.86, -0.02]].map(([x, y], i) => <path key={`d${i}`} d={`M${x * r},${y * r} q${r * 0.05},${-r * 0.1} ${r * 0.14},${-r * 0.06} q${-r * 0.02},${r * 0.1} ${-r * 0.14},${r * 0.06} Z`} fill={line} opacity={0.22} />)}
    {[[-0.5, -0.62], [-0.16, -0.9], [0.26, -0.78], [-0.24, -0.46], [0.1, -0.5], [0.52, -0.2], [0.24, 0], [-0.4, -0.05], [0.66, -0.52]].map(([x, y], i) => <path key={i} d={`M${x * r},${y * r} q${r * 0.09},${-r * 0.13} ${r * 0.2},${-r * 0.02}`} fill="none" stroke={i < 5 ? '#FCFBF7' : tone[1]} strokeWidth={Math.max(0.9, r * 0.05)} strokeLinecap="round" />)}
  </g>
)
/** a street tree, standing at a place of the isometric ground */
export function IsoTree({ p, r = 20, tone = GREEN }: { p: P; r?: number; tone?: Tone }) {
  const [x, y] = spot(p)
  return (
    <g>
      <ellipse cx={x + r * 0.95} cy={y + r * 0.42} rx={r * 1.05} ry={r * 0.46} fill="#2F3A4A" opacity={0.13} />
      <ellipse cx={x} cy={y} rx={r * 0.42} ry={r * 0.22} fill="#D9CDB4" stroke={INK} strokeWidth={0.7} />
      <path d={`M${x - r * 0.07},${y} V${y - r * 1.5} M${x},${y - r * 0.8} l${r * 0.45},${-r * 0.55} M${x},${y - r * 0.95} l${-r * 0.4},${-r * 0.5}`} stroke="#8A7B69" strokeWidth={Math.max(2, r * 0.12)} strokeLinecap="round" fill="none" />
      <g transform={`translate(${x} ${y - r * 1.5})`}><Crown r={r} tone={tone} /></g>
    </g>
  )
}
/** the palm of the boulevards; `h` is the trunk */
export const Palm = ({ x, y, h = 60, r = 24 }: { x: number; y: number; h?: number; r?: number }) => (
  <g strokeLinecap="round">
    <path d={`M${x},${y} q${-h * 0.06},${-h * 0.5} ${h * 0.05},${-h}`} fill="none" stroke="#8A7B69" strokeWidth={Math.max(2.4, h * 0.07)} />{Array.from({ length: 11 }, (_, i) => { const q = (i + 1) / 12; return <path key={i} d={`M${x - h * 0.055 * Math.sin(q * Math.PI) * 0.55 - h * 0.03 + h * 0.05 * q},${y - h * q} q${h * 0.03},${h * 0.022} ${h * 0.06},0`} fill="none" stroke={INK} strokeWidth={Math.max(0.6, h * 0.007)} opacity={0.6} /> })}
    <g transform={`translate(${x + h * 0.05} ${y - h})`}><g className="art-crown">{[-168, -140, -108, -78, -44, -14, 14, 164].map((a, i) => <path key={a} transform={`rotate(${a})`} d={`M0,0 Q${r * 0.6},${a < -90 ? r * 0.3 : -r * 0.3} ${r * 1.1},${a < -90 ? -r * 0.12 : r * 0.12} Q${r * 0.5},${a < -90 ? -r * 0.06 : r * 0.06} 0,0 Z`} fill={i % 2 ? '#8FB598' : '#BAD5BE'} stroke={INK} strokeWidth={0.8} strokeLinejoin="round" />)}{[-168, -140, -108, -78, -44, -14, 14, 164].map((a) => <path key={a} transform={`rotate(${a})`} d={`M${r * 0.12},0 Q${r * 0.55},${a < -90 ? r * 0.12 : -r * 0.12} ${r * 0.98},${a < -90 ? -r * 0.08 : r * 0.08}`} fill="none" stroke="#5F8A6B" strokeWidth={0.9} />)}{[[-5, 5], [0, 8], [5, 5], [-2, 12], [3, 12]].map(([a, b]) => <circle key={`${a}${b}`} cx={(a * r) / 40} cy={(b * r) / 40} r={r * 0.055} fill="#C96A35" stroke={INK} strokeWidth={0.4} />)}</g></g>
  </g>
)
/** a bougainvillea falling over an edge, from 0,0 down */
export const Bloom = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-24,-2 C-20,10 -22,18 -18,26 M-8,0 C-6,16 -10,28 -5,42 M8,0 C10,12 6,22 11,33 M22,-2 C20,6 24,12 21,18" fill="none" stroke="#8FB598" strokeWidth={2.4} strokeLinecap="round" />
    {[[-27, 4], [-14, 9], [-1, 14], [15, 8], [27, 6], [-9, 30], [6, 24]].map(([a, b], i) => <ellipse key={i} cx={a} cy={b} rx={4.6} ry={2.8} transform={`rotate(${i * 50} ${a} ${b})`} fill="#8FB598" />)}
    {[[-28, -3], [-20, -7], [-12, -4], [-4, -8], [4, -4], [12, -8], [20, -4], [28, -5], [-22, 6], [-18, 15], [-19, 24], [-8, 5], [-5, 13], [-9, 22], [-6, 33], [-4, 42], [9, 5], [8, 15], [12, 25], [10, 33], [22, 5], [21, 14]].map(([a, b], i) => <circle key={i} cx={a} cy={b} r={3.4 + (i % 3) * 0.6} fill={['#D65C8E', '#E57FA8', '#C9447A'][i % 3]} />)}
  </g>
)
/** a cat, sitting; a hundred high, looking left */
export const Cat = ({ x, y, h, colour = '#6B645C' }: { x: number; y: number; h: number; colour?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${h / 100})`}>
    <path className="art-tail" d="M30,-6 C58,-4 64,-28 52,-44" fill="none" stroke={colour} strokeWidth={9} strokeLinecap="round" />
    <path d="M-20,0 C-24,-30 -18,-52 -4,-58 C24,-54 38,-28 34,0 Z" fill={colour} />
    <path d="M-34,-66 L-32,-98 L-18,-86 H-4 L10,-98 L12,-66 C10,-50 -32,-50 -34,-66 Z" fill={colour} strokeLinejoin="round" />
    <path d="M-20,0 C-22,-24 -16,-40 -8,-42 C-2,-30 -4,-10 -4,0 Z" fill="#FCFBF7" />
    <ellipse cx={-22} cy={-72} rx={4.4} ry={5.4} fill="#FFE84F" /><ellipse cx={0} cy={-72} rx={4.4} ry={5.4} fill="#FFE84F" /><ellipse cx={-22} cy={-72} rx={1.5} ry={4.4} fill="#2b2624" /><ellipse cx={0} cy={-72} rx={1.5} ry={4.4} fill="#2b2624" />
    <path d="M-14,-62 l3,3 l3,-3 Z" fill="#EFA9AE" /><path d="M-24,-60 l-16,-3 M-24,-57 l-15,3 M2,-60 l16,-3 M2,-57 l15,3" stroke="#FCFBF7" strokeWidth={1.4} strokeLinecap="round" />
  </g>
)
export const Bird = ({ x, y, s = 1, colour = INK }: { x: number; y: number; s?: number; colour?: string }) => <path className="art-bird" transform={`translate(${x} ${y}) scale(${s})`} d="M-14,-4 Q-7,-11 0,0 Q7,-11 14,-4" fill="none" stroke={colour} strokeWidth={2} strokeLinecap="round" />
export const Cloud = ({ x, y, s = 1, fill = '#fff' }: { x: number; y: number; s?: number; fill?: string }) => <g className="art-cloud"><path transform={`translate(${x} ${y}) scale(${s})`} d="M-52,12 a17,17 0 0 1 8,-31 a26,26 0 0 1 46,-9 a20,20 0 0 1 33,13 a14,14 0 0 1 12,27 Z" fill={fill} /></g>
/** washing on a line between two points */
export const Washing = ({ a, b, s = 1 }: { a: [number, number]; b: [number, number]; s?: number }) => {
  const at2 = (q: number) => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q + Math.sin(q * Math.PI) * 5 * s]
  return <g>
    <path d={`M${a.join()} Q${(a[0] + b[0]) / 2},${(a[1] + b[1]) / 2 + 10 * s} ${b.join()}`} fill="none" stroke={INK} strokeWidth={0.8} />
    {['#EFA9AE', '#fff', '#8FB0C4', '#FBE58B'].map((c, i) => { const [x, y] = at2(0.18 + i * 0.21); return <path key={c} className="art-wash" d={i % 2 ? `M${x - 4 * s},${y} h${8 * s} v${11 * s} h${-8 * s} Z` : `M${x - 6 * s},${y} h${12 * s} l${2 * s},${4 * s} l${-3 * s},${1.5 * s} v${7 * s} h${-10 * s} v${-7 * s} l${-3 * s},${-1.5 * s} Z`} fill={c} stroke={INK} strokeWidth={0.7} strokeLinejoin="round" /> })}
  </g>
}
/** where a block's morning shadow falls on the ground beside it */
export const Shade = ({ x, y, w, d, s = 50 }: { x: number; y: number; w: number; d: number; s?: number }) => <polygon points={poly([x + w, y, 0], [x + w + s, y + s * 0.5, 0], [x + w + s, y + d + s * 0.5, 0], [x + s, y + d + s * 0.5, 0], [x, y + d, 0], [x + w, y + d, 0])} fill="#2F3A4A" opacity={0.13} />
/** a car along the y axis, or along x. It drives towards the reader (+y) and shows its lights; `away` it drives off (-y) and shows the red ones */
export function IsoCar({ x, y, t, alongX, away }: { x: number; y: number; t: Tone; alongX?: boolean; away?: boolean }) {
  const [w, d] = alongX ? [58, 27] : [27, 58]
  const glass: Tone = ['#FCFBF7', '#D3DEE3', '#C3D0D7']
  const wheel = (p: P, side: 'x' | 'y') => { const [a, b] = spot(p); return <ellipse key={p.join()} cx={a} cy={b} rx={4.6} ry={5.6} fill={DARK[2]} transform={`rotate(${side === 'x' ? -24 : 24} ${a} ${b})`} /> }
  const hub = (p: P) => { const [a, b] = spot(p); return <g key={`h${p.join()}`}><ellipse cx={a} cy={b} rx={2.5} ry={3.1} fill="#EFEBE3" stroke={INK} strokeWidth={0.6} /><circle cx={a} cy={b} r={0.9} fill={INK} /></g> }
  return (
    <g>
      <Flat x={x - 2} y={y - 2} w={w + 5} d={d + 5} fill="rgba(47,58,74,0.10)" />
      <Box x={x} y={y} z={4} w={w} d={d} h={11} t={t} />
      {alongX ? <Box x={x + 14} y={y + 3} z={15} w={30} d={21} h={10} t={glass} /> : <Box x={x + 3} y={y + 14} z={15} w={21} d={30} h={10} t={glass} />}
      {!alongX && (() => {
        const L = (p: P, q: P, w = 0.8, c = INK) => <path key={`${p}${q}`} d={`M${at(p)} L${at(q)}`} stroke={c} strokeWidth={w} strokeLinecap="round" />
        const X = x + 27
        return <g>{L([X, y + 30, 5], [X, y + 30, 14])}{L([X, y + 15, 14], [X, y + 15, 7])}{L([X, y + 25, 12], [X, y + 28, 12], 1.6)}{L([X, y + 40, 12], [X, y + 43, 12], 1.6)}{L([X, y + 2, 6.5], [X, y + 56, 6.5], 1.4, t[1])}
          {[3, 20].map((k) => <Face key={k} p={poly([x + k, y + 58, 9], [x + k + 5, y + 58, 9], [x + k + 5, y + 58, 13], [x + k, y + 58, 13])} fill={away ? '#C4473A' : '#FFE9A0'} />)}<Face p={poly([x + 10, y + 58, 6], [x + 18, y + 58, 6], [x + 18, y + 58, 9], [x + 10, y + 58, 9])} fill="#FFE84F" />
          {L([x + 24, y + 29, 15], [x + 24, y + 29, 25], 1.4, t[2])}<polygon points={poly([x + 24, y + 18, 16], [x + 24, y + 22, 16], [x + 24, y + 26, 24], [x + 24, y + 22, 24])} fill="#fff" opacity={0.8} /><polygon points={poly([x + 7, y + 44, 16], [x + 11, y + 44, 16], [x + 16, y + 44, 24], [x + 12, y + 44, 24])} fill="#fff" opacity={0.8} />
          <polygon points={poly([x + 5, y + 16, 25], [x + 22, y + 16, 25], [x + 22, y + 42, 25], [x + 5, y + 42, 25])} fill={t[0]} stroke={INK} strokeWidth={0.6} />{L([x + 4, y + 50, 15], [x + 23, y + 50, 15], 0.7)}</g>
      })()}
      {alongX ? [x + 12, x + 46].map((q) => wheel([q, y + d, 5], 'y')) : [y + 12, y + 46].map((q) => <g key={q}>{wheel([x + w, q, 5], 'x')}{hub([x + w, q, 5])}</g>)}
    </g>
  )
}
/** a Tel Aviv house of the thirties: a white block, ribbon balconies towards the street (+x) with their shadow and their plants,
 *  the tall stair window at the side, washing and water tanks on the roof */
export function IsoHouse({ x, y, w, d, floors, shop, tone = WHITE, awning = ROSE[0] }: { x: number; y: number; w: number; d: number; floors: number; shop?: boolean; tone?: Tone; awning?: string }) {
  const F = 30
  const top = floors * F + 6
  const win = '#C9DAE1'
  const dark = 'rgba(47,58,74,0.16)'
  const street = (y0: number, y1: number, z0: number, z1: number, out = 0) => poly([x + w + out, y0, z0], [x + w + out, y1, z0], [x + w + out, y1, z1], [x + w + out, y0, z1])
  const side = (x0: number, x1: number, z0: number, z1: number) => poly([x0, y + d, z0], [x1, y + d, z0], [x1, y + d, z1], [x0, y + d, z1])
  const plant = (p: P, k: number) => { const [a, b] = spot(p); return <g key={p.join()}><path d={`M${a - 5},${b} q-1,-9 5,-10 q6,1 5,10 Z`} fill="#8FB598" stroke={INK} strokeWidth={0.6} />{k % 2 ? <><circle cx={a - 2} cy={b - 6} r={1.7} fill="#D65C8E" /><circle cx={a + 2.500} cy={b - 4} r={1.7} fill="#D65C8E" /></> : null}</g> }
  return (
    <g>
      <Box x={x} y={y} w={w} d={d} h={top} t={tone} />
      <Face p={poly([x + 5, y + 5, top], [x + w - 5, y + 5, top], [x + w - 5, y + d - 5, top], [x + 5, y + d - 5, top])} fill={tone[1]} />
      <polygon points={poly([x + 5, y + 5, top], [x + w - 5, y + 5, top], [x + w - 5, y + 10, top], [x + 10, y + 10, top], [x + 10, y + d - 5, top], [x + 5, y + d - 5, top])} fill={dark} />
      {/* the stair window */}
      <Face p={side(x + w * 0.44, x + w * 0.56, 24, top - 12)} fill="#FBE58B" />{Array.from({ length: floors * 2 }, (_, i) => <path key={i} d={`M${at([x + w * 0.44, y + d, 28 + i * 12])} L${at([x + w * 0.56, y + d, 28 + i * 12])}`} stroke={INK} strokeWidth={0.6} opacity={28 + i * 12 < top - 13 ? 1 : 0} />)}
      {Array.from({ length: floors }, (_, i) => {
        const z = i * F
        const sides = [0.1, 0.7].map((k, q) => (
          <g key={k}><Face p={side(x + k * w, x + k * w + w * 0.2, z + 9, z + 23)} fill={win} />
            {(i + q) % 3 === 1 ? <><Face p={side(x + k * w, x + k * w + w * 0.2, z + 14, z + 23)} fill="#E4DCD1" />{[16, 18, 20, 22].map((v) => <path key={v} d={`M${at([x + k * w, y + d, z + v])} L${at([x + k * w + w * 0.2, y + d, z + v])}`} stroke={INK} strokeWidth={0.4} />)}</> : <path d={`M${at([x + k * w + w * 0.1, y + d, z + 9])} L${at([x + k * w + w * 0.1, y + d, z + 23])}`} stroke={INK} strokeWidth={0.6} />}
          </g>
        ))
        if (i === 0) return shop ? (
          <g key={i}>{sides}
            {[0, 1].map((k) => <g key={k}><Face p={street(y + 8 + (k * d) / 2, y + d / 2 - 4 + (k * d) / 2, 2, 20)} fill={k ? win : '#FBE58B'} />{[0.3, 0.5, 0.7].map((q, n) => { const [a, b] = spot([x + w, y + 8 + (k * d) / 2 + (d / 2 - 12) * q, 5]); return <circle key={q} cx={a} cy={b} r={2.600} fill={['#C4574F', '#5F9A72', '#E0A33A'][(n + k) % 3]} /> })}</g>)}
            <polygon points={street(y + 4, y + d - 4, 13, 21)} fill={dark} />
            <Face p={poly([x + w, y + 4, 27], [x + w, y + d - 4, 27], [x + w + 15, y + d - 4, 19], [x + w + 15, y + 4, 19])} fill={awning} />
            {Array.from({ length: Math.floor(d / 16) }, (_, k) => <polygon key={k} points={poly([x + w, y + 4 + k * 16, 27], [x + w, y + 12 + k * 16, 27], [x + w + 15, y + 12 + k * 16, 19], [x + w + 15, y + 4 + k * 16, 19])} fill="#fff" />)}
          </g>
        ) : (
          <g key={i}>{sides}<Face p={street(y + d / 2 - 9, y + d / 2 + 9, 0, 21)} fill={YELLOW[1]} /><Box x={x + w} y={y + d / 2 - 13} z={22} w={12} d={26} h={3} t={tone} />{[8, d - 28].map((k) => <g key={k}><Face p={street(y + k, y + k + 20, 7, 20)} fill={win} /><path d={`M${at([x + w, y + k + 10, 7])} L${at([x + w, y + k + 10, 20])}`} stroke={INK} strokeWidth={0.6} /></g>)}</g>
        )
        return (
          <g key={i}>{sides}
            <Face p={street(y + 8, y + d - 8, z + 4, z + 25)} fill={win} />
            {[0.2, 0.4, 0.6, 0.8].map((k) => <path key={k} d={`M${at([x + w, y + d * k, z + 4])} L${at([x + w, y + d * k, z + 25])}`} stroke={INK} strokeWidth={0.6} />)}
            <polygon points={street(y + d * 0.42, y + d * 0.6, z + 5, z + 25)} fill="#fff" opacity={0.75} />
            <polygon points={street(y + 8, y + d - 8, z + 18, z + 25)} fill={dark} />
            {[0.24, 0.5, 0.82].map((k, n) => plant([x + w + 5, y + d * k, z + 9], n + i))}
            <Box x={x + w} y={y + 5} z={z} w={13} d={d - 10} h={9} t={tone} />
            <path d={`M${at([x + w + 13, y + 5, z + 13])} L${at([x + w + 13, y + d - 5, z + 13])} L${at([x + w, y + d - 5, z + 13])}`} fill="none" stroke={INK} strokeWidth={0.8} />
          </g>
        )
      })}
      <Box x={x + 14} y={y + d * 0.24} z={top} w={5} d={16} h={12} t={['#8EA2B8', '#7E93AB', '#6E839B']} /><Box x={x + 21} y={y + d * 0.24} z={top + 7} w={8} d={16} h={8} />
      <Box x={x + w * 0.42} y={y + 12} z={top} w={24} d={22} h={18} t={tone} />
      {(() => { const [p, q] = [spot([x + w * 0.78, y + d * 0.42, top + 20]), spot([x + w * 0.34, y + d * 0.84, top + 20])]; return <g><path d={`M${p[0]},${p[1] + 20} V${p[1]} M${q[0]},${q[1] + 20} V${q[1]}`} stroke={INK} strokeWidth={1.4} /><Washing a={p} b={q} s={0.9} /></g> })()}
    </g>
  )
}
export const Notes = ({ x, y, n = 3, colour = INK }: { x: number; y: number; n?: number; colour?: string }) => (
  <g className="art-notes">{Array.from({ length: n }, (_, i) => <g key={i} transform={`translate(${x + i * 17} ${y - (i % 2) * 14 - i * 3})`} style={{ animationDelay: `${i * 0.35}s` }}><ellipse rx={4.4} ry={3.3} transform="rotate(-20)" fill={colour} /><path d="M4,-1 V-17 L12,-14 V-10" fill="none" stroke={colour} strokeWidth={1.8} strokeLinejoin="round" /></g>)}</g>
)

// ---------- a street in true perspective: metres in, the eye's height decides what hides what
export type Eye = { h: number; f: number; cx: number; horizon: number }
export const see = ({ h, f, cx, horizon }: Eye) => (x: number, y: number, z: number): [number, number] => [cx + (f * x) / z, horizon + (f * (h - y)) / z]
type Pt = [number, number, number]
export function View({ eye, children }: { eye: Eye; children: (k: { quad: (ps: Pt[], fill: string, stroke?: string | null, w?: number) => ReactNode; box: (x: number, z: number, w: number, d: number, h: number, t: Tone, y?: number) => ReactNode; to: (x: number, y: number, z: number) => [number, number] }) => ReactNode }) {
  const to = see(eye)
  const quad = (ps: Pt[], fill: string, stroke: string | null = INK, w = 1.2) => <polygon points={ps.map((p) => to(...p).map((v) => v.toFixed(1)).join()).join(' ')} fill={fill} stroke={stroke ?? 'none'} strokeWidth={w} strokeLinejoin="round" />
  /** a box from its near left corner; only the sides the eye can see */
  const box = (x: number, z: number, w: number, d: number, h: number, t: Tone, y = 0) => (
    <g>
      {eye.h > y + h && quad([[x, y + h, z], [x + w, y + h, z], [x + w, y + h, z + d], [x, y + h, z + d]], t[0])}
      {x > 0 && quad([[x, y, z], [x, y, z + d], [x, y + h, z + d], [x, y + h, z]], t[2])}
      {x + w < 0 && quad([[x + w, y, z], [x + w, y, z + d], [x + w, y + h, z + d], [x + w, y + h, z]], t[2])}
      {quad([[x, y, z], [x + w, y, z], [x + w, y + h, z], [x, y + h, z]], t[1])}
    </g>
  )
  return <>{children({ quad, box, to })}</>
}
/** a car seen from its side in perspective: its profile near and far, and the skin between them */
export function SideCar({ eye, x, z, colour, d = 1.7, flip }: { eye: Eye; x: number; z: number; colour: [string, string, string]; d?: number; flip?: boolean }) {
  const to = see(eye)
  const m = (px: number) => (flip ? x + 4.3 - px : x + px)
  const body: [number, number][] = [[0, 0.32], [0.03, 0.72], [0.25, 0.86], [1.05, 0.95], [1.62, 1.42], [3.05, 1.45], [3.82, 0.98], [4.22, 0.9], [4.3, 0.34]]
  const pts = (list: [number, number][], q: number) => list.map(([a, b]) => to(m(a), b, q).map((v) => v.toFixed(1)).join()).join(' ')
  const inset = 0.14
  return (
    <g strokeLinejoin="round">
      <polygon points={[[-0.1, 0], [4.4, 0]].map(([a, b]) => to(m(a), b, z - 0.1).join()).concat([[4.4, 0], [-0.1, 0]].map(([a, b]) => to(m(a), b, z + d).join())).join(' ')} fill="#2F3A4A" opacity={0.16} />
      {body.slice(1, -1).map(([a, b], i, all) => {
        const q = all[i + 1]
        if (!q) return null
        const up = i >= 2 && i <= 4
        return <polygon key={i} points={[to(m(a), b, z), to(m(q[0]), q[1], z), to(m(q[0]), q[1], z + d), to(m(a), b, z + d)].map((v) => v.join()).join(' ')} fill={up && i !== 3 ? '#C9D6DC' : colour[0]} stroke={INK} strokeWidth={1.2} />
      })}
      <polygon points={pts(body, z)} fill={colour[1]} stroke={INK} strokeWidth={1.6} />
      <polygon points={pts([[1.2, 0.97], [1.7, 1.36], [2.3, 1.38], [2.3, 0.97]], z)} fill="#DCE6EA" stroke={INK} strokeWidth={1.2} />
      <polygon points={pts([[2.4, 0.97], [2.4, 1.38], [3 - inset / 2, 1.38], [3.62, 0.98]], z)} fill="#DCE6EA" stroke={INK} strokeWidth={1.2} />
      {[[1.5, 1.72, 1.98, 1.72], [2.62, 2.8, 3.06, 2.86]].map(([a, b, c, e]) => <polygon key={a} points={pts([[a, 0.99], [b, 1.32], [c, 1.32], [e, 0.99]], z)} fill="#fff" opacity={0.55} />)}
      {[2.02, 2.72].map((a) => <path key={a} d={`M${pts([[a, 0.97], [a, 1.12], [a + 0.17, 1.12], [a + 0.17, 0.97]], z).split(' ').join(' L')} Z`} fill={INK} opacity={0.45} />)}
      <polygon points={pts([[0, 0.34], [0.01, 0.46], [4.29, 0.46], [4.3, 0.34]], z)} fill={colour[2]} stroke={INK} strokeWidth={1} />
      <polygon points={pts([[1.24, 0.95], [1.2, 1.08], [1.4, 1.1], [1.43, 0.97]], z - 0.12)} fill={colour[0]} stroke={INK} strokeWidth={1.2} />
      {[0.85, 3.45].map((a) => { const [cx, cy] = to(m(a), 0.36, z); return <circle key={a} cx={cx} cy={cy} r={(0.4 * eye.f) / z} fill="#575049" /> })}
      <polyline points={pts([[1.15, 0.5], [1.18, 0.93], [2.35, 0.94], [2.35, 0.5]], z)} fill="none" stroke={INK} strokeWidth={1} opacity={0.6} />
      <polyline points={pts([[0.05, 0.56], [4.28, 0.56]], z)} fill="none" stroke={colour[2]} strokeWidth={3} />
      <polyline points={pts([[2.35, 0.5], [2.36, 0.94], [3.3, 0.94], [3.36, 0.72]], z)} fill="none" stroke={INK} strokeWidth={1} opacity={0.6} /><polyline points={pts([[0.3, 0.8], [1.2, 0.87], [3.7, 0.9]], z)} fill="none" stroke="#fff" strokeWidth={2.4} opacity={0.5} strokeLinecap="round" />
      <polygon points={pts([[3.86, 0.76], [4.02, 0.76], [4.02, 0.87], [3.86, 0.87]], z)} fill={colour[0]} stroke={INK} strokeWidth={1} /><polygon points={pts([[4.14, 0.68], [4.27, 0.68], [4.25, 0.84], [4.14, 0.85]], z)} fill="#C4473A" stroke={INK} strokeWidth={1.2} />
      <polyline points={pts([[1.72, 1.0], [1.62, 1.14]], z)} fill="none" stroke={INK} strokeWidth={3.4} strokeLinecap="round" opacity={0.55} /><polyline points={pts([[1.62, 1.39], [3.02, 1.41]], z)} fill="none" stroke="#fff" strokeWidth={2} opacity={0.6} strokeLinecap="round" />
      {[1.98, 3.0].map((a) => <polyline key={a} points={pts([[a, 0.84], [a + 0.2, 0.84]], z)} fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />)}
      {[0.85, 3.45].map((a) => { const [cx, cy] = to(m(a), 0.33, z); const k = eye.f / z; return <g key={a}><circle cx={cx} cy={cy} r={0.33 * k} fill="#453F39" stroke={INK} /><circle cx={cx} cy={cy} r={0.27 * k} fill="none" stroke="#7A7168" strokeWidth={1.2} strokeDasharray={`${0.07 * k} ${0.05 * k}`} /><circle cx={cx} cy={cy} r={0.2 * k} fill="#EFEBE3" stroke={INK} /><g transform={`translate(${cx} ${cy})`}><g className="art-wheel">{[0, 72, 144, 216, 288].map((q) => <path key={q} transform={`rotate(${q})`} d={`M${-0.03 * k},${-0.05 * k} L${-0.045 * k},${-0.18 * k} H${0.045 * k} L${0.03 * k},${-0.05 * k} Z`} fill="#B2ABA0" />)}</g></g><circle cx={cx} cy={cy} r={0.05 * k} fill={INK} /></g> })}
      <circle cx={to(m(0.12), 0.7, z)[0]} cy={to(m(0.12), 0.7, z)[1]} r={(0.07 * eye.f) / z} fill="#FFE9A0" stroke={INK} />
    </g>
  )
}
/** a street tree standing at x, z of the seen street */
export function FarTree({ eye, x, z, h = 5, r = 1.6 }: { eye: Eye; x: number; z: number; h?: number; r?: number }) {
  const to = see(eye)
  const [a, b] = [to(x, 0, z), to(x, h, z)]
  const k = (eye.f / z) * r
  return <g><path d={`M${a.join()} L${b.join()} M${a[0]},${(a[1] + b[1] * 2) / 3} l${k * 0.5},${-k * 0.4}`} stroke="#8A7B69" strokeWidth={Math.max(2, (0.24 * eye.f) / z)} strokeLinecap="round" /><g transform={`translate(${b[0]} ${b[1]})`}><Crown r={k} /></g></g>
}
export type { P }
export { Box, DARK, Face, Flat, GREEN, GREY, ROSE, WHITE, YELLOW, at, poly }
