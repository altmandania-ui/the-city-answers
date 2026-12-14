// Can a catalog item stand at a place on the map, and at what size? Only sizes the material gives (designSpecs.ts, from the
// Figma frames "חתך א־א" and "פרטים · הדמיה איזומטרית"), and only street widths that were measured (streets.ts).
import { CROSSING_WIDTH, WALK_WIDTH } from './streets'
import { ITEM_KIND, OWN_MAP, type Place } from './places'

/** the sizes the material gives for each item, short */
export const DIMS: Record<number, string[]> = {
  1: ['הרחבת מדרכה 2.2 מ׳', 'פס הזמן 95–125 ס״מ'],
  2: ['לוח 25×25 ס״מ', 'כל 60 ס״מ'],
  3: ['חלון ילד 0.95–1.15 מ׳', 'חלון מבוגר 1.40–1.60 מ׳'],
  4: ['מרכז ב־1.10 מ׳'],
  5: ['זכוכית 6 מ״מ'],
  7: ['חלון ילד 0.95–1.15 מ׳', 'מדרך 15 ס״מ'],
  9: ['זכוכית 6 מ״מ'],
  12: ['סוגר נתיב 3.0 מ׳'],
}
/** where the item stands, in a word (the "spot" of each item in DesignOptions.tsx) */
export const WHERE: Record<number, string> = {
  1: 'במעבר', 2: 'במדרכה', 3: 'בגדר אתר', 4: 'על קיר בפנייה', 5: 'בחזית בניין', 6: 'בשער',
  7: 'בגדר אתר', 8: 'על גדר בית הספר', 9: 'בחזית בניין', 10: 'ליד הורדה מרכב', 11: 'במקום התכנסות', 12: 'על הכביש בשער',
  104: 'לאורך גדר אתר', 107: 'בחנות', 108: 'בגדר גינה', 109: 'בגדר גינה', 111: 'במעבר',
}

export type Fit = { state: 'here' | 'yes' | 'tight' | 'unknown' | 'other'; note: string }
const SCHOOL_MIN = 2.4 // the clear path near a school (streetRules.ts RULES)

export function fitAt(n: number, p: Place): Fit {
  if (p.items.includes(n)) return { state: 'here', note: 'החומר שם אותו כאן' }
  if (!p.maybe.includes(n)) return { state: 'other', note: WHERE[n] ?? '' }
  if (n === 1 && p.kind === 'crossing') {
    // the street widths are measured on ארנון's map only
    const w = OWN_MAP ? CROSSING_WIDTH[p.title.replace(/\D/g, '')] : undefined
    if (!w?.metres) return { state: 'unknown', note: 'רוחב הרחוב לא נמדד' }
    // section: sidewalk 3.0 + extension 2.2 + lane 3.0; what is left is the sidewalk across
    const left = Math.round((w.metres - 8.2) * 10) / 10
    return left >= SCHOOL_MIN ? { state: 'yes', note: `נשארים ${left} מ׳ ממול` } : { state: 'tight', note: `נשארים ${left} מ׳ ממול, צריך ${SCHOOL_MIN}` }
  }
  if (n === 3 || n === 7) return { state: 'yes', note: 'בגדר, לא לוקח מהמדרכה' }
  if (n === 4) return { state: 'yes', note: 'על הקיר, לא לוקח מהמדרכה' }
  if (n > 100) return { state: n === 111 && p.kind === 'crossing' ? 'yes' : 'unknown', note: n === 111 ? 'רמקול בעמוד הרמזור' : 'מהלוח, אין מידות' }
  if (n === 5 || n === 9) return { state: 'yes', note: 'בחזית בניין, לא לוקח מהמדרכה' }
  if (n === 2) return OWN_MAP ? { state: 'yes', note: `שקוע בריצוף, רחוב ${WALK_WIDTH.metres} מ׳` } : { state: 'unknown', note: 'רוחב הרחוב לא נמדד' }
  return { state: 'unknown', note: 'אין מידות בחומר' }
}
/** the kind of place an item needs, for items placed by kind */
export const kindOf = (n: number) => ITEM_KIND[n]?.kind
