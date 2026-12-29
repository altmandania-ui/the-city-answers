// What years of children, sun and rain leave on a thing: chips, rust that ran, soil that splashed, scratches, dust.
// All of it is drawn here. A station's marks are one thin mesh, so they cost one thing to draw.
import * as THREE from 'three'
import type { Kit } from '../kit'
import { FLAT } from '../flat'

type V3 = [number, number, number]
const luck = (i: number) => ((v) => v - Math.floor(v))(Math.sin(i * 91.7 + 4.3) * 43758.5453)
const MARKS = ['chips', 'edge', 'rust', 'rain', 'soil', 'scratch', 'rub', 'hands', 'dust', 'ring', 'crack', 'corner'] as const
export type Mark = (typeof MARKS)[number]
const N = 4
const PX = 256

let sheet: THREE.CanvasTexture | null = null
function marks() {
  if (sheet) return sheet
  const c = document.createElement('canvas')
  c.width = c.height = N * PX
  const g = c.getContext('2d', FLAT)!
  let seed = 1
  const r = (a = 0, b = 1) => a + luck((seed += 1)) * (b - a)
  const blot = (x: number, y: number, size: number, fill: string) => {
    g.fillStyle = fill
    g.beginPath()
    const n = 9
    for (let i = 0; i < n; i++) {
      const [a, d] = [(i / n) * Math.PI * 2, size * r(0.55, 1.15)]
      g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85)
    }
    g.fill()
  }
  const soft = (x: number, y: number, size: number, rgb: string, k: number) => {
    const f = g.createRadialGradient(x, y, 0, x, y, size)
    f.addColorStop(0, `rgba(${rgb},${k})`)
    f.addColorStop(1, `rgba(${rgb},0)`)
    g.fillStyle = f
    g.fillRect(x - size, y - size, size * 2, size * 2)
  }
  /** paint gone down to the primer, and in its middle to the metal */
  const chip = (x: number, y: number, s: number) => (soft(x, y + s, s * 2, '120,72,38', 0.1), blot(x, y, s, 'rgba(214,204,190,0.95)'), blot(x, y, s * 0.72, r() > 0.45 ? 'rgba(98,62,42,0.95)' : 'rgba(92,92,92,0.95)'))
  const draw: Record<Mark, () => void> = {
    chips() {
      for (let i = 0; i < 16; i++) chip(r(24, 232), r(24, 232), r() ** 3 * 12 + 1.8)
    },
    // along the lower edge of the cell, as along the edge of a sheet
    edge() {
      for (let i = 0; i < 26; i++) chip(r(6, 250), 252 - r() ** 3 * 34, r() ** 2 * 11 + 2)
      for (let x = 0; x < 256; x += 3) if (r() < 0.75) (g.fillStyle = `rgba(108,74,52,${r(0.2, 0.75)})`), g.fillRect(x, 256 - r(2, 13), 4, 14)
    },
    rust() {
      for (let i = 0; i < 8; i++) {
        const [x, w, l] = [128 + r(-12, 12), r(3, 11), r(90, 226)]
        const f = g.createLinearGradient(0, 24, 0, 24 + l)
        f.addColorStop(0, 'rgba(138,74,32,0.42)')
        f.addColorStop(0.4, 'rgba(146,88,46,0.2)')
        f.addColorStop(1, 'rgba(146,98,60,0)')
        g.fillStyle = f
        g.fillRect(x - w / 2, 22, w, l)
      }
      soft(128, 24, 24, '112,58,26', 0.85)
    },
    rain() {
      for (let i = 0; i < 46; i++) {
        const [x, w, l] = [r(4, 250), r(2, 12), r(30, 250)]
        const f = g.createLinearGradient(0, 0, 0, l)
        const rgb = r() > 0.3 ? '66,58,48' : '232,228,216'
        f.addColorStop(0, `rgba(${rgb},${r(0.08, 0.34)})`)
        f.addColorStop(1, `rgba(${rgb},0)`)
        g.fillStyle = f
        g.fillRect(x, 0, w, l)
      }
    },
    soil() {
      const f = g.createLinearGradient(0, 256, 0, 60)
      f.addColorStop(0, 'rgba(98,78,54,0.72)')
      f.addColorStop(0.35, 'rgba(110,90,64,0.32)')
      f.addColorStop(1, 'rgba(116,98,72,0)')
      g.fillStyle = f
      g.fillRect(0, 0, 256, 256)
      for (let i = 0; i < 340; i++) blot(r(0, 256), 256 - r() ** 2.2 * 230, r(0.6, 3.2), `rgba(92,70,46,${r(0.2, 0.7)})`)
    },
    scratch() {
      for (let i = 0; i < 34; i++) {
        const [x, y, a, l] = [r(20, 236), r(20, 236), r(-0.6, 0.6) + (r() > 0.75 ? 1.5 : 0), r(12, 90)]
        g.strokeStyle = r() > 0.4 ? `rgba(246,238,226,${r(0.2, 0.75)})` : `rgba(70,52,44,${r(0.2, 0.6)})`
        g.lineWidth = r(0.6, 1.9)
        g.beginPath()
        g.moveTo(x - (Math.cos(a) * l) / 2, y - (Math.sin(a) * l) / 2)
        g.quadraticCurveTo(x + r(-4, 4), y + r(-4, 4), x + (Math.cos(a) * l) / 2, y + (Math.sin(a) * l) / 2)
        g.stroke()
      }
    },
    rub() {
      for (let i = 0; i < 16; i++) soft(r(70, 186), r(86, 170), r(30, 70), '252,246,232', 0.11)
    },
    hands() {
      for (let i = 0; i < 26; i++) soft(r(50, 206), r(50, 206), r(8, 40), '58,44,34', r(0.05, 0.16))
    },
    dust() {
      for (let i = 0; i < 24; i++) soft(r(40, 216), r(40, 216), r(24, 70), '196,180,150', r(0.06, 0.18))
      for (let i = 0; i < 260; i++) blot(r(6, 250), r(6, 250), r(0.5, 1.9), `rgba(${r() > 0.5 ? '120,100,74' : '214,202,176'},${r(0.2, 0.6)})`)
    },
    ring() {
      for (let i = 0; i < 4; i++) {
        const [x, y, s] = [r(84, 172), r(84, 172), r(34, 76)]
        const [p, q] = [r(0, 6), r(0, 6)]
        g.beginPath()
        for (let j = 0; j <= 60; j++) {
          const a = (j / 60) * Math.PI * 2
          const d = s * (1 + 0.09 * Math.sin(a * 2 + p) + 0.05 * Math.sin(a * 5 + q))
          g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8)
        }
        g.fillStyle = 'rgba(74,64,50,0.09)'
        g.fill()
        g.strokeStyle = 'rgba(82,68,50,0.16)'
        g.lineWidth = 4
        g.stroke()
      }
    },
    crack() {
      for (let j = 0; j < 2; j++) {
        let [x, y, a] = [r(60, 200), 4, r(1.2, 1.9)]
        g.strokeStyle = 'rgba(52,46,40,0.75)'
        while (y < 240 && x > 6 && x < 250) {
          g.lineWidth = r(0.7, 1.8)
          g.beginPath()
          g.moveTo(x, y)
          ;[x, y, a] = [x + Math.cos(a) * 11, y + Math.sin(a) * 11, a + r(-0.5, 0.5)]
          a = Math.min(2.3, Math.max(0.8, a))
          g.lineTo(x, y)
          g.stroke()
        }
      }
    },
    /** the dark of an inner corner: it lies along the lower edge */
    corner() {
      const f = g.createLinearGradient(0, 256, 0, 0)
      f.addColorStop(0, 'rgba(40,28,24,0.62)')
      f.addColorStop(0.3, 'rgba(44,32,26,0.22)')
      f.addColorStop(1, 'rgba(44,32,26,0)')
      g.fillStyle = f
      g.fillRect(0, 0, 256, 256)
    },
  }
  MARKS.forEach((m, i) => {
    g.save()
    g.beginPath()
    g.translate((i % N) * PX, Math.floor(i / N) * PX)
    g.rect(2, 2, PX - 4, PX - 4)
    g.clip()
    draw[m]()
    g.restore()
  })
  sheet = new THREE.CanvasTexture(c)
  sheet.colorSpace = THREE.SRGBColorSpace
  sheet.anisotropy = 8
  return sheet
}

/** one mark: its middle, its size, which way it faces and how strong it is. `spin` turns it on its face, in quarters */
export type Worn = { m: Mark; at: V3; w: number; h: number; on?: 'front' | 'top' | 'left' | 'right' | 'under'; k?: number; spin?: number; tilt?: number; /** on a pole of this radius, `at` being its middle; `turn` is the side of it */ r?: number; turn?: number }

/** along a length: the same kind of mark again and again, never twice the same way round */
export const row = (m: Mark, from: V3, long: number, h: number, o: Partial<Worn> & { step?: number } = {}): Worn[] => {
  const n = Math.max(1, Math.round(long / (o.step ?? 0.5)))
  return Array.from({ length: n }, (_, i) => ({ m, w: (long / n) * (i % 2 ? -1 : 1), h, ...o, k: (o.k ?? 1) * (0.55 + luck(from[0] * 31 + from[1] * 17 + i * 3.1) * 0.6), at: [from[0] + ((i + 0.5) * long) / n, from[1], from[2]] as V3 }))
}

/** a post of the street: soil at its foot, knocks where bags and bicycles meet it, rust from its joints */
export const pole = (x: number, z: number, r: number, foot: number, to: number, seed = 0): Worn[] => {
  const all = Math.PI * 2 * r
  const out: Worn[] = [0, 1].map((i): Worn => ({ m: 'soil', at: [x, foot + 0.13, z], w: all / 2, h: 0.26, r, turn: i * Math.PI + seed }))
  for (let y = foot + 0.2, i = 0; y < to - 0.1; y += 0.2, i++) {
    const c = luck(seed * 7 + i)
    out.push({ m: c > 0.6 ? 'scratch' : 'chips', at: [x, y, z], w: 0.14, h: 0.2, r, turn: (luck(seed * 3 + i * 5) - 0.5) * 3, k: 0.5 + c * 0.45 })
  }
  out.push({ m: 'rain', at: [x, to - 0.2, z], w: all / 2, h: 0.4, r, k: 0.9 }, { m: 'rust', at: [x, foot + 0.32, z], w: r, h: 0.3, r, turn: 0.7 + seed, k: 0.6 })
  return out
}

export function wear(k: Kit, all: Worn[], to: THREE.Object3D = k.group) {
  const [pos, nor, uv, col]: number[][] = [[], [], [], []]
  const v = new THREE.Vector3()
  const e = new THREE.Euler()
  for (const o of all) {
    const i = MARKS.indexOf(o.m)
    const on = o.on ?? 'front'
    e.set((on === 'top' ? -Math.PI / 2 : on === 'under' ? Math.PI / 2 : 0) + (o.tilt ?? 0), on === 'left' ? -Math.PI / 2 : on === 'right' ? Math.PI / 2 : 0, 0)
    const put = (a: number, b: number) => {
      if (o.r) {
        const t = (o.turn ?? 0) + (a * Math.abs(o.w)) / 2 / o.r
        const [sx, cz] = [Math.sin(t), Math.cos(t)]
        pos.push(o.at[0] + sx * (o.r + 0.0014), o.at[1] + (b * o.h) / 2, o.at[2] + cz * (o.r + 0.0014))
        nor.push(sx, 0, cz)
      } else {
      v.set((a * Math.abs(o.w)) / 2, (b * o.h) / 2, 0.0012).applyEuler(e)
      pos.push(v.x + o.at[0], v.y + o.at[1], v.z + o.at[2])
      v.set(0, 0, 1).applyEuler(e)
      nor.push(v.x, v.y, v.z)
      }
      let [s, t] = [a * Math.sign(o.w), b]
      for (let q = 0; q < (o.spin ?? 0); q++) [s, t] = [t, -s]
      uv.push(((i % N) + 0.5 + s * 0.49) / N, 1 - (Math.floor(i / N) + 0.5 - t * 0.49) / N)
      col.push(1, 1, 1, Math.min(1, o.k ?? 1))
    }
    // round a pole it is laid in narrow strips
    const n = o.r ? Math.max(2, Math.ceil(Math.abs(o.w) / o.r / 0.35)) : 1
    for (let q = 0; q < n; q++) {
      const [a0, a1] = [-1 + (q * 2) / n, -1 + ((q + 1) * 2) / n]
      for (const [a, b] of [[a0, -1], [a1, -1], [a1, 1], [a0, -1], [a1, 1], [a0, 1]]) put(a, b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4))
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: marks(), vertexColors: true, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
  m.receiveShadow = true
  // a finger goes through it to the thing itself
  m.raycast = () => {}
  to.add(m)
  return m
}
