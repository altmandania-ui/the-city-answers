// What the whole street shares: how the model rises from the paper, how one thing is set down many times, how signs are lettered.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { P2 } from '../find/api'
import { onLine } from './ground'
import { C } from './kit'
import { FLAT } from './flat'

/** the same small disorder every time: no two visits differ */
export const roll = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
/** the model rises from the paper outwards from the school; `rise` runs from 0 to 1 */
export const rise = { value: 0 }
/** the time, for leaves in the wind */
export const breeze = { value: 0 }
/** leaves and grass move in the wind. Whatever does not move stays as it is: each hand laid on a material is one more program for the machine */
export function rising<M extends THREE.Material>(m: M, sways = false): M {
  // whoever taught it something before begins again
  delete (m as Partial<THREE.Material>).onBeforeCompile
  delete (m as Partial<THREE.Material>).customProgramCacheKey
  if (!sways) return m
  m.onBeforeCompile = (s) => {
    s.uniforms.breeze = breeze
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float breeze;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
transformed.xz += 0.035 * sin(breeze * 1.3 + instanceMatrix[3][0] * 0.21 + transformed.y * 1.7) * (0.6 + transformed.y);
#endif`)
  }
  m.customProgramCacheKey = () => 'sways'
  return m
}
export const lines = (points: number[], away: number[] | number, colour: string = C.ink) => {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  g.setAttribute('away', new THREE.Float32BufferAttribute(typeof away === 'number' ? new Float32Array(points.length / 3).fill(away) : away, 1))
  const o = new THREE.LineSegments(g, rising(new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: 0.3 })))
  o.frustumCulled = false
  return o
}

const UP = new THREE.Vector3(0, 1, 0)
export const placed = (x: number, y: number, z: number, turn = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, turn), new THREE.Vector3(sx, sy, sz))
export const depthOf = () => rising(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }))

export class Setter {
  group: THREE.Group
  private path: P2[]
  private depth = depthOf()
  constructor(group: THREE.Group, path: P2[]) {
    this.group = group
    this.path = path
  }
  /** one shape, many places */
  many(g: THREE.BufferGeometry, m: THREE.Material, list: THREE.Matrix4[], { colours, shadow = true, sways = false, depth = this.depth }: { colours?: THREE.Color[]; shadow?: boolean; sways?: boolean; depth?: THREE.Material } = {}) {
    if (!list.length) return
    const own = g.clone()
    const o = new THREE.InstancedMesh(own, rising(m, sways), list.length)
    list.forEach((x, i) => (o.setMatrixAt(i, x), colours && o.setColorAt(i, colours[i])))
    own.setAttribute('away', new THREE.InstancedBufferAttribute(new Float32Array(list.length).fill(0.55), 1))
    o.castShadow = shadow
    o.receiveShadow = true
    o.customDepthMaterial = depth as THREE.MeshDepthMaterial
    o.frustumCulled = false
    this.group.add(o)
  }
  /** leaves on their cards, seen through between them; their shadow has holes too */
  leaves(g: THREE.BufferGeometry, list: THREE.Matrix4[], colours: THREE.Color[], sways = false) {
    const map = foliage()
    const depth = rising(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide, map, alphaTest: 0.5 }))
    this.many(g, new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true }), list, { colours, sways, depth })
  }
  hedge(list: THREE.Matrix4[], colours: THREE.Color[]) {
    const g = new RoundedBoxGeometry(1, 1, 1, 2, 0.14).translate(0, 0.5, 0)
    this.many(g, new THREE.MeshLambertMaterial({ map: thicket() }), list, { colours })
  }
  /** a baked model, with its ink where the walk comes near enough to see it */
  model(b: { body: THREE.BufferGeometry; ink: number[] }, list: THREE.Matrix4[], o: { shadow?: boolean; reach?: number } = {}) {
    this.many(b.body, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), list, o)
    const out: number[] = []
    const v = new THREE.Vector3()
    for (const m of list) {
      if (onLine([m.elements[12], m.elements[14]], this.path).d > (o.reach ?? 45)) continue
      for (let i = 0; i < b.ink.length; i += 3) v.set(b.ink[i], b.ink[i + 1], b.ink[i + 2]).applyMatrix4(m), out.push(v.x, v.y, v.z)
    }
    if (out.length) this.group.add(lines(out, 0.55))
  }
}

const leaf = (g: CanvasRenderingContext2D, x: number, y: number, long: number, turn: number, light: number) => {
  g.save()
  g.translate(x, y)
  g.rotate(turn)
  const v = Math.round(255 * light)
  g.fillStyle = `rgb(${v},${v},${Math.round(v * 0.94)})`
  g.beginPath()
  g.moveTo(-long / 2, 0)
  g.quadraticCurveTo(0, -long * 0.34, long / 2, 0)
  g.quadraticCurveTo(0, long * 0.34, -long / 2, 0)
  g.fill()
  g.strokeStyle = `rgba(255,255,240,0.35)`
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(-long / 2, 0)
  g.lineTo(long / 2, 0)
  g.stroke()
  g.restore()
}
/** a handful of leaves on a clear sheet, in light and shade; the colour is the tree's own */
function foliage() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d', FLAT)!
  for (let i = 0; i < 150; i++) {
    const [a, r] = [roll(i) * 6.283, Math.sqrt(roll(i + 0.5)) * 106]
    leaf(g, 128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 26 + roll(i + 0.2) * 16, roll(i + 0.8) * 6.3, 0.66 + (i / 150) * 0.22 + roll(i + 0.1) * 0.12)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
/** the same leaves with nothing between them, for hedges */
function thicket() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d', FLAT)!
  g.fillStyle = '#9a9a8c'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 900; i++) leaf(g, roll(i) * 256, roll(i + 0.5) * 256, 13 + roll(i + 0.2) * 9, roll(i + 0.8) * 6.3, 0.66 + (i / 900) * 0.2 + roll(i + 0.1) * 0.14)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}
/** a crown one metre in radius: cards of leaves around a round, lit as one round mass and darker underneath and inside */
export function crownOf(cards: number, size: number) {
  const v = new THREE.Vector3()
  const parts = Array.from({ length: cards }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / cards
    const a = i * 2.39996
    const r = 0.5 + roll(i + 0.33) * 0.42
    const n = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y))
    const g = new THREE.PlaneGeometry(size, size)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v.copy(n).add(new THREE.Vector3(roll(i) - 0.5, roll(i + 0.4) - 0.5, roll(i + 0.7) - 0.5).multiplyScalar(1.1)).normalize())).translate(n.x * r, n.y * r, n.z * r)
    const at = g.getAttribute('position')
    const normal = g.getAttribute('normal')
    const colour = new Float32Array(at.count * 3)
    for (let j = 0; j < at.count; j++) {
      v.fromBufferAttribute(at, j)
      const k = Math.min(1, Math.max(0, 0.8 + v.y * 0.2 + (v.length() - 0.7) * 0.25))
      colour.set([k, k, k], j * 3)
      v.normalize()
      normal.setXYZ(j, v.x, v.y + 0.25, v.z)
    }
    g.setAttribute('color', new THREE.BufferAttribute(colour, 3))
    return g
  })
  return mergeGeometries(parts)
}

/** many short texts on one sheet, and each one's corner of it */
export function lettering(texts: string[], { size = 46, ink = '#4A4541', back = '#FDFBF6', wide = 384, high = 72, weight = 500 } = {}) {
  const cols = Math.max(1, Math.floor(2048 / wide))
  const rows = Math.ceil(texts.length / cols)
  const c = document.createElement('canvas')
  c.width = cols * wide
  c.height = Math.max(1, rows) * high
  const g = c.getContext('2d', FLAT)!
  g.fillStyle = back
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = ink
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.direction = 'rtl'
  texts.forEach((t, i) => {
    let s = size
    do g.font = `${weight} ${s}px Heebo, "Arial Hebrew", sans-serif`
    while (g.measureText(t).width > wide - 24 && (s -= 2) > 14)
    g.fillText(t, ((i % cols) + 0.5) * wide, (Math.floor(i / cols) + 0.54) * high)
  })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const box = (i: number) => {
    const [x, y] = [i % cols, Math.floor(i / cols)]
    return [x / cols, 1 - (y + 1) / rows, (x + 1) / cols, 1 - y / rows]
  }
  return { texture: t, box }
}
/** flat signs, each with its own words, as one piece */
export function signs(sheet: ReturnType<typeof lettering>, list: { i: number; at: THREE.Matrix4 }[], w: number, h: number) {
  const [p, uv, idx]: number[][] = [[], [], []]
  const v = new THREE.Vector3()
  list.forEach(({ i, at }, n) => {
    const [u0, v0, u1, v1] = sheet.box(i)
    for (const [x, y, s, t] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) v.set((x * w) / 2, (y * h) / 2, 0).applyMatrix4(at), p.push(v.x, v.y, v.z), uv.push(s, t)
    idx.push(n * 4, n * 4 + 1, n * 4 + 2, n * 4, n * 4 + 2, n * 4 + 3)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('away', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3).fill(0.55), 1))
  g.setIndex(idx)
  g.computeVertexNormals()
  const m = new THREE.Mesh(g, rising(new THREE.MeshLambertMaterial({ map: sheet.texture, side: THREE.FrontSide })))
  m.frustumCulled = false
  return m
}

/** the little man of the light, standing or walking, white on nothing: the light gives him his colour */
export function man(walking: boolean) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d', FLAT)!
  g.strokeStyle = g.fillStyle = '#fff'
  g.lineCap = g.lineJoin = 'round'
  g.beginPath()
  g.arc(64, 22, 12, 0, 7)
  g.fill()
  const line = (w: number, ...p: number[]) => {
    g.lineWidth = w
    g.beginPath()
    for (let i = 0; i < p.length; i += 2) i ? g.lineTo(p[i], p[i + 1]) : g.moveTo(p[i], p[i + 1])
    g.stroke()
  }
  line(22, 64, 48, 64, 74)
  if (walking) line(12, 62, 76, 46, 98, 32, 114), line(12, 66, 76, 82, 94, 88, 116), line(9, 60, 46, 40, 58, 34, 74), line(9, 68, 46, 86, 60, 98, 56)
  else line(12, 58, 76, 57, 116), line(12, 71, 76, 72, 116), line(9, 52, 46, 46, 78), line(9, 76, 46, 82, 78)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
