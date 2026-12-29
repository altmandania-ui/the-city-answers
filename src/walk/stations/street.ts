// The pole, the bollards, the bench and the fence that answer.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { C, Kit, around, inMetres, type Key } from '../kit'
import { pole, row, wear, type Worn } from './wear'
import { grain, matter, tileOf, type Matter } from '../matter'
import { TAU, nearest } from './parts'

type V3 = [number, number, number]
type Eye = { eye: V3; aim: V3 }
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smooth = (a: number, b: number, v: number) => ((v = clamp((v - a) / (b - a), 0, 1)), v * v * (3 - 2 * v))
const upright = () => window.innerWidth < window.innerHeight * 0.75
/** on a wide screen the page lies over the right side of the picture: what is played with moves left of it */
const beside = (k: Kit, wide: Eye, tall: Eye, by: number) => {
  const [x, a] = [wide.eye[0], wide.aim[0]]
  const set = () => {
    const more = window.innerWidth > 1000 ? by : 0
    wide.eye[0] = x + more * 0.8
    wide.aim[0] = a + more
    k.view = upright() ? tall : wide
  }
  k.ticks.push(set)
  set()
}

// ---- small pieces of geometry, joined into one mesh by what they are made of
const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g)
const slab = (w: number, h: number, d: number, x: number, y: number, z: number, r = 0.006) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45)).translate(x, y + h / 2, z)
const pipe = (r: number, h: number, x: number, y: number, z: number, sides = 24, top = r) => new THREE.CylinderGeometry(top, r, h, sides).translate(x, y + h / 2, z)
const bar = (r: number, a: V3, b: V3, sides = 12) => {
  const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  return new THREE.CylinderGeometry(r, r, p.distanceTo(q), sides).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
}
/** a bolt standing on y: washer, hexagonal nut, the end of the thread */
const bolt = (x: number, y: number, z: number, s = 1) => mergeGeometries([pipe(0.017 * s, 0.003 * s, x, y, z, 16), pipe(0.012 * s, 0.011 * s, x, y + 0.003 * s, z, 6), pipe(0.006 * s, 0.02 * s, x, y + 0.003 * s, z, 8)].map(flat))
const turned = (points: [number, number][], sides = 40) => new THREE.LatheGeometry(points.map((p) => new THREE.Vector2(...p)), sides)
const one = (k: Kit, colour: string, of: Matter, parts: THREE.BufferGeometry[], at: V3 = [0, 0, 0], own = false) => k.solid(inMetres(mergeGeometries(parts.map(flat)), tileOf(of)), colour, at, { of, own })
/** many of one kind that move each on its own; the finger passes through them, it is the hidden handle that is held */
const many = (g: THREE.BufferGeometry, m: THREE.Material, n: number, shade = true) => {
  const i = new THREE.InstancedMesh(g, m, n)
  i.frustumCulled = false
  i.castShadow = shade
  i.receiveShadow = true
  i.raycast = () => {}
  return i
}
const unseen = new THREE.MeshBasicMaterial({ visible: false })
/** something to take hold of that is not seen: a finger is thicker than a cap */
const handle = (k: Kit, g: THREE.BufferGeometry, x: number, y: number, z: number) => {
  const m = new THREE.Mesh(g, unseen)
  m.position.set(x, y, z)
  return k.add(m)
}

export const STREET: Record<number, (k: Kit) => void> = {
  // Two lamp posts of the street. On each, at the hands of a child, a drum of pierced enamelled steel. It dents and rings where it is
  // struck; when the hands rest, the pole knocks back from inside, finishes the rhythm, and light climbs its rings.
  207(k) {
    const [wide, tall]: Eye[] = [{ eye: [0, 1.36, 1.95], aim: [0, 1.2, 0] }, { eye: [0, 1.45, 2.2], aim: [0, 1.22, 0] }]
    beside(k, wide, tall, 0.45)
    const [R, LOW, HIGH] = [0.235, 0.78, 1.2]
    type Blow = { at: THREE.Vector3; born: number; much: number }
    type Beat = { t: number; a: number; y: number }
    let now = 0
    const drums = [-0.68, 0.68].map((x, j) => {
      const colour = j ? C.red : '#A9D0B4'
      // ---- the post, as the city sets it: footing, flange, nuts, stiffeners, the little door for the wires
      k.host(() => {
        one(k, '#C9C4BA', 'concrete', [slab(0.46, 0.062, 0.46, x, -0.03, 0, 0.012)])
        one(k, '#AEB3B2', 'enamel', [
          slab(0.32, 0.018, 0.32, x, 0.03, 0, 0.004),
          ...[0, 1, 2, 3].map((i) => new THREE.ExtrudeGeometry(new THREE.Shape([[0.06, 0], [0.135, 0], [0.135, 0.02], [0.066, 0.13], [0.06, 0.13]].map((p) => new THREE.Vector2(...p))), { depth: 0.008, bevelEnabled: false }).translate(0, 0.048, -0.004).rotateY((i * Math.PI) / 2).translate(x, 0, 0)),
        ])
        k.solid(around(new THREE.CylinderGeometry(0.048, 0.07, 3.95, 40), 0.07, 3.95, 'enamel'), '#B4B9B8', [x, 0.03 + 3.95 / 2, 0], { of: 'enamel' })
        one(k, '#9BA09F', 'steel', [
          ...[-1, 1].flatMap((a) => [-1, 1].map((b) => bolt(x + a * 0.125, 0.048, b * 0.125, 1.15))),
          pipe(0.074, 0.014, x, 0.048, 0, 36), pipe(0.0725, 0.006, x, 0.36, 0, 36), pipe(0.0715, 0.006, x, 0.66, 0, 36),
          new THREE.CylinderGeometry(0.011, 0.011, 0.012, 16).rotateX(Math.PI / 2).translate(x, 0.585, 0.071),
        ])
        one(k, '#A6ABAA', 'enamel', [new THREE.CylinderGeometry(0.0695, 0.0705, 0.24, 14, 1, true, -0.55, 1.1).translate(x, 0.51, 0)])
        wear(k, [
          ...pole(x, 0, 0.0695, 0.05, 0.76, j + 1), ...pole(x, 0, 0.0625, 2.05, 2.7, j + 3).filter((m) => m.m !== 'soil'),
          { m: 'dust', at: [x, 0.032, 0], w: 0.46, h: 0.46, on: 'top' }, { m: 'ring', at: [x + 0.06, 0.048, 0.03], w: 0.26, h: 0.24, on: 'top' }, { m: 'edge', at: [x, 0.012, 0.23], w: 0.46, h: 0.036, k: 0.6 },
          ...[-1, 1].map((a): Worn => ({ m: 'rust', at: [x + a * 0.125, 0.048, 0.145], w: 0.06, h: 0.06, on: 'top', k: 0.9 })),
          // the rims of the drum take the blows that miss it
          ...[0, 1, 2, 3, 4, 5].flatMap((i): Worn[] => [{ m: 'edge', at: [x, HIGH + 0.004, 0], w: 0.22, h: 0.016, r: R + 0.0085, turn: i - 2.5, k: 0.9 }, { m: 'edge', at: [x, LOW - 0.006, 0], w: 0.22, h: 0.016, r: R + 0.0085, turn: i - 2.1, k: 0.9 }]),
        ])
        // the lamp: a flat dark head on top, as in the drawing
        one(k, '#4C4844', 'enamel', [slab(0.24, 0.05, 0.62, x, 4.0, 0.12, 0.018), slab(0.13, 0.05, 0.2, x, 4.045, 0, 0.012), pipe(0.062, 0.08, x, 3.94, 0, 28), ...Array.from({ length: 6 }, (_, i) => slab(0.2, 0.018, 0.012, x, 4.045, 0.16 + i * 0.04, 0.002))])
        one(k, '#F4EFDF', 'enamel', [slab(0.18, 0.008, 0.36, x, 3.994, 0.2, 0.003)])
      })
      // ---- the drum's skin: real holes in a sheet 4 mm thick. Every hole is a square of the sheet with a round cut in it
      const [cols, rows, ways] = [18, 4, 24]
      const [cw, ch, hole] = [TAU / cols, (HIGH - LOW - 0.05) / rows, 0.0165]
      const [rest, side, index]: [number[], number[], number[]] = [[], [], []]
      const put = (a: number, y: number, r: number, n?: V3) => {
        rest.push(Math.sin(a) * r, y, Math.cos(a) * r)
        side.push(...(n ?? [Math.sin(a), 0, Math.cos(a)]))
      }
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const [a0, y0] = [(c + (r % 2) * 0.5) * cw, LOW + 0.025 + (r + 0.5) * ch]
        const base = rest.length / 3
        for (let ring = 0; ring < 6; ring++) for (let i = 0; i < ways; i++) {
          const w = (i / ways) * TAU
          const [cx, cy] = [Math.cos(w), Math.sin(w)]
          const out = 1 / Math.max(Math.abs(cx), Math.abs(cy))
          const f = [1, 0.62, 0.25, 0, 0, 0][ring]
          const [dx, dy] = [f * cx * out * ((cw * R) / 2) + (1 - f) * cx * hole, f * cy * out * (ch / 2) + (1 - f) * cy * hole]
          const a = a0 + dx / R
          put(a, y0 + dy, ring === 5 ? R - 0.005 : R, ring > 3 ? [-cx * Math.cos(a), -cy, cx * Math.sin(a)] : undefined)
        }
        for (const ring of [0, 1, 2, 4]) for (let i = 0; i < ways; i++) {
          const [p, q] = [base + ring * ways + i, base + ring * ways + ((i + 1) % ways)]
          index.push(p, q, p + ways, q, q + ways, p + ways)
        }
      }
      const g = new THREE.BufferGeometry()
      const [still, facing] = [Float32Array.from(rest), Float32Array.from(side)]
      const [pos, nor] = [new THREE.BufferAttribute(still.slice(), 3), new THREE.BufferAttribute(facing.slice(), 3)]
      const uv = new Float32Array((rest.length / 3) * 2)
      for (let i = 0; i < uv.length / 2; i++) uv.set([(Math.atan2(rest[i * 3], rest[i * 3 + 2]) * R) / 0.9, rest[i * 3 + 1] / 0.9], i * 2)
      g.setAttribute('position', pos).setAttribute('normal', nor).setAttribute('uv', new THREE.BufferAttribute(uv, 2))
      g.setIndex(index)
      g.userData.metres = true
      // where it is pushed in it is in its own shade
      const shade = new THREE.BufferAttribute(new Float32Array(still.length).fill(1), 3)
      g.setAttribute('color', shade)
      const skin = k.solid(g, colour, [x, 0, 0], { of: 'enamel', own: true })
      ;(skin.material as THREE.Material).vertexColors = true
      // hoops, the bolts that draw them together, the lid, and the clamp on the post
      const pale = new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), 0.22).getStyle()
      const lid = one(k, `#${new THREE.Color(pale).getHexString()}`, 'enamel', [turned([[R + 0.006, 0], [R + 0.009, 0.006], [R + 0.006, 0.014], [R - 0.01, 0.018], [0.1, 0.03], [0.072, 0.032], [0.066, 0.03]], 56), turned([[0.066, -0.43], [R + 0.004, -0.436], [R + 0.009, -0.43], [R + 0.006, -0.42]], 56)], [x, HIGH, 0], true)
      const lugs = [0, 1, 2, 3, 4, 5].map((i) => (i + 0.5) / 6 * TAU)
      const hoop = (y: number) => turned([[R + 0.001, y], [R + 0.01, y + 0.002], [R + 0.011, y + 0.019], [R + 0.001, y + 0.021]], 56)
      one(k, '#C9CCCB', 'steel', [
        hoop(LOW + 0.002), hoop(HIGH - 0.023),
        turned([[0.062, 0.03], [0.084, 0.03], [0.084, 0.075], [0.062, 0.078]], 32).translate(0, HIGH, 0), turned([[0.07, -0.055], [0.09, -0.052], [0.09, -0.012], [0.066, -0.01]], 32).translate(0, LOW, 0),
        slab(0.03, 0.036, 0.034, 0.09, HIGH + 0.036, 0, 0.004), new THREE.CylinderGeometry(0.008, 0.008, 0.05, 6).rotateX(Math.PI / 2).translate(0.092, HIGH + 0.054, 0),
        ...lugs.flatMap((a) => [bar(0.0045, [Math.sin(a) * (R + 0.016), LOW, Math.cos(a) * (R + 0.016)], [Math.sin(a) * (R + 0.016), HIGH, Math.cos(a) * (R + 0.016)], 8), ...[LOW + 0.0, HIGH - 0.024].map((y) => slab(0.024, 0.026, 0.02, 0, y, R + 0.013, 0.004).rotateY(a)), pipe(0.009, 0.014, Math.sin(a) * (R + 0.016), HIGH - 0.002, Math.cos(a) * (R + 0.016), 6)]),
      ], [x, 0, 0])
      // darkness behind the holes, until the pole answers
      const heart = k.solid(new THREE.CylinderGeometry(R - 0.03, R - 0.03, HIGH - LOW - 0.02, 40), '#2A2623', [x, (HIGH + LOW) / 2, 0], { of: 'paper', own: true }).material as THREE.MeshStandardMaterial
      // ---- rings of opal glass on steel arms, up the post
      const rings = Array.from({ length: 5 }, (_, i) => {
        const y = 1.4 + i * 0.15
        const m = k.solid(new THREE.TorusGeometry(0.108, 0.0125, 14, 56).rotateX(Math.PI / 2), '#EFE8D8', [x, y, 0], { of: 'enamel', own: true })
        return m.material as THREE.MeshStandardMaterial
      })
      one(k, '#AEB3B2', 'steel', Array.from({ length: 5 }, (_, i) => 1.4 + i * 0.15).flatMap((y) => [pipe(0.066, 0.022, x, y - 0.011, 0, 32), ...[0, 1, 2].map((a) => bar(0.004, [x, y, 0], [x + Math.sin(a * 2.094 + 1) * 0.1, y, Math.cos(a * 2.094 + 1) * 0.1], 8))]))

      // ---- how it rings
      const blows: Blow[] = []
      const climbs: { born: number; much: number }[] = []
      let [moving, glow, last] = [false, 0, 0]
      const strike = (a: number, y: number, much: number) => {
        blows.push({ at: new THREE.Vector3(Math.sin(a) * R, clamp(y, LOW + 0.05, HIGH - 0.05), Math.cos(a) * R), born: now, much })
        if (blows.length > 6) blows.shift()
        // knocked from inside, it lights up
        if (much < 0) (glow = 1), climbs.push({ born: now, much: 1 })
        else if (much > 0.7) climbs.push({ born: now, much: 0.35 })
        if (climbs.length > 8) climbs.shift()
      }
      const [amber, opal, dark] = [new THREE.Color('#F2A52E'), new THREE.Color('#EFE8D8'), new THREE.Color('#2A2623')]
      const f = (d: number, age: number) => {
        const run = d - age * 0.7
        return Math.min(1, age / 0.025) * Math.exp(-age * 3.8) * (-0.036 * Math.cos(age * 46) * Math.exp((-d * d) / 0.0058) + 0.012 * Math.sin(run * 95) * Math.exp((-run * run) / 0.0042))
      }
      k.ticks.push((t) => {
        const dt = clamp(t - last, 0, 0.05)
        last = t
        while (blows.length && t - blows[0].born > 1.5) blows.shift()
        if (blows.length || moving) {
          moving = blows.length > 0
          const [p, n] = [pos.array as Float32Array, nor.array as Float32Array]
          for (let i = 0; i < still.length; i += 3) {
            const [px, py, pz] = [still[i], still[i + 1], still[i + 2]]
            let [by, gx, gy, gz] = [0, 0, 0, 0]
            for (const b of blows) {
              const [ex, ey, ez] = [px - b.at.x, py - b.at.y, pz - b.at.z]
              const d = Math.sqrt(ex * ex + ey * ey + ez * ez) + 1e-4
              const v = f(d, t - b.born) * b.much
              const slope = (f(d + 0.002, t - b.born) * b.much - v) / 0.002 / d
              by += v
              gx += slope * ex
              gy += slope * ey
              gz += slope * ez
            }
            // the hoops hold it at its edges
            const free = Math.min(1, (py - LOW) * 22, (HIGH - py) * 22)
            by *= free / R
            const dark = clamp(1 + by * R * 20, 0.45, 1.25)
            ;(shade.array as Float32Array).fill(dark, i, i + 3)
            p[i] = px * (1 + by)
            p[i + 2] = pz * (1 + by)
            const [nx, ny, nz] = [facing[i] - gx * free, facing[i + 1] - gy * free, facing[i + 2] - gz * free]
            const long = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz)
            n[i] = nx * long
            n[i + 1] = ny * long
            n[i + 2] = nz * long
          }
          pos.needsUpdate = nor.needsUpdate = shade.needsUpdate = true
        }
        glow *= Math.exp(-dt * 5)
        heart.color.copy(dark).lerp(amber, glow)
        heart.emissive.copy(amber)
        heart.emissiveIntensity = glow * 1.25
        rings.forEach((m, i) => {
          let on = 0
          for (const c of climbs) on = Math.max(on, c.much * smooth(i * 0.075, i * 0.075 + 0.05, t - c.born) * (1 - smooth(i * 0.075 + 0.1, i * 0.075 + 0.55, t - c.born)))
          m.color.copy(opal).lerp(amber, Math.min(1, on * 1.5))
          m.emissive.copy(amber)
          m.emissiveIntensity = 0.02 + on * 0.95
        })
      })
      return { x, j, strike, body: [skin, lid], heard: [] as Beat[], answer: [] as (Beat & { all?: boolean })[], done: -9 }
    })
    let mine = false
    const fresh = () => {
      if (k.alone && !mine) for (const d of drums) (d.heard = []), (d.answer = []), (d.done = -9)
      mine = k.alone
    }
    const beat = (d: (typeof drums)[number], a: number, y: number) => {
      fresh()
      d.answer = []
      d.done = -9
      if (d.heard.length > 9) d.heard.shift()
      d.heard.push({ t: now, a, y })
      d.strike(a, y, 1)
      k.sound(d.j * 2 + Math.round(((y - LOW) / (HIGH - LOW)) * 3), 'drum')
    }
    const angle = (d: (typeof drums)[number], p: THREE.Vector3) => (Math.hypot(p.x - d.x, p.z) > 0.15 ? Math.atan2(p.x - d.x, p.z) : Math.asin(clamp((p.x - d.x) / R, -1, 1)))
    drums.forEach((d) => {
      let from: THREE.Vector3 | null = null
      const grip = handle(k, new THREE.CylinderGeometry(R + 0.025, R + 0.025, HIGH - LOW + 0.04, 28), d.x, (HIGH + LOW) / 2, 0)
      k.hold([grip, ...d.body], {
        plane: 'wall',
        start: (p) => (beat(d, angle(d, p), p.y), (from = p.clone())),
        // a finger drawn over the holes makes them purr
        move: (p) => {
          if (!from || Math.hypot(p.x - from.x, p.y - from.y) < 0.055 || Math.abs(p.x - d.x) > R || p.y < LOW || p.y > HIGH) return
          from.copy(p)
          d.answer = []
          d.strike(Math.asin((p.x - d.x) / R), p.y, 0.5)
          k.sound(d.j * 2 + Math.round((p.x - d.x + R) * 8), 'drum')
          if (d.heard.length) d.heard[d.heard.length - 1].t = Math.max(d.heard[d.heard.length - 1].t, now - 0.3)
        },
        end: () => (from = null),
      })
      k.hot.push([d.x, 1, 0.3])
    })
    // the finger is already answered when it goes down; this is for the children who show it
    k.onTouch.push((p) => {
      if (k.alone) return
      const d = drums[p.x > 0 ? 1 : 0]
      if (p.y > LOW - 0.1 && p.y < HIGH + 0.1) beat(d, angle(d, p), p.y)
    })
    k.ticks.push((t) => {
      now = t
      fresh()
      for (const d of drums) {
        if (d.heard.length && t - d.heard[d.heard.length - 1].t > 0.95) {
          const b = d.heard
          const gaps = b.slice(1).map((v, i) => Math.min(0.9, v.t - b[i].t))
          const pace = gaps.length ? clamp([...gaps].sort((p, q) => p - q)[gaps.length >> 1], 0.17, 0.5) : 0.32
          let at = t + 0.05
          d.answer = b.map((v, i) => ({ ...v, t: (at += i ? gaps[i - 1] : 0) }))
          // and what was missing: two short, one long, both poles together
          const end = b[b.length - 1]
          ;[1, 0.5, 0.5].forEach((g, i) => d.answer.push({ t: (at += pace * g), a: end.a * 0.4 + (i - 1) * 0.45, y: LOW + 0.12 + i * 0.09 }))
          d.answer.push({ t: at + pace, a: 0, y: 1, all: true })
          d.heard = []
        }
        while (d.answer.length && d.answer[0].t <= t) {
          const v = d.answer.shift()!
          d.strike(v.a, v.y, v.all ? -1.5 : -1)
          if (v.all) for (const o of drums) if (o !== d) o.strike(0, 1, -1.2)
          k.sound(4 + d.j * 2 + (d.answer.length % 3))
          if (!d.answer.length) d.done = t
        }
      }
      k.word = drums.some((d) => d.answer.length) ? 'עכשיו העמוד' : drums.some((d) => d.heard.length) ? 'מקשיב…' : drums.some((d) => t - d.done < 3.5) ? 'עכשיו אתם' : null
    })
    drums.forEach(({ x, j }) => {
      const rhythm = j ? [5.6, 5.9, 6.4, 6.7] : [1.2, 1.5, 1.8, 2.3]
      const [px, pz, turn] = [x - 0.36, 0.4, Math.PI - 0.7]
      k.play(9.5, [{ t: 0, x: px, z: pz, turn, do: j ? 'idle' : 'reach' }, ...rhythm.map((t, i): Key => ({ t, x: px, z: pz, turn, do: 'reach', hit: [x + 0.02 + (i % 2) * 0.06, 0.97 + (i % 3) * 0.05, 0.23] })), { t: rhythm[3] + 0.4, x: px, z: pz, turn, do: 'idle' }], { kind: j })
    })
  },

  // A row of cast bollards against parking. Each has a cap of opal glass on a spring. A pat sends the light running through the studs in the
  // pavement to the next cap; whoever pats it there has caught it, and it runs again, faster. A finger drawn from cap to cap lights a gate.
  208(k) {
    const [wide, tall]: Eye[] = [{ eye: [0, 1.24, 1.98], aim: [0, 0.56, -0.1] }, { eye: [0, 1.6, 1.6], aim: [0, 0.52, -0.1] }]
    beside(k, wide, tall, 0.42)
    const STEP = 0.68
    const xs = [-2, -1, 0, 1, 2].map((i) => i * STEP)
    const [TOP, GAP] = [0.762, 0.062]
    // the kerb, and the painted strip of the road behind it
    k.setting('gone', () => {
      for (const [i, c] of ['#CFC9BD', '#D6D0C5', '#C9C2B5'].entries()) one(k, c, 'concrete', [0, 1, 2, 3, 4].filter((n) => n % 3 === i).map((n) => slab(0.74, 0.15, 0.15, -1.5 + n * 0.75, -0.03 + (n % 2) * 0.002, -0.5, 0.018)))
      k.box(3.75, 0.03, 0.52, '#C6D6BF', 0, -0.005, -0.85, { of: 'concrete', round: 0.008 })
      k.box(3.75, 0.034, 0.07, '#EDE8DC', 0, -0.005, -1.13, { of: 'plaster', round: 0.008 })
      // the pavement they are set in
      k.box(3.75, 0.012, 0.8, '#8F8A81', 0, -0.008, -0.02, { of: 'concrete', round: 0.004 })
      for (const [i, c] of ['#CBC6BC', '#D2CDC3', '#C4BFB5'].entries()) one(k, c, 'concrete', Array.from({ length: 20 }, (_, n) => n).filter((n) => (n * 7) % 5 % 3 === i).map((n) => slab(0.369, 0.02, 0.394, -1.6875 + (n % 10) * 0.375, -0.012 + ((n * 3) % 4) * 0.0006, -0.22 + Math.floor(n / 10) * 0.4, 0.005)))
    })
    k.host(() => {
      one(k, '#41484D', 'enamel', xs.map((x) => turned([[0, 0.02], [0.135, 0.02], [0.14, 0.024], [0.14, 0.03], [0.108, 0.036], [0.1, 0.05], [0.096, 0.085], [0.09, 0.1], [0.083, 0.104], [0.082, 0.58], [0.088, 0.585], [0.0895, 0.595], [0.088, 0.605], [0.082, 0.61], [0.082, 0.66], [0.09, 0.672], [0.094, 0.68], [0.094, 0.694], [0.09, 0.7], [0.0, 0.7]], 48).translate(x, 0, 0)))
      one(k, '#A7ABA9', 'steel', [
        ...xs.flatMap((x, n) => [0, 1, 2, 3].map((i) => bolt(x + Math.sin(i * 1.571 + 0.6 + n * 0.12) * 0.121, 0.03, Math.cos(i * 1.571 + 0.6 + n * 0.12) * 0.121, 0.85))),
        ...xs.map((x) => pipe(0.158, 0.012, x, 0.006, 0, 40)),
        ...xs.map((x) => pipe(0.03, 0.08, x, 0.69, 0, 20)),
      ])
      // every bumper and every bag has met them
      wear(k, [
        ...xs.flatMap((x, n): Worn[] => [...pole(x, 0, 0.083, 0.1, 0.57, n + 5), { m: 'edge', at: [x, 0.595, 0], w: 0.2, h: 0.02, r: 0.0895, turn: 0.4 - n * 0.3 }, { m: 'dust', at: [x, 0.0125, 0], w: 0.5, h: 0.5, on: 'top', k: 1 }, { m: 'rust', at: [x + 0.03, 0.0122, 0.2], w: 0.12, h: 0.16, on: 'top', k: 0.55 }]),
      ])
    })
    k.setting('gone', () => wear(k, [
      ...row('soil', [-1.875, 0.05, -0.425], 3.75, 0.1, { k: 0.8 }), ...row('dust', [-1.875, 0.0105, 0.05], 3.75, 0.7, { on: 'top', step: 0.75 }), ...row('edge', [-1.875, 0.11, -0.425], 3.75, 0.03, { step: 0.5, k: 0.4 }), { m: 'ring', at: [-0.36, 0.0105, 0.2], w: 0.4, h: 0.3, on: 'top' }, { m: 'crack', at: [1.1, 0.0105, 0.18], w: 0.3, h: 0.38, on: 'top', k: 0.7 },
    ]))
    const coil = new THREE.TubeGeometry(new (class extends THREE.Curve<THREE.Vector3> {
      getPoint(u: number, to = new THREE.Vector3()) {
        const y = clamp((u - 0.08) / 0.84, 0, 1)
        return to.set(Math.cos(u * TAU * 4) * 0.066, y * GAP, Math.sin(u * TAU * 4) * 0.066)
      }
    })(), 110, 0.0062, 8)
    const domed = turned([[0, 0.002], [0.1, 0.002], [0.112, 0.006], [0.115, 0.016], [0.115, 0.052], [0.111, 0.063], [0.1, 0.071], [0.08, 0.0745], [0, 0.077]].map(([r, y]) => [r, y + 0.012] as [number, number]), 56)
    const seatOf = turned([[0, 0], [0.1, 0], [0.118, 0.003], [0.1195, 0.012], [0.1185, 0.02], [0.113, 0.021]], 56)
    const caps = xs.map((x) => {
      const g = new Kit()
      const glass = g.solid(domed.clone(), '#EFEBE0', [0, 0, 0], { of: 'enamel', own: true }).material as THREE.MeshStandardMaterial
      const rim = g.solid(seatOf.clone(), '#B9BDBB', [0, 0, 0], { of: 'steel' })
      rim.receiveShadow = true
      g.group.position.set(x, TOP, 0)
      g.group.userData.part = 'cap'
      k.add(g.group)
      const spring = k.solid(coil, '#C4C8C6', [x, 0.7, 0], { of: 'steel' })
      spring.userData.part = 'spring'
      return { x, glass, body: g.group, spring, y: 0, v: 0, held: false, light: 0, flash: 0 }
    })
    // studs of glass between them, flush with the paving
    const spots = xs.slice(1).flatMap((x) => [0, 1, 2, 3, 4].map((i) => x - STEP / 2 + (i - 2) * 0.082))
    one(k, '#B5B9B7', 'steel', spots.map((x) => turned([[0.032, 0], [0.032, 0.007], [0.028, 0.011], [0.0225, 0.012], [0.0215, 0.008]], 24).translate(x, 0.008, 0)))
    const studs = many(turned([[0.022, 0], [0.02, 0.004], [0.012, 0.0065], [0, 0.007]].reverse() as [number, number][], 20).translate(0, 0.012, 0), new THREE.MeshBasicMaterial(), spots.length, false)
    ;(studs.material as THREE.MeshBasicMaterial).side = THREE.DoubleSide
    k.add(studs)
    const m4 = new THREE.Matrix4()
    spots.forEach((x, i) => studs.setMatrixAt(i, m4.makeTranslation(x, 0, 0)))
    const [cold, warm, tone, opal, sun] = [new THREE.Color('#6F6A60'), new THREE.Color('#FFD23F'), new THREE.Color(), new THREE.Color('#EFEBE0'), new THREE.Color('#FFC928')]
    const stud = new Float32Array(spots.length)

    // ---- the game
    let [now, was] = [0, 0]
    /** where the light is: on a cap until `till`, or on its way since `since` */
    let light: { on: number; to: number; since: number; till: number; hops: number; way: number } | null = null
    let [score, best, said, saidTill] = [0, 0, null as string | null, 0]
    let [cheer, cheerAt] = [-9, 0]
    let gate: { a: number; b: number; till: number } | null = null
    let relaunch: { at: number; from: number } | null = null
    const say = (w: string, long: number) => ((said = w), (saidTill = now + long))
    const [flight, stay] = [() => Math.max(0.16, 0.34 * 0.93 ** score), () => Math.max(0.42, 0.95 * 0.9 ** score)]
    // on a narrow screen only the three in the middle are seen, and they play
    const field = () => (upright() && k.alone ? [1, 3] : [0, 4])
    const next = (from: number, way: number) => {
      const [a, b] = field()
      // at first it runs along the row; whoever caught three has to guess where it comes out
      if (score >= 3) {
        const free = xs.map((_, i) => i).filter((i) => i >= a && i <= b && i !== from)
        return { to: free[Math.floor(Math.random() * free.length)], way }
      }
      if (from + way < a || from + way > b) way = -way
      return { to: from + way, way }
    }
    const launch = (from: number, way = from >= 2 && from !== 2 ? -1 : 1) => {
      light = { on: from, ...next(from, way), since: now, till: 0, hops: 0 }
    }
    const pat = (i: number) => {
      const c = caps[i]
      c.v -= 0.9
      gate = null
      const l = light
      const there = l && (l.till ? l.on === i : now - l.since < 0.13 && l.on === i && l.hops > 0)
      if (there) {
        score++
        best = Math.max(best, score)
        ;[cheer, cheerAt] = [now, i]
        light = null
        relaunch = { at: now + 0.85, from: i }
        say(score === 1 ? 'תפסתם!' : `${score} ברצף`, 9)
        ;[0, 2, 4, 7].slice(0, Math.min(4, 1 + score)).forEach((n) => k.sound(n))
      } else if (!l && !relaunch) {
        score = 0
        c.flash = 1
        launch(i)
        say('תפסו את האור', 4)
        k.sound(i)
      } else k.sound(i, 'drum')
    }
    // whoever comes to play begins afresh, whatever the children before her did
    let mine = false
    const fresh = () => {
      if (k.alone && !mine) (light = relaunch = gate = null), (score = 0), (said = null)
      mine = k.alone
    }
    let [grip, hand] = [-1, -1]
    const handles = xs.map((x) => handle(k, new THREE.CylinderGeometry(0.17, 0.15, 0.24, 16), x, 0.8, 0))
    k.hold([...handles, ...caps.map((c) => c.body)], {
      plane: 'floor',
      start: (p) => (fresh(), (grip = hand = nearest(xs, p.x)), (caps[grip].held = true), pat(grip)),
      move: (p) => {
        const i = nearest(xs, p.x)
        if (grip < 0 || i === hand || Math.abs(p.x - xs[i]) > 0.17) return
        if (hand !== grip) caps[hand].held = false
        hand = i
        if (i === grip) return
        // two caps held together: a line lights up between them, a gate or a finish
        caps[i].held = true
        light = relaunch = null
        gate = { a: Math.min(grip, i), b: Math.max(grip, i), till: now + 7 }
        say('שער! עוברים בו', 6)
        k.sound(1), k.sound(5)
      },
      end: () => {
        for (const c of caps) c.held = false
        grip = hand = -1
      },
    })
    k.onTouch.push((p) => {
      if (k.alone || p.y < 0.5) return
      const i = nearest(xs, p.x)
      caps[i].v -= 0.4
      pat(i)
    })
    k.ticks.push((t) => {
      now = t
      const dt = clamp(t - was, 0, 0.04)
      was = t
      fresh()
      if (relaunch && t > relaunch.at) launch(relaunch.from, relaunch.from >= 2 ? -1 : 1), (relaunch = null)
      if (light && !light.till && t - light.since > flight() * Math.sqrt(Math.abs(light.to - light.on))) {
        light.on = light.to
        light.till = t + stay()
        light.hops++
        k.sound(light.on)
      } else if (light?.till && t > light.till) {
        // it got away: twice along the row is all it gives
        if (light.hops >= 7) (light = null), say('ברח!', 2.4), (score = 0)
        else Object.assign(light, next(light.on, light.way), { since: t, till: 0 })
      }
      if (gate && t > gate.till) gate = null
      k.word = said && t < saidTill ? said : null
      const age = t - cheer
      caps.forEach((c, i) => {
        // a heavy cap on a spring
        const to = c.held ? -0.042 : light?.till && light.on === i ? 0.004 : 0
        c.v += ((to - c.y) * 900 - c.v * 17) * dt
        c.y = Math.max(-0.048, c.y + c.v * dt)
        if (c.y === -0.048) c.v *= -0.25
        c.body.position.y = TOP + c.y
        c.spring.scale.y = (GAP + c.y) / GAP
        c.flash = Math.max(0, c.flash - dt * 4)
        const glad = age < 1.1 ? Math.max(0, 1 - Math.abs(age * 6 - Math.abs(i - cheerAt)) / 1.3) : 0
        const wait = light || gate || relaunch ? 0 : 0.2 * Math.max(0, Math.sin(t * 1.5 - i * 0.7)) ** 3
        const on = Math.max(light?.till && light.on === i ? 1 : 0, gate && (gate.a === i || gate.b === i) ? 0.95 : 0, glad, c.flash, relaunch?.from === i ? 0.7 : 0, wait)
        c.light += (on - c.light) * (1 - Math.exp(-dt * (on > c.light ? 40 : 9)))
        c.glass.color.copy(opal).lerp(sun, Math.min(1, c.light * 1.4))
        c.glass.emissive.copy(sun)
        c.glass.emissiveIntensity = 0.03 + c.light * 0.85
      })
      const run = light && !light.till ? xs[light.on] + (xs[light.to] - xs[light.on]) * ((t - light.since) / (flight() * Math.sqrt(Math.abs(light.to - light.on)))) : null
      spots.forEach((x, i) => {
        const on = Math.max(run === null ? 0 : 1 - Math.abs(x - run) / 0.12, gate && x > xs[gate.a] && x < xs[gate.b] ? 0.85 + 0.15 * Math.sin(t * 9 - i) : 0, age < 1.1 ? 1 - Math.abs(age * 5 - Math.abs(x - xs[cheerAt])) / 0.3 : 0, 0)
        stud[i] += (on - stud[i]) * (1 - Math.exp(-dt * (on > stud[i] ? 60 : 11)))
        studs.setColorAt(i, tone.copy(cold).lerp(warm, Math.min(1, stud[i] * 1.2)))
      })
      studs.instanceColor!.needsUpdate = true
    })
    k.hot.push([-STEP, 0.95, 0], [0, 0.95, 0])
    const low = { turn: Math.PI, do: 'low' as const }
    k.play(9, [{ t: 0, x: -1.5, z: 0.75 }, { t: 0.9, x: -0.76, z: 0.42, ...low }, { t: 1.4, x: -0.76, z: 0.42, ...low, hit: [-STEP, 0.83, 0] }, { t: 1.9, x: -0.76, z: 0.42, ...low }, { t: 3.7, x: 0.6, z: 0.42, ...low }, { t: 3.95, x: 0.6, z: 0.42, ...low, hit: [STEP, 0.83, 0] }, { t: 4.8, x: 0.7, z: 0.45, turn: 0, do: 'wave' }, { t: 6.6, x: 0.7, z: 0.6, turn: 0 }])
  },

  // An ordinary bench in dark paint that turns pale where it is warm. A finger draws, a hand leaves a hand, whoever sat is still there for a while.
  209(k) {
    const [wide, tall]: Eye[] = [{ eye: [0, 1.5, 1.22], aim: [0, 0.58, -0.12] }, { eye: [0, 1.95, 1.0], aim: [0, 0.55, -0.08] }]
    beside(k, wide, tall, 0.36)
    const [L, SEAT, FRONT, BACK] = [2.1, 0.455, 0.245, -0.235]
    const paintOf = '#5C4A3F'
    // ---- the frames: cast iron, bent as such benches are
    const strap = (line: [number, number][], w: number, x: number, thick = 0.038) => {
      const at = new THREE.SplineCurve(line.map((p) => new THREE.Vector2(...p))).getPoints(line.length * 7)
      const edge = (s: number) => at.map((p, i) => {
        const [a, b] = [at[Math.max(0, i - 1)], at[Math.min(at.length - 1, i + 1)]]
        const d = b.clone().sub(a).normalize()
        const wide = w * (1 + 0.18 * Math.cos((i / (at.length - 1)) * TAU))
        return new THREE.Vector2(p.x - d.y * s * wide * 0.5, p.y + d.x * s * wide * 0.5)
      })
      // drawn in z and y, then turned to stand across the bench
      return new THREE.ExtrudeGeometry(new THREE.Shape([...edge(1), ...edge(-1).reverse()]), { depth: thick, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 3 }).rotateY(-Math.PI / 2).translate(x + thick / 2, 0, 0)
    }
    const frames = [-0.88, 0.88]
    one(k, '#35322F', 'enamel', frames.flatMap((x) => [
      strap([[0.235, 0.015], [0.2, 0.12], [0.165, 0.24], [0.185, 0.34], [0.225, 0.405]], 0.046, x),
      strap([[-0.33, 0.015], [-0.27, 0.13], [-0.215, 0.26], [-0.225, 0.38], [-0.272, 0.52], [-0.325, 0.74], [-0.372, 0.93]], 0.046, x),
      strap([[0.25, 0.4], [0.1, 0.392], [-0.06, 0.39], [-0.23, 0.4]], 0.036, x),
      strap([[0.175, 0.26], [0.06, 0.32], [-0.06, 0.32], [-0.21, 0.27]], 0.026, x, 0.026),
      strap([[0.21, 0.405], [0.262, 0.5], [0.225, 0.62], [0.1, 0.645], [-0.08, 0.632], [-0.295, 0.64]], 0.034, x),
      slab(0.075, 0.016, 0.12, x, 0, 0.235, 0.005), slab(0.075, 0.016, 0.12, x, 0, -0.33, 0.005),
    ]))
    one(k, '#8F9391', 'steel', frames.flatMap((x) => [0.27, -0.365].map((z) => bolt(x, 0.016, z, 0.8))))
    one(k, '#C9C3B8', 'concrete', frames.map((x) => slab(0.17, 0.03, 0.74, x, -0.028, -0.045, 0.006)))
    // ---- the boards
    const lean = 0.2
    const [seatN, seatW] = [5, 0.086]
    const seatAt = Array.from({ length: seatN }, (_, i) => BACK + seatW / 2 + (i * (FRONT - BACK - seatW)) / (seatN - 1))
    const [backLow, backHigh, backW] = [0.045, 0.415, 0.108]
    const backAt = [0, 1, 2].map((i) => backLow + backW / 2 + (i * (backHigh - backLow - backW)) / 2)
    const [cos, sin] = [Math.cos(lean), Math.sin(lean)]
    /** the back is measured from where it meets the seat, upwards along itself */
    const foot = [0.5, -0.247]
    const boards = (of: 'seat' | 'back') => {
      const g = mergeGeometries((of === 'seat' ? seatAt : backAt).map((c, i) => {
        const b = new RoundedBoxGeometry(L - (i % 2) * 0.004, of === 'seat' ? 0.036 : backW, of === 'seat' ? seatW : 0.032, 3, 0.008)
        inMetres(b, 1.1)
        const uv = b.getAttribute('uv')
        // every board is another piece of the tree
        for (let n = 0; n < uv.count; n++) uv.setXY(n, uv.getY(n) + i * 0.37, uv.getX(n) + i * 0.23)
        return of === 'seat' ? b.translate(((i * 7) % 3) * 0.002, SEAT - 0.018, c) : b.translate(0, 0, -0.016).rotateX(-lean).translate(0, foot[0] + c * cos, foot[1] - c * sin)
      }))
      g.userData.metres = true
      return g
    }
    // the warmth has its own map on every surface, in cells of 4 mm
    type Sheet = { heat: Float32Array; w: number; h: number; deep: number; low: number; map: THREE.DataTexture; awake: boolean }
    const grains = grain('pbr/oak_veneer_01-diff.webp', 1.1)
    const sheetOf = (of: 'seat' | 'back'): Sheet => {
      const [w, low, deep] = [512, of === 'seat' ? BACK - 0.01 : backLow - 0.01, of === 'seat' ? FRONT - BACK + 0.02 : backHigh - backLow + 0.02]
      const h = Math.round((deep / L) * w)
      const map = new THREE.DataTexture(new Uint8Array(w * h * 4), w, h)
      map.colorSpace = THREE.SRGBColorSpace
      map.magFilter = map.minFilter = THREE.LinearFilter
      map.channel = 1
      const g = boards(of)
      const [p, uv1] = [g.getAttribute('position'), new Float32Array(g.getAttribute('position').count * 2)]
      for (let i = 0; i < p.count; i++) {
        const v = of === 'seat' ? p.getZ(i) : (p.getY(i) - foot[0]) * cos - (p.getZ(i) - foot[1]) * sin
        uv1.set([p.getX(i) / L + 0.5, (v - low) / deep], i * 2)
      }
      g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2))
      k.solid(g, paintOf, [0, 0, 0], { of: 'wood' })
      const over = k.solid(g, '#EBC9B4', [0, 0, 0], { of: 'wood', own: true })
      const m = over.material as THREE.MeshStandardMaterial
      m.map = map
      m.alphaMap = grains
      m.color.set('#ffffff')
      m.emissive.set('#000000')
      m.transparent = true
      m.depthWrite = false
      m.polygonOffset = true
      m.polygonOffsetFactor = m.polygonOffsetUnits = -2
      over.castShadow = false
      over.renderOrder = 1
      return { heat: new Float32Array(w * h), w, h, deep, low, map, awake: true }
    }
    const sheets = { seat: sheetOf('seat'), back: sheetOf('back') }
    wear(k, frames.flatMap((x): Worn[] => [{ m: 'dust', at: [x, 0.002, 0.1], w: 0.17, h: 0.36, on: 'top' }, { m: 'dust', at: [x, 0.002, -0.24], w: -0.17, h: 0.34, on: 'top' }, { m: 'rust', at: [x, 0.0022, 0.29], w: 0.09, h: 0.07, on: 'top', k: 1 }, { m: 'rust', at: [x, 0.0022, -0.35], w: 0.09, h: 0.07, on: 'top', k: 1 }]))
    one(k, '#6E6962', 'steel', frames.flatMap((x) => [
      ...seatAt.flatMap((z) => [pipe(0.0075, 0.0016, x, SEAT - 0.0006, z, 14)]),
      ...backAt.map((c) => new THREE.CylinderGeometry(0.0075, 0.0075, 0.0016, 14).rotateX(Math.PI / 2 - lean).translate(x, foot[0] + c * cos + 0.0004 * sin, foot[1] - c * sin + 0.0004)),
    ]))

    /** warms the cells round a place: `far` says how far a cell is from the body, below 0 is inside */
    const press = (s: Sheet, x: number, v: number, reach: number, soft: number, much: number, far: (dx: number, dv: number) => number, add = false) => {
      const cell = L / s.w
      const [cx, cy] = [(x + L / 2) / cell, (v - s.low) / cell]
      const r = Math.ceil(reach / cell)
      for (let j = Math.max(0, Math.floor(cy - r)); j <= Math.min(s.h - 1, cy + r); j++) for (let i = Math.max(0, Math.floor(cx - r)); i <= Math.min(s.w - 1, cx + r); i++) {
        const w = much * (1 - smooth(-soft * 0.5, soft, far((i + 0.5 - cx) * cell, (j + 0.5 - cy) * cell)))
        if (w <= 0) continue
        const n = j * s.w + i
        s.heat[n] = add ? Math.min(1.25, s.heat[n] + w) : Math.max(s.heat[n], w)
      }
      s.awake = true
    }
    const dab = (s: Sheet, x: number, v: number, r: number, much = 1.2) => press(s, x, v, r + 0.016, 0.013, much, (a, b) => Math.hypot(a, b) - r)
    const seg = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
      const [dx, dy] = [bx - ax, by - ay]
      const q = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
      return Math.hypot(x - ax - dx * q, y - ay - dy * q)
    }
    // a child's hand, 15 cm, its fingers up
    const palm = (x: number, y: number) => Math.min(
      Math.hypot(x / 1.05, (y + 0.004) / 1.0) - 0.034, seg(x, y, -0.024, 0.02, -0.036, 0.07) - 0.0085, seg(x, y, -0.008, 0.03, -0.012, 0.086) - 0.009, seg(x, y, 0.009, 0.03, 0.012, 0.083) - 0.009, seg(x, y, 0.024, 0.02, 0.034, 0.066) - 0.008, seg(x, y, 0.022, -0.012, 0.062, 0.022) - 0.0105)
    const sole = (x: number, y: number) => Math.min(Math.hypot(x / 0.036, (y - 0.045) / 0.055) - 1, Math.hypot(x / 0.029, (y + 0.06) / 0.034) - 1) * 0.034
    const sat = (x: number, y: number) => (Math.hypot((Math.abs(x) - 0.082 - y * 0.12) / 0.094, y / 0.135) - 1) * 0.09
    const turnTo = (f: (x: number, y: number) => number, a: number, flip = 1) => (x: number, y: number) => f((x * Math.cos(a) + y * Math.sin(a)) * flip, -x * Math.sin(a) + y * Math.cos(a))
    // warmth goes into the paint, not onto it at once
    const slow: { s: Sheet; x: number; v: number; reach: number; far: (x: number, y: number) => number; left: number; much: number }[] = []
    let hands = 0
    const hand = (s: Sheet, x: number, v: number) => {
      const [side, a] = [hands % 2 ? 1 : -1, Math.sin(++hands * 5) * 0.28]
      // on the seat the fingers point away, to the back
      const f = turnTo(palm, a, side)
      slow.push({ s, x, v, reach: 0.12, far: s === sheets.seat ? (dx, dv) => f(dx, -dv) : f, left: 0.4, much: 1.15 })
    }
    // who was here before she came
    press(sheets.seat, -0.35, 0.02, 0.32, 0.05, 0.82, sat)
    press(sheets.back, 0.3, 0.28, 0.12, 0.012, 0.75, turnTo(palm, -0.15))
    press(sheets.seat, 0.62, 0.05, 0.13, 0.014, 0.62, turnTo(sole, 0.2)), press(sheets.seat, 0.75, 0.02, 0.13, 0.014, 0.5, turnTo(sole, 0.1))

    // ---- the finger. It is followed over the edge from the seat to the back: from the eye through it, to whatever board it meets
    const from = new THREE.Vector3(...wide.eye)
    const eyeOf = new THREE.Vector3()
    const seen = k.group.children.find((o) => o instanceof THREE.Mesh)!
    seen.onBeforeRender = (_r, _s, camera) => {
      eyeOf.setFromMatrixPosition(camera.matrixWorld)
      k.group.worldToLocal(eyeOf)
      if (k.alone) from.copy(eyeOf)
    }
    const meet = (p: THREE.Vector3): { s: Sheet; x: number; v: number } | null => {
      const d = eyeOf.copy(p).sub(from)
      const q = (SEAT - from.y) / d.y
      const [x, z] = [from.x + d.x * q, from.z + d.z * q]
      if (q > 0 && z > BACK - 0.02 && z < FRONT + 0.03 && Math.abs(x) < L / 2 + 0.02) return { s: sheets.seat, x, v: Math.min(z, FRONT) }
      // the back: every point of it answers y·sin + z·cos = c
      const c = foot[0] * sin + foot[1] * cos
      const w = (c - from.y * sin - from.z * cos) / (d.y * sin + d.z * cos)
      const [bx, by, bz] = [from.x + d.x * w, from.y + d.y * w, from.z + d.z * w]
      const v = (by - foot[0]) * cos - (bz - foot[1]) * sin
      return w > 0 && v > backLow - 0.02 && v < backHigh + 0.02 && Math.abs(bx) < L / 2 + 0.02 ? { s: sheets.back, x: bx, v } : null
    }
    let now = 0
    let finger: { s: Sheet; x: number; v: number } | null = null
    let [down, rested, went, touched] = [false, 0, 0, -99]
    const FINGER = 0.0125
    const draw = (p: THREE.Vector3) => {
      const to = meet(p)
      if (to && finger && finger.s === to.s) {
        const long = Math.hypot(to.x - finger.x, to.v - finger.v)
        const n = Math.max(1, Math.ceil(long / 0.006))
        for (let i = 1; i <= n; i++) dab(to.s, finger.x + ((to.x - finger.x) * i) / n, finger.v + ((to.v - finger.v) * i) / n, FINGER)
        went += long
        if (long > 0.004) rested = now
      } else if (to) dab(to.s, to.x, to.v, FINGER), (rested = now)
      finger = to
      touched = now
    }
    k.hold([handle(k, new THREE.BoxGeometry(L, 0.02, FRONT - BACK), 0, SEAT - 0.011, (FRONT + BACK) / 2), handle(k, new THREE.BoxGeometry(L, backHigh - backLow, 0.02).translate(0, (backHigh + backLow) / 2, -0.011).rotateX(-lean), 0, foot[0], foot[1]), ...k.group.children.filter((o) => (o as THREE.Mesh).geometry?.getAttribute('uv1'))], {
      plane: 'floor',
      start: (p) => ((down = true), (finger = null), (went = 0), draw(p)),
      move: draw,
      // a pat that did not go anywhere was a whole hand
      end: () => {
        if (finger && went < 0.02 && now - rested < 0.45) hand(finger.s, finger.x, finger.v)
        down = false
        finger = null
      },
    })
    k.onTouch.push((p) => {
      if (k.alone || p.y < 0.35) return
      if (p.y < 0.52) hand(sheets.seat, p.x, clamp(p.z, BACK + 0.08, FRONT - 0.05))
      else hand(sheets.back, p.x, clamp((p.y - foot[0]) / cos, 0.08, 0.33))
    })
    const [edge, body, hot, tone] = [new THREE.Color('#A8674F'), new THREE.Color('#E3B49C'), new THREE.Color('#F6E3D2'), new THREE.Color()]
    // the colours of the paint by warmth, reckoned once
    const ramp = new Uint8Array(256 * 4)
    for (let i = 0; i < 256; i++) {
      const h = (i / 255) * 1.25
      tone.copy(edge).lerp(body, smooth(0.15, 0.6, h)).lerp(hot, smooth(0.65, 1.2, h))
      const [r, g, b] = [tone.getHex() >> 16, (tone.getHex() >> 8) & 255, tone.getHex() & 255]
      ramp.set([r, g, b, Math.round(245 * smooth(0.1, 0.6, h))], i * 4)
    }
    let [was, spread, turn] = [0, 0, false]
    k.ticks.push((t) => {
      now = t
      const dt = clamp(t - was, 0, 0.1)
      was = t
      // a finger that stays warms more and more round it
      if (down && finger) dab(finger.s, finger.x, finger.v, FINGER + 0.034 * (1 - Math.exp(-Math.max(0, t - rested - 0.25) / 1.6)), 1.25), (touched = t)
      for (let i = slow.length - 1; i >= 0; i--) {
        const w = slow[i]
        press(w.s, w.x, w.v, w.reach, 0.011, (w.much * dt) / 0.4, w.far, true)
        if ((w.left -= dt) <= 0) slow.splice(i, 1)
      }
      const cool = Math.exp(-dt / 27)
      spread += dt
      turn = spread > 0.12
      if (turn) spread = 0
      let warmest = 0
      for (const s of [sheets.seat, sheets.back]) {
        if (!s.awake) continue
        const { heat, w, h } = s
        const px = s.map.image.data as Uint8Array
        let most = 0
        for (let n = 0; n < heat.length; n++) {
          let v = heat[n] * cool
          // and it creeps a little into the wood around
          if (turn && v > 0.02 && n > w && n < heat.length - w) v += (heat[n - 1] + heat[n + 1] + heat[n - w] + heat[n + w] - 4 * v) * 0.012
          heat[n] = v
          if (v > most) most = v
          const c = Math.min(255, (v * 204) | 0) * 4
          const o = n * 4
          px[o] = ramp[c]
          px[o + 1] = ramp[c + 1]
          px[o + 2] = ramp[c + 2]
          px[o + 3] = ramp[c + 3]
        }
        void h
        s.map.needsUpdate = true
        s.awake = most > 0.08
        warmest = Math.max(warmest, most)
      }
      k.word = down || t - touched < 5 ? null : t - touched < 75 ? (warmest > 0.12 ? 'מתקרר…' : t - touched < 72 ? 'הספסל שכח' : null) : null
    })
    k.hot.push([0.1, 0.52, 0.1], [0.35, 0.78, -0.24])
    k.play(16, [{ t: 0, x: -0.9, z: 1 }, { t: 1.2, x: -0.3, z: 0.5, turn: 0 }, { t: 1.7, x: -0.3, z: 0.1, y: -0.02, turn: 0, do: 'sit' }, { t: 5.6, x: -0.3, z: 0.1, y: -0.02, turn: 0, do: 'sit' }, { t: 6.1, x: -0.25, z: 0.62, turn: Math.PI }, { t: 7.4, x: 0.35, z: 0.55, turn: Math.PI, do: 'low' }, { t: 8, x: 0.35, z: 0.55, turn: Math.PI, do: 'low', hit: [0.38, SEAT, 0.1] }, { t: 9.2, x: 0.35, z: 0.5, turn: Math.PI, do: 'reach', hit: [0.5, 0.8, -0.3] }, { t: 10.4, x: 0.35, z: 0.55, turn: Math.PI, do: 'idle' }, { t: 12.5, x: 0.95, z: 0.8, turn: Math.PI + 0.5 }])
    let sitting = 0
    k.onFilm.push((t) => {
      const s = t % 16
      if (s > 1.9 && s < 5.7 && now - sitting > 0.2) (sitting = now), press(sheets.seat, -0.3, 0.02, 0.32, 0.05, 1.05, sat), press(sheets.back, -0.3, 0.2, 0.22, 0.06, 0.6, (x, y) => (Math.hypot(x / 0.12, y / 0.15) - 1) * 0.12)
    })
  },

  // The painted fence of the drawing, and clamped to its bars small closed flowers of grey sheet steel. Whoever passes opens the one she passes,
  // and it stays open. At the gate a flower counts: one of its ten petals turns over for every flower that opened.
  214(k) {
    const FX = [-1.9, 0.72] as const
    const [wide, tall]: Eye[] = [{ eye: [-0.28, 1.2, 2.1], aim: [-0.33, 0.84, -0.3] }, { eye: [-1.15, 1.35, 1.75], aim: [-1.15, 0.85, -0.3] }]
    beside(k, wide, tall, 0.62)
    const Z = -0.34
    // ---- the ground it stands in, the strip of green behind, the fence: square bars with caps, a rail in front above and below
    const width = FX[1] - FX[0]
    const mid = (FX[0] + FX[1]) / 2
    k.host(() => k.box(width + 0.16, 0.05, 0.17, '#C9C3B8', mid, -0.032, Z, { of: 'concrete', round: 0.006 }))
    k.setting('gone', () => k.box(width + 1.1, 0.045, 0.46, '#A9BF9A', mid + 0.34, -0.02, Z - 0.34, { of: 'rubber', round: 0.012 }))
    k.setting('gone', () => wear(k, row('dust', [FX[0] - 0.2, 0.025, Z - 0.34], width + 1, 0.44, { on: 'top', step: 0.7 })))
    const white = '#EDEAE2'
    const barsAt = Array.from({ length: 21 }, (_, i) => FX[0] + 0.02 + (i * (width - 0.04)) / 20)
    k.host(() => {
      one(k, white, 'enamel', [
        ...barsAt.flatMap((x) => [slab(0.034, 1.32, 0.034, x, 0.01, Z, 0.004), slab(0.042, 0.03, 0.042, x, 1.33, Z, 0.005)]),
        slab(width + 0.02, 0.055, 0.026, mid, 1.2, Z + 0.029, 0.005), slab(width + 0.02, 0.045, 0.026, mid, 0.17, Z + 0.029, 0.005),
      ])
      one(k, '#A9ADAB', 'steel', [...[0, 10, 20].flatMap((i) => [slab(0.12, 0.008, 0.12, barsAt[i], 0.018, Z, 0.002), ...[-1, 1].map((s) => bolt(barsAt[i] + s * 0.043, 0.026, Z + 0.038, 0.55))]), ...barsAt.flatMap((x) => [1.2275, 0.1925].map((y) => new THREE.SphereGeometry(0.0065, 10, 6).scale(1, 1, 0.5).translate(x, y, Z + 0.042)))])
    })
    const face = Z + 0.017
    k.host(() => {
      wear(k, [
        ...barsAt.flatMap((x, i): Worn[] => [{ m: 'soil', at: [x, 0.095, face], w: 0.034 * (i % 2 ? -1 : 1), h: 0.15, k: 0.9 }, { m: 'rust', at: [x, 1.115, face], w: 0.033, h: 0.17, k: 0.3 + ((i * 7) % 5) * 0.14 }, { m: i % 3 ? 'scratch' : 'chips', at: [x, 0.42 + ((i * 5) % 7) * 0.09, face], w: 0.033, h: 0.12, k: 0.8 }, { m: 'rain', at: [x, 1.29, face], w: 0.033, h: 0.08, k: 0.8 }]),
        ...row('edge', [FX[0], 1.211, Z + 0.042], width, 0.022, { step: 0.3, k: 0.9 }), ...row('edge', [FX[0], 0.181, Z + 0.042], width, 0.022, { step: 0.3, k: 0.9 }), ...row('hands', [FX[0], 1.238, Z + 0.042], width, 0.034, { step: 0.3 }),
        ...row('dust', [FX[0], 0.018, Z + 0.05], width, 0.07, { on: 'top' }), ...[0, 10, 20].map((i): Worn => ({ m: 'rust', at: [barsAt[i], 0.0265, Z + 0.04], w: 0.11, h: 0.04, on: 'top' })),
      ])
    })
    // ---- the flowers
    const bed: [number, number][] = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18].map((b, i) => [barsAt[b + 1], [0.94, 0.55, 1.03, 0.68, 1.0, 0.52, 0.93, 0.6, 1.04, 0.66][i]])
    const { front, back, heart, hub, box } = flowerParts()
    const total = bed.length * P
    const enamel = matter('tinted', '#ffffff').clone()
    const [inner, outer] = [many(front, enamel, total), many(back, matter('steel', '#A9ADAB'), total)]
    inner.castShadow = outer.castShadow = false
    const hearts = many(heart, matter('tinted', '#F2C94C'), bed.length)
    const eyes = many(new RoundedBoxGeometry(0.115, 0.115, 0.03, 2, 0.012).translate(0, 0, 0.232), matter('steel', '#6A6D6C'), bed.length, false)
    const hubs = many(hub, matter('steel', '#8E9390'), bed.length)
    k.group.add(inner, outer, hearts, hubs, eyes)
    // behind each its little housing, clamped round the bar: the reader and the motor
    const HEAD = Z + 0.125
    one(k, '#D3D2CB', 'enamel', bed.map(([x, y]) => box.house.clone().translate(x, y, Z)))
    one(k, '#8F9492', 'steel', bed.map(([x, y]) => box.clamp.clone().translate(x, y, Z)))
    const heads = bed.map(([x, y], i) => ({ x, y, r: 0.118 + ((i * 7) % 5) * 0.006, open: false, since: -99, tilt: 0, tiltV: 0, spin: 0, spinV: 0, o: new Float32Array(P), v: new Float32Array(P) }))
    const full = Array.from({ length: total }, (_, i) => new THREE.Color('#D4575F').multiplyScalar(0.92 + (((i >> 3) * 3 + (i % P) * 5) % 4) * 0.022))
    const tone = new THREE.Color()

    // ---- the gate post and the flower that counts
    const [gx, gy, gz] = [1.06, 1.14, Z + 0.09]
    k.host(() => {
      k.box(0.5, 1.66, 0.17, '#DDD8CD', gx, 0, Z, { of: 'concrete', round: 0.012 })
      k.box(0.44, 0.03, 0.12, '#8F8A82', gx, -0.02, Z, { of: 'concrete', round: 0.004 })
      wear(k, [{ m: 'rain', at: [gx, 1.42, Z + 0.085], w: 0.48, h: 0.46 }, { m: 'soil', at: [gx, 0.17, Z + 0.085], w: 0.49, h: 0.33 }, { m: 'hands', at: [gx, gy - 0.05, Z + 0.085], w: 0.48, h: 0.6, k: 0.9 }, { m: 'rain', at: [gx, 0.82, Z + 0.085], w: 0.3, h: 0.36, k: 0.7 }, { m: 'crack', at: [gx - 0.14, 0.36, Z + 0.085], w: 0.18, h: 0.4, k: 0.7 }, { m: 'rain', at: [gx + 0.25, 1.4, Z], w: 0.16, h: 0.5, on: 'right' }, { m: 'soil', at: [gx + 0.25, 0.17, Z], w: 0.16, h: 0.32, on: 'right' }, { m: 'dust', at: [gx, 1.66, Z], w: 0.48, h: 0.16, on: 'top' }])
    })
    one(k, '#B9BDBB', 'steel', [
      new THREE.TorusGeometry(0.215, 0.006, 10, 64).translate(gx, gy, gz + 0.004), new THREE.CylinderGeometry(0.075, 0.08, 0.03, 40).rotateX(Math.PI / 2).translate(gx, gy, gz + 0.01),
      ...Array.from({ length: 10 }, (_, i) => bar(0.0045, [gx, gy, gz + 0.02], [gx + Math.sin((i / 10) * TAU) * 0.215, gy + Math.cos((i / 10) * TAU) * 0.215, gz + 0.02], 8)),
    ])
    // hinge pins where the gate hangs
    k.host(() => one(k, '#B9BDBB', 'steel', [...[0.4, 1.3].map((y) => pipe(0.013, 0.09, gx + 0.272, y, Z + 0.04, 16)), ...[0.43, 1.33].map((y) => slab(0.05, 0.03, 0.02, gx + 0.25, y, Z + 0.04, 0.003))]))
    const leafOf = (z: number) => {
      const s = new THREE.Shape(new THREE.EllipseCurve(0, 0.15, 0.036, 0.056, 0, TAU).getPoints(28) as THREE.Vector2[])
      return new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.002, bevelSegments: 2 }).translate(0, 0, z)
    }
    const [blank, gold] = [many(leafOf(0.0002), matter('enamel', '#E6E2D8'), 10, false), many(leafOf(-0.0062), matter('enamel', '#F2C12E'), 10, false)]
    k.group.add(blank, gold)
    const knob = k.solid(turned([[0, 0.03], [0.04, 0.027], [0.062, 0.015], [0.068, 0]].reverse() as [number, number][], 40).rotateX(Math.PI / 2), '#F1EDE3', [gx, gy, gz + 0.025], { of: 'enamel', own: true }).material as THREE.MeshStandardMaterial
    const flips = Array.from({ length: 10 }, () => ({ a: 0, v: 0 }))

    // ---- what happens
    let [now, was, count, feast, mine] = [0, 0, 0, -99, false]
    const fresh = () => {
      if (!k.alone || mine) return
      // for whoever comes to play, all of them close again
      mine = true
      count = 0
      feast = -99
      for (const h of heads) h.open = false
    }
    const wake = (i: number) => {
      const h = heads[i]
      if (h.open) return void (h.since = now)
      if (now - feast < 7) return
      h.open = true
      h.since = now
      count = Math.min(10, count + 1)
      k.sound(i)
      if (count === 10) feast = now + 1.1
    }
    const under = (p: THREE.Vector3, reach: number) => heads.reduce((b, h, i) => {
      const d = Math.hypot(h.x - p.x, h.y - p.y) - h.r
      return d < reach && (b < 0 || d < Math.hypot(heads[b].x - p.x, heads[b].y - p.y) - heads[b].r) ? i : b
    }, -1)
    let wasAt: THREE.Vector3 | null = null
    let [go, gone] = [-1.15, -1.15]
    const brush = (p: THREE.Vector3, first = false) => {
      fresh()
      const i = under(p, first ? 0.12 : 0.05)
      if (i >= 0) {
        const h = heads[i]
        // an open one is a wheel: the finger turns it
        if (h.open && now - h.since > 0.5) h.spinV += first ? 7 : wasAt ? clamp(((p.x - h.x) * (p.y - wasAt.y) - (p.y - h.y) * (p.x - wasAt.x)) * 160, -3, 3) : 0
        wake(i)
      }
      // on a narrow screen she walks along with the finger
      if (p.x > gone + 0.25) go = Math.min(0.62, p.x + 0.35)
      else if (p.x < gone - 0.5) go = Math.max(-1.2, p.x - 0.35)
      wasAt = (wasAt ?? new THREE.Vector3()).copy(p)
    }
    k.hold(handle(k, new THREE.BoxGeometry(width, 1.2, 0.02), mid, 0.82, HEAD + 0.06), { plane: 'wall', start: (p) => ((wasAt = null), brush(p, true)), move: (p) => brush(p) })
    k.onTouch.push((p) => {
      if (k.alone) return
      const i = under(p, 0.4)
      if (i >= 0) wake(i)
    })
    // it opens for a child who passes, and nothing is asked of her
    k.onPass.push((x) => !k.alone && heads.forEach((h, i) => Math.abs(h.x - x) < 0.14 && wake(i)))
    const [M, H, q, e, one1, at, big] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()]
    const hinge = new THREE.Matrix4()
    const [plain, happy] = [new THREE.Color('#F1EDE3'), new THREE.Color('#F2C12E')]
    k.ticks.push((t) => {
      now = t
      const dt = clamp(t - was, 0, 0.034)
      was = t
      if (!k.alone) mine = false
      fresh()
      gone += (go - gone) * (1 - Math.exp(-dt * 1.6))
      tall.eye[0] = tall.aim[0] = gone
      const joy = t - feast
      heads.forEach((h, i) => {
        if (h.open && t - h.since > 45 && joy > 8) h.open = false
        // the tenth: a wave runs along the fence, twice, and then all go back to sleep
        const wave = joy > 0 && joy < 4.4 ? Math.max(0, Math.sin(clamp(joy * 1.15 - i * 0.12, 0, 4) * Math.PI * 0.5)) : 0
        const up = joy > 0 && joy < 4.4 ? 0.25 + 0.85 * wave : h.open ? 1 : 0
        if (joy > 0 && joy < 3) h.spinV += dt * 5
        const lift = h.o.reduce((a, b) => a + b, 0) / P
        h.tiltV += ((clamp(lift * 1.6, 0, 1) - h.tilt) * 60 - h.tiltV * 9) * dt
        h.tilt += h.tiltV * dt
        h.spinV *= Math.exp(-dt * 1.4)
        h.spin += h.spinV * dt
        // closed it looks down a little, and rises to face her
        const sway = Math.sin(t * 0.8 + i * 1.7) * 0.012
        q.setFromEuler(e.set(0.3 - 0.28 * h.tilt + sway, ((i % 3) - 1) * 0.06, 0))
        H.compose(at.set(h.x, h.y, HEAD), q, big.setScalar(h.r)).multiply(M.makeRotationZ(h.spin + i * 0.3))
        hubs.setMatrixAt(i, H)
        one1.multiplyMatrices(H, sunk(hinge, clamp(lift, 0, 1)))
        hearts.setMatrixAt(i, one1)
        eyes.setMatrixAt(i, one1)
        for (let n = 0; n < P; n++) {
          // one petal after another, each on its own spring
          const late = h.open && joy < 0 ? (t - h.since > 0.06 * n || h.o[n] > 0.3 ? 1 : 0) : 1
          const to = up * late
          h.v[n] += ((to - h.o[n]) * (h.open ? 120 : 26) - h.v[n] * (h.open ? 8.5 : 7)) * dt
          h.o[n] += h.v[n] * dt
          const o = h.o[n]
          // the hinge at the rim of the hub: closed it points forward and leans over its neighbour, open it lies back
          one1.multiplyMatrices(H, unfold(hinge, n, o))
          inner.setMatrixAt(i * P + n, one1)
          outer.setMatrixAt(i * P + n, one1)
          inner.setColorAt(i * P + n, shown(tone, full[i * P + n], o))
        }
      })
      if (joy > 6.5 && joy < 90 && count === 10) {
        count = 0
        for (const h of heads) h.open = false
      }
      flips.forEach((f, i) => {
        const to = i < count ? 1 : 0
        const late = count === 0 && joy < 12 ? joy > 6.5 + i * 0.09 : true
        f.v += ((late ? to - f.a : 0) * 90 - f.v * 8) * dt
        f.a += f.v * dt
        M.makeTranslation(gx, gy, gz + 0.022).multiply(hinge.makeRotationZ((-i / 10) * TAU)).multiply(hinge.makeRotationY(f.a * Math.PI))
        blank.setMatrixAt(i, M)
        gold.setMatrixAt(i, M)
      })
      knob.color.copy(plain).lerp(happy, smooth(0, 0.6, joy > 0 && joy < 7 ? joy : 0))
      for (const m of [inner, outer, hearts, hubs, eyes, blank, gold]) m.instanceMatrix.needsUpdate = true
      inner.instanceColor!.needsUpdate = true
      k.word = joy > 0 && joy < 6.5 ? 'כל העשרה נפתחו!' : count === 1 ? 'עלה אחד מתוך 10' : count ? `${count} עלים מתוך 10` : null
    })
    k.hot.push([-0.8, 0.86, 0], [0.2, 0.68, 0])
    k.play(12.5, [{ t: 0, x: -2.4, z: 0.35 }, ...heads.slice(0, 9).map((h, i): Key => ({ t: 0.7 + i * 0.75, x: h.x - 0.05, z: 0.3, hit: [h.x, h.y, HEAD + 0.05] })), { t: 7.4, x: 0.8, z: 0.35, turn: Math.PI - 0.3, do: 'reach' }, { t: 10.5, x: 0.8, z: 0.4, turn: 0 }])
  },
}

/** corners that sit together share their light */
function softened(g: THREE.BufferGeometry) {
  g.computeVertexNormals()
  const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')]
  const sums = new Map<string, V3>()
  const key = (i: number) => `${Math.round(p.getX(i) * 2000)},${Math.round(p.getY(i) * 2000)},${Math.round(p.getZ(i) * 2000)}`
  for (let i = 0; i < p.count; i++) {
    const s = sums.get(key(i)) ?? [0, 0, 0]
    sums.set(key(i), [s[0] + n.getX(i), s[1] + n.getY(i), s[2] + n.getZ(i)])
  }
  for (let i = 0; i < p.count; i++) {
    const s = sums.get(key(i))!
    const l = Math.hypot(...s) || 1
    n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l)
  }
  return g
}

// ---- the flower of sheet steel, for the fence and for the whole way
const [P, GREY] = [8, '#C9C7BF']
const turnOf = new THREE.Matrix4()
/** where petal `n` is when it is `o` open: its hinge is at the rim of the hub; closed they are drawn in, short, their tips together */
const unfold = (to: THREE.Matrix4, n: number, o: number) =>
  to.makeRotationZ((n / P) * TAU).multiply(turnOf.makeTranslation(0, 0.17, (n % 2) * 0.012)).multiply(turnOf.makeRotationX(1.77 - 1.69 * o)).multiply(turnOf.makeRotationY(0.55 * (1 - o) + 0.1)).multiply(turnOf.makeScale(0.55 + 0.45 * o, 0.62 + 0.24 * o, 1))
/** the heart is drawn into the hub while the flower is closed */
const sunk = (to: THREE.Matrix4, o: number) => to.makeScale(0.66 + 0.34 * o, 0.66 + 0.34 * o, 1).setPosition(0, 0, -0.14 * (1 - o))
/** inside a closed flower it is dark: the colour comes with the light */
const grey = new THREE.Color(GREY).multiplyScalar(0.8)
const shown = (to: THREE.Color, full: THREE.Color, o: number) => to.copy(grey).lerp(full, smooth(0.04, 0.4, o))

/** one petal, one long: a sheet folded along its middle, its tip bent; `face` is the side it hides while it is closed */
function petal(face: boolean, rows: number, cols: number) {
  const thick = 0.02
  const p: number[] = []
  const at = (u: number, v: number, z: number): V3 => {
    const half = 0.035 + 0.225 * Math.sin(Math.PI * Math.min(1, v * 0.93 + 0.02) ** 0.85) ** 0.75
    return [u * half * (v > 0.995 ? 0.25 : 1), v, Math.abs(u) * half * 0.42 + 0.1 * Math.sin(v * Math.PI) - 0.13 * v * v + z]
  }
  const quad = (a: V3, b: V3, c: V3, d: V3) => p.push(...a, ...b, ...c, ...a, ...c, ...d)
  const made = () => {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((p.length / 3) * 2), 2))
    p.length = 0
    return g
  }
  // the two halves do not share the fold, so that it stays sharp
  const all = [-1, 1].map((s) => {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const [u0, u1] = s < 0 ? [-1 + c / cols, -1 + (c + 1) / cols] : [c / cols, (c + 1) / cols]
      const [v0, v1] = [r / rows, (r + 1) / rows]
      if (face) quad(at(u0, v0, 0), at(u1, v0, 0), at(u1, v1, 0), at(u0, v1, 0))
      else quad(at(u1, v0, -thick), at(u0, v0, -thick), at(u0, v1, -thick), at(u1, v1, -thick))
    }
    return softened(made())
  })
  if (!face) {
    for (const s of [-1, 1]) for (let r = 0; r < rows; r++) {
      const [a, b, c, d] = [at(s, r / rows, 0), at(s, (r + 1) / rows, 0), at(s, (r + 1) / rows, -thick), at(s, r / rows, -thick)]
      if (s > 0) quad(d, c, b, a)
      else quad(a, b, c, d)
    }
    quad(at(-1, 1, -thick), at(1, 1, -thick), at(1, 1, 0), at(-1, 1, 0))
    const g = made()
    g.computeVertexNormals()
    all.push(g)
  }
  return mergeGeometries(all)
}

/** its parts, made once: everything of the flower is measured by its petal, the housing in metres from the middle of the bar */
const flowerParts = (() => {
  let made: ReturnType<typeof make> | null = null
  const make = () => ({
    front: petal(true, 12, 4),
    back: petal(false, 12, 4),
    small: { front: petal(true, 6, 2), back: petal(false, 6, 2) },
    heart: turned([[0.17, 0], [0.195, 0.03], [0.19, 0.1], [0.155, 0.17], [0.09, 0.215], [0, 0.23]], 28).rotateX(Math.PI / 2),
    // the hub, and the pins the petals hinge on
    hub: mergeGeometries([turned([[0, -0.3], [0.09, -0.3], [0.09, -0.14], [0.2, -0.04], [0.21, 0.01], [0, 0.012]], 28).rotateX(Math.PI / 2), ...Array.from({ length: P }, (_, i) => new THREE.CylinderGeometry(0.022, 0.022, 0.13, 8).rotateZ(Math.PI / 2).translate(0, 0.19, 0).rotateZ((i / P) * TAU))].map(flat)),
    box: {
      house: mergeGeometries([slab(0.078, 0.104, 0.044, 0, -0.052, 0.041, 0.01), slab(0.062, 0.05, 0.016, 0, -0.025, -0.027, 0.004)].map(flat)),
      clamp: mergeGeometries([pipe(0.019, 0.034, 0, 0, 0, 24).rotateX(Math.PI / 2).translate(0, 0, 0.06), ...[-1, 1].flatMap((s) => [bar(0.0035, [s * 0.024, 0, -0.04], [s * 0.024, 0, 0.022], 8), new THREE.CylinderGeometry(0.0065, 0.0065, 0.006, 6).rotateX(Math.PI / 2).translate(s * 0.024, 0, -0.038), ...[-1, 1].map((t) => new THREE.CylinderGeometry(0.0045, 0.0045, 0.003, 10).rotateX(Math.PI / 2).translate(s * 0.029, t * 0.042, 0.064))])].map(flat)),
    },
  })
  return () => (made ??= make())
})()

/** One small flower for any bar on the way, 16 cm across when it is open. Its origin is the middle of the bar it is clamped to; it faces +z.
 *  `set(0)` closed and grey, `set(1)` open; a little beyond 1 is fine, for a spring. Six meshes; what they are made of is shared. */
export function bloom(colour: string): { group: THREE.Group; set: (open: number) => void } {
  const parts = flowerParts()
  const group = new THREE.Group()
  const R = 0.08
  const head = new THREE.Group()
  head.position.z = 0.098
  head.scale.setScalar(R)
  const round = new THREE.Sphere(new THREE.Vector3(), 1.3)
  const petals = [[parts.small.front, matter('tinted', '#ffffff')], [parts.small.back, matter('steel', '#A9ADAB')]].map(([g, m]) => {
    const i = new THREE.InstancedMesh(g as THREE.BufferGeometry, m as THREE.Material, P)
    i.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    i.boundingSphere = round
    i.receiveShadow = true
    head.add(i)
    return i
  })
  const heart = new THREE.Mesh(parts.heart, matter('tinted', '#F2C94C'))
  heart.matrixAutoUpdate = false
  head.add(heart)
  const [full, tone] = [new THREE.Color(colour), new THREE.Color()]
  head.add(new THREE.Mesh(parts.hub, matter('steel', '#8E9390')))
  const house = new THREE.Mesh(parts.box.house, matter('enamel', '#D3D2CB'))
  const strap = new THREE.Mesh(parts.box.clamp, matter('steel', '#8F9492'))
  for (const o of [house, strap]) o.scale.set(0.72, 0.72, 0.92)
  house.castShadow = house.receiveShadow = true
  group.add(head, house, strap)
  const m = new THREE.Matrix4()
  let was = -1
  const set = (open: number) => {
    if (open === was) return
    was = open
    sunk(heart.matrix, clamp(open, 0, 1))
    heart.matrixWorldNeedsUpdate = true
    head.rotation.x = 0.3 - 0.28 * open
    for (let n = 0; n < P; n++) {
      // one petal after another
      const o = clamp(open * 1.6 - (n / P) * 0.6, 0, Math.max(1, open))
      unfold(m, n, o)
      petals[0].setColorAt(n, shown(tone, full, o))
      for (const i of petals) i.setMatrixAt(n, m)
    }
    for (const i of petals) i.instanceMatrix.needsUpdate = true
    petals[0].instanceColor!.needsUpdate = true
  }
  set(0)
  return { group, set }
}
