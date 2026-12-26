// Adds the bus stops to the cities that were saved before the page asked for them (src/city/osm.ts asks for them now).
//   npx tsx scripts/cities/stops.ts [word ...]     with no word: every saved city. Running it again changes nothing.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { RADIUS } from '../../src/city/around'
import type { City } from '../../src/city/city'
import { stopsQuery, type Element } from '../../src/city/osm'
import { pack, type Packed } from '../../src/city/pack'

const OUT = new URL('../../public/cities/', import.meta.url).pathname
const words = process.argv.slice(2)
for (const word of words.length ? words : readdirSync(OUT).filter((d) => !d.includes('.'))) {
  const city = JSON.parse(readFileSync(`${OUT}${word}/city.json`, 'utf8')) as City & { relation: number }
  const r = await fetch('https://overpass.private.coffee/api/interpreter', { method: 'POST', headers: { 'User-Agent': 'city-school-analysis' }, body: new URLSearchParams({ data: stopsQuery(city.relation) }) })
  if (!r.ok) { console.log(word, r.status); continue }
  const { elements, remark } = (await r.json()) as { elements: Element[]; remark?: string }
  if (remark) { console.log(word, remark); continue }
  let added = 0
  for (const s of city.schools) {
    const file = `${OUT}${word}/${s.id}.json`
    const saved = JSON.parse(readFileSync(file, 'utf8')) as Packed
    const dy = RADIUS / 110900
    const dx = RADIUS / (111320 * Math.cos((s.at.lat * Math.PI) / 180))
    const have = new Set(saved.rows.filter((x) => x[0] === 'n').map((x) => x[1]))
    const near = elements.filter((e) => !have.has(e.id) && Math.abs(e.lat! - s.at.lat) < dy && Math.abs(e.lon! - s.at.lon) < dx)
    if (!near.length) continue
    added += near.length
    saved.rows.push(...pack(near, saved.at, saved.pulled).rows)
    writeFileSync(file, JSON.stringify(saved))
  }
  console.log(word, elements.length, 'stops in the city,', added, 'added')
}
