// The shops of the street, each on the wall of its own house, with the kind of place it is, which is all the city tells of them, and
// with its name where OpenStreetMap has it, in plain letters and never with its mark. Behind the glass there is a room, drawn into the depth of the window by the way one looks at it.
import * as THREE from 'three'
import type { P2 } from '../find/api'
import { onLine } from './ground'
import { roomLight } from './matter'
import { DOORS, FRONTS, MODELS, kiosk, shutter } from './models'
import { Album, type Box, Heap, RECT, cut, sheen } from './plates'
import { bend } from './fold'
import { breeze, placed, rise, roll } from './stagehand'

type G = CanvasRenderingContext2D
export type Front = { m: THREE.Matrix4; says: string; name?: string; group: string; n: number; /** it stands by itself */ alone?: boolean }

/** what is seen in the depth of each kind of shop; the number is its place on the sheet */
const ROOMS = ['cafe', 'grocery', 'clothes', 'salon', 'office', 'goods', 'books', 'clean', 'butcher', 'tools', 'furniture', 'tech'] as const
type RoomKind = (typeof ROOMS)[number]
const OF: Record<string, RoomKind> = {
  'קפה ואוכל': 'cafe', מזנון: 'cafe', מאפייה: 'cafe', גלידה: 'cafe', מיצים: 'cafe', בגדים: 'clothes', נעליים: 'goods', תיקים: 'goods', מספרה: 'salon', 'מכון יופי': 'salon', בנק: 'office', מכבסה: 'clean', 'בית מרקחת': 'clean', וטרינר: 'clean', קוסמטיקה: 'clean',
  משקפיים: 'clean', ספרים: 'books', 'כלי כתיבה': 'books', אומנות: 'office', מזון: 'grocery', קיוסק: 'grocery', מכולת: 'grocery', סופר: 'grocery', 'קצבייה ודגים': 'butcher', 'חומרי בניין': 'tools', 'כלי רכב': 'tools', חשמל: 'tech', 'מחשבים וטלפונים': 'tech', רהיטים: 'furniture', 'ירקות ופירות': 'grocery', משקאות: 'grocery', פיס: 'office',
}
const [CW, CH] = [512, 406]
const pick = <T,>(all: T[], n: number) => all[Math.floor(roll(n) * all.length)]
/** 3.4 m of a back wall, or of what stands in the window */
function sheetOfRooms(small: boolean) {
  const k = small ? 0.5 : 1
  const c = document.createElement('canvas')
  c.width = CW * 4 * k
  c.height = CH * 6 * k
  const g = c.getContext('2d')!
  g.scale(k, k)
  const cell = (i: number, row: number, draw: (r: (x: number, y: number, w: number, h: number, c: string) => void) => void) => {
    g.save()
    g.beginPath()
    g.rect((i % 4) * CW, (Math.floor(i / 4) + row * 3) * CH, CW, CH)
    g.clip()
    g.translate((i % 4) * CW, (Math.floor(i / 4) + row * 3) * CH)
    draw((x, y, w, h, c2) => ((g.fillStyle = c2), g.fillRect(x, y, w, h)))
    g.restore()
  }
  const BRIGHT = ['#C0392B', '#E0A030', '#3E7CB1', '#5A9A4A', '#E9E4D8', '#8A5AA0', '#D9762B', '#F0D25A', '#2F8F88', '#B9B2A4']
  const shelves = (r: (x: number, y: number, w: number, h: number, c: string) => void, rows: number, wood: string, colours: string[], seed: number, tall = 0.75) => {
    const h = 330 / rows
    for (let y = 0; y < rows; y++) {
      const base = 60 + (y + 1) * h
      for (let x = 12; x < CW - 16; ) {
        const w = 8 + roll(x + y * 77 + seed) * 16
        const t = h * tall * (0.62 + roll(x * 3 + y + seed) * 0.38)
        const c1 = pick(colours, Math.floor(x / 60) * 7 + y * 13 + seed)
        r(x, base - t, w, t, c1)
        r(x, base - t, w * 0.25, t, 'rgba(255,255,255,0.16)')
        r(x, base - t * 0.62, w, t * 0.24, 'rgba(255,255,255,0.4)')
        x += w + 1.5
      }
      r(0, base, CW, 7, wood)
      r(0, base + 7, CW, 5, 'rgba(0,0,0,0.35)')
    }
  }
  // ---- the back walls
  cell(0, 0, (r) => {
    r(0, 0, CW, CH, '#6E5645')
    for (let y = 0; y < 9; y++) for (let x = 0; x < 17; x++) r(x * 32 - (y % 2) * 16, 150 + y * 16, 31, 15, pick(['#E8E3D6', '#DFD9CB', '#EFEBE0'], x + y * 31))
    for (const y of [70, 118]) {
      r(40, y, 430, 6, '#3A2A1F')
      for (let x = 46; x < 460; x += 13) r(x, y - 28 - roll(x + y) * 10, 8, 28 + roll(x + y) * 10, pick(['#5B7F4E', '#8C5A2B', '#D8D2C2', '#2E3A34', '#B5452F', '#C9A24A'], x + y))
    }
    r(0, 290, CW, 116, '#4A3527')
    r(0, 282, CW, 10, '#D8CFBD')
    r(60, 226, 92, 56, '#B9BDBE')
    r(70, 236, 72, 22, '#4B5052')
    r(330, 236, 120, 46, 'rgba(220,235,235,0.55)')
    for (let i = 0; i < 9; i++) r(338 + i * 12, 262 - (i % 2) * 12, 10, 12, pick(['#C98A3E', '#E3B067', '#8E5529'], i))
  })
  cell(1, 0, (r) => (r(0, 0, CW, CH, '#D9D6CC'), shelves(r, 5, '#EDEBE4', BRIGHT, 3)))
  cell(2, 0, (r) => {
    r(0, 0, CW, CH, '#E9E4DA')
    for (const [x0, y] of [[24, 90], [280, 90], [24, 250], [280, 250]]) {
      r(x0, y, 208, 4, '#3A3A3A')
      for (let i = 0; i < 15; i++) {
        const [x, w, h] = [x0 + 6 + i * 13.4, 12, 82 + roll(i + x0) * 34]
        const c1 = pick(['#2F3E55', '#D8D2C6', '#7A3B3B', '#1F2326', '#A8B5A2', '#C7A98B', '#EFECE4', '#5C6E80'], i + x0 * 3 + y)
        r(x, y + 5, w, h, c1)
        r(x, y + 5, 3, h, 'rgba(0,0,0,0.2)')
      }
    }
    r(236, 60, 40, 300, '#CFE0E2')
  })
  cell(3, 0, (r) => {
    r(0, 0, CW, CH, '#ECE7DE')
    for (const x of [30, 192, 354]) {
      r(x, 70, 128, 170, '#6B4F3A')
      r(x + 6, 76, 116, 158, '#BFD0D3')
      r(x + 6, 76, 40, 158, 'rgba(255,255,255,0.35)')
      r(x - 6, 250, 140, 10, '#7A5A41')
      for (let i = 0; i < 6; i++) r(x + 8 + i * 18, 232 - roll(i + x) * 12, 9, 18 + roll(i + x) * 12, pick(BRIGHT, i + x))
      r(x + 34, 270, 60, 90, '#25282A')
      r(x + 28, 318, 72, 18, '#25282A')
    }
  })
  cell(4, 0, (r) => {
    r(0, 0, CW, CH, '#E4E2DA')
    r(0, 0, CW, 60, '#F1EFE8')
    for (const [x, c1] of [[40, '#7A93A8'], [200, '#C9A86A'], [360, '#8FA38A']] as const) r(x, 90, 110, 84, '#FDFCF8'), r(x + 8, 98, 94, 68, c1), r(x + 8, 140, 94, 26, 'rgba(0,0,0,0.14)')
    r(60, 270, 390, 14, '#A9855B')
    r(72, 284, 366, 90, '#8E6E49')
    for (const x of [120, 290]) r(x, 214, 78, 50, '#22272B'), r(x + 34, 262, 10, 10, '#22272B')
  })
  cell(5, 0, (r) => (r(0, 0, CW, CH, '#DDD6C8'), shelves(r, 4, '#A9855B', ['#C9BDA6', '#8E9BA3', '#B5654A', '#E4DDCD', '#5F7A6B', '#D2A95C', '#3F4A52', '#A9B7BC'], 21, 0.6)))
  cell(6, 0, (r) => (r(0, 0, CW, CH, '#7A5F45'), shelves(r, 6, '#9A7A58', ['#8C2F2A', '#24476B', '#E6DDC8', '#3D6B4F', '#C98F2E', '#5A3E66', '#D9D2C0', '#1F2A30'], 55, 0.86)))
  cell(7, 0, (r) => (r(0, 0, CW, CH, '#F2F4F1'), shelves(r, 5, '#FFFFFF', ['#FFFFFF', '#CFE4EC', '#9CC7B0', '#E8EEF0', '#7DB0CF', '#F0E3C4', '#E5A9A0', '#DDE8E2'], 91, 0.66)))
  cell(8, 0, (r) => {
    r(0, 0, CW, CH, '#C9CCCA')
    for (let y = 0; y < 17; y++) for (let x = 0; x < 21; x++) r(x * 25, y * 25, 24, 24, pick(['#F4F5F2', '#EDEFEC', '#F8F8F5'], x + y * 23))
    r(30, 84, 450, 6, '#8E9394')
    for (let i = 0; i < 9; i++) r(56 + i * 50, 90, 3, 22, '#8E9394'), r(44 + i * 50, 110, 26, 58 + roll(i) * 30, pick(['#A5443A', '#8E3A32', '#C98A72', '#B5583F'], i)), r(44 + i * 50, 110, 7, 58, 'rgba(255,240,230,0.35)')
    r(0, 268, CW, 138, '#B9BDBE')
    r(14, 278, 484, 62, '#EFF4F4')
    for (let i = 0; i < 12; i++) r(22 + i * 40, 312, 34, 20, pick(['#B5493E', '#D98C7A', '#C9A08E', '#9CB0B8', '#E3B8A6'], i))
  })
  cell(9, 0, (r) => {
    r(0, 0, CW, CH, '#D9D3C4')
    for (let y = 70; y < 260; y += 12) for (let x = 6; x < CW; x += 12) r(x, y, 2, 2, 'rgba(0,0,0,0.25)')
    for (let i = 0; i < 26; i++) {
      const [x, y] = [14 + (i % 13) * 38, 78 + Math.floor(i / 13) * 92]
      const c1 = pick(['#C0392B', '#2C67A6', '#E0A030', '#3A3E40', '#4F7A46'], i * 3)
      if (i % 3) r(x + 6, y, 7, 62, '#8E9394'), r(x, y + 40, 19, 28, c1)
      else r(x, y, 24, 50, c1), r(x + 4, y + 8, 16, 14, 'rgba(255,255,255,0.6)')
    }
    r(0, 270, CW, 8, '#7A7F80')
    for (let i = 0; i < 11; i++) r(8 + i * 46, 290, 40, 100, pick(['#E9E4D8', '#C9BDA6', '#8E9BA3', '#C0392B', '#E0A030'], i + 9)), r(8 + i * 46, 310, 40, 26, 'rgba(60,70,80,0.35)')
  })
  cell(10, 0, (r) => {
    r(0, 0, CW, CH, '#D6CDBD')
    for (const [x, c1] of [[50, '#8E5A3C'], [330, '#3F5A64']] as const) r(x, 100, 120, 86, '#F2EEE4'), r(x + 8, 108, 104, 70, c1)
    r(20, 270, 210, 60, '#6E7F7A')
    r(10, 296, 230, 62, '#7F918B')
    r(286, 236, 180, 14, '#8E5F3A')
    for (const x of [294, 446]) r(x, 250, 12, 110, '#7A4F2F')
    r(236, 170, 5, 190, '#2B2F31')
    r(212, 150, 54, 40, '#F3E7C6')
  })
  cell(11, 0, (r) => {
    r(0, 0, CW, CH, '#E6E9EA')
    for (let y = 0; y < 3; y++) {
      r(0, 156 + y * 92, CW, 6, '#FFFFFF')
      for (let i = 0; i < 7; i++) {
        const w = 40 + roll(i + y * 9) * 24
        r(10 + i * 72, 156 + y * 92 - w * 0.95, w, w * 0.95, '#1C2226')
        r(13 + i * 72, 159 + y * 92 - w * 0.95, w - 6, w * 0.62, pick(['#35586B', '#56707C', '#27353D', '#6E8C98'], i + y))
      }
    }
  })
  // ---- what stands in the windows, with nothing between
  const round = (x: number, y: number, rx: number, ry: number, c1: string) => ((g.fillStyle = c1), g.beginPath(), g.ellipse(x, y, rx, ry, 0, 0, 7), g.fill())
  cell(0, 1, (r) => {
    // a bar along the glass, stools, somebody's cups, lamps
    r(0, 262, CW, 12, '#8E6B45')
    for (let x = 50; x < CW; x += 104) r(x, 300, 46, 8, '#2B2F31'), r(x + 20, 308, 6, 98, '#2B2F31'), r(x + 8, 366, 30, 4, '#2B2F31')
    for (const x of [84, 208, 330, 452]) r(x, 246, 15, 16, '#F4F1E8'), r(x + 15, 250, 4, 7, '#F4F1E8')
    for (const x of [128, 256, 384]) r(x - 1, 0, 2, 66, '#222'), round(x, 74, 18, 12, '#C98F2E'), round(x, 80, 9, 6, '#FFF1C2')
  })
  cell(1, 1, (r) => {
    for (let i = 0; i < 6; i++) {
      const x = 14 + i * 84
      r(x, 330, 76, 76, '#A9794B')
      for (const y of [342, 362, 382]) r(x, y, 76, 3, '#7D5633')
      for (let j = 0; j < 12; j++) round(x + 9 + (j % 6) * 12, 326 - Math.floor(j / 6) * 9, 8, 8, ['#C23B2B', '#E0A030', '#5E8F3A', '#D98424', '#7A2E4E', '#E9D36B'][i])
    }
    for (let i = 0; i < 5; i++) r(330 + i * 34, 252 - (i % 2) * 20, 30, 42 + (i % 2) * 20, ['#C0392B', '#E9E4D8', '#3E7CB1', '#5A9A4A', '#E0A030'][i])
    r(324, 292, 176, 5, '#C9C7BF')
  })
  cell(2, 1, (r) => {
    for (const [x, c1, c2, long] of [[96, '#B5452F', '#2F3E55', 0], [208, '#E9E4D8', '#7A8A6A', 1], [330, '#2F3E55', '#C7A98B', 0], [436, '#D2A95C', '#22272B', 1]] as const) {
      round(x, 98, 13, 17, '#E9DFD2')
      r(x - 5, 112, 10, 14, '#E9DFD2')
      g.fillStyle = c1
      g.beginPath()
      g.moveTo(x - 30, 126), g.lineTo(x + 30, 126), g.lineTo(x + 36, 214), g.lineTo(x + 24, 216), g.lineTo(x + (long ? 34 : 20), long ? 318 : 226), g.lineTo(x - (long ? 34 : 20), long ? 318 : 226), g.lineTo(x - 24, 216), g.lineTo(x - 36, 214)
      g.fill()
      if (!long) r(x - 19, 226, 17, 138, c2), r(x + 2, 226, 17, 138, c2)
      else r(x - 12, 318, 8, 50, '#E9DFD2'), r(x + 4, 318, 8, 50, '#E9DFD2')
      r(x - 26, 368, 52, 6, '#A9A9A4')
    }
  })
  cell(3, 1, () => {
    for (const [x, s] of [[70, 1], [440, 1.2]]) {
      g.fillStyle = '#EDE8DC'
      g.fillRect(x - 26 * s, 340, 52 * s, 66)
      for (let i = 0; i < 26; i++) {
        const a = -Math.PI * (0.08 + 0.84 * roll(i + x))
        g.strokeStyle = pick(['#3F6B3A', '#558A48', '#2E5230'], i)
        g.lineWidth = 9
        g.beginPath()
        g.moveTo(x, 342)
        g.quadraticCurveTo(x + Math.cos(a) * 40 * s, 342 + Math.sin(a) * 90 * s, x + Math.cos(a) * 74 * s, 342 + Math.sin(a) * 110 * s)
        g.stroke()
      }
    }
  })
  cell(4, 1, (r) => {
    for (let y = 60; y < 250; y += 9) r(0, y, CW, 5, 'rgba(236,233,224,0.96)')
    for (const x of [100, 256, 412]) r(x, 60, 2, 190, '#CFCBC0')
  })
  cell(5, 1, (r) => {
    r(0, 356, CW, 50, '#C9BDA6')
    r(60, 306, 392, 50, '#D8CDB8')
    for (let i = 0; i < 11; i++) {
      const [x, y, h] = [26 + i * 44, i % 3 ? 306 : 356, 34 + roll(i) * 46]
      const c1 = pick(['#8E9BA3', '#B5654A', '#5F7A6B', '#D2A95C', '#3F4A52', '#E9E4D8', '#A03F35'], i + 4)
      if (i % 2) round(x + 14, y - h / 2, 15, h / 2, c1), r(x + 9, y - h - 6, 10, 10, c1)
      else r(x, y - h, 30, h, c1), r(x, y - h, 8, h, 'rgba(255,255,255,0.2)')
    }
  })
  cell(6, 1, (r) => {
    for (const [y, s] of [[300, 0], [376, 40]] as const) {
      r(0, y, CW, 6, '#8E6B45')
      for (let i = 0; i < 10; i++) {
        const x = 14 + i * 50
        const c1 = pick(['#8C2F2A', '#24476B', '#E6DDC8', '#3D6B4F', '#C98F2E', '#D9762B', '#2F8F88'], i + s)
        r(x, y - 56, 38, 56, c1)
        r(x + 6, y - 46, 26, 8, 'rgba(255,255,255,0.7)')
        r(x + 9, y - 32, 20, 18, 'rgba(255,255,255,0.35)')
      }
    }
  })
  cell(7, 1, (r) => {
    r(40, 330, 432, 76, '#F4F4F0')
    for (let i = 0; i < 16; i++) r(54 + i * 26, 330 - 18 - roll(i) * 26, 18, 18 + roll(i) * 26, pick(['#FFFFFF', '#7DB0CF', '#9CC7B0', '#E5A9A0', '#F0E3C4'], i))
  })
  cell(8, 1, (r) => {
    r(0, 318, CW, 88, '#E4E7E5')
    r(0, 312, CW, 8, '#9CA0A1')
    for (let i = 0; i < 10; i++) round(28 + i * 51, 306, 19, 9, pick(['#B5493E', '#D98C7A', '#C9A08E', '#A7B7BC'], i))
  })
  cell(9, 1, (r) => {
    for (let i = 0; i < 9; i++) {
      const [x, h] = [16 + i * 55, 34 + (i % 3) * 22]
      r(x, 392 - h, 42, h, pick(['#F0F0EC', '#E0A030', '#2C67A6', '#C0392B'], i + 2))
      r(x, 392 - h, 42, 6, '#8E9394')
    }
    for (const x of [120, 300, 430]) r(x, 190, 6, 200, '#B08A5A'), r(x - 12, 176, 30, 26, '#6A6F70')
  })
  cell(10, 1, (r) => {
    round(150, 300, 66, 58, '#C98F2E')
    r(84, 300, 132, 56, '#C98F2E')
    r(96, 288, 108, 44, '#D9A548')
    for (const x of [92, 200]) r(x, 356, 9, 34, '#5B4030')
    r(320, 316, 130, 9, '#8E5F3A')
    for (const x of [330, 432]) r(x, 325, 8, 66, '#7A4F2F')
    round(384, 296, 14, 20, '#5F7A6B')
  })
  cell(11, 1, (r) => {
    r(0, 336, CW, 70, '#F2F2EF')
    for (let i = 0; i < 8; i++) r(22 + i * 62, 292, 26, 44, '#15181A'), r(24 + i * 62, 295, 22, 36, pick(['#4F7F96', '#8FA6B0', '#35586B'], i))
  })
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  t.generateMipmaps = false
  t.minFilter = THREE.LinearFilter
  return t
}

/** glass with a room behind it */
function windowSkin(small: boolean) {
  const m = new THREE.MeshStandardMaterial({ color: '#0A0C0D', roughness: 0.06, metalness: 0, envMap: roomLight(), envMapIntensity: 1.15 })
  const map = { value: sheetOfRooms(small) }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { rise, breeze, rooms: map, dark: bend.night })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
uniform float rise, breeze;
attribute float away;
attribute vec4 shop;
attribute vec2 door;
varying vec4 vShop;
varying vec2 vDoor;
varying vec3 vIn, vRay;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vShop = shop;
vDoor = door;
vIn = position;
vec3 seen = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz - cameraPosition;
vRay = vec3(dot(seen, instanceMatrix[0].xyz) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), seen.y, dot(seen, instanceMatrix[2].xyz));
float up = clamp(rise * 2.6 - away * 1.6, 0.0, 1.0);
transformed.y *= max(1.0 - pow(1.0 - up, 3.0), 0.004);`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D rooms;
uniform float dark;
varying vec4 vShop;
varying vec2 vDoor;
varying vec3 vIn, vRay;
vec4 roomAt(vec2 p, float front) {
  vec2 q = clamp(vec2(p.x / 3.4 + 0.5, 1.0 - p.y / 2.7), 0.004, 0.996);
  vec2 cell = vec2(mod(vShop.x, 4.0), floor(vShop.x / 4.0) + front * 3.0);
  return texture2D(rooms, vec2((cell.x + q.x) / 4.0, 1.0 - (cell.y + q.y) / 6.0));
}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 d = vRay;
  d.z = min(d.z, -0.001);
  vec3 o = vec3(vIn.xy, 0.0);
  float deep = 2.4 + vShop.y * 2.6;
  vec3 far = vec3(1.7 * sign(d.x), d.y > 0.0 ? 2.7 : 0.0, -deep);
  vec3 t = (far - o) / d;
  float n = min(t.x, min(t.y, t.z));
  vec3 p = o + d * n;
  vec3 c;
  if (n == t.z) c = roomAt(vShop.z > 0.5 ? p.xy * vec2(-1.0, 1.0) : p.xy, 0.0).rgb;
  else if (n == t.x) c = roomAt(vec2(p.z * 1.0 + 1.4, p.y), 0.0).rgb * 0.62;
  else if (d.y > 0.0) {
    vec2 q = abs(fract(vec2(p.x * 0.6 + 0.5, p.z * 0.55)) - 0.5);
    c = vec3(0.62) + step(q.x, 0.3) * step(q.y, 0.07) * vec3(2.2, 2.1, 1.8);
  } else {
    vec2 q = fract(p.xz * 1.6);
    c = mix(vec3(0.42, 0.38, 0.33), vec3(0.3, 0.27, 0.23), step(0.96, max(q.x, q.y))) * (vShop.z > 0.5 ? 1.0 : 1.35);
  }
  // it is lighter by the window and under the lamps
  c *= mix(1.0, 0.5, clamp(-p.z / deep, 0.0, 1.0)) ;
  float w = 0.5 / -d.z;
  vec3 g = o + d * w;
  if ((vIn.x < vDoor.x || vIn.x > vDoor.y) && (g.x < vDoor.x || g.x > vDoor.y) && abs(g.x) < 1.68 && g.y > 0.0) {
    vec4 s = roomAt(g.xy, 1.0);
    c = mix(c, s.rgb * 0.95, smoothstep(0.35, 0.65, s.a));
  }
  c *= mix(vec3(1.06, 1.0, 0.88), vec3(0.94, 1.0, 1.08), vShop.y);
  float lamp = mix(0.42 + 0.2 * vShop.w, vShop.w > 0.25 ? 1.05 : 0.07, dark);
  totalEmissiveRadiance += c * lamp;
}`)
  }
  m.customProgramCacheKey = () => 'shop window'
  return m
}

/** the little pictures of the signs that stand out from the wall */
const ICON: Record<string, (g: G) => void> = {
  cup: (g) => {
    g.beginPath()
    g.roundRect(56, 84, 100, 86, [6, 6, 34, 34])
    g.fill()
    g.lineWidth = 12
    g.beginPath()
    g.arc(158, 116, 24, -1.4, 1.5)
    g.stroke()
    g.fillRect(44, 182, 130, 11)
    g.lineWidth = 8
    for (const x of [84, 108, 132]) g.beginPath(), g.moveTo(x, 70), g.bezierCurveTo(x - 14, 56, x + 14, 48, x, 34), g.stroke()
  },
  scissors: (g) => {
    g.lineWidth = 13
    for (const x of [78, 162]) g.beginPath(), g.arc(x, 180, 24, 0, 7), g.stroke()
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(90, 158), g.lineTo(160, 36), g.moveTo(150, 158), g.lineTo(80, 36)
    g.stroke()
  },
  basket: (g) => {
    g.beginPath()
    g.moveTo(40, 106), g.lineTo(200, 106), g.lineTo(178, 196), g.lineTo(62, 196)
    g.fill()
    g.lineWidth = 11
    g.beginPath()
    g.moveTo(76, 104), g.lineTo(112, 44), g.moveTo(164, 104), g.lineTo(128, 44)
    g.stroke()
  },
  hanger: (g) => {
    g.lineWidth = 12
    g.lineJoin = 'round'
    g.beginPath()
    g.moveTo(120, 98), g.lineTo(206, 166), g.lineTo(34, 166), g.closePath(), g.moveTo(120, 98), g.lineTo(120, 84), g.arc(120, 64, 20, 1.57, -2.9, true)
    g.stroke()
  },
  cross: (g) => (g.fillRect(94, 40, 52, 160), g.fillRect(40, 94, 160, 52)),
  book: (g) => {
    g.beginPath()
    g.moveTo(120, 74), g.quadraticCurveTo(80, 46, 34, 62), g.lineTo(34, 178), g.quadraticCurveTo(80, 164, 120, 190), g.quadraticCurveTo(160, 164, 206, 178), g.lineTo(206, 62), g.quadraticCurveTo(160, 46, 120, 74)
    g.fill()
  },
}
const SIGN: Record<string, [string, string]> = { 'קפה ואוכל': ['cup', '#2B2623'], גלידה: ['cup', '#C2557A'], מאפייה: ['cup', '#8E5A2B'], מספרה: ['scissors', '#23272A'], סופר: ['basket', '#B3261E'], מכולת: ['basket', '#2F6A45'], מזון: ['basket', '#2F6A45'], בגדים: ['hanger', '#2F3E55'], 'בית מרקחת': ['cross', '#1E8A4C'], ספרים: ['book', '#24476B'], מכבסה: ['hanger', '#3E7CB1'] }
/** the boards over the windows: the ground, the letters */
const BOARDS: [string, string][] = [['#F3F0E6', '#22272B'], ['#1F2A33', '#F5F1E4'], ['#B3261E', '#FFFFFF'], ['#22613F', '#FBF7E8'], ['#E9C23C', '#2A2118'], ['#24508C', '#FFFFFF'], ['#5B4030', '#F2E3C4'], ['#F6F5F1', '#B3261E'], ['#F3F0E6', '#24508C'], ['#2A2A2A', '#E9C23C']]
const TRADE: Record<string, number[]> = { food: [1, 6, 0, 2, 9, 3], grocery: [2, 3, 4, 5, 7], shop: [0, 1, 5, 8, 9, 6], care: [0, 8, 5, 1], service: [5, 8, 0] }
const CLOTHS: Record<string, string[]> = { food: ['#8C2F2A', '#2E4A3C', '#C9B48E', '#1F2A33'], grocery: ['#2F6A45', '#B3261E', '#D98424'], shop: ['#2F3E55', '#C9B48E', '#6A6F72', '#7A3B3B'], care: ['#5C7F92', '#C9B48E', '#8A8F92'], service: ['#24508C', '#6A6F72'] }

export function shops(group: THREE.Group, fronts: Front[], path: P2[], small: boolean, many: (g: THREE.BufferGeometry, list: THREE.Matrix4[], colours?: THREE.Color[]) => void, free: (p: P2, room: number) => boolean): { solid: P2[]; tables: THREE.Matrix4[] } {
  // where the walk passes comes first, in case the sheet is full
  const d = (m: THREE.Matrix4) => onLine([m.elements[12], m.elements[14]], path).d
  const walls = fronts.filter((f) => !f.alone)
  const shut = (f: Front) => f.group !== 'food' && f.says !== 'סופר' && roll(f.n * 3.3 + 7) < (f.says === 'חנות' ? 0.24 : 0.07)
  const open = walls.filter((f) => !shut(f))
  const shape = (f: Front) => (f.group === 'food' ? pick([2, 0, 1], f.n + 0.4) : Math.floor(roll(f.n + 0.4) * 4))
  const FRAME = ['#E9E9E4', '#B4B8B9', '#2E3234', '#2E3234', '#6B4A33', '#3C5A4C', '#B4B8B9'].map((c) => new THREE.Color(c))
  FRONTS.forEach((g, i) => {
    const mine = open.filter((f) => shape(f) === i)
    many(g(), mine.map((f) => f.m), mine.map((f) => pick(FRAME, f.n + 0.9)))
  })
  many(shutter(), walls.filter(shut).map((f) => f.m), walls.filter(shut).map((f) => pick(['#B9BCBA', '#8FA0A8', '#C9BFA8', '#6E8077'].map((c) => new THREE.Color(c)), f.n)))
  if (open.length) {
    const g = new THREE.PlaneGeometry(3.2, 2.38).translate(0, 1.24, 0.035)
    const each = (f: (o: Front) => number[], n: number) => new THREE.InstancedBufferAttribute(new Float32Array(open.flatMap(f)), n)
    g.setAttribute('away', each(() => [0.55], 1))
    g.setAttribute('shop', each((f) => [ROOMS.indexOf(OF[f.says] ?? 'goods'), roll(f.n + 0.21), roll(f.n + 0.31), roll(f.n + 0.41)], 4))
    g.setAttribute('door', each((f) => DOORS[shape(f)], 2))
    const o = new THREE.InstancedMesh(g, windowSkin(small), open.length)
    open.forEach((f, i) => o.setMatrixAt(i, f.m))
    o.frustumCulled = false
    o.receiveShadow = true
    o.name = 'shop windows'
    group.add(o)
  }

  // ---- the boards, the cloths over the windows and the little signs
  const album = new Album(2048, small ? 0.5 : 1)
  const [told, cloth, metal] = [new Heap(), new Heap(), new Heap()]
  const night: number[] = []
  const print = (box: Box | null, at: THREE.Matrix4, w: number, h: number, thick: number, edge: string, glow: number, both = false) => {
    if (!box) return
    const { face, back, edge: rim } = cut(RECT)
    const m = at.clone().multiply(new THREE.Matrix4().makeScale(w / 2, h / 2, thick))
    const uv = (x: number, y: number): [number, number] => [box[0] + ((x + 1) / 2) * (box[2] - box[0]), box[1] + ((y + 1) / 2) * (box[3] - box[1])]
    const n = told.p.length / 3
    told.put(face, m, new THREE.Color('#fff'), uv)
    if (both) told.put(face, m.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI)).multiply(new THREE.Matrix4().makeTranslation(0, 0, -1)), new THREE.Color('#fff'), uv)
    else metal.put(back, m, new THREE.Color(edge))
    metal.put(rim, m, new THREE.Color(edge))
    for (let i = n; i < told.p.length / 3; i++) night.push(glow)
  }
  const quad = (at: THREE.Matrix4, points: number[][], colour: THREE.Color) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3))
    g.setIndex([0, 1, 2, 0, 2, 3])
    g.computeVertexNormals()
    cloth.put(g, at, colour)
  }
  const near = [...fronts].sort((a, b) => d(a.m) - d(b.m))
  for (const f of near) {
    const [i, high] = [f.n, f.alone ? 2.9 : 2.805]
    const at = f.alone ? f.m : f.m.clone()
    const all = TRADE[f.group] ?? TRADE.shop
    const [back, ink] = f.alone ? ['#F3F0E6', '#2F5A46'] : BOARDS[all[Math.floor(roll(i + 0.15) * all.length)]]
    const title = f.name ?? f.says
    const box = album.add(`${title} ${back} ${ink}`, 400, 58, (g, w, h) => {
      g.fillStyle = back
      g.fillRect(-2, -2, w + 4, h + 4)
      g.fillStyle = ink
      g.direction = /[א-ת]/.test(title) ? 'rtl' : 'ltr'
      g.textAlign = 'center'
      let s = 45
      do g.font = `700 ${s}px Heebo, "Arial Hebrew", sans-serif`
      while (g.measureText(title).width > w - 40 && (s -= 2) > 16)
      g.fillText(title, w / 2, h / 2 + s * 0.34)
    }) ?? album.add(`${f.says} ${BOARDS[all[0]].join(' ')}`, 400, 58, () => {})
    const full = f.alone || roll(i + 0.35) > 0.3
    print(box, at.clone().multiply(placed(0, high, f.alone ? 1.86 : 0)), full ? 3.24 : 2.5, full ? 0.4 : 0.34, f.alone ? 0.05 : 0.17, back, 0.95)
    if (f.alone) continue
    const icon = SIGN[f.says]
    const kind = roll(i + 0.75)
    const bare = kind > (f.group === 'food' ? 0.85 : 0.6)
    if (icon && (bare || roll(i + 0.55) > 0.7)) {
      const b = album.add(`icon ${icon.join()}`, 240, 240, (g) => {
        g.fillStyle = icon[1]
        g.fillRect(-2, -2, 244, 244)
        g.strokeStyle = g.fillStyle = '#FFFFFF'
        ICON[icon[0]](g)
      })
      const side = roll(i + 0.6) > 0.5 ? 1 : -1
      print(b, at.clone().multiply(placed(side * 1.68, 2.74, 0.47, Math.PI / 2)).multiply(placed(0, 0, -0.05)), 0.52, 0.52, 0.1, icon[1], 0.95, true)
      metal.put(new THREE.BoxGeometry(0.03, 0.03, 0.5), at.clone().multiply(placed(side * 1.68, 2.9, 0.2)), new THREE.Color('#3A3E40'))
    }
    // a cloth against the sun, on arms; some shops have none
    if (bare) continue
    const colour = new THREE.Color(pick(CLOTHS[f.group] ?? CLOTHS.shop, i + 0.8))
    const cream = new THREE.Color('#EFE9DA')
    const reach = 0.9 + roll(i + 0.85) * 0.5
    const [y0, y1] = [2.57, 2.57 - reach * 0.36]
    const striped = kind < 0.25
    const n = striped ? 15 : 1
    for (let j = 0; j < n; j++) {
      const [x0, x1] = [-1.62 + (j / n) * 3.24, -1.62 + ((j + 1) / n) * 3.24]
      const c = striped && j % 2 ? cream : colour
      quad(at, [[x0, y1, reach], [x1, y1, reach], [x1, y0, 0.25], [x0, y0, 0.25]], c)
      quad(at, [[x0, y1 - 0.2, reach + 0.01], [x1, y1 - 0.2, reach + 0.01], [x1, y1, reach], [x0, y1, reach]], c)
    }
    for (const x of [-1.6, 1.6]) metal.put(new THREE.BoxGeometry(0.03, 0.03, reach), at.clone().multiply(placed(x, y1 + 0.02, reach / 2)), new THREE.Color('#C9C9C2'))
    metal.put(new THREE.BoxGeometry(3.24, 0.05, 0.05), at.clone().multiply(placed(0, y1, reach)), new THREE.Color('#C9C9C2'))
  }
  sheen(group, told, album, night, true)
  sheen(group, metal, null, null, false)
  sheen(group, cloth, null, null, false, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 }))
  many(kiosk(), fronts.filter((f) => f.alone).map((f) => f.m))

  // ---- what they put out on the pavement
  const on = (test: (f: Front) => boolean, z: number, room = 0.4) => walls.filter((f) => test(f) && !shut(f)).filter(({ m }) => {
    const o = new THREE.Vector3(0, 0, z).applyMatrix4(m)
    return free([o.x, o.z], room)
  })
  many(MODELS.crates(), on((f) => f.says === 'ירקות ופירות' || (f.says === 'מכולת' && roll(f.n) > 0.5), 0.5).map((f) => f.m.clone().multiply(placed(DOORS[shape(f)][0] > 0 ? -0.55 : 0.55, 0, 0.05))))
  many(MODELS.flowers(), on((f) => f.says === 'פרחים', 0.6).map((f) => f.m))
  const spots = on((f) => ['קפה ואוכל', 'גלידה', 'מאפייה', 'מזנון'].includes(f.says) && roll(f.n + 0.2) > 0.18, 1.1).flatMap((f) => [-0.95, 0.95].map((x) => ({ f, x })))
  const tables = spots.filter(({ f, x }) => { const o = new THREE.Vector3(x, 0, 1.1).applyMatrix4(f.m); return free([o.x, o.z], 0.45) }).map(({ f, x }) => f.m.clone().multiply(placed(x, 0, 1.05, (roll(f.n + x) - 0.5) * 0.5)))
  many(MODELS.cafe(), tables)
  // and where the pavement is broad, a second row under a sunshade
  const shades = on((f) => f.says === 'קפה ואוכל' && roll(f.n + 0.3) > 0.3, 3.1, 1.3).filter(({ m }) => { const o = new THREE.Vector3(0, 0, 2.3).applyMatrix4(m); return free([o.x, o.z], 0.3) }).map(({ m }) => m.clone().multiply(placed(0, 0, 3.0)))
  many(MODELS.shade(), shades)
  const second = shades.flatMap((m) => [-0.85, 0.85].map((x) => m.clone().multiply(placed(x, 0, 0.35, x))))
  many(MODELS.cafe(), second)
  const flat = (m: THREE.Matrix4): P2 => [m.elements[12], m.elements[14]]
  return { solid: [...tables.map(flat), ...second.map(flat), ...fronts.flatMap(({ m }) => [-1.3, 0, 1.3].map((x): P2 => { const o = new THREE.Vector3(x, 0, 0.7).applyMatrix4(m); return [o.x, o.z] }))], tables }
}

