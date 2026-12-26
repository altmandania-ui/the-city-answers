// While the street is being made: a small Tel Aviv street puts itself together, in the drawing of the catalog.
// Every piece is a layer of its own that only moves and fades, so it keeps moving while the page is busy.
import { useEffect, useState } from 'react'
import { child } from './child.json'
import './raising.css'

type V = [number, number, number]
type Tone = readonly [top: string, left: string, right: string]
const LINE = '#5B5752'
const [PAPER, GREEN, YELLOW, PINK, GLASS, WOOD]: Tone[] = [['#FBF9F4', '#F2EEE7', '#E7E1D7'], ['#D0E1CE', '#BCD6BE', '#9FC2A4'], ['#FFF0A0', '#FFE84F', '#EBCF3E'], ['#F3B9C2', '#E8848E', '#D9656D'], ['#E3EEF1', '#CFE0E6', '#B7CDD6'], ['#CDB79E', '#BFA588', '#A98E72']]
const iso = ([x, y, z]: V) => [(x - z) * 0.866, (x + z) * 0.5 - y].map((n) => n.toFixed(1)).join(',')
const face = (fill: string, ...p: V[]) => <path key={p.map(iso).join()} d={`M${p.map(iso).join('L')}Z`} fill={fill} />
/** a box from its far corner: along x, up, along z */
const box = ([x, y, z]: V, [w, h, d]: V, [top, left, right]: Tone) => [
  face(left, [x, y, z + d], [x + w, y, z + d], [x + w, y + h, z + d], [x, y + h, z + d]),
  face(right, [x + w, y, z], [x + w, y, z + d], [x + w, y + h, z + d], [x + w, y + h, z]),
  face(top, [x, y + h, z], [x + w, y + h, z], [x + w, y + h, z + d], [x, y + h, z + d]),
]
const [HX, HZ, HW, HD, STEP] = [34, 22, 128, 66, 36]
const floor = (n: number) => {
  const y = 26 + n * STEP
  return [
    ...box([HX, y, HZ], [HW, STEP, HD], PAPER),
    ...[14, 92].map((x) => face(GLASS[1], [HX + x, y + 11, HZ + HD], [HX + x + 22, y + 11, HZ + HD], [HX + x + 22, y + 27, HZ + HD], [HX + x, y + 27, HZ + HD])),
    ...[12, 38].map((z) => face(GLASS[2], [HX + HW, y + 11, HZ + z], [HX + HW, y + 11, HZ + z + 16], [HX + HW, y + 27, HZ + z + 16], [HX + HW, y + 27, HZ + z])),
    face(WOOD[1], [HX + 46, y + 4, HZ + HD], [HX + 82, y + 4, HZ + HD], [HX + 82, y + 29, HZ + HD], [HX + 46, y + 29, HZ + HD]),
    ...box([HX + 40, y + 2, HZ + HD], [48, 13, 13], n % 2 ? YELLOW : PAPER),
  ]
}
const TILES = 9
const [TX, TZ, TILE] = [12, 150, 31]
const tile = (i: number, fill: string) => face(fill, [TX + i * TILE, 0, TZ], [TX + (i + 1) * TILE, 0, TZ], [TX + (i + 1) * TILE, 0, TZ + 26], [TX + i * TILE, 0, TZ + 26])
const at = (p: V) => iso(p).split(',').map(Number)
const crown = (x: number, z: number, y: number) => {
  const [cx, cy] = at([x, y, z])
  return [[0, 0, 25, GREEN[1]], [-19, 9, 17, GREEN[2]], [17, 8, 18, GREEN[1]], [-3, -14, 18, GREEN[0]]].map(([dx, dy, r, c]) => <circle key={`${dx}`} cx={cx + +dx} cy={cy + +dy} r={+r} fill={`${c}`} />)
}
const flower = (x: number, y: number, z: number, r: number, open: boolean) => {
  const [cx, cy] = at([x, y, z])
  return <g key={x} transform={`matrix(0.866 0.5 0 1 ${cx} ${cy})`}>{Array.from({ length: 8 }, (_, i) => <ellipse key={i} cy={-r * 0.62} rx={r * 0.27} ry={r * 0.42} fill={open ? PINK[1] : PAPER[2]} transform={`rotate(${i * 45})`} />)}<circle r={r * 0.27} fill={open ? YELLOW[1] : PAPER[0]} /></g>
}
const FZ = 122
/** from the ground up, and from what is behind to what is before it */
const PIECES: { from: 'up' | 'in'; is: React.ReactNode }[] = [
  { from: 'in', is: box([0, -20, 0], [304, 20, 206], PAPER) },
  { from: 'in', is: box([8, 0, 10], [288, 3, 104], GREEN) },
  { from: 'up', is: [[HX + 4, HZ + 6], [HX + 4, HZ + HD - 12], [HX + 58, HZ + HD - 12], [HX + HW - 12, HZ + 6], [HX + HW - 12, HZ + HD - 12]].flatMap(([x, z]) => box([x, 3, z], [8, 23, 8], PAPER)) },
  ...[0, 1, 2].map((n) => ({ from: 'up' as const, is: floor(n) })),
  { from: 'up', is: [...box([HX + 18, 26 + 3 * STEP, HZ + 14], [34, 4, 24], GLASS), ...box([HX + 74, 26 + 3 * STEP, HZ + 14], [30, 15, 26], PAPER)] },
  { from: 'up', is: [...box([226, 3, 58], [9, 48, 9], WOOD), ...crown(230, 62, 74)] },
  { from: 'up', is: [...box([24, 0, FZ], [170, 5, 7], PAPER), ...Array.from({ length: 12 }, (_, i) => box([26 + i * 14.6, 5, FZ + 1], [4, 34, 4], PAPER)).flat(), ...box([24, 32, FZ + 1], [170, 4, 5], PAPER)] },
  { from: 'in', is: [flower(48, 22, FZ + 7, 9, false), flower(164, 21, FZ + 7, 9, false)] },
  { from: 'in', is: Array.from({ length: TILES }, (_, i) => tile(i, '#F8D3DA')) },
  { from: 'up', is: [...box([262, 0, 128], [5, 92, 5], PAPER), ...box([262, 88, 128], [5, 5, 30], PAPER)] },
]
const VIEW = '-196 -112 480 398'
const Layer = ({ className, delay, children }: { className: string; delay: number; children: React.ReactNode }) => (
  <svg className={className} viewBox={VIEW} style={{ animationDelay: `${delay.toFixed(2)}s` }} fill="none" stroke={LINE} strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">{children}</svg>
)
const EACH = 0.3
const ROUND = 6 // seconds for one walk along the path
const BUILT = PIECES.length * EACH + 0.5

/** the drawing goes on from where it was when one waiting page takes over from another */
let [began, seen] = [0, 0]
const since = () => {
  const now = performance.now()
  if (now - seen > 1500) began = now
  seen = now
  return (now - began) / 1000
}
export function Raising({ children }: { children?: React.ReactNode }) {
  const [gone] = useState(since)
  useEffect(() => {
    const t = setInterval(() => (seen = performance.now()), 400)
    return () => (clearInterval(t), void (seen = performance.now()))
  }, [])
  const [ax, ay] = at([TX + 8, 0, TZ + 13])
  const [bx, by] = at([TX + TILES * TILE - 8, 0, TZ + 13])
  const step = { '--dx': `${(((bx - ax) / 480) * 100).toFixed(2)}%`, '--dy': `${(((by - ay) / 398) * 100).toFixed(2)}%` } as React.CSSProperties
  return (
    <div className="rz">
      <div className="rz-scene" style={step}>
        {PIECES.map((p, i) => <Layer key={i} className={`rz-${p.from}`} delay={i * EACH - gone}>{p.is}</Layer>)}
        {Array.from({ length: TILES }, (_, i) => <Layer key={i} className="rz-lit" delay={BUILT + (i / TILES) * ROUND * 0.8 - gone}>{tile(i, YELLOW[1])}</Layer>)}
        <Layer className="rz-open" delay={BUILT + ROUND * 0.24 - gone}>{flower(106, 24, FZ + 7, 15, true)}</Layer>
        <Layer className="rz-child" delay={BUILT - gone}><svg x={ax - 9} y={ay - 54} width="18" height="57" viewBox="1100 742 44 138" stroke="none" dangerouslySetInnerHTML={{ __html: child.svg }} /></Layer>
      </div>
      <p role="status">בונים את הרחוב</p>
      {children}
    </div>
  )
}
