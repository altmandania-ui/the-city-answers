// The two map frames from the Figma file "פרויקט גמר" (page "סכמות — עיצוב מחודש"):
//   "מפה · הדרך לבית הספר (לרוחב)" (node 107:14991) and "השער · תקריב" (node 107:19013).
// The picture (public/maps/*.webp) is the frames' ground and buildings layers, exported as they are.
// Everything below is the frames' markings layer, copied from Figma: every text exactly as written,
// every position in the frame's own units (the map frame's top-left is 0,0). Nothing here is added, but for the barber,
// which aya asked for later; the sidewalks and the crossings without a number are drawn from src/ways.

export type Pt = readonly [number, number]
export type Callout = {
  /** header band (red) */
  title: string
  /** white box under the header, if the frame has one */
  body?: string
  bodyH?: number
  /** top-left of the header band */
  x: number
  y: number
  w: number
  /** centre of the small square at the end of the leader line */
  dot: Pt
}
export type MapFrame = {
  /** pixels of the map image per frame unit (1 now; higher once a sharper export, or vector, arrives) */
  imageScale?: number
  id: 'route' | 'gate'
  /** the frame's title and subtitle, as written */
  title: string
  subtitle: string
  tab: string
  image: string
  w: number
  h: number
  /** top-left of each risk triangle (30×26, stem 30 below) */
  risks: Pt[]
  /** crossings: number and top-left of the 40×40 circle */
  crossings: { n: string; at: Pt }[]
  /** route elements: label and top-left of the 54×32 tag (stem 26 below) */
  tags: { label: string; at: Pt }[]
  /** street names: text, origin (Figma's rotated top-left), box width, rotation in Figma degrees */
  streets: { name: string; at: Pt; w: number; rot: number }[]
  callouts: Callout[]
  legend: boolean
  footnote: { text: string; x: number; y: number; w: number }
}

const CALLOUT_W_ROUTE = 520
const CALLOUT_W_GATE = 470

export const routeMap: MapFrame = {
  id: 'route',
  title: 'הדרך לבית הספר',
  subtitle: 'מפת השכונה סביב בית הספר ארנון: זרמי ההליכה בבוקר, מקומות ההתכנסות, נקודות הסיכון ואתרי הבנייה',
  tab: 'הדרך לבית הספר',
  image: 'maps/route.svg', // vector, exported from Figma (ground + buildings layers)
  imageScale: 3, // vector: stays sharp; the closest zoom shows one building with its windows
  w: 4768,
  h: 2960,
  risks: [
    [1193, 1290.9], [1028.8, 1769.1], [3171.9, 2610.5], [4309.7, 1502.4], [2753.1, 742.2], [1581.3, 330.3], [1761.6, 1754.9],
    [2851.8, 2397.9], [1743.4, 1536], [3992.8, 1206], [4194.8, 1306.8], [3756, 2018.7], [1807.3, 1003.7], [1184.2, 1486.9],
    [1257.6, 1111.9], [1608.5, 877.8], [4088.2, 1670.6], [3763.2, 1163.4], [213.1, 2275.8], [410.7, 1449.4], [2066.1, 1575.8],
  ],
  crossings: [
    { n: '1', at: [1319.9, 1492.5] },
    { n: '2', at: [1969.2, 1824.3] },
    { n: '3', at: [2737.6, 2455] },
    { n: '4', at: [638.9, 1109.2] },
    { n: '5', at: [3637.4, 1240.3] },
    { n: '6', at: [2098.9, 616.2] },
  ],
  tags: [
    { label: 'א1', at: [1617.3, 1608.9] },
    { label: 'א1', at: [1870.8, 1733.1] },
    { label: 'א5', at: [2190.6, 1957.3] },
    { label: 'א6', at: [2453.1, 2191.3] },
    { label: 'א4', at: [1640, 1048.6] },
    { label: 'א2', at: [1444.5, 1398.5] },
    { label: 'א2', at: [3447.8, 1610.9] },
    { label: 'א3', at: [2329.2, 1171.8] },
  ],
  streets: [
    { name: 'פרופ׳ שור', at: [2373.6, 687.3], w: 85, rot: -21.5 },
    { name: 'דוד ילין', at: [1552.9, 1511.5], w: 63, rot: -31.6 },
    { name: 'מוסינזון', at: [1690, 1006.8], w: 65, rot: 45.3 },
    { name: 'אפשטיין', at: [2229.2, 1275.8], w: 71, rot: 44 },
    { name: 'מוזר', at: [3232.3, 1759], w: 40, rot: 53.7 },
    { name: 'דוד רמז', at: [3816.8, 2032.8], w: 70, rot: 45.8 },
    { name: 'אבן גבירול', at: [878.5, 908.3], w: 91, rot: 41 },
    { name: 'ז׳בוטינסקי', at: [584.9, 1565.2], w: 88, rot: -29.1 },
    { name: 'פנקס', at: [3372.3, 379.1], w: 47, rot: -23.2 },
  ],
  callouts: [
    { title: 'am:pm', x: 60, y: 1228.6, w: CALLOUT_W_ROUTE, dot: [539.8, 1428.6] },
    { title: 'אתרי בנייה פעילים', body: 'לפי רישומי עיריית תל אביב. גדרות, מדרכות צרות או סגורות.', bodyH: 49, x: 60, y: 1359.1, w: CALLOUT_W_ROUTE, dot: [1795.8, 1559.1] },
    { title: 'נקודות סיכון', body: '21 נקודות שסומנו במיפוי של איה.', bodyH: 49, x: 60, y: 1475.1, w: CALLOUT_W_ROUTE, dot: [1758.4, 1592] },
    { title: 'נקודת מפגש של ילדים מחוץ לשכונה', x: 60, y: 1725.3, w: CALLOUT_W_ROUTE, dot: [812.5, 1925.3] },
    { title: 'רחוב סגור לרכבים (קיים)', x: 4188, y: 830.5, w: CALLOUT_W_ROUTE, dot: [3213.5, 1030.5] },
    { title: 'גינה שכונתית פרטית', x: 4188, y: 1289, w: CALLOUT_W_ROUTE, dot: [2623.4, 1489] },
    { title: 'מכולת שכונתית', x: 4188, y: 1475.1, w: CALLOUT_W_ROUTE, dot: [3192.4, 1675.1] },
    { title: 'בית הספר ארנון', body: 'המבנים והחצר לפי מפת העירייה.', bodyH: 49, x: 4188, y: 1688.5, w: CALLOUT_W_ROUTE, dot: [2461.1, 1888.5] },
    { title: 'שער בית הספר', body: 'רחוב דוד ילין נסגר לרכב בין 07:30 ל־08:15. רק לשעה.', bodyH: 49, x: 4188, y: 1910.1, w: CALLOUT_W_ROUTE, dot: [2411.6, 2110.1] },
    { title: 'הורדה מרכב', body: 'רכבים עוצרים לאורך רחוב ילין, ממש מול השער.', bodyH: 49, x: 4188, y: 2026.1, w: CALLOUT_W_ROUTE, dot: [2489.3, 2147.1] },
    { title: 'גינת משחקים קטנה', x: 4188, y: 2674.6, w: CALLOUT_W_ROUTE, dot: [3228.3, 2874.6] },
    // not in the frame: aya asked for it on 27.12.2026. The place is the city's business licence (GIS layer 964), מוזר 16
    { title: 'ספר שכונתי', body: 'מספרת אילונה, מוזר 16. לפי רישוי העסקים של העירייה.', bodyH: 49, x: 4188, y: 1186, w: CALLOUT_W_ROUTE, dot: [3660.9, 1386] },
  ],
  legend: true,
  footnote: {
    text: 'מבנים, גבהים, עצים ואתרי בנייה: מערכת המידע הגיאוגרפי של עיריית תל אביב־יפו (נמשך ב־8.12.2026). רחובות וגינות: OpenStreetMap ©. זרמים, נקודות סיכון, מעברים ומקומות התכנסות: המיפוי של איה. גובה המבנים מכווץ ל־42% כדי שהרחובות ייראו. הסכמה מראה כיוון ועוצמה יחסית, לא ספירה.',
    x: 1200,
    y: 2908,
    w: 3500,
  },
}

export const gateMap: MapFrame = {
  id: 'gate',
  title: 'השער',
  subtitle: 'רחוב דוד ילין ליד שער בית הספר ארנון בבוקר: מה קיים היום, ומה מוצע',
  tab: 'השער · תקריב',
  image: 'maps/gate.svg', // vector, exported from Figma (ground + buildings layers)
  imageScale: 3, // vector: stays sharp; the closest zoom shows one building with its windows
  w: 2384,
  h: 2880,
  risks: [
    [2166.5, 2240.5],
    [370.6, 259.9],
  ],
  crossings: [
    { n: '2', at: [155.7, 807.8] },
    { n: '3', at: [1912, 2327.4] },
  ],
  tags: [
    { label: 'א5', at: [670.7, 1181.9] },
    { label: 'א6', at: [1270.7, 1745.5] },
  ],
  streets: [],
  callouts: [
    { title: 'מוצע · הקו המזמר', body: 'לוחות על המדרכה שמנגנים תו לכל צעד, עד השער.', bodyH: 49, x: 50, y: 664.1, w: CALLOUT_W_GATE, dot: [482.7, 924.1] },
    { title: 'קיים · הורדה מרכב', body: 'רכבים עוצרים לאורך הרחוב, ממש מול השער.', bodyH: 49, x: 50, y: 866.2, w: CALLOUT_W_GATE, dot: [626.1, 1126.2] },
    { title: 'מוצע · קלאס ומשבצת ההמתנה', body: 'הקפיצה האחרונה היא העצירה. כשילד עומד על המשבצת האדומה, הירוק מתארך.', bodyH: 76, x: 50, y: 1095.9, w: CALLOUT_W_GATE, dot: [1151.3, 1355.9] },
    { title: 'שער בית הספר', body: 'כאן נפגשים כל הזרמים. היום: שער, מעבר חצייה ורכבים.', bodyH: 76, x: 50, y: 1238.9, w: CALLOUT_W_GATE, dot: [1141, 1468.3] },
    { title: 'אתר בנייה פעיל', body: 'לפי רישומי העירייה.', bodyH: 49, x: 50, y: 1440.6, w: CALLOUT_W_GATE, dot: [656.8, 1700.6] },
    { title: 'חצר בית הספר ארנון', body: 'המבנים והמגרש לפי מפת העירייה.', bodyH: 49, x: 1864, y: 756.2, w: CALLOUT_W_GATE, dot: [1600.8, 1016.2] },
    { title: 'מקום התכנסות', body: 'ילדים והורים מתאספים כאן לפני הצלצול.', bodyH: 49, x: 1864, y: 1094.5, w: CALLOUT_W_GATE, dot: [1214.6, 1354.5] },
    { title: 'רחוב השער', body: 'סגור לרכב בין 07:30 ל־08:15.', bodyH: 49, x: 1864, y: 1542.6, w: CALLOUT_W_GATE, dot: [1658.6, 1802.6] },
  ],
  legend: false,
  footnote: {
    text: 'מבנים, גבהים, עצים ואתרי בנייה: מערכת המידע הגיאוגרפי של עיריית תל אביב־יפו. רחובות: OpenStreetMap ©. זרמים, הורדה מרכב ומקומות התכנסות: המיפוי של איה. הקלאס והקו המזמר הם הצעה ואינם קיימים. גובה המבנים מכווץ ל־30%.',
    x: 50,
    y: 2810,
    w: 2284,
  },
}

export const mapFrames = [routeMap, gateMap]

/** The frames' colours (from the Figma file). */
export const mapInk = { red: '#c4473a', ink: '#2f2c2a', street: '#6f665d', paper: '#fbfaf6' }

/** The route map's legend ("מקרא"), item by item as in the frame. Box at 60,2570, 1080×330, header 44. */
export const legendBox = { x: 60, y: 2570, w: 1080, h: 330, head: 44 }
export type LegendItem = {
  label: string
  /** right edge and top of the label, width 244 */
  tx: number
  ty: number
  /** which markings this item turns on and off, if it is one of the markings layer */
  toggles?: 'risks' | 'crossings' | 'tags'
  swatch:
    | { kind: 'line'; x: number; y: number; w: number; colour: string; width: number; dash?: string }
    | { kind: 'crossing'; x: number; y: number; d: number }
    | { kind: 'triangle'; x: number; y: number; w: number; h: number }
    | { kind: 'tag'; x: number; y: number; w: number; h: number }
    | { kind: 'ellipse'; x: number; y: number; d: number; fill: string; stroke: string; width: number; dash?: string }
    | { kind: 'rect'; x: number; y: number; w: number; h: number; fill: string; stroke: string; width: number; dash?: string; r?: number }
    | { kind: 'people' }
}
export const legend: LegendItem[] = [
  { label: 'זרם הליכה ראשי', tx: 1034, ty: 2643, swatch: { kind: 'line', x: 1050, y: 2656, w: 60, colour: '#c4473a', width: 9 } },
  { label: 'זרם משני', tx: 1034, ty: 2701, swatch: { kind: 'line', x: 1050, y: 2714, w: 60, colour: '#c4473a', width: 4, dash: '10 7' } },
  { label: 'מעבר חצייה ממוספר', tx: 1034, ty: 2759, toggles: 'crossings', swatch: { kind: 'crossing', x: 1063, y: 2755, d: 34 } },
  { label: 'נקודת סיכון', tx: 1034, ty: 2817, toggles: 'risks', swatch: { kind: 'triangle', x: 1064, y: 2815, w: 32, h: 26 } },
  { label: 'אלמנט במסלול', tx: 674, ty: 2643, toggles: 'tags', swatch: { kind: 'tag', x: 693, y: 2641, w: 54, h: 30 } },
  { label: 'מקום שהייה והתכנסות', tx: 674, ty: 2701, swatch: { kind: 'ellipse', x: 701, y: 2695, d: 38, fill: '#f6d55c', stroke: '#b8860f', width: 1.4, dash: '5 4' } },
  { label: 'רחוב השער, סגור 07:30-08:15', tx: 674, ty: 2759, swatch: { kind: 'line', x: 690, y: 2772, w: 60, colour: '#f6d55c', width: 22 } },
  { label: 'רחוב סגור לרכב (קיים)', tx: 674, ty: 2817, swatch: { kind: 'line', x: 690, y: 2830, w: 60, colour: '#b9d8bd', width: 22 } },
  { label: 'אתר בנייה פעיל', tx: 314, ty: 2643, swatch: { kind: 'rect', x: 342, y: 2641, w: 36, h: 30, fill: '#f7d9d2', stroke: '#c4473a', width: 1.2, dash: '5 3' } },
  { label: 'עץ קיים (סקר העצים העירוני)', tx: 314, ty: 2701, swatch: { kind: 'ellipse', x: 347, y: 2701, d: 26, fill: '#dbe8d2', stroke: '#7f9f78', width: 1 } },
  { label: 'ילד · מבוגר', tx: 314, ty: 2759, swatch: { kind: 'people' } },
  { label: 'הורדה מרכב', tx: 314, ty: 2817, swatch: { kind: 'rect', x: 342, y: 2821, w: 36, h: 18, fill: '#d5d8db', stroke: '#2f2c2a', width: 1, r: 3 } },
]
/** the child and adult figures in the legend, as drawn in the frame */
export const legendPeople = [
  { x: 346.5, y: 2766.1, fill: '#e0a33a', d: 'M 0 5.2 L 7 5.2 L 5.5 21.9 L 1.5 21.9 L 0 5.2 Z M 6 2.5 L 5.7 3.8 L 4.8 4.7 L 3.5 5.1 L 2.3 4.7 L 1.3 3.8 L 1 2.5 L 1.3 1.3 L 2.3 0.3 L 3.5 0 L 4.8 0.3 L 5.7 1.3 L 6 2.5 Z' },
  { x: 366.9, y: 2756.2, fill: '#8f877b', d: 'M 0 7.5 L 10.2 7.5 L 8 31.8 L 2.2 31.8 L 0 7.5 Z M 8.8 3.7 L 8.3 5.5 L 7 6.9 L 5.1 7.4 L 3.3 6.9 L 1.9 5.5 L 1.4 3.7 L 1.9 1.8 L 3.3 0.5 L 5.1 0 L 7 0.5 L 8.3 1.8 L 8.8 3.7 Z' },
]
