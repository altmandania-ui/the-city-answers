// Every point the route map marks, as a place on the knowledge map, with the catalog items that belong there.
// Nothing is placed by taste. Two rules only:
//   stated: the material puts the item there (the map's own א code tag, or the item is named for the place)
//   same kind: the map's legend says the place is the same kind of place as where the material puts the item
//              (a crossing, an active construction site, a turn of the walking flow, a place to stay and gather, a drop-off)
// One more rule holds on the school maps only, and it is ours, not the material's (setPlaces below): a long stretch of the walk
// with no business is the kind of place of the resident's window and niche (5, 9).
// Every kind is measured from the map itself (public/maps/route.svg and src/maps/mapData.ts); the measurements are below.
import { routeMap } from '../maps/mapData'
import { TREES, PLAYGROUNDS, GARDENS, KINDERGARTENS } from './assets'
import { catalogItems, itemsForCode } from '../catalog/catalogData'

// ---------- the stations, on the map ----------
// door: the ground point of tag א2 (the figure at the turn, sq3), where she comes out of the house to the street
// tama: the note "אתרי בנייה פעילים" (links.ts names it for this station)
// crossing: the ground point of tag א5 (the hopscotch at the crossing, sq10)
// gate: the note "שער בית הספר" (links.ts names it for this station)
// A tag stands on a stem: its point on the ground is 27 right and 58 down from its top-left (mapData: 54×32 tag, stem 26).
const tagGround = (label: string): [number, number] => {
  const t = routeMap.tags.find((x) => x.label === label)!
  return [t.at[0] + 27, t.at[1] + 58]
}
const calloutDot = (title: string): [number, number] => {
  const c = routeMap.callouts.find((x) => x.title === title)!
  return [c.dot[0], c.dot[1]]
}
export let STATION_AT: Record<string, [number, number]> = {
  door: tagGround('א2'),
  tama: calloutDot('אתרי בנייה פעילים'),
  crossing: tagGround('א5'),
  gate: calloutDot('שער בית הספר'),
  // stone-fence: the material gives it no place (data.json mapPosition null, links.ts GAPS, and the map draws no public garden on
  // the street). The board's order puts it after 2 and before 4, so it stands on the street half way between their feet, marked unknown.
  'stone-fence': (() => {
    const C = [1329.69, 1445.06]
    const J = [2411.59, 2110.16]
    const t = (p: [number, number]) => ((p[0] - C[0]) * (J[0] - C[0]) + (p[1] - C[1]) * (J[1] - C[1])) / ((J[0] - C[0]) ** 2 + (J[1] - C[1]) ** 2)
    const m = (t(calloutDot('אתרי בנייה פעילים')) + t(tagGround('א5'))) / 2
    return [C[0] + (J[0] - C[0]) * m, C[1] + (J[1] - C[1]) * m] as [number, number]
  })(),
}
/** stations the material does not place on the map */
export let UNPLACED = ['stone-fence']
/** every tag's ground point, by code (the first tag of each code) */
export const CODE_GROUND = Object.fromEntries(routeMap.tags.map((t) => [t.label, [t.at[0] + 27, t.at[1] + 58]])) as Record<string, [number, number]>

// ---------- measured from route.svg ----------
/** places to stay and gather: the soft round patches (fill #C96A35, opacity 0.13), their centres */
const GATHERING: [number, number][] = [[2666, 1453], [2957, 1656], [1357, 1496], [3365, 1672], [969, 1799], [537, 1413], [2444, 2063], [3056, 2816]]
/** active construction sites: the cranes (stroke #C96A35, width 2), the foot of each mast */
const CRANES: [number, number][] = [
  [2810, 485], [4081, 972], [2018, 982], [4327, 1322], [1056, 1447], [2125, 1632], [105, 1949], [1996, 2075], [338, 2188], [2201, 2198], [4143, 2397], [2200, 2441], [2717, 2732], [305, 2781],
]
/** the main walking flow (stroke #C96A35, width 4.624), its polylines */
const FLOW: [number, number][][] = [
  [[1329.69, 1445.06], [2111.69, 654.164], [1529.29, 437.364], [310.893, 1495.86], [925.093, 1838.16], [1329.69, 1445.06]],
  [[3296.69, 2654.26], [2411.59, 2110.16], [1329.69, 1445.06]],
  [[2411.59, 2110.16], [2839.39, 2371.66], [3666.69, 1243.46], [4401.59, 1518.16]],
  [[4724.29, 1049.76], [4401.59, 1518.16], [3296.69, 2654.26]],
  [[3296.69, 2654.26], [2913.69, 3055.96]],
]
/** turns: vertices of the flow where the walker changes direction by more than 20° (computed, not chosen) */
const TURNS: [number, number][] = (() => {
  const key = (p: [number, number]) => `${Math.round(p[0])},${Math.round(p[1])}`
  const dirs = new Map<string, { p: [number, number]; a: number[] }>()
  for (const line of FLOW)
    for (let i = 0; i < line.length; i++)
      for (const j of [i - 1, i + 1]) {
        const q = line[j]
        if (!q) continue
        const p = line[i]
        const e = dirs.get(key(p)) ?? { p, a: [] }
        e.a.push(Math.atan2(q[1] - p[1], q[0] - p[0]))
        dirs.set(key(p), e)
      }
  const out: [number, number][] = []
  for (const { p, a } of dirs.values()) {
    if (a.length < 2) continue
    // a straight pass-through is two directions 180° apart; anything else is a turn or a junction
    const straight = a.length === 2 && Math.abs(Math.abs(a[0] - a[1]) - Math.PI) < (20 * Math.PI) / 180
    if (!straight) out.push(p)
  }
  return out
})()

// ---------- kinds of place, and where the material puts each item ----------
export const KIND = {
  crossing: 'מעבר חצייה',
  construction: 'אתר בנייה פעיל',
  turn: 'פנייה בזרם ההליכה',
  gathering: 'מקום שהייה והתכנסות',
  dropoff: 'הורדה מרכב',
  shop: 'חנות',
  garden: 'גינה',
  shade: 'עץ גדול',
  kinder: 'גן ילדים',
  // a stretch of the walk with no business beside it (the school maps; scripts/sheets/build_ours.py)
  quiet: 'קטע בלי עסק',
} as const
export type Kind = keyof typeof KIND
/** the one kind of place each item belongs to, and the evidence in the material */
export const ITEM_KIND: Record<number, { kind: Kind; evidence: string }> = {
  1: { kind: 'crossing', evidence: 'משבצת 14 בתחנת המעבר: "קופצים בקלאס", ובמפה קוד א5 במעבר' },
  3: { kind: 'construction', evidence: 'קוד א4 בכיתוב: "גדר אתר הבנייה הופכת לחלון"' },
  7: { kind: 'construction', evidence: 'קוד א4 בכיתוב: גדר של אתר בנייה' },
  4: { kind: 'turn', evidence: 'משבצת 4: "בפנייה מחכה דמות בגובה 1.1 מ׳"' },
  11: { kind: 'gathering', evidence: 'שם הפריט "נקודת שהייה", ובמקרא של המפה: "מקום שהייה והתכנסות"' },
  10: { kind: 'dropoff', evidence: 'שם הפריט "פינת המתנה למלווים": המבוגרים מגיעים במקום שבו מורידים מרכב' },
}
// items 2, 5, 9 (tags א1, א3) and 6, 8, 12 (the gate) stand only where the material puts them

export type Place = {
  id: string
  kind: 'callout' | 'crossing' | 'tag' | 'risk' | 'site' | 'gather' | 'turn' | 'tree' | 'playground' | 'garden' | 'kinder'
    // the signs of Aya's school maps that the route map does not have
    | 'light' | 'bus' | 'danger' | 'measure'
    // read from the city's list of businesses along a school's walk: a shop on it, a long stretch with none
    | 'shop' | 'gap'
  title: string
  body?: string
  /** the ground point in the route map's frame units */
  at: [number, number]
  /** stated in the material */
  items: number[]
  /** the kinds of place this is, by the map's legend */
  kinds: Kind[]
  /** items whose kind this place is (same kind as where the material puts them) */
  maybe: number[]
}
// What each item needs to stand on, from where the material places it (DesignOptions.tsx SPOT): a wall or building front,
// the sidewalk paving, a crossing, a construction fence, a turn, a gathering place, a drop-off, the school gate.
// Every place on the map lies on a street, so it has building fronts and sidewalk; the rest come from the map's legend.
/** big trees (canopy 200 m² and more) within about 30 m of a point: 220 map units */
export const treesNear = (at: [number, number]) => TREES.filter((t) => Math.hypot(t.at[0] - at[0], t.at[1] - at[1]) < 220).length
export type Need = 'front' | 'sidewalk' | 'crossing' | 'site' | 'turn' | 'gather' | 'dropoff' | 'gate' | 'shop' | 'garden' | 'shade' | 'quiet'
export const NEED: Record<number, Need[]> = {
  1: ['crossing'], 2: ['sidewalk'], 3: ['site'], 4: ['turn'], 5: ['front'], 6: ['gate'], 7: ['site'], 8: ['gate'], 9: ['front'], 10: ['dropoff'], 11: ['gather', 'shade'], 12: ['gate'],
  // the board's answers that have no catalog item yet (BOARD_ITEMS)
  104: ['site'], 107: ['shop'], 108: ['garden'], 109: ['garden'], 111: ['crossing'],
}
/** answers on the board with no catalog item: numbered 100 + the square; layers from the square, place from the station */
export const BOARD_ITEMS: Record<number, { name: string; square: string; img: string; layers: string[]; station: string }> = {
  104: { name: 'מעבר מוגן לאורך הגדר', square: 'sq4', img: 'illustrations/tama-fence.responsive.svg', layers: ['safety'], station: 'tama' },
  107: { name: 'חנות שהיא תחנה', square: 'sq7', img: 'illustrations/shop-station.responsive.svg', layers: ['community'], station: 'tama' },
  108: { name: 'האבנים המנגנות', square: 'sq8', img: 'illustrations/stone-fence.responsive.svg', layers: ['sound', 'play'], station: 'stone-fence' },
  109: { name: 'דואר הגולות', square: 'sq9', img: 'illustrations/marble-mail.responsive.svg', layers: ['community', 'voice'], station: 'stone-fence' },
  111: { name: 'שיר השכונה במעבר', square: 'sq11', img: 'illustrations/hopscotch-crossing.responsive.svg', layers: ['sound'], station: 'crossing' },
}
const KIND_NEED: Record<Kind, Need[]> = { crossing: ['crossing'], construction: ['site'], turn: ['turn'], gathering: ['gather'], dropoff: ['dropoff'], shop: ['shop'], garden: ['garden', 'gather'], shade: ['shade'], kinder: ['gather'], quiet: ['quiet'] }
export const offersOf = (p: Omit<Place, 'maybe'>): Need[] =>
  p.kind === 'risk' ? [] : ['front', 'sidewalk', ...p.kinds.flatMap((k) => KIND_NEED[k]), ...(treesNear(p.at) ? (['shade'] as Need[]) : []), ...(p.title === 'שער בית הספר' ? (['gate'] as Need[]) : [])]
/** items that could stand here: everything whose need the place offers; the ones for this kind of place first */
const fits = (p: Omit<Place, 'maybe'>) => {
  const offer = offersOf(p)
  const specific = (n: number) => (NEED[n].every((x) => x === 'front' || x === 'sidewalk') ? 1 : 0)
  return Object.keys(NEED)
    .map(Number)
    // every need of the item that says what kind of place it is must be met here (a sidewalk alone is no reason); one source of truth
    // for the map rings, the filters, the place panel and the item panel (Dania, 9.12.2026: "where is the logic in the data?")
    .filter((n) => {
      const kindNeeds = NEED[n].filter((x) => x !== 'front' && x !== 'sidewalk')
      return kindNeeds.length > 0 && kindNeeds.every((x) => offer.includes(x)) && !p.items.includes(n)
    })
    .sort((a, b) => specific(a) - specific(b) || a - b)
}
const mk = (p: Omit<Place, 'maybe'>): Place => ({ ...p, maybe: fits(p) })
const near = (a: [number, number], b: [number, number], r: number) => Math.hypot(a[0] - b[0], a[1] - b[1]) < r
const stationNear = (p: [number, number]) => Object.values(STATION_AT).some((s) => near(s, p, 90))

const CALLOUT_KINDS: Record<string, Kind[]> = { 'אתרי בנייה פעילים': ['construction'], 'הורדה מרכב': ['dropoff'], 'am:pm': ['shop'], 'מכולת שכונתית': ['shop'], 'ספר שכונתי': ['shop'], 'גינה שכונתית פרטית': ['garden'], 'גינת משחקים קטנה': ['garden'] }
const STATED: Record<string, number[]> = { 'שער בית הספר': [12, 8, 6] }
const callouts = routeMap.callouts.filter((c) => c.title !== 'נקודות סיכון')
/** each gathering patch belongs to the one note nearest to it (within 260), and each note to at most one patch: the closest pairs first */
const patchOf = (() => {
  const pairs = GATHERING.flatMap((g, gi) => callouts.map((c, ci) => ({ gi, ci, d: Math.hypot(g[0] - c.dot[0], g[1] - c.dot[1]) }))).filter((p) => p.d < 260).sort((a, b) => a.d - b.d)
  const byCallout = new Map<number, number>()
  const used = new Set<number>()
  for (const p of pairs) if (!used.has(p.gi) && !byCallout.has(p.ci)) (byCallout.set(p.ci, p.gi), used.add(p.gi))
  return { byCallout, used }
})()
const calloutKinds = (title: string, ci: number): Kind[] => [...(CALLOUT_KINDS[title] ?? []), ...(patchOf.byCallout.has(ci) ? (['gathering'] as Kind[]) : [])]

export let PLACES: Place[] = [
  ...callouts.map((c, i) => mk({ id: `c${i}`, kind: 'callout', title: c.title, body: c.body, at: [c.dot[0], c.dot[1]], items: STATED[c.title] ?? [], kinds: calloutKinds(c.title, i) })),
  // gathering patches that no note names
  ...GATHERING.filter((_, gi) => !patchOf.used.has(gi)).map((g, i) =>
    mk({ id: `g${i}`, kind: 'gather', title: KIND.gathering, at: g, items: [], kinds: ['gathering'] }),
  ),
  ...CRANES.filter((c) => !stationNear(c)).map((c, i) => mk({ id: `s${i}`, kind: 'site', title: KIND.construction, at: c, items: [], kinds: ['construction'] })),
  ...TURNS.map((t, i) => mk({ id: `u${i}`, kind: 'turn', title: KIND.turn, at: t, items: [], kinds: ['turn'] })),
  ...routeMap.crossings.map((c) => mk({ id: `x${c.n}`, kind: 'crossing', title: `מעבר חצייה ${c.n}`, at: [c.at[0] + 20, c.at[1] + 20], items: [], kinds: ['crossing'] })),
  ...routeMap.tags
    .map((t, i) => mk({ id: `t${i}`, kind: 'tag', title: t.label, at: [t.at[0] + 27, t.at[1] + 58], items: itemsForCode(t.label).map((x) => x.n), kinds: t.label === 'א4' ? ['construction'] : [] }))
    .filter((p) => !stationNear(p.at)),
  // what the street already has (assets.ts), where no note of the map stands already
  ...PLAYGROUNDS.filter((g) => !callouts.some((c) => near(g.at, [c.dot[0], c.dot[1]], 160))).map((g, i) =>
    mk({ id: `pg${i}`, kind: 'playground', title: `גן משחקים ${g.name}`, body: g.equipment || undefined, at: g.at, items: [], kinds: ['garden'] }),
  ),
  ...GARDENS.filter((g) => !callouts.some((c) => near(g.at, [c.dot[0], c.dot[1]], 160)) && !PLAYGROUNDS.some((q) => near(g.at, q.at, 160))).map((g, i) =>
    mk({ id: `gd${i}`, kind: 'garden', title: `גינת ${g.name}`, body: `${g.m2} מ״ר, גן ציבורי`, at: g.at, items: [], kinds: ['garden'] }),
  ),
  ...KINDERGARTENS.map((k, i) => mk({ id: `kg${i}`, kind: 'kinder', title: k.names.length > 1 ? `גני ילדים (${k.names.length})` : k.names[0], at: k.at, items: [], kinds: ['kinder'] })),
  ...routeMap.risks.map((r, i) => mk({ id: `r${i}`, kind: 'risk', title: 'נקודת סיכון', body: routeMap.callouts.find((c) => c.title === 'נקודות סיכון')?.body, at: [r[0] + 15, r[1] + 56], items: [], kinds: [] })),
]

export const placeOf = (id: string) => PLACES.find((p) => p.id === id)
/** every place where a catalog item stands (stated) or could stand (same kind) */
/** why an item is proposed at a place: the kind of place it needs (by the material) that this place is too. Any sidewalk is no
    reason, so an item that only needs a sidewalk is proposed nowhere else (Dania, 9.12.2026: "not clear why these places") */
export const reasonOf = (n: number, p: Place): Need | null => (NEED[n] ?? []).find((x) => x !== 'front' && x !== 'sidewalk' && offersOf(p).includes(x)) ?? null
export const placesOfItem = (n: number) => ({ stated: PLACES.filter((p) => p.items.includes(n)), maybe: PLACES.filter((p) => p.maybe.includes(n)) })
/** the 8 layers an item set gives: 'stated' (from the board), 'proposed' (by the layer's definition), or nothing */
export type Cover = 'stated' | 'proposed' | null
export const coverage = (items: number[], layerIds: string[]): Record<string, Cover> => {
  const out: Record<string, Cover> = Object.fromEntries(layerIds.map((l) => [l, null]))
  for (const n of items) {
    const stated = BOARD_ITEMS[n] ? BOARD_ITEMS[n].layers : itemLayerMap(n).board
    const prop = BOARD_ITEMS[n] ? [] : itemLayerMap(n).byDefinition.map((x) => x.layer)
    for (const l of prop) if (l in out && !out[l]) out[l] = 'proposed'
    for (const l of stated) if (l in out) out[l] = 'stated'
  }
  return out
}
export const itemName = (n: number) => BOARD_ITEMS[n]?.name ?? catalogItems.find((c) => c.n === n)?.name ?? ''
export const itemImg = (n: number) => BOARD_ITEMS[n]?.img ?? `catalog/${n}.svg`

// ---------- the layers of the catalog ----------
// Every item, its layers, from two sources:
//   board: the item answers a board square (src/web/links.ts), and the square names its layers (data.json layerIds)
//   byDefinition: a proposal, reading the layer's own definition ("מה העיר עושה" and its ideas in data.json) against the item
import { cells, type SquareCell } from '../data'
import { STATION_LINKS } from './links'

const squareLayers = (id: string) => (cells.find((c) => c.kind === 'square' && (c as SquareCell).id === id) as SquareCell | undefined)?.layerIds ?? []
const fromBoard: Record<number, string[]> = {}
for (const st of STATION_LINKS)
  for (const b of st.bySquare)
    for (const n of b.items) fromBoard[n] = [...new Set([...(fromBoard[n] ?? []), ...squareLayers(b.square)])]

/** proposal, by the layers' definitions: the layer, and why (the phrase of the definition it meets) */
const BY_DEFINITION: Record<number, [string, string][]> = {
  1: [],
  2: [['sound', 'צליל ממגע בלבד: כל צעד מנגן תו']],
  3: [['time', 'אתר בנייה הוא שינוי זמני, והגדר שומרת את השכבות'], ['community', 'ספרייה שהשכנים ממלאים']],
  4: [],
  5: [['community', 'דייר שבוחר להיות תחנה מוכרת']],
  6: [['safety', 'מקום לחכות מחוץ לכביש, ליד השער'], ['time', 'חלון הבוקר שבו השער נסגר']],
  7: [['time', 'אתר בנייה הוא שינוי זמני, והגדר שומרת את השכבות']],
  8: [],
  9: [['community', 'דייר שבוחר להיות תחנה מוכרת']],
  10: [['community', 'מבוגרים שמחכים יחד הם תחנה מוכרת'], ['safety', 'מבוגר נוכח ליד השער']],
  11: [['community', 'מקום שבו ילדים מתאספים ומבוגר מכיר אותם'], ['safety', 'נקודה ששומרת על הילדים בדרך'], ['play', 'קוביות עץ בגובה ילד']],
  12: [],
}

export type ItemLayers = { board: string[]; byDefinition: { layer: string; why: string }[] }
export const itemLayerMap = (n: number): ItemLayers => {
  const board = fromBoard[n] ?? []
  return { board, byDefinition: (BY_DEFINITION[n] ?? []).filter(([l]) => !board.includes(l)).map(([layer, why]) => ({ layer, why })) }
}
export const itemLayers = (n: number) => {
  if (BOARD_ITEMS[n]) return BOARD_ITEMS[n].layers
  const m = itemLayerMap(n)
  return [...m.board, ...m.byDefinition.map((x) => x.layer)]
}

/** the layers a place carries, from its items: stated items, and (proposal) items that could stand there */
export const placeLayers = (p: Place) => {
  const stated = [...new Set(p.items.flatMap(itemLayers))]
  return { stated, maybe: [...new Set(p.maybe.flatMap(itemLayers))].filter((l) => !stated.includes(l)) }
}

// ---------- another school's map ----------
/** a place of another school's map, with the items that fit it worked out by the same rule (fits) */
export const makePlace = mk
const ARNON = { stations: STATION_AT, unplaced: UNPLACED, places: PLACES }
/** puts another school's stations and places in ארנון's place; called with nothing, gives ארנון's back. Call setAssets first: a place's shade is read from the trees. */
/** true while the places are ארנון's own (its measured streets apply only then) */
export let OWN_MAP = true
export function setPlaces(w?: { stations: Record<string, [number, number]>; places: Omit<Place, 'maybe'>[] }) {
  OWN_MAP = !w
  // On a school's map the resident's window and niche (5, 9) have a kind of place of their own: a stretch of the walk with no
  // business, where no shop can be the familiar station and a resident can (their layer by definition: "דייר שבוחר להיות תחנה מוכרת").
  // ארנון's own map has no such place, so there they stay where the material puts them.
  NEED[5] = w ? ['front', 'quiet'] : ['front']
  NEED[9] = w ? ['front', 'quiet'] : ['front']
  STATION_AT = w?.stations ?? ARNON.stations
  UNPLACED = w ? [] : ARNON.unplaced
  PLACES = w ? w.places.map(mk) : ARNON.places
}
