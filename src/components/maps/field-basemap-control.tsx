"use client"

import { useCallback, useId, useRef, useState } from "react"
import type { Map as MapLibreMap } from "maplibre-gl"
import { fieldBasemaps, photographicLayers, type FieldBasemapId } from "@/lib/maps/field-basemaps"

export function useFieldBasemap() {
  const [active, setActive] = useState(fieldBasemaps[0])
  const [failed, setFailed] = useState<FieldBasemapId | null>(null)
  const selected = useRef(active.id)
  const updateMap = useRef<((id: FieldBasemapId) => void) | null>(null)

  const choose = useCallback((id: FieldBasemapId) => {
    const next = fieldBasemaps.find(base => base.id === id)
    if (!next) return
    selected.current = id
    setActive(next)
    setFailed(null)
    updateMap.current?.(id)
  }, [])

  const tileFailed = useCallback((id?: string) => {
    if (id !== selected.current) return
    const previous = selected.current
    if (previous === "mapbox") choose("satellite")
    if (previous === "geoapify") choose("osm")
    setFailed(previous)
  }, [choose])

  const bindMap = useCallback((map: MapLibreMap) => {
    // Switch just the background layers so the user's field or unfinished drawing stays in place.
    let ready = false
    const show = (id: FieldBasemapId) => {
      if (!ready) return
      for (const photo of photographicLayers) {
        map.setLayoutProperty(photo.id, "visibility", id === "satellite" ? "visible" : "none")
      }
      for (const base of fieldBasemaps.filter(base => base.id !== "satellite")) {
        map.setLayoutProperty(base.id, "visibility", base.id === id ? "visible" : "none")
      }
    }
    updateMap.current = show
    const onReady = () => { ready = true; show(selected.current) }
    const onError = (event: { sourceId?: string }) => tileFailed(event.sourceId)
    map.once("style.load", onReady)
    map.on("error", onError)
    return () => {
      map.off("style.load", onReady)
      map.off("error", onError)
      updateMap.current = null
    }
  }, [tileFailed])

  return { active, failed, choose, tileFailed, bindMap }
}

export function FieldBasemapControl({ control, lang, readOnly = false }: {
  control: ReturnType<typeof useFieldBasemap>; lang: "ar" | "en"; readOnly?: boolean
}) {
  const labelId = useId()
  const { active, failed, choose } = control
  const ar = lang === "ar"
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
    {readOnly ? <span>{active.label[lang]}</span> : <>
      <label htmlFor={labelId}>{ar ? "خلفية الخريطة" : "Map background"}</label>
      <select id={labelId} value={active.id} onChange={event => choose(event.target.value as FieldBasemapId)}
        className="min-h-10 max-w-full rounded-md border border-border bg-background px-2 text-foreground">
        {fieldBasemaps.map(base => <option key={base.id} value={base.id}>{base.label[lang]}</option>)}
      </select>
    </>}
    {failed && <span role="status" className="text-xs text-muted-foreground">
      {failed === "mapbox" ? (ar ? "تُعرض الصور البديلة لتعذّر تحميل Mapbox." : "Mapbox could not load. Showing alternative imagery.") : failed === "satellite" ? (ar ? "تعذّر تحميل بعض صور الخلفية. يمكنك اختيار خريطة الشوارع." : "Some imagery tiles could not load. You can switch to the street map.") : failed === "osm" ? (ar ? "تعذّر تحميل خلفية الخريطة." : "Map background tiles are unavailable.")
        : (ar ? "تعذّر تحميل الخلفية المختارة. يتم عرض خريطة الشوارع." : "The chosen background failed to load. Showing the street map.")}
    </span>}
  </div>
}
