"use client"

import { MapCredits } from "./maps/map-credits"
import { useEffect, useMemo, useState, useCallback, useRef, type RefObject } from "react"
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents, GeoJSON } from "react-leaflet"
import L from "leaflet"
import type { FeatureCollection, Polygon } from "geojson"
import "leaflet/dist/leaflet.css"
import markerIcon from "leaflet/dist/images/marker-icon.png"
import markerIconRetina from "leaflet/dist/images/marker-icon-2x.png"
import markerShadow from "leaflet/dist/images/marker-shadow.png"
import { FieldBasemapControl, useFieldBasemap } from "./maps/field-basemap-control"

import { ProjectedRaster } from "@/components/maps/projected-raster"
import { PhotographicTiles } from "@/components/maps/photographic-tiles"
import { footprintView } from "@/lib/maps/field-viewport"

const DEFAULT_CENTER: [number, number] = [0, 0]
const DEFAULT_ZOOM = 12

function RecenterOnChange({ center }: { center: [number, number] }) {
  const map = useMap()
  useEffect(() => {
    map.setView(center)
  }, [center, map])
  return null
}

function FocusLocation({ position }: { position: [number, number] | null }) {
  const map = useMap()
  useEffect(() => {
    if (position) map.setView(position, 16)
  }, [map, position])
  return null
}

function FitBoundary({ boundary }: { boundary: GeoJSON.Polygon }) {
  const map = useMap()
  useEffect(() => {
    const bounds = L.geoJSON(boundary).getBounds()
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [20, 20], maxZoom: 17 })
  }, [boundary, map])
  return null
}

export type FieldFootprints = FeatureCollection<Polygon, { id: string; name: string }>

function SelectableFields({ data, selectedId, onSelect, fitRequest, cameraRevision }: {
  data: FieldFootprints; selectedId?: string | null; onSelect?: (id: string) => void; fitRequest: number; cameraRevision: RefObject<number>
}) {
  const map = useMap()
  const layers = useRef<L.GeoJSON | null>(null)
  const select = useRef(onSelect)
  select.current = onSelect
  const previous = useRef<{selectedId?: string | null; fitRequest: number; hasFields: boolean} | null>(null)

  useEffect(() => {
    const takeControl = () => { cameraRevision.current++ }
    const onKey = (event: KeyboardEvent) => {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','-','='].includes(event.key)) takeControl()
    }
    const container = map.getContainer()
    map.on('dragstart boxzoomstart', takeControl)
    container.addEventListener('wheel', takeControl, {passive:true})
    container.addEventListener('keydown', onKey)
    return () => {
      map.off('dragstart boxzoomstart', takeControl)
      container.removeEventListener('wheel', takeControl)
      container.removeEventListener('keydown', onKey)
    }
  }, [map, cameraRevision])

  useEffect(() => {
    const polygons = L.geoJSON(data, {
      onEachFeature(feature, layer) {
        // Saved names may contain markup; Leaflet also accepts a safe text node.
        const label = document.createElement("span")
        label.textContent = feature.properties.name
        if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) layer.bindTooltip(label, { direction: "center" })
        layer.on("click", () => {
          if (!select.current) return
          cameraRevision.current++
          const bounds = L.geoJSON(feature).getBounds()
          if (bounds.isValid()) map.fitBounds(bounds, {padding: [24,24], maxZoom: 18, animate: false})
          select.current(feature.properties.id)
        })
      },
    }).addTo(map)
    layers.current = polygons
    return () => { polygons.remove(); layers.current = null }
  }, [map, data, cameraRevision])

  useEffect(() => {
    const polygons = layers.current
    if (!polygons) return
    polygons.setStyle(feature => {
      const selected = !!selectedId && feature?.properties.id === selectedId
      return { color: selected ? "#f8fafc" : "#047857", fillColor: "#10b981", weight: selected ? 4 : 2,
        fillOpacity: selected ? 0.035 : 0.075, fillRule: "evenodd" }
    })
    const current = {selectedId, fitRequest, hasFields: data.features.length > 0}
    const intent = footprintView(previous.current, current, cameraRevision.current > 0)
    previous.current = current
    if (intent === 'keep') return
    if (intent === 'requested') cameraRevision.current++
    const selected = data.features.find(feature => feature.properties.id === selectedId)
    const bounds = selected ? L.geoJSON(selected).getBounds() : polygons.getBounds()
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [24, 24], maxZoom: 18, animate: false })
  }, [map, data, selectedId, fitRequest, cameraRevision])
  return null
}

function LocationPicker({ onSelect }: { onSelect: (point: L.LatLng) => void }) {
  const map = useMapEvents({
    click: event => onSelect(event.latlng),
    dragend: () => onSelect(map.getCenter()),
  })
  return null
}

const locationMarker = L.icon({
  iconUrl: markerIcon.src,
  iconRetinaUrl: markerIconRetina.src,
  shadowUrl: markerShadow.src,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
})

interface SatelliteMapProps {
  latitude?: number | null
  longitude?: number | null
  lang?: "ar" | "en"
  zoom?: number
  height?: string
  showGeolocate?: boolean
  allowProviderSwitch?: boolean
  onLocationSelect?: (lat: number, lng: number) => void
  measurementOverlay?: { dataUrl: string; corners: [number, number][] } | null
  overlayTileUrl?: string | null
  boundary?: GeoJSON.Polygon | null
  footprints?: FieldFootprints
  selectedFieldId?: string | null
  onFieldSelect?: (id: string) => void
  fieldId?: string | null
  fieldName?: string
  ndviValue?: number | null
  healthStatus?: string
}

export function SatelliteMap({
  latitude,
  longitude,
  lang = "ar",
  zoom = DEFAULT_ZOOM,
  height = "400px",
  showGeolocate = false,
  allowProviderSwitch = true,
  onLocationSelect,
  overlayTileUrl = null,
  measurementOverlay,
  boundary,
  footprints,
  selectedFieldId,
  onFieldSelect,
  fieldName,
}: SatelliteMapProps) {
  const basemap = useFieldBasemap()
  const measurementBoundary = footprints?.features.find(field => field.properties.id === selectedFieldId)?.geometry ?? boundary
  const [isMapLoading, setIsMapLoading] = useState(true)
  const [fitRequest, setFitRequest] = useState(0)
  const cameraRevision = useRef(0)

  const hasPosition = Number.isFinite(latitude) && Number.isFinite(longitude)
  const [picked, setPicked] = useState(false)
  const initialCenter = useMemo(() => {
    if (typeof latitude === "number" && typeof longitude === "number") {
      return [latitude, longitude] as [number, number]
    }
    return DEFAULT_CENTER
  }, [latitude, longitude])

  const [mapCenter, setMapCenter] = useState<[number, number]>(initialCenter)
  const [located, setLocated] = useState<[number, number] | null>(null)
  const [geoStatus, setGeoStatus] = useState<"idle" | "locating" | "error">("idle")
  const [geoError, setGeoError] = useState<string | null>(null)

  useEffect(() => {
    if (typeof latitude === "number" && typeof longitude === "number") {
      setMapCenter([latitude, longitude])
    }
  }, [latitude, longitude])

  const triggerGeolocation = useCallback(() => {
    if (geoStatus === "locating") return
    if (!navigator.geolocation) {
      setGeoStatus("error")
      setGeoError(lang === "ar" ? "المتصفح لا يدعم تحديد الموقع." : "Geolocation not supported.")
      return
    }
    setGeoStatus("locating")
    setGeoError(null)
    const revision = ++cameraRevision.current
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (revision !== cameraRevision.current) { setGeoStatus("idle"); return }
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        setPicked(true)
        setMapCenter([lat, lng])
        setLocated([lat, lng])
        onLocationSelect?.(lat, lng)
        setGeoStatus("idle")
      },
      (error) => {
        if (revision !== cameraRevision.current) { setGeoStatus("idle"); return }
        setGeoStatus("error")
        setGeoError(error.code === 1
          ? (lang === "ar" ? "لم يُسمح بتحديد الموقع. يمكنك تحريك الخريطة يدويًا." : "Location access was declined. You can still pan the map.")
          : (lang === "ar" ? "تعذّر تحديد موقعك. يمكنك تحريك الخريطة يدويًا." : "Your location is unavailable. You can still pan the map."))
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 },
    )
  }, [lang, onLocationSelect, geoStatus])

  const selectPoint = useCallback((point: L.LatLng) => {
    const { lat, lng } = point.wrap()
    setPicked(true)
    setMapCenter([lat, lng])
    onLocationSelect?.(lat, lng)
  }, [onLocationSelect])

  return (
    <div className="w-full space-y-3">
      {isMapLoading && (
        <div className="flex items-center justify-center py-8">
          <div className="text-sm text-gray-400">
            {lang === "ar" ? "جاري تحميل الخريطة..." : "Loading map..."}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <FieldBasemapControl control={basemap} lang={lang} readOnly={!allowProviderSwitch} />
        {!!footprints?.features.length && <button type="button" className="min-h-10 rounded-md border px-3 text-sm" onClick={() => { cameraRevision.current++; setFitRequest(n => n + 1) }}>
          {lang === "ar" ? "إظهار الحدود كاملة" : "Fit boundaries"}
        </button>}
      </div>
      {showGeolocate && (
        <button
          type="button"
          onClick={triggerGeolocation}
          className="rounded-full border border-emerald-400/60 px-4 py-1 text-xs text-emerald-200 transition hover:bg-emerald-500/20"
          disabled={geoStatus === "locating"}
        >
          {geoStatus === "locating"
            ? lang === "ar"
              ? "جارٍ تحديد الموقع..."
              : "Locating..."
            : lang === "ar"
              ? "قرّب الخريطة إلى موقعي"
              : "Zoom to my location"}
        </button>
      )}
      {geoError && <p role="status" className="text-xs text-muted-foreground">{geoError}</p>}

      <div className="relative isolate overflow-hidden rounded-2xl border border-border [&_.leaflet-control-attribution]:max-w-full [&_.leaflet-control-attribution]:text-[10px] [&_.leaflet-control-attribution]:leading-tight [&_.leaflet-bottom]:max-w-full">
        <MapContainer
            center={mapCenter}
            zoom={hasPosition ? zoom : 2}
            minZoom={1}
            maxZoom={19}
            style={{ height, width: '100%' }}
            whenReady={() => setIsMapLoading(false)}
          >
            {footprints
              ? <SelectableFields data={footprints} selectedId={selectedFieldId} onSelect={onFieldSelect} fitRequest={fitRequest} cameraRevision={cameraRevision} />
              : boundary && !onLocationSelect ? <FitBoundary boundary={boundary} /> : <RecenterOnChange center={mapCenter} />}
            {basemap.active.id === "satellite" ? <PhotographicTiles onBaseError={() => basemap.tileFailed("satellite")} /> : <TileLayer key={basemap.active.id} url={basemap.active.url} referrerPolicy="origin" attribution={basemap.active.attribution}
              maxZoom={19} eventHandlers={{ tileerror: () => basemap.tileFailed(basemap.active.id) }} />}

            {measurementOverlay && measurementBoundary && <ProjectedRaster polygon={measurementBoundary} url={measurementOverlay.dataUrl} corners={measurementOverlay.corners} opacity={0.86} />}
            {overlayTileUrl && (
              <TileLayer url={overlayTileUrl} opacity={0.75} zIndex={4} />
            )}
            {(hasPosition || picked) && <Marker
              position={mapCenter}
              icon={locationMarker}
              draggable={Boolean(onLocationSelect)}
              eventHandlers={onLocationSelect ? { dragend: event => selectPoint(event.target.getLatLng()) } : undefined}
              alt={lang === "ar" ? "الموقع المحدد" : "Selected location"}
            >
              <Popup>
                <div className="text-xs">{fieldName ?? (lang === "ar" ? "الموقع الحالي" : "Current location")}</div>
              </Popup>
            </Marker>}
            {boundary && (
              <GeoJSON
                data={boundary}
                style={{
                  color: "#10b981", // emerald-500
                  weight: 2,
                  fillColor: "#10b981",
                  fillOpacity: 0.2,
                }}
              />
            )}
            <FocusLocation position={located} />
            {onLocationSelect && <LocationPicker onSelect={selectPoint} />}
          <MapCredits mapbox={basemap.active.id === "mapbox"} measurement={Boolean(measurementOverlay && measurementBoundary)} ar={lang === "ar"} />
        </MapContainer>
      </div>
    </div>
  )
}
