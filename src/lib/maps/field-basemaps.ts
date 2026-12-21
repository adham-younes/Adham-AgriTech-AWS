import type { StyleSpecification } from "maplibre-gl"
import { geoapifyAtlasTiles, geoapifyAttribution } from "./geoapify-atlas"

export type FieldBasemapId = "mapbox" | "satellite" | "geoapify" | "osm"
type ReferenceTiles = {
  id: string; tiles: string; attribution: string; maxNativeZoom: number; minZoom?: number
  bounds?: [number, number, number, number]
}
type Basemap = { id: FieldBasemapId; url: string; attribution: string; label: { ar: string; en: string } }

// Registered RGB layer, not the classified WorldCover land-cover product.
// https://esa-worldcover.org/en/data-access
export const satelliteReference: ReferenceTiles = {
  id: "annual-rgb",
  tiles: "https://wmts.terrascope.be/?service=WMTS&request=GetTile&version=1.0.0&layer=esa-worldcover-s2rgbnir-10m-2021-v2_tcc&style=default&format=image%2Fpng&tilematrixset=EPSG%3A3857&tilematrix={z}&tilecol={x}&tilerow={y}&time=2021-01-01",
  attribution: '© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium',
  minZoom: 8, maxNativeZoom: 14, bounds: [-180, -60, 180, 83],
}

// Only the 2016 EOxCloudless vintage permits commercial embedding under CC BY 4.0.
// USGS National Map uses public-domain NAIP for the conterminous United States.
export const photographicLayers: ReferenceTiles[] = [
  { id: "satellite", tiles: "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg",
    attribution: '<a href="https://cloudless.eox.at/">EOxCloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 &amp; 2017)',
    maxNativeZoom: 14 },
  satelliteReference,
  { id: "us-ortho", tiles: "https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}",
    attribution: 'USDA NAIP / USGS The National Map, Orthoimagery', minZoom: 15, maxNativeZoom: 16,
    bounds: [-125, 24.4, -66.9, 49.4] },
]

const streetTiles = geoapifyAtlasTiles(process.env.NEXT_PUBLIC_AGRITECH_GEOAPIFY_MAP_KEY)
const displayToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN?.trim() ?? ""
export const mapboxSatellite: Basemap | null = /^pk\.[\w-]+\.[\w-]+$/.test(displayToken) ? {
  id: "mapbox", url: "https://api.mapbox.com/v4/mapbox.satellite/{z}/{x}/{y}.jpg90?access_token=" + encodeURIComponent(displayToken),
  attribution: '<a href="https://www.mapbox.com/about/maps/">© Mapbox</a> · <a href="https://www.maxar.com/">© Maxar</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a> · <a href="https://www.mapbox.com/contribute/">Improve this map</a>',
  label: { ar: "صور الأقمار الصناعية · Mapbox", en: "Mapbox Satellite" },
} : null
export const fieldBasemaps: Basemap[] = [
  ...(mapboxSatellite ? [mapboxSatellite] : []),
  { id: "satellite", url: photographicLayers[0].tiles, attribution: photographicLayers[0].attribution,
    label: { ar: "صور الأقمار الصناعية", en: "Satellite imagery" } },
  ...(streetTiles ? [{
    id: "geoapify" as const, url: streetTiles, attribution: geoapifyAttribution,
    label: { ar: "خريطة الطرق", en: "Road map" },
  }] : []),
  { id: "osm", url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
    label: { ar: "خريطة الشوارع", en: "Street map" } },
]

export function fieldBasemapStyle(): StyleSpecification {
  const sources = [
    ...photographicLayers,
    ...fieldBasemaps.filter(base => base.id !== "satellite").map(base =>
      ({ id: base.id, tiles: base.url, attribution: base.attribution, maxNativeZoom: 19 } as ReferenceTiles)),
  ]
  return {
    version: 8,
    sources: Object.fromEntries(sources.map(s => [s.id, {
      type: "raster", tiles: [s.tiles], tileSize: 256, maxzoom: s.maxNativeZoom, attribution: s.attribution,
      ...(s.minZoom && { minzoom: s.minZoom }), ...(s.bounds && { bounds: s.bounds }),
    }])),
    layers: sources.map(s => ({
      id: s.id, source: s.id, type: "raster", ...(s.minZoom && { minzoom: s.minZoom }),
      layout: { visibility: (mapboxSatellite ? s.id === "mapbox" : photographicLayers.some(p => p.id === s.id)) ? "visible" : "none" },
    })),
  }
}
