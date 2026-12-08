// The frame "פרטים 1:20 · המעבר, הגדר והפנייה" (node 101:1544) from the Figma file "פרויקט גמר".
// Every text is copied exactly from the frame's text layers. The drawings (public/details/d1–d3.svg) are the
// three "פרט · vignettes" groups, exported as vector without their number markers; the markers are drawn here,
// at the same places as in the frame (centres in each drawing's own units).
// The legend has no item 9, and no drawing carries a 9: it is shown as missing, not filled in.

export const sheetTitle = 'פרטים · 1:20'
export const sheetSubtitle = 'שלושה פרטים בגובה הילד: משבצת ההמתנה ועמוד הזמן במעבר, החלון הכפול בגדר אתר התמ״א, והדמות ונישת הדייר בפנייה.'
export const legendTitle = 'מקרא'

export type Mark = { n: number; text: string; at: readonly [number, number] }
export type Detail = {
  id: number
  title: string
  /** the moment's one-line description and its open question (only in "פרטים · הדמיה") */
  intro?: string
  question?: string
  image: string
  w: number
  h: number
  /** marker radius, as drawn in the frame */
  r: number
  marks: Mark[]
  /** catalog items about the same place (by their numbers in "קטלוג הפרטים") */
  catalog: number[]
}

export const details: Detail[] = [
  {
    id: 1,
    title: 'פרט 1 · משבצת ההמתנה ועמוד הזמן',
    image: 'details/d1.svg',
    w: 1269,
    h: 1172,
    r: 30,
    marks: [
      { n: 1, text: 'צבע כבישים תרמופלסטי על לוח פלדה, 4 תאי עומס, שוחת בטון', at: [645, 742] },
      { n: 2, text: 'פס זמן אנכי על עמוד הרמזור הקיים', at: [914, 367] },
      { n: 3, text: 'פס LED בשפת המדרכה, לנהג', at: [664, 919] },
      { n: 4, text: 'משבצות הקלאס, צבע כבישים תרמופלסטי צהוב', at: [349, 573] },
      { n: 5, text: 'עמוד רמזור קיים, ללא שינוי', at: [953, 214] },
    ],
    catalog: [1],
  },
  {
    id: 2,
    title: 'פרט 2 · החלון הכפול בגדר התמ״א',
    image: 'details/d2.svg',
    w: 801,
    h: 1040,
    r: 30, // larger than in the frame (21), so the numbers are easy to click
    marks: [
      { n: 6, text: 'חלון ילד, פוליקרבונט 30×40', at: [486, 450] },
      { n: 7, text: 'חלון מבוגר, ומדרך 15 ס״מ', at: [599, 426] },
      { n: 8, text: 'לוח "השבוע בונים", מתעדכן כל שבוע', at: [403, 402] },
    ],
    catalog: [7, 3],
  },
  {
    id: 3,
    title: 'פרט 3 · הדמות ונישת הדייר בפנייה',
    image: 'details/d3.svg',
    w: 873,
    h: 1040,
    r: 30, // larger than in the frame (21), so the numbers are easy to click
    marks: [
      { n: 10, text: 'דמות בברונזה, הנחושת מתבהרת מנגיעה', at: [627, 430] },
      { n: 11, text: 'נישת דייר 15×15, מתג ידני מבפנים', at: [530, 383] },
      { n: 12, text: 'חלון דייר תחנה, מואר בלילה', at: [222, 168] },
    ],
    catalog: [4, 9, 5],
  },
]

/** the legend's numbers run 1–12; this one is not in the frame */
export const missingMarks = [9]

/** one sheet of numbered drawings: "פרטים · 1:20" or "פרטים · הדמיה" */
export type Sheet = {
  title: string
  subtitle: string
  legendTitle: string
  details: Detail[]
  missingMarks: number[]
  palette?: { title: string; text: string; names: string[] }
}
export const detailsSheet: Sheet = { title: sheetTitle, subtitle: sheetSubtitle, legendTitle, details, missingMarks }
