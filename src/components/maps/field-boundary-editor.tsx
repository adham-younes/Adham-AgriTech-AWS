"use client"

import { MapCredits } from "./map-credits"
import { useEffect, useMemo, useRef, useState } from "react"
import { divIcon, latLngBounds, type Map as LeafletMap, type LeafletMouseEvent } from "leaflet"
import { MapContainer, Marker, Polygon as MapPolygon, Polyline, TileLayer } from "react-leaflet"
import "leaflet/dist/leaflet.css"
import type { Polygon } from "geojson"
import { Button } from "@/components/ui/button"
import { validateFieldPolygon } from "@/lib/geospatial/field-polygon"
import { PhotographicTiles } from "./photographic-tiles"
import { FieldBasemapControl, useFieldBasemap } from "./field-basemap-control"

type Point = [number, number]
type Rings = Point[][]
type Props = {
  value?: Polygon | null
  onChange?: (polygon: Polygon | null) => void
  onAreaChange?: (areaM2: number | null) => void
  initialCenter?: Point
  initialZoom?: number
  height?: number | string
  lang?: "ar" | "en"
}

function openRings(polygon?: Polygon | null): Rings {
  return polygon ? polygon.coordinates.map(ring => ring.slice(0, -1).map(([x, y]) => [x, y])) : [[]]
}

function closeRings(rings: Rings): Polygon {
  return { type: "Polygon", coordinates: rings.map(ring => [...ring, ring[0]]) }
}

const cornerIcon = divIcon({
  className: "cursor-grab rounded-full border-2 border-white bg-emerald-600 shadow",
  iconSize: [16, 16], iconAnchor: [8, 8],
})
const line = { color: "#047857", weight: 3, fillColor: "#10b981", fillOpacity: 0.23 }

function fitBoundary(map: LeafletMap, polygon: Polygon) {
  const positions = polygon.coordinates[0].map(([lng,lat]): Point => [lat,lng])
  map.fitBounds(latLngBounds(positions), {padding: [38,38], maxZoom: 18, animate: false})
}

function reviewDraft(rings: Rings) {
  const points = rings[0]
  if (points.length < 3) return null
  const [a,b] = points
  if (!points.slice(2).some(p => Math.abs((b[0]-a[0])*(p[1]-a[1]) - (b[1]-a[1])*(p[0]-a[0])) > 1e-12)) return null
  try { return validateFieldPolygon(closeRings(rings)) } catch { return null }
}

export function FieldBoundaryEditor({ value, onChange, onAreaChange, initialCenter, initialZoom = 13, height = 360, lang = "ar" }: Props) {
  const ar = lang === "ar"
  const [map, setMap] = useState<LeafletMap | null>(null)
  const [rings, setRings] = useState<Rings>(() => openRings(value))
  const [finished, setFinished] = useState(Boolean(value))
  const lastPublished = useRef(value)
  const firstBoundary = useRef(value)
  const basemap = useFieldBasemap()
  const valid = useMemo(() => reviewDraft(rings), [rings])

  const positions = useMemo(() => rings.map(ring => ring.map(([lng,lat]): Point => [lat,lng])), [rings])
  useEffect(() => {
    if (map && firstBoundary.current) fitBoundary(map, firstBoundary.current)
  }, [map])

  // Re-open geometry supplied by the import tool, without resetting the user's local draft.
  useEffect(() => {
    if (value === lastPublished.current) return
    lastPublished.current = value
    setRings(openRings(value))
    setFinished(Boolean(value))
    if (map && value) fitBoundary(map, value)
  }, [value, map])

  const centerLng = initialCenter?.[0], centerLat = initialCenter?.[1]
  useEffect(() => {
    if (map && !rings[0].length && centerLng != null && centerLat != null) map.setView([centerLat, centerLng], initialZoom, { animate: false })
  }, [map, centerLng, centerLat, initialZoom, rings])

  useEffect(() => {
    if (!map || finished) return
    const addPoint = (event: LeafletMouseEvent) => {
      const { lng, lat } = event.latlng.wrap()
      const point: Point = [lng, lat]
      setRings(previous => {
        const outer = previous[0]
        if (outer.length >= 500 || outer.some(([x,y]) => Math.abs(x-lng) < 1e-8 && Math.abs(y-lat) < 1e-8)) return previous
        return [[...outer, point], ...previous.slice(1)]
      })
    }
    map.on("click", addPoint)
    return () => { map.off("click", addPoint) }
  }, [map, finished])

  function moveCorner(ring: number, corner: number, lng: number, lat: number) {
    setRings(previous => previous.map((coords,r) => r !== ring ? coords : coords.map((p,i) => i === corner ? [lng,lat] : p)))
  }

  function publish(polygon: Polygon | null, areaM2: number | null) {
    lastPublished.current = polygon
    onChange?.(polygon)
    onAreaChange?.(areaM2)
  }

  function finish() {
    if (!valid) return
    setFinished(true)
    publish(valid.polygon, valid.areaM2)
  }

  return <div className="space-y-3">
    <FieldBasemapControl control={basemap} lang={lang} />
    <div role="group" aria-label={ar ? "رسم حدود الحقل" : "Draw field boundary"}
      className="relative isolate overflow-hidden rounded-xl border [&_.leaflet-bottom]:max-w-full [&_.leaflet-control-attribution]:max-w-full [&_.leaflet-control-attribution]:text-[10px]">
      <MapContainer ref={setMap} center={initialCenter ? [initialCenter[1],initialCenter[0]] : [0,0]}
        zoom={initialCenter ? initialZoom : 2} minZoom={1} maxZoom={19} doubleClickZoom={false}
        style={{height}} className={'w-full' + (finished ? '' : ' cursor-crosshair')}>
        {basemap.active.id === "satellite" ? <PhotographicTiles onBaseError={() => basemap.tileFailed("satellite")} />
          : <TileLayer key={basemap.active.id} url={basemap.active.url} referrerPolicy="origin" attribution={basemap.active.attribution}
              maxZoom={19} eventHandlers={{tileerror: () => basemap.tileFailed(basemap.active.id)}} />}
        {positions[0].length >= 3 ? <MapPolygon positions={positions} pathOptions={line} interactive={false} />
          : positions[0].length === 2 && <Polyline positions={positions[0]} pathOptions={line} interactive={false} />}
        {!finished && positions.flatMap((ring,r) => ring.map((position,i) =>
          <Marker key={r + "-" + i} position={position} icon={cornerIcon} draggable bubblingMouseEvents={false}
            title={(ar ? "زاوية " : "Corner ") + (i + 1)} eventHandlers={{
              dragend(event) { const {lng,lat} = event.target.getLatLng().wrap(); moveCorner(r,i,lng,lat) },
            }} />
        ))}
        <MapCredits mapbox={basemap.active.id === "mapbox"} ar={ar} />
        </MapContainer>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      {finished
        ? <Button type="button" variant="outline" onClick={() => { setFinished(false); publish(null,null) }}>{ar ? "تعديل الزوايا" : "Edit corners"}</Button>
        : <Button type="button" disabled={!valid || !map} onClick={finish}>{ar ? "إنهاء الرسم" : "Finish drawing"}</Button>}
      {!finished && <Button type="button" variant="outline" disabled={!rings[0].length} onClick={() => setRings(prev => [prev[0].slice(0,-1), ...prev.slice(1)])}>{ar ? "تراجع عن آخر زاوية" : "Undo last corner"}</Button>}
      <Button type="button" variant="outline" disabled={!rings[0].length} onClick={() => { setRings([[]]); setFinished(false); publish(null,null) }}>{ar ? "مسح الحدود" : "Clear boundary"}</Button>
    </div>
    <p role="status" className="text-sm">{ar ? "زوايا المحيط" : "Outer corners"} · {rings[0].length}
      {valid && <> · <bdi>{(valid.areaM2 / 10_000).toFixed(3)} {ar ? "هكتار" : "ha"}</bdi> · <bdi>{(valid.areaM2 / 4_200).toFixed(3)} {ar ? "فدان" : "feddan"}</bdi></>}
      {rings[0].length >= 3 && !valid && <> · {ar ? "راجع الزوايا وحدود المساحة؛ يجب أن تُحيط بمساحة من دون تقاطع." : "Check the corners and area limits. The outline must enclose an area without crossing itself."}</>}
    </p>
  </div>
}
