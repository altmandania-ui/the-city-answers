// One icon for each layer, used as the "station type": a disc in the layer's colour with a white sign.
import type { ReactElement } from 'react'
import { layerColours } from '../theme'

const SIGN: Record<string, ReactElement> = {
  // a shield
  safety: <path d="M0,-6 L5,-4 V0.5 C5,3.6 2.6,5.4 0,6.4 C-2.6,5.4 -5,3.6 -5,0.5 V-4 Z" fill="#fff" />,
  // a needle that points the way
  orientation: <path d="M0,-6.5 L3.2,3 L0,1.2 L-3.2,3 Z" fill="#fff" />,
  // hopscotch squares
  play: (
    <g fill="#fff">
      <rect x={-2} y={-6} width={4} height={3.6} />
      <rect x={-4.6} y={-1.8} width={4} height={3.6} />
      <rect x={0.6} y={-1.8} width={4} height={3.6} />
      <rect x={-2} y={2.4} width={4} height={3.6} />
    </g>
  ),
  // a note
  sound: (
    <g fill="#fff">
      <path d="M-1,-6 H4 V-3.6 H1.2 V3.2 H-1 Z" />
      <circle cx={-2.6} cy={3.6} r={2.6} />
    </g>
  ),
  // an i
  explanation: (
    <g fill="#fff">
      <circle cx={0} cy={-4.2} r={1.6} />
      <rect x={-1.4} y={-1.6} width={2.8} height={7.4} rx={0.6} />
    </g>
  ),
  // two people
  community: (
    <g fill="#fff">
      <circle cx={-2.6} cy={-3} r={2} />
      <circle cx={2.8} cy={-3} r={2} />
      <path d="M-5.6,5.6 C-5.6,0.6 0.4,0.6 0.4,5.6 Z M-0.2,5.6 C-0.2,0.6 5.8,0.6 5.8,5.6 Z" />
    </g>
  ),
  // a speech bubble
  voice: <path d="M-5.6,-4.6 H5.6 V2.4 H-0.6 L-3.6,5.6 V2.4 H-5.6 Z" fill="#fff" />,
  // a clock
  time: (
    <g fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round">
      <circle cx={0} cy={0} r={5.2} />
      <path d="M0,-3 V0 L2.4,1.6" />
    </g>
  ),
}

/** the icon on its own (for use inside an svg), centred on 0,0 at radius 9 */
export function LayerSign({ id, x = 0, y = 0, r = 9, faint = false }: { id: string; x?: number; y?: number; r?: number; faint?: boolean }) {
  return (
    <g transform={`translate(${x},${y}) scale(${r / 9})`} opacity={faint ? 0.35 : 1}>
      <circle r={9} fill={layerColours[id]} stroke="#2f2c2a" strokeWidth={1} />
      {SIGN[id]}
    </g>
  )
}
/** the icon as an inline picture in html */
export function LayerGlyph({ id, size = 18, faint = false }: { id: string; size?: number; faint?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="-10 -10 20 20" aria-hidden="true" style={{ flex: 'none' }}>
      <LayerSign id={id} faint={faint} />
    </svg>
  )
}
