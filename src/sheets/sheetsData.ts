// Aya's neighbourhood analyses, from the Figma file "פרויקט גמר" (Page 1), read 11.12.2026.
// Every text and number below is the frame's own, copied as written. Nothing is added or reworded.
// The picture and the markings over it are in public/sheets/<slug>/ (built by scripts/sheets/build.py).

/** the frames' colours */
export const sheetInk = { first: '#C96A35', second: '#4E7FA0', ink: '#2F3A4A', muted: '#6B7686', young: '#D9DFE7', old: '#AAB6C6' }

export type SchoolCard = {
  name: string
  kind: string
  address: string
  /** median walking distance, as written */
  median: string
  medianNote: string
  far: string
}
export type HoodSheet = {
  slug: string
  /** Figma node of the frame */
  node: string
  /** the frame's size and the map's place in it, in the frame's units */
  w: number
  h: number
  map: { x: number; y: number; w: number; h: number }
  title: string
  subtitle: string
  /** the tag at the frame's corner */
  tag: { title: string; line: string; note: string }
  hood: { head: string; text: string }
  children: {
    head: string
    n: string
    label: string
    of: string
    /** the bar, right to left as on the sheet */
    bar: { label: string; n: number }[]
    note: string
  }
  schools: { head: string; cards: [SchoolCard, SchoolCard]; note: string }
  photos: { head: string; items: { letter: string; caption: string }[] }
  risks: { head: string; items: { n: string; name: string; line: string }[]; note: string }
  counts: { head: string; items: { n: string; label: string }[] }
  footnote: string
}

export const kochavHatzafon: HoodSheet = {
  slug: 'kochav-hatzafon',
  node: '164:17007',
  w: 4768,
  h: 3370,
  map: { x: 0, y: 410, w: 4768, h: 2960 },
  title: 'כוכב הצפון',
  subtitle: 'מפת השכונה סביב בית הספר כוכב הצפון, והדרך לבית הספר אלומות: מסלולי ההליכה לפי אזורי הרישום, מעברי החצייה, נקודות הסיכון ואתרי הבנייה',
  tag: {
    title: 'שכונת השוואה',
    line: 'מקרה הבוחן של הפרויקט: ארנון, דוד ילין 11',
    note: 'הפלקט הזה מראה שהכלים של ״העיר עונה לילד״ עובדים גם בשכונה נוספת, לא רק במקרה הבוחן.',
  },
  hood: {
    head: 'השכונה',
    text: 'שכונת מגדלים ובתים משותפים בצפון העיר, בין אבן גבירול, שדרות רוקח, דרך נמיר ורחוב ש״י עגנון: 152 מבנים על כ־421 דונם. בשכונה בית ספר יסודי אחד. ילדי השכונה בזרם הממלכתי־הדתי משויכים לבית הספר אלומות ברמת אביב, ובדרכם חוצים את עגנון ואת דרך נמיר. מצפון לעגנון נפתח שטח בנייה רחב (תכנית ל׳).',
  },
  children: {
    head: 'כמה ילדים',
    n: '535',
    label: 'תלמידים בבתי ספר יסודיים מתגוררים בשכונה',
    of: 'מתוך 1,269 ילדים בגני ילדים ובבתי ספר עירוניים, לפי שכונת המגורים (נובמבר 2024)',
    bar: [
      { label: 'גני ילדים', n: 281 },
      { label: 'יסודי', n: 535 },
      { label: 'על־יסודי', n: 453 },
    ],
    note: 'מספר התלמידים בכל בית ספר אינו מפורסם בשכבות העירייה. הנתון הוא לפי מקום המגורים של הילדים.',
  },
  schools: {
    head: 'בתי הספר והדרך אליהם',
    cards: [
      {
        name: 'בית הספר כוכב הצפון',
        kind: 'ממלכתי · כיתות א׳–ו׳',
        address: 'אבא קובנר 19',
        median: '339 מ׳',
        medianNote: 'חציון מרחק ההליכה ברחובות, מכתובת בשכונה עד השער',
        far: '10% מהכתובות רחוקות מ־734 מ׳ ויותר · 208 כתובות בשכונה משויכות לבית הספר',
      },
      {
        name: 'בית הספר אלומות',
        kind: 'ממלכתי־דתי · כיתות א׳–ו׳',
        address: 'רדינג 35, רמת אביב (מחוץ לשכונה)',
        median: '1,714 מ׳',
        medianNote: 'חציון מרחק ההליכה ברחובות, מכתובת בשכונה עד השער',
        far: '10% מהכתובות רחוקות מ־1,858 מ׳ ויותר · 208 כתובות בשכונה משויכות לבית הספר',
      },
    ],
    note: 'בשכבת השיוך לבתי ספר יסודיים כל כתובת משויכת לבית ספר ממלכתי ולבית ספר ממלכתי־דתי. המסלול הוא הדרך הקצרה ברחובות. עובי הקו לפי מספר הכתובות שהמסלול שלהן עובר ברחוב.',
  },
  photos: {
    head: 'מבט מקרוב · תצלומי אוויר',
    items: [
      { letter: 'א', caption: 'השער באבא קובנר' },
      { letter: 'ב', caption: 'נקודת סיכון 1 · נמיר ועגנון' },
      { letter: 'ג', caption: 'נקודת סיכון 2 · עגנון ולוי אשכול' },
    ],
  },
  risks: {
    head: 'נקודות הסיכון במסלולים',
    items: [
      { n: '1', name: 'לבנון חיים / נמיר מרדכי / עגנון ש"י', line: '209 כתובות עוברות כאן · מעבר עם רמזור · אוטובוס בבוקר ~16 קמ״ש' },
      { n: '2', name: 'אשכול לוי / עגנון ש"י', line: '205 כתובות עוברות כאן · מעבר עם רמזור · אוטובוס בבוקר ~14 קמ״ש' },
      { n: '3', name: 'עגנון ש"י / תמיר יוסף', line: '142 כתובות עוברות כאן · מעבר עם רמזור · אוטובוס בבוקר ~17 קמ״ש' },
      { n: '4', name: 'אשכול לוי / מאוריציו ויטלה', line: '71 כתובות עוברות כאן · אין מעבר חצייה רשום ב־OSM בצומת · אוטובוס בבוקר ~12 קמ״ש' },
      { n: '5', name: 'אשכול לוי / ברגנר יוסל / יערי מאיר', line: '54 כתובות עוברות כאן · מעבר רשום, ללא פירוט סימון · אוטובוס בבוקר ~10 קמ״ש' },
    ],
    note: 'נקודת סיכון: צומת שבו מסלולי הילדים חוצים רחוב עם קווי אוטובוס או דרך עורקית. מהירות: ממוצע מהירות האוטובוסים בקטע, ימי חול 08:00–09:00, אוקטובר 2026.',
  },
  counts: {
    head: 'בשכבות המפה, בתוך השכונה',
    items: [
      { n: '4', label: 'אתרי בנייה רשומים' },
      { n: '2', label: 'מהם בעבודה' },
      { n: '20', label: 'בקשות והיתרי בנייה מ־2024' },
      { n: '1', label: 'מבנים עם צו מבנה מסוכן' },
      { n: '54', label: 'מעברי חצייה (OSM)' },
      { n: '6', label: 'צמתים מרומזרים' },
      { n: '9', label: 'תחנות אוטובוס' },
      { n: '8', label: 'גני ילדים' },
      { n: '1', label: 'גינות משחקים' },
    ],
  },
  footnote:
    'מבנים וגבהים, ייעודי קרקע, חופות עצים, אתרי בנייה, בקשות להיתר, מבנים מסוכנים, תחנות, גני ילדים, גינות משחקים, צמתים מרומזרים, עבודות כביש ושיוך כתובות לבתי ספר: מערכת המידע הגיאוגרפי של עיריית תל אביב־יפו (נמשך ב־9.12.2026). מהירויות: שכבת המהירויות הפתוחה של העירייה, אוקטובר 2026. מעברי חצייה ורמזורים: OpenStreetMap ©. מספרי התלמידים: עיריית תל אביב־יפו, תלמידים לפי שכונת מגורים ודרג חינוך, נובמבר 2024. המסלולים מחושבים כדרך הקצרה ברחובות ואינם ספירה של ילדים. גובה המבנים מכווץ ל־42%.',
}

export const hoodSheets: HoodSheet[] = [kochavHatzafon]
