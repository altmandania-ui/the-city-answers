// The entrance of the house the walk begins at, as one stands before it: a glass door in a metal frame, the letterboxes, the bells,
// the lit number, and behind the glass a real stairwell. The wall around it, its stone and the slab over it are the house's own (houses.ts).
// The number and the street are the city's; how the entrance looks is drawn.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Home } from './home'
import { C, around, inMetres } from './kit'
import { grain, matter, tileOf } from './matter'
import { roll } from './stagehand'
import { FLAT } from './flat'

/** what the house says of the wall around its door, in metres from the middle of the door */
export type Front = { paint: string; base: number; /** how far the wall goes on */ left: number; right: number; /** what is free of shops and windows */ freeL: number; freeR: number; /** room behind the door */ deep: number; upstairs: boolean; /** from the door to the pavement */ way: number; canopy: number; /** how much lower than usual the ground floor is */ fit: number }
/** the opening in the wall: left, right, top */
export const GAP = { l: -0.98, r: 1.24, h: 2.5, thick: 0.22 }

type V3 = [number, number, number]
/** a scan; until it is here, its plain colour */
const scan = (file: string, plain: string) => {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const g = c.getContext('2d', FLAT)!
  g.fillStyle = plain
  g.fillRect(0, 0, 1, 1)
  const t: THREE.Texture = new THREE.Texture<HTMLCanvasElement | HTMLImageElement>(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  t.needsUpdate = true
  const img = new Image()
  img.onload = () => (t.dispose(), (t.image = img), (t.needsUpdate = true))
  img.src = `${import.meta.env.BASE_URL}materials/pbr/${file}-diff.webp`
  return t
}
const ANY = '#FEFFFE' // the colour is in the points
const LAMP = new THREE.Vector3(-0.1, 2.5, -1.7)

/** what stands in the stairwell has the light of its lamp, by day and by night, and a little of the day through the door */
function indoors(m: THREE.MeshStandardMaterial, name: string) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn, vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvIn = position; vFace = normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vIn, vFace;').replace('#include <emissivemap_fragment>', `{
  vec3 l = vec3(${LAMP.toArray().map((v) => v.toFixed(2)).join(',')}) - vIn;
  float d = length(l);
  vec3 n = normalize(vFace);
  float by = max(0.0, dot(n, l / d)) * 1.7 / (1.0 + 0.2 * d * d);
  // it comes back from the walls, less of it in the corners
  float back = 0.42 + 0.1 * n.y;
  back *= mix(0.55, 1.0, smoothstep(0.0, 0.5, vIn.y)) * mix(0.62, 1.0, smoothstep(0.0, 0.55, min(vIn.x + 1.6, 1.7 - vIn.x)));
  float window = vIn.z < -3.0 ? 0.32 * smoothstep(1.0, 3.6, vIn.y) : 0.0;
  totalEmissiveRadiance = diffuseColor.rgb * ((by + back) * vec3(1.0, 0.9, 0.74) + window * vec3(0.8, 0.94, 1.1));
  diffuseColor.rgb *= 0.62 * smoothstep(-3.6, -0.1, vIn.z) + 0.03;
}
#include <emissivemap_fragment>`)
  }
  m.customProgramCacheKey = () => `indoors ${name}`
  return m
}

type What = 'metal' | 'satin' | 'terrazzo' | 'stone' | 'cement' | 'matt' | 'glass' | 'inWall' | 'inFloor' | 'inWood' | 'inMetal' | 'inSatin'
function skins(): Record<What, { m: THREE.Material; tile: number }> {
  const own = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o })
  const from = (of: Parameters<typeof matter>[0], see = 1) => {
    const m = matter(of, ANY, see)
    m.vertexColors = true
    m.emissiveIntensity = 0
    return { m, tile: tileOf(of) }
  }
  const [chips, marble] = [scan('terrazzo_013', '#E2DFD8'), scan('travertine_009', '#E3D8C2')]
  return {
    metal: from('steel'), satin: from('enamel'), cement: from('concrete'), glass: from('glass', 0.2),
    matt: { m: own({ roughness: 0.95 }), tile: 1 },
    terrazzo: { m: own({ map: chips, roughness: 0.42 }), tile: 0.62 },
    stone: { m: own({ map: marble, roughness: 0.62 }), tile: 0.9 },
    inWall: { m: indoors(own({ map: grain('plaster.jpg', 0.8), roughness: 0.9 }), 'wall'), tile: 1.7 },
    inFloor: { m: indoors(own({ map: chips, roughness: 0.3 }), 'floor'), tile: 0.62 },
    inWood: { m: indoors(own({ map: scan('oak_veneer_01', '#B08C62'), roughness: 0.6 }), 'wood'), tile: 1.1 },
    inMetal: { m: indoors(own({ roughness: 0.4, metalness: 0.4 }), 'metal'), tile: 1 },
    inSatin: { m: indoors(own({ roughness: 0.45 }), 'satin'), tile: 1 },
  }
}

/** things put together part by part; in the end there is one mesh for everything of the same make */
class Build {
  private parts = new Map<What, THREE.BufferGeometry[]>()
  private of: ReturnType<typeof skins>
  constructor(of: ReturnType<typeof skins>) {
    this.of = of
  }
  put(what: What, g: THREE.BufferGeometry, colour: string, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]) {
    if (!g.userData.metres) inMetres(g, this.of[what].tile)
    const h = g.index ? g.toNonIndexed() : g
    const c = new THREE.Color(colour)
    const n = h.getAttribute('position').count
    const a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) (a[i * 3] = c.r), (a[i * 3 + 1] = c.g), (a[i * 3 + 2] = c.b)
    h.setAttribute('color', new THREE.BufferAttribute(a, 3))
    for (const k of Object.keys(h.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) h.deleteAttribute(k)
    h.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)))
    const all = this.parts.get(what)
    if (all) all.push(h)
    else this.parts.set(what, [h])
  }
  /** a piece that already has its colours */
  ready(what: What, g: THREE.BufferGeometry) {
    this.parts.set(what, [...(this.parts.get(what) ?? []), g])
  }
  /** `y` is its foot; `r` softens its edges */
  box(what: What, w: number, h: number, d: number, x: number, y: number, z: number, colour: string, r = 0, turn: V3 = [0, 0, 0]) {
    const k = Math.min(r, Math.min(w, h, d) * 0.45)
    this.put(what, k > 0.001 ? new RoundedBoxGeometry(w, h, d, 1, k) : new THREE.BoxGeometry(w, h, d), colour, [x, y + h / 2, z], turn)
  }
  rod(what: What, r: number, a: V3, b: V3, colour: string, sides = 10) {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const long = p.distanceTo(q)
    const g = around(new THREE.CylinderGeometry(r, r, long, sides), r, long)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()))
    g.userData.metres = true
    this.put(what, g, colour, p.lerp(q, 0.5).toArray() as V3)
  }
  pipe(what: What, r: number, points: V3[], colour: string, sides = 8) {
    // bent as a plumber bends it: straight, a short curve, straight
    const path = new THREE.CurvePath<THREE.Vector3>()
    const v = points.map((p) => new THREE.Vector3(...p))
    let from = v[0]
    for (let i = 1; i < v.length; i++) {
      if (i === v.length - 1) path.add(new THREE.LineCurve3(from, v[i]))
      else {
        const k = Math.min(0.09, v[i].distanceTo(v[i - 1]) / 2, v[i].distanceTo(v[i + 1]) / 2)
        const [a, b] = [v[i].clone().lerp(v[i - 1], k / v[i].distanceTo(v[i - 1])), v[i].clone().lerp(v[i + 1], k / v[i].distanceTo(v[i + 1]))]
        path.add(new THREE.LineCurve3(from, a))
        path.add(new THREE.QuadraticBezierCurve3(a, v[i], b))
        from = b
      }
    }
    const g = new THREE.TubeGeometry(path, points.length * 10, r, sides)
    g.userData.metres = true
    this.put(what, g, colour)
  }
  /** a round thing that faces the street */
  button(what: What, r: number, d: number, x: number, y: number, z: number, colour: string, sides = 16) {
    this.put(what, new THREE.CylinderGeometry(r, r, d, sides), colour, [x, y, z], [Math.PI / 2, 0, 0])
  }
  done(group: THREE.Group) {
    for (const [what, all] of this.parts) {
      const m = new THREE.Mesh(mergeGeometries(all)!, this.of[what].m)
      m.castShadow = what !== 'glass' && !what.startsWith('in')
      m.receiveShadow = true
      group.add(m)
    }
    this.parts.clear()
  }
}

/** the number as it hangs on every house of the city: a box of light, white on blue, the street under it */
function plate(home: Home) {
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [512, 384]
  const g = c.getContext('2d', FLAT)!
  g.fillStyle = '#F7F7F2'
  g.fillRect(0, 0, 512, 384)
  g.fillStyle = '#1F4C94'
  g.fillRect(16, 16, 480, home.street ? 244 : 352)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const say = (t: string, y: number, size: number, ink: string) => {
    let s = size
    do g.font = `700 ${s}px Heebo, "Arial Hebrew", sans-serif`
    while (g.measureText(t).width > 450 && (s -= 4) > 20)
    g.fillStyle = ink
    g.fillText(t, 256, y)
  }
  say(String(home.n), home.street ? 148 : 206, home.street ? 212 : 280, '#FFFFFF')
  g.direction = 'rtl'
  if (home.street) say(home.street, 324, 88, '#17386F')
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** a shrub in a planter: leaves on their stems, none like the other */
function bush(b: Build, w: number, d: number, high: number, x: number, y: number, z: number, seed: number, hue: string[]) {
  // a leaf of four faces: pointed at both ends, folded along its middle
  const mould = [[-0.5, 0, -0.03], [0, -0.2, 0.05], [0.5, 0, -0.06], [0, 0.2, 0.05], [0, 0, 0]].map((p) => new THREE.Vector3(...p))
  const faces = [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]]
  const inks = hue.map((h) => new THREE.Color(h))
  const n = Math.round(w * 330)
  const [at, out, ink]: number[][] = [[], [], []]
  const [m, q, e, v, side] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3(), new THREE.Vector3()]
  for (let i = 0; i < n; i++) {
    const [u, k, t] = [roll(seed + i) - 0.5, roll(seed + i * 1.7) - 0.5, roll(seed + i * 2.3)]
    const top = high * (0.62 + 0.38 * roll(seed + Math.floor((u + 0.5) * w * 5))) * (1 - 1.1 * k * k)
    const s = 0.075 + roll(seed + i * 3.1) * 0.06
    e.set((roll(i + seed) - 0.75) * 1.7, roll(i * 5 + seed) * 6.28, (roll(i * 7 + seed) - 0.4) * 1.2)
    m.compose(v.set(x + u * w, y + Math.pow(t, 0.7) * top, z + k * d * (0.7 + 0.6 * t)), q.setFromEuler(e), new THREE.Vector3(s, s, s))
    const c = inks[Math.floor(roll(seed + i * 4.1) * inks.length)]
    const dark = 0.5 + 0.62 * Math.pow(t, 0.7)
    // it is lit as the round of the bush is
    side.set(u * 0.7, 0.75, k * 1.6 + 0.35).normalize()
    for (const f of faces) for (const p of f) v.copy(mould[p]).applyMatrix4(m), at.push(v.x, v.y, v.z), out.push(side.x, side.y, side.z), ink.push(c.r * dark, c.g * dark, c.b * dark)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(ink, 3))
  b.ready('matt', g)
}

export function doorway(home: Home) {
  const front: Front = home.front ?? { paint: '#E6E1D6', base: 3.2, left: 1.75, right: 1.75, freeL: 1.75, freeR: 1.75, deep: 0, upstairs: false, way: 2, canopy: 2.74, fit: 1 }
  const of = skins()
  of.matt.m.side = THREE.DoubleSide
  const b = new Build(of)
  const seed = home.n * 3.7 + home.at[0]
  const group = new THREE.Group()
  const { l: L, r: R, h: H, thick: T } = GAP
  const mid = (L + R) / 2
  const ZF = -0.13
  // the frame: what aluminium looked like when the door was last changed
  const alu = ['#4A4F50', '#8C8F8D', '#5B4A3C', '#E4E3DD'][Math.floor(roll(seed) * 4)]
  const steel = '#C9CCCB'

  // ---- the floor: terrazzo out to the edge of the slab over it, and tiles from there to the pavement
  const apron = Math.min(1.35, front.way - 0.1)
  b.box('terrazzo', 3.3, 0.05, apron, 0.05, -0.014, apron / 2, '#F2EEE6', 0.006)
  for (const x of [-1.22, -0.72, -0.22, 0.28, 0.78, 1.28]) b.box('matt', 0.004, 0.003, apron - 0.04, x, 0.0345, apron / 2, '#8F897E')
  b.box('matt', 3.26, 0.003, 0.004, 0.05, 0.0345, apron / 2, '#8F897E')
  if (front.way > apron + 0.7) {
    const from = apron + 0.02
    const rows = Math.floor((front.way - from) / 0.4)
    for (let i = 0; i < rows; i++) for (let j = 0; j < 4; j++) {
      const k = 0.86 + roll(seed + i * 4 + j) * 0.14
      b.box('cement', 0.392, 0.05, 0.392, 0.4 + (j - 1.5) * 0.4, -0.022, from + 0.2 + i * 0.4, `#${new THREE.Color('#CFC6B6').multiplyScalar(k).getHexString()}`)
    }
    for (const x of [-0.45, 1.25]) b.box('cement', 0.08, 0.11, rows * 0.4, x, -0.02, from + rows * 0.2, '#BDB6A8', 0.01)
  }
  // the sill, and the brush mat behind it
  b.box('stone', R - L, 0.045, T + 0.1, mid, 0, -T / 2 + 0.02, '#D9CFBD', 0.004)

  // ---- the frame of the entrance: a fixed pane, a rail over both, the door on the right
  const X0 = 0.02 // where the door meets the fixed part
  const bar = (w: number, h: number, x: number, y: number, z = ZF, d = 0.07) => b.box('satin', w, h, d, x, y, z, alu, 0.006)
  bar(0.055, H, L + 0.0275, 0.04)
  bar(0.055, H, R - 0.0275, 0.04)
  bar(0.06, 2.24, X0 - 0.03, 0.04)
  bar(R - L, 0.055, mid, H - 0.055)
  bar(R - L, 0.06, mid, 2.24)
  bar(X0 - L, 0.12, (L + X0) / 2, 0.04)
  bar(X0 - L, 0.04, (L + X0) / 2, 1.02)
  b.box('glass', X0 - L - 0.1, 0.9, 0.01, (L + X0) / 2 - 0.02, 0.14, ZF, '#C9DBD8')
  b.box('glass', X0 - L - 0.1, 1.2, 0.01, (L + X0) / 2 - 0.02, 1.05, ZF, '#C9DBD8')
  b.box('glass', R - L - 0.1, 0.2, 0.01, mid, 2.3, ZF, '#C9DBD8')
  // a notice behind the glass: nobody reads it
  b.box('matt', 0.21, 0.297, 0.002, L + 0.3, 1.38, ZF - 0.012, '#F6F4EC')
  for (let i = 0; i < 6; i++) b.box('matt', 0.15 - roll(i + 2) * 0.05, 0.008, 0.001, L + 0.3, 1.43 + i * 0.034, ZF - 0.0105 + 0.012, '#8B8A86')

  // ---- the door
  const leaf = new THREE.Group()
  const W = R - X0 - 0.075
  const [top, hinge] = [2.2, R - 0.06]
  leaf.position.set(hinge, 0.05, ZF)
  const d = new Build(of)
  const stile = (w: number, h: number, x: number, y: number) => d.box('satin', w, h, 0.05, x, y, 0, alu, 0.007)
  stile(0.085, top - 0.02, -0.0425, 0)
  stile(0.085, top - 0.02, -W + 0.0425, 0)
  stile(W, 0.09, -W / 2, top - 0.11)
  stile(W, 0.2, -W / 2, 0)
  d.box('metal', W - 0.18, 0.17, 0.003, -W / 2, 0.015, 0.027, '#B9BCBA') // the plate that is kicked
  d.box('glass', W - 0.16, top - 0.3, 0.01, -W / 2, 0.2, 0, '#C9DBD8')
  for (const s of [1, -1]) {
    // a long pull on both sides
    d.rod('metal', 0.0155, [-W + 0.15, 0.72, 0.075 * s], [-W + 0.15, 1.62, 0.075 * s], steel, 14)
    for (const y of [0.84, 1.5]) d.rod('metal', 0.009, [-W + 0.15, y, 0], [-W + 0.15, y, 0.075 * s], steel)
  }
  d.box('metal', 0.034, 0.16, 0.056, -W + 0.042, 0.96, 0, '#9FA3A2', 0.004)
  d.button('metal', 0.013, 0.066, -W + 0.042, 1.07, 0, '#C8A86A')
  for (const y of [0.18, 1.05, 1.92]) d.rod('metal', 0.012, [0.012, y, 0.026], [0.012, y + 0.11, 0.026], '#A4A8A7')
  // the arm that shuts it
  d.box('satin', 0.26, 0.058, 0.05, -0.24, top - 0.095, 0.055, '#A9ACAA', 0.008)
  d.rod('metal', 0.008, [-0.2, top - 0.02, 0.07], [-0.42, top + 0.015, 0.13], '#8E9290')
  d.rod('metal', 0.008, [-0.42, top + 0.015, 0.13], [-0.09, top + 0.035, 0.05], '#8E9290')
  d.done(leaf)
  group.add(leaf)

  // ---- the stairwell
  const deep = front.deep
  if (deep > 1.6) {
    const [x0, x1] = [-1.45, 1.6]
    const back = -deep
    const paint = ['#B9CBB4', '#D3C29F', '#B2C6CC', '#D8BFA2'][Math.floor(roll(seed + 2) * 4)]
    const up = deep > 3.6 ? 3 : 0
    const floor = 0.035 + up * 0.165
    const S = -1.35 // where the steps begin
    const L2 = S - 0.3 * (up - 1)
    const flight = deep > 4.3 && front.upstairs ? Math.min(11, Math.floor((deep - 2.95) / 0.27)) : 0
    const F0 = -2.75
    const high = flight ? Math.min(4.3, 2.62 + 1.5) : 2.62
    const wide = x1 - x0
    // floors
    b.box('inFloor', wide, 0.02, -(up ? S : back) - T + 0.02, (x0 + x1) / 2, 0.018, ((up ? S : back) - T) / 2, '#EFEAE0')
    for (let i = 0; i < up; i++) {
      b.box('inFloor', wide, 0.165 * (i + 1), 0.31, (x0 + x1) / 2, 0.035, S - 0.3 * i - 0.155, i % 2 ? '#E9E3D8' : '#F1ECE2', 0.008)
      b.box('inSatin', wide - 0.1, 0.004, 0.035, (x0 + x1) / 2, 0.035 + 0.165 * (i + 1), S - 0.3 * i - 0.045, '#6F6A60')
    }
    if (up) b.box('inFloor', wide, 0.03, L2 - 0.2 - back, (x0 + x1) / 2, floor - 0.03, (L2 - 0.2 + back) / 2, '#EFEAE0')
    // walls, in oil paint up to the shoulder and white over it
    const wall = (w: number, h: number, x: number, y: number, z: number, turn: number, c: string) => {
      const g = new THREE.PlaneGeometry(w, h)
      b.put('inWall', g, c, [x, y + h / 2, z], [0, turn, 0])
    }
    const long = deep - T
    for (const [x, turn] of [[x0, Math.PI / 2], [x1, -Math.PI / 2]] as const) {
      wall(long, 1.5, x, 0.03, (-T + back) / 2, turn, paint)
      wall(long, high - 1.53, x, 1.53, (-T + back) / 2, turn, '#F1ECE0')
      b.box('inSatin', 0.006, 0.02, long, x, 1.525, (-T + back) / 2, '#6E6558')
    }
    wall(wide, 1.5, (x0 + x1) / 2, 0.03, back, 0, paint)
    wall(wide, high - 1.53, (x0 + x1) / 2, 1.53, back, 0, '#F1ECE0')
    // the inside of the front wall, seen from the side, and the sides of the opening
    for (const [a, e] of [[x0, L], [R, x1]]) wall(e - a, 2.62, (a + e) / 2, 0, -T, Math.PI, '#EDE7DA')
    const lid = (z0: number, z1: number, y: number) => b.put('inWall', new THREE.PlaneGeometry(wide, z0 - z1), '#F4F0E6', [(x0 + x1) / 2, y, (z0 + z1) / 2], [Math.PI / 2, 0, 0])
    if (flight) {
      lid(-T, F0, 2.62)
      lid(F0, back, high)
      wall(wide, high - 2.62, (x0 + x1) / 2, 2.62, F0, Math.PI, '#E9E3D6')
      b.box('inWall', wide, 0.2, 0.02, (x0 + x1) / 2, 2.62, F0 - 0.01, '#E4DDCF')
    } else lid(-T, back, 2.62)
    // the lamp on the ceiling, and its switch with the little orange light
    b.put('inSatin', new THREE.CylinderGeometry(0.17, 0.15, 0.07, 24), '#FFFFFF', [LAMP.x, 2.585, LAMP.z])
    b.box('inSatin', 0.012, 0.085, 0.085, x0 + 0.008, 1.62, -1.02, '#F4F1E8', 0.004)
    // the door of whoever lives on the ground floor, with its mat
    const door = (x: number) => {
      b.box('inSatin', 1.02, 2.13, 0.05, x, floor, back + 0.02, '#EDE8DC', 0.004)
      b.box('inWood', 0.88, 2.05, 0.05, x, floor + 0.005, back + 0.035, '#C79A6C', 0.004)
      for (const [y, h] of [[0.18, 0.72], [1.02, 0.8]]) b.box('inWood', 0.62, h, 0.02, x, floor + y, back + 0.06, '#B98A5C', 0.008)
      b.button('inMetal', 0.016, 0.03, x, floor + 1.5, back + 0.07, '#D8BE84')
      b.rod('inMetal', 0.011, [x - 0.36, floor + 1.02, back + 0.1], [x - 0.24, floor + 1.02, back + 0.1], '#D8BE84')
      b.box('inMetal', 0.05, 0.2, 0.012, x - 0.36, floor + 0.93, back + 0.065, '#D8BE84', 0.004)
      b.box('inSatin', 0.66, 0.015, 0.4, x, floor, back + 0.36, '#6B4B3A', 0.004)
      b.box('inSatin', 0.05, 0.09, 0.02, x + 0.56, floor + 1.15, back + 0.012, '#F4F1E8', 0.004)
    }
    door(flight ? -0.78 : -0.55)
    if (!flight && deep > 2.4) b.box('inSatin', 0.5, 0.75, 0.13, 0.85, 1.1, back + 0.07, '#B8BBB6', 0.008)
    // the brush mat
    b.box('inSatin', 1.0, 0.012, 0.6, 0.62, 0.036, -0.62, '#3B3835', 0.004)
    if (flight) {
      const [fx, w2] = [0.98, x1 - 0.36]
      const run = 0.27
      const riser = 0.168
      for (let i = 0; i < flight; i++) {
        b.box('inWall', w2, riser * i + 0.12 + (i ? 0 : 0.04), run + 0.01, fx, floor, F0 - run * (i + 0.5), '#E3DCCD')
        b.box('inFloor', w2 + 0.03, 0.035, run + 0.035, fx - 0.01, floor + riser * (i + 1) - 0.035, F0 - run * (i + 0.5) + 0.02, '#F1ECE2', 0.005)
      }
      const rail = (i: number): V3 => [0.4, floor + riser * (i + 1) + 0.88, F0 - run * (i + 0.5)]
      for (let i = 0; i < flight * 2 - 1; i++) {
        const p = rail(i / 2)
        b.rod('inMetal', 0.0075, [p[0], p[1] - 0.9 + (i % 2 ? 0.02 : 0), p[2]], p, '#3C4442', 6)
      }
      const [a, e] = [rail(-0.7), rail(flight - 0.6)]
      b.rod('inMetal', 0.017, [a[0], floor, a[2]], a, '#3C4442', 8)
      const [pa, pe] = [new THREE.Vector3(...a), new THREE.Vector3(...e)]
      b.box('inWood', 0.055, 0.045, pa.distanceTo(pe) + 0.1, 0.4, (a[1] + e[1]) / 2 - 0.01, (a[2] + e[2]) / 2, '#A9693F', 0.014, [Math.atan2(e[1] - a[1], a[2] - e[2]), 0, 0])
      // where the flight turns, the light of the window of the stairs
      b.put('matt', new THREE.PlaneGeometry(0.95, 0.9), '#E9F2F4', [fx, high - 0.62, back + 0.012])
      for (const x of [-0.475, 0, 0.475]) b.box('inSatin', 0.04, 0.94, 0.03, fx + x, high - 1.09, back + 0.03, '#EDEAE1')
      for (const y of [0, 0.45, 0.9]) b.box('inSatin', 0.99, 0.04, 0.03, fx, high - 1.09 + y, back + 0.03, '#EDEAE1')
    }
    if (up) {
      // a rail to hold on to, by the three steps
      const [z0, z1] = [S + 0.12, L2 - 0.28]
      const at = (z: number): number => 0.035 + (z > S ? 0 : up * 0.165) + 0.88
      b.rod('inMetal', 0.017, [x0 + 0.09, at(z0), z0], [x0 + 0.09, at(z1), z1], '#B9BDBB')
      for (const z of [z0, z1]) b.rod('inMetal', 0.01, [x0, at(z), z], [x0 + 0.09, at(z), z], '#B9BDBB')
    }
    // a plant that somebody waters
    const [px, pz] = [x0 + 0.3, up ? L2 - 0.62 : back + 0.4]
    b.put('inSatin', new THREE.CylinderGeometry(0.17, 0.12, 0.3, 18), '#B4643F', [px, floor + 0.15, pz])
    b.put('inSatin', new THREE.TorusGeometry(0.168, 0.016, 6, 20), '#C17350', [px, floor + 0.295, pz], [Math.PI / 2, 0, 0])
    for (let i = 0; i < 26; i++) {
      const [a, s, h] = [i * 2.4, 0.16 + roll(seed + i) * 0.12, 0.35 + roll(seed + i * 2) * 0.62]
      const g = new THREE.PlaneGeometry(s, 0.075, 3, 1)
      const p = g.getAttribute('position')
      for (let j = 0; j < p.count; j++) p.setY(j, p.getY(j) * (1 - Math.pow(Math.abs(p.getX(j)) / (s / 2), 2) * 0.85)), p.setZ(j, -p.getX(j) * p.getX(j) * 6 * 0.4)
      g.translate(s / 2 + 0.04, 0, 0).rotateX(-1.2).rotateZ(0.35)
      b.put('inSatin', g, i % 3 ? '#4E7A3E' : '#6B9A4F', [px, floor + 0.3 + h * 0.75, pz], [0, a, 0])
      b.rod('inSatin', 0.004, [px, floor + 0.28, pz], [px + Math.cos(a) * 0.05, floor + 0.3 + h * 0.75, pz - Math.sin(a) * 0.05], '#6E6A42', 4)
    }
  }
  of.inSatin.m.side = THREE.DoubleSide

  // ---- on the wall beside it: the number, the bells, the boxes for the post
  const light = new THREE.Group()
  const nx = -1.38
  const Z = 0.045 // the stone of the way in stands this far out
  b.box('satin', 0.46, 0.355, 0.075, nx, 1.93, Z + 0.0375, '#E9EAE6', 0.008)
  const map = plate(home)
  const lit = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 1, roughness: 0.35 })
  lit.onBeforeCompile = (o) => (o.fragmentShader = o.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 0.3 + 0.75 * night;'))
  lit.customProgramCacheKey = () => 'number of the house'
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.3225), lit)
  sheet.position.set(nx, 1.93 + 0.1775, Z + 0.0765)
  light.add(sheet)
  group.add(light)
  b.pipe('satin', 0.009, [[nx + 0.16, 2.285, Z + 0.02], [nx + 0.16, 2.6, Z + 0.012], [nx + 0.16, front.canopy, Z + 0.012]], '#D9D5CB', 6)
  // the bells: an eye, a grille to speak to, a button to every flat
  const [ix, iy] = [-1.16, 1.16]
  b.box('metal', 0.15, 0.36, 0.022, ix, iy, Z + 0.011, '#C3C6C4', 0.005)
  b.box('satin', 0.17, 0.02, 0.05, ix, iy + 0.36, Z + 0.025, '#8E9290', 0.004)
  b.button('satin', 0.017, 0.012, ix, iy + 0.315, Z + 0.024, '#17191B', 20)
  b.button('metal', 0.021, 0.006, ix, iy + 0.315, Z + 0.022, '#8C908E', 20)
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) b.button('matt', 0.0032, 0.004, ix - 0.024 + i * 0.012, iy + 0.245 + j * 0.011, Z + 0.022, '#26282A', 6)
  for (let i = 0; i < 6; i++) for (const s of [0, 1]) {
    b.button('metal', 0.0085, 0.012, ix - 0.052 + s * 0.104, iy + 0.03 + i * 0.033, Z + 0.024, '#E3E6E3', 12)
    b.box('matt', 0.034, 0.015, 0.002, ix - 0.023 + s * 0.046, iy + 0.0225 + i * 0.033, Z + 0.0225, '#F6F3E8')
  }
  // letterboxes: outside where the wall has room for them, else on the wall of the stairwell
  const post = (x: number, y: number, z: number, cols: number, rows: number, what: 'metal' | 'inMetal', turn = 0) => {
    const [w, h, dd] = [0.31, 0.155, 0.15]
    const m = new Build(of)
    const flap = what === 'metal' ? 'satin' : 'inSatin'
    const W0 = cols * w + 0.03
    const H0 = rows * h + 0.03
    m.box(flap, W0, H0, dd, 0, 0, dd / 2, '#A3A8A6', 0.008)
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const n = roll(seed + i * 11 + j * 3)
      const [cx, cy] = [-W0 / 2 + 0.015 + (i + 0.5) * w, 0.015 + j * h]
      const c = n > 0.9 ? '#A88D5A' : ['#C5C9C7', '#BCC1BF', '#CDD0CE'][Math.floor(n * 3.3)]
      // every one a door of its own, some of them bent
      m.box(what, w - 0.008, h - 0.008, 0.012, cx, cy + 0.004, dd + 0.004 + (n < 0.12 ? 0.006 : 0), c, 0.003, [0, n < 0.12 ? 0.05 : 0, 0])
      m.box(flap, w - 0.09, 0.02, 0.004, cx, cy + h - 0.044, dd + 0.0105, '#1B1D1E')
      m.box(what, w - 0.075, 0.03, 0.006, cx, cy + h - 0.03, dd + 0.016, c, 0.002, [0.35, 0, 0])
      m.button(what, 0.0095, 0.01, cx + w * 0.34, cy + 0.045, dd + 0.013, '#D9C48E', 14)
      m.box(flap, 0.0025, 0.009, 0.002, cx + w * 0.34, cy + 0.0405, dd + 0.0185, '#2A2A28')
      if (n < 0.8) m.box(flap, 0.09, 0.026, 0.002, cx - w * 0.24, cy + 0.034, dd + 0.0115, n > 0.4 ? '#F4F0E2' : '#E7E2D2')
      // what did not go all the way in
      if (n > 0.72 && n < 0.86) m.box(flap === 'satin' ? 'matt' : flap, 0.15, 0.004, 0.12, cx - 0.02, cy + h - 0.042, dd + 0.035, n > 0.79 ? '#D7E3EA' : '#F1E4C8', 0, [0.22, roll(j) * 0.3, 0])
    }
    const g = new THREE.Group()
    m.done(g)
    g.position.set(x, y, z)
    g.rotation.y = turn
    group.add(g)
  }
  const side = front.freeL > 3.1 ? -1 : front.freeR > 3.1 ? 1 : 0
  let [left, right] = [-1.78, 1.78]
  if (side) {
    const x = side < 0 ? left - 0.42 : right + 0.42
    post(x, 0.78, 0, 2, 6, 'metal')
    b.box('satin', 0.74, 0.015, 0.24, x, 1.76, 0.12, '#A3A8A6', 0.004, [0.12, 0, 0])
    if (side < 0) left -= 0.95
    else right += 0.95
  } else if (deep > 2.2) post(1.6, 1.0, -0.95, 2, 5, 'inMetal', -Math.PI / 2)

  // ---- the cupboards of the electricity and the gas
  const cupboard = (x: number, w: number, h: number, colour: string, gas: boolean) => {
    const D = 0.24
    b.box('cement', w + 0.06, 0.14, D + 0.04, x, -0.01, D / 2, '#B4AEA1', 0.008)
    b.box('satin', w, h, D, x, 0.13, D / 2, colour, 0.012)
    b.box('satin', w + 0.05, 0.03, D + 0.05, x, 0.13 + h, D / 2 + 0.01, colour, 0.008)
    const face = `#${new THREE.Color(colour).multiplyScalar(1.05).getHexString()}`
    for (const s of [-1, 1]) {
      b.box('satin', w / 2 - 0.022, h - 0.05, 0.012, x + (s * w) / 4, 0.155, D + 0.005, face, 0.004)
      for (let i = 0; i < (gas ? 9 : 5); i++) for (const y of gas ? [0.24 + i * 0.03, h - 0.24 + i * 0.03] : [h - 0.12 + i * 0.03]) b.box('matt', w / 2 - 0.11, 0.009, 0.004, x + (s * w) / 4, y, D + 0.0105, '#3A3E3C')
      for (const y of [0.25, h - 0.02]) b.box('metal', 0.018, 0.07, 0.016, x + s * (w / 2 - 0.004), y, D + 0.006, '#8D9190')
    }
    b.box('metal', 0.022, 0.1, 0.022, x + 0.035, 0.13 + h * 0.5, D + 0.016, '#6F7472', 0.004)
    if (!gas) {
      // yellow, with a bolt: it is the same on every such door in the world
      const tri = new THREE.Shape([new THREE.Vector2(-0.075, 0), new THREE.Vector2(0.075, 0), new THREE.Vector2(0, 0.13)])
      b.put('matt', new THREE.ShapeGeometry(tri), '#1E1E1C', [x - w / 4, 0.13 + h * 0.56, D + 0.0115])
      const t2 = new THREE.Shape([new THREE.Vector2(-0.058, 0.01), new THREE.Vector2(0.058, 0.01), new THREE.Vector2(0, 0.111)])
      b.put('matt', new THREE.ShapeGeometry(t2), '#F2C32E', [x - w / 4, 0.13 + h * 0.56, D + 0.0125])
      const bolt = new THREE.Shape([[0.012, 0.088], [-0.02, 0.046], [-0.002, 0.048], [-0.01, 0.018], [0.02, 0.058], [0.003, 0.056]].map(([a, c]) => new THREE.Vector2(a, c)))
      b.put('matt', new THREE.ShapeGeometry(bolt), '#1E1E1C', [x - w / 4, 0.13 + h * 0.56, D + 0.0135])
      b.pipe('satin', 0.022, [[x - w / 4, 0.13 + h, 0.05], [x - w / 4, front.base - 0.1, 0.05]], '#C9C6BD')
    } else {
      b.pipe('satin', 0.015, [[x + w / 4, 0.13 + h, 0.06], [x + w / 4, 2.0, 0.05], [x + w / 4 + 0.22, 2.0, 0.05], [x + w / 4 + 0.22, front.base, 0.05]], '#D9B23A')
      b.box('metal', 0.06, 0.03, 0.05, x + w / 4, 1.72, 0.06, '#B58A3C', 0.006)
    }
  }
  if (-left + 0.85 < front.freeL) cupboard((left -= 0.42), 0.72, 1.12, '#C9CCC4', false), (left -= 0.42)
  if (-left + 1.0 < front.freeL) cupboard((left -= 0.5), 0.86, 0.94, '#B9BFB4', true), (left -= 0.5)
  if (front.freeL < 2.6 && right + 0.85 < front.freeR) cupboard((right += 0.42), 0.72, 1.12, '#C9CCC4', false), (right += 0.42)

  // ---- a planter on the other side, as long as the wall lets it be
  const long = Math.min(2.1, front.freeR - right - 0.25)
  if (long > 0.7 && front.way > 1.9) {
    const [x, h, dd] = [right + 0.1 + long / 2, 0.5, 0.46]
    b.box('cement', long, h, 0.07, x, -0.01, dd, '#D6CFC1', 0.012)
    b.box('cement', long, h, 0.05, x, -0.01, 0.03, '#D6CFC1')
    for (const s of [-1, 1]) b.box('cement', 0.07, h, dd, x + s * (long / 2 - 0.035), -0.01, dd / 2 + 0.02, '#D6CFC1', 0.012)
    b.box('cement', long + 0.05, 0.05, 0.12, x, h - 0.02, dd, '#E1DBCE', 0.014)
    b.box('matt', long - 0.1, 0.02, dd - 0.06, x, h - 0.09, dd / 2 + 0.01, '#4A3A2C')
    bush(b, long * 0.62, 0.4, 0.75, x - long * 0.17, h - 0.08, dd / 2 + 0.03, seed, ['#4F7A3A', '#5E8C45', '#3F6B35', '#78A052'])
    bush(b, long * 0.34, 0.42, 0.42, x + long * 0.31, h - 0.08, dd / 2 + 0.06, seed + 9, ['#7E9A54', '#6B8C49', '#C7527E', '#D8618E'])
  }

  // ---- the lamp under the slab, and what it throws on the floor by night
  b.put('satin', new THREE.CylinderGeometry(0.15, 0.15, 0.03, 28), '#D8DAD6', [0.12, front.canopy - 0.135, 0.62])
  b.put('satin', new THREE.SphereGeometry(0.135, 24, 10, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(1, 0.55, 1), C.glow, [0.12, front.canopy - 0.15, 0.62])
  const pool = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: '#FFC98A' })
  pool.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRound;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRound = position.xz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRound;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\nfloat r = length(vRound) / 2.6; gl_FragColor.rgb *= 0.34 * night * pow(max(0.0, 1.0 - r), 1.6);')
  }
  pool.customProgramCacheKey = () => 'porch pool'
  const under = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32).rotateX(-Math.PI / 2), pool)
  under.position.set(0.12, 0.05, 0.75)
  group.add(under)

  b.done(group)
  group.position.set(home.at[0], 0, home.at[1])
  group.scale.y = front.fit
  group.rotation.y = Math.atan2(home.out[0], home.out[1])
  /** 0 shut, 1 open */
  const open = (k: number) => void (leaf.rotation.y = k * 1.5)
  open(0)
  return { group, open }
}
