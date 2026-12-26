// The surroundings of a school as they are saved: only the tags the plan reads, and every line as whole numbers,
// each the step from the point before it, in millionths of a degree. Written by scripts/cities, read by the page.
import type { CityThing } from './around'
import type { Element, LatLon, Tags } from './osm'

const KEPT = ['name', 'name:he', 'highway', 'maxspeed', 'building', 'building:levels', 'amenity', 'leisure', 'access', 'landuse', 'crossing', 'crossing:signals', 'barrier', 'shop', 'natural', 'tunnel']
const STEP = 1e6
/** [type, id, tags, line] */
type Row = ['n' | 'w' | 'r', number, Tags, number[]]
export type Packed = { pulled: string; at: LatLon; rows: Row[]; /** what the city's own GIS had there, for a city whose server does not answer other sites */ things?: CityThing[] }

const TYPE = { n: 'node', w: 'way', r: 'relation' } as const

export function pack(elements: Element[], at: LatLon, pulled: string): Packed {
  const rows: Row[] = []
  for (const e of elements) {
    const points: (LatLon | null)[] = e.lat !== undefined ? [{ lat: e.lat, lon: e.lon! }] : (e.geometry ?? e.members?.find((m) => m.role === 'outer')?.geometry ?? [])
    const tags = Object.fromEntries(Object.entries(e.tags ?? {}).filter(([k]) => KEPT.includes(k)))
    if (tags['name:he']) {
      tags.name = tags['name:he']
      delete tags['name:he']
    }
    // the houses are many and nothing is read of them but their floors
    if (tags.building && !tags.shop && !tags.amenity) {
      delete tags.name
      if (tags.building !== 'roof') tags.building = 'y'
    }
    let [x, y] = [Math.round(at.lon * STEP), Math.round(at.lat * STEP)]
    const line: number[] = []
    for (const p of points) {
      if (!p) continue
      const [nx, ny] = [Math.round(p.lon * STEP), Math.round(p.lat * STEP)]
      line.push(nx - x, ny - y)
      ;[x, y] = [nx, ny]
    }
    if (line.length) rows.push([e.type[0] as Row[0], e.id, tags, line])
  }
  return { pulled, at, rows }
}

export function unpack({ rows, at }: Packed): Element[] {
  return rows.map(([t, id, tags, line]) => {
    let [x, y] = [Math.round(at.lon * STEP), Math.round(at.lat * STEP)]
    const geometry: LatLon[] = []
    for (let i = 0; i < line.length; i += 2) {
      x += line[i]
      y += line[i + 1]
      geometry.push({ lon: x / STEP, lat: y / STEP })
    }
    const type = TYPE[t]
    if (type === 'node') return { type, id, tags, ...geometry[0] }
    if (type === 'relation') return { type, id, tags, members: [{ type: 'way', role: 'outer', geometry }] }
    return { type, id, tags, geometry }
  })
}
