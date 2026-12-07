// Basemaps for Geo Intelligence. One engine (MapLibre GL JS), licensed sources only:
//  - Satellite: Sentinel-2 cloudless 2016 by EOX (CC BY 4.0, ~10 m) with no key; an ArcGIS Location Platform key
//    (VITE_ESRI_KEY, Esri World Imagery, sub-metre in the holy cities), a MapTiler key (VITE_MAPTILER_KEY)
//    or a Mapbox public token (VITE_MAPBOX_TOKEN) switches to their street-level satellite tiles.
//  - Streets, dark and labels: OpenFreeMap (OpenMapTiles schema, © OpenStreetMap contributors), no key.
//  - Terrain: AWS Terrain Tiles (Terrarium encoding; Mapzen, SRTM and others), no key.
// No scraped or unofficial tile endpoints.
import type { StyleSpecification, LayerSpecification, SourceSpecification } from 'maplibre-gl'

export type BasemapId = 'satellite' | 'hybrid' | 'dark' | 'streets' | 'terrain'

export const BASEMAPS: { id: BasemapId; ar: string; en: string }[] = [
  { id: 'hybrid', ar: 'قمر صناعي مع الطرق', en: 'Satellite + labels' },
  { id: 'satellite', ar: 'قمر صناعي', en: 'Satellite' },
  { id: 'dark', ar: 'خريطة تشغيلية داكنة', en: 'Dark operations' },
  { id: 'streets', ar: 'شوارع', en: 'Streets' },
  { id: 'terrain', ar: 'تضاريس', en: 'Terrain' },
]

const ESRI = import.meta.env.VITE_ESRI_KEY as string | undefined
const MAPTILER = import.meta.env.VITE_MAPTILER_KEY as string | undefined
const MAPBOX = import.meta.env.VITE_MAPBOX_TOKEN as string | undefined

export const IMAGERY = ESRI
  ? { name: 'Esri World Imagery', when: 'mosaic, capture dates vary', hires: true }
  : MAPTILER
  ? { name: 'MapTiler Satellite', when: 'mosaic, capture dates vary', hires: true }
  : MAPBOX
    ? { name: 'Mapbox Satellite', when: 'mosaic, capture dates vary', hires: true }
    : { name: 'Sentinel-2 cloudless (EOX)', when: '2016 mosaic, ~10 m', hires: false }

function satelliteSource(): SourceSpecification {
  if (ESRI) {
    return {
      type: 'raster', tileSize: 256, maxzoom: 19,
      tiles: [`https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=${ESRI}`],
      attribution: 'Powered by <a href="https://www.esri.com">Esri</a> | Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    }
  }
  if (MAPTILER) return { type: 'raster', url: `https://api.maptiler.com/tiles/satellite-v2/tiles.json?key=${MAPTILER}`, tileSize: 512 }
  if (MAPBOX) {
    return {
      type: 'raster', tileSize: 256, maxzoom: 22,
      tiles: [`https://api.mapbox.com/v4/mapbox.satellite/{z}/{x}/{y}@2x.jpg90?access_token=${MAPBOX}`],
      attribution: '© <a href="https://www.mapbox.com/about/maps/">Mapbox</a> © <a href="https://www.maxar.com/">Maxar</a>',
    }
  }
  return {
    type: 'raster', tileSize: 256, maxzoom: 14,
    tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg'],
    attribution: '<a href="https://s2maps.eu">Sentinel-2 cloudless 2016</a> by <a href="https://eox.at">EOX IT Services GmbH</a> (contains modified Copernicus Sentinel data 2016), CC BY 4.0',
  }
}

const DEM: SourceSpecification = {
  type: 'raster-dem', encoding: 'terrarium', tileSize: 256, maxzoom: 14,
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
  attribution: 'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/">AWS Terrain Tiles</a> (Mapzen, SRTM)',
}

const OFM = 'https://tiles.openfreemap.org/styles/'
const GLYPHS = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf'
const cache = new Map<string, Promise<StyleSpecification>>()

function vector(name: 'liberty' | 'dark' | 'positron'): Promise<StyleSpecification> {
  if (!cache.has(name)) {
    cache.set(name, fetch(OFM + name).then((r) => {
      if (!r.ok) throw new Error(`style ${name}: ${r.status}`)
      return r.json()
    }).catch((e) => { cache.delete(name); throw e }))
  }
  // A fresh copy each time: MapLibre keeps a reference to what it is given
  return cache.get(name)!.then((s) => JSON.parse(JSON.stringify(s)))
}

/** The camera belongs to the user: a new basemap never moves it. */
function strip(s: StyleSpecification): StyleSpecification {
  delete (s as Partial<StyleSpecification>).center
  delete (s as Partial<StyleSpecification>).zoom
  delete (s as Partial<StyleSpecification>).pitch
  delete (s as Partial<StyleSpecification>).bearing
  return s
}

const hillshade: LayerSpecification = {
  id: 'hy-hillshade', type: 'hillshade', source: 'hy-dem',
  paint: { 'hillshade-exaggeration': 0.45, 'hillshade-shadow-color': '#2b2418', 'hillshade-highlight-color': '#fff8e6' },
}

export interface BuildOpts { labels: boolean; hillshade: boolean }

export async function buildStyle(id: BasemapId, o: BuildOpts): Promise<StyleSpecification> {
  const sat = (): StyleSpecification => ({
    version: 8, glyphs: GLYPHS,
    sources: { 'hy-sat': satelliteSource(), 'hy-dem': DEM },
    layers: [
      { id: 'hy-bg', type: 'background', paint: { 'background-color': '#0b1f17' } },
      { id: 'hy-sat', type: 'raster', source: 'hy-sat', paint: { 'raster-fade-duration': 150 } },
    ],
  })
  let s: StyleSpecification
  if (id === 'satellite' || id === 'hybrid') {
    s = sat()
    if (id === 'hybrid' && o.labels) {
      try {
        const v = await vector('liberty')
        s.sources = { ...v.sources, ...s.sources }
        s.sprite = v.sprite
        // Keep roads, borders and names; drop the cartographic fills so the imagery shows through.
        const keep = v.layers.filter((l) =>
          l.type === 'symbol' ||
          (l.type === 'line' && /^(road|bridge|tunnel)_(motorway|trunk|secondary|link|minor|street)/.test(l.id) && !/casing/.test(l.id)) ||
          (l.type === 'line' && l.id.startsWith('boundary')))
        for (const l of keep) {
          if (l.type === 'line' && !l.id.startsWith('boundary')) l.paint = { ...l.paint, 'line-opacity': 0.55 }
          if (l.type === 'symbol') l.paint = { ...l.paint, 'text-halo-color': 'rgba(10,25,18,0.85)', 'text-color': '#f6f4ec', 'text-halo-width': 1.4 }
        }
        s.layers.push(...keep)
      } catch { /* labels are optional: the imagery stays */ }
    }
  } else {
    const v = await vector(id === 'dark' ? 'dark' : id === 'terrain' ? 'positron' : 'liberty')
    s = strip(v)
    s.sources['hy-dem'] = DEM
  }
  if (o.hillshade || id === 'terrain') {
    const firstSymbol = s.layers.findIndex((l) => l.type === 'symbol')
    s.layers.splice(firstSymbol < 0 ? s.layers.length : firstSymbol, 0, hillshade)
  }
  return strip(s)
}
