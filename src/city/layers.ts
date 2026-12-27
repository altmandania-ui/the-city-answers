// The layers of knowledge a person may lay on the streets around a school, and what follows from the ones they chose:
// where the project's stations could stand, and why. A layer that was not chosen says nothing here.
import type { P2, Plan, PlanPlace } from '../find/api'
import { FIT, SQUASH, U } from './around'
import { CATALOG, type Item } from './catalog'
import { gap, type Ways } from './ways'

export type LayerId = 'ways' | 'crossing' | 'signal' | 'main' | 'garden' | 'site' | 'lamp' | 'bench' | 'bollards' | 'fence' | 'shop' | 'stop' | 'kinder' | 'trees'
export type Layer = { id: LayerId; name: string; why: string; /** recommended wherever the area has any */ best: boolean }
export const LAYERS: Layer[] = [
  { id: 'ways', name: 'דרכי הגעה לבית הספר', why: 'איפה עוברות רוב הדרכים אל השער', best: true },
  { id: 'crossing', name: 'מעברי חצייה', why: 'איפה הילדים עוצרים, מחכים וחוצים', best: true },
  { id: 'signal', name: 'רמזורים', why: 'איפה יש זמן המתנה, ואילו מעברים נשארו בלי רמזור', best: true },
  { id: 'main', name: 'רחובות ראשיים', why: 'איפה יש יותר מכוניות', best: true },
  { id: 'garden', name: 'גינות וגני משחקים', why: 'איפה עוצרים בדרך', best: true },
  { id: 'site', name: 'אתרי בנייה', why: 'איפה המדרכה עלולה להיות חסומה', best: true },
  { id: 'lamp', name: 'עמודי תאורה', why: 'אפשר להרכיב עליהם תחנה', best: true },
  { id: 'bench', name: 'ספסלים', why: 'אפשר להפוך אותם לתחנה', best: true },
  { id: 'bollards', name: 'עמודונים', why: 'אפשר להרכיב עליהם תחנה', best: true },
  { id: 'fence', name: 'גדרות', why: 'אפשר להרכיב עליהן תחנה', best: true },
  { id: 'shop', name: 'חנויות אוכל', why: 'מקום מוכר שיש בו מבוגר', best: false },
  { id: 'stop', name: 'תחנות אוטובוס', why: 'מאיפה מגיעים מי שלא גרים קרוב', best: false },
  { id: 'kinder', name: 'גני ילדים', why: 'איפה עוברים גם ילדים קטנים יותר', best: false },
  { id: 'trees', name: 'עצים', why: 'איפה אולי יש צל', best: false },
]
export const isLayer = (x: string): x is LayerId => LAYERS.some((l) => l.id === x)

/** how many of each layer the area has. The ways count the buildings they start from */
export function countOf(id: LayerId, plan: Plan, ways: Ways): number {
  if (id === 'ways') return ways.homes
  if (id === 'trees') return plan.base.trees.length
  if (id === 'lamp') return plan.lamps?.length ?? 0
  if (id === 'main') return new Set(plan.base.streets.filter((s) => s.main).map((s) => s.name ?? '')).size
  return plan.places.filter((p) => p.kind === id).length
}
export const bestOf = (plan: Plan, ways: Ways) => LAYERS.filter((l) => l.best && countOf(l.id, plan, ways) > 0).map((l) => l.id)

/** the places that the chosen layers put on the map */
export const placesOf = (plan: Plan, ways: Ways, on: Set<LayerId>): PlanPlace[] => [...plan.places.filter((p) => p.kind === 'gate' || on.has(p.kind as LayerId)), ...(on.has('ways') ? ways.places : [])]

// ---------- the stations ----------
/** a station that stands somewhere. `by`: whose choice the place was */
export type Stand = { key: string; item: number; at: P2; by: 'us' | 'you' }
export const itemOf = (n: number) => CATALOG.find((c) => c.item === n)!
/** the kind of place a station was planned for */
export const needOf = (it: Item) => it.need.find((n) => n !== 'quiet' && n !== 'shade') ?? 'sidewalk'
const KIND: Record<string, PlanPlace['kind']> = { sidewalk: 'walk' }
export const kindOf = (it: Item): PlanPlace['kind'] => KIND[needOf(it)] ?? (needOf(it) as PlanPlace['kind'])
export const fits = (it: Item, p: PlanPlace) => kindOf(it) === p.kind

const NEAR = 16 // metres: a station this close to a place stands at it
export const placeAt = (at: P2, places: PlanPlace[], kind?: PlanPlace['kind']) =>
  places.filter((p) => !kind || p.kind === kind).map((p) => ({ p, d: gap(p.at, at) })).filter((x) => x.d <= NEAR).sort((a, b) => a.d - b.d)[0]?.p ?? null

const onMain = (at: P2, plan: Plan) => plan.base.streets.some((s) => s.main && s.line.some((b, i) => i > 0 && toPiece(at, s.line[i - 1], b) <= 12))
function toPiece(p: P2, a: P2, b: P2) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)))
  return gap(p, [a[0] + t * dx, a[1] + t * dy])
}
type Ground = { plan: Plan; ways: Ways; on: Set<LayerId>; places: PlanPlace[] }
/** a crossing that the map has no traffic light at; asked only when the traffic lights were laid */
const dark = (p: PlanPlace, on: Set<LayerId>) => p.kind === 'crossing' && on.has('signal') && !p.body?.startsWith('עם רמזור')

/** what the chosen layers say of a station where it stands */
export function reasonsOf(item: number, at: P2, { plan, ways, on, places }: Ground): string[] {
  const it = itemOf(item)
  const here = placeAt(at, places, kindOf(it))
  const out: string[] = []
  const share = on.has('ways') ? ways.at(at) : 0
  if (kindOf(it) !== 'gate' && share >= 0.05) out.push(`כ־${Math.round(share * 100)}% מהדרכים המחושבות לבית הספר עוברות כאן.`)
  if (here && dark(here, on)) out.push('במפה לא מסומן כאן רמזור.')
  if (here?.kind === 'crossing' && here.fast) out.push('מותר לנסוע כאן 50 קמ״ש ומעלה.')
  if (on.has('main') && here?.kind === 'crossing' && onMain(at, plan)) out.push('המעבר הוא ברחוב ראשי.')
  if (here || !KNOWN[kindOf(it)]) out.push(FIT[needOf(it)] ?? '')
  else out.push(`תוכנן ל${KNOWN[kindOf(it)]}. בשכבות שבחרתם אין כאן מקום כזה, כדאי לבדוק ברחוב.`)
  return out.filter(Boolean)
}
const KNOWN: Partial<Record<PlanPlace['kind'], string>> = { gate: 'שער בית הספר', crossing: 'מעבר חצייה', site: 'גדר של אתר בנייה', shop: 'חנות בדרך', garden: 'גינה', lamp: 'עמודי תאורה', bollards: 'שורת עמודונים', bench: 'ספסל', fence: 'גדר לאורך הדרך', turn: 'פנייה בדרך', walk: 'מדרכה שהולכים בה לאורך זמן' }

// two suggested stations stand far enough apart for both drawings to be seen on the whole map (it is flattened, so more to the north)
const crowd = (a: P2, b: P2) => Math.abs(a[0] - b[0]) < 52 * U && Math.abs(a[1] - b[1]) < 62 * U * SQUASH
/** stations for the busiest and hardest places first; each time a station that is not on the map yet, and a place that is free */
export function suggest(ground: Ground, count: number, kept: Stand[], skip: Set<string>): Stand[] {
  const { plan, ways, on, places } = ground
  const out: Stand[] = []
  const layers = new Set(kept.flatMap((k) => itemOf(k.item).layers))
  const all = CATALOG.flatMap((it) => places.filter((p) => fits(it, p)).map((p) => {
    let v = p.kind === 'gate' ? 0.55 : 0
    if (on.has('ways') && p.kind !== 'gate') v += 1.6 * ways.at(p.at)
    if (dark(p, on)) v += 0.25
    if (p.fast) v += 0.35
    if (p.kind === 'crossing' && on.has('main') && onMain(p.at, plan)) v += 0.2
    return { it, p, v: v + 0.25 * (1 - Math.min(1, p.metres / 300)) }
  })).filter((c) => !skip.has(`${c.it.item}@${c.p.id}`))
  while (out.length < count) {
    const free = all.filter((c) => ![...kept, ...out].some((s) => s.item === c.it.item || crowd(s.at, c.p.at)))
    const top = free.map((c) => ({ ...c, v: c.v + 0.08 * c.it.layers.filter((l) => !layers.has(l)).length })).sort((a, b) => b.v - a.v || a.it.item - b.it.item)[0]
    if (!top) break
    top.it.layers.forEach((l) => layers.add(l))
    out.push({ key: `${top.it.item}@${top.p.id}`, item: top.it.item, at: top.p.at, by: 'us' })
  }
  return out
}
/** the name of the street beside a point */
export function streetBy(at: P2, plan: Plan): string | null {
  let [best, name]: [number, string | null] = [35, null]
  for (const s of plan.base.streets) for (let i = 1; s.name && i < s.line.length; i++) {
    const d = toPiece(at, s.line[i - 1], s.line[i])
    if (d < best) [best, name] = [d, s.name]
  }
  return name
}

// ---------- the whole choice, as an address and in this browser ----------
export type Choice = { asked: boolean; on: LayerId[]; gate: P2 | null; stands: Stand[] }
const two = (t: string): P2 | null => { const n = t.split('.').map(Number); return n.length === 2 && n.every((x) => Number.isFinite(x) && x >= -100 && x < 6000) ? (n as P2) : null }
export const wordsOf = (c: Choice) => [`l=${c.on.join(',')}`, c.gate && `g=${c.gate.map(Math.round).join('.')}`, c.stands.length && `s=${c.stands.map((s) => `${s.item}@${s.at.map(Math.round).join('.')}${s.by === 'us' ? '' : '!'}`).join(',')}`].filter(Boolean).join('&')
export function choiceOf(words: string): Choice {
  const q = new URLSearchParams(words)
  return {
    asked: true,
    on: (q.get('l') ?? '').split(',').filter(isLayer),
    gate: two(q.get('g') ?? ''),
    stands: (q.get('s') ?? '').split(',').slice(0, 40).flatMap((t, i) => {
      const [item, where] = t.replace('!', '').split('@')
      const at = two(where ?? '')
      return at && CATALOG.some((c) => c.item === +item) ? [{ key: `l${i}`, item: +item, at, by: t.endsWith('!') ? ('you' as const) : ('us' as const) }] : []
    }),
  }
}
