'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import "maplibre-gl/dist/maplibre-gl.css"
import mapStyles from "./map-controls.module.css"
import maplibregl from "maplibre-gl"
import { fieldBasemapStyle } from "@/lib/maps/field-basemaps"
import { FieldBasemapControl, useFieldBasemap } from "./field-basemap-control"
import type { FeatureCollection, Polygon } from "geojson"
import { useTranslation } from "@/lib/i18n/use-language"

const DEFAULT_CENTER: [number, number] = [0, 0]
const DEFAULT_ZOOM_LEVEL = 1.5
type FieldFeatureProperties = {
  id: string
  name: string
  crop?: string | null
  ndvi?: number | null
  health: number | null
  yield: number | null
  moisture?: number | null
  areaFeddan?: number | null
  lastUpdated?: string | null
}

export interface FarmAnalyticsFeature {
  id: string
  name: string
  crop?: string | null
  areaFeddan?: number | null
  ndvi?: number | null
  moisture?: number | null
  yieldPotential?: number | null
  health?: number | null
  lastUpdated?: string | null
  center: [number, number]
  polygon: [number, number][]
}

interface FarmAnalyticsMapProps {
  fields: FarmAnalyticsFeature[]
  selectedFieldId?: string | null
  onFieldSelect?: (fieldId: string) => void
  height?: number
  isLoading?: boolean
  error?: string | null
}

const EMPTY_COLLECTION: FeatureCollection<Polygon, FieldFeatureProperties> = {
  type: "FeatureCollection",
  features: [],
}

function ensureClosedRing(coords: [number, number][]): [number, number][] {
  if (coords.length === 0) return coords
  const first = coords[0]
  const last = coords[coords.length - 1]
  if (first[0] === last[0] && first[1] === last[1]) {
    return coords
  }
  return [...coords, first]
}

function toFeatureCollection(
  fields: FarmAnalyticsFeature[],
): FeatureCollection<Polygon, FieldFeatureProperties> {
  if (fields.length === 0) return EMPTY_COLLECTION

  return {
    type: "FeatureCollection",
    features: fields.filter(field => field.polygon.length >= 3).map((field) => ({
      type: "Feature",
      id: field.id,
      properties: {
        id: field.id,
        name: field.name,
        crop: field.crop,
        ...(typeof field.ndvi === "number" ? { ndvi: field.ndvi } : {}),
        health: field.health ?? field.ndvi ?? null,
        yield: field.yieldPotential ?? null,
        moisture: field.moisture ?? null,
        areaFeddan: field.areaFeddan ?? null,
        lastUpdated: field.lastUpdated ?? null,
      },
      geometry: {
        type: "Polygon",
        coordinates: [ensureClosedRing(field.polygon)],
      },
    })),
  }
}

export function FarmAnalyticsMap({
  fields,
  selectedFieldId,
  onFieldSelect,
  height = 520,
  isLoading = false,
  error = null,
}: FarmAnalyticsMapProps) {
  const { language } = useTranslation()
  const basemap = useFieldBasemap()
  const [mapUnavailable, setMapUnavailable] = useState(false)
  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const mapReadyRef = useRef(false)
  const eventsBoundRef = useRef(false)
  const initialFitRef = useRef(false)
  const onFieldSelectRef = useRef<typeof onFieldSelect>(onFieldSelect)

  onFieldSelectRef.current = onFieldSelect

  const featureCollection = useMemo(() => toFeatureCollection(fields), [fields])

  const ensureLayers = useCallback((map: maplibregl.Map) => {
    if (!map.getSource("farm-fields")) {
      map.addSource("farm-fields", {
        type: "geojson",
        data: EMPTY_COLLECTION,
        promoteId: "id",
      })
    }

    if (!map.getLayer("field-extrusions")) {
      map.addLayer({
        id: "field-extrusions",
        type: "fill-extrusion",
        source: "farm-fields",
        paint: {
          // أخضر بالكامل مع تدرج بسيط حسب NDVI
          "fill-extrusion-color": ["case", ["!", ["has", "ndvi"]], "#64748b", [
            "interpolate",
            ["linear"],
            ["get", "ndvi"],
            0.3,
            "#bbf7d0", // أخضر فاتح
            0.55,
            "#4ade80", // أخضر متوسط
            0.7,
            "#22c55e", // أخضر ساطع
            0.9,
            "#166534", // أخضر داكن
          ]],
          // تقليل الارتفاع بشكل كبير حتى لا يظهر كمكعب ضخم
          "fill-extrusion-height": ["coalesce", ["get", "yield"], 0],
          "fill-extrusion-opacity": 0.9,
        },
      })
    }

    if (!map.getLayer("field-outline")) {
      map.addLayer({
        id: "field-outline",
        type: "line",
        source: "farm-fields",
        paint: {
          "line-color": "#10b981",
          "line-width": 1.2,
          "line-opacity": 0.85,
        },
      })
    }

    if (!map.getLayer("field-selected")) {
      map.addLayer({
        id: "field-selected",
        type: "line",
        source: "farm-fields",
        paint: {
          "line-color": "#38bdf8",
          "line-width": 3,
        },
        filter: ["==", ["get", "id"], ""],
      })
    }

    if (!eventsBoundRef.current) {
      map.on("click", "field-extrusions", (event) => {
        const feature = event.features?.[0]
        if (feature?.id && typeof feature.id === "string") {
          onFieldSelectRef.current?.(feature.id)
        }
      })

      map.on("mousemove", "field-extrusions", () => {
        map.getCanvas().style.cursor = "pointer"
      })

      map.on("mouseleave", "field-extrusions", () => {
        map.getCanvas().style.cursor = ""
      })

      eventsBoundRef.current = true
    }
  }, [])

  const updateSource = useCallback(
    (map: maplibregl.Map) => {
      const source = map.getSource("farm-fields") as maplibregl.GeoJSONSource | undefined
      if (source) {
        source.setData(featureCollection)
      }
    },
    [featureCollection],
  )

  const fitMapToFields = useCallback(
    (map: maplibregl.Map) => {
      if (fields.length === 0) return
      const bounds = new maplibregl.LngLatBounds()
      fields.forEach((field) => {
        field.polygon.forEach(([lng, lat]) => bounds.extend([lng, lat]))
      })
      if (bounds.isEmpty()) return
      map.fitBounds(bounds, { padding: 60, duration: 900, maxZoom: 15 })
    },
    [fields],
  )

  useEffect(() => {
    if (!mapContainerRef.current) return

    let map: maplibregl.Map
    try { map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: fieldBasemapStyle(),
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM_LEVEL,
      pitch: 55,
      bearing: -20,
      antialias: true,
    }) } catch { setMapUnavailable(true); return }
    const unbindBasemap = basemap.bindMap(map)

    mapRef.current = map

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right")
    map.addControl(new maplibregl.FullscreenControl())

    map.on("load", () => {
      mapReadyRef.current = true
      ensureLayers(map)
      updateSource(map)
      if (fields.length > 0) {
        fitMapToFields(map)
        initialFitRef.current = true
      }
    })

    return () => {
      unbindBasemap()
      map.remove()
      mapRef.current = null
      mapReadyRef.current = false
      eventsBoundRef.current = false
      initialFitRef.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReadyRef.current) return

    ensureLayers(map)
    updateSource(map)

    if (fields.length > 0 && !initialFitRef.current) {
      fitMapToFields(map)
      initialFitRef.current = true
    }

    if (fields.length === 0) {
      initialFitRef.current = false
    }
  }, [ensureLayers, updateSource, fitMapToFields, fields])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !mapReadyRef.current) return

    if (map.getLayer("field-selected")) {
      map.setFilter("field-selected", ["==", ["get", "id"], selectedFieldId ?? ""])
    }

    if (selectedFieldId) {
      const target = fields.find((field) => field.id === selectedFieldId)
      if (target) {
        map.easeTo({
          center: target.center,
          zoom: 13,
          duration: 900,
          essential: true,
        })
      }
    }
  }, [selectedFieldId, fields])

  const showNoData = !isLoading && !error && fields.length === 0

  return (
    <div className="relative">
      <div
        ref={mapContainerRef}
        className={mapStyles.map + " w-full rounded-3xl border border-white/10"}
        style={{ height }}
      />

      {mapUnavailable
        ? <p role="status">{language === "ar" ? "تعذّر فتح الخريطة على هذا الجهاز." : "The map could not open on this device."}</p>
        : <div className="mt-2"><FieldBasemapControl control={basemap} lang={language === "ar" ? "ar" : "en"} /></div>}
      {isLoading && (
        <div className="absolute top-3 left-3 rounded-full bg-black/70 px-3 py-1.5 text-xs text-gray-100 border border-white/10">
          {language === "ar" ? "جارٍ تحميل خريطة الحقول…" : "Loading field map…"}
        </div>
      )}

      {!isLoading && error && (
        <div className="absolute top-3 left-3 rounded-full bg-red-900/70 px-3 py-1.5 text-xs text-red-100 border border-red-400/30">
          {error}
        </div>
      )}

      {showNoData && (
        <div className="absolute top-3 left-3 rounded-full bg-black/70 px-3 py-1.5 text-xs text-gray-200 border border-white/10">
          {language === "ar" ? "لا توجد حقول مسجلة بعد." : "No saved fields yet."}
        </div>
      )}
    </div>
  )
}
