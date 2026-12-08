// The sidewalk's paving: only the existing interlocking stone ("ריצוף אבן משתלבת קיים", חתך א־א in the Figma file).
// Drawn by hand as an SVG pattern in metres: running bond of 20×10 cm pavers, every other row shifted half a paver.

export type Paving = 'bond'

export function PavingPatterns({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={`${id}-bond`} width={0.4} height={0.2} patternUnits="userSpaceOnUse">
        <rect width={0.4} height={0.2} fill="#e4ddd0" />
        <path d="M 0 0 H 0.4 M 0 0.1 H 0.4 M 0 0 V 0.1 M 0.2 0 V 0.1 M 0.1 0.1 V 0.2 M 0.3 0.1 V 0.2" fill="none" stroke="var(--ink)" strokeOpacity={0.4} strokeWidth={0.012} />
      </pattern>
    </defs>
  )
}

/** The repeating unit of the pattern: which pavers make it, and how big it is. */
export type Module = { w: number; h: number; pieces: [number, string][] }
export const MODULES: Record<Paving, Module> = {
  bond: { w: 0.4, h: 0.2, pieces: [[4, '20×10']] }, // two rows, the second shifted half a paver (two halves = one paver)
}

/** the pattern with one repeating unit marked, at real scale (1.6 × 1.0 m) */
export function PavingModule({ id, paving }: { id: string; paving: Paving }) {
  const md = MODULES[paving]
  return (
    <svg className="paving-module" viewBox="0 0 1.6 1.0" role="img" aria-label="היחידה שחוזרת על עצמה">
      <PavingPatterns id={id} />
      <rect width={1.6} height={1.0} fill={`url(#${id}-${paving})`} />
      <rect x={0.8} y={0.4} width={md.w} height={md.h} fill="var(--accent)" fillOpacity={0.45} stroke="var(--ink)" strokeWidth={0.015} />
    </svg>
  )
}
