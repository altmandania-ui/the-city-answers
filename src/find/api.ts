// What the page asks the server (server/README.md): the list of the city's schools, and one school's plan:
// the map around it and the catalog items that have a place there. When the server does not answer, the same
// answers are read from files saved beside the site (public/plans), if they are there.

export type P2 = [number, number]
export type School = {
  id: string
  name: string
  street: string | null
  house: string | number | null
  stage: string | null
  kind: string | null
  /** the slug of the school's own knowledge map, for the six that have one */
  known: string | null
  elementary?: boolean
  at?: P2
}
export type PlaceKind = 'gate' | 'crossing' | 'site' | 'shop' | 'garden' | 'bench' | 'bollards' | 'lamp' | 'fence' | 'quiet' | 'kinder' | 'turn' | 'walk' | 'signal' | 'stop'
export type PlanPlace = {
  id: string
  kind: PlaceKind
  title: string
  body: string | null
  at: P2
  metres: number
  source: 'city' | 'osm' | 'computed'
  /** a crossing on a fast street with no signal; null when the speeds did not load */
  fast: boolean | null
  shade?: boolean
  /** the named street beside the place */
  street?: string | null
  /** what a button for the place says: its own name, else its street */
  label?: string | null
  /** a quiet stretch as it runs along the street */
  line?: P2[] | null
  /** a building site's own outline */
  ring?: P2[] | null
  /** the gate: whether its real position is known */
  known?: boolean | null
}
export type Suggestion = {
  item: number
  name: string
  img: string
  layers: string[]
  need: string[] | string
  why: string
  /** why a place fits the item, by the kind of place */
  fit?: Partial<Record<PlaceKind, string>> | null
  places: string[]
  more: number
  code?: string | null
  today?: string | null
  sentence?: string | null
}
export type Unplaced = Omit<Suggestion, 'places' | 'more'>
export type Plan = {
  school: School & { at: P2 }
  frame: { width: number; height: number; unitsPerMetre: number; squash: number; radius: number; rings: number[] }
  base: {
    blocks: P2[][]
    buildings: { ring: P2[]; floors: number | null; school: boolean }[]
    green: { ring: P2[]; name: string | null }[]
    /** `wide`: in map units, where the plan has no blocks to show the streets between them (src/city) */
    streets: { name: string | null; kmh: number | null; line: P2[]; wide?: number; /** a main road; and whether one may walk along it (src/city) */ main?: boolean; walk?: boolean }[]
    labels: { name: string; at: P2; rot: number }[]
    trees: P2[]
  }
  places: PlanPlace[]
  /** every crossing on its own, in a city outside Tel Aviv (src/city); around a school of Tel Aviv they are in src/ways */
  crossings?: { at: P2; ends: [P2, P2] | null; lit: boolean }[]
  /** every lamp post, one by one (src/city; in Tel Aviv they come from the city's list, src/ways/Lamps.tsx) */
  lamps?: P2[]
  suggestions: Suggestion[]
  unplaced: Unplaced[]
  notes: { key: string; text: string }[]
  missing?: string[]
  sources: { name: string; pulled: string }[]
}

// on your own computer `?api=http://localhost:8788` points the page at another copy of the server (for testing only);
// a published site asks a server only when it was built with an address for one, and otherwise reads the saved files
const override = import.meta.env.DEV ? new URLSearchParams(location.search).get('api') : null
const API: string | null = override ?? (import.meta.env.VITE_API as string | undefined) ?? (import.meta.env.DEV ? 'http://localhost:8787' : null)
/** the thinking needs the server; a site without one shows the saved options only */
export const canThink = API !== null
const STATIC = `${import.meta.env.BASE_URL}plans/`
/** how long the server has before a saved answer is used in its place */
const PATIENCE = 4000

async function get<T>(url: string, ms: number, outer?: AbortSignal): Promise<T> {
  const mine = new AbortController()
  const stop = () => mine.abort()
  const timer = setTimeout(stop, ms)
  if (outer?.aborted) stop()
  outer?.addEventListener('abort', stop)
  try {
    const r = await fetch(url, { signal: mine.signal })
    if (!r.ok) throw new Error(String(r.status))
    return (await r.json()) as T
  } finally {
    clearTimeout(timer)
    outer?.removeEventListener('abort', stop)
  }
}
/** the server first; if it fails or is slow, the saved file; if there is no saved file, the server for as long as it takes */
async function either<T>(live: string, saved: string, ms: number, signal?: AbortSignal): Promise<T> {
  const fromFile = () => get<T>(`${STATIC}${saved}`, 8000, signal)
  if (API === null) return fromFile()
  const asked = get<T>(`${API}${live}`, ms, signal)
  const quick = await Promise.race([asked.then((value) => ({ value }), () => null), new Promise<null>((done) => setTimeout(done, PATIENCE, null))])
  if (quick) return quick.value
  return fromFile().catch(() => asked)
}

// ---------- the thinking ----------
export type LayerId = 'safety' | 'orientation' | 'play' | 'sound' | 'explanation' | 'community' | 'voice' | 'time'
/** what the person asks for. The home is never put in an address or kept: it goes in the body of one request. */
export type Ask = { count: number; care: LayerId[]; gate: P2 | null; home: P2 | null; mine: boolean; keep: string[]; skip: string[] }
export type Pick = {
  /** the place as it is: the city's photo from above, and a link into the street */
  seen: { photo: string; street: string }
  key: string
  place: PlanPlace
  item: number
  name: string
  img: string
  layers: LayerId[]
  proposedLayers: { layer: LayerId; why: string }[]
  fit: string
  why: string[]
  kept: boolean
  swaps: { key: string; item: number; name: string; img: string }[]
}
export type Trip = { line: P2[]; metres: number; minutes: number; stops: { metres: number; minute: number; pick: string | null; place: string; title: string }[] }
export type Answer = { assigned: boolean; gate: P2; walks: { share: number; line: P2[] }[]; picks: Pick[]; trip: Trip | null; example: Trip | null; note: string | null; short: boolean; far: boolean }

/** where cars park, from the city's aerial photos; null where nobody looked (or with no server to ask) */
export type Parking = { photo: number; cars: P2[][] }
export async function parkingOf(id: string): Promise<Parking | null> {
  if (API === null) return null
  try {
    const r = await fetch(`${API}/api/schools/${encodeURIComponent(id)}/parking`)
    const d = r.ok ? await r.json() : null
    return d?.photo ? (d as Parking) : null
  } catch {
    return null
  }
}

/** what the city knows of one house (server/app/houses.py); what it does not know is left out. `stilts`: 2, the ground floor is open columns; 1, part of it */
export type HouseFact = { at: P2; year?: number; stilts?: 0 | 1 | 2; sort?: 'shed' | 'public' | 'work'; kept?: boolean; fabric?: boolean; white?: boolean; tama?: { new: boolean; stage: 'done' | 'work' } }
/** what the signs of the streets say (server/app/signposts.py). A one-way street is drawn in the direction it is driven */
export type Signs = {
  streets: { name: string; says: string | null; en: string | null; ar: string | null; sort: string | null; oneway: boolean; speed: number | null; line: P2[] }[]
  signs: { kind: 'stop' | 'give_way' | 'waste_basket' | 'post_box'; at: P2 }[]
  stops: { at: P2; name: string; n: number | null }[]
  taxis: P2[]
  loading: { at: P2; says: string[] }[]
  recycling: { at: P2; sort: 'battery' | 'glass' | 'carton' | 'paper' | 'packaging' | 'electronics' | 'textile' | 'waste' | null }[]
}
/** the small true things along the streets (server/app/facts.py), for the schools whose file has them */
export type Facts = {
  /** the paid zone the school is in, and the hours in it, as the city's booklet of 2025 has them */
  parking: { zone: string; hours: string[] } | null
  /** the edge of the road, on its very line, cut where the rule changes. blue-white: paid parking (OpenStreetMap has its zone);
   *  red-white and red-yellow: nobody may stop there by the regulations. An edge that is not here: nobody told us, plain stone. */
  kerbs: { line: P2[]; paint: 'blue-white' | 'red-white' | 'red-yellow'; why: 'paid' | 'crossing' | 'junction' | 'bus stop'; zone: string | null }[]
  /** the houses that have a blue bin for paper and an orange one for packaging, and the days they are emptied */
  bins: { at: P2; paper: string | null; packaging: string | null }[]
  /** the building sites and how far each has come; `dug`: only a hole or foundations, so no house stands there */
  sites: { at: P2; address: string | null; stage: string; dug: boolean }[]
  /** the houses with a transformer room of the electric company */
  power: P2[]
  /** where one may only drive on, or only turn: the junction, and a point on the way to it */
  turns: { at: P2; from: P2; only: 'right' | 'left' | 'straight' }[]
  /** the poles that are of wood or of iron */
  poles: { at: P2; made: 'wood' | 'iron' }[]
  /** the buses of each stop, by the number of the stop */
  lines: { n: string; lines: string[] }[]
  /** containers for plastic bottles */
  bottles: P2[]
}
/** what really stands in the streets around a school (server/app/street.py); null when it did not load */
export type Street = {
  /** the facts of the houses, for the schools that have a file of them */
  houses?: { quarter: string | null; houses: HouseFact[] } | null
  /** what its signs say, for the schools that have a file of them */
  signs?: Signs | null
  facts?: Facts | null
  things: { kind: string; at: P2; n: number | null; name: string | null }[]
  trees: { at: P2; kind: 'palm' | 'fan-palm' | 'cypress' | 'pine' | 'ficus' | 'jacaranda' | 'flame' | 'olive' | 'round'; name: string | null }[]
  crowns: { at: P2; r: number }[]
  shops: { at: P2; says: string; group: 'food' | 'grocery' | 'shop' | 'care' | 'service'; /** as on its sign, where OpenStreetMap has it */ name?: string }[]
  /** the houses, by the address the city gives them */
  numbers: { at: P2; n: number; street?: string | null }[]
  heights: { at: P2; metres: number }[]
  bikeways: { line: P2[]; width: number | null; both: boolean; road: boolean }[]
  barriers: { line: P2[]; wall: boolean }[]
  /** every pedestrian crossing, and whether it has a traffic light */
  crossings: { at: P2; lit: boolean }[]
  /** what the feet stand on (server/app/lots.py). A shape is its outline and then its holes. */
  ground: {
    road: P2[][][]
    paved: P2[][][]
    ways: { name: string | null; line: P2[]; half: number }[]
    fronts: { line: P2[]; kind: 'home' | 'shop' | 'public' }[]
    school: { ring: P2[]; gate: P2; sure: boolean } | null
  }
  missing: string[]
}
const streets = new Map<string, Promise<Street | null>>()
export function streetOf(id: string): Promise<Street | null> {
  let s = streets.get(id)
  if (!s) {
    // the file that was prepared in advance is whole; the server is asked only where there is none
    const file = encodeURIComponent(id)
    const houses = get<Street['houses']>(`${import.meta.env.BASE_URL}streets-more/houses-${file}.json`, 20000).catch(() => null)
    const signs = get<Signs>(`${import.meta.env.BASE_URL}streets-more/signs-${file}.json`, 20000).catch(() => null)
    s = get<Street>(`${import.meta.env.BASE_URL}streets/${file}.json`, 20000)
      .catch(() => (API === null ? Promise.reject(new Error('no server')) : get<Street>(`${API}/api/schools/${file}/street`, 60000)))
      .then(async (r) => ({ ...r, houses: await houses, signs: await signs }))
      .then((r) => (r.missing.length && streets.delete(id), r)).catch(() => (streets.delete(id), null))
    streets.set(id, s)
  }
  return s
}

/** the server's answer; the message of a refusal is the server's own words when it has some */
export async function thinkOf(id: string, ask: Ask, signal: AbortSignal): Promise<Answer> {
  const r = await fetch(`${API}/api/schools/${encodeURIComponent(id)}/think`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ask), signal })
  if (r.ok) return (await r.json()) as Answer
  const said = await r.json().then((d) => d.detail, () => null)
  throw new Error(typeof said === 'string' ? said : '')
}

let list: Promise<School[]> | null = null
/** every school, once */
export function allSchools(): Promise<School[]> {
  list ??= either<{ schools: School[] }>('/api/schools', 'index.json', 25000).then((d) => d.schools)
  list.catch(() => (list = null))
  return list
}

const plans = new Map<string, Plan>()
/** a plan this visit already has */
export const heldPlan = (id: string) => plans.get(id) ?? null
export async function planOf(id: string, signal?: AbortSignal): Promise<Plan> {
  const file = encodeURIComponent(id)
  const plan = plans.get(id) ?? (await either<Plan>(`/api/schools/${file}/plan`, `${file}.json`, 90000, signal))
  plans.delete(id)
  plans.set(id, plan)
  if (plans.size > 8) plans.delete(plans.keys().next().value!)
  return plan
}

// The search is the server's own (server/app/schools.py), done here so the list answers while typing. Change both together.
const FINAL: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' }
/** the names this site uses for the six schools with a knowledge map, where the city's list spells them its own way */
const SITE_NAME: Record<string, string> = {
  'school-arnon': 'ארנון',
  'school-kochav-hatzafon': 'כוכב הצפון',
  'school-bialik': 'ביאליק',
  'school-shapira': 'השכונתי שפירא',
  'school-nofim': 'נופים',
  'school-dizengoff': 'דיזנגוף',
}
/** a text as it is compared: lower case, no diacritics or quotes, hyphens as spaces, final letters as regular ones */
const plain = (s: string) =>
  s
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/["'`׳״’‘“”]/g, '')
    .replace(/[-־–—.,()/\s]+/g, ' ')
    .trim()
    .replace(/[ךםןףץ]/g, (c) => FINAL[c])
/** what was typed, as words to look for, without a leading "בית ספר" or "בי״ס" */
export const typedWords = (text: string) => `${plain(text)} `.replace(/^(בית ה?ספר|ביה?ס)( ה?יסודי)? /, '').split(' ').filter(Boolean)

const isNumber = (w: string) => /^\d+$/.test(w)
/** a number must be a whole word (the house number 1 is not in 19); letters may be part of a word */
const has = (w: string, hay: string) => (isNumber(w) ? hay.split(' ').includes(w) : hay.includes(w))
/** letters added, dropped or swapped between two words */
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]
}
/** the fewest slips with which the typed word starts one of the school's words: up to 1 from 4 letters, 2 from 7; else null */
function slips(w: string, hay: string[]): number | null {
  const limit = w.length < 4 || isNumber(w) ? 0 : w.length < 7 ? 1 : 2
  if (!limit) return null
  let best = limit + 1
  for (const h of hay) for (let size = Math.max(1, w.length - limit); size <= Math.min(h.length, w.length + limit); size++) best = Math.min(best, distance(w, h.slice(0, size)))
  return best <= limit ? best : null
}

/** the schools that hold every typed word, in any order, in the name, the street or the house number: the name's start first,
 *  then the name, then the address. Only when there is none, the ones a small misspelling away (`near`). */
export function search(schools: School[], text: string): { found: School[]; near: boolean } {
  const words = typedWords(text)
  if (!words.length) return { found: [], near: false }
  const query = words.join(' ')
  const rows = schools
    .map((s) => {
      const names = [plain(s.name), plain((s.known && SITE_NAME[s.known]) || '')].filter(Boolean)
      return { s, names, hay: [...names, plain(s.street ?? ''), String(s.house ?? '')].filter(Boolean).join(' ') }
    })
    .sort((a, b) => (a.names[0] < b.names[0] ? -1 : a.names[0] > b.names[0] ? 1 : a.s.id < b.s.id ? -1 : 1))
  const by = (list: { s: School; r: number }[]) => list.sort((a, b) => a.r - b.r).map((x) => x.s)
  const exact = rows
    .filter((r) => words.every((w) => has(w, r.hay)))
    .map((r) => ({ s: r.s, r: r.names.some((n) => n.startsWith(query)) ? 0 : r.names.some((n) => words.every((w) => has(w, n))) ? 1 : 2 }))
  if (exact.length) return { found: by(exact), near: false }
  const near = rows.flatMap((r) => {
    const each = words.map((w) => (has(w, r.hay) ? 0 : slips(w, r.hay.split(' '))))
    return each.some((n) => n === null) ? [] : [{ s: r.s, r: each.reduce<number>((sum, n) => sum + n!, 0) }]
  })
  return { found: by(near), near: near.length > 0 }
}
