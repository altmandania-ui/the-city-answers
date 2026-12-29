// What is printed on the scooters and on the bags of whoever brings food: the two names one meets on every corner here, written out in
// plain letters, and the square yellow number plates of motorcycles, two lines to each. The digits are made up, as on the cars.
import * as THREE from 'three'
import { roll } from './stagehand'
import { FLAT } from './flat'

export type House = 'bis' | 'wolt'
const [W, H, ROWS] = [1024, 1024, 8]
let sheet: THREE.CanvasTexture | null = null
/** the sheet: names on the left, a column of number plates on the right */
export function prints() {
  if (sheet) return sheet
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [W, H]
  const g = c.getContext('2d', FLAT)!
  const t = (sheet = new THREE.CanvasTexture(c))
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const draw = () => {
    g.clearRect(0, 0, W, H)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = '#F2701D'
    g.fillRect(0, 0, 640, 512)
    g.fillStyle = '#FFFFFF'
    g.direction = 'rtl'
    g.font = '800 200px Heebo, "Arial Hebrew", sans-serif'
    g.fillText('תן ביס', 320, 268)
    g.fillStyle = '#0E9FC4'
    g.fillRect(0, 512, 640, 512)
    g.fillStyle = '#FFFFFF'
    g.direction = 'ltr'
    g.font = '700 220px Heebo, Arial, sans-serif'
    g.fillText('Wolt', 320, 780)
    for (let i = 0; i < ROWS; i++) {
      const y = i * (H / ROWS)
      const n = (k: number) => Math.floor(roll(i * 7.3 + k) * 10)
      g.fillStyle = '#15171A'
      g.fillRect(768, y, 256, 128)
      g.fillStyle = '#F0B91D'
      g.fillRect(774, y + 4, 244, 120)
      g.fillStyle = '#1D3F94'
      g.fillRect(774, y + 4, 34, 120)
      g.fillStyle = '#FFFFFF'
      g.font = '700 22px Heebo, Arial, sans-serif'
      g.fillText('IL', 791, y + 104)
      g.fillRect(779, y + 14, 24, 17)
      g.fillStyle = '#1D3F94'
      g.fillRect(779, y + 16, 24, 2.5), g.fillRect(779, y + 26.5, 24, 2.5), g.fillRect(789, y + 20, 4, 4)
      g.fillStyle = '#17150F'
      g.font = '700 62px Heebo, Arial, sans-serif'
      // three, two, three: no real one begins with nought
      g.fillText(`${1 + Math.floor(roll(i + 0.3) * 8)}${n(1)}${n(2)}·${n(3)}${n(4)}`, 913, y + 36)
      g.fillText(`${1 + Math.floor(roll(i + 0.8) * 8)}0${1 + (i % 4)}`, 913, y + 95)
    }
    t.needsUpdate = true
  }
  draw()
  void document.fonts?.load('800 40px Heebo').then(draw, () => {})
  return t
}
/** a printed face: its middle, its size, how it is turned about the upright, and which part of the sheet */
const face = (w: number, h: number, at: [number, number, number], turn: number, [u0, v0, u1, v1]: number[], lean = 0, row = 0) => {
  const g = new THREE.PlaneGeometry(w, h).rotateX(lean).rotateY(turn).translate(...at)
  const uv = g.getAttribute('uv')
  for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0)
  g.setAttribute('row', new THREE.Float32BufferAttribute(new Float32Array(4).fill(row), 1))
  return g
}
/** the number plate behind, in the given row of the sheet; with `moves` the row is chosen on the road, for each its own */
export const plate = (row = 0, moves = false) => face(0.2, 0.165, [0, 0.455, -0.968], Math.PI, [0.75, 1 - (row + 1) / ROWS, 1, 1 - row / ROWS], 0.28, moves ? 1 : 0)
const NAME: Record<House, number[]> = { bis: [0, 0.5, 0.625, 1], wolt: [0, 0, 0.625, 0.5] }
/** the name on the box behind the seat, on three of its sides, and on the shield of the one in orange */
export const onBox = (h: House) => [
  face(0.3, 0.24, [0, 1.1, -0.984], Math.PI, NAME[h]),
  ...[-1, 1].map((m) => face(0.3, 0.24, [m * 0.2535, 1.1, -0.75], (m * Math.PI) / 2, NAME[h])),
]
export const onCoat = () => [-1, 1].map((m) => face(0.19, 0.1, [m * 0.1625, 0.655, -0.42], (m * Math.PI) / 2, [0.02, 0.62, 0.605, 0.86]))
/** the same on the bag that hangs on the back */
export const onBag = (h: House) => [
  face(0.34, 0.27, [0, 1.235, -0.773], Math.PI, NAME[h]),
  ...[-1, 1].map((m) => face(0.27, 0.216, [m * 0.2185, 1.235, -0.6], (m * Math.PI) / 2, NAME[h])),
]
/** the skin of what is printed. On the road the third number of `going` says which plate it carries */
export function printed(moves = false) {
  const m = new THREE.MeshStandardMaterial({ map: prints(), roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -1 })
  if (moves) {
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 going;\nattribute float row;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.y -= row * floor(going.z * ${ROWS}.0) / ${ROWS}.0;`)
    }
    m.customProgramCacheKey = () => 'printed on the road'
  }
  return m
}
