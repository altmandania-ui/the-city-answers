// How much of the sky every place on the ground sees: little at the foot of a tall house and under a tree, much in the middle
// of a crossing. From the real heights of the houses, once, as a small picture that the film lays over the street.
import * as THREE from 'three'
import type { Land } from './city'
type P2 = [number, number]

const STEP = 1.5
const ROOM = 70
const TALL = 60

export type Open = { map: THREE.DataTexture; /** x and z of its corner, and one over its sides, in metres */ frame: THREE.Vector4 }
export function* openTo(land: Land, heights: Map<number, number>, crowns: { at: P2; r: number }[], path: P2[]): Generator<void, Open> {
  const box = new THREE.Box2().setFromPoints(path.map((p) => new THREE.Vector2(...p))).expandByScalar(ROOM)
  const [w, h] = [Math.ceil((box.max.x - box.min.x) / STEP), Math.ceil((box.max.y - box.min.y) / STEP)]
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [w, h]
  const g = c.getContext('2d', { willReadFrequently: true })!
  const at = (p: P2): P2 => [(p[0] - box.min.x) / STEP, (p[1] - box.min.y) / STEP]
  const layer = () => {
    const d = g.getImageData(0, 0, w, h).data
    const out = new Float32Array(w * h)
    for (let i = 0; i < out.length; i++) out[i] = d[i * 4]
    return out
  }
  g.fillStyle = '#000'
  g.fillRect(0, 0, w, h)
  land.houses.forEach((ring, i) => {
    const high = heights.get(i)
    if (!high || ring.length < 3) return
    const v = Math.round((Math.min(high, TALL) / TALL) * 255)
    g.fillStyle = `rgb(${v},${v},${v})`
    g.beginPath()
    ring.forEach((p, j) => (j ? g.lineTo(...at(p)) : g.moveTo(...at(p))))
    g.fill()
  })
  const tall = layer().map((v) => (v / 255) * TALL)
  g.fillStyle = '#000'
  g.fillRect(0, 0, w, h)
  for (const t of crowns) {
    const [x, y] = at(t.at)
    const r = (t.r * 1.35) / STEP
    const soft = g.createRadialGradient(x, y, 0, x, y, r)
    soft.addColorStop(0, 'rgba(255,255,255,0.8)')
    soft.addColorStop(0.55, 'rgba(255,255,255,0.6)')
    soft.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = soft
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const shade = layer()
  yield
  const seen = new Float32Array(w * h).fill(-1)
  const rays = Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * 6.283), Math.sin((i / 12) * 6.283)])
  const far = [1, 2, 3.4, 5.5, 9, 15, 24]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (tall[i] > 2) continue
      let sum = 0
      for (const [dx, dy] of rays) {
        let most = 0
        for (const k of far) {
          const [a, b] = [Math.round(x + dx * k), Math.round(y + dy * k)]
          if (a < 0 || b < 0 || a >= w || b >= h) break
          const up = tall[b * w + a] / (k * STEP)
          if (up > most) most = up
        }
        // of the light of an even sky, what comes over the roofs on this side
        sum += 1 / (1 + most * most)
      }
      seen[i] = (sum / rays.length) * (1 - (shade[i] / 255) * 0.5)
    }
    if (y % 24 === 0) yield
  }
  // a wall takes the light of the ground before it
  for (let turn = 0; turn < 4; turn++) {
    const was = seen.slice()
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x
      if (was[i] >= 0) continue
      const near = [i - 1, i + 1, i - w, i + w].map((j) => was[j]).filter((v) => v >= 0)
      if (near.length) seen[i] = near.reduce((a, b) => a + b, 0) / near.length
    }
  }
  const map = new THREE.DataTexture(Uint8Array.from(seen, (v) => Math.round((v < 0 ? 0.6 : v) * 255)), w, h, THREE.RedFormat)
  map.minFilter = map.magFilter = THREE.LinearFilter
  map.unpackAlignment = 1
  map.needsUpdate = true
  return { map, frame: new THREE.Vector4(box.min.x, box.min.y, 1 / (w * STEP), 1 / (h * STEP)) }
}
