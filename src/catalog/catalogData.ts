// The frame "פרטים · קטלוג איזומטרי" (node 101:6346) from the Figma file "פרויקט גמר".
// Title, subtitle, and each item's number, name and caption are copied exactly from the frame's text layers.
// The drawings (public/catalog/<n>.svg) are the frame's "גרפיקה" layer exported as vector, cut into one drawing per item.

export const catalogTitle = 'קטלוג הפרטים'
export const catalogSubtitle = 'שנים־עשר רגעים בדרך לבית הספר'

export type CatalogItem = {
  n: number
  name: string
  caption: string
  image: string
  /** the map's route-element codes named in the caption (א1–א6) */
  codes: string[]
}

const raw: [number, string, string][] = [
  [1, 'קלאס ומשבצת ההמתנה', 'א5'],
  [2, 'הקו המזמר', 'א1'],
  [3, 'גדר האתר כספרייה', 'א4'],
  [4, 'הדמות בפנייה', 'א2'],
  [5, 'חלון הדייר', 'א3'],
  [6, 'כיס המתנה בשער', 'ספסל בטון וגומחת עץ'],
  [7, 'מדף ההצצה בגדר', 'א4 · שני גבהים: ילד ומבוגר'],
  [8, 'לוח הסימון בשער', 'א6'],
  [9, 'נישת הדייר', 'א3 · מסגרת וזכוכית'],
  [10, 'פינת המתנה למלווים', 'בטון טרומי וקוביית עץ'],
  [11, 'נקודת שהייה', 'קוביות עץ בגובה ילד'],
  [12, 'השער המתקפל', 'רחוב השער סגור 07:30–08:15'],
]

export const catalogItems: CatalogItem[] = raw.map(([n, name, caption]) => ({
  n,
  name,
  caption,
  image: `catalog/${n}.svg`, // vector, cut from the frame's "גרפיקה" layer
  codes: caption.match(/א\d/g) ?? [],
}))

/** every code that has at least one item, in order */
export const catalogCodes = [...new Set(catalogItems.flatMap((i) => i.codes))].sort()
export const itemsForCode = (code: string) => catalogItems.filter((i) => i.codes.includes(code))
/** items that belong at the gate: the word "שער" is in their name or caption */
export const isGateItem = (i: CatalogItem) => /שער/.test(i.name) || /שער/.test(i.caption)
