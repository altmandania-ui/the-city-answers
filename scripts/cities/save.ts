// Saves a city for the page "עכשיו תורכם": its schools, and what OpenStreetMap has around each one of them.
//   npx tsx scripts/cities/save.ts <word> <relation number> <Hebrew name> [answer.json] [the address of the city's ArcGIS server]
// The relation number is the city's boundary in OpenStreetMap. With no file the city is asked for (Overpass, about a minute);
// an answer that was already downloaded with the same question can be given instead, or - for none.
// The city's own GIS is saved too only where its server does not answer a page of another site.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { RADIUS } from '../../src/city/around'
import { cityOf, type City, type CityRow } from '../../src/city/city'
import { connect, thingsAround } from '../../src/city/gis'
import { wholeQuery, type Element, type LatLon } from '../../src/city/osm'
import { pack } from '../../src/city/pack'

const OUT = new URL('../../public/cities/', import.meta.url).pathname
const [word, relation, name, file, server] = process.argv.slice(2)
if (!word || !relation || !name) throw new Error('word, relation number, name')

type Raw = { elements: Element[]; osm3s: { timestamp_osm_base: string }; remark?: string }
const raw: Raw = file && file !== '-'
  ? JSON.parse(readFileSync(file, 'utf8'))
  : await fetch('https://overpass.private.coffee/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: wholeQuery(+relation) }) }).then((r) => r.json())
if (raw.remark) throw new Error(raw.remark)
const pulled = raw.osm3s.timestamp_osm_base.slice(0, 10)
const city = cityOf(word, +relation, name, raw.elements, pulled)
if (server) city.gis = { ...(await connect(server, `עיריית ${name}`)), pulled: new Date().toISOString().slice(0, 10) }

/** the corners of what an element covers */
const boxes = raw.elements.map((e) => {
  const ps = (e.lat !== undefined ? [{ lat: e.lat, lon: e.lon! }] : (e.geometry ?? e.members?.find((m) => m.role === 'outer')?.geometry ?? [])).filter((p): p is LatLon => !!p)
  return [Math.min(...ps.map((p) => p.lat)), Math.min(...ps.map((p) => p.lon)), Math.max(...ps.map((p) => p.lat)), Math.max(...ps.map((p) => p.lon))]
})
const dir = `${OUT}${word}/`
rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })
for (const s of city.schools) {
  const dy = RADIUS / 110900
  const dx = RADIUS / (111320 * Math.cos((s.at.lat * Math.PI) / 180))
  const near = raw.elements.filter((_, i) => boxes[i][0] < s.at.lat + dy && boxes[i][2] > s.at.lat - dy && boxes[i][1] < s.at.lon + dx && boxes[i][3] > s.at.lon - dx)
  const got = city.gis && (await thingsAround(city.gis, s.at))
  if (got?.silent.length) throw new Error(`${s.name}: ${got.silent.map((l) => l.name)}`)
  const things = got?.things.map((t) => ({ ...t, at: { lat: +t.at.lat.toFixed(6), lon: +t.at.lon.toFixed(6) } }))
  writeFileSync(`${dir}${s.id}.json`, JSON.stringify({ ...pack(near, s.at, pulled), things }))
}
writeFileSync(`${dir}city.json`, JSON.stringify(city))
const rows: CityRow[] = readdirSync(OUT, { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`${OUT}${d.name}/city.json`)).map((d) => {
  const c = JSON.parse(readFileSync(`${OUT}${d.name}/city.json`, 'utf8')) as City
  return { id: c.id, name: c.name, schools: c.schools.length }
})
writeFileSync(`${OUT}index.json`, JSON.stringify(rows.sort((a, b) => a.name.localeCompare(b.name, 'he'))))
console.log(word, city.schools.length, 'schools', city.schools.filter((s) => !s.name).length, 'without a name', city.roads.length, 'roads')
