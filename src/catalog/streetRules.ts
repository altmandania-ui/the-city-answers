// Real dimensions for the design options, each with its source. Only figures read in the sources themselves are used.
// Checked 8.12.2026. PROJ is the project's own number (content/project.md: רצועת הליכה 2.4–4.8 מ׳ [ע״י 130]).
//  GDCI  – Global Street Design Guide, Sidewalks › Geometry (Global Designing Cities Initiative / NACTO)
//          "A recommended minimum clear path of 2.4 m and an absolute minimum of 1.8 m"; "Tree pits should not be less than 1.5 m wide."
//  FHWA  – US Federal Highway Administration, publication 05085, chapter 9 (Sidewalks)
//          "For any two people to walk together, 1.5 m (5.0 ft) of space is the bare minimum."
//          "near schools … the minimum width for a sidewalk is 2.4 m (8.0 ft)"; "children walking to school find that a 1.2 m (4.0 ft) width is not adequate."
//  ISR   – תקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות למקום ציבורי שאינו בניין), התשע״ד–2013, תוספת 2 פרט 5(1)(א)
//          a path may narrow to 110 cm along up to 500 cm because of installations, infrastructure or plants;
//          the local engineer may approve no less than 90 cm, along up to 150 cm.
//  U95   – Urban95 (Bernard van Leer Foundation): 95 cm, the height of a 3-year-old, the eye level the project designs for.

export type Source = { id: 'GDCI' | 'FHWA' | 'ISR' | 'U95' | 'PROJ'; name: string; url: string }
export const sources: Record<Source['id'], Source> = {
  GDCI: {
    id: 'GDCI',
    name: 'Global Street Design Guide (GDCI)',
    url: 'https://globaldesigningcities.org/publication/global-street-design-guide/designing-streets-people/designing-for-pedestrians/sidewalks/geometry/',
  },
  FHWA: {
    id: 'FHWA',
    name: 'FHWA, Sidewalks (פרק 9)',
    url: 'https://www.fhwa.dot.gov/publications/research/safety/pedbike/05085/chapt9.cfm',
  },
  ISR: {
    id: 'ISR',
    name: 'תקנות הנגישות למקום ציבורי שאינו בניין, 2013',
    url: 'https://he.wikisource.org/wiki/תקנות_שוויון_זכויות_לאנשים_עם_מוגבלות_(התאמות_נגישות_למקום_ציבורי_שאינו_בניין)',
  },
  U95: { id: 'U95', name: 'Urban95', url: 'https://vanleerfoundation.org/urban95/' },
  PROJ: { id: 'PROJ', name: 'ההצעה: רצועת הליכה 2.4-4.8 מ׳ [ע״י 130]', url: '' },
}

/** the thresholds, in metres, of the clear walking path that is left */
export const RULES = [
  { min: 2.4, short: 'מינימום ההצעה, וליד בית ספר', text: 'רצועת הליכה 2.4-4.8 מ׳ לפי ההצעה [ע״י 130]; גם המעבר המומלץ והמינימום ליד בית ספר', src: ['PROJ', 'GDCI', 'FHWA'] as const },
  { min: 1.8, short: 'שני כיסאות גלגלים עוברים', text: 'מינימום מוחלט למעבר חופשי (1.8 מ׳)', src: ['GDCI'] as const },
  { min: 1.5, short: 'ילד ומלווה זה לצד זה', text: 'מינימום לשני אנשים שהולכים יחד (1.5 מ׳)', src: ['FHWA'] as const },
  { min: 1.1, short: 'מותר רק להיצרות של עד 5 מ׳', text: 'תקנות הנגישות: היצרות עד 1.10 מ׳, לאורך 5 מ׳ לכל היותר', src: ['ISR'] as const },
]

/** the eye level the project designs for */
export const CHILD_EYE = 0.95
/** the width of a tree pit, as a minimum */
export const TREE_PIT = 1.5
