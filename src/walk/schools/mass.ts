// What the schools are built from: walls with holes in them, bars, blades and panes, each part in metres and in its own colour,
// all of one building in a handful of meshes.
import * as THREE from 'three'
import type { P2 } from '../../find/api'
import { matter, tileOf } from '../matter'
import { depthOf, rising } from '../stagehand'

export type V3 = [number, number, number]
type Stuff = 'plaster' | 'metal' | 'glass' | 'wood'
type Tint = string | THREE.Color
export type Hole = { x0: number; x1: number; y0: number; y1: number; deep?: number; /** open above: no lintel */ sky?: boolean; reveal?: Tint; fill?: (h: Hole) => void }
const known = new Map<string, THREE.Color>()
const hue = (c: Tint) => {
  if (typeof c !== 'string') return c
  let o = known.get(c)
  if (!o) known.set(c, (o = new THREE.Color(c)))
  return o
}

/** the skins are shared by all the houses of one school */
export function skins() {
  const [wall, wood] = [matter('plaster', '#ffffff'), matter('wood', '#ffffff')]
  const plaster = rising(new THREE.MeshStandardMaterial({ vertexColors: true, map: wall.map, normalMap: wall.normalMap, roughness: 0.94, envMapIntensity: 0.5 }))
  plaster.normalScale.setScalar(0.28)
  const [before, key] = [plaster.onBeforeCompile, plaster.customProgramCacheKey()]
  // what a few winters leave on a white wall: grey runs under every edge, and the splash of the rain at its foot
  plaster.onBeforeCompile = (s, three) => {
    before.call(plaster, s, three)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
float bit(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float soft2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(bit(i), bit(i + vec2(1.0, 0.0)), f.x), mix(bit(i + vec2(0.0, 1.0)), bit(i + 1.0), f.x), f.y); }`)
      // fresh paint hides most of the plaster under it
      .replace('#include <map_fragment>', 'diffuseColor.rgb *= mix(vec3(0.93), texture2D(map, vMapUv).rgb, 0.4);')
      .replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 w = vMapUv * ${tileOf('plaster').toFixed(2)};
  float run = smoothstep(0.56, 0.9, soft2(vec2(w.x * 1.9, w.y * 0.16)) * 0.8 + soft2(vec2(w.x * 7.0, w.y * 0.4)) * 0.25);
  diffuseColor.rgb *= 1.0 - 0.05 * run - 0.045 * soft2(w * 0.5);
  diffuseColor.rgb *= mix(vec3(0.9, 0.87, 0.82), vec3(1.0), smoothstep(-0.05, 0.55, w.y + soft2(w * 2.3) * 0.25)); }`)
  }
  plaster.customProgramCacheKey = () => `school plaster ${key}`
  const metal = rising(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.12, envMapIntensity: 0.8 }))
  const glass = rising(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.09, metalness: 0.35, envMap: wall.envMap, envMapIntensity: 1.9 }))
  const [b2, k2] = [glass.onBeforeCompile, glass.customProgramCacheKey()]
  // in the evening somebody is still in one room or another
  glass.onBeforeCompile = (s, three) => {
    b2.call(glass, s, three)
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{ float who = fract(sin(dot(vColor.rgb, vec3(1297.0, 7823.0, 4517.0))) * 43758.5453); totalEmissiveRadiance += vec3(1.0, 0.72, 0.4) * step(who, 0.3) * night * 0.75; }`)
  }
  glass.customProgramCacheKey = () => `school glass ${k2}`
  const oak = rising(new THREE.MeshStandardMaterial({ vertexColors: true, map: wood.map, normalMap: wood.normalMap, roughness: 0.75 }))
  return { plaster, metal, glass, wood: oak, depth: depthOf() }
}
export type Skins = ReturnType<typeof skins>

/** `away` says when it rises from the paper */
export class Mass {
  private of: Record<Stuff, { p: number[]; n: number[]; uv: number[]; c: number[] }> = { plaster: { p: [], n: [], uv: [], c: [] }, metal: { p: [], n: [], uv: [], c: [] }, glass: { p: [], n: [], uv: [], c: [] }, wood: { p: [], n: [], uv: [], c: [] } }
  /** where the next part stands */
  at = new THREE.Matrix4()
  private a = new THREE.Vector3()
  private b = new THREE.Vector3()
  private c = new THREE.Vector3()
  private d = new THREE.Vector3()
  private n = new THREE.Vector3()
  private e = new THREE.Vector3()

  /** x to the right along a wall as seen from outside, z out of it */
  wall(left: P2, right: P2, y = 0) {
    const n = Math.hypot(right[0] - left[0], right[1] - left[1]) || 1
    const [ex, ez] = [(right[0] - left[0]) / n, (right[1] - left[1]) / n]
    this.at.makeBasis(new THREE.Vector3(ex, 0, ez), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-ez, 0, ex)).setPosition(left[0], y, left[1])
    return n
  }
  /** corners against the clock as one looks at it */
  quad(s: Stuff, a: V3, b: V3, c: V3, d: V3, colour: Tint, shade = 1) {
    const [A, B, C1, D] = [this.a.set(...a).applyMatrix4(this.at), this.b.set(...b).applyMatrix4(this.at), this.c.set(...c).applyMatrix4(this.at), this.d.set(...d).applyMatrix4(this.at)]
    const n = this.n.subVectors(C1, A).cross(this.e.subVectors(D, B)).normalize()
    const o = this.of[s]
    const k = hue(colour)
    const up = Math.abs(n.y) > 0.7
    const tile = s === 'wood' ? tileOf('wood') : tileOf('plaster')
    const uv = (v: THREE.Vector3): [number, number] => (up ? [v.x / tile, v.z / tile] : [(v.x * n.z - v.z * n.x) / tile, v.y / tile])
    for (const v of [A, B, C1, A, C1, D]) o.p.push(v.x, v.y, v.z), o.n.push(n.x, n.y, n.z), o.uv.push(...uv(v)), o.c.push(k.r * shade, k.g * shade, k.b * shade)
  }
  /** `but` names the sides nobody sees: l r t b f k */
  box(s: Stuff, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, colour: Tint, but = '') {
    const q = (k: string, ...v: [V3, V3, V3, V3]) => but.includes(k) || this.quad(s, ...v, colour)
    q('f', [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1])
    q('k', [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0])
    q('l', [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0])
    q('r', [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1])
    q('t', [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0])
    q('b', [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1])
  }
  /** a round bar between two points */
  rod(s: Stuff, a: V3, b: V3, r: number, colour: Tint, sides = 6, r1 = r) {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const w = q.clone().sub(p).normalize()
    const u = new THREE.Vector3(Math.abs(w.y) > 0.9 ? 1 : 0, Math.abs(w.y) > 0.9 ? 0 : 1, 0).cross(w).normalize()
    const v = w.clone().cross(u)
    const on = (o: THREE.Vector3, t: number, k: number): V3 => [o.x + (u.x * Math.cos(t) + v.x * Math.sin(t)) * k, o.y + (u.y * Math.cos(t) + v.y * Math.sin(t)) * k, o.z + (u.z * Math.cos(t) + v.z * Math.sin(t)) * k]
    for (let i = 0; i < sides; i++) {
      const [t0, t1] = [(i / sides) * 6.2832, ((i + 1) / sides) * 6.2832]
      this.quad(s, on(p, t0, r), on(p, t1, r), on(q, t1, r1), on(q, t0, r1), colour)
    }
  }
  /** a wall with holes: the plaster between them, and the thickness of the wall inside each */
  pierced(x0: number, x1: number, y0: number, y1: number, colour: Tint, holes: Hole[], z = 0) {
    const xs = [...new Set([x0, x1, ...holes.flatMap((h) => [h.x0, h.x1])])].filter((v) => v >= x0 && v <= x1).sort((a, b) => a - b)
    const ys = [...new Set([y0, y1, ...holes.flatMap((h) => [h.y0, h.y1])])].filter((v) => v >= y0 && v <= y1).sort((a, b) => a - b)
    for (let j = 1; j < ys.length; j++) {
      const y = (ys[j] + ys[j - 1]) / 2
      let from: number | null = null
      for (let i = 1; i <= xs.length; i++) {
        const x = i < xs.length ? (xs[i] + xs[i - 1]) / 2 : NaN
        const solid = i < xs.length && !holes.some((h) => x > h.x0 && x < h.x1 && y > h.y0 && y < h.y1)
        if (solid && from === null) from = xs[i - 1]
        if (!solid && from !== null) this.quad('plaster', [from, ys[j - 1], z], [xs[i - 1], ys[j - 1], z], [xs[i - 1], ys[j], z], [from, ys[j], z], colour), (from = null)
      }
    }
    for (const h of holes) {
      const d = z - (h.deep ?? 0.25)
      const c = h.reveal ?? colour
      this.quad('plaster', [h.x0, h.y0, z], [h.x0, h.y0, d], [h.x0, h.y1, d], [h.x0, h.y1, z], c, 0.94)
      this.quad('plaster', [h.x1, h.y0, d], [h.x1, h.y0, z], [h.x1, h.y1, z], [h.x1, h.y1, d], c, 0.94)
      this.quad('plaster', [h.x0, h.y0, z], [h.x1, h.y0, z], [h.x1, h.y0, d], [h.x0, h.y0, d], c)
      if (!h.sky) this.quad('plaster', [h.x0, h.y1, d], [h.x1, h.y1, d], [h.x1, h.y1, z], [h.x0, h.y1, z], c, 0.82)
      h.fill?.(h)
    }
  }
  /** a pane in a dark frame, in `n` parts, the lowest strip fixed. `seed` tells one room from another */
  window(x0: number, x1: number, y0: number, y1: number, z: number, n: number, seed: number, frame: Tint = '#23272A', sill = true) {
    const k = 0.72 + (Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1) * 0.5
    this.quad('glass', [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], new THREE.Color('#39444A').multiplyScalar(k))
    // behind the glass of a classroom the blinds hang at whatever height somebody left them
    for (let i = 0; i < n; i++) {
      const down = Math.abs(Math.sin(seed * 7.13 + i * 3.7) * 9731.7) % 1
      if (down < 0.38 || y1 - y0 < 0.8) continue
      const [a, b] = [x0 + ((x1 - x0) * i) / n, x0 + ((x1 - x0) * (i + 1)) / n]
      const foot = y1 - (y1 - y0) * (down - 0.3)
      this.quad('plaster', [a, foot, z + 0.012], [b, foot, z + 0.012], [b, y1, z + 0.012], [a, y1, z + 0.012], new THREE.Color('#8F9189').multiplyScalar(0.85 + down * 0.25))
    }
    const t = 0.055
    const bar = (a: number, b: number, c: number, d: number) => this.box('metal', a, b, c, d, z, z + 0.05, frame, 'k')
    bar(x0, x1, y0, y0 + t)
    bar(x0, x1, y1 - t, y1)
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0 - t) * i) / n
      bar(x, x + t, y0, y1)
    }
    if (sill && y1 - y0 > 1.3) bar(x0, x1, y0 + 0.42, y0 + 0.42 + t)
  }
  /** a level piece: one colour, any outline */
  level(ring: P2[], y: number, colour: Tint, s: Stuff = 'plaster') {
    const was = this.at.clone()
    this.at.identity()
    const pts = ring.map((p) => new THREE.Vector2(p[0], p[1]))
    for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) {
      const [a, b, c] = t.map((i): V3 => [pts[i].x, y, pts[i].y])
      const turn = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])
      const [p, q, r] = turn < 0 ? [a, b, c] : [a, c, b]
      this.quad(s, p, q, r, r, colour)
    }
    this.at.copy(was)
  }
  get count() {
    return Object.values(this.of).reduce((n, o) => n + o.p.length / 9, 0)
  }
  /** set down in the group. What is `far` from the walk throws no fine shadow */
  done(group: THREE.Group, skin: Skins, away = 0.05) {
    for (const s of ['plaster', 'metal', 'glass', 'wood'] as const) {
      const o = this.of[s]
      if (!o.p.length) continue
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(o.p, 3))
      g.setAttribute('normal', new THREE.Float32BufferAttribute(o.n, 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2))
      g.setAttribute('color', new THREE.Float32BufferAttribute(o.c, 3))
      g.setAttribute('away', new THREE.Float32BufferAttribute(new Float32Array(o.p.length / 3).fill(away), 1))
      const m = new THREE.Mesh(g, skin[s])
      m.castShadow = s !== 'glass'
      m.receiveShadow = true
      m.customDepthMaterial = skin.depth
      m.frustumCulled = false
      m.name = `school ${s}`
      group.add(m)
    }
  }
}
