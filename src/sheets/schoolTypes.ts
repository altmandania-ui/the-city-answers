// The shape of one school page, as scripts/sheets/build_school.py reads it out of Aya's Figma frame.
export type Stat = { value: string; label: string; color?: string | null; sub?: string }
export type Section = {
  head: string
  /** class rows: one square per class, full (regular) or only outlined (special education) */
  rows?: { label: string; squares: string[]; colors: (string | null)[]; note: string }[]
  deciles?: { title: string; cells: { s: string; on: boolean }[]; note: string }
  share?: { value: string; label: string; frac: number; color?: string | null; note: string }
  /** sidewalk measuring points: code on the map, street, the line to fill in on site */
  points?: string[][]
  stats?: Stat[]
  notes: { s: string; b: boolean }[]
}
/** a bar of the walking layers: its length, and the small ticks of the other schools (the orange one is ארנון) */
export type Bar = { label: string; value: string; frac: number; color?: string | null; arnon: number | null; others: number[] }
/** ארנון's own part: the school's growth by year, its numbers, and ארנון against the other schools */
export type Panel = {
  title: string
  accent?: string | null
  kind: string
  years?: { year: string; pupils: string; unit: string; classes: string; grades: { label: string; n: number; color?: string | null; ink?: string | null }[] }[]
  stats?: Stat[]
  rows?: { label: string; from: string; to: string; tag: string; arnon: number; others: number[] }[]
  notes: string[]
}
export type Card = {
  title: string
  accent?: string | null
  kind: string
  big?: string
  color?: string | null
  desc?: string
  bars?: Bar[]
  pairs?: Stat[]
  stats?: Stat[]
  notes?: string[]
  hours?: { h: number; all: number; ped: number }[]
  school?: number[][]
  ticks?: string[]
  colors?: { all: string; ped: string; school: string }
  signs?: { label: string; sign: number }[]
}
export type School = {
  slug: string
  title: string
  subtitle: string[]
  tag: string[]
  version: string[]
  map: { x: number; y: number; w: number; h: number }
  /** layers the visitor switches; `group` is the button, `sign` the frame's own legend sign */
  /** the gate, in the frame's units */
  gate: number[] | null
  /** `under`: lies on the ground, below the buildings */
  layers: { key: string; group: string; name: string; sign: number | null; under: boolean }[]
  always: string[]
  legend: boolean
  board: { photo: { texts: string[]; gate: number[] | null; scale: number | null; ratio: number[] }; sections: Section[]; sources: string[] }
  strip: { title: string; lead: string; sources: string; cards: Card[] }
  extra?: { title: string; panels: Panel[] }
}

/** a thing Aya marked on the map: its kind (by the legend's sign), its place in the frame's units, and for a plot its outline */
export type MapObject = { kind: string; at: number[]; r: number; shape?: number[][]; bars?: number }
