// The surroundings of a school in any city, from OpenStreetMap and, when it is connected, from the city's own GIS.
// It answers with the same Plan as the server does for Tel Aviv (server/app/plan.py), so the same map draws it.
// The distances and the matching rule are the server's (places.py, proposals.py). Two of its rules are left out, because
// they need data that is not open for every city: stretches with no business (a whole list of businesses) and shade (the size of trees).
import type { P2, Plan, PlanPlace, Suggestion, Unplaced } from '../find/api'
import { CATALOG, type Item } from './catalog'
import type { CitySchool } from './city'
import { isBuried, isTunnel, type Element, type LatLon } from './osm'

export const U = 7.4
export const SQUASH = 0.74
export const RADIUS = 330
const REACH = 300
const SIDE: P2 = [+(U * 2 * RADIUS).toFixed(1), +(U * SQUASH * 2 * RADIUS).toFixed(1)]
const FAST = 50

type XY = [number, number] // metres east and north of the school
const NORTH = 110900
export const toMetres = (o: LatLon) => {
  const k = 111320 * Math.cos((o.lat * Math.PI) / 180)
  return (p: LatLon): XY => [(p.lon - o.lon) * k, (p.lat - o.lat) * NORTH]
}
const toMap = ([x, y]: XY): P2 => [Math.round(U * (x + RADIUS)), Math.round(U * SQUASH * (RADIUS - y))]
const path = (line: XY[]) => line.map(toMap).filter((p, i, all) => !i || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1])
const far = (a: XY, b: XY = [0, 0]) => Math.hypot(a[0] - b[0], a[1] - b[1])

// ---------- shapes ----------
/** a polygon cut to the frame, one side at a time */
function cutRing(ring: XY[]): XY[] {
  let out = ring
  for (const [axis, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]] as const) {
    const inside = (p: XY) => p[axis] * sign <= RADIUS
    const next: XY[] = []
    out.forEach((b, i) => {
      const a = out[(i + out.length - 1) % out.length]
      if (inside(a) !== inside(b)) {
        const t = (RADIUS * sign - a[axis]) / (b[axis] - a[axis])
        next.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])])
      }
      if (inside(b)) next.push(b)
    })
    out = next
  }
  return out
}
/** the parts of a line that lie in the frame */
function cutLine(line: XY[]): XY[][] {
  const out: XY[][] = []
  let run: XY[] = []
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    let [t0, t1] = [0, 1]
    for (const axis of [0, 1] as const) {
      const d = b[axis] - a[axis]
      if (!d) {
        if (Math.abs(a[axis]) > RADIUS) t1 = -1
        continue
      }
      const s = [(-RADIUS - a[axis]) / d, (RADIUS - a[axis]) / d].sort((x, y) => x - y)
      t0 = Math.max(t0, s[0])
      t1 = Math.min(t1, s[1])
    }
    const at = (t: number): XY => [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]
    if (t0 >= t1) {
      if (run.length > 1) out.push(run)
      run = []
      continue
    }
    if (!run.length || t0 > 0) {
      if (run.length > 1) out.push(run)
      run = [at(t0)]
    }
    run.push(at(t1))
    if (t1 < 1) {
      out.push(run)
      run = []
    }
  }
  if (run.length > 1) out.push(run)
  return out
}
function toLine(p: XY, line: XY[]) {
  let best = Infinity
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
    best = Math.min(best, far(p, [a[0] + t * dx, a[1] + t * dy]))
  }
  return best
}
const within = (p: XY, ring: XY[]) => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) if (ring[i][1] > p[1] !== ring[j][1] > p[1] && p[0] < ((ring[j][0] - ring[i][0]) * (p[1] - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) hit = !hit
  return hit
}
const area = (ring: XY[]) => Math.abs(ring.reduce((s, p, i) => s + p[0] * ring[(i + 1) % ring.length][1] - ring[(i + 1) % ring.length][0] * p[1], 0)) / 2
const centre = (ps: XY[]): XY => [ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length]
/** a point in the shape: its centre when that is inside it, else a real point of its edge, the nearest to the school */
const standIn = (ring: XY[]): XY => {
  const near = cutRing(ring)
  const c = centre(near.length ? near : ring)
  return within(c, ring) ? c : [...ring].sort((a, b) => far(a) - far(b))[0]
}
/** groups of points chained by steps no longer than `reach` */
function groups<T extends { p: XY }>(all: T[], reach: number): T[][] {
  const out: T[][] = []
  const left = new Set(all)
  for (const first of all) {
    if (!left.delete(first)) continue
    const g = [first]
    for (const x of g) for (const y of left) if (far(x.p, y.p) <= reach) (left.delete(y), g.push(y))
    out.push(g)
  }
  return out
}
/** the member nearest the middle: a real point, not an average that may fall in a road */
const middleOf = <T extends { p: XY }>(g: T[]): T => {
  const c = centre(g.map((x) => x.p))
  return [...g].sort((a, b) => far(a.p, c) - far(b.p, c))[0]
}

// ---------- streets ----------
/** how wide a street is drawn, in metres, by its kind; the map has no measured width for a city that was not surveyed */
const WIDTH: Record<string, number> = { motorway: 18, trunk: 16, primary: 15, secondary: 13, tertiary: 10, residential: 8, unclassified: 8, living_street: 7, pedestrian: 7, motorway_link: 8, trunk_link: 8, primary_link: 7, secondary_link: 7, tertiary_link: 7, service: 4, cycleway: 2, track: 2 }
const DRIVEN = /^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|living_street)(_link)?$/
const MAIN = /^(motorway|trunk|primary|secondary|tertiary)(_link)?$/
type Street = { name: string | null; kmh: number | null; kind: string; line: XY[] }

const nameOf = (t: Record<string, string> | undefined) => t?.['name:he'] ?? t?.name ?? null

type Spot = Pick<PlanPlace, 'kind' | 'title' | 'body' | 'source' | 'fast'> & { p: XY; own?: string | null; ring?: XY[] }
const spot = (kind: PlanPlace['kind'], title: string, p: XY, more: Partial<Spot> = {}): Spot => ({ kind, title, p, body: null, source: 'osm', fast: false, ...more })

/** one thing the city's own GIS has: its kind, where it is, and its name when it has one */
export type CityThing = { kind: 'lamp' | 'bench' | 'bollards' | 'crossing' | 'signal' | 'garden' | 'playground' | 'kinder' | 'site' | 'fence'; at: LatLon; name: string | null }

/** from kerb to kerb: straight over the street where it is crossed, as wide as the street is drawn */
function across(p: XY, { line, kind }: Street): [XY, XY] | null {
  let best: { d: number; at: XY; n: XY } | null = null
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]]
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    const l = Math.hypot(dx, dy)
    if (!l) continue
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (l * l)))
    const at: XY = [a[0] + t * dx, a[1] + t * dy]
    const d = far(p, at)
    if (!best || d < best.d) best = { d, at, n: [-dy / l, dx / l] }
  }
  if (!best) return null
  const { at, n } = best
  const half = (WIDTH[kind] ?? 8) / 2
  return [[at[0] - n[0] * half, at[1] - n[1] * half], [at[0] + n[0] * half, at[1] + n[1] * half]]
}

/** every crossing on its own, and the poles of the traffic lights */
/** the lamp posts, one by one. The city counts its own; where it was not connected, the ones that people drew */
function lampsIn(elements: Element[], from: (p: LatLon) => XY, things: CityThing[]) {
  const city = things.filter((t) => t.kind === 'lamp').map((t) => from(t.at))
  return city.length ? { lamps: city, own: true } : { lamps: elements.flatMap((e) => (e.tags?.highway === 'street_lamp' && e.lat !== undefined ? [from({ lat: e.lat, lon: e.lon! })] : [])), own: false }
}
function crossingsIn(elements: Element[], from: (p: LatLon) => XY, streets: Street[], things: CityThing[]) {
  const nodes = (test: (t: Record<string, string>) => boolean) => elements.flatMap((e) => (e.type === 'node' && e.lat !== undefined && e.tags && test(e.tags) ? [{ p: from({ lat: e.lat, lon: e.lon! }), t: e.tags }] : []))
  const city = (kind: CityThing['kind']) => things.filter((x) => x.kind === kind).map((x) => ({ p: from(x.at) }))
  const signals = [...nodes((t) => t.highway === 'traffic_signals').map((x) => x.p), ...city('signal').map((x) => x.p)]
  // a place to cross with nothing painted on the road is not a crossing
  const drawn = nodes((t) => t.highway === 'crossing' && t.crossing !== 'unmarked')
  const crossings = [
    ...drawn.map((x) => ({ p: x.p, source: 'osm' as const, lit: x.t.crossing === 'traffic_signals' || x.t['crossing:signals'] === 'yes' })),
    ...city('crossing').filter((x) => !drawn.some((d) => far(d.p, x.p) < 14)).map((x) => ({ p: x.p, source: 'city' as const, lit: false })),
  ].map((x) => {
    const crossed = streets.filter((s) => DRIVEN.test(s.kind)).map((s) => ({ s, d: toLine(x.p, s.line) })).filter((r) => r.d <= 15).sort((a, b) => a.d - b.d)[0]?.s
    const safe = x.lit || signals.some((s) => far(s, x.p) <= 20)
    // a street whose speed nobody wrote says nothing: then it is not known, never "slow"
    return { ...x, ends: crossed ? across(x.p, crossed) : null, safe, fast: safe ? false : crossed?.kmh ? crossed.kmh >= FAST : null }
  })
  return { signals, crossings }
}
function spots(elements: Element[], from: (p: LatLon) => XY, streets: Street[], things: CityThing[]): Spot[] {
  const line = (e: Element) => (e.geometry ?? []).filter((p): p is LatLon => !!p).map(from)
  const point = (e: Element): XY | null => (e.lat !== undefined ? from({ lat: e.lat, lon: e.lon! }) : null)
  const nodes = (test: (t: Record<string, string>) => boolean) => elements.flatMap((e) => (e.type === 'node' && e.tags && test(e.tags) ? [{ p: point(e)!, t: e.tags }] : []))
  const city = (kind: CityThing['kind']) => things.filter((x) => x.kind === kind).map((x) => ({ p: from(x.at), name: x.name }))
  const out: Spot[] = []

  // crossings: one place a junction, and it stands on the fast one if there is one
  const { signals, crossings } = crossingsIn(elements, from, streets, things)
  for (const g of groups(crossings, 14)) {
    const hot = g.filter((x) => x.fast)
    const x = middleOf(hot.length ? hot : g)
    const fast = hot.length ? true : g.some((c) => c.fast === null) ? null : false
    out.push(spot('crossing', 'מעבר חצייה', x.p, { source: x.source, fast, body: fast ? 'רחוב של 50 קמ״ש ומעלה, בלי רמזור.' : g.some((c) => c.safe) ? 'עם רמזור.' : null }))
  }
  // traffic lights: the poles of one junction are one place
  for (const g of groups(signals.map((p) => ({ p })), 30)) out.push(spot('signal', 'רמזור', middleOf(g).p))
  // bus stops: the two sides of a street are two places
  const stops = nodes((t) => t.highway === 'bus_stop').map((x) => ({ p: x.p, name: nameOf(x.t) }))
  for (const g of groups(stops, 12)) {
    const name = g.find((x) => x.name)?.name ?? null
    out.push(spot('stop', 'תחנת אוטובוס', middleOf(g).p, { body: name, own: name }))
  }

  // benches, bollards, lamp posts
  const benches = nodes((t) => t.amenity === 'bench')
  for (const b of benches) out.push(spot('bench', 'ספסל', b.p))
  for (const b of city('bench')) if (!benches.some((o) => far(o.p, b.p) < 6)) out.push(spot('bench', 'ספסל', b.p, { source: 'city' }))
  const posts = nodes((t) => t.barrier === 'bollard')
  const rows = [...posts.map((x) => ({ p: x.p, source: 'osm' as const })), ...city('bollards').filter((x) => !posts.some((o) => far(o.p, x.p) < 2)).map((x) => ({ p: x.p, source: 'city' as const }))]
  for (const g of groups(rows, 6)) if (g.length >= 3) out.push(spot('bollards', 'שורת עמודונים', middleOf(g).p, { source: middleOf(g).source, body: `${g.length} עמודונים` }))
  const { lamps, own: cityLamps } = lampsIn(elements, from, things)
  const byStreet = new Map<string, { p: XY }[]>()
  for (const p of lamps) {
    if (far(p) > REACH) continue
    const name = streetAt(p, streets)
    if (name) byStreet.set(name, [...(byStreet.get(name) ?? []), { p }])
  }
  for (const [name, g] of byStreet) if (g.length >= 3) out.push(spot('lamp', 'עמודי תאורה', middleOf(g).p, { source: cityLamps ? 'city' : 'osm', body: `${g.length} עמודי תאורה ברחוב ${name}` }))

  // fences and walls, by their middle
  for (const e of elements) {
    const kind = e.tags?.barrier
    if (e.type !== 'way' || (kind !== 'fence' && kind !== 'wall')) continue
    const l = line(e)
    const parts = l.slice(1).map((p, i) => far(p, l[i]))
    const long = parts.reduce((a, b) => a + b, 0)
    if (long < 20) continue
    let [i, gone] = [0, 0]
    while (i < parts.length - 1 && gone + parts[i] < long / 2) gone += parts[i++]
    const t = (long / 2 - gone) / (parts[i] || 1)
    out.push(spot('fence', kind === 'wall' ? 'חומה' : 'גדר', [l[i][0] + t * (l[i + 1][0] - l[i][0]), l[i][1] + t * (l[i + 1][1] - l[i][1])], { body: `${Math.round(long)} מ׳` }))
  }

  // gardens; a playground inside one is told in the garden's words
  const rings = (e: Element): XY[] => (e.type === 'relation' ? (e.members?.find((m) => m.role === 'outer')?.geometry ?? []).filter((p): p is LatLon => !!p).map(from) : line(e))
  const play = elements.filter((e) => e.tags?.leisure === 'playground').flatMap((e) => {
    const r = rings(e)
    const p = point(e) ?? (r.length > 2 ? standIn(r) : null)
    return p ? [{ p, name: nameOf(e.tags), source: 'osm' as 'osm' | 'city' }] : []
  })
  for (const x of city('playground')) if (!play.some((o) => far(o.p, x.p) < 25)) play.push({ ...x, source: 'city' })
  const used = new Set<(typeof play)[number]>()
  for (const e of elements) {
    if (e.tags?.leisure !== 'park' && e.tags?.leisure !== 'garden') continue
    if (e.tags.access === 'private') continue
    const r = rings(e)
    if (r.length < 3 || area(r) < 200) continue
    const has = play.filter((x) => within(x.p, r) || toLine(x.p, [...r, r[0]]) < 10)
    has.forEach((x) => used.add(x))
    const name = nameOf(e.tags) ?? has.find((x) => x.name)?.name ?? null
    out.push(spot('garden', name ?? 'גינה ציבורית', standIn(r), { own: name, body: has.length ? 'מגרש משחקים' : null }))
  }
  for (const g of groups(play.filter((x) => !used.has(x)), 25)) {
    const x = middleOf(g)
    const name = g.find((y) => y.name)?.name ?? null
    out.push(spot('garden', name ?? 'גן משחקים', x.p, { own: name, body: 'מגרש משחקים', source: x.source }))
  }
  for (const x of city('garden')) if (!out.some((o) => o.kind === 'garden' && far(o.p, x.p) < 40)) out.push(spot('garden', x.name ?? 'גינה ציבורית', x.p, { own: x.name, source: 'city' }))

  // kindergartens: one place a building
  const kinder = elements.filter((e) => e.tags?.amenity === 'kindergarten').flatMap((e) => {
    const r = rings(e)
    const p = point(e) ?? (r.length > 2 ? centre(r) : null)
    return p ? [{ p, name: nameOf(e.tags), source: 'osm' as 'osm' | 'city' }] : []
  })
  for (const x of city('kinder')) if (!kinder.some((o) => o.source === 'osm' && far(o.p, x.p) < 25)) kinder.push({ ...x, source: 'city' })
  for (const g of groups(kinder, 15)) {
    const names = [...new Set(g.map((x) => x.name).filter(Boolean))]
    out.push(spot('kinder', g.length === 1 ? 'גן ילדים' : `גני ילדים (${g.length})`, middleOf(g).p, { body: names.join(' · ') || null, own: names.length === 1 ? names[0] : null, source: middleOf(g).source }))
  }

  const SHOP: Record<string, string> = { convenience: 'מכולת', supermarket: 'סופרמרקט', greengrocer: 'ירקן', kiosk: 'קיוסק', bakery: 'מאפייה' }
  for (const e of elements) {
    const kind = SHOP[e.tags?.shop ?? '']
    if (!kind) continue
    const r = rings(e)
    const p = point(e) ?? (r.length > 2 ? centre(r) : null)
    if (p) out.push(spot('shop', 'חנות', p, { own: nameOf(e.tags), body: [kind, nameOf(e.tags)].filter(Boolean).join(', ') }))
  }
  for (const e of elements) {
    if (e.type !== 'way' || e.tags?.landuse !== 'construction') continue
    const r = line(e)
    if (r.length > 2) out.push(spot('site', 'אתר בנייה', standIn(r), { ring: r, own: nameOf(e.tags) }))
  }
  for (const x of city('site')) if (!out.some((o) => o.kind === 'site' && far(o.p, x.p) < 20)) out.push(spot('site', 'אתר בנייה', x.p, { source: 'city', own: x.name }))
  for (const x of city('fence')) if (!out.some((o) => o.kind === 'fence' && far(o.p, x.p) < 20)) out.push(spot('fence', 'גדר', x.p, { source: 'city' }))
  return out
}
const streetAt = (p: XY, streets: Street[]): string | null => {
  let best = 30
  let name: string | null = null
  for (const s of streets) {
    if (!s.name) continue
    const d = toLine(p, s.line)
    if (d < best) [best, name] = [d, s.name]
  }
  return name
}

// ---------- the rule ----------
const NEED: Record<string, PlanPlace['kind'][]> = { crossing: ['crossing'], site: ['site'], shop: ['shop'], garden: ['garden'], gate: ['gate'], lamp: ['lamp'], bollards: ['bollards'], bench: ['bench'], fence: ['fence'] }
const NAME: Record<string, string> = { crossing: 'מעבר חצייה', site: 'אתר בנייה', shop: 'חנות', garden: 'גינה', lamp: 'רחוב עם עמודי תאורה', bollards: 'שורת עמודונים', bench: 'ספסל', fence: 'גדר' }
const WHY_NOT: Record<string, string> = {
  turn: 'אין בנתונים פניות של מסלול הליכה',
  dropoff: 'אין בנתונים מקום הורדה מרכב',
  quiet: 'צריך רשימה מלאה של העסקים, ואין כזאת פתוחה לכל עיר',
  gather: 'צריך לדעת איפה יש עץ גדול, ואין נתון כזה פתוח לכל עיר',
  sidewalk: 'צריך מסלול הליכה',
}
export const FIT: Record<string, string> = {
  crossing: 'תוכנן למעבר חצייה.', site: 'תוכנן לגדר של אתר בנייה.', shop: 'תוכנן לחנות בדרך.', garden: 'תוכנן לגינה.', gate: 'תוכנן לשער בית הספר.', lamp: 'תוכנן לעמודי תאורה, ויש כאן כמה ברצף.',
  bollards: 'תוכנן לשורת עמודונים נגד חניה.', bench: 'אפשר לצבוע את הספסל שכבר עומד כאן.', fence: 'תוכנן לגדרות לאורך הדרך.',
  turn: 'תוכנן לפנייה בדרך.', sidewalk: 'תוכנן למדרכה שהולכים בה לאורך זמן.', front: 'תוכנן לבית שהדיירים שלו רוצים להשתתף. צריך לשאול אותם.', dropoff: 'תוכנן למקום שבו מורידים ילדים מהרכב.', gather: 'תוכנן למקום מוצל שאפשר להתאסף בו.',
}
/** fast crossings first, then the nearest; one of a street comes before the second of the same street */
function pick(places: PlanPlace[]): PlanPlace[] {
  const seen = new Set<string>()
  const [first, rest]: PlanPlace[][] = [[], []]
  for (const p of [...places].sort((a, b) => Number(!a.fast) - Number(!b.fast) || a.metres - b.metres)) {
    const key = `${p.kind}/${p.street ?? p.id}`
    ;(seen.has(key) ? rest : first).push(p)
    seen.add(key)
  }
  return [...first, ...rest]
}
function propose(places: PlanPlace[]): { suggestions: Suggestion[]; unplaced: Unplaced[] } {
  const suggestions: (Suggestion & { near: number })[] = []
  const unplaced: Unplaced[] = []
  const card = ({ item, name, img, layers, need, code, today, sentence }: Item) => ({ item, name, img, layers, need, code, today, sentence })
  for (const it of CATALOG) {
    const need = it.need.find((n) => n !== 'front' && n !== 'shade') ?? 'sidewalk'
    const found = pick(places.filter((p) => NEED[need]?.includes(p.kind)))
    if (found.length) {
      const why = need === 'gate' ? 'עומד בשער בית הספר' : `צריך ${NAME[need]}, ויש ${found.length} עד 300 מ׳`
      suggestions.push({ ...card(it), why, places: found.map((p) => p.id), more: Math.max(0, found.length - 3), fit: { [found[0].kind]: FIT[need] }, near: need === 'gate' ? -1 : Math.min(...found.map((p) => p.metres)) })
    } else unplaced.push({ ...card(it), why: WHY_NOT[need] ?? `לא נמצא במפה: ${NAME[need]}` })
  }
  return { suggestions: suggestions.sort((a, b) => a.near - b.near || a.item - b.item).map(({ near: _, ...s }) => s), unplaced }
}

/** the plan of a school: the map around it, the places, and the catalog items that fit them */
export function planAround(school: CitySchool, elements: Element[], pulled: string, city?: { things: CityThing[]; name: string; pulled: string }): Plan {
  const from = toMetres(school.at)
  const line = (e: Element) => (e.geometry ?? []).filter((p): p is LatLon => !!p).map(from)
  const streets: Street[] = elements.flatMap((e) => {
    const kind = e.tags?.highway
    if (e.type !== 'way' || !kind || !e.geometry || isBuried(e.tags)) return []
    const kmh = parseInt(e.tags!.maxspeed ?? '', 10)
    return [{ name: isTunnel(e.tags) ? null : nameOf(e.tags), kmh: Number.isFinite(kmh) ? kmh : null, kind, line: line(e) }]
  })

  const places: PlanPlace[] = [{ id: 'gate', kind: 'gate', title: 'שער בית הספר', body: null, at: toMap([0, 0]), metres: 0, source: 'osm', fast: false, street: school.street, label: null, known: false }]
  const count: Record<string, number> = {}
  for (const s of spots(elements, from, streets, city?.things ?? []).filter((x) => far(x.p) <= REACH).sort((a, b) => far(a.p) - far(b.p))) {
    const n = (count[s.kind] = (count[s.kind] ?? 0) + 1)
    const street = streetAt(s.p, streets)
    places.push({ id: `${s.kind}${n}`, kind: s.kind, title: s.title, body: s.body, at: toMap(s.p), metres: Math.round(far(s.p)), source: s.source, fast: s.fast, street, label: s.own ?? street, ring: s.ring ? path(cutRing(s.ring)) : null })
  }

  // the name of a street stands on its longest piece in the frame
  const longest = new Map<string, { a: XY; b: XY; d: number }>()
  const base: Plan['base'] = { blocks: [[[0, 0], [SIDE[0], 0], SIDE, [0, SIDE[1]]]], buildings: [], green: [], streets: [], labels: [], trees: [] }
  for (const s of [...streets].sort((a, b) => (WIDTH[a.kind] ?? 1.6) - (WIDTH[b.kind] ?? 1.6)))
    for (const part of cutLine(s.line)) {
      base.streets.push({ name: s.name, kmh: s.kmh, line: path(part), wide: Math.round((WIDTH[s.kind] ?? 1.6) * U), main: MAIN.test(s.kind) || (s.kmh ?? 0) >= FAST, walk: !/^(motorway|trunk)/.test(s.kind) })
      for (let i = 1; s.name && i < part.length; i++) {
        const d = far(part[i], part[i - 1])
        if (d > (longest.get(s.name)?.d ?? 25)) longest.set(s.name, { a: part[i - 1], b: part[i], d })
      }
    }
  for (const [name, { a, b }] of longest) {
    const [p, q] = [toMap(a), toMap(b)]
    let rot = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI
    rot = rot > 90 ? rot - 180 : rot <= -90 ? rot + 180 : rot
    base.labels.push({ name, at: [Math.round((p[0] + q[0]) / 2), Math.round((p[1] + q[1]) / 2)], rot: +rot.toFixed(1) })
  }
  const yards = elements.filter((e) => e.type === 'way' && e.tags?.amenity === 'school').map(line).filter((r) => r.length > 2)
  const mine = yards.find((r) => within([0, 0], r))
  for (const e of elements) {
    if (e.type !== 'way' || !e.tags?.building || e.tags.building === 'roof') continue
    const r = line(e)
    if (r.length < 4) continue
    const c = centre(r)
    if (Math.abs(c[0]) > RADIUS || Math.abs(c[1]) > RADIUS || area(r) < 15) continue
    const floors = parseInt(e.tags['building:levels'] ?? '', 10)
    base.buildings.push({ ring: path(cutRing(r)), floors: Number.isFinite(floors) ? floors : null, school: (!!mine && within(c, mine)) || within([0, 0], r) })
  }
  if (mine) base.green.push({ ring: path(cutRing(mine)), name: null })
  for (const e of elements) {
    if (!/^(park|garden|playground)$/.test(e.tags?.leisure ?? '')) continue
    const r = cutRing(e.type === 'relation' ? (e.members?.find((m) => m.role === 'outer')?.geometry ?? []).filter((p): p is LatLon => !!p).map(from) : line(e))
    if (r.length > 2) base.green.push({ ring: path(r), name: nameOf(e.tags) })
  }
  for (const e of elements) if (e.tags?.natural === 'tree' && e.lat !== undefined) {
    const p = from({ lat: e.lat, lon: e.lon! })
    if (Math.abs(p[0]) < RADIUS && Math.abs(p[1]) < RADIUS) base.trees.push(toMap(p))
  }
  return {
    school: { id: school.id, name: school.name ?? '', street: school.street, house: null, stage: null, kind: null, known: null, at: toMap([0, 0]) },
    frame: { width: SIDE[0], height: SIDE[1], unitsPerMetre: U, squash: SQUASH, radius: RADIUS, rings: [100, 200, 300] },
    base, places, ...propose(places), notes: [],
    crossings: crossingsIn(elements, from, streets, city?.things ?? []).crossings.filter((x) => Math.abs(x.p[0]) < RADIUS && Math.abs(x.p[1]) < RADIUS).map((x) => ({ at: toMap(x.p), ends: x.ends && [toMap(x.ends[0]), toMap(x.ends[1])], lit: x.safe })),
    lamps: lampsIn(elements, from, city?.things ?? []).lamps.filter((p) => Math.abs(p[0]) < RADIUS && Math.abs(p[1]) < RADIUS).map(toMap),
    sources: [{ name: 'OpenStreetMap', pulled }, ...(city?.things.length ? [{ name: city.name, pulled: city.pulled }] : [])],
  }
}
