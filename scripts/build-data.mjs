// Builds content/data.json from content/project.md (all content) and BRIEF.md (the board squares table).
// Text is extracted, never retyped, so Hebrew and source tags stay character-for-character exact.
// Run: npm run data
import { readFileSync, writeFileSync } from 'node:fs'

const md = readFileSync('content/project.md', 'utf8').replace(/&#91;/g, '[')
const brief = readFileSync('BRIEF.md', 'utf8')

// ---------- helpers ----------
const section = (src, heading) => {
  const i = src.indexOf(`\n## ${heading}`)
  if (i < 0) throw new Error(`section not found: ${heading}`)
  const rest = src.slice(i + 1)
  const j = rest.indexOf('\n## ', 4)
  return j < 0 ? rest : rest.slice(0, j)
}
const cells = (line) =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim())
/** Markdown table that follows `afterText` (or the first table in `src`): rows of cells, header removed. */
const table = (src, afterText = '') => {
  const start = afterText ? src.indexOf(afterText) : 0
  if (start < 0) throw new Error(`table anchor not found: ${afterText}`)
  const lines = src.slice(start).split('\n')
  const first = lines.findIndex((l) => l.trim().startsWith('|'))
  const rows = []
  for (let k = first; k < lines.length && lines[k].trim().startsWith('|'); k++) rows.push(cells(lines[k]))
  return rows.slice(2) // header + separator
}
const tags = (text) => [...(text ?? '').matchAll(/\[([^\]]+)\]/g)].map((m) => m[1].trim())
const uniq = (a) => [...new Set(a)]
/** "[a], [b]; אזהרה: [c]" → [{text:'', source:'a'}, {text:'', source:'b'}, {text:'אזהרה:', source:'c'}] */
const basis = (cell) => {
  const out = []
  let last = 0
  for (const m of cell.matchAll(/\[([^\]]+)\]/g)) {
    const before = cell.slice(last, m.index).replace(/^[\s,;]+|[\s,;]+$/g, '')
    out.push({ text: before, source: m[1].trim() })
    last = m.index + m[0].length
  }
  return out
}
const para = (src, boldLabel) => {
  const line = src.split('\n').find((l) => l.startsWith(`**${boldLabel}**`))
  if (!line) throw new Error(`paragraph not found: ${boldLabel}`)
  return line.slice(`**${boldLabel}**`.length).trim()
}
const numbered = (src, afterText) => {
  const start = src.indexOf(afterText)
  const lines = src.slice(start + afterText.length).split('\n')
  const out = []
  let started = false
  for (const l of lines) {
    const m = /^\d+\.\s+(.*)$/.exec(l)
    if (m) {
      out.push(m[1].trim())
      started = true
    } else if (started && l.trim() === '') {
      if (out.length) break
    }
  }
  return out
}

// ---------- intro ----------
const h1 = md.split('\n')[0].replace(/^#\s+/, '')
const problem = section(md, 'הבעיה והתזה')
const summary = section(md, 'תקציר')
const intro = {
  title: h1.split(' — ')[0].trim(),
  summary: summary.split('\n').filter((l) => l.trim() && !l.startsWith('#'))[0].trim(),
  thesis: para(problem, 'התזה.'),
  researchQuestion: para(problem, 'שאלת המחקר.'),
}

// ---------- sources ----------
const legend = table(summary, '**מקרא הקודים.**').map(([code, text]) => ({ code: code.replace(/^\[|\]$/g, ''), text }))
const srcSection = section(md, 'מקורות')
const policy = srcSection
  .split('\n')
  .filter((l) => /^- \[/.test(l))
  .map((l) => {
    const m = /^- \[([^\]]+)\]\s*(.*)$/.exec(l)
    return { code: m[1], text: m[2].trim() }
  })
const academic = srcSection
  .split('\n')
  .map((l) => /^(\d+)\.\s+(.*)$/.exec(l))
  .filter(Boolean)
  .map((m) => ({ n: Number(m[1]), text: m[2].trim() }))
const unverifiedNote = srcSection.split('\n').filter((l) => l.trim()).pop().trim()

// ---------- stations ----------
const STATION_IDS = ['door', 'tama', 'stone-fence', 'crossing', 'gate'] // ids are ours; names come from the document
const terrain = section(md, 'השטח: אזור אחד, מסלול אחד')
const stations = table(terrain, '| תחנה |').map(([name, today, child, src], i) => {
  const t = tags(src)
  const note = src.replace(/\[[^\]]+\]/g, '').replace(/^[\s,;]+|[\s,;]+$/g, '')
  return {
    id: STATION_IDS[i],
    n: i + 1,
    name: name.replace(/^\d+\.\s*/, ''),
    today,
    childExperience: child,
    sources: t,
    ...(note ? { sourceNote: note } : {}),
    // The document says station positions on Aya's map are not decided yet.
    mapPosition: null,
  }
})
const stationNotes = terrain.split('\n').find((l) => l.startsWith('המיקומים המדויקים')).trim()

// ---------- layers ----------
const LAYER_IDS = ['safety', 'orientation', 'play', 'sound', 'explanation', 'community', 'voice', 'time']
// colour key per layer: the CSS variable --layer-<id>, set from layerColours in src/theme.ts
const mech = section(md, 'המנגנון: שלוש לולאות ושמונה שכבות')
const layers = table(mech, '| שכבה |').map(([name, does, ideas, base], i) => ({
  id: LAYER_IDS[i],
  n: i + 1,
  name: name.replace(/^\d+\.\s*/, ''),
  colour: `layer-${LAYER_IDS[i]}`,
  whatCityDoes: does,
  ideas,
  basis: basis(base),
  // The document has no per-layer "responsible" or "ethics" text (see "responsibility" and "ethics" below).
  responsible: null,
  ethics: null,
}))
const layerByName = new Map(layers.map((l) => [l.name, l.id]))
const loops = table(mech, '| לולאה |').map(([name, pace, child, street, src]) => ({ name, pace, child, street, sources: tags(src) }))

// ---------- scenarios ----------
const steps = (sec) => {
  const lines = sec.split('\n')
  const out = []
  for (const l of lines) {
    const m = /^(\d+)\.\s+\*\*(.+?)\*\*\s*(.*)$/.exec(l)
    if (m) {
      out.push({ n: Number(m[1]), title: m[2], whatHappens: m[3].trim(), why: [], sources: tags(m[3]) })
      continue
    }
    const sub = /^\s+-\s+(.*)$/.exec(l)
    if (sub && out.length) {
      const text = sub[1].trim()
      const lm = /^([^:]{1,10}):\s*(.*)$/.exec(text)
      const item = lm ? { label: lm[1], text: lm[2] } : { label: '', text }
      out.at(-1).why.push(item)
      out.at(-1).sources = uniq([...out.at(-1).sources, ...tags(text)])
    }
  }
  return out
}
const secA = section(md, 'כיוון א׳: הרחוב משחק')
const secB = section(md, 'כיוון ב׳: הרחוב זוכר')
const secC = section(md, 'חלופה ג׳ והשוואה')
// Which station each step happens at, and which board squares tell it. Our mapping, from the step texts.
const STEP_STATION = { A: ['door', 'door', 'tama', 'crossing', 'crossing', 'gate'], B: ['tama', 'stone-fence', 'stone-fence', 'gate', null, null] }
const intro2 = (sec) => sec.split('\n').filter((l) => l.trim() && !l.startsWith('#'))[0].trim()
const scenarioTitle = (sec) => /\*\*התרחיש: (.+?)\*\*/.exec(sec)?.[1] ?? ''
const scenarios = [
  { id: 'A', name: 'כיוון א׳: הרחוב משחק', description: intro2(secA), title: scenarioTitle(secA), steps: steps(secA) },
  { id: 'B', name: 'כיוון ב׳: הרחוב זוכר', description: intro2(secB), title: scenarioTitle(secB), steps: steps(secB) },
  { id: 'C', name: 'חלופה ג׳', description: intro2(secC), title: '', steps: [] },
]
for (const sc of scenarios) sc.steps.forEach((s, i) => (s.stationId = STEP_STATION[sc.id]?.[i] ?? null))
const gradual = para(secA, 'עצמאות בהדרגה.')

// ---------- time modes, responsibility, ethics ----------
const timeSec = section(md, 'מצבי זמן: יום חול, לילה, שבת וחג')
// The time-mode table names its rows a little differently from the eight layers. Our mapping:
// "אור והתמצאות" is the orientation layer, "משוב" is "קול ומשוב". "מקומות של הסבר" and "זמן ושינוי" have no row.
const TIME_LAYER = { 'בטיחות': 'safety', 'אור והתמצאות': 'orientation', 'משחק': 'play', 'צליל': 'sound', 'קהילה': 'community', 'משוב': 'voice' }
// "How we got here": the milestones BRIEF.md lists, in the order it lists them (the document dates only two of them).
// Every title and text is an exact quote from project.md; the build stops if one is not found.
const quote = (str) => {
  if (!md.includes(str)) throw new Error(`history: not in project.md: "${str}"`)
  return str
}
const history = [
  { date: '28.11', dateFrom: quote('מסמך העדכון מה־28 בנובמבר'), title: quote('מסמך העדכון'), text: quote('הכיוון הקודם, "רישיון רחוב", נפל על זה: הוא הטיל על הילד להוכיח שהוא מסוגל [עדכון].'), sources: ['עדכון'] },
  { date: null, dateFrom: null, title: quote('למה גיבסון ולא לינץ׳'), text: quote('לינץ׳ חקר את המפה המנטלית שאנשים מחזיקים על העיר, וילד בן 5–7 עוד לא בונה מפה כזו [2].') + ' … ' + quote('ולכן יורם ביקש להחליף את המסגרת [יורם].'), sources: [] },
  { date: null, dateFrom: null, title: quote('ערים ידידותיות לילדות וילדים'), text: quote('משרד החינוך וקרן ברנרד ון ליר (Urban95)'), sources: ['ע״י'] },
  { date: null, dateFrom: null, title: quote('עקרונות והנחיות לתכנון המרחב הציבורי בעיר תל־אביב־יפו'), text: quote('עיריית תל אביב־יפו (2026)'), sources: ['ת״א'] },
  { date: '2.12', dateFrom: quote('הפגישה של איה עם נציגת Urban95, 2 בדצמבר, והמשוב שלה אחרי'), title: quote('הפגישה של איה עם נציגת Urban95, 2 בדצמבר, והמשוב שלה אחרי').replace(', 2 בדצמבר', '') /* no dates in the history, at Dania's request */, text: quote('נציגת Urban95 אמרה שצלילים בלילה טובים: גם נשים, כמו ילדים, מחפשות אור וצליל שמסמנים שיש מישהו, מרחיקים סכנה ונותנים תחושת ביטחון.'), sources: ['פגישה'] },
  { date: null, dateFrom: null, title: quote('מצבי זמן: יום חול, לילה, שבת וחג'), text: quote('שכבת הזמן מקבלת שלושה מצבים, והכלל שמחזיק את כולם: מחוץ לבוקר של יום חול, הרחוב מוריד גירויים ולא מוסיף [הצעה שלנו].'), sources: [] },
]
const timeModes = {
  rule: timeSec.split('\n').filter((l) => l.trim() && !l.startsWith('#'))[0].trim(),
  antiGimmickRules: numbered(timeSec, '**הכללים נגד גימיק**'),
  table: table(timeSec, '| שכבה | בוקר').map(([layer, weekday, night, shabbat]) => {
    if (!(layer in TIME_LAYER)) throw new Error(`time modes: unknown layer row "${layer}"`)
    return { layer, layerId: TIME_LAYER[layer], weekday, night, shabbat }
  }),
  night: para(timeSec, 'לילה.'),
  shabbat: para(timeSec, 'שבת וחג.'),
}
const respSec = section(md, 'מי אחראי, ואתיקה')
const responsibility = table(respSec, '| מי |').map(([who, what, src]) => ({ who, responsibleFor: what, sources: tags(src) }))
const ethics = numbered(respSec, 'מכאן הכללים:')

// ---------- board squares (from BRIEF.md) ----------
const briefRows = table(brief, '| # | Station |').map(([n, station, dir, today, responsive, lay, src]) => ({
  n: Number(n),
  station,
  dir,
  today,
  responsive,
  lay,
  src,
}))
const stationByName = new Map(stations.map((s) => [s.name, s.id]))
// Squares whose today text is a game penalty: presentation framing, tagged [הצעה שלנו] as BRIEF.md asks.
const PENALTY = new Set([3, 4, 6, 12])
// Small vignettes beside individual squares (station vignettes are on the station squares).
const SQUARE_VIGNETTE = { 3: 'character-corner', 7: 'shop-station', 9: 'marble-mail' }
// Scenario step each square tells, for the "why" on the card. Our mapping.
const SQUARE_STEP = { 2: 'gradual', 1: 'A1', 3: 'A2', 4: 'A3', 5: 'A3', 6: 'A6', 7: 'B1', 8: 'B2', 9: 'B3', 10: 'A4', 11: 'A5', 12: 'A6', 13: 'B4' }
const contentSquares = briefRows.map((r) => {
  const sources = tags(r.src)
  if (PENALTY.has(r.n)) sources.push('הצעה שלנו')
  const layerIds = r.lay === '—' ? [] : r.lay.split(',').map((x) => {
    const id = layerByName.get(x.trim())
    if (!id) throw new Error(`square ${r.n}: unknown layer "${x.trim()}"`)
    return id
  })
  const stationId = stationByName.get(r.station)
  if (!stationId) throw new Error(`square ${r.n}: unknown station "${r.station}"`)
  return {
    id: `sq${r.n}`,
    kind: 'square',
    stationId,
    direction: r.dir,
    today: r.today === '—' ? null : r.today,
    responsive: r.responsive,
    layerIds,
    sources,
    penalty: PENALTY.has(r.n),
    vignette: SQUARE_VIGNETTE[r.n] ?? null,
    step: SQUARE_STEP[r.n] ?? null,
  }
})
const STATION_VIGNETTE = { door: 'door', tama: 'tama-fence', 'stone-fence': 'stone-fence', crossing: 'hopscotch-crossing', gate: 'school-gate' }
// Illustrative clock: about 300 m at 25 m/min (BRIEF.md: 20–30 m/min), so 07:40 at the door to 07:52 at the gate.
const TIMES = { door: '07:40', tama: '07:43', 'stone-fence': '07:46', crossing: '07:49', gate: '07:52' }
const sq = (n) => contentSquares.find((s) => s.id === `sq${n}`)
const st = (id) => ({ id: `station-${id}`, kind: 'station', stationId: id, vignette: STATION_VIGNETTE[id], time: TIMES[id] })
let w = 0
const walk = () => ({ id: `walk${++w}`, kind: 'walk' })
// Order along the path, from the door to the gate: 20 small squares (13 with text, 7 plain walking squares) + 5 stations.
const board = [
  st('door'), sq(1), sq(2), walk(), sq(3),
  st('tama'), sq(4), sq(5), walk(), sq(6), sq(7),
  st('stone-fence'), walk(), sq(8), sq(9), walk(),
  st('crossing'), sq(10), sq(11), walk(), walk(),
  sq(12), walk(), sq(13), st('gate'),
]
let num = 0
for (const cell of board) if (cell.kind !== 'station') cell.number = ++num

const data = {
  generatedFrom: ['content/project.md', 'BRIEF.md'],
  intro,
  stations,
  stationNotes,
  layers,
  loops,
  scenarios,
  gradualIndependence: gradual,
  timeModes,
  history,
  responsibility,
  ethics,
  board: {
    timing: { routeMeters: 300, metersPerMinute: 25, timeIsIllustrative: true },
    cells: board,
  },
  sources: { legend, policy, academic, unverifiedNote },
}
writeFileSync('content/data.json', JSON.stringify(data, null, 2) + '\n')
console.log(
  `data.json: ${stations.length} stations, ${layers.length} layers, ${scenarios.map((s) => `${s.id}:${s.steps.length}`).join(' ')} steps, ${board.length} board cells (${num} squares), ${academic.length} academic sources`,
)
