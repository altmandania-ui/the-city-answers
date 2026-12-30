// The school a catalog sheet was opened from, so the sheet can lead back to it.
import { planOf, streetOf } from './api'

export type From = { hash: string; name: string }
let from: From | null = null
export const cameFrom = () => from
export const setFrom = (f: From | null) => void (from = f)

/** the ways to read a school. "layers" and "data" are there for the six schools that have one */
export type Tab = 'layers' | 'think' | 'data' | 'around' | 'all'
/** the project's six schools, by their number in the city's list (server/app/schools.py) */
export const ID_OF: Record<string, string> = { 'school-arnon': '30015', 'school-bialik': '31401', 'school-dizengoff': '32250', 'school-shapira': '30262', 'school-kochav-hatzafon': '30031', 'school-nofim': '31468' }
/** the project's school at a search address, if it is one of the six */
export const foundOf = (hash: string) => Object.keys(ID_OF).find((slug) => hash.split(/[/?]/)[0] === '#find' && hash.split(/[/?]/)[1] === ID_OF[slug]) ?? null
/** the square to open on, when the reader comes from another page */
let wanted: Tab | null = null
export const takeTab = () => { const w = wanted; wanted = null; return w }
export const TAB_EVENT = 'school-tab'
export const openTab = (slug: string, tab: Tab) => {
  wanted = tab
  dispatchEvent(new Event(TAB_EVENT)) // the page may be open already
  location.hash = `#find/${ID_OF[slug]}`
}
/** straight into the street: the 3D walk opens as soon as the school's map is ready */
let walkIn = false
export const takeWalk = () => { const w = walkIn; walkIn = false; return w }
/** what the walk is made of is brought before anybody asks for it, when the page has nothing better to do */
let brought = false
export const bringWalk = (slug?: string) => {
  // of the school that is pointed at, also its map and its street
  if (slug) void planOf(ID_OF[slug]).catch(() => {}), void streetOf(ID_OF[slug])
  if (brought) return
  brought = true
  void import('../walk/WalkView').catch(() => (brought = false))
}
export const openWalk = (slug: string) => {
  walkIn = true
  bringWalk(slug)
  openTab(slug, 'think')
}
