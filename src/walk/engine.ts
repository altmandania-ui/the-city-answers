// The walk itself: the camera at a child's height, the installations that open as she comes near, and the way there.
import * as THREE from 'three'
import type { Answer, P2, Parking, Plan, Street, Trip } from '../find/api'
import { city, survey } from './city'
import { dress } from './dress'
import { far, inside, nearestStreet, onLine, pavement, even, offLanes } from './ground'
import { UNDERFOOT, build } from './items'
import { C, Kit, figure, walks } from './kit'
import { Life } from './life'
import { lightRoom } from './matter'
import { breeze, lettering, placed, rise, signs } from './stagehand'

export type Eyes = 'child' | 'adult' | 'above'
export type Stop = { key: string; s: number; n: number }
export type Said = { ready: boolean; s: number; playing: boolean; stop: string | null; ended: boolean }
const EYE = { child: 1.12, adult: 1.66 }
const [PACE, SLOW, REST] = [6.2, 1.6, 3.2] // metres a second between stops and near one, seconds at a stop
const PAPER = new THREE.Color(C.paper)
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const settle = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

type Stand = { key: string; n: number; s: number; at: THREE.Vector3; kit: Kit; open: number }

const FOV = 62
/** whoever comes or goes is there at once, never a tiny person on the way to being one */
export const grown = (metres: number) => Math.min(1, Math.max(0, (metres - 0.3) * 4))

export class Walk {
  stops: Stop[] = []
  length = 1
  private three: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.08, 2600)
  private sun = new THREE.DirectionalLight('#FFF1D6', 1.35)
  private fog = new THREE.Fog(PAPER, 900, 2400)
  private path: P2[] = []
  private stands: Stand[] = []
  private others: { f: ReturnType<typeof figure>; line: P2[]; s: number; pace: number; aside: number }[] = []
  /** an installation that is not on this walk, looked at in its own street */
  private visit: Stand | null = null
  /** from where the ones off the walk are looked at: no car is drawn right in front of the eyes */
  private sights: P2[][] = []
  private perch: THREE.Vector3 | null = null
  private land!: ReturnType<typeof survey>
  private girl = walks(figure(C.child, 1.22))
  private ribbon!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private eyes: Eyes = 'child'
  private plan = 1
  private planTo = 1
  private playing = false
  private s = 0
  private pace = 0
  private goal: number | null = null
  private rested = 0
  private passed = new Set<string>()
  private look = { yaw: 0, pitch: 0 }
  private intro = 0
  private ended = false
  private frame = 0
  private last = 0
  private clock = 0
  private walked = 0
  private eyeAt = new THREE.Vector3()
  private aimAt = new THREE.Vector3()
  private audio: AudioContext | null = null
  private notes = -1
  private box: ResizeObserver
  private life: Life
  private solid: P2[] = []
  private darken: () => void
  private told = ''

  private host: HTMLElement
  private say: (s: Said) => void
  private calm: boolean

  constructor(host: HTMLElement, plan: Plan, answer: Answer, trip: Trip, parking: Parking | null, street: Street | null, say: (s: Said) => void, calm: boolean) {
    this.host = host
    this.say = say
    this.calm = calm
    this.three = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    this.three.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.three.shadowMap.enabled = true
    this.three.shadowMap.type = THREE.PCFShadowMap
    this.three.shadowMap.autoUpdate = false
    this.three.domElement.setAttribute('aria-hidden', 'true')
    host.append(this.three.domElement)
    this.darken = lightRoom(this.three)
    this.scene.background = PAPER
    this.scene.fog = this.fog
    this.scene.add(new THREE.HemisphereLight('#FFFFFF', '#F4EDDC', 2.25), this.sun, this.sun.target)

    const land = survey(plan, parking?.cars ?? [])
    this.land = land
    this.path = pavement(trip.line.map(land.to), land.streets, land.houses, land.zebras)
    const lanes = (street?.bikeways ?? []).map((w) => ({ line: w.line.map(land.to), half: Math.min(3.5, Math.max(1.2, w.width ?? 2)) / 2 }))
    if (lanes.length) this.path = even(offLanes(this.path, lanes, land.streets, land.blocks), 1)
    this.length = this.path.length - 1
    this.lay()
    this.furnish(answer, trip, land)
    const small = matchMedia('(max-width: 760px)').matches
    const town = city(plan, land, street, this.path, this.sights)
    const dressed = dress(town, plan, street, land, this.path, this.sights, this.stands.map((k): P2 => [k.at.x, k.at.z]), small)
    this.scene.add(town)
    this.solid = dressed.solid
    this.life = new Life(this.scene, land, plan, street, dressed, this.path, small)
    this.scene.add(this.girl.group, this.gate(plan.school.name))
    this.crowd(answer, land)
    const disc = new THREE.Mesh(new THREE.CircleGeometry(62, 48), new THREE.MeshBasicMaterial({ color: '#FBE58B', fog: false }))
    disc.position.set(-620, 330, 460)
    disc.lookAt(0, 0, 0)
    this.scene.add(disc)

    // the shadows are drawn once: nothing that throws a long one moves
    const reach = plan.frame.radius
    this.sun.position.set(-reach * 0.75, reach * 1.05, reach * 0.55)
    this.sun.castShadow = true
    const size = Math.min(this.three.capabilities.maxTextureSize, small ? 2048 : 4096)
    this.sun.shadow.mapSize.set(size, size)
    // only the part of the city that the walk sees needs fine shadows
    const box = new THREE.Box2().setFromPoints([...this.path.map((p) => new THREE.Vector2(...p)), ...this.stands.map((k) => new THREE.Vector2(k.at.x, k.at.z))])
    const mid = box.getCenter(new THREE.Vector2())
    const half = Math.max(box.max.x - box.min.x, box.max.y - box.min.y) / 2 + 60
    this.sun.target.position.set(mid.x, 0, mid.y)
    this.sun.position.add(this.sun.target.position)
    Object.assign(this.sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 10, far: reach * 3 })
    this.sun.shadow.normalBias = 0.12
    this.sun.shadow.intensity = 0

    this.box = new ResizeObserver(() => this.fit())
    this.box.observe(host)
    this.fit()
    rise.value = calm ? 1 : 0
    if (calm) this.arrive()
    this.last = performance.now()
    this.frame = requestAnimationFrame(this.tick)
  }

  private fit() {
    const { clientWidth: w, clientHeight: h } = this.host
    if (!w || !h) return
    this.three.setSize(w, h)
    this.camera.aspect = w / h
    // a narrow screen sees a little wider, so that an installation fits in it
    this.camera.fov = FOV + Math.max(0, 0.8 - w / h) * 34
    this.camera.updateProjectionMatrix()
  }
  /** the way there, as a ribbon on the pavement: what was walked is solid, what is left runs ahead */
  private lay() {
    const [at, along, idx]: number[][] = [[], [], []]
    this.path.forEach((p, i) => {
      const [a, b] = [this.path[Math.max(0, i - 1)], this.path[Math.min(this.length, i + 1)]]
      const n = far(a, b) || 1
      const [nx, nz] = [(-(b[1] - a[1]) / n) * 0.12, ((b[0] - a[0]) / n) * 0.12]
      at.push(p[0] + nx, 0.055, p[1] + nz, p[0] - nx, 0.055, p[1] - nz)
      along.push(i, i)
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
    g.setAttribute('along', new THREE.Float32BufferAttribute(along, 1))
    g.setIndex(idx)
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { s: { value: 0 }, t: { value: 0 }, wide: { value: 0 }, colour: { value: new THREE.Color(C.walk) } },
      vertexShader: 'attribute float along; varying float a; void main() { a = along; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float s, t, wide; uniform vec3 colour; varying float a; void main() { if (a > s && wide < 0.5 && fract((a - t * 0.9) / 1.5) > 0.55) discard; gl_FragColor = vec4(colour, 1.0);\n#include <colorspace_fragment>\n}',
    })
    this.ribbon = new THREE.Mesh(g, material)
    this.ribbon.frustumCulled = false
    this.scene.add(this.ribbon)
  }
  private point(s: number): P2 {
    const c = Math.min(this.length, Math.max(0, s))
    const i = Math.min(this.length - 1, Math.floor(c))
    const [a, b] = [this.path[i], this.path[i + 1]]
    return [a[0] + (b[0] - a[0]) * (c - i), a[1] + (b[1] - a[1]) * (c - i)]
  }

  /** every chosen installation at its own place, turned to whoever walks by */
  private furnish(answer: Answer, trip: Trip, land: ReturnType<typeof survey>) {
    const met = new Map(trip.stops.filter((s) => s.pick).map((s) => [s.pick!, s]))
    const taken: { s: number; side: number }[] = []
    answer.picks.forEach((p, i) => {
      const kit = build(p.item)
      const own = p.place.ring ?? p.place.line
      const spots = own ? own.map(land.to) : [land.to(p.place.at)]
      const near = spots.length > 1 ? spots.map((q) => onLine(q, this.path)).reduce((b, o, j) => (o.d < b.d ? { d: o.d, j } : b), { d: Infinity, j: 0 }).j : 0
      const spot = spots[near]
      let s = this.path.reduce((b, q, j) => (far(q, spot) < far(this.path[b], spot) ? j : b), 0)
      const stop = met.get(p.key)
      const onWay = !!stop && far(this.path[s], spot) < 60
      let at: P2 = spot
      let turn = 0
      if (onWay) {
        s = p.place.kind === 'gate' ? this.length : Math.min(this.length - 9, Math.max(9, s))
        // it stands near its place, but where a child can: not on the road, with room for all of it, in sight of whoever comes,
        // and not on top of another one
        const blocked = (o: P2) => land.blocks.busy(o)
        const wet = (o: P2) => land.streets.some((r) => onLine(o, r.line).d < r.half)
        const fit = (j: number) => {
          const [q, a, b] = [this.point(j), this.point(j - 3), this.point(j + 3)]
          const n = far(a, b) || 1
          const d: P2 = [(b[0] - a[0]) / n, (b[1] - a[1]) / n]
          const by = (k: number, off: number): P2 => [q[0] + d[0] * k - d[1] * off, q[1] + d[1] * k + d[0] * off]
          let bad = Math.abs(j - s) * 0.12 + (taken.some((t) => Math.abs(t.s - j) < 11) ? 60 : 0)
          if (UNDERFOOT.has(p.item)) for (const k of [-5, -3, -1, 1, 3, 5]) bad += (blocked(by(k, 0)) ? 9 : 0) + (wet(by(k, 0)) ? 4 : 0) + (blocked(by(k, 1)) || blocked(by(k, -1)) ? 2 : 0) + onLine(by(k, 0), this.path).d
          else {
            const cost = [1, -1].map((side) => {
              let c = 0
              for (const k of [-2.3, 0, 2.3]) for (const off of [1, 2.4]) c += (blocked(by(k, side * off)) ? 3 : 0) + (wet(by(k, side * off)) ? 2 : 0)
              const from = this.point(Math.max(0, j - 5))
              for (const to of [by(-1.6, side * 2), by(1.6, side * 2.4)]) for (const t of [0.2, 0.4, 0.6, 0.8]) c += blocked([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t]) ? 2 : 0
              return c
            })
            bad += Math.min(...cost) + (wet(q) ? 4 : 0)
          }
          return bad
        }
        if (p.place.kind !== 'gate') {
          let best = Infinity
          const from = s
          const around = Array.from({ length: 49 }, (_, k) => from - 24 + k).filter((j) => j >= 9 && j <= this.length - 9)
          const cost = around.map(fit)
          around.forEach((j, k) => cost[k] < best && ((best = cost[k]), (s = j)))
        }
        const [q, a, b] = [this.point(s), this.point(s - 3), this.point(s + 3)]
        const n = far(a, b) || 1
        const dir: P2 = [(b[0] - a[0]) / n, (b[1] - a[1]) / n]
        // away from the road, unless the place itself is clearly on the other side
        const road = nearestStreet(q, land.streets)
        const left = (o: P2) => Math.sign(-dir[1] * (o[0] - q[0]) + dir[0] * (o[1] - q[1])) || 1
        let side = road && road.d < road.street.half + 4 ? -left(road.at) : left(spot)
        const spotAt = (k: number, off: number): P2 => [q[0] - dir[1] * k * off, q[1] + dir[0] * k * off]
        const busy = (o: P2) => land.houses.some((h) => inside(o, h))
        const crowded = (k: number) => [-2.3, 0, 2.3].flatMap((l) => [1, 2.4].map((off): P2 => [q[0] + dir[0] * l - dir[1] * k * off, q[1] + dir[1] * l + dir[0] * k * off])).reduce((c, o) => c + (busy(o) ? 3 : 0) + (wet(o) ? 2 : 0), 0)
        if (crowded(side) > crowded(-side) + 2) side = -side
        const last = p.place.kind === 'gate'
        const beside = last && p.item !== 12 // only the gate itself is walked through; a fence stands along the way
        if (beside) side = [1, -1].map((k) => ({ k, c: [0, 1.5, 3, 4.5].reduce((c, b) => c + [1.4, 2.6].filter((o) => busy([q[0] - dir[0] * b - dir[1] * k * o, q[1] - dir[1] * b + dir[0] * k * o])).length * 3 + (wet([q[0] - dir[0] * b - dir[1] * k * 1.6, q[1] - dir[1] * b + dir[0] * k * 1.6]) ? 2 : 0), 0) })).sort((x, y) => x.c - y.c)[0].k
        at = beside ? [q[0] - dir[0] * 1.6 - dir[1] * side * 1.7, q[1] - dir[1] * 1.6 + dir[0] * side * 1.7] : last ? [q[0] + dir[0] * 0.6, q[1] + dir[1] * 0.6] : UNDERFOOT.has(p.item) ? q : spotAt(side, [2.4, 2.1, 1.8].find((o) => !busy(spotAt(side, o + 0.6))) ?? 1.7)
        // its face, +z, looks at whoever comes along the walk
        const from = this.point(s - (last ? 6 : 2.6))
        turn = Math.atan2(from[0] - at[0], from[1] - at[1])
        // where the pavement is narrow it turns its back to the wall, so that no part of it is inside the house
        if (!last && !UNDERFOOT.has(p.item)) {
          const flat = Math.atan2(q[0] - at[0], q[1] - at[1])
          const open = Math.atan2(Math.sin(flat - turn), Math.cos(flat - turn))
          const inWall = (o: P2, a: number) => [-2.5, -1.2, 0, 1.2, 2.5].filter((w) => blocked([o[0] + Math.cos(a) * w - Math.sin(a) * 1.1, o[1] - Math.sin(a) * w - Math.cos(a) * 1.1])).length
          let least = Infinity
          const [start, home] = [turn, at]
          for (const k of [0, 0.25, 0.5, 0.75, 1]) for (const nearer of [0, 0.4, 0.8, 1.2, 1.6]) {
            const o: P2 = [home[0] + Math.sin(flat) * nearer, home[1] + Math.cos(flat) * nearer]
            const c = inWall(o, start + open * k) + k * 0.4 + nearer
            if (c < least) (least = c), (turn = start + open * k), (at = o)
          }
        }
        if (beside) turn = Math.atan2(dir[1] * side - dir[0] * 0.55, -dir[0] * side - dir[1] * 0.55)
        if (UNDERFOOT.has(p.item)) turn = Math.atan2(-dir[1], dir[0])
        taken.push({ s, side })
        this.sights.push([at, this.point(Math.max(0, s - 6))])
        this.stops.push({ key: p.key, s, n: i + 1 })
      } else {
        // off this walk: it stands at the edge of its own street, with room in front of it to look from
        const busy = (o: P2) => land.houses.some((h) => inside(o, h))
        const road = nearestStreet(at, land.streets)
        const to = road && road.d < 45 ? road.at : onLine(at, this.path).at
        const n = far(at, to) || 1
        const cars = (o: P2) => land.mid.some((c) => far(c, o) < 2.3)
        const wet = (o: P2) => land.streets.some((r) => onLine(o, r.line).d < r.half)
        if (busy(at) || p.place.kind === 'site') {
          const k = Math.min(1, (road ? Math.max(0, road.d - road.street.half - 1.6) : 0) / n)
          at = [at[0] + (to[0] - at[0]) * k, at[1] + (to[1] - at[1]) * k]
        } else if (road && p.item !== 111 && wet(at)) {
          // a child waits on the pavement, not on the road: beside the crossing, on the side with more room
          const sides = [1, -1].map((k): P2 => [road.at[0] - road.dir[1] * k * (road.street.half + 1.7), road.at[1] + road.dir[0] * k * (road.street.half + 1.7)])
          const bad = (o: P2) => (busy(o) ? 4 : 0) + (wet(o) ? 2 : 0) + (cars(o) ? 1 : 0)
          at = bad(sides[0]) <= bad(sides[1]) ? sides[0] : sides[1]
        }
        // seen from where nothing stands between, and from the pavement if there is a way
        const face = Math.atan2(to[0] - at[0], to[1] - at[1])
        const dry = p.item !== 111 // that one is painted on the crossing itself
        const spoilt = (o: P2, a: number) => {
          const p = (d: number, w: number): P2 => [o[0] + Math.sin(a) * d + Math.cos(a) * w, o[1] + Math.cos(a) * d - Math.sin(a) * w]
          const line = [1.5, 2.6, 3.8, 5].map((d) => p(d, 0))
          const room = [p(0, 0), p(0, 1.7), p(0, -1.7), p(-0.9, 1.6), p(-0.9, -1.6), p(1.8, 1.4), p(1.8, -1.4), p(4, 0.9), p(4, -0.9)]
          return line.filter(busy).length * 6 + room.filter(busy).length * 3 + line.filter(cars).length * 0.7 + (cars(o) ? 1.5 : 0) + (dry && wet(o) ? 4 : 0) + (wet(line[3]) ? 0.5 : 0)
        }
        let best = { at, turn: face, bad: Infinity }
        for (const r of [0, 1, 2, 3.2])
          for (let b = 0; b < (r ? 8 : 1); b++) {
            const o: P2 = [at[0] + Math.cos((b * Math.PI) / 4) * r, at[1] + Math.sin((b * Math.PI) / 4) * r]
            for (let d = 0; d < 12; d++) {
              const a = face + (d * Math.PI) / 6
              const bad = spoilt(o, a) + r * 0.6 + Math.min(d, 12 - d) * 0.12
              if (bad < best.bad) best = { at: o, turn: a, bad }
            }
          }
        at = best.at
        turn = best.turn
        this.sights.push([at, [at[0] + Math.sin(turn) * 5.6, at[1] + Math.cos(turn) * 5.6]])
      }
      kit.group.position.set(at[0], 0.03, at[1])
      kit.group.rotation.y = turn
      this.scene.add(kit.group)
      this.stands.push({ key: p.key, n: i + 1, s: onWay ? s : -1, at: new THREE.Vector3(at[0], 0, at[1]), kit, open: 0 })
    })
    this.stops.sort((a, b) => a.s - b.s)
  }

  /** the other children: some on this walk, the rest on the walks of the neighbourhood, more of them where more homes lead */
  /** the end of the way: two posts, and the school's name between them */
  private gate(name: string) {
    const k = new Kit()
    const wide = Math.min(4.6, Math.max(2.6, name.length * 0.19))
    for (const x of [-wide / 2, wide / 2]) k.box(0.13, 2.75, 0.13, C.dark, x, 0, 0)
    k.box(wide + 0.3, 0.56, 0.1, C.white, 0, 2.62, 0)
    const words = signs(lettering([name], { size: 66, wide: 1024, high: 112, weight: 700 }), [{ i: 0, at: placed(0, 2.9, 0.055) }], wide, (wide * 112) / 1024)
    k.group.add(words)
    const [q, a] = [this.point(this.length), this.point(this.length - 3)]
    k.group.position.set(q[0], 0.03, q[1])
    k.group.rotation.y = Math.atan2(a[0] - q[0], a[1] - q[1])
    return k.group
  }
  private crowd(answer: Answer, land: ReturnType<typeof survey>) {
    const gate = land.to(answer.gate)
    const lines = answer.walks.map((w) => ({ line: w.line.map(land.to), share: w.share })).filter((w) => w.share > 0.05 && w.line.length > 1)
    lines.sort((a, b) => b.share - a.share)
    const ways = [this.path, this.path, this.path, this.path, ...lines.slice(0, 22).map(({ line }) => {
      const on = far(line[0], gate) < far(line[line.length - 1], gate) ? [...line].reverse() : line
      return pavement(on, land.streets, land.houses, land.zebras)
    })].filter((l) => l.length > 14)
    ways.forEach((line, i) => {
      const f = walks(figure(C.child, 1.08 + ((i * 7) % 5) * 0.07, true, i))
      f.group.visible = false
      this.scene.add(f.group)
      this.others.push({ f, line, s: ((i * 37) % 97) / 97 * (line.length - 3), pace: 1 + ((i * 3) % 5) * 0.12, aside: i < 4 ? (i % 2 ? 0.75 : -0.75) : 0.3 })
    })
  }
  private move(dt: number, here: P2) {
    for (const o of this.others) {
      if (!this.calm) o.s = (o.s + o.pace * dt) % (o.line.length - 2)
      const i = Math.floor(o.s)
      const [a, b] = [o.line[i], o.line[i + 1]]
      const n = far(a, b) || 1
      const k = o.s - i
      const [x, z] = [a[0] + (b[0] - a[0]) * k - ((b[1] - a[1]) / n) * o.aside, a[1] + (b[1] - a[1]) * k + ((b[0] - a[0]) / n) * o.aside]
      const d = Math.hypot(x - here[0], z - here[1])
      const size = grown(Math.min(o.s, o.line.length - 2 - o.s))
      // never in her face
      o.f.group.visible = this.ready && d < 110 && size > 0.05 && (d > 2.4 || this.eyes === 'above')
      if (!o.f.group.visible) continue
      o.f.group.position.set(x, 0.03, z)
      o.f.group.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1])
      o.f.group.scale.setScalar((size * 1.2) / 1.11)
      o.f.stride(o.s * 3.4, 0.6)
    }
  }

  // ---- what the page asks for
  play(on = !this.playing) {
    if (!this.ready) return this.skip()
    if (on && this.ended) this.restart()
    this.goal = null
    this.visit = null
    this.playing = on
    this.rested = 0
  }
  /** to an installation, a few steps before it */
  go(key: string) {
    const stop = this.stops.find((s) => s.key === key)
    this.skip()
    this.visit = stop ? null : (this.stands.find((k) => k.key === key) ?? null)
    if (this.visit) this.playing = false
    if (!stop) return
    this.ended = false
    this.playing = false
    this.goal = this.before(stop.s)
    this.look = { yaw: 0, pitch: 0 }
    if (this.calm) this.s = this.goal
  }
  step(by: number) {
    if (!this.ready) return
    this.visit = null
    this.playing = false
    this.ended = false
    this.goal = Math.min(this.length, Math.max(0, (this.goal ?? this.s) + by))
  }
  turn(dx: number, dy: number) {
    this.look.yaw += dx
    this.look.pitch = Math.min(0.9, Math.max(-0.7, this.look.pitch + dy))
  }
  see(eyes: Eyes) {
    this.eyes = eyes
    this.look = { yaw: 0, pitch: 0 }
  }
  /** the street with the plan, or as it is today */
  today(on: boolean) {
    this.planTo = on ? 0 : 1
  }
  sound(on: boolean) {
    if (on) {
      this.audio ??= new AudioContext()
      void this.audio.resume()
    } else void this.audio?.suspend()
  }
  skip() {
    if (!this.ready) this.arrive()
  }
  restart() {
    this.s = 0
    this.pace = 0
    this.goal = null
    this.ended = false
    this.passed.clear()
  }
  get ready() {
    return this.intro >= 1
  }
  dispose() {
    cancelAnimationFrame(this.frame)
    this.box.disconnect()
    void this.audio?.close()
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      if (o instanceof THREE.InstancedMesh) o.dispose()
      for (const x of m.material ? [m.material].flat() : []) (x as THREE.MeshLambertMaterial).map?.dispose(), x.dispose()
    })
    this.sun.dispose()
    this.darken()
    this.three.dispose()
    this.three.forceContextLoss()
    this.three.domElement.remove()
  }

  private before = (s: number) => (s >= this.length ? this.length - 5.5 : Math.max(0, s - (this.camera.aspect < 0.75 ? 6.4 : 4.6)))
  private arrive() {
    this.intro = 1
    rise.value = 1
    this.three.shadowMap.needsUpdate = true
  }
  private song = 2
  /** a small bird, somewhere in the trees */
  private chirp() {
    const a = this.audio!
    this.song = this.clock + 1.5 + Math.random() * 5
    const [high, notes] = [2300 + Math.random() * 1500, 2 + Math.floor(Math.random() * 4)]
    const side = a.createStereoPanner()
    side.pan.value = Math.random() * 1.6 - 0.8
    side.connect(a.destination)
    for (let i = 0; i < notes; i++) {
      const at = a.currentTime + 0.05 + i * 0.13
      const [o, g] = [a.createOscillator(), a.createGain()]
      o.frequency.setValueAtTime(high, at)
      o.frequency.exponentialRampToValueAtTime(high * (i % 2 ? 0.8 : 1.3), at + 0.08)
      g.gain.setValueAtTime(0, at)
      g.gain.linearRampToValueAtTime(0.012, at + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.1)
      o.connect(g).connect(side)
      o.start(at)
      o.stop(at + 0.12)
    }
  }
  private pluck(n: number, loud = 0.05) {
    const a = this.audio
    if (!a || a.state !== 'running') return
    const [o, g] = [a.createOscillator(), a.createGain()]
    o.type = 'triangle'
    o.frequency.value = 392 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][n % 8] / 12)
    g.gain.setValueAtTime(loud, a.currentTime)
    g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + 0.9)
    o.connect(g).connect(a.destination)
    o.start()
    o.stop(a.currentTime + 0.95)
  }

  private advance(dt: number) {
    const next = this.stops.find((k) => !this.passed.has(k.key) && this.before(k.s) >= this.s - 0.2)
    if (this.goal !== null) {
      const d = this.goal - this.s
      this.s += Math.sign(d) * Math.min(Math.abs(d), Math.max(1.2, Math.min(60, Math.abs(d) * 2.6)) * dt)
      if (Math.abs(this.goal - this.s) < 0.02) this.goal = null
      // the ones behind stay met, the ones ahead are new again
      for (const k of this.stops) this.before(k.s) <= this.s + 0.3 ? this.passed.add(k.key) : this.passed.delete(k.key)
      return
    }
    if (!this.playing) return void (this.pace = 0)
    const room = next ? this.before(next.s) - this.s : Infinity
    if (this.rested > 0) {
      this.rested -= dt
      this.pace = 0
      return
    }
    if (next && room <= 0.05) {
      this.passed.add(next.key)
      this.rested = REST
      return
    }
    const want = Math.min(PACE, room < 9 ? Math.max(SLOW, room * 0.75) : PACE)
    this.pace += (want - this.pace) * settle(2.6, dt)
    this.s = Math.min(this.length - 5.5, this.s + this.pace * dt, next ? this.before(next.s) : Infinity)
    if (this.s >= this.length - 5.55 && (!next || this.passed.has(next.key))) {
      this.playing = false
      this.ended = true
    }
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000))
    this.last = now
    this.clock += dt
    const was = this.s
    if (!this.ready) {
      this.intro = Math.min(1, this.intro + dt / 7.2)
      rise.value = Math.min(1, Math.max(0, (this.intro - 0.1) / 0.45))
      if (this.ready) {
        this.arrive()
        this.playing = true
      }
    } else this.advance(dt)
    const moved = Math.abs(this.s - was)
    this.walked += moved
    this.sun.shadow.intensity += ((rise.value >= 1 ? 0.62 : 0) - this.sun.shadow.intensity) * settle(2.5, dt)
    if (rise.value >= 1 && this.sun.shadow.intensity < 0.02) this.three.shadowMap.needsUpdate = true

    // the girl
    const here = this.point(this.s)
    const seat: P2 = this.visit ? [this.visit.at.x, this.visit.at.z] : here
    const ahead = this.point(this.s + 1.2)
    const back = this.point(this.s - 1.2)
    const heading = Math.atan2(ahead[0] - back[0], ahead[1] - back[1])
    this.girl.group.position.set(here[0], 0.03 + (moved ? Math.abs(Math.sin(this.walked * 2.4)) * 0.04 : 0), here[1])
    this.girl.group.rotation.y = heading
    this.girl.stride(this.walked * 2.4, moved || !this.ready ? 0.65 : 0)
    if (!this.ready) this.girl.stride(this.clock * 6, 0)

    breeze.value = this.calm ? 0 : this.clock
    this.move(dt, seat)
    if (this.audio?.state === 'running' && this.clock > this.song) this.chirp()
    this.life.tick(dt, this.clock, seat, this.camera.position, rise.value >= 1, this.calm)

    // the installations open like a page as she comes, and fold when the street is shown as it is today
    this.plan += (this.planTo - this.plan) * settle(5, dt)
    let changed = false
    for (const k of this.stands) {
      const d = Math.hypot(k.at.x - seat[0], k.at.z - seat[1])
      const open = this.ready && (this.eyes === 'above' || d < 30 || this.ended || k.open > 0.5) ? 1 : 0
      if (open && !k.open) this.pluck(k.n, 0.06)
      if (open !== k.open) k.open += Math.sign(open - k.open) * Math.min(Math.abs(open - k.open), dt * (this.calm ? 99 : 1.5)), (changed = true)
      const p = k.open
      const pop = p >= 1 ? 1 : p <= 0 ? 0 : 1 + 2.4 * Math.pow(p - 1, 3) + 1.4 * Math.pow(p - 1, 2)
      const size = Math.max(0.0001, pop * this.plan)
      k.kit.group.visible = size > 0.01
      k.kit.group.scale.set(size > 0.3 ? 1 : size / 0.3, size, size > 0.3 ? 1 : size / 0.3)
      if (k.kit.group.visible && d < 70 && !this.calm) {
        const close = Math.max(0, Math.min(1, (16 - d) / 9))
        for (const f of k.kit.ticks) f(this.clock, close)
      }
      if (this.plan > 0.5 && UNDERFOOT.has(this.itemOf(k)) && d < 5 && moved) {
        const tile = Math.floor(this.walked)
        if (tile !== this.notes) this.pluck((this.notes = tile), 0.09)
      }
    }
    if (changed || Math.abs(this.planTo - this.plan) > 0.01) this.three.shadowMap.needsUpdate = true

    this.shoot(dt, here, heading)
    this.ribbon.material.uniforms.s.value = this.s
    this.ribbon.material.uniforms.t.value = this.calm ? 0 : this.clock
    this.three.render(this.scene, this.camera)
    this.tell()
  }
  private kinds = new Map<string, number>()
  private itemOf(k: Stand) {
    if (!this.kinds.has(k.key)) this.kinds.set(k.key, Number(k.key.split(':').pop()))
    return this.kinds.get(k.key)!
  }

  private shoot(dt: number, here: P2, heading: number) {
    const dir = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading))
    const eye = new THREE.Vector3(here[0], 0, here[1])
    const aim = new THREE.Vector3()
    const near = this.stands.filter((k) => k.s >= 0).reduce<Stand | null>((b, k) => (Math.abs(k.s - this.s - 4.6) < Math.abs((b?.s ?? 1e9) - this.s - 4.6) ? k : b), null)
    if (this.eyes === 'above' || (this.ended && !this.visit && this.goal === null)) {
      const tall = this.host.clientWidth < this.host.clientHeight ? 1.35 : 1
      const spin = heading + this.look.yaw + (this.ended && !this.calm ? Math.sin(this.clock * 0.16) * 0.5 : 0)
      const out = this.ended ? 20 : 19
      eye.add(new THREE.Vector3(-Math.sin(spin) * out * tall, (this.ended ? 44 : 33) * tall * (1 + this.look.pitch * 0.6), -Math.cos(spin) * out * tall))
      aim.set(here[0], 0, here[1]).addScaledVector(dir, 5)
      if (this.visit) {
        const by = this.visit.at.clone().sub(new THREE.Vector3(here[0], 0, here[1]))
        eye.add(by)
        aim.copy(this.visit.at)
      }
    } else if (this.visit) {
      const v = this.visit
      const a = v.kit.group.rotation.y + this.look.yaw
      const out = Math.max(2.4, 5 - Math.max(0, this.look.pitch) * 2)
      eye.set(v.at.x + Math.sin(a) * out, this.eyes === 'adult' ? EYE.adult : EYE.child, v.at.z + Math.cos(a) * out)
      aim.set(v.at.x, 1.05 + this.look.pitch, v.at.z)
    } else {
      const adult = this.eyes === 'adult'
      const step = this.pace > 0.3 && !this.calm ? Math.sin(this.walked * 2.4) * 0.018 : 0
      eye.y = (adult ? EYE.adult : EYE.child) + step
      const front = this.point(this.s + 8)
      const flat = new THREE.Vector3(front[0] - here[0], 0, front[1] - here[1])
      if (flat.lengthSq() < 4) flat.copy(dir).multiplyScalar(8)
      aim.copy(eye).add(flat)
      aim.y = eye.y + 0.18
      if (near && this.plan > 0.3) {
        const w = Math.max(0, 1 - Math.abs(near.s - this.s - 4.6) / 5)
        aim.lerp(new THREE.Vector3(near.at.x, 0.95, near.at.z), ease(w) * 0.82)
      }
      const v = aim.clone().sub(eye)
      const r = v.length()
      const yaw = Math.atan2(v.x, v.z) + this.look.yaw
      const pitch = Math.max(-1.2, Math.min(1.2, Math.asin(v.y / r) + this.look.pitch))
      aim.set(eye.x + Math.sin(yaw) * Math.cos(pitch) * r, eye.y + Math.sin(pitch) * r, eye.z + Math.cos(yaw) * Math.cos(pitch) * r)
      if (this.playing && !this.rested) (this.look.yaw *= 1 - settle(1.4, dt)), (this.look.pitch *= 1 - settle(1.4, dt))
    }

    if (!this.ready) {
      // from the map, as it lies in the page, down to her back, and into her eyes
      const R = 330
      const high = (R * 1.25) / Math.tan((this.camera.fov / 2) * (Math.PI / 180)) / Math.min(1, this.camera.aspect)
      const up = new THREE.Vector3(0, high * 0.8, high * 0.62)
      const behind = (this.perch ??= this.free(here, heading))
      const a = ease(Math.min(1, Math.max(0, (this.intro - 0.22) / 0.53)))
      const b = ease(Math.min(1, Math.max(0, (this.intro - 0.8) / 0.2)))
      // fast while high, gentle near the ground
      const low = 1 - Math.pow(1 - a, 2.2)
      this.eyeAt.lerpVectors(up, behind, low)
      // the last stretch is straight down, between the houses
      this.eyeAt.y = behind.y + (up.y - behind.y) * Math.pow(1 - a, 1.5)
      this.eyeAt.lerp(eye, b)
      this.aimAt.lerpVectors(new THREE.Vector3(0, 0, 0), new THREE.Vector3(here[0], 1.1, here[1]).addScaledVector(dir, 3), ease(a)).lerp(aim, b)
    } else {
      const jump = this.goal !== null && Math.abs(this.goal - this.s) > 1
      const k = this.calm ? 1 : settle(this.eyes === 'above' || this.ended ? 2.2 : jump ? 12 : 9, dt)
      const gap = this.eyeAt.distanceTo(eye)
      this.eyeAt.lerp(eye, gap < 1.2 && this.eyes !== 'above' ? Math.max(k, 0.5) : k)
      this.aimAt.lerp(aim, this.calm ? 1 : settle(this.look.yaw || this.look.pitch ? 14 : 4, dt))
    }
    this.camera.position.copy(this.eyeAt)
    this.camera.lookAt(this.aimAt)
    const height = this.camera.position.y
    this.girl.group.visible = this.eyeAt.distanceTo(new THREE.Vector3(here[0], EYE.child, here[1])) > 1.3
    this.fog.near = 45 + height * 1.4
    this.fog.far = 230 + height * 2.1
    const closest = Math.max(0.08, height * 0.04)
    if (Math.abs(closest - this.camera.near) > closest * 0.1) {
      this.camera.near = closest
      this.camera.updateProjectionMatrix()
    }
    const wide = Math.min(1, Math.max(0, (height - 12) / 60))
    this.ribbon.scale.y = 1
    this.ribbon.material.uniforms.wide.value = wide
  }

  /** a place behind her to come down to, with no house in it or on the way to her */
  private free(here: P2, heading: number) {
    const clear = (p: P2) => ![0.3, 0.6, 1, 1.25].some((k) => ((o: P2) => this.land.blocks.busy(o) || this.solid.some((t) => far(t, o) < 1.25))([here[0] + (p[0] - here[0]) * k, here[1] + (p[1] - here[1]) * k]))
    for (const out of [5.2, 3.6, 2.6])
      for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, Math.PI]) {
        const p: P2 = [here[0] - Math.sin(heading + a) * out, here[1] - Math.cos(heading + a) * out]
        if (clear(p)) return new THREE.Vector3(p[0], 1.9, p[1])
      }
    return new THREE.Vector3(here[0], 3, here[1])
  }

  private tell() {
    const at = this.stops.find((k) => Math.abs(this.s - this.before(k.s)) < 3.2)
    if (this.visit) return this.send({ ready: true, s: Math.round(this.s), playing: false, stop: this.visit.key, ended: false })
    this.send({ ready: this.ready, s: Math.round(this.s), playing: this.playing, stop: this.ready ? (at?.key ?? null) : null, ended: this.ended })
  }
  private send(said: Said) {
    const key = JSON.stringify(said)
    if (key === this.told) return
    this.told = key
    this.say(said)
  }
}
