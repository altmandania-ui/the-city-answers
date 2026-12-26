// A city as its first page needs it: the schools and the main roads. A saved city is a file beside the site
// (public/cities, written by scripts/cities); any other city is asked for when it is opened.
import type { Gis } from './gis'
import { askCity, isTunnel, type Element, type LatLon } from './osm'

export type CitySchool = { id: string; name: string | null; street: string | null; at: LatLon }
export type City = { id: string; relation: number; name: string; pulled: string; schools: CitySchool[]; roads: [number, number][][]; gis?: Gis }
export type CityRow = { id: string; name: string; schools: number }

const FOLDER = `${import.meta.env?.BASE_URL ?? '/'}cities/`

export const middle = (e: Element): LatLon | null => {
  if (e.lat !== undefined && e.lon !== undefined) return { lat: e.lat, lon: e.lon }
  if (e.center) return e.center
  const g = (e.geometry ?? e.members?.filter((m) => m.role !== 'inner').flatMap((m) => m.geometry ?? []) ?? []).filter((p): p is LatLon => !!p)
  if (!g.length) return null
  const lats = g.map((p) => p.lat)
  const lons = g.map((p) => p.lon)
  return { lat: (Math.min(...lats) + Math.max(...lats)) / 2, lon: (Math.min(...lons) + Math.max(...lons)) / 2 }
}
const M = 110900
export const metresBetween = (a: LatLon, b: LatLon) => Math.hypot((a.lat - b.lat) * M, (a.lon - b.lon) * 111320 * Math.cos((a.lat * Math.PI) / 180))

const letters = (s: string) => s.replace(/["'`״׳’.\-־]/g, '').replace(/^(בית ספר|ביס)\s+/, '').replace(/\s+/g, ' ').trim()
/** OpenStreetMap calls some places of adults a school too */
const NOT_CHILDREN = /אוניברסיט|אקדמי|אולפן|מכללה|חיל ה|למורים|נהיגה/
/** by its name only: OpenStreetMap rarely says which ages a school in Israel has */
export const isHigh = (s: { name: string | null }) => /תיכון|חטיב|חט["״']*ב|ישיב|תיכונית|מקיף|אולפנ|עירוני [א-ת]/.test(s.name ?? '')
/** one school may be drawn as a yard, as its buildings and as a point; the same name near by is one school */
const SAME = 250
const NEAR_STREET = 80

export function citySchools(elements: Element[], nearest: (at: LatLon) => string | null): CitySchool[] {
  const rows = elements
    .filter((e) => e.tags?.amenity === 'school')
    .flatMap((e) => {
      const at = middle(e)
      const name = e.tags!['name:he'] ?? e.tags!.name ?? null
      return at && !NOT_CHILDREN.test(name ?? '') ? [{ id: `${e.type[0]}${e.id}`, name, at, size: e.type === 'node' ? 0 : 1 }] : []
    })
    .sort((a, b) => b.size - a.size)
  const out: (CitySchool & { key: string })[] = []
  for (const r of rows) {
    const key = r.name ? letters(r.name) : ''
    if (key ? out.some((o) => o.key === key && metresBetween(o.at, r.at) < SAME) : out.some((o) => metresBetween(o.at, r.at) < 60)) continue
    out.push({ id: r.id, name: r.name, street: nearest(r.at), at: { lat: +r.at.lat.toFixed(6), lon: +r.at.lon.toFixed(6) }, key })
  }
  // a nameless yard beside a named school is a part of it
  return out
    .filter((r) => r.name || !out.some((o) => o.name && metresBetween(o.at, r.at) < 90))
    .map(({ key: _, ...s }) => s)
    .sort((a, b) => Number(!a.name) - Number(!b.name) || (a.name ?? a.street ?? '').localeCompare(b.name ?? b.street ?? '', 'he'))
}

/** the name of the street nearest to a point */
export function streetFinder(elements: Element[]) {
  const named = elements.filter((e) => e.type === 'way' && e.tags?.highway && !isTunnel(e.tags) && (e.tags['name:he'] ?? e.tags.name) && e.geometry)
  return (at: LatLon): string | null => {
    let best = NEAR_STREET
    let name: string | null = null
    for (const w of named)
      for (let i = 1; i < w.geometry!.length; i++) {
        const [a, b] = [w.geometry![i - 1], w.geometry![i]]
        if (!a || !b || Math.min(Math.abs(a.lat - at.lat), Math.abs(b.lat - at.lat)) > 0.004) continue
        const k = Math.cos((at.lat * Math.PI) / 180) * 111320
        const [ax, ay, bx, by] = [(a.lon - at.lon) * k, (a.lat - at.lat) * M, (b.lon - at.lon) * k, (b.lat - at.lat) * M]
        const [dx, dy] = [bx - ax, by - ay]
        const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)))
        const d = Math.hypot(ax + t * dx, ay + t * dy)
        if (d < best) [best, name] = [d, w.tags!['name:he'] ?? w.tags!.name]
      }
    return name
  }
}

export function cityOf(id: string, relation: number, name: string, elements: Element[], pulled: string): City {
  const main = /^(motorway|trunk|primary|secondary|tertiary)$/
  return {
    id, relation, name, pulled,
    schools: citySchools(elements, streetFinder(elements)),
    roads: elements.filter((e) => e.type === 'way' && main.test(e.tags?.highway ?? '') && !isTunnel(e.tags)).map((e) => thin((e.geometry ?? []).filter((p): p is LatLon => !!p).map((p) => [+p.lon.toFixed(5), +p.lat.toFixed(5)] as [number, number]))),
  }
}
/** a road drawn small does not need its close points */
const thin = (line: [number, number][]) => line.filter((_, i) => i === 0 || i === line.length - 1 || i % 3 === 0)

let rows: Promise<CityRow[]> | null = null
export const savedCities = () => (rows ??= fetch(`${FOLDER}index.json`).then((r) => (r.ok ? (r.json() as Promise<CityRow[]>) : [])).catch(() => []))

const cities = new Map<string, Promise<City>>()
/** `id` is a saved city's word, or r<relation number> for any other */
export function openCity(id: string, name: string | null): Promise<City> {
  let c = cities.get(id)
  if (!c) {
    const relation = /^r(\d+)$/.exec(id)?.[1]
    c = relation
      ? askCity(+relation).then((a) => cityOf(id, +relation, name ?? 'העיר', a.elements, a.pulled))
      : fetch(`${FOLDER}${encodeURIComponent(id)}/city.json`).then((r) => (r.ok ? (r.json() as Promise<City>) : Promise.reject(new Error(String(r.status)))))
    cities.set(id, c)
    c.catch(() => cities.delete(id))
  }
  return c
}
export const savedPlanUrl = (city: string, school: string) => `${FOLDER}${encodeURIComponent(city)}/${encodeURIComponent(school)}.json`
