// The small drawings of a school's figures, the same in the search page and in the knowledge map.
// The drawing is the figure: the way to school is five squares of the board's path, walked right to left, and as much of it
// is coloured as the figure says. Things that are counted repeat at one size. One word goes with each, never a sentence.
import type { ReactNode } from 'react'
import figures from '../find/child.json'

const child = figures.child
const INK = '#5B5752'
const SIDE = '#D9CDBE'
const EMPTY = '#F3EBDD'
const ORANGE = '#C96A35'
/** every drawing has one frame: 150 by 62, the ground at 56 */
const Pic = ({ children }: { children: ReactNode }) => <svg className="pic" viewBox="0 0 150 62" aria-hidden="true">{children}</svg>
/** the catalog's child, standing at x on the ground */
const Kid = ({ x, y = 56, h = 40, grey, tint }: { x: number; y?: number; h?: number; grey?: boolean; tint?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${h / 135}) translate(-1122 -879)`} dangerouslySetInnerHTML={{ __html: grey || tint ? child.svg.replaceAll('#E0A33A', tint ?? '#DDD6C9') : child.svg }} />
)

/** the shade measured is the buildings' own: a house, and its shadow over the square */
const House = () => <><path d="M-13,2 L-9,0 H9 L13,2 V17 H-13 Z" fill="#2F3A4A" opacity={0.28} /><rect x={-9} y={-31} width={18} height={31} fill="#fff" stroke={INK} strokeWidth={1.2} />{[-26, -18, -10].map((y) => <path key={y} d={`M-5,${y} h3 v4 h-3 Z M2,${y} h3 v4 h-3 Z`} fill="#B4BFCE" />)}</>
const Car = () => <><path d="M-11,-3 V-9 L-6,-10 L-3,-16 H6 L9,-10 L11,-8 V-3 Z" fill="#fff" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" /><circle cx={-6} cy={-3} r={3} fill={INK} /><circle cx={6} cy={-3} r={3} fill={INK} /></>
const Shelter = () => <><path d="M-10,0 V-14 L0,-22 L10,-14 V0 Z" fill="#fff" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" /><path d="M0,-15 L5,-13 V-8.500 C5,-5.500 2.500,-3.500 0,-2.500 C-2.500,-3.500 -5,-5.500 -5,-8.500 V-13 Z" fill="#3E8E6B" /></>
const Shop = () => <><path d="M-10,0 V-13 H10 V0 Z" fill="#fff" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" /><path d="M-12,-13 L-9,-20 H9 L12,-13 Z" fill="#E8A3A9" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" /><rect x={-3} y={-9} width={6} height={9} fill="#EDE8DC" /></>
const THINGS = { house: House, car: Car, shelter: Shelter, shop: Shop }

const STEP = 28.8
/** as much of the way as `frac` percent, in the colour the map gives it. What it is stands on the squares that have it */
export function PathPic({ frac, colour, thing }: { frac: number; colour: string; thing: keyof typeof THINGS }) {
  const Thing = THINGS[thing]
  const full = Math.max(1.5, (frac / 100) * STEP * 5)
  return (
    <Pic>
      <rect x={3} y={53} width={STEP * 5} height={5} fill={SIDE} stroke={INK} strokeWidth={0.9} />
      <rect x={3} y={38} width={STEP * 5} height={15} fill={EMPTY} />
      <rect x={3 + STEP * 5 - full} y={38} width={full} height={15} fill={colour} />
      {Array.from({ length: 5 }, (_, i) => <rect key={i} x={3 + i * STEP} y={38} width={STEP} height={15} fill="none" stroke={INK} strokeWidth={0.9} />)}
      {Array.from({ length: 5 }, (_, i) => (frac / 20 >= i + 0.5 || (i === 0 && frac > 0)) && <g key={i} transform={`translate(${3 + STEP * (4.5 - i)} 36)`}><Thing /></g>)}
    </Pic>
  )
}

export const KIDS_EACH = 50
/** a child for every fifty pupils */
export function KidsPic({ pupils }: { pupils: number }) {
  const n = Math.max(1, Math.round(pupils / KIDS_EACH))
  const step = Math.min(17, 136 / n)
  return <Pic>{Array.from({ length: n }, (_, i) => <Kid key={i} x={138 - i * step} h={n > 9 ? 36 : 42} />)}</Pic>
}
/** so many of every five children; the last one is coloured in part */
export function SharePic({ frac }: { frac: number }) {
  const id = `kids-${Math.round(frac * 10)}`
  const [w, right] = [24, 136]
  return (
    <Pic>
      <clipPath id={id}><rect x={right + 12 - (frac / 100) * w * 5} y={0} width={(frac / 100) * w * 5} height={62} /></clipPath>
      {Array.from({ length: 5 }, (_, i) => <Kid key={i} x={right - i * w} h={46} grey />)}
      <g clipPath={`url(#${id})`}>{Array.from({ length: 5 }, (_, i) => <Kid key={i} x={right - i * w} h={46} />)}</g>
    </Pic>
  )
}
/** ten children, in the two colours, as the school divides */
export function PairPic({ frac }: { frac: number }) {
  const n = Math.round(frac * 10)
  return <Pic>{Array.from({ length: 10 }, (_, i) => <Kid key={i} x={138 - i * 14} h={38} tint={i < n ? '#4E7FA0' : undefined} />)}</Pic>
}
/** the first years' classes, a square each: a filled one is a regular class, an open one is special education (her colours) */
export function ClassesPic({ rows }: { rows: { squares: string[]; colors: (string | null)[] }[] }) {
  return <Pic>{rows.map((r, j) => r.squares.map((q, i) => <rect key={`${j}/${i}`} x={122 - i * 27} y={7 + j * 26} width={22} height={21} fill={q === 'open' ? '#fff' : (r.colors[i] ?? ORANGE)} stroke={q === 'open' ? (r.colors[i] ?? '#4E7FA0') : INK} strokeWidth={q === 'open' ? 3 : 1} />))}</Pic>
}
/** one classroom: a child for each pupil in it, the last one coloured in part */
export function RoomPic({ pupils }: { pupils: number }) {
  return <Pic>{Array.from({ length: Math.ceil(pupils) }, (_, i) => <Kid key={i} x={138 - (i % 12) * 11.5} y={20 + Math.floor(i / 12) * 18} h={16.5} grey={i + 0.5 > pupils} />)}</Pic>
}
/** ten stairs; the child stands on the school's */
export function StairsPic({ on }: { on: number }) {
  const w = 14
  const top = (i: number) => 56 - i * 2.6
  return (
    <Pic>
      {Array.from({ length: 10 }, (_, k) => k + 1).map((i) => <rect key={i} x={146 - i * w} y={top(i)} width={w} height={58 - top(i)} fill={i === on ? ORANGE : EMPTY} stroke={INK} strokeWidth={0.9} />)}
      {on > 0 && <Kid x={146 - on * w + w / 2} y={top(on)} h={28} />}
    </Pic>
  )
}
export const METRES_EACH = 200
/** the walk of half of the homes: a square for every two hundred metres, from the home to the gate */
export function WayPic({ metres }: { metres: number }) {
  const n = Math.max(0.4, metres / METRES_EACH)
  const w = Math.min(16, 104 / n)
  const right = 24 + n * w
  return (
    <Pic>
      <path d="M4,56 V34 H20 V56 M1,34 L12,26 L23,34 Z" fill="#9AA6B6" stroke="#56657D" strokeWidth={1.1} strokeLinejoin="round" /><rect x={9} y={46} width={6} height={10} fill="#fff" />
      {Array.from({ length: Math.ceil(n) }, (_, i) => <rect key={i} x={24 + i * w} y={46} width={Math.min(1, n - i) * w} height={10} fill="#E9A57F" stroke={INK} strokeWidth={0.9} />)}
      <path d={`M${right + 3},56 V43 L${right + 11},36 L${right + 19},43 V56 Z`} fill="#fff" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
      <Kid x={right - 5} y={46} h={26} />
    </Pic>
  )
}
/** accidents by the hour, midnight at the right; red hit a person on foot, the pale bands are the hours of coming and going */
export function HoursPic({ hours, school }: { hours: { h: number; all: number; ped: number }[]; school?: [number, number][] | number[][] }) {
  const top = Math.max(1, ...hours.map((h) => h.all))
  const w = 6
  const x = (h: number) => 147 - (h + 1) * w
  return (
    <Pic>
      {school?.map(([a, b]) => <rect key={a} x={147 - b * w} y={4} width={(b - a) * w} height={52} fill="#FBE58B" />)}
      {hours.map((h) => <g key={h.h}><rect x={x(h.h) + 0.6} y={56 - (h.all / top) * 46} width={w - 1.2} height={(h.all / top) * 46} fill="#B9BFC9" /><rect x={x(h.h) + 0.6} y={56 - (h.ped / top) * 46} width={w - 1.2} height={(h.ped / top) * 46} fill="#C4473A" /></g>)}
      <line x1={3} x2={147} y1={56.5} y2={56.5} stroke={INK} strokeWidth={1} />
    </Pic>
  )
}
/** pupils year by year, the first at the right */
export function YearsPic({ list }: { list: number[] }) {
  const top = Math.max(1, ...list)
  const w = 140 / Math.max(1, list.length)
  return <Pic>{list.map((n, i) => <rect key={i} x={146 - (i + 1) * w + 1.5} y={56 - (n / top) * 50} width={w - 3} height={(n / top) * 50} fill={ORANGE} />)}</Pic>
}
