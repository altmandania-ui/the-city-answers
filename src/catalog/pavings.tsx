// Paving patterns for the design options, drawn by hand as SVG patterns in metres, after the reference sheet of paver
// patterns Dania sent (8.12.2026). Pavers are 20×10 cm unless the pattern needs another size. Only patterns that
// are laid on the ground are here (face brick and rustic brick are wall bricks, the circles and borders are features).
// The first one, running bond, stands for the existing interlocking stone ("ריצוף אבן משתלבת קיים", חתך א־א).

export type Paving = 'bond' | 'basket' | 'mock' | 'pinwheel' | 'square' | 'stacked' | 'diamond' | 'fish' | 'cobble' | 'ashlar' | 'flag'

export const PAVINGS: { id: Paving; label: string }[] = [
  { id: 'bond', label: 'אבן משתלבת (קיים)' },
  { id: 'basket', label: 'קליעה · Basket Weave' },
  { id: 'mock', label: 'אדרה באלכסון · Mock Herringbone' },
  { id: 'pinwheel', label: 'סחרחרה · Pinwheel' },
  { id: 'square', label: 'אריחים מרובעים · Square Tile' },
  { id: 'stacked', label: 'שורות ישרות · Stacked Bond' },
  { id: 'diamond', label: 'מתומנים · Diamond Tile' },
  { id: 'fish', label: 'קשקשי דג · Fish Scale' },
  { id: 'cobble', label: 'אבני ריצוף עתיקות · Cobblestone' },
  { id: 'ashlar', label: 'לוחות אבן · Ashlar Slate' },
  { id: 'flag', label: 'אבן טבעית · Flagstone' },
]

const BRICK = '#d9b8a8' // the red-brown pavers in the sheet, lightened to sit under the drawing
const GREY = '#d8d4cc'
const BLUE = '#c9cfd6'

export function PavingPatterns({ id }: { id: string }) {
  const j = { fill: 'none', stroke: 'var(--ink)', strokeOpacity: 0.4, strokeWidth: 0.012 }
  const P = ({ name, w, h, fill, d, rot }: { name: Paving; w: number; h: number; fill: string; d: string; rot?: number }) => (
    <pattern id={`${id}-${name}`} width={w} height={h} patternUnits="userSpaceOnUse" patternTransform={rot ? `rotate(${rot})` : undefined}>
      <rect width={w} height={h} fill={fill} />
      <path d={d} {...j} />
    </pattern>
  )
  return (
    <defs>
      {/* 14 running bond: rows of 20×10, every other row shifted half a paver */}
      <P name="bond" w={0.4} h={0.2} fill="#e4ddd0" d="M 0 0 H 0.4 M 0 0.1 H 0.4 M 0 0 V 0.1 M 0.2 0 V 0.1 M 0.1 0.1 V 0.2 M 0.3 0.1 V 0.2" />
      {/* 2 basket weave: pairs of pavers, flat then upright */}
      <P name="basket" w={0.4} h={0.4} fill={BRICK} d="M 0 0 H 0.4 V 0.4 H 0 Z M 0 0.1 H 0.2 M 0 0.2 H 0.4 M 0.2 0 V 0.4 M 0.3 0 V 0.2 M 0.1 0.2 V 0.4 M 0.2 0.3 H 0.4" />
      {/* 9 mock herringbone: the basket weave at 45° */}
      <P name="mock" w={0.4} h={0.4} fill={BRICK} rot={45} d="M 0 0 H 0.4 V 0.4 H 0 Z M 0 0.1 H 0.2 M 0 0.2 H 0.4 M 0.2 0 V 0.4 M 0.3 0 V 0.2 M 0.1 0.2 V 0.4 M 0.2 0.3 H 0.4" />
      {/* 12 pinwheel: four pavers turning around a small square */}
      <P name="pinwheel" w={0.3} h={0.3} fill={GREY} d="M 0 0 H 0.3 V 0.3 H 0 Z M 0 0.1 H 0.2 M 0.2 0 V 0.2 M 0.1 0.2 H 0.3 M 0.1 0.1 V 0.3" />
      {/* 16 square tile, 30×30 */}
      <P name="square" w={0.3} h={0.3} fill={GREY} d="M 0 0 H 0.3 M 0 0 V 0.3" />
      {/* 17 stacked bond: pavers in straight rows, joints lined up */}
      <P name="stacked" w={0.1} h={0.2} fill={BRICK} d="M 0 0 H 0.1 M 0 0 V 0.2" />
      {/* 3 diamond tile: octagons with a small square between */}
      <P name="diamond" w={0.3} h={0.3} fill={GREY} d="M 0.06 0 H 0.24 L 0.3 0.06 V 0.24 L 0.24 0.3 H 0.06 L 0 0.24 V 0.06 Z" />
      {/* 5 fish scale: rows of arcs */}
      <P name="fish" w={0.6} h={0.3} fill={GREY} d="M 0 0.3 A 0.3 0.3 0 0 1 0.6 0.3 M -0.3 0.15 A 0.3 0.3 0 0 1 0.3 0.15 M 0.3 0.15 A 0.3 0.3 0 0 1 0.9 0.15" />
      {/* 11 old cobblestone: small uneven stones in rough rows */}
      <P name="cobble" w={0.48} h={0.24} fill={BLUE} d="M 0.01 0.01 h 0.1 v 0.1 h -0.1 Z M 0.13 0.01 h 0.13 v 0.1 h -0.13 Z M 0.28 0.01 h 0.08 v 0.1 h -0.08 Z M 0.38 0.01 h 0.09 v 0.1 h -0.09 Z M 0.01 0.13 h 0.07 v 0.1 h -0.07 Z M 0.1 0.13 h 0.11 v 0.1 h -0.11 Z M 0.23 0.13 h 0.13 v 0.1 h -0.13 Z M 0.38 0.13 h 0.09 v 0.1 h -0.09 Z" />
      {/* 1 ashlar slate: stone slabs of three sizes */}
      <P name="ashlar" w={0.9} h={0.6} fill={BLUE} d="M 0 0 H 0.9 V 0.6 H 0 Z M 0.6 0 V 0.6 M 0 0.3 H 0.6 M 0.3 0 V 0.3 M 0.15 0.3 V 0.6 M 0.6 0.45 H 0.9 M 0.75 0 V 0.45 M 0.3 0.45 H 0.6" />
      {/* 6 flagstone: irregular natural stones */}
      <P name="flag" w={0.9} h={0.7} fill={GREY} d="M 0 0 L 0.35 0.05 L 0.5 0 M 0.35 0.05 L 0.3 0.35 L 0 0.3 M 0.3 0.35 L 0.55 0.4 L 0.62 0.12 L 0.35 0.05 M 0.62 0.12 L 0.9 0.05 M 0.55 0.4 L 0.9 0.42 M 0.55 0.4 L 0.45 0.7 M 0.3 0.35 L 0.12 0.7 M 0 0.3 L 0 0.7" />
    </defs>
  )
}

/** a small square of the pattern at real scale (1.2 × 0.8 m), for the choice buttons */
export function PavingSwatch({ id, paving }: { id: string; paving: Paving }) {
  return (
    <svg className="paving-swatch" viewBox="0 0 1.2 0.8" aria-hidden="true">
      <PavingPatterns id={id} />
      <rect width={1.2} height={0.8} fill={`url(#${id}-${paving})`} />
    </svg>
  )
}

/** The repeating unit of each pattern (the tile of its SVG pattern): which pavers make it, and how big it is.
 *  pieces: [count, size]. Patterns cut by hand from irregular stone have no fixed unit, so they are not counted. */
export type Module = { w: number; h: number; rot?: number; pieces: [number, string][] } | null
export const MODULES: Record<Paving, Module> = {
  bond: { w: 0.4, h: 0.2, pieces: [[4, '20×10']] }, // two rows, the second shifted half a paver (two halves = one paver)
  basket: { w: 0.4, h: 0.4, pieces: [[8, '20×10']] },
  mock: { w: 0.4, h: 0.4, rot: 45, pieces: [[8, '20×10']] },
  pinwheel: { w: 0.3, h: 0.3, pieces: [[4, '20×10'], [1, '10×10']] },
  square: { w: 0.3, h: 0.3, pieces: [[1, '30×30']] },
  stacked: { w: 0.1, h: 0.2, pieces: [[1, '20×10']] },
  diamond: { w: 0.3, h: 0.3, pieces: [[1, 'מתומן 30'], [1, 'ריבוע קטן']] },
  cobble: { w: 0.48, h: 0.24, pieces: [[8, 'אבנים של 7–13 ס״מ']] },
  ashlar: { w: 0.9, h: 0.6, pieces: [[9, 'לוחות בשישה גדלים']] },
  fish: null,
  flag: null,
}

/** the pattern with one repeating unit marked, at real scale (1.6 × 1.0 m) */
export function PavingModule({ id, paving }: { id: string; paving: Paving }) {
  const md = MODULES[paving]
  return (
    <svg className="paving-module" viewBox="0 0 1.6 1.0" role="img" aria-label="המודול שחוזר על עצמו">
      <PavingPatterns id={id} />
      <rect width={1.6} height={1.0} fill={`url(#${id}-${paving})`} />
      {md && (
        <rect
          x={0}
          y={0}
          width={md.w}
          height={md.h}
          transform={md.rot ? `rotate(${md.rot})` : `translate(${0.8 - (0.8 % md.w)} ${0.4 - (0.4 % md.h)})`}
          fill="var(--accent)"
          fillOpacity={0.45}
          stroke="var(--ink)"
          strokeWidth={0.015}
        />
      )}
    </svg>
  )
}
