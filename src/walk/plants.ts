// The plants one meets in the front gardens of Tel Aviv, leaf by leaf and without a picture on them: the yucca on its stems, the cycad,
// the strelitzia with its orange birds, agave, mother-in-law's tongue, and a low mound of lantana. Each about its real size.
import * as THREE from 'three'
import { roll } from './stagehand'

type V = THREE.Vector3
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
class Leafage {
  private p: number[] = []
  private n: number[] = []
  private c: number[] = []
  private k: number
  constructor(seed: number) {
    this.k = seed * 13.7
  }
  rnd(a = 0, b = 1) {
    return a + (b - a) * roll((this.k += 1.273))
  }
  tri(a: V, b: V, c: V, n: V, [ca, cb, cc]: THREE.Color[]) {
    for (const [q, col] of [[a, ca], [b, cb], [c, cc]] as const) this.p.push(q.x, q.y, q.z), this.n.push(n.x, n.y, n.z), this.c.push(col.r, col.g, col.b)
  }
  /** a leaf along a line: `wide(t)` half its width, folded a little along its rib; it is lit from above whichever way it hangs */
  leaf(line: V[], wide: (t: number) => number, dark: THREE.Color, light: THREE.Color, fold = 0.25) {
    const last = line.length - 1
    const row = line.map((q, i) => {
      const way = line[Math.min(last, i + 1)].clone().sub(line[Math.max(0, i - 1)]).normalize()
      const side = v3(way.z, 0, -way.x)
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0)
      side.normalize()
      const up = side.clone().cross(way).multiplyScalar(-1)
      if (up.y < 0) up.negate()
      const w = wide(i / last)
      return { rib: q.clone().addScaledVector(up, -w * fold), a: q.clone().addScaledVector(side, w), b: q.clone().addScaledVector(side, -w), na: up.clone().addScaledVector(side, -0.5).add(v3(0, 0.5, 0)).normalize(), nb: up.clone().addScaledVector(side, 0.5).add(v3(0, 0.5, 0)).normalize(), col: dark.clone().lerp(light, i / last) }
    })
    for (let i = 1; i <= last; i++) {
      const [o, q] = [row[i - 1], row[i]]
      const rib = [o.col.clone().multiplyScalar(1.16), q.col.clone().multiplyScalar(1.16)]
      this.tri(o.rib, o.a, q.a, o.na, [rib[0], o.col, q.col]), this.tri(o.rib, q.a, q.rib, q.na, [rib[0], q.col, rib[1]])
      this.tri(o.rib, q.b, o.b, o.nb, [rib[0], q.col, o.col]), this.tri(o.rib, q.rib, q.b, q.nb, [rib[0], rib[1], q.col])
    }
  }
  stem(a: V, b: V, r0: number, r1: number, col: THREE.Color, sides = 6) {
    for (let i = 0; i < sides; i++) {
      const [u, w] = [i, i + 1].map((k) => v3(Math.cos((k / sides) * 6.283), 0, Math.sin((k / sides) * 6.283)))
      const n = u.clone().add(w).normalize()
      const [p, q, r, s] = [a.clone().addScaledVector(u, r0), a.clone().addScaledVector(w, r0), b.clone().addScaledVector(w, r1), b.clone().addScaledVector(u, r1)]
      const top = col.clone().multiplyScalar(0.8)
      this.tri(p, r, q, n, [col, top, col]), this.tri(p, s, r, n, [col, top, top])
    }
  }
  done() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3))
    return g
  }
}
const hue = (...c: string[]) => c.map((x) => new THREE.Color(x))
/** out from a point and over: how far, how high it starts to rise, how much it falls */
const arc = (from: V, a: number, long: number, rise: number, fall: number, n: number) => Array.from({ length: n + 1 }, (_, i) => {
  const t = i / n
  const [out, up] = [Math.cos(rise) * long * t, Math.sin(rise) * long * t - fall * long * t * t]
  return v3(from.x + Math.cos(a) * out, from.y + up, from.z + Math.sin(a) * out)
})
const sword = (w: number) => (t: number) => w * Math.min(1, 0.55 + t * 3) * (1 - t ** 2.4) + 0.001

/** two or three stems, each with its head of swords; 1.7 m */
export const yucca = () => {
  const k = new Leafage(3)
  const [bark, dark, light, dry] = hue('#8B7A63', '#3F5B2C', '#7C9A4A', '#A08C62')
  for (const [x, z, h, lean] of [[0, 0, 1.15, 0.1], [0.24, 0.1, 0.72, 0.35], [-0.14, 0.2, 0.4, -0.3]]) {
    const top = v3(x + lean * 0.5, h, z + lean * 0.2)
    k.stem(v3(x, 0, z), top, 0.075, 0.055, bark, 7)
    for (let i = 0; i < 46; i++) {
      const t = i / 46
      k.leaf(arc(top.clone().add(v3(0, t * 0.12, 0)), i * 2.4, k.rnd(0.42, 0.62), -0.35 + t * 1.8, 0.28 * (1 - t), 3), sword(0.024), dark.clone().multiplyScalar(k.rnd(0.8, 1.15)), light, 0.35)
    }
    for (let i = 0; i < 9; i++) k.leaf(arc(top, i * 2.4 + 1, 0.4, -1.1, 0.1, 2), sword(0.02), dry, dry)
  }
  return k.done()
}
/** the cycad: a low round crown of feathers; 0.9 m */
export const cycad = () => {
  const k = new Leafage(7)
  const [bark, dark, light] = hue('#5F4E3B', '#24421F', '#56783A')
  k.stem(v3(0, 0, 0), v3(0, 0.26, 0), 0.15, 0.12, bark, 9)
  for (let i = 0; i < 24; i++) {
    const t = i / 24
    const line = arc(v3(0, 0.25, 0), i * 2.4, k.rnd(0.85, 1.02), 0.25 + t * 1.05, 0.42, 16)
    k.leaf(line, () => 0.006, light, light, 0)
    for (let j = 2; j < line.length; j++) {
      const way = line[j].clone().sub(line[j - 1]).normalize()
      const side = v3(way.z, 0, -way.x).normalize()
      const s = 0.17 * Math.sin((j / line.length) * 2.6 + 0.35)
      for (const e of [-1, 1]) {
        const tip = line[j].clone().addScaledVector(side, e * s).addScaledVector(way, s * 0.55).add(v3(0, 0.03, 0))
        const [a, b] = [line[j].clone().addScaledVector(way, -0.013), line[j].clone().addScaledVector(way, 0.013)]
        k.tri(a, tip, b, v3(side.x * e * -0.3, 1, side.z * e * -0.3).normalize(), [dark, light, dark])
      }
    }
  }
  return k.done()
}
/** paddles on long stalks, and the orange birds between them; 1.1 m */
export const strelitzia = () => {
  const k = new Leafage(11)
  const [stalk, dark, light, orange, blue, beak] = hue('#6F8A4B', '#365C3A', '#6E9156', '#F0801E', '#3347A6', '#7A5A6A')
  for (let i = 0; i < 26; i++) {
    const [a, r] = [i * 2.4, 0.2 * Math.sqrt(i / 26)]
    const foot = v3(Math.cos(a) * r, 0, Math.sin(a) * r)
    const lean = 1.42 - 0.62 * (i / 26)
    const s = arc(foot, a, k.rnd(0.5, 0.78), lean, 0.05, 2)
    k.stem(s[0], s[2], 0.011, 0.008, stalk, 4)
    k.leaf(arc(s[2], a + k.rnd(-0.2, 0.2), k.rnd(0.34, 0.46), lean - 0.12, 0.25, 6), (t) => 0.078 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94) ** 0.75) + 0.002, dark.clone().multiplyScalar(k.rnd(0.85, 1.2)), light, 0.45)
  }
  for (let i = 0; i < 5; i++) {
    const a = i * 1.35 + 0.4
    const s = arc(v3(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12), a, k.rnd(0.95, 1.12), 1.3, 0.02, 2)
    k.stem(s[0], s[2], 0.009, 0.007, stalk, 4)
    k.leaf(arc(s[2], a, 0.19, 0.15, 0, 2), sword(0.017), beak, beak, 0.8)
    for (let j = 0; j < 4; j++) k.leaf(arc(s[2].clone().add(v3(Math.cos(a) * 0.03 * j, 0.01, Math.sin(a) * 0.03 * j)), a + (j - 1.5) * 0.25, 0.13, 1.5 - j * 0.28, 0, 2), sword(0.013), orange, orange, 0.4)
    k.leaf(arc(s[2], a, 0.12, 0.7, 0, 2), sword(0.007), blue, blue)
  }
  return k.done()
}
/** a rose of thick grey leaves; 0.55 m */
export const agave = () => {
  const k = new Leafage(17)
  const [dark, light, edge] = hue('#5F7F74', '#A3BBA6', '#D3CF9A')
  for (let i = 0; i < 34; i++) {
    const t = i / 34
    const line = arc(v3(0, 0.03, 0), i * 2.4, 0.62 - 0.16 * t, 0.18 + t * 1.22, 0.12 * (1 - t), 4)
    const w = (q: number) => 0.062 * (0.75 + 0.6 * Math.sin(q * 2.4)) * (1 - q ** 3) + 0.001
    k.leaf(line, w, edge, edge, 0.5)
    k.leaf(line.map((q) => q.clone().add(v3(0, 0.004, 0))), (q) => w(q) * 0.82, dark, light, 0.5)
  }
  return k.done()
}
/** upright straps with a yellow rim, in a thick row; 0.7 m */
export const tongue = () => {
  const k = new Leafage(23)
  const [dark, light, rim] = hue('#2E4A33', '#5E7F52', '#CFC569')
  for (let i = 0; i < 26; i++) {
    const p = v3(k.rnd(-0.4, 0.4), 0, k.rnd(-0.17, 0.17))
    const line = arc(p, k.rnd(0, 6.28), k.rnd(0.42, 0.75), 1.42, 0, 4)
    const w = (t: number) => 0.034 * (0.7 + 0.5 * Math.sin(t * 2.8)) * (1 - t ** 5) + 0.001
    k.leaf(line, w, rim, rim, 0.5)
    k.leaf(line.map((q) => q.clone().add(v3(0.002, 0, 0.003))), (t) => w(t) * 0.78, dark.clone().multiplyScalar(k.rnd(0.8, 1.2)), light, 0.5)
  }
  return k.done()
}
/** a mound of small leaves full of flowers; 0.5 m high and more than a metre wide. The flowers take the instance's own colour elsewhere */
export const lantana = (flowers: [string, string]) => {
  const k = new Leafage(29)
  const [dark, light, one, two, green] = hue('#34502A', '#6C8B40', ...flowers, '#50692F')
  const on = (a: number, h: number, r = 1) => v3(Math.cos(a) * Math.sqrt(1 - h * h) * 0.58 * r, 0.04 + h * 0.46 * r, Math.sin(a) * Math.sqrt(1 - h * h) * 0.58 * r)
  for (let i = 0; i < 380; i++) {
    const h = 1 - (i + 0.5) / 380
    const a = i * 2.39996
    const bump = 0.9 + 0.13 * Math.sin(a * 3 + h * 7) + k.rnd(-0.08, 0.08)
    const p = on(a, h, bump)
    const shade = 0.55 + 0.5 * h + k.rnd(-0.12, 0.12)
    k.leaf(arc(p, a + k.rnd(-1.3, 1.3), k.rnd(0.07, 0.11), k.rnd(-0.3, 0.9), 0.3, 2), (t) => 0.028 * Math.sin(Math.PI * (0.12 + 0.86 * t)) + 0.001, dark.clone().multiplyScalar(shade), (i % 5 ? light : green).clone().multiplyScalar(shade), 0.3)
  }
  for (let i = 0; i < 46; i++) {
    const [a, h] = [i * 2.4 + 0.7, 1 - ((i + 0.5) / 46) * 0.85]
    const p = on(a, h, 1.06)
    const out = v3(p.x, p.y + 0.25, p.z).normalize()
    const u = v3(out.z, 0, -out.x).normalize()
    const w = out.clone().cross(u)
    for (let j = 0; j < 9; j++) {
      const [b, r] = [j * 2.4, 0.021 * Math.sqrt(j / 9)]
      const c = p.clone().addScaledVector(u, Math.cos(b) * r).addScaledVector(w, Math.sin(b) * r).addScaledVector(out, 0.012 - r * 0.3)
      const col = (j < 4 ? two : one).clone().multiplyScalar(k.rnd(0.9, 1.1))
      const s = 0.0085
      const q = [[-s, -s], [s, -s], [s, s], [-s, s]].map(([x, y]) => c.clone().addScaledVector(u, x).addScaledVector(w, y))
      k.tri(q[0], q[1], q[2], out, [col, col, col]), k.tri(q[0], q[2], q[3], out, [col, col, col])
    }
  }
  return k.done()
}
/** a tuft of a lawn that is mown now and then: short, thick, and a little yellow at its foot */
export const turf = (seed: number, blades: number) => {
  const k = new Leafage(seed)
  const [foot, tip, straw] = hue('#5F6B2E', '#8FA84A', '#B5AA62')
  for (let i = 0; i < blades; i++) {
    const [a, r] = [k.rnd(0, 6.28), Math.sqrt(k.rnd()) * 0.17]
    const col = k.rnd() < 0.14 ? straw : tip
    const p = v3(Math.cos(a) * r, 0, Math.sin(a) * r)
    const [b, h, w] = [k.rnd(0, 6.28), k.rnd(0.035, 0.075), 0.0045]
    const lean = k.rnd(0.01, 0.045)
    k.tri(p.clone().add(v3(Math.cos(b + 1.57) * w, 0, Math.sin(b + 1.57) * w)), p.clone().add(v3(Math.cos(b) * lean, h, Math.sin(b) * lean)), p.clone().add(v3(-Math.cos(b + 1.57) * w, 0, -Math.sin(b + 1.57) * w)), v3(Math.cos(b) * 0.15, 1, Math.sin(b) * 0.15).normalize(), [foot, col, foot])
  }
  return k.done()
}
/** two grey bottles of gas, tied to the wall behind them (which is at -z) */
export const gas = () => {
  const k = new Leafage(31)
  const [grey, cap] = hue('#A9ADAA', '#7C8280')
  for (const x of [-0.21, 0.21]) {
    k.stem(v3(x, 0, 0), v3(x, 1.16, 0), 0.185, 0.185, grey, 14)
    for (const [y0, y1, a, b] of [[1.16, 1.27, 0.185, 0.12], [1.27, 1.3, 0.12, 0.02]]) k.stem(v3(x, y0, 0), v3(x, y1, 0), a, b, grey, 14)
    k.stem(v3(x, 1.28, 0), v3(x, 1.43, 0), 0.075, 0.075, cap, 10)
    k.stem(v3(x, 1.38, 0), v3(x * 0.2, 1.62, -0.16), 0.012, 0.012, cap, 5)
  }
  k.stem(v3(0, 1.58, -0.2), v3(0, 1.72, -0.2), 0.07, 0.07, cap, 8)
  return k.done()
}
