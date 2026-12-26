// What the street sounds like: the hum of the town, tyres and a bus going by, her steps, birds by day and crickets after dark, the
// ticking of a pedestrian light, a school yard, a building site behind its fence. All of it far under the notes of the
// installations. The hum, the birds, the yard, the site, the tyres and the steps are field recordings cut to short loops
// (public/sound, who made them is in public/materials/CREDITS.md). Under it all lies a long stretch of a real street of Tel Aviv,
// as it was recorded. What stands in one place is heard from that place, and the house fronts throw it back. The crickets, the
// light, the leaves, the air conditioners, the bicycles and the doors of the bus are made here.
type P2 = [number, number]
type Moving = { at: P2; speed: number }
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
  schoolDistance: number
  siteDistance: number | null
  /** who else walks near, and the bicycles: where they are now */
  walkers: readonly { at: P2; child: boolean }[]
  bikes: readonly P2[]
  /** the nearest air conditioner that hangs over the pavement, and the nearest tree */
  cooler: P2 | null
  tree: { at: P2; away: number } | null
}
const FILES = ['hum', 'town', 'birds', 'yard', 'site', 'car', 'steps'] as const
type File = (typeof FILES)[number]
/** seconds of each loop. Every file holds a little more of the same at both ends, so that no player cuts a hole at the seam */
const LONG = { hum: 15, town: 110, birds: 24, yard: 21.8, site: 15.5, car: 3.4 }
const SEAM = 0.12
const STEPS = 8
const SLOT = 0.3
/** how loud each is at its loudest. The notes of the installations peak at 0.05 */
const LOUD = { hum: 0.02, town: 0.075, leaves: 0.008, cooler: 0.02, others: 0.034, bike: 0.007, air: 0.03, birds: 0.042, yard: 0.05, site: 0.038, car: 0.13, bus: 0.15, steps: 0.05, crickets: 0.006, light: 0.014 }
const NEAR = 6
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const soft = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** the same car as a moment ago: in one frame none goes further than this */
const near = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 2.2

/** one car that is heard: which one it is changes only while it is silent */
type Voice = { gain: GainNode; pan: StereoPannerNode; dull: BiquadFilterNode; source: AudioBufferSourceNode; at: P2 | null; away: number; bus: boolean; pitch: number }

export class Noise {
  private audio: AudioContext
  private all: GainNode
  private gone = false
  private quiet = false
  private buffers = new Map<File, AudioBuffer>()
  private playing: AudioScheduledSourceNode[] = []
  private levels = new Map<'hum' | 'town' | 'birds' | 'yard' | 'site' | 'leaves' | 'cooler', GainNode>()
  private sides = new Map<'leaves' | 'cooler', StereoPannerNode>()
  /** the street between its houses: what goes in here comes back from the walls */
  private walls: ConvolverNode
  private hiss: AudioBuffer
  private feet = new Map<object, { at: P2; gone: number }>()
  private wheel = new Map<object, { at: P2; gone: number }>()
  private stood = true
  private dull = new Map<'yard' | 'site', BiquadFilterNode>()
  private voices: Voice[] = []
  /** where the first step starts in its file: players differ by some thousandths */
  private first = 0.03
  private walked = 0
  private foot = 0
  private still = 1
  private ticked = 0
  private sung = 0
  private wait = 0
  /** all the recordings are here and going */
  readonly ready: Promise<void>

  constructor(audio: AudioContext, out: AudioNode) {
    this.audio = audio
    this.all = audio.createGain()
    // it comes up slowly: the town was there before
    this.all.gain.value = 0
    this.all.connect(out)
    this.hiss = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate)
    const h = this.hiss.getChannelData(0)
    for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1
    this.walls = audio.createConvolver()
    this.walls.buffer = this.between()
    const back = this.gain(0.5)
    this.walls.connect(back).connect(this.all)
    this.ready = this.load().catch(() => {})
  }

  private async load() {
    const got = await Promise.allSettled(
      FILES.map(async (name) => {
        const r = await fetch(`${import.meta.env.BASE_URL}sound/${name}.mp3`)
        if (!r.ok) throw new Error(name)
        this.buffers.set(name, await this.audio.decodeAudioData(await r.arrayBuffer()))
      }),
    )
    // one that did not come is only missing, the others play
    if (this.gone || got.every((g) => g.status === 'rejected')) return
    for (const name of ['hum', 'birds', 'yard', 'site'] as const) {
      const gain = this.gain(0)
      const dull = this.filter(name === 'hum' ? 1500 : 12000)
      if (!this.loop(name, dull)) continue
      dull.connect(gain).connect(this.all)
      this.levels.set(name, gain)
      if (name === 'yard' || name === 'site') this.dull.set(name, dull)
    }
    // the long recording is let through nearly whole
    const town = this.gain(0)
    if (this.loop('town', town)) town.connect(this.all), this.levels.set('town', town)
    for (const [name, hz, q] of [['leaves', 2400, 0.9], ['cooler', 420, 0.7]] as const) {
      const [level, side] = [this.gain(0), this.audio.createStereoPanner()]
      level.connect(side).connect(this.all)
      const air = this.rush(hz, q, level)
      air.start(0, Math.random() * 3)
      this.playing.push(air)
      if (name === 'cooler') {
        // its fan turns with the net: a hundred beats a second
        const [o, g] = [this.audio.createOscillator(), this.gain(0.22)]
        o.type = 'triangle'
        o.frequency.value = 99.6
        o.connect(g).connect(level)
        o.start()
        this.playing.push(o)
      }
      this.levels.set(name, level)
      this.sides.set(name, side)
    }
    for (let i = 0; i < 4; i++) {
      const [gain, pan, dull] = [this.gain(0), this.audio.createStereoPanner(), this.filter(3000)]
      const source = this.loop('car', dull)
      if (!source) break
      dull.connect(gain).connect(pan).connect(this.all)
      gain.connect(this.walls)
      this.voices.push({ gain, pan, dull, source, at: null, away: 0, bus: i === 0, pitch: 1 })
    }
    const steps = this.buffers.get('steps')?.getChannelData(0)
    if (steps) this.first = Math.max(0, steps.findIndex((v) => Math.abs(v) > 0.02)) / this.audio.sampleRate
    this.up(1.6)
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
  /** a rush of air: leaves, a fan, a door */
  private rush(from: number, q: number, to: AudioNode, kind: BiquadFilterType = 'bandpass') {
    const [s, f] = [this.audio.createBufferSource(), this.filter(from)]
    f.type = kind
    f.Q.value = q
    s.buffer = this.hiss
    s.loop = true
    s.connect(f).connect(to)
    return s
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
  private loop(name: keyof typeof LONG, to: AudioNode) {
    const buffer = this.buffers.get(name)
    if (!buffer) return null
    const s = this.audio.createBufferSource()
    s.buffer = buffer
    s.loop = true
    s.loopStart = SEAM
    s.loopEnd = SEAM + LONG[name]
    s.connect(to)
    // not all from their beginning, or each visit would start with the same bird
    s.start(0, SEAM + Math.random() * LONG[name])
    this.playing.push(s)
    return s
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

  tick(h: Heard) {
    if (this.quiet || this.gone || this.audio.state === 'suspended') return
    const now = this.audio.currentTime
    const { hour } = h
    this.traffic(h, now)
    this.walk(h, now)
    this.light(h.signal, now)
    this.others(h, now)
    this.doors(h, now)
    const dark = 1 - soft(5, 6, hour) + soft(18, 19.5, hour)
    if (dark > 0.05) this.crickets(dark, now)
    // the rest changes slowly
    if ((this.wait -= h.dt) > 0) return
    this.wait = 0.15
    // the busy hours, and the light ones
    const rush = Math.max(1 - Math.abs(hour - 8) / 2.5, 1 - Math.abs(hour - 17) / 3, 0)
    const day = soft(5, 6.5, hour) * (1 - soft(17.5, 19, hour))
    const set = (g: AudioParam | undefined, v: number, slow = 0.5) => void g?.setTargetAtTime(v, now, slow)
    set(this.levels.get('hum')?.gain, LOUD.hum * (0.6 + 0.4 * rush - 0.15 * dark))
    set(this.levels.get('town')?.gain, LOUD.town * (0.7 + 0.3 * rush - 0.35 * dark), 1)
    // the wind comes and goes, and it is heard where a crown is
    const gust = 0.55 + 0.3 * Math.sin(now * 0.31) + 0.25 * Math.sin(now * 0.83 + 2)
    set(this.levels.get('leaves')?.gain, h.tree ? LOUD.leaves * Math.max(0.1, gust) * (1 - soft(1, 14, h.tree.away)) : 0, 0.6)
    if (h.tree) set(this.sides.get('leaves')?.pan, this.side(h.her, h.heading, h.tree.at, h.tree.away))
    const cool = h.cooler ? Math.hypot(h.cooler[0] - h.her[0], h.cooler[1] - h.her[1]) : 99
    set(this.levels.get('cooler')?.gain, LOUD.cooler * (1 - soft(3, 13, cool)) * (0.35 + 0.65 * soft(8, 12, hour)), 0.3)
    if (h.cooler) set(this.sides.get('cooler')?.pan, this.side(h.her, h.heading, h.cooler, cool))
    // birds are loudest in the first hours
    set(this.levels.get('birds')?.gain, LOUD.birds * day * (1 - 0.45 * soft(8, 12, hour) + 0.25 * soft(15, 17, hour)))
    // children are in the yard while there is school
    const yard = soft(7, 7.6, hour) * (1 - soft(15.5, 16.5, hour))
    const [school, site] = [1 - soft(8, 110, h.schoolDistance), h.siteDistance === null ? 0 : 1 - soft(5, 75, h.siteDistance)]
    set(this.levels.get('yard')?.gain, LOUD.yard * yard * school * school)
    set(this.dull.get('yard')?.frequency, 500 + 3500 * school)
    // nobody builds before seven or after five
    set(this.levels.get('site')?.gain, LOUD.site * site * site * soft(6.8, 7.1, hour) * (1 - soft(16.8, 17.2, hour)))
    set(this.dull.get('site')?.frequency, 350 + 2400 * site)
  }

  private traffic(h: Heard, now: number) {
    const all = h.cars.map((who) => ({ who, away: Math.hypot(who.at[0] - h.her[0], who.at[1] - h.her[1]) }))
    all.sort((a, b) => a.away - b.away)
    for (const v of this.voices) {
      const list = v.bus ? (h.bus ? [{ who: h.bus, away: Math.hypot(h.bus.at[0] - h.her[0], h.bus.at[1] - h.her[1]) }] : []) : all.slice(0, this.voices.length - 1)
      // the same car as before, else one that nobody plays
      let mine = v.at && list.find((c) => near(c.who.at, v.at!))
      if (!mine) {
        const old = v.gain.gain.value
        if (old > 0.002) v.gain.gain.setTargetAtTime(0, now, 0.12)
        else {
          mine = list.find((c) => !this.voices.some((o) => o !== v && o.at && near(o.at, c.who.at)))
          v.at = null
          if (mine) {
            v.away = mine.away
            // no two cars sound the same
            v.pitch = v.bus ? 0.62 : 0.86 + Math.random() * 0.26
            v.source.playbackRate.setValueAtTime(v.pitch, now)
            v.pan.pan.setValueAtTime(this.side(h.her, h.heading, mine.who.at, mine.away), now)
          }
        }
      }
      if (!mine) continue
      const { who, away } = mine
      v.at = [who.at[0], who.at[1]]
      const fast = clamp(who.speed / 9)
      // coming nearer it is a little higher, and it falls as it goes by
      const comes = h.dt > 0 ? Math.max(-14, Math.min(14, (v.away - away) / h.dt)) : 0
      v.away = away
      // tyres: nearly nothing at a stand, only the bus is heard waiting
      const loud = (v.bus ? LOUD.bus : LOUD.car) * ((v.bus ? 0.22 : 0.05) + fast * (v.bus ? 0.78 : 0.95)) * (NEAR / Math.max(NEAR, away)) ** 1.6 * (1 - soft(45, 60, away))
      v.gain.gain.setTargetAtTime(loud, now, 0.08)
      v.pan.pan.setTargetAtTime(this.side(h.her, h.heading, who.at, away), now, 0.08)
      v.dull.frequency.setTargetAtTime((v.bus ? 500 : 700) + (v.bus ? 1500 : 3600) * (NEAR / Math.max(NEAR, away)) * (0.4 + 0.6 * fast), now, 0.1)
      v.source.playbackRate.setTargetAtTime(v.pitch * (0.8 + 0.2 * fast) * (1 + (comes / 340) * 1.6), now, 0.15)
    }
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
  /** whoever passes has feet, and a bicycle that rolls ticks */
  private others(h: Heard, now: number) {
    const go = (list: Map<object, { at: P2; gone: number }>, key: object, at: P2, every: number, reach: number, heard: (away: number) => void) => {
      const away = Math.hypot(at[0] - h.her[0], at[1] - h.her[1])
      if (away > reach) return void list.delete(key)
      const was = list.get(key)
      if (!was) return void list.set(key, { at: [at[0], at[1]], gone: Math.random() * every })
      const by = Math.hypot(at[0] - was.at[0], at[1] - was.at[1])
      was.at = [at[0], at[1]]
      if (by > 1.5 || (was.gone += by) < every) return
      was.gone %= every
      heard(away)
    }
    for (const w of h.walkers) go(this.feet, w, w.at, w.child ? 0.58 : 0.72, 13, (away) => this.step(now, LOUD.others * (2.5 / Math.max(2.5, away)) ** 1.3 * (0.7 + Math.random() * 0.5), (w.child ? 1.1 : 0.82) + Math.random() * 0.14, this.side(h.her, h.heading, w.at, away), 4200 - away * 200))
    for (const b of h.bikes) go(this.wheel, b, b, 0.16, 16, (away) => this.beep(3100 + Math.random() * 500, now, LOUD.bike * (3 / Math.max(3, away)), 0.008, this.side(h.her, h.heading, b, away), 'triangle'))
  }
  /** a bus that stops lets its air out and opens; before it goes, it closes */
  private doors(h: Heard, now: number) {
    const stands = !h.bus || h.bus.speed < 0.25
    if (stands === this.stood) return
    this.stood = stands
    if (!h.bus) return
    const away = Math.hypot(h.bus.at[0] - h.her[0], h.bus.at[1] - h.her[1])
    if (away > 45) return
    const [g, pan] = [this.gain(0), this.audio.createStereoPanner()]
    pan.pan.value = this.side(h.her, h.heading, h.bus.at, away)
    const s = this.rush(2600, 0.6, g)
    g.connect(pan).connect(this.all)
    g.connect(this.walls)
    const loud = LOUD.air * (NEAR / Math.max(NEAR, away)) ** 1.2
    g.gain.setValueAtTime(0, now)
    g.gain.linearRampToValueAtTime(loud, now + 0.03)
    g.gain.exponentialRampToValueAtTime(loud * 0.02, now + (stands ? 0.9 : 0.4))
    s.start(now, Math.random() * 2)
    s.stop(now + 1)
    s.onended = () => (g.disconnect(), pan.disconnect())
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
  /** two of them, each in its bush: three quick strokes and a rest */
  private crickets(dark: number, now: number) {
    if (this.sung < now) this.sung = now + 0.05
    while (this.sung < now + 0.25) {
      const second = Math.random() < 0.4
      const loud = LOUD.crickets * dark * (second ? 0.45 : 1) * (0.75 + Math.random() * 0.25)
      for (let i = 0; i < 3; i++) this.beep((second ? 4950 : 4420) + Math.random() * 30, this.sung + i * 0.036, loud, 0.022, second ? 0.6 : -0.5)
      this.sung += Math.random() < 0.06 ? 2.2 : 0.42 + Math.random() * 0.12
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
