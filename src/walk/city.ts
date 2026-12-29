// The neighbourhood as it stands: the city's own houses at their real heights, on its own plots, roads and pavements.
// What stands in the streets is set down by dress.ts, what moves by life.ts, and the school's own grounds by school.ts.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2, Plan, Street as Real } from '../find/api'
import type { Crossing } from './traffic'
import { Floor, GARDEN, HOUSE, Houses, LANE, PAVED, ROAD, SCHOOL, ZEBRA, far, inside, metresIn, nearestStreet, onLine } from './ground'
import { housesOf } from './houses'
import { pavement } from './pavement'
import { park } from './cars'
import { kerbside } from './kerbside'
import { Setter, roll } from './stagehand'

/** the ground, the streets and the houses, before anything is drawn: the walk is laid on them first */
export function survey(plan: Plan, cars: P2[][], real: Real) {
  const to = metresIn(plan.frame)
  const streets = real.ground.ways.map((w) => ({ line: w.line.map(to), half: w.half, name: w.name }))
  const houses = plan.base.buildings.map((b) => b.ring.map(to))
  const [road, paved] = [real.ground.road, real.ground.paved].map((all) => all.map((rings) => rings.map((r) => r.map(to))))
  const school = real.ground.school && { ring: real.ground.school.ring.map(to), gate: to(real.ground.school.gate), sure: real.ground.school.sure }
  // the school's own houses, not whatever stands near it
  const centre = (r: P2[]): P2 => [r.reduce((a, p) => a + p[0], 0) / r.length, r.reduce((a, p) => a + p[1], 0) / r.length]
  const ours = houses.map((r) => !!school && r.length > 3 && inside(centre(r), school.ring))
  const wet = new Floor(plan.frame.radius, road.map((r) => ({ kind: ROAD, rings: r })))
  const crossings: Crossing[] = []
  for (const z of real.crossings) {
    const st = nearestStreet(to(z.at), streets)
    if (!st || st.d > st.street.half + 3) continue
    let at = st.at
    // out of the middle of a junction, to its own road
    for (let k = 0; k < 12 && streets.some((o) => o !== st.street && onLine(at, o.line).d < o.half + 1.9 && Math.abs(onLine(at, o.line).dir[0] * st.dir[0] + onLine(at, o.line).dir[1] * st.dir[1]) < 0.8); k++) {
      const o = nearestStreet(at, streets.filter((s) => s !== st.street))!
      const away = Math.sign((at[0] - o.at[0]) * st.dir[0] + (at[1] - o.at[1]) * st.dir[1]) || 1
      at = [at[0] + st.dir[0] * away * 0.7, at[1] + st.dir[1] * away * 0.7]
    }
    const on = onLine(at, st.street.line)
    if (crossings.some((c) => c.street === st.street && far(c.at, on.at) < 3.6)) continue
    // as wide as the asphalt is there, not as the street is on the whole
    const edge = (k: number) => {
      const p = (d: number): P2 => [on.at[0] - on.dir[1] * k * d, on.at[1] + on.dir[0] * k * d]
      let d = Math.max(1, st.street.half - 1.5)
      while (d < st.street.half + 4 && wet.at(p(d)) === ROAD) d += 0.25
      return d
    }
    const [l, r] = [edge(-1), edge(1)]
    const at2: P2 = [on.at[0] - on.dir[1] * (r - l) / 2, on.at[1] + on.dir[0] * (r - l) / 2]
    const half = (l + r) / 2
    const end = (k: number): P2 => [at2[0] - on.dir[1] * k * (half + 0.7), at2[1] + on.dir[0] * k * (half + 0.7)]
    crossings.push({ id: crossings.length, at: at2, dir: on.dir, half, ends: [end(-1), end(1)], lit: z.lit, street: st.street })
  }
  const gardens = plan.base.green.map((g) => g.ring.map(to)).filter((r) => r.length > 3)
  const floor = new Floor(plan.frame.radius, [
    ...gardens.map((g) => ({ kind: GARDEN, rings: [g] })),
    ...(school ? [{ kind: SCHOOL, rings: [school.ring] }] : []),
    ...paved.map((r) => ({ kind: PAVED, rings: r })),
    ...real.bikeways.map((w) => ({ kind: LANE, rings: [w.line.map(to)], line: Math.min(3.5, Math.max(1.2, w.width ?? 2)) })),
    ...road.map((r) => ({ kind: ROAD, rings: r })),
    ...crossings.map((c) => ({ kind: ZEBRA, line: 3, rings: [[-1, 1].map((k): P2 => [c.at[0] - c.dir[1] * k * (c.half + 0.4), c.at[1] + c.dir[0] * k * (c.half + 0.4)])] })),
    ...houses.map((r) => ({ kind: HOUSE, rings: [r] })),
  ])
  // where nobody looked at the photo the rows by the kerbs are drawn, and where somebody did, the gaps in them are closed
  const row = kerbside({ to, streets, floor, crossings }, real, cars.map((c) => c.map(to)))
  const stand = row.cars
  const mid = stand.map((c): P2 => [(c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2])
  return { to, crossings, stand, mid, /** the rows are ours, and not the photo's */ drawn: !cars.length, motos: row.motos, streets, houses, ours, gardens, road, paved, school, floor, blocks: new Houses(houses, streets), radius: plan.frame.radius, /** the tops of the front walls along the walk: where, which way the pavement is, how high */ ledges: [] as { at: P2; out: P2; high: number }[], /** the front door the walk begins at (home.ts) */ home: null as { at: P2; out: P2; n: number; street: string | null } | null }
}
export type Land = ReturnType<typeof survey>
/** what keeps to itself: no front wall, no tree and no lamp is put where one of these stands */
export type Keep = { at: P2; r: number }[]

export function* city(plan: Plan, land: Land, real: Real, path: P2[], sights: P2[][], keep: Keep): Generator<void, { group: THREE.Group; heights: Map<number, number> }> {
  const heights = new Map<number, number>()
  const { stand, mid } = land
  const group = new THREE.Group()
  const set = new Setter(group, path)
  const small = matchMedia('(max-width: 760px)').matches

  // ---- the ground, and what is painted on it and planted beside it
  yield* pavement(group, land, real, path, sights, keep, small, set)

  yield
  // ---- the houses
  yield* housesOf(plan, land, real, path, set, group, heights)

  yield
  // ---- the cars, each where the photo has it. Their colours are ours: the photo's are not kept.
  // nobody parks on a crossing, nor where he would hide whoever waits at it
  const hides = (p: P2) => land.crossings.some((c) => Math.abs((p[0] - c.at[0]) * c.dir[0] + (p[1] - c.at[1]) * c.dir[1]) < 7.5 && Math.abs((p[0] - c.at[0]) * -c.dir[1] + (p[1] - c.at[1]) * c.dir[0]) < c.half + 1)
  const free = stand.map((_, i) => i).filter((i) => !hides(mid[i]) && onLine(mid[i], path).d > 1.5 && !sights.some((l) => onLine(mid[i], l).d < 2.7))
  const cars = free.flatMap((i) => {
    const c = stand[i]
    const [l, w] = [far(c[1], c[2]), far(c[0], c[1])]
    const [a, b] = l > w ? [c[1], c[2]] : [c[0], c[1]]
    const long = Math.max(l, w)
    const d: P2 = [(b[0] - a[0]) / long, (b[1] - a[1]) / long]
    // what each wheel stands on, when the car is moved `by` to its side
    const under = (by: number) => [-1, 1].flatMap((k) => [-1.4, 1.4].map((f) => land.floor.at([mid[i][0] + d[0] * f - d[1] * (by + k * 0.86), mid[i][1] + d[1] * f + d[0] * (by + k * 0.86)])))
    const driven = (n: number) => n === ROAD || n === LANE || n === ZEBRA
    let by = 0
    // the photo is a hand's breadth off here and there: no wheel stands inside the kerb
    if (under(0).some(driven) && !under(0).every(driven)) by = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.05, 1.2].flatMap((k) => [k, -k]).find((k) => under(k).every(driven)) ?? 0
    const at = under(by)
    // nor does it stand through the wall between the pavement and a garden
    if (at.includes(PAVED) && !at.every((n) => n === PAVED || driven(n))) return []
    return [{ x: mid[i][0] - d[1] * by, y: 0.02, z: mid[i][1] + d[0] * by, turn: Math.atan2(-d[1], d[0]) + (roll(i + 77) > 0.5 ? Math.PI : 0), long }]
  })
  yield* park(set, path, cars, small)
  return { group, heights }
}

/** a metre of metal fence, to be stretched along its line */
export function railing(high: number, bars = 9) {
  const parts = [new THREE.BoxGeometry(1, 0.05, 0.04).translate(0, high - 0.04, 0), new THREE.BoxGeometry(1, 0.05, 0.04).translate(0, 0.12, 0)]
  for (let i = 0; i < bars; i++) parts.push(new THREE.BoxGeometry(0.022, high, 0.022).translate(-0.5 + (i + 0.5) / bars, high / 2, 0))
  parts.push(new THREE.BoxGeometry(0.06, high + 0.05, 0.06).translate(-0.5, high / 2, 0))
  return mergeGeometries(parts)
}
