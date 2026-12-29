// What already stands in the photograph. The camera is known from the two lines (camera.ts), so a bollard is looked for where one can stand
// and as large as it must be there: two upright edges, a plain body between them and an end above. Bollards of a street are all alike and stand in one
// line, and that is what tells them from a wheel or a doorway. Computed here in the browser; whoever looks at the picture corrects it by hand.
import * as THREE from 'three'
import { pointOf, type P2, type View } from './camera'

/** a post that stands in the street: where, how high and how thick, in metres */
export type Post = { s: number; t: number; h: number; d: number; /** where its foot is seen, if it leans */ foot?: { s: number; t: number } }
export type Kind = 'bollard' | 'pole'
type Rgb = Float32Array
type Eye = { px: Rgb; w: number; h: number; m: Float64Array; right: THREE.Vector3; view: View }

const LONG = 1500
/** the picture as numbers, a little softened */
export function look(photo: HTMLCanvasElement, view: View): Eye {
  const k = Math.min(1, LONG / Math.max(photo.width, photo.height))
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [Math.round(photo.width * k), Math.round(photo.height * k)]
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.imageSmoothingQuality = 'high'
  g.drawImage(photo, 0, 0, c.width, c.height)
  const d = g.getImageData(0, 0, c.width, c.height).data
  const px = new Float32Array(c.width * c.height * 3)
  for (let i = 0, j = 0; i < d.length; i += 4, j += 3) (px[j] = d[i] / 255), (px[j + 1] = d[i + 1] / 255), (px[j + 2] = d[i + 2] / 255)
  view.camera.updateMatrixWorld()
  const m = new THREE.Matrix4().multiplyMatrices(view.camera.projectionMatrix, view.camera.matrixWorldInverse)
  return { px, w: c.width, h: c.height, m: Float64Array.from(m.elements), right: new THREE.Vector3(1, 0, 0).applyQuaternion(view.camera.quaternion), view }
}
const at = new THREE.Vector3()
/** a post in the picture: its foot and its head, x y and half the width, in pixels. null: behind the camera */
function seen(e: Eye, p: Post): number[] | null {
  pointOf(e.view, p.s, p.t, at)
  const out: number[] = []
  const m = e.m
  for (const y of [0, p.h]) {
    const w = m[3] * at.x + m[7] * y + m[11] * at.z + m[15]
    if (w < 0.2) return null
    const x = (m[0] * at.x + m[4] * y + m[8] * at.z + m[12]) / w
    const v = (m[1] * at.x + m[5] * y + m[9] * at.z + m[13]) / w
    out.push(((x + 1) / 2) * e.w, ((1 - v) / 2) * e.h, ((m[0] * e.view.camera.scale.x * p.d) / 2 / w / 2) * e.w)
  }
  return out
}
const N = 12
/** 0 to 1: how much what is there looks like a post of this size */
function score(e: Eye, p: Post, ends: boolean): number {
  const q = seen(e, p)
  if (!q) return 0
  const [x0, y0, r0, x1, y1, r1] = q
  if (r1 < 2.2 || y0 - y1 < 14) return 0
  const { px, w, h } = e
  const colour = (x: number, y: number) => {
    const [i, j] = [Math.round(x), Math.round(y)]
    return i < 0 || j < 0 || i >= w || j >= h ? -1 : (j * w + i) * 3
  }
  const far = (a: number, b: number) => (a < 0 || b < 0 ? 0 : Math.abs(px[a] - px[b]) + Math.abs(px[a + 1] - px[b + 1]) + Math.abs(px[a + 2] - px[b + 2]))
  let [left, right, body, n] = [0, 0, 0, 0]
  let before = -1
  for (let i = 0; i < N; i++) {
    const u = 0.1 + (0.84 * i) / (N - 1)
    const [x, y, r] = [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, r0 + (r1 - r0) * u]
    const c = colour(x, y)
    if (c < 0) continue
    n++
    const step = Math.max(1, r * 0.16)
    left += Math.min(1, far(colour(x - r + step, y), colour(x - r - step, y)) / 0.2)
    right += Math.min(1, far(colour(x + r - step, y), colour(x + r + step, y)) / 0.2)
    // plain: across its middle, and from one height to the next
    const flat = far(colour(x - r * 0.4, y), colour(x + r * 0.4, y)) + (before < 0 ? 0 : far(before, c))
    body += Math.max(0, 1 - flat / 0.5)
    before = c
  }
  if (n < N * 0.7) return 0
  let sum = Math.min(left, right) / n
  sum = sum * 0.75 + ((left + right) / 2 / n) * 0.25
  if (!ends) return sum * (body / n)
  // where it ends: round above and below, as far as one looks down on it
  const c = e.view.camera.position
  const away = Math.hypot(at.x - c.x, at.z - c.z)
  const end = (y: number, r: number, over: number, way: number) => {
    const edge = y + way * r * (over / Math.hypot(over, away))
    const step = Math.max(1, r * 0.14)
    let k = 0
    for (const a of [-0.3, 0, 0.3]) k += Math.min(1, far(colour((way < 0 ? x1 : x0) + a * r, edge + way * step), colour((way < 0 ? x1 : x0) + a * r, edge - way * step)) / 0.2) / 3
    return k
  }
  return sum * (body / n) * (0.25 + 0.75 * end(y1, r1, c.y - p.h, -1)) * (0.25 + 0.75 * end(y0, r0, c.y, 1))
}
const range = (a: number, b: number, n: number) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1))
/** the colour of its middle */
function hue(e: Eye, p: Post): number[] | null {
  const q = seen(e, p)
  if (!q) return null
  const f = p.foot && seen(e, { ...p, ...p.foot })
  const sum = [0, 0, 0]
  let n = 0
  for (let i = 0; i < 9; i++) for (const a of [-0.35, 0, 0.35]) {
    const u = 0.25 + i * 0.07
    const [x, y] = [Math.round((f || q)[0] * (1 - u) + q[3] * u + a * q[5]), Math.round((f || q)[1] * (1 - u) + q[4] * u)]
    if (x < 0 || y < 0 || x >= e.w || y >= e.h) continue
    n++
    for (let k = 0; k < 3; k++) sum[k] += e.px[(y * e.w + x) * 3 + k]
  }
  return n > 9 ? sum.map((v) => v / n) : null
}
/** two of one make, one of them perhaps in the shade: another brightness, but not another colour */
function alike(a: number[] | null, b: number[] | null) {
  if (!a || !b) return false
  const [x, y] = [a, b].map((c) => (c[0] + c[1] + c[2]) / 3 + 0.02)
  return Math.max(x / y, y / x) < 1.7 && Math.abs(a[0] / x - b[0] / y) + Math.abs(a[2] / x - b[2] / y) < 0.13
}
/** moved a little every way, as long as it fits better */
function settle(e: Eye, p: Post, ends: boolean, free: ('s' | 't' | 'h' | 'd')[]): { p: Post; k: number } {
  let best = { p, k: score(e, p, ends) }
  for (const step of [0.06, 0.03, 0.015, 0.007]) for (let turn = 0; turn < 4; turn++) {
    const was = best.k
    for (const f of free) for (const s of [-1, 1]) {
      const by = f === 's' ? Math.max(1, Math.hypot(best.p.s, best.p.t + e.view.wallAt)) * step * s : f === 't' ? step * s : best.p[f] * step * s
      const next = { ...best.p, [f]: best.p[f] + by }
      const k = score(e, next, ends)
      if (k > best.k) best = { p: next, k }
    }
    if (best.k === was) break
  }
  return best
}
type Shape = { x0: number; y0: number; x1: number; y1: number; r: number }
/** the same post followed on the picture itself, where it may lean: how well its outline lies on edges */
function outline(e: Eye, q: Shape, grow: number, dips: [number, number]): number {
  const { px, w, h } = e
  const far = (x: number, y: number, u: number, v: number) => {
    const [i, j, k, l] = [Math.round(x), Math.round(y), Math.round(u), Math.round(v)]
    if (Math.min(i, k, j, l) < 0 || Math.max(i, k) >= w || Math.max(j, l) >= h) return 0
    const [a, b] = [(j * w + i) * 3, (l * w + k) * 3]
    return Math.min(1, (Math.abs(px[a] - px[b]) + Math.abs(px[a + 1] - px[b + 1]) + Math.abs(px[a + 2] - px[b + 2])) / 0.3)
  }
  const g = Math.max(1, Math.min(3, q.r * 0.1))
  let [side, inside] = [0, 0]
  const n = 26
  for (let i = 0; i < n; i++) {
    const u = 0.08 + (0.88 * i) / (n - 1)
    const [x, y, r] = [q.x0 + (q.x1 - q.x0) * u, q.y0 + (q.y1 - q.y0) * u, q.r * (1 + (grow - 1) * (1 - u))]
    side += (far(x - r - g, y, x - r + g, y) + far(x + r - g, y, x + r + g, y)) / 2 / n
    inside += (far(x - r * 0.72 - g, y, x - r * 0.72 + g, y) + far(x + r * 0.72 - g, y, x + r * 0.72 + g, y)) / 2 / n
  }
  let ends = 0
  for (const a of [-0.7, -0.35, 0, 0.35, 0.7]) {
    const c = Math.sqrt(1 - a * a)
    const [yt, yb] = [q.y1 - q.r * dips[0] * c, q.y0 + q.r * grow * dips[1] * c]
    ends += (far(q.x1 + a * q.r, yt - g, q.x1 + a * q.r, yt + g) + 0.5 * far(q.x0 + a * q.r, yb - g, q.x0 + a * q.r, yb + g)) / 7.5
  }
  return side + ends * 0.8 - inside * 0.5
}
/** on the picture, then back to the street. `d`: as thick as its sisters */
function follow(e: Eye, p: Post, d: number | null): Post & { k: number } | null {
  const q = seen(e, p)
  if (!q) return null
  const c = e.view.camera.position
  const away = Math.hypot(p.s, p.t + e.view.wallAt)
  const dips: [number, number] = [(c.y - p.h) / Math.hypot(c.y - p.h, away), c.y / Math.hypot(c.y, away)]
  const grow = q[2] / q[5]
  const r = d ? (q[5] * d) / p.d : q[5]
  let best = { q: { x0: q[0], y0: q[1], x1: q[3], y1: q[4], r }, k: -9 }
  const from = best.q
  for (const a of [-1, -0.66, -0.33, 0, 0.33, 0.66, 1]) for (const b of [-0.5, 0, 0.5]) for (const l of [-0.3, 0]) for (const z of d ? [1] : [0.85, 1, 1.15]) {
    const n = { x0: from.x0 + (a + l) * r, y0: from.y0, x1: from.x1 + a * r, y1: from.y1 + b * r, r: r * z }
    const k = outline(e, n, grow, dips)
    if (k > best.k) best = { q: n, k }
  }
  for (const step of [0.2, 0.1, 0.05, 0.025]) for (let turn = 0; turn < 5; turn++) {
    const was = best.k
    const by = Math.max(0.5, step * r)
    const tries: Partial<Shape>[] = [-by, by].flatMap((m) => {
      const o = best.q
      return [{ x0: o.x0 + m, x1: o.x1 + m }, { x1: o.x1 + m }, { x0: o.x0 + m }, { y1: o.y1 + m }, { y0: o.y0 + m }, { r: d ? Math.min(r * 1.05, Math.max(r * 0.95, o.r + m * 0.5)) : Math.min(r * 1.35, Math.max(r * 0.7, o.r + m * 0.5)) }]
    })
    for (const t of tries) {
      const n = { ...best.q, ...t }
      // a post stands: it leans no more than the camera was tilted
      if (Math.abs(n.x0 - n.x1 - (q[0] - q[3])) > 0.09 * (n.y0 - n.y1)) continue
      const k = outline(e, n, grow, dips)
      if (k > best.k) best = { q: n, k }
    }
    if (best.k === was) break
  }
  return { ...streetOf(e.view, [best.q.x1 / e.w, best.q.y1 / e.h], [best.q.x0 / e.w, best.q.y0 / e.h], p.h), d: (p.d * best.q.r) / q[5], k: best.k }
}
/** the head and the foot of a post on the picture (0 to 1), as a place in the street. Its height follows from the two; `h` if it cannot */
export function streetOf(v: View, head: P2, foot: P2, h: number): { s: number; t: number; h: number; foot: { s: number; t: number } } {
  const c = v.camera.position
  const ray = ([x, y]: P2) => new THREE.Vector3(x * 2 - 1, 1 - y * 2, 0.5).unproject(v.camera).sub(c)
  const down = ray(foot)
  const g = down.multiplyScalar(-c.y / Math.min(-1e-3, down.y)).add(c)
  const far = Math.hypot(g.x - c.x, g.z - c.z)
  // the head is over the foot: as far away as it
  const up = ray(head)
  const q = up.multiplyScalar(far / Math.hypot(up.x, up.z)).add(c)
  const place = (p: THREE.Vector3) => ({ s: p.dot(v.along), t: p.dot(v.across) - v.wallAt })
  return { ...place(q), h: Math.max(0.2, Math.min(4, q.y || h)), foot: place(g) }
}
/** the posts of the street, near ones first */
export function posts(e: Eye, kind: Kind): (Post & { k: number })[] {
  const w = e.view.width
  const short = kind === 'bollard'
  const ss: number[] = []
  // facing the wall, a row of posts runs across the picture
  if (e.view.front) for (let s = -6; s < 6; s += 0.05) ss.push(s)
  else for (let s = 0.9; s < (short ? 14 : 12); s *= 1.014) ss.push(s)
  const ts = short ? range(Math.max(0.35, w - 1.1), w + 0.2, 24) : range(0.1, w + 0.5, 34)
  const [hs, ds] = short ? [range(0.5, 1.15, 9), range(0.08, 0.24, 7)] : [[2.3], range(0.08, 0.22, 6)]
  let best: { p: Post; k: number }[] = []
  let top = 0
  for (const h of hs) for (const d of ds) for (const t of ts) {
    const line: { p: Post; k: number }[] = []
    for (const s of ss) {
      const p = { s, t, h, d }
      const k = score(e, p, short)
      if (k < (short ? 0.36 : 0.5)) continue
      const last = line[line.length - 1]
      if (last && s - last.p.s < 0.8) { if (k > last.k) line[line.length - 1] = { p, k } } else line.push({ p, k })
    }
    const sum = line.reduce((a, b) => a + (b.k - 0.28), 0)
    if (sum > top) (top = sum), (best = line)
  }
  const free: ('s' | 't' | 'h' | 'd')[] = ['s', 't', 'h', 'd']
  const sure = best.map(({ p }) => settle(e, p, short, free)).sort((a, b) => b.k - a.k)
  // one alone has to be clear; two help each other
  if (!sure.length || sure[0].k < (sure[1]?.k > 0.42 ? 0.5 : 0.6)) return []
  const like = sure[0].p
  const near = (a: number, b: number, by: number) => Math.abs(a / b - 1) < by
  // and then its fainter sisters, farther along the same line
  const all: { p: Post; k: number }[] = []
  const paint = hue(e, like)
  for (const s of short ? ss : []) {
    const q = settle(e, { ...like, s }, short, free)
    if (q.k < 0.34 || !near(q.p.h, like.h, 0.16) || !near(q.p.d, like.d, 0.2) || Math.abs(q.p.t - like.t) > 0.04 + 0.02 * Math.abs(q.p.s) || !alike(paint, hue(e, q.p))) continue
    const same = all.findIndex((o) => Math.abs(o.p.s - q.p.s) < Math.max(0.6, 0.09 * Math.abs(q.p.s)))
    if (same < 0) all.push(q)
    else if (q.k > all[same].k) all[same] = q
  }
  if (!short) return sure.filter((q) => q.k > 0.62).slice(0, 3).sort((a, b) => a.p.s - b.p.s).map((q) => ({ ...q.p, k: q.k }))
  const free1 = all.map((q) => follow(e, q.p, null)).filter((q) => q !== null).sort((a, b) => b.k - a.k)
  // all of one make: as thick as most of the clear ones
  const thick = free1.slice(0, Math.max(1, Math.ceil(free1.length * 0.6))).map((q) => q.d).sort((a, b) => a - b)
  const d = thick[thick.length >> 1]
  const tall = free1.map((q) => q.h).sort((a, b) => a - b)
  const h = tall[tall.length >> 1]
  return all.map((q) => follow(e, { ...q.p, h: near(q.p.h, h, 0.06) ? q.p.h : h }, d)).filter((q) => q !== null && alike(paint, hue(e, q))).map((q) => q!).sort((a, b) => a.s - b.s)
}
/** a post that someone pointed at: at its head, or for a tall one at its foot. `like`: one that is known already */
export function postAt(e: Eye, kind: Kind, p: P2, like: Post | null): Post {
  const v = e.view
  const short = kind === 'bollard'
  const c = v.camera.position
  const ray = new THREE.Vector3(p[0] * 2 - 1, 1 - p[1] * 2, 0.5).unproject(v.camera).sub(c)
  const place = (y: number) => {
    const g = ray.clone().multiplyScalar(Math.min(40, Math.max(0.5, (y - c.y) / Math.min(-1e-3, ray.y)))).add(c)
    return { s: g.dot(v.along), t: g.dot(v.across) - v.wallAt }
  }
  const [hs, ds] = [short ? (like ? [like.h * 0.94, like.h, like.h * 1.06] : range(0.5, 1.15, 14)) : [2.3], like ? [like.d] : range(0.08, 0.24, 9)]
  let best = { p: { ...place(short ? (like?.h ?? 0.75) : 0), h: short ? (like?.h ?? 0.75) : 2.3, d: like?.d ?? 0.16 } as Post, k: 0.22 }
  for (const h of hs) for (const d of ds) {
    const q = { ...place(short ? h : 0), h, d }
    const k = score(e, q, short)
    if (k > best.k) best = { p: q, k }
  }
  if (!short || best.k <= 0.22) return best.p
  const { k, ...q } = follow(e, best.p, like?.d ?? null) ?? { ...best.p, k: 0 }
  const head = seen(e, { ...q, foot: undefined })
  return k > 0.7 && head && Math.hypot(head[3] - p[0] * e.w, head[4] - p[1] * e.h) < 0.03 * e.h ? q : best.p
}
