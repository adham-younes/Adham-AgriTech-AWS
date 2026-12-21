import Link from "next/link"
import { Card } from "@/components/ui/card"
import { observationHref, withFieldId } from "@/lib/domain/field-tools"

interface ProfessionalFieldCardProps {
  field: {
    id: string
    name: string
    area_ha?: number | null
    area?: number | null
    crop_type?: string | null
    soil_type?: string | null
    latitude?: number | null
    longitude?: number | null
    last_ndvi?: number | null
    ndvi_score?: number | null
    last_moisture?: number | null
    moisture_index?: number | null
    last_temperature?: number | null
    last_reading_at?: string | null
    farms?: {
      name: string
      latitude?: number
      longitude?: number
    }
  }
  metrics?: {
    ndvi?: { latest: number | null; date: string | null; mapUrl?: string | null }
    chlorophyll?: { latest: number | null; date: string | null; mapUrl?: string | null }
    moisture?: { latest: number | null; date: string | null }
    temperature?: { latest: number | null; date: string | null }
    weather?: { latest: { temperature?: number | null; humidity?: number | null; condition?: string | null } }
    evi?: { latest: number | null; date: string | null }
    nri?: { latest: number | null; date: string | null }
    dswi?: { latest: number | null; date: string | null }
    ndwi?: { latest: number | null; date: string | null }
  }
  lang?: "ar" | "en"
}

export function ProfessionalFieldCard({
  field,
  metrics,
  lang = "ar"
}: ProfessionalFieldCardProps) {
  const ar = lang === "ar"
  const number = new Intl.NumberFormat(lang, { maximumFractionDigits: 2 })
  const ha = field.area_ha ?? (field.area == null ? null : field.area * 0.42)
  const values = [
    { name: "NDVI", value: metrics?.ndvi?.latest ?? field.last_ndvi ?? field.ndvi_score, date: metrics?.ndvi?.date ?? field.last_reading_at },
    { name: "EVI", value: metrics?.evi?.latest, date: metrics?.evi?.date },
  ]
  const weather = metrics?.weather?.latest
  return <Card className="gap-2 p-4">
    <h2 className="text-lg font-semibold"><Link href={'/dashboard/fields/' + encodeURIComponent(field.id)}>{field.name}</Link></h2>
    <p className="text-sm text-muted-foreground">{[field.farms?.name, field.crop_type, ha == null ? null : number.format(ha) + (ar ? " هكتار" : " ha")].filter(Boolean).join(" · ")}</p>
    <div className="flex flex-wrap gap-x-4">
      <Link className="field-action" href={withFieldId("/dashboard/fields/map", field.id)}>{ar ? "خريطة الحقل" : "Field map"}</Link>
      <Link className="field-action" href={observationHref("history", field.id)}>{ar ? "قراءات الحقل" : "Field readings"}</Link>
    </div>
    {values.map(({ name, value, date }) => value != null && Number.isFinite(value) ?
      <p className="flex flex-wrap items-baseline gap-2 text-sm" key={name}><bdi>{name} {number.format(value)}</bdi>
        {date && <time className="text-muted-foreground" dateTime={date}><bdi>{date.slice(0,10)}</bdi></time>}
      </p> : null)}
    {weather && <p className="text-sm text-muted-foreground">{[weather.condition, weather.temperature == null ? null : number.format(weather.temperature) + " °C", weather.humidity == null ? null : (ar ? "رطوبة الهواء " : "Humidity ") + number.format(weather.humidity) + "%"].filter(Boolean).join(" · ")}</p>}
  </Card>
}
