// Before the walk: the neighbourhood as a drawing in ink. The way grows from the school to her door, and around it the drawing takes
// colour, as far as the street behind it is really made. When the way has reached her, we go down to her.
// It is one flat picture that is painted a little at a time: a weak computer has all its strength for the street.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { P2, Plan, Street, Trip } from '../find/api'
import { child } from '../find/child.json'
import { sketch } from './light'
import { roll } from './stagehand'
import { FLAT } from './flat'

export type Making = { /** 0 to 1 */ k: number; path: P2[] | null; /** what stands along it, numbered from her door */ stands: { n: number; at: P2; key: string }[]; /** her door and what stands on the way are known */ tell?: () => void }
type Props = { plan: Plan; street: Street; trip: Trip; making: React.RefObject<Making>; /** the street stands */ done: boolean; /** and we go down to it */ leaving: boolean; onArrived: () => void; onGone: () => void; /** the page that lies on the drawing while it waits */ page: boolean; /** what shows how far it is */ bar: React.RefObject<HTMLElement | null>; /** the installation that is asked about */ asked: string | null }

const INK = '#5B5752'
const [SQUASH, UP] = [0.62, 0.74]
/** what each thing is coloured with: roof, the side to the light, the side away from it */
const HOUSES = [['#FFFDF6', '#F3ECDD', '#DDD3C0'], ['#FBF6EA', '#EFE4CF', '#D6C8B0'], ['#FFFFFF', '#F1F0EC', '#D9D9D6'], ['#F9F1E4', '#EBDAC4', '#CFBBA2']]
const SCHOOL = ['#FFF3B0', '#FFE66B', '#E9C945']
const TREES = ['#BCD6A8', '#A9C99A', '#9DBF93']

type Sheet = CanvasRenderingContext2D
/** where everything lies in the picture: the way runs from her door on the right to the school on the left, and on a tall screen from below to above */
function layout(line: P2[], w0: number, h0: number, page: boolean) {
  // the page of the walk lies on the right, and on a tall screen below: the way is drawn in what is left
  const high = h0 > w0 * 1.15
  const tall = high && !page
  const [w, h] = page ? (high ? [w0, h0 * 0.4] : [Math.max(w0 * 0.45, w0 - 470), h0]) : [w0, h0]
  const [a, b] = [line[0], line[line.length - 1]]
  const turn = (tall ? -Math.PI / 2 : Math.PI) - Math.atan2(b[1] - a[1], b[0] - a[0])
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  const flat = (p: P2): P2 => [p[0] * c - p[1] * s, (p[0] * s + p[1] * c) * SQUASH]
  const all = line.map(flat)
  const [x0, x1, y0, y1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))]
  const size = Math.min(5.2, (w * (tall ? 0.5 : page ? 0.8 : 0.68)) / Math.max(30, x1 - x0), (h * (tall ? 0.56 : page ? 0.6 : 0.46)) / Math.max(20, y1 - y0))
  const [ox, oy] = [w / 2 - ((x0 + x1) / 2) * size, h * 0.6 - ((y0 + y1) / 2) * size]
  const to = (p: P2, up = 0): P2 => { const q = flat(p); return [ox + q[0] * size, oy + q[1] * size - up * UP * size] }
  return { to, size }
}
type Lay = ReturnType<typeof layout>

/** the whole drawing, once in ink on paper and once in colour, a few houses at a time */
function* draw(ink: Sheet, dye: Sheet, w: number, h: number, plan: Plan, street: Street, lay: Lay) {
  const land = sketch(plan, street)
  const { to, size } = lay
  const seen = (ps: P2[], room = 60) => ps.some((p) => p[0] > -room && p[0] < w + room && p[1] > -room && p[1] < h + room * 3)
  const ring = (g: Sheet, ps: P2[]) => (ps.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))), g.closePath())
  const shape = (rings: P2[][], paper: string | null, colour: string | null, line = 0) => {
    const all = rings.map((r) => r.map((p) => to(p)))
    if (!all[0] || !seen(all[0], 400)) return
    for (const [g, fill] of [[ink, paper], [dye, colour]] as const) {
      g.beginPath()
      for (const r of all) ring(g, r)
      if (fill) (g.fillStyle = fill), g.fill('evenodd')
      if (line) (g.lineWidth = line), g.stroke()
    }
  }
  for (const g of [ink, dye]) (g.lineJoin = g.lineCap = 'round'), (g.strokeStyle = INK)
  ink.fillStyle = '#FBF7E9', ink.fillRect(0, 0, w, h)
  dye.fillStyle = '#F2EAD6', dye.fillRect(0, 0, w, h)
  for (const g of land.gardens) shape([g], null, '#CFE0B8')
  yield
  for (const r of land.paved) shape(r, '#F6F1E1', '#E9DDC4')
  if (land.school) shape([land.school.ring], '#FFFFFF', '#FFF0A0', 1.4)
  for (const r of land.road) shape(r, '#FFFFFF', '#C9C8C4', 0.7)
  yield
  // the crossings, in white over the grey
  for (const z of street.crossings) {
    const [x, y] = to(land.to(z.at))
    if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue
    dye.fillStyle = '#FFFFFF'
    for (let i = -2; i <= 2; i++) dye.fillRect(x + i * 1.5 * size - 0.4 * size, y - 1.1 * size, 0.8 * size, 2.2 * size)
  }
  // houses and trees together, what is behind before what is in front
  type Thing = { y: number; make: () => void }
  const things: Thing[] = []
  land.houses.forEach((r, i) => {
    if (r.length < 3) return
    const ground = r.map((p) => to(p))
    if (!seen(ground)) return
    const floors = Math.max(1, plan.base.buildings[i].floors ?? 3)
    // a tower would hide the way behind it: in the drawing it is told, not measured
    const high = (Math.min(floors, 4) + Math.max(0, floors - 4) * 0.28) * 3.1 + 1
    const up = high * UP * size
    const area = ground.reduce((a, p, j) => a + p[0] * ground[(j + 1) % ground.length][1] - ground[(j + 1) % ground.length][0] * p[1], 0)
    const [roof, lit, dark] = land.ours[i] ? SCHOOL : HOUSES[Math.floor(roll(i + 0.4) * HOUSES.length)]
    things.push({ y: ground.reduce((a, p) => a + p[1], 0) / ground.length, make: () => {
      const walls = ground.map((p, j) => [p, ground[(j + 1) % ground.length]] as const).filter(([p, q]) => (q[0] - p[0]) * Math.sign(area) < -0.2)
      walls.sort((a, b) => a[0][1] + a[1][1] - b[0][1] - b[1][1])
      for (const [p, q] of walls) {
        const side = (q[1] - p[1]) * Math.sign(area) > 0
        for (const [g, fill] of [[ink, '#FFFFFF'], [dye, side ? lit : dark]] as const) {
          g.beginPath(), ring(g, [p, q, [q[0], q[1] - up], [p[0], p[1] - up]])
          g.fillStyle = fill, g.fill(), (g.lineWidth = 0.7), g.stroke()
        }
        // windows, floor by floor
        const long = Math.hypot(q[0] - p[0], (q[1] - p[1]) / SQUASH) / size
        const [n, rows] = [Math.floor(long / 3.6), Math.min(6, Math.round(high / 3.1))]
        if (n < 1 || size < 1.6) continue
        for (const g of [ink, dye]) {
          g.beginPath()
          for (let c = 0; c < n; c++) for (let f = 0; f < rows; f++) {
            if (roll(i + c * 1.7 + f * 0.31) < 0.12) continue
            const [t0, t1, y0, y1] = [(c + 0.28) / n, (c + 0.72) / n, up * ((f + 0.34) / rows), up * ((f + 0.76) / rows)]
            const at = (t: number, y: number): P2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t - y]
            ring(g, [at(t0, y0), at(t1, y0), at(t1, y1), at(t0, y1)])
          }
          if (g === dye) (g.fillStyle = land.ours[i] ? '#FFFFFF' : side ? '#A9C4CE' : '#8FB0BD'), g.fill()
          else (g.lineWidth = 0.35), g.stroke()
        }
      }
      for (const [g, fill] of [[ink, '#FFFFFF'], [dye, roof]] as const) {
        const top = ground.map((p): P2 => [p[0], p[1] - up])
        g.beginPath(), ring(g, top), (g.fillStyle = fill), g.fill(), (g.lineWidth = 1), g.stroke()
        // the tanks of the sun on the roof
        const m: P2 = [top.reduce((a, p) => a + p[0], 0) / top.length, top.reduce((a, p) => a + p[1], 0) / top.length]
        if (g === dye && !land.ours[i] && size > 1.6 && Math.abs(area) > 90 * size * size) for (let k = 0; k < 3; k++) {
          const [x, y] = [m[0] + (k - 1) * 2.1 * size, m[1] + (roll(i + k) - 0.5) * size]
          g.beginPath(), ring(g, [[x - 0.8 * size, y], [x + 0.7 * size, y - 0.25 * size], [x + 0.8 * size, y + 0.6 * size], [x - 0.7 * size, y + 0.85 * size]])
          g.fillStyle = '#4F6B8A', g.fill(), (g.lineWidth = 0.6), g.stroke()
          g.beginPath(), g.ellipse(x, y - 0.45 * size, 0.75 * size, 0.36 * size, 0, 0, 7), (g.fillStyle = '#FFFFFF'), g.fill(), g.stroke()
        }
      }
    } })
  })
  const green = [...street.trees.map((t) => ({ at: t.at, r: 2.4 })), ...street.crowns.map((t) => ({ at: t.at, r: Math.min(4, t.r) }))]
  green.forEach((t, i) => {
    const [x, y] = to(land.to(t.at))
    if (x < -30 || y < -30 || x > w + 30 || y > h + 60) return
    const r = t.r * size * 0.92
    things.push({ y, make: () => {
      const top = y - 4.2 * UP * size
      for (const g of [ink, dye]) {
        g.lineWidth = Math.max(0.8, 0.28 * size), (g.strokeStyle = g === dye ? '#8A6B4C' : INK), g.beginPath(), g.moveTo(x, y), g.lineTo(x, top), g.stroke()
        g.strokeStyle = INK, (g.lineWidth = 0.7)
        g.beginPath()
        for (let k = 0; k <= 18; k++) { const [a, q] = [(k / 18) * 6.283, r * (0.92 + 0.12 * Math.sin(k * 2.1 + i))]; const [u, v] = [x + Math.cos(a) * q, top + Math.sin(a) * q * 0.86]; k ? g.lineTo(u, v) : g.moveTo(u, v) }
        g.fillStyle = g === dye ? TREES[i % 3] : '#FFFFFF', g.fill(), g.stroke()
        if (g === dye) g.beginPath(), g.arc(x - r * 0.28, top - r * 0.25, r * 0.42, 0, 7), (g.fillStyle = 'rgba(255,255,235,0.35)'), g.fill()
      }
    } })
  })
  things.sort((a, b) => a.y - b.y)
  for (const [i, t] of things.entries()) {
    t.make()
    if (i % 14 === 13) yield
  }
}

export function Opening({ plan, street, trip, making, done, leaving, onArrived, onGone, page: withPage, bar, asked }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLCanvasElement>(null)
  const way = useRef<SVGPathElement>(null)
  const kid = useRef<HTMLDivElement>(null)
  const [marks, setMarks] = useState<{ n: number; x: number; y: number; key: string }[]>([])
  const [near, setNear] = useState<P2 | null>(null)
  const isDone = useRef(done)
  const arrived = useRef(onArrived)
  const [calm] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => void ((isDone.current = done), (arrived.current = onArrived)))
  // a page that is not looked at finishes no transition
  const gone = useRef(onGone)
  useEffect(() => {
    if (!leaving) return
    const t = setTimeout(() => gone.current(), 1400)
    return () => clearTimeout(t)
  }, [leaving])
  // whatever happens to the drawing, it never keeps her from the street
  useEffect(() => {
    if (!done) return
    const t = setTimeout(() => arrived.current(), 5000)
    return () => clearTimeout(t)
  }, [done])
  const to = useMemo(() => sketch(plan, street).to, [plan, street])

  useEffect(() => {
    const box = host.current!
    const [w, h] = [box.clientWidth, box.clientHeight]
    if (!w || !h) return arrived.current()
    let line = trip.line.map(to)
    let lay = layout(line, w, h, withPage)
    const px = Math.min(1.5, devicePixelRatio)
    const page = (c: HTMLCanvasElement) => {
      ;[c.width, c.height] = [Math.round(w * px), Math.round(h * px)]
      const g = c.getContext('2d', FLAT)!
      g.scale(px, px)
      return g
    }
    const own = page(sheet.current!)
    const colours = document.createElement('canvas')
    const dye = page(colours)
    let job: Generator | null = null
    const from = performance.now()
    // the way as it is drawn: from the school back to her
    let steps: P2[] = []
    let known: P2[] | null = null
    let told: Making['stands'] = []
    const learn = (path: P2[]) => {
      known = path
      steps = [...path].reverse().map((p) => lay.to(p))
      setNear(steps[steps.length - 1])
      told = making.current.stands
      setMarks(told.map((m) => ({ n: m.n, key: m.key, x: lay.to(m.at)[0], y: lay.to(m.at)[1] })))
    }
    // the way of the walk begins at her very door: the sheet is laid out by it, and by the way of the map only if it is long in coming
    const begin = (l: P2[]) => {
      line = l
      lay = layout(line, w, h, withPage)
      job = draw(own, dye, w, h, plan, street, lay)
      learn(line)
    }
    let spot: P2 = [-99, -99]
    let [drawn, shown, last, frame, wash] = [false, 0, performance.now(), 0, 0]
    // colour that runs into the paper: strong in the middle, nothing at its edge
    const drop = document.createElement('canvas')
    const wet = drop.getContext('2d', FLAT)!
    const brush = (p: P2, r: number) => {
      const n = Math.max(2, Math.round(r * 2 * px))
      const [x, y] = [Math.round((p[0] - r) * px), Math.round((p[1] - r) * px)]
      if (drop.width < n) drop.width = drop.height = n
      wet.globalCompositeOperation = 'copy'
      wet.drawImage(colours, -x, -y)
      const g = wet.createRadialGradient(n / 2, n / 2, n * 0.3, n / 2, n / 2, n / 2)
      g.addColorStop(0, 'rgba(0,0,0,0.5)')
      g.addColorStop(1, 'rgba(0,0,0,0)')
      wet.globalCompositeOperation = 'destination-in'
      wet.fillStyle = g
      wet.fillRect(0, 0, drop.width, drop.height)
      own.setTransform(1, 0, 0, 1, 0, 0)
      own.drawImage(drop, 0, 0, n, n, x, y, n, n)
      own.setTransform(px, 0, 0, px, 0, 0)
    }
    // and at the end the whole sheet takes it
    const flood = (much: number) => {
      own.globalAlpha = much
      own.setTransform(1, 0, 0, 1, 0, 0)
      own.drawImage(colours, 0, 0)
      own.setTransform(px, 0, 0, px, 0, 0)
      own.globalAlpha = 1
    }
    const wide = Math.max(70, Math.min(w, h) * 0.2)
    const tick = (now: number) => {
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000))
      last = now
      const until = performance.now() + 7
      if (!job && (making.current.path || now - from > 2500)) begin(making.current.path ?? line)
      while (job && !drawn && performance.now() < until) drawn = !!job.next().done
      if (making.current.path && (making.current.path !== known || making.current.stands !== told)) learn(making.current.path)
      if (drawn) {
        const { k } = making.current
        const goal = isDone.current ? 1 : Math.min(0.94, k + 0.03)
        // never still: between two stages it goes on slowly
        shown = Math.min(isDone.current ? 1 : 0.95, shown + Math.max((goal - shown) * dt * (isDone.current ? 5 : 1.4), isDone.current ? dt * 0.35 : dt * 0.004))
        if (shown > 0.995) shown = 1
        bar.current?.style.setProperty('--k', shown.toFixed(3))
        const at = shown * (steps.length - 1)
        const i = Math.min(steps.length - 2, Math.floor(at))
        const p: P2 = [steps[i][0] + (steps[i + 1][0] - steps[i][0]) * (at - i), steps[i][1] + (steps[i + 1][1] - steps[i][1]) * (at - i)]
        if (Math.hypot(p[0] - spot[0], p[1] - spot[1]) > 5) (spot = p), brush(p, wide * (0.9 + shown * 0.6))
        way.current?.setAttribute('d', `M${[...steps.slice(0, i + 1), p].map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join('L')}`)
        for (const m of box.querySelectorAll<HTMLElement>('[data-at]')) if (!m.classList.contains('is-on') && Math.hypot(+m.dataset.x! - p[0], +m.dataset.y! - p[1]) < 46) m.classList.add('is-on')
        if (shown === 1) {
          // and with it the whole sheet
          wash += dt * 1.9
          flood(Math.min(1, dt * 6))
          if (wash > 0.8 || calm) return arrived.current()
        }
      }
      const el = kid.current
      if (el && !calm) {
        const t = now / 1000
        const hop = shown === 1 ? Math.abs(Math.sin(t * 9)) * 9 : Math.max(0, Math.sin(t * 2.2) - 0.86) * 40
        el.style.transform = `translate(-50%, ${(-hop).toFixed(1)}px) rotate(${(Math.sin(t * 1.6) * 2).toFixed(1)}deg)`
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <div ref={host} className={`wk-open${leaving ? ' is-gone' : ''}`} style={near ? { transformOrigin: `${near[0]}px ${near[1] - 30}px` } : undefined} aria-hidden="true" onTransitionEnd={(e) => e.target === e.currentTarget && e.propertyName === 'opacity' && onGone()}>
      <canvas ref={sheet} />
      <svg><path ref={way} className="wk-open-way" /></svg>
      {marks.map((m) => <b key={m.n} data-at="" data-x={m.x} data-y={m.y} className={`wk-open-n${asked === m.key ? ' is-asked' : ''}`} style={{ left: m.x, top: m.y }}>{m.n}</b>)}
      {near && <div className="wk-open-kid" style={{ left: near[0], top: near[1] }}><div ref={kid}><svg viewBox="1100 742 44 138" dangerouslySetInnerHTML={{ __html: child.svg }} /></div></div>}
    </div>
  )
}
