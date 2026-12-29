// The street in pieces. Whatever stands still is cut into squares of the map; round the walk they are shown whole, and further away
// the light form of the neighbourhood stands in their place. A piece comes to the machine only when the walk comes near it.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const SIDE = 72
type Piece = { o: THREE.Object3D; at: THREE.Vector3; r: number; /** the corner square it belongs to */ x: number; z: number; what: 'full' | 'light' | 'always'; on: boolean; /** many small things: their shadows are seen only from near by */ small: boolean; casts: boolean; /** how far away one of them is still more than a few dots high */ to: number }

const keyOf = (x: number, z: number) => `${Math.floor(x / SIDE)},${Math.floor(z / SIDE)}`

/** a shape cut by where its triangles are. The points stay shared, only the lists of them are new */
function cut(o: THREE.Mesh | THREE.LineSegments, /** round here, in metres; what is flat and lies further off is cut in larger squares */ round?: { at: [number, number]; r: number }): Map<string, THREE.Object3D> {
  const g = o.geometry
  const step = (o as THREE.LineSegments).isLineSegments ? 2 : 3
  const p = g.getAttribute('position')
  const index = g.index?.array
  const total = index?.length ?? p.count
  const lists = new Map<string, number[]>()
  for (let i = 0; i + step <= total; i += step) {
    const [a, b] = [index ? index[i] : i, index ? index[i + 1] : i + 1]
    const [x, z] = [(p.getX(a) + p.getX(b)) / 2, (p.getZ(a) + p.getZ(b)) / 2]
    const key = round && Math.hypot(x - round.at[0], z - round.at[1]) > round.r ? `far ${Math.floor(x / SIDE / 6)},${Math.floor(z / SIDE / 6)}` : keyOf(x, z)
    let l = lists.get(key)
    if (!l) lists.set(key, (l = []))
    for (let k = 0; k < step; k++) l.push(index ? index[i + k] : i + k)
  }
  const out = new Map<string, THREE.Object3D>()
  for (const [key, l] of lists) {
    const part = new THREE.BufferGeometry()
    for (const [name, a] of Object.entries(g.attributes)) part.setAttribute(name, a)
    part.setIndex(new THREE.BufferAttribute(p.count > 65535 ? new Uint32Array(l) : new Uint16Array(l), 1))
    const box = new THREE.Box3()
    const v = new THREE.Vector3()
    for (const i of l) box.expandByPoint(v.fromBufferAttribute(p, i))
    part.boundingSphere = box.getBoundingSphere(new THREE.Sphere())
    const made = step === 2 ? new THREE.LineSegments(part, o.material) : new THREE.Mesh(part, o.material)
    out.set(key, same(made, o))
  }
  return out
}
/** many of one thing, dealt out by where each one stands */
function deal(o: THREE.InstancedMesh): Map<string, THREE.Object3D> {
  const lists = new Map<string, number[]>()
  const e = o.instanceMatrix.array
  for (let i = 0; i < o.count; i++) {
    const key = keyOf(e[i * 16 + 12], e[i * 16 + 14])
    const l = lists.get(key)
    if (l) l.push(i)
    else lists.set(key, [i])
  }
  const g = o.geometry
  if (!g.boundingSphere) g.computeBoundingSphere()
  const out = new Map<string, THREE.Object3D>()
  const [m, s] = [new THREE.Matrix4(), new THREE.Sphere()]
  const some = (a: THREE.BufferAttribute, l: number[]) => {
    const n = a.itemSize
    const d = new (a.array.constructor as Float32ArrayConstructor)(l.length * n)
    l.forEach((i, j) => d.set(a.array.subarray(i * n, i * n + n) as Float32Array, j * n))
    return new THREE.InstancedBufferAttribute(d, n, a.normalized)
  }
  for (const [key, l] of lists) {
    const part = new THREE.BufferGeometry()
    for (const [name, a] of Object.entries(g.attributes)) part.setAttribute(name, (a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute ? some(a as THREE.BufferAttribute, l) : a)
    if (g.index) part.setIndex(g.index)
    const made = new THREE.InstancedMesh(part, o.material, l.length)
    made.instanceMatrix = some(o.instanceMatrix, l) as THREE.InstancedBufferAttribute
    if (o.instanceColor) made.instanceColor = some(o.instanceColor, l) as THREE.InstancedBufferAttribute
    const box = new THREE.Box3()
    for (let i = 0; i < l.length; i++) box.union(s.copy(g.boundingSphere!).applyMatrix4(m.fromArray(made.instanceMatrix.array, i * 16)).getBoundingBox(new THREE.Box3()))
    part.boundingSphere = box.getBoundingSphere(new THREE.Sphere())
    out.set(key, same(made, o))
  }
  return out
}
function same<T extends THREE.Object3D>(o: T, from: THREE.Object3D): T {
  Object.assign(o, { castShadow: from.castShadow, receiveShadow: from.receiveShadow, renderOrder: from.renderOrder, name: from.name, matrixAutoUpdate: false, frustumCulled: false, customDepthMaterial: from.customDepthMaterial })
  return o
}

/** while it is not shown, nobody asks where its parts are */
export function idle<T extends THREE.Object3D>(o: T): T {
  const go = o.updateMatrixWorld
  o.updateMatrixWorld = function (force) {
    if (this.visible) go.call(this, force)
  }
  return o
}

/** the same stuff laid sheet by sheet (a yard for every house) becomes one sheet, before it is cut into squares */
function join(group: THREE.Object3D, keep: Set<THREE.Object3D>) {
  const alike = new Map<string, THREE.Mesh[]>()
  for (const o of group.children as THREE.Mesh[]) {
    if (!o.isMesh || (o as unknown as THREE.InstancedMesh).isInstancedMesh || (o as unknown as THREE.SkinnedMesh).isSkinnedMesh || keep.has(o) || o.userData.whole || o.children.length || !o.visible || Array.isArray(o.material) || o.geometry.drawRange.count !== Infinity) continue
    o.updateMatrix()
    if (!o.matrix.equals(new THREE.Matrix4())) continue
    const like = Object.entries(o.geometry.attributes).map(([n, a]) => `${n}${a.itemSize}${a.array.constructor.name}${a.normalized}`).sort().join()
    const key = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder, o.name, o.customDepthMaterial?.uuid, !!o.geometry.index, like].join('|')
    alike.get(key)?.push(o) ?? alike.set(key, [o])
  }
  for (const list of alike.values()) {
    if (list.length < 3) continue
    const g = mergeGeometries(list.map((o) => o.geometry))
    if (!g) continue
    group.add(same(new THREE.Mesh(g, list[0].material), list[0]))
    for (const o of list) group.remove(o), o.geometry.dispose()
  }
}

/** one of many is left out where it would be no higher than some four dots of the screen */
function farthest(o: THREE.InstancedMesh) {
  if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
  const e = o.instanceMatrix.array
  let big = 0
  for (let i = 0; i < o.count; i++) big = Math.max(big, Math.hypot(e[i * 16], e[i * 16 + 1], e[i * 16 + 2]), Math.hypot(e[i * 16 + 4], e[i * 16 + 5], e[i * 16 + 6]), Math.hypot(e[i * 16 + 8], e[i * 16 + 9], e[i * 16 + 10]))
  return Math.max(28, o.geometry.boundingSphere!.radius * 2 * big * 170)
}
/** several shapes of one material become one, with only the points that they use */
function fuse(list: THREE.Mesh[]) {
  const names = Object.keys(list[0].geometry.attributes)
  const used = list.map((o) => {
    const { index } = o.geometry
    const n = o.geometry.getAttribute('position').count
    const now = new Int32Array(n).fill(-1)
    const old: number[] = []
    const total = index ? index.count : n
    const l = new Uint32Array(total)
    for (let i = 0; i < total; i++) {
      const v = index ? index.array[i] : i
      if (now[v] < 0) (now[v] = old.length), old.push(v)
      l[i] = now[v]
    }
    return { l, old }
  })
  const points = used.reduce((a, u) => a + u.old.length, 0)
  const g = new THREE.BufferGeometry()
  for (const name of names) {
    const first = list[0].geometry.getAttribute(name) as THREE.BufferAttribute
    const n = first.itemSize
    const to = new (first.array.constructor as Float32ArrayConstructor)(points * n)
    let at = 0
    list.forEach((o, i) => {
      const from = (o.geometry.getAttribute(name) as THREE.BufferAttribute).array
      for (const v of used[i].old) for (let k = 0; k < n; k++) to[at++] = from[v * n + k]
    })
    g.setAttribute(name, new THREE.BufferAttribute(to, n, first.normalized))
  }
  const index = new (points > 65535 ? Uint32Array : Uint16Array)(used.reduce((a, u) => a + u.l.length, 0))
  let [at, base] = [0, 0]
  for (const u of used) {
    for (const v of u.l) index[at++] = v + base
    base += u.old.length
  }
  g.setIndex(new THREE.BufferAttribute(index, 1))
  return g
}

export class Cells {
  private pieces: Piece[] = []
  /** all pieces hang here */
  readonly still = new THREE.Group()
  private frustum = new THREE.Frustum()
  private m = new THREE.Matrix4()
  private ball = new THREE.Sphere()
  /** how far round the walk everything is shown whole, in metres */
  reach = 110
  private near = new Set<string>()
  /** the middle of the walk and how far it goes from there */
  heart: { at: [number, number]; r: number } | null = null
  private fresh: string[] = []
  /** the squares whose things the machine already knows; null when it knows them all */
  known: Set<string> | null = null
  /** nothing is passed over: the city is folded, or seen from above */
  private free = false;

  /** takes what hangs in a group, a little at a time. What moves, or is held by somebody else, is left as it is */
  *take(group: THREE.Object3D, light: boolean, keep: Set<THREE.Object3D> = new Set()) {
    const size = new THREE.Vector3()
    join(group, keep)
    yield
    for (const o of [...group.children]) {
      if (keep.has(o) || o.userData.whole || o.children.length || !o.visible) continue
      const mesh = o as THREE.Mesh
      const lines = (o as THREE.LineSegments).isLineSegments
      if ((!mesh.isMesh && !lines) || (mesh as THREE.SkinnedMesh).isSkinnedMesh || !mesh.geometry.getAttribute('position')) continue
      o.updateMatrix()
      if (!o.matrix.equals(new THREE.Matrix4())) continue
      const many = (o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh) : null
      if (Array.isArray(mesh.material) || mesh.geometry.drawRange.count !== Infinity) continue
      const box = new THREE.Box3()
      let parts: Map<string, THREE.Object3D>
      const to = many && many.count > 1 ? farthest(many) : Infinity
      if (many && many.count > 1) parts = deal(many)
      else if (many) {
        // a single one that was set down as one of many: it stands where its triangles are
        many.computeBoundingBox()
        box.copy(many.boundingBox!)
        box.getSize(size)
        const e = many.instanceMatrix.array
        if (Math.max(size.x, size.z) > SIDE && new THREE.Matrix4().fromArray(e).equals(new THREE.Matrix4())) {
          parts = new Map()
          for (const [key, piece] of cut(new THREE.Mesh(mesh.geometry, mesh.material))) {
            const p = (piece as THREE.Mesh).geometry
            const again = new THREE.InstancedMesh(p, mesh.material as THREE.Material, 1)
            again.instanceMatrix = many.instanceMatrix
            if (many.instanceColor) again.instanceColor = many.instanceColor
            parts.set(key, same(again, o))
          }
        } else parts = new Map([['one', o]])
      } else {
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
        const flat = mesh.geometry.boundingBox!
        parts = cut(mesh, this.heart && flat.max.y - flat.min.y < 0.7 ? this.heart : undefined)
      }
      for (const [, part] of parts) {
        const g = (part as THREE.Mesh).geometry
        let ball = part === o ? box.getBoundingSphere(new THREE.Sphere()) : g.boundingSphere!
        if (!ball) (g.computeBoundingSphere(), (ball = g.boundingSphere!))
        // the ground is one sheet under everything: it is never missing
        const tall = part === o ? size.y : this.high(part)
        this.pieces.push({ o: part, at: ball.center.clone(), r: ball.radius, x: Math.floor(ball.center.x / SIDE), z: Math.floor(ball.center.z / SIDE), what: tall < 0.7 && ball.radius > 6 ? 'always' : light ? 'light' : 'full', on: true, small: !!many && !o.name.startsWith('tree'), casts: part.castShadow, to })
        if (part !== o) group.add(part)
        // each light and each eye passes over what it cannot see; the wind and a step of the road are in the two metres
        const round = new THREE.Sphere(ball.center.clone(), ball.radius + 2)
        if ((part as THREE.InstancedMesh).isInstancedMesh) (part as THREE.InstancedMesh).boundingSphere = round
        else if (part !== o || !many) g.boundingSphere = round
        part.frustumCulled = true
      }
      if (!parts.has('one')) group.remove(o)
      yield
    }
  }
  /** whatever is of one material and stands in one square is drawn in one go */
  *pack() {
    const alike = new Map<string, Piece[]>()
    for (const p of this.pieces) {
      const o = p.o as THREE.Mesh
      if (!o.isMesh || (o as THREE.InstancedMesh).isInstancedMesh || !o.parent || o.children.length || p.r > SIDE * 1.2 || Array.isArray(o.material) || Object.keys(o.geometry.morphAttributes).length) continue
      const all = Object.entries(o.geometry.attributes)
      if (all.some(([, a]) => (a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute)) continue
      // the ground is always there, so it can lie in larger sheets
      const wide = p.what === 'always' ? 3 : 1
      const key = [Math.floor(p.x / wide), Math.floor(p.z / wide), p.what, o.material.uuid, p.casts, o.receiveShadow, o.renderOrder, o.name, o.customDepthMaterial?.uuid, all.map(([n, a]) => `${n}${a.itemSize}${a.array.constructor.name}${a.normalized}`).sort()].join('|')
      const l = alike.get(key)
      if (l) l.push(p)
      else alike.set(key, [p])
    }
    const gone = new Set<Piece>()
    for (const l of alike.values()) {
      if (l.length < 2) continue
      const from = l.map((p) => p.o as THREE.Mesh)
      const made = same(new THREE.Mesh(fuse(from), from[0].material), from[0])
      const ball = l.reduce((b, p) => b.union(new THREE.Sphere(p.at, p.r)), new THREE.Sphere(l[0].at.clone(), l[0].r))
      made.geometry.boundingSphere = new THREE.Sphere(ball.center.clone(), ball.radius + 2)
      made.frustumCulled = true
      from[0].parent!.add(made)
      for (const p of l) p.o.removeFromParent(), gone.add(p)
      this.pieces.push({ ...l[0], o: made, at: ball.center.clone(), r: ball.radius })
      yield
    }
    this.pieces = this.pieces.filter((p) => !gone.has(p))
    // they stand where they stand: nobody has to reckon again, in each picture, where that is
    for (const p of this.pieces) p.o.updateMatrix(), p.o.matrixWorld.copy(p.o.matrix), this.still.add(p.o)
    this.still.updateMatrixWorld = () => {}
  }
  private high(o: THREE.Object3D) {
    const g = (o as THREE.Mesh).geometry
    const many = o as THREE.InstancedMesh
    if (many.isInstancedMesh && many.count > 1) return 9
    const p = g.getAttribute('position')
    let [a, b] = [Infinity, -Infinity]
    const n = g.index?.count ?? p.count
    for (let i = 0; i < n; i++) {
      const y = p.getY(g.index ? g.index.getX(i) : i)
      if (y < a) a = y
      if (y > b) b = y
    }
    return b - a
  }
  /** true when something came or went, and the shadows have to be drawn again */
  tick(at: [number, number], camera: THREE.Camera, all: boolean) {
    const want = new Set<string>()
    const n = Math.min(40, Math.ceil(this.reach / SIDE) + 1)
    if (Number.isFinite(this.reach)) {
      const [cx, cz] = [Math.floor(at[0] / SIDE), Math.floor(at[1] / SIDE)]
      for (let x = cx - n; x <= cx + n; x++) for (let z = cz - n; z <= cz + n; z++) {
        const [dx, dz] = [Math.max(x * SIDE - at[0], 0, at[0] - (x + 1) * SIDE), Math.max(z * SIDE - at[1], 0, at[1] - (z + 1) * SIDE)]
        // what is here already goes a little later than it came
        if (Math.hypot(dx, dz) < this.reach * (this.near.has(`${x},${z}`) ? 1.18 : 1)) want.add(`${x},${z}`)
      }
    } else for (const p of this.pieces) want.add(`${p.x},${p.z}`)
    let changed = false
    for (const k of this.near) if (!want.has(k)) this.near.delete(k), (changed = true)
    this.fresh = [...want].filter((k) => !this.near.has(k) && (!this.known || this.known.has(k)))
    // one new square at a time, so that no picture has to wait; the first time, all of them
    for (const k of this.near.size ? this.fresh.slice(0, 1) : this.fresh) this.near.add(k), (changed = true)
    this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.m)
    for (const p of this.pieces) {
      const here = p.what === 'always' || this.near.has(`${p.x},${p.z}`) === (p.what === 'full')
      p.on = here
      p.o.visible = here && (all || camera.position.distanceTo(p.at) - p.r < p.to) && (all || this.frustum.intersectsSphere(this.ball.set(p.at, p.r + 2)))
    }
    return changed
  }
  /** the squares no further from here than this */
  round(at: [number, number], reach: number) {
    const out = new Set<string>()
    for (const p of this.pieces) {
      const [dx, dz] = [Math.max(p.x * SIDE - at[0], 0, at[0] - (p.x + 1) * SIDE), Math.max(p.z * SIDE - at[1], 0, at[1] - (p.z + 1) * SIDE)]
      if (p.what === 'full' && Math.hypot(dx, dz) < reach) out.add(`${p.x},${p.z}`)
    }
    return out
  }
  /** what stands in a square, whole */
  inside(key: string) {
    return this.pieces.filter((p) => p.what === 'full' && `${p.x},${p.z}` === key).map((p) => p.o)
  }
  /** all pieces, and those that are shown wherever one is: the ground, and the light form of the city */
  get all() {
    return new Set(this.pieces.map((p) => p.o))
  }
  get ground() {
    return this.pieces.filter((p) => p.what !== 'full').map((p) => p.o)
  }
  /** the light that throws the shadows sees also what is behind the eyes */
  whole(at?: [number, number]) {
    const free = !at
    if (free !== this.free) for (const p of this.pieces) p.o.frustumCulled = !(this.free = free)
    for (const p of this.pieces) (p.o.visible = p.on && (!at || Math.hypot(p.at.x - at[0], p.at.z - at[1]) - p.r < p.to)), (p.o.castShadow = p.casts && (!p.small || !at || Math.hypot(p.at.x - at[0], p.at.z - at[1]) < p.r + 45))
  }
  get count() {
    return { pieces: this.pieces.length, shown: this.pieces.filter((p) => p.o.visible).length, near: this.near.size }
  }
}
