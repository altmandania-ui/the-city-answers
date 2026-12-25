// Where things stand on the new installations' drawings, in percent of each drawing. Written with the drawings themselves.
export type Spot = [number, number]
export type Drawn = { main: { size: Spot }; scenes: { size: Spot; head?: Spot }[]; how: { size: Spot } & Record<'1' | '2' | '3' | '4', Spot> }
export const drawn: Record<string, Drawn> = {
  'a7': {
    'main': {
      'size': [
        566,
        513
      ]
    },
    'scenes': [
      {
        'size': [
          397,
          392
        ]
      },
      {
        'size': [
          397,
          392
        ],
        'head': [
          37.3,
          30.4
        ]
      },
      {
        'size': [
          397,
          392
        ]
      },
      {
        'size': [
          397,
          392
        ]
      }
    ],
    'how': {
      'size': [
        500,
        561
      ],
      '1': [
        74.1,
        68.0
      ],
      '2': [
        76.1,
        27.0
      ],
      '3': [
        17.1,
        43.9
      ],
      '4': [
        50.0,
        18.9
      ]
    }
  },
  'a8': {
    'main': {
      'size': [
        566,
        393
      ]
    },
    'scenes': [
      {
        'size': [
          397,
          346
        ]
      },
      {
        'size': [
          397,
          346
        ],
        'head': [
          40.1,
          16.2
        ]
      },
      {
        'size': [
          397,
          346
        ]
      },
      {
        'size': [
          397,
          346
        ]
      }
    ],
    'how': {
      'size': [
        500,
        502
      ],
      '1': [
        32.7,
        5.4
      ],
      '3': [
        84.1,
        36.0
      ],
      '4': [
        48.9,
        19.7
      ],
      '2': [
        38.2,
        71.0
      ]
    }
  },
  'a9g': {
    'main': {
      'size': [
        566,
        420
      ]
    },
    'scenes': [
      {
        'size': [
          397,
          326
        ]
      },
      {
        'size': [
          397,
          326
        ],
        'head': [
          30.3,
          18.3
        ]
      },
      {
        'size': [
          397,
          326
        ]
      },
      {
        'size': [
          397,
          326
        ]
      }
    ],
    'how': {
      'size': [
        648,
        483
      ],
      '1': [
        31.4,
        8.3
      ],
      '2': [
        3.6,
        16.0
      ],
      '3': [
        20.6,
        53.6
      ],
      '4': [
        86.6,
        49.7
      ]
    }
  },
  'a14b': {
    'main': {
      'size': [
        566,
        450
      ]
    },
    'scenes': [
      {
        'size': [
          397,
          364
        ]
      },
      {
        'size': [
          397,
          364
        ],
        'head': [
          37.3,
          25.0
        ]
      },
      {
        'size': [
          397,
          364
        ]
      },
      {
        'size': [
          397,
          364
        ]
      }
    ],
    'how': {
      'size': [
        570,
        479
      ],
      '2': [
        46.1,
        12.9
      ],
      '3': [
        83.7,
        20.6
      ],
      '1': [
        11.1,
        20.0
      ],
      '4': [
        48.5,
        76.3
      ]
    }
  }
}
