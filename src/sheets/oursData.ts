// Written by scripts/sheets/build_ours.py: our own layer for each school map (not Aya's). Counts as the sources give them.
export const OURS_PULLED = "23.12.2026"
export const OURS_RULE = {"door": 25, "lamp": 20, "cross": 12, "light": 20, "fast": 50}
export type Ours = {
  walk: { metres: number; noDoor: number[][]; noLamp: number[][]; longestNoDoor: number; longestNoLamp: number; doorShare: number; lampShare: number; crossings: { m: number; kmh: number | null; light: boolean }[]; fast: number }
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
   "noLamp": [],
   "longestNoDoor": 76,
   "longestNoLamp": 0,
   "doorShare": 40,
   "lampShare": 100,
   "crossings": [
    {
     "m": 113,
     "kmh": 50,
     "light": true
    },
    {
     "m": 127,
     "kmh": 50,
     "light": true
    }
   ],
   "fast": 0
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
   "noLamp": [],
   "longestNoDoor": 326,
   "longestNoLamp": 0,
   "doorShare": 0,
   "lampShare": 100,
   "crossings": [
    {
     "m": 164,
     "kmh": 30,
     "light": true
    },
    {
     "m": 168,
     "kmh": 30,
     "light": true
    },
    {
     "m": 170,
     "kmh": 30,
     "light": true
    }
   ],
   "fast": 0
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
   "noLamp": [],
   "longestNoDoor": 76,
   "longestNoLamp": 0,
   "doorShare": 69,
   "lampShare": 100,
   "crossings": [
    {
     "m": 100,
     "kmh": 30,
     "light": false
    },
    {
     "m": 106,
     "kmh": 50,
     "light": false
    },
    {
     "m": 108,
     "kmh": 50,
     "light": false
    }
   ],
   "fast": 2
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
   "noLamp": [],
   "longestNoDoor": 4,
   "longestNoLamp": 0,
   "doorShare": 99,
   "lampShare": 100,
   "crossings": [
    {
     "m": 0,
     "kmh": 50,
     "light": true
    },
    {
     "m": 0,
     "kmh": 50,
     "light": true
    },
    {
     "m": 2,
     "kmh": 50,
     "light": true
    }
   ],
   "fast": 0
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
   "noLamp": [
    [
     178,
     188
    ],
    [
     194,
     200
    ]
   ],
   "longestNoDoor": 152,
   "longestNoLamp": 10,
   "doorShare": 31,
   "lampShare": 96,
   "crossings": [
    {
     "m": 0,
     "kmh": 30,
     "light": false
    },
    {
     "m": 0,
     "kmh": 30,
     "light": false
    },
    {
     "m": 0,
     "kmh": 30,
     "light": false
    },
    {
     "m": 60,
     "kmh": 30,
     "light": false
    },
    {
     "m": 91,
     "kmh": 30,
     "light": false
    },
    {
     "m": 290,
     "kmh": 30,
     "light": false
    }
   ],
   "fast": 0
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
   "noLamp": [],
   "longestNoDoor": 70,
   "longestNoLamp": 0,
   "doorShare": 49,
   "lampShare": 100,
   "crossings": [
    {
     "m": 132,
     "kmh": 30,
     "light": false
    },
    {
     "m": 134,
     "kmh": 30,
     "light": false
    }
   ],
   "fast": 0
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
