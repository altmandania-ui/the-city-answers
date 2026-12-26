// The hour. The sun stands where it stands in Tel Aviv on the first day of school, the first of September, and the colours follow it.
import * as THREE from 'three'
import { bend } from './fold'
import { SUN } from './sky'

const RAD = Math.PI / 180
const [LAT, TILT, NOON] = [32.08 * RAD, 8.4 * RAD, 12.68]
/** east, up and south, as in the street */
export function sunAt(hour: number) {
  const h = (hour - NOON) * 15 * RAD
  const up = Math.sin(LAT) * Math.sin(TILT) + Math.cos(LAT) * Math.cos(TILT) * Math.cos(h)
  const north = Math.cos(LAT) * Math.sin(TILT) - Math.sin(LAT) * Math.cos(TILT) * Math.cos(h)
  return new THREE.Vector3(-Math.cos(TILT) * Math.sin(h), up, -north)
}
const MOON = new THREE.Vector3(0.52, 0.72, 0.46).normalize()

type Hue = { at: number; top: string; mid: string; haze: string; cloud: string; above: string; below: string; fill: number; sun: string; shine: number }
/** by the height of the sun over the roofs, in degrees */
const HUES: Hue[] = [
  { at: -11, top: '#0A1030', mid: '#18244F', haze: '#2F3B6B', cloud: '#2B3766', above: '#93A8EC', below: '#6A5F86', fill: 1.35, sun: '#A9BEFF', shine: 0.75 },
  { at: -4, top: '#24346F', mid: '#6C5F96', haze: '#D98A78', cloud: '#B07A92', above: '#A9A4DA', below: '#A97F84', fill: 1.4, sun: '#FF8A55', shine: 0 },
  { at: 3, top: '#3F6BB0', mid: '#A9A9C6', haze: '#F2BE98', cloud: '#FFC7A0', above: '#B4C2EA', below: '#D9AE8C', fill: 1.35, sun: '#FFA263', shine: 3.2 },
  // the sun is many times stronger than the sky: what lies in shade is cool and dark, the haze far off is pale and bluish
  { at: 18, top: '#3672BE', mid: '#82B1DF', haze: '#CFDCE6', cloud: '#FFF9F0', above: '#CBD6E6', below: '#CDAE86', fill: 1.12, sun: '#FFDDB0', shine: 7.2 },
  { at: 40, top: '#3F7FC8', mid: '#88B8E2', haze: '#D3DFE8', cloud: '#FFFFFF', above: '#D8E0EA', below: '#CDBC9F', fill: 1.25, sun: '#FFF1DC', shine: 4.5 },
]
const soft = (a: number, b: number, v: number) => ((k) => k * k * (3 - 2 * k))(Math.min(1, Math.max(0, (v - a) / (b - a))))

export type Air = { top: THREE.Color; mid: THREE.Color; haze: THREE.Color; cloud: THREE.Color; above: THREE.Color; below: THREE.Color; sun: THREE.Color; fill: number; shine: number; night: number; day: number }
export const air: Air = { top: new THREE.Color(), mid: new THREE.Color(), haze: new THREE.Color(), cloud: new THREE.Color(), above: new THREE.Color(), below: new THREE.Color(), sun: new THREE.Color(), fill: 2, shine: 3, night: 0, day: 1 }
export function setHour(hour: number) {
  const s = sunAt(hour)
  const high = Math.asin(s.y) / RAD
  const i = Math.max(0, HUES.findIndex((_, j) => j === HUES.length - 2 || high < HUES[j + 1].at))
  const [a, b] = [HUES[i], HUES[i + 1]]
  const k = Math.min(1, Math.max(0, (high - a.at) / (b.at - a.at)))
  const second = new THREE.Color()
  for (const of of ['top', 'mid', 'haze', 'cloud', 'above', 'below', 'sun'] as const) air[of].set(a[of]).lerp(second.set(b[of]), k)
  air.fill = a.fill + (b.fill - a.fill) * k
  air.shine = a.shine + (b.shine - a.shine) * k
  air.night = 1 - soft(-5, 5, high)
  air.day = soft(-6, 20, high)
  bend.night.value = air.night
  // after the sun, the moon. A light from under the ground lights nothing, and one along it has no end to its shadows.
  if (high > -4) SUN.copy(s).setY(Math.max(s.y, 0.09)).normalize()
  else SUN.copy(MOON)
  return air
}
