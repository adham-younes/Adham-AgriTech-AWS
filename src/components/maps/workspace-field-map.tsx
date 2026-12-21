"use client"

import dynamic from "next/dynamic"
import { useSearchParams } from "next/navigation"
import { usePageField } from "@/components/dashboard/field-navigation"
import { withFieldId } from "@/lib/domain/field-tools"
import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"
import type { FieldFootprints } from "@/components/satellite-map"
import { savedFieldBoundary, type MappedFieldRow } from "@/lib/maps/saved-field-boundary"

const InteractiveMap = dynamic(() => import("@/components/satellite-map").then(module => module.SatelliteMap), { ssr: false })

export function WorkspaceFieldMap({ fields, lang, detail = false, loading = false, writable = false }: {
  fields: MappedFieldRow[]; lang: "ar" | "en"; detail?: boolean; loading?: boolean; writable?: boolean
}) {
  const ar = lang === "ar"
  const container = useRef<HTMLElement>(null)
  const [visible, setVisible] = useState(false)
  const requested = useSearchParams()?.get("field_id")
  const [selection, setSelection] = useState<string | null>(null)
  const footprints = useMemo<FieldFootprints>(() => ({
    type: "FeatureCollection",
    features: fields.flatMap(field => {
      const geometry = savedFieldBoundary(field.geometry)
      return geometry ? [{ type: "Feature" as const, geometry, properties: { id: field.id, name: field.name || field.id } }] : []
    }),
  }), [fields])
  const count = footprints.features.length
  const selected = detail ? fields[0] : fields.find(row => row.id === (selection ?? requested ?? (fields.length === 1 ? fields[0].id : "")))
  const displayedId = selected?.id ?? ""
  usePageField(loading ? undefined : displayedId)
  const hasSelectedGeometry = footprints.features.some(feature => feature.properties.id === displayedId)

  useEffect(() => {
    if (!container.current || !("IntersectionObserver" in window)) { setVisible(true); return }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect() }
    }, { rootMargin: "180px" })
    observer.observe(container.current)
    return () => observer.disconnect()
  }, [])

  return <section id="field-map" ref={container} aria-labelledby="field-map-title" className="scroll-mt-20 min-w-0 space-y-3 rounded-xl border bg-card p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="field-map-title" className="text-xl font-semibold">{detail ? (ar ? "خريطة الحقل" : "Field map") : (ar ? "خريطة حقولي" : "My field map")}</h2>
      {!detail && <Link href={withFieldId("/dashboard/fields/map", displayedId)} className="text-sm text-primary underline">{ar ? "تكبير الخريطة" : "Expand map"}</Link>}
    </div>
    {loading ? <p role="status">{ar ? "جارٍ تحميل حدود الحقول…" : "Loading field boundaries…"}</p> : <>
      {!detail && count > 0 && <>
        <label className="grid max-w-md gap-1 text-sm" htmlFor="workspace-map-field">{ar ? "الحقل على الخريطة" : "Field on the map"}
          <select id="workspace-map-field" value={displayedId} onChange={event => setSelection(event.target.value)}
            className="min-h-11 min-w-0 w-full rounded-md border bg-background px-3 text-foreground">
            <option value="">{ar ? "إظهار جميع الحدود" : "Show all boundaries"}</option>
            {fields.map(field => <option key={field.id} value={field.id}>{field.name || field.id}</option>)}
          </select>
        </label>
      </>}
      {count > 0 && (!selected || hasSelectedGeometry)
        ? <div className="relative isolate min-h-[340px]">{visible && <InteractiveMap footprints={footprints} selectedFieldId={displayedId}
          onFieldSelect={detail ? undefined : setSelection} lang={lang} height="clamp(320px, 50vh, 510px)" />}</div>
        : <p role="status" className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">{selected
          ? (ar ? "لا توجد حدود محفوظة يمكن عرضها لهذا الحقل." : "This field has no saved boundary to display.")
          : (ar ? "ستظهر الحقول على الخريطة بعد حفظ حدودها." : "Fields will appear here once their boundaries are saved.")}</p>}
      {selected && <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {!detail && <Link className="text-primary underline" href={'/dashboard/fields/' + encodeURIComponent(displayedId)}>{ar ? "فتح سجل الحقل" : "Open field record"}</Link>}
        {hasSelectedGeometry && <Link className="text-primary underline" href={'/dashboard/fields/map?layer=index&field_id=' + encodeURIComponent(displayedId)}>{ar ? "خريطة المؤشرات الملوّنة" : "Field index map"}</Link>}
        {detail && !hasSelectedGeometry && writable && <Link className="text-primary underline" href={'/dashboard/fields/' + encodeURIComponent(displayedId) + '/boundary'}>{ar ? "إضافة حدود الحقل" : "Add field boundary"}</Link>}
      </div>}
    </>}
  </section>
}
