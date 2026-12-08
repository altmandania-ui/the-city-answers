// Checks content/data.json against content/project.md.
//  - every source tag in data.json must appear in project.md exactly as written (error if not)
//  - lists tags in project.md that the data does not carry yet (warning)
//  - every tag must resolve to the legend, the policy codes or the numbered list (error if not)
import { readFileSync } from 'node:fs'

const md = readFileSync('content/project.md', 'utf8').replace(/&#91;/g, '[')
const data = JSON.parse(readFileSync('content/data.json', 'utf8'))
const errors = []
const warnings = []

const mdTags = new Set()
for (const m of md.matchAll(/(!?)\[([^\]\n]+)\](?!\()/g)) {
  const t = m[2].trim()
  if (m[1] || !t || /^x$/i.test(t) || t.includes('http')) continue
  mdTags.add(t)
}
// the board squares table lives in BRIEF.md; its tags must also be in project.md
const dataTags = new Set()
const walk = (v, key) => {
  if (typeof v === 'string') {
    if (key === 'source') dataTags.add(v.trim())
    for (const m of v.matchAll(/\[([^\]\n]+)\]/g)) dataTags.add(m[1].trim())
  } else if (Array.isArray(v)) v.forEach((x) => walk(x, key === 'sources' ? 'source' : key))
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== 'sources' || !Array.isArray(x) || x.some((y) => typeof y !== 'string')) walk(x, k); else x.forEach((t) => dataTags.add(t.trim()))
}
const { sources, ...content } = data
walk(content)

for (const t of dataTags) if (!mdTags.has(t)) errors.push(`tag [${t}] is in data.json but not in project.md`)
const missing = [...mdTags].filter((t) => !dataTags.has(t))
if (missing.length) warnings.push(`${missing.length} tags in project.md are not in data.json yet: ${missing.map((t) => `[${t}]`).join(' ')}`)

const codes = new Set([...sources.legend.map((l) => l.code.replace(/ n$/, '')), ...sources.policy.map((p) => p.code)])
const nums = new Set(sources.academic.map((a) => a.n))
for (const t of dataTags) {
  // "7, 8" lists academic numbers; otherwise the first word is the code, the rest is page or comment
  if (/^\d+(\s*,\s*\d+)*$/.test(t)) {
    for (const n of t.split(/\s*,\s*/)) if (!nums.has(Number(n))) errors.push(`[${t}]: no academic source ${n}`)
    continue
  }
  const code = t.split(/[\s:,]/)[0]
  if (!codes.has(code) && !codes.has(t) && ![...codes].some((c) => t.startsWith(c))) errors.push(`[${t}]: unknown code "${code}"`)
}

for (const w of warnings) console.warn(`warning: ${w}`)
for (const e of errors) console.error(`error: ${e}`)
console.log(`${dataTags.size} distinct tags in data.json, ${mdTags.size} in project.md`)
if (errors.length) process.exit(1)
