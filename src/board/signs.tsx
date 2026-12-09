// The small signs drawn on the squares, shared by the board and the key in the line above it.

/** a square where the child has something to say: stop here and read */
export const SayMark = ({ className = '' }: { className?: string }) => (
  <svg className={`cell-say ${className}`} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 5.5 h16 a2.5 2.5 0 0 1 2.5 2.5 v6 a2.5 2.5 0 0 1 -2.5 2.5 h-9 l-4.5 4 v-4 h-2.5 a2.5 2.5 0 0 1 -2.5 -2.5 v-6 a2.5 2.5 0 0 1 2.5 -2.5 Z" />
  </svg>
)

/** a square where today's street stops the child (the same arrow the board draws) */
export const StopMark = ({ className = '' }: { className?: string }) => (
  <svg className={`cell-penalty ${className}`} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M 5 12 A 7 7 0 1 0 8 6.5 M 8 2 V 6.5 H 12.5" />
  </svg>
)

/** "+": there is more to read here; "×" while it is open; an asterisk when it is only sources */
export const MoreMark = ({ open = false, sources = false }: { open?: boolean; sources?: boolean }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={open ? 'M6 6 L18 18 M18 6 L6 18' : sources ? 'M12 4 V20 M5 8 L19 16 M19 8 L5 16' : 'M12 5 V19 M5 12 H19'} />
  </svg>
)

/** the walk arrow (drawn pointing right; the board turns it along the path); with a bar: back to the start */
export const GoMark = ({ toStart = false, angle = 180 }: { toStart?: boolean; angle?: number }) =>
  toStart ? (
    // the walk again, from the door: a round arrow, upright, never tilted along the path
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19 12 A7 7 0 1 1 16.2 6.4 M12.5 6.4 H16.6 V2.4" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true" style={{ transform: `rotate(${angle}deg)` }}>
      <path d="M4 12 H20 M13.5 5.5 L20 12 L13.5 18.5" />
    </svg>
  )

/** the same square on the other board */
export const SwapMark = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M5 8.5 H19 M15 4.5 L19 8.5 L15 12.5 M19 15.5 H5 M9 11.5 L5 15.5 L9 19.5" />
  </svg>
)
