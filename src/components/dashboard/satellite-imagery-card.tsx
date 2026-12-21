"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Satellite } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { SatelliteMap } from "@/components/satellite-map"
import { validateFieldPolygon } from "@/lib/geospatial/field-polygon"

type Field = {
  id: string
  name: string | null
  geometry: unknown
  latitude: number | null
  longitude: number | null
  ndvi: number | null
  observedOn: string | null
}

export function SatelliteImageryCard({ fields, lang }: { fields: Field[]; lang: "ar" | "en" }) {
  const [selectedId, setSelectedId] = useState("")
  const field = fields.find(candidate => candidate.id === selectedId) ?? fields[0]
  const ar = lang === "ar"
  const boundary = useMemo(() => {
    if (!field?.geometry) return null
    try { return validateFieldPolygon(field.geometry).polygon } catch { return null }
  }, [field?.geometry])

  return <Card>
    <CardHeader>
      <CardTitle className="flex items-center gap-2"><Satellite aria-hidden="true" className="size-5" />
        {ar ? "خريطة الحقل وسجل الرصد" : "Field map and observations"}
      </CardTitle>
    </CardHeader>
    <CardContent className="space-y-4">
      {field ? <>
        <div className="space-y-1">
          <label htmlFor="dashboard-map-field" className="block text-sm font-medium">{ar ? "الحقل" : "Field"}</label>
          <select id="dashboard-map-field" value={field.id} onChange={event => setSelectedId(event.target.value)}
            className="h-11 max-w-full rounded-md border border-border bg-background px-3">
            {fields.map(item => <option key={item.id} value={item.id}>{item.name ?? item.id}</option>)}
          </select>
        </div>
        <SatelliteMap key={field.id} latitude={field.latitude} longitude={field.longitude}
          boundary={boundary} fieldName={field.name ?? undefined} lang={lang} height="360px" />
        <p className="text-sm text-muted-foreground">
          {field.ndvi !== null && field.observedOn
            ? <>{ar ? "آخر قيمة NDVI في سجل الحقل" : "Latest NDVI in the field history"} · <bdi>{field.ndvi.toFixed(3)}</bdi> · <time dateTime={field.observedOn}>{new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(field.observedOn))}</time></>
            : (ar ? "لا توجد قراءة NDVI مؤرخة في سجل هذا الحقل." : "This field has no dated NDVI reading on record.")}
        </p>
        <div className="flex flex-wrap gap-4 text-sm">
          <Link className="text-primary underline" href={'/dashboard/fields/observations?kind=optical&field_id=' + encodeURIComponent(field.id)}>
            {ar ? "تحليل صور Sentinel ومقارنة التواريخ" : "Analyze Sentinel imagery and compare dates"}
          </Link>
          <Link className="text-primary underline" href={'/dashboard/fields/' + encodeURIComponent(field.id)}>
            {ar ? "سجل الحقل" : "Field record"}
          </Link>
        </div>
      </> : <Link className="text-primary underline" href="/dashboard/fields/new">{ar ? "أضف حقلًا لعرض الرصد" : "Add a field to view its observations"}</Link>}
    </CardContent>
  </Card>
}
