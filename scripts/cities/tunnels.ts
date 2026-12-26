// Writes into the saved cities which of their streets run under the ground (OpenStreetMap's `tunnel`), for cities that were
// saved before that tag was kept: the streets around every school, the main roads of the city, and the street a school is on.
//   npx tsx scripts/cities/tunnels.ts <folder with an answer <relation number>.json for every city>
// A city that is saved again with save.ts already has all of it.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { cityOf, streetFinder, type City } from '../../src/city/city'
import { isTunnel, type Element } from '../../src/city/osm'
import { unpack, type Packed } from '../../src/city/pack'

const OUT = new URL('../../public/cities/', import.meta.url).pathname
const from = process.argv[2]
if (!from) throw new Error('the folder with the answers')
const read = <T,>(p: string) => JSON.parse(readFileSync(p, 'utf8')) as T
for (const d of readdirSync(OUT, { withFileTypes: true }).filter((x) => x.isDirectory())) {
  const dir = `${OUT}${d.name}/`
  const city = read<City>(`${dir}city.json`)
  const ways = read<{ elements: Element[] }>(`${from}/${city.relation}.json`).elements.filter((e) => isTunnel(e.tags))
  const under = new Map(ways.map((e) => [e.id, e.tags!.tunnel]))
  // the roads of the city have no number, so they are known by their line, rounded as cityOf rounds it
  const lines = new Set(cityOf(city.id, city.relation, city.name, ways.map((e) => ({ ...e, tags: { highway: e.tags!.highway } })), '').roads.map((l) => JSON.stringify(l)))
  const roads = city.roads.filter((l) => !lines.has(JSON.stringify(l)))
  let marked = 0
  for (const s of city.schools) {
    const plan = read<Packed>(`${dir}${s.id}.json`)
    let touched = false
    for (const [t, id, tags] of plan.rows) if (t === 'w' && tags.highway && under.has(id) && !tags.tunnel) (tags.tunnel = under.get(id)!, touched = true, marked++)
    if (!touched) continue
    writeFileSync(`${dir}${s.id}.json`, JSON.stringify(plan))
    const street = streetFinder(unpack(plan))(s.at)
    if (street !== s.street) console.log(`  ${s.name}: ${s.street} -> ${street}`)
    s.street = street
  }
  console.log(city.name, 'tunnels', under.size, 'roads', city.roads.length, '->', roads.length, 'streets marked', marked)
  writeFileSync(`${dir}city.json`, JSON.stringify({ ...city, roads }))
}
