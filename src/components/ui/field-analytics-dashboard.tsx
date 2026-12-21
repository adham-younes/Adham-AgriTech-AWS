"use client"

import { Card } from "@/components/ui/card"
import { AdvancedIndexMap } from "@/components/ui/advanced-index-map"
import {
  advancedIndices, fieldIndices, indexLabel, measured, measuredCount, primaryIndices,
  type FieldIndex, type FieldLanguage, type FieldReadings,
} from "@/lib/field-readings"

interface FieldAnalyticsDashboardProps {
  fieldData: FieldReadings
  mapUrls?: Partial<Record<FieldIndex, string | null>>
  timestamp?: string | null
  lang?: FieldLanguage
}

export function FieldAnalyticsDashboard({ fieldData, mapUrls, timestamp, lang = "ar" }: FieldAnalyticsDashboardProps) {
  const ar = lang === "ar"
  const count = measuredCount(fieldData)
  const date = timestamp && Number.isFinite(Date.parse(timestamp)) ? new Date(timestamp) : null
  const groups = [
    { name: ar ? "المؤشرات الأساسية" : "Primary indices", keys: primaryIndices },
    { name: ar ? "المؤشرات المتقدمة" : "Advanced indices", keys: advancedIndices },
  ]
  return (
    <section className="space-y-5">
      <Card className="gap-2 p-5">
        <h2 className="text-xl font-semibold text-foreground">{ar ? "قياسات الحقل" : "Field measurements"}</h2>
        <p className="text-sm text-muted-foreground">
          {ar ? "مؤشرات لها قراءة رقمية" : "Indices with a numeric reading"}{" "}
          <bdi dir="ltr" className="font-medium tabular-nums text-foreground">{count} / {fieldIndices.length}</bdi>
        </p>
        {date && <p className="text-sm text-muted-foreground">
          {ar ? "التاريخ المرجعي" : "Reference date"}{" "}<time dateTime={date.toISOString()}>{date.toLocaleDateString(ar ? "ar-EG" : "en-US", { timeZone: "UTC" })}</time>
        </p>}
      </Card>
      {groups.map(({ name, keys }) => {
        const available = keys.filter(index => measured(fieldData[index]) || mapUrls?.[index])
        const missing = keys.filter(index => !available.includes(index))
        return <section key={name} className="space-y-3">
          <h3 className="text-lg font-semibold text-foreground">{name}</h3>
          {available.length > 0 && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {available.map(index => <AdvancedIndexMap key={index} index={index} value={fieldData[index]} mapUrl={mapUrls?.[index]} lang={lang} />)}
          </div>}
          {missing.length > 0 && <p className="text-sm leading-relaxed text-muted-foreground">
            {ar ? "لا تتوفر بيانات لهذه المؤشرات" : "Unavailable indices"} — {missing.map(index => indexLabel(index, lang)).join(ar ? "، " : ", ")}
          </p>}
        </section>
      })}
    </section>
  )
}
