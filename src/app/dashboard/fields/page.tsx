"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Plus, Loader2 } from "lucide-react"
import Link from "next/link"
import { useTranslation } from "@/lib/i18n/use-language"
import { ProfessionalFieldCard } from "@/components/ui/professional-field-card"
import { WorkspaceFieldMap } from "@/components/maps/workspace-field-map"
import { useSearchParams } from "next/navigation"

export default function FieldsPage() {
  const farmId = useSearchParams()?.get("farm_id") ?? null
  return <FieldList key={farmId ?? ""} farmId={farmId} />
}

function FieldList({ farmId }: { farmId: string | null }) {
  const { language: lang } = useTranslation()
  const [fields, setFields] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [fieldMetrics, setFieldMetrics] = useState<Record<string, any>>({})

  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const options = { signal: controller.signal, cache: 'no-store' as const }
    async function load() {
      setLoading(true)
      setLoadError(false)
      setFieldMetrics({})
      try {
        const endpoint = farmId ? "/api/fields?farm_id=" + encodeURIComponent(farmId) : "/api/fields"
        const response = await fetch(endpoint, options)
        if (!response.ok) throw new Error("Field list unavailable")
        const { fields: rows } = await response.json()
        if (!Array.isArray(rows)) throw new Error("Invalid field list")
        if (controller.signal.aborted) return
        setFields(rows)
        setLoading(false)
        const entries = await Promise.all(rows.map(async (field: { id: string }) => {
          try {
            const result = await fetch("/api/fields/" + encodeURIComponent(field.id) + "/metrics", options)
            if (result.ok) return [field.id, await result.json()] as const
          } catch { /* Keep the field accessible while readings are unavailable. */ }
          return null
        }))
        if (!controller.signal.aborted) setFieldMetrics(Object.fromEntries(entries.filter(entry => entry !== null)))
      } catch {
        if (!controller.signal.aborted) {
          setLoadError(true)
          setFields([])
          setLoading(false)
        }
      }
    }
    void load()
    return () => controller.abort()
  }, [farmId])

  const ar = lang === "ar"
  const newField = "/dashboard/fields/new" + (farmId ? "?farm_id=" + encodeURIComponent(farmId) : "")
  if (loadError) return <p role="alert">{lang === "ar" ? "تعذر تحميل الحقول." : "Could not load fields."}</p>


  return (
    <div className="space-y-6 min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">{ar ? "الحقول" : "Fields"}</h1>
        <Button asChild><Link href={newField}><Plus aria-hidden="true" />{ar ? "أضف حقلًا" : "Add a field"}</Link></Button>
      </header>
      {fields.length > 0 && <WorkspaceFieldMap fields={fields} lang={lang} />}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : fields.length === 0 ? (
        <p className="text-muted-foreground">{ar ? "لم تُضف حقول بعد. ارسم حدود أول حقل لتظهر أرضك على الخريطة." : "Draw your first field boundary to see your land on the map."}</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {fields.map((field) => (
            <ProfessionalFieldCard
              key={field.id}
              field={field}
              metrics={fieldMetrics[field.id] || null}
              lang={lang}
            />
          ))}
        </div>
      )}
    </div>
  )
}
