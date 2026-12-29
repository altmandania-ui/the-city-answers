// What things are made of. The scans of public/materials give the grain only; the colour stays the drawing's own flat colour.
import * as THREE from 'three'
import { skyLight } from './sky'
import { FLAT } from './flat'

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

export type Matter = 'tinted' | 'bronze' | 'steel' | 'enamel' | 'glass' | 'concrete' | 'plaster' | 'tin' | 'wood' | 'grate' | 'rubber' | 'stone' | 'cloth' | 'paper'
/** `relief` is a scan of public/materials/pbr with its bumps and its shine; `photo` keeps the scan's own colour under the paint */
type Skin = { rough: number; metal: number; scan?: string; much?: number; tile?: number; relief?: string; bump?: number; coat?: number; photo?: number }
const SKIN: Record<Matter, Skin> = {
  bronze: { rough: 0.42, metal: 0.95, tile: 0.7, relief: 'leather_white', bump: 0.7 },
  steel: { rough: 0.42, metal: 0.85, tile: 0.5, relief: 'leather_white', bump: 0.18 },
  /** sheet metal under a thin coat of colour: the metal is still seen */
  tinted: { rough: 0.36, metal: 0.72, tile: 0.35, relief: 'leather_white', bump: 0.22 },
  enamel: { rough: 0.38, metal: 0, coat: 0.55, tile: 0.9, relief: 'leather_white', bump: 0.12 },
  glass: { rough: 0.05, metal: 0 },
  concrete: { rough: 0.92, metal: 0, scan: 'curb.jpg', much: 0.8, tile: 1.3, relief: 'brushed_concrete_03', bump: 0.55 },
  plaster: { rough: 0.95, metal: 0, scan: 'plaster.jpg', much: 0.8, tile: 1.7, relief: 'white_plaster_rough_01', bump: 0.8 },
  tin: { rough: 0.5, metal: 0.6, scan: 'curb.jpg', much: 0.55, tile: 1.6, relief: 'leather_white', bump: 0.25 },
  wood: { rough: 0.72, metal: 0, tile: 1.1, relief: 'oak_veneer_01', bump: 1.1, photo: 0.62 },
  grate: { rough: 0.5, metal: 0.75, scan: 'grating.jpg', much: 0.5, tile: 0.7, relief: 'metal_plate', bump: 1 },
  rubber: { rough: 0.95, metal: 0, tile: 0.9, relief: 'rubberized_track', bump: 1, scan: 'pbr/rubberized_track-diff.webp', much: 1 },
  stone: { rough: 0.9, metal: 0, tile: 1.1, scan: 'pave-stone.jpg', much: 0.5, relief: 'white_plaster_rough_01', bump: 1.5 },
  cloth: { rough: 0.95, metal: 0, tile: 0.16 },
  paper: { rough: 0.9, metal: 0 },
}

let room: THREE.Texture | null = null
let scans = new Map<string, THREE.Texture>()
let made = new Map<string, THREE.MeshStandardMaterial>()
/** the sky as light, for whatever shines */
export const roomLight = () => room
/** the light that metal, enamel and glass give back. One walk at a time. */
export function lightRoom(three: THREE.WebGLRenderer) {
  const target = skyLight(three)
  room = target.texture
  return () => {
    target.dispose()
    for (const m of [...scans.values(), ...made.values()]) m.dispose()
    room = null
    scans = new Map()
    made = new Map()
  }
}

const once = (name: string, make: () => THREE.Texture) => {
  let t = scans.get(name)
  if (!t) scans.set(name, (t = make()))
  return t
}
/** a sheet of a scan: its colours, its bumps or its shine */
const sheet = (file: string, colour = false) =>
  once(file, () => {
    const t = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}materials/pbr/${file}.webp`)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    if (colour) t.colorSpace = THREE.SRGBColorSpace
    return t
  })
/** threads over and under one another: 16 by 16 of them to a repeat, as colour or as bumps */
export const weave = (bumps: boolean) =>
  once(`weave${bumps}`, () => {
    const n = 256
    const c = document.createElement('canvas')
    c.width = c.height = n
    const g = c.getContext('2d', FLAT)!
    const d = g.createImageData(n, n)
    const high = (x: number, y: number) => {
      const [u, v] = [(((x % n) + n) % n) / 8, (((y % n) + n) % n) / 8]
      const over = (Math.floor(u) + Math.floor(v)) % 2 === 0
      return over ? Math.sin((u % 1) * Math.PI) * (0.55 + 0.45 * Math.sin((v % 1) * Math.PI)) : Math.sin((v % 1) * Math.PI) * (0.55 + 0.45 * Math.sin((u % 1) * Math.PI))
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4
      if (bumps) d.data.set([128 + (high(x - 1, y) - high(x + 1, y)) * 95, 128 + (high(x, y - 1) - high(x, y + 1)) * -95, 226, 255], i)
      else d.data.set([1, 1, 1].map(() => 196 + high(x, y) * 58), i), (d.data[i + 3] = 255)
    }
    g.putImageData(d, 0, 0)
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
    if (!bumps) t.colorSpace = THREE.SRGBColorSpace
    return t
  })

export function matter(of: Matter, colour: string, see = 1) {
  const key = of + colour + see
  let m = made.get(key)
  if (m) return m
  const s = SKIN[of]
  const map = of === 'cloth' ? weave(false) : s.photo ? sheet(`${s.relief}-diff`, true) : s.scan ? once(s.scan, () => grain(s.scan!, s.much!)) : null
  const paint = new THREE.Color(colour).multiplyScalar(s.metal ? 1 : 0.92)
  // wood keeps its own grain and brown; the paint only leans it
  if (s.photo) paint.lerp(new THREE.Color('#ffffff'), new THREE.Color(colour).getHSL({ h: 0, s: 0, l: 0 }).l > 0.45 ? s.photo : 0).multiplyScalar(1.25)
  const all = {
    color: paint, roughness: s.rough, metalness: s.metal, map, envMap: room, envMapIntensity: s.metal ? 0.85 : 0.28,
    transparent: see < 1, opacity: see, depthWrite: see === 1, side: see < 1 ? THREE.DoubleSide : THREE.FrontSide,
    emissive: colour, emissiveIntensity: s.metal ? 0.03 : 0.04,
    normalMap: of === 'cloth' ? weave(true) : s.relief ? sheet(`${s.relief}-nor`) : null,
    roughnessMap: s.relief && !s.coat ? sheet(`${s.relief}-rough`) : null,
  }
  m = s.coat ? new THREE.MeshPhysicalMaterial({ ...all, clearcoat: s.coat, clearcoatRoughness: 0.16 }) : new THREE.MeshStandardMaterial(all)
  m.normalScale.setScalar(s.bump ?? 0.6)
  if (all.roughnessMap) m.roughness = Math.min(1, s.rough * 1.35)
  made.set(key, m)
  return m
}
/** by night there is less of the sky in metal and glass */
export const dim = (k: number) => made.forEach((m) => (m.envMapIntensity = (m.metalness ? 0.85 : 0.28) * k))
/** how many metres one repeat of the scan covers */
export const tileOf = (of: Matter) => SKIN[of].tile ?? 1
