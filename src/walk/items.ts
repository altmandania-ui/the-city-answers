// The catalog's installations, standing in the street. Each follows its own drawing in public/catalog, and is made of what its
// sheet says it is made of (src/catalog/designSpecs.ts): cast bronze, enamelled steel, corrugated tin, precast concrete.
import { Kit } from './kit'
import { CORNER } from './stations/corner'
import { CROSSING } from './stations/crossing'
import { FENCE } from './stations/fence'
import { GARDEN } from './stations/garden'
import { GATE } from './stations/gate'
import { STREET } from './stations/street'

export const WAITING = new Set([1, 111])
/** the ones that lie on the pavement itself, under the child's feet */
export const UNDERFOOT = new Set([2])
const BUILD: Record<number, (k: Kit) => void> = { ...CROSSING, ...FENCE, ...CORNER, ...GATE, ...GARDEN, ...STREET }

export function build(item: number): Kit {
  const k = new Kit()
  ;(BUILD[item] ?? BUILD[11])(k)
  return k
}
