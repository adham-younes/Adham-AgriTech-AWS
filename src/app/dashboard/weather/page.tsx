"use client"

import { usePageField } from "@/components/dashboard/field-navigation"
import { useEffect, useState } from "react"
import { observationHref } from "@/lib/domain/field-tools"
import Link from "next/link"
import { MapPin } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useTranslation } from "@/lib/i18n/use-language"

type Day = {
  date: string
  temp_min: number
  temp_max: number
  precipitation_mm: number | null
  partial: boolean
}
type Weather = {
  source: string
  observedAt: string
  current: { temp: number; condition: string | null; humidity: number | null; wind_speed: number | null }
  forecast: Day[]
}

export default function WeatherPage() {
  const { language } = useTranslation()
  const ar = language === "ar"
  type Field = { id: string; name: string; centroid_lat: number | null; centroid_lng: number | null }
  const [fields, setFields] = useState<Field[]>([])
  const [fieldsStatus, setFieldsStatus] = useState<"loading" | "ready" | "error">("loading")
  const [fieldId, setFieldId] = useState("")
  useEffect(() => {
    const controller = new AbortController()
    fetch("/api/fields", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw Error("fields")
        const body = await response.json()
        if (!controller.signal.aborted) {
          const rows: Field[] = body.fields ?? []
          setFields(rows)
          const requested = new URLSearchParams(location.search).get("field_id")
          const field = requested ? rows.find(row => row.id === requested) : rows.length === 1 ? rows[0] : undefined
          if (field && field.centroid_lat != null && field.centroid_lng != null) {
            setFieldId(field.id)
            setQuery(new URLSearchParams({lat: String(field.centroid_lat), lon: String(field.centroid_lng)}).toString())
          }
          setFieldsStatus("ready")
        }
      }).catch(() => { if (!controller.signal.aborted) setFieldsStatus("error") })
    return () => controller.abort()
  }, [])
  usePageField(fieldId)
  const [query, setQuery] = useState("")
  const [data, setData] = useState<Weather | null>(null)
  const [problem, setProblem] = useState<"location" | "unavailable" | null>(null)
  const [busy, setBusy] = useState(false)
  const [locating, setLocating] = useState(false)
  useEffect(() => {
    if (!query) return
    const controller = new AbortController()
    setBusy(true)
    setData(null)
    setProblem(null)
    const params = new URLSearchParams(query)
    params.set("lang", language)
    void fetch("/api/weather?" + params, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) {
          if (!controller.signal.aborted) setProblem("unavailable")
          return
        }
        const weather: Weather = await response.json()
        if (!controller.signal.aborted) setData(weather)
      })
      .catch(() => {
        if (!controller.signal.aborted) setProblem("unavailable")
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false)
      })
    return () => controller.abort()
  }, [query, language])

  function locate() {
    if (!navigator.geolocation) {
      setProblem("location")
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      position => {
        setQuery(
          new URLSearchParams({
            lat: String(position.coords.latitude),
            lon: String(position.coords.longitude),
          }).toString()
        )
        setFieldId("")
        setLocating(false)
        setProblem(null)
      },
      () => {
        setLocating(false)
        setProblem("location")
      },
      { timeout: 9000, maximumAge: 60000 }
    )
  }
  const fmt = new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone: "UTC" })
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold">{ar ? "الطقس" : "Weather"}</h1>

        <Link
          className="inline-flex min-h-11 items-center text-primary underline"
          href={observationHref("weather", fieldId)}
        >
          {ar ? "راجع طقس الحقل عبر الموسم" : "Review historical field weather"}
        </Link>
      </header>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid min-w-0 flex-1 gap-2 text-sm">
          {ar ? "الحقل" : "Field"}
          <select value={fieldId} disabled={locating || fieldsStatus !== "ready" || !fields.length}
            className="min-h-11 rounded-md border border-input bg-background px-3"
            onChange={event => {
              const field = fields.find(item => item.id === event.target.value)
              setFieldId(field?.id ?? "")
              setData(null)
              setProblem(null)
              setBusy(false)
              setQuery(field && field.centroid_lat != null && field.centroid_lng != null
                ? new URLSearchParams({ lat: String(field.centroid_lat), lon: String(field.centroid_lng) }).toString() : "")
            }}>
            <option value="">{ar ? "اختر حقلًا محفوظًا" : "Choose a saved field"}</option>
            {fields.map(field => <option key={field.id} value={field.id}
              disabled={field.centroid_lat == null || field.centroid_lng == null}>{field.name}</option>)}
          </select>
        </label>
        <Button type="button" variant="outline" disabled={locating} onClick={locate}>
          <MapPin aria-hidden="true" />{ar ? "استخدم موقعي" : "Use my location"}
        </Button>
      </div>
      {fieldsStatus === "error" && <p role="alert">{ar ? "تعذر تحميل قائمة الحقول." : "Your field list could not be loaded."}</p>}
      {fieldsStatus === "ready" && !fields.length && <Link href="/dashboard/fields/new" className="text-primary underline">{ar ? "أضف أول حقل بحدوده" : "Add your first field boundary"}</Link>}
      {busy && <p role="status">{ar ? "جارٍ جلب التوقعات…" : "Loading forecast…"}</p>}
      {problem && (
        <p role="alert">
          {problem === "location"
            ? (ar ? "لم يتوفر موقع الجهاز. اختر حقلًا محفوظًا." : "Device location is unavailable. Choose a saved field.")
            : (ar ? "تعذّر جلب التوقعات من المصدر." : "The weather provider is unavailable.")}
        </p>
      )}
      {data && (
        <>
          <Card className="gap-2 p-5">
            <h2 className="text-xl font-semibold">
              {fields.find(field => field.id === fieldId)?.name ?? (ar ? "موقع الجهاز" : "Device location")}
            </h2>
            <p className="text-4xl font-semibold" dir="ltr">
              <bdi>{data.current.temp} °C</bdi>
            </p>
            <p>{data.current.condition}</p>
            <p className="text-sm text-muted-foreground">
              {ar ? "رصد جوي" : "Weather observation"} ·{" "}
              <time dateTime={data.observedAt}>
                {new Date(data.observedAt).toLocaleString(language, {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "UTC",
                })}{" "}
                UTC
              </time>
            </p>
          </Card>
          <h2 className="text-xl font-semibold">{ar ? "توقعات الأيام المقبلة" : "Daily forecast"}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.forecast.map(day => (
              <Card key={day.date} className="gap-2 p-4">
                <time className="font-semibold" dateTime={day.date}>
                  {fmt.format(new Date(day.date + "T00:00:00Z"))}
                </time>
                <p>
                  <bdi dir="ltr">
                    {day.temp_min} – {day.temp_max} °C
                  </bdi>
                </p>
                {day.precipitation_mm != null && (
                  <p>
                    {ar ? "هطول متوقع" : "Forecast rainfall"} ·{" "}
                    <bdi dir="ltr">{day.precipitation_mm.toFixed(1)} mm</bdi>
                  </p>
                )}
                {day.partial && (
                  <p className="text-xs text-muted-foreground">
                    {ar ? "تغطية جزئية لليوم المحلي" : "Partial local day"}
                  </p>
                )}
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
