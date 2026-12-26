// What OpenStreetMap knows of a city: its schools and main roads, and everything around one school.
// The same questions are asked by the page (for a city that was not saved) and by scripts/cities (for the saved ones).

export type Tags = Record<string, string>
export type LatLon = { lat: number; lon: number }
export type Element = {
  type: 'node' | 'way' | 'relation'
  id: number
  tags?: Tags
  lat?: number
  lon?: number
  center?: LatLon
  geometry?: (LatLon | null)[]
  members?: { type: string; role: string; geometry?: (LatLon | null)[] }[]
}
/** a road under the ground. A passage under a building is still on the street, and a walk under a road is a real way to school */
export const isTunnel = (t: Tags | undefined) => !!t?.tunnel && !/^(no|building_passage|culvert)$/.test(t.tunnel)
export const isBuried = (t: Tags | undefined) => isTunnel(t) && !/^(footway|path|pedestrian|steps|cycleway)$/.test(t!.highway ?? '')
export type Answer = { elements: Element[]; pulled: string }

/** the public servers that answer a page of another site, in the order they are asked */
const SERVERS = ['https://overpass.private.coffee/api/interpreter', 'https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
const PATIENCE = 45000

async function ask(query: string, signal?: AbortSignal): Promise<Answer> {
  let last: unknown = null
  for (const server of SERVERS) {
    const mine = new AbortController()
    const stop = () => mine.abort()
    const timer = setTimeout(stop, PATIENCE)
    signal?.addEventListener('abort', stop)
    try {
      const r = await fetch(server, { method: 'POST', body: new URLSearchParams({ data: query }), signal: mine.signal })
      if (!r.ok) throw new Error(String(r.status))
      const d = (await r.json()) as { elements: Element[]; remark?: string; osm3s?: { timestamp_osm_base?: string } }
      // a server that gave up half way says so in a remark, and what it sends is not whole
      if (d.remark) throw new Error(d.remark)
      return { elements: d.elements, pulled: (d.osm3s?.timestamp_osm_base ?? new Date().toISOString()).slice(0, 10) }
    } catch (e) {
      last = e
      if (signal?.aborted) break
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', stop)
    }
  }
  throw last
}

const AREA = 3600000000
export const cityQuery = (relation: number) => `[out:json][timeout:40];area(${AREA + relation})->.a;(nwr[amenity=school](area.a);way[highway~"^(motorway|trunk|primary|secondary|tertiary)$"](area.a););out geom qt;`

const KINDS = (where: string) => `(way[highway][highway!~"^(proposed|construction|platform|corridor|steps)$"]${where};way[building]${where};nwr[amenity~"^(school|kindergarten)$"]${where};nwr[leisure~"^(park|playground|garden)$"]${where};way[landuse=construction]${where};node[highway~"^(crossing|traffic_signals|street_lamp|bus_stop)$"]${where};node[amenity=bench]${where};node[barrier=bollard]${where};way[barrier~"^(fence|wall)$"]${where};nwr[shop~"^(convenience|supermarket|greengrocer|kiosk|bakery)$"]${where};node[natural=tree]${where};);out geom qt;`
/** the whole city at once, for the script that saves it */
export const wholeQuery = (relation: number) => `[out:json][timeout:170];area(${AREA + relation})->.a;${KINDS('(area.a)')}`
const aroundQuery = (at: LatLon, metres: number) => {
  const dy = metres / 110900
  const dx = metres / (111320 * Math.cos((at.lat * Math.PI) / 180))
  return `[out:json][timeout:40];${KINDS(`(${(at.lat - dy).toFixed(5)},${(at.lon - dx).toFixed(5)},${(at.lat + dy).toFixed(5)},${(at.lon + dx).toFixed(5)})`)}`
}

/** the bus stops of a whole city, for scripts/cities/stops.ts */
export const stopsQuery = (relation: number) => `[out:json][timeout:60];area(${AREA + relation})->.a;node[highway=bus_stop](area.a);out qt;`
export const askStops = (relation: number) => ask(stopsQuery(relation))

export const askCity = (relation: number, signal?: AbortSignal) => ask(cityQuery(relation), signal)
export const askAround = (at: LatLon, metres: number, signal?: AbortSignal) => ask(aroundQuery(at, metres), signal)

/** a typed name of a city, as the towns of Israel that OpenStreetMap has by that name */
export async function findCity(name: string): Promise<{ relation: number; name: string; where: string }[]> {
  const q = new URLSearchParams({ q: name, countrycodes: 'il', format: 'jsonv2', limit: '8', 'accept-language': 'he' })
  const r = await fetch(`https://nominatim.openstreetmap.org/search?${q}`)
  if (!r.ok) throw new Error(String(r.status))
  const rows = (await r.json()) as { osm_type: string; osm_id: number; category: string; type: string; name: string; display_name: string }[]
  return rows
    .filter((x) => x.osm_type === 'relation' && x.category === 'boundary' && x.type === 'administrative')
    .map((x) => ({ relation: x.osm_id, name: x.name, where: x.display_name.split(', ').slice(1, 3).join(', ') }))
}
