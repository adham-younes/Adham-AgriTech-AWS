// EOS Data Analytics API Integration for satellite imagery and analytics
// Documentation: https://doc.eos.com/
// API Base: https://api.eosda.com

import { eosdaPublicConfig, eosdaServerConfig } from "../config/eosda"

export interface EOSDASatelliteImageRequest {
  center: { latitude: number; longitude: number }
  zoom?: number
  size?: { width: number; height: number }
  startDate?: string
  endDate?: string
  cloudCoverage?: number
}

export interface EOSDASatelliteImageResponse {
  id?: string
  url: string
  bounds?: {
    north: number
    south: number
    east: number
    west: number
  }
  resolution?: number
  cloudCoverage?: number
  capturedAt?: string
  source?: string
}

export interface EOSDANDVIResponse {
  id?: string
  url: string
  ndvi_value: number
  statistics?: {
    mean?: number
    min?: number
    max?: number
  }
  bounds?: {
    north: number
    south: number
    east: number
    west: number
  }
  date: string
  source?: string
}

export interface EOSDAIndexSample {
  index: string
  value: number | null
  statistics?: {
    mean?: number | null
    min?: number | null
    max?: number | null
  }
  date?: string | null
  mapUrl?: string | null
}

interface TokenCache {
  token: string
  expiresAt: number
}

function parseBoolean(value?: string | null, fallback = false) {
  if (value == null) return fallback
  const normalized = value.trim().toLowerCase()
  if (["1", "true", "yes", "on", "enabled"].includes(normalized)) return true
  if (["0", "false", "no", "off", "disabled"].includes(normalized)) return false
  return fallback
}

const eosdaDisableRaw = process.env.DISABLE_EOSDA ?? process.env.NEXT_PUBLIC_DISABLE_EOSDA
const EOSDA_FORCED_DISABLED = parseBoolean(eosdaDisableRaw, false)

// Token cache for future use when implementing OAuth flow
// Currently using API key directly, but structure is ready for token caching
let cachedToken: TokenCache | null = null
const TOKEN_CACHE_TTL = 1000 * 60 * 55 // 55 minutes
const TOKEN_REFRESH_BUFFER = 1000 * 30 // 30 seconds

function getEOSDAConfig() {
  const trim = (v?: string) => (typeof v === "string" ? v.trim() : v)
  const modeEnv = (trim(process.env.EOSDA_API_MODE) || "").toLowerCase()
  const mode: "connect" | "stac" = modeEnv === "connect" ? "connect" : "stac"
  const apiKey = eosdaServerConfig.apiKey || (trim(process.env.EOSDA_API_KEY) as string | undefined)

  const baseUrl = eosdaServerConfig.apiUrl || "https://api-connect.eos.com"
  const version = eosdaServerConfig.apiVersion || "v1"
  const apiBaseUrl = `${baseUrl.replace(/\/$/, "")}/${version.replace(/^\//, "")}`

  return {
    apiKey,
    apiBaseUrl,
    mode,
    disabled: EOSDA_FORCED_DISABLED,
    hasCredentials: Boolean(apiKey),
    isValid: Boolean(apiKey) && !EOSDA_FORCED_DISABLED,
  }
}

export function isEOSDAConfigured(): boolean {
  return getEOSDAConfig().isValid
}

async function getEOSDAToken(): Promise<string> {
  const { apiKey } = getEOSDAConfig()

  if (!apiKey) {
    throw new Error('EOSDA API key not configured')
  }

  const now = Date.now()

  if (
    cachedToken &&
    cachedToken.token === apiKey &&
    cachedToken.expiresAt - TOKEN_REFRESH_BUFFER > now
  ) {
    return cachedToken.token
  }

  // For API key authentication, the token is the API key itself.
  // Some EOSDA endpoints reject unexpected Authorization formats.
  // We will use only X-Api-Key header with the raw key.
  cachedToken = {
    token: apiKey,
    expiresAt: now + TOKEN_CACHE_TTL,
  }

  return cachedToken.token
}

function buildEOSDAUrl(path = ""): string {
  const { apiBaseUrl } = getEOSDAConfig()

  if (!apiBaseUrl) {
    throw new Error("EOSDA API base URL not configured")
  }

  const trimmedBase = apiBaseUrl.replace(/\/+$/, "")
  const normalizedPath = path.replace(/^\/+/, "")

  return normalizedPath ? `${trimmedBase}/${normalizedPath}` : trimmedBase
}

interface EOSDAResponseMeta {
  status: number
  durationMs: number
}

async function requestFromEOSDA<T>(path: string, init?: RequestInit & {
  query?: Record<string, string | number | undefined>
  onResponse?: (meta: EOSDAResponseMeta) => void
}): Promise<T> {
  const endpoint = buildEOSDAUrl(path)
  const { query, onResponse, ...fetchInit } = init || {}
  const url = new URL(endpoint)

  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        url.searchParams.append(key, String(value))
      }
    })
  }

  const token = await getEOSDAToken()
  const started = Date.now()
  
  try {
    const response = await fetch(url.toString(), {
      ...fetchInit,
      headers: {
        "Content-Type": "application/json",
        "X-Api-Key": token,
        Accept: "application/json",
        ...fetchInit?.headers,
      },
    })

    onResponse?.({ status: response.status, durationMs: Date.now() - started })
    if (!response.ok) {
      throw new Error(`EOSDA API request failed: ${response.status} ${response.statusText}`)
    }

    return await response.json() as T
  } catch (error) {
    console.error('EOSDA API request failed:', error)
    throw error
  }
}

// -------------------------------
// Connect-mode helpers
// -------------------------------
function makeTinyPolygonAround(lat: number, lon: number, delta = 0.01) {
  const ring: [number, number][] = [
    [lon - delta, lat - delta],
    [lon + delta, lat - delta],
    [lon + delta, lat + delta],
    [lon - delta, lat + delta],
    [lon - delta, lat - delta],
  ]
  return { type: "Polygon", coordinates: [ring] } as {
    type: "Polygon"
    coordinates: [Array<[number, number]>]
  }
}

function toBBoxFromCenter(lat: number, lon: number, delta = 0.01) {
  const west = lon - delta
  const east = lon + delta
  const south = lat - delta
  const north = lat + delta
  return { west, east, south, north }
}

async function connectSearchViewId(args: {
  latitude: number
  longitude: number
  startDate?: string
  endDate?: string
  cloudCoverage?: number
}): Promise<{ viewId: string | null; cloud?: number; date?: string }> {
  const { latitude, longitude, startDate, endDate, cloudCoverage } = args
  const geom = makeTinyPolygonAround(latitude, longitude)
  const payloadBase = {
    fields: ["sceneID", "cloudCoverage", "tms", "date"],
    limit: 1,
    page: 1,
    search: {
      date: startDate && endDate ? { from: startDate, to: endDate } : undefined,
      cloudCoverage: typeof cloudCoverage === "number" ? { from: 0, to: cloudCoverage } : undefined,
      shapeRelation: "INTERSECTS",
      shape: geom,
    },
    sort: { date: "desc" as const },
  }

  const datasets = [
    "/api/lms/search/v2/sentinel2l2a",
    "/api/lms/search/v2/sentinel2",
  ]

  for (const path of datasets) {
    try {
      const res = await requestFromEOSDA<{
        results?: Array<{ view_id?: string; cloudCoverage?: number; date?: string }>
      }>(path, { method: "POST", body: JSON.stringify(payloadBase) })
      const first = res?.results?.[0]
      if (first?.view_id) {
        return { viewId: first.view_id, cloud: first.cloudCoverage, date: first.date }
      }
    } catch {
      // try next
    }
  }

  return { viewId: null }
}

export async function fetchEOSDASatelliteImage({
  center,
  zoom = 15,
  size = { width: 512, height: 512 },
  startDate,
  endDate,
  cloudCoverage
}: EOSDASatelliteImageRequest): Promise<EOSDASatelliteImageResponse> {
  try {
    const config = getEOSDAConfig()
    if (!config.isValid) {
      throw new Error("EOSDA_SOURCE_UNAVAILABLE")
    }

    // Search for satellite scenes using the correct LMS Search V2 endpoint
    // Documentation: https://doc.eos.com/docs/search/simple-search/#search-scenes-for-sentinel2
    const searchResponse = await requestFromEOSDA<{
      results: Array<{
        sceneID: string
        date: string
        cloudCoverage: number
        view_id: string
        dataGeometry: {
          coordinates: number[][][]
          type: "Polygon"
        }
      }>
    }>("/api/lms/search/v2/sentinel2", {
      method: 'POST',
      body: JSON.stringify({
        fields: ["sceneID", "cloudCoverage", "date", "view_id", "dataGeometry"],
        limit: 1,
        page: 1,
        search: {
          date: startDate && endDate ? { from: startDate, to: endDate } : undefined,
          cloudCoverage: cloudCoverage ? { from: 0, to: cloudCoverage } : undefined,
          shapeRelation: "INTERSECTS",
          shape: {
            type: "Point",
            coordinates: [center.longitude, center.latitude]
          }
        },
        sort: { date: "desc" }
      }),
    })

    if (!searchResponse.results || searchResponse.results.length === 0) {
      throw new Error('No satellite scenes found')
    }

    const scene = searchResponse.results[0]

    // Calculate Tile X/Y for the center at the requested zoom
    // Formula:
    // n = 2 ^ zoom
    // xtile = n * ((lon_deg + 180) / 360)
    // ytile = n * (1 - (log(tan(lat_rad) + sec(lat_rad)) / pi)) / 2

    const latRad = (center.latitude * Math.PI) / 180
    const n = Math.pow(2, zoom)
    const xTile = Math.floor(n * ((center.longitude + 180) / 360))
    const yTile = Math.floor(n * (1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2)

    // Construct the proxy URL with tile coordinates
    const internalProxyUrl = `/api/eosda/proxy?viewId=${scene.view_id}&z=${zoom}&x=${xTile}&y=${yTile}`

    // Calculate bounds for the single tile (approximate)
    // This is just for reference, the UI might display a larger area
    const delta = 0.01
    const bbox = {
      west: center.longitude - delta,
      south: center.latitude - delta,
      east: center.longitude + delta,
      north: center.latitude + delta
    }

    return {
      id: scene.sceneID,
      url: internalProxyUrl,
      bounds: bbox,
      resolution: 10, // Sentinel-2 resolution
      cloudCoverage: scene.cloudCoverage,
      capturedAt: scene.date,
      source: 'eosda'
    }
  } catch (error: any) {
    console.error("EOSDA satellite image error:", error)
    const message = error instanceof Error ? error.message : String(error || "")

    if (message.includes("fetch failed") || message.includes("ENOTFOUND")) {
      throw new Error("EOSDA_SOURCE_UNAVAILABLE")
    }

    throw new Error("Failed to fetch EOSDA satellite image")
  }
}

export async function fetchEOSDANDVI(
  {
    center,
    startDate,
    endDate,
  }: {
    center: { latitude: number; longitude: number }
    startDate?: Date
    endDate?: Date
  },
  options?: { onResponse?: (meta: EOSDAResponseMeta) => void },
): Promise<EOSDANDVIResponse> {
  try {
    const config = getEOSDAConfig()
    if (!config.isValid) {
      throw new Error("EOSDA_SOURCE_UNAVAILABLE")
    }
    const { mode } = config

    // Use GDW API for statistics (Task-based workflow)
    // Documentation: https://doc.eos.com/docs/statistics/#task-creation

    const geom = makeTinyPolygonAround(center.latitude, center.longitude)
    const body = {
      type: 'mt_stats',
      params: {
        bm_type: ['NDVI'],
        date_start: startDate ? startDate.toISOString().slice(0, 10) : undefined,
        date_end: endDate ? endDate.toISOString().slice(0, 10) : undefined,
        geometry: geom,
        sensors: ['sentinel2'],
        limit: 10,
        reference: `ndvi_task_${Date.now()}`,
      },
    }

    const created = await requestFromEOSDA<{ status: string; task_id?: string }>(
      '/api/gdw/api',
      { method: 'POST', body: JSON.stringify(body), onResponse: options?.onResponse },
    )

    if (!created.task_id) throw new Error('NDVI task creation failed')

    // Poll for task completion
    // In a real app, we might want to return the task ID and let the client poll, 
    // but here we'll do a simple poll with timeout for simplicity

    let attempts = 0
    const maxAttempts = 10
    const delay = 1000 // 1 second

    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, delay))

      const result = await requestFromEOSDA<{
        status?: string
        result?: Array<{ date?: string; indexes?: { NDVI?: { average?: number; min?: number; max?: number } } }>
        errors?: any[]
      }>(`/api/gdw/api/${created.task_id}`)

      if (result.status === 'finished' || result.result) {
        const entry = result?.result?.[0]
        const stats = entry?.indexes?.NDVI

        if (!stats || typeof stats.average !== 'number' || !Number.isFinite(stats.average) || Math.abs(stats.average) > 1 || !entry?.date || !Number.isFinite(Date.parse(entry.date))) {
          // If finished but no data, might be cloud cover or no scenes
          if (result.status === 'finished') throw new Error('NDVI analysis finished but returned no data')
          // If not finished, continue polling
        } else {
          return {
            id: entry?.date,
            url: '', // No map URL from stats API
            ndvi_value: stats.average,
            statistics: {
              mean: stats.average,
              min: stats.min,
              max: stats.max
            },
            bounds: undefined,
            date: entry.date,
          }
        }
      }

      if (result.status === 'error' || result.errors?.length) {
        throw new Error(`NDVI task failed: ${JSON.stringify(result.errors)}`)
      }

      attempts++
    }

    throw new Error('NDVI task timed out')
  } catch (error) {
    console.error('EOSDA NDVI error:', error)

    const message = (error instanceof Error ? error.message : String(error || ''))
    const causeCode = (error as any)?.cause?.code
    const networkFailure = /ENOTFOUND|ECONNREFUSED|EAI_AGAIN|fetch failed|DNS|getaddrinfo/i.test(message) || causeCode === 'ENOTFOUND'
    if (networkFailure) {
      throw new Error("EOSDA_SOURCE_UNAVAILABLE")
    }
    throw new Error('Failed to fetch EOSDA NDVI data')
  }
}

async function fetchEOSDAIndexSample({
  center,
  startDate,
  endDate,
  index,
  aliases = [],


}: {
  center: { latitude: number; longitude: number }
  startDate?: Date
  endDate?: Date
  index: string
  aliases?: string[]


}): Promise<EOSDAIndexSample> {
  const config = getEOSDAConfig()
  const indexCandidates = [index, ...aliases]

  if (!config.isValid) {
    throw new Error("EOSDA_SOURCE_UNAVAILABLE")
  }

  const requestPayload = {
    geometry: {
      type: "Point",
      coordinates: [center.longitude, center.latitude],
    },
    datetime:
      startDate && endDate
        ? `${startDate.toISOString()}/${endDate.toISOString()}`
        : undefined,
    collections: ["sentinel-2-l2a"],
  }

  const tryFetch = async (slug: string) => {
    const response = await requestFromEOSDA<{
      data: {
        statistics?: { mean?: number; min?: number; max?: number }
        datetime?: string
        bounds?: number[]
        map_url?: string
        [key: string]: unknown
      }
    }>(`/statistics/${slug}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestPayload),
    })

    const statistics = response?.data?.statistics ?? {}
    const value =
      typeof statistics?.mean === "number"
        ? statistics.mean
        : (response?.data?.statistics as { value?: number } | undefined)?.value ?? null
    const mapUrl =
      (response?.data?.map_url as string | undefined) ||
      (response?.data?.[`${slug}_map_url`] as string | undefined) ||
      null

    return {
      index: slug,
      value,
      statistics,
      date: response?.data?.datetime ?? null,
      mapUrl,
    } as EOSDAIndexSample
  }

  for (const slug of indexCandidates) {
    try {
      return await tryFetch(slug)
    } catch (error) {
      // fallback to /indices/{slug}
      try {
        const fallback = await requestFromEOSDA<{
          data: {
            statistics?: { mean?: number; min?: number; max?: number }
            datetime?: string
            bounds?: number[]
            map_url?: string
            [key: string]: unknown
          }
        }>(`/indices/${slug}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestPayload),
        })

        const statistics = fallback?.data?.statistics ?? {}
        const value =
          typeof statistics?.mean === "number"
            ? statistics.mean
            : (fallback?.data?.statistics as { value?: number } | undefined)?.value ?? null
        const mapUrl =
          (fallback?.data?.map_url as string | undefined) ||
          (fallback?.data?.[`${slug}_map_url`] as string | undefined) ||
          null

        return {
          index: slug,
          value,
          statistics,
          date: fallback?.data?.datetime ?? null,
          mapUrl,
        }
      } catch (secondaryError) {
        // Continue trying other aliases.
        continue
      }
    }
  }

  throw new Error("EOSDA_SOURCE_UNAVAILABLE")
}

export async function fetchEOSDAChlorophyll({
  center,
  startDate,
  endDate,
}: {
  center: { latitude: number; longitude: number }
  startDate?: Date
  endDate?: Date
}): Promise<EOSDAIndexSample> {
  return fetchEOSDAIndexSample({
    center,
    startDate,
    endDate,
    index: "chlorophyll",
    aliases: ["chl", "chlorophyll_content"],


  })
}

export async function fetchEOSDASoilMoisture({
  center,
  startDate,
  endDate,
}: {
  center: { latitude: number; longitude: number }
  startDate?: Date
  endDate?: Date
}): Promise<EOSDAIndexSample> {
  return fetchEOSDAIndexSample({
    center,
    startDate,
    endDate,
    index: "soil_moisture",
    aliases: ["msavi", "ndmi"],


  })
}

export interface EOSDASceneSearchParams {
  geometry:
  | {
    type: "Polygon"
    coordinates: number[][][]
  }
  | {
    type: "Point"
    coordinates: [number, number]
  }
  startDate?: string
  endDate?: string
  limit?: number
  collections?: string[]
  cloudCoverMax?: number
}

export interface EOSDASceneSummary {
  id: string
  datetime: string
  cloudCover?: number
  platform?: string
  bounds?: [number, number, number, number]
}

export async function searchEOSDAScenes(params: EOSDASceneSearchParams): Promise<EOSDASceneSummary[]> {
  const config = getEOSDAConfig()
  if (!config.isValid) {
    throw new Error("EOSDA_SOURCE_UNAVAILABLE")
  }
  const datetime = params.startDate && params.endDate ? `${params.startDate}/${params.endDate}` : undefined

  const payload: Record<string, unknown> = {
    geometry: params.geometry,
    datetime,
    limit: params.limit ?? 5,
    collections: params.collections ?? ["sentinel-2-l2a"],
  }

  if (params.cloudCoverMax) {
    payload.query = {
      "eo:cloud_cover": { lte: params.cloudCoverMax },
    }
  }

  const response = await requestFromEOSDA<{
    data: Array<{
      id: string
      attributes: {
        datetime: string
        cloud_cover?: number
        platform?: string
        bbox?: number[]
      }
    }>
  }>("/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  return (
    response?.data?.map((item) => ({
      id: item.id,
      datetime: item.attributes.datetime,
      cloudCover: item.attributes.cloud_cover,
      platform: item.attributes.platform,
      bounds: item.attributes.bbox as [number, number, number, number] | undefined,
    })) ?? []
  )
}

export interface EOSDARenderRequest {
  sceneId: string
  bbox: [number, number, number, number]
  width?: number
  height?: number
  index?: string
  colormap?: string
  format?: "png" | "jpeg" | "tiff"
}

export interface EOSDARenderResponse {
  sceneId: string
  imageUrl: string
  bounds: [number, number, number, number]
  renderedAt: string
}

export async function renderEOSDAImagery({
  sceneId,
  bbox,
  width = 1024,
  height = 1024,
  index = "ndvi",
  colormap = "rdylgn",
  format = "png",
}: EOSDARenderRequest): Promise<EOSDARenderResponse> {
  const config = getEOSDAConfig()
  if (!config.isValid) {
    throw new Error("EOSDA_SOURCE_UNAVAILABLE")
  }
  const response = await requestFromEOSDA<{
    data: {
      image_url: string
      bounds: number[]
      datetime: string
    }
  }>(`/render/${sceneId}`, {
    query: {
      bbox: bbox.join(","),
      width: width.toString(),
      height: height.toString(),
      index,
      colormap,
      format,
    },
  })

  const bounds = (response.data.bounds as [number, number, number, number]) ?? bbox

  return {
    sceneId,
    imageUrl: response.data.image_url,
    bounds,
    renderedAt: response.data.datetime,
  }
}

export interface EOSDAStatisticsRequest {
  geometry: {
    type: "Polygon"
    coordinates: number[][][]
  }
  startDate?: string
  endDate?: string
  index?: string
}

export interface EOSDAStatisticsResponse {
  index: string
  mean?: number
  min?: number
  max?: number
  stdDev?: number
  histogram?: Array<{ bucket: number; value: number }>
  capturedAt?: string
}

export async function fetchEOSDAStatistics({
  geometry,
  startDate,
  endDate,
  index = "ndvi",
}: EOSDAStatisticsRequest): Promise<EOSDAStatisticsResponse> {
  const config = getEOSDAConfig()
  if (!config.isValid) {
    throw new Error("EOSDA_SOURCE_UNAVAILABLE")
  }

  try {
    const response = await requestFromEOSDA<{
      data: {
        statistics: {
          mean?: number
          min?: number
          max?: number
          stddev?: number
          histogram?: Array<{ bucket: number; value: number }>
        }
        datetime: string
      }
    }>(`/statistics/${index}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        geometry,
        datetime: startDate && endDate ? `${startDate}/${endDate}` : undefined,
      }),
    })

    return {
      index,
      mean: response.data.statistics.mean,
      min: response.data.statistics.min,
      max: response.data.statistics.max,
      stdDev: response.data.statistics.stddev,
      histogram: response.data.statistics.histogram,
      capturedAt: response.data.datetime,
    }
  } catch (error) {
    console.error("EOSDA statistics error:", error)
    const message = error instanceof Error ? error.message : String(error || "")
    const causeCode = (error as any)?.cause?.code
    const networkFailure =
      /ENOTFOUND|ECONNREFUSED|EAI_AGAIN|fetch failed|DNS|getaddrinfo/i.test(message) ||
      causeCode === "ENOTFOUND"

    if (networkFailure) {
      throw new Error("EOSDA_SOURCE_UNAVAILABLE")
    }

    throw new Error("Failed to fetch EOSDA statistics")
  }
}

export interface EOSDAWeatherRequest {
  latitude: number
  longitude: number
  hours?: number
}

export interface EOSDAWeatherSnapshot {
  capturedAt: string
  temperature?: number
  humidity?: number
  windSpeed?: number
  precipitation?: number
  summary?: string
}

export async function fetchEOSDAWeatherSnapshots({
  latitude,
  longitude,
  hours = 24,
}: EOSDAWeatherRequest): Promise<EOSDAWeatherSnapshot[]> {
  const config = getEOSDAConfig()
  if (!config.isValid) {
    throw new Error("EOSDA_SOURCE_UNAVAILABLE")
  }

  try {
    const response = await requestFromEOSDA<{
      data: Array<{
        datetime: string
        temp?: number
        humidity?: number
        wind_speed?: number
        precipitation?: number
        condition?: string
      }>
    }>("/weather", {
      query: {
        lat: latitude.toString(),
        lon: longitude.toString(),
        hours: hours.toString(),
      },
    })

    return (
      response.data?.map((entry) => ({
        capturedAt: entry.datetime,
        temperature: entry.temp,
        humidity: entry.humidity,
        windSpeed: entry.wind_speed,
        precipitation: entry.precipitation,
        summary: entry.condition,
      })) ?? []
    )
  } catch (error) {
    console.error("EOSDA weather snapshots error:", error)
    const message = error instanceof Error ? error.message : String(error || "")
    const causeCode = (error as any)?.cause?.code
    const networkFailure =
      /ENOTFOUND|ECONNREFUSED|EAI_AGAIN|fetch failed|DNS|getaddrinfo/i.test(message) ||
      causeCode === "ENOTFOUND"

    if (networkFailure) {
      throw new Error("EOSDA_SOURCE_UNAVAILABLE")
    }

    throw new Error("Failed to fetch EOSDA weather snapshots")
  }
}

export interface EOSDAWeatherRangeRequest {
  center: { latitude: number; longitude: number }
  startDate?: Date
  endDate?: Date
}

export async function fetchEOSDAWeatherRange({
  center,
  startDate,
  endDate,
}: EOSDAWeatherRangeRequest): Promise<any> {
  try {
    const config = getEOSDAConfig()
    if (!config.isValid) {
      throw new Error("EOSDA_SOURCE_UNAVAILABLE")
    }
    const response = await requestFromEOSDA("/weather", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        geometry: {
          type: "Point",
          coordinates: [center.longitude, center.latitude],
        },
        datetime:
          startDate && endDate
            ? `${startDate.toISOString()}/${endDate.toISOString()}`
            : undefined,
      }),
    })

    return response
  } catch (error: any) {
    console.error("EOSDA weather range error:", error)
    const message = error instanceof Error ? error.message : String(error || "")
    const causeCode = (error as any)?.cause?.code
    const networkFailure =
      /ENOTFOUND|ECONNREFUSED|EAI_AGAIN|fetch failed|DNS|getaddrinfo/i.test(message) ||
      causeCode === "ENOTFOUND"

    if (networkFailure) {
      throw new Error("EOSDA_SOURCE_UNAVAILABLE")
    }

    throw new Error("Failed to fetch EOSDA weather data")
  }
}

export { fetchEOSDAWeatherRange as fetchEOSDAWeather }
