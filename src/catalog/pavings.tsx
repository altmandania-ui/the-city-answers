// The sidewalk's paving: the kinds of sidewalk common in Israeli streets, to choose from in the design options.
// The first, interlocking stone in running bond, is the existing paving ("ריצוף אבן משתלבת קיים", חתך א־א in Figma);
// the others are there to compare. Each has a close-up scan of the real material (public/materials, CC0) for its
// button and magnifier, and a hand-drawn pattern (in metres) for the plan.

export type Paving = 'bond' | 'herring' | 'tile' | 'stone' | 'concrete' | 'asphalt'

export const PAVINGS: { id: Paving; label: string; src: string }[] = [
  { id: 'bond', label: 'אבן משתלבת', src: 'materials/pave-bond.jpg' },
  { id: 'herring', label: 'משתלבת באדרה', src: 'materials/pave-herring.jpg' },
  { id: 'tile', label: 'אריחי בטון', src: 'materials/pave-tile.jpg' },
  { id: 'stone', label: 'אבן טבעית', src: 'materials/pave-stone.jpg' },
  { id: 'concrete', label: 'בטון יצוק', src: 'materials/pave-concrete.jpg' },
  { id: 'asphalt', label: 'אספלט', src: 'materials/pave-asphalt.jpg' },
]

/** the plan's patterns for the kinds that the street drawing does not already have (it has stone, concrete and asphalt) */
export function PavingPatterns({ id }: { id: string }) {
  const j = { fill: 'none', stroke: 'var(--ink)', strokeOpacity: 0.4, strokeWidth: 0.012 }
  return (
    <>
      {/* herringbone: 20×10 pavers at 45°, in a zigzag */}
      <pattern id={`${id}-herring`} width={0.3} height={0.3} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width={0.3} height={0.3} fill="#d9d6d0" />
        <path d="M 0 0 H 0.2 V 0.1 H 0 Z M 0.2 0 V 0.2 H 0.3 V 0 M 0 0.1 V 0.3 H 0.1 V 0.1 M 0.1 0.2 H 0.3 V 0.3" {...j} />
      </pattern>
      {/* concrete tiles 40×40 with grooves */}
      <pattern id={`${id}-tile`} width={0.4} height={0.4} patternUnits="userSpaceOnUse">
        <rect width={0.4} height={0.4} fill="#d4d1c9" />
        <path d="M 0 0 H 0.4 M 0 0 V 0.4" {...j} strokeWidth={0.016} />
        <path d="M 0.1 0.05 V 0.35 M 0.2 0.05 V 0.35 M 0.3 0.05 V 0.35" {...j} strokeOpacity={0.18} />
      </pattern>
      {/* natural stone: cream limestone slabs in courses of different lengths */}
      <pattern id={`${id}-natstone`} width={1.2} height={0.6} patternUnits="userSpaceOnUse">
        <rect width={1.2} height={0.6} fill="#e8dcc2" />
        <rect x={0.4} y={0} width={0.4} height={0.3} fill="#e2d3b6" />
        <rect x={0} y={0.3} width={0.6} height={0.3} fill="#ede3cd" />
        <path d="M 0 0 H 1.2 M 0 0.3 H 1.2 M 0.4 0 V 0.3 M 0.8 0 V 0.3 M 0.6 0.3 V 0.6 M 0.25 0.3 V 0.6 M 0.95 0.3 V 0.6" {...j} />
      </pattern>
    </>
  )
}

/** which pattern of the plan draws each kind */
export const PAVING_FILL: Record<Paving, string> = { bond: 'stone', herring: 'herring', tile: 'tile', stone: 'natstone', concrete: 'concrete', asphalt: 'asphalt' }
