// What the neighbours' books are about: every subject has its own names, its own cover and its own pages.
// All of it is drawn here; no real book, writer or publisher is copied. The verses are by H. N. Bialik.

export type Pen = CanvasRenderingContext2D
type Pt = [number, number]
type Subject = { names: string[]; serif?: boolean; cover: (d: Draw) => void; page: (d: Draw, i: number) => void }
const INK = '#2B2623'
const TAU = Math.PI * 2
const luck = (i: number) => ((v) => v - Math.floor(v))(Math.sin(i * 57.3 + 9.1) * 43758.5453)
export const type = (size: number, serif = false, weight = 800) => `${weight} ${size}px ${serif ? '"Frank Ruehl CLM", "Times New Roman", "David", serif' : 'Heebo, "Arial Hebrew", sans-serif'}`

/** a hand that draws in a square of 100 by 100, wherever on the paper that square lies */
class Draw {
  g: Pen
  w: number
  h: number
  ink = INK
  constructor(g: Pen, w: number, h: number) {
    this.g = g
    this.w = w
    this.h = h
  }
  fill(c: string) {
    this.g.fillStyle = c
    this.g.fillRect(0, 0, this.w, this.h)
  }
  /** the square of 100: its middle and how wide it is, in parts of the page */
  at(x: number, y: number, size: number, go: () => void, turn = 0) {
    const { g, w, h } = this
    g.save()
    g.translate(x * w, y * h)
    g.rotate(turn)
    g.scale((size * w) / 100, (size * w) / 100)
    g.translate(-50, -50)
    g.lineJoin = g.lineCap = 'round'
    go()
    g.restore()
  }
  private done(c: string | null, line: number) {
    if (c) (this.g.fillStyle = c), this.g.fill()
    if (line) (this.g.strokeStyle = this.ink), (this.g.lineWidth = line), this.g.stroke()
  }
  oval(x: number, y: number, a: number, b: number, c: string | null, line = 0, turn = 0) {
    this.g.beginPath()
    this.g.ellipse(x, y, a, b, turn, 0, TAU)
    this.done(c, line)
  }
  box(x: number, y: number, w: number, h: number, c: string | null, line = 0, r = 0) {
    this.g.beginPath()
    this.g.roundRect(x, y, w, h, r)
    this.done(c, line)
  }
  poly(p: Pt[], c: string | null, line = 0, shut = true) {
    this.g.beginPath()
    p.forEach((q, i) => (i ? this.g.lineTo(...q) : this.g.moveTo(...q)))
    if (shut) this.g.closePath()
    this.done(c, line)
  }
  /** a shape written as a path, the way a drawing program writes it */
  path(d: string, c: string | null, line = 0) {
    const p = new Path2D(d)
    if (c) (this.g.fillStyle = c), this.g.fill(p)
    if (line) (this.g.strokeStyle = this.ink), (this.g.lineWidth = line), this.g.stroke(p)
  }
  /** words, in parts of the page; they never run past `wide` */
  say(s: string, x: number, y: number, size: number, c = this.ink, o: { serif?: boolean; weight?: number; wide?: number; align?: CanvasTextAlign } = {}) {
    const { g, w, h } = this
    let px = size * w
    g.font = type(px, o.serif, o.weight)
    const wide = (o.wide ?? 0.84) * w
    const long = g.measureText(s).width
    if (long > wide) g.font = type((px *= wide / long), o.serif, o.weight)
    g.direction = 'rtl'
    g.textAlign = o.align ?? 'center'
    g.textBaseline = 'middle'
    g.fillStyle = c
    g.fillText(s, x * w, y * h)
  }
}

// ---- things that can be drawn
const tree = (d: Draw, leaf: string, trunk = '#7A5A41') => (d.path('M46 98 Q49 74 47 56 L54 56 Q53 76 57 98Z', trunk), d.oval(50, 36, 34, 27, leaf), d.oval(30, 46, 17, 14, leaf), d.oval(70, 46, 18, 14, leaf))
const cat = (d: Draw, coat: string, marks: string | null, eyes = '#E3C04E') => {
  d.path('M70 86 Q97 82 88 58 Q84 50 80 58 Q86 74 66 76Z', coat)
  d.path('M30 92 Q26 58 42 48 L60 48 Q76 60 72 92Z', coat)
  d.path('M27 12 L38 22 Q50 17 62 22 L73 12 L74 36 Q72 53 50 54 Q28 53 26 36Z', coat)
  if (marks) d.path('M46 19 L47 30 L50 20 L53 30 L54 19Z M29 38 L38 40 L29 43Z M71 38 L62 40 L71 43Z M30 70 L42 72 L29 77Z M72 70 L60 72 L73 77Z', marks)
  for (const x of [40, 60]) d.oval(x, 35, 5, 5.6, eyes), d.oval(x, 35, 1.8, 4.6, INK)
  d.poly([[47, 42], [53, 42], [50, 45.5]], '#C2626B')
  for (const y of [43, 47]) d.poly([[36, y], [18, y - 2]], null, 0.7, false), d.poly([[64, y], [82, y - 2]], null, 0.7, false)
}
type Bird = { body: string; wing: string; belly: string; beak: string; long?: number; crest?: string; tail?: number; bars?: string }
const bird = (d: Draw, b: Bird) => {
  d.path(`M64 60 L${88 + (b.tail ?? 0)} ${72 + (b.tail ?? 0) * 0.5} L${86 + (b.tail ?? 0)} ${80 + (b.tail ?? 0) * 0.5} L58 70Z`, b.wing)
  if (b.crest) for (let i = 0; i < 6; i++) d.poly([[33, 28], [34 + i * 5, 4 + i * 2.6], [38 + i * 5, 7 + i * 2.8]], b.crest), d.oval(36 + i * 5, 5.4 + i * 2.7, 2, 2, INK)
  d.path('M20 34 Q22 20 36 22 Q48 25 50 38 Q74 44 76 66 Q62 80 42 74 Q26 66 27 46 Q20 42 20 34Z', b.body)
  d.path('M27 46 Q25 66 42 74 Q54 77 60 73 Q42 66 38 48Z', b.belly)
  d.path('M44 44 Q66 44 78 68 Q58 70 47 58Z', b.wing)
  if (b.bars) for (let i = 0; i < 3; i++) d.path(`M${52 + i * 8} ${47 + i * 5} L${56 + i * 8} ${49 + i * 5} L${52 + i * 8} ${63 + i * 2} L${49 + i * 7} ${60 + i * 2}Z`, b.bars)
  const l = b.long ?? 0
  d.path(`M21 31 Q${12 - l} ${32} ${8 - l} ${36 + l * 0.8} Q${14 - l * 0.6} ${37 + l * 0.2} 22 37Z`, b.beak)
  d.oval(30, 32, 2.6, 2.6, '#FFFFFF'), d.oval(29.6, 32, 1.6, 1.6, INK)
  for (const x of [46, 53]) d.poly([[x, 74], [x - 1, 88], [x - 6, 90]], null, 1.4, false)
}
const BIRDS: [string, Bird, string][] = [
  ['דוכיפת', { body: '#D9935A', wing: '#2F2A28', belly: '#E8B488', beak: '#4A403A', long: 7, crest: '#D9935A', bars: '#F4EDE0' }, '#DDEBDD'],
  ['דררה', { body: '#6FAE4E', wing: '#4F8E3E', belly: '#8CC46A', beak: '#C0393B', tail: 10 }, '#F6E3B4'],
  ['בולבול', { body: '#8B7B6C', wing: '#6B5D50', belly: '#E9C94F', beak: '#2B2623' }, '#D5E3EC'],
  ['צופית', { body: '#2C4E86', wing: '#1F3560', belly: '#4C7A9E', beak: '#2B2623', long: 6 }, '#F4D3D3'],
  ['דרור', { body: '#A97C54', wing: '#6E4C33', belly: '#E4D8C4', beak: '#4A403A', bars: '#D9BE98' }, '#F9ECC0'],
  ['עורב', { body: '#8E9497', wing: '#23272A', belly: '#A7ACAE', beak: '#23272A', long: 2 }, '#E7E1D7'],
  ['נחליאלי', { body: '#9AA3A8', wing: '#3C4246', belly: '#FBF8F0', beak: '#2B2623', tail: 9 }, '#D3E4DA'],
]
const COATS: [string, string, string | null, string][] = [['ג׳ינג׳י', '#D98A45', '#B4652B', '#DDEBDD'], ['שחור', '#2F2D30', null, '#F6D978'], ['אפור', '#9AA0A3', '#6C7276', '#F4D3D3'], ['לבן', '#F7F2E8', null, '#8FB7C9'], ['חום', '#8A6246', '#5E3F2B', '#F9ECC0'], ['קרם', '#E8CFA4', '#C49B62', '#A9CDB3'], ['פסים', '#B9A78E', '#4B4038', '#EBC2B4']]
const SEA: [string, (d: Draw) => void][] = [
  ['דג', (d) => (d.path('M10 50 Q34 22 66 46 L90 28 Q84 50 90 72 L66 54 Q34 78 10 50Z', '#E9A23B'), d.path('M38 36 Q46 50 38 64 L46 63 Q54 50 46 37Z', '#FBF6E8'), d.oval(24, 47, 3, 3, INK))],
  ['מדוזה', (d) => { d.path('M18 48 Q20 12 50 12 Q80 12 82 48 Q74 54 66 48 Q58 54 50 48 Q42 54 34 48 Q26 54 18 48Z', '#E8A9B8'); d.ink = '#E8A9B8'; for (let i = 0; i < 5; i++) d.path(`M${28 + i * 11} 52 q-7 10 0 20 q6 9 0 18`, null, 2.6) }],
  ['תמנון', (d) => { d.ink = '#C2626B'; for (let i = 0; i < 6; i++) d.path(`M${36 + i * 5.6} 52 Q${10 + i * 16} 64 ${12 + i * 15.5} ${84 - Math.abs(i - 2.5) * 4} q3 6 8 0`, null, 6); d.oval(50, 36, 22, 25, '#C2626B'); for (const x of [42, 58]) d.oval(x, 40, 5, 6, '#FFFFFF'), d.oval(x, 41, 2.4, 3, INK) }],
  ['לווייתן', (d) => (d.path('M6 52 Q10 28 44 30 Q76 34 82 54 L94 36 Q100 46 90 62 Q74 78 40 76 Q10 74 6 52Z', '#5C86A8'), d.path('M8 58 Q34 66 62 74 Q30 82 10 64Z', '#DCE8EC'), d.oval(24, 50, 2.4, 2.4, INK), (d.ink = '#CFE3EA'), d.path('M34 26 Q32 12 22 12 M36 26 Q38 12 48 12', null, 2.6))],
  ['כוכב ים', (d) => { const p: Pt[] = Array.from({ length: 10 }, (_, i) => [50 + Math.sin((i * TAU) / 10) * (i % 2 ? 17 : 42), 52 - Math.cos((i * TAU) / 10) * (i % 2 ? 17 : 42)]); d.ink = '#E0704A'; d.poly(p, '#E0704A', 9); for (let i = 0; i < 5; i++) for (const r of [10, 20, 30]) d.oval(50 + Math.sin((i * TAU) / 5) * r, 52 - Math.cos((i * TAU) / 5) * r, 2, 2, '#F6C9A8') }],
  ['סרטן', (d) => { d.ink = '#B8433F'; for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) d.path(`M${50 + s * 20} ${58 + i * 5} L${50 + s * 38} ${54 + i * 9} L${50 + s * 42} ${66 + i * 9}`, null, 4); d.path(`M${50 + s * 18} 48 L${50 + s * 32} 34`, null, 6); d.oval(50 + s * 35, 26, 11, 9, '#B8433F'); d.poly([[50 + s * 35, 26], [50 + s * 30, 12], [50 + s * 42, 14]], '#2E6484') } d.oval(50, 58, 26, 17, '#C9504A'); for (const x of [43, 57]) d.oval(x, 42, 4, 4, '#FFFFFF'), d.oval(x, 42, 2, 2, INK) }],
  ['סירה', (d) => (d.box(48, 14, 3, 52, '#6E4C33'), d.path('M53 16 L84 58 L53 58Z', '#FBF6E8'), d.path('M46 22 L46 58 L20 58Z', '#E3C04E'), d.path('M12 64 L90 64 Q82 84 70 84 L30 84 Q18 82 12 64Z', '#B8433F'))],
]
/** where the stars of each really stand to one another, brightest ones only */
const SKY: [string, Pt[], number[][]][] = [
  ['העגלה הגדולה', [[8, 26], [26, 30], [38, 38], [52, 46], [56, 64], [82, 66], [88, 46]], [[0, 1, 2, 3, 4, 5, 6, 3]]],
  ['קסיופאה', [[10, 38], [30, 62], [48, 42], [70, 62], [88, 30]], [[0, 1, 2, 3, 4]]],
  ['אוריון', [[30, 14], [68, 20], [42, 48], [50, 50], [58, 52], [34, 86], [72, 82]], [[0, 1, 4, 6, 5, 2, 0], [2, 3, 4]]],
]
const moon = (d: Draw, phase: number) => (d.oval(50, 50, 34, 34, '#F4E6B8'), d.oval(38, 40, 6, 6, '#DDCB94'), d.oval(60, 60, 9, 9, '#DDCB94'), d.oval(58, 34, 4, 4, '#DDCB94'), phase && (phase === 50 ? d.box(50, 12, 40, 76, '#1E2C4E') : d.oval(50 + phase, 50, 35, 35, '#1E2C4E')))
const ABC: [string, string, (d: Draw) => void][] = [
  ['א', 'אבטיח', (d) => (d.path('M8 34 A42 42 0 0 0 92 34Z', '#4F8E4E'), d.path('M14 34 A36 36 0 0 0 86 34Z', '#F2EBD2'), d.path('M18 34 A32 32 0 0 0 82 34Z', '#D9535A'), [[34, 44], [50, 42], [66, 44], [42, 54], [58, 54]].forEach(([x, y]) => d.oval(x, y, 1.8, 3, INK)))],
  ['ב', 'בלון', (d) => (d.path('M50 66 Q42 80 52 96', null, 1.4), d.path('M50 64 Q22 50 24 30 Q28 6 50 6 Q72 6 76 30 Q78 50 50 64Z', '#C9504A'), d.oval(40, 24, 4, 8, '#EBA6A2', 0, 0.5))],
  ['ג', 'גלידה', (d) => (d.poly([[32, 46], [68, 46], [50, 96]], '#D9A25E'), d.oval(38, 38, 15, 14, '#F2C6CE'), d.oval(62, 38, 15, 14, '#8C5A40'), d.oval(50, 23, 15, 14, '#F6EFD8'))],
  ['ד', 'דג', SEA[0][1]],
  ['ה', 'הר', (d) => (d.poly([[2, 86], [40, 18], [66, 64], [74, 50], [98, 86]], '#7B8E72'), d.poly([[40, 18], [30, 36], [38, 33], [43, 40], [51, 38]], '#FBF8F0'))],
  ['ו', 'ורד', (d) => (d.path('M49 48 Q46 74 50 97 L53 97 Q50 74 52 48Z', '#4F7E4A'), d.oval(63, 70, 12, 5, '#5E9456', 0, -0.5), d.oval(50, 32, 24, 22, '#C2425A'), d.oval(48, 29, 15, 14, '#D9637A'), d.oval(51, 28, 7, 7, '#A8324A'))],
  ['ז', 'זית', (d) => (d.path('M10 80 Q50 60 88 18', null, 2), [[28, 62], [46, 54], [62, 38], [76, 24]].forEach(([x, y], i) => d.oval(x, y + (i % 2 ? 11 : -7), 14, 4.6, '#7F9A6A', 0, i % 2 ? 0.2 : -1.3)), d.oval(44, 72, 9, 12, '#5F6E3A'), d.oval(66, 56, 9, 12, '#4B4A52'))],
  ['ח', 'חלון', (d) => (d.box(18, 12, 64, 74, '#7A5A41', 0, 2), d.box(24, 18, 24, 29, '#A9CFE0'), d.box(52, 18, 24, 29, '#A9CFE0'), d.box(24, 51, 24, 29, '#A9CFE0'), d.box(52, 51, 24, 29, '#A9CFE0'), d.oval(64, 30, 7, 7, '#F2BE4A'), d.box(12, 86, 76, 5, '#5E4432'))],
  ['ט', 'טיפה', (d) => (d.path('M50 8 Q78 46 76 64 A26 26 0 0 1 24 64 Q22 46 50 8Z', '#5C9CC4'), d.path('M34 62 Q35 78 48 81', null, 0), d.oval(39, 66, 4, 9, '#BFE0EE', 0, 0.2))],
  ['י', 'ירח', (d) => d.path('M62 10 A40 40 0 1 0 88 68 A34 34 0 0 1 62 10Z', '#E9C25A')],
  ['כ', 'כדור', (d) => (d.oval(50, 52, 36, 36, '#F6EFD8'), d.path('M50 16 A36 36 0 0 1 86 52 L50 52Z M50 88 A36 36 0 0 1 14 52 L50 52Z', '#3F78A6'))],
  ['ל', 'לימון', (d) => (d.path('M8 52 Q16 48 22 38 Q36 20 58 26 Q80 32 84 48 Q86 54 94 56 Q84 60 80 66 Q66 84 42 78 Q22 72 18 60 Q14 54 8 52Z', '#F2CE3E'), d.oval(70, 20, 15, 6, '#5E9456', 0, -0.4))],
  ['מ', 'מטרייה', (d) => (d.path('M49 14 L51 14 L51 84 Q50 94 41 92 Q35 89 37 83 L41 84 Q41 89 45 88 Q48 87 48 82Z', INK), d.path('M8 52 Q14 14 50 14 Q86 14 92 52 Q84 44 74 52 Q62 44 50 52 Q38 44 26 52 Q16 44 8 52Z', '#8A5AA0'), d.path('M26 52 Q34 20 50 14 Q66 20 74 52 Q62 44 50 52 Q38 44 26 52Z', '#A97CBC'))],
  ['נ', 'נר', (d) => (d.box(38, 44, 24, 46, '#F4EAD2'), d.box(24, 88, 52, 6, '#B98D5E', 0, 3), d.path('M50 44 L50 36', null, 2), d.path('M50 8 Q64 26 58 34 Q50 42 42 34 Q38 26 50 8Z', '#F2A63A'), d.path('M50 20 Q56 30 53 34 Q50 37 47 34 Q45 30 50 20Z', '#FBE7A0'))],
]
const FOOD: [string, (d: Draw) => void][] = [
  ['עגבנייה', (d) => (d.oval(50, 56, 38, 33, '#CF4338'), d.path('M50 26 L42 36 L30 33 L40 28 L34 20 L46 23 L50 12 L55 23 L68 20 L60 28 L70 33 L58 36Z', '#4F7E4A'))],
  ['מלפפון', (d) => (d.path('M10 66 Q30 28 82 22 Q96 26 90 38 Q74 74 24 82 Q8 80 10 66Z', '#4F8A4A'), d.oval(30, 60, 2, 2, '#A7CC8E'), d.oval(48, 46, 2, 2, '#A7CC8E'), d.oval(66, 40, 2, 2, '#A7CC8E'), d.oval(54, 60, 2, 2, '#A7CC8E'))],
  ['לימון', ABC[11][2]],
  ['חציל', (d) => (d.path('M66 24 Q92 40 74 68 Q56 94 30 88 Q8 78 20 58 Q28 46 44 40 Q56 34 58 24Z', '#4A2E58'), d.path('M52 28 Q60 14 74 12 L78 18 Q70 22 74 34 Q62 28 52 28Z', '#5E9456'))],
  ['גזר', (d) => (d.path('M34 30 Q50 20 66 30 Q64 66 50 96 Q36 66 34 30Z', '#E5822F'), d.path('M50 28 Q34 14 36 2 Q46 6 50 16 Q54 4 62 2 Q66 14 50 28Z', '#5E9456'))],
  ['בצל', (d) => (d.path('M50 10 Q52 28 72 38 Q92 52 80 72 Q68 88 50 88 Q32 88 20 72 Q8 52 28 38 Q48 28 50 10Z', '#C98A4E'), d.path('M50 14 Q38 50 50 88 M50 14 Q62 50 50 88 M46 30 Q18 52 36 84 M54 30 Q82 52 64 84', null, 1))],
  ['לחם', (d) => (d.path('M12 46 Q10 24 32 26 L70 26 Q92 24 88 46 L84 50 L84 80 L16 80 L16 50Z', '#B97A42'), d.path('M20 47 Q18 32 34 33 L67 33 Q82 32 80 47 L77 50 L77 74 L23 74 L23 50Z', '#F0DBB0'))],
]
const wheel = (d: Draw, x: number, y: number, r: number) => (d.oval(x, y, r, r, INK), d.oval(x, y, r * 0.45, r * 0.45, '#C9C2B4'))
const cab = (d: Draw, x: number, y: number, c: string) => (d.box(x, y, 20, 26, c, 0, 2), d.box(x + 3, y + 3, 12, 11, '#CFE3EA', 0, 1))
const MACHINES: [string, (d: Draw) => void][] = [
  ['מחפר', (d) => (d.box(28, 74, 54, 13, INK, 0, 6), d.box(44, 50, 36, 22, '#E9B23A', 0, 3), cab(d, 46, 38, '#E9B23A'), (d.ink = '#D09A28'), d.path('M46 60 L26 26 L10 52', null, 6), d.path('M4 50 L18 52 L16 66 Q4 68 4 50Z', '#6B6A66'))],
  ['עגורן', (d) => { d.ink = '#C9504A'; d.path('M44 94 L44 20 M54 94 L54 20 M8 20 L94 20 M49 6 L10 20 M49 6 L84 20 M49 6 L44 20 M49 6 L54 20', null, 2.4); for (let i = 0; i < 6; i++) d.path(`M44 ${22 + i * 12} L54 ${34 + i * 12}`, null, 1.6); d.box(80, 20, 11, 10, '#6B6A66'); d.ink = INK; d.path('M20 20 L20 52', null, 1); d.box(12, 52, 16, 8, '#B98D5E'); d.box(34, 92, 30, 5, '#8E9497') }],
  ['מערבל', (d) => (d.box(8, 66, 82, 8, '#6B6A66'), cab(d, 6, 44, '#3F78A6'), d.path('M34 36 L62 26 L86 44 L80 64 L38 64Z', '#E8E1D2'), d.path('M46 32 L54 29 L62 64 L52 64Z M68 30 L75 36 L74 64 L68 64Z', '#C9504A'), [20, 60, 78].forEach((x) => wheel(d, x, 78, 9)))],
  ['משאית', (d) => (d.box(8, 66, 82, 7, '#6B6A66'), cab(d, 6, 44, '#C9504A'), d.poly([[30, 40], [94, 36], [88, 64], [34, 64]], '#D9A25E'), d.path('M36 40 Q58 22 84 37Z', '#A98B66'), [20, 62, 80].forEach((x) => wheel(d, x, 77, 9)))],
  ['מכבש', (d) => (d.box(38, 50, 46, 18, '#E9B23A', 0, 3), cab(d, 52, 28, '#E9B23A'), d.oval(26, 70, 19, 19, '#8E9497'), d.oval(26, 70, 5, 5, INK), wheel(d, 74, 73, 15))],
  ['מלגזה', (d) => (d.box(40, 50, 44, 26, '#5E9456', 0, 4), (d.ink = INK), d.path('M44 50 L48 24 L70 24 L76 50', null, 3), d.box(30, 14, 5, 68, '#6B6A66'), d.box(4, 80, 30, 3, '#6B6A66'), d.box(6, 56, 22, 23, '#B98D5E'), wheel(d, 46, 80, 8), wheel(d, 76, 80, 8))],
  ['דחפור', (d) => (d.box(26, 70, 58, 18, INK, 0, 9), d.box(32, 48, 48, 20, '#E5822F', 0, 3), cab(d, 56, 28, '#E5822F'), d.path('M6 48 Q18 66 8 88 L18 88 Q26 66 16 48Z', '#8E9497'))],
]
const TREES: [string, (d: Draw) => void, string][] = [
  ['שקמה', (d) => (d.path('M36 98 Q42 82 40 64 L60 64 Q60 82 68 98Z', '#A08A6E'), d.oval(50, 42, 46, 24, '#5F8A4C'), d.oval(30, 30, 20, 14, '#6F9A58'), [[26, 50], [50, 56], [70, 48]].forEach(([x, y]) => d.oval(x, y, 2.6, 2.6, '#D98A6A'))), 'M50 10 Q86 30 74 66 Q62 84 50 86 Q38 84 26 66 Q14 30 50 10Z'],
  ['דקל', (d) => { d.path('M46 98 Q50 60 47 32 L53 32 Q55 60 56 98Z', '#A07C54'); d.ink = '#5E8C4A'; for (let i = 0; i < 9; i++) { const a = -Math.PI * (i / 8); d.path(`M50 32 Q${50 + Math.cos(a) * 26} ${20 + Math.sin(a) * 22} ${50 + Math.cos(a) * 42} ${42 + Math.sin(a) * 26}`, null, 4) } d.oval(45, 38, 4, 6, '#B8662F'); d.oval(56, 38, 4, 6, '#B8662F') }, 'M50 6 L54 88 L46 88Z M50 20 L20 34 L50 28 L80 34Z M50 38 L16 54 L50 46 L84 54Z M50 56 L20 72 L50 64 L80 72Z'],
  ['צאלון', (d) => (d.path('M46 98 Q50 74 48 52 L53 52 Q54 76 57 98Z', '#7A6A58'), d.oval(50, 40, 46, 17, '#5E9456'), d.oval(36, 30, 24, 11, '#D9482F'), d.oval(66, 32, 24, 11, '#E0573A'), d.oval(50, 24, 20, 9, '#C93A28')), 'M49 8 L51 8 L52 92 L48 92Z M50 22 L22 14 L24 24Z M50 22 L78 14 L76 24Z M50 42 L16 32 L18 44Z M50 42 L84 32 L82 44Z M50 62 L20 54 L24 66Z M50 62 L80 54 L76 66Z'],
  ['ברוש', (d) => (d.box(47, 84, 6, 14, '#7A5A41'), d.path('M50 2 Q68 40 62 82 Q50 92 38 82 Q32 40 50 2Z', '#3F6A4A')), 'M50 6 Q60 30 54 50 Q64 66 52 90 L48 90 Q36 66 46 50 Q40 30 50 6Z'],
  ['פיקוס', (d) => (tree(d, '#3F7A48', '#8E8274'), [36, 62, 70].forEach((x) => d.box(x, 56, 1.6, 34, '#8E8274'))), 'M50 6 Q76 34 66 64 Q58 80 50 92 Q42 80 34 64 Q24 34 50 6Z'],
  ['תות', (d) => (tree(d, '#7FA84E'), [[34, 40], [48, 28], [62, 42], [70, 34], [44, 48]].forEach(([x, y]) => d.oval(x, y, 2.4, 3.4, '#6A2E4E'))), 'M50 8 Q90 34 78 62 Q66 74 50 74 L50 94 L48 94 L48 74 Q30 74 22 60 Q12 36 50 8Z'],
  ['הדר', (d) => (tree(d, '#4C8A4A'), [[30, 42], [44, 26], [58, 38], [70, 46], [50, 50], [66, 26]].forEach(([x, y]) => d.oval(x, y, 4, 4, '#EE8B2E'))), 'M50 8 Q80 40 66 68 Q58 80 50 82 L52 94 L47 94 L49 82 Q42 80 34 68 Q20 40 50 8Z'],
]
/** the ochre child, as she is drawn all over the site */
const girl = (d: Draw, x: number, y: number, s: number, up = 0) => {
  const { g } = d
  g.save()
  g.translate(x, y)
  g.scale(s, s)
  d.path('M-3 0 L-2 -14 L2 -14 L4 0 L1.4 0 L0 -9 L-0.8 0Z', '#C98A2E')
  d.path('M-5 -13 Q-5 -26 0 -27 Q5 -26 5 -13Z', '#E0A03C')
  d.ink = '#E0A03C'
  d.path(up ? 'M-4 -24 L-9 -33 M4 -24 L9 -33' : 'M-4 -24 L-7 -15 M4 -24 L8 -17', null, 2.2)
  d.oval(0, -31.5, 4.6, 5, '#E0A03C')
  d.path('M-4.8 -32 Q-4 -38 1 -37.4 Q6 -36 5 -30 L7.6 -24 Q3 -27 3.4 -33Z', '#B8741F')
  g.restore()
  d.ink = INK
}
const house = (d: Draw, i: number, x: number, y: number, w: number, h: number) => {
  const l = (k: number) => luck(i * 13 + k)
  d.box(x, y, w, h, ['#F4EBD8', '#EBC9A8', '#F2D680', '#D9A7A0', '#BFD3C4', '#C7D3DC'][Math.floor(l(1) * 6)], 0.8)
  const floors = Math.max(2, Math.round(h / 17))
  const across = Math.max(2, Math.round(w / 14))
  for (let a = 0; a < floors - 1; a++) for (let b = 0; b < across; b++) {
    const [px, py, tall] = [x + ((b + 0.5) * w) / across, y + 4 + (a * (h - 4)) / floors, (h / floors) * 0.5]
    d.box(px - 3.2, py, 6.4, tall, l(a * 7 + b) > 0.75 ? '#F2BE4A' : '#6F8C9C', 0.5)
    if (l(a * 3 + b + 40) > 0.45) l(9) > 0.5 ? d.path(`M${px - 5.4} ${py + tall * 0.55} L${px + 5.4} ${py + tall * 0.55} L${px + 5.4} ${py + tall * 1.25} L${px - 5.4} ${py + tall * 1.25}Z`, '#FBF8F0', 0.5) : d.box(px - 5.4, py + tall * 0.6, 10.8, tall * 0.65, '#FBF8F0', 0.5, 2)
  }
  d.box(x + w / 2 - 3, y + h - 11, 6, 11, '#7A5A41', 0.5)
}
/** streets of nowhere in particular */
const streets = (d: Draw, i: number) => {
  const { g, w, h } = d
  const l = (k: number) => luck(i * 31 + k)
  d.fill(['#EFE6D2', '#E4EBDD', '#F4E6C6', '#E7E1D7'][i % 4])
  g.save()
  g.translate(w / 2, h / 2)
  g.rotate((l(1) - 0.5) * 0.9)
  const step = w * (0.12 + l(2) * 0.1)
  for (let x = -w; x < w; x += step) for (let y = -h; y < h; y += step * 1.3) {
    const v = luck(x * 3.1 + y * 1.7 + i)
    g.fillStyle = v > 0.86 ? '#A9CDA0' : v > 0.8 ? '#E9A6A0' : '#FBF8F0'
    g.fillRect(x + 4, y + 4, step - 8, step * 1.3 - 8)
  }
  g.strokeStyle = '#F2BE4A'
  g.lineWidth = w * 0.035
  g.beginPath(), g.moveTo(-w, step * 1.3 * Math.round(l(4) * 2)), g.lineTo(w, step * 1.3 * Math.round(l(4) * 2)), g.stroke()
  g.restore()
  if (i % 3 !== 1) (g.fillStyle = '#8FBFD4'), g.beginPath(), g.moveTo(0, 0), g.lineTo(w * 0.24, 0), g.bezierCurveTo(w * 0.1, h * 0.3, w * 0.36, h * 0.6, w * 0.16, h), g.lineTo(0, h), g.fill()
  // and a way through them
  g.strokeStyle = '#C2425A'
  g.lineWidth = w * 0.012
  g.setLineDash([w * 0.03, w * 0.022])
  g.beginPath(), g.moveTo(w * 0.8, h * (0.16 + l(5) * 0.1)), g.lineTo(w * (0.5 + l(6) * 0.2), h * 0.44), g.lineTo(w * (0.6 + l(7) * 0.2), h * 0.62), g.lineTo(w * 0.42, h * 0.86), g.stroke()
  g.setLineDash([])
  g.fillStyle = '#C2425A'
  g.beginPath(), g.arc(w * 0.42, h * 0.86, w * 0.026, 0, TAU), g.fill()
}
const VERSES: [string[], (d: Draw) => void, string][] = [
  [['קן לציפור', 'בין העצים'], (d) => (tree(d, '#7FA581'), [42, 50, 58].forEach((x) => d.oval(x, 39, 4, 5.4, '#FBF8F0', 0.6)), d.path('M30 41 L70 41 Q66 56 50 56 Q34 56 30 41Z', '#7A5A41'), (d.ink = '#A8835C'), d.path('M33 45 L67 44 M36 50 L63 49', null, 1), (d.ink = INK)), '#F9ECC0'],
  [['ובקן לה', 'שלוש ביצים'], (d) => ([34, 50, 66].forEach((x, i) => d.oval(x, 46 - (i % 2) * 5, 10, 14, '#FBF8F0', 0.8)), d.path('M8 46 Q50 66 92 46 Q88 84 50 86 Q12 84 8 46Z', '#8A6246')), '#DDEBDD'],
  [['ובכל ביצה', 'הס, פן תעיר'], (d) => d.path('M50 10 Q80 34 78 62 Q74 90 50 90 Q26 90 22 62 Q20 34 50 10Z', '#FBF8F0', 1.2), '#F4D3D3'],
  [['ישן לו', 'אפרוח זעיר'], (d) => (d.oval(50, 58, 30, 27, '#F2CE4A'), d.oval(50, 32, 18, 17, '#F2CE4A'), d.path('M39 31 q4 4 8 0 M54 31 q4 4 8 0', null, 1.6), d.poly([[46, 37], [55, 37], [50, 43]], '#E5822F'), d.oval(28, 60, 8, 14, '#DDB534', 0, 0.3), d.oval(72, 60, 8, 14, '#DDB534', 0, -0.3)), '#D5E3EC'],
  [['נד, נד, נד, נד', 'רד, עלה, עלה ורד'], (d) => (d.poly([[50, 66], [40, 90], [60, 90]], '#5E8C76'), d.path('M8 84 L6 80 L92 48 L94 52Z', '#C2626B'), girl(d, 18, 78, 1), girl(d, 82, 53, 1, 1)), '#F9ECC0'],
  [['מה למעלה?', 'מה למטה?'], (d) => (d.oval(30, 24, 14, 9, '#FBF8F0'), d.oval(44, 20, 14, 11, '#FBF8F0'), d.oval(76, 20, 9, 9, '#F2BE4A'), d.path('M0 84 Q50 72 100 84 L100 100 L0 100Z', '#7FA581'), girl(d, 50, 82, 1.1, 1)), '#A9CFE0'],
  [['רק אני,', 'אני ואתה'], (d) => (girl(d, 34, 88, 1.7, 1), girl(d, 68, 88, 1.45, 1)), '#EBC2B4'],
]
const WORDS = 'אבא אבוקדו אביב אבן אגם אדמה אהבה אוויר אוזן אור אח אחות אי איש אמא אמת ארנב ארץ אש בגד בוקר בטן ביצה בית בלון בן בננה בקבוק ברווז בת גב גבינה גג גדר גוף גינה גל גמל גן גשם גשר דבורה דבש דג דלת דף דרך הר ורד זהב זית זמן חבר חג חול חולצה חורף חלב חלון חלום חתול טבע טיול טל יד ידיים ילד ילדה ים ירח ישן כביש כדור כובע כוכב כיסא כלב כסף כף לב לבן לחם לילה לימון'.split(' ')

export const SUBJECTS: Subject[] = [
  { names: ['ציפורים', 'כנפיים', 'ציפורי העיר', 'מי מצייץ?', 'קן וביצה'], cover: (d) => d.at(0.52, 0.6, 0.78, () => bird(d, BIRDS[0][1])), page: (d, i) => {
    const [name, b, sky] = BIRDS[(i >> 1) % 7]
    if (i % 2) return d.fill(sky), d.at(0.52, 0.52, 0.8, () => bird(d, b))
    d.fill('#FBF6E8'), d.say(name, 0.5, 0.36, 0.17), d.at(0.5, 0.64, 0.2, () => (d.path('M20 90 Q80 60 78 10 Q28 30 20 90Z', b.wing), d.path('M20 90 Q50 60 74 18', null, 1.4)), i)
  } },
  { names: ['חתולים', 'מיאו', 'חתול רחוב', 'עשרה חתולים', 'השמנת נעלמה'], cover: (d) => d.at(0.5, 0.62, 0.74, () => cat(d, '#D98A45', '#B4652B')), page: (d, i) => {
    const [name, coat, marks, wall] = COATS[(i >> 1) % 7]
    d.fill(i % 2 ? wall : coat)
    if (i % 2) d.at(0.5, 0.58, 0.88, () => cat(d, coat, marks, ['#7FA84E', '#E3C04E', '#5C9CC4'][i % 3]))
    else d.say(name, 0.5, 0.5, 0.24, ['#F7F2E8', '#E8CFA4', '#B9A78E', '#9AA0A3', '#D98A45'].includes(coat) ? INK : '#FBF6E8')
  } },
  { names: ['הים', 'מתחת למים', 'גלים', 'דגים', 'יורדים לים'], cover: (d) => d.at(0.5, 0.62, 0.78, () => SEA[3][1](d)), page: (d, i) => {
    const [name, go] = SEA[(i >> 1) % 7]
    d.fill(i % 2 ? '#2E6484' : '#7DB4C8')
    const was = d.ink
    if (i % 2) d.at(0.5, 0.5, 0.8, () => go(d))
    else { d.ink = '#CFE6EC'; for (let j = 0; j < 9; j++) d.at(0.5, j / 8, 1.1, () => d.path('M0 50 q8 -8 16.6 0 t16.6 0 t16.6 0 t16.6 0 t16.6 0 t16.6 0', null, 1.4)); d.at(0.5, 0.5, 0.62, () => d.oval(50, 50, 50, 26, '#7DB4C8')); d.say(name, 0.5, 0.5, 0.16, '#123A52', { wide: 0.56 }) }
    d.ink = was
  } },
  { names: ['כוכבים', 'שמי הלילה', 'ירח מלא', 'החלל', 'מה יש שם למעלה?'], cover: (d) => (d.g.fillStyle = '#1E2C4E', d.g.fillRect(0, d.h * 0.31, d.w, d.h * 0.69), d.at(0.5, 0.64, 0.62, () => moon(d, 0))), page: (d, i) => {
    d.fill('#1E2C4E')
    for (let j = 0; j < 90; j++) (d.g.fillStyle = `rgba(255,248,224,${luck(i * 100 + j) * 0.7})`), d.g.fillRect(luck(j * 3 + i) * d.w, luck(j * 7 + i * 5) * d.h, 2.4, 2.4)
    const k = i >> 1
    if (k % 7 > 2) return i % 2 ? d.at(0.5, 0.5, 0.86, () => moon(d, [0, 54, 50, 18][(k % 7) - 3])) : d.say(['ירח מלא', 'הירח מתמעט', 'חצי ירח', 'חרמש'][(k % 7) - 3], 0.5, 0.5, 0.15, '#F4E6B8')
    const [name, p, lines] = SKY[k % 7]
    if (i % 2 === 0) return d.say(name, 0.5, 0.5, 0.15, '#F4E6B8')
    d.at(0.5, 0.5, 0.86, () => { d.ink = '#8FA6D0'; for (const l of lines) d.poly(l.map((n) => p[n]), null, 0.9, false); p.forEach(([x, y]) => d.oval(x, y, 2.6, 2.6, '#FFF6D8')) })
    d.ink = INK
  } },
  { names: ['אלף־בית', 'אותיות', 'א זה אבטיח', 'לומדים לקרוא'], cover: (d) => (d.say('א', 0.28, 0.52, 0.42, '#C9504A'), d.say('ב', 0.7, 0.62, 0.42, '#3F78A6'), d.say('ג', 0.34, 0.82, 0.36, '#5E9456')), page: (d, i) => {
    const [letter, word, go] = ABC[i % 14]
    d.fill(['#FBF6E8', '#F9ECC0', '#DDEBDD', '#F4D3D3', '#D5E3EC'][i % 5])
    d.say(letter, 0.74, 0.2, 0.36, ['#C9504A', '#3F78A6', '#5E9456', '#E5822F'][i % 4]), d.at(0.46, 0.56, 0.6, () => go(d)), d.say(word, 0.5, 0.88, 0.13, INK, { weight: 700 })
  } },
  { names: ['שירים לילדים', 'קן לציפור', 'שירים', 'נדנדה'], serif: true, cover: (d) => (d.at(0.5, 0.6, 0.62, () => VERSES[0][1](d)), d.say('ח״נ ביאליק', 0.5, 0.92, 0.08, INK, { serif: true, weight: 700 })), page: (d, i) => {
    const [lines, go, wall] = VERSES[(i >> 1) % 7]
    if (i % 2) return d.fill(wall), d.at(0.5, 0.52, 0.84, () => go(d))
    d.fill('#FBF6E8'), lines.forEach((s, j) => d.say(s, 0.5, 0.42 + j * 0.13, 0.115, INK, { serif: true, weight: 700 })), d.say(String(i + 4), 0.5, 0.93, 0.045, '#8E8274', { serif: true, weight: 400 })
  } },
  { names: ['מבשלים', 'סלט', 'המטבח שלנו', 'ארוחת ערב'], cover: (d) => (d.at(0.34, 0.56, 0.46, () => FOOD[0][1](d)), d.at(0.68, 0.68, 0.5, () => FOOD[3][1](d))), page: (d, i) => {
    const [name, go] = FOOD[(i >> 1) % 7]
    d.fill('#FBF8F0')
    const s = d.w / 8
    if (i % 2) { d.g.fillStyle = ['#E9B4AE', '#BCD4BE', '#F2DE9E', '#BFD0DE'][(i >> 1) % 4]; for (let x = 0; x < 8; x++) for (let y = 0; y * s < d.h; y++) if ((x + y) % 2) d.g.fillRect(x * s, y * s, s, s); d.at(0.5, 0.5, 0.78, () => d.oval(50, 50, 50, 50, '#FBF8F0', 1)); return d.at(0.5, 0.5, 0.5, () => go(d)) }
    d.say(name, 0.5, 0.16, 0.14); for (let j = 0; j < 12; j++) d.at(0.2 + (j % 4) * 0.2, 0.4 + Math.floor(j / 4) * 0.2, 0.15, () => go(d), luck(i * 9 + j) * TAU)
  } },
  { names: ['אטלס', 'מפות', 'הדרך הביתה', 'רחובות'], cover: (d) => (d.g.save(), d.g.beginPath(), d.g.rect(d.w * 0.1, d.h * 0.34, d.w * 0.8, d.h * 0.56), d.g.clip(), streets(d, 0), d.g.restore()), page: (d, i) => streets(d, i) },
  { names: ['קומיקס', 'בום!', 'הילדה והחתול', 'גיבורת השכונה'], cover: (d) => (d.at(0.5, 0.62, 0.8, () => (d.poly(Array.from({ length: 24 }, (_, i): Pt => [50 + Math.sin((i * TAU) / 24) * (i % 2 ? 34 : 50), 50 - Math.cos((i * TAU) / 24) * (i % 2 ? 34 : 50)]), '#F2CE3E', 1.4), girl(d, 50, 80, 1.6, 1)))), page: (d, i) => {
    d.fill('#FFFFFF')
    const plan = [[[0, 0, 1, 0.36], [0, 0.36, 0.5, 0.32], [0.5, 0.36, 0.5, 0.32], [0, 0.68, 1, 0.32]], [[0, 0, 0.44, 0.5], [0.44, 0, 0.56, 0.5], [0, 0.5, 1, 0.5]], [[0, 0, 0.5, 0.3], [0.5, 0, 0.5, 0.3], [0, 0.3, 1, 0.4], [0, 0.7, 0.4, 0.3], [0.4, 0.7, 0.6, 0.3]]][i % 3]
    plan.forEach(([x, y, w, h], j) => {
      const { g } = d
      const [px, py, pw, ph] = [(0.05 + x * 0.9) * d.w + 5, (0.04 + y * 0.92) * d.h + 5, w * 0.9 * d.w - 10, h * 0.92 * d.h - 10]
      const n = i * 5 + j
      g.save(), g.beginPath(), g.rect(px, py, pw, ph), g.clip()
      g.fillStyle = ['#8FCBE0', '#F6D25A', '#F09A8C', '#A9D3A0', '#C7B0DC'][n % 5], g.fillRect(px, py, pw, ph)
      const s = Math.min(pw, ph) / 100
      g.translate(px + pw / 2, py + ph / 2), g.scale(s, s), g.translate(-50, -50), (g.lineJoin = g.lineCap = 'round')
      d.box(-150, 82, 400, 60, '#00000022')
      if (n % 4 === 0) girl(d, 30, 92, 1.8, 1), g.translate(48, 46), g.scale(0.5, 0.5), cat(d, '#2F2D30', null)
      else if (n % 4 === 1) g.translate(0, 8), cat(d, '#2F2D30', null)
      else if (n % 4 === 2) house(d, n, 52, 12, 44, 78), girl(d, 26, 94, 1.5)
      else d.poly(Array.from({ length: 20 }, (_, a): Pt => [50 + Math.sin((a * TAU) / 20) * (a % 2 ? 28 : 48), 50 - Math.cos((a * TAU) / 20) * (a % 2 ? 28 : 48)]), '#FFFFFF', 2)
      g.restore()
      const cx = (px + pw / 2) / d.w, cy = (py + ph / 2) / d.h
      if (n % 4 === 3) d.say(['בום!', 'הופ!', 'מיאו!', 'טראח!'][(n >> 2) % 4], cx, cy, 0.1, '#C9504A', { wide: (pw / d.w) * 0.6 })
      g.strokeStyle = INK, g.lineWidth = 5, g.strokeRect(px, py, pw, ph)
    })
  } },
  { names: ['מילון', 'מילון עברי', 'אוצר מילים'], serif: true, cover: (d) => d.say('א–ת', 0.5, 0.6, 0.26, d.ink, { serif: true }), page: (d, i) => {
    d.fill('#F6EFDC')
    const { g, w, h } = d
    let n = i * 7
    for (const x of [0.94, 0.47]) for (let y = 0.07; y < 0.94; ) {
      d.say(WORDS[n++ % WORDS.length], x, y, 0.046, INK, { serif: true, align: 'right', wide: 0.4 })
      const rows = 2 + Math.floor(luck(n) * 3)
      g.fillStyle = 'rgba(60,52,44,0.42)'
      for (let r = 1; r <= rows; r++) { const long = 0.4 * (r === rows ? 0.3 + luck(n * 3) * 0.6 : 1); g.fillRect((x - long) * w, (y + r * 0.021) * h, long * w, 2.4) }
      y += rows * 0.021 + 0.042
    }
    g.fillRect(w * 0.499, h * 0.06, 1.5, h * 0.88)
  } },
  { names: ['עצים', 'עלים', 'העץ ברחוב שלי', 'צל'], cover: (d) => d.at(0.5, 0.64, 0.76, () => TREES[0][1](d)), page: (d, i) => {
    const [name, go, leaf] = TREES[(i >> 1) % 7]
    if (i % 2) return d.fill('#E6EDDB'), d.at(0.5, 0.54, 0.88, () => go(d))
    d.fill('#FBF6E8'), d.at(0.5, 0.42, 0.56, () => d.path(leaf, '#5F8A4C')), d.say(name, 0.5, 0.84, 0.14, INK, { serif: true })
  } },
  { names: ['העיר עונה לילד', 'עיר לשחק בה', 'מתקנים'], cover: (d) => d.at(0.5, 0.64, 0.8, () => (house(d, 3, 6, 24, 34, 70), house(d, 8, 60, 38, 34, 56), girl(d, 50, 96, 0.9, 1))), page: (d, i) => d.fill(['#F9ECC0', '#F4D3D3', '#DDEBDD', '#E7E1D7'][i % 4]) },
  { names: ['בתים', 'הבניין שלנו', 'מרפסות', 'קומה שלישית'], cover: (d) => d.at(0.5, 0.64, 0.8, () => (house(d, 5, 2, 30, 46, 66), house(d, 11, 52, 12, 46, 84))), page: (d, i) => {
    d.fill(['#A9CFE0', '#F6D9C0', '#D3E4DA', '#F2DE9E'][i % 4])
    const tall = (100 * d.h) / d.w
    d.at(0.5, 0.5, 1, () => { const k = 50 - tall / 2; const n = 1 + (i % 3); for (let j = 0; j < n; j++) { const h = tall * (0.5 + luck(i * 5 + j) * 0.34); house(d, i * 4 + j, 6 + (j * 88) / n, k + tall * 0.94 - h, 88 / n - 3, h) } d.box(0, k + tall * 0.94, 100, tall * 0.06, '#8E8A82'); girl(d, 14 + luck(i) * 70, k + tall * 0.985, 0.42) })
  } },
  { names: ['מכונות', 'אתר בנייה', 'מי חופר?', 'משאיות', 'גלגלים'], cover: (d) => d.at(0.5, 0.62, 0.82, () => MACHINES[0][1](d)), page: (d, i) => {
    const [name, go] = MACHINES[(i >> 1) % 7]
    if (i % 2) return d.fill(['#CFE3EA', '#F6E3B4', '#F2CDBB'][(i >> 1) % 3]), (d.g.fillStyle = '#C9B28E'), d.g.fillRect(0, d.h * 0.7, d.w, d.h * 0.3), d.at(0.5, 0.52, 0.9, () => go(d)), void (d.ink = INK)
    d.fill('#E9B23A'); const s = d.w / 6; d.g.fillStyle = INK; for (const y of [0, d.h - s * 0.7]) for (let x = -1; x < 7; x++) d.g.beginPath(), d.g.moveTo(x * s, y + s * 0.7), d.g.lineTo(x * s + s * 0.5, y + s * 0.7), d.g.lineTo(x * s + s, y), d.g.lineTo(x * s + s * 0.5, y), d.g.fill()
    d.say(name, 0.5, 0.5, 0.18)
  } },
]
/** the one with the drawings of this very site; its pictures come from their files */
export const OURS = SUBJECTS.findIndex((s) => s.names[0] === 'העיר עונה לילד')

const light = (c: string) => ((n) => ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255)(parseInt(c.slice(1), 16)) > 0.62
export const inkOn = (c: string) => (light(c) ? INK : '#FBF6E8')
/** the front of a book: its colour, its name, and a picture on a field or straight on the cloth */
export const front = (g: Pen, w: number, h: number, subject: number, name: string, colour: string, band: string, plan: number) => {
  const s = SUBJECTS[subject]
  const d = new Draw(g, w, h)
  g.save()
  g.beginPath()
  g.rect(0, 0, w, h)
  g.clip()
  d.fill(colour)
  const wall = plan % 3 === 0 ? band : plan % 3 === 1 ? '#F6EFDC' : null
  // a dictionary has nothing but letters on it
  if (s.names[0] === 'מילון') d.ink = inkOn(colour)
  else if (wall) (g.fillStyle = wall), g.fillRect(plan % 2 ? 0 : w * 0.07, h * 0.31, plan % 2 ? w : w * 0.86, h * (plan % 2 ? 0.69 : 0.63))
  s.cover(d)
  d.say(name, 0.5, 0.165, 0.2, inkOn(colour), { serif: s.serif })
  g.restore()
}
export const leaf = (g: Pen, w: number, h: number, subject: number, i: number) => {
  g.save()
  SUBJECTS[subject].page(new Draw(g, w, h), i)
  g.restore()
}
