// The yellow number plates, after photographs: newer cars have eight digits as three, two and three, older ones seven as two, three and
// two; at their left the blue strip with the flag, IL and the name in Hebrew and in Arabic. The numbers are made up, not read off a car.
import * as THREE from 'three'
import { roll } from './stagehand'
import { FLAT } from './flat'

/** so many of them on one sheet, in two columns */
export const PLATES = 32
const [W, H] = [512, 113]
/** the digits, in a box ten wide and eighteen high, as strokes */
const DIGITS = [
  'M5 0C8.4 0 10 2 10 5V13C10 16 8.4 18 5 18S0 16 0 13V5C0 2 1.6 0 5 0Z', 'M1.6 4.6L6.4 .4V19.2', 'M.4 5C.4 1.6 2 0 5 0S9.7 1.7 9.7 4.7C9.7 8.6 2.4 13.4 .5 18H10.6',
  'M.4 3.8C1 1.2 2.6 0 5 0C8 0 9.5 1.7 9.5 4.4C9.5 7.2 8 8.6 4 8.6C8 8.6 10 10.2 10 13.2C10 16.3 8 18 5 18C2.2 18 .5 16.7 0 14', 'M5.8 -1L.4 13.4H11M7.9 8.2V19.2', 'M9.6 0H1.4L.9 8.2C2 7.2 3.4 6.8 5 6.8C8.4 6.8 10 9 10 12.2C10 16 8.2 18 5 18C2.2 18 .5 16.7 0 14',
  'M9.4 3.6C8.8 1.2 7.4 0 5 0C1.8 0 0 2 0 6V13C0 16 1.8 18 5 18S10 16 10 12.8S8.2 7.6 5 7.6S.4 9 0 11.6', 'M-.6 0H9.8C6.6 6 5 12 4.6 19.2', 'M5 0C8 0 9.4 1.6 9.4 4.2S8 8.4 5 8.4S.6 6.8 .6 4.2S2 0 5 0ZM5 8.4C8.4 8.4 10 10.2 10 13.2S8.4 18 5 18S0 16.2 0 13.2S1.6 8.4 5 8.4Z',
  'M.6 14.4C1.2 16.8 2.6 18 5 18C8.2 18 10 16 10 12V5C10 2 8.2 0 5 0S0 2 0 5.2S1.8 10.4 5 10.4S9.6 9 10 6.4',
]
let sheet: THREE.CanvasTexture | null = null
export function numbers() {
  if (sheet) return sheet
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [W * 2, 2048]
  const g = c.getContext('2d', FLAT)!
  for (let i = 0; i < PLATES; i++) {
    g.save()
    g.translate((i % 2) * W, Math.floor(i / 2) * H)
    g.beginPath()
    g.rect(0, 0, W, H)
    g.clip()
    g.fillStyle = '#F3AE17'
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#0B56A4'
    g.fillRect(0, 0, 47, H)
    g.fillStyle = '#FFFFFF'
    g.fillRect(6, 8, 35, 24)
    g.fillStyle = '#0B56A4'
    g.fillRect(6, 11, 35, 3)
    g.fillRect(6, 26, 35, 3)
    g.strokeStyle = '#0B56A4'
    g.lineWidth = 1.2
    for (const s of [1, -1]) {
      g.beginPath()
      for (const k of [0, 1, 2]) { const a = (k / 3) * Math.PI * 2 - (s * Math.PI) / 2; g.lineTo(23.5 + Math.cos(a) * 5, 20 + Math.sin(a) * 5) }
      g.closePath()
      g.stroke()
    }
    g.fillStyle = '#FFFFFF'
    g.fillRect(12, 38, 6, 34)
    g.fillRect(23, 38, 6, 34)
    g.fillRect(23, 66, 15, 6)
    g.textAlign = 'center'
    g.font = '800 15px Arial, sans-serif'
    g.fillText('ישראל', 23.5, 87, 41)
    g.font = '600 13px Arial, sans-serif'
    g.fillText('إسرائيل', 23.5, 103, 41)
    // the number, pressed into the metal
    const old = i % 3 === 2
    const some = (k: number, from: number, to: number) => String(Math.floor(from + roll(i * 13.7 + k * 3.1) * (to - from)))
    const parts = old ? [some(1, 11, 99), some(2, 100, 999), some(3, 50, 89)] : [some(1, 104, 799), some(2, 10, 99), some(3, 1, 9) + '0' + some(4, 1, 5)]
    g.lineCap = 'butt'
    g.lineJoin = 'round'
    const step = old ? 52 : 47
    let x = old ? 78 : 72
    parts.forEach((part, k) => {
      if (k) (g.fillStyle = '#16140F'), g.fillRect(x - 1, 51, 11, 11), (x += old ? 27 : 23)
      for (const d of part) {
        g.save()
        g.translate(x, 21)
        g.scale(3.5, 3.95)
        g.lineWidth = 2.7
        // pressed out of the metal: the light catches the upper edge of each
        g.strokeStyle = 'rgba(255,232,160,0.8)'
        g.save()
        g.translate(-0.45, -0.45)
        g.stroke(new Path2D(DIGITS[+d]))
        g.restore()
        g.strokeStyle = '#16140F'
        g.stroke(new Path2D(DIGITS[+d]))
        g.restore()
        x += step
      }
    })
    // the two screws it hangs on
    for (const sx of [150, 392]) {
      g.fillStyle = '#8D8A80'
      g.beginPath()
      g.arc(sx, 10, 5.5, 0, 7)
      g.fill()
      g.fillStyle = '#D9D6CC'
      g.beginPath()
      g.arc(sx - 1, 9, 3, 0, 7)
      g.fill()
    }
    g.strokeStyle = 'rgba(30,24,10,0.55)'
    g.lineWidth = 3
    g.strokeRect(1.5, 1.5, W - 3, H - 3)
    g.restore()
  }
  // under them, on nothing: what is written on the doors of a taxi
  g.translate(0, 16 * H + 6)
  g.fillStyle = '#17181A'
  g.textAlign = 'center'
  g.direction = 'rtl'
  g.save()
  g.transform(1.25, 0, -0.14, 1, 262, 88)
  g.font = '700 108px Arial, sans-serif'
  g.fillText('מונית', 0, 0, 390)
  g.restore()
  g.direction = 'ltr'
  g.font = '600 78px Arial, sans-serif'
  ;[...'01948'].forEach((d, i) => g.fillText(d, W + 96 + i * 80, 74))
  g.fillStyle = '#C8372B'
  g.fillRect(W + 50, 88, 412, 9)
  sheet = new THREE.CanvasTexture(c)
  sheet.colorSpace = THREE.SRGBColorSpace
  sheet.anisotropy = 8
  return sheet
}
/** which of them a car has comes with the car; `at` runs over the plate from its lower left */
export const NUMBERS_GLSL = `vec4 doorOf(sampler2D sheet, vec2 at, float which) {
  return texture2D(sheet, vec2((which + at.x) * 0.5, 1.0 - (${16 * H + 6}.0 + (1.0 - at.y) * ${H}.0) / 2048.0));
}
vec3 plateOf(sampler2D sheet, vec2 at, float who) {
  float i = floor(who * ${PLATES}.0);
  return texture2D(sheet, vec2((mod(i, 2.0) + at.x) * 0.5, 1.0 - (floor(i * 0.5) + 1.0 - at.y) * ${(H / 2048).toFixed(8)})).rgb;
}`
