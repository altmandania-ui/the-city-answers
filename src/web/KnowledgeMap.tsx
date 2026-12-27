import { LayerSwitches } from '../components/LayerSwitches'
import type { ReactElement } from 'react'
// מפת הידע: the whole project in one drawing, in one space.
// Two positions of the same drawing, and a continuous motion between them:
//   "על המפה"        the whole city map, flat. The girl walks the route through the stations; each station carries a rosette
//                    of the eight layers (a full dot where the layer exists there).
//   "שכבות מורמות"   the layers lift off the map as planes drawn in the map's own ground axes, measured from its building edges
//                    (44° and 150°); each station becomes a core through the planes, with a lens of its catalog objects on top.
// The motion is one parameter t (0 = flat, 1 = lifted): scale, position, plane height and every mark follow it.
// What connects the layers is computed from the squares: a co-occurrence matrix (how many stations hold both layers, and
// whether one square holds both). A cell draws the route that links the two layers.
// The walk follows the route drawn on the map itself (the orange line in route.svg): each station is joined to it at its
// foot point on the street, so nothing cuts through a block.
// A click opens, in place, what the project holds about that part; hovering only lights the drawing. Nothing leaves the page.
// Every link comes from src/web/links.ts and the data.
import { createPortal } from 'react-dom'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent as RMouseEvent } from 'react'
import { cells, data, type SquareCell } from '../data'
import { layerColours } from '../theme'
import { catalogItems } from '../catalog/catalogData'
import { STATION_LINKS } from './links'
import { routeMap } from '../maps/mapData'
import { LayerGlyph } from './glyphs'
import { DIMS, WHERE, fitAt } from './fit'
import { itemLayers, itemName, itemImg, BOARD_ITEMS, NEED, treesNear, reasonOf, offersOf, coverage, type Need } from './places'
import { TREES, CANOPIES, SHADE, GARDENS, PLAYGROUNDS, KINDERGARTENS, SUN_SHADE, SIDEWALK_LINE, SHADE_INDEX, WALK_TIMES, setAssets, type Assets } from './assets'
import { EXISTING, ASSET_INFO, type AssetId } from './existing'
import { UNITS_PER_METRE_WALK, WALK_WIDTH, CROSSING_WIDTH, CROSSING_ENDS, WALK_EDGES, PLATES, PLATES_LENGTH, GATE_LINE, FAR_SIDE, EXTENSION } from './streets'
import { PLACES, placeOf, placesOfItem, placeLayers, itemLayerMap, STATION_AT, UNPLACED, setPlaces, makePlace, type Place } from './places'
import { EMPTY_FRAME } from '../find/FindMap'
import { MOVED } from '../find/aya'
import { ROUTE_FIT, SCHOOL_ID, place as placeOnFit, planFit, useWays, type Fit } from '../ways/data'
import { LampPosts, setLampsOn, useLamps, useLampsOn } from '../ways/Lamps'
import { ALL, Crossings, NamedShop, Sidewalks, WaysKey } from '../ways/Ways'

const INK = '#5B5752'
const RED = '#c4473a' // the map's own red (mapData mapInk.red)
/** the strip under the map, as on the city map page */
let STRIP = 8 // under the plate of the map: on a wide screen the legend of the sidewalks and the crossings stands there
const PAPER = '#fdfaeb'
// the drawing's own size. On a wide screen it is one plate of 1440 × 900: the map on the left, the text panel on the right.
// On a phone the plate is the map alone, as wide as the screen and one unit to a pixel (so every button keeps its finger size),
// and the text panel is an ordinary block under it (see layout()).
let W = 1440
let H = 900
let PHONE = false
let MAP_W = 4768
let MAP_H = 2960
/** the height of map that fills the drawing when flat: ארנון's whole map; every other school is drawn at the same scale */
const VIEW_H = 2960
// station points in the route map's frame units (the map's own markings)
// station points in the route map's frame units, measured from the map's own marks (see places.ts STATION_AT)
let PT: Record<string, [number, number]> = STATION_AT
const ARNON_ORDER: readonly string[] = ['door', 'tama', 'stone-fence', 'crossing', 'gate']
let ORDER: readonly string[] = ARNON_ORDER

/** Another school's neighbourhood, for the same map: everything the drawing reads that is ארנון's own.
 *  Built from Aya's map of that school (src/sheets/worlds.ts). What a school has no material for (board squares,
 *  street drawings, the sun-and-shade survey) is simply absent there; nothing is made up for it. */
export type World = {
  slug: string
  title: string
  lead: string
  size: [number, number]
  /** the map's drawing: its ground and its buildings, in the frame's units */
  base: { href: string; x: number; y: number; w: number; h: number }[]
  stations: { id: string; name: string; at: [number, number] }[]
  /** the walk to the gate, on the route Aya drew, and where each station stands on it */
  walk: [number, number][]
  stopAt: Record<string, number>
  streets: { name: string; at: [number, number]; w: number; rot: number }[]
  /** Aya's own layers of the map (shade, noise, accidents…), each a drawing that can be switched on over the city */
  /** what of her drawing never leaves the map: the gate and its label */
  fixed: string[]
  /** everything else that lies over the plain map, each with its own switch: the walk, her lines (routes, rings, plot boundary),
   *  her marks kind by kind (key 'k:<kind>': the map draws those itself, as places), her layers. `files` are drawn while it is on. */
  switches: { key: string; group: 'lines' | 'marks' | 'layers' | 'ours'; label: string; sign?: string; files: { href: string; under?: boolean }[] }[]
  /** her own figures of gardens and kindergartens near the gate, and the words she heads them with */
  figures: { head: string; list: { label: string; value: string }[] }
  places: Omit<Place, 'maybe'>[]
  assets: Assets
}
let SCHOOL: World | null = null
/** the address every view of the map starts with: #web for ארנון, #web/<school> for another school */
let LINK = '#web'
/** the city under everything: ארנון's route map, or the school's ground and buildings */
function Base({ x, y, k = 1, opacity, style }: { x?: number; y?: number; k?: number; opacity?: number; style?: React.CSSProperties }) {
  if (!SCHOOL) return <image href="maps/route.svg" x={x} y={y} width={k === 1 && x === undefined ? MAP_W : MAP_W * k} height={k === 1 && x === undefined ? MAP_H : MAP_H * k} opacity={opacity} style={style} />
  return (
    <>
      {SCHOOL.base.map((b) => (
        <image key={b.href} href={b.href} x={(x ?? 0) + b.x * k} y={(y ?? 0) + b.y * k} width={b.w * k} height={b.h * k} opacity={opacity} style={style} />
      ))}
    </>
  )
}

/** the grocery and the barber north of ארנון, in metres from the school (public/ways/30015.json): its map opens with them in view */
const ARNON_SHOPS_AT: P2[] = [[60, -87], [86, -152]]
/** from metres around the school to this map: ארנון's walk is Aya's turned drawing, a school's map only lies flat (find/aya.tsx MOVED) */
const waysFit = (): Fit => {
  if (!SCHOOL) return ROUTE_FIT
  const [dx, dy] = MOVED[SCHOOL.slug]
  const p = planFit(EMPTY_FRAME.width, EMPTY_FRAME.height, EMPTY_FRAME.unitsPerMetre, EMPTY_FRAME.squash)
  return { ...p, e: p.e - dx, f: p.f - dy }
}
type Mode = 'flat' | 'lifted' | 'spread'
type Sel =
  | { kind: 'intro' }
  | { kind: 'layer'; id: string }
  | { kind: 'station'; id: string }
  | { kind: 'band'; station: string; layer: string }
  | { kind: 'item'; n: number }
  | { kind: 'pair'; a: string; b: string }
  | { kind: 'place'; id: string }
  | { kind: 'trees' }
  | { kind: 'gardens' }
  | { kind: 'chance'; asset: AssetId; i: number }

const ARNON_SQUARES = cells.flatMap((c, i) => (c.kind === 'square' ? [{ c: c as SquareCell, i }] : []))
let squares = ARNON_SQUARES
/** on the map, short names: 'מקומות של הסבר' is too long for the legend (Dania, 9.12.2026); the board keeps Aya's full name */
const SHORT_NAME: Record<string, string> = { explanation: 'הסבר' }
const LAYERS = data.layers.map((l) => (SHORT_NAME[l.id] ? { ...l, name: SHORT_NAME[l.id] } : l))
/** the stations of the neighbourhood shown, in their order */
const stationsNow = (): { id: string; name: string; today?: string; childExperience?: string }[] => (SCHOOL ? SCHOOL.stations : data.stations)
const stationName = (id: string) => stationsNow().find((s) => s.id === id)?.name ?? id
/** a school's station as a place: Aya's mark it stands on (the nearest of its kind), or the gate */
const stationPlace = (id: string): Place => {
  const kind = id.replace(/-\d+$/, '')
  const at = PT[id]
  const near = PLACES.filter((q) => q.kind === kind && Math.hypot(q.at[0] - at[0], q.at[1] - at[1]) < 120).sort((a, b) => Math.hypot(a.at[0] - at[0], a.at[1] - at[1]) - Math.hypot(b.at[0] - at[0], b.at[1] - at[1]))[0]
  return near ?? makePlace({ id, kind: 'callout', title: stationName(id), at, items: [], kinds: [] })
}
/** the catalog items made for the kind of place a school's station is (not the ones that fit any sidewalk) */
const ownItems = (pl: Place) => [...pl.items, ...pl.maybe.filter((n) => !NEED[n]?.every((x) => x === 'front' || x === 'sidewalk'))]
// ארנון: the items the board's squares put at the station. Another school has no board: the items that fit its station's kind of place.
const itemsOf = (st: string) => (SCHOOL ? ownItems(stationPlace(st)) : STATION_LINKS.find((s) => s.stationId === st)?.bySquare.flatMap((b) => b.items) ?? [])
// ארנון: the board's squares of that layer at the station. Another school: whether an item that fits the station gives that layer (a proposal, by the same rule as any place).
const count = (st: string, layer: string) => (SCHOOL ? (ringTypes(stationPlace(st)).includes(layer) ? 1 : 0) : squares.filter(({ c }) => c.stationId === st && c.layerIds.includes(layer)).length)
const vignetteOf = (st: string) => {
  if (SCHOOL) return null
  for (const c of cells) if (c.kind === 'station' && c.stationId === st && c.vignette) return c.vignette
  return null
}
// the mathematics: where two layers meet
const meetAt = (a: string, b: string): string[] => ORDER.filter((s) => count(s, a) > 0 && count(s, b) > 0)
const sameSquare = (a: string, b: string) => squares.filter(({ c }) => c.layerIds.includes(a) && c.layerIds.includes(b))

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** the station types (layers) that can stand at a place: the layers of the items the material puts there or that fit its kind */
/** for the ring on the map: only the items made for this kind of place (not the ones that fit any building front or sidewalk) */
const ringTypes = (pl: Place) => {
  const own = [...pl.items, ...pl.maybe.filter((n) => !NEED[n]?.every((x) => x === 'front' || x === 'sidewalk'))]
  return LAYERS.map((l) => l.id).filter((id) => own.some((n) => itemLayers(n).includes(id)))
}
/** a ring of coloured arcs, one for each type */
const typeRing = (x: number, y: number, r: number, ids: string[]) =>
  ids.map((id, i) => {
    const a0 = -Math.PI / 2 + (i / ids.length) * Math.PI * 2 + 0.12
    const a1 = -Math.PI / 2 + ((i + 1) / ids.length) * Math.PI * 2 - 0.12
    const big = a1 - a0 > Math.PI ? 1 : 0
    const d = ids.length === 1 ? `M${x - r},${y} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0` : `M${x + r * Math.cos(a0)},${y + r * Math.sin(a0)} A${r},${r} 0 ${big},1 ${x + r * Math.cos(a1)},${y + r * Math.sin(a1)}`
    return <path key={id} d={d} fill="none" stroke={layerColours[id]} strokeWidth={4} strokeLinecap="butt" />
  })
/** the signs of the switches of another school's map: her lines and her marks as her legend draws them */
function SwitchSign({ k, sign }: { k: string; sign?: string }) {
  if (sign) return <img src={sign} alt="" width={20} height={16} style={{ objectFit: 'contain' }} />
  const ours: Record<string, ReactElement> = {
    'k:gap': <line x1="2" y1="8" x2="20" y2="8" stroke="#2F2C2A" strokeWidth="1.6" strokeDasharray="4 2.6" />,
    'k:shop': <path d="M5,7 H17 V14 H5 Z M4,7 L6,2 H16 L18,7" fill="#fff" stroke="#2F2C2A" strokeWidth="1.2" strokeLinejoin="round" />,
    'o:fastcross': <circle cx="11" cy="8" r="5.6" fill="none" stroke="#C4473A" strokeWidth="1.8" />,
    'o:business': <circle cx="11" cy="8" r="5" fill="#1F7A7A" stroke="#fff" strokeWidth="1.2" />,
    'o:closed': <circle cx="11" cy="8" r="4.4" fill="#fff" stroke="#1F7A7A" strokeWidth="1.8" />,
    'o:night': <rect x="3" y="2.5" width="16" height="11" fill="#7A4E9A" fillOpacity="0.12" stroke="#7A4E9A" strokeWidth="1.4" strokeDasharray="4 2.5" />,
    'o:police': <rect x="6" y="3" width="10" height="10" rx="2" fill="#27407A" stroke="#fff" strokeWidth="1.2" />,
  }
  if (ours[k]) return <svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true">{ours[k]}</svg>
  const inner =
    k === 'walk' ? <><line x1="1" y1="8" x2="21" y2="8" stroke="#C96A35" strokeWidth="3" /><circle cx="11" cy="8" r="4.2" fill={INK} stroke="#fff" /></>
    : k === 'routes' ? <><line x1="1" y1="5" x2="21" y2="5" stroke="#C96A35" strokeWidth="3.4" /><line x1="1" y1="12" x2="21" y2="12" stroke="#C96A35" strokeWidth="1" /></>
    : k === 'rings' ? <><circle cx="11" cy="14" r="11" fill="none" stroke="#6F7F98" strokeWidth="1.2" /><circle cx="11" cy="14" r="6" fill="none" stroke="#6F7F98" strokeWidth="1.2" /></>
    : k === 'boundary' ? <rect x="3" y="3" width="16" height="10" fill="rgba(47,58,74,0.05)" stroke="#2F3A4A" strokeWidth="1.6" strokeDasharray="4 2" />
    : k === 'canopies' ? <path d="M2,10 C4,3 12,1 18,5 C22,9 16,15 9,14 C4,14 1,13 2,10 Z" fill="#DCE7DA" stroke="#B9C8BE" />
    : k === 'k:risk' ? <circle cx="11" cy="8" r="6" fill="#C96A35" stroke="#fff" strokeWidth="1.5" />
    : k === 'k:crossing' ? <>{[5, 8.5, 12, 15.5].map((x) => <rect key={x} x={x} y="3" width="2" height="10" fill="#2F2C2A" />)}</>
    : k === 'k:light' ? <circle cx="11" cy="8" r="3.4" fill="#2F2C2A" />
    : k === 'k:bus' ? <rect x="6" y="4" width="10" height="8" rx="1.5" fill="#fff" stroke="#6F675E" strokeWidth="1.4" />
    : k === 'k:playground' ? <circle cx="11" cy="8" r="6" fill="#E6EDE8" stroke="#7F9F78" strokeWidth="1.6" />
    : k === 'k:kinder' ? <circle cx="11" cy="8" r="5" fill="#fff" stroke="#56657D" strokeWidth="1.6" />
    : k === 'k:danger' ? <path d="M11,2 L17,12.5 L5,12.5 Z" fill="#fff" stroke="#2F2C2A" strokeWidth="1.3" strokeLinejoin="round" />
    : k === 'k:measure' ? <circle cx="11" cy="8" r="6" fill="#fff" stroke="#8492A6" strokeWidth="1.6" />
    : k === 'k:site' ? <rect x="5" y="3" width="12" height="10" fill="#f7d9d2" stroke={RED} strokeWidth="1.1" strokeDasharray="3 2" />
    : null
  return <svg width="22" height="16" aria-hidden="true">{inner}</svg>
}
/** another school's map opens as the plain map with the walk. Everything else that lies on it is one switch here, by name:
 *  her lines, her marks kind by kind, her layers. One press shows, one press hides; "הכול" and "ניקוי" do all at once. */
function Switches({ on, toggle, set }: { on: Set<string>; toggle: (key: string) => void; set: (s: Set<string>) => void }) {
  if (!SCHOOL) return null
  const all = SCHOOL.switches
  return (
    <div className="km-switches">
      <div className="km-switchall">
        <button type="button" onClick={() => set(new Set(all.map((w) => w.key)))} disabled={all.every((w) => on.has(w.key))}>הכול</button>
        <button type="button" onClick={() => set(new Set())} disabled={on.size === 0}>ניקוי</button>
      </div>
      {(['lines', 'marks', 'layers', 'ours'] as const).filter((group) => all.some((w) => w.group === group)).map((group) => (
        <ul key={group} className={`km-legendlist${group === 'ours' ? ' km-ours' : ''}`}>
          {/* our own layer, from the city's GIS: named apart, so it is never read as Aya's */}
          {group === 'ours' && <li className="km-ourshead">מי ברחוב</li>}
          {all.filter((w) => w.group === group).map((w) => (
            <li key={w.key}>
              <button type="button" className="km-filt" aria-pressed={on.has(w.key)} title={w.label} onClick={() => toggle(w.key)}>
                <SwitchSign k={w.key} sign={w.sign} />
                <span>{w.label}</span>
              </button>
            </li>
          ))}
        </ul>
      ))}
    </div>
  )
}
/** opens what the map holds about an item: a catalog item has its own panel; an answer of the board opens the station of ארנון's
 *  board it belongs to, and so opens nothing on another school's map */
const openItem = (n: number, onSel: (s: Sel) => void) => {
  if (!BOARD_ITEMS[n]) onSel({ kind: 'item', n })
  else if (!SCHOOL) onSel({ kind: 'station', id: BOARD_ITEMS[n].station })
}
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

// ---------- geometry ----------
let PANEL_X = 1010
function useFrames() {
  return useMemo(() => {
    const rad = Math.PI / 180
    const u = [Math.cos(44 * rad), -Math.sin(44 * rad)]
    const v = [Math.cos(150 * rad), -Math.sin(150 * rad)]
    const det = u[0] * v[1] - u[1] * v[0]
    const ab = ([x, y]: [number, number]) => [(x * v[1] - y * v[0]) / det, (u[0] * y - u[1] * x) / det]
    const xy = (a: number, b: number): [number, number] => [a * u[0] + b * v[0], a * u[1] + b * v[1]]
    const A = ORDER.map((s) => ab(PT[s]))
    const m = 150
    const a0 = Math.min(...A.map((p) => p[0])) - m
    const a1 = Math.max(...A.map((p) => p[0])) + m
    const b0 = Math.min(...A.map((p) => p[1])) - m
    const b1 = Math.max(...A.map((p) => p[1])) + m
    const corners = [xy(a0, b0), xy(a1, b0), xy(a1, b1), xy(a0, b1)]
    const xs = corners.map((c) => c[0])
    const ys = corners.map((c) => c[1])
    // lifted: the route area fills the drawing, with room for eight planes and the lenses
    const STEP = PHONE ? 17 : 31
    const avail = H - STRIP - 20 - (PHONE ? 200 : 150) - 8 * STEP
    const k1 = Math.min(avail / (Math.max(...ys) - Math.min(...ys)), (PHONE ? W - 70 : W - 420) / (Math.max(...xs) - Math.min(...xs)))
    const ox1 = (W - (Math.max(...xs) - Math.min(...xs)) * k1) / 2 - Math.min(...xs) * k1 - (PHONE ? -20 : 190)
    const oy1 = H - STRIP - 20 - (Math.max(...ys) - Math.min(...ys)) * k1 - Math.min(...ys) * k1
    // flat: the map at full height, centred on the stations; its far sides run under the edges
    const k0 = (H - STRIP - 20) / VIEW_H
    // another school is centred on its whole walk, so the walk is all on the plate when the map opens
    const seen: P2[] = SCHOOL ? [...SCHOOL.walk, ...(SCHOOL.slug === 'school-arnon' ? ARNON_SHOPS_AT.map((p) => placeOnFit(waysFit(), p)) : [])] : ORDER.map((s) => PT[s])
    const cx = (Math.min(...seen.map((q) => q[0])) + Math.max(...seen.map((q) => q[0]))) / 2
    const fit = (o: number, size: number, room: number) => Math.max(room - size * k0, Math.min(0, o))
    const ox0 = SCHOOL ? fit((PANEL_X - 24) / 2 - cx * k0, MAP_W, PANEL_X - 30) : (PANEL_X - 24) / 2 - cx * k0 - (PHONE ? 0 : 62) // a little to the east, so the barber is in the picture as well as the am:pm
    // ארנון's map fills the height; a wider neighbourhood is centred on its stations
    const cy = (Math.min(...seen.map((q) => q[1])) + Math.max(...seen.map((q) => q[1]))) / 2
    const oy0 = SCHOOL ? fit((H - STRIP - 20) / 2 - cy * k0, MAP_H, H - STRIP - 12) : 10
    return { corners, STEP, k0, ox0, oy0, k1, ox1, oy1 }
  }, [])
}
type Frames = ReturnType<typeof useFrames>

/** the camera on the flat map: screen = base × z + (x, y) */
type Cam = { z: number; x: number; y: number }
const CAM0: Cam = { z: 1, x: 0, y: 0 }
let MAP_RIGHT = PANEL_X - 24
function frameAt(F: Frames, t: number, cam: Cam = CAM0) {
  const e = ease(t)
  const k = lerp(F.k0 * cam.z, F.k1, e)
  const ox = lerp(F.ox0 * cam.z + cam.x, F.ox1, e)
  const oy = lerp(F.oy0 * cam.z + cam.y, F.oy1, e)
  const STEP = F.STEP * e
  const S = (p: readonly number[]) => [ox + p[0] * k, oy + p[1] * k]
  const sc = F.corners.map((c) => S(c))
  const poly = (dy: number) => sc.map(([x, y]) => `${x.toFixed(1)},${(y - dy).toFixed(1)}`).join(' ')
  const pts = Object.fromEntries(ORDER.map((s) => [s, S(PT[s])])) as Record<string, number[]>
  const left = sc.reduce((a, b) => (b[0] < a[0] ? b : a))
  const front = sc.reduce((a, b) => (b[1] > a[1] ? b : a))
  const angle = (Math.atan2(front[1] - left[1], front[0] - left[0]) * 180) / Math.PI
  return { e, k, ox, oy, STEP, S, poly, pts, left, front, angle }
}

// lenses, laid out once for the lifted position, then carried with their station
function capsFor(F: Frames) {
  const f = frameAt(F, 1)
  const caps: Record<string, [number, number, number]> = {}
  for (const s of ORDER) {
    // one size for every lens: the door's four drawings no longer make it the biggest thing over the walk (Dania, 9.12.2026)
    const r = PHONE ? 34 : 52
    caps[s] = [f.pts[s][0], f.pts[s][1] - 8 * F.STEP - r - 34, r]
  }
  for (let it = 0; it < 200; it++)
    for (const a of ORDER)
      for (const b of ORDER) {
        if (a >= b) continue
        const P = caps[a]
        const Q = caps[b]
        const dx = Q[0] - P[0]
        const dy = Q[1] - P[1]
        const dist = Math.hypot(dx, dy) || 1
        const need = P[2] + Q[2] + 26
        if (dist < need) {
          const g = (need - dist) / 2 / dist
          P[0] -= dx * g
          Q[0] += dx * g
          P[1] -= dy * g * 0.3
          Q[1] += dy * g * 0.3
        }
      }
  // as offsets from the station point
  return Object.fromEntries(ORDER.map((s) => [s, [caps[s][0] - f.pts[s][0], caps[s][1] - f.pts[s][1], caps[s][2]]])) as Record<string, [number, number, number]>
}

// the walk, on the main walking flow drawn in route.svg (stroke #C96A35): the street from the corner to the school gate.
// She comes out of her door, steps onto the street, and walks one way: the building site, the crossing, the gate.
type P2 = [number, number]
const CORNER: P2 = [1329.69, 1445.06]
const JUNCTION: P2 = [2411.59, 2110.16]
const foot = (p: P2, a: P2, b: P2): P2 => {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy)
  return [a[0] + dx * t, a[1] + dy * t]
}
/** where each station meets the street, in the walk's order */
/** the hour the map shows sun and shade for (early August, the Israeli shade index's reference day); the walk home by default */
let HOUR = WALK_TIMES.from
const hourSubs = new Set<() => void>()
const useHour = () => {
  const [h, set] = useState(HOUR)
  useEffect(() => {
    const f = () => set(HOUR)
    hourSubs.add(f)
    return () => {
      hourSubs.delete(f)
    }
  }, [])
  return [h, (v: string) => ((HOUR = v), hourSubs.forEach((f) => f()))] as const
}
/** a sidewalk counts as shaded when more than half of it is in shade (as in the index) */
const SHADED = 0.5
const nearestStep = (pt: P2) => SHADE.reduce((bi, q, i) => (Math.hypot(q.at[0] - pt[0], q.at[1] - pt[1]) < Math.hypot(SHADE[bi].at[0] - pt[0], SHADE[bi].at[1] - pt[1]) ? i : bi), 0)
/** share of the child's sidewalk in shade at a point of the walk, at an hour */
// (the sun-and-shade survey is of ארנון's walk; in another school a point counts as shaded when one of Aya's big tree canopies is within 30 m of it)
const shadeAt = (pt: P2, hour = HOUR): number => (SHADE.length ? SUN_SHADE[hour].a[nearestStep(pt)] : nearestTree(pt) ? 1 : 0)
const sunGap = (hour: string) => {
  const v = SUN_SHADE[hour].a
  let best = { from: 0, to: -1 }
  let start = 0
  v.forEach((x, i) => {
    if (x > SHADED) start = i + 1
    else if (i - start > best.to - best.from) best = { from: start, to: i }
  })
  return { metres: (best.to - best.from + 1) * 3, mid: SHADE[Math.round((best.from + best.to) / 2)].at as P2 }
}
const shareOf = (hour: string, side: 'a' | 'b') => SUN_SHADE[hour][side].reduce((x, y) => x + y, 0) / SUN_SHADE[hour][side].length
/** items that keep a child standing or sitting a while: shade matters most for them */
const nearestTree = (pt: P2) => TREES.reduce<{ at: P2; d: number } | null>((a, t) => {
  const d = Math.hypot(t.at[0] - pt[0], t.at[1] - pt[1])
  return d < 220 && (!a || d < a.d) ? { at: t.at as P2, d } : a
}, null)
/** gardens and playgrounds: the nearest one to a point, in metres */
const NEAR_M = 60
let GREENS: { name: string; at: P2 }[] = []
const nearestGreen = (pt: P2) => {
  const b = GREENS.reduce((a, q) => (Math.hypot(q.at[0] - pt[0], q.at[1] - pt[1]) < Math.hypot(a.at[0] - pt[0], a.at[1] - pt[1]) ? q : a))
  return { ...b, m: Math.round(Math.hypot(b.at[0] - pt[0], b.at[1] - pt[1]) / UNITS_PER_METRE_WALK / 5) * 5 }
}
let FEET: Record<string, P2> = {}
/** the stretch of the flow she walks */
let ROUTE: P2[] = []
/** short steps from the street to each station point */
let SPURS: [P2, P2][] = []
/** door first, as on the board */
let WALK: P2[] = []
let STOP_AT: Record<string, number> = {}
let CUM: number[] = []
let WALK_LEN = 0
let DIST: Record<string, number> = {}
/** the stations in the order the walk meets them */
let WALK_ORDER: string[] = []
/** everything above, worked out again for the neighbourhood now shown */
function derive() {
  PT = STATION_AT
  squares = SCHOOL ? [] : ARNON_SQUARES
  MAP_W = SCHOOL ? SCHOOL.size[0] : 4768
  MAP_H = SCHOOL ? SCHOOL.size[1] : 2960
  LINK = SCHOOL ? `#web/${SCHOOL.slug}` : '#web'
  if (SCHOOL) {
    ORDER = SCHOOL.stations.map((x) => x.id)
    WALK = SCHOOL.walk
    STOP_AT = SCHOOL.stopAt
    FEET = Object.fromEntries(ORDER.map((id) => [id, WALK[STOP_AT[id]]]))
    ROUTE = WALK
    SPURS = []
  } else {
    ORDER = ARNON_ORDER
    const F_DOOR = foot(PT.door, CORNER, JUNCTION)
    const F_TAMA = foot(PT.tama, CORNER, JUNCTION)
    const F_CROSS = foot(PT.crossing, CORNER, JUNCTION)
    const F_STONE = PT['stone-fence']
    FEET = { door: F_DOOR, tama: F_TAMA, 'stone-fence': F_STONE, crossing: F_CROSS, gate: PT.gate }
    ROUTE = [F_DOOR, JUNCTION]
    SPURS = [[PT.door, F_DOOR], [PT.tama, F_TAMA], [PT.crossing, F_CROSS]]
    WALK = [PT.door, F_DOOR, F_TAMA, F_STONE, F_CROSS, PT.gate]
    STOP_AT = { door: 0, tama: 2, 'stone-fence': 3, crossing: 4, gate: 5 }
  }
  CUM = WALK.reduce<number[]>((acc, p, i) => [...acc, i === 0 ? 0 : acc[i - 1] + Math.hypot(p[0] - WALK[i - 1][0], p[1] - WALK[i - 1][1])], [])
  WALK_LEN = CUM[CUM.length - 1]
  DIST = Object.fromEntries(ORDER.map((id) => [id, CUM[STOP_AT[id]]]))
  WALK_ORDER = [...ORDER].sort((a, b) => DIST[a] - DIST[b])
  GREENS = [
    ...PLAYGROUNDS.map((q) => ({ name: `גן המשחקים ${q.name}`, at: q.at as P2 })),
    ...GARDENS.filter((g) => !PLAYGROUNDS.some((q) => Math.hypot(q.at[0] - g.at[0], q.at[1] - g.at[1]) < 160)).map((g) => ({ name: `גינת ${g.name}`, at: g.at as P2 })),
  ].filter((g, i, all) => all.findIndex((q) => q.name === g.name) === i)
  // Aya's maps mark the playgrounds without naming each one: every mark is its own, under her legend's word
  if (SCHOOL) GREENS = PLAYGROUNDS.map((q) => ({ name: 'גינת משחקים', at: q.at as P2 }))
}
derive()
/** shows another school's neighbourhood (or ארנון's, with null). Called before the map is drawn; the map is remounted for each. */
export function setWorld(w: World | null) {
  if (w === SCHOOL) return
  SCHOOL = w
  setAssets(w?.assets)
  setPlaces(w ? { stations: Object.fromEntries(w.stations.map((x) => [x.id, x.at])), places: w.places } : undefined)
  derive()
}
function walkPoint(d: number): P2 {
  for (let i = 1; i < WALK.length; i++) {
    if (d <= CUM[i]) {
      const f = (d - CUM[i - 1]) / (CUM[i] - CUM[i - 1] || 1)
      return [lerp(WALK[i - 1][0], WALK[i][0], f), lerp(WALK[i - 1][1], WALK[i][1], f)]
    }
  }
  return WALK[WALK.length - 1]
}
/** the part of the walk between two distances */
function walkSlice(d1: number, d2: number): P2[] {
  const out: P2[] = [walkPoint(d1)]
  for (let i = 0; i < WALK.length; i++) if (CUM[i] > d1 && CUM[i] < d2) out.push(WALK[i])
  out.push(walkPoint(d2))
  return out
}
/** the stretch of the walk that a set of stations spans */
const stretch = (stations: readonly string[]) => (stations.length > 1 ? walkSlice(Math.min(...stations.map((s) => DIST[s])), Math.max(...stations.map((s) => DIST[s]))) : [])

const R = 11

/** the map's edge, drawn as a pen would: four uneven corners (as .hand in styles.css), inset a little so the colour plate shows */
let HAND_PLATE = ''
const handPlate = () => {
  const x0 = 6, y0 = 8, x1 = PANEL_X - 30, y1 = H - STRIP - 12
  const [a, b, c, d] = [34, 12, 28, 16]
  return `M${x0 + a},${y0} C${(x0 + x1) / 2},${y0 - 3} ${x1 - b - 20},${y0 + 2} ${x1 - b},${y0} Q${x1},${y0} ${x1},${y0 + b} C${x1 + 2},${(y0 + y1) / 2} ${x1 - 2},${y1 - c - 30} ${x1},${y1 - c} Q${x1},${y1} ${x1 - c},${y1} C${(x0 + x1) / 2},${y1 + 3} ${x0 + d + 30},${y1 - 2} ${x0 + d},${y1} Q${x0},${y1} ${x0},${y1 - d} C${x0 - 2},${(y0 + y1) / 2} ${x0 + 2},${y0 + a + 20} ${x0},${y0 + a} Q${x0},${y0} ${x0 + a},${y0} Z`
}
/** sets the plate for the screen: called before every drawing of the map, and again when the screen changes */
function layout() {
  PHONE = typeof matchMedia === 'function' && matchMedia('(max-width: 760px)').matches
  W = PHONE ? Math.max(320, Math.min(760, innerWidth)) : 1440
  H = PHONE ? Math.max(430, Math.min(620, Math.round(innerHeight * 0.62))) : 900
  PANEL_X = PHONE ? W + 24 : 1010
  STRIP = PHONE ? 8 : 50
  MAP_RIGHT = PANEL_X - 24
  HAND_PLATE = handPlate()
  return `${W}x${H}`
}
layout()

/** every view of the map has its own address, to send a specific thing:
    #web · #web/station/door · #web/station/door/play · #web/layer/play · #web/pair/play/sound · #web/item/7
    #web/place/<id> · #web/trees · #web/trees/2 (the 3rd chance) · #web/gardens · and lifted/spread first: #web/lifted/station/door */
const MODES: Mode[] = ['lifted', 'spread']
const isLayer = (id?: string) => !!id && LAYERS.some((l) => l.id === id)
const isStation = (id?: string) => !!id && (ORDER as readonly string[]).includes(id)
export function readLink(hash: string): { mode: Mode; sel: Sel } {
  const seg = hash.replace(/^#/, '').split('/').map((x) => decodeURIComponent(x))
  if (seg[0] !== 'web') return { mode: 'flat', sel: { kind: 'intro' } }
  let i = seg[1]?.startsWith('school-') ? 2 : 1
  const mode: Mode = MODES.includes(seg[i] as Mode) ? (seg[i++] as Mode) : 'flat'
  const [k, a, b] = seg.slice(i)
  const n = Number(a)
  const sel: Sel =
    k === 'station' && isStation(a) ? (isLayer(b) ? { kind: 'band', station: a, layer: b } : { kind: 'station', id: a })
    : k === 'layer' && isLayer(a) ? { kind: 'layer', id: a }
    : k === 'pair' && isLayer(a) && isLayer(b) ? { kind: 'pair', a, b }
    : k === 'item' && catalogItems.some((c) => c.n === n) ? { kind: 'item', n }
    : k === 'place' && PLACES.some((p) => p.id === a) ? { kind: 'place', id: a }
    : (k === 'trees' || k === 'gardens') && a !== undefined && ASSET_INFO[k].chances[n] ? { kind: 'chance', asset: k, i: n }
    : k === 'trees' || k === 'gardens' ? { kind: k }
    : { kind: 'intro' }
  return { mode, sel }
}
export function linkOf(mode: Mode, s: Sel) {
  const e = encodeURIComponent
  const tail =
    s.kind === 'station' ? `station/${s.id}`
    : s.kind === 'band' ? `station/${s.station}/${s.layer}`
    : s.kind === 'layer' ? `layer/${s.id}`
    : s.kind === 'pair' ? `pair/${s.a}/${s.b}`
    : s.kind === 'item' ? `item/${s.n}`
    : s.kind === 'place' ? `place/${e(s.id)}`
    : s.kind === 'chance' ? `${s.asset}/${s.i}`
    : s.kind === 'trees' || s.kind === 'gardens' ? s.kind
    : ''
  return [LINK, mode === 'flat' ? '' : mode, tail].filter(Boolean).join('/')
}

/** the knowledge map of ארנון, or of another school's neighbourhood (world): the same map, fed that school's measurements */
/** what a school adds beside the map: its own layers to switch on, and its own figures */
/** what another school adds to the opening panel; it is handed the map's own "try" tiles, to place among its own */
type Extra = (api: { tiles: ReactElement; switches: ReactElement }) => ReactElement
export function KnowledgeMap({ schools, world, extra }: { schools?: ReactElement; world?: World | null; extra?: Extra } = {}) {
  // the plate follows the screen: a phone turned on its side, or a window made narrow, draws the map again in its new plate
  const [, redraw] = useState(0)
  useEffect(() => {
    const on = () => redraw((n) => n + 1)
    addEventListener('resize', on)
    return () => removeEventListener('resize', on)
  }, [])
  const plate = layout()
  setWorld(world ?? null)
  return <TheMap key={`${world?.slug ?? 'arnon'} ${PHONE ? plate : ''}`} schools={schools} extra={extra} />
}
function TheMap({ schools, extra }: { schools?: ReactElement; extra?: Extra }) {
  // Aya's layers of this school that are switched on (none on load)
  const [over, setOver] = useState<Set<string>>(() => new Set(SCHOOL ? ['walk', 'k:crossing', 'k:risk', 'k:site', 'k:gap', 'k:shop', 'o:fastcross'].filter((k) => k === 'walk' || SCHOOL!.switches.some((w) => w.key === k)) : []))
  const toggleOver = (group: string) =>
    setOver((old) => {
      const next = new Set(old)
      if (!next.delete(group)) next.add(group)
      return next
    })
  const ways = useWays(SCHOOL_ID[SCHOOL?.slug ?? 'school-arnon'] ?? null)
  const lampsOn = useLampsOn()
  const lamps = useLamps(SCHOOL_ID[SCHOOL?.slug ?? 'school-arnon'] ?? null, lampsOn)
  const lampsKey = { on: lampsOn, set: setLampsOn, some: true, wall: true, ours: true }
  const [shown, setShown] = useState(ALL)
  const fit = useMemo(waysFit, [])
  /** at a school with its own layer of crossings, the crossing that each of its places stands for */
  const own = useMemo(() => {
    const own = new Map<string, P2>()
    if (ways && SCHOOL)
      for (const pl of PLACES) {
        if (pl.kind !== 'crossing') continue
        const at = [(pl.at[0] - fit.e) / fit.a, (pl.at[1] - fit.f) / fit.d]
        const near = ways.crossings.map((c) => ({ c, d: Math.hypot(c.at[0] - at[0], c.at[1] - at[1]) })).sort((a, b) => a.d - b.d)[0]
        if (near && near.d <= 16) own.set(pl.id, placeOnFit(fit, near.c.at))
      }
    return own
  }, [ways, fit])
  const F = useFrames()
  const caps = useMemo(() => capsFor(F), [F])
  const [mode, setMode] = useState<Mode>(() => readLink(location.hash).mode)
  const [t, setT] = useState(0)
  const [sel, setSel] = useState<Sel>(() => readLink(location.hash).sel)
  // the address follows what is open; a pasted address opens it
  useEffect(() => {
    const h = linkOf(mode, sel)
    if (location.hash.startsWith('#web') && location.hash !== h) history.replaceState(null, '', h)
  }, [mode, sel])
  useEffect(() => {
    const on = () => {
      if (!location.hash.startsWith('#web')) return
      // an address of another school's map is not this map's to follow: the page swaps the map
      const other = location.hash.split('/')[1]
      if ((other?.startsWith('school-') ? other : null) !== (SCHOOL?.slug ?? null)) return
      const l = readLink(location.hash)
      setMode(l.mode)
      setSel(l.sel)
    }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const [hover, setHover] = useState<Sel | null>(null)
  const [walkD, setWalkD] = useState<number | null>(null)
  /** another school's map: the walk and its stations show while their switch is on, and whenever something needs them:
   *  the girl walking, the lifted layers and the spread (both stand on the stations) */
  const walkOn = !SCHOOL || over.has('walk') || mode !== 'flat' || walkD !== null
  // the switches are of the flat map: pressed from another view, they bring the flat map back, so the press always shows
  const flipOver = (key: string) => (mode !== 'flat' && setMode('flat'), toggleOver(key))
  const setAllOver = (all: Set<string>) => (mode !== 'flat' && setMode('flat'), setOver(all))
  const [walking, setWalking] = useState(false)
  const [hist, setHist] = useState<Sel[]>([])
  const [, setFirst] = useState(true)
  /** what the street already has (trees, gardens, playgrounds, kindergartens): a layer of its own, off until asked for */
  const assetOn: AssetId | null = sel.kind === 'trees' || sel.kind === 'gardens' ? sel.kind : sel.kind === 'chance' ? sel.asset : null
  const treesOn = assetOn === 'trees'
  const assets = assetOn === 'gardens'
  const [legendOpen, setLegendOpen] = useState((new URLSearchParams(location.search).get('v') ?? 'e') !== 'e')
  const CALM = (new URLSearchParams(location.search).get('v') ?? 'e') === 'e'
  const [catOpen, setCatOpen] = useState(!CALM)
  // the catalog box steps aside to its round button while trees or gardens are on, so their signs are not covered; it comes back after
  useEffect(() => setCatOpen(!CALM && !assetOn), [assetOn, CALM])
  const [hour, setHour] = useHour()
  /** legend filters: show only the kinds of place pressed in the legend (none pressed = all) */
  const [filt, setFilt] = useState<string[]>([])
  const toggleFilt = (id: string) => setFilt((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]))
  /** layer filters ('L:id') and type filters: any within a group, both groups together */
  const layFilt = filt.filter((f) => f.startsWith('L:')).map((f) => f.slice(2))
  const typeFilt = filt.filter((f) => !f.startsWith('L:'))
  const passes = (pl: Place) => {
    if (layFilt.length) {
      const pls = placeLayers(pl)
      if (!layFilt.some((l) => pls.stated.includes(l) || pls.maybe.includes(l))) return false
    }
    return passesType(pl)
  }
  /** what the map shows at first: the map, the walk and its five stations. Every other layer of information shows only as a
      hint (a faint trace and a switch) until it is pressed, so the user builds the project up by pressing (Dania, 9.12.2026) */
  const [opened, setOpened] = useState<string[]>([])
  const toggleOpen = (id: string) => setOpened((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))
  const passesType = (pl: Place) =>
    !typeFilt.length ||
    typeFilt.some((f) =>
      f === 'crossing' ? pl.kind === 'crossing' || pl.kinds.includes('crossing')
      : f === 'gather' ? pl.kind === 'gather' || pl.kinds.includes('gathering')
      : f === 'site' ? pl.kind === 'site' || pl.kinds.includes('construction')
      : f === 'turn' ? pl.kind === 'turn' || pl.kinds.includes('turn')
      : f === 'risk' ? pl.kind === 'risk'
      : f === 'ring' ? pl.items.length > 0 || pl.maybe.length > 0
      : false,
    )
  // how the trees are drawn, while we choose: a real-size circle (a), the real canopy outline (b), shade along the walk only (c),
  // a drawn tree only near the walk (d). ?trees=b in the address picks one.
  const treeStyle = (new URLSearchParams(location.search).get('trees') ?? 'b') as 'a' | 'b' | 'c' | 'd'
  const [cam, setCamRaw] = useState<Cam>(CAM0)
  const camNow = useRef(cam)
  camNow.current = cam
  const camRaf = useRef(0)
  const svgRef = useRef<SVGSVGElement>(null)
  const [under, setUnder] = useState<HTMLDivElement | null>(null)
  const dragged = useRef(false)
  // keep the map covering its area: no paper showing at the edges
  const clampCam = (c: Cam): Cam => {
    const z = Math.max(1, Math.min(8, c.z))
    const w = MAP_W * F.k0 * z
    const h = MAP_H * F.k0 * z
    const left = Math.min(0, Math.max(MAP_RIGHT - w, F.ox0 * z + c.x))
    const top = Math.min(F.oy0, Math.max(H - STRIP - 10 - h, F.oy0 * z + c.y))
    return { z, x: left - F.ox0 * z, y: top - F.oy0 * z }
  }
  const setCam = (c: Cam) => setCamRaw(clampCam(c))
  const flyCam = (to: Cam) => {
    cancelAnimationFrame(camRaf.current)
    const from = camNow.current
    const end = clampCam(to)
    if (reduce) return setCamRaw(end)
    const start = performance.now()
    const tick = (now: number) => {
      const p = ease(clamp01((now - start) / 650))
      setCamRaw({ z: lerp(from.z, end.z, p), x: lerp(from.x, end.x, p), y: lerp(from.y, end.y, p) })
      if (p < 1) camRaf.current = requestAnimationFrame(tick)
    }
    camRaf.current = requestAnimationFrame(tick)
  }
  /** zoom by a factor around a screen point (viewBox units) */
  const zoomAt = (f: number, sx = MAP_RIGHT / 2, sy = H / 2, fly = false) => {
    const c = camNow.current
    const z = Math.max(1, Math.min(8, c.z * f))
    const next = { z, x: sx - ((sx - c.x) / c.z) * z, y: sy - ((sy - c.y) / c.z) * z }
    if (fly) flyCam(next)
    else setCam(next)
  }
  /** bring a frame point to the middle of the map */
  const flyTo = (pt: readonly number[], z = camNow.current.z) =>
    flyCam({ z, x: MAP_RIGHT / 2 - (F.ox0 + pt[0] * F.k0) * z, y: (H - STRIP) / 2 - (F.oy0 + pt[1] * F.k0) * z })
  const toView = (e: { clientX: number; clientY: number }) => {
    const m = svgRef.current?.getScreenCTM()
    if (!m) return [0, 0]
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    return [q.x, q.y]
  }
  const tNow = useRef(0)
  tNow.current = t
  const raf = useRef(0)
  const walkRaf = useRef(0)
  const on = hover ?? sel
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

  // the motion between the two positions
  useEffect(() => {
    const target = mode === 'lifted' ? 1 : 0
    if (reduce) {
      setT(target)
      return
    }
    const from = tNow.current
    const start = performance.now()
    const dur = 1100
    const tick = (now: number) => {
      const p = clamp01((now - start) / dur)
      setT(from + (target - from) * p)
      if (p < 1) raf.current = requestAnimationFrame(tick)
    }
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [mode, reduce])

  // the walk starts only when asked: the girl goes along the route and stops at each station; the text follows her
  const stopWalk = () => {
    cancelAnimationFrame(walkRaf.current)
    setWalking(false)
  }
  const walk = () => {
    if (walking) return stopWalk()
    cancelAnimationFrame(walkRaf.current)
    setMode('flat')
    setWalking(true)
    if (reduce) {
      setWalkD(WALK_LEN)
      setSel({ kind: 'station', id: 'gate' })
      setWalking(false)
      return
    }
    const speed = WALK_LEN / 11000
    const pause = 2600
    let d = 0
    const wz = Math.max(camNow.current.z, 1.8)
    let last = performance.now()
    let held = 0
    let next = 0
    const tick = (now: number) => {
      const dt = Math.min(64, now - last)
      last = now
      if (held > 0) held -= dt
      else {
        d = Math.min(WALK_LEN, d + dt * speed)
        if (next < WALK_ORDER.length && d >= DIST[WALK_ORDER[next]]) {
          d = DIST[WALK_ORDER[next]]
          setSel({ kind: 'station', id: WALK_ORDER[next] })
          next++
          held = pause
        }
      }
      setWalkD(d)
      {
        const [wx, wy] = walkPoint(d)
        const z = wz
        setCamRaw(clampCam({ z, x: MAP_RIGHT / 2 - (F.ox0 + wx * F.k0) * z, y: (H - STRIP) / 2 - (F.oy0 + wy * F.k0) * z }))
      }
      if (d < WALK_LEN || held > 0) walkRaf.current = requestAnimationFrame(tick)
      else setWalking(false)
    }
    walkRaf.current = requestAnimationFrame(tick)
  }
  useEffect(() => () => cancelAnimationFrame(walkRaf.current), [])

  useEffect(() => {
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return
      cancelAnimationFrame(walkRaf.current)
      setWalking(false)
      setSel({ kind: 'intro' })
    }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [])

  const g = frameAt(F, t, cam)
  const canPan = mode === 'flat' && t < 0.02
  // the wheel zooms (and a trackpad pinch); a drag moves the map
  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      if (!canPan) return
      const [sx, sy] = toView(e)
      if (sx > MAP_RIGHT) return
      e.preventDefault()
      if (e.ctrlKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), sx, sy)
      else setCam({ ...camNow.current, x: camNow.current.x - e.deltaX })
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  })
  const onPointerDown = (e: React.PointerEvent) => {
    if (!canPan || e.button !== 0) return
    const [sx] = toView(e)
    if (sx > MAP_RIGHT) return
    dragged.current = false
    const [x0, y0] = toView(e)
    const c0 = camNow.current
    const move = (ev: PointerEvent) => {
      const [x, y] = toView(ev)
      if (!dragged.current && Math.hypot(x - x0, y - y0) < 5) return
      dragged.current = true
      cancelAnimationFrame(camRaf.current)
      setCam({ z: c0.z, x: c0.x + x - x0, y: c0.y + y - y0 })
    }
    const up = () => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', up)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
  }
  const top = 8 * g.STEP
  const lifted = clamp01((t - 0.15) / 0.85)
  const flat = 1 - clamp01(t / 0.6)

  const pairOn = on.kind === 'pair' ? on : null
  const litLayer = (l: string) =>
    on.kind === 'layer' ? on.id === l : on.kind === 'band' ? on.layer === l : on.kind === 'station' ? count(on.id, l) > 0 : on.kind === 'pair' ? on.a === l || on.b === l : true
  const litStation = (s: string) =>
    on.kind === 'station'
      ? on.id === s
      : on.kind === 'band'
        ? on.station === s
        : on.kind === 'layer'
          ? count(s, on.id) > 0
          : on.kind === 'item'
            ? itemsOf(s).includes(on.n)
            : on.kind === 'pair'
              ? meetAt(on.a, on.b).includes(s)
              : true
  const same = (a: Sel, b: Sel) => JSON.stringify(a) === JSON.stringify(b)
  const choose = (s: Sel) => {
    setFirst(false)
    stopWalk()
    setHover(null)
    if (mode === 'flat') {
      const pt = s.kind === 'station' ? PT[s.id] : s.kind === 'place' ? placeOf(s.id)!.at : null
      if (pt) {
        const c = camNow.current
        const sx = (F.ox0 + pt[0] * F.k0) * c.z + c.x
        const sy = (F.oy0 + pt[1] * F.k0) * c.z + c.y
        if (sx < 90 || sx > MAP_RIGHT - 90 || sy < 140 || sy > H - STRIP - 60) flyTo(pt)
      }
    }
    if (same(s, sel)) return
    setHist((h) => [...h.slice(-20), sel])
    setSel(s)
  }
  const back = () => {
    stopWalk()
    setHist((h) => {
      if (!h.length) return h
      setSel(h[h.length - 1])
      return h.slice(0, -1)
    })
  }
  const home = () => choose({ kind: 'intro' })
  const press = (s: Sel, label: string) => ({
    tabIndex: 0,
    role: 'button',
    'aria-label': label,
    onClick: (e: RMouseEvent) => {
      e.stopPropagation()
      if (dragged.current) return
      choose(s)
    },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        choose(s)
      }
    },
    onMouseEnter: () => setHover(s),
    onMouseLeave: () => setHover(null),
    onFocus: () => setHover(s),
    onBlur: () => setHover(null),
  })
  const band = (x: number, py: number, th: number) => `M${x - R},${py} v${-th} a${R},${R * 0.5} 0 0 0 ${2 * R},0 v${th} a${R},${R * 0.5} 0 0 1 ${-2 * R},0 Z`
  const line = (stations: readonly string[], dy = 0, off = 0) =>
    stations.map((s) => `${(g.pts[s][0] + off).toFixed(1)},${(g.pts[s][1] - dy + off * 0.6).toFixed(1)}`).join(' ')
  const path = (ps: P2[], off = 0) =>
    ps
      .map((p) => g.S(p))
      .map(([x, y]) => `${(x + off).toFixed(1)},${(y + off * 0.6).toFixed(1)}`)
      .join(' ')
  const layerOnMap = on.kind === 'layer' ? on.id : on.kind === 'band' ? on.layer : null
  // options to compare (?v=a|b|c|d in the address), until Dania chooses one:
  // a = faded hints + switches, b = faded hints only, c = everything shown (as before), d = grows from the chosen station
  const V = new URLSearchParams(location.search).get('v') ?? 'e'
  const weaveOn = V === 'c' || opened.includes('weave') || layFilt.length > 0 || !!layerOnMap || !!pairOn
  const placesOn = V === 'c' || opened.includes('places') || typeFilt.length > 0 || sel.kind === 'place' || on.kind === 'item'
  const nearChosen = (at: P2, d = 420) => sel.kind === 'station' && Math.hypot(PT[sel.id][0] - at[0], PT[sel.id][1] - at[1]) < d
  const placeLit = (pl: Place) =>
    on.kind === 'intro'
      ? true
      : on.kind === 'item'
        ? pl.items.includes(on.n) || pl.maybe.includes(on.n)
        : on.kind === 'place'
          ? on.id === pl.id
          : layerOnMap
            ? placeLayers(pl).stated.includes(layerOnMap) || placeLayers(pl).maybe.includes(layerOnMap)
            : false
  const walker = walkD !== null ? g.S(walkPoint(walkD)) : null
  const pairHit = pairOn ? meetAt(pairOn.a, pairOn.b) : []

  return (
    <div className={`km${PHONE ? ' is-phone' : ''}`}>
      <svg ref={svgRef} style={PHONE ? { height: `${(100 * H) / W}vw` } : undefined} onPointerDown={onPointerDown} className={`km-svg${canPan ? ' is-pannable' : ''}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" role="group" aria-label="מפת הידע של הפרויקט">
        <defs>
          <clipPath id="km-base">
            <polygon points={g.poly(0)} />
          </clipPath>
          <clipPath id="km-left">
            <path d={HAND_PLATE} />
          </clipPath>
        </defs>
        {/* the map is a printed plate, like the board: a pen-drawn edge, and the pink colour plate a little off it */}
        <path d={HAND_PLATE} fill="#fdfaeb" pointerEvents="none" />

        {mode === 'spread' && <Spread onLayer={(id) => (setMode('flat'), choose({ kind: 'layer', id }))} />}
        <g style={{ display: mode === 'spread' ? 'none' : undefined }}>
        {/* the city: the whole map; when the layers lift, the part under them stays strong */}
        <g pointerEvents="none">
          <g clipPath="url(#km-left)">
            <Base x={g.ox} y={g.oy} k={g.k} opacity={lerp(1, 0.28, g.e)} style={{ mixBlendMode: 'multiply' }} />
            {/* over the plain map of another school: her gate, and whatever is switched on (her layers that colour the ground first) */}
            {SCHOOL &&
              [
                ...SCHOOL.switches.filter((w) => over.has(w.key)).flatMap((w) => w.files).sort((a, b) => Number(!!b.under) - Number(!!a.under)),
                ...SCHOOL.fixed.map((href) => ({ href, under: false })),
              ].map((f) => {
                const b = SCHOOL!.base[0]
                return <image key={f.href} href={f.href} x={g.ox + b.x * g.k} y={g.oy + b.y * g.k} width={b.w * g.k} height={b.h * g.k} opacity={flat} style={f.under ? { mixBlendMode: 'multiply' } : undefined} />
              })}
          </g>
          <g clipPath="url(#km-base)" opacity={g.e}>
            <Base x={g.ox} y={g.oy} k={g.k} />
          </g>
          <polygon points={g.poly(0)} fill="none" stroke={INK} strokeWidth={1.2} opacity={g.e} />
          <g opacity={flat} clipPath="url(#km-left)">
            {ways && shown.walks && <g transform={`translate(${g.ox} ${g.oy}) scale(${g.k})`}><Sidewalks ways={ways} fit={fit} s={1 / g.k} /></g>}
            {/* ארנון's walk is drawn in its map and only tinted here; another school's walk is this line alone */}
            {walkOn && <polyline points={path(ROUTE)} fill="none" stroke="#C96A35" strokeOpacity={SCHOOL ? 0.9 : 0.35} strokeWidth={SCHOOL ? 5 : 9} strokeLinejoin="round" strokeLinecap="round" />}
            {SPURS.map(([a, b], i) => (
              <polyline key={i} points={path([a, b])} fill="none" stroke="#C96A35" strokeWidth={2} strokeDasharray="1 4" strokeLinecap="round" />
            ))}
          </g>
        </g>

        {/* ---------- on the map ---------- */}
        <g opacity={flat} pointerEvents={flat > 0.5 ? 'auto' : 'none'} clipPath="url(#km-left)">
          {pairOn && (
            <g pointerEvents="none">
              <polyline points={path(stretch(pairHit), -3)} fill="none" stroke={layerColours[pairOn.a]} strokeWidth={4.5} strokeLinejoin="round" strokeLinecap="round" />
              <polyline points={path(stretch(pairHit), 3)} fill="none" stroke={layerColours[pairOn.b]} strokeWidth={4.5} strokeLinejoin="round" strokeLinecap="round" />
            </g>
          )}
          {/* the street names, as on the city map */}
          <g className="km-streets" pointerEvents="none">
            {(SCHOOL ? SCHOOL.streets : routeMap.streets).map((st) => {
              const [x, y] = g.S([st.at[0] + (st.w / 2) * Math.cos((st.rot * Math.PI) / 180), st.at[1] - (st.w / 2) * Math.sin((st.rot * Math.PI) / 180)])
              return (
                <text key={st.name} transform={`translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${-st.rot})`} y={4} textAnchor="middle" className="km-street km-halo">
                  {st.name}
                </text>
              )
            })}
          </g>
          {/* every place the map marks: where the catalog stands, or could stand */}
          {/* what the street already has: the big trees at their real canopy size, in the map's own tree colours */}
          {/* gardens and playgrounds, one mark each, with its name: a slide for a playground, a tree for a garden */}
          {assets && (
            <g pointerEvents="none" clipPath="url(#km-left)">
              {GREENS.map((q) => {
                const [x, y] = g.S(q.at)
                const play = q.name.startsWith('גן המשחקים')
                return (
                  <g key={q.name}>
                    <circle cx={x} cy={y} r={13} fill="#cfe5c8" stroke="#4f7a4c" strokeWidth={1.4} />
                    {play ? (
                      <path d={`M${x - 6},${y + 6} L${x - 2.5},${y - 6} L${x + 2.5},${y - 6} L${x + 6},${y + 6} M${x - 1.2},${y - 6} V${y + 1.5} M${x - 3},${y + 1.5} H${x + 0.6}`} fill="none" stroke="#2f2c2a" strokeWidth={1.4} />
                    ) : (
                      <g>
                        <line x1={x} y1={y} x2={x} y2={y + 7} stroke="#5B5752" strokeWidth={1.5} />
                        <circle cx={x} cy={y - 2.5} r={5.5} fill="#9cc49a" stroke="#4f7a4c" />
                      </g>
                    )}
                    <text x={x - 17} y={y + 4.5} direction="rtl" textAnchor="start" className="km-switchword km-halo">
                      {q.name}
                    </text>
                  </g>
                )
              })}
            </g>
          )}
          {treesOn && (
            <g pointerEvents="none" clipPath="url(#km-left)">
              {treeStyle === 'a' &&
                TREES.map((t, i) => {
                  const [x, y] = g.S(t.at)
                  const r = Math.max(2.5, Math.sqrt(t.m2 / Math.PI) * 7.4 * g.k)
                  return <circle key={i} cx={x} cy={y} r={r} fill="#dbe8d2" fillOpacity={0.55} stroke="#7f9f78" strokeWidth={0.8} strokeOpacity={0.8} />
                })}
              {treeStyle === 'b' &&
                CANOPIES.map((c, i) => <polygon key={i} points={path(c as P2[])} fill="#dbe8d2" fillOpacity={0.7} stroke="#7f9f78" strokeWidth={0.8} />)}
              {treeStyle === 'd' &&
                TREES.filter((t) => SHADE.some((q) => Math.hypot(q.at[0] - t.at[0], q.at[1] - t.at[1]) < 300)).map((t, i) => {
                  const [x, y] = g.S(t.at)
                  const r = Math.min(16, Math.max(7, Math.sqrt(t.m2) * 0.6))
                  return (
                    <g key={i}>
                      <line x1={x} y1={y} x2={x} y2={y - r - 6} stroke="#5B5752" strokeWidth={1.4} />
                      <circle cx={x} cy={y - r - 6} r={r} fill="#cfe2c4" stroke="#5B5752" strokeWidth={1.2} />
                      <ellipse cx={x} cy={y + 1} rx={r * 0.8} ry={r * 0.35} fill="#5B5752" opacity={0.12} />
                    </g>
                  )
                })}
            </g>
          )}
          {ways && shown.crossings && <g transform={`translate(${g.ox} ${g.oy}) scale(${g.k})`}><Crossings ways={ways} fit={fit} s={1 / g.k} small={PHONE} /></g>}
          {lampsOn && lamps && <g clipPath="url(#km-left)"><g transform={`translate(${g.ox} ${g.oy}) scale(${g.k})`}><LampPosts lamps={lamps} fit={fit} s={1 / g.k} small={PHONE} /></g></g>}
          {SCHOOL && ways?.shops.map((x) => { const [a, b] = g.S(placeOnFit(fit, x.at)); return <NamedShop key={x.title} x={a} y={b} s={PHONE ? 0.8 : 1} name={x.title} /> })}
          <g clipPath="url(#km-left)">
          {PLACES.filter((pl) => SCHOOL || !['kinder', 'playground', 'garden'].includes(pl.kind)).map((pl) => {
            const [x, y] = g.S(pl.at)
            const lit = placeLit(pl)
            const chosen = sel.kind === 'place' && sel.id === pl.id
            const itemOn = on.kind === 'item' ? (pl.items.includes(on.n) ? 'stated' : pl.maybe.includes(on.n) && reasonOf(on.n, pl) ? 'maybe' : null) : null
            // another school: a kind of mark shows while its switch is on, in its own sign; a mark also shows while it is what is open
            if (SCHOOL && !over.has(`k:${pl.kind}`) && !chosen && !itemOn && !(layerOnMap && lit)) return null
            // calm option (?v=e): a place is one small ink dot until something asks for it (chosen, an item, a layer)
            if (CALM && !SCHOOL && !chosen && !itemOn && !layerOnMap)
              return (
                <g key={pl.id} className="km-place" opacity={assetOn || !passes(pl) ? 0.15 : 1} {...press({ kind: 'place', id: pl.id }, pl.title)}>
                  <title>{pl.title}</title>
                  <circle cx={x} cy={y} r={10} fill="transparent" />
                  {pl.kind === 'risk' ? (
                    <path d={`M${x},${y - 4} L${x + 3.6},${y + 2.6} L${x - 3.6},${y + 2.6} Z`} fill={RED} />
                  ) : pl.kinds.includes('shop') ? (
                    <NamedShop x={x} y={y} s={PHONE ? 0.8 : 1} name={pl.title} toward={x > MAP_RIGHT - 110 ? 'left' : x < 40 ? 'right' : undefined} />
                  ) : pl.kind === 'crossing' && ways && shown.crossings ? null : (
                    <circle cx={x} cy={y} r={3.4} fill={INK} />
                  )}
                </g>
              )
            return (
              <g key={pl.id} className={`km-place km-place-${pl.kind}${lit ? '' : ' is-faint'}`} opacity={assetOn || !passes(pl) || (on.kind === 'item' && !itemOn) ? 0.1 : SCHOOL || placesOn || (V === 'd' && nearChosen(pl.at)) ? undefined : V === 'd' ? 0 : 0.22} {...press({ kind: 'place', id: pl.id }, pl.title)}>
                <title>{pl.title}</title>
                <circle cx={x} cy={y} r={11} fill="transparent" />
                {layerOnMap && lit && (
                  <circle cx={x} cy={y} r={12} fill="none" stroke={layerColours[layerOnMap]} strokeWidth={4} strokeDasharray={placeLayers(pl).stated.includes(layerOnMap) ? undefined : '4 3'} />
                )}
                {itemOn && <circle cx={x} cy={y} r={19} fill="#ffe84f" fillOpacity={itemOn === 'stated' ? 0.9 : 0.55} />}
                {itemOn && on.kind === 'item' && (() => {
                  const why = reasonOf(on.n, pl) ?? (NEED[on.n] ?? []).find((q) => q !== 'front' && q !== 'sidewalk')
                  return why ? <NeedSign need={why} x={x + 17} y={y - 17} /> : null
                })()}
                {(chosen || itemOn) && <circle cx={x} cy={y} r={itemOn ? 19 : 13} fill="none" stroke={itemOn === 'maybe' && on.kind === 'item' && fitAt(on.n, pl).state === 'tight' ? RED : INK} strokeWidth={itemOn === 'maybe' ? 2 : 2.6} strokeDasharray={itemOn === 'maybe' ? '4 3' : undefined} />}
                {pl.kind === 'callout' && (
                  <>
                    <circle cx={x} cy={y} r={10} fill={chosen ? INK : RED} stroke="#fff" strokeWidth={2} />
                    <text x={x} y={y + 4.5} textAnchor="middle" className="km-calloutnum">
                      {routeMap.callouts.findIndex((c) => c.title === pl.title) + 1}
                    </text>
                    
                  </>
                )}
                {pl.kind === 'crossing' && (() => {
                  const k = pl.title.replace(/\D/g, '')
                  const E = SCHOOL ? undefined : CROSSING_ENDS[k]
                  const w = SCHOOL ? undefined : CROSSING_WIDTH[k]
                  if (SCHOOL) {
                    // the ring of colours: the layers the catalog could give at this crossing (a proposal, as on ארנון's map).
                    // The crossing itself is drawn on the road under it
                    const on = shown.crossings ? own.get(pl.id) : undefined
                    const [cx, cy] = on ? g.S(on) : [x, y]
                    return (
                      <>
                        {typeRing(cx, cy, 11.5, ringTypes(pl))}
                        {!on && <circle cx={x} cy={y} r={8.6} fill="#fff" />}
                        {!on && [-4.5, -1.5, 1.5, 4.5].map((d) => <rect key={d} x={x + d - 1} y={y - 5} width={2} height={10} fill="#2F2C2A" />)}
                      </>
                    )
                  }
                  if (!E || !w?.metres) {
                    return (
                      <>
                        <rect x={x - 15} y={y - 10} width={30} height={20} rx={4} fill={INK} stroke="#fff" strokeWidth={1.5} />
                        {[-9, -3, 3, 9].map((d) => <rect key={d} x={x + d - 1.6} y={y - 6.5} width={3.2} height={13} fill="#fff" />)}
                        <circle cx={x + 16} cy={y - 10} r={7} fill="#fff" stroke={INK} strokeWidth={1.2} />
                        <text x={x + 16} y={y - 6.8} textAnchor="middle" className="km-placenum">{k}</text>
                      </>
                    )
                  }
                  // the crossing at its real length, lot line to lot line, never shorter than 22 px so it stays readable
                  const [p1, p2] = [g.S(E[0]), g.S(E[1])]
                  const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) || 1
                  const ext = Math.max(0, (22 - len) / 2)
                  const ux = (p2[0] - p1[0]) / len
                  const uy = (p2[1] - p1[1]) / len
                  const a1 = [p1[0] - ux * ext, p1[1] - uy * ext]
                  const a2 = [p2[0] + ux * ext, p2[1] + uy * ext]
                  const mx = (a1[0] + a2[0]) / 2
                  const my = (a1[1] + a2[1]) / 2
                  return (
                    <>
                      <line x1={a1[0]} y1={a1[1]} x2={a2[0]} y2={a2[1]} stroke={INK} strokeWidth={13} strokeLinecap="butt" />
                      <line x1={a1[0]} y1={a1[1]} x2={a2[0]} y2={a2[1]} stroke="#fff" strokeWidth={9} strokeDasharray="2.4 2.4" strokeLinecap="butt" />
                      <circle cx={mx} cy={my} r={14} fill="transparent" />
                      {typeRing(a2[0] + ux * 10, a2[1] + uy * 10, 10, ringTypes(pl))}
                      <circle cx={a2[0] + ux * 10} cy={a2[1] + uy * 10} r={7} fill="#fff" stroke={INK} strokeWidth={1.2} />
                      <text x={a2[0] + ux * 10} y={a2[1] + uy * 10 + 3.2} textAnchor="middle" className="km-placenum">{k}</text>
                    </>
                  )
                })()}
                {pl.kind === 'tag' && (
                  <>
                    <rect x={x - 11} y={y - 7} width={22} height={14} rx={1.5} fill={RED} />
                    <text x={x} y={y + 3.5} textAnchor="middle" className="km-placetag">
                      {pl.title}
                    </text>
                  </>
                )}
                {pl.kind === 'gather' && <circle cx={x} cy={y} r={6.5} fill="#f6d55c" stroke="#b8860f" strokeWidth={1.2} strokeDasharray="3 2" />}
                {pl.kind === 'site' && <rect x={x - 6} y={y - 5} width={12} height={10} fill="#f7d9d2" stroke={RED} strokeWidth={1.1} strokeDasharray="3 2" />}
                {pl.kind === 'turn' && <path d={`M${x - 5},${y + 3} L${x},${y - 4} L${x + 5},${y + 3}`} fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />}
                {(pl.items.length > 0 || pl.maybe.length > 0) && pl.kind !== 'crossing' && typeRing(x, y, pl.kind === 'callout' || pl.kind === 'tag' ? 15 : 10.5, ringTypes(pl))}
                {pl.kind === 'tree' && <circle cx={x} cy={y} r={7} fill="#9cc49a" stroke="#4f7a4c" strokeWidth={1.2} />}
                {(pl.kind === 'garden' || (pl.kind === 'playground' && !SCHOOL)) && (
                  <g>
                    <circle cx={x} cy={y} r={12} fill="#cfe5c8" stroke="#4f7a4c" strokeWidth={1.4} />
                    {pl.kind === 'playground' ? (
                      <path d={`M${x - 6},${y + 6} L${x - 2.5},${y - 6} L${x + 2.5},${y - 6} L${x + 6},${y + 6} M${x - 1.2},${y - 6} V${y + 1.5} M${x - 3},${y + 1.5} H${x + 0.6}`} fill="none" stroke="#2f2c2a" strokeWidth={1.4} />
                    ) : (
                      <g>
                        <line x1={x} y1={y} x2={x} y2={y + 7} stroke="#5B5752" strokeWidth={1.5} />
                        <circle cx={x} cy={y - 2.5} r={5.5} fill="#9cc49a" stroke="#4f7a4c" />
                      </g>
                    )}
                  </g>
                )}
                {pl.kind === 'risk' && !SCHOOL && <path d={`M${x},${y - 6} L${x + 5.5},${y + 4} L${x - 5.5},${y + 4} Z`} fill="#c4473a" stroke={PAPER} strokeWidth={0.8} />}
                {/* another school's risk point is Aya's own sign: her orange dot, with the number she gave it in her analysis of the neighbourhood */}
                {pl.kind === 'risk' && SCHOOL && (
                  <>
                    <circle cx={x} cy={y} r={9} fill="#C96A35" stroke="#fff" strokeWidth={2} />
                    <text x={x} y={y + 4} textAnchor="middle" className="km-calloutnum">
                      {pl.title.replace(/\D/g, '')}
                    </text>
                  </>
                )}
                {/* the signs of Aya's school maps, as her legend draws them */}
                {pl.kind === 'playground' && SCHOOL && <circle cx={x} cy={y} r={6} fill="#E6EDE8" stroke="#7F9F78" strokeWidth={1.6} />}
                {pl.kind === 'kinder' && <circle cx={x} cy={y} r={5} fill="#fff" stroke="#56657D" strokeWidth={1.6} />}
                {pl.kind === 'light' && <circle cx={x} cy={y} r={3.4} fill="#2F2C2A" />}
                {pl.kind === 'shop' && <path d={`M${x - 5.5},${y - 1} H${x + 5.5} V${y + 5.5} H${x - 5.5} Z M${x - 6.5},${y - 1} L${x - 4.5},${y - 5.5} H${x + 4.5} L${x + 6.5},${y - 1}`} fill="#fff" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />}
                {pl.kind === 'gap' && <><circle cx={x} cy={y} r={7} fill="#fff" stroke={INK} strokeWidth={1.2} /><line x1={x - 4.5} y1={y} x2={x + 4.5} y2={y} stroke={INK} strokeWidth={1.6} strokeDasharray="2.4 1.8" /></>}
                {pl.kind === 'bus' && <rect x={x - 5} y={y - 4} width={10} height={8} rx={1.5} fill="#fff" stroke="#6F675E" strokeWidth={1.4} />}
                {pl.kind === 'danger' && <path d={`M${x},${y - 6} L${x + 6},${y + 4.5} L${x - 6},${y + 4.5} Z`} fill="#fff" stroke="#2F2C2A" strokeWidth={1.3} strokeLinejoin="round" />}
                {pl.kind === 'measure' && <circle cx={x} cy={y} r={6} fill="#fff" stroke="#8492A6" strokeWidth={1.6} />}
              </g>
            )
          })}
          </g>
          {/* the walk street's two lot lines, measured: the real width of דוד ילין */}
          <g pointerEvents="none">
            {(SCHOOL ? [] : [WALK_EDGES.a, WALK_EDGES.b]).map((E, i) => (
              <polyline key={i} points={path(E as P2[])} fill="none" stroke={INK} strokeWidth={1} strokeDasharray="4 3" opacity={0.7} />
            ))}
          </g>
          {/* the braid. Every layer is a strand in its own lane along the walk street, from its first square to its last.
              Every square of the board sits at its station; a square that carries two layers pulls their two strands out of their
              lanes until they meet and cross in a knot. The knots are where the layers are woven together.
              Data: the squares' layerIds in content/data.json, in board order. */}
          <g className="km-braid" opacity={on.kind === 'item' && [1, 2, 12].includes(on.n) ? 0.12 : weaveOn || (V === 'd' && sel.kind === 'station') ? 1 : V === 'd' ? 0 : 0.2} onClick={!weaveOn ? (e) => (e.stopPropagation(), toggleOpen('weave')) : undefined}>
            {(() => {
              const LANE = 6.2
              const lane = (id: string) => (LAYERS.findIndex((l) => l.id === id) - 3.5) * LANE
              const A0 = g.S(FEET[ORDER[0]])
              const A1 = g.S(FEET[ORDER[ORDER.length - 1]])
              const LEN = Math.hypot(A1[0] - A0[0], A1[1] - A0[1]) || 1
              const u = [(A1[0] - A0[0]) / LEN, (A1[1] - A0[1]) / LEN]
              const n = [-u[1], u[0]]
              const P = (a: number, o: number) => `${(A0[0] + u[0] * a + n[0] * o).toFixed(1)},${(A0[1] + u[1] * a + n[1] * o).toFixed(1)}`
              const alongOf = (st: string) => {
                const f = g.S(FEET[st])
                return (f[0] - A0[0]) * u[0] + (f[1] - A0[1]) * u[1]
              }
              const STEP = 26
              const BEND = 11
              // every square with a place along the street
              const sq = ORDER.flatMap((st) => {
                const list = squares.filter(({ c }) => c.stationId === st && c.layerIds.length > 0)
                return list.map(({ c }, k) => ({ c, st, a: alongOf(st) + (k - (list.length - 1) / 2) * STEP }))
              })
              const focus = layerOnMap ?? null
              const tiedTo = focus ? new Set(squares.filter(({ c }) => c.layerIds.includes(focus)).flatMap(({ c }) => c.layerIds)) : null
              const dimL = (id: string) => (layFilt.length ? !layFilt.includes(id) : focus ? !tiedTo!.has(id) : pairOn ? pairOn.a !== id && pairOn.b !== id : false)
              const meet = (c: SquareCell) => c.layerIds.reduce((t, id) => t + lane(id), 0) / c.layerIds.length
              const strand = (id: string) => {
                const ev = sq.filter((e) => e.c.layerIds.includes(id))
                if (!ev.length) return ''
                const L = lane(id)
                let d = `M${P(ev[0].a - BEND - 6, L)}`
                for (const e of ev) {
                  const m = e.c.layerIds.length > 1 ? meet(e.c) : L
                  d += ` L${P(e.a - BEND, L)} C${P(e.a - BEND / 2, L)} ${P(e.a - BEND / 2, m)} ${P(e.a, m)} C${P(e.a + BEND / 2, m)} ${P(e.a + BEND / 2, L)} ${P(e.a + BEND, L)}`
                }
                return d + ` L${P(ev[ev.length - 1].a + BEND + 6, L)}`
              }
              const mn = Math.min(...sq.map((e) => e.a)) - BEND - 10
              const mx = Math.max(...sq.map((e) => e.a)) + BEND + 10
              const half = 4 * LANE + 5
              return (
                <>
                  {/* the bed of the braid: a pale band on the street, so it reads at the whole-map size */}
                  <polygon points={[P(mn, -half), P(mx, -half), P(mx, half), P(mn, half)].join(' ')} fill="#fffdf6" fillOpacity={0.88} stroke={INK} strokeWidth={0.8} />
                  {LAYERS.map((l) => (
                    <g key={l.id} opacity={dimL(l.id) ? 0.14 : 1} {...press({ kind: 'layer', id: l.id }, l.name)}>
                      <path d={strand(l.id)} fill="none" stroke="#fffdf6" strokeWidth={6.4} strokeLinecap="round" strokeLinejoin="round" />
                      <path d={strand(l.id)} fill="none" stroke={layerColours[l.id]} strokeWidth={focus === l.id ? 4.4 : 3.4} strokeLinecap="round" strokeLinejoin="round" />
                    </g>
                  ))}
                  {sq.map((e) => {
                    const woven = e.c.layerIds.length > 1
                    const lit = layFilt.length ? e.c.layerIds.some((x) => layFilt.includes(x)) : focus ? e.c.layerIds.includes(focus) : true
                    const [kx, ky] = P(e.a, woven ? meet(e.c) : lane(e.c.layerIds[0])).split(',').map(Number)
                    return (
                      <g key={e.c.id} opacity={lit ? 1 : 0.25} {...press({ kind: 'station', id: e.st }, `משבצת ${e.c.number}`)}>
                        <title>{`משבצת ${e.c.number}, ${stationName(e.st)}: ${e.c.responsive} · ${e.c.layerIds.map((id) => LAYERS.find((l) => l.id === id)?.name).join(' + ')}`}</title>
                        {woven ? (
                          <circle cx={kx} cy={ky} r={6.2} fill="none" stroke={INK} strokeWidth={1.8} />
                        ) : (
                          <circle cx={kx} cy={ky} r={3.2} fill={layerColours[e.c.layerIds[0]]} stroke={INK} strokeWidth={1} />
                        )}
                      </g>
                    )
                  })}
                </>
              )
            })()}
          </g>
          {/* a catalog item at its real size and place, when it is chosen */}
          {on.kind === 'item' && !SCHOOL && (
            <g pointerEvents="none">
              {on.n === 2 &&
                PLATES.map((p, i) => {
                  const [x, y] = g.S(p)
                  return <rect key={i} x={x - 1.6} y={y - 1.6} width={3.2} height={3.2} fill="#b0812e" stroke={INK} strokeWidth={0.5} />
                })}
              {on.n === 12 && (() => {
                const [a, b] = [g.S(GATE_LINE[0]), g.S(GATE_LINE[1])]
                return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={RED} strokeWidth={6} strokeLinecap="round" />
              })()}
              {on.n === 1 && (() => {
                const [a, b] = [g.S(EXTENSION[0]), g.S(EXTENSION[1])]
                return <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#F5D33F" strokeWidth={10} strokeLinecap="butt" opacity={0.95} />
              })()}
            </g>
          )}
          {/* stations: a pin standing on the map, with the station's picture from the board and its number */}
          {ORDER.map((s) => {
            if (!walkOn && !(sel.kind === 'station' && sel.id === s)) return null
            const [x, y] = g.pts[s]
            const chosen = sel.kind === 'station' && sel.id === s
            const v = vignetteOf(s)
            const num = stationsNow().findIndex((d) => d.id === s) + 1
            const top = y - 112
            // the station's number stands over its point. At another school a station stands at one of Aya's marks (a risk point,
            // a measuring point): there the number steps to the far side of the point, so her mark is never under it
            let [nx, ny] = [x, y - 17]
            if (SCHOOL && stationPlace(s).kind !== 'callout') {
              const [qx, qy] = g.S(stationPlace(s).at)
              const d = Math.hypot(x - qx, y - qy)
              const [ux, uy] = d < 3 ? [0.7, 0.7] : [(x - qx) / d, (y - qy) / d]
              ;[nx, ny] = [x + ux * 21, y + uy * 21]
            }
            // pins lean apart where stations stand close together
            const px = x + (({ door: -10, tama: 10, 'stone-fence': -6, crossing: -44, gate: 44 } as Record<string, number | undefined>)[s] ?? 0)
            return (
              <g key={s} className={`km-pin${litStation(s) ? '' : ' is-dim'}${chosen ? ' is-chosen' : ''}`} {...press({ kind: 'station', id: s }, `תחנה ${num}: ${stationName(s)}`)}>
                <title>{`תחנה ${num}: ${stationName(s)}`}</title>
                {layerOnMap && count(s, layerOnMap) > 0 && <circle cx={x} cy={y} r={27} fill="none" stroke={layerColours[layerOnMap]} strokeWidth={6} />}
                {pairOn && pairHit.includes(s) && (
                  <>
                    <circle cx={x} cy={y} r={26} fill="none" stroke={layerColours[pairOn.a]} strokeWidth={5} />
                    <circle cx={x} cy={y} r={31} fill="none" stroke={layerColours[pairOn.b]} strokeWidth={5} />
                  </>
                )}
                {s !== 'stone-fence' && <circle cx={x} cy={y} r={5} fill={PAPER} stroke={INK} strokeWidth={chosen ? 2.2 : 1.4} />}
                {/* small by default, so the stations' drawings do not cover the map: the number and the name at the station's point;
                    the drawing stands up only for the chosen (or pointed at) station (Dania, 9.12.2026) */}
                {/* a school without a board has no station drawings: its number stays, lit when chosen */}
                {/* on a phone there is no hover: a finger's first touch must open the station, not swap the pin under it */}
                {SCHOOL || !(chosen || (!PHONE && hover?.kind === 'station' && hover.id === s)) ? (
                  <g>
                    {SCHOOL && chosen && <circle cx={nx} cy={ny} r={15} fill="#ffe84f" opacity={0.95} />}
                    <circle cx={nx} cy={ny} r={9.5} fill={UNPLACED.includes(s) ? '#fff' : INK} stroke={UNPLACED.includes(s) ? INK : '#fff'} strokeWidth={UNPLACED.includes(s) ? 1.4 : 2} strokeDasharray={UNPLACED.includes(s) ? '3 2' : undefined} />
                    <text x={nx} y={ny + 4} textAnchor="middle" className="km-pinnum" style={UNPLACED.includes(s) ? { fill: INK } : undefined}>
                      {num}
                    </text>
                  </g>
                ) : (
                <>
                <line x1={x} y1={y - (s === 'stone-fence' ? 18 : 5)} x2={px} y2={top + 58} stroke={INK} strokeWidth={1.2} strokeDasharray="2 3" />
                <ellipse cx={px} cy={top + 52} rx={chosen ? 40 : 34} ry={chosen ? 16 : 13} fill={chosen ? '#ffe84f' : '#fff'} opacity={chosen ? 0.95 : 0.75} />
                {v && <image href={`illustrations/${v}.responsive.svg`} x={px - 40} y={top - 4} width={80} height={64} />}
                <circle cx={px + 36} cy={top + 2} r={11} fill={UNPLACED.includes(s) ? '#fff' : INK} stroke={UNPLACED.includes(s) ? INK : '#fff'} strokeWidth={UNPLACED.includes(s) ? 1.4 : 2} strokeDasharray={UNPLACED.includes(s) ? '3 2' : undefined} />
                <text x={px + 36} y={top + 6.5} textAnchor="middle" className="km-pinnum" style={UNPLACED.includes(s) ? { fill: INK } : undefined}>
                  {num}
                </text>
                {UNPLACED.includes(s) && (
                  <></>
                )}
                </>
                )}
              </g>
            )
          })}
          {walker && (
            <g pointerEvents="none">
              <circle cx={walker[0]} cy={walker[1]} r={5} fill="#ffe84f" stroke={INK} strokeWidth={1.2} />
              <image href="illustrations/child-catalog.svg" x={walker[0] + 36} y={walker[1] - 30} width={18} height={64} />
            </g>
          )}
        </g>

        {/* ---------- the layers lifted ---------- */}
        <g opacity={lifted} pointerEvents={lifted > 0.5 ? 'auto' : 'none'}>
          {LAYERS.map((l, i) => {
            const dy = (i + 1) * g.STEP
            const hit = ORDER.filter((s) => count(s, l.id) > 0)
            const chosen = layerOnMap === l.id || (pairOn !== null && (pairOn.a === l.id || pairOn.b === l.id))
            return (
              <g key={l.id} className={`km-plane${litLayer(l.id) ? '' : ' is-dim'}`}>
                <polygon points={g.poly(dy)} fill={chosen ? layerColours[l.id] : 'none'} fillOpacity={chosen ? 0.16 : 0} stroke={INK} strokeOpacity={chosen ? 0.9 : 0.45} strokeWidth={chosen ? 1.1 : 0.7} pointerEvents="none" />
                {hit.length > 1 && (
                  <g pointerEvents="none">
                    <polyline points={line(hit, dy)} fill="none" stroke={INK} strokeWidth={4.2} strokeLinejoin="round" strokeLinecap="round" />
                    <polyline points={line(hit, dy)} fill="none" stroke={layerColours[l.id]} strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" />
                  </g>
                )}
                <text
                  className="km-layer"
                  transform={`translate(${(g.left[0] + (g.front[0] - g.left[0]) * 0.06).toFixed(1)},${(g.left[1] + (g.front[1] - g.left[1]) * 0.06 - dy).toFixed(1)}) rotate(${g.angle.toFixed(1)})`}
                  y={-5}
                  textAnchor="end"
                  direction="ltr"
                  {...press({ kind: 'layer', id: l.id }, `שכבה: ${l.name}`)}
                >
                  {l.name}
                </text>
              </g>
            )
          })}
          {ORDER.map((s) => {
            if (!walkOn && !(sel.kind === 'station' && sel.id === s)) return null
            const [x, y] = g.pts[s]
            return (
              <g key={s} className={`km-core${litStation(s) ? '' : ' is-dim'}`}>
                <g {...press({ kind: 'station', id: s }, `תחנה: ${stationName(s)}`)}>
                  <rect x={x - R - 4} y={y - top} width={2 * R + 8} height={top} fill="transparent" />
                  <line x1={x - R} y1={y} x2={x - R} y2={y - top} stroke={INK} strokeWidth={0.7} />
                  <line x1={x + R} y1={y} x2={x + R} y2={y - top} stroke={INK} strokeWidth={0.7} />
                  <rect x={x - R} y={y - top} width={2 * R} height={top} fill={PAPER} fillOpacity={0.55} />
                  <ellipse cx={x} cy={y} rx={R} ry={R * 0.5} fill={PAPER} stroke={INK} />
                </g>
                {LAYERS.map((l, i) => {
                  const n = count(s, l.id)
                  const py = y - (i + 1) * g.STEP
                  if (!n) return <ellipse key={l.id} cx={x} cy={py} rx={R} ry={R * 0.5} fill="none" stroke={INK} strokeWidth={0.6} pointerEvents="none" />
                  const th = 5 * n
                  const chosen = on.kind === 'band' && on.station === s && on.layer === l.id
                  return (
                    <g key={l.id} className="km-band" {...press({ kind: 'band', station: s, layer: l.id }, `${l.name} ב${stationName(s)}`)}>
                      <path d={band(x, py, th)} fill={layerColours[l.id]} stroke={INK} strokeWidth={chosen ? 2 : 0.8} />
                      <path d={`M${x - R},${py - th} a${R},${R * 0.5} 0 0 1 ${2 * R},0`} fill="none" stroke={INK} strokeWidth={chosen ? 2 : 0.8} />
                    </g>
                  )
                })}
                <ellipse cx={x} cy={y - top} rx={R} ry={R * 0.5} fill={PAPER} stroke={INK} pointerEvents="none" />
              </g>
            )
          })}
          {/* bridges: where two chosen layers meet, a column between their planes */}
          {pairOn &&
            meetAt(pairOn.a, pairOn.b).map((s) => {
              const ia = LAYERS.findIndex((l) => l.id === pairOn.a)
              const ib = LAYERS.findIndex((l) => l.id === pairOn.b)
              const [x, y] = g.pts[s]
              const y1 = y - (Math.min(ia, ib) + 1) * g.STEP
              const y2 = y - (Math.max(ia, ib) + 1) * g.STEP
              return (
                <g key={s} pointerEvents="none">
                  <rect x={x - R - 7} y={y2} width={5} height={Math.max(0, y1 - y2)} fill={layerColours[pairOn.a]} stroke={INK} strokeWidth={0.8} />
                  <rect x={x + R + 2} y={y2} width={5} height={Math.max(0, y1 - y2)} fill={layerColours[pairOn.b]} stroke={INK} strokeWidth={0.8} />
                </g>
              )
            })}
          {ORDER.map((s) => {
            if (!walkOn && !(sel.kind === 'station' && sel.id === s)) return null
            const [x, y] = g.pts[s]
            const its = itemsOf(s)
            const n = its.length
            // another school's station that holds no catalog item gets no empty lens: only its number, as on its pin, and its name
            const bare = !!SCHOOL && n === 0
            const [dx, dy, r] = bare ? [caps[s][0], caps[s][1] + caps[s][2] - 15, 15] : caps[s]
            const cx = x + dx
            const cy = y + dy
            const grid = n === 1 ? [[0, 0]] : n === 2 ? [[-0.5, 0], [0.5, 0]] : [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]
            const cw = r * (n === 1 ? 1.5 : n === 2 ? 0.95 : 0.92)
            return (
              <g key={s} className={`km-lens${litStation(s) ? '' : ' is-dim'}`} opacity={clamp01((t - 0.55) / 0.45)}>
                <path d={`M${x},${y - top - R * 0.5} C${x},${y - top - 30} ${cx},${cy + r + 30} ${cx},${cy + r}`} fill="none" stroke={INK} />
                <clipPath id={`km-c-${s}`}>
                  <circle cx={cx} cy={cy} r={r} />
                </clipPath>
                <circle cx={cx} cy={cy} r={r} fill={bare ? INK : '#fff'} stroke={bare ? '#fff' : INK} strokeWidth={bare ? 2 : 1.2} {...(!bare ? {} : press({ kind: 'station', id: s }, `תחנה: ${stationName(s)}`))} />
                {bare && (
                  <text x={cx} y={cy + 5} textAnchor="middle" className="km-pinnum" pointerEvents="none">
                    {stationsNow().findIndex((d) => d.id === s) + 1}
                  </text>
                )}
                {its.map((num, j) => {
                  const [gx, gy] = grid[j]
                  const chosen = on.kind === 'item' && on.n === num
                  return (
                    <g key={num} className="km-item" {...press({ kind: 'item', n: num }, `פריט ${num}: ${catalogItems.find((c) => c.n === num)?.name ?? ''}`)}>
                      <rect x={cx + gx * cw - cw / 2} y={cy + gy * cw * 0.95 - cw / 2} width={cw} height={cw} fill={chosen ? '#ffe84f' : 'transparent'} fillOpacity={chosen ? 0.6 : 1} clipPath={`url(#km-c-${s})`} />
                      <image href={`catalog/${num}.svg`} x={cx + gx * cw - cw / 2} y={cy + gy * cw * 0.95 - cw / 2} width={cw} height={cw} clipPath={`url(#km-c-${s})`} />
                    </g>
                  )
                })}
                {n > 1 && <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} stroke={INK} strokeWidth={0.5} pointerEvents="none" />}
                {n === 4 && <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke={INK} strokeWidth={0.5} pointerEvents="none" />}
                <text x={cx} y={cy - r - 10} textAnchor="middle" className="km-station" {...press({ kind: 'station', id: s }, `תחנה: ${stationName(s)}`)}>
                  {stationName(s)}
                </text>
              </g>
            )
          })}
        </g>

        </g>
        {mode === 'flat' && assets && (
          <g className="km-shadecross">
            {ORDER.map((id) => {
              const foot = FEET[id]
              const gd = nearestGreen(foot)
              const [x, y] = g.S(foot)
              const [gx, gy] = g.S(gd.at)
              const go = () => choose({ kind: 'station', id })
              return (
                <g key={id} pointerEvents="auto" role="button" tabIndex={0} aria-label={`${stationName(id)}: ${gd.m} מ׳ מ${gd.name}`} onClick={(e) => (e.stopPropagation(), go())} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), go())} style={{ cursor: 'pointer' }}>
                  <line x1={x} y1={y} x2={gx} y2={gy} stroke="#4f7a4c" strokeWidth={1.6} strokeDasharray="3 3" />
                  <title>{`${stationName(id)}: ${gd.m} מ׳ מ${gd.name}`}</title>
                  <circle cx={x} cy={y} r={11} fill={gd.m <= NEAR_M ? '#cfe5c8' : '#fff'} stroke={INK} strokeWidth={1.4} />
                  <path d={`M${x - 6},${y + 6} V${y - 1} L${x},${y - 7} L${x + 6},${y - 1} V${y + 6} Z`} fill={gd.m <= NEAR_M ? '#9cc49a' : '#fff'} stroke={INK} strokeWidth={1.1} />
                </g>
              )
            })}
          </g>
        )}
        {/* both sidewalks of the walk at their real width: green where more than half is in shade at the hour, yellow in the sun */}
        {mode === 'flat' && treesOn && SHADE.length > 0 && (
          <g pointerEvents="none" opacity={0.9}>
              {                (['a', 'b'] as const).map((side) =>
                  SIDEWALK_LINE[side].map((pt, i, all) => {
                    const nx = all[Math.min(i + 1, all.length - 1)]
                    const pv = all[Math.max(i - 1, 0)]
                    const [x1, y1] = g.S([(pv[0] + pt[0]) / 2, (pv[1] + pt[1]) / 2] as P2)
                    const [x2, y2] = g.S([(nx[0] + pt[0]) / 2, (nx[1] + pt[1]) / 2] as P2)
                    const v = SUN_SHADE[hour][side][i]
                    return (
                      <line key={side + i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={v > SHADED ? '#3f7a3b' : '#F5C542'} strokeOpacity={v > SHADED ? 0.35 + v * 0.55 : 0.85 - v} strokeWidth={(side === 'a' ? 3 : 2) * UNITS_PER_METRE_WALK * g.k} />
                    )
                  }),
                )}
          </g>
        )}
        {mode === 'flat' && treesOn && (
          <g className="km-shadecross">
            {ORDER.map((id) => {
              const foot = FEET[id]
              const sh = shadeAt(foot)
              const [x, y] = g.S(foot)
              const tr = sh > SHADED ? nearestTree(foot) : null
              // another school has no sun survey: only a big tree near a station is marked, never "in the sun"
              if (SCHOOL && !tr) return null
              const go = () => choose({ kind: 'station', id })
              return (
                <g key={id} pointerEvents="auto" role="button" tabIndex={0} aria-label={`${stationName(id)}: ${sh > SHADED ? 'בצל' : 'בשמש'}`} onClick={(e) => (e.stopPropagation(), go())} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), go())} style={{ cursor: 'pointer' }}>
                  {tr && (() => {
                    const [tx, ty] = g.S(tr.at)
                    return <line x1={x} y1={y} x2={tx} y2={ty} stroke="#4f7a4c" strokeWidth={1.6} strokeDasharray="3 3" />
                  })()}
                  <circle cx={x} cy={y} r={15} fill={sh > SHADED ? '#dbe8d2' : '#FFF3B8'} stroke={INK} strokeWidth={1.4} />
                  {sh > SHADED ? (
                    <g>
                      <line x1={x} y1={y + 1} x2={x} y2={y + 9} stroke="#5B5752" strokeWidth={1.6} />
                      <circle cx={x} cy={y - 3} r={7} fill="#9cc49a" stroke="#4f7a4c" />
                    </g>
                  ) : (
                    <g>
                      <circle cx={x} cy={y} r={5} fill="#F5D33F" stroke={INK} />
                      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                        <line key={a} x1={x + Math.cos((a * Math.PI) / 180) * 7} y1={y + Math.sin((a * Math.PI) / 180) * 7} x2={x + Math.cos((a * Math.PI) / 180) * 10} y2={y + Math.sin((a * Math.PI) / 180) * 10} stroke={INK} strokeWidth={1.2} />
                      ))}
                    </g>
                  )}
                </g>
              )
            })}
          </g>
        )}
        {mode === 'flat' && (() => {
          if (!SHADE.length) return null
          const SHADE_GAP = sunGap(hour)
          if (SHADE_GAP.metres < 6) return null
          const [x, y] = g.S(SHADE_GAP.mid)
          const go = () => choose({ kind: 'trees' })
          return (
            <g className="km-sungap" pointerEvents="auto" role="button" tabIndex={0} aria-label={`${SHADE_GAP.metres} מ׳ בלי צל: עצים וצל`} transform={`translate(${x - 70},${y + 46})`} onClick={(e) => (e.stopPropagation(), go())} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), go())}>
              <title>{`${SHADE_GAP.metres} מ׳ בשמש, ${hour}`}</title>
              <line x1={70} y1={-46} x2={80} y2={-12} stroke={INK} strokeWidth={1} strokeDasharray="2 3" />
              <circle cx={80} cy={0} r={14} fill="#fff" stroke={INK} strokeWidth={1.2} />
              <circle cx={80} cy={0} r={6} fill="#F5D33F" stroke={INK} strokeWidth={1} />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                <line key={a} x1={80 + Math.cos((a * Math.PI) / 180) * 8} y1={Math.sin((a * Math.PI) / 180) * 8} x2={80 + Math.cos((a * Math.PI) / 180) * 10.5} y2={Math.sin((a * Math.PI) / 180) * 10.5} stroke={INK} strokeWidth={1} />
              ))}
            </g>
          )
        })()}
        {/* the map's own controls, as on the city map page: round buttons in the corner */}
        {mode === 'flat' && (
          <g className="km-zoom" transform={PHONE ? 'translate(12,62)' : 'translate(24,22)'}>
            {(
              [
                ['+', 'להגדיל', () => zoomAt(1.6, undefined, undefined, true)],
                ['−', 'להקטין', () => zoomAt(1 / 1.6, undefined, undefined, true)],
                ['כל', 'כל המפה', () => flyCam(CAM0)],
              ] as const
            ).map(([sym, label, act], i) => (
              <g
                key={label}
                role="button"
                tabIndex={0}
                aria-label={label}
                transform={`translate(${i * 44},0)`}
                onClick={(e) => (e.stopPropagation(), act())}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), act())}
              >
                <title>{label}</title>
                <circle cx={19} cy={19} r={19} fill="#fff" stroke={INK} strokeWidth={1.3} />
                <text x={19} y={i === 2 ? 23.5 : 25} textAnchor="middle" className={i === 2 ? 'km-zoomword' : 'km-zoomsym'}>
                  {sym}
                </text>
              </g>
            ))}
            {/* what the street already has: switches on the map itself, where the eye already is */}
            {(
              [
                ...(V === 'a' ? ([['שכבות בדרך', weaveOn, () => toggleOpen('weave'), 'weave'], ['מקומות', placesOn, () => toggleOpen('places'), 'place']] as const) : []),
              ] as const
            ).map(([label, on, act, icon], i) => (
              <g
                key={label}
                className="km-mapswitch"
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-label={label}
                transform={`translate(0,${50 + i * 44})`}
                onClick={(e) => (e.stopPropagation(), act())}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), act())}
              >
                <rect x={0} y={0} width={124} height={36} rx={18} fill={on ? '#ffe84f' : '#fff'} stroke={INK} strokeWidth={1.3} />
                {icon === 'weave' ? (
                  <g>
                    {LAYERS.slice(0, 4).map((l) => layerColours[l.id]).map((c, j) => (
                      <path key={c} d={`M94,${12 + j * 4} C100,${12 + j * 4} 104,${24 - j * 4} 114,${24 - j * 4}`} fill="none" stroke={c} strokeWidth={2.2} />
                    ))}
                  </g>
                ) : icon === 'place' ? (
                  <g>
                    <circle cx={104} cy={18} r={8} fill={RED} stroke="#fff" strokeWidth={1.5} />
                    <text x={104} y={21.5} textAnchor="middle" fontSize={10} fontWeight={700} fill="#fff">1</text>
                  </g>
                ) : icon === 'tree' ? (
                  <g>
                    <line x1={104} y1={20} x2={104} y2={30} stroke="#5B5752" strokeWidth={1.6} />
                    <circle cx={104} cy={15} r={8} fill="#dbe8d2" stroke="#7f9f78" strokeWidth={1.3} />
                  </g>
                ) : (
                  <path d="M96,29 V18 L104,10 L112,18 V29 Z" fill="#cfe5c8" stroke="#2f2c2a" strokeWidth={1.3} />
                )}
                <text x={90} y={23} direction="rtl" textAnchor="start" className="km-switchword">
                  {label}
                </text>
              </g>
            ))}
            {treesOn && SHADE.length > 0 && (
              <foreignObject x={0} y={V === 'a' ? 138 : 50} width={250} height={64}>
                <div className="km-clock">
                  <button type="button" aria-pressed={hour === WALK_TIMES.to} onClick={() => setHour(WALK_TIMES.to)}>
                    <img src="illustrations/child-catalog.svg" alt="" /> {WALK_TIMES.to} לבית הספר
                  </button>
                  <button type="button" aria-pressed={hour === WALK_TIMES.from} onClick={() => setHour(WALK_TIMES.from)}>
                    <img src="illustrations/child-catalog.svg" alt="" className="km-flip" /> {WALK_TIMES.from} הביתה
                  </button>
                  <input type="range" min={8} max={17} step={1} value={hour.endsWith(':00') ? parseInt(hour) : 8} aria-label="שעה" onChange={(e) => setHour(`${String(e.target.value).padStart(2, '0')}:00`)} />
                  <span className="km-clockh">{hour}</span>
                </div>
              </foreignObject>
            )}
          </g>
        )}
        {/* where am I: the whole map in a round lens, the part on screen outlined; a click goes there */}
        {mode === 'flat' && cam.z > 1.05 && (
          <g className="km-overview" style={PHONE ? { display: 'none' } : undefined} transform={`translate(${MAP_RIGHT - 84},${H - STRIP - 92})`}>
            <clipPath id="km-ov">
              <circle cx={0} cy={0} r={62} />
            </clipPath>
            <g clipPath="url(#km-ov)">
              <circle cx={0} cy={0} r={62} fill="#fff" />
              {(() => {
                const ok = 124 / 3400
                const ox = -1975 * ok
                const oy = -1635 * ok
                const vx0 = (0 - (F.ox0 * cam.z + cam.x)) / (F.k0 * cam.z)
                const vy0 = (0 - (F.oy0 * cam.z + cam.y)) / (F.k0 * cam.z)
                const vw = MAP_RIGHT / (F.k0 * cam.z)
                const vh = (H - STRIP) / (F.k0 * cam.z)
                return (
                  <g
                    role="button"
                    aria-label="לעבור למקום במפה"
                    onClick={(e) => {
                      const [sx, sy] = toView(e)
                      const lx = (sx - (24 + 66) - ox) / ok
                      const ly = (sy - (H - STRIP - 92) - oy) / ok
                      flyTo([lx, ly], camNow.current.z)
                    }}
                  >
                    <Base x={ox} y={oy} k={ok} />
                    <polyline points={ROUTE.map((p) => `${ox + p[0] * ok},${oy + p[1] * ok}`).join(' ')} fill="none" stroke="#C96A35" strokeWidth={2.5} strokeLinejoin="round" />
                    <rect x={ox + vx0 * ok} y={oy + vy0 * ok} width={vw * ok} height={vh * ok} fill="#ffe84f" fillOpacity={0.35} stroke={INK} strokeWidth={1.4} />
                  </g>
                )
              })()}
            </g>
            <circle cx={0} cy={0} r={62} fill="none" stroke={INK} strokeWidth={1.3} />
          </g>
        )}
        {/* the view and the walk, in the map's other top corner */}
        <foreignObject x={PHONE ? 8 : MAP_RIGHT - 520} y={14} width={PHONE ? W - 16 : 500} height={46}>
          <div className="km-bar">
            <button type="button" className="km-walkbtn" aria-pressed={walking} onClick={() => (setFirst(false), walk())}>
              <img src="illustrations/child-catalog.svg" alt="" />
              {walking ? 'לעצור' : 'ללכת בדרך'}
            </button>
            <div className="km-seg" role="group" aria-label="איך לראות">
              {(
                [
                  ['flat', 'מפה'],
                  ['lifted', 'שכבות מורמות'],
                  ['spread', 'כל השכבות'],
                ] as const
              ).map(([m, label]) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => (stopWalk(), setFirst(false), setMode(m))}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        </foreignObject>
        {/* the catalog on the map itself: its twelve drawings in a tray along the map's bottom edge, where the hand already is.
            Press one and the map lights where it stands and where it could stand (Dania, 9.12.2026: "not clear, not accessible") */}
        {mode === 'flat' && (
          <foreignObject x={MAP_RIGHT - 262} y={66} width={252} height={260} pointerEvents="none">
            <div className="km-catbox-wrap">
              {catOpen ? (
                <div className="km-catbox" role="group" aria-label="קטלוג" style={{ pointerEvents: 'auto' }}>
                  <div className="km-panelhead">
                    <span title="קטלוג"><svg width="22" height="22" viewBox="0 0 18 18" aria-hidden="true"><path d="M9,1.5 L16.5,5.5 L9,9.5 L1.5,5.5 Z" fill="#fff" stroke={INK} strokeWidth="1.2" /><path d="M1.5,5.5 V12.5 L9,16.5 V9.5 Z" fill="#e9e4da" stroke={INK} strokeWidth="1.2" /><path d="M16.5,5.5 V12.5 L9,16.5 V9.5 Z" fill="#ffe84f" stroke={INK} strokeWidth="1.2" /></svg></span>
                    <button type="button" className="km-panelclose" aria-label="לסגור את הקטלוג" onClick={() => setCatOpen(false)}>✕</button>
                  </div>
                  <div className="km-catgrid">
                    {catalogItems.map((c) => {
                      const pressed = sel.kind === 'item' && sel.n === c.n
                      return (
                        <button
                          key={c.n}
                          type="button"
                          aria-pressed={pressed}
                          title={c.name}
                          aria-label={`פריט ${c.n}: ${c.name}`}
                          onClick={() => (pressed ? back() : choose({ kind: 'item', n: c.n }))}
                          onMouseEnter={() => setHover({ kind: 'item', n: c.n })}
                          onMouseLeave={() => setHover(null)}
                        >
                          <img src={c.image} alt="" />
                        </button>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <button type="button" className="km-roundopen" style={{ pointerEvents: 'auto' }} aria-label="לפתוח את הקטלוג" title="קטלוג" onClick={() => setCatOpen(true)}>
                  <svg width="22" height="22" viewBox="0 0 18 18" aria-hidden="true"><path d="M9,1.5 L16.5,5.5 L9,9.5 L1.5,5.5 Z" fill="#fff" stroke={INK} strokeWidth="1.2" /><path d="M1.5,5.5 V12.5 L9,16.5 V9.5 Z" fill="#e9e4da" stroke={INK} strokeWidth="1.2" /><path d="M16.5,5.5 V12.5 L9,16.5 V9.5 Z" fill="#ffe84f" stroke={INK} strokeWidth="1.2" /></svg>
                </button>
              )}
            </div>
          </foreignObject>
        )}
        {/* the eight layers: always at hand on the map's edge, as their signs only (the name shows beside a sign under the pointer).
            Pressing one filters the map to it and opens it (Dania, 9.12.2026: "accessible all the time, but not heavy") */}
        {mode === 'flat' && (
          <foreignObject x={MAP_RIGHT - 52} y={PHONE ? 112 : 336} width={46} height={PHONE ? H - 124 : 10 * 42 + 24}>
            <ul className={`km-layerrail${CALM ? " is-calm" : ""}`} aria-label="שכבות">
              {LAYERS.map((l) => {
                const pressed = filt.includes(`L:${l.id}`)
                return (
                  <li key={l.id}>
                    <button
                      type="button"
                      aria-pressed={pressed}
                      aria-label={l.name}
                      title={l.name}
                      onClick={() => (toggleFilt(`L:${l.id}`), !pressed && choose({ kind: 'layer', id: l.id }))}
                      onMouseEnter={() => setHover({ kind: 'layer', id: l.id })}
                      onMouseLeave={() => setHover(null)}
                    >
                      <LayerGlyph id={l.id} size={30} />
                    </button>
                  </li>
                )
              })}
              {/* what the street already has, in the same round signs, after a gap */}
              <li className="km-railgap" aria-hidden="true" />
              {(
                [
                  ['עצים וצל', treesOn, () => (sel.kind === 'trees' ? back() : choose({ kind: 'trees' })), <TreeMark key="t" size={22} />],
                  ['גינות וגנים', assets, () => (sel.kind === 'gardens' ? back() : choose({ kind: 'gardens' })), <GardenMark key="g" size={20} />],
                ] as const
              ).map(([name, on, act, mark]) => (
                <li key={name}>
                  <button type="button" aria-pressed={on} aria-label={name} title={name} onClick={act}>
                    {mark}
                  </button>
                </li>
              ))}
            </ul>
          </foreignObject>
        )}
        {ways && mode === 'flat' && !PHONE && (
          <foreignObject x={6} y={H - STRIP - 6} width={PANEL_X - 36} height={STRIP} overflow="visible">
            <WaysKey shown={shown} set={setShown} lamps={lampsKey} />
          </foreignObject>
        )}
        {/* the legend: a box on the map, as on the city map page; it holds every sign the map is showing now */}
        <foreignObject x={10} y={PHONE ? 106 : 150} width={258} height={PHONE ? H - 114 : H - 150 - STRIP} pointerEvents="none">
          <div className="km-maplegend">
            <div className={`km-legendbox${legendOpen ? '' : ' is-closed'}`} style={{ pointerEvents: 'auto' }}>
              <button type="button" className="km-legendhead" aria-expanded={legendOpen} aria-label="מקרא" title="מקרא" onClick={() => setLegendOpen(true)}>
                {/* the legend's own sign: three of its marks; closed, the legend is only this small round button */}
                <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
                  <circle cx="5" cy="5" r="3.2" fill={RED} />
                  <line x1="10" y1="5" x2="19" y2="5" stroke={INK} strokeWidth="1.6" />
                  <path d="M5,9 L8,14 L2,14 Z" fill={INK} />
                  <line x1="10" y1="12" x2="19" y2="12" stroke={INK} strokeWidth="1.6" />
                  <rect x="2" y="16.5" width="6" height="4" fill="none" stroke={INK} strokeWidth="1.2" />
                  <line x1="10" y1="18.5" x2="19" y2="18.5" stroke={INK} strokeWidth="1.6" />
                </svg>
              </button>
              {legendOpen && (
                <button type="button" className="km-panelclose km-legendclose" aria-label="לסגור את המקרא" onClick={() => setLegendOpen(false)}>
                  ✕
                </button>
              )}
              {filt.length > 0 && (
                <button type="button" className="km-filtclear" onClick={() => setFilt([])}>
                  ✕
                </button>
              )}
              {legendOpen && (
                <>
                  {treesOn && (
                    <ul className="km-legendlist km-legendlens">
                      <li><svg width="22" height="16" aria-hidden="true"><path d="M2,10 C4,3 12,1 18,5 C22,9 16,15 9,14 C4,14 1,13 2,10 Z" fill="#dbe8d2" stroke="#7f9f78" /></svg>צמרת עץ</li>
                      {!SCHOOL && <li><svg width="22" height="12" aria-hidden="true"><rect x="0" y="2" width="22" height="8" fill="#3f7a3b" fillOpacity="0.8" /></svg>מדרכה בצל, בשעה שנבחרה</li>}
                      {!SCHOOL && <li><svg width="22" height="12" aria-hidden="true"><rect x="0" y="2" width="22" height="8" fill="#F5C542" fillOpacity="0.85" /></svg>מדרכה בשמש</li>}
                      <li><TreeMark size={18} />{SCHOOL ? 'עץ גדול ליד תחנה' : 'תחנה בצל'}</li>
                      {!SCHOOL && <li><SunMark />תחנה בשמש</li>}
                    </ul>
                  )}
                  {assets && (
                    <ul className="km-legendlist km-legendlens">
                      <li><svg width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#cfe5c8" stroke="#4f7a4c" /><path d="M5.5,14.5 L8,5.5 L12,5.5 L14.5,14.5 M9,5.5 V11 M7.5,11 H10.5" fill="none" stroke="#2f2c2a" strokeWidth="1.2" /></svg>גן משחקים</li>
                      <li><svg width="20" height="20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#cfe5c8" stroke="#4f7a4c" /><line x1="10" y1="10" x2="10" y2="16" stroke="#5B5752" strokeWidth="1.4" /><circle cx="10" cy="7.5" r="4.5" fill="#9cc49a" stroke="#4f7a4c" /></svg>גינה</li>
                      <li><svg width="30" height="14" aria-hidden="true"><line x1="1" y1="7" x2="29" y2="7" stroke="#4f7a4c" strokeWidth="1.6" strokeDasharray="3 3" /></svg>מרחק מתחנה</li>
                    </ul>
                  )}
                  {SCHOOL && <Switches on={over} toggle={flipOver} set={setAllOver} />}
                  {!SCHOOL && (
                  <ul className="km-legendlist">
              <li>
                <svg width="30" height="12" aria-hidden="true"><line x1="2" y1="6" x2="28" y2="6" stroke="#C96A35" strokeWidth="3" /></svg>
                הדרך
              </li>
              <li>
                <svg width="30" height="16" aria-hidden="true">
                  {['#e8735a', '#6fb1de', '#f2d24b'].map((c, i) => <line key={c} x1="2" y1={4 + i * 4} x2="28" y2={4 + i * 4} stroke={c} strokeWidth="3" />)}
                </svg>
                שכבה
              </li>
              <li>
                <svg width="34" height="20" aria-hidden="true"><path d="M2,4 L8,4 C12,4 12,10 17,10 C22,10 22,4 26,4 L32,4" fill="none" stroke="#e8735a" strokeWidth="3" /><path d="M2,16 L8,16 C12,16 12,10 17,10 C22,10 22,16 26,16 L32,16" fill="none" stroke="#f2d24b" strokeWidth="3" /><circle cx="17" cy="10" r="5" fill="none" stroke={INK} strokeWidth="1.6" /></svg>
                קשר בין שכבות
              </li>
              <li>
                <button type="button" className="km-filt" aria-pressed={filt.includes('station')} onClick={() => toggleFilt('station')}>
                  <svg width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="9" fill={INK} stroke="#fff" strokeWidth="2" /><text x="11" y="15" textAnchor="middle" fontSize="11" fill="#fff" fontWeight="700">1</text></svg>
                  תחנה של הלוח
                </button>
              </li>
              <li>
                <button type="button" className="km-filt" aria-pressed={filt.includes('ring')} onClick={() => toggleFilt('ring')}>
                  <svg width="26" height="26" aria-hidden="true">{typeRing(13, 13, 10.5, ['safety', 'play', 'community'])}<circle cx="13" cy="13" r="7" fill={RED} stroke="#fff" strokeWidth="1.5" /></svg>
                  תחנות אפשריות
                </button>
              </li>
              <li>
                <button type="button" className="km-filt" aria-pressed={filt.includes('crossing')} onClick={() => toggleFilt('crossing')}>
                  <svg width="22" height="16" aria-hidden="true"><rect x="1" y="2" width="20" height="12" rx="3" fill={INK} />{[5, 9, 13, 17].map((d) => <rect key={d} x={d - 1} y="4.5" width="2" height="7" fill="#fff" />)}</svg>
                  מעבר חצייה
                </button>
              </li>
              <li>
                <button type="button" className="km-filt" aria-pressed={filt.includes('gather')} onClick={() => toggleFilt('gather')}>
                  <svg width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="#f6d55c" stroke="#b8860f" strokeDasharray="3 2" /></svg>
                  מקום שהייה
                </button>
              </li>
              <li>
                <button type="button" className="km-filt" aria-pressed={filt.includes('site')} onClick={() => toggleFilt('site')}>
                  <svg width="16" height="14" aria-hidden="true"><rect x="2" y="2" width="12" height="10" fill="#f7d9d2" stroke={RED} strokeDasharray="3 2" /></svg>
                  אתר בנייה
                </button>
              </li>
              <li>
                <button type="button" className="km-filt" aria-pressed={filt.includes('turn')} onClick={() => toggleFilt('turn')}>
                  <svg width="14" height="12" aria-hidden="true"><path d="M2,9 L7,3 L12,9" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" /></svg>
                  פנייה
                </button>
              </li>
              <li>
                <button type="button" className="km-filt" aria-pressed={filt.includes('risk')} onClick={() => toggleFilt('risk')}>
                  <svg width="14" height="12" aria-hidden="true"><path d="M7,1 L13,11 L1,11 Z" fill={RED} /></svg>
                  סיכון
                </button>
              </li>
              <li>
                <svg width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="9" fill="#fff" stroke={INK} strokeWidth="1.4" strokeDasharray="3 2" /><text x="11" y="15" textAnchor="middle" fontSize="11" fill={INK} fontWeight="700">3</text></svg>
                תחנה בלי מקום ידוע
              </li>
              <li>
                <svg width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="10" fill="#fff" stroke={INK} /><circle cx="11" cy="11" r="4.5" fill="#F5D33F" stroke={INK} /></svg>
                קטע בשמש
              </li>
                  </ul>
                  )}
                </>
              )}
            </div>
          </div>
        </foreignObject>
        <PanelHost under={under}>
          <div className="km-side">
            <div className="km-nav">
              <button type="button" onClick={back} disabled={hist.length === 0} aria-label="חזרה צעד אחד">
                <svg width="16" height="12" viewBox="0 0 16 12" aria-hidden="true"><path d="M2,6 H14 M9,1 L14,6 L9,11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                חזרה
              </button>
              <button type="button" onClick={home} disabled={sel.kind === 'intro'}>
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2,7 L7,2 L12,7 M3.5,6 V12 H10.5 V6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
                להתחלה
              </button>
            </div>
            {/* the schools of the section: this map is ארנון's, the others open beside it */}
            {sel.kind === 'intro' && schools}
            <Explain
              extra={extra}
              switches={<LayerSwitches all={SCHOOL?.switches ?? []} on={over} toggle={flipOver} set={setAllOver} />}
              sel={sel}
              mode={mode}
              onSel={choose}
              tryIt={{
                station: () => (setMode('flat'), choose({ kind: 'station', id: SCHOOL ? ORDER[ORDER.length - 1] : 'tama' })),
                layer: () => (setMode('flat'), choose({ kind: 'layer', id: 'safety' })),
                place: () => (setMode('flat'), choose({ kind: 'place', id: PLACES[0].id })),
                walk: () => (setFirst(false), walk()),
                zoom: () => (setMode('flat'), setFirst(false), flyTo(SCHOOL ? PT[ORDER[ORDER.length - 1]] : PT.crossing, 3.2)),
                spread: () => (stopWalk(), setFirst(false), setMode('spread')),
                trees: () => (setMode('flat'), choose({ kind: 'trees' })),
              }}
            />
          </div>
        </PanelHost>
      </svg>
      {PHONE && ways && mode === 'flat' && <WaysKey shown={shown} set={setShown} lamps={lampsKey} folds />}
      {/* on a phone the text panel is an ordinary block under the map */}
      {PHONE && <div ref={setUnder} className="km-under" />}
    </div>
  )
}
/** the text panel's place: beside the map on the plate, or (on a phone) in the block under it */
function PanelHost({ under, children }: { under: HTMLDivElement | null; children: ReactElement }) {
  if (!PHONE) return <foreignObject x={PANEL_X} y={14} width={W - PANEL_X - 30} height={H - 28}>{children}</foreignObject>
  return under ? createPortal(children, under) : null
}

// a round lens of the city map, magnified around a frame point
function MapLens({ at, size = 150, zoom = 900, label }: { at: [number, number]; size?: number; zoom?: number; label?: string }) {
  const id = `km-ml-${at[0]}-${at[1]}`
  return (
    <svg className="km-maplens" width={size} height={size} viewBox={`${at[0] - zoom / 2} ${at[1] - zoom / 2} ${zoom} ${zoom}`} role="img" aria-label={label ?? 'קטע מהמפה'}>
      <clipPath id={id}>
        <circle cx={at[0]} cy={at[1]} r={zoom / 2 - 4} />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <Base />
      </g>
      <circle cx={at[0]} cy={at[1]} r={zoom / 2 - 4} fill="none" stroke={INK} strokeWidth={zoom / 120} />
      <circle cx={at[0]} cy={at[1]} r={zoom / 40} fill="#ffe84f" stroke={INK} strokeWidth={zoom / 200} />
    </svg>
  )
}

function Squares({ list }: { list: { c: SquareCell; i: number }[] }) {
  return (
    <ul className="km-list">
      {list.map(({ c }) => (
        <li key={c.id}>
          <span className="km-num">{c.number}</span>
          {c.today && <span className="km-today">{c.today}</span>}
          <span>{c.responsive}</span>
        </li>
      ))}
    </ul>
  )
}

// the co-occurrence matrix of the eight layers: a circle = how many stations hold both; a ring = one square holds both
function Matrix({ sel, onSel }: { sel: Sel; onSel: (s: Sel) => void }) {
  const c = 25
  const lab = 118
  const n = LAYERS.length
  // right to left: the first layer is the rightmost column, as the rows read
  const colX = (j: number) => (n - 1 - j) * c + c / 2
  return (
    <div className="km-matrix">
      <h3>השכבות נפגשות</h3>
      <svg className="km-mkey" width={n * c + lab} height={30} aria-hidden="true">
        <circle cx={n * c + lab - 10} cy={15} r={4.5} fill="#E7E1D7" stroke={INK} strokeWidth={0.8} />
        <text x={n * c + lab - 20} y={19} direction="rtl" textAnchor="start" className="km-mlab">תחנה אחת</text>
        <circle cx={n * c + lab - 92} cy={15} r={6.5} fill="#E7E1D7" stroke={INK} strokeWidth={0.8} />
        <text x={n * c + lab - 104} y={19} direction="rtl" textAnchor="start" className="km-mlab">שתיים</text>
        <circle cx={n * c + lab - 160} cy={15} r={4.5} fill="#E7E1D7" stroke={INK} strokeWidth={0.8} />
        <circle cx={n * c + lab - 160} cy={15} r={7.4} fill="none" stroke={INK} strokeWidth={1.5} />
        <text x={n * c + lab - 174} y={19} direction="rtl" textAnchor="start" className="km-mlab">באותה משבצת</text>
      </svg>
      <svg width={n * c + lab} height={n * c + 4 + 16} role="grid" aria-label="מטריצת הקשרים בין השכבות">
        {LAYERS.map((b, j) => (
          <circle key={b.id} cx={colX(j)} cy={7} r={4.5} fill={layerColours[b.id]} stroke={INK} strokeWidth={0.8}>
            <title>{b.name}</title>
          </circle>
        ))}
        <g transform="translate(0,16)">
        {LAYERS.map((a, i) => (
          <g key={a.id} role="row">
            <circle cx={n * c + 10} cy={i * c + c / 2} r={4.5} fill={layerColours[a.id]} stroke={INK} strokeWidth={0.8} />
            <text x={n * c + 20} y={i * c + c / 2 + 4} direction="rtl" textAnchor="end" className="km-mlab">
              {a.name}
            </text>
            {LAYERS.map((b, j) => {
              const x = colX(j)
              const y = i * c + c / 2
              if (j === i) return <circle key={b.id} cx={x} cy={y} r={4} fill={layerColours[a.id]} stroke={INK} strokeWidth={0.6} />
              if (j < i) return null
              const m = meetAt(a.id, b.id).length
              const same = sameSquare(a.id, b.id).length > 0
              const chosen = sel.kind === 'pair' && ((sel.a === a.id && sel.b === b.id) || (sel.a === b.id && sel.b === a.id))
              const pick = () => m && onSel({ kind: 'pair', a: a.id, b: b.id })
              return (
                <g
                  key={b.id}
                  role="gridcell"
                  tabIndex={m ? 0 : -1}
                  aria-label={`${a.name} ו${b.name}: ${m} תחנות${same ? ', באותה משבצת' : ''}`}
                  style={{ cursor: m ? 'pointer' : 'default' }}
                  onClick={pick}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      pick()
                    }
                  }}
                >
                  <rect x={x - c / 2} y={y - c / 2} width={c} height={c} fill={chosen ? '#ffe84f' : 'transparent'} />
                  <title>{`${a.name} ו${b.name}: ${m ? `${m === 1 ? 'תחנה אחת' : `${m} תחנות`}${same ? ', באותה משבצת' : ''}` : 'לא נפגשות'}`}</title>
                  {m ? <circle cx={x} cy={y} r={2.5 + m * 2} fill="#E7E1D7" stroke={INK} strokeWidth={0.8} /> : <circle cx={x} cy={y} r={1.3} fill={INK} opacity={0.4} />}
                  {same && <circle cx={x} cy={y} r={2.5 + m * 2 + 2.6} fill="none" stroke={INK} strokeWidth={1.5} />}
                </g>
              )
            })}
          </g>
        ))}
        </g>
      </svg>
      <details className="km-how">
        <summary>איך קוראים</summary>
        <p className="km-small">כל שכבה פוגשת שכבה אחרת בתחנות של הדרך. לחצו על עיגול: המפה תראה איפה הן נפגשות.</p>
        <p className="km-small">גדר האבן לא מופיעה: אין לה נקודה במפה ואין לה פריט בקטלוג.</p>
      </details>
    </div>
  )
}

// ---------- all the layers, spread over the whole map: one plate per layer, and one with all of them ----------
const VB = { x: 250, y: 250, w: 3700, h: 2700 }
const layerSpread = (id: string) => ({
  stations: ORDER.filter((s) => count(s, id) > 0),
  stated: PLACES.filter((p) => placeLayers(p).stated.includes(id)),
  maybe: PLACES.filter((p) => placeLayers(p).maybe.includes(id)),
})
function Plate({ x, y, w, title, sub, onClick, children }: { x: number; y: number; w: number; title: string; sub: string; onClick?: () => void; children: React.ReactNode }) {
  const h = (w * VB.h) / VB.w
  return (
    <g className={onClick ? 'km-plate' : undefined} {...(onClick ? { role: 'button', tabIndex: 0, 'aria-label': title, onClick, onKeyDown: (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onClick()) } : {})}>
      <text x={x + w} y={y + 14} textAnchor="start" direction="rtl" className="km-platetitle">
        {title}
      </text>
      <text x={x} y={y + 14} textAnchor="end" direction="rtl" className="km-platesub" style={PHONE ? { display: 'none' } : undefined}>
        {sub}
      </text>
      <svg x={x} y={y + 22} width={w} height={h} viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`}>
        <rect x={VB.x} y={VB.y} width={VB.w} height={VB.h} fill="#fff" />
        <Base opacity={0.3} />
        <polyline points={ROUTE.map((p) => p.join(',')).join(' ')} fill="none" stroke="#C96A35" strokeOpacity={0.3} strokeWidth={22} strokeLinejoin="round" />
        {children}
        <rect x={VB.x} y={VB.y} width={VB.w} height={VB.h} fill="none" stroke={INK} strokeWidth={6} />
      </svg>
    </g>
  )
}
function Spread({ onLayer }: { onLayer: (id: string) => void }) {
  const cols = 3
  const gap = PHONE ? 10 : 16
  const w = ((PHONE ? W - 40 : PANEL_X - 120) - gap * (cols - 1)) / cols
  const h = (w * VB.h) / VB.w + 30
  const at = (i: number) => [20 + (cols - 1 - (i % cols)) * (w + gap), 60 + Math.floor(i / cols) * (h + 6)]
  const sq = 64
  return (
    <g>
      {LAYERS.map((l, i) => {
        const sp = layerSpread(l.id)
        const [x, y] = at(i)
        const c = layerColours[l.id]
        return (
          <Plate key={l.id} x={x} y={y} w={w} title={l.name} sub={`${sp.stations.length} תחנות · ${sp.stated.length} מקומות · ${sp.maybe.length} בהצעה`} onClick={() => onLayer(l.id)}>
            <polyline points={stretch(sp.stations).map((p) => p.join(',')).join(' ')} fill="none" stroke={c} strokeWidth={30} strokeLinejoin="round" strokeLinecap="round" />
            {sp.maybe.map((p) => (
              <circle key={p.id} cx={p.at[0]} cy={p.at[1]} r={sq / 2} fill="#fff" stroke={c} strokeWidth={14} />
            ))}
            {sp.stated.map((p) => (
              <circle key={p.id} cx={p.at[0]} cy={p.at[1]} r={sq / 2} fill={c} stroke={INK} strokeWidth={6} />
            ))}
            {sp.stations.map((s) => (
              <circle key={s} cx={PT[s][0]} cy={PT[s][1]} r={40 + 28 * count(s, l.id)} fill={c} stroke={INK} strokeWidth={7} />
            ))}
          </Plate>
        )
      })}
      {(() => {
        const [x, y] = at(8)
        const pts: { id: string; at: [number, number]; full: string[]; half: string[] }[] = [
          ...ORDER.map((s) => ({ id: s, at: PT[s], full: LAYERS.filter((l) => count(s, l.id) > 0).map((l) => l.id), half: [] as string[] })),
          ...PLACES.map((p) => ({ id: p.id, at: p.at, full: placeLayers(p).stated, half: placeLayers(p).maybe })),
        ].filter((p) => p.full.length + p.half.length > 0)
        return (
          <Plate x={x} y={y} w={w} title="כולן יחד" sub="בכל נקודה: השכבות שלה">
            {pts.map((p) => (
              <g key={p.id}>
                {LAYERS.map((l, i) => {
                  const a = ((-90 + i * 45) * Math.PI) / 180
                  const cx = p.at[0] + Math.cos(a) * 46
                  const cy = p.at[1] + Math.sin(a) * 46
                  return p.full.includes(l.id) ? (
                    <circle key={l.id} cx={cx} cy={cy} r={22} fill={layerColours[l.id]} stroke={INK} strokeWidth={4} />
                  ) : p.half.includes(l.id) ? (
                    <circle key={l.id} cx={cx} cy={cy} r={17} fill="#fff" stroke={layerColours[l.id]} strokeWidth={9} />
                  ) : null
                })}
              </g>
            ))}
          </Plate>
        )
      })()}
    </g>
  )
}

// the catalog against the layers: a full dot = the item answers a board square of that layer; a ring = by the layer's definition (proposal)
function LayerTable({ onSel }: { onSel: (s: Sel) => void }) {
  return (
    <table className="km-lt">
      <thead>
        <tr>
          <th />
          {LAYERS.map((l) => (
            <th key={l.id} title={l.name}>
              <i style={{ background: layerColours[l.id] }} />
              <span>{l.name}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {catalogItems.map((it) => {
          const m = itemLayerMap(it.n)
          return (
            <tr key={it.n}>
              <th>
                <button type="button" className="km-inline" onClick={() => onSel({ kind: 'item', n: it.n })}>
                  {it.name}
                </button>
              </th>
              {LAYERS.map((l) => {
                const def = m.byDefinition.find((x) => x.layer === l.id)
                return (
                  <td key={l.id} title={m.board.includes(l.id) ? `${l.name}: מהלוח` : def ? `${l.name} (הצעה): ${def.why}` : ''}>
                    {m.board.includes(l.id) ? <b style={{ background: layerColours[l.id] }} /> : def ? <u style={{ borderColor: layerColours[l.id] }} /> : null}
                  </td>
                )
              })}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

type TryIt = Record<'station' | 'layer' | 'place' | 'walk' | 'zoom' | 'spread' | 'trees', () => void>
function Tile({ onClick, title, hint, children }: { onClick: () => void; title: string; hint: string; children: React.ReactNode }) {
  return (
    <button type="button" className="km-tile" title={hint} onClick={onClick}>
      <span className="km-tilepic">{children}</span>
      <b>{title}</b>
    </button>
  )
}
function Tiles({ tryIt }: { tryIt: TryIt }) {
  return (
    <div className="km-tiles">
      <Tile onClick={tryIt.station} title="תחנה" hint="לחצו על תמונה במפה">
        <svg viewBox="0 0 80 64" aria-hidden="true">
          <circle cx={40} cy={54} r={8} fill={PAPER} stroke={INK} />
          <line x1={40} y1={46} x2={40} y2={38} stroke={INK} strokeWidth={1.4} />
          <rect x={18} y={4} width={44} height={34} rx={5} fill="#fff" stroke={INK} />
          <image href="illustrations/door.responsive.svg" x={20} y={6} width={40} height={30} />
          <circle cx={62} cy={4} r={6} fill={INK} />
        </svg>
      </Tile>
      <Tile onClick={tryIt.layer} title="שכבה" hint="בחרו צבע במקרא">
        <svg viewBox="0 0 80 64" aria-hidden="true">
          <polyline points="8,48 30,24 72,44" fill="none" stroke="#C96A35" strokeOpacity={0.3} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="30,24 72,44" fill="none" stroke={layerColours.safety} strokeWidth={5} strokeLinecap="round" />
          <circle cx={30} cy={24} r={7} fill="none" stroke={layerColours.safety} strokeWidth={3} />
          <circle cx={72} cy={44} r={6} fill="none" stroke={layerColours.safety} strokeWidth={3} />
        </svg>
      </Tile>
      <Tile onClick={tryIt.place} title="מקום" hint="מספר אדום: מה יכול לעמוד שם">
        <svg viewBox="0 0 80 64" aria-hidden="true">
          <circle cx={15} cy={47} r={8} fill={RED} stroke="#fff" strokeWidth={1.5} />
          <circle cx={21} cy={41} r={3.4} fill="#F5D33F" stroke="#fff" />
          <path d="M24,42 Q34,30 40,26" fill="none" stroke={INK} strokeDasharray="2 3" />
          <image href="catalog/11.svg" x={36} y={2} width={42} height={42} />
        </svg>
      </Tile>
      <Tile onClick={tryIt.walk} title="ללכת" hint="הילדה עוברת בתחנות">
        <svg viewBox="0 0 80 64" aria-hidden="true">
          <polyline points="6,56 40,40 74,54" fill="none" stroke="#C96A35" strokeWidth={2} strokeDasharray="1 5" strokeLinecap="round" />
          <image href="illustrations/child-catalog.svg" x={33} y={2} width={14} height={44} />
        </svg>
      </Tile>
      <Tile onClick={tryIt.zoom} title="להתקרב" hint="גלגלת מגדילה, גרירה מזיזה">
        <MapLens at={[2217, 1973]} size={64} zoom={500} label="" />
      </Tile>
      <Tile onClick={tryIt.trees} title="עצים וצל" hint="איפה יש צל בדרך">
        <svg viewBox="0 0 80 64" aria-hidden="true">
          <rect x={6} y={50} width={68} height={8} fill="#e9dfcf" />
          <rect x={6} y={50} width={20} height={8} fill="#4f8a4a" fillOpacity={0.8} />
          <rect x={56} y={50} width={18} height={8} fill="#4f8a4a" fillOpacity={0.5} />
          <line x1={16} y1={30} x2={16} y2={48} stroke="#5B5752" strokeWidth={2} />
          <circle cx={16} cy={22} r={13} fill="#dbe8d2" stroke="#7f9f78" />
          <circle cx={46} cy={18} r={7} fill="#F5D33F" stroke={INK} />
        </svg>
      </Tile>
      <Tile onClick={tryIt.spread} title="כל השכבות" hint="מפה לכל שכבה">
        <svg viewBox="0 0 80 64" aria-hidden="true">
          {LAYERS.map((l, i) => (
            <rect key={l.id} x={10 + (i % 3) * 21} y={4 + Math.floor(i / 3) * 19} width={18} height={16} fill="#fff" stroke={layerColours[l.id]} strokeWidth={3} />
          ))}
          <rect x={52} y={42} width={18} height={16} fill="#fff" stroke={INK} />
        </svg>
      </Tile>
    </div>
  )
}

function Explain({ sel, mode, onSel, tryIt, extra, switches }: { sel: Sel; mode: Mode; onSel: (s: Sel) => void; tryIt: TryIt; extra?: Extra; switches?: ReactElement }) {
  if (sel.kind === 'intro' && mode === 'spread')
    return (
      <div className="km-text">
        <h2>איך השכבות נפרסות על המפה</h2>
        <p className="km-small">מפה אחת לכל שכבה. עיגול גדול: תחנה של הלוח. עיגול מלא: מקום שפריט מהקטלוג עומד בו. טבעת: מקום שפריט יכול לעמוד בו (הצעה). לחיצה על מפה פותחת את השכבה.</p>
        <h3>כל פריט, והשכבות שלו</h3>
        <p className="km-small">
          <span className="km-dotfull" /> מהלוח: הפריט עונה על משבצת של השכבה. <span className="km-dotring" /> <span className="km-propose">הצעה</span> לפי מה שהשכבה עושה. מעבר עם העכבר מראה למה.
        </p>
        <LayerTable onSel={onSel} />
      </div>
    )
  if (sel.kind === 'intro')
    return (
      <div className="km-text">
        {/* another school opens quiet: its name, and doors to the rest (the tiles to try are behind one of them) */}
        {SCHOOL && extra?.({ tiles: <Tiles tryIt={tryIt} />, switches: switches! })}
        {!SCHOOL && <Tiles tryIt={tryIt} />}
        {/* the board's squares are ארנון's: no layer meets another at a station of a school that has no board yet */}
        {!SCHOOL && <Matrix sel={sel} onSel={onSel} />}
      </div>
    )
  if (sel.kind === 'pair') {
    const a = LAYERS.find((x) => x.id === sel.a)!
    const b = LAYERS.find((x) => x.id === sel.b)!
    const same = sameSquare(a.id, b.id)
    const both = [...catalogItems.map((c) => c.n), ...Object.keys(BOARD_ITEMS).map(Number)].filter((n) => itemLayers(n).includes(a.id) && itemLayers(n).includes(b.id))
    const W = 300
    const x = (i: number) => W - 20 - i * ((W - 40) / (ORDER.length - 1))
    return (
      <div className="km-text">
        <span className="km-kind">שתי שכבות</span>
        <h2>
          <LayerGlyph id={a.id} size={28} /> {a.name} <span className="km-and">+</span> <LayerGlyph id={b.id} size={28} /> {b.name}
        </h2>
        {/* on the walk: each station shows which of the two it has; where both are, the circle is split in their two colours */}
        <span className="km-label">בדרך, מהדלת לשער</span>
        <svg className="km-walkline" width={W} height={64} viewBox={`0 0 ${W} 64`} role="img" aria-label="איפה בדרך">
          <line x1={x(0)} y1={30} x2={x(ORDER.length - 1)} y2={30} stroke={INK} strokeWidth={1.4} />
          {ORDER.map((s, i) => {
            const ha = count(s, a.id) > 0
            const hb = count(s, b.id) > 0
            const r = ha && hb ? 14 : ha || hb ? 10 : 6
            const cx = x(i)
            return (
              <g key={s} onClick={() => onSel({ kind: 'station', id: s })} style={{ cursor: 'pointer' }}>
                <title>{`${stationName(s)}: ${ha && hb ? 'שתיהן' : ha ? a.name : hb ? b.name : 'אף אחת'}`}</title>
                {ha && hb ? (
                  <>
                    <path d={`M${cx},${30 - r} A${r},${r} 0 0,0 ${cx},${30 + r} Z`} fill={layerColours[a.id]} />
                    <path d={`M${cx},${30 - r} A${r},${r} 0 0,1 ${cx},${30 + r} Z`} fill={layerColours[b.id]} />
                  </>
                ) : (
                  <circle cx={cx} cy={30} r={r} fill={ha ? layerColours[a.id] : hb ? layerColours[b.id] : PAPER} stroke={ha || hb ? 'none' : INK} strokeWidth={1.2} />
                )}
                <text x={cx} y={58} textAnchor="middle" fontSize={10} fill={INK}>{i + 1}</text>
              </g>
            )
          })}
        </svg>
        {same.length > 0 && (
          <>
            <span className="km-label">באותה משבצת בלוח</span>
            <Squares list={same} />
          </>
        )}
        {both.length > 0 && (
          <>
            <span className="km-label">מהקטלוג, נותנים את שתיהן</span>
            <div className="km-pcards">
              {both.map((n) => (
                <ItemCard key={n} n={n} onSel={onSel} />
              ))}
            </div>
          </>
        )}
        <Matrix sel={sel} onSel={onSel} />
      </div>
    )
  }
  if (sel.kind === 'trees') return <TreesPanel onSel={onSel} />
  if (sel.kind === 'gardens') return <GardensPanel onSel={onSel} />
  if (sel.kind === 'chance') return <ChancePanel asset={sel.asset} i={sel.i} onSel={onSel} />
  if (sel.kind === 'place') {
    const pl = placeOf(sel.id)!
    return (
      <div className="km-text">
        <span className="km-kind">מקום במפה</span>
        <h2>{pl.kind === 'tag' ? <bdi>{pl.title}</bdi> : pl.title}</h2>
        <div className="km-pair">
          <MapLens at={pl.at} size={120} zoom={700} label={`${pl.title} במפה`} />
          {pl.body && <p className="km-small">{pl.body}</p>}
        </div>
        {pl.kind === 'crossing' && !SCHOOL && CROSSING_WIDTH[pl.title.replace(/\D/g, '')]?.metres > 0 && (() => {
          const w = CROSSING_WIDTH[pl.title.replace(/\D/g, '')]
          return (
            <p>
              <span className="km-label">חוצים את {w.street}</span>
              {w.metres} מ׳ מגבול מגרש לגבול מגרש{w.oneway ? ', חד־סטרי' : ''}
              {w.road === 'secondary' ? '. ציר ראשי, פי שלושה מהרחובות סביבו.' : '.'}
            </p>
          )
        })()}
        <PlaceTypes pl={pl} onSel={onSel} />
      </div>
    )
  }
  if (sel.kind === 'layer') return <LayerPanel id={sel.id} onSel={onSel} />
  if (sel.kind === 'station') {
    const st = stationsNow().find((x) => x.id === sel.id)!
    const v = vignetteOf(st.id)
    return (
      <div className="km-text">
        <span className="km-kind">תחנה</span>
        <h2>{st.name}</h2>
        {FEET[st.id] && (!SCHOOL || nearestTree(FEET[st.id])) && (() => {
          const sh = shadeAt(FEET[st.id])
          return (
            <button type="button" className="km-shadeline" onClick={() => onSel({ kind: 'trees' })}>
              {sh > SHADED ? <TreeMark size={18} /> : <SunMark />}
              {sh > SHADED ? (SHADE.length ? `בצל עצים: ${Math.round(sh * 100)}% מרוחב הרחוב` : 'עץ גדול ליד') : 'בשמש: אין כאן צל של עץ'}
            </button>
          )
        })()}
        {v && <img className="km-big" src={`illustrations/${v}.responsive.svg`} alt="העיר עונה" />}
        <div className="km-thumbrow">
          <figure>
            <MapLens at={PT[st.id]} size={84} label={`${st.name} במפה`} />
            <figcaption>במפה</figcaption>
          </figure>
          {v && (
            <figure>
              <img src={`illustrations/${v}.today.svg`} alt="" />
              <figcaption>היום</figcaption>
            </figure>
          )}
        </div>
        {SCHOOL ? (
          // another school: the station is one of Aya's marks; what the catalog can put at such a place, by the same rule as any place
          <>
            {stationPlace(st.id).body && <p className="km-small">{stationPlace(st.id).body}</p>}
            <PlaceTypes pl={stationPlace(st.id)} onSel={onSel} />
          </>
        ) : (
          <>
        <p>
          <span className="km-label">היום</span>
          {st.today}
        </p>
        <p>
          <span className="km-label">מה הילדה פוגשת</span>
          {st.childExperience}
        </p>
        <span className="km-label">השכבות בתחנה</span>
        <LayerNames ids={LAYERS.map((l) => l.id).filter((l) => count(st.id, l) > 0)} onSel={(x) => onSel(x.kind === 'layer' ? { kind: 'band', station: st.id, layer: x.id } : x)} />
        <Squares list={squares.filter(({ c }) => c.stationId === st.id)} />
          </>
        )}
        {itemsOf(st.id).length > 0 && (
          <>
            <span className="km-label">מהקטלוג</span>
            <div className="km-pcards">
              {itemsOf(st.id).map((n) => (
                <ItemCard key={n} n={n} onSel={onSel} />
              ))}
            </div>
          </>
        )}
      </div>
    )
  }
  if (sel.kind === 'band') {
    const l = LAYERS.find((x) => x.id === sel.layer)!
    return (
      <div className="km-text">
        <span className="km-kind">שכבה בתחנה</span>
        <h2>
          <i style={{ background: layerColours[l.id] }} />
          {l.name} · {stationName(sel.station)}
        </h2>
        <Squares list={squares.filter(({ c }) => c.stationId === sel.station && c.layerIds.includes(l.id))} />
        <p className="km-small">
          <button type="button" className="km-inline" onClick={() => onSel({ kind: 'layer', id: l.id })}>
            כל השכבה
          </button>
          {' · '}
          <button type="button" className="km-inline" onClick={() => onSel({ kind: 'station', id: sel.station })}>
            כל התחנה
          </button>
        </p>
      </div>
    )
  }
  const it = catalogItems.find((x) => x.n === sel.n)!
  const where = placesOfItem(it.n)
  const why = (NEED[it.n] ?? []).find((q) => q !== 'front' && q !== 'sidewalk') ?? null
  const need: Need = why ?? NEED[it.n]?.[0] ?? 'sidewalk'
  const fitTally = { yes: 0, tight: 0, unknown: 0 }
  for (const p of where.maybe) {
    const f = fitAt(it.n, p).state
    if (f === 'yes' || f === 'tight' || f === 'unknown') fitTally[f]++
  }
  return (
    <div className="km-text">
      <span className="km-kind">פריט {it.n} בקטלוג</span>
      <h2>{it.name}</h2>
      <img className="km-big" src={it.image} alt="" />
      <p className="km-small">{it.caption}</p>
      {/* the item explained in rows of signs: what kind of place it needs, its sizes, where on the map (and does it fit), what it gives.
          Each row starts with its sign; the words are one or two, the rest is in the tooltips (Dania, 9.12.2026) */}
      <p className="km-line">
        <span className="km-label">צריך</span>
        <svg width="22" height="22" aria-hidden="true"><NeedSign need={need} x={11} y={11} /></svg> {WHERE[it.n] ?? NEED_NAME[need]}
      </p>
      {DIMS[it.n] && (
        <p className="km-line">
          <span className="km-label">מידות</span>
          {DIMS[it.n].join(' · ')}
        </p>
      )}
      <span className="km-label">השכבות</span>
      <ItemLayers n={it.n} onSel={onSel} />
      <span className="km-label">במפה</span>
      <ItemPlaces stated={where.stated} maybe={where.maybe} why={why} fit={it.n === 1 ? fitTally : { yes: 0, tight: 0, unknown: 0 }} onSel={onSel} />
      {[1, 2, 12].includes(it.n) && !SCHOOL && (
        <details className="km-more">
          <summary>במציאות</summary>
          <p className="km-small">
            {it.n === 2 && (
              <>
                {PLATES.length} לוחות, אחד כל 60 ס״מ, לאורך {Math.round(PLATES_LENGTH)} מ׳ מהדלת עד השער, מטר אחד מגבול המגרש. 16 לוחות נופלים
                בצומת עם אפשטיין, ושם הקו נקטע. על המפה: כל ריבוע הוא לוח.
              </>
            )}
            {it.n === 12 && (
              <>
                השער סוגר נתיב של 3.0 מ׳. הרחוב בשער רחב {WALK_WIDTH.metres} מ׳; אחרי המדרכה (3.0) והנתיב נשארים {FAR_SIDE.gate} מ׳ לצד השני.
              </>
            )}
            {it.n === 1 && (
              <>
                הקלאס על הרחבת המדרכה, 2.2 מ׳ לתוך הכביש. הרחוב במעבר רחב {FAR_SIDE.crossingWidth} מ׳: מדרכה 3.0, הרחבה 2.2, נתיב 3.0, ונשארים{' '}
                {FAR_SIDE.crossing} מ׳ למדרכה שממול, פחות מ־2.4 שנדרשים ליד בית ספר.
              </>
            )}
          </p>
          <p className="km-small km-src">רוחב הרחוב: מגרשי העירייה (GIS תל אביב־יפו). סדר הרצועות: חתך א־א.</p>
        </details>
      )}
    </div>
  )
}

/** a place's station types as icons; under the chosen type, every catalog item of that type, with its sizes and whether it fits here */
function PlaceTypes({ pl, onSel }: { pl: Place; onSel: (s: Sel) => void }) {
  // in the catalog's own language (Dania, 9.12.2026: "patchy, crammed, not natural"): one quiet grey line of what the place has,
  // then the stations that fit as catalog drawings, each with its name and the signs of the layers it gives. Nothing else.
  const offers = [...new Set(offersOf(pl).filter((x) => x !== 'front' && x !== 'sidewalk'))]
  const trees = treesNear(pl.at)
  const cands = [...pl.items, ...pl.maybe]
  if (!cands.length) return null
  const ids = LAYERS.map((l) => l.id)
  const has = [...offers.map((x) => NEED_NAME[x]), ...(trees ? [`${trees} עצים גדולים`] : [])]
  return (
    <>
      {has.length > 0 && <p className="km-sub">{has.join(' · ')}</p>}
      {/* the colours around its mark on the map, drawn again here, each colour named */}
      {ringTypes(pl).length > 0 && (
        <div className="km-ringkey">
          <span className="km-label">הצבעים סביב הסימון במפה</span>
          <div className="km-ringrow">
            <svg width="64" height="64" viewBox="0 0 32 32" aria-hidden="true">
              {typeRing(16, 16, 11, ringTypes(pl))}
              <circle cx="16" cy="16" r="5" fill={RED} />
            </svg>
            <LayerNames ids={ringTypes(pl)} onSel={onSel} />
          </div>
          <p className="km-sub">כל צבע הוא שכבה שהתחנות כאן נותנות</p>
        </div>
      )}
      <span className="km-label">התחנות שמתאימות כאן</span>
      <div className="km-pcards">
        {cands.map((n) => {
          const need = (NEED[n] ?? []).find((x) => x !== 'front' && x !== 'sidewalk' && offers.includes(x))
          return (
            <button key={n} type="button" className="km-pcard" onClick={() => openItem(n, onSel)}>
              <img src={itemImg(n)} alt="" />
              <span className="km-pcardname">{itemName(n)}</span>
              <span className="km-pcardsub" title={need ? `צריך ${NEED_NAME[need]}, ויש כאן` : 'כתוב כאן בחומר'}>
                {ids.filter((l) => itemLayers(n).includes(l)).map((l) => (
                  <span key={l} title={LAYERS.find((x) => x.id === l)?.name}><LayerGlyph id={l} size={16} /></span>
                ))}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}


/** a small tree in the map's tree colours */
function TreeMark({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <line x1="8" y1="9" x2="8" y2="15" stroke="#5B5752" strokeWidth="1.4" />
      <circle cx="8" cy="6.5" r="5.5" fill="#dbe8d2" stroke="#7f9f78" />
    </svg>
  )
}

const chanceLayer = (n: number) => itemLayers(n)[0] ?? 'community'
const caption = (n: number) => catalogItems.find((c) => c.n === n)?.caption ?? ''
function ChanceDrawing({ asset, i, size = 60 }: { asset: AssetId; i: number; size?: number }) {
  const c = ASSET_INFO[asset].chances[i]
  return <img src={itemImg(c.item)} alt="" width={size} height={size * 1.1} style={{ objectFit: 'contain' }} />
}

/** the top of the tree every street asset inherits from, then the asset itself */
function AssetHead({ asset, onSel }: { asset: AssetId; onSel: (s: Sel) => void }) {
  const a = ASSET_INFO[asset]
  return (
    <>
      <span className="km-kind">{EXISTING.name}</span>
      <h2>
        {asset === 'trees' ? <TreeMark size={26} /> : <GardenMark size={26} />} {a.name}
      </h2>
      <ul className="km-gives">
        {a.gives.map((gv) => (
          <li key={gv.layer}>
            <button type="button" onClick={() => onSel({ kind: 'layer', id: gv.layer })} title={`${LAYERS.find((l) => l.id === gv.layer)?.name}: ${gv.what}`} aria-label={LAYERS.find((l) => l.id === gv.layer)?.name}>
              <LayerGlyph id={gv.layer} size={34} />
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
function Chances({ asset, onSel }: { asset: AssetId; onSel: (s: Sel) => void }) {
  return (
    <>
      
      <ul className="km-chances">
        {ASSET_INFO[asset].chances.map((c, i) => (
          <li key={c.item}>
            <button type="button" onClick={() => onSel({ kind: 'chance', asset, i })}>
              <ChanceDrawing asset={asset} i={i} />
              <span className="km-chancename">
                <LayerGlyph id={chanceLayer(c.item)} size={15} /> {itemName(c.item)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
function GardenMark({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2,15 V7 L8,1.5 L14,7 V15 Z" fill="#cfe5c8" stroke="#2f2c2a" />
    </svg>
  )
}

/** where on the walk a chance can stand: the stations that lean on the asset */
const chanceWhere = (asset: AssetId) =>
  ORDER.filter((id) => (asset === 'trees' ? shadeAt(FEET[id]) > SHADED : nearestGreen(FEET[id]).m <= NEAR_M))

function ChancePanel({ asset, i, onSel }: { asset: AssetId; i: number; onSel: (s: Sel) => void }) {
  const a = ASSET_INFO[asset]
  const c = a.chances[i]
  const lid = chanceLayer(c.item)
  const layer = LAYERS.find((l) => l.id === lid)!
  const square = c.square ? squares.find(({ c: q }) => q.id === c.square)?.c : undefined
  const where = chanceWhere(asset)
  return (
    <div className="km-text">
      <span className="km-kind">{BOARD_ITEMS[c.item] ? 'מהלוח' : `פריט ${c.item} בקטלוג`}</span>
      <h2>{itemName(c.item)}</h2>
      {/* the explanation it inherits, from the most general down to this one */}
      {/* what it inherits, as the map's own signs: street asset, then the asset, then the layer, then this */}
      <div className="km-chain">
        <button type="button" onClick={() => onSel({ kind: asset })} title={EXISTING.name} aria-label={a.name}>
          {asset === 'trees' ? <TreeMark size={30} /> : <GardenMark size={30} />}
        </button>
        <span className="km-chainstep" />
        <button type="button" onClick={() => onSel({ kind: 'layer', id: lid })} title={layer.name} aria-label={layer.name}>
          <LayerGlyph id={lid} size={30} />
        </button>
        <span className="km-chainstep" style={{ background: layerColours[lid] }} />
        <ChanceDrawing asset={asset} i={i} size={110} />
      </div>
      {square ? <p>{square.responsive}</p> : <p>{caption(c.item)}</p>}
      <ul className="km-wherechips">
        {where.length ? (
          where.map((id) => (
            <li key={id}>
              <button type="button" onClick={() => onSel({ kind: 'station', id })}>
                {asset === 'trees' ? <TreeMark size={14} /> : <GardenMark size={14} />} {stationName(id)}
                {asset === 'gardens' && <span className="km-small">{nearestGreen(FEET[id]).m} מ׳</span>}
              </button>
            </li>
          ))
        ) : (
          <li className="km-small">—</li>
        )}
      </ul>
      {!BOARD_ITEMS[c.item] && (
        <button type="button" className="km-shadeline" onClick={() => onSel({ kind: 'item', n: c.item })}>
          <img src={itemImg(c.item)} alt="" width={28} height={28} /> בקטלוג: {itemName(c.item)}
        </button>
      )}
    </div>
  )
}

function TreesPanel({ onSel }: { onSel: (s: Sel) => void }) {
  const [hour, setHour] = useHour()
  // another school: no sun-and-shade survey of the walk; what there is are Aya's tree canopies
  if (!SHADE.length)
    return (
      <div className="km-text km-trees">
        <AssetHead asset="trees" onSel={onSel} />
        <div className="km-bignums">
          <span><b>{TREES.length}</b>עצים גדולים</span>
          <span><b>{CANOPIES.length}</b>צמרות עצים</span>
        </div>
        <StationRows value={(id) => shadeAt(FEET[id])} verdict={(id) => (shadeAt(FEET[id]) > SHADED ? [<TreeMark key="t" size={18} />, 'עץ גדול ליד'] : [<span key="n" />, ''])} onSel={onSel} />
        <Chances asset="trees" onSel={onSel} />
        <p className="km-src">צמרות עצים, GIS עיריית תל אביב־יפו</p>
      </div>
    )
  const cells = SHADE.length
  const v = SUN_SHADE[hour].a
  return (
    <div className="km-text km-trees">
      <AssetHead asset="trees" onSel={onSel} />
      {/* the two walks: how much of her sidewalk is in shade */}
      <div className="km-walkclocks">
        {([WALK_TIMES.to, WALK_TIMES.from] as const).map((t, i) => (
          <button key={t} type="button" aria-pressed={hour === t} onClick={() => setHour(t)}>
            <img src="illustrations/child-catalog.svg" alt="" className={i ? 'km-flip' : undefined} />
            <b>{Math.round(shareOf(t, 'a') * 100)}%</b>
            <span>{t}</span>
          </button>
        ))}
      </div>
      <svg className="km-shadebar" direction="ltr" viewBox={`-26 0 ${cells * 6 + 66} 34`} role="img" aria-label={`הצל על המדרכה שלה ב־${hour}`}>
        <text x={cells * 6 + 40} y="21" fontSize="10" textAnchor="end">דלת</text>
        {v.map((q, i) => (
          <rect key={i} x={cells * 6 + 14 - (i + 1) * 6} y="8" width="5.4" height="18" fill={q > SHADED ? '#3f7a3b' : '#F5C542'} fillOpacity={q > SHADED ? 0.35 + q * 0.55 : 0.85 - q} />
        ))}
        <text x="-26" y="21" fontSize="10" textAnchor="start">שער</text>
      </svg>
      {/* the Israeli shade index for both sidewalks, against its three targets */}
      <svg className="km-indexscale" direction="ltr" viewBox="0 0 300 54" role="img" aria-label={`מדד זמינות צל: המדרכה שלה ${SHADE_INDEX.a}, ממול ${SHADE_INDEX.b}`}>
        <rect x="10" y="20" width="280" height="8" fill="#e9dfcf" />
        <rect x={10 + 280 * 0.5} y="20" width={280 * 0.2} height="8" fill="#9cc49a" />
        <rect x={10 + 280 * 0.7} y="20" width={280 * 0.2} height="8" fill="#5f9a59" />
        <rect x={10 + 280 * 0.9} y="20" width={280 * 0.1} height="8" fill="#3f7a3b" />
        {[0, 0.5, 0.7, 0.9, 1].map((t) => (
          <text key={t} x={10 + 280 * t} y="40" fontSize="9" textAnchor="middle">{t}</text>
        ))}
        {(['a', 'b'] as const).map((k) => (
          <g key={k} transform={`translate(${10 + 280 * SHADE_INDEX[k]},0)`}>
            <path d="M0,18 L-5,8 L5,8 Z" fill={k === 'a' ? '#2b2624' : '#fff'} stroke="#2b2624" />
            <text y="6" fontSize="9.5" textAnchor="middle" direction="rtl">{k === 'a' ? 'שלה' : 'ממול'}</text>
          </g>
        ))}
      </svg>
      <StationRows
        value={(id) => shadeAt(FEET[id], hour)}
        verdict={(id) => (shadeAt(FEET[id], hour) > SHADED ? [<TreeMark key="t" size={18} />, ''] : [<SunMark key="s" />, ''])}
        onSel={onSel}
      />
      <Chances asset="trees" onSel={onSel} />
      <p className="km-src">
        מדד זמינות צל, 5.8, 08:00–17:00 (אלכסנדרוביץ׳ ועמיתים, 2025). צל ממבנים ועצים, GIS עיריית תל אביב־יפו.
      </p>
    </div>
  )
}

function GardensPanel({ onSel }: { onSel: (s: Sel) => void }) {
  const near = Math.min(...ORDER.map((id) => nearestGreen(FEET[id]).m))
  return (
    <div className="km-text km-trees">
      <AssetHead asset="gardens" onSel={onSel} />
      <div className="km-bignums">
        {SCHOOL ? (
          // another school: Aya's own figures, under her own words
          SCHOOL.figures.list.map((f) => <span key={f.label}><b>{f.value}</b>{f.label}</span>)
        ) : (
          <>
        <span><b>{PLAYGROUNDS.length}</b>גני משחקים</span>
        <span><b>{GARDENS.length}</b>גינות ציבוריות</span>
        <span><b>{KINDERGARTENS.reduce((n, k) => n + k.names.length, 0)}</b>גני ילדים</span>
          </>
        )}
        <span><b>{near}</b>מ׳ מהדרך, הכי קרובה</span>
      </div>
      
      <StationRows
        value={(id) => Math.max(0, 1 - nearestGreen(FEET[id]).m / 200)}
        verdict={(id) => {
          const gd = nearestGreen(FEET[id])
          return [<GardenMark key="g" size={14} />, `${gd.m} מ׳`]
        }}
        onSel={onSel}
      />
      <Chances asset="gardens" onSel={onSel} />
      <p className="km-src">{SCHOOL ? SCHOOL.figures.head : 'GIS עיריית תל אביב־יפו'}</p>
    </div>
  )
}

/** one row per station: its drawing, a bar, and what it means */
function StationRows({ value, verdict, onSel }: { value: (id: string) => number; verdict: (id: string) => [ReactElement, string]; onSel: (s: Sel) => void }) {
  return (
    <ul className="km-stshade">
      {ORDER.map((id) => {
        const v = vignetteOf(id)
        const sh = value(id)
        const [icon, word] = verdict(id)
        return (
          <li key={id}>
            <button type="button" onClick={() => onSel({ kind: 'station', id })}>
              {v ? <img src={`illustrations/${v}.responsive.svg`} alt="" /> : <span className="km-noimg" />}
              <span className="km-stname">{stationName(id)}</span>
              <svg width="64" height="10" aria-hidden="true">
                <rect x="0" y="1" width="64" height="8" fill="#e9dfcf" />
                <rect x={64 - 64 * sh} y="1" width={64 * sh} height="8" fill="#4f8a4a" />
              </svg>
              <span className="km-verdict">
                {icon}
                {word}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function SunMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <circle cx="9" cy="9" r="4.5" fill="#F5D33F" stroke="#2f2c2a" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
        <line key={a} x1={9 + Math.cos((a * Math.PI) / 180) * 6} y1={9 + Math.sin((a * Math.PI) / 180) * 6} x2={9 + Math.cos((a * Math.PI) / 180) * 8.3} y2={9 + Math.sin((a * Math.PI) / 180) * 8.3} stroke="#2f2c2a" />
      ))}
    </svg>
  )
}

/** the kind of place an item needs, as a sign; the same sign in the solid ring (where the material puts it) and in the dashed
    rings (proposed) says why: the same kind of place */
const NEED_NAME: Record<Need, string> = { front: 'חזית', sidewalk: 'מדרכה', crossing: 'מעבר חצייה', site: 'אתר בנייה', turn: 'פנייה', gather: 'מקום שהייה', dropoff: 'הורדה מרכב', gate: 'שער', shop: 'חנות', garden: 'גינה', shade: 'צל עץ', quiet: 'קטע בלי עסק' }
function NeedSign({ need, x, y }: { need: Need; x: number; y: number }) {
  return (
    <g transform={`translate(${x},${y})`} pointerEvents="none">
      <title>{NEED_NAME[need]}</title>
      <circle r={8.5} fill="#fff" stroke={INK} strokeWidth={1.2} />
      {need === 'crossing' && [-4, -1.3, 1.4, 4.1].map((d) => <rect key={d} x={d - 0.8} y={-5} width={1.6} height={10} fill={INK} />)}
      {need === 'sidewalk' && <><rect x={-6} y={-3} width={12} height={6} fill="#efe9de" stroke={INK} strokeWidth={1} />{[-2, 2].map((d) => <line key={d} x1={d} y1={-3} x2={d} y2={3} stroke={INK} strokeWidth={0.8} />)}</>}
      {need === 'front' && <><rect x={-5} y={-5.5} width={10} height={11} fill="#fff" stroke={INK} strokeWidth={1} /><rect x={-2.5} y={-3} width={5} height={4} fill="#cfe0ea" stroke={INK} strokeWidth={0.7} /></>}
      {need === 'site' && <rect x={-4.5} y={-3.5} width={9} height={7} fill="#f7d9d2" stroke={RED} strokeWidth={1} strokeDasharray="2 1.5" />}
      {need === 'turn' && <path d="M-4,2.5 L0,-3 L4,2.5" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />}
      {need === 'gather' && <circle r={4.5} fill="#f6d55c" stroke="#b8860f" strokeDasharray="2 1.5" />}
      {need === 'shade' && <><line x1={0} y1={1} x2={0} y2={5.5} stroke="#5B5752" strokeWidth={1.3} /><circle cy={-1.5} r={4} fill="#dbe8d2" stroke="#7f9f78" /></>}
      {need === 'garden' && <path d="M-4,4.5 V-0.5 L0,-4.5 L4,-0.5 V4.5 Z" fill="#cfe5c8" stroke={INK} strokeWidth={1} />}
      {need === 'gate' && <path d="M-4.5,4.5 V-4 H4.5 V4.5 M-1.5,-4 V4.5 M1.5,-4 V4.5" fill="none" stroke={INK} strokeWidth={1.1} />}
      {need === 'dropoff' && <rect x={-5} y={-3} width={10} height={6} rx={2} fill="#d9d6d0" stroke={INK} strokeWidth={1} />}
      {need === 'shop' && <path d="M-4.5,-1 H4.5 V4.5 H-4.5 Z M-5,-1 L-3.5,-4.5 H3.5 L5,-1" fill="#fff" stroke={INK} strokeWidth={1} />}
      {need === 'quiet' && <line x1={-5.5} y1={0} x2={5.5} y2={0} stroke={INK} strokeWidth={1.6} strokeDasharray="3 2" />}
    </g>
  )
}

/** does it fit, drawn as the street's section: the item takes its strip, and what is left for walking across is wide (green),
    narrow (red), or not measured (dashed). Tooltips carry the words. */
function FitSection({ state }: { state: 'yes' | 'tight' | 'unknown' }) {
  const left = state === 'yes' ? 14 : state === 'tight' ? 5 : 10
  return (
    <svg width={60} height={24} viewBox="0 0 40 16" aria-hidden="true" style={{ verticalAlign: 'middle' }}>
      <rect x={0} y={3} width={10} height={10} fill="#ffe84f" stroke={INK} strokeWidth={0.8} />
      <rect x={10} y={3} width={40 - 10 - left} height={10} fill="#8a857e" />
      <rect x={40 - left} y={3} width={left} height={10} fill={state === 'yes' ? '#9cc49a' : state === 'tight' ? '#e7a196' : '#fff'} stroke={state === 'unknown' ? INK : 'none'} strokeWidth={0.8} strokeDasharray={state === 'unknown' ? '2 1.5' : undefined} />
    </svg>
  )
}

/** what the item gives: each layer as its sign with its full name; pressing one opens the specific reason underneath:
    the board square that ties them (Aya's words), or the proposal and the phrase of the layer's definition it meets */
function ItemLayers({ n, onSel }: { n: number; onSel: (s: Sel) => void }) {
  const [open, setOpen] = useState<string | null>(null)
  const m = itemLayerMap(n)
  const all = [...m.board.map((id) => ({ id, why: null as string | null })), ...m.byDefinition.map((x) => ({ id: x.layer, why: x.why }))]
  if (!all.length) return null
  const squaresFor = (layer: string) =>
    STATION_LINKS.flatMap((st) => st.bySquare.filter((b) => b.items.includes(n)).map((b) => b.square))
      .map((id) => squares.find(({ c }) => c.id === id)?.c)
      .filter((c): c is SquareCell => !!c && c.layerIds.includes(layer))
  return (
    <div className="km-itemlayers">
      <div className="km-chiprow">
        {all.map(({ id, why }) => (
          <button key={id} type="button" className={`km-chip km-layerchip${why ? ' km-chip-maybe' : ''}`} aria-expanded={open === id} onClick={() => setOpen(open === id ? null : id)}>
            <LayerGlyph id={id} size={22} />
            {data.layers.find((l) => l.id === id)?.name}
          </button>
        ))}
      </div>
      {open && (() => {
        const l = data.layers.find((x) => x.id === open)!
        const why = all.find((x) => x.id === open)!.why
        const sq = squaresFor(open)
        return (
          <div className="km-layerwhy" style={{ borderColor: layerColours[open] }}>
            {sq.map((c) => (
              <p key={c.id} className="km-small">
                <span className="km-sqnum">{c.number}</span> {c.responsive}
              </p>
            ))}
            {why && (
              <p className="km-small">
                <span className="km-propose">הצעה</span> {why}
              </p>
            )}
            <p className="km-small km-muted">{l.whatCityDoes}</p>
            <button type="button" className="km-inline" onClick={() => onSel({ kind: 'layer', id: open })}>
              לשכבה כולה
            </button>
          </div>
        )
      })()}
    </div>
  )
}

/** where it stands: the solid ring = the places the material names; the dashed ring = other places of the same kind.
    Each is a row with its count and a word; pressing a row lists the places, and a place opens on the map */
function ItemPlaces({ stated, maybe, why, fit, onSel }: { stated: Place[]; maybe: Place[]; why: Need | null; fit: { yes: number; tight: number; unknown: number }; onSel: (s: Sel) => void }) {
  const [open, setOpen] = useState<'stated' | 'maybe' | null>(null)
  const Row = ({ k, list, label }: { k: 'stated' | 'maybe'; list: Place[]; label: string }) => (
    <>
      <button type="button" className="km-placesrow" aria-expanded={open === k} onClick={() => setOpen(open === k ? null : k)}>
        <svg width="34" height="30" aria-hidden="true">
          <circle cx="14" cy="16" r="11" fill="#ffe84f" fillOpacity={k === 'stated' ? 0.9 : 0.55} stroke={INK} strokeWidth={k === 'stated' ? 2.4 : 1.8} strokeDasharray={k === 'maybe' ? '4 3' : undefined} />
          {why && <NeedSign need={why} x={26} y={8} />}
        </svg>
        <span>
          {list.length} {label}
        </span>
        {k === 'maybe' && fit.yes + fit.tight > 0 && (
          <span className="km-fitrow">
            {fit.yes > 0 && <span className="km-fit" title="יש מקום: אחרי הפריט נשארת מדרכה רחבה מספיק ממול (2.4 מ׳ ליד בית ספר)"><FitSection state="yes" /> {fit.yes}</span>}
            {fit.tight > 0 && <span className="km-fit" title="צפוף: אחרי הפריט נשארת מדרכה צרה מדי ממול (פחות מ־2.4 מ׳ ליד בית ספר)"><FitSection state="tight" /> {fit.tight}</span>}
          </span>
        )}
      </button>
      {open === k && (
        <div className="km-chiprow km-placechips">
          {list.map((p) => (
            <button key={p.id} type="button" className="km-chip" onClick={() => onSel({ kind: 'place', id: p.id })}>
              {p.kind === 'tag' ? <bdi>{p.title}</bdi> : p.title}
            </button>
          ))}
        </div>
      )}
    </>
  )
  return (
    <div className="km-itemplaces">
      {stated.length > 0 && <Row k="stated" list={stated} label={stated.length === 1 ? 'מקום במפה' : 'מקומות במפה'} />}
      {maybe.length > 0 && <Row k="maybe" list={maybe} label={`עוד מאותו סוג${why ? `: ${NEED_NAME[why]}` : ''}`} />}
    </div>
  )
}

/** a layer, shown and not told: where it lives on the walk, which layers it is woven with, the catalog items that give it, and
    where on the map. One sign per row; every word is in a tooltip (Dania and Aya, 9.12.2026: "too many words, too many patches") */
function LayerPanel({ id, onSel }: { id: string; onSel: (s: Sel) => void }) {
  const l = LAYERS.find((x) => x.id === id)!
  const col = layerColours[id]
  const mine = squares.filter(({ c }) => c.layerIds.includes(id))
  const others = LAYERS.filter((o) => o.id !== id && mine.some(({ c }) => c.layerIds.includes(o.id)))
  const items = [...catalogItems.map((c) => c.n), ...Object.keys(BOARD_ITEMS).map(Number)].filter((n) => itemLayers(n).includes(id))
  const cov = (n: number) => coverage([n], [id])[id]
  const st = PLACES.filter((p) => placeLayers(p).stated.includes(id) && p.kind !== 'risk').length
  const mb = PLACES.filter((p) => placeLayers(p).maybe.includes(id) && p.kind !== 'risk').length
  const W = 300
  const x = (i: number) => W - 20 - i * ((W - 40) / (ORDER.length - 1))
  return (
    <div className="km-text">
      <span className="km-kind">שכבה</span>
      <h2>
        <LayerGlyph id={id} size={30} /> {l.name}
      </h2>
      <p className="km-small">{l.whatCityDoes}</p>
      <span className="km-label">בדרך, מהדלת לשער</span>
      {/* on the walk: door to gate, each station a circle; filled in the layer's colour where it has squares, larger for more */}
      <svg className="km-walkline" width={W} height={64} viewBox={`0 0 ${W} 64`} role="img" aria-label="איפה בדרך">
        <line x1={x(0)} y1={30} x2={x(ORDER.length - 1)} y2={30} stroke={INK} strokeWidth={1.4} />
        {ORDER.map((s, i) => {
          const n = count(s, id)
          return (
            <g key={s} className="km-walknode" onClick={() => onSel(n ? { kind: 'band', station: s, layer: id } : { kind: 'station', id: s })} style={{ cursor: 'pointer' }}>
              <title>{`${stationName(s)}: ${n ? `${n} משבצות` : 'אין'}`}</title>
              <circle cx={x(i)} cy={30} r={n ? 9 + n * 3 : 6} fill={n ? col : PAPER} stroke={INK} strokeWidth={1.2} />
              <text x={x(i)} y={58} textAnchor="middle" fontSize={10} fill={INK}>{i + 1}</text>
            </g>
          )
        })}
      </svg>
      {others.length > 0 && (
        <>
          <span className="km-label">נשזרת עם</span>
          <LayerNames ids={others.map((o) => o.id)} onSel={onSel} pick={(o) => ({ kind: 'pair', a: id, b: o })} />
        </>
      )}
      {items.length > 0 && (
        <>
          <span className="km-label">מהקטלוג</span>
          <div className="km-pcards">
            {items.map((n) => (
              <ItemCard key={n} n={n} onSel={onSel} faint={cov(n) === 'proposed'} />
            ))}
          </div>
        </>
      )}
      {st + mb > 0 && (
        <>
          <span className="km-label">במפה</span>
          {st > 0 && (
            <p className="km-line">
              <svg width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#ffe84f" fillOpacity="0.9" /></svg>
              {st} {st === 1 ? 'מקום שהחומר שם בו פריט של השכבה' : 'מקומות שהחומר שם בהם פריט של השכבה'}
            </p>
          )}
          {mb > 0 && (
            <p className="km-line">
              <svg width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#ffe84f" fillOpacity="0.45" /></svg>
              {mb} עוד מאותו סוג, שפריט של השכבה יכול לעמוד בהם
            </p>
          )}
        </>
      )}
    </div>
  )
}

/** layers as plain lines: the sign and the full name, pressing opens the layer (no chips, no boxes) */
function LayerNames({ ids, onSel, pick }: { ids: string[]; onSel: (s: Sel) => void; pick?: (id: string) => Sel }) {
  return (
    <ul className="km-lnames">
      {ids.map((id) => (
        <li key={id}>
          <button type="button" onClick={() => onSel(pick ? pick(id) : { kind: 'layer', id })}>
            <LayerGlyph id={id} size={20} />
            {LAYERS.find((l) => l.id === id)?.name}
          </button>
        </li>
      ))}
    </ul>
  )
}
/** a catalog item as the catalog shows it: the drawing, its name, the small signs of its layers */
function ItemCard({ n, onSel, faint }: { n: number; onSel: (s: Sel) => void; faint?: boolean }) {
  return (
    <button type="button" className={`km-pcard${faint ? ' is-prop' : ''}`} title={faint ? 'הצעה: הלוח לא קושר אותו לשכבה הזאת' : undefined} onClick={() => openItem(n, onSel)}>
      <img src={itemImg(n)} alt="" />
      <span className="km-pcardname">{itemName(n)}</span>
      <span className="km-pcardsub">
        {LAYERS.map((l) => l.id)
          .filter((l) => itemLayers(n).includes(l))
          .map((l) => (
            <span key={l} title={LAYERS.find((x) => x.id === l)?.name}>
              <LayerGlyph id={l} size={16} />
            </span>
          ))}
      </span>
    </button>
  )
}
