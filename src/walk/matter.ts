// What things are made of. The scans of public/materials give the grain only; the colour stays the drawing's own flat colour.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

/** a scan as a light, even grain around white, so that it can lie over any flat colour. White until it loads. */
export function grain(file: string, much: number, size = 512) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.fillStyle = '#fff'
  g.fillRect(0, 0, size, size)
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const img = new Image()
  img.onload = () => {
    g.drawImage(img, 0, 0, size, size)
    const d = g.getImageData(0, 0, size, size)
    const light = new Float32Array(size * size)
    let sum = 0
    for (let i = 0; i < light.length; i++) sum += light[i] = (d.data[i * 4] * 0.3 + d.data[i * 4 + 1] * 0.59 + d.data[i * 4 + 2] * 0.11) / 255
    const mid = sum / light.length
    for (let i = 0; i < light.length; i++) d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = Math.max(0, Math.min(255, 244 + (light[i] - mid) * 255 * much))
    g.putImageData(d, 0, 0)
    t.needsUpdate = true
  }
  img.src = `${import.meta.env.BASE_URL}materials/${file}`
  return t
}

export type Matter = 'bronze' | 'steel' | 'enamel' | 'glass' | 'concrete' | 'plaster' | 'tin' | 'wood' | 'grate'
type Skin = { rough: number; metal: number; scan?: string; much?: number; tile?: number }
const SKIN: Record<Matter, Skin> = {
  bronze: { rough: 0.34, metal: 0.85 },
  steel: { rough: 0.32, metal: 0.75 },
  enamel: { rough: 0.22, metal: 0 },
  glass: { rough: 0.06, metal: 0 },
  concrete: { rough: 0.9, metal: 0, scan: 'curb.jpg', much: 0.75, tile: 1.6 },
  plaster: { rough: 0.95, metal: 0, scan: 'plaster.jpg', much: 0.8, tile: 2 },
  tin: { rough: 0.5, metal: 0.3, scan: 'corrugated.jpg', much: 0.8, tile: 1.6 },
  wood: { rough: 0.7, metal: 0 },
  grate: { rough: 0.5, metal: 0.4, scan: 'grating.jpg', much: 0.8, tile: 0.8 },
}

let room: THREE.Texture | null = null
let scans = new Map<string, THREE.Texture>()
let made = new Map<string, THREE.MeshStandardMaterial>()
/** the light that metal, enamel and glass give back. One walk at a time. */
export function lightRoom(three: THREE.WebGLRenderer) {
  const maker = new THREE.PMREMGenerator(three)
  const target = maker.fromScene(new RoomEnvironment(), 0.05)
  room = target.texture
  maker.dispose()
  return () => {
    target.dispose()
    for (const m of [...scans.values(), ...made.values()]) m.dispose()
    room = null
    scans = new Map()
    made = new Map()
  }
}

/** wood is drawn, not scanned: a few long lines, as in the catalog's own close-up */
function planks() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#fbfbfb'
  g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 26; i++) {
    const y = (i * 47.3) % 256
    g.strokeStyle = i % 3 ? '#ECECEC' : '#DCDCDC'
    g.lineWidth = 1 + (i % 3)
    g.beginPath()
    g.moveTo(0, y)
    g.bezierCurveTo(80, y + ((i * 5) % 9) - 4, 170, y - ((i * 7) % 9) + 4, 256, y)
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function matter(of: Matter, colour: string, see = 1) {
  const key = of + colour + see
  let m = made.get(key)
  if (m) return m
  const s = SKIN[of]
  let map: THREE.Texture | null = null
  const name = of === 'wood' ? 'wood' : s.scan
  if (name) {
    map = scans.get(name) ?? (of === 'wood' ? planks() : grain(name, s.much!))
    scans.set(name, map)
  }
  m = new THREE.MeshStandardMaterial({ color: new THREE.Color(colour).multiplyScalar(s.metal ? 1 : 0.9), roughness: s.rough, metalness: s.metal, map, envMap: room, envMapIntensity: s.metal ? 0.8 : 0.22, transparent: see < 1, opacity: see, depthWrite: see === 1, side: see < 1 ? THREE.DoubleSide : THREE.FrontSide, emissive: colour, emissiveIntensity: s.metal ? 0.04 : 0.06 })
  made.set(key, m)
  return m
}
/** how many metres one repeat of the scan covers */
export const tileOf = (of: Matter) => SKIN[of].tile ?? 1
