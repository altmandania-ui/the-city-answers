// From two lines on a photograph to a camera: the edge of the sidewalk at the wall and its edge at the road are parallel, so where
// they meet in the picture is the way the street runs and the height of the horizon. The width between them, in metres, gives the
// scale of everything else, and with it the height that the photograph was taken from.
import * as THREE from 'three'

export type P2 = [number, number]
/** a line on the photograph, from its near end to its far one. 0 to 1, from the upper left corner */
export type Edge = [P2, P2]
export type Lines = { wall: Edge; kerb: Edge }
export type View = {
  camera: THREE.PerspectiveCamera
  /** along the street, away from whoever took the picture; and across it, from the wall to the road */
  along: THREE.Vector3
  across: THREE.Vector3
  /** how far the line of the wall is from the camera, across */
  wallAt: number
  width: number
  /** metres above the ground that the picture was taken from */
  eye: number
}
/** a phone held by an adult, when nothing else is known */
export const EYE = 1.55

/** the length of the lens in pixels, from its length on a 35 mm film. A phone's main lens has about 26 */
export const focalOf = (w: number, h: number, mm: number | null) => ((mm ?? 26) / 43.27) * Math.hypot(w, h)

function meet([a, b]: Edge, [c, d]: Edge, w: number, h: number): P2 | null {
  const [x1, y1, x2, y2, x3, y3, x4, y4] = [a[0] * w, a[1] * h, b[0] * w, b[1] * h, c[0] * w, c[1] * h, d[0] * w, d[1] * h]
  const n = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
  if (Math.abs(n) < 1e-6 * w * h) return null
  const [p, q] = [x1 * y2 - y1 * x2, x3 * y4 - y3 * x4]
  return [(p * (x3 - x4) - (x1 - x2) * q) / n, (p * (y3 - y4) - (y1 - y2) * q) / n]
}

/** null: the two lines do not run away together, so nothing can be learned from them.
 *  `width` null: not known, and then the picture is taken to be shot from an adult's hand */
export function viewOf(lines: Lines, w: number, h: number, mm: number | null, width: number | null): View | null {
  const f = focalOf(w, h, mm)
  const far = meet(lines.wall, lines.kerb, w, h)
  const low = Math.min(...[...lines.wall, ...lines.kerb].map((p) => p[1])) * h
  if (!far || far[1] > low - h * 0.004 || Math.abs(far[0] - w / 2) > f * 4) return null
  const camera = new THREE.PerspectiveCamera((Math.atan(h / 2 / f) * 360) / Math.PI, w / h, 0.05, 200)
  camera.rotation.x = -Math.atan((h / 2 - far[1]) / f)
  camera.updateMatrixWorld()
  const ray = (x: number, y: number) => new THREE.Vector3((x - w / 2) / f, (h / 2 - y) / f, -1).applyQuaternion(camera.quaternion)
  const along = ray(...far).setY(0).normalize()
  const ground = ([x, y]: P2) => ((d) => d.multiplyScalar(-1 / d.y))(ray(x * w, y * h))
  const [a, b] = [ground(lines.wall[0]), ground(lines.kerb[0])]
  const across = new THREE.Vector3(-along.z, 0, along.x)
  if (b.clone().sub(a).dot(across) < 0) across.negate()
  const one = b.clone().sub(a).dot(across) // the width, as seen from a height of 1
  if (!(one > 0.05)) return null
  const eye = width ? width / one : EYE
  camera.position.y = eye
  camera.updateMatrixWorld()
  camera.updateProjectionMatrix()
  return { camera, along, across, wallAt: a.dot(across) * eye, width: one * eye, eye }
}

/** where something stands: metres along the street and away from the wall */
export const pointOf = (v: View, s: number, t: number, to = new THREE.Vector3()) => to.copy(v.along).multiplyScalar(s).addScaledVector(v.across, v.wallAt + t)
/** the ground under a point of the picture (0 to 1), or null above the horizon */
export function groundAt(v: View, [x, y]: P2): { s: number; t: number } | null {
  const d = new THREE.Vector3(x * 2 - 1, 1 - y * 2, 0.5).unproject(v.camera).sub(v.camera.position)
  if (d.y > -1e-4) return null
  const p = d.multiplyScalar(-v.eye / d.y).add(v.camera.position)
  return { s: p.dot(v.along), t: p.dot(v.across) - v.wallAt }
}

/** the length of the lens as on a 35 mm film, written by the camera into a JPEG (Exif, 0xA405) */
export function lensOf(file: ArrayBuffer): number | null {
  try {
    const d = new DataView(file)
    if (d.getUint16(0) !== 0xffd8) return null
    for (let at = 2; at < d.byteLength - 10 && d.getUint8(at) === 0xff; at += 2 + d.getUint16(at + 2)) {
      if (d.getUint16(at) !== 0xffe1 || d.getUint32(at + 4) !== 0x45786966) continue
      const t = at + 10
      const le = d.getUint16(t) === 0x4949
      const [u16, u32] = [(o: number) => d.getUint16(t + o, le), (o: number) => d.getUint32(t + o, le)]
      const tag = (dir: number, id: number) => {
        for (let i = 0, n = u16(dir); i < n; i++) if (u16(dir + 2 + i * 12) === id) return dir + 2 + i * 12 + 8
        return null
      }
      const sub = tag(u32(4), 0x8769)
      const mm = sub === null ? null : tag(u32(sub), 0xa405)
      const v = mm === null ? 0 : u16(mm)
      return v >= 10 && v <= 300 ? v : null
    }
  } catch { /* a file that ends too soon says nothing */ }
  return null
}
