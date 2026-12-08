// One legend ("מקרא") for every drawing on the site, in the map's style: a symbol drawn exactly as it appears
// in the drawing, and a short name. Each view lists only the symbols that its drawings really use.
import type { ReactNode } from 'react'
import { legendPeople } from '../maps/mapData'

export type KeyItem = { sym: ReactNode; label: string }

export function Key({ items, note }: { items: KeyItem[]; note?: string }) {
  return (
    <section className="lgd" aria-label="מקרא">
      <h3 className="lgd-title">מקרא</h3>
      <ul className="lgd-list">
        {items.map((it) => (
          <li key={it.label} className="lgd-item">
            <svg className="lgd-sym" viewBox="0 0 30 20" aria-hidden="true">
              {it.sym}
            </svg>
            <span>{it.label}</span>
          </li>
        ))}
      </ul>
      {note && <p className="lgd-note">{note}</p>}
    </section>
  )
}

const INK = '#2f2c2a'
const RED = '#c4473a'

/** the symbols, each drawn in a 30 × 20 box */
export const SYM = {
  /** the child and the adult, the same figures as in the map's legend */
  people: (
    <g transform="translate(9 -1) scale(0.66)">
      {legendPeople.map((pp, i) => (
        <path key={i} transform={`translate(${pp.x - 346.5} ${pp.y - 2756.2})`} d={pp.d} fill={pp.fill} stroke="#fff" strokeWidth={0.8} />
      ))}
    </g>
  ),
  /** a map code on a red label, as on the map */
  tag: (
    <>
      <rect x={4} y={3} width={22} height={14} fill={RED} />
      <text x={15} y={14} className="lgd-tag">
        א1
      </text>
    </>
  ),
  /** a numbered part of a drawing */
  num: (
    <>
      <circle cx={15} cy={10} r={8} fill="#fff" stroke={INK} strokeWidth={1.3} />
      <text x={15} y={13.4} className="lgd-num">
        1
      </text>
    </>
  ),
  /** a flat band of colour, for the strips of the street */
  band: (fill: string, opacity = 1, dash?: string) => <rect x={3} y={4} width={24} height={12} fill={fill} fillOpacity={opacity} stroke={INK} strokeWidth={0.8} strokeDasharray={dash} />,
  dot: (fill: string, r = 5) => <circle cx={15} cy={10} r={r} fill={fill} stroke={INK} strokeWidth={1} />,
  pill: (fill: string) => (
    <>
      <rect x={8} y={2} width={5} height={16} rx={2.5} fill="var(--yellow)" stroke={INK} strokeWidth={0.8} />
      <rect x={16} y={1} width={6} height={18} rx={3} fill={fill} stroke={INK} strokeWidth={0.8} />
    </>
  ),
  tree: (
    <>
      <rect x={8} y={3} width={14} height={14} fill="#cfe0bd" stroke={INK} strokeWidth={0.8} />
      <circle cx={15} cy={10} r={5} fill="var(--green)" fillOpacity={0.45} stroke={INK} strokeWidth={0.8} />
    </>
  ),
  measure: (red = false) => (
    <path d="M 4 10 H 26 M 4 5 V 15 M 26 5 V 15" fill="none" stroke={red ? RED : INK} strokeWidth={1.3} />
  ),
  /** the paving: running bond of 20×10 pavers */
  paving: (
    <>
      <rect x={3} y={4} width={24} height={12} fill="#e4ddd0" stroke={INK} strokeWidth={0.8} />
      <path d="M 3 10 H 27 M 9 4 V 10 M 15 4 V 10 M 21 4 V 10 M 6 10 V 16 M 12 10 V 16 M 18 10 V 16 M 24 10 V 16" stroke={INK} strokeOpacity={0.4} strokeWidth={0.6} />
    </>
  ),
}
