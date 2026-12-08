// Draws the board's vignettes as standalone SVG files in public/illustrations/.
// Each vignette has two files: <id>.today.svg and <id>.responsive.svg (same size, same viewBox).
// Any file can be replaced by a drawing of Dania's own: keep the file name and the viewBox.
// Run: npm run draw   (after changing colours in src/theme.ts)
import { writeFileSync, mkdirSync } from 'node:fs'
import rough from 'roughjs'
import { day, night, illustration as tone, illustrationNight as toneNight } from '../src/theme'

const OUT = 'public/illustrations'
const gen = rough.generator()
// The colours change per state: night is drawn with the night palette.
const DAY = { ...day, ...tone, lit: day.yellow }
const NIGHT = { ...night, ...toneNight }
let C: typeof DAY = DAY
let ink = day.ink
const hex = (h: string) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' 0 0 0 0 ')

// ---------------------------------------------------------------------------------------------
// A tiny drawing kit: every shape is a wobbly outline plus a fill printed a little off the line.
type Opt = { sw?: number; dash?: string; stroke?: boolean; plate?: [number, number]; rough?: number; color?: string; grain?: boolean }
type Gen = typeof gen
type Drawable = ReturnType<Gen['rectangle']>

class Pic {
  out: string[] = []
  seed: number
  constructor(public w: number, public h: number, seed: number) {
    this.seed = seed
  }
  private emit(make: (o: object) => Drawable, fill: string | null, opt: Opt = {}) {
    const s = this.seed++
    const plate = opt.plate ?? [2.2, -1.6]
    if (fill) {
      const d = gen
        .toPaths(make({ seed: s, roughness: 1, bowing: 0.8, fill: '#000', fillStyle: 'solid', stroke: 'none' }))
        .filter((p) => p.fill && p.fill !== 'none')
        .map((p) => p.d)
        .join(' ')
      this.out.push(`<path d="${d}" fill="${fill}" transform="translate(${plate[0]} ${plate[1]})"${opt.grain === false ? '' : ' filter="url(#g)"'}/>`)
    }
    if (opt.stroke !== false) {
      const d = gen
        .toPaths(make({ seed: s + 500, roughness: opt.rough ?? 0.8, bowing: 0.8, stroke: '#000', strokeWidth: 1, disableMultiStroke: true }))
        .filter((p) => p.stroke && p.stroke !== 'none')
        .map((p) => p.d)
        .join(' ')
      this.out.push(
        `<path d="${d}" fill="none" stroke="${opt.color ?? ink}" stroke-width="${opt.sw ?? 1.6}" stroke-linecap="round" stroke-linejoin="round"${opt.dash ? ` stroke-dasharray="${opt.dash}"` : ''}/>`,
      )
    }
    return this
  }
  rect(x: number, y: number, w: number, h: number, fill: string | null, opt?: Opt) {
    return this.emit((o) => gen.rectangle(x, y, w, h, o), fill, opt)
  }
  poly(pts: [number, number][], fill: string | null, opt?: Opt) {
    return this.emit((o) => gen.polygon(pts, o), fill, opt)
  }
  ellipse(cx: number, cy: number, w: number, h: number, fill: string | null, opt?: Opt) {
    return this.emit((o) => gen.ellipse(cx, cy, w, h, o), fill, opt)
  }
  circle(cx: number, cy: number, d: number, fill: string | null, opt?: Opt) {
    return this.ellipse(cx, cy, d, d, fill, opt)
  }
  line(x1: number, y1: number, x2: number, y2: number, opt?: Opt) {
    return this.emit((o) => gen.line(x1, y1, x2, y2, o), null, opt)
  }
  path(d: string, fill: string | null, opt?: Opt) {
    return this.emit((o) => gen.path(d, o), fill, opt)
  }
  /** a flat dot without wobble, for eyes and specks */
  dot(cx: number, cy: number, r: number, fill = ink) {
    this.out.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`)
    return this
  }
  /** a music note made of shapes */
  note(x: number, y: number, s = 1, color = ink) {
    this.ellipse(x, y, 9 * s, 7 * s, color, { plate: [0, 0], grain: false })
    this.line(x + 4 * s, y - 1 * s, x + 4 * s, y - 18 * s, { sw: 1.6 })
    this.path(`M ${x + 4 * s} ${y - 18 * s} Q ${x + 10 * s} ${y - 14 * s} ${x + 9 * s} ${y - 9 * s}`, null, { sw: 1.6 })
    return this
  }
  svg(title: string) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" width="${this.w}" height="${this.h}">
<!-- ${title}. Drawn by scripts/draw-vignettes.ts. Replace freely: keep the file name and the viewBox. -->
<defs>
  <filter id="g" x="-5%" y="-5%" width="110%" height="110%">
    <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.17  0 0 0 0 0.15  0 0 0 0 0.14  1.9 0 0 0 -0.82" result="dk"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 ${hex(C.paper)}  -1.9 0 0 0 0.62" result="lt"/>
    <feComposite in="dk" in2="SourceGraphic" operator="in" result="dkIn"/>
    <feComposite in="lt" in2="SourceGraphic" operator="in" result="ltIn"/>
    <feComponentTransfer in="dkIn" result="dkS"><feFuncA type="linear" slope="0.7"/></feComponentTransfer>
    <feComponentTransfer in="ltIn" result="ltS"><feFuncA type="linear" slope="0.7"/></feComponentTransfer>
    <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="ltS"/><feMergeNode in="dkS"/></feMerge>
  </filter>
</defs>
${this.out.join('\n')}
</svg>
`
  }
}

/** today and responsive are the two boards; night and shabbat are the responsive board in the other time modes. */
type State = 'today' | 'responsive' | 'night' | 'shabbat' | 'c'
// c: alternative C (a school street only). Drawn only where it differs from today; the board shows today otherwise.
type Vignette = { id: string; w: number; h: number; title: string; altC?: boolean; draw: (p: Pic, state: State) => void }

// station vignettes are 240×180, small ones 160×120 (both 4:3)
const BIG = { w: 240, h: 180 }
const SMALL = { w: 160, h: 120 }

// ---------------------------------------------------------------------------------------------
const vignettes: Vignette[] = [
  {
    id: 'door',
    ...BIG,
    title: 'The door: a building entrance on a narrow inner street',
    draw(p, state) {
      // sidewalk and street
      p.rect(-4, 150, 248, 34, C.concrete, { stroke: false })
      p.line(0, 150, 240, 151, { sw: 1.4 })
      // building front
      p.rect(28, 8, 184, 142, C.wall)
      p.rect(28, 8, 184, 12, C.wallShade)
      // windows
      for (const x of [44, 168]) {
        p.rect(x, 34, 30, 40, C.glass)
        p.line(x + 15, 34, x + 15, 74, { sw: 1.2 })
        p.rect(x - 4, 74, 38, 5, C.wallShade, { sw: 1.2 })
      }
      // door
      p.rect(96, 60, 48, 90, C.blue)
      p.rect(104, 68, 32, 34, C.glass, { sw: 1.2 })
      p.line(120, 68, 120, 102, { sw: 1 })
      p.dot(136, 112, 2.2)
      p.rect(90, 52, 60, 8, C.wallShade, { sw: 1.3 })
      // house number plate (blank)
      p.rect(152, 92, 16, 11, C.chalk, { sw: 1.1 })
      // step
      p.rect(86, 148, 68, 8, C.stone)
      // a pot plant by the door
      p.rect(160, 132, 16, 16, C.peach, { sw: 1.3 })
      p.ellipse(168, 124, 22, 18, C.green, { sw: 1.3 })

      if (state === 'night') {
        // night: the line glows low and faint, and plays nothing
        p.poly([[120, 158], [126, 158], [126, 166], [0, 166], [0, 160], [120, 160]], C.lit, { sw: 1.1 })
        for (const x of [16, 46, 76]) p.rect(x, 157, 18, 12, C.lit, { sw: 1.1 })
      }
      if (state === 'shabbat') {
        // Shabbat: residents close the inner street; a bench and an open toy box (chalk, ropes); chalk on the ground
        p.rect(2, 132, 22, 22, C.peach, { sw: 1.4 })
        p.line(2, 140, 24, 140, { sw: 1.1 })
        p.line(4, 132, 0, 114, { sw: 1.4 })
        p.line(22, 132, 26, 114, { sw: 1.4 })
        p.line(0, 114, 26, 114, { sw: 1.4 })
        p.rect(184, 140, 50, 6, C.wallShade, { sw: 1.4 })
        p.line(188, 146, 188, 158, { sw: 1.6 })
        p.line(230, 146, 230, 158, { sw: 1.6 })
        p.rect(54, 150, 30, 18, C.yellow, { sw: 1.4 })
        p.line(56, 150, 50, 138, { sw: 1.4 })
        p.rect(60, 144, 5, 10, C.chalk, { sw: 1, plate: [0, 0] })
        p.rect(68, 143, 5, 10, C.accent, { sw: 1, plate: [0, 0] })
        p.path('M 74 150 Q 82 136 90 146 Q 96 154 102 144', null, { sw: 1.6, color: C.blue })
        p.path('M 140 172 Q 150 160 160 172 Q 170 184 180 170', null, { sw: 2, color: C.chalk })
        p.circle(206, 170, 12, null, { sw: 2, color: C.chalk })
      }
      if (state === 'responsive') {
        // the line starts at the doorstep and runs along the sidewalk
        p.poly(
          [
            [120, 158],
            [126, 158],
            [126, 166],
            [0, 166],
            [0, 160],
            [120, 160],
          ],
          C.yellow,
          { sw: 1.3 },
        )
        // tiles on the line, each plays a note
        for (const x of [16, 46, 76]) p.rect(x, 157, 18, 12, C.yellow, { sw: 1.3 })
        p.note(28, 140, 1)
        p.note(60, 132, 0.85)
        p.note(88, 142, 0.75)
      }
    },
  },
  {
    id: 'character-corner',
    ...SMALL,
    title: 'A street corner; on the responsive board a 1.1 m post with a face and a name plate waits there',
    draw(p, state) {
      // two walls meeting at a corner, sidewalk wrapping round it
      p.poly([[0, 96], [70, 84], [160, 92], [160, 120], [0, 120]], C.concrete, { stroke: false })
      p.poly([[6, 10], [70, 22], [70, 86], [6, 98]], C.wall)
      p.poly([[70, 22], [152, 12], [152, 94], [70, 86]], C.wallShade)
      p.line(0, 104, 72, 92, { sw: 1.3 })
      p.line(72, 92, 160, 100, { sw: 1.3 })
      // the same small window on both walls: every corner looks alike
      p.rect(26, 40, 22, 24, C.glass, { sw: 1.2 })
      p.rect(100, 36, 22, 24, C.glass, { sw: 1.2 })
      if (state !== 'today') {
        // the post: a friendly figure, about a child's height (night and Shabbat too: "כמו ביום חול")
        p.rect(84, 44, 20, 58, C.yellow, { sw: 1.6 })
        p.circle(94, 40, 30, C.accent, { sw: 1.6 })
        p.dot(89, 38, 1.8)
        p.dot(99, 38, 1.8)
        p.path('M 88 45 Q 94 50 100 45', null, { sw: 1.4 })
        // name plate (the name is not written: it is not in the material)
        p.rect(78, 64, 32, 14, C.chalk, { sw: 1.3 })
        p.line(83, 71, 105, 71, { sw: 1.1, dash: '3 3' })
        // height mark beside it
        p.line(116, 102, 116, 30, { sw: 1, dash: '2 4' })
        p.line(112, 30, 120, 30, { sw: 1.2 })
        p.line(112, 102, 120, 102, { sw: 1.2 })
      }
    },
  },
  {
    id: 'tama-fence',
    altC: true,
    ...BIG,
    title: 'Construction site: a fence and a crane; on the responsive board a round peeking window and a protected walkway',
    draw(p, state) {
      // crane behind the fence
      p.line(150, 112, 150, 14, { sw: 2.2 })
      p.line(156, 112, 156, 14, { sw: 2.2 })
      for (let y = 22; y < 110; y += 14) p.line(150, y, 156, y + 10, { sw: 1 })
      p.rect(96, 8, 134, 7, C.yellow, { sw: 1.5 })
      p.line(116, 15, 116, 48, { sw: 1.1 })
      p.rect(110, 48, 12, 8, C.metal, { sw: 1.2 })
      p.rect(140, 14, 26, 14, C.yellow, { sw: 1.4 })
      // the fence: tall opaque panels
      p.rect(4, 70, 232, 78, C.blue)
      for (const x of [62, 120, 178]) p.line(x, 70, x, 148, { sw: 1.3 })
      for (const x of [20, 40, 80, 100, 138, 158, 196, 216]) p.line(x, 74, x, 144, { sw: 0.8, rough: 1.2 })
      // ground
      p.rect(-4, 148, 248, 36, C.road, { stroke: false })
      p.line(0, 148, 240, 148, { sw: 1.4 })
      if (state === 'night') {
        // night: one quiet presence sound at the dark point of the route, near the site
        p.circle(200, 112, 12, C.lit, { sw: 1.3 })
        p.path('M 212 104 Q 218 112 212 120', null, { sw: 1.2, color: C.lit })
        p.path('M 218 99 Q 227 112 218 125', null, { sw: 1.1, color: C.lit, dash: '3 4' })
      }
      if (state === 'shabbat') {
        // Shabbat: the children's drawings are shown on the site fence
        for (const [x, y, f] of [[20, 84, C.yellow], [138, 80, C.chalk], [182, 98, C.green]] as [number, number, string][]) {
          p.rect(x, y, 30, 24, f, { sw: 1.2 })
          p.path(`M ${x + 5} ${y + 17} Q ${x + 12} ${y + 5} ${x + 18} ${y + 14} T ${x + 26} ${y + 8}`, null, { sw: 1.1, color: C.accent })
        }
      }
      if (state === 'today') {
        // the sidewalk is closed: a striped barrier
        p.rect(20, 150, 70, 10, C.chalk, { sw: 1.4 })
        for (const x of [28, 46, 64, 82]) p.poly([[x, 150], [x + 8, 150], [x + 2, 160], [x - 6, 160]], C.red, { stroke: false, plate: [0, 0] })
        p.line(26, 160, 26, 176, { sw: 1.6 })
        p.line(84, 160, 84, 176, { sw: 1.6 })
      } else {
        // a round window at child height: the crane is visible through it (direction A, so not in alternative C)
        if (state !== 'c') {
          p.circle(92, 118, 34, C.glass, { sw: 1.8 })
          p.rect(88, 101, 9, 34, C.yellow, { sw: 1.2, plate: [1.5, -1] })
          p.line(88, 110, 97, 118, { sw: 1 })
          p.line(88, 122, 97, 130, { sw: 1 })
        }
        // a protected walkway along the fence, the full width
        p.rect(0, 152, 240, 20, C.yellow, { sw: 1.3 })
        for (let x = 12; x < 240; x += 34) {
          p.line(x, 172, x, 158, { sw: 1.4 })
          p.dot(x, 157, 2.6, C.peach)
        }
        p.line(0, 172, 240, 172, { sw: 1.6 })
      }
    },
  },
  {
    id: 'shop-station',
    ...SMALL,
    title: 'A small shop front; on the responsive board the door is open, with a sticker that marks it as a known stop',
    draw(p, state) {
      p.rect(-4, 104, 168, 20, C.concrete, { stroke: false })
      p.line(0, 104, 160, 104, { sw: 1.3 })
      p.rect(12, 14, 136, 90, C.wall)
      // awning
      p.poly([[6, 14], [154, 14], [146, 32], [14, 32]], C.peach, { sw: 1.4 })
      for (const x of [40, 70, 100, 128]) p.line(x, 14, x - 2, 32, { sw: 1 })
      // shop window
      // night: the window of the resident stop is lit, someone is awake
      p.rect(22, 44, 54, 44, state === 'night' ? C.lit : C.glass, { sw: 1.4 })
      p.rect(28, 74, 12, 14, C.yellow, { sw: 1 })
      p.circle(56, 80, 14, C.green, { sw: 1 })
      // door
      if (state === 'today') {
        p.rect(92, 40, 44, 64, C.metal, { sw: 1.5 })
        for (let y = 48; y < 104; y += 8) p.line(94, y, 134, y, { sw: 0.8 })
      } else {
        p.rect(92, 40, 44, 64, C.glass, { sw: 1.5 })
        p.rect(92, 40, 10, 64, C.blue, { sw: 1.2 })
        p.dot(130, 74, 2)
        // the sticker on the door
        p.circle(114, 60, 22, C.yellow, { sw: 1.5, plate: [2.5, -2] })
        p.dot(110, 57, 1.6)
        p.dot(118, 57, 1.6)
        p.path('M 108 63 Q 114 68 120 63', null, { sw: 1.3 })
      }
    },
  },
  {
    id: 'stone-fence',
    ...BIG,
    title: 'A low stone garden fence; on the responsive board some stones are lifted like piano keys',
    draw(p, state) {
      // the garden behind
      p.ellipse(52, 70, 88, 70, C.green, { sw: 1.5 })
      p.ellipse(176, 64, 100, 80, C.green, { sw: 1.5 })
      p.line(118, 108, 118, 60, { sw: 2 })
      p.ellipse(118, 50, 56, 44, C.green, { sw: 1.5 })
      // ground
      p.rect(-4, 146, 248, 38, C.concrete, { stroke: false })
      p.line(0, 146, 240, 146, { sw: 1.4 })
      // the fence: two rows of stones
      // sound only on a weekday morning: at night the one sound point is at the site, and on Shabbat nothing is operated by passers
      const lifted = state === 'responsive' ? new Set([2, 3, 5]) : new Set<number>()
      const stones = [0, 1, 2, 3, 4, 5, 6, 7]
      for (const i of stones) {
        const x = 8 + i * 28
        p.rect(x, 126, 26, 20, i % 2 ? C.stone2 : C.stone, { sw: 1.4 })
      }
      for (const i of stones) {
        const x = 8 + i * 28 + (i === 7 ? 0 : 14) - 14
        const up = lifted.has(i) ? -10 : 0
        p.rect(x + 14, 106 + up, 26, 20, i % 2 ? C.stone : C.stone2, { sw: 1.4 })
        if (up) p.rect(x + 14, 116, 26, 10, day.ink, { stroke: false, plate: [0, 0], grain: false })
      }
      // coping
      if (state === 'responsive') {
        p.note(78, 84, 0.9)
        p.note(110, 76, 0.8)
        p.note(166, 82, 0.9)
      }
    },
  },
  {
    id: 'marble-mail',
    ...SMALL,
    title: 'Part of the stone fence; on the responsive board a slot, a little chute and a box for a marble with a drawing',
    draw(p, state) {
      p.rect(-4, 98, 168, 26, C.concrete, { stroke: false })
      p.line(0, 98, 160, 98, { sw: 1.3 })
      for (let i = 0; i < 6; i++) p.rect(4 + i * 26, 76, 25, 22, i % 2 ? C.stone2 : C.stone, { sw: 1.3 })
      for (let i = 0; i < 6; i++) p.rect(-9 + i * 26, 54, 25, 22, i % 2 ? C.stone : C.stone2, { sw: 1.3 })
      p.ellipse(40, 30, 70, 46, C.green, { sw: 1.4 })
      p.ellipse(124, 28, 70, 50, C.green, { sw: 1.4 })
      if (state !== 'today') {
        // the slot
        p.rect(30, 60, 22, 8, day.ink, { stroke: false, plate: [0, 0], grain: false })
        p.rect(28, 58, 26, 12, null, { sw: 1.4 })
        // the chute down to the box
        p.path('M 54 66 Q 80 74 104 86', null, { sw: 1.6 })
        p.path('M 54 72 Q 80 80 102 92', null, { sw: 1.6 })
        // the resident's box
        p.rect(100, 82, 40, 26, C.peach, { sw: 1.5 })
        p.line(108, 90, 132, 90, { sw: 1.2 })
        // feedback: none at night; on Shabbat the mail is open
        if (state !== 'night') {
          p.circle(76, 74, 11, C.blue, { sw: 1.4 })
          p.dot(74, 72, 1.6, C.chalk)
          p.circle(22, 52, 11, C.yellow, { sw: 1.4 })
        }
      }
    },
  },
  {
    id: 'hopscotch-crossing',
    ...BIG,
    title: 'A crossing on a main road with a traffic light; on the responsive board hopscotch squares run up to the curb',
    draw(p, state) {
      // road with a zebra crossing
      p.rect(132, -4, 112, 188, C.road, { stroke: false })
      p.line(132, 0, 132, 180, { sw: 1.6 })
      for (let y = 16; y < 180; y += 26) p.rect(146, y, 84, 14, C.chalk, { sw: 1.2 })
      // sidewalk
      p.rect(-4, -4, 136, 188, C.concrete, { stroke: false })
      // traffic light at the curb
      p.line(112, 98, 112, 40, { sw: 2.4 })
      p.ellipse(112, 99, 14, 5, C.metal, { sw: 1.2 })
      p.rect(100, 10, 24, 52, day.ink, { plate: [0, 0], grain: false })
      p.circle(112, 22, 13, state === 'today' ? C.red : C.metal, { sw: 1 })
      p.circle(112, 46, 13, state === 'today' ? C.metal : C.green, { sw: 1 })
      if (state === 'night') {
        // night: the hopscotch is off; the pressure pad keeps working for anyone who walks slowly
        for (const [x, y] of [[8, 120], [34, 108], [34, 132], [60, 120], [86, 108], [86, 132]]) p.rect(x, y, 24, 24, null, { sw: 1, dash: '3 4' })
        p.rect(110, 114, 20, 36, C.lit, { sw: 1.4 })
      }
      if (state === 'shabbat') {
        // Shabbat: chalk hopscotch from the toy box; no pressure pad, nothing operated by passers
        for (const [x, y] of [[8, 120], [34, 108], [34, 132], [60, 120], [86, 108], [86, 132]]) p.rect(x, y, 24, 24, null, { sw: 2, color: C.chalk, rough: 1.4 })
      }
      if (state === 'responsive') {
        // hopscotch: single, double, single, double, then the last square (a pressure pad) at the curb
        const sq = 24
        const cells: [number, number, string][] = [
          [8, 120, C.chalk],
          [34, 108, C.chalk],
          [34, 132, C.chalk],
          [60, 120, C.chalk],
          [86, 108, C.chalk],
          [86, 132, C.chalk],
        ]
        for (const [x, y, f] of cells) p.rect(x, y, sq, sq, f, { sw: 1.3 })
        p.rect(110, 114, 20, 36, C.accent, { sw: 1.6 })
      }
    },
  },
  {
    id: 'school-gate',
    altC: true,
    ...BIG,
    title: 'The school gate; today cars stop right at it, on the responsive board planters close the street and a board holds red and yellow stickers',
    draw(p, state) {
      // school wall and gate
      p.rect(0, 20, 240, 96, C.wall)
      p.rect(0, 20, 240, 10, C.wallShade)
      p.rect(78, 44, 84, 72, C.green, { sw: 1.6 })
      for (let x = 88; x < 162; x += 12) p.line(x, 46, x, 114, { sw: 1.3 })
      p.path('M 78 44 Q 120 26 162 44', null, { sw: 1.8 })
      // street
      p.rect(-4, 116, 248, 68, C.road, { stroke: false })
      p.line(0, 116, 240, 116, { sw: 1.5 })
      if (state === 'today') {
        // cars stopping right at the gate
        for (const [x, f] of [[18, C.blue], [126, C.peach]] as [number, string][]) {
          p.path(`M ${x} 168 L ${x} 148 Q ${x + 8} 128 ${x + 30} 128 L ${x + 62} 128 Q ${x + 84} 130 ${x + 92} 148 L ${x + 92} 168 Z`, f, { sw: 1.6 })
          p.rect(x + 22, 134, 26, 14, C.glass, { sw: 1.2 })
          p.rect(x + 54, 134, 24, 14, C.glass, { sw: 1.2 })
          p.circle(x + 20, 170, 16, day.ink, { plate: [0, 0], grain: false })
          p.circle(x + 72, 170, 16, day.ink, { plate: [0, 0], grain: false })
        }
      } else if (state === 'responsive' || state === 'c') {
        // planters close the street
        for (const x of [14, 70, 126, 182]) {
          p.rect(x, 146, 44, 26, C.peach, { sw: 1.5 })
          p.ellipse(x + 22, 140, 46, 24, C.green, { sw: 1.4 })
        }
        // the board with red and yellow stickers, on the wall beside the gate (direction B, so not in alternative C)
        if (state === 'c') return
        p.rect(176, 40, 54, 66, C.chalk, { sw: 1.5 })
        p.path('M 182 52 Q 196 62 192 74 T 210 96', null, { sw: 1, dash: '3 3' })
        p.circle(190, 60, 9, C.red, { sw: 1.1 })
        p.circle(212, 54, 9, C.yellow, { sw: 1.1 })
        p.circle(204, 82, 9, C.yellow, { sw: 1.1 })
        p.circle(220, 92, 9, C.red, { sw: 1.1 })
        p.circle(186, 94, 9, C.yellow, { sw: 1.1 })
      }
    },
  },
]

const token = (() => {
  const p = new Pic(64, 64, 4242)
  // backpack behind
  p.rect(30, 24, 15, 20, C.yellow, { sw: 1.4 })
  // legs
  p.line(25, 46, 24, 59, { sw: 3 })
  p.line(33, 46, 34, 59, { sw: 3 })
  p.ellipse(22, 60, 8, 4, ink, { plate: [0, 0], grain: false, stroke: false })
  p.ellipse(36, 60, 8, 4, ink, { plate: [0, 0], grain: false, stroke: false })
  // body
  p.path('M 18 46 Q 17 30 22 26 L 36 26 Q 41 30 40 46 Z', C.accent, { sw: 1.5 })
  // strap
  p.line(36, 27, 38, 42, { sw: 1.5 })
  // head
  p.circle(29, 15, 17, C.skin, { sw: 1.5 })
  // hair
  p.path('M 20 14 Q 21 5 29 6 Q 38 6 38 14 Q 33 10 27 11 Q 23 11 20 14 Z', ink, { stroke: false, plate: [0, 0], grain: false })
  p.dot(26, 16, 1.2)
  p.dot(32, 16, 1.2)
  return p.svg('Child token: a child with a backpack')
})()

// ---------------------------------------------------------------------------------------------
mkdirSync(OUT, { recursive: true })
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % 100000
for (const v of vignettes) {
  for (const state of ['today', 'responsive', 'night', 'shabbat', ...(v.altC ? (['c'] as const) : [])] as const) {
    C = state === 'night' ? NIGHT : DAY
    ink = state === 'night' ? night.ink : day.ink
    // same seed for every state, so the shared parts are drawn identically
    const p = new Pic(v.w, v.h, hash(v.id))
    v.draw(p, state)
    const label = { today: 'today', responsive: 'the city responds, weekday morning', night: 'night', shabbat: 'Shabbat and holidays', c: 'alternative C: a school street only' }[state]
    writeFileSync(`${OUT}/${v.id}.${state}.svg`, p.svg(`${v.title} (${label})`))
  }
}
C = DAY
writeFileSync(`${OUT}/child-token.svg`, token)
console.log(`drew ${vignettes.length} vignettes (${vignettes.map((v) => v.id).join(', ')}) and the child token`)
