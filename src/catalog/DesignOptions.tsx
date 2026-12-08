// "אפשרויות עיצוב": one catalog detail on the real street, to scale, from above (plan) and from the side (section).
// Sizes come from the Figma file (designSpecs.ts): the street from "חתך א־א" (building front 1.0 m, sidewalk 3.0 m,
// extension at the crossing 2.2 m), the detail's heights, materials and sizes from "פרטים · הדמיה איזומטרית".
// The choices are only real numbers: sidewalk 2.4 / 4.8 m (the proposal's range, ע״י 130) and 3.0 m (the street today),
// tree pits of 1.5 m (GDCI). The paving is the existing interlocking stone (חתך א־א), with its paver count. The free path is checked against
// the rules in streetRules.ts. Each detail stands where it belongs (SPOT); only 10 and 11 are not placed by the material.
import { useId, useRef, useState } from 'react'
import { type CatalogItem } from './catalogData'
import { STREET } from './designSpecs'
import { RULES, TREE_PIT, sources } from './streetRules'
import { KINDS, PATTERN_LABEL, PatternSwatch, PavingPatterns, type Kind, type Pattern } from './pavings'
import { Swatch } from './Swatch'
import type { Photo } from './itemMaterials'

type Place = 'fence' | 'curb'
type Choice = { width: number; trees: boolean; place: Place; paving: Kind; pattern: Pattern }

const PLACES: { id: Place; label: string }[] = [
  { id: 'fence', label: 'ליד הגדר' },
  { id: 'curb', label: 'ליד שפת המדרכה' },
]

/** wall: in the fence or the building's face · crossing: on the extension at the crossing · path: set into the paving ·
 *  road: across the road · gate / open: a detail with no size yet (open: not placed either) */
type Spot = 'wall' | 'crossing' | 'path' | 'road' | 'gate' | 'open'
const SPOT: Record<number, { spot: Spot; why: string }> = {
  1: { spot: 'crossing', why: 'על הרחבת המדרכה במעבר (2.2 מ׳, חתך א־א)' },
  2: { spot: 'path', why: 'לוחות שקועים במפלס הריצוף, לאורך המדרכה' },
  3: { spot: 'wall', why: 'בגדר אתר התמ״א' },
  4: { spot: 'wall', why: 'תבליט על קיר הבניין בפנייה' },
  5: { spot: 'wall', why: 'בחזית הבניין של הדייר' },
  6: { spot: 'gate', why: 'בשער בית הספר' },
  7: { spot: 'wall', why: 'בגדר אתר התמ״א' },
  8: { spot: 'wall', why: 'על גדר בית הספר הקיימת' },
  9: { spot: 'wall', why: 'בחזית הבניין של הדייר' },
  10: { spot: 'open', why: 'המיקום לא נקבע' },
  11: { spot: 'open', why: 'המיקום לא נקבע' },
  12: { spot: 'road', why: 'סוגר את הכביש, לא את המדרכה' },
}

/** heights given in "פרטים · הדמיה איזומטרית", drawn in the section. at: on the fence line, or on the pole at the curb */
type Mark = { y0: number; y1: number; label: string; at: 'fence' | 'curb' }
const HEIGHTS: Record<number, Mark[]> = {
  1: [{ y0: 0.95, y1: 1.25, label: 'פס הזמן 95–125 ס״מ', at: 'curb' }],
  4: [{ y0: 1.05, y1: 1.15, label: 'הקיפוד, מרכז ב־1.10 מ׳', at: 'fence' }],
  7: [
    { y0: 0.95, y1: 1.15, label: 'חלון ילד 0.95–1.15', at: 'fence' },
    { y0: 1.4, y1: 1.6, label: 'חלון מבוגר 1.40–1.60', at: 'fence' },
    { y0: 0, y1: 0.15, label: 'מדרך 15 ס״מ', at: 'fence' },
  ],
}

const m = (v: number) => `${(Math.round(v * 100) / 100).toFixed(v % 1 ? (Math.round(v * 100) % 10 ? 2 : 1) : 1)} מ׳`
const L = 20 // metres of street shown in the plan
const BOX = 0.8 // a detail with no size yet: drawn dashed, not measured
const ROAD = 1.4 // only part of the lane is shown

/** Where everything is across the street, in metres from the fence line (0). */
function layout(c: Choice, spot: Spot) {
  const ext = spot === 'crossing' ? STREET.extension : 0
  const curb = c.width + ext
  const tree = c.trees ? TREE_PIT : 0
  const place: Place = spot === 'open' ? c.place : 'fence'
  const box = spot === 'gate' || spot === 'open' ? { y0: place === 'fence' ? 0 : c.width - tree - BOX, y1: place === 'fence' ? BOX : c.width - tree } : null
  // the free walking path: the sidewalk minus the tree strip (the extension at the crossing is a place to wait, not to walk)
  const w0 = 0
  const w1 = c.width - tree
  const free = Math.max(0, w1 - w0)
  return { ext, curb, tree, box, walk: [w0, w1] as const, free: Math.round(free * 100) / 100 }
}

const ink = { stroke: 'var(--ink)', vectorEffect: 'non-scaling-stroke' as const }
const Label = ({ x, y, t, cls = 'plan-label' }: { x: number; y: number; t: string; cls?: string }) => (
  <text x={x} y={y} className={cls} textAnchor="middle" style={{ direction: 'ltr', unicodeBidi: 'plaintext' }}>
    {t}
  </text>
)

/** the parts of the street a click can open */
type SpotId = 'front' | 'paving' | 'tree' | 'extension' | 'curb' | 'road' | 'detail'

/** a few hand-drawn things, reused by the plan and by the magnifier */
const STONE = '#ddd3c1'
const SOIL = '#b0906a'
const CONCRETE = '#e6e0d4'
const ASPHALT = '#8d877f'
/** a tree canopy seen from above: a bumpy loop, not a perfect circle */
/** a tree seen from above: a cloud of round leaves, outlined once around the outside */
function Canopy({ cx, cy, r, w }: { cx: number; cy: number; r: number; w: number }) {
  const puffs = [[0, 0, 0.62], [0.42, -0.2, 0.42], [-0.4, -0.25, 0.44], [0.3, 0.38, 0.44], [-0.35, 0.35, 0.42], [0, -0.48, 0.38], [0.5, 0.12, 0.36], [-0.52, 0.05, 0.36]]
  return (
    <g>
      {puffs.map(([dx, dy, rr], i) => (
        <circle key={'o' + i} cx={cx + dx * r} cy={cy + dy * r} r={rr * r} fill="#6f9a4c" stroke="#6f9a4c" strokeWidth={w * 2} />
      ))}
      {puffs.map(([dx, dy, rr], i) => (
        <circle key={'f' + i} cx={cx + dx * r} cy={cy + dy * r} r={rr * r} fill={i % 3 === 1 ? '#97c06a' : 'var(--green)'} />
      ))}
      <circle cx={cx - 0.2 * r} cy={cy - 0.22 * r} r={0.22 * r} fill="#c8e29e" />
    </g>
  )
}

function Defs({ id }: { id: string }) {
  return (
    <defs>
      {/* a slight wobble on every line, so the drawing reads as drawn by hand */}
      <filter id={`${id}-hand`} x="-2%" y="-2%" width="104%" height="104%">
        <feTurbulence type="fractalNoise" baseFrequency="3" numOctaves="2" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="0.035" />
      </filter>
      <pattern id={`${id}-stone`} width={0.4} height={0.2} patternUnits="userSpaceOnUse">
        <rect width={0.4} height={0.2} fill={STONE} />
        <rect x={0.2} y={0} width={0.2} height={0.1} fill="#d4c9b4" />
        <rect x={0.1} y={0.1} width={0.2} height={0.1} fill="#e4dbcb" />
        <path d="M 0 0 H 0.4 M 0 0.1 H 0.4 M 0 0 V 0.1 M 0.2 0 V 0.1 M 0.1 0.1 V 0.2 M 0.3 0.1 V 0.2" fill="none" stroke="var(--ink)" strokeOpacity={0.45} strokeWidth={0.014} />
      </pattern>
      <pattern id={`${id}-concrete`} width={0.5} height={0.5} patternUnits="userSpaceOnUse">
        <rect width={0.5} height={0.5} fill={CONCRETE} />
        {[[0.07, 0.11], [0.31, 0.06], [0.42, 0.29], [0.18, 0.36], [0.27, 0.44], [0.05, 0.27]].map(([x, y]) => (
          <circle key={x + '' + y} cx={x} cy={y} r={0.012} fill="var(--ink)" fillOpacity={0.3} />
        ))}
      </pattern>
      <pattern id={`${id}-asphalt`} width={0.5} height={0.5} patternUnits="userSpaceOnUse">
        <rect width={0.5} height={0.5} fill={ASPHALT} />
        {[[0.1, 0.2], [0.35, 0.1], [0.4, 0.38], [0.2, 0.42], [0.05, 0.05]].map(([x, y]) => (
          <circle key={x + '' + y} cx={x} cy={y} r={0.014} fill="#fff" fillOpacity={0.25} />
        ))}
      </pattern>
      <pattern id={`${id}-grate`} width={0.15} height={0.15} patternUnits="userSpaceOnUse">
        <rect width={0.15} height={0.15} fill={SOIL} />
        <circle cx={0.07} cy={0.07} r={0.018} fill="var(--ink)" fillOpacity={0.35} />
      </pattern>
      <PavingPatterns id={id} />
    </defs>
  )
}

/** The plan from above, drawn: building front, the stones of the sidewalk, trees, the concrete extension, the curb, the lane.
 *  Every part is a button: a click opens a magnifier with that material. y = 0 is the fence line. */
function Plan({ c, name, spot, big = false, onSpot, active }: { c: Choice; name: string; spot: Spot; big?: boolean; onSpot?: (s: SpotId, e: React.MouseEvent) => void; active?: SpotId | null }) {
  const id = useId().replace(/:/g, '')
  const F = STREET.front
  const g = layout(c, spot)
  const S = c.width
  const mid = (g.walk[0] + g.walk[1]) / 2
  const two = g.free >= 1.5
  const hit = (s: SpotId) => (onSpot ? { 'data-spot': s, className: `plan-spot${active === s ? ' is-on' : ''}`, onClick: (e: React.MouseEvent) => { e.stopPropagation(); onSpot(s, e) } } : {})
  const dim = (y0: number, y1: number, t: string, red = false) => (
    <g key={t + y0}>
      <path d={`M ${L - 0.5} ${y0 + 0.05} V ${y1 - 0.05} M ${L - 0.65} ${y0 + 0.05} H ${L - 0.35} M ${L - 0.65} ${y1 - 0.05} H ${L - 0.35}`} fill="none" {...ink} stroke={red ? '#c4473a' : 'var(--ink)'} strokeWidth={big ? 1.4 : 1} />
      {big && (
        <text x={L - 0.75} y={(y0 + y1) / 2 + 0.1} className="plan-dim" textAnchor="end" style={{ direction: 'ltr', fill: red ? '#a33a2f' : undefined }}>
          {t}
        </text>
      )}
    </g>
  )
  return (
    <svg className={`plan is-drawn${big ? ' is-big' : ''}${active ? ' has-active' : ''}`} viewBox={`0 ${-F} ${L} ${F + g.curb + ROAD}`} {...(big ? { role: 'img', 'aria-label': `מבט מלמעלה: ${name}, מדרכה ${m(S)}, מעבר פנוי ${m(g.free)}` } : { 'aria-hidden': true })}>
      <Defs id={id} />
      <g filter={`url(#${id}-hand)`}>
        {/* building front */}
        <g {...hit('front')}>
          <rect x={0} y={-F} width={L} height={F} fill="#eee2cb" />
          {big && <Label x={1.6} y={-0.12} t="חזית בניין / גדר" />}
        </g>
        <line x1={0} y1={0} x2={L} y2={0} {...ink} strokeWidth={2.4} />
        {/* the stones of the sidewalk */}
        <rect x={0} y={0} width={L} height={S} fill={`url(#${id}-p-${c.pattern})`} {...hit('paving')} />
        {c.trees &&
          [0.4, 4.6, 8.8, 13, 17.2].map((x) => (
            <g key={x} {...hit('tree')}>
              <rect x={x} y={S - TREE_PIT} width={TREE_PIT} height={TREE_PIT} rx={0.2} fill={`url(#${id}-grate)`} />
              <Canopy cx={x + TREE_PIT / 2} cy={S - TREE_PIT / 2} r={1} w={0.02} />
            </g>
          ))}
        {g.ext > 0 && (
          <g {...hit('extension')}>
            <rect x={0} y={S} width={L} height={g.ext} fill={`url(#${id}-concrete)`} />
            <line x1={0} y1={S} x2={L} y2={S} {...ink} strokeWidth={1} strokeDasharray="4 3" />
          </g>
        )}
        {/* the curb: precast concrete blocks */}
        <g {...hit('curb')}>
          <rect x={0} y={g.curb - 0.15} width={L} height={0.15} fill="#cfc8ba" />
          {Array.from({ length: 20 }, (_, i) => i + 1).map((x) => (
            <line key={x} x1={x} y1={g.curb - 0.15} x2={x} y2={g.curb} stroke="#b3ab9c" strokeWidth={0.8} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
        <g {...hit('road')}>
          <rect x={0} y={g.curb} width={L} height={ROAD} fill={`url(#${id}-asphalt)`} />
          <line x1={0} y1={g.curb + ROAD - 0.25} x2={L} y2={g.curb + ROAD - 0.25} stroke="#f4efe4" strokeWidth={2} strokeDasharray="10 8" vectorEffect="non-scaling-stroke" />
          {big && <Label x={1.6} y={g.curb + ROAD / 2 + 0.1} t="נתיב" cls="plan-label is-light" />}
        </g>

        <g {...hit('detail')}>
          {spot === 'wall' && (
            <g>
              <rect x={4} y={-0.14} width={2.4} height={0.28} rx={0.14} fill="var(--path)" />
              {big && <Label x={5.2} y={-0.3} t={name} />}
            </g>
          )}
          {spot === 'path' &&
            Array.from({ length: 33 }, (_, i) => 0.3 + i * 0.6).map((x) => <rect key={x} x={x} y={0.9} width={0.25} height={0.25} rx={0.05} fill="#c79a5a" />)}
          {spot === 'path' && big && <Label x={5.2} y={0.75} t={name} />}
          {spot === 'crossing' && (
            <g>
              {[0, 1, 2, 3].map((i) => (
                <rect key={i} x={5.6 + (i % 2) * 0.45} y={S + 0.15 + i * 0.45} width={0.4} height={0.4} rx={0.03} fill="var(--yellow)" />
              ))}
              <rect x={6.6} y={S + g.ext - 0.6} width={0.4} height={0.4} rx={0.03} fill="#e05a4f" />
              <circle cx={7.4} cy={S + g.ext - 0.3} r={0.12} fill="var(--ink)" />
              <line x1={0} y1={g.curb - 0.04} x2={L} y2={g.curb - 0.04} stroke="var(--yellow)" strokeWidth={big ? 3 : 2} vectorEffect="non-scaling-stroke" />
              {big && <Label x={3.2} y={S + g.ext / 2 + 0.1} t={name} />}
            </g>
          )}
          {g.box && (
            <g>
              <rect x={4} y={g.box.y0 + 0.05} width={2.4} height={BOX - 0.1} fill="var(--path)" fillOpacity={0.6} {...ink} strokeWidth={1.4} strokeDasharray="5 3" />
              {big && <Label x={5.2} y={(g.box.y0 + g.box.y1) / 2 + 0.1} t={`${name} (גודל לא נקבע)`} />}
            </g>
          )}
          {spot === 'road' && (
            <g>
              <rect x={5.2} y={g.curb + 0.05} width={0.22} height={ROAD - 0.1} rx={0.1} fill="var(--path)" />
              {big && <Label x={3.4} y={g.curb + 0.55} t={name} cls="plan-label is-light" />}
            </g>
          )}
        </g>

        {/* a child and an adult: side by side if there is room for two (1.5 m), one behind the other if not */}
        <circle cx={two ? 8.2 : 7.8} cy={two ? mid - 0.3 : mid} r={0.17} fill="#f2c94c" />
        <circle cx={two ? 8.2 : 8.6} cy={two ? mid + 0.3 : mid} r={0.24} fill="#7fb3d5" />
      </g>
      {dim(-F, 0, m(F))}
      {c.trees ? dim(0, g.walk[1], `${m(g.free)} פנוי`, g.free < 2.4) : dim(0, S, m(S))}
      {c.trees && dim(g.walk[1], S, m(TREE_PIT))}
      {g.ext > 0 && dim(S, g.curb, m(g.ext))}
    </svg>
  )
}

/** real photos of the street's materials (Wikimedia Commons, free licences; credits in public/materials/CREDITS.md) */
const PHOTO = (what: SpotId, c: Choice): Photo | null =>
  ({
    paving: { src: KINDS.find((p) => p.id === c.paving)!.src },
    extension: { src: 'materials/pave-concrete.jpg' },
    curb: { src: 'materials/curb.jpg' },
    road: { src: 'materials/road.jpg' },
    tree: { art: 'tree' as const },
  })[what as 'paving'] ?? null
/** the material's name: the Figma file's own words, only the name */
const matName = (what: SpotId, item: CatalogItem, c: Choice = defaultChoice) => {
  const base = STREET.base.split(' · ') // [חומרי בסיס, ריצוף אבן משתלבת קיים, אבן שפה מבטון טרומי, הרחבות המדרכה ביציקת בטון באותו גוון]
  return { paving: c.paving === 'bond' && c.pattern === 'running' ? base[1] : `${KINDS.find((p) => p.id === c.paving)!.label} · ${PATTERN_LABEL[c.pattern]}`, curb: base[2], extension: base[3], tree: `בור עץ ${m(TREE_PIT)}`, front: 'חזית בניין / גדר', road: 'נתיב', detail: item.name }[what]
}

type LensData = { name: string; photo: Photo | null; drawing?: string }
const streetLens = (what: SpotId, item: CatalogItem, c: Choice): LensData =>
  what === 'detail' ? { name: item.name, photo: null, drawing: item.image } : { name: matName(what, item, c), photo: PHOTO(what, c) }
/** the magnifier: a round photo of the material, its name on a small paper label under it */
function Lens({ d, x, y }: { d: LensData; x: number; y: number }) {
  return (
    <div className="lens" style={{ left: x, top: y }} role="dialog" aria-label={d.name}>
      <span className={`lens-view mat-circle${d.drawing ? ' is-drawing' : ''}`}>
        {d.drawing ? <img src={`${import.meta.env.BASE_URL}${d.drawing}`} alt="" /> : d.photo && <Swatch p={d.photo} />}
      </span>
      <span className="lens-name">{d.name}</span>
    </div>
  )
}



/** The section: a cut across the street seen from the side, with the heights from the Figma file and the eye band. */
function Section({ c, item, spot }: { c: Choice; item: CatalogItem; spot: Spot }) {
  const g = layout(c, spot)
  const F = STREET.front
  const W = F + 4.8 + STREET.extension + 0.6 // same scale for every choice
  const H = 2.2
  const y = (h: number) => H - 0.3 - h
  const X = (d: number) => d + F // distance from the fence → svg x
  const marks = HEIGHTS[item.n] ?? []
  const kid = X(Math.max(g.walk[0] + 1.1, (g.walk[0] + g.walk[1]) / 2 - 0.2)) // clear of the labels on the fence
  return (
    <svg className="section" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`חתך: ${item.name}`}>
      {/* building / fence */}
      <rect x={0} y={y(1.9)} width={F} height={1.9} fill="var(--ink)" fillOpacity={0.12} />
      <line x1={F} y1={y(0)} x2={F} y2={y(1.9)} {...ink} strokeWidth={2} />
      {/* ground: sidewalk, extension, kerb down to the road */}
      <path d={`M 0 ${y(0)} H ${X(g.curb)} V ${y(-0.15)} H ${W}`} fill="none" {...ink} strokeWidth={2} />
      {c.trees && (
        <g>
          <line x1={X(c.width - TREE_PIT / 2)} y1={y(0)} x2={X(c.width - TREE_PIT / 2)} y2={y(1.4)} {...ink} strokeWidth={2} />
          <circle cx={X(c.width - TREE_PIT / 2)} cy={y(1.7)} r={0.45} fill="var(--green)" />
        </g>
      )}
      {/* the eye band, 95–130 cm */}
      <rect x={0} y={y(1.3)} width={W} height={0.35} fill="var(--yellow)" fillOpacity={0.25} />
      <text x={W - 0.05} y={y(1.3) - 0.05} textAnchor="end" className="plan-label is-red">
        גובה עיניים 95–130 ס״מ [איה]
      </text>
      {/* the detail's heights, from "פרטים · הדמיה איזומטרית" */}
      {marks.map((mk) => {
        const x = mk.at === 'fence' ? F : X(g.curb) - 0.25
        return (
          <g key={mk.label}>
            <rect x={x - 0.05} y={y(mk.y1)} width={0.1} height={Math.max(0.04, mk.y1 - mk.y0)} rx={0.05} fill="var(--path)" />
            <text x={x + 0.12} y={y((mk.y0 + mk.y1) / 2) + 0.04} className="plan-label" textAnchor="start" style={{ direction: 'ltr', unicodeBidi: 'plaintext' }}>
              {mk.label}
            </text>
          </g>
        )
      })}
      {spot === 'crossing' && <line x1={X(g.curb) - 0.25} y1={y(0)} x2={X(g.curb) - 0.25} y2={y(1.9)} {...ink} strokeWidth={2} />}
      {/* a child (about 1.15 m) and an adult (about 1.70 m) in the free path */}
      {g.free > 0.3 && (
        <g>
          <rect x={kid - 0.12} y={y(1.15)} width={0.24} height={1.15} rx={0.12} fill="#f2c94c" />
          <rect x={kid + 0.35} y={y(1.7)} width={0.36} height={1.7} rx={0.18} fill="#7fb3d5" />
        </g>
      )}
      <path d={`M ${X(g.walk[0])} ${y(-0.1)} H ${X(g.walk[1])}`} stroke={g.free < 2.4 ? '#c4473a' : 'var(--ink)'} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
      <text x={X((g.walk[0] + g.walk[1]) / 2)} y={y(-0.24)} textAnchor="middle" className="plan-label" style={{ direction: 'ltr', unicodeBidi: 'plaintext' }}>
        {`${m(g.free)} פנוי`}
      </text>
    </svg>
  )
}




export type { Choice }
export const defaultChoice: Choice = { width: STREET.sidewalk, trees: false, place: 'fence', paving: 'bond', pattern: 'running' }

/** the choices, in as few words as possible, on one line above the drawings they change */
const SHORT_WIDTHS: { w: number; label: string; title: string }[] = [
  { w: 2.4, label: '2.4', title: 'המינימום בהצעה' },
  { w: STREET.sidewalk, label: '3.0 · היום', title: 'הרחוב היום (חתך א־א)' },
  { w: 4.8, label: '4.8', title: 'המקסימום בהצעה' },
]

/** the drawings of the design options: choices on top, then the plan and the section at one width, and their legend */
export function OptionsDrawing({ item, c }: { item: CatalogItem; c: Choice; set?: (p: Partial<Choice>) => void }) {
  const { spot } = SPOT[item.n]
  const wrap = useRef<HTMLDivElement>(null)
  const [lens, setLens] = useState<{ what: SpotId; key: string; d: LensData; x: number; y: number } | null>(null)
  const show = (what: SpotId, p: { x: number; y: number }, d: LensData = streetLens(what, item, c), key: string = what) => {
    const b = wrap.current!.getBoundingClientRect()
    setLens({ what, key, d, x: Math.max(100, Math.min(b.width - 100, p.x)), y: Math.max(95, Math.min(b.height - 95, p.y)) })
  }
  return (
    <div className="opt-preview">
      <div className="plan-wrap" ref={wrap} onClick={() => setLens(null)}>
        <Plan
          c={c}
          name={item.name}
          spot={spot}
          big
          active={lens?.what}
          onSpot={(what, e) => {
            const b = wrap.current!.getBoundingClientRect()
            show(what, { x: e.clientX - b.left, y: e.clientY - b.top })
          }}
        />
        {lens && <Lens d={lens.d} x={lens.x} y={lens.y} />}
      </div>
      <Section c={c} item={item} spot={spot} />
      <div className="opt-result">
        <OptionsSide item={item} c={c} />
      </div>
    </div>
  )
}


/** the choices, beside the drawings they change: each group under one word */
export function OptionsChoices({ item, c, set, peek }: { item: CatalogItem; c: Choice; set: (p: Partial<Choice>) => void; peek?: (p: Partial<Choice> | null) => void }) {
  const { spot } = SPOT[item.n]
  return (
    <div
      className="opt-choices"
      // pointing at a choice shows it on the drawing before it is clicked
      onMouseOver={(e) => {
        const b = (e.target as Element).closest('[data-peek]')
        peek?.(b ? JSON.parse(b.getAttribute('data-peek')!) : null)
      }}
      onMouseLeave={() => peek?.(null)}
      onClick={() => peek?.(null)}
    >
      {/* the choices, each group under one word: the width, the trees, the kind of paving and its pattern */}
      <div className="opt-bar">
        <div className="opt-group">
          <span className="opt-group-name">רוחב</span>
          <div className="opt-pick" role="group" aria-label="רוחב המדרכה">
            {SHORT_WIDTHS.map((o) => (
              <button key={o.w} type="button" className="opt-swatch" title={o.title} aria-label={`מדרכה ${m(o.w)}`} aria-pressed={c.width === o.w} data-peek={JSON.stringify({ width: o.w })} onClick={() => set({ width: o.w })}>
                <svg viewBox="0 0 5 5" aria-hidden="true">
                  <rect x={0} y={0} width={5} height={o.w} fill={STONE} />
                  <rect x={0} y={o.w} width={5} height={5 - o.w} fill={ASPHALT} />
                  <circle cx={2.1} cy={o.w / 2} r={0.3} fill="#f2c94c" />
                  <circle cx={2.9} cy={o.w / 2} r={0.4} fill="#7fb3d5" />
                </svg>
                <span>{o.w.toFixed(1)} מ׳</span>
              </button>
            ))}
          </div>
        </div>
        <div className="opt-group">
          <span className="opt-group-name">עצים</span>
          <button type="button" className="opt-swatch opt-tree" title={`בור עץ ${m(TREE_PIT)}`} aria-label="עצים" aria-pressed={c.trees} data-peek={JSON.stringify({ trees: !c.trees })} onClick={() => set({ trees: !c.trees })}>
            <svg viewBox="-1.3 -1.3 2.6 2.6" aria-hidden="true">
              <Canopy cx={0} cy={0} r={1} w={0.03} />
            </svg>
            <span>{c.trees ? 'יש' : 'אין'}</span>
          </button>
        </div>
        <div className="opt-group">
          <span className="opt-group-name">ריצוף</span>
          <div className="opt-pick" role="group" aria-label="סוג המדרכה">
            {KINDS.map((k) => (
              <button key={k.id} type="button" className="opt-swatch" title={k.label} aria-label={k.label} aria-pressed={c.paving === k.id} data-peek={JSON.stringify({ paving: k.id, pattern: k.patterns[0] })} onClick={() => set({ paving: k.id, pattern: k.patterns[0] })}>
                <span className="mat-circle">
                  <Swatch p={{ src: k.src }} />
                </span>
                <span>{k.label}</span>
              </button>
            ))}
          </div>
        </div>
        {spot === 'open' && (
          <div className="opt-group">
            <span className="opt-group-name">איפה הפרט</span>
            <div className="opt-pick" role="group" aria-label="איפה הפרט (לא נקבע)">
              {PLACES.map((o) => (
                <button key={o.id} type="button" className="opt-word" aria-pressed={c.place === o.id} onClick={() => set({ place: o.id })}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {KINDS.find((k) => k.id === c.paving)!.patterns.length > 1 && (
        <div className="opt-bar">
          <div className="opt-group">
            <span className="opt-group-name">דוגמה</span>
            <div className="opt-pick" role="group" aria-label="דוגמת הריצוף">
              {KINDS.find((k) => k.id === c.paving)!.patterns.map((pt) => (
                <button key={pt} type="button" className="opt-swatch" title={PATTERN_LABEL[pt]} aria-label={PATTERN_LABEL[pt]} aria-pressed={c.pattern === pt} data-peek={JSON.stringify({ pattern: pt })} onClick={() => set({ pattern: pt })}>
                  <span className="mat-circle">
                    <PatternSwatch pattern={pt} />
                  </span>
                  <span>{PATTERN_LABEL[pt]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/** the rules in a few words each; the full wording is in the tooltip and in streetRules.ts */
const RUNG: Record<number, string> = { 2.4: 'ליד בית ספר', 1.8: 'שני כיסאות גלגלים', 1.5: 'ילד ומלווה זה לצד זה', 1.1: 'היצרות קצרה בלבד' }
const SAY_SHORT = (free: number) => (free >= 2.4 ? 'ילד ומבוגר זה לצד זה, ויש מקום לעקוף' : free >= 1.5 ? 'זה לצד זה, אבל צפוף' : 'הילד והמבוגר הולכים בטור')

/** a rule drawn from above, to scale: a strip of path as wide as the rule, and who fits in it side by side */
function Rung({ min }: { min: number }) {
  const H = 2.6
  const y0 = (H - min) / 2
  const mid = H / 2
  const kid = (x: number, y: number) => <circle cx={x} cy={y} r={0.17} fill="#f2c94c" />
  const adult = (x: number, y: number) => <circle cx={x} cy={y} r={0.24} fill="#7fb3d5" />
  const chair = (x: number, y: number) => (
    <g>
      <rect x={x - 0.33} y={y - 0.33} width={0.66} height={0.66} rx={0.12} fill="#b9b2a6" />
      <circle cx={x} cy={y} r={0.2} fill="#8d877f" />
    </g>
  )
  return (
    <svg viewBox={`0 0 2.4 ${H}`} aria-hidden="true">
      <rect x={0} y={y0} width={2.4} height={min} fill={STONE} />
      <line x1={0} y1={y0} x2={2.4} y2={y0} stroke="var(--ink)" strokeWidth={0.03} />
      <line x1={0} y1={y0 + min} x2={2.4} y2={y0 + min} stroke="var(--ink)" strokeWidth={0.03} />
      {min >= 2.4 && (
        <>
          {kid(0.7, mid - 0.45)}
          {adult(0.7, mid + 0.1)}
          {adult(1.7, mid + 0.7)}
        </>
      )}
      {min >= 1.8 && min < 2.4 && (
        <>
          {chair(1.2, mid - 0.42)}
          {chair(1.2, mid + 0.42)}
        </>
      )}
      {min >= 1.5 && min < 1.8 && (
        <>
          {kid(1.2, mid - 0.3)}
          {adult(1.2, mid + 0.3)}
        </>
      )}
      {min < 1.5 && (
        <>
          {kid(0.8, mid)}
          {adult(1.5, mid)}
        </>
      )}
    </svg>
  )
}

/** beside the drawings: the free width, big; one phrase; the rules as a small scale of dots */
export function OptionsSide({ item, c }: { item: CatalogItem; c: Choice }) {
  const { spot } = SPOT[item.n]
  const g = layout(c, spot)
  const tone = g.free >= 2.4 ? 'good' : g.free >= 1.5 ? 'ok' : 'bad'
  return (
    <>
      <div className={`opt-big is-${tone}`} aria-live="polite">
        <span className="opt-big-num">{m(g.free)}</span>
        <span className="opt-big-say" title={SAY_SHORT(g.free)}>פנויים להליכה</span>
      </div>
      <ol className="opt-rungs" aria-label="הכללים, מהרחב לצר">
        {RULES.map((r) => {
          const ok = g.free >= r.min
          return (
            <li key={r.min} className={ok ? 'is-ok' : 'is-no'} title={`${RUNG[r.min]} · ${r.text}`}>
              <Rung min={r.min} />
              <span className="opt-rung-min">{m(r.min)}</span>
              <span className="opt-src">
                {r.src.map((s) =>
                  sources[s].url ? (
                    <a key={s} href={sources[s].url} target="_blank" rel="noreferrer" title={sources[s].name}>
                      {s}
                    </a>
                  ) : (
                    <span key={s} title={sources[s].name}>
                      ע״י 130
                    </span>
                  ),
                )}
              </span>
            </li>
          )
        })}
      </ol>
    </>
  )
}
