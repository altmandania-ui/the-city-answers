// Nobody is dressed like the other. The bodies are few; what changes is the shirt, the trousers, the hair, the build and
// sometimes a hat. Every body has one picture, laid out in panels: the shirt, the trousers, the head.
import * as THREE from 'three'
import { learn } from './fold'
import { roll } from './stagehand'

type Box = [x0: number, x1: number, y0: number, y1: number]
/** where a body's picture holds what: the panels are the same left and right, so only the left half is told */
type Panels = { tops: Box[]; low: Box; /** pictures side by side: the clothes, the head, and for some the loose hair */ squares: 2 | 3; fair?: boolean; scarf?: boolean; open?: boolean }
const CUT: Record<string, Panels> = {
  'boy-a': { squares: 2, low: [0, 0.31, 0, 0.43], tops: [[0.31, 0.5, 0, 0.86], [0, 0.31, 0.43, 0.7], [0, 0.215, 0.7, 0.835]] },
  'boy-b': { squares: 2, low: [0, 0.31, 0, 0.225], tops: [[0.31, 0.5, 0, 0.865], [0, 0.31, 0.42, 0.585]] },
  'girl-a': { squares: 2, low: [0, 0.33, 0.56, 1], tops: [[0.325, 0.5, 0, 0.87], [0, 0.325, 0.28, 0.52]], fair: true },
  'girl-b': { squares: 2, low: [0, 0.3, 0.64, 1], tops: [[0.33, 0.5, 0, 1], [0, 0.33, 0.35, 0.64]], scarf: true },
  'man-a': { squares: 3, low: [0, 0.31, 0, 0.25], tops: [[0.32, 0.5, 0, 0.86], [0, 0.31, 0.43, 0.585]] },
  'man-b': { squares: 3, low: [0, 0.3, 0, 0.42], tops: [[0.28, 0.5, 0, 0.745]] },
  'man-c': { squares: 3, low: [0, 0.31, 0, 0.42], tops: [[0.31, 0.5, 0, 0.86], [0, 0.3, 0.42, 0.58]] },
  'man-d': { squares: 2, low: [0, 0.31, 0, 0.42], tops: [[0.37, 0.5, 0.1, 0.84], [0, 0.31, 0.42, 0.61], [0, 0.24, 0.61, 0.83]] },
  'woman-a': { squares: 3, low: [0, 0.32, 0.56, 1], tops: [[0.33, 0.5, 0, 0.97], [0.21, 0.33, 0.27, 0.56], [0, 0.03, 0.25, 0.56]], fair: true },
  'woman-b': { squares: 3, low: [0, 0.3, 0.54, 1], tops: [[0.31, 0.5, 0, 0.77], [0, 0.35, 0.27, 0.52]] },
  'woman-c': { squares: 3, low: [0, 0.31, 0.51, 0.74], tops: [[0.33, 0.5, 0, 0.83], [0, 0.33, 0.3, 0.51]], open: true },
}
/** what the picture of a body shows: its skin, and how light its shirt and trousers are */
type Known = { skin: THREE.Vector3; top: number; low: number }
export type Dress = { top: string; low: string; hair: string | null; hat: string | null; tone: string; wide: number }

const TEES = ['#F2F1EC', '#2F4C7A', '#C8443C', '#3E9A94', '#E3B23A', '#D98BA4', '#4E8A55', '#8E9298', '#6E5A93', '#8FB6D6', '#2B2E34', '#E07B3F']
const SHIRTS = ['#EFEDE6', '#26292F', '#2F3E5C', '#6C6E4C', '#CDBB9C', '#7A2F38', '#A9BFD4', '#8C8F92', '#54705E', '#D3C6C9', '#B4643E', '#3D6A86']
const LOWS = ['#3F536E', '#26282D', '#8C7B5F', '#6D7278', '#2C3850', '#7C93AC', '#55524B', '#B3A58C']
const HAIR = ['#1C1512', '#33211A', '#54361F', '#7B5230', '#A67C49', '#7A3F22', '#77736D']
const TONES = ['#ffffff', '#d9c4b2', '#ffffff', '#c2a38c', '#ecdccf']
const SCARVES = ['#6d2a45', '#2c3e63', '#d9d3c6', '#35363c', '#5d7d74']
const HATS = ['#2F4C7A', '#ECE9E0', '#C8443C', '#2B2E34', '#CDBB9C', '#4E8A55']

/** the clothes of the n-th person: neighbours in the row share neither shirt nor trousers */
export function dressOf(n: number, child: boolean): Dress {
  const pick = (of: string[], step: number, from: number) => of[(n * step + from) % of.length]
  const grey = !child && roll(n * 3.7 + 1) < 0.2
  return {
    top: pick(child ? TEES : SHIRTS, 5, 2),
    low: pick(LOWS, 3, 1),
    hair: grey ? HAIR[6] : HAIR[Math.floor(roll(n * 1.9 + 0.3) * 6)],
    hat: roll(n * 2.3 + 0.7) < (child ? 0.3 : 0.2) ? pick(HATS, 7, 3) : null,
    tone: TONES[n % TONES.length],
    wide: 0.94 + roll(n * 5.1 + 0.2) * (child ? 0.12 : 0.17),
  }
}

/** a vest that shines and a yellow helmet */
export const workwear = (n: number): Dress => ({ top: n % 3 ? '#D3E02A' : '#F2742A', low: LOWS[(n * 3 + 1) % LOWS.length], hair: HAIR[n % 3], hat: n % 4 ? '#F0C024' : '#F1F0EA', tone: TONES[n % TONES.length], wide: 1 + roll(n) * 0.08 })

/** looks once at the picture of a body: its face, its shirt and its trousers */
export function study(image: CanvasImageSource, coat: string): Known {
  const cut = CUT[bodyOfCoat(coat)]
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [128 * cut.squares, 128]
  const x = c.getContext('2d', { willReadFrequently: true })!
  x.drawImage(image, 0, 0, c.width, c.height)
  const line = (v: number) => Math.pow(v / 255, 2.2)
  const mean = ([x0, x1, y0, y1]: Box, square = 0) => {
    const d = x.getImageData(Math.round((square + x0) * 128), Math.round(y0 * 128), Math.max(1, Math.round((x1 - x0) * 128)), Math.max(1, Math.round((y1 - y0) * 128))).data
    const s = new THREE.Vector3()
    let n = 0
    for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 24) s.add(new THREE.Vector3(line(d[i]), line(d[i + 1]), line(d[i + 2]))), n++
    return s.divideScalar(n || 1)
  }
  const light = (v: THREE.Vector3) => Math.max(0.012, v.x * 0.3 + v.y * 0.59 + v.z * 0.11)
  return { skin: mean([0.38, 0.62, 0.36, 0.42], 1), top: light(mean(cut.tops[0])), low: light(mean(cut.low)) }
}
const bodyOfCoat = (coat: string) => coat.replace(/-2$/, '')

/** the same picture, worn in other colours */
export function worn(coat: THREE.MeshStandardMaterial, name: string, of: Dress, known: Known, n: number) {
  const cut = CUT[bodyOfCoat(name)]
  const m = coat.clone()
  m.vertexColors = true
  const dark = known.skin.x < 0.16 // on dark skin the hair cannot be told by its darkness, and it stays
  const u = {
    top1: { value: new THREE.Color(of.top) }, low1: { value: new THREE.Color(of.low) },
    hair1: { value: new THREE.Color(cut.scarf ? SCARVES[n % SCARVES.length] : (of.hair ?? '#1C1512')) },
    tone1: { value: new THREE.Color(dark ? '#ffffff' : of.tone) },
    skin1: { value: known.skin.clone().divideScalar(known.skin.x + known.skin.y + known.skin.z || 1) }, were: { value: new THREE.Vector2(known.top, known.low) },
  }
  const box = (b?: Box) => (b ? new THREE.Vector4(...b) : new THREE.Vector4(9, 9, 9, 9))
  Object.assign(u, {
    lowBox: { value: box(cut.low) }, topBox: { value: [0, 1, 2].map((i) => box(cut.tops[i])) },
    // squares side by side, how the hair is told (0 by its darkness, 1 fair, 2 a scarf, 3 not at all), an open neck
    body: { value: new THREE.Vector3(cut.squares, cut.scarf ? 2 : dark ? 3 : cut.fair ? 1 : 0, cut.open ? 1 : 0) },
  })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform vec3 top1, low1, hair1, skin1, tone1, body;
uniform vec2 were;
uniform vec4 lowBox, topBox[3];
float within(vec4 b, vec2 q) { return step(b.x, q.x) * step(q.x, b.y) * step(b.z, q.y) * step(q.y, b.w); }`).replace('#include <map_fragment>', `#include <map_fragment>
{ vec3 c = diffuseColor.rgb;
  float l = dot(c, vec3(0.3, 0.59, 0.11));
  vec2 a = vec2(vMapUv.x * body.x, vMapUv.y);
  float skin = smoothstep(0.13, 0.06, distance(c / (c.r + c.g + c.b + 0.001), skin1));
  float top = 0.0, low = 0.0, hair = 0.0;
  if (a.x < 1.0) {
    vec2 q = vec2(0.5 - abs(a.x - 0.5), a.y);
    low = within(lowBox, q);
    top = min(1.0, within(topBox[0], q) + within(topBox[1], q) + within(topBox[2], q)) * (1.0 - low);
    top *= 1.0 - body.z * skin * smoothstep(0.08, 0.2, l);
  } else if (a.x < 2.0) {
    vec2 h = vec2(a.x - 1.0, a.y);
    if (body.y < 0.5) hair = smoothstep(0.85, 1.1, length((h - vec2(0.5, 0.46)) / vec2(0.24, 0.2))) * smoothstep(0.16, 0.07, l);
    else if (body.y < 1.5) hair = max(smoothstep(0.85, 1.1, length((h - vec2(0.5, 0.42)) / vec2(0.29, 0.25))) * smoothstep(0.52, 0.44, h.y), step(0.52, h.x) * step(0.66, h.y));
    else if (body.y < 2.5) hair = smoothstep(1.02, 1.3, c.b / (c.g + 0.002)) * (1.0 - smoothstep(0.55, 0.6, h.y) * step(h.x, 0.4));
  } else hair = 1.0;
  c *= mix(vec3(1.0), tone1, skin * (1.0 - max(max(top, low), hair)));
  c = mix(c, top1 * clamp(0.3 + 0.7 * l / were.x, 0.3, 1.6), top);
  c = mix(c, low1 * clamp(0.3 + 0.7 * l / were.y, 0.3, 1.6), low);
  c = mix(c, hair1 * clamp(l / (body.y > 0.5 && body.y < 1.5 ? 0.3 : body.y > 1.5 && body.y < 2.5 ? 0.04 : 0.03), 0.35, 2.0), hair);
  diffuseColor.rgb = c; }`)
  }
  m.customProgramCacheKey = () => 'worn'
  learn(m)
  return m
}

/** a cap that sits on this very head: the shape is taken from the top of the body */
export function cap(g: THREE.BufferGeometry, head: number, colour: string, brim: boolean): THREE.BufferGeometry | null {
  const [p, bone] = [g.getAttribute('position'), g.getAttribute('skinIndex')]
  let top = 0
  for (let i = 0; i < p.count; i++) if (bone.getX(i) === head) top = Math.max(top, p.getY(i))
  const box = new THREE.Box3()
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) if (bone.getX(i) === head && p.getY(i) > top - 0.085) box.expandByPoint(v.fromBufferAttribute(p, i))
  if (box.isEmpty()) return null
  const [mid, size] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3())]
  const [rx, rz] = [size.x / 2 + 0.014, size.z / 2 + 0.014]
  const pos: number[] = []
  const quad = (a: number[], b: number[], c: number[], d: number[]) => pos.push(...a, ...b, ...c, ...a, ...c, ...d)
  const [round, up] = [20, 6]
  const at = (i: number, j: number) => {
    const [a, k] = [(i / round) * Math.PI * 2, (j / up) * (Math.PI / 2)]
    return [mid.x + Math.cos(a) * Math.cos(k) ** 0.8 * rx, top - 0.085 + Math.sin(k) * 0.102, mid.z + Math.sin(a) * Math.cos(k) ** 0.8 * rz]
  }
  for (let i = 0; i < round; i++) for (let j = 0; j < up; j++) quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j))
  // the peak before the eyes, or a brim all round
  const [from, to] = brim ? [0, round] : [2, 8]
  const edge = (i: number) => {
    const a = (i / round) * Math.PI * 2
    const out = brim ? 0.055 : 0.075 * Math.max(0, Math.sin(((i - from) / (to - from)) * Math.PI)) ** 0.6
    return [mid.x + Math.cos(a) * (rx + out * 0.8), top - 0.092 - out * 0.22, mid.z + Math.sin(a) * (rz + out)]
  }
  for (let i = from; i < to; i++) quad(at(i, 0), at(i + 1, 0), edge(i + 1), edge(i))
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute('uv', new THREE.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, (_, i) => [(pos[i * 3] + pos[i * 3 + 2]) * 5, pos[i * 3 + 1] * 5]).flat(), 2))
  const c = new THREE.Color(colour)
  out.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: pos.length / 3 }, () => [c.r, c.g, c.b]).flat(), 3))
  out.computeVertexNormals()
  return out
}
