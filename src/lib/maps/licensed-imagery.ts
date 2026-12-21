export const detailZoom = 15
const approvedOrigins = new Set(['https://adham-agritech.com', 'https://www.adham-agritech.com', 'https://adham-agritech.vercel.app'])
const styleUrl = 'https://basemapstyles-api.arcgis.com/arcgis/rest/services/styles/v2/styles/arcgis/imagery/standard'
const attributionUrl = 'https://static.arcgis.com/attribution/World_Imagery'
const poweredBy = 'Powered by <a href="https://www.esri.com/en-us/home">Esri</a>'
type Coverage = { zoomMin: number; zoomMax: number; score: number; bbox: [number, number, number, number] }
type Contributor = { attribution: string; coverageAreas: Coverage[] }
type Source = { tiles?: string[]; url?: string; maxzoom?: number; tileSize?: number; type?: string }
export type DetailPhoto = { tiles: string; maxZoom: number; credits: Contributor[] }
export type CreditedLevel = { attribution: string; nativeZoom: number }
export type Extent = { getWest(): number; getSouth(): number; getEast(): number; getNorth(): number }
let cached: Promise<DetailPhoto> | undefined

export function canLoadDetail(origin: string, key: string | undefined) {
  return Boolean(key?.trim() && approvedOrigins.has(origin))
}

function escapeText(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

export function photoCredit(data: DetailPhoto, bounds: Extent, zoom: number): string | null {
  if (zoom < detailZoom) return null
  const south = bounds.getSouth(), north = bounds.getNorth()
  const west = ((bounds.getWest() + 180) % 360 + 360) % 360 - 180
  const width = bounds.getEast() - bounds.getWest()
  const east = west + (width < 0 ? width + 360 : width)
  const matched = data.credits.flatMap(c => {
    const scores = c.coverageAreas.filter(a => {
      const [s, w, n, e] = a.bbox
      return zoom >= a.zoomMin && zoom <= a.zoomMax && n >= south && s <= north &&
        ((e >= west && w <= east) || (east > 180 && w <= east - 360))
    }).map(a => a.score)
    return scores.length ? [{ name: c.attribution, priority: Math.max(...scores) }] : []
  }).sort((a, b) => b.priority - a.priority)
  if (!matched.length) return null
  return poweredBy + ' | ' + [...new Set(matched.map(c => escapeText(c.name)))].join(', ')
}

export function creditedLevel(data: DetailPhoto, bounds: Extent, zoom: number): CreditedLevel | null {
  for (let nativeZoom = Math.min(Math.floor(zoom), data.maxZoom); nativeZoom >= detailZoom; nativeZoom--) {
    const attribution = photoCredit(data, bounds, nativeZoom)
    if (attribution) return { attribution, nativeZoom }
  }
  return null
}

export async function authorizedPhoto(key: string): Promise<DetailPhoto> {
  const authenticatedStyle = new URL(styleUrl)
  authenticatedStyle.searchParams.set('token', key)
  const options: RequestInit = { credentials: 'omit', redirect: 'error', referrerPolicy: 'origin', signal: AbortSignal.timeout(12000) }
  const [styleResponse, creditsResponse] = await Promise.all([
    fetch(authenticatedStyle, options), fetch(attributionUrl, options),
  ])
  if (!styleResponse.ok || !creditsResponse.ok) throw Error()
  const style = await styleResponse.json() as { layers?: { type: string; source: string }[]; sources?: Record<string, Source> }
  const name = style.layers?.find(layer => layer.type === 'raster')?.source
  const source = name ? style.sources?.[name] : undefined
  if (source?.type !== 'raster') throw Error()
  const template = source.tiles?.find(uri => uri.split('?')[0] === 'https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}')
  if (!template) throw Error()
  const url = new URL(template)
  url.searchParams.set('token', key)
  const tileUrl = template.split('?')[0] + '?' + url.searchParams
  const attribution = await creditsResponse.json() as { contributors?: Contributor[] }
  const credits = attribution.contributors?.filter(c => typeof c.attribution === 'string' && Array.isArray(c.coverageAreas))
  if (!credits?.length) throw Error()
  return { tiles: tileUrl, maxZoom: Math.min(source.maxzoom ?? 19, 19), credits }
}

export function fetchDetailPhoto(): Promise<DetailPhoto> | null {
  const key = process.env.NEXT_PUBLIC_AGRITECH_ARCGIS_IMAGERY_KEY
  if (typeof window === 'undefined' || !canLoadDetail(window.location.origin, key) || !key) return null
  cached ??= authorizedPhoto(key).catch(error => { cached = undefined; throw error })
  return cached
}
