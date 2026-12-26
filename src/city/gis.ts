// The city's own GIS, read straight by the page. Most Israeli cities that open their layers do it with an ArcGIS server, so
// one reader fits them all: it lists the layers, keeps the ones whose name says a thing the analysis looks for, and asks
// each of them only for the 300 m around a school. Of a feature it takes the place and a name, never people or telephones.
import { RADIUS, type CityThing } from './around'
import type { LatLon } from './osm'

type Kind = CityThing['kind']
export type Layer = { url: string; name: string; kind: Kind; label: string | null }
/** `pulled`: the day a copy was saved, for a city whose server does not answer other sites */
export type Gis = { url: string; name: string; layers: Layer[]; seen: number; pulled?: string }

/** what is written on a layer, and what it is. The first that fits decides, so the narrow ones come first */
const WORDS: [Kind, RegExp][] = [
  ['kinder', /גני ילדים|גן ילדים|גנים וצהרונים|kinder/i],
  ['playground', /מתקני[ _]משחק|גני[ _]משחק|מגרשי?[ _]משחק|גן שעשועים|play ?(ground|facilit)/i],
  ['lamp', /עמודי?[ _](ה)?(תאורה|מאור)|amud.?teura|street.?light|lamp/i],
  ['bench', /ספסל|bench/i],
  ['bollards', /עמודונים|bollard/i],
  ['crossing', /מעברי?[ _](ה)?חצי+ה|crosswalk|crossing/i],
  ['signal', /רמזור|traffic.?(light|signal)/i],
  ['site', /אתרי[ _]בני+ה|בני+ה[ _]פעיל|construction/i],
  ['garden', /גנים[ _](ציבוריים|ונוף)|גינות|פארקים|שטחים[ _]ירוקים|public.?garden|parks?$/i],
  ['fence', /גדרות|fences?$/i],
]
export const KIND_WORD: Record<Kind, string> = { kinder: 'גני ילדים', playground: 'מתקני משחק', lamp: 'עמודי תאורה', bench: 'ספסלים', bollards: 'עמודונים', crossing: 'מעברי חצייה', signal: 'רמזורים', site: 'אתרי בנייה', garden: 'גנים וגינות', fence: 'גדרות' }
/** a layer of things that are gone, planned or somebody's file is not what stands in the street */
const NOT_NOW = /מתוכנ|עתיד|היסטור|ישן|בדיקה|test|survey|תת.?קרקע|כלבים|dogs?|כושר|טניס|לשימור|מתחמ|לילה|migrash|status/i
const kindOf = (name: string): Kind | null => (NOT_NOW.test(name) ? null : (WORDS.find(([, w]) => w.test(name))?.[0] ?? null))

const PATIENCE = 20000
/** servers list hundreds of services; the ones worth opening are few */
const OPENED = 14

async function get<T>(url: string, params: Record<string, string>): Promise<T> {
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), PATIENCE)
  try {
    const r = await fetch(`${url}?${new URLSearchParams({ f: 'json', ...params })}`, { signal: stop.signal })
    if (!r.ok) throw new Error(String(r.status))
    const d = await r.json()
    if (d.error) throw new Error(d.error.message ?? 'error')
    return d as T
  } finally {
    clearTimeout(timer)
  }
}

type Service = { name: string; type: string; url?: string }
type Folder = { services?: Service[]; folders?: string[] }
type Map = { layers?: { id: number; name: string; geometryType?: string; subLayerIds?: number[] | null }[] }

/** an address as people copy it: with a layer's number, a query or a slash at its end */
export function rootOf(typed: string): string | null {
  try {
    const u = new URL(/^https?:/i.test(typed.trim()) ? typed.trim() : `https://${typed.trim()}`)
    const m = /^(.*?\/rest\/services)(\/.*?\/(?:MapServer|FeatureServer))?/i.exec(u.pathname)
    return m && u.protocol === 'https:' ? `${u.origin}${m[1]}${m[2] ?? ''}` : null
  } catch {
    return null
  }
}

/** opens a server and finds in it the layers that the analysis can read. Fails when the server does not answer this page */
export async function connect(typed: string, name: string): Promise<Gis> {
  const url = rootOf(typed)
  if (!url) throw new TypeError('address')
  let maps: string[]
  if (/(Map|Feature)Server$/i.test(url)) maps = [url]
  else {
    const top = await get<Folder>(url, {})
    const inside = await Promise.all((top.folders ?? []).filter((f) => !/^(utilities|test|locators)$/i.test(f)).slice(0, OPENED).map((f) => get<Folder>(`${url}/${encodeURIComponent(f)}`, {}).catch(() => ({}) as Folder)))
    const all = [...(top.services ?? []), ...inside.flatMap((f) => f.services ?? [])].filter((s) => /^(Map|Feature)Server$/.test(s.type))
    // the same service is often published twice, once as a map and once as features: one of them is enough
    const once = [...new globalThis.Map(all.map((s) => [s.name, s])).values()]
    const promising = once.filter((s) => kindOf(s.name.split('/').pop()!) || /education|public|layers|iview|around|infra|חינוך|ציבור|שכבות/i.test(s.name))
    maps = promising.slice(0, OPENED).map((s) => s.url ?? `${url}/${s.name.split('/').map(encodeURIComponent).join('/')}/${s.type}`)
  }
  let seen = 0
  const found = await Promise.all(maps.map(async (m) => {
    const d = await get<Map>(m, {}).catch(() => null)
    const layers = (d?.layers ?? []).filter((l) => !l.subLayerIds?.length)
    seen += layers.length
    const service = decodeURIComponent(m.split('/').slice(-2)[0])
    return layers.flatMap((l) => {
      // a service of one layer often says what it is in its own name only
      const kind = kindOf(l.name) ?? (layers.length === 1 ? kindOf(service) : null)
      return kind ? [{ url: `${m}/${l.id}`, name: l.name, kind }] : []
    })
  }))
  const once = [...new globalThis.Map(found.flat().map((l) => [`${l.kind}/${l.name}`, l])).values()]
  // which of a layer's fields is a name of a place; with none, the thing has no name
  const layers = await Promise.all(once.slice(0, OPENED).map(async (l): Promise<Layer | null> => {
    const d = await get<{ fields?: { name: string; alias?: string; type: string }[]; capabilities?: string }>(l.url, {}).catch(() => null)
    if (!d?.fields || (d.capabilities && !/query/i.test(d.capabilities))) return null
    const field = l.kind === 'lamp' ? null : d.fields.find((f) => f.type === 'esriFieldTypeString' && /^(shem|name|שם)(?!.*(מנהל|איש|קשר|manager))/i.test(f.alias ?? f.name) && !/user|creator|editor/i.test(f.name))
    return { ...l, label: field?.name ?? null }
  }))
  return { url, name, layers: layers.filter((l): l is Layer => !!l), seen }
}

type Feature = { attributes?: Record<string, unknown>; geometry?: { x?: number; y?: number; rings?: number[][][]; paths?: number[][][] } }
const spotOf = (g: Feature['geometry']): LatLon | null => {
  if (typeof g?.x === 'number' && typeof g.y === 'number') return { lon: g.x, lat: g.y }
  const ps = (g?.rings ?? g?.paths ?? [])[0]
  if (!ps?.length) return null
  if (g!.paths) return { lon: ps[ps.length >> 1][0], lat: ps[ps.length >> 1][1] }
  return { lon: ps.reduce((s, p) => s + p[0], 0) / ps.length, lat: ps.reduce((s, p) => s + p[1], 0) / ps.length }
}

/** what the connected layers have around a school. `silent`: the layers that did not answer */
export async function thingsAround(gis: Gis, at: LatLon): Promise<{ things: CityThing[]; silent: Layer[] }> {
  const dy = RADIUS / 110900
  const dx = RADIUS / (111320 * Math.cos((at.lat * Math.PI) / 180))
  const silent: Layer[] = []
  const got = await Promise.all(gis.layers.map(async (l) => {
    try {
      const d = await get<{ features?: Feature[] }>(`${l.url}/query`, {
        geometry: [at.lon - dx, at.lat - dy, at.lon + dx, at.lat + dy].map((n) => n.toFixed(6)).join(','),
        geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326', spatialRel: 'esriSpatialRelIntersects', returnGeometry: 'true', outFields: l.label ?? '',
      })
      return (d.features ?? []).flatMap((f): CityThing[] => {
        const p = spotOf(f.geometry)
        const name = l.label ? String(f.attributes?.[l.label] ?? '').replace(/\s+/g, ' ').trim() : ''
        return p ? [{ kind: l.kind, at: p, name: name || null }] : []
      })
    } catch {
      silent.push(l)
      return []
    }
  }))
  // two layers often hold the same thing, an old one and a new one
  const once = new globalThis.Map(got.flat().map((t) => [`${t.kind}/${t.at.lat.toFixed(5)}/${t.at.lon.toFixed(5)}`, t]))
  return { things: [...once.values()], silent }
}
