// What the whole street shares: how the model rises from the paper, how one thing is set down many times, how signs are lettered.
import * as THREE from 'three'
import type { P2 } from '../find/api'
import { onLine } from './ground'
import { C } from './kit'

/** the same small disorder every time: no two visits differ */
export const roll = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
/** the model rises from the paper outwards from the school; `rise` runs from 0 to 1 */
export const rise = { value: 0 }
/** the time, for leaves in the wind */
export const breeze = { value: 0 }
export function rising<M extends THREE.Material>(m: M, sways = false): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.rise = rise
    s.uniforms.breeze = breeze
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float rise, breeze;\nattribute float away;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat up = clamp(rise * 2.6 - away * 1.6, 0.0, 1.0);\nup = up >= 1.0 ? 1.0 : 1.0 - pow(1.0 - up, 3.0) * cos(up * 7.0);\ntransformed.y *= max(up, 0.004);
#ifdef USE_INSTANCING
${sways ? 'transformed.xz += 0.035 * sin(breeze * 1.3 + instanceMatrix[3][0] * 0.21 + transformed.y * 1.7) * (0.6 + transformed.y);' : ''}
#endif`)
  }
  m.customProgramCacheKey = () => `rising${sways}`
  return m
}
export const lines = (points: number[], away: number[] | number, colour: string = C.ink) => {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  g.setAttribute('away', new THREE.Float32BufferAttribute(typeof away === 'number' ? new Float32Array(points.length / 3).fill(away) : away, 1))
  const o = new THREE.LineSegments(g, rising(new THREE.LineBasicMaterial({ color: colour })))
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
  many(g: THREE.BufferGeometry, m: THREE.Material, list: THREE.Matrix4[], { colours, shadow = true, sways = false }: { colours?: THREE.Color[]; shadow?: boolean; sways?: boolean } = {}) {
    if (!list.length) return
    const own = g.clone()
    const o = new THREE.InstancedMesh(own, rising(m, sways), list.length)
    list.forEach((x, i) => (o.setMatrixAt(i, x), colours && o.setColorAt(i, colours[i])))
    own.setAttribute('away', new THREE.InstancedBufferAttribute(new Float32Array(list.length).fill(0.55), 1))
    o.castShadow = shadow
    o.receiveShadow = true
    o.customDepthMaterial = this.depth
    o.frustumCulled = false
    this.group.add(o)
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

/** many short texts on one sheet, and each one's corner of it */
export function lettering(texts: string[], { size = 46, ink = '#4A4541', back = '#FDFBF6', wide = 384, high = 72, weight = 500 } = {}) {
  const cols = Math.max(1, Math.floor(2048 / wide))
  const rows = Math.ceil(texts.length / cols)
  const c = document.createElement('canvas')
  c.width = cols * wide
  c.height = Math.max(1, rows) * high
  const g = c.getContext('2d')!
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
