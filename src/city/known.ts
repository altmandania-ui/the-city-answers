// The cities' own map systems, as far as they were found and tried (26.12.2026).
//   open:   an ArcGIS server that a page can read
//   viewer: a map to look at only, with no way to read its layers from here
export type Door = { open?: string; viewer?: string }
export const DOORS: Record<string, Door> = {
  haifa: { open: 'https://gisserver.haifa.muni.il/arcgiswebadaptor/rest/services' },
  ashdod: { open: 'https://gis.ashdod.muni.il/arcgis/rest/services' },
  jerusalem: { open: 'https://services3.arcgis.com/jeqc1A7OfE9m4EPO/arcgis/rest/services' },
  'beer-sheva': { open: 'https://gis.br7.org.il/arcgis/rest/services' },
  holon: { viewer: 'https://v5.gis-net.co.il/v5/Holon' },
  'bat-yam': { viewer: 'https://v5.gis-net.co.il/v5/BatYam' },
  rishon: { viewer: 'https://v5.gis-net.co.il/v5/RishonLeZion' },
  netanya: { viewer: 'https://v5.gis-net.co.il/v5/netanya' },
  givatayim: { viewer: 'https://v5.gis-net.co.il/v5/Givatayim' },
}
