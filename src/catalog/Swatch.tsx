import { MaterialArt } from './MaterialArt'
import type { Photo } from './itemMaterials'

/** a material close-up: its real scan, or its drawing when there is no scan */
export function Swatch({ p }: { p: Photo }) {
  if (p.src) return <img src={`${import.meta.env.BASE_URL}${p.src}`} alt="" />
  if (p.art) return <MaterialArt kind={p.art} />
  return null
}
