// The catalog as the matching rule reads it: every item and the kind of place it needs. catalog.json is written from
// the server's own list (server/app/catalog.py); change it there and run scripts/cities/catalog.py.
import rows from './catalog.json'

export type Item = { item: number; name: string; img: string; layers: string[]; need: string[]; code: string | null; today: string | null; sentence: string | null }
export const CATALOG = rows as Item[]
