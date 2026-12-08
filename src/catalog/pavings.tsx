// The sidewalk's paving, chosen in two steps: the kind of sidewalk (common in Israeli streets), then its pattern.
// The patterns are the ones on Dania's reference sheet of paver patterns (8.12.2026), each under the kind it is laid in.
// The existing paving is interlocking stone in running bond ("ריצוף אבן משתלבת קיים", חתך א־א in Figma).
// Each kind has a close-up scan of the real material (public/materials, CC0); each pattern is drawn by hand, in metres.

export type Kind = 'bond' | 'tile' | 'stone' | 'concrete' | 'asphalt'
export type Pattern =
  | 'running' | 'herring' | 'basket' | 'mock' | 'pinwheel' | 'stacked'
  | 'square' | 'diamond' | 'fish'
  | 'ashlar' | 'cobble' | 'flag'
  | 'poured' | 'asphalt'

export const KINDS: { id: Kind; label: string; src: string; patterns: Pattern[] }[] = [
  { id: 'bond', label: 'אבן משתלבת', src: 'materials/pave-bond.jpg', patterns: ['running', 'herring', 'basket', 'mock', 'pinwheel', 'stacked'] },
  { id: 'tile', label: 'אריחי בטון', src: 'materials/pave-tile.jpg', patterns: ['square', 'diamond', 'fish'] },
  { id: 'stone', label: 'אבן טבעית', src: 'materials/pave-stone.jpg', patterns: ['ashlar', 'cobble', 'flag'] },
  { id: 'concrete', label: 'בטון יצוק', src: 'materials/pave-concrete.jpg', patterns: ['poured'] },
  { id: 'asphalt', label: 'אספלט', src: 'materials/pave-asphalt.jpg', patterns: ['asphalt'] },
]

/** the patterns' names, from the reference sheet */
export const PATTERN_LABEL: Record<Pattern, string> = {
  running: 'שורות מוסטות',
  herring: 'אדרה',
  basket: 'קליעה',
  mock: 'קליעה באלכסון',
  pinwheel: 'סחרחרה',
  stacked: 'שורות ישרות',
  square: 'מרובעים',
  diamond: 'מתומנים',
  fish: 'קשקשי דג',
  ashlar: 'לוחות אבן',
  cobble: 'אבנים קטנות',
  flag: 'אבן שבורה',
  poured: 'יציקה',
  asphalt: 'אספלט',
}

// the catalog's tones
const PAVER = '#F2EEE7'
const GREY = '#E7E1D7'
const SAND = '#EEE9E0'

/** every pattern as an SVG pattern in metres: `${id}-p-${pattern}` */
export function PavingPatterns({ id }: { id: string }) {
  const j = { fill: 'none', stroke: '#5B5752', strokeOpacity: 0.5, strokeWidth: 0.012 }
  const P = ({ name, w, h, fill, d, rot }: { name: Pattern; w: number; h: number; fill: string; d: string; rot?: number }) => (
    <pattern id={`${id}-p-${name}`} width={w} height={h} patternUnits="userSpaceOnUse" patternTransform={rot ? `rotate(${rot})` : undefined}>
      <rect width={w} height={h} fill={fill} />
      <path d={d} {...j} />
    </pattern>
  )
  return (
    <>
      <P name="running" w={0.4} h={0.2} fill={PAVER} d="M 0 0 H 0.4 M 0 0.1 H 0.4 M 0 0 V 0.1 M 0.2 0 V 0.1 M 0.1 0.1 V 0.2 M 0.3 0.1 V 0.2" />
      <P name="herring" w={0.3} h={0.3} fill={PAVER} rot={45} d="M 0 0 H 0.2 V 0.1 H 0 Z M 0.2 0 V 0.2 H 0.3 V 0 M 0 0.1 V 0.3 H 0.1 V 0.1 M 0.1 0.2 H 0.3 V 0.3" />
      <P name="basket" w={0.4} h={0.4} fill={PAVER} d="M 0 0 H 0.4 V 0.4 H 0 Z M 0 0.1 H 0.2 M 0 0.2 H 0.4 M 0.2 0 V 0.4 M 0.3 0 V 0.2 M 0.1 0.2 V 0.4 M 0.2 0.3 H 0.4" />
      <P name="mock" w={0.4} h={0.4} fill={PAVER} rot={45} d="M 0 0 H 0.4 V 0.4 H 0 Z M 0 0.1 H 0.2 M 0 0.2 H 0.4 M 0.2 0 V 0.4 M 0.3 0 V 0.2 M 0.1 0.2 V 0.4 M 0.2 0.3 H 0.4" />
      <P name="pinwheel" w={0.3} h={0.3} fill={PAVER} d="M 0 0 H 0.3 V 0.3 H 0 Z M 0 0.1 H 0.2 M 0.2 0 V 0.2 M 0.1 0.2 H 0.3 M 0.1 0.1 V 0.3" />
      <P name="stacked" w={0.1} h={0.2} fill={PAVER} d="M 0 0 H 0.1 M 0 0 V 0.2" />
      <P name="square" w={0.4} h={0.4} fill={GREY} d="M 0 0 H 0.4 M 0 0 V 0.4" />
      <P name="diamond" w={0.3} h={0.3} fill={GREY} d="M 0.06 0 H 0.24 L 0.3 0.06 V 0.24 L 0.24 0.3 H 0.06 L 0 0.24 V 0.06 Z" />
      <P name="fish" w={0.6} h={0.3} fill={GREY} d="M 0 0.3 A 0.3 0.3 0 0 1 0.6 0.3 M -0.3 0.15 A 0.3 0.3 0 0 1 0.3 0.15 M 0.3 0.15 A 0.3 0.3 0 0 1 0.9 0.15" />
      <P name="ashlar" w={0.9} h={0.6} fill={SAND} d="M 0 0 H 0.9 V 0.6 H 0 Z M 0.6 0 V 0.6 M 0 0.3 H 0.6 M 0.3 0 V 0.3 M 0.15 0.3 V 0.6 M 0.6 0.45 H 0.9 M 0.75 0 V 0.45 M 0.3 0.45 H 0.6" />
      <P name="cobble" w={0.48} h={0.24} fill={SAND} d="M 0.01 0.01 h 0.1 v 0.1 h -0.1 Z M 0.13 0.01 h 0.13 v 0.1 h -0.13 Z M 0.28 0.01 h 0.08 v 0.1 h -0.08 Z M 0.38 0.01 h 0.09 v 0.1 h -0.09 Z M 0.01 0.13 h 0.07 v 0.1 h -0.07 Z M 0.1 0.13 h 0.11 v 0.1 h -0.11 Z M 0.23 0.13 h 0.13 v 0.1 h -0.13 Z M 0.38 0.13 h 0.09 v 0.1 h -0.09 Z" />
      <P name="flag" w={0.9} h={0.7} fill={SAND} d="M 0 0 L 0.35 0.05 L 0.5 0 M 0.35 0.05 L 0.3 0.35 L 0 0.3 M 0.3 0.35 L 0.55 0.4 L 0.62 0.12 L 0.35 0.05 M 0.62 0.12 L 0.9 0.05 M 0.55 0.4 L 0.9 0.42 M 0.55 0.4 L 0.45 0.7 M 0.3 0.35 L 0.12 0.7 M 0 0.3 L 0 0.7" />
      <P name="poured" w={1.5} h={1.5} fill="#FBF9F4" d="M 0 0 H 1.5 M 0 0 V 1.5" />
      <P name="asphalt" w={0.5} h={0.5} fill="#D3CEC4" d="M 0.1 0.2 h 0.01 M 0.35 0.1 h 0.01 M 0.4 0.38 h 0.01 M 0.2 0.42 h 0.01" />
    </>
  )
}

/** a small round sample of a pattern, about 1 m across */
export function PatternSwatch({ pattern }: { pattern: Pattern }) {
  const id = `sw-${pattern}`
  return (
    <svg viewBox="0 0 1 1" aria-hidden="true">
      <defs>
        <PavingPatterns id={id} />
      </defs>
      <rect width={1} height={1} fill={`url(#${id}-p-${pattern})`} />
    </svg>
  )
}
