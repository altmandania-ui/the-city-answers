// What scripts/sheets/build_world.py measures from one of Aya's school maps, in the knowledge map's own units (7.4 a metre).
export type WorldData = {
  slug: string
  /** the whole map's width and height */
  size: number[]
  gate: number[]
  /** her 100, 200 and 300 m rings around the gate */
  rings: number[]
  stations: { id: string; name: string; at: number[] }[]
  walk: number[][]
  stopAt: Record<string, number>
  streets: { name: string; at: number[]; w: number; rot: number }[]
  figures: { label: string; value: string }[]
  places: { id: string; kind: string; title: string; body?: string; at: number[]; items: number[]; kinds: string[]; shape?: number[][] }[]
  trees: { at: number[]; m2: number }[]
  canopies: number[][][]
  playgrounds: { name: string; equipment: string; at: number[] }[]
  kindergartens: { names: string[]; at: number[] }[]
}
