// "על הגדרות לאורך הדרך מפוזרים פרחי מתכת קטנים וסגורים. כשילד שהולך ברגל עובר לידם, פרח אחד נפתח בשבילו": the small metal
// flowers of the catalog where the sheet puts them, on the garden walls of the whole way. One opens as she comes by.
import * as THREE from 'three'
import type { P2 } from '../find/api'
import { far, onLine } from './ground'
import { C } from './kit'
import { bloom } from './stations/street'
import type { Over } from './traffic'

const COLOURS = [C.red, C.yellow, '#E08A4A', '#F2EFE4', '#7FA9C0']
export class Blooms {
  readonly group = new THREE.Group()
  private all: { s: number; at: THREE.Vector3; open: number; v: number; to: number; b: ReturnType<typeof bloom> }[] = []

  constructor(ledges: { at: P2; out: P2; high: number }[], path: P2[], over: Over[], stands: P2[]) {
    const steel = new THREE.MeshStandardMaterial({ color: '#8b9291', metalness: 0.75, roughness: 0.42 })
    const [rod, foot] = [new THREE.CylinderGeometry(0.008, 0.008, 1, 8).translate(0, 0.5, 0), new THREE.CylinderGeometry(0.028, 0.032, 0.012, 20)]
    const near = ledges.map((l) => {
      const s = path.reduce((b, q, j) => (far(q, l.at) < far(path[b], l.at) ? j : b), 0)
      return { ...l, s, d: onLine(l.at, path).d }
    }).filter((l) => l.d < 4.2 && !over.some((o) => l.s > o.a - 2 && l.s < o.b + 2) && stands.every((p) => far(p, l.at) > 5)).sort((a, b) => a.s - b.s)
    let last = -99
    for (const l of near) {
      // here a few close together, there none: scattered, not planted in a row
      const gap = [1, 2, 9, 1, 13, 6][this.all.length % 6]
      if (l.s - last < gap || this.all.length > 27) continue
      last = l.s
      const i = this.all.length
      const y = Math.min(1.12, Math.max(l.high + 0.1, 0.72 + ((i * 7) % 5) * 0.07))
      const g = new THREE.Group()
      const b = bloom(COLOURS[(i * 3) % COLOURS.length])
      b.set(0)
      b.group.position.set(0, y - l.high, 0)
      b.group.scale.setScalar(0.85)
      // out here the flower is what one sees, and its little motor is small behind it
      const [head, ...works] = b.group.children
      head.position.z = 0.056
      for (const o of works) o.scale.multiplyScalar(0.5)
      const stem = new THREE.Mesh(rod, steel)
      stem.scale.y = y - l.high
      g.add(stem, new THREE.Mesh(foot, steel), b.group)
      const at = new THREE.Vector3(l.at[0] + l.out[0] * 0.04, l.high + 0.066, l.at[1] + l.out[1] * 0.04)
      g.position.copy(at)
      // half to the pavement, half to whoever is coming
      const [p, q] = [path[Math.max(0, l.s - 2)], path[Math.min(path.length - 1, l.s + 1)]]
      const n = far(p, q) || 1
      g.rotation.y = Math.atan2(l.out[0] - ((q[0] - p[0]) / n) * 0.9, l.out[1] - ((q[1] - p[1]) / n) * 0.9)
      this.group.add(g)
      this.all.push({ s: l.s, at, open: 0, v: 0, to: 0, b })
    }
  }
  /** true when one has just begun to open for her */
  tick(dt: number, s: number, plan: number, eye: THREE.Vector3) {
    this.group.visible = plan > 0.02
    if (!this.group.visible) return false
    let now = false
    // one at a time: the next one that she comes to, and it stays open behind her
    const next = this.all.find((f) => !f.to && f.s > s - 1 && f.s < s + 2.2)
    if (next && plan > 0.5) (next.to = 1), (now = true)
    this.all.forEach((f, i) => {
      const g = this.group.children[i]
      const d = Math.hypot(f.at.x - eye.x, f.at.z - eye.z)
      g.visible = d < 45
      g.scale.setScalar(Math.max(0.001, plan))
      if (f.to && s < f.s - 14) f.to = 0
      if (f.open === f.to && !f.v) return
      // a spring lets go: quick, a little too far, and at rest
      f.v += ((f.to - f.open) * 60 - f.v * 8.5) * Math.min(dt, 0.033)
      f.open += f.v * Math.min(dt, 0.033)
      if (Math.abs(f.to - f.open) < 0.002 && Math.abs(f.v) < 0.01) (f.open = f.to), (f.v = 0)
      f.b.set(Math.max(0, Math.min(1.12, f.open)))
    })
    return now
  }
}
