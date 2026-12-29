// What the street sounds like. Everything here was recorded outdoors in real streets, most of them in Tel Aviv and around it: a busy
// street under it all, a quiet one where the way turns off, another for the evening, and over them single things, each from where it is:
// a car that comes, goes by and is gone, a bus that lets its air out and pulls away, a horn, people who pass and talk, a school yard,
// a building site, a dove. Who recorded what is in public/materials/CREDITS.md. Only the ticking of a pedestrian light is made here:
// in the street it is made by a box as well.
type P2 = [number, number]
type Moving = { /** the same one every time */ who: object; at: P2; speed: number; two: boolean }
export type Heard = {
  dt: number
  her: P2
  /** where she looks: atan2 of x and z, the turn of a thing that faces +z */
  heading: number
  /** metres walked since the last time */
  step: number
  hour: number
  cars: readonly Moving[]
  bus: Moving | null
  signal: null | 'red' | 'green'
  /** somebody has just leaned on the horn, there */
  horn: P2 | null
  /** and who has just called out */
  words: readonly { at: P2; child: boolean }[]
  schoolDistance: number
  siteDistance: number | null
  /** how wide the street is that she walks along: half of it, in metres */
  wide: number
  /** who else walks near: where they are now */
  walkers: readonly { at: P2; child: boolean }[]
  /** the nearest tree */
  tree: { at: P2; away: number } | null
}
/** the street first: it is what one hears at once. The rest comes when it comes */
const FILES = ['street', 'steps', 'pass', 'calm', 'horn', 'talk', 'birds', 'bus', 'idle', 'yard', 'site', 'evening'] as const
type File = (typeof FILES)[number]
/** seconds of each loop. Every file holds a little more of the same at both ends, so that no player cuts a hole at the seam */
const LONG = { street: 101, calm: 59.5, evening: 118, idle: 6.8, yard: 52.7, site: 29 }
type Loop = keyof typeof LONG
const SEAM = 0.12
const [STEPS, SLOT] = [8, 0.3]
/** in pass.mp3 every one is six seconds long and is nearest after 2.6: five cars, and then two scooters */
const PASS = { long: 6, near: 2.6, cars: 5, two: 2 }
/** how loud each is at its loudest. The recordings are all brought to the same level */
const LOUD = { street: 0.62, calm: 0.5, evening: 0.5, pass: 0.75, idle: 0.3, bus: 0.6, horn: 0.5, talk: 0.55, yard: 0.75, site: 0.6, birds: 0.34, steps: 0.32, others: 0.2, light: 0.05 }
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const soft = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
type Voice = { who: object | null; gain: GainNode; pan: StereoPannerNode; until: number; loud: number }

export class Noise {
  private audio: AudioContext
  private all: GainNode
  private gone = false
  private quiet = false
  private buffers = new Map<File, AudioBuffer>()
  private playing: AudioScheduledSourceNode[] = []
  private levels = new Map<Loop, GainNode>()
  private dull = new Map<Loop, BiquadFilterNode>()
  private sides = new Map<Loop, StereoPannerNode>()
  /** the street between its houses: what goes in here comes back from the walls */
  private walls: ConvolverNode
  private feet = new Map<object, { at: P2; gone: number }>()
  private stood = true
  /** the cars that are heard now, and where every car was a moment ago */
  private voices: Voice[] = []
  private was = new WeakMap<object, { at: P2; v: P2; heard: number }>()
  /** where the first step starts in its file: players differ by some thousandths */
  private first = 0.03
  private walked = 0
  private foot = 0
  private still = 1
  private ticked = 0
  private wait = 0
  private sings = 3
  private speaks = 4
  private last = { pass: -1, talk: -1, birds: -1, horn: -1 }
  /** the street is here and going */
  readonly ready: Promise<void>

  constructor(audio: AudioContext, out: AudioNode) {
    this.audio = audio
    this.all = audio.createGain()
    // it comes up slowly: the town was there before
    this.all.gain.value = 0
    this.all.connect(out)
    this.walls = audio.createConvolver()
    this.walls.buffer = this.between()
    this.walls.connect(this.gain(0.4)).connect(this.all)
    this.ready = this.load().catch(() => {})
  }

  private async bring(name: File) {
    const r = await fetch(`${import.meta.env.BASE_URL}sound/${name}.mp3`)
    if (!r.ok) throw new Error(name)
    const b = await this.audio.decodeAudioData(await r.arrayBuffer())
    if (this.gone) return
    this.buffers.set(name, b)
    if (name in LONG) this.lay(name as Loop)
    if (name === 'steps') this.first = Math.max(0, b.getChannelData(0).findIndex((v) => Math.abs(v) > 0.02)) / this.audio.sampleRate
  }
  private async load() {
    await this.bring(FILES[0])
    this.up(1.6)
    // one after the other: a weak computer has a street to draw meanwhile. One that does not come is only missing
    void (async () => {
      for (const name of FILES.slice(1)) if (!this.gone) await this.bring(name).catch(() => {})
    })()
  }
  /** a loop lies ready, silent, with its own dullness and its own side */
  private lay(name: Loop) {
    const [level, dull, side] = [this.gain(0), this.filter(16000), this.audio.createStereoPanner()]
    const s = this.audio.createBufferSource()
    s.buffer = this.buffers.get(name)!
    s.loop = true
    s.loopStart = SEAM
    s.loopEnd = SEAM + LONG[name]
    s.connect(dull).connect(level).connect(side).connect(this.all)
    // not all from their beginning, or each visit would start with the same car
    s.start(0, SEAM + Math.random() * LONG[name])
    this.playing.push(s)
    this.levels.set(name, level), this.dull.set(name, dull), this.sides.set(name, side)
  }
  /** how a street of four floors answers: a few clear returns from the fronts, then a short tail that loses its high tones */
  private between() {
    const rate = this.audio.sampleRate
    const b = this.audio.createBuffer(2, Math.round(rate * 1.1), rate)
    for (const side of [0, 1]) {
      const d = b.getChannelData(side)
      let low = 0
      for (let i = 0; i < d.length; i++) {
        const t = i / rate
        low += (Math.random() * 2 - 1 - low) * (0.5 * Math.exp(-t * 3) + 0.06)
        d[i] = t < 0.03 ? 0 : low * 0.16 * Math.exp(-t * 6.2)
      }
      for (const [ms, much] of side ? [[37, 0.42], [71, 0.24], [118, 0.13]] : [[31, 0.45], [64, 0.26], [109, 0.15]]) {
        const at = Math.round((ms / 1000) * rate)
        for (let k = 0; k < 60; k++) d[at + k] += much * Math.exp(-k / 14) * (Math.random() * 0.5 + 0.5) * 0.2
      }
    }
    return b
  }
  private gain(v: number) {
    const g = this.audio.createGain()
    g.gain.value = v
    return g
  }
  private filter(hz: number) {
    const f = this.audio.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = hz
    f.Q.value = 0.4
    return f
  }
  private up(long: number) {
    const [g, t] = [this.all.gain, this.audio.currentTime]
    g.cancelScheduledValues(t)
    g.setTargetAtTime(this.quiet ? 0 : 1, t, long / 3)
  }
  mute(on: boolean) {
    if (on === this.quiet) return
    this.quiet = on
    this.up(on ? 0.12 : 0.8)
  }

  /** left and right of her, and a little less when it is right beside her */
  private side(her: P2, heading: number, at: P2, away: number) {
    const [x, z] = [(at[0] - her[0]) / (away || 1), (at[1] - her[1]) / (away || 1)]
    // looking along +z, left is +x
    return (z * Math.sin(heading) - x * Math.cos(heading)) * 0.8 * soft(0, 4, away)
  }
  /** one piece of a file, from a place in the street: the further, the softer and the duller, and the walls give some of it back */
  private once(name: File, from: number, long: number, loud: number, at: P2, h: Heard, now: number, { rate = 1, room = 6, echo = 0.5 } = {}) {
    const buffer = this.buffers.get(name)
    if (!buffer) return
    const away = Math.hypot(at[0] - h.her[0], at[1] - h.her[1])
    const [s, dull, g, pan] = [this.audio.createBufferSource(), this.filter(Math.max(1400, 14000 - away * 230)), this.gain(loud * room / Math.max(room, away)), this.audio.createStereoPanner()]
    s.buffer = buffer
    s.playbackRate.value = rate
    pan.pan.value = this.side(h.her, h.heading, at, away)
    s.connect(dull).connect(g).connect(pan).connect(this.all)
    const back = this.gain(echo * soft(3, 30, away))
    g.connect(back).connect(this.walls)
    s.start(now, from + 0.02, long)
    s.onended = () => (g.disconnect(), pan.disconnect(), back.disconnect())
  }
  /** any but the one before */
  private pick(what: keyof Noise['last'], n: number, from = 0) {
    let i = from + Math.floor(Math.random() * n)
    if (i === this.last[what] && n > 1) i = from + ((i - from + 1) % n)
    return (this.last[what] = i)
  }

  tick(h: Heard) {
    if (this.quiet || this.gone || this.audio.state === 'suspended') return
    const now = this.audio.currentTime
    const { hour } = h
    this.traffic(h, now)
    this.walk(h, now)
    this.light(h.signal, now)
    this.others(h, now)
    this.coach(h, now)
    if (h.horn) this.once('horn', this.pick('horn', 4) * 1.8, 1.74, LOUD.horn, h.horn, h, now, { room: 9, echo: 0.8 })
    const day = soft(5.2, 6.4, hour) * (1 - soft(18, 19.3, hour))
    this.speech(h, now)
    if (day > 0.3 && (this.sings -= h.dt) < 0) {
      this.sings = 5 + Math.random() * 13
      const a = Math.random() * 6.283
      const at: P2 = h.tree && h.tree.away < 25 ? h.tree.at : [h.her[0] + Math.cos(a) * 16, h.her[1] + Math.sin(a) * 16]
      this.once('birds', this.pick('birds', 9) * 4, 3.9, LOUD.birds * (0.6 + Math.random() * 0.4), at, h, now, { room: 9 })
    }
    // the rest changes slowly
    if ((this.wait -= h.dt) > 0) return
    this.wait = 0.15
    const set = (g: AudioParam | undefined, v: number, slow = 0.5) => void g?.setTargetAtTime(v, now, slow)
    // the busy hours; and a wide street is louder than a side street
    const rush = Math.max(1 - Math.abs(hour - 8) / 2.5, 1 - Math.abs(hour - 17) / 3, 0)
    const [busy, dark] = [soft(3, 6.5, h.wide), 1 - day]
    set(this.levels.get('street')?.gain, LOUD.street * (0.3 + 0.7 * busy) * (0.75 + 0.25 * rush) * day, 1.4)
    set(this.levels.get('calm')?.gain, LOUD.calm * (1 - 0.7 * busy) * day, 1.4)
    set(this.levels.get('evening')?.gain, LOUD.evening * dark * (0.45 + 0.55 * busy) * (1 - 0.55 * (hour < 5.5 ? 1 : soft(21, 24, hour))), 1.4)
    // children are in the yard while there is school
    const yard = soft(7, 7.6, hour) * (1 - soft(15.5, 16.5, hour))
    const [school, site] = [1 - soft(6, 110, h.schoolDistance), h.siteDistance === null ? 0 : 1 - soft(4, 75, h.siteDistance)]
    set(this.levels.get('yard')?.gain, LOUD.yard * yard * school ** 1.8)
    set(this.dull.get('yard')?.frequency, 900 + 13000 * school ** 2)
    // nobody builds before seven or after five
    set(this.levels.get('site')?.gain, LOUD.site * site ** 1.8 * soft(6.8, 7.1, hour) * (1 - soft(16.8, 17.2, hour)))
    set(this.dull.get('site')?.frequency, 700 + 11000 * site ** 2)
  }

  /** Each car is one recording of one car going by. It is started so early that its loudest moment is when this one is nearest */
  private traffic(h: Heard, now: number) {
    for (const c of h.cars) {
      const o = this.was.get(c.who)
      if (!o) {
        this.was.set(c.who, { at: [c.at[0], c.at[1]], v: [0, 0], heard: -99 })
        continue
      }
      if (h.dt > 0) {
        const v: P2 = [(c.at[0] - o.at[0]) / h.dt, (c.at[1] - o.at[1]) / h.dt]
        o.v = Math.hypot(...v) > 25 ? [0, 0] : [o.v[0] + (v[0] - o.v[0]) * 0.3, o.v[1] + (v[1] - o.v[1]) * 0.3]
      }
      o.at = [c.at[0], c.at[1]]
      const speed = Math.hypot(...o.v)
      if (speed < 2 || now - o.heard < 7 || this.voices.length > 2) continue
      const r: P2 = [o.at[0] - h.her[0], o.at[1] - h.her[1]]
      const comes = -(r[0] * o.v[0] + r[1] * o.v[1]) / (speed * speed)
      const near = Math.hypot(r[0] + o.v[0] * comes, r[1] + o.v[1] * comes)
      if (comes < 0.4 || comes > PASS.near || near > 24) continue
      const buffer = this.buffers.get('pass')
      if (!buffer) return
      const i = c.two ? this.pick('pass', PASS.two, PASS.cars) : this.pick('pass', PASS.cars)
      const rate = 0.94 + Math.random() * 0.1
      const [s, gain, pan] = [this.audio.createBufferSource(), this.gain(0), this.audio.createStereoPanner()]
      s.buffer = buffer
      s.playbackRate.value = rate
      s.connect(gain).connect(pan).connect(this.all)
      const skip = Math.max(0, PASS.near - comes * rate)
      s.start(now, i * PASS.long + 0.02 + skip, PASS.long - skip - 0.1)
      const v: Voice = { who: c.who, gain, pan, until: now + (PASS.long - skip) / rate, loud: LOUD.pass * (6 / Math.max(6, near)) * (0.55 + 0.45 * clamp(speed / 10)) }
      this.voices.push(v)
      o.heard = now
      s.onended = () => (gain.disconnect(), pan.disconnect(), void (this.voices = this.voices.filter((x) => x !== v)))
    }
    for (const v of this.voices) {
      const c = h.cars.find((x) => x.who === v.who)
      const o = c && this.was.get(c.who)
      // one that brakes for the light does not go on sounding as if it drove
      const goes = o ? soft(0.4, 2.4, Math.hypot(...o.v)) : 0
      v.gain.gain.setTargetAtTime(v.loud * goes, now, goes > 0.5 ? 0.1 : 0.35)
      if (c) v.pan.pan.setTargetAtTime(this.side(h.her, h.heading, c.at, Math.hypot(c.at[0] - h.her[0], c.at[1] - h.her[1])), now, 0.08)
    }
  }
  /** the bus is heard all the while; when it stops it lets its air out, and then it pulls away */
  private coach(h: Heard, now: number) {
    const away = h.bus ? Math.hypot(h.bus.at[0] - h.her[0], h.bus.at[1] - h.her[1]) : 99
    const near = 7 / Math.max(7, away)
    this.levels.get('idle')?.gain.setTargetAtTime(h.bus ? LOUD.idle * near * (1 - soft(40, 60, away)) * (0.7 + 0.3 * clamp(h.bus.speed / 8)) : 0, now, 0.2)
    if (h.bus) this.sides.get('idle')?.pan.setTargetAtTime(this.side(h.her, h.heading, h.bus.at, away), now, 0.1)
    const stands = !h.bus || h.bus.speed < 0.25
    if (stands === this.stood) return
    this.stood = stands
    if (h.bus && away < 45) this.once('bus', stands ? 6 : 12, stands ? 1.6 : 5.7, LOUD.bus, h.bus.at, h, now, { room: 8 })
  }

  /** people who come by are talking, now and then, and whoever called out goes on talking */
  private speech(h: Heard, now: number) {
    this.speaks -= h.dt
    const who = h.words.find((w) => !w.child)?.at ?? (this.speaks < 0 ? h.walkers.filter((w) => !w.child).map((w) => ({ at: w.at, d: Math.hypot(w.at[0] - h.her[0], w.at[1] - h.her[1]) })).filter((w) => w.d < 9).sort((a, b) => a.d - b.d)[0]?.at : undefined)
    if (!who || this.speaks > 3) return
    this.speaks = 6 + Math.random() * 7
    this.once('talk', this.pick('talk', 5) * 4.6, 4.5, LOUD.talk, who, h, now, { room: 4, echo: 0.3 })
  }

  /** one step, wherever it falls */
  private step(now: number, loud: number, pitch: number, side: number, hz: number) {
    const buffer = this.buffers.get('steps')
    if (!buffer) return
    const [s, g, dull, pan] = [this.audio.createBufferSource(), this.gain(loud), this.filter(hz), this.audio.createStereoPanner()]
    s.buffer = buffer
    s.playbackRate.value = pitch
    pan.pan.value = side
    s.connect(dull).connect(g).connect(pan).connect(this.all)
    g.connect(this.walls)
    s.start(now, Math.max(0, this.first + Math.floor(Math.random() * STEPS) * SLOT - 0.004), 0.25)
    s.onended = () => (g.disconnect(), pan.disconnect())
  }
  /** whoever passes has feet */
  private others(h: Heard, now: number) {
    for (const w of h.walkers) {
      const away = Math.hypot(w.at[0] - h.her[0], w.at[1] - h.her[1])
      const [was, every] = [this.feet.get(w), w.child ? 0.58 : 0.72]
      if (away > 11) this.feet.delete(w)
      else if (!was) this.feet.set(w, { at: [w.at[0], w.at[1]], gone: Math.random() * every })
      else {
        const by = Math.hypot(w.at[0] - was.at[0], w.at[1] - was.at[1])
        was.at = [w.at[0], w.at[1]]
        if (by > 1.5 || (was.gone += by) < every) continue
        was.gone %= every
        this.step(now, LOUD.others * (2.5 / Math.max(2.5, away)) ** 1.3 * (0.7 + Math.random() * 0.5), (w.child ? 1.1 : 0.88) + Math.random() * 0.1, this.side(h.her, h.heading, w.at, away), 5200 - away * 250)
      }
    }
  }

  /** a step of a child is a little over half a metre, whatever the speed is */
  private walk(h: Heard, now: number) {
    // a jump along the strip is no walk
    if (h.step <= 0 || h.step > 1.5) {
      this.still += h.dt
      return
    }
    if (this.still > 0.35) this.walked = 0.45
    this.still = 0
    this.walked += h.step
    if (this.walked < 0.58) return
    this.walked %= 0.58
    const buffer = this.buffers.get('steps')
    if (!buffer) return
    this.foot = (this.foot + 1 + Math.floor(Math.random() * (STEPS - 2))) % STEPS
    const [s, g, dull] = [this.audio.createBufferSource(), this.gain(LOUD.steps * (0.7 + Math.random() * 0.5)), this.filter(2600 + Math.random() * 900)]
    s.buffer = buffer
    // small and light: a child in soft shoes
    s.playbackRate.value = 1.12 + Math.random() * 0.16
    s.connect(dull).connect(g).connect(this.all)
    s.start(now, Math.max(0, this.first + this.foot * SLOT - 0.004), 0.25)
    s.onended = () => g.disconnect()
  }

  /** a short sound of one pitch */
  private beep(hz: number, at: number, loud: number, long: number, side: number, kind: OscillatorType = 'sine') {
    const [o, g, p] = [this.audio.createOscillator(), this.gain(0), this.audio.createStereoPanner()]
    o.type = kind
    o.frequency.value = hz
    p.pan.value = side
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(loud, at + Math.min(0.004, long / 3))
    g.gain.exponentialRampToValueAtTime(loud * 0.01, at + long)
    g.gain.linearRampToValueAtTime(0, at + long + 0.004)
    o.connect(g).connect(p).connect(this.all)
    o.start(at)
    o.stop(at + long + 0.006)
    o.onended = () => p.disconnect()
  }
  /** the box on the pole, for who cannot see the light: slow while it is red, quick when one may go */
  private light(signal: Heard['signal'], now: number) {
    if (!signal) return void (this.ticked = 0)
    if (this.ticked < now) this.ticked = now + 0.01
    const every = signal === 'green' ? 0.125 : 1
    // a red one that turned green does not wait for its next tick
    if (this.ticked > now + every) this.ticked = now + 0.01
    while (this.ticked < now + 0.06) {
      this.beep(880, this.ticked, LOUD.light, 0.03, 0.15, 'triangle')
      this.beep(2350, this.ticked, LOUD.light * 0.5, 0.012, 0.15)
      this.ticked += every
    }
  }

  dispose() {
    this.gone = true
    for (const s of this.playing) {
      s.stop()
      s.disconnect()
    }
    this.all.disconnect()
  }
}
