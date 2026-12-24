// One-off: prints the site's own catalog (name, drawing, layers, needs) as JSON, so the server has one source.
//   npx tsx server/tools/dump_catalog.ts > server/app/catalog.json      (run from the project's root)
import { NEED, BOARD_ITEMS, itemName, itemImg, itemLayerMap, setPlaces } from '../../src/web/places'

// a school's map, not ארנון's own: there the resident's window and niche (5, 9) need a stretch with no business
setPlaces({ stations: {}, places: [] })

const items = Object.keys(NEED)
  .map(Number)
  .sort((a, b) => a - b)
  .map((n) => {
    const board = BOARD_ITEMS[n]
    const layers = board ? { board: board.layers, byDefinition: [] } : itemLayerMap(n)
    return { item: n, name: itemName(n), img: itemImg(n), layers: layers.board, proposedLayers: layers.byDefinition, need: NEED[n] }
  })
console.log(JSON.stringify(items, null, 1))
