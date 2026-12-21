"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { usePageField } from "@/components/dashboard/field-navigation"
import { observationHref, withFieldId } from "@/lib/domain/field-tools"
import { useTranslation } from "@/lib/i18n/use-language"

type Farm = { name: string; total_area_ha: number | null; location?: string; description?: string; latitude?: number; longitude?: number }
type Field = { id: string; name: string; crop_type?: string; area_ha: number | null }

export default function FarmDetailsPage() {
  const id = useParams<{ id: string }>()?.id
  const { language } = useTranslation()
  const ar = language === "ar"
  const [data, setData] = useState<{ farm: Farm; fields: Field[] } | null>(null)
  const [failed, setFailed] = useState(false)
  usePageField(data?.fields.length === 1 ? data.fields[0].id : null)
  useEffect(() => {
    if (!id) return
    const endpoint = "/api/farms/" + encodeURIComponent(id)
    const abort = new AbortController()
    setData(null)
    setFailed(false)
    async function load() {
      const r = await fetch(endpoint, { signal: abort.signal, cache: "no-store" })
      if (!r.ok) throw Error()
      const value = await r.json()
      if (!abort.signal.aborted) setData(value)
    }
    load().catch(() => { if (!abort.signal.aborted) setFailed(true) })
    return () => abort.abort()
  }, [id])
  if (failed) return <p role="alert">{ar ? "تعذّر فتح المزرعة." : "Could not load the farm."}</p>
  if (!id || !data) return <p role="status">{ar ? "جارٍ تحميل المزرعة…" : "Loading farm…"}</p>
  const { farm, fields } = data
  const area = (ha: number) => new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(ha) + (ar ? " هكتار" : " ha")
  return <div className="space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-bold">{farm.name}</h1>
      <Button asChild><Link href={"/dashboard/fields/new?farm_id=" + encodeURIComponent(id)}>{ar ? "أضف حقلًا" : "Add a field"}</Link></Button>
    </header>
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{ar ? "حقول المزرعة" : "Farm fields"}</h2>
      {fields.length ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {fields.map(field => <Card key={field.id} className="gap-1 p-4">
          <h3 className="text-lg font-semibold"><Link className="underline-offset-4 hover:underline" href={'/dashboard/fields/' + field.id}>{field.name}</Link></h3>
          <p className="text-sm text-muted-foreground">{[field.crop_type, field.area_ha == null ? "" : area(field.area_ha)].filter(Boolean).join(" · ")}</p>
          <div className="flex flex-wrap gap-x-4">
            <Link className="field-action" href={withFieldId("/dashboard/fields/map", field.id)}>{ar ? "خريطة الحقل" : "Field map"}</Link>
            <Link className="field-action" href={observationHref("history", field.id)}>{ar ? "قراءات الحقل" : "Field readings"}</Link>
          </div>
        </Card>)}
      </div> : <p className="text-muted-foreground">{ar ? "لم يُضف أي حقل إلى هذه المزرعة بعد." : "This farm has no fields yet."}</p>}
    </section>
    <div className="space-y-1 text-sm text-muted-foreground">
      {farm.total_area_ha != null && <p>{ar ? "مساحة المزرعة" : "Farm area"} · {area(farm.total_area_ha)}</p>}
      {farm.location && <p>{farm.location}</p>}
      {farm.latitude != null && farm.longitude != null && <p><bdi>{farm.latitude}, {farm.longitude}</bdi></p>}
      {farm.description && <p>{farm.description}</p>}
    </div>
    <Link className="field-action" href="/dashboard/farms">{ar ? "كل المزارع" : "All farms"}</Link>
  </div>
}
