// The other half of the light at the waiting square: what the drivers see. A post at the right of every direction that is
// really driven here, three lamps under their hoods, and the line to stop at.
import * as THREE from 'three'
import type { P2 } from '../find/api'
import { C, Kit } from './kit'
import type { Crossing } from './traffic'

export type Cars = 'go' | 'amber' | 'stop'
/** metres before the crossing: where the line lies, and where the post stands */
export const LINE = 3.1

export function carLight(c: Crossing, driven: (1 | -1)[], lanes: 1 | 2, free: (p: P2) => boolean): { group: THREE.Group; show: (now: Cars) => void } {
  const group = new THREE.Group()
  const lamps: THREE.MeshStandardMaterial[][] = [[], [], []]
  const [on, dark] = [['#FF4A3C', '#FFB52E', '#3FE07E'], ['#4a1f1b', '#4a3a1a', '#17402a']]
  for (const way of driven) {
    const d: P2 = [c.dir[0] * way, c.dir[1] * way]
    const right: P2 = [-d[1], d[0]]
    const at = (back: number, out: number): P2 => [c.at[0] - d[0] * back + right[0] * out, c.at[1] - d[1] * back + right[1] * out]
    const k = new Kit()
    // the line on the road, in white paint, over the lane that is his
    const wide = lanes === 2 ? c.half - 0.25 : c.half * 2 - 0.5
    const mid = at(LINE, lanes === 2 ? c.half / 2 : 0)
    const line = new THREE.Mesh(new THREE.PlaneGeometry(wide, 0.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#EDEBE3', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -4 }))
    line.position.set(mid[0], 0.035, mid[1])
    line.rotation.y = Math.atan2(-d[0], -d[1])
    line.receiveShadow = true
    group.add(line)
    // the post
    const foot = [0.6, 0.9, 1.3].flatMap((o) => [LINE - 0.2, LINE + 0.7, LINE + 1.6].map((b) => at(b, c.half + o))).find(free) ?? at(LINE, c.half + 0.6)
    k.box(0.34, 0.03, 0.34, C.steel, 0, 0, 0, { of: 'steel', round: 0.008 })
    for (const x of [-0.12, 0.12]) for (const z of [-0.12, 0.12]) k.tube(0.014, 0.03, C.dark, x, 0.03, z, { of: 'steel' })
    k.tube(0.055, 3.55, '#8d9392', 0, 0.03, 0, { of: 'steel' })
    k.box(0.52, 1.12, 0.025, C.dark, 0, 2.42, 0.075, { of: 'enamel', round: 0.012 })
    k.box(0.3, 0.94, 0.17, '#23211f', 0, 2.51, 0.17, { of: 'enamel', round: 0.03 })
    for (const y of [2.6, 3.36]) k.box(0.07, 0.05, 0.12, C.steel, 0, y, 0.03, { of: 'steel' })
    for (let i = 0; i < 3; i++) {
      const y = 3.29 - i * 0.3
      const m = new THREE.MeshStandardMaterial({ color: dark[i], roughness: 0.35 })
      const glass = new THREE.Mesh(new THREE.SphereGeometry(0.112, 28, 12, 0, Math.PI * 2, 0, 0.9).rotateX(Math.PI / 2).translate(0, 0, -0.06), m)
      glass.position.set(0, y, 0.262)
      k.add(glass)
      lamps[i].push(m)
      // the hood that keeps the sun off
      const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.11, 24, 1, true, -Math.PI * 0.5, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI), new THREE.MeshStandardMaterial({ color: '#23211f', roughness: 0.6, side: THREE.DoubleSide }))
      hood.position.set(0, y, 0.305)
      k.add(hood)
    }
    k.group.position.set(foot[0], 0.03, foot[1])
    k.group.rotation.y = Math.atan2(-d[0], -d[1])
    group.add(k.group)
  }
  let was: Cars | null = null
  return {
    group,
    show(now) {
      if (now === was) return
      was = now
      const lit = now === 'stop' ? 0 : now === 'amber' ? 1 : 2
      lamps.forEach((l, i) => l.forEach((m) => (m.color.set(i === lit ? on[i] : dark[i]), m.emissive.set(on[i]), (m.emissiveIntensity = i === lit ? 2.4 : 0))))
    },
  }
}
