// The trees of the street, by the names the city's list gives them: the grey ficus with its roots in the air, the upright
// brachychiton, the wide poinciana and jacaranda, the date palm and the washingtonia. A tree is grown once in a few shapes and set
// down many times: whole beside the walk, simpler further off, and a handful of cards far away.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2 } from '../find/api'
import { breeze, depthOf, placed, rising, roll } from './stagehand'

export type Form = 'ficus' | 'broad' | 'cone' | 'wide'
/** the squares of public/materials/trees/leaves.webp, column and row from below */
export const LEAF = { ficus: [0, 2], broad: [1, 2], heart: [2, 2], olive: [3, 2], fern: [0, 1], jacaranda: [1, 1], flame: [2, 1], needle: [3, 1] } as const
export type Leaf = keyof typeof LEAF
/** what a name means in the street: its shape, its leaf, how far its crown reaches in metres, how tall for its width, the colour of its bark */
type Sort = { form: Form; leaf: Leaf; r: number; tall?: number; bark?: string }
const SORTS: [string, Sort][] = [
  ['פיקוס השדרות', { form: 'ficus', leaf: 'ficus', r: 5.3 }], ['פיקוס השקמה', { form: 'ficus', leaf: 'broad', r: 5.2 }], ['פיקוס', { form: 'ficus', leaf: 'ficus', r: 4.4 }],
  ['ברכי', { form: 'cone', leaf: 'heart', r: 2.3, bark: '#A39C86' }], ['צאלון', { form: 'wide', leaf: 'flame', r: 4.2 }], ['אלמוגן', { form: 'broad', leaf: 'flame', r: 3.1 }], ['סיגלון', { form: 'wide', leaf: 'jacaranda', r: 3.5 }],
  ['מכנף', { form: 'wide', leaf: 'fern', r: 4.6 }], ['סיסם', { form: 'broad', leaf: 'fern', r: 3.4, tall: 1.1 }], ['אזדרכת', { form: 'wide', leaf: 'fern', r: 3 }], ['פנסית', { form: 'broad', leaf: 'fern', r: 3 }], ['סופורה', { form: 'broad', leaf: 'fern', r: 3 }],
  ['קלוריוטריה', { form: 'broad', leaf: 'fern', r: 2.9 }], ['שיטה', { form: 'wide', leaf: 'fern', r: 3.4 }], ['כורזיה', { form: 'cone', leaf: 'fern', r: 2.7 }], ['אראוקריה', { form: 'cone', leaf: 'needle', r: 2.1, tall: 1.6 }],
  ['ברוש', { form: 'cone', leaf: 'needle', r: 1.05, tall: 2.5 }], ['אורן', { form: 'wide', leaf: 'needle', r: 3.6, tall: 1.35 }], ['אשל', { form: 'broad', leaf: 'needle', r: 2.7 }], ['קזוארינה', { form: 'cone', leaf: 'needle', r: 2.2, tall: 1.5 }],
  ['זית', { form: 'broad', leaf: 'olive', r: 2.2, tall: 0.82, bark: '#B0A48E' }], ['אלון', { form: 'broad', leaf: 'broad', r: 2.6 }], ['לג', { form: 'broad', leaf: 'broad', r: 1.9, bark: '#C9AE92' }],
]
const KINDS: Record<string, Sort> = { ficus: SORTS[2][1], cypress: SORTS[16][1], pine: SORTS[17][1], jacaranda: SORTS[6][1], flame: SORTS[4][1], olive: SORTS[20][1], round: { form: 'broad', leaf: 'broad', r: 3 } }
export const sortOf = (name: string | null, kind: string): Sort => SORTS.find(([w]) => name?.includes(w))?.[1] ?? KINDS[kind] ?? KINDS.round
/** a crown that is only seen from the air has no name: it is one of the common kinds, always the same one */
export const guess = (r: number, n: number): Sort => {
  const k = roll(n + 0.37)
  if (r > 3.7) return k < 0.55 ? { form: 'ficus', leaf: 'ficus', r } : k < 0.8 ? { form: 'wide', leaf: 'fern', r } : { form: 'broad', leaf: 'broad', r }
  return k < 0.4 ? { form: 'broad', leaf: 'broad', r } : k < 0.62 ? { form: 'broad', leaf: 'fern', r } : k < 0.82 ? { form: 'cone', leaf: 'heart', r: Math.min(r, 2.6) } : { form: 'broad', leaf: 'ficus', r }
}

/** a pipe through points, its girth its own at each: how a trunk, a limb and a hanging root are made */
function pipe(points: THREE.Vector3[], girth: number[], sides: number, out: Raw, folds: ((a: number, y: number) => number) | null = null) {
  const base = out.p.length / 3
  let v = 0
  const [t, x, z] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const around = Math.max(1, Math.round((girth[0] * 6.283) / 0.9))
  points.forEach((p, i) => {
    t.copy(points[Math.min(points.length - 1, i + 1)]).sub(points[Math.max(0, i - 1)]).normalize()
    if (i) v += p.distanceTo(points[i - 1])
    x.set(1, 0, 0).addScaledVector(t, -t.x).normalize()
    z.crossVectors(x, t).normalize()
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2
      const r = girth[i] * (folds ? folds(a, p.y) : 1)
      const e = 0.05
      // where the bark folds inwards, the light goes with it
      const lean = folds ? (folds(a + e, p.y) - folds(a - e, p.y)) / (2 * e) / folds(a, p.y) : 0
      const [c, d] = [Math.cos(a), Math.sin(a)]
      out.p.push(p.x + (x.x * c + z.x * d) * r, p.y + (x.y * c + z.y * d) * r, p.z + (x.z * c + z.z * d) * r)
      const [nc, nd] = [c + d * lean, d - c * lean]
      const l = Math.hypot(nc, nd)
      out.n.push((x.x * nc + z.x * nd) / l, (x.y * nc + z.y * nd) / l, (x.z * nc + z.z * nd) / l)
      out.uv.push((s / sides) * around, v / 1.1)
      const deep = folds ? 0.55 + 0.45 * Math.min(1, Math.max(0, (folds(a, p.y) - 0.86) / 0.3)) : 1
      out.c.push(deep, deep, deep)
      if (i && s < sides) {
        const [q, w] = [base + (i - 1) * (sides + 1) + s, base + i * (sides + 1) + s]
        out.i.push(q, w, q + 1, q + 1, w, w + 1)
      }
    }
  })
}
type Raw = { p: number[]; n: number[]; uv: number[]; c: number[]; i: number[] }
const raw = (): Raw => ({ p: [], n: [], uv: [], c: [], i: [] })
const solid = (r: Raw) => {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(r.p, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(r.n, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(r.uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(r.c, 3))
  g.setIndex(r.i)
  return g
}
/** the size a shape is grown at: how far the crown reaches, the middle of it, half its height, where the trunk divides, how thick it is */
const SIZE: Record<Form, { r: number; mid: number; half: number; fork: number; thick: number }> = {
  ficus: { r: 5, mid: 5.9, half: 3.1, fork: 2.5, thick: 0.4 },
  broad: { r: 3, mid: 4.9, half: 2.3, fork: 2.7, thick: 0.17 },
  cone: { r: 2.4, mid: 5.2, half: 3, fork: 2.4, thick: 0.18 },
  wide: { r: 4.2, mid: 5.4, half: 1.5, fork: 2.8, thick: 0.21 },
}
/** `fine`: 2 beside the walk, 1 near it, 0 far away */
function grow(form: Form, seed: number, fine: 0 | 1 | 2) {
  let k = seed * 31.7
  const rnd = () => roll((k += 1.373))
  const between = (a: number, b: number) => a + (b - a) * rnd()
  const S = SIZE[form]
  const wood = raw()
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const sides = [4, 6, form === 'ficus' ? 18 : 10][fine]
  const phase = rnd() * 6
  const folds = form === 'ficus' && fine === 2 ? (a: number, y: number) => 1 + 0.13 * Math.sin(a * 5 + phase + y * 0.5) + 0.07 * Math.sin(a * 9 - y * 0.9 + phase * 2) + Math.max(0, 0.55 - y) ** 2 * (1.5 + 1.2 * Math.sin(a * 5 + phase)) : null
  const lean = [between(-0.2, 0.2), between(-0.2, 0.2)]
  const top = form === 'cone' ? S.mid + S.half * 0.8 : S.fork
  const trunk = fine === 2 ? [-0.1, 0.12, 0.35, 0.8, 1.5, S.fork] : [-0.1, 0.4, S.fork]
  if (form === 'cone' && fine) trunk.push(S.mid, top)
  // far away there are no limbs: the trunk itself goes up into the leaves
  if (!fine) trunk.push(S.mid)
  const on = (y: number) => V((lean[0] * y) / 3, y, (lean[1] * y) / 3)
  pipe(trunk.map(on), trunk.map((y) => S.thick * (form === 'cone' ? 1.05 - 0.82 * Math.max(0, y / top) : 1.08 - (0.22 * Math.min(y, S.fork)) / S.fork - 0.5 * Math.max(0, (y - S.fork) / S.mid)) * (y < 0.3 ? 1.28 : 1)), sides, wood, folds)

  // the limbs, and the ends of them, where the leaves are
  const ends: { at: THREE.Vector3; r: number }[] = []
  const fork = on(S.fork)
  const limb = (from: THREE.Vector3, to: THREE.Vector3, r: number, rise: number) => {
    const mid = from.clone().lerp(to, 0.45).add(V(0, rise, 0))
    const n = fine === 2 ? 4 : 2
    const curve = new THREE.QuadraticBezierCurve3(from, mid, to)
    const ps = curve.getPoints(n)
    const was = wood.c.length
    pipe(ps, ps.map((_, i) => r * (1 - 0.62 * (i / n))), fine === 2 ? (r > 0.1 ? 7 : 5) : 3, wood)
    // it is dark where the leaves are
    for (let i = was; i < wood.c.length; i++) wood.c[i] *= 1 - 0.68 * Math.min(1, Math.max(0, (wood.p[i - (i % 3) + 1] - S.fork - 0.4) / (S.mid - S.fork)))
    return curve
  }
  if (form === 'cone') {
    const n = [5, 9, 15][fine]
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const y = S.mid - S.half * 0.86 + S.half * 1.8 * t
      const r = S.r * (0.38 + 0.62 * Math.sin(Math.PI * Math.min(1, 0.3 + t * 0.72))) * (t > 0.85 ? 0.35 : 0.62)
      const a = i * 2.4 + rnd()
      const at = V(Math.cos(a) * r, y, Math.sin(a) * r)
      ends.push({ at, r: S.r * between(0.5, 0.62) * (1.1 - t * 0.35) })
      if (fine) limb(on(y - 0.7), at, 0.045, 0.1)
    }
  } else {
    const n = form === 'ficus' ? 6 : form === 'wide' ? 5 : 5
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + between(-0.3, 0.3)
      const reach = S.r * between(0.42, 0.6)
      const to = V(Math.cos(a) * reach, S.mid + S.half * (form === 'wide' ? between(-0.1, 0.35) : between(-0.25, 0.3)), Math.sin(a) * reach)
      const curve = fine ? limb(fork.clone().add(V(Math.cos(a) * S.thick * 0.4, between(-0.35, 0), Math.sin(a) * S.thick * 0.4)), to, S.thick * between(0.42, 0.56), form === 'wide' ? 0.35 : 0.1) : null
      const twigs = fine === 2 ? 4 : fine === 1 ? 3 : 1
      for (let j = 0; j < twigs; j++) {
        const b = a + ((j - (twigs - 1) / 2) / twigs) * (6.283 / n) * 1.5 + between(-0.2, 0.2)
        const q = S.r * between(0.62, 0.78)
        const u = twigs === 1 ? 0.1 : (j % 2 ? 1 : -1) * between(0.15, 0.62) + 0.12
        const w = Math.sqrt(Math.max(0.1, 1 - (u * 0.8) ** 2))
        const at = V(Math.cos(b) * q * w, S.mid + S.half * u, Math.sin(b) * q * w)
        ends.push({ at, r: S.r * (form === 'wide' ? 0.27 : 0.33) * between(0.85, 1.15) })
        if (curve && fine === 2) limb(curve.getPoint(between(0.55, 0.95)), at, S.thick * 0.18, 0.1)
      }
    }
    ends.push({ at: V(0, S.mid + S.half * 0.62, 0), r: S.r * 0.42 })
    if (fine) for (let i = 0; i < 4; i++) ends.push({ at: V(Math.cos(i * 1.57 + phase) * S.r * 0.33, S.mid + S.half * between(0.35, 0.6), Math.sin(i * 1.57 + phase) * S.r * 0.33), r: S.r * 0.36 })
    // the roots of a ficus: down from its limbs, thin as ropes, and some that have reached the trunk and hold it
    if (form === 'ficus' && fine === 2) {
      for (let i = 0; i < 16; i++) {
        const a = rnd() * 6.283
        const r = between(0.7, 1.7)
        const from = V(Math.cos(a) * r, S.fork + r * 0.75, Math.sin(a) * r)
        const down = between(0.7, 1.5)
        pipe([from, from.clone().add(V(between(-0.05, 0.05), -down * 0.5, between(-0.05, 0.05))), from.clone().add(V(between(-0.1, 0.1), -down, between(-0.1, 0.1)))], [0.016, 0.011, 0.004], 3, wood)
      }
      for (let i = 0; i < 6; i++) {
        const a = phase + (i / 6) * 6.283
        const [r, turn] = [S.thick * 1.08, between(-0.5, 0.5)]
        pipe([0, 0.7, 1.5, 2.4, 3].map((y, j) => V(Math.cos(a + turn * y * 0.4) * r * [1.65, 1.12, 1, 1.02, 1.7][j], y, Math.sin(a + turn * y * 0.4) * r * [1.65, 1.12, 1, 1.02, 1.7][j])), [0.1, 0.06, 0.05, 0.045, 0.03], 5, wood)
      }
    }
  }

  // the leaves: cards around every end, turned every way, lit as one round crown and dark within and below
  const cards = raw()
  // no crown is a ball: some boughs reach out, some stay back, and between them there is sky
  if (fine && form !== 'cone') for (const e of ends) {
    const out = between(0.84, 1.24)
    e.at.x *= out
    e.at.z *= out
    e.at.y += between(-0.2, 0.24) * S.half
    e.r *= between(0.62, 0.98)
  }
  const many = { ficus: [84, 430, 1150], broad: [64, 320, 760], cone: [56, 260, 560], wide: [64, 310, 740] }[form][fine]
  const size = (S.r / 5) * [2.05, 1.02, 0.7][fine] * (form === 'ficus' ? 1 : form === 'cone' ? 1.45 : 1.25)
  const whole = ends.reduce((s, e) => s + e.r ** 2, 0)
  const [c, o, up, side] = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]
  ends.forEach((e, i) => {
    const n = Math.max(1, Math.round((many * e.r ** 2) / whole))
    for (let j = 0; j < n; j++) {
      const y = 1 - (2 * (j + 0.5)) / n
      const a = j * 2.39996 + i
      const w = Math.sqrt(1 - y * y)
      o.set(Math.cos(a) * w, y, Math.sin(a) * w)
      // most of the leaves are at the end of their bough, a few sprigs stand out of it, few hang under it
      const reach = rnd() < 0.1 ? between(1.1, 1.42) : between(0.4, 1.06)
      c.copy(e.at).addScaledVector(o, e.r * reach)
      if (o.y < -0.25 && fine) c.y += e.r * between(0.15, 0.5)
      // no leaf hangs into the way of whoever walks under it
      c.y = Math.max(c.y, S.mid - S.half * 0.98)
      const s = size * between(0.8, 1.2)
      up.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize()
      o.add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.15)).normalize()
      side.crossVectors(up, o).normalize()
      up.crossVectors(o, side).normalize()
      const spin = Math.floor(rnd() * 4)
      const b = cards.p.length / 3
      const corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
      // a spray is a cup and no plate; one is bluer, one yellower, and here and there one is about to fall
      const cup = s * between(0.08, 0.26)
      const [age, hue, own] = [rnd(), between(-1, 1), between(0.78, 1.2)]
      const tint = age > 0.965 ? [2.1, 1.5, 0.7] : [1 + hue * 0.16, 1 + hue * 0.03, 1 - hue * 0.2]
      corner.forEach(([u, v], q) => {
        const p = c.clone().addScaledVector(side, (u * s) / 2).addScaledVector(up, (v * s) / 2).addScaledVector(o, q % 2 ? -cup : cup * 0.35)
        cards.p.push(p.x, p.y, p.z)
        const e1 = V(p.x / S.r, (p.y - S.mid) / S.half, p.z / S.r)
        const far = e1.length()
        const l = V(e1.x, e1.y * 0.9 + 0.32, e1.z).normalize().addScaledVector(p.clone().sub(e.at).normalize(), 0.45).normalize()
        cards.n.push(l.x, l.y, l.z)
        const t = (x: number) => Math.min(1, Math.max(0, x))
        const light = (0.34 + 0.66 * t((far - 0.3) / 0.65)) * (0.5 + 0.5 * t(e1.y * 0.55 + 0.6)) * own
        cards.c.push(light * tint[0], light * tint[1], light * tint[2])
        const [s0, t0] = corner[(q + spin) % 4]
        cards.uv.push(s0 * 0.499 + 0.5, t0 * 0.499 + 0.5)
      })
      cards.i.push(b, b + 1, b + 2, b, b + 2, b + 3)
    }
  })
  return { wood: solid(wood), leaves: solid(cards) }
}

/** leaves that bend along their middle: where they start from, how far out, how much they fall */
function blade(uv: [number, number, number, number], along: 'u' | 'v', long: number, wide: number, up: number, fall: number, steps: number, shade: number, vee = 0.28) {
  const r = raw()
  let [x, y, a] = [0, 0, up]
  const n = steps
  for (let i = 0; i <= n; i++) {
    const t = i / n
    if (i) (x += (Math.cos(a) * long) / n), (y += (Math.sin(a) * long) / n), (a -= fall / n)
    for (const s of [-1, 0, 1]) {
      r.p.push(x, y - Math.abs(s) * wide * 0.5 * vee, (s * wide) / 2)
      const nx = -Math.sin(a)
      const l = Math.hypot(nx, Math.cos(a), s * 0.4)
      r.n.push(nx / l, Math.cos(a) / l, (s * 0.4) / l)
      const [u, v] = along === 'u' ? [t, (s + 1) / 2] : [(s + 1) / 2, t]
      r.uv.push(uv[0] + (uv[2] - uv[0]) * u, uv[1] + (uv[3] - uv[1]) * v)
      const k = shade * (0.72 + 0.28 * t)
      r.c.push(k, k, k)
    }
    if (i) for (const o of [0, 1]) r.i.push(3 * i - 3 + o, 3 * i - 2 + o, 3 * i + o, 3 * i + o, 3 * i - 2 + o, 3 * i + 1 + o)
  }
  return solid(r)
}
/** the head of a palm, from the end of its trunk */
function palmHead(fan: boolean, fine: boolean) {
  const parts: THREE.BufferGeometry[] = []
  const n = fan ? (fine ? 34 : 16) : fine ? 44 : 20
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n
    // the young stand up in the middle, the old hang
    const up = fan ? 1.45 - t * 2.1 : 1.4 - t * 1.75
    const g = fan ? blade([2 * 1.02, 0.01, 2 * 1.49, 0.93], 'v', 1.75, 1.35, up, 0.6 + t * 0.5, fine ? 4 : 2, 0.95 - t * 0.25, 0.15) : blade([0.02, 0.51, 1.97, 0.99], 'u', 2.9 + roll(i) * 0.5, 0.78, up, 0.9 + t * 0.7, fine ? 7 : 3, 1 - t * 0.3)
    parts.push(g.rotateY(i * 2.39996))
  }
  // the dry ones: a few under the dates, a whole skirt under the fans
  for (let i = 0; i < (fan ? (fine ? 9 : 6) : fine ? 8 : 0); i++)
    parts.push((fan ? blade([3.02, 0.99, 3.98, 0.03], 'v', 1.5 + roll(i) * 0.35, 0.62, -1.25, 0.25, 2, 0.8, 0.1).translate(0.16, -0.1, 0) : blade([0.02, 0.01, 1.97, 0.49], 'u', 2.2, 0.55, -0.75, 0.7, 4, 0.85)).rotateY((i / (fan ? 9 : 8)) * 6.283 + roll(i)))
  return mergeGeometries(parts)
}

const sheets: Record<string, THREE.Texture> = {}
const sheet = (file: string, colour: boolean, repeat = true) => (sheets[file] ??= (() => {
  const t = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}materials/trees/${file}.webp`)
  if (colour) t.colorSpace = THREE.SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
})())
/** the wind: the whole tree leans slowly, each bough in its own time, and what hangs on it flutters. A shrub moves by its height */
const WIND = (leaf: boolean) => `#ifdef USE_INSTANCING
{
float own1 = instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.23;
float tall1 = max(0.0, position.y - 1.6) * 0.16;
float bend1 = tall1 * tall1 + 0.05 * min(1.0, abs(position.y));
float blow = 0.6 + 0.4 * sin(breeze * 0.23 + own1 * 0.6);
vec2 lean1 = vec2(sin(breeze * 0.75 + own1), 0.7 * sin(breeze * 0.61 + own1 * 1.7)) * 0.075;
lean1 += vec2(sin(breeze * 1.35 + own1 + position.x * 0.9 + position.y * 0.4), sin(breeze * 1.15 + own1 + position.z * 0.9)) * 0.085;
transformed.xz += lean1 * bend1 * blow;
transformed.y += 0.05 * bend1 * blow * sin(breeze * 1.5 + own1 + position.x * 0.8 - position.z * 0.7);
${leaf ? 'transformed += 0.016 * min(1.0, abs(position.y) * 2.0) * blow * vec3(sin(breeze * 5.3 + dot(position, vec3(9.0, 5.0, 7.0))), sin(breeze * 4.4 + dot(position, vec3(6.0, 8.0, 9.0))), sin(breeze * 6.1 + dot(position, vec3(7.0, 9.0, 4.0))));' : ''}
}
#endif`
function blown<M extends Lit>(m: M): M {
  rising(m)
  const [before, key] = [m.onBeforeCompile, m.customProgramCacheKey()]
  m.onBeforeCompile = (s, three) => {
    before.call(m, s, three)
    s.uniforms.breeze = breeze
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float breeze;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${WIND(false)}`)
  }
  m.customProgramCacheKey = () => `blown ${key}`
  return m
}
type Lit = THREE.Material & { onBeforeCompile: THREE.Material['onBeforeCompile'] }
/** each tree has its own square of the sheet; leaves move a little, are lit from both sides alike, and glow with the sun behind them */
function leafy<M extends Lit>(m: M, lit: boolean): M {
  rising(m)
  const [before, key] = [m.onBeforeCompile, m.customProgramCacheKey()]
  m.onBeforeCompile = (s, three) => {
    before.call(m, s, three)
    s.uniforms.breeze = breeze
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float breeze;\nattribute vec2 cell;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (vMapUv + cell) * vec2(0.25, 0.333333);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${WIND(true)}`)
    // from afar a sheet of small leaves would fade away to nothing: what is left of each is made stronger
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
vec2 texel = vMapUv * vec2(2048.0, 1536.0);
float mip = max(0.0, 0.5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))));
diffuseColor.a *= 1.0 + mip * 0.3;`)
    if (lit) s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', `float faceDirection = 1.0;
vec3 vp = -vViewPosition;
vec3 leafN = cross(dFdx(vp), dFdy(vp));
leafN = dot(leafN, leafN) > 1e-20 ? normalize(leafN) : normalize(vNormal);
vec3 crownN = normalize(vNormal);
if (dot(leafN, crownN) < 0.0) leafN = -leafN;
vec3 normal = normalize(crownN * 1.01 + leafN * 0.75);
// every leaf in the picture is a small hill of its own: its light and its dark tell which way it leans
float near1 = 1.0 - smoothstep(0.3, 2.6, mip);
float hill = dot(sampledDiffuseColor.rgb, vec3(0.6, 1.0, 0.4));
vec3 vx = dFdx(vp), vy = dFdy(vp);
vec3 rx = cross(vy, normal), ry = cross(normal, vx);
float det1 = dot(vx, rx);
vec3 leant = abs(det1) * normal - sign(det1) * (clamp(dFdx(hill), -0.2, 0.2) * rx + clamp(dFdy(hill), -0.2, 0.2) * ry) * 0.05;
if (near1 > 0.01 && dot(leant, leant) > 1e-14 && dot(leant, leant) < 1e6) normal = normalize(mix(normal, normalize(leant), near1 * 0.8));
vec3 nonPerturbedNormal = normal;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
{
vec3 sun1 = directLight.color;
vec3 to1 = directLight.direction;
vec3 eye1 = normalize(vViewPosition);
vec3 thin = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(0.72)) * vec3(0.86, 1.0, 0.44);
// the sun through the leaf, and what of it finds its way between the leaves into the shade
float behind = 0.5 * max(0.0, dot(-leafN, to1)) + 0.7 * pow(max(0.0, dot(eye1, -to1)), 3.0);
reflectedLight.directDiffuse += thin * sun1 * behind * 0.23;
reflectedLight.directDiffuse += thin * directionalLights[0].color * 0.04;
// seen from below, a leaf has the sky behind it and lets it through
#if NUM_HEMI_LIGHTS > 0
float under = clamp(dot(-eye1, hemisphereLights[0].direction) * 1.5 + 0.25, 0.0, 1.0);
reflectedLight.indirectDiffuse += thin * hemisphereLights[0].skyColor * (0.1 + 0.3 * under);
#endif
// wax: whatever leans to the light shines a little, white and not green
reflectedLight.directDiffuse += sun1 * pow(max(0.0, dot(normal, normalize(eye1 + to1))), 24.0) * 0.045 * near1;
reflectedLight.indirectDiffuse += vec3(0.75, 0.88, 1.0) * directionalLights[0].color * 0.02 * near1 * pow(clamp(1.0 - dot(normal, eye1), 0.0, 1.0), 3.0);
}
#endif`)
  }
  m.customProgramCacheKey = () => `leafy${lit} ${key}`
  return m
}

/** what leaves are made of, and the holes in their shadow. The gardens use the same */
export function leafSkin() {
  const map = sheet('leaves', true, false)
  return {
    skin: leafy(new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true }), true),
    dark: leafy(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, map, alphaTest: 0.5 }), false),
  }
}

export type Planted = { at: P2; sort: Sort; r: number; n: number; d: number }
export type Palm = { at: P2; fan: boolean; high: number; n: number; d: number }
/** sets down all the trees. `d` is how far each is from the walk */
export function plant(group: THREE.Group, trees: Planted[], palms: Palm[], small: boolean) {
  const { skin, dark } = leafSkin()
  const plain = blown(depthOf())
  const bark = blown(new THREE.MeshLambertMaterial({ map: sheet('bark-diff', true), normalMap: sheet('bark-nor', false), vertexColors: true }))
  bark.normalScale.setScalar(1.3)
  const put = (g: THREE.BufferGeometry, m: THREE.Material, list: THREE.Matrix4[], colours: THREE.Color[], cells: (readonly [number, number])[] | null, name = 'tree') => {
    if (!list.length) return
    const o = new THREE.InstancedMesh(g, m, list.length)
    list.forEach((x, i) => (o.setMatrixAt(i, x), o.setColorAt(i, colours[i])))
    g.setAttribute('away', new THREE.InstancedBufferAttribute(new Float32Array(list.length).fill(0.55), 1))
    if (cells) g.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(cells.flat()), 2))
    o.castShadow = o.receiveShadow = true
    o.customDepthMaterial = cells ? dark : plain
    o.frustumCulled = false
    o.name = name
    group.add(o)
  }
  const level = (t: { d: number }) => (small ? (t.d < 22 ? 1 : 0) : t.d < 15 ? 2 : t.d < 62 ? 1 : 0)
  const wood = (t: Planted) => new THREE.Color(t.sort.bark ?? (t.sort.form === 'ficus' ? '#E2E1DC' : '#A89A86')).multiplyScalar((t.sort.form === 'ficus' ? 1.1 : 0.85) + roll(t.n + 0.2) * 0.3)
  const green = (t: Planted) => {
    const k = 0.84 + roll(t.n + 0.6) * 0.34
    const warm = roll(t.n + 0.9) * 0.12
    return new THREE.Color(k * (1 + warm * 0.6), k, k * (1 - warm))
  }
  const stands = (t: Planted) => {
    const S = SIZE[t.sort.form]
    const k = t.r / S.r
    const high = Math.max(0.94, Math.min(1.45, (0.35 + 0.65 * k) * (t.sort.tall ?? 1))) * (0.95 + roll(t.n + 0.45) * 0.16)
    return placed(t.at[0], 0, t.at[1], roll(t.n + 0.7) * 6.283, k, t.sort.tall && t.sort.tall > 1.4 ? high * 1.25 : high, k)
  }
  for (const form of ['ficus', 'broad', 'cone', 'wide'] as const)
    for (const fine of [2, 1, 0] as const) {
      const all = trees.filter((t) => t.sort.form === form && level(t) === fine)
      const kinds = fine === 2 && (form === 'ficus' || form === 'broad') ? 2 : 1
      for (let v = 0; v < kinds; v++) {
        const mine = all.filter((t) => Math.floor(roll(t.n + 0.11) * kinds) === v)
        if (!mine.length) continue
        const g = grow(form, 3 + v * 5 + fine, fine)
        const at = mine.map(stands)
        put(g.wood, bark, at, mine.map(wood), null)
        put(g.leaves, skin, at, mine.map(green), mine.map((t) => LEAF[t.sort.leaf]), `tree ${form}`)
      }
    }
  // the palms: rings around the trunk, and a head that is seen against the sky
  if (!palms.length) return
  const rings = rising(new THREE.MeshLambertMaterial({ map: sheet('palm-diff', true), normalMap: sheet('palm-nor', false), vertexColors: true }))
  rings.normalScale.setScalar(1.6)
  const pole = raw()
  const ys = [-0.02, 0.03, 0.12, 0.4, 0.7, 0.9, 0.97, 1]
  pipe(ys.map((y) => new THREE.Vector3(0, y, 0)), [0.34, 0.27, 0.215, 0.195, 0.185, 0.19, 0.235, 0.17], 12, pole)
  for (let i = 0; i < pole.uv.length; i += 2) pole.uv[i + 1] = pole.p[(i / 2) * 3 + 1] * 5
  put(solid(pole), rings, palms.map((p) => placed(p.at[0], 0, p.at[1], p.n, p.fan ? 0.9 : 1.05, p.high, p.fan ? 0.9 : 1.05)), palms.map((p) => new THREE.Color(p.fan ? '#B5A78F' : '#A08C70').multiplyScalar(0.9 + roll(p.n) * 0.2)), null)
  for (const fan of [false, true]) for (const fine of [true, false]) {
    const mine = palms.filter((p) => p.fan === fan && level(p) > 0 === fine)
    if (mine.length) put(palmHead(fan, fine), skin, mine.map((p) => placed(p.at[0], p.high - 0.05, p.at[1], p.n * 1.7, 0.86 + roll(p.n + 0.4) * 0.28)), mine.map((p) => new THREE.Color().setScalar(0.92 + roll(p.n + 0.8) * 0.2)), mine.map(() => [0, 0] as const), 'tree palm')
  }
}
