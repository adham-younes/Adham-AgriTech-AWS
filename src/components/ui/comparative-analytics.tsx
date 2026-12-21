"use client"

import dynamic from "next/dynamic"
import { useState } from "react"
import { Card } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  chronologicalReadings, indexLabel, measured, percentageChange, primaryIndices, reading,
  type DatedReadings, type FieldLanguage, type FieldReadings,
} from "@/lib/field-readings"

const FieldTrendCharts = dynamic(() => import("@/components/ui/field-trend-charts"), { ssr: false })

interface ComparativeAnalyticsProps {
  fieldData: {
    current: FieldReadings
    historical: DatedReadings[]
    comparison?: { region_avg?: FieldReadings; previous_year?: FieldReadings }
  }
  weatherData?: {
    current: { temperature?: number | null; humidity?: number | null; precipitation?: number | null; wind_speed?: number | null }
    forecast: { date: string; temperature?: number | null; precipitation?: number | null; condition?: string }[]
  }
  lang?: FieldLanguage
}

export function ComparativeAnalytics({ fieldData, weatherData, lang = "ar" }: ComparativeAnalyticsProps) {
  const ar = lang === "ar"
  const [tab, setTab] = useState("overview")
  const current = fieldData.current
  const missing = ar ? "لا توجد قراءة" : "No reading"
  const temperature = weatherData?.current.temperature
  const humidity = weatherData?.current.humidity
  const tabs = [
    ["overview", ar ? "نظرة عامة" : "Overview"],
    ["trends", ar ? "الاتجاهات الزمنية" : "Trends"],
    ["comparison", ar ? "المقارنات" : "Comparisons"],
    ["recommendations", ar ? "المتابعة" : "Follow-up"],
  ]
  const references = [
    { label: ar ? "متوسط المنطقة" : "Regional average", data: fieldData.comparison?.region_avg, yearly: false },
    { label: ar ? "العام الماضي" : "Previous year", data: fieldData.comparison?.previous_year, yearly: true },
  ]
  const history = tab === "trends" ? chronologicalReadings(fieldData.historical) : []
  const forecasts = (weatherData?.forecast ?? []).filter(day =>
    Number.isFinite(Date.parse(day.date)) && (measured(day.temperature) || measured(day.precipitation) || day.condition?.trim())
  )
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold text-foreground">{ar ? "تحليل قياسات الحقل" : "Field measurement analysis"}</h2>
      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 md:grid-cols-4">
          {tabs.map(([id, label]) => <TabsTrigger key={id} value={id}>{label}</TabsTrigger>)}
        </TabsList>
        <TabsContent value="overview" className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {primaryIndices.map(index => <Card className="min-w-0 gap-2 p-4" key={index}>
            <h3 className="text-sm font-medium text-muted-foreground">{indexLabel(index, lang)}</h3>
            {measured(current[index]) ? <bdi dir="ltr" className="w-fit text-2xl font-semibold tabular-nums">{reading(current[index], index === "moisture" ? "%" : "")}</bdi> : <p>{missing}</p>}
          </Card>)}
          <Card className="gap-2 p-4">
            <h3 className="text-sm font-medium text-muted-foreground">{ar ? "درجة الحرارة" : "Temperature"}</h3>
            {measured(temperature) ? <bdi dir="ltr" className="w-fit text-2xl font-semibold tabular-nums">{reading(temperature, " °C", 1)}</bdi> : <p>{missing}</p>}
            {measured(humidity) && <p className="text-xs text-muted-foreground">{ar ? "الرطوبة النسبية" : "Relative humidity"} <bdi dir="ltr">{reading(humidity, "%", 1)}</bdi></p>}
          </Card>
        </TabsContent>
        <TabsContent value="trends" className="mt-4">
          {tab === "trends" && (history.length > 0 ? <FieldTrendCharts rows={history} lang={lang} /> :
            <p className="text-sm text-muted-foreground">{ar ? "لا تتوفر قراءات مؤرخة لعرضها." : "No dated readings are available."}</p>)}
        </TabsContent>
        <TabsContent value="comparison" className="mt-4 grid gap-4 lg:grid-cols-2">
          {references.map(({ label, data, yearly }) => <Card key={label} className="min-w-0 gap-3 p-4">
            <h3 className="font-semibold">{label}</h3>
            {primaryIndices.some(index => measured(current[index]) && measured(data?.[index])) ? (
              <dl className="divide-y divide-border">
                {primaryIndices.map(index => {
                  const now = current[index], reference = data?.[index]
                  const change = yearly ? percentageChange(now, reference) : null
                  const unit = index === "moisture" ? "%" : ""
                  return <div key={index} className="py-2 text-sm">
                    <dt className="font-medium">{indexLabel(index, lang)}</dt>
                    {measured(now) && measured(reference) ? <dd className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
                      <span>{ar ? "الحالي" : "Current"} <bdi dir="ltr">{reading(now, unit)}</bdi></span>
                      <span>{label} <bdi dir="ltr">{reading(reference, unit)}</bdi></span>
                      {change !== null && <span>{ar ? "التغير" : "Change"} <bdi dir="ltr">{change > 0 ? "+" : ""}{reading(change, "%", 1)}</bdi></span>}
                    </dd> : <dd className="text-muted-foreground">{ar ? "المقارنة غير متاحة" : "Comparison unavailable"}</dd>}
                  </div>
                })}
              </dl>
            ) : <p className="text-sm text-muted-foreground">{ar ? "لا تتوفر قراءتان متطابقتا المؤشر لهذه المقارنة." : "No matching current and reference readings are available."}</p>}
          </Card>)}
        </TabsContent>
        <TabsContent value="recommendations" className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card className="gap-2 p-4">
            <h3 className="font-semibold">{ar ? "متابعة الري" : "Irrigation follow-up"}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{measured(current.moisture)
              ? (ar ? "قارِن قراءة الرطوبة بحد الري المعتمد لهذا الحقل وبمرحلة نمو المحصول قبل تحديد موعد الري." : "Compare the moisture reading with this field’s irrigation threshold and crop growth stage before scheduling irrigation.")
              : (ar ? "أضف قراءة رطوبة وتحقّق من حد الري المعتمد لهذا الحقل لتقييم احتياج المحصول." : "Add a moisture reading and check this field’s irrigation threshold to assess irrigation needs.")}</p>
            {forecasts.slice(0, 3).map((day, i) => <p key={`${day.date}-${i}`} className="flex flex-wrap justify-between gap-2 text-sm">
              <time dateTime={day.date}>{new Date(day.date).toLocaleDateString(ar ? "ar-EG" : "en-US", { timeZone: "UTC" })}</time>
              {measured(day.temperature) && <bdi dir="ltr">{reading(day.temperature, " °C", 1)}</bdi>}
              {measured(day.precipitation) && <span>{ar ? "الأمطار" : "Rain"} <bdi dir="ltr">{reading(day.precipitation, " mm", 1)}</bdi></span>}
              {day.condition && <span>{day.condition}</span>}
            </p>)}
          </Card>
          <Card className="gap-2 p-4">
            <h3 className="font-semibold">{ar ? "الفحص الميداني للمحصول" : "Crop scouting"}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">{ar ? "لتقييم مخاطر المرض، سجّل الأعراض التي لاحظتها في الحقل وتاريخها والمحصول المصاب." : "To assess disease risk, record the symptoms observed in the field, their date, and the affected crop."}</p>
          </Card>
        </TabsContent>
      </Tabs>
    </section>
  )
}
