// Written by scripts/sheets/build_ours.py: our own layer for each school map (not Aya's). Counts as the sources give them.
export const OURS_PULLED = "23.12.2026"
export const OURS_RULE = {"door": 25, "cross": 12, "light": 20, "fast": 50, "site": 25, "gap": 48}
export type Ask = { id: string; kind: 'crossing' | 'site' | 'shop' | 'gap'; m: number; fast?: boolean; at?: number[]; title?: string; body?: string; span?: number[] }
export type Ours = {
  walk: { metres: number; noDoor: number[][]; longestNoDoor: number; doorShare: number; fast: number; asks: Ask[] }
  businesses: { open: number; closed: number; top: [string, number][] }
  night: { atGate: string | null; onMap: string[] }
  police: { station: string; metres: number; onMap: boolean; area: string | null }
  ages: { area: number; year: number; total: number; bands: [string, number][] }
  crime: { year: number; total: number; groups: [string, number][]; name: string } | null
}
export const OURS: Record<string, Ours> = {
 "school-arnon": {
  "walk": {
   "metres": 343,
   "noDoor": [
    [
     0,
     76
    ],
    [
     115,
     136
    ],
    [
     170,
     238
    ],
    [
     280,
     325
    ]
   ],
   "longestNoDoor": 76,
   "doorShare": 40,
   "fast": 0,
   "asks": [
    {
     "id": "site35",
     "kind": "site",
     "m": 0
    },
    {
     "id": "site55",
     "kind": "site",
     "m": 6
    },
    {
     "id": "gap1",
     "kind": "gap",
     "m": 38,
     "at": [
      3333.5,
      3072.0
     ],
     "title": "76 מ׳ בלי עסק",
     "body": "אין עסק או מוסד עד 25 מ׳ מהדרך.",
     "span": [
      0,
      76
     ]
    },
    {
     "id": "shop1",
     "kind": "shop",
     "m": 101,
     "at": [
      3529.6,
      2754.4
     ],
     "title": "חנות",
     "body": "מסחר בפירות וירקות · קיוסקים, ז'בוטינסקי 108"
    },
    {
     "id": "crossing38",
     "kind": "crossing",
     "m": 113,
     "fast": false
    },
    {
     "id": "crossing35",
     "kind": "crossing",
     "m": 127,
     "fast": false
    },
    {
     "id": "gap2",
     "kind": "gap",
     "m": 204,
     "at": [
      3415.9,
      2183.6
     ],
     "title": "68 מ׳ בלי עסק",
     "body": "אין עסק או מוסד עד 25 מ׳ מהדרך.",
     "span": [
      170,
      238
     ]
    },
    {
     "id": "site41",
     "kind": "site",
     "m": 266
    },
    {
     "id": "site70",
     "kind": "site",
     "m": 335
    }
   ]
  },
  "businesses": {
   "open": 369,
   "closed": 20,
   "top": [
    [
     "משרדים",
     37
    ],
    [
     "תעשייה ומלאכה",
     30
    ],
    [
     "מסחר קמעוני כללי",
     26
    ],
    [
     "מסחר בביגוד וטקסטיל",
     20
    ],
    [
     "בתי קפה ומסעדות",
     19
    ]
   ]
  },
  "night": {
   "atGate": null,
   "onMap": [
    "עד 2:00 בלילה"
   ]
  },
  "police": {
   "station": "תחנת לב ת\"א",
   "metres": 1370,
   "onMap": false,
   "area": "תחנת לב תל אביב"
  },
  "ages": {
   "area": 1411,
   "year": 2022,
   "total": 2635,
   "bands": [
    [
     "0–9",
     494
    ],
    [
     "10–19",
     216
    ],
    [
     "20–29",
     417
    ],
    [
     "30–39",
     610
    ],
    [
     "40–49",
     356
    ],
    [
     "50–59",
     161
    ],
    [
     "60–69",
     129
    ],
    [
     "70–79",
     108
    ],
    [
     "80+",
     143
    ]
   ]
  },
  "crime": null
 },
 "school-kochav-hatzafon": {
  "walk": {
   "metres": 326,
   "noDoor": [
    [
     0,
     326
    ]
   ],
   "longestNoDoor": 326,
   "doorShare": 0,
   "fast": 0,
   "asks": [
    {
     "id": "gap1",
     "kind": "gap",
     "m": 82,
     "at": [
      2255.2,
      1322.8
     ],
     "title": "326 מ׳ בלי עסק",
     "body": "אין עסק או מוסד עד 25 מ׳ מהדרך.",
     "span": [
      0,
      326
     ]
    },
    {
     "id": "crossing53",
     "kind": "crossing",
     "m": 164,
     "fast": false
    }
   ]
  },
  "businesses": {
   "open": 58,
   "closed": 0,
   "top": [
    [
     "שרותים כללי",
     8
    ],
    [
     "בתי קפה ומסעדות",
     8
    ],
    [
     "תעשייה ומלאכה",
     4
    ],
    [
     "\"משרד לתכנון, הנדסה ונדל\"ן\"",
     3
    ],
    [
     "משרדים",
     3
    ]
   ]
  },
  "night": {
   "atGate": null,
   "onMap": [
    "עד 1:00 בלילה"
   ]
  },
  "police": {
   "station": "תחנת לב ת\"א",
   "metres": 2400,
   "onMap": false,
   "area": "תחנת תל אביב צפון"
  },
  "ages": {
   "area": 1133,
   "year": 2022,
   "total": 5520,
   "bands": [
    [
     "0–9",
     994
    ],
    [
     "10–19",
     662
    ],
    [
     "20–29",
     386
    ],
    [
     "30–39",
     541
    ],
    [
     "40–49",
     800
    ],
    [
     "50–59",
     491
    ],
    [
     "60–69",
     690
    ],
    [
     "70–79",
     707
    ],
    [
     "80+",
     248
    ]
   ]
  },
  "crime": null
 },
 "school-shapira": {
  "walk": {
   "metres": 338,
   "noDoor": [
    [
     188,
     214
    ],
    [
     262,
     338
    ]
   ],
   "longestNoDoor": 76,
   "doorShare": 69,
   "fast": 2,
   "asks": [
    {
     "id": "shop1",
     "kind": "shop",
     "m": 29,
     "at": [
      899.8,
      1054.6
     ],
     "title": "חנות",
     "body": "חנות מכולת, שלמה 145"
    },
    {
     "id": "shop2",
     "kind": "shop",
     "m": 47,
     "at": [
      952.9,
      1250.9
     ],
     "title": "חנות",
     "body": "קיוסקים, מסילת ישרים 94"
    },
    {
     "id": "shop3",
     "kind": "shop",
     "m": 47,
     "at": [
      1030.1,
      1078.5
     ],
     "title": "חנות",
     "body": "מסחר בפירות וירקות, שלמה 147"
    },
    {
     "id": "shop4",
     "kind": "shop",
     "m": 81,
     "at": [
      1263.7,
      1134.1
     ],
     "title": "חנות",
     "body": "קיוסקים, שלמה 151"
    },
    {
     "id": "shop5",
     "kind": "shop",
     "m": 87,
     "at": [
      1257.1,
      1296.4
     ],
     "title": "חנות",
     "body": "מסחר במזון, מקור חיים 57"
    },
    {
     "id": "crossing8",
     "kind": "crossing",
     "m": 106,
     "fast": true
    },
    {
     "id": "gap1",
     "kind": "gap",
     "m": 300,
     "at": [
      1861.0,
      2026.4
     ],
     "title": "76 מ׳ בלי עסק",
     "body": "אין עסק או מוסד עד 25 מ׳ מהדרך.",
     "span": [
      262,
      338
     ]
    }
   ]
  },
  "businesses": {
   "open": 333,
   "closed": 5,
   "top": [
    [
     "מסחר קמעוני כללי",
     29
    ],
    [
     "חנות מכולת",
     19
    ],
    [
     "שרותים כללי",
     18
    ],
    [
     "בתי כנסת",
     16
    ],
    [
     "משרדים",
     16
    ]
   ]
  },
  "night": {
   "atGate": null,
   "onMap": [
    "עד 1:00 בלילה",
    "עד 24:00"
   ]
  },
  "police": {
   "station": "תחנה מרכזית החדשה",
   "metres": 380,
   "onMap": false,
   "area": "תחנת שר\"ת"
  },
  "ages": {
   "area": 822,
   "year": 2022,
   "total": 2513,
   "bands": [
    [
     "0–9",
     414
    ],
    [
     "10–19",
     191
    ],
    [
     "20–29",
     289
    ],
    [
     "30–39",
     788
    ],
    [
     "40–49",
     387
    ],
    [
     "50–59",
     191
    ],
    [
     "60–69",
     141
    ],
    [
     "70–79",
     73
    ],
    [
     "80+",
     40
    ]
   ]
  },
  "crime": {
   "year": 2025,
   "total": 303,
   "groups": [
    [
     "עבירות כלפי הרכוש",
     187
    ],
    [
     "עבירות סדר ציבורי",
     95
    ],
    [
     "עבירות נגד גוף",
     64
    ],
    [
     "עבירות מרמה",
     12
    ],
    [
     "עבירות כלפי המוסר",
     6
    ],
    [
     "עבירות מין",
     2
    ],
    [
     "עבירות בטחון",
     2
    ],
    [
     "עבירות תנועה",
     1
    ],
    [
     "שגיאת הזנה",
     1
    ]
   ],
   "name": "שפירא (צפון)"
  }
 },
 "school-bialik": {
  "walk": {
   "metres": 363,
   "noDoor": [
    [
     192,
     196
    ]
   ],
   "longestNoDoor": 4,
   "doorShare": 99,
   "fast": 0,
   "asks": [
    {
     "id": "crossing6",
     "kind": "crossing",
     "m": 0,
     "fast": false
    },
    {
     "id": "shop1",
     "kind": "shop",
     "m": 26,
     "at": [
      3427.5,
      2597.7
     ],
     "title": "חנות",
     "body": "חנות מכולת, חזנוביץ 24"
    },
    {
     "id": "shop2",
     "kind": "shop",
     "m": 30,
     "at": [
      3190.5,
      2530.9
     ],
     "title": "חנות",
     "body": "סופר מרקט, צ'לנוב 46"
    },
    {
     "id": "shop3",
     "kind": "shop",
     "m": 110,
     "at": [
      3406.5,
      2080.2
     ],
     "title": "חנות",
     "body": "מסחר בפירות וירקות, צ'לנוב 36"
    },
    {
     "id": "shop4",
     "kind": "shop",
     "m": 172,
     "at": [
      2985.6,
      1954.1
     ],
     "title": "חנות",
     "body": "מסחר במזון, מסילת העולים 5"
    },
    {
     "id": "shop5",
     "kind": "shop",
     "m": 245,
     "at": [
      2400.4,
      1873.6
     ],
     "title": "חנות",
     "body": "חנות מכולת, העליה 58"
    },
    {
     "id": "shop6",
     "kind": "shop",
     "m": 258,
     "at": [
      2379.4,
      1944.4
     ],
     "title": "חנות",
     "body": "סופר מרקט, העליה 60"
    }
   ]
  },
  "businesses": {
   "open": 1489,
   "closed": 54,
   "top": [
    [
     "מסחר קמעוני כללי",
     182
    ],
    [
     "מסחר בביגוד וטקסטיל",
     100
    ],
    [
     "תעשייה ומלאכה",
     75
    ],
    [
     "חדר עבודה של אמן",
     69
    ],
    [
     "שרותים כללי",
     69
    ]
   ]
  },
  "night": {
   "atGate": "עד 1:00 בלילה",
   "onMap": [
    "עד 1:00 בלילה",
    "עד 24:00",
    "עד 2:00 בלילה",
    "עד שעה 05:00"
   ]
  },
  "police": {
   "station": "תחנה מרכזית החדשה",
   "metres": 690,
   "onMap": false,
   "area": "תחנת יפו"
  },
  "ages": {
   "area": 813,
   "year": 2022,
   "total": 1840,
   "bands": [
    [
     "0–9",
     101
    ],
    [
     "10–19",
     46
    ],
    [
     "20–29",
     464
    ],
    [
     "30–39",
     664
    ],
    [
     "40–49",
     289
    ],
    [
     "50–59",
     132
    ],
    [
     "60–69",
     88
    ],
    [
     "70–79",
     40
    ],
    [
     "80+",
     15
    ]
   ]
  },
  "crime": {
   "year": 2025,
   "total": 148,
   "groups": [
    [
     "עבירות כלפי הרכוש",
     85
    ],
    [
     "עבירות סדר ציבורי",
     57
    ],
    [
     "עבירות נגד גוף",
     11
    ],
    [
     "עבירות מרמה",
     4
    ],
    [
     "עבירות מין",
     4
    ],
    [
     "עבירות כלפי המוסר",
     2
    ],
    [
     "עבירות רשוי",
     1
    ],
    [
     "עבירות תנועה",
     1
    ],
    [
     "עבירות בטחון",
     1
    ]
   ],
   "name": "פלורנטין (דרום - מזרח)"
  }
 },
 "school-nofim": {
  "walk": {
   "metres": 452,
   "noDoor": [
    [
     0,
     62
    ],
    [
     81,
     134
    ],
    [
     172,
     216
    ],
    [
     300,
     452
    ]
   ],
   "longestNoDoor": 152,
   "doorShare": 31,
   "fast": 0,
   "asks": [
    {
     "id": "crossing4",
     "kind": "crossing",
     "m": 0,
     "fast": false
    },
    {
     "id": "gap1",
     "kind": "gap",
     "m": 30,
     "at": [
      1802.3,
      3395.1
     ],
     "title": "62 מ׳ בלי עסק",
     "body": "אין עסק או מוסד עד 25 מ׳ מהדרך.",
     "span": [
      0,
      62
     ]
    },
    {
     "id": "crossing22",
     "kind": "crossing",
     "m": 60,
     "fast": false
    },
    {
     "id": "crossing14",
     "kind": "crossing",
     "m": 91,
     "fast": false
    },
    {
     "id": "gap2",
     "kind": "gap",
     "m": 107,
     "at": [
      1328.8,
      3185.4
     ],
     "title": "53 מ׳ בלי עסק",
     "body": "אין עסק או מוסד עד 25 מ׳ מהדרך.",
     "span": [
      81,
      134
     ]
    },
    {
     "id": "shop1",
     "kind": "shop",
     "m": 152,
     "at": [
      1181.6,
      2965.9
     ],
     "title": "חנות",
     "body": "סופר מרקט · קיוסקים, הקשת 6"
    },
    {
     "id": "crossing35",
     "kind": "crossing",
     "m": 290,
     "fast": false
    },
    {
     "id": "gap3",
     "kind": "gap",
     "m": 377,
     "at": [
      1858.4,
      2274.3
     ],
     "title": "152 מ׳ בלי עסק",
     "body": "אין עסק או מוסד עד 25 מ׳ מהדרך.",
     "span": [
      300,
      452
     ]
    }
   ]
  },
  "businesses": {
   "open": 73,
   "closed": 0,
   "top": [
    [
     "מחלקות העירייה",
     8
    ],
    [
     "בתי כנסת",
     7
    ],
    [
     "גני ילדים עירוניים",
     6
    ],
    [
     "שרותים כללי",
     6
    ],
    [
     "מוסך",
     5
    ]
   ]
  },
  "night": {
   "atGate": null,
   "onMap": [
    "עד 1:00 בלילה"
   ]
  },
  "police": {
   "station": "תחנה מרכזית החדשה",
   "metres": 1490,
   "onMap": false,
   "area": "תחנת שר\"ת"
  },
  "ages": {
   "area": 832,
   "year": 2022,
   "total": 4406,
   "bands": [
    [
     "0–9",
     675
    ],
    [
     "10–19",
     551
    ],
    [
     "20–29",
     520
    ],
    [
     "30–39",
     653
    ],
    [
     "40–49",
     635
    ],
    [
     "50–59",
     481
    ],
    [
     "60–69",
     432
    ],
    [
     "70–79",
     243
    ],
    [
     "80+",
     216
    ]
   ]
  },
  "crime": {
   "year": 2025,
   "total": 134,
   "groups": [
    [
     "עבירות כלפי הרכוש",
     85
    ],
    [
     "עבירות סדר ציבורי",
     45
    ],
    [
     "עבירות נגד גוף",
     32
    ],
    [
     "עבירות מרמה",
     6
    ],
    [
     "עבירות כלפי המוסר",
     3
    ],
    [
     "עבירות תנועה",
     1
    ],
    [
     "עבירות מין",
     1
    ],
    [
     "עבירות נגד אדם",
     1
    ]
   ],
   "name": "קרית שלום (מערב)"
  }
 },
 "school-dizengoff": {
  "walk": {
   "metres": 319,
   "noDoor": [
    [
     0,
     70
    ],
    [
     115,
     139
    ],
    [
     183,
     187
    ],
    [
     231,
     297
    ]
   ],
   "longestNoDoor": 70,
   "doorShare": 49,
   "fast": 0,
   "asks": [
    {
     "id": "gap1",
     "kind": "gap",
     "m": 34,
     "at": [
      4754.0,
      2820.3
     ],
     "title": "70 מ׳ בלי עסק",
     "body": "אין עסק או מוסד עד 25 מ׳ מהדרך.",
     "span": [
      0,
      70
     ]
    },
    {
     "id": "crossing24",
     "kind": "crossing",
     "m": 132,
     "fast": false
    },
    {
     "id": "shop1",
     "kind": "shop",
     "m": 161,
     "at": [
      3974.8,
      2444.5
     ],
     "title": "חנות",
     "body": "מסחר בפירות וירקות, קפלנסקי 13"
    },
    {
     "id": "site16",
     "kind": "site",
     "m": 219
    },
    {
     "id": "gap2",
     "kind": "gap",
     "m": 263,
     "at": [
      3278.7,
      2199.2
     ],
     "title": "66 מ׳ בלי עסק",
     "body": "אין עסק או מוסד עד 25 מ׳ מהדרך.",
     "span": [
      231,
      297
     ]
    }
   ]
  },
  "businesses": {
   "open": 92,
   "closed": 0,
   "top": [
    [
     "שרותים כללי",
     10
    ],
    [
     "בתי כנסת",
     8
    ],
    [
     "מחלקות העירייה",
     8
    ],
    [
     "גני ילדים עירוניים",
     7
    ],
    [
     "משרדים",
     4
    ]
   ]
  },
  "night": {
   "atGate": null,
   "onMap": [
    "עד 1:00 בלילה"
   ]
  },
  "police": {
   "station": "תחנה מרכזית החדשה",
   "metres": 1370,
   "onMap": false,
   "area": "תחנת שר\"ת"
  },
  "ages": {
   "area": 833,
   "year": 2022,
   "total": 4980,
   "bands": [
    [
     "0–9",
     787
    ],
    [
     "10–19",
     677
    ],
    [
     "20–29",
     578
    ],
    [
     "30–39",
     687
    ],
    [
     "40–49",
     657
    ],
    [
     "50–59",
     568
    ],
    [
     "60–69",
     483
    ],
    [
     "70–79",
     314
    ],
    [
     "80+",
     229
    ]
   ]
  },
  "crime": {
   "year": 2025,
   "total": 185,
   "groups": [
    [
     "עבירות כלפי הרכוש",
     78
    ],
    [
     "עבירות סדר ציבורי",
     75
    ],
    [
     "עבירות נגד גוף",
     55
    ],
    [
     "עבירות מרמה",
     14
    ],
    [
     "עבירות כלפי המוסר",
     8
    ],
    [
     "עבירות תנועה",
     4
    ],
    [
     "עבירות נגד אדם",
     2
    ],
    [
     "סעיפי הגדרה",
     2
    ],
    [
     "עבירות בטחון",
     2
    ],
    [
     "עבירות מין",
     2
    ]
   ],
   "name": "ברית שלום (מזרח)"
  }
 }
}
