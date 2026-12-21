"use client"

import { useEffect, useState } from "react"
import { Cloud } from "lucide-react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useTranslation } from "@/lib/i18n/use-language"

interface WeatherWidgetProps { latitude?: number; longitude?: number; locationName?: string }
interface Reading { temp: number; humidity?: number; wind_speed?: number; condition?: string }

export function WeatherWidget({ latitude, longitude, locationName }: WeatherWidgetProps) {
  const { language } = useTranslation()
  const ar = language === "ar"
  const [reading, setReading] = useState<Reading | null>(null)
  const [loading, setLoading] = useState(true)
  const hasLocation = Number.isFinite(latitude) && Number.isFinite(longitude)
  useEffect(() => {
    const controller = new AbortController()
    setReading(null)
    if (!hasLocation) { setLoading(false); return }
    setLoading(true)
    const query = new URLSearchParams({ lang: language })
    query.set("lat", String(latitude))
    query.set("lon", String(longitude))
    async function load() {
      try {
        const res = await fetch("/api/weather?" + query, { signal: controller.signal })
        if (!res.ok) return
        const data = await res.json()
        if (!controller.signal.aborted && Number.isFinite(data.current?.temp)) setReading(data.current)
      } catch {
        // The empty state below keeps unavailable observations out of the card.
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void load()
    return () => controller.abort()
  }, [latitude, longitude, hasLocation, language])

  const place = hasLocation ? locationName || (ar ? "موقع الحقل" : "Field location") : ar ? "اختر موقعًا" : "Choose a location"
  return (
    <Card className="glass-card border-primary/20 shadow-3d">
      <CardHeader><CardTitle className="flex items-center gap-2"><Cloud className="h-5 w-5 text-primary" />{ar ? "الطقس" : "Weather"} · {place}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div aria-live="polite">
          {reading ? <>
            <p className="text-4xl font-bold" dir="ltr">{Math.round(reading.temp)} °C</p>
            <p className="mt-1 text-muted-foreground">{reading.condition}</p>
            <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
              <div><dt>{ar ? "الرطوبة" : "Humidity"}</dt><dd>{Number.isFinite(reading.humidity) ? reading.humidity + "%" : "—"}</dd></div>
              <div><dt>{ar ? "الرياح" : "Wind"}</dt><dd>{Number.isFinite(reading.wind_speed) ? Math.round(reading.wind_speed! * 3.6) + (ar ? " كم/س" : " km/h") : "—"}</dd></div>
            </dl>
          </> : <p className="text-sm text-muted-foreground">{!hasLocation ? (ar ? "احفظ حدود أول حقل لعرض طقسه هنا." : "Save a field boundary to see its weather here.") : loading ? (ar ? "جارٍ تحميل الطقس…" : "Loading weather…") : (ar ? "لا تتوفر قراءة جوية مؤرّخة لهذا الحقل الآن." : "A current weather observation is unavailable for this field.")}</p>}
        </div>
        <Link href="/dashboard/weather" className="inline-block text-sm font-medium text-primary underline">{ar ? "عرض توقعات الطقس" : "View weather forecast"}</Link>
      </CardContent>
    </Card>
  )
}
