// The figure at the turn, the resident's window and niche, and the folding gate.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { C, Kit, around, inMetres } from '../kit'
import { row, wear, type Worn } from './wear'
import { lit, along } from './parts'
import { bend } from '../fold'
import { weave } from '../matter'
import { blink, owl, plumage } from '../owls'
import type { PropName } from '../props'
import { FLAT } from '../flat'

// ---- what the window, the niche and the gate share
type Spring = { x: number; v: number }
/** a thing with weight on a spring: `stiff` pulls it home, `drag` (0..1 of critical) decides how long it swings */
const pull = (s: Spring, to: number, stiff: number, drag: number, dt: number) => {
  // small steps, so that a slow frame does not throw it off
  const n = Math.max(1, Math.ceil(dt / 0.012))
  for (let i = 0; i < n; i++) (s.v += ((to - s.x) * stiff - s.v * 2 * drag * Math.sqrt(stiff)) * (dt / n)), (s.x += s.v * (dt / n))
  return s.x
}
/** the seconds since the last frame, never a jump */
const clock = () => {
  let was = 0
  return (t: number) => {
    const dt = Math.min(0.05, Math.max(0, t - was))
    was = t
    return dt
  }
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const at3 = (g: THREE.BufferGeometry, x: number, y: number, z: number) => g.translate(x, y, z)
const block = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.004) => at3(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45)), x, y, z)
const pipe = (r: number, h: number, x: number, y: number, z: number, lie: 'x' | 'y' | 'z' = 'y', sides = 18) => {
  const g = new THREE.CylinderGeometry(r, r, h, sides)
  return at3(lie === 'x' ? g.rotateZ(Math.PI / 2) : lie === 'z' ? g.rotateX(Math.PI / 2) : g, x, y, z)
}
/** many still pieces of one matter are one body */
const one = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)))
/** a moulding that runs round an oval: `line` is its section, how far out of the oval and how far forward */
const oval = (rx: number, ry: number, line: [number, number][], n = 96) => {
  const [p, no, uv, ix]: number[][] = [[], [], [], []]
  for (let s = 0; s < line.length - 1; s++) {
    const [[a, za], [b, zb]] = [line[s], line[s + 1]]
    const l = Math.hypot(b - a, zb - za)
    const base = p.length / 3
    for (let i = 0; i <= n; i++) {
      const w = (i / n) * Math.PI * 2
      const [c, d] = [Math.cos(w), Math.sin(w)]
      const m = Math.hypot(c / rx, d / ry)
      const [nx, ny] = [c / rx / m, d / ry / m]
      for (const [o, z] of [[a, za], [b, zb]]) p.push(rx * c + nx * o, ry * d + ny * o, z), no.push((nx * (za - zb)) / l, (ny * (za - zb)) / l, (b - a) / l), uv.push((i / n) * 4, o * 3)
      if (i < n) ix.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(ix)
  g.userData.metres = true
  return g
}
/** wood that was painted: its grain is felt, the colour is the paint's */
const painted = (m: THREE.Mesh, colour: string) => {
  const s = m.material as THREE.MeshStandardMaterial
  s.map = null
  s.color.set(colour).multiplyScalar(0.92)
  s.emissive.set(colour)
  return m
}
/** a soft round spot, for breath on glass and for the shade under what moves */
const spot = () => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d', FLAT)!
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (const [o, a] of [[0, 1], [0.35, 0.8], [0.7, 0.25], [1, 0]]) r.addColorStop(o, `rgba(255,255,255,${a})`)
  g.fillStyle = r
  g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}
const shadeOf = (colour: string, see: number) => new THREE.MeshBasicMaterial({ map: spot(), color: colour, transparent: true, opacity: see, depthWrite: false })

export const CORNER: Record<number, (k: Kit) => void> = {
  // A bronze hedgehog, cast in relief at the height of a child, on the red tiles of the catalog's drawing. Whoever strokes it
  // raises its quills, and the bronze stays bright where hands have passed.
  4(k) {
    k.view = { eye: [0.25, 1.3, 1.3], aim: [0.05, 1.12, -0.7] }
    // the corner of the house, as it is: old render, a plinth, a coping, the rain pipe
    k.setting('wall', () => {
    k.box(3.6, 2.6, 0.22, '#EFE8DA', 0, 0, -0.82, { of: 'plaster', round: 0.012 })
    })
    k.setting('gone', () => {
    k.box(0.22, 2.6, 1.9, '#E9E1D2', -1.71, 0, 0.05, { of: 'plaster', round: 0.012 })
    k.box(3.74, 0.09, 0.34, C.stone, 0, 2.6, -0.82, { of: 'concrete', round: 0.015 })
    k.box(0.34, 0.09, 1.96, C.stone, -1.71, 2.6, 0.06, { of: 'concrete', round: 0.015 })
    k.box(3.36, 0.26, 0.035, '#CFC6B7', 0.08, 0, -0.7, { of: 'concrete', round: 0.01 })
    k.box(0.035, 0.26, 1.7, '#CFC6B7', -1.59, 0, 0.14, { of: 'concrete', round: 0.01 })
    k.tube(0.05, 2.56, '#DAD5CA', 1.62, 0.02, -0.64, { of: 'enamel' })
    for (const y of [0.4, 1.35, 2.3]) k.tube(0.058, 0.035, C.steel, 1.62, y, -0.64, { of: 'steel' })
    })
    // glazed tiles set in the render, each a hair off its neighbours
    const glaze = [C.red, '#D9777E', '#E79BA0', '#CF6B73']
    const tiles = new Map<string, THREE.BufferGeometry[]>()
    for (let r = 0; r < 9; r++) for (let c = 0; c < 13; c++) {
      const [x, y] = [-1.05 + c * 0.172 + (r % 2) * 0.086, 0.48 + r * 0.152]
      const out = Math.hypot((x - 0.02) / 1.06, (y - 1.09) / 0.72) + (((c * 7 + r * 13) % 10) / 10) * 0.24
      if (out > 1.05) continue
      const colour = glaze[(c * 5 + r * 3) % 4]
      const g = new RoundedBoxGeometry(0.164, 0.144, 0.022, 2, 0.006).rotateY((((c * 11 + r) % 5) - 2) * 0.006).translate(x, y, -0.704 + ((c + r * 3) % 3) * 0.0015)
      tiles.set(colour, [...(tiles.get(colour) ?? []), g])
    }
    for (const [colour, gs] of tiles) k.solid(inMetres(mergeGeometries(gs), 0.9), colour, [0, 0, 0], { of: 'enamel' })

    // ---- the cast
    const [mx, my, back] = [-0.12, 1.1, -0.69]
    const body = new THREE.Group()
    body.position.set(mx, my, back)
    k.add(body)
    const cast = new Kit()
    const bronze = { of: 'bronze' as const, own: true }
    const hump = cast.solid(new THREE.SphereGeometry(1, 48, 32).scale(0.47, 0.35, 0.17), C.bronze, [0, 0, 0], bronze)
    const face = new THREE.Group()
    const head = new Kit()
    // brow, cheek and a snout that turns up at its end
    head.solid(new THREE.SphereGeometry(1, 32, 24).scale(0.2, 0.17, 0.13), '#C79A5F', [0, 0, 0], bronze)
    head.solid(new THREE.LatheGeometry([[0, 0.31], [0.026, 0.305], [0.034, 0.28], [0.036, 0.25], [0.058, 0.17], [0.1, 0.07], [0.13, 0]].map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 32).rotateZ(-Math.PI / 2 - 0.1), '#C79A5F', [0.08, -0.03, 0.01], bronze)
    const nose = head.ball(0.036, '#6B4A28', 0.4, -0.055, 0.01, bronze)
    const eyes = [0.075].map((z) => head.ball(0.021, '#2E2318', 0.115, 0.045, z + 0.035, { of: 'enamel' }))
    head.solid(new THREE.TorusGeometry(0.05, 0.015, 12, 24).scale(1, 1.15, 0.8), '#B98B52', [-0.04, 0.115, 0.085], bronze)
    // the corner of a smile
    head.solid(new THREE.TorusGeometry(0.07, 0.005, 8, 24, 1.3).rotateZ(-2.3), '#6B4A28', [0.17, -0.025, 0.078], bronze)
    face.add(head.group)
    face.position.set(0.4, -0.1, 0.02)
    body.add(cast.group, face)
    for (const x of [-0.22, -0.08, 0.2, 0.33]) cast.solid(new THREE.CapsuleGeometry(0.034, 0.05, 6, 14).rotateZ(Math.PI / 2 - 0.25), '#C79A5F', [x, -0.33 + Math.abs(x) * 0.12, 0.06], bronze)

    // ---- the quills: every one is its own piece, and turns where it is set
    const at: THREE.Vector3[] = []
    const lie: THREE.Quaternion[] = []
    const stand: THREE.Quaternion[] = []
    const UP = new THREE.Vector3(0, 1, 0)
    for (let i = 0; i < 620; i++) {
      const v = 1 - ((i + 0.5) / 620) * 1.0
      const a = i * 2.39996
      const n = new THREE.Vector3(Math.cos(a) * Math.sqrt(1 - v * v), Math.sin(a) * Math.sqrt(1 - v * v), v)
      // the face and the belly are bare
      if (n.x > 0.8 - n.y * 0.25 || n.y < -0.62) continue
      at.push(new THREE.Vector3(n.x * 0.465, n.y * 0.345, n.z * 0.165))
      const out = new THREE.Vector3(n.x / 0.47, n.y / 0.35, n.z / 0.17).normalize()
      const sweep = new THREE.Vector3(-1, n.y * 0.55 + 0.06, 0).projectOnPlane(out).normalize()
      lie.push(new THREE.Quaternion().setFromUnitVectors(UP, sweep.addScaledVector(out, 0.42).normalize()))
      stand.push(new THREE.Quaternion().setFromUnitVectors(UP, out))
    }
    const n = at.length
    const quillOf = k.solid(new THREE.ConeGeometry(0.0125, 0.125, 7).translate(0, 0.055, 0), '#ffffff', [0, -9, 0], bronze)
    k.group.remove(quillOf)
    const quills = new THREE.InstancedMesh(quillOf.geometry, quillOf.material, n)
    quills.castShadow = true
    quills.frustumCulled = false
    body.add(quills)
    const [dull, bright] = [new THREE.Color('#7E5A32'), new THREE.Color('#E9BE78')]
    const lift = new Float32Array(n)
    const want = new Float32Array(n)
    const shone = Float32Array.from({ length: n }, (_, i) => Math.max(0, 0.5 - at[i].distanceTo(new THREE.Vector3(0.02, 0.12, 0.15)) * 1.6))
    const [m4, q, one, tone] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1), new THREE.Color()]
    let was = 0
    let curl = 0
    let fright = 0
    k.ticks.push((t) => {
      const dt = Math.min(0.05, Math.max(0, t - was))
      was = t
      fright = Math.max(0, fright - dt / 2.2)
      curl += ((fright > 0.25 ? 1 : 0) - curl) * (1 - Math.exp(-dt * 9))
      for (let i = 0; i < n; i++) {
        want[i] = Math.max(0, want[i] - dt * 0.75)
        const to = Math.max(want[i], curl)
        lift[i] += (to - lift[i]) * (1 - Math.exp(-dt * (to > lift[i] ? 16 : 3.2)))
        q.slerpQuaternions(lie[i], stand[i], Math.min(1, lift[i]))
        m4.compose(at[i], q, one)
        quills.setMatrixAt(i, m4)
        quills.setColorAt(i, tone.copy(dull).lerp(bright, shone[i]))
      }
      quills.instanceMatrix.needsUpdate = true
      quills.instanceColor!.needsUpdate = true
      // frightened, it draws its face in; stroked, it breathes
      const calm = Math.sin(t * 1.5) * 0.008
      face.position.x = 0.4 - curl * 0.2
      face.scale.setScalar(1 - curl * 0.28)
      hump.scale.set(1 + calm, 1 + calm * 1.6, 1 + calm * 3)
      const blink = t % 4.6 < 0.13 || curl > 0.5 ? 0.12 : 1
      for (const e of eyes) e.scale.y = blink
    })
    let sung = 0
    const stroke = (p: THREE.Vector3) => {
      const [x, y] = [p.x - mx, p.y - my]
      let any = false
      for (let i = 0; i < n; i++) {
        const d = Math.hypot(at[i].x - x, at[i].y - y)
        if (d > 0.17) continue
        any = true
        want[i] = Math.max(want[i], 1.15 - d * 4)
        shone[i] = Math.min(1, shone[i] + (0.17 - d) * 0.35)
      }
      if (any && was - sung > 0.16) (sung = was), k.sound(Math.round((x + 0.5) * 8))
    }
    const poke = (p: THREE.Vector3) => {
      if (Math.hypot(p.x - mx - 0.78, p.y - my + 0.15) < 0.13) (fright = 1), k.sound(0)
      else stroke(p)
    }
    k.hold(body, { plane: 'wall', start: poke, move: stroke })
    k.onTouch.push((p) => k.alone || stroke(p))
    k.hot.push([-0.15, 1.25, -0.45], [nose.position.x + mx + 0.4, my - 0.14, -0.6])
    const a = along([-0.45, -0.1, 0.2, 0.62], -0.1, 1.15, -0.55, { stay: 0.7, side: 0.2 })
    k.play(a.loop, a.keys)
  },
  // The window of a neighbour: a real room behind real glass, and in it the owl of the way, always the same one. Beside it something
  // of the house stands on a little revolving stand, and it is another thing every time. A knock: the lamp is lit, the curtain
  // runs aside, the owl tilts its head, and the stand goes half round.
  5(k) {
    k.view = { eye: [0.16, 1.34, 1.08], aim: [0.14, 1.23, -0.6] }
    const [cy, rx, ry, front, pane] = [1.32, 0.5, 0.63, -0.32, -0.455]
    // the board inside, on which the owl sits: high enough for the eyes of a child and of an owl to meet
    const inner = 0.875

    // ---- the house, as it stands: thick green render with an oval cut through it
    const face = new THREE.Shape([[-1.5, 0], [1.5, 0], [1.5, 2.8], [-1.5, 2.8]].map(([x, y]) => new THREE.Vector2(x, y)))
    face.holes.push(new THREE.Path().absellipse(0, cy, rx + 0.066, ry + 0.066, 0, Math.PI * 2, true))
    k.setting('wall', () => {
    k.solid(new THREE.ExtrudeGeometry(face, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 64 }), C.green, [0, 0, front - 0.208], { of: 'plaster' })
    for (const e of [-1, 1]) k.box(0.16, 2.8, 0.78, C.green, e * 1.42, 0, -0.91, { of: 'plaster', round: 0.01 })
    k.box(2.7, 2.8, 0.05, C.green, 0, 0, -1.275, { of: 'plaster' })
    })
    k.setting('gone', () => {
    k.box(3.14, 0.09, 1.12, C.stone, 0, 2.8, -0.8, { of: 'concrete', round: 0.015 })
    k.box(3.05, 0.24, 0.03, '#CFC6B7', 0, 0, front + 0.015, { of: 'concrete', round: 0.01 })
    k.tube(0.045, 2.74, '#DAD5CA', 1.36, 0.03, front + 0.07, { of: 'enamel' })
    for (const y of [0.45, 1.4, 2.35]) k.tube(0.052, 0.03, C.steel, 1.36, y, front + 0.07, { of: 'steel' })
    // plaster that has seen some winters: under the roof, under the sill, at the foot
    wear(k, [
      ...row('rain', [-1.46, 2.42, front], 2.92, 0.74), ...row('rain', [-0.66, 0.3, front], 1.32, 0.42, { step: 0.33 }), ...row('soil', [-1.46, 0.4, front], 2.92, 0.34, { k: 0.75 }), ...row('soil', [-1.5, 0.12, front + 0.03], 3, 0.23), ...row('hands', [-0.7, 0.74, front], 1.4, 0.34, { k: 0.8 }),
      { m: 'crack', at: [0.56, 2.24, front], w: 0.4, h: 0.62, k: 0.8 }, { m: 'crack', at: [-1.24, 0.42, front], w: 0.3, h: 0.4, k: 0.7 }, { m: 'crack', at: [1.24, 0.5, front], w: -0.24, h: 0.5, k: 0.5 },
      ...[-1.13, 1.13].flatMap((x): Worn[] => [{ m: 'rust', at: [x, 0.5, front], w: 0.09, h: 0.34, k: 0.7 }, { m: 'rain', at: [x, 0.52, front], w: 0.5, h: 0.24, k: 0.8 }]),
      ...[0.45, 1.4, 2.35].map((y): Worn => ({ m: 'rust', at: [1.36, y - 0.09, front + 0.07], w: 0.05, h: 0.18, r: 0.045, k: 0.8 })), { m: 'soil', at: [1.36, 0.15, front + 0.07], w: 0.14, h: 0.24, r: 0.045 }, { m: 'chips', at: [1.36, 0.6, front + 0.07], w: 0.09, h: 0.16, r: 0.045 }, { m: 'chips', at: [1.36, 1, front + 0.07], w: 0.09, h: 0.12, r: 0.045, turn: 0.6 },
      { m: 'rain', at: [1.5, 2.3, -0.9], w: 0.76, h: 0.9, on: 'right' }, { m: 'soil', at: [1.5, 0.2, -0.9], w: 0.76, h: 0.4, on: 'right' },
    ])
    })
    // ---- the frame: a moulding on the render, the reveal, and the casement that holds the glass
    k.solid(oval(rx, ry, [[0.052, -0.13], [0.052, 0.016], [0.062, 0.026], [0.1, 0.026], [0.112, 0.016], [0.118, 0]]), C.white, [0, cy, front], { of: 'enamel' })
    const sash = new THREE.Group()
    sash.position.set(0, cy, pane)
    k.add(sash)
    const sk = new Kit()
    sk.solid(oval(rx, ry, [[-0.012, -0.03], [-0.012, 0.004], [0, 0.012], [0.012, 0.034], [0.036, 0.04], [0.05, 0.034], [0.053, -0.03]]), C.white, [0, 0, 0], { of: 'enamel' })
    const g0 = new THREE.CylinderGeometry(1, 1, 0.006, 72).rotateX(Math.PI / 2).scale(rx, ry, 1)
    const glass = sk.solid(g0, '#D5E2DE', [0, 0, 0], { of: 'glass', see: 0.2, own: true })
    glass.renderOrder = 3
    const shine = glass.material as THREE.MeshStandardMaterial
    // a pane has no colour of its own: only what it gives back
    shine.color.set('#0d1413')
    shine.emissiveIntensity = 0
    shine.envMapIntensity = 0.9
    // two hinges and the latch, where a casement has them
    sk.solid(one([...[-0.28, 0.28].flatMap((y) => [pipe(0.011, 0.075, rx * Math.sqrt(1 - (y / ry) ** 2) + 0.05, y, 0.05), block(0.034, 0.055, 0.006, rx * Math.sqrt(1 - (y / ry) ** 2) + 0.028, y, 0.043)]), block(0.022, 0.085, 0.01, -rx - 0.027, 0, 0.044), pipe(0.008, 0.022, -rx - 0.027, 0.012, 0.055, 'z'), block(0.016, 0.06, 0.012, -rx - 0.027, -0.012, 0.067)]), C.bronze, [0, 0, 0], { of: 'bronze' })
    sash.add(sk.group)
    // two shutters of painted pine, open against the wall: stiles and rails, slats between them, strap hinges and a catch
    const [sw, sh] = [0.56, 1.42]
    for (const e of [-1, 1]) {
      const leaf = new THREE.Group()
      leaf.position.set(e * 0.652, cy, front + 0.026)
      leaf.rotation.y = -e * 0.07
      const lk = new Kit()
      const m = e * (sw / 2 + 0.008)
      const wood: THREE.BufferGeometry[] = [...[-1, 1].map((s) => block(0.07, sh, 0.034, m + s * (sw / 2 - 0.035), 0, 0, 0.005)), ...[[sh / 2 - 0.045, 0.09], [0, 0.075], [-sh / 2 + 0.055, 0.11]].map(([y, h]) => block(sw - 0.136, h, 0.03, m, y, 0, 0.004))]
      for (const [from, to] of [[-sh / 2 + 0.11, -0.0375], [0.0375, sh / 2 - 0.09]]) {
        const n = Math.round((to - from) / 0.052)
        for (let i = 0; i < n; i++) wood.push(at3(new RoundedBoxGeometry(sw - 0.13, 0.05, 0.008, 2, 0.003).rotateX(0.72), m, from + ((i + 0.5) / n) * (to - from), 0))
      }
      const boards = lk.solid(one(wood), '#C9727A', [0, 0, 0], { of: 'wood', own: true })
      painted(boards, '#E2A7A2')
      ;(boards.material as THREE.MeshStandardMaterial).roughness = 0.62
      // the shade between the slats
      lk.box(sw - 0.12, sh - 0.12, 0.004, '#6E3F43', m, -sh / 2 + 0.06, -0.021, { of: 'enamel', round: 0.001 })
      lk.solid(one([-0.52, 0.52].flatMap((y) => [block(0.3, 0.032, 0.005, e * 0.16, y, 0.0195, 0.002), pipe(0.009, 0.06, 0, y, 0.014), ...[0.06, 0.16, 0.28].map((x) => pipe(0.006, 0.004, e * x, y, 0.023, 'z', 10))])), '#4A4541', [0, 0, 0], { of: 'steel' })
      leaf.add(lk.group)
      k.add(leaf)
      k.solid(one([pipe(0.005, 0.05, e * 1.13, cy - sh / 2 - 0.02, front + 0.03, 'z', 10), block(0.012, 0.06, 0.008, e * 1.13, cy - sh / 2 + 0.005, front + 0.056, 0.003)]), '#4A4541', [0, 0, 0], { of: 'steel' })
    }
    // the sill outside: stone, with a drip under its nose
    k.box(1.34, 0.05, 0.24, C.stone, 0, cy - ry - 0.17, front + 0.08, { of: 'concrete', round: 0.012 })
    k.box(1.2, 0.035, 0.16, '#D6CFC3', 0, cy - ry - 0.205, front + 0.06, { of: 'concrete', round: 0.006 })
    const sillY = cy - ry - 0.12
    const outside = k.prop('potted_plant_04', 0.53, sillY, front + 0.1, { size: 0.78, turn: 1.2 })
    k.prop('lambis_shell', -0.5, sillY, front + 0.1, { size: 1.05, turn: 0.5 })

    // ---- the room. Its light is worked out once, corner by corner, from where the lamp hangs; the switch only lets it through
    const lampAt = new THREE.Vector3(0.38, 1.52, -1.06)
    const floor = 0.38
    const body: THREE.BufferGeometry[] = []
    const [vp, vn, vc] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Color()]
    const lay = (g: THREE.BufferGeometry, colour: string, glows = 0) => {
      const o = g.index ? g.toNonIndexed() : g
      const n = o.getAttribute('position').count
      const c = new Float32Array(n * 3)
      const base = new THREE.Color(colour)
      for (let i = 0; i < n; i++) {
        vp.fromBufferAttribute(o.getAttribute('position'), i)
        vn.fromBufferAttribute(o.getAttribute('normal'), i)
        const to = lampAt.clone().sub(vp)
        const d = to.length()
        const shut = Math.min(1, 0.45 + Math.min(vp.y - floor, 1.24 - Math.abs(vp.x), vp.z + 1.25 + 0.12) * 1.6)
        // a shade throws its light up and down, and a softer one through the cloth
        const cone = 0.55 + 0.75 * Math.abs(to.y / d) ** 2
        const l = (0.2 + (0.95 * cone * Math.max(0.12, vn.dot(to) / d)) / (0.35 + d * d * 1.5)) * shut + glows
        vc.copy(base).multiplyScalar(Math.min(1.5, l))
        c.set([vc.r, vc.g * 0.88, vc.b * 0.66], i * 3)
      }
      o.setAttribute('color', new THREE.BufferAttribute(c, 3))
      o.deleteAttribute('uv')
      body.push(o)
    }
    const wallOf = (w: number, h: number, n = 28) => new THREE.PlaneGeometry(w, h, n, n)
    lay(at3(wallOf(2.68, 2.4), 0, floor + 1.2, -1.248), '#EFDDB2')
    for (const e of [-1, 1]) lay(at3(wallOf(0.74, 2.4, 14).rotateY((-e * Math.PI) / 2), e * 1.33, floor + 1.2, -0.89), '#E8D3A4')
    lay(at3(wallOf(2.68, 0.74, 16).rotateX(Math.PI / 2), 0, 2.72, -0.89), '#F4EBD6')
    for (let i = 0; i < 6; i++) lay(at3(wallOf(2.68, 0.118, 10).rotateX(-Math.PI / 2), 0, floor, -1.2 + i * 0.123), ['#A77F55', '#9C754C', '#B08A5F'][i % 3])
    lay(block(2.66, 0.09, 0.016, 0, floor + 0.045, -1.238), '#F7F1E4')
    // wainscot: boards with a rail over them
    for (let i = 0; i < 18; i++) lay(block(0.142, 0.52, 0.012, -1.26 + i * 0.148, floor + 0.34, -1.24, 0.004), '#B9CDB6')
    lay(block(2.66, 0.035, 0.034, 0, floor + 0.61, -1.23), '#F7F1E4')
    // a picture somebody small has drawn, framed
    const [px, py] = [-0.1, 1.62]
    for (const [w, h, x, y] of [[0.44, 0.03, 0, 0.165], [0.44, 0.03, 0, -0.165], [0.03, 0.36, -0.205, 0], [0.03, 0.36, 0.205, 0]]) lay(block(w, h, 0.03, px + x, py + y, -1.23), '#8A5F3C')
    lay(at3(wallOf(0.4, 0.32, 6), px, py, -1.24), '#FDFAF0')
    const drawn = (pts: [number, number][], colour: string, z = -1.237) => lay(at3(new THREE.ShapeGeometry(new THREE.Shape(pts.map((q) => new THREE.Vector2(...q)))), px, py, z), colour)
    drawn([[-0.12, -0.1], [0.02, -0.1], [0.025, 0.01], [-0.115, 0.005]], C.red)
    drawn([[-0.14, 0.005], [0.05, 0.012], [-0.05, 0.09]], '#C2626B')
    drawn([[-0.07, -0.1], [-0.035, -0.1], [-0.035, -0.04], [-0.07, -0.042]], C.yellow, -1.234)
    drawn([[-0.17, -0.11], [0.17, -0.105], [0.17, -0.095], [-0.17, -0.1]], '#7FA581', -1.235)
    lay(at3(new THREE.CircleGeometry(0.028, 20), px + 0.11, py + 0.075, -1.237), '#E8B93C')
    drawn([[0.085, -0.1], [0.1, -0.1], [0.098, -0.03], [0.088, -0.03]], '#8A5F3C', -1.236)
    lay(at3(new THREE.CircleGeometry(0.035, 9), px + 0.093, py - 0.012, -1.235), '#8FB391')
    // a shelf of books on the left
    lay(block(0.62, 0.026, 0.17, -0.78, 1.3, -1.155), '#B98D5E')
    let bx = -1.05
    for (let i = 0; i < 9; i++) {
      const [w, h] = [0.028 + ((i * 7) % 4) * 0.009, 0.17 + ((i * 5) % 4) * 0.018]
      const g = block(w, h, 0.12, 0, h / 2, 0, 0.003)
      if (i === 8) g.rotateZ(0.2), (bx += 0.03)
      lay(at3(g, bx + w / 2, 1.314, -1.17), ['#C2626B', '#7FA581', '#F1E9DA', '#E8C65A', '#8FA0B5', '#D79C75'][(i * 5) % 6])
      bx += w + 0.003
    }
    // the lamp on its little table, and the cup beside it
    const [lx, lz] = [lampAt.x, lampAt.z]
    lay(pipe(0.17, 0.022, lx, 0.93, lz, 'y', 36), '#B98D5E')
    lay(pipe(0.022, 0.52, lx, 0.67, lz), '#A0784D')
    lay(at3(new THREE.CylinderGeometry(0.02, 0.15, 0.03, 28), lx, floor + 0.015, lz), '#A0784D')
    lay(at3(new THREE.LatheGeometry([[0, 0], [0.066, 0], [0.07, 0.012], [0.03, 0.03], [0.055, 0.09], [0.062, 0.14], [0.045, 0.2], [0.016, 0.235], [0.012, 0.46], [0, 0.46]].map(([r, y]) => new THREE.Vector2(r, y)), 32), lx, 0.941, lz), '#7FA581')
    lay(at3(new THREE.LatheGeometry([[0, 0], [0.026, 0], [0.033, 0.07], [0.029, 0.07], [0.022, 0.01], [0, 0.01]].map(([r, y]) => new THREE.Vector2(r, y)), 24), lx - 0.13, 0.941, lz + 0.06), '#F7F1E4')
    // the cushion on the chair
    lay(at3(new RoundedBoxGeometry(0.34, 0.06, 0.3, 4, 0.028), -0.36, 0.735, -0.93), '#C2626B')
    // the board inside the window, on two brackets
    lay(block(1.7, 0.034, 0.27, 0, inner - 0.017, -0.66, 0.008), '#C99A68', 0.16)
    for (const x of [-0.24, 0.24]) lay(block(0.03, 0.12, 0.2, x, inner - 0.094, -0.67, 0.006), '#B98D5E', 0.08)
    const room = new THREE.Mesh(mergeGeometries(body), new THREE.MeshBasicMaterial({ vertexColors: true }))
    k.add(room)
    const shade = k.solid(new THREE.LatheGeometry([[0.165, 0], [0.105, 0.2], [0.102, 0.2], [0.162, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 40), '#F6E3B4', [lx, 1.4, lz], { of: 'cloth', own: true })
    const shadeM = shade.material as THREE.MeshStandardMaterial
    shadeM.side = THREE.DoubleSide
    const chain = new THREE.Group()
    chain.position.set(lx - 0.09, 1.41, lz + 0.09)
    const ck = new Kit()
    ck.solid(one([pipe(0.0022, 0.15, 0, -0.075, 0, 'y', 6), new THREE.SphereGeometry(0.012, 12, 10).translate(0, -0.155, 0).toNonIndexed()]), C.bronze, [0, 0, 0], { of: 'bronze' })
    chain.add(ck.group)
    k.add(chain)

    // whatever was scanned hears about the lamp as well
    const warm: { m: THREE.MeshStandardMaterial; much: number; paint: THREE.Color }[] = []
    const hears = (much: number) => (g: THREE.Group) =>
      g.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return
        o.castShadow = false
        const m = o.material as THREE.MeshStandardMaterial
        m.emissiveMap = m.map
        m.emissive.set('#FFC98A')
        warm.push({ m, much, paint: m.color.clone() })
      })
    k.prop('painted_wooden_chair_01', -0.36, floor, -0.96, { size: 0.74, turn: 0.12, ready: hears(0.5) })

    // ---- the curtain: linen on rings; when it is drawn its folds deepen
    const [cols, rows] = [90, 10]
    const linen = new THREE.PlaneGeometry(1, 1, cols, rows)
    const uv = linen.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 9)
    // like the room, it is lit by what is known of the lamp: the light comes through it, and least where a fold is double
    const threads = new THREE.BufferAttribute(new Float32Array(uv.count * 3), 3)
    linen.setAttribute('color', threads)
    const clothM = new THREE.MeshBasicMaterial({ map: weave(false), vertexColors: true, side: THREE.DoubleSide })
    const cloth = new THREE.Mesh(linen, clothM)
    cloth.position.z = -0.852
    cloth.frustumCulled = false
    k.add(cloth)
    const rail = 2.12
    k.rod(0.011, [-1.2, rail + 0.02, -0.852], [1.2, rail + 0.02, -0.852], C.bronze, { of: 'bronze' })
    const hangs = linen.getAttribute('position') as THREE.BufferAttribute
    const drape = (right: number, swing: number, t: number) => {
      const left = -0.98
      const w = right - left
      const deep = clamp(0.045 / (w + 0.25), 0.016, 0.045)
      for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
        const [u, v] = [c / cols, r / rows]
        const fold = u * Math.PI * 2 * 11 + Math.sin(u * 9) * 0.7
        // the top stops with the rings, the hem comes after it
        const late = v * v * swing * (0.3 + u)
        hangs.setXYZ(r * (cols + 1) + c, left + u * w + late + Math.sin(fold * 2) * deep * 0.12, rail - v * (rail - 0.44), Math.sin(fold) * deep * (0.75 + v * 0.45) + Math.sin(t * 0.9 + u * 5) * 0.004 * v)
        const [hollow, x] = [0.5 - 0.5 * Math.sin(fold), left + u * w]
        // the shade of the lamp stands behind it, and shows as a warm round
        const warmth = Math.exp(-((x - lx) ** 2 + (rail - v * (rail - 0.44) - 1.48) ** 2) / 0.24)
        const l = (0.98 - 0.42 * hollow ** 1.5) * (0.72 + 0.5 * warmth)
        threads.setXYZ(r * (cols + 1) + c, l, l * (0.96 - 0.05 * hollow), l * (0.88 - 0.1 * hollow))
      }
      hangs.needsUpdate = threads.needsUpdate = true
    }

    // ---- the owl, large, on its own round of wood
    const skin = plumage()
    const it = owl(skin, 0.57)
    const [ox, oz] = [-0.125, -0.668]
    it.group.position.set(ox, inner + 0.022, oz)
    k.add(it.group)
    const base = k.solid(new THREE.LatheGeometry([[0, 0], [0.118, 0], [0.124, 0.006], [0.12, 0.014], [0.11, 0.022], [0, 0.022]].map(([r, y]) => new THREE.Vector2(r, y)), 48), '#8A5F3C', [ox, inner, oz], { of: 'wood', own: true })

    // ---- the stand beside it: half round it goes, and a small wall across its middle hides what comes next
    const stand = new THREE.Group()
    const [tx0, tz0] = [0.215, -0.65]
    stand.position.set(tx0, inner, tz0)
    k.add(stand)
    const tk = new Kit()
    const plateM = tk.solid(one([pipe(0.112, 0.012, 0, 0.012, 0, 'y', 48)]), '#B98D5E', [0, 0, 0], { of: 'wood', own: true })
    const arch = new THREE.Shape([new THREE.Vector2(-0.1, 0), new THREE.Vector2(0.1, 0), new THREE.Vector2(0.1, 0.15)])
    arch.absarc(0, 0.15, 0.1, 0, Math.PI, false)
    const backM = tk.solid(new THREE.ExtrudeGeometry(arch, { depth: 0.006, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 28 }).translate(0, 0.018, -0.003), '#F2DFA6', [0, 0, 0], { of: 'enamel', own: true })
    const rimLine = Array.from({ length: 33 }, (_, i) => (i < 4 ? new THREE.Vector3(0.1, 0.018 + i * 0.0375, 0) : i > 28 ? new THREE.Vector3(-0.1, 0.018 + (32 - i) * 0.0375, 0) : new THREE.Vector3(Math.cos(((i - 4) / 24) * Math.PI) * 0.1, 0.168 + Math.sin(((i - 4) / 24) * Math.PI) * 0.1, 0)))
    tk.solid(one([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimLine), 64, 0.0045, 10), pipe(0.03, 0.006, 0, 0.003, 0), new THREE.SphereGeometry(0.011, 14, 10).translate(0, 0.278, 0)]), C.bronze, [0, 0, 0], { of: 'bronze' })
    stand.add(tk.group)
    // what the neighbour has to show. Every one comes when it is needed, and is made to fit
    const THINGS: [PropName, number, number][] = [['rubber_duck_toy', 0.14, 0.5], ['food_pomegranate_01', 0.118, 0], ['watering_can_metal_01', 0.17, 0.5], ['lemon', 0.115, 0.6], ['garden_gnome', 0.22, 0], ['lambis_shell', 0.16, 0.9], ['brass_vase_01', 0.19, 0], ['food_apple_01', 0.115, 0]]
    const kept = new Map<number, THREE.Group>()
    const sides = [0, 1].map((i) => {
      const g = new THREE.Group()
      g.rotation.y = i * Math.PI
      stand.add(g)
      return g
    })
    const show = (side: number, i: number) => {
      let g = kept.get(i)
      if (!g) {
        const [name, size, turn] = THINGS[i]
        const made = (g = new THREE.Group())
        kept.set(i, made)
        const holder = k.prop(name, 0, 0, 0, { turn, ready: (m) => {
          const b = new THREE.Box3().setFromObject(m.children[0])
          const [w, c] = [b.getSize(new THREE.Vector3()), b.getCenter(new THREE.Vector3())]
          // measured where it already stands, with the turns of the house taken out
          m.children[0].updateMatrixWorld()
          const own = new THREE.Box3()
          m.children[0].traverse((o) => {
            if (!(o instanceof THREE.Mesh)) return
            o.geometry.computeBoundingBox()
            const q = new THREE.Matrix4().copy(m.matrixWorld).invert().multiply(o.matrixWorld)
            own.union((o.geometry.boundingBox as THREE.Box3).clone().applyMatrix4(q))
          })
          own.getSize(w), own.getCenter(c)
          const s = size / Math.max(w.y, w.x * 0.9, w.z * 0.9)
          m.scale.setScalar(s)
          // as far from the little wall as it needs
          m.position.set(0, 0.018 - own.min.y * s, 0.012 + (w.z * s) / 2)
          m.children[0].position.x -= c.x
          m.children[0].position.z -= c.z
          hears(0.55)(m)
        } })
        k.group.remove(holder)
        made.add(holder)
      }
      sides[side].clear()
      sides[side].add(g)
    }
    // whoever comes again finds another thing
    const memory = 'haeir-window'
    let turnNow = 0
    try {
      turnNow = (Number(localStorage.getItem(memory)) || 0) % THINGS.length
    } catch { /* a browser that keeps nothing */ }
    const next = () => (turnNow + 1) % THINGS.length
    const keepIt = () => {
      try {
        localStorage.setItem(memory, String(next()))
      } catch { /* the same */ }
    }
    let half = 0
    let changedAt = -99
    show(0, turnNow)
    show(1, next())
    keepIt()
    const goRound = (t: number) => {
      turnNow = next()
      half++
      changedAt = t
      keepIt()
    }

    // ---- what happens
    const tick = clock()
    let [now, knocked, last] = [0, -1, -99]
    const finger = new THREE.Vector3(0, 1.25, pane)
    const [shiver, drawnTo, yaw, pitch, tilt, chainY, swing, spin5, hop5] = [0, 0.62, 0, 0, 0, 0, 0, 0, 0].map((x) => ({ x, v: 0 }) as Spring)
    let [lit1, aimYaw, aimPitch, met, was5, tiltTo, filled] = [0, 0, 0, -99, 0, 0, 0]
    const knock = (p: THREE.Vector3) => {
      finger.copy(p)
      shiver.v += 1.5
      last = now
      if (knocked < 0) knocked = now
      // one thing at a time: the stand first comes to rest
      if (now - changedAt > 1.35) goRound(now + (lit1 < 0.4 ? 0.45 : 0)), (tiltTo = tiltTo > 0 ? -0.3 : 0.34), (hop5.v += 0.5)
      k.sound(4, 'drum')
    }
    k.hold([sash], { plane: 'wall', start: knock, move: (p) => (finger.copy(p), (last = now)) })
    k.onTouch.push((p) => k.alone || (Math.hypot(p.x / rx, (p.y - cy) / ry) < 1.15 && knock(p)))
    let lampOn = false
    const worldLamp = new THREE.Vector3()
    k.ticks.push((t, near) => {
      const dt = tick(t)
      now = t
      // whoever has gone and comes again: something else stands there
      if (near > 0.35 && was5 <= 0.35) {
        if (met > 0 && t - met > 20) goRound(t)
        met = t
      }
      was5 = near
      const since = knocked < 0 ? -1 : t - knocked
      if (knocked >= 0 && t - last > 16) knocked = -1
      const on = since > 0.3
      if (on !== lampOn) (lampOn = on), (chainY.v = -1.1), k.sound(on ? 6 : 2)
      // in the evening somebody is at home: a little of the lamp comes through the linen before anyone knocks
      const night = bend.night.value
      const home = 0.16 + night * 0.36
      lit1 += ((on ? 1 : home) - lit1) * (1 - Math.exp(-dt * (on ? 7 : 4)))
      const flick = lit1
      pull(chainY, 0, 260, 0.16, dt)
      chain.position.y = 1.41 + chainY.x
      chain.rotation.z = chainY.x * 2.2
      const day = 1 - night * 0.72
      ;(room.material as THREE.MeshBasicMaterial).color.setRGB(0.17 * day + flick * 1.25, 0.195 * day + flick * 1.1, 0.225 * day + flick * 0.86)
      shadeM.emissive.set('#FFC46E')
      shadeM.color.setScalar(0.35 * day + flick * 0.5)
      shadeM.emissiveIntensity = 0.03 + flick * 1.15
      clothM.color.setRGB(0.4 * day + flick * 0.85, 0.42 * day + flick * 0.66, 0.44 * day + flick * 0.4)
      for (const w of warm) (w.m.emissiveIntensity = flick * w.much), w.m.color.copy(w.paint).multiplyScalar(0.5 + flick * 0.5)
      for (const [m, c] of [[plateM, '#B98D5E'], [backM, '#F2DFA6'], [base, '#8A5F3C']] as const) {
        const s = (m as THREE.Mesh).material as THREE.MeshStandardMaterial
        s.emissive.set(c)
        s.emissiveIntensity = 0.03 + flick * 0.16
      }
      // the owl hears of the lamp as a body does, from its own side
      skin.lamp.at.value.copy(k.group.localToWorld(worldLamp.set(lx - 0.1, 1.45, lz + 0.35)))
      skin.lamp.much.value = 0.22 + flick * 0.6
      skin.sky((1 - night * 0.8) * 0.5)

      // the glass in its frame
      pull(shiver, 0, 5200, 0.07, dt)
      sash.rotation.y = shiver.x * 0.55
      sash.position.z = pane + shiver.x * 0.12
      shine.opacity = 0.09 - flick * 0.05
      outside.rotation.z = Math.sin(t * 1.4) * 0.012

      // the curtain is drawn by hand: a tug, and its hem swings after it. It stops behind the owl, which stays dark and clear on the lit linen
      const before = drawnTo.x
      pull(drawnTo, since > 0.75 ? 0.03 : 0.62, 26, 0.8, dt)
      pull(swing, clamp(-(drawnTo.x - before) / Math.max(dt, 0.004), -1.2, 1.2) * 0.11, 55, 0.3, dt)
      if (!filled || Math.abs(drawnTo.v) > 0.0005 || Math.abs(swing.v) > 0.0005) drape(drawnTo.x, swing.x, t), (filled = 1)

      // the stand: half round, a little too far, and at rest. What has gone behind the wall is exchanged there
      const go = t >= changedAt ? half : half - 1
      pull(spin5, go * Math.PI, 42, 0.62, dt)
      stand.rotation.y = spin5.x
      if (changedAt > 0 && t - changedAt > 1.25) show(1 - (half % 2), next()), (changedAt = -50)

      // it looks at the finger, and when there is none, at whoever stands before the window; it turns in one go, as owls do
      const busy = t - last < 3.2
      const [hx, hy] = [ox, inner + 0.38]
      const turning = t - changedAt < 1.5 && t >= changedAt && changedAt > 0
      const idle = Math.floor(t / 3.1)
      const [gx, gy] = turning ? [0.9, -0.35] : busy ? [(finger.x - hx) * 1.5, (finger.y - hy) * 1.3] : near > 0.25 ? [0.12 + Math.sin(idle * 2.4) * 0.1, 0.02] : [Math.sin(idle * 2.1) * 0.9, 0.05]
      const [ty, tp] = [clamp(Math.atan2(gx, 0.75), -1.1, 1.1), clamp(-Math.atan2(gy, 0.85), -0.45, 0.45)]
      if (Math.abs(ty - aimYaw) + Math.abs(tp - aimPitch) > 0.09) (aimYaw = ty), (aimPitch = tp)
      pull(yaw, aimYaw, 120, 0.74, dt)
      pull(pitch, aimPitch, 120, 0.8, dt)
      if (t - last > 3.6) tiltTo = 0
      pull(tilt, tiltTo, 70, 0.5, dt)
      pull(hop5, 0, 190, 0.32, dt)
      it.group.position.y = inner + 0.022 + Math.max(0, hop5.x) * 0.4
      const greet = t - met
      it.pose({ yaw: yaw.x, pitch: pitch.x, roll: tilt.x, puff: Math.sin(t * 1.9) * 0.006 + Math.max(0, hop5.x) * 0.5, left: Math.max(0, hop5.x) * 2.2, right: Math.max(0, hop5.x) * 2.2, shut: Math.max(blink(t, 2), greet > 0.5 && greet < 0.68 ? 1 : 0) })
      // its eyes wake when somebody is near, and in the dark they are the first one sees
      skin.eyes.emissiveIntensity = 0.05 + near * 0.16 + flick * 0.14 + night * 0.35
    })
    drape(0.62, 0, 0)

    // ---- where one waits: a seat of concrete, and the yellow cube, which goes where it is pushed
    k.box(1.16, 0.06, 0.34, '#B9B1A4', -0.88, 0, -0.02, { of: 'concrete', round: 0.006 })
    k.box(1.26, 0.36, 0.45, C.stone, -0.88, 0.05, -0.02, { of: 'concrete', round: 0.02 })
    const box = new THREE.Group()
    const kk = new Kit()
    const e = 0.42
    // four boards a side, corner blocks and a hole for the hand
    const boards: THREE.BufferGeometry[] = []
    for (let i = 0; i < 4; i++) {
      const y = 0.012 + (i + 0.5) * (e / 4)
      for (const s of [-1, 1]) boards.push(block(e, e / 4 - 0.004, 0.02, 0, y, s * (e / 2 - 0.01), 0.004), block(0.02, e / 4 - 0.004, e - 0.044, s * (e / 2 - 0.01), y, 0, 0.004))
      boards.push(block(e - 0.044, 0.02, e / 4 - 0.004, 0, e, (i - 1.5) * (e / 4 - 0.008), 0.004))
    }
    painted(kk.solid(one(boards), C.yellow, [0, 0, 0], { of: 'wood', own: true }), '#E9C44F')
    kk.solid(one([-1, 1].flatMap((sx) => [0, 1, 2, 3].map((i) => pipe(0.006, 0.004, sx * (e / 2 - 0.03), 0.012 + (i + 0.5) * (e / 4), e / 2, 'z', 10)))), C.steel, [0, 0, 0], { of: 'steel' })
    kk.box(0.11, 0.032, 0.004, '#6B5430', 0, 0.3, e / 2 - 0.0005, { of: 'wood', round: 0.002 })
    const under = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66).rotateX(-Math.PI / 2), shadeOf(C.dark, 0.4))
    under.position.y = 0.008
    box.add(kk.group, under)
    box.traverse((o) => (o.castShadow = false))
    box.position.set(0.78, 0, 0.1)
    box.rotation.y = 0.3
    k.add(box)
    const off = new THREE.Vector3()
    const aim = box.position.clone()
    const spin = { x: 0.3, v: 0 }
    const [sx, sz] = [{ x: 0.78, v: 0 }, { x: 0.1, v: 0 }]
    let has = false
    k.hold(box, { plane: 'floor', start: (p) => ((has = true), off.copy(box.position).sub(p)), move: (p) => aim.copy(p).add(off), end: () => (has = false) })
    const slide = clock()
    k.ticks.push((t) => {
      const dt = slide(t)
      // from the wall and from the seat it stops
      const tx = clamp(aim.x, aim.z < 0.45 ? 0.02 : -1.3, 1.3)
      const tz = clamp(aim.z, -0.06, 0.8)
      if (has) pull(sx, tx, 60, 1, dt), pull(sz, tz, 60, 1, dt), (spin.v += sx.v * dt * 1.6)
      spin.x += spin.v * dt
      spin.v *= Math.exp(-dt * 6)
      box.position.set(sx.x, 0, sz.x)
      box.rotation.y = spin.x
    })
    k.hot.push([0, 1.3, -0.3])
    k.play(15, [{ t: 0, x: 0.5, z: 1.4 }, { t: 1.3, x: 0.14, z: 0.2, turn: Math.PI }, { t: 2.2, x: 0.14, z: 0.2, turn: Math.PI, do: 'reach', hit: [0.05, 1.12, pane] }, { t: 3, x: 0.14, z: 0.2, turn: Math.PI, do: 'idle' }, { t: 7, x: 0.14, z: 0.2, turn: Math.PI, do: 'reach', hit: [0.02, 1.15, pane] }, { t: 9.5, x: 0.14, z: 0.2, turn: Math.PI, do: 'wave' }, { t: 11.5, x: 0.14, z: 0.2, turn: Math.PI }, { t: 12.6, x: 1.1, z: 1.2, turn: 0 }])
  },
  // The neighbour's niche: a long red counter with a window of steel and tempered glass. Inside, a drum of four rooms stands on a
  // pivot; each keeps one thing of the house on a little turntable. The door slides, the drum clicks round, the thing spins.
  9(k) {
    k.view = { eye: [0.1, 1.29, 0.72], aim: [0.15, 0.97, -0.5] }
    const [wx, wy, ww, wh, front] = [0.12, 0.965, 0.72, 0.47, -0.32]
    const [mid, big] = [-0.8, 0.42]
    const [red, plain] = ['#DC7880', '#979D9B']

    // ---- the counter: enamelled sheets on a frame, a few millimetres of air between them, screwed at their corners
    k.box(3.1, 0.1, 0.84, '#6E6963', 0, 0, -0.8, { of: 'concrete', round: 0.006 })
    const dark: THREE.BufferGeometry[] = [block(1.32, 1.28, 0.02, -0.92, 0.74, front - 0.035), block(1.08, 1.28, 0.02, 1.04, 0.74, front - 0.035), block(0.76, 0.6, 0.02, wx, 0.42, front - 0.035), block(0.76, 0.17, 0.02, wx, 1.3, front - 0.035)]
    k.solid(one(dark), '#3B3633', [0, 0, 0], { of: 'enamel' })
    const sheets: THREE.BufferGeometry[] = []
    const screws: THREE.BufferGeometry[] = []
    const sheet = (x0: number, x1: number, hole = false) => {
      const [y0, y1, r] = [0.11, 1.4, 0.008]
      const s = new THREE.Shape()
      s.moveTo(x0 + r, y0).lineTo(x1 - r, y0).quadraticCurveTo(x1, y0, x1, y0 + r).lineTo(x1, y1 - r).quadraticCurveTo(x1, y1, x1 - r, y1).lineTo(x0 + r, y1).quadraticCurveTo(x0, y1, x0, y1 - r).lineTo(x0, y0 + r).quadraticCurveTo(x0, y0, x0 + r, y0)
      if (hole) s.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => new THREE.Vector2(wx + (a * ww) / 2, wy + (b * wh) / 2))))
      sheets.push(new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelOffset: -0.004, bevelSegments: 3 }).translate(0, 0, front - 0.018))
      for (const x of [x0 + 0.035, x1 - 0.035]) for (const y of [y0 + 0.04, y1 - 0.04]) screws.push(pipe(0.008, 0.005, x, y, front + 0.001, 'z', 12))
    }
    sheet(-1.6, -1.055)
    sheet(-1.05, wx - ww / 2 - 0.063)
    sheet(wx - ww / 2 - 0.058, wx + ww / 2 + 0.058, true)
    sheet(wx + ww / 2 + 0.063, 1.075)
    sheet(1.08, 1.6)
    for (const e of [-1, 1]) sheets.push(block(0.018, 1.29, 0.9, e * 1.591, 0.755, -0.79, 0.006))
    sheets.push(block(3.16, 1.29, 0.018, 0, 0.755, -1.235, 0.006))
    k.solid(one(screws), plain, [0, 0, 0], { of: 'steel' })
    k.solid(inMetres(one(sheets), 0.9), red, [0, 0, 0], { of: 'enamel' })
    // the lid that is a roof: a folded tray with a lip, lighter where the sky lies on it
    k.box(3.74, 0.05, 1.32, '#E79DA2', 0, 1.425, -0.6, { of: 'enamel', round: 0.012 })
    k.solid(one([block(3.75, 0.075, 0.012, 0, 1.437, 0.064, 0.004), block(0.012, 0.075, 1.32, -1.87, 1.437, -0.6, 0.004), block(0.012, 0.075, 1.32, 1.87, 1.437, -0.6, 0.004)]), red, [0, 0, 0], { of: 'enamel' })
    k.solid(one([-1.5, -0.62, 0.86, 1.5].map((x) => block(0.03, 0.03, 0.3, x, 1.41, -0.16))), plain, [0, 0, 0], { of: 'steel' })
    // two doors of the neighbour's own cupboard, with a pull each and a lock
    k.solid(one([1.02, 1.135].flatMap((x) => [pipe(0.009, 0.2, x, 0.98, front + 0.04), pipe(0.007, 0.04, x, 0.9, front + 0.02, 'z'), pipe(0.007, 0.04, x, 1.06, front + 0.02, 'z')]).concat(pipe(0.013, 0.008, 1.135, 0.78, front + 0.004, 'z', 24))), plain, [0, 0, 0], { of: 'steel' })
    // the green pane that stands on the roof, in two clamps
    k.box(0.62, 0.44, 0.012, C.green, 0.52, 1.462, -0.5, { of: 'glass', see: 0.55 }).castShadow = false
    k.solid(one([0.32, 0.72].map((x) => block(0.05, 0.06, 0.05, x, 1.475, -0.5))), plain, [0, 0, 0], { of: 'steel' })
    k.prop('potted_plant_04', 1.28, 1.45, -0.42, { size: 1.05 })

    // ---- the niche: steel cheeks, a ledge to lean on, and the light under its lintel
    const [L, R, B, T] = [wx - ww / 2, wx + ww / 2, wy - wh / 2, wy + wh / 2]
    const steel = one([block(0.01, wh + 0.02, 0.26, L - 0.004, wy, front - 0.12, 0.002), block(0.01, wh + 0.02, 0.26, R + 0.004, wy, front - 0.12, 0.002), block(ww + 0.02, 0.01, 0.3, wx, B - 0.005, front - 0.14, 0.002), block(ww + 0.02, 0.01, 0.9, wx, T + 0.005, front - 0.45, 0.002)])
    k.solid(steel, plain, [0, 0, 0], { of: 'steel' })
    const back = new THREE.CylinderGeometry(big + 0.02, big + 0.02, wh + 0.02, 48, 1, true, Math.PI * 0.32, Math.PI * 1.36)
    ;(k.solid(back, '#7C8280', [wx, wy, mid], { of: 'steel', own: true }).material as THREE.Material).side = THREE.BackSide
    const lamp = k.box(ww - 0.06, 0.012, 0.03, '#FFF1D6', wx, T - 0.014, front - 0.03, { own: true, of: 'enamel' })
    lit(lamp, 0.95, '#FFE2B4')
    k.box(ww + 0.34, 0.022, 0.17, plain, wx - 0.02, B - 0.085, front + 0.09, { of: 'steel', round: 0.008 })
    k.solid(one([-0.3, 0.3].map((x) => block(0.02, 0.09, 0.12, wx + x, B - 0.13, front + 0.06))), plain, [0, 0, 0], { of: 'steel' })

    // ---- the drum
    const drum = new THREE.Group()
    drum.position.set(wx, B, mid)
    k.add(drum)
    const dk = new Kit()
    dk.solid(around(pipe(big, 0.014, 0, 0.008, 0, 'y', 72), big, 0.014, 'steel'), '#8B9290', [0, 0, 0], { of: 'steel' })
    dk.solid(one([0, 1, 2, 3].map((i) => block(big - 0.02, wh - 0.04, 0.008, big / 2, wh / 2 + 0.003, 0, 0.002).rotateY(Math.PI / 4 + (i * Math.PI) / 2))), '#8E9593', [0, 0, 0], { of: 'steel' })
    dk.solid(one([pipe(0.024, wh - 0.02, 0, wh / 2, 0, 'y', 28), ...[0, 1, 2, 3].map((i) => pipe(0.006, wh - 0.03, big - 0.012, wh / 2, 0).rotateY(Math.PI / 4 + (i * Math.PI) / 2))]), plain, [0, 0, 0], { of: 'steel' })
    drum.add(dk.group)
    const out = 0.235
    const dusk = shadeOf(C.dark, 0.6)
    const names = ['ברווז', 'קונכייה', 'משפך', 'אגרטל']
    const things = (['rubber_duck_toy', 'lambis_shell', 'watering_can_metal_01', 'brass_vase_01'] as const).map((name, i) => {
      const a = (i * Math.PI) / 2
      const g = new THREE.Group()
      // the cell that faces the street is the one whose turn is taken back by the drum
      g.position.set(Math.sin(a) * out, 0.016, Math.cos(a) * out)
      g.rotation.y = a
      const plate = new THREE.Group()
      const pk = new Kit()
      pk.solid(around(pipe(0.128, 0.012, 0, 0.007, 0, 'y', 56), 0.128, 0.012, 'steel'), '#E7E4DC', [0, 0, 0], { of: 'enamel' })
      // a milled edge, for the finger that turns it
      pk.solid(one(Array.from({ length: 44 }, (_, j) => block(0.003, 0.01, 0.004, 0.129, 0.007, 0, 0.001).rotateY((j / 44) * Math.PI * 2))), plain, [0, 0, 0], { of: 'steel' })
      plate.add(pk.group)
      // the thing sits on its plate: a little dark under it
      const under = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24).rotateX(-Math.PI / 2), dusk)
      under.position.y = 0.0145
      plate.add(under)
      const thing = new Kit().prop(name, i === 2 ? 0.012 : 0, 0.013, 0, { size: [1.05, 2.3, 0.72, 0.52][i], turn: [0.45, 0.25, Math.PI / 2 - 0.35, 0][i], ready: (p) => p.traverse((o) => (o.castShadow = false)) })
      // the can turns about its middle, not about its body; the shell leans on a peg to show its fingers
      if (i === 2) thing.position.set(-0.037 * Math.sin(Math.PI / 2 - 0.35), 0.013, -0.037 * Math.cos(Math.PI / 2 - 0.35))
      if (i === 1) thing.rotation.set(0.62, 0.25, 0, 'YXZ'), (thing.position.y = 0.075), pk.rod(0.004, [0, 0.012, -0.03], [0, 0.12, -0.045], plain, { of: 'steel' }), pk.rod(0.004, [-0.03, 0.012, 0.03], [0.03, 0.012, 0.03], plain, { of: 'steel' })
      const sway = new THREE.Group()
      sway.add(thing)
      plate.add(sway)
      g.add(plate)
      drum.add(g)
      return { plate, sway, a: 0, v: 0, lean: { x: 0, v: 0 } as Spring }
    })

    // ---- the door: 6 mm of tempered glass, hung from two rollers
    const railY = T + 0.055
    k.solid(one([block(1.62, 0.028, 0.008, wx - 0.37, railY, front + 0.034, 0.002), ...[-1.14, -0.5, 0.08, 0.4].map((x) => pipe(0.007, 0.034, wx + x, railY, front + 0.018, 'z', 12)), ...[-1.17, 0.43].map((x) => block(0.018, 0.045, 0.026, wx + x, railY, front + 0.04, 0.005))]), plain, [0, 0, 0], { of: 'steel' })
    k.solid(one([block(1.6, 0.014, 0.022, wx - 0.37, B - 0.05, front + 0.03, 0.003)]), plain, [0, 0, 0], { of: 'steel' })
    const door = new THREE.Group()
    door.position.set(wx, 0, front + 0.03)
    k.add(door)
    const gk = new Kit()
    const [gw, gh, gy] = [ww + 0.06, wh + 0.09, wy - 0.012]
    const glass = gk.box(gw, gh, 0.006, '#C4DAD2', 0, gy - gh / 2, 0, { of: 'glass', see: 0.085, own: true })
    ;(glass.material as THREE.MeshStandardMaterial).envMapIntensity = 1.8
    // cut glass is green at its edge
    gk.solid(one([block(0.004, gh, 0.0075, -gw / 2, gy, 0, 0.001), block(0.004, gh, 0.0075, gw / 2, gy, 0, 0.001), block(gw, 0.004, 0.0075, 0, gy - gh / 2, 0, 0.001), block(gw, 0.004, 0.0075, 0, gy + gh / 2, 0, 0.001)]), '#7FAF9C', [0, 0, 0], { of: 'enamel' })
    const hx = gw / 2 - 0.055
    gk.solid(one([pipe(0.0105, 0.24, hx, wy - 0.02, 0.045), ...[-0.09, 0.09].flatMap((y) => [pipe(0.007, 0.045, hx, wy - 0.02 + y, 0.022, 'z'), pipe(0.015, 0.006, hx, wy - 0.02 + y, 0.005, 'z')]), ...[-0.24, 0.24].map((x) => block(0.036, 0.09, 0.005, x, railY - 0.03, 0.017, 0.002)), ...[-0.24, 0.24].map((x) => pipe(0.008, 0.012, x, railY - 0.058, 0.01, 'z', 14))]), plain, [0, 0, 0], { of: 'steel' })
    const wheels = [-0.24, 0.24].map((x) => {
      const w = gk.solid(one([pipe(0.019, 0.01, 0, 0, 0, 'z', 28), ...[0, 1, 2].map((i) => pipe(0.0035, 0.013, 0.011, 0, 0, 'z', 8).rotateZ((i * Math.PI * 2) / 3))]), '#8E9290', [x, railY + 0.03, 0.006], { of: 'steel' })
      return w
    })
    door.add(gk.group)
    door.traverse((o) => (o.castShadow = false))

    // ---- how it all moves
    const tick = clock()
    const way = -0.75
    const slide = { x: 0, v: 0 }
    let [has, off, aim] = [false, 0, 0]
    const turn = { x: 0, v: 0 }
    let [step, now, clicked] = [0, 0, 0]
    let [spins, lastX, pace] = [-1, 0, 0]
    const open = () => slide.x < way * 0.45
    const shown = () => ((step % 4) + 4) % 4
    const next = () => {
      step++
      clicked = now
      k.sound(2, 'drum')
    }
    k.hold(door, { plane: 'wall', start: (p) => ((has = true), (off = slide.x - p.x), (aim = slide.x)), move: (p) => (aim = p.x + off), end: () => (has = false) })
    k.hold(drum, {
      plane: 'wall',
      start: (p) => ((spins = shown()), (lastX = p.x), (pace = 0)),
      move: (p) => {
        const by = (p.x - lastX) / 0.12
        lastX = p.x
        pace += by
      },
      end: () => (spins = -1),
    })
    k.onTouch.push((p) => {
      if (Math.abs(p.y - wy) > wh / 2 + 0.08) return
      const inside = Math.abs(p.x - wx) < ww / 2 + 0.04
      if (!open()) return void (inside && ((slide.v = -2.5), k.sound(3)))
      if (inside) next()
      // the door, seen beside its window: a push sends it home
      else if (Math.abs(p.x - wx - slide.x) < gw / 2) (slide.v = 2.5), k.sound(3)
    })
    let hers = false
    k.ticks.push((t) => {
      const dt = tick(t)
      now = t
      // whoever comes finds it shut
      if (k.alone && !hers) slide.v = 2.6
      hers = k.alone
      const before = slide.x
      if (has) pull(slide, clamp(aim, way, 0), 190, 0.95, dt)
      else {
        slide.x += slide.v * dt
        slide.v *= Math.exp(-dt * 1.7)
        // a catch at each end draws it home over the last hand's breadth
        slide.v += (slide.x > -0.1 ? 1.6 : slide.x < way + 0.1 ? -1.6 : 0) * dt
        if (Math.abs(slide.v) < 0.015) slide.v = 0
        // rubber stops at both ends
        for (const [end, s] of [[0, 1], [way, -1]]) if ((slide.x - end) * s > 0) {
          if (Math.abs(slide.v) > 0.25) k.sound(0, 'drum')
          slide.x = end
          slide.v *= -0.1
        }
      }
      door.position.x = wx + slide.x
      for (const w of wheels) w.rotation.z -= (slide.x - before) / 0.019

      // the drum: a spring finds the next quarter, and the thing in it leans against the turn
      const wasV = turn.v
      pull(turn, (-step * Math.PI) / 2, 26, 0.5, dt)
      drum.rotation.y = turn.x
      const push = clamp(((turn.v - wasV) / Math.max(dt, 0.004)) * 0.0022, -0.16, 0.16)
      things.forEach((o, i) => {
        if (spins === i && dt > 0) (o.v = clamp(o.v + (pace / dt - o.v) * 0.45, -26, 26)), (pace = 0)
        else (o.v *= Math.exp(-dt * 0.85)), (o.v = Math.abs(o.v) < 0.04 ? 0 : o.v)
        o.a += o.v * dt
        o.plate.rotation.y = o.a
        pull(o.lean, push, 170, 0.14, dt)
        o.sway.rotation.set(0, 0, o.lean.x + Math.sin(t * 23) * Math.min(0.02, Math.abs(o.v) * 0.0009))
      })
      k.word = open() && t - clicked > 0.35 ? names[shown()] : null
    })
    k.hot.push([wx + hx, wy, front + 0.09])

    // a step to stand on, as wide as two children
    k.box(1.2, 0.03, 0.34, '#8E877C', wx, 0, 0.1, { of: 'concrete', round: 0.005 })
    k.box(1.3, 0.13, 0.42, C.stone, wx, 0.025, 0.1, { of: 'concrete', round: 0.014 })
    k.solid(one([0, 1, 2].map((i) => block(1.2, 0.003, 0.012, wx, 0.156, 0.22 + i * 0.025, 0.001))), '#6E6963', [0, 0, 0], { of: 'rubber' })
    const inFront = { x: wx - 0.1, z: 0.12, y: 0.15, turn: Math.PI }
    k.play(15, [{ t: 0, x: -1.5, z: 1.3 }, { t: 1.2, x: wx - 0.1, z: 0.7 }, { t: 1.8, ...inFront, do: 'reach' }, { t: 2.4, ...inFront, do: 'reach', hit: [wx + 0.1, 1, front] }, { t: 4.6, ...inFront, do: 'reach', hit: [wx, 0.95, front] }, { t: 7.2, ...inFront, do: 'reach', hit: [wx, 0.95, front] }, { t: 9.8, ...inFront, do: 'reach', hit: [wx - 0.62, 0.95, front] }, { t: 11.4, ...inFront, do: 'idle' }, { t: 12.4, x: 0.1, z: 0.9, turn: 0 }])
    k.adult(1.95, 0.5, -2.5)
  },
  // The gate of the gate's street: leaves of green glass that hang from a yellow beam, hinged in pairs. Every second hinge has a
  // trolley above and a guide in the floor, so whoever pulls one leaf pulls them all, as one closes a fan.
  12(k) {
    k.view = { eye: [-0.12, 1.42, 3.55], aim: [-0.18, 1.3, 0] }
    const [post, top, w, h] = [2.2, 2.5, 0.535, 0.021]
    // ---- the frame: two posts on plates, the beam, and the rail under it
    const [plates, white]: THREE.BufferGeometry[][] = [[], []]
    for (const s of [-1, 1]) {
      white.push(block(0.13, 2.7, 0.13, s * (post + 0.09), 1.36, 0, 0.008))
      plates.push(block(0.3, 0.014, 0.3, s * (post + 0.09), 0.012, 0, 0.003), ...[-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [pipe(0.013, 0.014, s * (post + 0.09) + a * 0.11, 0.026, b * 0.11, 'y', 6), pipe(0.007, 0.03, s * (post + 0.09) + a * 0.11, 0.034, b * 0.11, 'y', 10)])))
      // the plates that carry the beam
      plates.push(block(0.2, 0.2, 0.012, s * (post + 0.06), 2.66, 0.086, 0.003), ...[-0.06, 0.06].flatMap((a) => [2.6, 2.73].map((y) => pipe(0.011, 0.012, s * (post + 0.06) + a, y, 0.096, 'z', 6))))
    }
    k.solid(one(white), C.white, [0, 0, 0], { of: 'enamel' })
    // a channel of folded steel, open below, with the rail inside it
    k.solid(one([block(4.86, 0.014, 0.16, 0, 2.793, 0, 0.004), block(4.86, 0.15, 0.012, 0, 2.72, 0.074, 0.004), block(4.86, 0.15, 0.012, 0, 2.72, -0.074, 0.004), block(0.012, 0.15, 0.15, -2.43, 2.72, 0, 0.003), block(0.012, 0.15, 0.15, 2.43, 2.72, 0, 0.003)]), '#E9C44F', [0, 0, 0], { of: 'enamel' })
    k.solid(one([block(4.4, 0.13, 0.008, 0, 2.665, 0, 0.002), block(4.4, 0.007, 0.056, 0, 2.598, 0, 0.002), block(4.4, 0.012, 0.024, 0, 0.004, 0.026, 0.003), block(4.4, 0.012, 0.024, 0, 0.004, -0.026, 0.003), ...plates]), C.steel, [0, 0, 0], { of: 'steel' })
    k.box(4.4, 0.006, 0.03, '#35322F', 0, 0, 0, { of: 'rubber' })

    // ---- a leaf, once from each side: its pins lie on its two faces, so that the pair can fold flat
    const [low, high] = [0.055, top - 0.03]
    const leafOf = (s: number) => {
      const z = -s * h
      const tall = high - low
      const frame = one([block(0.042, tall, 0.034, 0.036, low + tall / 2, z, 0.006), block(0.042, tall, 0.034, w - 0.036, low + tall / 2, z, 0.006), ...[low + 0.03, 1.02, high - 0.03].map((y, i) => block(w - 0.11, i === 1 ? 0.045 : 0.06, 0.032, w / 2, y, z, 0.005))])
      const panes = one([block(w - 0.108, 0.93, 0.01, w / 2, (low + 1.04) / 2 + 0.005, z, 0.002), block(w - 0.108, high - 1.09, 0.01, w / 2, (high + 1.02) / 2, z, 0.002)])
      const pins: THREE.BufferGeometry[] = []
      // barrels of three knuckles: this leaf has the outer two, its neighbour the one between them
      for (const y of [0.3, 1.2, 2.2]) for (const [x, pz, off] of [[0, 0, s > 0 ? 0 : 1], [w, -s * 2 * h, s > 0 ? 0 : 1]] as const) {
        const at = off ? [y] : [y - 0.034, y + 0.034]
        for (const q of at) pins.push(pipe(0.0095, 0.03, x, q, pz, 'y', 14))
        pins.push(block(0.034, 0.1, 0.004, x ? w - 0.028 : 0.028, y, z + (pz ? -s : s) * 0.0185, 0.001))
      }
      // the gasket that shuts the gap
      const seal = block(0.012, tall - 0.02, 0.014, w - 0.012, low + tall / 2, z, 0.003)
      return { frame, panes, pins: one(pins), seal }
    }
    const [A, B2] = [leafOf(1), leafOf(-1)]
    const grip = one([pipe(0.0125, 0.36, w - 0.036, 1.12, 0.075), ...[-0.13, 0.13].flatMap((y) => [pipe(0.008, 0.045, w - 0.036, 1.12 + y, 0.055, 'z'), pipe(0.016, 0.005, w - 0.036, 1.12 + y, 0.04, 'z')])])
    const spokes = one([pipe(0.027, 0.012, 0, 0, 0, 'z', 28), ...[0, 1, 2, 3].map((i) => pipe(0.005, 0.015, 0.016, 0, 0, 'z', 8).rotateZ((i * Math.PI) / 2))])
    const hanger = one([...[-1, 1].map((s) => block(0.03, 0.12, 0.005, 0, 2.595, s * 0.042, 0.002)), block(0.03, 0.008, 0.09, 0, 2.538, 0, 0.002), pipe(0.007, 0.07, 0, 2.51, 0), pipe(0.0135, 0.01, 0, 2.527, 0, 'y', 6), pipe(0.005, 0.1, 0, 2.63, 0, 'z', 10), pipe(0.007, 0.07, 0, 0.035, 0), pipe(0.012, 0.012, 0, 0.016, 0, 'y', 20)])
    const dusk = shadeOf(C.dark, 0.34)
    const flat = new THREE.PlaneGeometry(w * 1.25, 0.2).rotateX(-Math.PI / 2)

    const wide = block(w + 0.05, high - low, 0.12, w / 2, (low + high) / 2, 0)
    const unseen = new THREE.MeshBasicMaterial({ visible: false })

    type Row = { side: number; x: number[]; was: number[]; v: number[]; leaves: THREE.Group[]; cars: { g: THREE.Group; wheels: THREE.Mesh[] }[]; bolt: THREE.Object3D }
    const link = Math.hypot(w, 2 * h)
    const skew = Math.atan2(2 * h, w)
    const [long, short] = [2 * link * Math.cos(0.035), 0.165]
    const row = (side: number, pairs: number): Row => {
      const all = new THREE.Group()
      all.position.x = -side * post
      // the other side is the same row in a mirror
      all.scale.x = side
      k.add(all)
      const r: Row = { side, x: [], was: [], v: [], leaves: [], cars: [], bolt: all }
      for (let i = 0; i < pairs * 2; i++) {
        const g = new THREE.Group()
        const m = new Kit()
        const L = i % 2 ? B2 : A
        m.solid(L.frame, C.leaf, [0, 0, 0], { of: 'enamel' })
        m.solid(L.panes, '#A9CDB4', [0, 0, 0], { of: 'glass', see: 0.42 })
        m.solid(L.pins, '#AEB2B0', [0, 0, 0], { of: 'steel' })
        if (i % 2) m.solid(grip, '#E9C44F', [0, 0, 0], { of: 'enamel' })
        if (i === pairs * 2 - 1) {
          m.solid(L.seal, '#35322F', [0.012, 0, 0], { of: 'rubber' })
          // the bolt that drops into the floor when the gate is shut
          r.bolt = m.solid(one([pipe(0.008, 0.34, w - 0.036, 0.25, 0.048), pipe(0.006, 0.05, w - 0.036, 0.4, 0.065, 'z'), new THREE.SphereGeometry(0.012, 14, 10).translate(w - 0.036, 0.4, 0.09)]), C.steel, [0, 0, 0], { of: 'steel' })
          m.solid(one([0.16, 0.34].map((y) => block(0.034, 0.024, 0.026, w - 0.036, y, 0.046, 0.004))), '#AEB2B0', [0, 0, 0], { of: 'steel' })
        }
        const under = new THREE.Mesh(flat, dusk)
        under.position.set(w / 2, 0.012, 0)
        // a finger is wider than the gap between two leaves
        const reach = new THREE.Mesh(wide, unseen)
        m.group.add(under, reach)
        g.add(m.group)
        g.traverse((o) => (o.castShadow = false))
        all.add(g)
        r.leaves.push(g)
      }
      for (let j = 0; j <= pairs; j++) {
        r.x.push(j * long), r.was.push(j * long), r.v.push(0)
        const g = new THREE.Group()
        const m = new Kit()
        m.solid(hanger, '#AEB2B0', [0, 0, 0], { of: 'steel' })
        const wheels = [-1, 1].map((s) => m.solid(spokes, '#6F7371', [0, 2.63, s * 0.026], { of: 'steel' }))
        g.add(m.group)
        g.traverse((o) => (o.castShadow = false))
        all.add(g)
        r.cars.push({ g, wheels })
      }
      return r
    }
    const rows = [row(1, 3), row(-1, 1)]

    // ---- how it runs: every trolley has its own weight; a pair pulls the next one when it is stretched, pushes it when it is shut
    const mine = (r: Row, x: number) => x * r.side + post
    let grab: { r: Row; j: number; off: number; to: number } | null = null
    let [drive, moved, clack] = [-1, false, 0]
    const led: number[] = rows.map((r) => r.x[r.x.length - 1])
    const auto = [false, false]
    const least = (r: Row) => (r.x.length - 1) * short
    const most = (r: Row) => (r.x.length - 1) * long
    const settle = (r: Row, i: number, dt: number) => {
      const n = r.x.length
      const held = grab?.r === r ? grab : null
      for (let j = 1; j < n; j++) {
        r.was[j] = r.x[j]
        let f = 0
        if (held?.j === j) f = (held.to - r.x[j]) * 150 - r.v[j] * 20
        else if (auto[i] && j === n - 1) f = clamp((led[i] - r.x[j]) * 45, -11, 11) - r.v[j] * 4.5
        r.v[j] = (r.v[j] + f * dt) * Math.exp(-dt * 1.5)
        // the friction of the rail stops what is almost still
        const rub = 0.22 * dt
        r.v[j] = Math.abs(r.v[j]) < rub ? 0 : r.v[j] - Math.sign(r.v[j]) * rub
        r.x[j] += r.v[j] * dt
      }
      for (let q = 0; q < 10; q++) for (let j = 1; j < n; j++) {
        const gap = r.x[j] - r.x[j - 1]
        const fix = gap > long ? long - gap : gap < short ? short - gap : 0
        if (!fix) continue
        const share = j === 1 ? 0 : held?.j === j ? 0.8 : held?.j === j - 1 ? 0.1 : 0.5
        r.x[j] += fix * (1 - share)
        r.x[j - 1] -= fix * share
      }
      for (let j = 1; j < n; j++) {
        const real = (r.x[j] - r.was[j]) / dt
        const hit = r.v[j] - real
        // steel meets steel: a clack, and a little of it comes back
        if (Math.abs(hit) > 0.3 && now - clack > 0.12) (clack = now), k.sound(j, 'drum')
        r.v[j] = Math.abs(hit) > 0.05 ? real - hit * 0.16 : real
      }
    }
    const place = (r: Row) => {
      r.cars.forEach((c, j) => {
        c.g.position.x = r.x[j]
        for (const o of c.wheels) o.rotation.z = -r.x[j] / 0.027
      })
      r.leaves.forEach((g, i) => {
        const j = i >> 1
        const a = Math.acos(clamp((r.x[j + 1] - r.x[j]) / (2 * link), 0, 1))
        if (i % 2) g.position.set(r.x[j] + Math.cos(a) * link, 0, Math.sin(a) * link), (g.rotation.y = a + skew)
        else g.position.set(r.x[j], 0, 0), (g.rotation.y = -a - skew)
      })
    }
    let now = 0
    const leadOf = (r: Row) => r.x[r.x.length - 1]
    k.hold(rows.flatMap((r) => r.leaves), {
      plane: 'wall',
      start: (p, what) => {
        const r = rows.find((o) => o.leaves.some((g) => { let q: THREE.Object3D | null = what; while (q && q !== g) q = q.parent; return !!q }))
        if (!r) return
        const x = mine(r, p.x)
        // the trolley nearest to the hand, never the one at the post
        let j = 1
        for (let i = 2; i < r.x.length; i++) if (Math.abs(r.x[i] - x) < Math.abs(r.x[j] - x)) j = i
        grab = { r, j, off: r.x[j] - x, to: r.x[j] }
        auto[rows.indexOf(r)] = false
        moved = true
      },
      move: (p) => grab && (grab.to = clamp(mine(grab.r, p.x) + grab.off, grab.j * short, grab.j * long)),
      end: () => (grab = null),
    })
    k.onTouch.push((p) => {
      const i = k.alone && p.x > rows[1].x[0] + post - leadOf(rows[1]) - 0.05 ? 1 : 0
      const r = rows[i]
      if (k.alone && (p.z < -0.3 || p.y < 0.03)) return
      auto[i] = true
      moved = moved || k.alone
      // a push sends the row to its other end; the child who shows it leads it step by step
      led[i] = k.alone ? (leadOf(r) > (least(r) + most(r)) / 2 ? least(r) : most(r)) : clamp(mine(r, p.x), least(r), most(r))
    })
    const tick = clock()
    let hers = false
    let bolted = 0
    k.ticks.push((t) => {
      const dt = tick(t)
      now = t
      if (k.alone && !hers) rows.forEach((r, i) => ((auto[i] = true), (led[i] = most(r)))), (moved = false)
      hers = k.alone
      if (dt > 0) rows.forEach((r, i) => { for (let q = 0; q < 2; q++) settle(r, i, dt / 2) })
      rows.forEach(place)
      const shut = !grab && rows.every((r) => leadOf(r) > most(r) - 0.02)
      if (shut && bolted < 0.1 && drive !== 1) (drive = 1), k.sound(0, 'drum')
      if (!shut) drive = 0
      bolted += ((shut ? 1 : 0) - bolted) * (1 - Math.exp(-dt * 14))
      for (const r of rows) r.bolt.position.y = 0.055 * (1 - bolted)
      const way = 2 * post - leadOf(rows[0]) - leadOf(rows[1])
      k.word = !moved ? null : shut ? 'סגור לרכב' : way > 1.6 ? 'הרחוב פתוח' : null
    })
    rows.forEach(place)

    // ---- the low steps behind it, precast, in lengths of a metre and a half
    const steps: THREE.BufferGeometry[] = []
    const ribs: THREE.BufferGeometry[] = []
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 1.47
      steps.push(block(1.462, 0.2, 0.4, x, 0.1, -0.82, 0.012), block(1.462, 0.4, 0.32, x, 0.2, -1.13, 0.012))
      for (const [y, z] of [[0.2, -0.65], [0.4, -1.0]]) for (const e of [0, 1, 2]) ribs.push(block(1.4, 0.003, 0.01, x, y + 0.0005, z - e * 0.022, 0.001))
    }
    k.solid(inMetres(one(steps), 1.3), C.stone, [0, 0, 0], { of: 'concrete' })
    k.solid(one(ribs), '#6E6963', [0, 0, 0], { of: 'rubber' })
    k.prop('potted_plant_02', 1.85, 0.4, -1.12, { size: 0.9 })
    k.prop('potted_plant_04', 1.5, 0.4, -1.1, { size: 0.95, turn: 1 })
    k.prop('wooden_crate_02', -1.75, 0.4, -1.13, { size: 0.55, turn: Math.PI / 2 })
    k.hot.push([rows[0].x[3] - post - 0.04, 1.12, 0.12])

    const up = { turn: 0, y: 0.2, z: -0.82 }
    const [hy, hz] = [1.1, 0.06]
    k.play(18, [{ t: 0, x: 1.3, z: 1.3, turn: Math.PI }, { t: 0.8, x: 0.95, z: 0.8, turn: Math.PI, do: 'reach' }, { t: 1.4, x: 0.95, z: 0.8, turn: Math.PI, do: 'reach', hit: [0.6, hy, hz] }, { t: 2.2, x: 0.3, z: 0.85, turn: Math.PI, do: 'reach', hit: [0, hy, hz] }, { t: 3, x: -0.4, z: 0.9, turn: Math.PI, do: 'reach', hit: [-0.8, hy, hz] }, { t: 3.8, x: -1, z: 0.9, turn: Math.PI, do: 'reach', hit: [-1.7, hy, hz] }, { t: 4.8, x: -1, z: 0.9, turn: Math.PI }, { t: 5.8, x: 0.2, z: 0.6, turn: Math.PI }, { t: 6.9, x: 0.2, z: -0.45, turn: Math.PI }, { t: 7.4, x: 0.2, ...up }, { t: 7.6, x: 0.2, ...up, do: 'wave' }, { t: 9.6, x: 0.2, ...up }, { t: 10.2, x: 0.2, z: -0.45, turn: 0 }, { t: 11.2, x: 0.2, z: 0.75, turn: Math.PI }, { t: 12, x: -0.9, z: 0.85, turn: Math.PI, do: 'reach', hit: [-1, hy, hz] }, { t: 13, x: 0, z: 0.85, turn: Math.PI, do: 'reach', hit: [0, hy, hz] }, { t: 14, x: 0.9, z: 0.85, turn: Math.PI, do: 'reach', hit: [1.03, hy, hz] }, { t: 15.5, x: 0.9, z: 0.85, turn: Math.PI }])
  },
}
