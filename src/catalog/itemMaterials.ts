// The items' own materials, shown as a close-up: a scan of the real material (Poly Haven, CC0, see
// public/materials/CREDITS.md) where there is one, otherwise drawn by hand (MaterialArt.tsx).
// Each line of an item's "חומרים" list (designSpecs.ts, copied from Figma) is matched by the material it names.
// A line with no material (the 60 cm spacing, the adult window, the radar sensor) shows nothing.
import { SPECS } from './designSpecs'

import type { Art } from './MaterialArt'

/** a close-up: a real scan (src) or a drawing (art) */
export type Photo = { src?: string; art?: Art }
export const PHOTOS: Record<string, Photo> = {
  concrete: { src: 'materials/curb.jpg' },
  corrugated: { src: 'materials/corrugated.jpg' },
  grating: { src: 'materials/grating.jpg' },
  plaster: { src: 'materials/plaster.jpg' },
  'thermo-red': { art: 'thermo-red' },
  'thermo-yellow': { art: 'thermo-yellow' },
  aluminium: { art: 'aluminium' },
  led: { art: 'led' },
  bronze: { art: 'bronze' },
  stainless: { art: 'stainless' },
  polycarbonate: { art: 'polycarbonate' },
  enamel: { art: 'enamel' },
  silicone: { art: 'silicone' },
  steelfence: { art: 'steelfence' },
}

/** the word in the line that names the material, and its photo; the first match wins */
const MATCH: [RegExp, string][] = [
  [/תרמופלסטי אדום/, 'thermo-red'],
  [/תרמופלסטי צהוב/, 'thermo-yellow'],
  [/אלומיניום/, 'aluminium'],
  [/^פס אור|^חלון הדייר/, 'led'],
  [/ברונזה/, 'bronze'],
  [/נירוסטה/, 'stainless'],
  [/פוליקרבונט/, 'polycarbonate'],
  [/אמייל/, 'enamel'],
  [/מחורצת/, 'grating'],
  [/גלי/, 'corrugated'],
  [/טיח/, 'plaster'],
  [/סיליקון/, 'silicone'],
  [/עמודי פלדה/, 'steelfence'],
  [/בטון/, 'concrete'],
]

export type ItemMaterial = { name: string; material: string; photo: Photo }
/** an item's materials that have a photo: the part's name (before " · ") and the material (after it) */
export function itemMaterials(n: number): ItemMaterial[] {
  const spec = SPECS[n]
  if (!spec) return []
  return spec.lines.flatMap((line) => {
    const hit = MATCH.find(([re]) => re.test(line))
    if (!hit) return []
    const [name, material = ''] = line.split(' · ')
    return [{ name: name.split(',')[0], material, photo: PHOTOS[hit[1]] }]
  })
}
