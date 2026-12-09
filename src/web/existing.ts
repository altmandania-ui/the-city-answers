// What the street already has, as one tree of explanations: the idea every asset inherits,
// then each asset (what it gives the walk, by layer), then its design chances (each under one layer).
// A chance with a board square shows Aya's text from that square; a chance with a catalog item links to it;
// a chance with neither is a new idea and says so.

export type AssetId = 'trees' | 'gardens'
/** a chance is always a real station: a catalog item or an answer on the board, never an idea made up here */
export type Chance = { item: number; square?: string }

export const EXISTING = {
  name: 'מה כבר יש ברחוב',
}

/** what an asset gives the walk, by layer; and the real items that gain from it:
 *  trees and shade: the items where a child stops and waits (catalog 1, 6, 8, 10, 11);
 *  gardens: the board's garden answers (squares 8, 9) and the stay point, which needs a gathering place */
export const ASSET_INFO: Record<AssetId, { name: string; short: string; gives: { layer: string; what: string }[]; chances: Chance[] }> = {
  trees: {
    name: 'עצים וצל',
    short: 'העצים',
    gives: [
      { layer: 'community', what: 'צל: אפשר לעצור, לחכות ולהיפגש' },
      { layer: 'orientation', what: 'עץ גדול הוא ציון דרך' },
      { layer: 'time', what: 'פריחה, נשירה, פירות' },
      { layer: 'sound', what: 'רוח בעלים, ציפורים' },
    ],
    chances: [{ item: 11 }, { item: 10 }, { item: 1 }, { item: 6 }, { item: 8 }],
  },
  gardens: {
    name: 'גינות וגנים',
    short: 'הגינות',
    gives: [
      { layer: 'play', what: 'מתקנים ומרחב פתוח, כבר שם' },
      { layer: 'community', what: 'מקום שבו ילדים והורים נפגשים' },
      { layer: 'sound', what: 'גדר גינה שאפשר לנגן עליה' },
      { layer: 'voice', what: 'מקום להשאיר משהו לילד הבא' },
    ],
    chances: [{ item: 108, square: 'sq8' }, { item: 109, square: 'sq9' }, { item: 11 }],
  },
}
