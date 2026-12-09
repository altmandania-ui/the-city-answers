// One filter of the responsive board, folded: a small drawn icon and its name, with a peek at what is chosen.
// A click opens its choices under it; nothing is spelled out until it is asked for.
import { useState, type ReactNode } from 'react'

const ICONS = {
  // when: a clock
  when: 'M12 3.5 a8.5 8.5 0 1 0 0.01 0 Z M12 7.5 V12 L15.2 14',
  // direction: one way that splits in two
  direction: 'M12 20.5 V14 M12 14 C12 9.5 5.5 10 5.5 4 M12 14 C12 9.5 18.5 10 18.5 4 M3 6.5 L5.5 4 L8 6.5 M16 6.5 L18.5 4 L21 6.5',
  // layers: three planes, one over the other
  layers: 'M12 3.5 L20.5 8 L12 12.5 L3.5 8 Z M3.5 12 L12 16.5 L20.5 12 M3.5 16 L12 20.5 L20.5 16',
} as const

export function Fold({ icon, label, peek, children }: { icon: keyof typeof ICONS; label: string; peek?: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={`fold${open ? ' is-open' : ''}`}>
      <button type="button" className="fold-head" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg className="fold-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path d={ICONS[icon]} />
        </svg>
        <span className="fold-label">{label}</span>
        {!open && peek && <span className="fold-peek">{peek}</span>}
      </button>
      {open && <div className="fold-body">{children}</div>}
    </div>
  )
}
