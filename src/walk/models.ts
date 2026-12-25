// The ordinary things of a Tel Aviv street, in the same paper and ink. Each stands on y = 0 and faces the road, at +z.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { C, Kit, bake } from './kit'
import { roomLight } from './matter'

const [IRON, GREY] = ['#7C7B78', '#B8B9B7']
const make = (f: (k: Kit) => void) => () => {
  Kit.simple = true
  const k = new Kit()
  f(k)
  Kit.simple = false
  return bake(k)
}
const wheel = (k: Kit, x: number, r: number, thick = 0.022) => {
  k.ring(r, thick, C.dark, x, r, 0)
  k.ball(0.028, GREY, x, r, 0)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI
    k.rod(0.004, [x - Math.cos(a) * r, r - Math.sin(a) * r, 0], [x + Math.cos(a) * r, r + Math.sin(a) * r, 0], GREY)
  }
}
const bicycle = (k: Kit, colour: string) => {
  wheel(k, -0.52, 0.32)
  wheel(k, 0.52, 0.32)
  const r = 0.02
  k.rod(r, [-0.52, 0.32, 0], [-0.18, 0.62, 0], colour)
  k.rod(r, [-0.52, 0.32, 0], [-0.08, 0.3, 0], colour)
  k.rod(r, [-0.2, 0.7, 0], [-0.08, 0.3, 0], colour)
  k.rod(r, [-0.08, 0.3, 0], [0.38, 0.66, 0], colour)
  k.rod(r, [-0.18, 0.62, 0], [0.38, 0.72, 0], colour)
  k.rod(r, [0.36, 0.86, 0], [0.52, 0.32, 0], colour)
  k.rod(0.014, [0.36, 0.9, -0.24], [0.36, 0.9, 0.24], C.dark)
  k.box(0.24, 0.05, 0.12, C.dark, -0.21, 0.72, 0, { ink: false })
}
const lamp = (tall: number, arms: number) => make((k) => {
  k.tube(0.1, 0.5, GREY, 0, 0, 0, { top: 0.075, sides: 10 })
  k.tube(0.06, tall - 0.4, GREY, 0, 0.45, 0, { top: 0.042, sides: 10, ink: false })
  for (let i = 0; i < arms; i++) {
    const s = i ? -1 : 1
    k.rod(0.03, [0, tall - 0.05, 0], [0, tall + 0.18, s * 0.95], GREY)
    k.box(0.2, 0.07, 0.6, C.dark, 0, tall + 0.15, s * 1.15)
    k.box(0.14, 0.02, 0.46, C.glow, 0, tall + 0.13, s * 1.15, { ink: false })
  }
})
export const MODELS = {
  lamp: lamp(5.6, 1),
  'lamp-2': lamp(5.6, 2),
  'lamp-high': lamp(8.4, 1),
  'lamp-high-2': lamp(8.4, 2),
  'lamp-garden': make((k) => {
    k.tube(0.07, 3, C.dark, 0, 0, 0, { top: 0.045, sides: 10 })
    k.ball(0.21, C.glow, 0, 3.17, 0)
    k.tube(0.13, 0.05, C.dark, 0, 3.33, 0)
  }),
  'wall-lamp': make((k) => {
    k.rod(0.02, [0, 0, 0], [0, 0.12, 0.4], C.dark)
    k.box(0.22, 0.09, 0.34, C.dark, 0, 0.08, 0.5)
    k.box(0.16, 0.02, 0.26, C.glow, 0, 0.065, 0.5, { ink: false })
  }),
  wire: make((k) => {
    k.tube(0.13, 8.6, '#A8998A', 0, 0, 0, { top: 0.09, sides: 10 })
    k.box(1.5, 0.09, 0.09, '#A8998A', 0, 8, 0)
    for (const x of [-0.65, 0, 0.65]) k.tube(0.035, 0.13, C.white, x, 8.09, 0, { sides: 8 })
    k.rod(0.025, [0, 6.6, 0], [0, 6.85, 1], GREY)
    k.box(0.18, 0.07, 0.5, C.dark, 0, 6.82, 1.15)
  }),
  hydrant: make((k) => {
    k.tube(0.1, 0.62, '#D9706F', 0, 0, 0, { sides: 14 })
    k.tube(0.13, 0.07, '#C9605F', 0, 0.5, 0, { sides: 14 })
    k.ball(0.1, '#D9706F', 0, 0.62, 0)
    k.rod(0.055, [-0.19, 0.4, 0], [0.19, 0.4, 0], '#C9605F')
    k.rod(0.06, [0, 0.3, 0], [0, 0.3, 0.17], '#C9605F')
  }),
  stop: make((k) => {
    // the shelter: a roof, a glass back, a bench, and the poster at its side
    for (const x of [-1.7, 1.7]) k.box(0.08, 2.45, 0.08, C.dark, x, 0, -0.55)
    k.box(3.9, 0.09, 1.5, C.dark, 0, 2.45, -0.1)
    k.box(3.3, 1.7, 0.03, '#D9E5E4', 0, 0.45, -0.57)
    k.box(2, 0.06, 0.36, C.wood, -0.35, 0.44, -0.32)
    for (const x of [-1.15, 0.45]) k.box(0.06, 0.44, 0.3, C.dark, x, 0, -0.32)
    k.box(0.1, 1.95, 1.15, C.white, 1.85, 0.3, 0)
    k.box(0.12, 1.5, 0.9, C.green, 1.85, 0.55, 0)
    // the sign
    k.tube(0.035, 2.9, C.dark, -2.35, 0, 0.35, { sides: 10 })
    k.box(0.05, 0.62, 0.5, C.yellow, -2.35, 2.25, 0.35)
  }),
  bikes: make((k) => {
    k.box(3.4, 0.05, 0.5, C.stone, 0, 0, -0.25)
    k.box(0.4, 1.9, 0.16, C.leaf, -1.95, 0, -0.25)
    for (let i = 0; i < 4; i++) {
      const one = new Kit()
      bicycle(one, i % 2 ? '#8FB59A' : '#7FA88C')
      one.group.position.set(-1.2 + i * 0.8, 0.03, 0.3)
      one.group.rotation.y = Math.PI / 2 - 0.25
      k.box(0.12, 0.62, 0.1, GREY, -1.2 + i * 0.8, 0.05, -0.3)
      k.add(one.group)
    }
  }),
  scooter: make((k) => {
    for (const x of [-1.05, 1.05]) k.box(0.05, 0.01, 1.5, C.white, x, 0.035, 0, { ink: false, round: 0 })
    for (let i = 0; i < 3; i++) {
      const [x, c] = [-0.65 + i * 0.62, [C.leaf, C.red, C.dark][i]]
      k.box(0.13, 0.05, 0.85, C.dark, x, 0.1, 0)
      k.rod(0.022, [x, 0.12, 0.42], [x, 1.1, 0.33], c)
      k.rod(0.016, [x - 0.2, 1.1, 0.33], [x + 0.2, 1.1, 0.33], C.dark)
      for (const z of [-0.42, 0.46]) k.solid(new THREE.CylinderGeometry(0.1, 0.1, 0.045, 16).rotateZ(Math.PI / 2), C.dark, [x, 0.1, z], { ink: false })
    }
  }),
  moto: make((k) => {
    // seen from the side it runs along z
    for (const z of [-0.6, 0.6]) k.solid(new THREE.CylinderGeometry(0.25, 0.25, 0.13, 20).rotateZ(Math.PI / 2), C.dark, [0, 0.25, z], { ink: false })
    k.box(0.32, 0.36, 0.75, '#C9CDD2', 0, 0.3, -0.4, { round: 0.1 })
    k.box(0.27, 0.13, 0.72, C.dark, 0, 0.66, -0.3, { round: 0.055 })
    k.box(0.3, 0.07, 0.5, IRON, 0, 0.27, 0.2)
    k.box(0.34, 0.62, 0.13, '#C9CDD2', 0, 0.34, 0.5, { round: 0.06 }).rotation.x = -0.18
    k.rod(0.018, [-0.32, 1.02, 0.42], [0.32, 1.02, 0.42], C.dark)
    k.box(0.36, 0.3, 0.36, C.dark, 0, 0.78, -0.75, { round: 0.05 })
  }),
  recycling: make((k) => {
    for (const [x, c] of [[-0.62, '#E8B27C'], [0.62, C.leaf]] as const) {
      k.box(1.08, 1.25, 0.95, c, x, 0.08, 0, { round: 0.12 })
      k.box(0.98, 0.16, 0.85, IRON, x, 1.3, 0, { round: 0.07 })
      k.tube(0.13, 0.03, C.dark, x, 0, 0)
      k.disc(0.15, 0.15, C.dark, x, 1, 0.47)
    }
  }),
  board: make((k) => {
    for (const x of [-0.85, 0.85]) k.box(0.07, 2.2, 0.07, C.dark, x, 0, 0)
    k.box(1.8, 1.35, 0.06, C.stone, 0, 0.75, 0)
    k.box(1.95, 0.07, 0.22, C.dark, 0, 2.18, 0.03)
    ;[[-0.6, 1.5, 0.42, 0.52, C.yellow], [-0.1, 1.42, 0.4, 0.58, C.white], [0.45, 1.52, 0.5, 0.4, C.red], [-0.5, 0.95, 0.5, 0.42, C.green], [0.1, 0.88, 0.36, 0.44, '#A9B5C6'], [0.55, 0.92, 0.34, 0.5, C.white]].forEach(([x, y, w, h, c]) => k.box(w as number, h as number, 0.012, c as string, x as number, y as number - 0.02, 0.035, { round: 0 }))
  }),
  toilet: make((k) => {
    k.box(2.6, 2.5, 1.9, C.stone, 0, 0, -0.3, { round: 0.12 })
    k.box(2.75, 0.12, 2.05, C.leaf, 0, 2.5, -0.3)
    k.box(0.9, 2, 0.05, C.leaf, 0.5, 0.08, 0.67)
    k.disc(0.13, 0.13, C.white, -0.6, 1.65, 0.67)
  }),
  water: make((k) => {
    k.box(0.36, 0.86, 0.36, GREY, 0, 0, 0, { round: 0.05 })
    k.tube(0.21, 0.07, '#CFE0E6', 0, 0.86, 0)
    k.rod(0.018, [0, 0.93, -0.12], [0, 1.03, -0.03], IRON)
  }),
  sculpture: make((k) => {
    k.box(1, 0.55, 1, C.stone, 0, 0, 0)
    k.solid(new THREE.TorusKnotGeometry(0.42, 0.1, 60, 8, 2, 3), C.bronze, [0, 1.35, 0], { ink: false })
    k.tube(0.05, 0.4, C.bronze, 0, 0.55, 0)
  }),
  monument: make((k) => {
    k.box(1.7, 0.18, 0.9, C.stone, 0, 0, 0)
    k.box(1.15, 1.55, 0.26, '#D8D1C4', 0, 0.18, 0)
    k.box(0.75, 0.42, 0.02, C.dark, 0, 0.95, 0.135)
  }),
  fitness: make((k) => {
    k.box(2.6, 0.03, 1.8, '#D8CFC0', 0, 0, 0)
    for (const x of [-0.7, 0.7]) {
      k.tube(0.05, 1.7, C.yellow, x, 0, 0, { sides: 10 })
      k.rod(0.03, [x - 0.3, 1.5, 0.1], [x + 0.3, 1.5, 0.1], C.dark)
      k.rod(0.025, [x, 1.2, 0], [x + 0.22, 0.25, 0.25], C.red)
      k.rod(0.025, [x, 1.2, 0], [x - 0.22, 0.25, -0.25], C.red)
    }
  }),
  cats: make((k) => {
    k.box(0.9, 0.5, 0.5, C.wood, 0, 0.08, 0)
    k.box(1.05, 0.05, 0.65, C.leaf, 0, 0.6, 0).rotation.x = 0.12
    k.disc(0.15, 0.17, C.dark, -0.18, 0.3, 0.25)
    for (const x of [0.6, 0.85]) k.tube(0.09, 0.05, C.red, x, 0, 0.2, { sides: 16 })
  }),
  shelter: make((k) => {
    k.box(2.4, 2.15, 3, C.stone, 0, 0, -0.4)
    k.box(1.1, 1.85, 0.05, IRON, 0, 0.05, 1.12)
    k.box(2.55, 0.12, 3.2, '#D8D1C4', 0, 2.15, -0.4)
  }),
  bench: make((k) => {
    for (let i = 0; i < 4; i++) k.box(1.8, 0.04, 0.1, C.wood, 0, 0.42, -0.17 + i * 0.12)
    for (let i = 0; i < 2; i++) k.box(1.8, 0.1, 0.035, C.wood, 0, 0.62 + i * 0.15, -0.27)
    for (const x of [-0.7, 0.7]) k.box(0.05, 0.44, 0.44, C.dark, x, 0, 0), k.box(0.05, 0.5, 0.05, C.dark, x, 0.4, -0.3)
  }),
  bollard: make((k) => {
    k.tube(0.075, 0.72, C.dark, 0, 0, 0, { sides: 14 })
    k.ball(0.075, C.dark, 0, 0.72, 0)
  }),
  light: make((k) => {
    k.tube(0.065, 3.3, GREY, 0, 0, 0, { sides: 10 })
    k.box(0.32, 0.92, 0.22, C.dark, 0, 2.45, 0.08)
  }),
  // the one for people walking: it looks over the road, at whoever comes from the other side
  'walk-light': make((k) => {
    k.tube(0.05, 2.35, GREY, 0, 0, 0, { sides: 10 })
    k.box(0.34, 0.72, 0.2, C.dark, 0, 2.2, 0.06)
    k.box(0.12, 0.2, 0.1, C.yellow, 0, 1.0, 0.07)
  }),
  // ---- shop fronts: on the wall at z = 0, 3.2 m wide
  front: make((k) => {
    k.box(1.9, 1.62, 0.08, C.dark, -0.55, 0.5, 0.03)
    k.box(1.78, 1.5, 0.03, '#D3E2E4', -0.55, 0.56, 0.065, { ink: false })
    k.box(1.78, 0.03, 0.05, C.white, -0.55, 1.15, 0.07, { ink: false })
    ;[C.red, C.yellow, C.green, '#EDC4A2', C.yellow].forEach((c, i) => k.box(0.17, 0.2 + (i % 3) * 0.07, 0.03, c, -1.25 + i * 0.35, 1.18, 0.085, { ink: false }))
    k.box(0.92, 2.12, 0.08, C.dark, 1, 0, 0.03)
    k.box(0.76, 1.95, 0.03, '#C5D6DA', 1, 0.08, 0.065, { ink: false })
    k.box(0.03, 0.4, 0.04, C.white, 0.7, 0.9, 0.09, { ink: false })
    k.box(3.2, 0.5, 0.1, C.white, 0, 2.55, 0.05)
  }),
  crates: make((k) => {
    ;[[-1.25, C.red], [-0.72, C.child], [-0.19, C.leaf], [0.3, C.yellow]].forEach(([x, c]) => {
      k.box(0.5, 0.42, 0.36, C.wood, x as number, 0, 0.42)
      k.box(0.52, 0.16, 0.42, C.wood, x as number, 0.42, 0.44).rotation.x = 0.2
      for (let i = 0; i < 9; i++) k.ball(0.07, c as string, (x as number) - 0.15 + (i % 3) * 0.15, 0.61 - Math.floor(i / 3) * 0.025, 0.31 + Math.floor(i / 3) * 0.13)
    })
  }),
  flowers: make((k) => {
    for (let i = 0; i < 6; i++) {
      const [x, z] = [-1.3 + (i % 3) * 0.42, 0.4 + Math.floor(i / 3) * 0.36]
      k.tube(0.12, 0.3, GREY, x, 0, z, { top: 0.15, sides: 14 })
      for (let j = 0; j < 7; j++) k.ball(0.055, [C.red, C.yellow, C.white, '#B9A9D6', C.child, '#EDA9AD'][i], x + Math.cos(j * 0.9) * 0.1 * (j ? 1 : 0), 0.48 + (j % 3) * 0.05, z + Math.sin(j * 0.9) * 0.1 * (j ? 1 : 0))
      k.ball(0.13, C.leaf, x, 0.36, z)
    }
  }),
  cafe: make((k) => {
    k.tube(0.02, 0.72, C.dark, 0, 0, 0, { sides: 8 })
    k.tube(0.33, 0.03, C.white, 0, 0.72, 0)
    k.tube(0.2, 0.02, C.dark, 0, 0, 0)
    for (const s of [-1, 1]) {
      k.box(0.38, 0.04, 0.38, C.wood, s * 0.62, 0.43, 0)
      k.box(0.04, 0.42, 0.38, C.wood, s * 0.82, 0.45, 0)
      for (const [x, z] of [[0.46, 0.16], [0.46, -0.16], [0.79, 0.16], [0.79, -0.16]]) k.rod(0.013, [s * x, 0, z], [s * x, 0.44, z], C.dark)
    }
  }),
  balcony: make((k) => {
    k.box(2.7, 0.14, 1.15, C.white, 0, -0.14, 0.55)
    k.box(2.7, 0.92, 0.07, C.white, 0, 0, 1.08)
    for (const x of [-1.32, 1.32]) k.box(0.06, 0.92, 1.05, C.white, x, 0, 0.55)
    k.box(1.7, 2.05, 0.04, '#C5D2D4', 0, 0, 0.02)
  }),
  'balcony-rail': make((k) => {
    k.box(2.7, 0.14, 1.05, C.white, 0, -0.14, 0.5)
    k.rod(0.022, [-1.32, 0.98, 1], [1.32, 0.98, 1], C.dark)
    for (let i = 0; i < 14; i++) k.rod(0.01, [-1.32 + i * 0.203, 0, 1], [-1.32 + i * 0.203, 0.98, 1], C.dark)
    for (const x of [-1.32, 1.32]) k.rod(0.022, [x, 0.98, 0], [x, 0.98, 1], C.dark)
    k.box(1.7, 2.05, 0.04, '#C5D2D4', 0, 0, 0.02)
    k.ball(0.17, C.leaf, 0.95, 0.42, 0.75)
    k.tube(0.1, 0.27, C.bronze, 0.95, 0, 0.75, { top: 0.13, sides: 12 })
  }),
  boiler: make((k) => {
    // the sun boilers of every roof in the city
    k.solid(new THREE.CylinderGeometry(0.3, 0.3, 1.35, 16).rotateZ(Math.PI / 2), C.white, [0, 1.25, -0.35])
    const p = k.box(1.6, 0.07, 1.5, '#66707E', 0, 0.5, 0.45)
    p.rotation.x = 0.68
    for (const x of [-0.55, 0.55]) k.rod(0.025, [x, 0, -0.35], [x, 1, -0.35], GREY), k.rod(0.025, [x, 0, 0.9], [x, 0.2, 0.9], GREY)
  }),
}
export type ModelName = keyof typeof MODELS

// ---- trees
/** a bent leaf of a palm, with its fingers cut into both sides */
function frond(long: number, wide: number, drop: number) {
  const [p, idx]: number[][] = [[], []]
  const n = 9
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const x = long * Math.sin(t * 1.35) * 0.95
    const y = long * (0.34 * Math.sin(t * 2.2) - drop * t * t)
    const w = wide * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) * (i % 2 ? 1 : 0.62)
    p.push(x, y - w * 0.45, -w, x, y, 0, x, y - w * 0.45, w)
    if (i) for (const o of [0, 1]) idx.push(3 * i - 3 + o, 3 * i - 2 + o, 3 * i + o, 3 * i + o, 3 * i - 2 + o, 3 * i + 1 + o)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
/** the head of a palm, one metre and a bit across for a height of one */
export function palmHead(fan: boolean) {
  const n = fan ? 26 : 19
  return mergeGeometries(Array.from({ length: n }, (_, i) => {
    const up = (i * 0.618) % 1
    return frond(fan ? 1.35 : 2.6, fan ? 0.42 : 0.34, fan ? 0.3 + up * 0.6 : 0.25 + up * 0.55).rotateZ(fan ? 0.9 - up * 1.5 : 0.55 - up * 0.75).rotateY(i * 2.399)
  }))
}
// ---- what moves
/** a value along the car, from its tail to its nose, rounded between the points it is given at */
const along = (points: [number, number][]) => {
  const c = new THREE.SplineCurve(points.map((p) => new THREE.Vector2(...p))).getPoints(points.length * 14)
  return (x: number) => {
    let i = 1
    while (i < c.length - 1 && c[i].x < x) i++
    const [p, q] = [c[i - 1], c[i]]
    return p.y + (q.y - p.y) * Math.min(1, Math.max(0, (x - p.x) / (q.x - p.x || 1)))
  }
}
/**
 * A small town car, 4.24 m long and one unit wide, driving towards +x. Its skin is drawn over ribs, as a shipbuilder would:
 * at every rib the sill, the belly, the belt under the windows and the roof. Windows are the cells of that skin that are glass.
 */
export function carParts() {
  const top = along([[-2.12, 0.62], [-2.06, 0.9], [-1.92, 1.06], [-1.62, 1.36], [-1.2, 1.47], [-0.4, 1.51], [0.3, 1.44], [0.85, 1.17], [1.18, 0.99], [1.65, 0.9], [1.98, 0.77], [2.12, 0.55]])
  const belt = along([[-2.12, 0.6], [-2.06, 0.86], [-1.92, 0.97], [-1, 0.95], [0.4, 0.92], [1.18, 0.9], [1.65, 0.83], [1.98, 0.71], [2.12, 0.53]])
  const half = along([[-2.12, 0.4], [-2.02, 0.455], [-1.6, 0.49], [0, 0.5], [1.4, 0.49], [1.9, 0.445], [2.12, 0.36]])
  const low = along([[-2.12, 0.36], [-1.9, 0.24], [0, 0.21], [1.9, 0.22], [2.12, 0.32]])
  const ribs = [-2.12, -2.08, -2, -1.9, -1.8, -1.68, -1.5, -1.42, -1.1, -0.8, -0.45, -0.37, 0, 0.3, 0.42, 0.62, 0.84, 1.02, 1.18, 1.42, 1.65, 1.84, 1.98, 2.07, 2.12]
  const rows = 11
  const rib = (x: number): [number, number][] => {
    const [t, b, w, l] = [top(x), belt(x), half(x), low(x)]
    const up = Math.max(0, t - b)
    const lean = Math.min(1, up / 0.5) * 0.13
    return [[w * 0.9, l], [w * 0.985, l + 0.1], [w, l + (b - l) * 0.45], [w * 0.99, l + (b - l) * 0.68], [w * 0.955, b - 0.015], [w * 0.925, b + up * 0.06], [w * 0.925 - lean * 0.8, b + up * 0.8], [w * 0.88 - lean * 1.15, b + up * 0.93], [w * 0.7 - lean, t - 0.012], [w * 0.4, t + 0.012], [0, t + 0.018]]
  }
  const pos: number[] = []
  for (const side of [1, -1]) for (const x of ribs) for (const [z, y] of rib(x)) pos.push(x, y, z * side)
  const [paint, pane]: number[][] = [[], []]
  const n = ribs.length
  for (const s of [0, 1]) for (let i = 0; i < n - 1; i++) for (let j = 0; j < rows - 1; j++) {
    const [p, q] = [s * n * rows + i * rows + j, s * n * rows + (i + 1) * rows + j]
    const mid = (ribs[i] + ribs[i + 1]) / 2
    // side windows between their pillars, the windscreen and the rear window
    const door = j === 5 && mid > -1.42 && mid < 0.84 && !(mid > -0.45 && mid < -0.37)
    const screen = j >= 7 && ((mid > 0.42 && mid < 1.02) || (mid > -1.9 && mid < -1.5))
    const quad = [p, q, p + 1, p + 1, q, q + 1]
    ;(door || screen ? pane : paint).push(...(s ? [quad[0], quad[2], quad[1], quad[3], quad[5], quad[4]] : quad))
  }
  // both share the corners, so that light runs over the glass and the metal as one
  const skin = (index: number[]) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex([...paint, ...pane])
    g.computeVertexNormals()
    // the two halves meet along the middle
    const normal = g.getAttribute('normal')
    for (let i = 0; i < pos.length / 3; i++) if (Math.abs(pos[i * 3 + 2]) < 1e-6) {
      const l = Math.hypot(normal.getX(i), normal.getY(i)) || 1
      normal.setXYZ(i, normal.getX(i) / l, normal.getY(i) / l, 0)
    }
    g.setIndex(index)
    return g.toNonIndexed()
  }
  const round = (r: number, wide: number, x: number, sides: number) => new THREE.CylinderGeometry(r, r, wide, sides).rotateX(Math.PI / 2).translate(x, 0.31, 0)
  const bare = (g: THREE.BufferGeometry) => ((g = g.index ? g.toNonIndexed() : g), g.deleteAttribute('uv'), g)
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, turn = 0) => bare(new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z))
  const sides = [-1, 1]
  const wheels = mergeGeometries([
    ...[-1.3, 1.28].flatMap((x) => [bare(round(0.375, 0.996, x, 22)), bare(round(0.31, 1.01, x, 22))]),
    // what is dark: the joints of the doors, the grille, the lower lips
    ...sides.flatMap((k) => [box(0.012, 0.6, 0.004, -0.41, 0.6, k * 0.5), box(0.012, 0.5, 0.004, 0.78, 0.62, k * 0.498), box(0.012, 0.36, 0.004, -1.08, 0.74, k * 0.494), box(2.05, 0.05, 0.012, 0, 0.26, k * 0.484)]),
    box(0.03, 0.12, 0.5, 2.09, 0.43, 0), box(0.03, 0.05, 0.36, 2.105, 0.6, 0), box(0.03, 0.12, 0.62, -2.09, 0.42, 0),
  ])
  const hubs = mergeGeometries([
    ...[-1.3, 1.28].flatMap((x) => [bare(round(0.2, 1.018, x, 16)), ...Array.from({ length: 5 }, (_, i) => bare(new THREE.BoxGeometry(0.05, 0.23, 1.02).translate(0, 0.115, 0).rotateZ((i / 5) * Math.PI * 2).translate(x, 0.31, 0)))]),
    // number plates without a number, and the handles
    box(0.012, 0.09, 0.27, 2.125, 0.45, 0), box(0.012, 0.09, 0.27, -2.125, 0.66, 0),
    ...sides.flatMap((k) => [box(0.13, 0.018, 0.012, -0.22, 0.78, k * 0.5), box(0.13, 0.018, 0.012, -0.95, 0.79, k * 0.497)]),
  ])
  const lights = mergeGeometries(sides.flatMap((k) => [box(0.17, 0.1, 0.12, 1.99, 0.65, k * 0.345, k * 0.55)]))
  const tails = mergeGeometries(sides.flatMap((k) => [box(0.1, 0.24, 0.09, -2.03, 0.83, k * 0.385, -k * 0.35)]))
  const mirrors = sides.map((k) => bare(new THREE.SphereGeometry(0.075, 10, 8).scale(0.8, 0.75, 0.62).translate(0.66, 0.99, k * 0.52)))
  const body = skin(paint)
  return { body: mergeGeometries([body, ...mirrors]), glass: skin(pane), wheels, hubs, lights, tails }
}
/** what a car is made of: lacquer, glass, rubber, metal. The sky lies on the first two. */
export const carSkins = (): Record<'body' | 'glass' | 'wheels' | 'hubs' | 'lights' | 'tails', THREE.Material> => {
  const of = (color: string, roughness: number, metalness: number, envMapIntensity: number) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: roomLight(), envMapIntensity })
  return { body: of('#ffffff', 0.24, 0.1, 0.75), glass: of('#1d242c', 0.05, 0.2, 1.1), wheels: of('#26262a', 0.85, 0, 0.3), hubs: of('#C9CCCB', 0.35, 0.6, 0.8), lights: of('#F4F1E6', 0.1, 0.1, 1), tails: of('#A32A28', 0.18, 0, 0.9) }
}
export const COATS = ['#F4F4F2', '#F4F4F2', '#EDEDEA', '#C3C7CA', '#8D9298', '#55595F', '#2F3237', '#3F5674', '#A03A34', '#D9D2C4'].map((c) => new THREE.Color(c))
/** it drives towards +x */
export const bus = make((k) => {
  k.box(11.4, 2.55, 2.45, C.white, 0, 0.42, 0, { round: 0.2 })
  k.box(11.44, 0.5, 2.48, C.leaf, 0, 0.55, 0, { round: 0.04 })
  for (const z of [-1.23, 1.23]) {
    k.box(10.2, 0.95, 0.03, '#66707E', -0.3, 1.45, z, { ink: false })
    for (let i = 0; i < 7; i++) k.box(0.07, 0.95, 0.045, C.white, -4.6 + i * 1.42, 1.45, z, { ink: false })
    for (const x of [-3.6, 3.7]) k.solid(new THREE.CylinderGeometry(0.48, 0.48, 0.12, 24).rotateX(Math.PI / 2), C.dark, [x, 0.48, z * 0.97], { ink: false }), k.solid(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 16).rotateX(Math.PI / 2), GREY, [x, 0.48, z * 0.97], { ink: false })
  }
  for (const x of [1.2, 4.7]) k.box(1.05, 1.9, 0.05, '#7E8792', x, 0.62, 1.225)
  k.box(0.04, 1.35, 2.1, '#66707E', 5.7, 1.2, 0, { ink: false })
  k.box(0.05, 0.27, 1.5, C.yellow, 5.71, 2.62, 0, { ink: false })
  for (const z of [-0.95, 0.95]) k.box(0.04, 0.16, 0.3, C.glow, 5.71, 0.72, z, { ink: false })
})
export const cycle = make((k) => bicycle(k, C.red))
export const cat = make((k) => {
  const c = '#A8998A'
  k.solid(new THREE.CapsuleGeometry(0.075, 0.13, 5, 12).rotateX(-0.45), c, [0, 0.16, 0], { ink: false })
  k.ball(0.07, c, 0, 0.32, 0.07)
  for (const s of [-1, 1]) k.solid(new THREE.ConeGeometry(0.026, 0.055, 4), c, [s * 0.038, 0.395, 0.065], { ink: false }), k.solid(new THREE.CapsuleGeometry(0.02, 0.13, 4, 8), c, [s * 0.04, 0.09, 0.09], { ink: false })
  k.rod(0.017, [0, 0.06, -0.09], [0.13, 0.05, -0.24], c)
})
/** it walks towards +z */
export const dog = make((k) => {
  const c = '#C9A67C'
  k.solid(new THREE.CapsuleGeometry(0.095, 0.27, 5, 12).rotateX(Math.PI / 2), c, [0, 0.31, 0], { ink: false })
  k.solid(new THREE.SphereGeometry(0.085, 14, 12), c, [0, 0.45, 0.25], { ink: false })
  k.solid(new THREE.CapsuleGeometry(0.036, 0.07, 4, 8).rotateX(Math.PI / 2), c, [0, 0.43, 0.345], { ink: false })
  for (const s of [-1, 1]) {
    k.solid(new THREE.CapsuleGeometry(0.023, 0.06, 4, 8), '#8d6f4d', [s * 0.083, 0.44, 0.23], { ink: false })
    for (const z of [-0.14, 0.14]) k.rod(0.022, [s * 0.055, 0.27, z], [s * 0.055, 0, z], c)
  }
  k.rod(0.016, [0, 0.36, -0.22], [0, 0.55, -0.34], c)
})
