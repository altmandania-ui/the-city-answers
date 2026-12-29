// How wide the sidewalk is before a house of Tel Aviv: public/ways/streets.json (scripts/ways/streets.py), measured from the city's plots and
// aerial photo of 2026 around its schools. There is no such number for any other city.
export type Widths = Record<string, number[]>
export type Found = { street: string; house: number | null; /** the house that was measured, if it is a neighbour's */ near: number | null; /** metres; null: too covered to be measured */ width: number | null; from: number; to: number }

let held: Promise<Widths> | null = null
export const widths = () => (held ??= fetch(`${import.meta.env.BASE_URL}ways/streets.json`).then((r) => (r.ok ? (r.json() as Promise<Widths>) : Promise.reject(new Error(String(r.status))))).catch((e) => ((held = null), Promise.reject(e))))

const wordsOf = (t: string) => t.replace(/["'״׳.,()]/g, '').replace(/[-־]/g, ' ').split(/\s+/).filter((w) => w && !['רחוב', 'רח', 'שדרות', 'שד', 'תל', 'אביב', 'יפו'].includes(w))
/** what was typed, as the words of a street and a number */
export function read(text: string): { words: string[]; house: number | null } {
  const n = text.match(/\d+/)
  return { words: wordsOf(text.replace(/\d+\S*/g, ' ')), house: n ? +n[0] : null }
}
/** the city writes the family name first ("ילין דוד"), people write it last: the order of the words says nothing */
export function streets(all: Widths, text: string): string[] {
  const { words } = read(text)
  if (!words.length) return []
  const fit = Object.keys(all).flatMap((s) => {
    const own = wordsOf(s)
    return words.every((w) => own.some((o) => o.startsWith(w))) ? [{ s, d: own.length - words.length + (words.every((w) => own.includes(w)) ? 0 : 0.5) }] : []
  })
  return fit.sort((a, b) => a.d - b.d || a.s.localeCompare(b.s)).map((f) => f.s)
}
export function widthAt(all: Widths, street: string, house: number | null): Found {
  const list = all[street] ?? []
  const each = Array.from({ length: list.length / 2 }, (_, i) => ({ n: list[2 * i], w: list[2 * i + 1] / 10 }))
  const some = each.filter((e) => e.w > 0).map((e) => e.w).sort((a, b) => a - b)
  const all_ = { street, house, near: null, from: some[0] ?? 0, to: some[some.length - 1] ?? 0 }
  if (!some.length) return { ...all_, width: null }
  if (house === null) return { ...all_, width: some[some.length >> 1] }
  const own = each.find((e) => e.n === house)
  if (own?.w) return { ...all_, width: own.w }
  // the next house on the same side of the street
  const next = each.filter((e) => e.w > 0 && (e.n - house) % 2 === 0 && Math.abs(e.n - house) <= 6).sort((a, b) => Math.abs(a.n - house) - Math.abs(b.n - house))[0]
  return next ? { ...all_, near: next.n, width: next.w } : { ...all_, width: null }
}
