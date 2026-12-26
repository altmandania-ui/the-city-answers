// A schoolbag, sewn for the one who carries it. The bag lies on the very back of the body, and its straps are laid over the
// shoulders and the chest of that body and bend with them, like the rest of what the child wears.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type Wearer = { near: THREE.BufferGeometry; tall: number }
type V = THREE.Vector3
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** a box that has been filled: full in the middle of every side, soft at every edge */
const filled = (x: number, y: number, z: number, n = 5.5) => {
  const k = 1 / Math.pow(Math.abs(x) ** n + Math.abs(y) ** n + Math.abs(z) ** n, 1 / n)
  return v(x * k, y * k, z * k)
}
type Size = { w: number; h: number; d: number; at: V; taper?: number; n?: number; crease?: number }
/** a point of the box (each side from -1 to 1) on the filled bag */
const onBag = (s: Size, x: number, y: number, z: number) => {
  const p = filled(x, y, z, s.n)
  const up = (p.y + 1) / 2
  const t = s.taper ?? 0
  // narrower at the top, heavier at the bottom, flat where it lies on the back
  const [wide, deep] = [1 - t * up * up, z > 0 ? 0.35 : 1 + t * 0.9 * (1 - up) - t * 0.9 * up]
  const c = s.crease ?? 0
  const fold = c * (Math.sin(p.x * 7 + p.y * 9) * Math.sin(p.y * 13 - p.x * 4) + 0.7 * Math.sin(p.y * 21 + p.x * 11) * (1 - up) * Math.abs(p.x))
  return v((p.x * wide * s.w) / 2, (p.y * s.h) / 2, (p.z * deep * s.d) / 2).add(p.clone().multiplyScalar(fold)).add(s.at)
}
const paint = (g: THREE.BufferGeometry, colour: THREE.Color) => {
  const o = g.index ? g.toNonIndexed() : g
  const n = o.getAttribute('position').count
  const c = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) colour.toArray(c, i * 3)
  o.setAttribute('color', new THREE.BufferAttribute(c, 3))
  return o
}
const stuffed = (s: Size, colour: THREE.Color, seg: [number, number, number]) => {
  const g = new THREE.BoxGeometry(2, 2, 2, ...seg)
  const [p, uv, n] = [g.getAttribute('position'), g.getAttribute('uv'), g.getAttribute('normal')]
  const [size, side] = [[s.w, s.h, s.d], new THREE.Vector3()]
  for (let i = 0; i < p.count; i++) {
    side.fromBufferAttribute(n, i)
    const [a, b] = Math.abs(side.x) > 0.5 ? [2, 1] : Math.abs(side.y) > 0.5 ? [0, 2] : [0, 1]
    uv.setXY(i, uv.getX(i) * size[a] * 22, uv.getY(i) * size[b] * 22)
    const q = onBag(s, p.getX(i), p.getY(i), p.getZ(i))
    p.setXYZ(i, q.x, q.y, q.z)
  }
  g.computeVertexNormals()
  // the six sides of the box meet without a seam in the light: their shared points share one normal
  const same = new Map<string, V>()
  const keyOf = (i: number) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`
  for (let i = 0; i < p.count; i++) same.set(keyOf(i), (same.get(keyOf(i)) ?? v(0, 0, 0)).add(side.fromBufferAttribute(n, i)))
  for (let i = 0; i < p.count; i++) side.copy(same.get(keyOf(i))!).normalize(), n.setXYZ(i, side.x, side.y, side.z)
  return paint(g, colour)
}
const cord = (points: V[], r: number, colour: THREE.Color, closed = false, long = 48, round = 6) => paint(scaleUv(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), long, r, round, closed)), colour)
const scaleUv = (g: THREE.BufferGeometry, u = 10, w = 1) => {
  const uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * w)
  return g
}
/** once around the box at depth `z`: from corner to corner */
const around = (s: Size, z: number, from = 0, to = 1, n = 40) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const t = (from + ((to - from) * i) / n) * 4
    const [side, k] = [Math.floor(t) % 4, (t % 1) * 2 - 1]
    const [x, y] = side === 0 ? [-1, k] : side === 1 ? [k, 1] : side === 2 ? [1, -k] : [-k, -1]
    return onBag(s, x, y, z)
  })
/** a band with a width and a thickness along a line of points, its face to `out` */
const band = (line: V[], out: V[], wide: (t: number) => number, thick: (t: number) => number, colour: THREE.Color) => {
  const [p, uv, idx]: number[][] = [[], [], []]
  const n = line.length
  let far = 0
  // six points to a section: the edges of a strap are thinner than its middle
  const cut = [[-1, 0.15], [-0.8, 1], [0.8, 1], [1, 0.15], [0.8, -0.25], [-0.8, -0.25]]
  for (let i = 0; i < n; i++) {
    const along = line[Math.min(n - 1, i + 1)].clone().sub(line[Math.max(0, i - 1)]).normalize()
    const across = along.clone().cross(out[i]).normalize()
    if (i) far += line[i].distanceTo(line[i - 1])
    const t = i / (n - 1)
    for (const [a, b] of cut) {
      const q = line[i].clone().addScaledVector(across, (a * wide(t)) / 2).addScaledVector(out[i], b * thick(t))
      p.push(q.x, q.y, q.z)
      uv.push(a * wide(t) * 11, far * 22)
    }
    if (i) for (let k = 0; k < 6; k++) {
      const [a, b] = [(i - 1) * 6 + k, (i - 1) * 6 + ((k + 1) % 6)]
      idx.push(a, b, a + 6, b, b + 6, a + 6)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  const flat = g.toNonIndexed()
  flat.computeVertexNormals()
  return { g: paint(flat, colour), order: idx.map((i) => Math.floor(i / 6)) }
}

/** `trunk` is the bone between the shoulders; `limbs` are the bones of the arms, which carry no strap */
export function schoolbag(of: Wearer, colour: string, trunk: number, limbs: Set<number>): THREE.BufferGeometry {
  const k = of.tall / 1.43
  const [pos, skin, weight, index] = [of.near.getAttribute('position'), of.near.getAttribute('skinIndex'), of.near.getAttribute('skinWeight'), of.near.getIndex()!]
  const arm = (i: number) => [0, 1, 2, 3].reduce((s, j) => s + (limbs.has(skin.getComponent(i, j)) ? weight.getComponent(i, j) : 0), 0) > 0.45
  const [low, high] = [0.55 * of.tall, 0.87 * of.tall]
  // the skin of the trunk alone
  const tris: [V, V, V][] = []
  const torso: number[] = []
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > low && pos.getY(i) < high && !arm(i)) torso.push(i)
  const mine = new Set(torso)
  for (let i = 0; i < index.count; i += 3) {
    const t = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    if (t.every((j) => mine.has(j))) tris.push(t.map((j) => new THREE.Vector3().fromBufferAttribute(pos, j)) as [V, V, V])
  }
  const ray = new THREE.Ray()
  const hit = v(0, 0, 0)
  /** the outermost skin that a line from inside the body meets */
  const skinAt = (from: V, to: V) => {
    ray.set(from, to.clone().normalize())
    let best = -1
    for (const [a, b, c] of tris) if (ray.intersectTriangle(a, b, c, false, hit)) best = Math.max(best, hit.distanceTo(from))
    return best
  }
  const midZ = torso.reduce((s, i) => s + pos.getZ(i), 0) / torso.length
  const backAt = (y: number) => midZ - Math.max(0.02, skinAt(v(0.05 * k, y, midZ), v(0, 0, -1)))
  // where the shoulder is highest, half way between neck and arm
  const sx = 0.078 * k
  const shoulder = (() => {
    const d = skinAt(v(sx, 0.74 * of.tall, midZ), v(0, 1, 0))
    return 0.74 * of.tall + (d > 0 ? d : 0.08 * of.tall)
  })()

  const hue = new THREE.Color(colour)
  const shade = (n: number) => hue.clone().multiplyScalar(n)
  const [dark, black, steel, pale] = [shade(0.42), new THREE.Color('#2c2b2e'), new THREE.Color('#b9bcbd'), new THREE.Color('#dfe3e2')]
  const [w, h, d] = [0.262 * k, 0.365 * k, 0.15 * k]
  const top = shoulder - 0.012 * k
  const y = top - h / 2
  const back = Math.min(...[0.15, 0.4, 0.65].map((t) => backAt(top - h * t)))
  // (the bag faces -z: its flat side, +z, is the one on the back)
  const main: Size = { w, h, d, at: v(0, y, back - d * 0.13), taper: 0.13, crease: 0.0028 * k }
  const pocket: Size = { w: w * 0.8, h: h * 0.43, d: d * 0.5, at: v(0, y - h * 0.215, back - d * 0.66), taper: 0.05, n: 5, crease: 0.002 * k }
  const parts: THREE.BufferGeometry[] = [
    stuffed(main, hue, [14, 18, 8]),
    stuffed(pocket, shade(0.9), [12, 10, 5]),
    // the padded side
    stuffed({ w: w * 0.86, h: h * 0.88, d: 0.03 * k, at: v(0, y - h * 0.01, back + 0.004 * k), n: 4 }, black, [6, 8, 2]),
    // piping along the edges, and the two zips with their runners
    cord(around(main, -0.72), 0.0036 * k, dark, true, 72),
    cord(around(main, 0.5), 0.0036 * k, dark, true, 72),
    cord(around(pocket, -0.55), 0.003 * k, dark, true, 56),
    cord(around(main, -0.16, 0.1, 0.65), 0.0062 * k, black, false, 60),
    cord(around(main, -0.16, 0.1, 0.65).map((p) => p.clone().add(v(0, 0.0036 * k, 0))), 0.0022 * k, steel, false, 60, 5),
    cord([-0.86, -0.5, 0, 0.5, 0.86].map((x) => onBag(pocket, x, 0.52 + 0.1 * (1 - x * x), -1).add(v(0, 0, -0.001))), 0.005 * k, black, false, 30),
    // a strip that shines in headlights
    cord([-0.9, -0.45, 0, 0.45, 0.9].map((x) => onBag(pocket, x, -0.32, -1)), 0.0058 * k, pale, false, 30, 4),
    // the loop to lift it by
    cord([v(-0.03, 0, 0), v(-0.026, 0.026, 0.002), v(0, 0.036, 0.004), v(0.026, 0.026, 0.002), v(0.03, 0, 0)].map((p) => p.multiplyScalar(k).add(v(0, top - 0.004 * k, back - d * 0.1))), 0.0062 * k, dark, false, 20),
  ]
  const puller = (at: V, turn: number) => parts.push(paint(new THREE.BoxGeometry(0.007, 0.018, 0.004).scale(k, k, k).translate(at.x, at.y - 0.01 * k, at.z), steel), cord([v(0, -0.016, 0), v(turn * 0.004, -0.034, -0.002), v(0, -0.05, 0), v(-turn * 0.004, -0.034, -0.002)].map((p) => p.multiplyScalar(k).add(at)), 0.0021 * k, hue.clone().lerp(new THREE.Color('#ffffff'), 0.4), true, 16, 5))
  puller(around(main, -0.16, 0.3, 0.31, 1)[0].add(v(-0.004 * k, 0, -0.004 * k)), 1)
  puller(onBag(pocket, 0.42, 0.6, -1).add(v(0, 0, -0.006 * k)), -1)
  // a pocket of net on each side, and in one of them a bottle
  for (const s of [-1, 1]) {
    parts.push(stuffed({ w: 0.036 * k, h: h * 0.36, d: d * 0.62, at: v(s * w * 0.475, y - h * 0.28, back - d * 0.18), n: 4 }, black, [3, 6, 5]))
    parts.push(cord(around({ w: 0.04 * k, h: h * 0.36, d: d * 0.66, at: v(s * w * 0.475, y - h * 0.28, back - d * 0.18), n: 4 }, 0).filter((_, i) => i > 9 && i < 21).map((p) => v(p.x, y - h * 0.105, p.z)), 0.0035 * k, dark, false, 12, 5))
  }
  const [bx, bz] = [w * 0.51, back - d * 0.2]
  const water = new THREE.Color(colour === '#3E6F8E' ? '#d8894f' : '#5f93ad')
  parts.push(
    paint(new THREE.LatheGeometry([[0, 0], [0.026, 0.002], [0.029, 0.01], [0.029, 0.145], [0.02, 0.165], [0, 0.166]].map(([r, q]) => new THREE.Vector2(r * k, q * k)), 18).translate(bx, y - h * 0.43, bz), water),
    paint(new THREE.CylinderGeometry(0.017 * k, 0.018 * k, 0.026 * k, 16).translate(bx, y - h * 0.43 + 0.176 * k, bz), black),
  )

  // ---- the straps
  const straps: { g: THREE.BufferGeometry; order: number[]; line: V[] }[] = []
  for (const s of [-1, 1]) {
    const line: V[] = []
    const out: V[] = []
    const lay = (from: V, to: V, off: number) => {
      const far = skinAt(from, to)
      if (far < 0) return
      const n = to.clone().normalize()
      line.push(from.clone().addScaledVector(n, far + off * k))
      out.push(n)
    }
    // over the shoulder: from the bag's upper edge, up, and down the chest
    const heart = v(s * sx, shoulder - 0.1 * k, midZ)
    line.push(v(s * sx * 0.92, top - 0.03 * k, back + 0.006 * k))
    out.push(v(0, 0.35, -1).normalize())
    for (let a = 128; a >= -12; a -= 10) lay(heart.clone().add(v(s * 0.004 * Math.max(0, 90 - a) * 0.12, 0, 0)), v(0, Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)), 0.004)
    const pads = line.length
    // under the arm and round the ribs, to the bag's lower corner
    const [y0, y1] = [line[line.length - 1].y, y - h * 0.36]
    for (let i = 1; i <= 9; i++) {
      const t = i / 9
      const a = (Math.atan2(sx, line[pads - 1].z - midZ) * (1 - t) + 2.35 * t) * s
      lay(v(0, y0 + (y1 - y0) * Math.pow(t, 0.8), midZ), v(Math.sin(a), 0, Math.cos(a)), 0.003)
    }
    line.push(v(s * w * 0.42, y1 - 0.012 * k, back - 0.004 * k))
    out.push(v(s, 0, -0.4).normalize())
    // the cloth takes the short way: small hollows of the body are spanned
    for (let r = 0; r < 3; r++) for (let i = 1; i < line.length - 1; i++) {
      const mid = line[i - 1].clone().add(line[i + 1]).multiplyScalar(0.5)
      if (mid.clone().sub(line[i]).dot(out[i]) > -0.004 * k) line[i].lerp(mid, 0.45)
      out[i].add(out[i - 1]).add(out[i + 1]).normalize()
    }
    const [curve, face] = [new THREE.CatmullRomCurve3(line), new THREE.CatmullRomCurve3(out)]
    const n = 44
    const pts = Array.from({ length: n + 1 }, (_, i) => curve.getPoint(i / n))
    const faces = Array.from({ length: n + 1 }, (_, i) => face.getPoint(i / n).normalize())
    const end = pads / line.length
    // a padded pad down to the chest; from there a narrow webbing
    const wide = (t: number) => (t < end - 0.06 ? 0.046 - 0.008 * Math.abs(t / end - 0.45) : 0.046 + (0.02 - 0.046) * Math.min(1, (t - end + 0.06) / 0.08)) * k
    const thick = (t: number) => (t < end - 0.04 ? 0.0085 : 0.003) * k
    straps.push({ ...band(pts, faces, wide, thick, shade(0.8)), line: pts })
    straps.push({ ...band(pts.slice(1, Math.floor(n * end) - 2), faces.slice(1, Math.floor(n * end) - 2).map((f) => f), () => 0.012 * k, () => 0.0102 * k, dark), line: pts.slice(1, Math.floor(n * end) - 2) })
    const m = Math.floor(n * end)
    const buckle = paint(new THREE.BoxGeometry(0.031, 0.022, 0.012).scale(k, k, k).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v(0, 0, 1), faces[m])).translate(...pts[m].clone().addScaledVector(faces[m], 0.004 * k).toArray()), black)
    straps.push({ g: buckle, order: Array(buckle.getAttribute('position').count).fill(0), line: [pts[m]] })
  }

  // ---- all of it as one garment on the same bones
  const hang = (g: THREE.BufferGeometry, bones: (i: number) => [number[], number[]]) => {
    const n = g.getAttribute('position').count
    const [si, sw] = [new Uint8Array(n * 4), new Float32Array(n * 4)]
    for (let i = 0; i < n; i++) {
      const [a, b] = bones(i)
      si.set(a, i * 4)
      sw.set(b, i * 4)
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4))
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4))
    return g
  }
  const still: [number[], number[]] = [[trunk, 0, 0, 0], [1, 0, 0, 0]]
  const near = v(0, 0, 0)
  const bonesAt = (p: V, t: number): [number[], number[]] => {
    let [best, far] = [torso[0], Infinity]
    for (const i of torso) {
      const q = near.fromBufferAttribute(pos, i).distanceToSquared(p)
      if (q < far) (far = q), (best = i)
    }
    // at both ends it is sewn to the bag, and goes with it
    const sewn = Math.max(0, 1 - Math.min(t, 1 - t) / 0.16)
    const sum = new Map<number, number>([[trunk, sewn]])
    for (let j = 0; j < 4; j++) sum.set(skin.getComponent(best, j), (sum.get(skin.getComponent(best, j)) ?? 0) + weight.getComponent(best, j) * (1 - sewn))
    const all = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4)
    const total = all.reduce((q, a) => q + a[1], 0) || 1
    while (all.length < 4) all.push([0, 0])
    return [all.map((a) => a[0]), all.map((a) => a[1] / total)]
  }
  const whole = [
    ...parts.map((g) => hang(g, () => still)),
    ...straps.map(({ g, order, line }) => {
      const first = straps.find((o) => o.line.length > 40)!.line.length
      const at = line.map((p, i) => bonesAt(p, line.length > 1 ? i / (Math.max(first, line.length) - 1) : 0.5))
      return hang(g, (i) => at[order[i]])
    }),
  ]
  const g = mergeGeometries(whole.map((o) => {
    const c = o.index ? o.toNonIndexed() : o
    for (const name of Object.keys(c.attributes)) if (!['position', 'normal', 'uv', 'color', 'skinIndex', 'skinWeight'].includes(name)) c.deleteAttribute(name)
    return c
  }))
  whole.forEach((o) => o.dispose())
  return g
}
