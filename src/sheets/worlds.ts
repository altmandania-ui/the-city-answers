// Each school's neighbourhood as a world for the knowledge map: Aya's map of the school (the drawing cut by build_school.py,
// the measurements read by build_world.py), in the shape src/web/KnowledgeMap.tsx draws.
import type { World } from '../web/KnowledgeMap'
import type { Place } from '../web/places'
import type { School } from './schoolTypes'
import type { WorldData } from './worlds/types'
import { OURS, OURS_RULE } from './oursData'
import { schoolNofimWorld } from './worlds/school-nofim'
import { schoolArnonWorld } from './worlds/school-arnon'
import { schoolBialikWorld } from './worlds/school-bialik'
import { schoolKochavHatzafonWorld } from './worlds/school-kochav-hatzafon'
import { schoolShapiraWorld } from './worlds/school-shapira'
import { schoolDizengoffWorld } from './worlds/school-dizengoff'

const DATA: WorldData[] = [schoolArnonWorld, schoolKochavHatzafonWorld, schoolBialikWorld, schoolShapiraWorld, schoolNofimWorld, schoolDizengoffWorld]
type P2 = [number, number]
const built = new Map<string, World>()
const FAST_NOTE = `רחוב של ${OURS_RULE.fast} קמ״ש ומעלה, בלי רמזור.`

/** the words are Aya's: her map's legend for the lines and the marks (as build_world.py titles them), her strip's legend for the layers.
 *  Only "הדרך" is the route map's own word, for the walk the knowledge map draws. */
const LINES: [string, string, string[]][] = [
  ['walk', 'הדרך', []],
  ['routes', 'מסלול הליכה לשער (עובי = מספר כתובות)', ['layer-routes.svg']],
  ['rings', '100/200/300 מ׳ מהשער (ילד: 0.8 מ׳/שנ׳)', ['layer-rings.svg']],
  ['boundary', 'גבול מגרש בית הספר (קו הגדר המשוער)', ['layer-boundary.svg']],
]
const KINDS = ['risk', 'measure', 'crossing', 'light', 'bus', 'site', 'danger', 'playground', 'kinder']
/** our own layer (scripts/sheets/build_ours.py), from the city's GIS: the words are the city's layer names, shortened */
function oursOf(slug: string, file: (name: string) => string): World['switches'] {
  const o = OURS[slug]
  if (!o) return []
  const one = (key: string, label: string, name: string, under = false) => ({ key, group: 'ours' as const, label, files: [{ href: file(name), under }] })
  const has = (kind: string) => o.walk.asks.some((a) => a.kind === kind)
  return [
    // the places the walk asks an answer for: pressable marks (k:), and the ring around a crossing
    ...(has('gap') ? [one('k:gap', 'קטע של הדרך בלי עסק', 'ours-nodoor.svg')] : []),
    ...(has('shop') ? [{ key: 'k:shop', group: 'ours' as const, label: 'חנות בדרך', files: [] }] : []),
    ...(o.walk.fast ? [one('o:fastcross', 'מעבר ברחוב מהיר בלי רמזור', 'ours-fastcross.svg')] : []),
    ...(o.businesses.open ? [one('o:business', 'עסקים (לפי שימוש)', 'ours-business.svg')] : []),
    ...(o.businesses.closed ? [one('o:closed', 'חנות או משרד סגורים', 'ours-closed.svg')] : []),
    ...(o.night.onMap.length ? [one('o:night', 'מדיניות לילה · אזורי בילוי', 'ours-night.svg', true)] : []),
    ...(o.police.onMap ? [one('o:police', 'תחנת משטרה', 'ours-police.svg')] : []),
  ]
}
function switchesOf(school: School, d: WorldData, file: (name: string) => string): World['switches'] {
  const legend = school.strip.cards.find((c) => c.kind === 'legend')?.signs ?? []
  const groups: { group: string; sign: number | null; name: string; files: { href: string; under: boolean }[] }[] = []
  for (const l of school.layers) {
    const f = { href: file(`layer-${l.key}.svg`), under: l.under }
    const g = groups.find((o) => o.group === l.group)
    if (g) {
      g.files.push(f)
      g.sign ??= l.sign
    } else groups.push({ group: l.group, sign: l.sign, name: l.name, files: [f] })
  }
  return [
    ...LINES.map(([key, label, files]) => ({ key, group: 'lines' as const, label, files: files.map((n) => ({ href: file(n) })) })),
    ...KINDS.filter((kind) => d.places.some((p) => p.kind === kind)).map((kind) => ({
      key: `k:${kind}`,
      group: 'marks' as const,
      label: d.places.find((p) => p.kind === kind)!.title.replace(/ (\d+|מ\d)$/, ''),
      // a construction site is her pink plot and the crane she drew on it, with the map's own mark
      files: kind === 'site' ? [{ href: file('layer-sites.svg') }] : [],
    })),
    { key: 'canopies', group: 'marks' as const, label: 'צמרות עצים', files: [{ href: file('layer-canopies.svg'), under: true }] },
    ...oursOf(d.slug, file),
    ...groups.map((g) => ({ key: g.group, group: 'layers' as const, label: legend.find((x) => x.sign === g.sign)?.label ?? g.name, sign: g.sign ? file(`sign-${g.sign}.svg`) : undefined, files: g.files })),
  ]
}

export function worldOf(school: School): World | null {
  const d = DATA.find((x) => x.slug === school.slug)
  if (!d) return null
  if (!built.has(d.slug)) {
    const file = (name: string) => `sheets/${d.slug}/${name}`
    // the drawing is cut where Aya's data board covered her map (build_school.py: the frame's first 3570 of 4768)
    const width = (d.size[0] * school.map.w) / 4768
    const whole = { x: 0, y: 0, w: width, h: d.size[1] }
    const inside = <T extends { at: number[] }>(list: T[]) => list.filter((q) => q.at[0] < width)
    // crossings are numbered in the order her map lists them, as the route map numbers its own
    let crossing = 0
    const asks = OURS[d.slug]?.walk.asks ?? []
    const fast = new Set(asks.filter((a) => a.fast).map((a) => a.id))
    built.set(d.slug, {
      slug: d.slug,
      title: school.title,
      lead: school.subtitle.join(' '),
      size: [width, d.size[1]],
      base: [{ href: file('ground.svg'), ...whole }, { href: file('buildings.svg'), ...whole }],
      stations: d.stations.map((s) => ({ ...s, at: s.at as P2 })),
      walk: d.walk as P2[],
      stopAt: d.stopAt,
      streets: inside(d.streets).map((st) => ({ ...st, at: st.at as P2 })),
      fixed: [file('layer-gate.svg'), file('layer-gate-labels.svg')],
      switches: switchesOf(school, d, file),
      figures: (() => {
        const sec = school.board.sections.find((x) => x.stats?.some((st) => d.figures.some((f) => f.label === st.label)))
        return { head: sec?.head ?? '', list: d.figures }
      })(),
      places: [
        ...inside(d.places).map((p) => ({ ...p, title: p.kind === 'crossing' ? `מעבר חצייה ${++crossing}` : p.title, at: p.at as P2, ...(fast.has(p.id) ? { body: [p.body, FAST_NOTE].filter(Boolean).join(' ') } : {}) }) as Omit<Place, 'maybe'>),
        // what the walk adds: a shop on it, a long stretch with no business (build_ours.py), as places of their own
        ...inside(asks.filter((a) => a.at).map((a) => ({ id: a.id, kind: a.kind as 'shop' | 'gap', title: a.title!, body: a.body, at: a.at as P2, items: [], kinds: [a.kind === 'shop' ? 'shop' : 'quiet'] as Place['kinds'] }))),
      ],
      assets: {
        trees: inside(d.trees).map((t) => ({ ...t, at: t.at as P2 })),
        canopies: (d.canopies as P2[][]).filter((c) => c[0][0] < width),
        gardens: [],
        playgrounds: inside(d.playgrounds).map((g) => ({ ...g, at: g.at as P2 })),
        kindergartens: inside(d.kindergartens).map((g) => ({ ...g, at: g.at as P2 })),
      },
    })
  }
  return built.get(d.slug)!
}
