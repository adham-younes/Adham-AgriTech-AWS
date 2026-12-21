"use client"

import { usePageField } from "@/components/dashboard/field-navigation"
import { useEffect, useState } from "react"
import Link from "next/link"
import { HistoricalEt0Picker } from "@/components/field-observations/historical-et0-picker"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useTranslation } from "@/lib/i18n/use-language"
import { dailyCropWater } from "@/lib/geospatial/crop-water-budget"

type Field = { id: string; name: string; area_ha: number | null }
const inputs = [
  ["referenceMm", "البخر والنتح المرجعي ET₀ (مم/يوم)", "Reference ET₀ (mm/day)"],
  ["cropCoefficient", "معامل المحصول Kc لمرحلة النمو", "Crop coefficient Kc for this growth stage"],
  ["effectiveRainMm", "المطر الفعّال الواصل للجذور (مم)", "Effective rainfall reaching the roots (mm)"],
  ["effectiveIrrigationMm", "ماء الري الواصل للجذور (مم)", "Effective irrigation reaching the roots (mm)"],
] as const
const empty = { referenceMm: "", cropCoefficient: "", effectiveRainMm: "", effectiveIrrigationMm: "" }

export default function WaterPlanner() {
  const { language } = useTranslation()
  const ar = language === "ar"
  const [fields, setFields] = useState<Field[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [fieldId, setFieldId] = useState("")
  const [date, setDate] = useState("")
  const [values, setValues] = useState(empty)
  const [out, setOut] = useState<ReturnType<typeof dailyCropWater> | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    const abort = new AbortController()
    fetch("/api/fields", { signal: abort.signal, cache: "no-store" })
      .then(async res => {
        if (!res.ok) throw Error()
        const data = await res.json()
        if (!Array.isArray(data.fields)) throw Error()
        setFields(data.fields)
        const id = new URLSearchParams(window.location.search).get("field_id")
        if (data.fields.some((f: Field) => id === f.id)) setFieldId(id!)
      })
      .catch(() => {
        if (!abort.signal.aborted) setFailed(true)
      })
    return () => abort.abort()
  }, [])
  const field = fields?.find(f => f.id === fieldId)
  usePageField(fields ? field?.id ?? null : undefined)
  const weather =
    "/dashboard/fields/observations?kind=weather" +
    (field ? "&field_id=" + encodeURIComponent(field.id) : "")
  const format = (n: number) => new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(n)
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">
          {ar ? "ميزانية مياه المحصول اليومية" : "Daily crop water budget"}
        </h1>
        <p className="leading-7 text-muted-foreground">
          {ar
            ? "قارن استهلاك المحصول القياسي بالمطر والري اللذين وصلا إلى الجذور في اليوم نفسه. اختر معامل المحصول حسب مرحلة نموه والظروف المحلية."
            : "Compare standard crop water use with effective rain and irrigation for the same day. Choose a coefficient for the crop stage and local conditions."}
        </p>
      </header>
      {failed ? (
        <p role="alert">{ar ? "تعذّر تحميل حقول مساحة العمل." : "Workspace fields could not be loaded."}</p>
      ) : fields === null ? (
        <p role="status">{ar ? "جارٍ تحميل الحقول…" : "Loading fields…"}</p>
      ) : fields.length === 0 ? (
        <Link
          className="inline-flex min-h-11 items-center text-primary underline"
          href="/dashboard/fields/new"
        >
          {ar ? "أضف حقلك لبدء الحساب" : "Add your first field to calculate a budget"}
        </Link>
      ) : (
        <form
          className="grid gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2"
          onChange={() => {
            setOut(null)
            setError(false)
          }}
          onSubmit={e => {
            e.preventDefault()
            if (!field) return
            try {
              setOut(
                dailyCropWater(
                  {
                    referenceMm: Number(values.referenceMm),
                    cropCoefficient: Number(values.cropCoefficient),
                    effectiveRainMm: Number(values.effectiveRainMm),
                    effectiveIrrigationMm: Number(values.effectiveIrrigationMm),
                  },
                  field.area_ha
                )
              )
            } catch {
              setError(true)
            }
          }}
        >
          <label className="grid gap-2">
            {ar ? "الحقل" : "Field"}
            <select
              required
              value={fieldId}
              className="min-h-11 rounded-md border bg-background px-3"
              onChange={e => {
                setFieldId(e.target.value)
                setValues(empty)
              }}
            >
              <option value="">{ar ? "اختر حقلًا" : "Choose a field"}</option>
              {fields.map(f => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-2">
            {ar ? "تاريخ القياس المحلي" : "Local measurement date"}
            <Input type="date" required value={date} onChange={e => setDate(e.target.value)} />
          </label>
          {field && (
            <HistoricalEt0Picker
              key={field.id}
              fieldId={field.id}
              ar={ar}
              onPick={day => {
                setDate(day.date)
                setValues(previous => ({ ...previous, referenceMm: String(day.et0EstimateMm) }))
                setOut(null)
                setError(false)
              }}
            />
          )}
          {inputs.map(([key, a, b]) => (
            <label key={key} className="grid gap-2">
              {ar ? a : b}
              <Input
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                required
                value={values[key]}
                onChange={e => setValues({ ...values, [key]: e.target.value })}
              />
            </label>
          ))}
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
            <Button type="submit">{ar ? "احسب ميزانية اليوم" : "Calculate daily budget"}</Button>
            <Link href={weather} className="text-primary underline">
              {ar ? "فتح سجل الطقس للحقل" : "Open field weather records"}
            </Link>
          </div>
        </form>
      )}
      {error && <p role="alert">{ar ? "تحقق من القيم الرقمية." : "Check the numeric inputs."}</p>}
      {out && field && (
        <section aria-live="polite" className="space-y-3 rounded-xl border bg-card p-5">
          <h2 className="text-xl font-semibold">
            {field.name} · <bdi>{date}</bdi>
          </h2>
          <p>
            {ar ? "استهلاك المحصول القياسي" : "Standard crop demand"} ·{" "}
            <strong>{format(out.cropDemandMm)} mm</strong>
          </p>
          <p>
            {out.balanceMm < 0
              ? ar
                ? "نقص المدخلات عن الاستهلاك"
                : "Daily inputs below demand"
              : out.balanceMm > 0
                ? ar
                  ? "زيادة المدخلات عن الاستهلاك"
                  : "Daily inputs above demand"
                : ar
                  ? "توازن مدخلات اليوم واستهلاكه"
                  : "Daily inputs match demand"}{" "}
            · <strong>{format(Math.abs(out.balanceMm))} mm</strong>
            {out.volumeM3 !== null && <> · {format(Math.abs(out.volumeM3))} m³</>}
          </p>
          <p className="text-sm text-muted-foreground">{ar ? "قبل تحديد مدة الري، افحص رطوبة التربة عند الجذور وراجع تصرّف شبكة الري." : "Check moisture at root depth and your system’s flow rate before setting an irrigation time."}</p>
        </section>
      )}

    </div>
  )
}
