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
export type PlaceKind = 'gate' | 'crossing' | 'site' | 'shop' | 'garden' | 'bench' | 'bollards' | 'lamp' | 'fence' | 'quiet' | 'kinder'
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
    streets: { name: string | null; kmh: number | null; line: P2[] }[]
    labels: { name: string; at: P2; rot: number }[]
    trees: P2[]
  }
  places: PlanPlace[]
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
  if (!API) return fromFile()
  const asked = get<T>(`${API}${live}`, ms, signal)
  const quick = await Promise.race([asked.then((value) => ({ value }), () => null), new Promise<null>((done) => setTimeout(done, PATIENCE, null))])
  if (quick) return quick.value
  return fromFile().catch(() => asked)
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
