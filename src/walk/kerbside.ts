// The cars that stand along the kerbs. Nobody finds a free place in Tel Aviv: a gap is taken by scooters before it is one.
// Where the city's photo was read they stand as it has them; everywhere else they are drawn,
// not counted: a row by the pavement with a gap here and there, as such streets are, and the same at every visit.
import type { P2, Street as Real } from '../find/api'
import type { Crossing } from './traffic'
import { ROAD, even, far, onLine, type Floor, type Street } from './ground'
import { roll } from './stagehand'

/** on which side of a street cars stand: 2 is both, 0 none. A narrow one has room for one row, and is driven beside it */
export const rowsOf = (st: Street, i: number): 0 | 1 | -1 | 2 => (st.half < 2.7 || !/\p{L}/u.test(st.name ?? '') || /^(שביל|משעול|סמטת)/.test(st.name ?? '') ? 0 : st.half < 3.4 ? (roll(i + 0.83) > 0.5 ? 1 : -1) : 2)
/** how far from the middle of its street a car drives that has a row on one side only */
export const BESIDE = 0.8

export function kerbside(land: { to: (p: P2) => P2; streets: Street[]; floor: Floor; crossings: Crossing[] }, real: Real, /** those that the photo has: the rows are closed round them */ seen: P2[][] = []): { cars: P2[][]; /** the scooters that take the gaps, looking at the pavement */ motos: { at: P2; turn: number }[] } {
  const { to, streets, floor, crossings } = land
  const stops = real.things.filter((t) => t.kind === 'stop').map((t) => to(t.at))
  // where the city's rules are known, nobody stands by a red kerb
  const red = (real.facts?.kerbs ?? []).filter((k) => k.paint !== 'blue-white').map((k) => k.line.map(to))
  // a bicycle lane that is painted on the road is kept free
  const lanes = real.bikeways.map((w) => ({ line: w.line.map(to), room: Math.min(3.5, Math.max(1.2, w.width ?? 2)) / 2 + 0.75 }))
  const out: P2[][] = [...seen]
  const motos: { at: P2; turn: number }[] = []
  streets.forEach((st, i) => {
    const rows = rowsOf(st, i)
    if (!rows || st.line.length < 2) return
    const line = even(st.line, 0.5)
    for (const side of rows === 2 ? [1, -1] : [rows]) {
      for (let s = 9 + roll(i * 3 + side) * 5; s < line.length / 2 - 9; ) {
        const n = Math.round(s * 2 + side * 7 + i * 131)
        const long = 3.75 + roll(n) * 0.95
        const j = Math.round((s + long / 2) * 2)
        s += long + 0.42 + roll(n + 0.4) * 0.4
        // a piece too short for a car, or before a gate: the scooters have it
        const left = roll(n + 0.7) < 0.06
        if (!line[j + 4]) continue
        const [p, a, b] = [line[j], line[j - 4], line[j + 4]]
        const m = far(a, b) || 1
        const d: P2 = [(b[0] - a[0]) / m, (b[1] - a[1]) / m]
        const o: P2 = [-d[1] * side, d[0] * side]
        const at = (k: number, f = 0): P2 => [p[0] + o[0] * k + d[0] * f, p[1] + o[1] * k + d[1] * f]
        // to the edge of the asphalt, as it runs along the whole car
        const edge = (f: number) => { let k = Math.max(1, st.half - 1.5); while (k < st.half + 2.5 && floor.at(at(k, f)) === ROAD) k += 0.1; return k }
        const e = Math.min(edge(-1.7), edge(0), edge(1.7))
        if (e < st.half - 0.9 || e > st.half + 1.6) continue
        const c = at(e - 1.12 - roll(n + 0.2) * 0.12)
        if (![-1, 1].every((k) => [-0.75, 0.6].every((w) => floor.at([c[0] + d[0] * k * long * 0.42 + o[0] * w, c[1] + d[1] * k * long * 0.42 + o[1] * w]) === ROAD))) continue
        if (streets.some((q) => q !== st && onLine(c, q.line).d < q.half + 4.2 && Math.abs(onLine(c, q.line).dir[0] * d[0] + onLine(c, q.line).dir[1] * d[1]) < 0.85)) continue
        if (crossings.some((x) => far(x.at, c) < x.half + 5.5) || stops.some((q) => far(q, c) < 13) || red.some((l) => onLine(c, l).d < 2.1) || lanes.some((l) => l.line.length > 1 && onLine(c, l.line).d < l.room)) continue
        if (out.some((q) => far([(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2], c) < 4.3)) continue
        if (left) {
          for (const f of [-1.5, -0.7, 0.1, 0.9, 1.6]) if (roll(n + f) > 0.1) { const q = at(e - 0.95, f); motos.push({ at: q, turn: Math.atan2(o[0], o[1]) + (roll(n * 3 + f) - 0.5) * 0.4 }) }
          continue
        }
        const lean = (roll(n + 0.9) - 0.5) * 0.045
        const [u, v]: P2[] = [[d[0] - d[1] * lean, d[1] + d[0] * lean], [-(d[1] + d[0] * lean), d[0] - d[1] * lean]]
        out.push(([[-1, -1], [-1, 1], [1, 1], [1, -1]] as P2[]).map(([f, w]): P2 => [c[0] + (u[0] * f * long) / 2 + v[0] * w * 0.9, c[1] + (u[1] * f * long) / 2 + v[1] * w * 0.9]))
      }
    }
  })
  return { cars: out, motos }
}
