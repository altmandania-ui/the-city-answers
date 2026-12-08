import raw from '../content/data.json'

export type Why = { label: string; text: string }
export type Step = { n: number; title: string; whatHappens: string; why: Why[]; sources: string[]; stationId: string | null }
export type Station = {
  id: string
  n: number
  name: string
  today: string
  childExperience: string
  sources: string[]
  sourceNote?: string
}
export type Layer = { id: string; n: number; name: string; colour: string; whatCityDoes: string; ideas: string; basis: { text: string; source: string }[] }

export type StationCell = { id: string; kind: 'station'; stationId: string; vignette: string; time: string }
export type SquareCell = {
  id: string
  kind: 'square'
  number: number
  stationId: string
  direction: 'A' | 'B' | 'base'
  today: string | null
  responsive: string
  layerIds: string[]
  sources: string[]
  penalty: boolean
  vignette: string | null
  step: string | null
}
export type WalkCell = { id: string; kind: 'walk'; number: number }
export type Cell = StationCell | SquareCell | WalkCell

export type Board = 'today' | 'responsive'
/** Time modes of the responsive board. */
export type Mode = 'weekday' | 'night' | 'shabbat'
export const MODES: { id: Mode; label: string }[] = [
  { id: 'weekday', label: 'בוקר של יום חול' },
  { id: 'night', label: 'לילה' },
  { id: 'shabbat', label: 'שבת וחג' },
]
/** Direction filter: both directions, one of them, or alternative C (only the base squares). */
export type Direction = 'both' | 'A' | 'B' | 'C'
export const DIRECTIONS: { id: Direction; label: string }[] = [
  { id: 'both', label: 'שניהם' },
  { id: 'A', label: 'א׳: הרחוב משחק' },
  { id: 'B', label: 'ב׳: הרחוב זוכר' },
  { id: 'C', label: 'ג׳: רחוב בית ספר בלבד' },
]
export type TimeRow = { layer: string; layerId: string; weekday: string; night: string; shabbat: string }

type Data = {
  intro: { title: string; summary: string; thesis: string; researchQuestion: string }
  stations: Station[]
  layers: Layer[]
  scenarios: { id: string; name: string; description: string; steps: Step[] }[]
  gradualIndependence: string
  history: { date: string | null; dateFrom: string | null; title: string; text: string; sources: string[] }[]
  timeModes: { rule: string; antiGimmickRules: string[]; table: TimeRow[]; night: string; shabbat: string }
  board: { timing: { routeMeters: number; metersPerMinute: number; timeIsIllustrative: boolean }; cells: Cell[] }
  sources: {
    legend: { code: string; text: string }[]
    policy: { code: string; text: string }[]
    academic: { n: number; text: string }[]
  }
}

export const data = raw as unknown as Data
export const cells = data.board.cells
export const stationById = new Map(data.stations.map((s) => [s.id, s]))

/** The scenario step a square tells ("A3"), or the gradual-independence paragraph. */
export function stepFor(ref: string | null): { title?: string; why: Why[] } | null {
  if (!ref) return null
  if (ref === 'gradual') return { title: 'עצמאות בהדרגה.', why: [{ label: '', text: data.gradualIndependence }] }
  const sc = data.scenarios.find((s) => s.id === ref[0])
  const st = sc?.steps.find((s) => s.n === Number(ref.slice(1)))
  return st ? { title: st.title, why: st.why } : null
}

/** What a source tag points to, for a tooltip. */
export function describeTag(tag: string): string | undefined {
  if (/^\d+$/.test(tag)) return data.sources.academic.find((a) => a.n === Number(tag))?.text.replace(/\*/g, '')
  const policy = data.sources.policy.find((p) => tag.startsWith(p.code))
  if (policy) return policy.text.replace(/\*/g, '')
  return data.sources.legend.find((l) => tag.startsWith(l.code.replace(/ n$/, '')))?.text
}
