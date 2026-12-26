// The ways to the school: the shortest walk along the streets of the plan from every building around it to its gate, and
// how much of all the walking each piece of street carries. Computed, nobody was counted. The server does the same for
// Tel Aviv with the houses that belong to the school (server/app/think.py); here there is no such list, so every building counts once.
import type { P2, Plan, PlanPlace } from '../find/api'
import { SQUASH, U } from './around'

type XY = [number, number]
const metres = ([x, y]: P2): XY => [x / U, y / (U * SQUASH)]
const map = ([x, y]: XY): P2 => [Math.round(x * U), Math.round(y * U * SQUASH)]
const far = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1])
/** how far apart two points of the map are on the ground */
export const gap = (a: P2, b: P2) => far(metres(a), metres(b))

const STEP = 12 // metres between the points of a street
const REACH = 300
const DOOR = 60 // a building farther than this from any street is not counted
const LEAST = 0.03 // a thinner way is not drawn

export type Way = { share: number; line: P2[] }
export type Ways = { homes: number; ways: Way[]; places: PlanPlace[]; /** the part of the walks that pass by a point */ at: (p: P2) => number }

export function waysOf(plan: Plan, gate: P2): Ways {
  // ---------- the streets as points, one every few metres ----------
  const points: XY[] = []
  const next: { to: number; d: number }[][] = []
  const names: (string | null)[] = []
  const known = new Map<string, number>()
  const add = (p: XY, key: string | null, name: string | null) => {
    const was = key === null ? undefined : known.get(key)
    if (was !== undefined) return was
    const i = points.push(p) - 1
    next.push([])
    names.push(name)
    if (key !== null) known.set(key, i)
    return i
  }
  const join = (a: number, b: number) => {
    const d = far(points[a], points[b])
    next[a].push({ to: b, d })
    next[b].push({ to: a, d })
  }
  for (const s of plan.base.streets) {
    if (s.walk === false) continue
    for (let i = 1; i < s.line.length; i++) {
      const [a, b] = [metres(s.line[i - 1]), metres(s.line[i])]
      const n = Math.max(1, Math.round(far(a, b) / STEP))
      let last = add(a, s.line[i - 1].join(), s.name)
      for (let k = 1; k <= n; k++) {
        const here = k === n ? add(b, s.line[i].join(), s.name) : add([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n], null, s.name)
        if (here !== last) join(last, here)
        last = here
      }
    }
  }
  const nothing: Ways = { homes: 0, ways: [], places: [], at: () => 0 }
  const nearest = (p: XY, only?: (i: number) => boolean) => {
    let [best, d] = [-1, Infinity]
    points.forEach((q, i) => {
      const x = far(p, q)
      if (x < d && (!only || only(i))) [best, d] = [i, x]
    })
    return { i: best, d }
  }
  const door = metres(gate)

  // ---------- the shortest walk from every point to the gate ----------
  // small pieces that touch nothing (a path inside a yard) lead nowhere: the gate opens to the largest net within reach
  const net = new Int32Array(points.length).fill(-1)
  const sizes: number[] = []
  points.forEach((_, i) => {
    if (net[i] >= 0) return
    const id = sizes.length
    const stack = [i]
    net[i] = id
    let n = 0
    while (stack.length) {
      const a = stack.pop()!
      n++
      for (const { to } of next[a]) if (net[to] < 0) (net[to] = id), stack.push(to)
    }
    sizes.push(n)
  })
  if (!points.length) return nothing
  const main = sizes.indexOf(Math.max(...sizes))
  const start = nearest(door, (i) => net[i] === main).i
  const cost = new Float64Array(points.length).fill(Infinity)
  const back = new Int32Array(points.length).fill(-1)
  const done = new Uint8Array(points.length)
  cost[start] = 0
  const open = new Set([start])
  while (open.size) {
    let a = -1
    for (const i of open) if (a < 0 || cost[i] < cost[a]) a = i
    open.delete(a)
    done[a] = 1
    for (const { to, d } of next[a]) if (!done[to] && cost[a] + d < cost[to]) {
      cost[to] = cost[a] + d
      back[to] = a
      open.add(to)
    }
  }

  // ---------- every building walks once ----------
  const load = new Float64Array(points.length) // the walks on the piece from a point toward the gate
  let homes = 0
  for (const b of plan.base.buildings) {
    if (b.school) continue
    const c = metres([b.ring.reduce((s, p) => s + p[0], 0) / b.ring.length, b.ring.reduce((s, p) => s + p[1], 0) / b.ring.length])
    if (far(c, door) > REACH) continue
    const from = nearest(c, (i) => cost[i] < Infinity)
    if (from.i < 0 || from.d > DOOR) continue
    homes++
    for (let i = from.i; i >= 0; i = back[i]) load[i]++
  }
  if (!homes) return nothing
  const share = (i: number) => load[i] / homes

  // ---------- as lines: a line goes on while the walks on it stay the same ----------
  const busy = points.map((_, i) => i).filter((i) => back[i] >= 0 && share(i) >= LEAST)
  const into = new Map<number, number[]>()
  for (const i of busy) into.set(back[i], [...(into.get(back[i]) ?? []), i])
  const ways: Way[] = []
  for (const i of busy) {
    const before = into.get(i) ?? []
    if (before.length === 1 && load[before[0]] === load[i]) continue
    const line = [i]
    let j = i
    while (back[j] >= 0) {
      line.push(back[j])
      const k = back[j]
      if (back[k] < 0 || load[k] !== load[i] || (into.get(k)?.length ?? 0) > 1) break
      j = k
    }
    ways.push({ share: share(i), line: line.map((x) => map(points[x])) })
  }

  // ---------- where the walks turn, and the stretch most of them share ----------
  const ahead = (i: number, d: number) => {
    let j = i
    while (back[j] >= 0 && cost[i] - cost[j] < d) j = back[j]
    return j
  }
  const heaviest = (i: number, d: number) => {
    let j = i
    while (cost[j] - cost[i] < d) {
      const b = (into.get(j) ?? []).sort((x, y) => load[y] - load[x])[0]
      if (b === undefined) break
      j = b
    }
    return j
  }
  const place = (kind: 'turn' | 'walk', n: number, i: number, more: Partial<PlanPlace>): PlanPlace => ({ id: `${kind}${n}`, kind, title: '', body: null, at: map(points[i]), metres: Math.round(far(points[i], door)), source: 'computed', fast: false, street: names[i], label: names[i], ...more })
  const turns: { i: number; bend: number }[] = []
  for (const i of [...busy].sort((a, b) => load[b] - load[a])) {
    if (share(i) < 0.08 || cost[i] < 25 || next[i].length < 3) continue
    const [f, t] = [heaviest(i, 22), ahead(i, 22)]
    if (f === i || t === i) continue
    const [p, a, b] = [points[i], points[f], points[t]]
    const bend = Math.abs(((Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0])) * 180) / Math.PI + 540) % 360 - 180
    if (Math.abs(bend) < 50 || turns.some((x) => far(points[x.i], p) < 40)) continue
    turns.push({ i, bend })
    if (turns.length === 6) break
  }
  const places = turns.map((x, n) => place('turn', n + 1, x.i, { title: 'פנייה בדרך' }))
  const [s0, s1] = [heaviest(start, 25), heaviest(start, 105)]
  if (cost[s1] - cost[s0] >= 40) {
    const line = [s1]
    while (line[line.length - 1] !== s0 && back[line[line.length - 1]] >= 0) line.push(back[line[line.length - 1]])
    const mid = line[Math.floor(line.length / 2)]
    places.push(place('walk', 1, mid, { title: 'הקטע שהכי הרבה דרכים עוברות בו', body: `${Math.round(cost[s1] - cost[s0])} מ׳`, line: line.map((x) => map(points[x])) }))
  }
  const near = busy.map((i) => ({ p: points[i], v: share(i) }))
  return {
    homes, ways, places,
    at: (q) => {
      const p = metres(q)
      let most = 0
      for (const x of near) if (x.v > most && far(p, x.p) <= 18) most = x.v
      return most
    },
  }
}
