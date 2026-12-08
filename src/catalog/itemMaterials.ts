// Real photos of the items' own materials (Wikimedia Commons, free licences; credits in public/materials/CREDITS.md).
// Each line of an item's "חומרים" list (designSpecs.ts, copied from Figma) is matched to a photo by the material it names.
// A line with no matching photo (the radar sensor, the 60 cm spacing) shows no photo.
import { SPECS } from './designSpecs'

export type Photo = { src: string; credit: string; url: string; pos?: string }
export const PHOTOS: Record<string, Photo> = {
  concrete: { src: 'materials/concrete.webp', credit: 'Charlotte Baglioni / Poly Haven · CC0', url: 'https://commons.wikimedia.org/wiki/File:Concrete_pavement_-_Preview_(Charlotte_Baglioni_via_Poly_Haven).webp' },
  'thermo-red': { pos: 'center 85%', src: 'materials/thermo-red.jpg', credit: "Pi.1415926535 · CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Muni_route_6_bus_at_Market_and_Van_Ness_stop,_July_2017.JPG" },
  'bronze': { src: 'materials/bronze.jpg', credit: "Titus Tscharntke · Public domain", url: "https://commons.wikimedia.org/wiki/File:Sculpture_bronze_texture.jpg" },
  'stainless': { src: 'materials/stainless.jpg', credit: "Havensmetal · CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Custom_Stainless_Steel_Sink_by_Havens.jpg" },
  'grating': { src: 'materials/grating.jpg', credit: "Titus Tscharntke · Public domain", url: "https://commons.wikimedia.org/wiki/File:Metal_steel_surface.jpg" },
  'corrugated': { src: 'materials/corrugated.jpg', credit: "Jandre van Heerden · CC0", url: "https://commons.wikimedia.org/wiki/File:Corrugated_iron_02_diff_16k_(Jandre_van_Heerden_via_Poly_Haven).png" },
  'aluminium': { src: 'materials/aluminium.jpg', credit: "Euro Quality Coatings · CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Powder_Coating_Aluminium_Extrusions.jpg" },
  'led': { src: 'materials/led.jpg', credit: "Dmitry G · CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:How_to_wire_LED-strip.JPG" },
  'thermo-yellow': { src: 'materials/thermo-yellow.jpg', credit: "Sherman Tan from Singapore · CC BY 2.0", url: "https://commons.wikimedia.org/wiki/File:Yellow_road_marking.jpg" },
  'polycarbonate': { src: 'materials/polycarbonate.jpg', credit: "MaterialScience100 · CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Twinwall_Polycarbonate_Sheet.jpg" },
  'enamel': { src: 'materials/enamel.jpg', credit: "Kritzolina · CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Enamel_sign_in_the_Museum_for_Sepulkralkultur,_Kassel_02.jpg" },
  'plaster': { src: 'materials/plaster.jpg', credit: "Sisters.seamless · CC0", url: "https://commons.wikimedia.org/wiki/File:Mustard_rough_cast_finish_clean_seamless_building_plaster_wall_texture.jpg" },
  'silicone': { src: 'materials/silicone.jpg', credit: "John Peter Hall at English Wikipedia · Public domain", url: "https://commons.wikimedia.org/wiki/File:Silicone_rubber_keypad_example_1.jpg" },
  'steelfence': { src: 'materials/steelfence.jpg', credit: "GR8DAN · CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Plain_Metal_Palisade_Fence_Close_Up.jpg" },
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
