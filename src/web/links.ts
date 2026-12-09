// The one table that joins the board, the city map and the catalog.
// Every link here is stated in the project's own material; the evidence is quoted beside it.
// What has no evidence is listed in GAPS and left unlinked, to be answered by Dania and Aya.

export type StationLink = {
  stationId: 'door' | 'tama' | 'stone-fence' | 'crossing' | 'gate'
  /** squares of this station whose answer is a catalog item */
  bySquare: { square: string; items: number[]; code: string | null; evidence: string }[]
  /** points on the route map (callout titles in mapData.ts) that describe this station */
  mapCallouts: string[]
}

export const STATION_LINKS: StationLink[] = [
  {
    stationId: 'door',
    bySquare: [
      { square: 'sq1', items: [2], code: 'א1', evidence: 'sq1 "יוצאים ומוצאים קו על המדרכה. כל לוח מנגן תו." = א1 הקו המזמר "כל צעד על לוח ברונזה מנגן תו."' },
      { square: 'sq3', items: [4, 9, 5], code: 'א2', evidence: 'sq3 "בפנייה מחכה דמות בגובה 1.1 מ׳" = "א2 · א3 · הדמות ונישת הדייר" (catalog 4, 9, 5)' },
    ],
    mapCallouts: [],
  },
  {
    stationId: 'tama',
    bySquare: [{ square: 'sq5', items: [7, 3], code: 'א4', evidence: 'sq5 "חלון הצצה בגובה מטר" = א4 "גדר אתר הבנייה הופכת לחלון" (catalog 7, 3)' }],
    mapCallouts: ['אתרי בנייה פעילים'],
  },
  { stationId: 'stone-fence', bySquare: [], mapCallouts: [] },
  {
    stationId: 'crossing',
    bySquare: [{ square: 'sq10', items: [1], code: 'א5', evidence: 'sq10 "קופצים בקלאס. המשבצת האחרונה היא לוח לחץ" = א5 קלאס ומשבצת ההמתנה (catalog 1)' }],
    mapCallouts: [],
  },
  {
    stationId: 'gate',
    bySquare: [
      { square: 'sq12', items: [12], code: null, evidence: 'sq12 "רחוב השער סגור לרכב בחלון הבוקר" = catalog 12 השער המתקפל "רחוב השער סגור 07:30–08:15"' },
      { square: 'sq13', items: [8], code: 'א6', evidence: 'sq13 "מדביקים מדבקה על מפת המסלול" = א6 לוח הסימון בשער "הילד מסמן מה הרגיש בדרך"' },
    ],
    mapCallouts: ['שער בית הספר', 'הורדה מרכב'],
  },
]

/** what the material does not say: shown as open, never guessed */
export const GAPS = [
  'גדר האבן (sq8 האבנים המנגנות, sq9 דואר הגולות): אין פריט בקטלוג ואין קוד במפה',
  'sq7 החנות כתחנה: אין פריט בקטלוג; במפה יש "מכולת שכונתית" ו־"am:pm" אבל אין קישור כתוב',
  'פריט 6 כיס המתנה בשער: בשער לפי שמו, אבל לא קשור למשבצת מסוימת',
  'פריטים 10 פינת המתנה למלווים ו־11 נקודת שהייה: אין תחנה ואין קוד',
  'המעבר: אין נקודה מתוך 11 הנקודות במפה שמתארת אותו',
]
