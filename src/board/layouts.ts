import saved from './paths.json'

// The board's shape. Each layout is one SVG path; squares are placed along it,
// so editing `d` reshapes the whole board. Units are SVG user units.

export type Layout = {
  name: 'wide' | 'narrow'
  width: number
  height: number
  /** the path, from the door (first square) to the gate (last square) */
  d: string
  /** width of the path band */
  band: number
  /** length of a station square relative to a plain square */
  stationWeight: number
  /** vignette and time-label sizes */
  vignette: { station: [number, number]; small: [number, number]; time: [number, number] }
}

// Laptop and projector. The page fits a 16:9 screen with the card beside the board,
// so the board itself is a little taller than 16:9. Starts bottom right, three S-runs, ends top left.
// A path saved from edit mode (?edit=1) replaces the one written here. Set it back to null to undo.
const savedPaths = saved as { wide: string | null; narrow: string | null }

const WIDE_D = [
    'M 1300 880',
    'C 1100 850, 930 905, 760 878',
    'S 430 855, 300 875',
    'C 60 885, 60 515, 300 520',
    'C 500 535, 680 490, 860 515',
    'S 1050 535, 1100 522',
    'C 1345 505, 1345 140, 1100 148',
    'C 900 158, 720 120, 540 142',
    'S 250 165, 110 130',
].join(' ')

export const wide: Layout = {
  name: 'wide',
  width: 1400,
  height: 1000,
  d: savedPaths.wide ?? WIDE_D,
  band: 112,
  stationWeight: 1.7,
  vignette: { station: [210, 160], small: [140, 108], time: [140, 60] },
}

// Phone, 390 wide: a vertical zigzag that scrolls, starting at the top. The path runs straight
// down one side, then crosses to the other, so the vignettes can alternate sides.
const zig = (() => {
  const top = 60
  const run = 380 // straight stretch along one side
  const cross = 230 // height of each crossing
  const runs = 6
  const xs = [292, 98]
  let y = top
  let d = `M ${xs[0]} ${y}`
  for (let i = 0; i < runs; i++) {
    const x0 = xs[i % 2]
    const x1 = xs[(i + 1) % 2]
    y += run
    d += ` L ${x0} ${y}`
    if (i === runs - 1) break
    d += ` C ${x0} ${y + cross * 0.6}, ${x1} ${y + cross * 0.4}, ${x1} ${y + cross}`
    y += cross
  }
  return { d, height: y + top }
})()

export const narrow: Layout = {
  name: 'narrow',
  width: 390,
  height: zig.height,
  d: savedPaths.narrow ?? zig.d,
  band: 128,
  stationWeight: 1.6,
  vignette: { station: [176, 136], small: [150, 112], time: [120, 52] },
}

/** The paths as written in this file, before any saved edit (edit mode's "back to the original"). */
export const builtInPaths = { wide: WIDE_D, narrow: zig.d }
