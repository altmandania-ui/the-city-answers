// What the ground looks like from a child's height: pavers laid along their street, asphalt with its patches, yards with soil and
// grass. The joints, the bricks and the cracks are reckoned for every point, so they stay sharp at the feet; the grain is scanned.
import * as THREE from 'three'
import type { P2 } from '../find/api'
import type { Land } from './city'
import { HOUSE, far, onLine } from './ground'
import { noise } from './sky'
import { roll } from './stagehand'
import { FLAT } from './flat'

/** how much lower the road lies than the pavement */
export const DEEP = 0.13

const rgb = (hex: string) => `vec3(${new THREE.Color(hex).toArray().map((v) => v.toFixed(4)).join(', ')})`
const scan = (file: string, colour = true) => {
  // plain grey until the picture is here, and not black
  const t: THREE.Texture = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}materials/pbr/${file}.webp`, () => t.dispose())
  const one = document.createElement('canvas')
  one.width = one.height = 1
  const g = one.getContext('2d', FLAT)!
  g.fillStyle = colour ? '#A8A5A0' : '#8080FF'
  g.fillRect(0, 0, 1, 1)
  if (!t.image) (t.image = one), (t.needsUpdate = true)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  if (colour) t.colorSpace = THREE.SRGBColorSpace
  return t
}

// ---------- which street, and which house, every half metre belongs to
const WIDE = 512
/** the straight pieces of a street: its corners, and nothing between them */
function straight(line: P2[], loose = 0.45): P2[] {
  if (line.length < 3) return line
  let [at, most] = [0, loose]
  for (let i = 1; i < line.length - 1; i++) {
    const d = onLine(line[i], [line[0], line[line.length - 1]]).d
    if (d > most) [at, most] = [i, d]
  }
  return at ? [...straight(line.slice(0, at + 1), loose).slice(0, -1), ...straight(line.slice(at), loose)] : [line[0], line[line.length - 1]]
}
export type Frame = { a: P2; b: P2; dir: P2; half: number; kind: number; seed: number }
const chance = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) / 9973
/** the ways pavers are laid here: 0 bricks in rows, 1 herringbone, 2 squares of 20, 3 old slabs of 40, 4 mixed lengths, 5 slabs of 50 */
export function framesOf(land: Land): Frame[] {
  return land.streets.flatMap((st, n) => {
    const own = st.name ? chance(st.name) : roll(n + 3.3)
    // small streets keep their old slabs, wide ones were laid anew
    const kinds = st.half < 3.4 ? [3, 0, 3, 0, 3, 0] : [0, 1, 0, 0, 1, 3, 0]
    const line = straight(st.line)
    return line.slice(1).map((b, i): Frame => {
      const a = line[i]
      const d = far(a, b) || 1
      return { a, b, dir: [(b[0] - a[0]) / d, (b[1] - a[1]) / d], half: st.half, kind: kinds[Math.floor(own * kinds.length)], seed: Math.floor(own * 971) / 10 + 1 }
    })
  })
}

export type Yard = { kind: number; dir: P2 }
/** the sheets the ground is reckoned from */
export function* sheetsOf(land: Land, frames: Frame[], yards: Yard[], crowns: { at: P2; r: number; fruit: boolean }[]) {
  const [R, n] = [land.radius, land.floor.n]
  const cell = (R * 2) / n
  // the nearest piece of street: only those that can be nearest are asked, eight squares at a time
  const ids = new Uint8Array(n * n * 4)
  const STEP = 8
  const off = (f: Frame, x: number, z: number) => {
    const [vx, vz] = [f.b[0] - f.a[0], f.b[1] - f.a[1]]
    const t = Math.min(1, Math.max(0, ((x - f.a[0]) * vx + (z - f.a[1]) * vz) / (vx * vx + vz * vz || 1)))
    return Math.hypot(x - f.a[0] - vx * t, z - f.a[1] - vz * t) - f.half
  }
  for (let bz = 0; bz < n; bz += STEP) for (let bx = 0; bx < n; bx += STEP) {
    if (!bx && bz % (STEP * 8) === 0) yield
    const [mx, mz] = [(bx + STEP / 2) * cell - R, (bz + STEP / 2) * cell - R]
    const all = frames.map((f) => off(f, mx, mz))
    const least = Math.min(...all)
    if (least > 45) continue
    const some = all.flatMap((d, i) => (d < least + STEP * cell * 1.45 ? [i] : []))
    for (let z = bz; z < Math.min(n, bz + STEP); z++) for (let x = bx; x < Math.min(n, bx + STEP); x++) {
      let [best, d] = [some[0], Infinity]
      if (some.length > 1) for (const i of some) {
        const o = off(frames[i], (x + 0.5) * cell - R, (z + 0.5) * cell - R)
        if (o < d) [best, d] = [i, o]
      }
      const k = (z * n + x) * 4
      ids[k] = (best + 1) >> 8
      ids[k + 1] = (best + 1) & 255
    }
  }
  yield
  // the nearest house, on squares of two metres, handed on from square to square
  const m = Math.ceil(n / 4)
  const own = new Int32Array(m * m).fill(-1)
  const seat = new Float32Array(m * m * 2)
  land.houses.forEach((r, i) => {
    for (let j = 0; j < r.length; j++) {
      const [a, b] = [r[j], r[(j + 1) % r.length]]
      const steps = Math.max(1, Math.ceil(far(a, b)))
      for (let k = 0; k < steps; k++) {
        const p: P2 = [a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps]
        const [x, z] = [Math.floor((p[0] + R) / (cell * 4)), Math.floor((p[1] + R) / (cell * 4))]
        if (x < 0 || z < 0 || x >= m || z >= m) continue
        own[z * m + x] = i
        seat.set(p, (z * m + x) * 2)
      }
    }
  })
  for (let jump = 16; jump >= 1; jump = jump >> 1) {
    const was = own.slice()
    const at = seat.slice()
    for (let z = 0; z < m; z++) for (let x = 0; x < m; x++) {
      const k = z * m + x
      const [px, pz] = [(x + 0.5) * cell * 4 - R, (z + 0.5) * cell * 4 - R]
      let d = was[k] < 0 ? Infinity : Math.hypot(at[k * 2] - px, at[k * 2 + 1] - pz)
      for (let dz = -jump; dz <= jump; dz += jump) for (let dx = -jump; dx <= jump; dx += jump) {
        if (x + dx < 0 || z + dz < 0 || x + dx >= m || z + dz >= m) continue
        const q = (z + dz) * m + x + dx
        if (was[q] < 0) continue
        const o = Math.hypot(at[q * 2] - px, at[q * 2 + 1] - pz)
        if (o < d) (d = o), (own[k] = was[q]), (seat[k * 2] = at[q * 2]), (seat[k * 2 + 1] = at[q * 2 + 1])
      }
    }
  }
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const o = own[(z >> 2) * m + (x >> 2)]
    if (o < 0) continue
    ids[(z * n + x) * 4 + 2] = (o + 1) >> 8
    ids[(z * n + x) * 4 + 3] = (o + 1) & 255
  }
  const which = new THREE.DataTexture(ids, n, n)
  which.needsUpdate = true
  const rows = Math.ceil((frames.length + yards.length + 2) / (WIDE / 2))
  const list = new Float32Array(WIDE * rows * 4)
  list.set([0, 0, 1, 0, 3, 0, 0, 1], 0)
  frames.forEach((f, i) => list.set([f.a[0], f.a[1], f.dir[0], f.dir[1], f.half, f.kind, f.seed, 0], (i + 1) * 8))
  yards.forEach((y, i) => list.set([land.houses[i][0][0], land.houses[i][0][1], y.dir[0], y.dir[1], 0, y.kind, roll(i + 0.7) * 97 + 1, 0], (frames.length + 1 + i) * 8))
  const table = new THREE.DataTexture(list, WIDE, rows, THREE.RGBAFormat, THREE.FloatType)
  table.needsUpdate = true

  // what falls from the trees, and the strip of concrete at the foot of a house
  const S = matchMedia('(max-width: 760px)').matches ? 1024 : 2048
  const k = S / (R * 2)
  const at = (p: P2) => [(p[0] + R) * k, (p[1] + R) * k] as const
  const canvas = () => {
    const c = document.createElement('canvas')
    c.width = c.height = S
    const g = c.getContext('2d', { willReadFrequently: true })!
    return { c, g }
  }
  const litter = canvas()
  litter.g.fillStyle = '#000'
  litter.g.fillRect(0, 0, S, S)
  litter.g.globalCompositeOperation = 'lighter'
  for (const t of crowns) {
    const [x, z] = at(t.at)
    const r = (t.r + 0.8) * k
    const s = litter.g.createRadialGradient(x, z, 0, x, z, r)
    const c = t.fruit ? [150, 190, 0] : [170, 0, 0]
    for (const [e, v] of [[0, 1], [0.55, 0.75], [1, 0]]) s.addColorStop(e, `rgb(${c.map((o) => Math.round(o * v)).join(',')})`)
    litter.g.fillStyle = s
    litter.g.fillRect(x - r, z - r, r * 2, r * 2)
  }
  litter.g.strokeStyle = 'rgb(0,0,255)'
  litter.g.lineWidth = 1.9 * k
  litter.g.filter = `blur(${0.25 * k}px)`
  litter.g.beginPath()
  for (const h of land.houses) h.forEach((p, i) => (i ? litter.g.lineTo(...at(p)) : litter.g.moveTo(...at(p))))
  litter.g.stroke()
  const fallen = new THREE.CanvasTexture(litter.c)
  fallen.flipY = false
  return { which, table, fallen, first: frames.length + 1 }
}
export type Sheets = ReturnType<typeof sheetsOf> extends Generator<unknown, infer T> ? T : never

// ---------- how a point of the ground is reckoned
const HEAD = (R: number, first: number) => `
varying vec2 on;
uniform sampler2D dusk, mist, which, fallen, grit, gritN;
uniform highp sampler2D table;
uniform sampler2D brink;
// metres from the edge of the road: below nothing is on it
float fromRoad() { return (texture2D(brink, on / ${(R * 2).toFixed(1)} + 0.5).r - 0.5) * 4.0; }
vec3 upN; float rough1;
float cloud(vec2 p) { return texture2D(mist, p / 128.0).r; }
float cloudy(vec2 p) { return cloud(p) * 0.5 + cloud(p * 2.3 + 9.1) * 0.3 + cloud(p * 5.1 + 3.7) * 0.2; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// how much of a pixel w wide is covered by a line that is j wide on each side, e away
float seam(float e, float j, float w) { return clamp((min(e + w * 0.5, j) - max(e - w * 0.5, -j)) / max(w, 1e-4), 0.0, 1.0); }
void rowOf(int n, out vec4 a, out vec4 b) { a = texelFetch(table, ivec2((n % ${WIDE / 2}) * 2, n / ${WIDE / 2}), 0); b = texelFetch(table, ivec2((n % ${WIDE / 2}) * 2 + 1, n / ${WIDE / 2}), 0); }
vec4 cellOf(vec2 p) { return floor(texture2D(which, p / ${(R * 2).toFixed(1)} + 0.5) * 255.0 + 0.5); }
int streetAt(vec2 p) { vec4 c = cellOf(p); return int(c.r) * 256 + int(c.g); }
int houseAt(vec2 p) { vec4 c = cellOf(p); int n = int(c.b) * 256 + int(c.a); return n > 0 ? n + ${first - 1} : 0; }
// the brick a point is in: its number, where in it, and its size
void laid(int kind, vec2 q, out vec2 id, out vec2 at, out vec2 size) {
  if (kind == 1) {
    vec2 c = floor(q / 0.1); at = q - c * 0.1; float m = mod(c.x - c.y, 4.0);
    if (m < 0.5) { size = vec2(0.2, 0.1); id = c; }
    else if (m < 1.5) { size = vec2(0.2, 0.1); at.x += 0.1; id = c - vec2(1.0, 0.0); }
    else if (m > 2.5) { size = vec2(0.1, 0.2); id = c + vec2(0.0, 5000.0); }
    else { size = vec2(0.1, 0.2); at.y += 0.1; id = c + vec2(0.0, 4999.0); }
    return;
  }
  if (kind == 4) {
    float row = floor(q.y / 0.2); float x = q.x + hash(vec2(row, 3.0)) * 0.6; float b = floor(x / 0.6); float r = hash(vec2(b, row)); x -= b * 0.6;
    vec2 cut = r < 0.34 ? vec2(0.2, 0.5) : r < 0.67 ? vec2(0.3, 0.6) : vec2(0.1, 0.3);
    float lo = x < cut.x ? 0.0 : x < cut.y ? cut.x : cut.y; float hi = x < cut.x ? cut.x : x < cut.y ? cut.y : 0.6;
    size = vec2(hi - lo, 0.2); at = vec2(x - lo, q.y - row * 0.2); id = vec2(b * 6.0 + floor(lo * 10.0 + 0.5), row); return;
  }
  size = kind == 0 ? vec2(0.2, 0.1) : kind == 2 ? vec2(0.2) : kind == 3 ? vec2(0.4) : vec2(0.5);
  float row = floor(q.y / size.y); float x = q.x + (kind == 0 || kind == 5 ? mod(row, 2.0) * size.x * 0.5 : 0.0);
  id = vec2(floor(x / size.x), row); at = vec2(x - id.x * size.x, q.y - row * size.y);
}
// pavers: q in metres along and across, w how wide a pixel is there, j half a joint
vec3 pavers(int kind, vec2 q, vec2 w, float j, float seed, vec3 one, vec3 two, float odd, out vec2 lean, out vec2 mid) {
  vec2 id, at, size; laid(kind, q, id, at, size);
  vec2 d = min(at, size - at), s = sign(size * 0.5 - at);
  float px = max(w.x, w.y);
  float near = 1.0 - smoothstep(0.25, 0.9, px / size.y);
  float h = hash(id + seed), h2 = hash(id.yx * 1.7 + seed * 3.1);
  mid = q - at + size * 0.5;
  vec3 c = mix(one, two, mix(odd, step(1.0 - odd, h2), near));
  c *= mix(1.0, 0.9 + 0.19 * h, near) * (0.95 + 0.1 * hash(floor(mid / 1.7) + seed));
  // every paver has a piece of the scan of its own
  vec3 g = texture2D(grit, q * 1.1 + floor(vec2(h, h2) * 8.0) * 0.137 * near).rgb;
  c *= 0.5 + g * 1.02;
  float close = 1.0 - smoothstep(0.0025, 0.009, px); float bit = hash(floor(q / 0.006)); c *= 1.0 + ((step(0.82, bit) * 0.2 - step(bit, 0.2) * 0.2)) * close;
  c *= 0.9 + 0.2 * cloud(q * 6.0 + h * 40.0);
  if (size.x > 0.35 && h2 > 0.8) {
    // broken across, by a wheel or a root
    float a = h * 6.283; float e = dot(at - size * (0.35 + 0.3 * h), vec2(cos(a), sin(a))) + (cloud(q * 9.0) - 0.5) * 0.1;
    c = mix(c, vec3(0.05, 0.045, 0.04), seam(e, 0.0022, px) * 0.8); c *= 1.0 + 0.07 * step(0.0, e);
  }
  // the corner that is chipped off
  if (h2 < 0.14) { float e = d.x + d.y - 0.02 - 0.03 * h; c = mix(c, c * 0.6, (1.0 - smoothstep(-px, px, e)) * close); }
  float b = kind == 3 || kind == 5 ? 0.004 : 0.007;
  float bev = 1.0 - smoothstep(b * 0.6, b * 3.0, px);
  vec2 edge = (1.0 - clamp((d - j) / b, 0.0, 1.0)) * step(j, d) * bev;
  lean = -s * edge * 0.75 + (vec2(h, h2) - 0.5) * 0.045 * near;
  float gap = max(seam(d.x, j, w.x), seam(d.y, j, w.y));
  float wild = smoothstep(0.55, 0.75, cloudy(q * 0.7 + seed));
  // the joints are filled with sand: pale where it lies high, dark where it was washed out
  vec3 sand = mix(${rgb('#4A443B')}, ${rgb('#9A8F7C')}, smoothstep(0.36, 0.62, cloud(q * 1.3 + 7.0)));
  sand = mix(sand, ${rgb('#59643C')}, wild * step(0.62, hash(floor(q * 9.0))) * near * 0.7);
  c = mix(c, sand * (0.6 + 0.6 * cloud(q * 40.0)), gap * 0.85);
  c *= 1.0 - 0.18 * max(edge.x, edge.y);
  return c;
}
// what lies on it: chewing gum, what the trees drop, and the stains of years
void strewn(inout vec3 c, inout vec2 lean, vec2 p, float px, float walked) {
  float s1 = cloudy(p * 0.42), s2 = cloudy(p * 1.9 + 31.0);
  c *= 1.0 - 0.2 * smoothstep(0.5, 0.72, s1) - 0.1 * smoothstep(0.52, 0.7, s2);
  c *= 1.0 + 0.09 * smoothstep(0.5, 0.25, s1);
  float fine = 1.0 - smoothstep(0.004, 0.02, px);
  vec2 k = floor(p / 0.36), o = p / 0.36 - k; float h = hash(k + 71.0);
  if (h < 0.2 * walked) {
    vec2 e = (o - 0.2 - 0.6 * vec2(hash(k + 3.0), hash(k + 5.0))) * 0.36; float r = 0.007 + 0.009 * hash(k + 9.0);
    float gum = 1.0 - smoothstep(r - max(px, 0.002), r + max(px, 0.002), length(e * vec2(1.0, 0.8 + hash(k + 8.0) * 0.5)));
    c = mix(c, h < 0.06 ? c * 1.35 : c * 0.45, gum * 0.7 * fine);
  }
  vec4 f = texture2D(fallen, p / ${(R * 2).toFixed(1)} + 0.5);
  // the small figs of the city's ficus trees: trodden, dark, and a stain around them
  if (f.g > 0.02) {
    c *= mix(vec3(1.0), vec3(0.66, 0.59, 0.58), f.g * (0.45 + 0.55 * smoothstep(0.35, 0.65, s2)));
    k = floor(p / 0.075); o = p / 0.075 - k; h = hash(k + 17.0);
    if (h < f.g * 0.8 * smoothstep(0.38, 0.62, cloudy(p * 1.4 + 3.0))) { vec2 e = (o - 0.3 - 0.4 * vec2(hash(k), hash(k + 2.0))) * 0.075; float r = 0.004 + 0.007 * hash(k + 4.0); c = mix(c, vec3(0.06, 0.028, 0.035), (1.0 - smoothstep(r * 0.6, r + px, length(e))) * 0.85 * fine); }
  }
  // leaves, dry and green, each turned its own way
  if (f.r > 0.02) for (int i = 0; i < 2; i++) {
    float u = i == 0 ? 0.13 : 0.19; vec2 t = p + float(i) * 7.31; k = floor(t / u); o = t / u - k; h = hash(k + 41.0 + float(i));
    float many = f.r * f.r * 0.85 * smoothstep(0.25, 0.6, cloudy(p * 0.9 + 5.0) + f.r * 0.25);
    if (h < many) {
      float a = hash(k + 6.0) * 6.283; vec2 e = (o - 0.5 - 0.3 * (vec2(hash(k + 1.0), hash(k + 2.0)) - 0.5)) * u; e = mat2(cos(a), -sin(a), sin(a), cos(a)) * e;
      float lg = 0.028 + 0.02 * hash(k + 13.0); float shape = abs(e.y) - lg * 0.4 * (1.0 - e.x * e.x / (lg * lg));
      float leaf = (1.0 - smoothstep(-px, px, shape)) * step(abs(e.x), lg);
      float soft = (1.0 - smoothstep(-0.004, 0.012, shape)) * step(abs(e.x), lg + 0.01);
      float hue = hash(k + 23.0);
      vec3 l = hue < 0.45 ? ${rgb('#8A6A3C')} : hue < 0.75 ? ${rgb('#B0903F')} : ${rgb('#6E7F3C')};
      l *= 0.75 + 0.45 * hash(k + 29.0) - 0.25 * (1.0 - smoothstep(0.0, 0.0022, abs(e.y)));
      c = mix(c * (1.0 - 0.35 * soft * fine), l, leaf * mix(0.25, 1.0, fine));
      lean += leaf * vec2(-sin(a), cos(a)) * e.y * 9.0 * fine;
    }
  }
}
float widthOf(vec2 d) { return abs(dot(dFdx(on), d)) + abs(dot(dFdy(on), d)); }
vec3 grain(vec2 p, float much) { vec3 n = texture2D(gritN, p).rgb * 2.0 - 1.0; return vec3(n.x, 0.0, -n.y) * much; }
void upright(vec2 lean, vec2 dir, float flip) { vec2 v = lean.x * dir + lean.y * flip * vec2(-dir.y, dir.x); upN = vec3(v.x, 1.0, v.y); }
`
/** the edge of what lies as high as the pavement: under the kerb it ends, and the face of the stone is seen */
const ENDS = 'if (fromRoad() < 0.07) discard;'
/** the pavements */
const PAVED1 = `
float shore = fromRoad(); if (shore < 0.06) discard;
int n = streetAt(on); vec4 a, b; rowOf(n, a, b);
vec2 r = on - a.xy, side = vec2(-a.w, a.z); float lat = dot(r, side);
vec2 q = vec2(dot(r, a.zw), abs(lat) - b.x); float seed = b.z; int kind = int(b.y + 0.5);
vec2 w = vec2(widthOf(a.zw), widthOf(side)); float px = max(w.x, w.y);
vec2 t = q, wt = w; float slant = 0.0;
if (kind == 1 && fract(seed * 3.7) > 0.4) { slant = 0.7071; t = mat2(0.7071, -0.7071, 0.7071, 0.7071) * q; wt = vec2(px * 0.8); }
float pick = fract(seed * 5.13);
vec3 one = pick < 0.4 ? ${rgb('#CBC4B7')} : pick < 0.7 ? ${rgb('#D0C6B5')} : ${rgb('#C6BFB3')};
vec3 two = one * (kind == 3 ? vec3(0.87, 0.865, 0.855) : vec3(0.84, 0.84, 0.845));
float odd = 0.22;
vec2 lean, mid;
float j = kind == 3 || kind == 5 ? 0.0045 : 0.0026;
vec3 c = pavers(kind, t, wt, j, seed, one, two, odd, lean, mid);
// a piece that was opened and laid again, and one that was only filled with asphalt
vec2 m = slant > 0.0 ? mat2(0.7071, 0.7071, -0.7071, 0.7071) * mid : mid;
float span = floor(m.x / 11.0), h = hash(vec2(span, seed + sign(lat))), h2 = hash(vec2(span + 0.5, seed));
float from = (0.1 + 0.5 * h2) * 11.0, x1 = m.x - span * 11.0;
bool cut = h < 0.34 && x1 > from && x1 < from + 0.9 + 3.6 * hash(vec2(span, 9.0));
bool trench = h > 0.34 && h < 0.52 && abs(m.y - 0.75 - h2 * 0.8) < 0.31;
if (cut || trench) c *= h2 < 0.6 ? vec3(1.15, 1.14, 1.12) : vec3(0.86, 0.86, 0.88);
// it sank a little since: dust lies along its rim
if (cut) { float rim = min(x1 - from, 1.2); c = mix(c, ${rgb('#8E8471')} * (0.7 + 0.5 * cloud(on * 12.0)), 0.5 * smoothstep(0.26, 0.0, rim) * smoothstep(0.35, 0.6, cloudy(on * 1.7))); }
if (h > 0.9) {
  vec2 e = abs(vec2(q.x - span * 11.0 - 5.0, q.y - 0.8 - h2)) - vec2(0.45 + h2 * 0.5, 0.36);
  float e1 = max(e.x, e.y) + (cloudy(on * 6.0) - 0.5) * 0.09;
  float in1 = 1.0 - smoothstep(-px, px, e1);
  c = mix(c, vec3(0.105) * (0.6 + texture2D(grit, on * 2.7).r * 1.1), in1); lean *= 1.0 - in1;
}
vec2 lie = vec2(0.0); strewn(c, lie, on, px, smoothstep(4.0, 0.8, shore));
// where everybody walks it is rubbed pale; dust gathers by the kerb; water ran over it and dried
float tread = smoothstep(0.35, 1.1, shore) * smoothstep(3.2, 1.7, shore);
c *= 0.93 + 0.13 * tread * (0.6 + 0.6 * cloud(on * 0.5 + 3.0));
if (shore < 0.75) c = mix(c, ${rgb('#8A8070')} * (0.65 + 0.5 * cloud(on * 14.0)), 0.42 * smoothstep(0.75, 0.2, shore) * smoothstep(0.32, 0.6, cloud(on * 1.1 + 4.0)));
float spill = cloudy(vec2(q.x * 0.34, q.y * 0.9) + seed); c *= 1.0 - 0.2 * smoothstep(0.55, 0.62, spill) * (1.0 - smoothstep(0.62, 0.74, spill) * 0.5);
upright(slant > 0.0 ? mat2(0.7071, 0.7071, -0.7071, 0.7071) * lean : lean, a.zw, sign(lat)); upN.xz += lie;
upN += grain(on * 1.6, 0.35 * (1.0 - smoothstep(0.004, 0.02, px)));
diffuseColor.rgb = c; rough1 = 0.9;
`
/** the road */
const ROAD1 = `
int n = streetAt(on); vec4 a, b; rowOf(n, a, b);
vec2 r = on - a.xy, side = vec2(-a.w, a.z); float lat = dot(r, side);
vec2 q = vec2(dot(r, a.zw), lat); float seed = b.z, edge = -fromRoad();
float px = max(widthOf(a.zw), widthOf(side));
vec3 s0 = texture2D(one1, on * 0.43).rgb, s1 = texture2D(one1, on.yx * 0.17 + 0.37).rgb;
float age = fract(seed * 7.7);
vec3 c = mix(${rgb('#74767A')}, ${rgb('#8C8B89')}, age) * (0.34 + s0 * 1.5) * (0.62 + s1.r * 1.15);
// it was poured in strips, each with a little more or less tar, and years of sun lie on it unevenly
float strip = floor((lat + b.x) / 3.1); c *= 0.95 + 0.1 * hash(vec2(strip, seed)); c *= 0.92 + 0.17 * cloud(vec2(q.x * 0.09, lat * 0.35) + seed);
// single stones shine up out of the tar
float st = hash(floor(on / 0.011)); c += (step(0.9, st) * 0.1 - step(st, 0.1) * 0.04) * (1.0 - smoothstep(0.003, 0.013, px));
vec3 bumps = texture2D(one1N, on * 0.43).rgb * 2.0 - 1.0;
upN = vec3(bumps.x * 0.7, 1.0, -bumps.y * 0.7);
rough1 = 0.93;
// where the wheels run it is smoother and a little darker, and oil drips between them
float lane = b.x > 4.0 ? b.x * 0.5 : 0.0; float wheel = abs(abs(abs(lat) - lane) - 0.78);
float run = smoothstep(0.42, 0.08, wheel) * (0.6 + 0.4 * cloudy(vec2(q.x * 0.12, lat)));
c *= 1.0 - 0.17 * run; rough1 -= 0.2 * run;
c *= 1.0 - 0.12 * smoothstep(0.35, 0.0, abs(abs(lat) - lane)) * smoothstep(0.4, 0.7, cloudy(vec2(q.x * 0.35, seed)));
// the joint between two strips opened, and was closed with tar here and there
float joint = abs(fract((lat + b.x) / 3.1 + 0.5) - 0.5) * 3.1 + (cloud(vec2(q.x * 0.9, seed)) - 0.5) * 0.09;
c = mix(c, vec3(0.02), seam(joint, 0.006, px) * 0.7 * step(3.2, b.x));
c = mix(c, vec3(0.028), seam(joint, 0.035 + 0.02 * cloud(on * 3.0), px) * 0.75 * smoothstep(0.52, 0.56, cloud(vec2(q.x * 0.16, seed + 5.0))));
// under the cars that stand at the side oil drips, at every place the same
if (abs(edge - 1.0) < 0.5) { float stand = smoothstep(0.5, 0.0, abs(edge - 1.0)); vec2 drop = vec2(fract(q.x / 5.6) * 5.6 - 1.4, edge - 1.0); drop.x += (hash(vec2(floor(q.x / 5.6), seed)) - 0.5) * 1.2;
c *= 1.0 - 0.45 * stand * smoothstep(0.42, 0.05, length(drop * vec2(0.8, 1.0)) + (cloud(on * 4.0) - 0.5) * 0.5); }
// patches of another year, with the tar that closed them
for (int i = 0; i < 2; i++) {
  float u = i == 0 ? 13.0 : 21.0; float k = floor(q.x / u + float(i) * 0.4); float h = hash(vec2(k, seed + float(i) * 13.0));
  if (h > 0.68) continue;
  float g = hash(vec2(k + 3.0, seed)); vec2 mid = vec2((k - float(i) * 0.4 + 0.5) * u, (hash(vec2(k, 5.0 + seed)) - 0.5) * b.x * 1.5);
  vec2 big = h < 0.16 ? vec2(0.32 + g * 0.2, b.x * 2.0) : vec2(0.8 + g * 3.0, 0.5 + 0.9 * hash(vec2(k, 8.0)));
  vec2 e = abs(q - mid) - big; float d = max(e.x, e.y) + (cloud(on * 3.0) - 0.5) * 0.06;
  float in1 = 1.0 - smoothstep(-px, px, d);
  c = mix(c, c * (g < 0.65 ? vec3(0.6, 0.6, 0.62) : vec3(1.24, 1.21, 1.16)), in1);
  c = mix(c, vec3(0.022), seam(abs(d), 0.018, px) * 0.62 * smoothstep(0.3, 0.5, cloud(on * 2.1)));
}
// the trench of a pipe or a cable, all along the street: cut straight, filled darker, sunk a little, closed with tar
if (fract(seed * 3.3) < 0.72) {
  float mid1 = (fract(seed * 9.1) - 0.5) * b.x * 1.1, half1 = 0.24 + 0.16 * fract(seed * 4.7); float e = abs(lat - mid1) - half1 + (cloud(vec2(q.x * 0.8, 3.0)) - 0.5) * 0.03;
  float on1 = smoothstep(0.4, 0.44, cloud(vec2(q.x * 0.045, seed + 11.0))); float in1 = (1.0 - smoothstep(-px, px, e)) * on1;
  c = mix(c, c * vec3(0.7, 0.71, 0.73), in1); c = mix(c, vec3(0.02), seam(abs(e), 0.013, px) * 0.8 * on1);
  // and across, to every house
  float k = floor(q.x / 17.0); float at1 = (k + 0.2 + 0.6 * hash(vec2(k, seed))) * 17.0; float e2 = max(abs(q.x - at1) - 0.2, (lat - mid1) * sign(hash(vec2(k, 2.0)) - 0.5) - b.x * 2.0); float half2 = step(0.0, (lat - mid1) * sign(hash(vec2(k, 2.0)) - 0.5)) * on1 * step(0.35, hash(vec2(k, 7.0)));
  c = mix(c, c * vec3(0.72, 0.73, 0.75), (1.0 - smoothstep(-px, px, e2)) * half2); c = mix(c, vec3(0.02), seam(abs(e2), 0.012, px) * 0.75 * half2);
}
// cracks run where the old asphalt gave way
float worn = smoothstep(0.5, 0.66, cloudy(on * 0.11 + seed)) * (0.35 + age);
if (worn > 0.01) {
  vec2 bent = on + (vec2(cloud(on * 2.6), cloud(on * 2.6 + 40.0)) - 0.5) * 1.1 + (vec2(cloud(on * 9.0), cloud(on * 9.0 + 20.0)) - 0.5) * 0.24;
  vec2 k = floor(bent / 1.35), o = bent / 1.35 - k; float d1 = 9.0, d2 = 9.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 g = vec2(float(x), float(y)); vec2 v = g + vec2(hash(k + g), hash(k + g + 91.0)) - o; float d = dot(v, v); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  float crack = seam((sqrt(d2) - sqrt(d1)) * 0.68, 0.0032, px) * worn;
  c = mix(c, vec3(0.016), min(1.0, crack * 1.1));
}
// sand and leaves in the gutter
float gut = smoothstep(0.75, 0.05, edge);
c = mix(c, ${rgb('#9C907A')} * (0.5 + 0.8 * s0.r), gut * (0.25 + 0.5 * smoothstep(0.3, 0.6, cloudy(on * 0.8))));
c *= 1.0 - 0.35 * smoothstep(0.1, 0.0, edge);
vec2 lean = vec2(0.0); strewn(c, lean, on, px, 0.0); upN.xz += lean * 0.5;
diffuseColor.rgb = c;
`
/** the yards between the houses. K is fixed for a park or a school */
const YARD1 = (kind: number | null, R: number) => `
${ENDS}
vec2 warp = on + (vec2(cloud(on * 0.9), cloud(on * 0.9 + 50.0)) - 0.5) * 2.2;
int n = ${kind === null ? 'houseAt(warp)' : '0'}; vec4 a, b; rowOf(n, a, b);
int kind = ${kind === null ? 'int(b.y + 0.5)' : kind}; float seed = b.z;
vec2 side = vec2(-a.w, a.z), q = vec2(dot(on - a.xy, a.zw), dot(on - a.xy, side)); vec2 w = vec2(widthOf(a.zw), widthOf(side)); float px = max(w.x, w.y);
float s1 = cloudy(on * 0.35), s2 = cloudy(on * 1.3 + 17.0); vec2 lean = vec2(0.0);
vec3 dirt = texture2D(one1, on * 0.5).rgb, turf = texture2D(two1, on * 0.55).rgb, peb = texture2D(three1, on * 0.9).rgb;
vec3 nd = texture2D(one1N, on * 0.5).rgb * 2.0 - 1.0;
vec3 soil = mix(${rgb('#A3947A')}, ${rgb('#8D7961')}, s1) * (0.45 + dirt * 2.4);
vec3 dry = mix(${rgb('#6E8A3C')}, ${rgb('#A3A35A')}, smoothstep(0.4, 0.72, s1)) * (0.35 + turf.g * 6.0);
float blade = cloud(on * 38.0) * 0.5 + cloud(on.yx * 71.0) * 0.5; dry *= 0.72 + 0.56 * blade;
vec4 fell = texture2D(fallen, on / ${(R * 2).toFixed(1)} + 0.5);
upN = vec3(nd.x, 1.0, -nd.y); vec3 c; rough1 = 0.97;
float bare = smoothstep(0.44, 0.56, s2 * 0.6 + s1 * 0.4 + fell.r * 0.12);
vec2 mid;
if (kind == 1) c = mix(dry, soil, smoothstep(0.55, 0.68, s2 * 0.6 + s1 * 0.4 + fell.r * 0.12));
else if (kind == 2) c = mix(soil, dry, smoothstep(0.55, 0.68, s2) * 0.8);
else if (kind == 3) { c = ${rgb('#C9BFAE')} * (0.25 + peb * 1.25); c = mix(c, soil, smoothstep(0.56, 0.68, s2)); upN = normalize(vec3(dFdx(peb.g), 0.0, dFdy(peb.g)) * -2.0 + vec3(0.0, 1.0, 0.0)); }
else if (kind == 0) { c = pavers(5, q, w, 0.005, seed, ${rgb('#A9A294')}, ${rgb('#BBB2A0')}, 0.4, lean, mid); upright(lean, a.zw, 1.0); c = mix(c, soil, smoothstep(0.6, 0.68, s2) * 0.75); }
else if (kind == 5) { c = pavers(2, q, w, 0.0025, seed, ${rgb('#C4BEB2')}, ${rgb('#B3AEA3')}, 0.3, lean, mid); upright(lean, a.zw, 1.0); }
else {
  c = mix(${rgb('#BDB4A4')}, ${rgb('#AFA89C')}, s1) * (0.55 + texture2D(grit, on * 0.6).rgb); vec2 slab = floor(q / 2.8 + 0.5); c *= 0.92 + 0.16 * hash(slab + seed); upN = vec3(0.0, 1.0, 0.0) + grain(on * 0.6, 0.3);
  vec2 e = abs(fract(q / 2.8) - 0.5) * 2.8; float cut = max(seam(e.x, 0.006, w.x), seam(e.y, 0.006, w.y)); c *= 1.0 - 0.6 * cut;
}
// the strip of concrete that goes round a house
float apron = ${kind === null ? 'smoothstep(0.42, 0.42 + max(px * 1.2, 0.035), fell.b)' : '0.0'};
vec3 poured = ${rgb('#AAA396')} * (0.48 + texture2D(grit, on * 0.7).rgb) * (0.86 + 0.24 * s2);
c = mix(c * (1.0 - 0.3 * smoothstep(0.3, 0.42, fell.b) * (1.0 - apron)), poured, apron); upN = mix(upN, vec3(0.0, 1.0, 0.0), apron * 0.8);
lean = vec2(0.0); strewn(c, lean, on, px, 0.0); upN.xz += lean * 0.5;
diffuseColor.rgb = c;
${kind === null ? `diffuseColor.rgb = mix(diffuseColor.rgb, fogColor, smoothstep(${(R * 0.96).toFixed(1)}, ${(R * 1.2).toFixed(1)}, max(abs(on.x), abs(on.y))));` : ''}
`
/** things that are laid one by one: `part` says what it is, uv is in metres */
export const [BAND, DOTS, SLAB, TILES, SOIL, LANE1, PAINT, STONES, IRON, FOOT] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
const LAID1 = `
int kind = int(part + 0.5); vec2 q = vq, w = fwidth(vq); float px = max(w.x, w.y); vec2 lean = vec2(0.0), mid; vec3 c = vColor.rgb;
float s1 = cloudy(on * 0.6), s2 = cloudy(on * 2.1 + 17.0); rough1 = 0.9; float wide = 1.0;
if (kind == ${BAND}) c = pavers(0, vec2(q.x, q.y), w, 0.0024, 3.0, c, c * 1.12, 0.4, lean, mid);
else if (kind == ${DOTS}) {
  vec2 k = fract(q / 0.05) - 0.5; float d = length(k) * 0.05; float up = 1.0 - smoothstep(0.009, 0.015, d); float near = 1.0 - smoothstep(0.006, 0.02, px);
  lean = normalize(k + 1e-4) * step(0.009, d) * step(d, 0.015) * 1.1 * near;
  c *= (0.5 + texture2D(grit, q * 1.3).rgb) * mix(0.93, 0.8 + 0.34 * up, near);
  vec2 e = abs(fract(q / 0.4) - 0.5) * 0.4; c *= 1.0 - 0.7 * max(seam(0.2 - e.x, 0.002, w.x), seam(0.2 - e.y, 0.002, w.y));
  c *= 1.0 - 0.25 * smoothstep(0.45, 0.7, s2);
} else if (kind == ${SLAB}) {
  c *= (0.5 + texture2D(grit, on * 0.7).rgb) * (0.84 + 0.3 * s2);
  c *= 1.0 - 0.6 * seam(0.75 - abs(fract(q.x / 1.5) - 0.5) * 1.5, 0.005, w.x);
  vec2 k = floor(on / 0.02); lean = (vec2(hash(k), hash(k + 5.0)) - 0.5) * 0.12 * (1.0 - smoothstep(0.003, 0.015, px));
} else if (kind == ${TILES}) c = pavers(3, q, w, 0.004, 5.0, c, c * 0.88, 0.45, lean, mid);
else if (kind == ${SOIL}) { vec3 d = texture2D(one1, on * 0.62).rgb; c = c * (0.4 + d * 2.3) * (0.8 + 0.4 * s2); vec3 nd = texture2D(one1N, on * 0.62).rgb * 2.0 - 1.0; lean = nd.xy * vec2(-1.3, 1.3); rough1 = 1.0; }
else if (kind == ${LANE1}) {
  vec3 s0 = texture2D(grit, on * 1.9).rgb; c *= (0.42 + s0 * 1.1) * (0.88 + 0.2 * s1); float st = hash(floor(on / 0.011)); c += (step(0.93, st) * 0.05 - step(st, 0.08) * 0.02) * (1.0 - smoothstep(0.003, 0.013, px));
  // rubbed off grain by grain where the wheels go, faded by the sun, and rolled on in lengths
  float go = smoothstep(0.5, 0.0, abs(abs(q.y) - 0.5)); float thin = texture2D(gritN, on * 2.1).r * 0.5 + cloud(on * 60.0) * 0.5;
  c = mix(c, vec3(0.2, 0.195, 0.185) * (0.6 + s0), smoothstep(0.48, 0.7, thin + 0.2 * go * (0.4 + s1) + 0.2 * (s1 - 0.5)) * 0.62);
  c = mix(c, vec3(dot(c, vec3(0.333))) * vec3(1.06, 1.08, 1.0), 0.16 + 0.24 * smoothstep(0.35, 0.65, s1));
  float roll1 = floor(q.x / 7.3); c *= 0.95 + 0.1 * hash(vec2(roll1, 4.0)); c *= 1.0 - 0.3 * seam(abs(fract(q.x / 7.3) - 0.5) * 7.3 - 3.65, 0.012, w.x);
} else if (kind == ${PAINT}) {
  // white paint, eaten by the wheels
  float stones1 = texture2D(gritN, on * 2.3).r + (cloud(on * 95.0) - 0.5) * 0.5; float eat = cloudy(on * 7.0) * 0.55 + stones1 * 0.42 + cloudy(on * 0.8) * 0.35;
  wide = 1.0 - smoothstep(0.74, 0.86, eat); c *= mix(0.94, 0.66, smoothstep(0.5, 0.78, eat)) * (0.93 + 0.1 * cloud(on * 9.0)); rough1 = 0.72;
} else if (kind == ${STONES}) {
  // flat stones of no shape, set in cement
  vec2 k = floor(q / 0.42), o = q / 0.42 - k; float d1 = 9.0, d2 = 9.0; vec2 who = k;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) { vec2 g = vec2(float(x), float(y)); vec2 v = g + 0.15 + 0.7 * vec2(hash(k + g), hash(k + g + 91.0)) - o; float d = dot(v, v); if (d < d1) { d2 = d1; d1 = d; who = k + g; } else if (d < d2) d2 = d; }
  float e = (sqrt(d2) - sqrt(d1)) * 0.21; float gap = seam(e, 0.009, px); c *= (0.45 + texture2D(grit, q * 1.4 + hash(who)).rgb) * (0.8 + 0.4 * hash(who + 3.0));
  c = mix(c, ${rgb('#A39B8C')} * 0.8, gap); lean = (vec2(hash(who), hash(who + 1.0)) - 0.5) * 0.08;
} else if (kind == ${IRON}) {
  float ring = max(abs(q.x), abs(q.y)); vec2 e = abs(fract(q / 0.055) - 0.5) * 0.055; float bar = q.x * q.x > q.y * q.y ? e.y : e.x;
  float hole = step(0.0, ring - 0.2) * (1.0 - smoothstep(0.009 - px, 0.009 + px, bar)) * step(ring, 0.5); c = mix(c, vec3(0.012), max(hole, step(ring, 0.2) * 0.8)); rough1 = 0.6;
} else if (kind == ${FOOT}) {
  // the last bricks do not reach the wall: cement was smeared in, and earth and weeds came after
  float rim = 0.055 + 0.09 * cloudy(vec2(q.x * 1.6, 3.0)) + 0.05 * (cloud(on * 22.0) - 0.5); wide = 1.0 - smoothstep(-px, px, q.y - rim);
  float earth = smoothstep(0.42, 0.56, cloudy(vec2(q.x * 0.8, 9.0)));
  c = mix(${rgb('#BDB5A6')}, ${rgb('#8E7B60')}, earth) * (0.5 + texture2D(grit, on * 1.3).rgb) * (0.75 + 0.5 * cloud(on * 30.0));
  c = mix(c, ${rgb('#7C8450')} * (0.6 + 0.8 * cloud(on * 55.0)), earth * smoothstep(0.6, 0.7, cloud(on * 7.0)) * 0.6); rough1 = 1.0;
}
vec2 lie = vec2(0.0); if (kind != ${PAINT}) strewn(c, lie, on, px, kind == ${SLAB} || kind == ${TILES} ? 0.6 : 0.2);
mat2 dq = mat2(dFdx(vq), dFdy(vq)), dp = mat2(dFdx(on), dFdy(on));
if (abs(determinant(dq)) > 1e-12) lean = dp * inverse(dq) * lean;
lean = clamp(lean, -1.2, 1.2) + lie; upN = vec3(lean.x, 1.0, lean.y);
diffuseColor.rgb = c; diffuseColor.a = wide;
`
/** dirt that fades out: `uv.y` is how far from the wall */
const DUST1 = `
float reach = 0.16 + 0.55 * cloudy(vec2(vq.x * 0.5, 5.0)); float a1 = smoothstep(reach, 0.0, abs(vq.y)) * (0.35 + 0.65 * cloudy(on * 2.2));
rough1 = 1.0; upN = vec3(0.0, 1.0, 0.0); diffuseColor = vec4(${rgb('#3F382E')}, a1 * 0.55);
`
const DECAL1 = `
rough1 = 0.95; upN = vec3(0.0, 1.0, 0.0); diffuseColor.rgb *= (0.8 + 0.4 * cloudy(on * 3.0)) * (vMapUv.x > 0.8 ? 1.0 : 0.62);
// what is painted with a stencil wears off; iron does not
if (vMapUv.x > 0.8) { diffuseColor.rgb *= 0.86; diffuseColor.a *= 1.0 - smoothstep(0.56, 0.64, cloudy(on * 5.0) * 0.6 + cloud(on * 80.0) * 0.45); }
`
export type Cover = 'paved' | 'road' | 'yard' | 'park' | 'school' | 'laid' | 'decal' | 'dust'

/** what every sheet of the ground is made with; each is painted over the one before, and so they never fight */
export class Ground {
  private group: THREE.Group
  private layer = -40
  private given: Record<string, THREE.IUniform>
  private scans: Record<string, THREE.Texture>
  private R: number
  private first: number
  constructor(group: THREE.Group, land: Land, dusk: THREE.Texture, s: Sheets, low: Low) {
    this.group = group
    this.R = land.radius
    this.first = s.first
    this.given = { dusk: { value: dusk }, mist: { value: noise() }, which: { value: s.which }, table: { value: s.table }, fallen: { value: s.fallen }, brink: { value: low.brink() }, grit: { value: scan('brushed_concrete_03-diff') }, gritN: { value: scan('brushed_concrete_03-nor', false) } }
    this.scans = { tar: scan('asphalt_04-diff'), tarN: scan('asphalt_04-nor', false), soil: scan('park_dirt-diff'), soilN: scan('park_dirt-nor', false), turf: scan('sparse_grass-diff'), pebbles: scan('gravel_floor_02-diff') }
  }
  /** one sheet. `low`: it lies as deep as the road */
  lay(g: THREE.BufferGeometry, cover: Cover, low = false, map?: THREE.Texture) {
    const { R, scans } = this
    const cut = cover === 'laid' || cover === 'decal'
    const m = new THREE.MeshStandardMaterial({ vertexColors: cover === 'laid', map: map ?? null, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.6, depthFunc: THREE.AlwaysDepth, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 12, alphaTest: cut ? 0.5 : 0, alphaToCoverage: cut })
    const soft = cover === 'dust'
    if (soft) Object.assign(m, { transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, polygonOffsetFactor: 0, polygonOffsetUnits: 0 })
    const own = cover === 'laid' || soft
    m.userData.low = low ? 1 : 0
    const body = cover === 'paved' ? PAVED1 : cover === 'road' ? ROAD1 : cover === 'laid' ? LAID1 : cover === 'decal' ? DECAL1 : soft ? DUST1 : YARD1(cover === 'yard' ? null : cover === 'park' ? 1 : 4, R)
    const more: Record<string, THREE.IUniform> = cover === 'road' ? { one1: { value: scans.tar }, one1N: { value: scans.tarN } } : cover === 'laid' ? { one1: { value: scans.soil }, one1N: { value: scans.soilN } } : cover === 'yard' || cover === 'park' || cover === 'school' ? { one1: { value: scans.soil }, one1N: { value: scans.soilN }, two1: { value: scans.turf }, three1: { value: scans.pebbles } } : {}
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.given, more)
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec2 on;${own ? '\nattribute float what; varying vec2 vq; varying float part;' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\non = position.xz;${own ? ' vq = uv; part = what;' : ''}`)
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>${HEAD(R, this.first)}${Object.keys(more).map((k) => `uniform sampler2D ${k};`).join('\n')}${own ? '\nvarying vec2 vq; varying float part;' : ''}`)
        .replace('#include <color_fragment>', `${cover === 'laid' ? '' : '#include <color_fragment>'}
{ ${body} }
vec2 du = on / ${(R * 2).toFixed(1)} + 0.5;
if (du.x > 0.0 && du.y > 0.0 && du.x < 1.0 && du.y < 1.0) diffuseColor.rgb *= texture2D(dusk, du).rgb;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough1;')
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(upN), 0.0)).xyz);')
    }
    m.customProgramCacheKey = () => `ground ${cover}`
    const o = new THREE.Mesh(g, m)
    o.renderOrder = this.layer++
    o.receiveShadow = true
    o.frustumCulled = false
    this.group.add(o)
    return o
  }
}

/** where the ground lies lower: the road, and the slopes that lead down to it. It is read by everything that stands or drives there. */
export class Low {
  private land: Land
  private of: Uint8Array
  private asphalt: Uint8Array
  constructor(land: Land) {
    this.land = land
    const n = land.floor.n
    const cell = (land.radius * 2) / n
    const c = document.createElement('canvas')
    c.width = c.height = n
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.beginPath()
    for (const rings of land.road) for (const r of rings) r.forEach((p, i) => (i ? g.lineTo((p[0] + land.radius) / cell, (p[1] + land.radius) / cell) : g.moveTo((p[0] + land.radius) / cell, (p[1] + land.radius) / cell)))
    g.fill('evenodd')
    const d = g.getImageData(0, 0, n, n).data
    this.of = new Uint8Array(n * n)
    this.asphalt = new Uint8Array(n * n)
    for (let i = 0; i < this.of.length; i++) this.asphalt[i] = +(d[i * 4 + 3] > 127)
    for (let i = 0; i < this.of.length; i++) this.of[i] = d[i * 4 + 3] > 140 && land.floor.kind[i] !== HOUSE ? 255 : 0
  }
  /** is this on the asphalt */
  wet(p: P2) {
    const i = this.land.floor.cell(p)
    return i >= 0 && this.of[i] === 255
  }
  /** how far every half metre is from the edge of the road, up to two metres: 128 is the edge, and less is asphalt */
  brink() {
    const { floor, radius, road } = this.land
    const n = floor.n
    const cell = (radius * 2) / n
    const d = new Float32Array(n * n).fill(2)
    for (const rings of road) for (const r of rings) r.forEach((p, i) => {
      const q = r[(i + 1) % r.length]
      const long = far(p, q)
      const steps = Math.max(1, Math.ceil(long / 1.5))
      for (let k = 0; k < steps; k++) {
        const [a, b] = [k / steps, (k + 1) / steps]
        const [x0, z0, x1, z1] = [p[0] + (q[0] - p[0]) * a, p[1] + (q[1] - p[1]) * a, p[0] + (q[0] - p[0]) * b, p[1] + (q[1] - p[1]) * b]
        const [vx, vz] = [x1 - x0, z1 - z0]
        const m = vx * vx + vz * vz || 1
        const at = (v: number) => Math.floor((v + radius) / cell)
        for (let z = Math.max(0, at(Math.min(z0, z1)) - 4); z <= Math.min(n - 1, at(Math.max(z0, z1)) + 4); z++) for (let x = Math.max(0, at(Math.min(x0, x1)) - 4); x <= Math.min(n - 1, at(Math.max(x0, x1)) + 4); x++) {
          const [px, pz] = [(x + 0.5) * cell - radius, (z + 0.5) * cell - radius]
          const t = Math.min(1, Math.max(0, ((px - x0) * vx + (pz - z0) * vz) / m))
          const o = Math.hypot(px - x0 - vx * t, pz - z0 - vz * t)
          if (o < d[z * n + x]) d[z * n + x] = o
        }
      }
    })
    const out = new Uint8Array(n * n)
    for (let i = 0; i < out.length; i++) out[i] = Math.round((0.5 + ((this.asphalt[i] ? -1 : 1) * d[i]) / 4) * 255)
    return this.wide(out)
  }
  /** `p` is on the kerb and `n` leads away from the road: from there it goes up, `wide` metres long */
  slope(p: P2, n: P2, long: number, wide: number) {
    for (let a = -long / 2; a <= long / 2; a += 0.25) for (let o = 0.1; o < wide; o += 0.25) {
      const k = this.land.floor.cell([p[0] - n[1] * a + n[0] * o, p[1] + n[0] * a + n[1] * o])
      if (k >= 0) this.of[k] = Math.max(this.of[k], 254 * (1 - o / wide))
    }
  }
  sheet() {
    return this.wide(this.of)
  }
  private wide(of: Uint8Array) {
    const n = this.land.floor.n
    const t = new THREE.DataTexture(of, n, n, THREE.RedFormat)
    t.minFilter = t.magFilter = THREE.LinearFilter
    t.unpackAlignment = 1
    t.needsUpdate = true
    return t
  }
}
