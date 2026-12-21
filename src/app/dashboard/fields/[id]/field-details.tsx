"use client"

import { useEffect, useMemo, useState, type ReactNode } from "react"
import { WorkspaceFieldMap } from "@/components/maps/workspace-field-map"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { createBrowserClient } from "@supabase/ssr"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useTranslation } from "@/lib/i18n/use-language"
import { formatDateTimeLocale } from "@/lib/utils/date"
import { getCropByNameOrId, getSoilTypeByNameOrId } from "@/lib/domain/crops"

type ArchivedReading = { date: string; ndvi: number | null; evi: number | null }

function validChronology(value: unknown): value is ArchivedReading {
  if (!value || typeof value !== "object") return false
  const reading = value as Partial<ArchivedReading>
  return typeof reading.date === "string" && Number.isFinite(Date.parse(reading.date))
    && (Number.isFinite(reading.ndvi) || Number.isFinite(reading.evi))
}

export default function FieldDetails({ field, children, unavailable = false, canEdit = false }: { field: any; children?: ReactNode; unavailable?: boolean; canEdit?: boolean }) {
  const { language: lang } = useTranslation()
  const fieldId = field?.id as string | undefined
  const mappedFields = useMemo(() => field ? [field] : [], [field])
  const [cropLabel, setCropLabel] = useState<{ ar?: string | null; en?: string | null } | null>(null)
  const [soilLabel, setSoilLabel] = useState<{ ar?: string | null; en?: string | null } | null>(null)
  const [archive, setArchive] = useState<ArchivedReading[]>([])

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )

  const parseMaybeNumber = (value: unknown) =>
    typeof value === "string"
      ? Number.parseFloat(value)
      : typeof value === "number"
        ? value
        : null

  async function resolveDomainLabels(fieldData: any) {
    try {
      const cropName = typeof fieldData.crop_type === "string" ? fieldData.crop_type.trim() : ""
      const soilName = typeof fieldData.soil_type === "string" ? fieldData.soil_type.trim() : ""

      if (!cropName && !soilName) {
        setCropLabel(null)
        setSoilLabel(null)
        return
      }

      const [crop, soil] = await Promise.all([
        cropName ? getCropByNameOrId(supabase, { name: cropName }) : Promise.resolve(null),
        soilName ? getSoilTypeByNameOrId(supabase, { name: soilName }) : Promise.resolve(null),
      ])

      setCropLabel(crop ? { ar: crop.name_ar, en: crop.name_en } : null)
      setSoilLabel(soil ? { ar: soil.name_ar, en: soil.name_en } : null)
    } catch (error) {
      console.warn("[FieldDetails] Failed to resolve crop/soil labels:", error)
      setCropLabel(null)
      setSoilLabel(null)
    }
  }

  useEffect(() => {
    if (field) void resolveDomainLabels(field)
    // Each field detail is keyed by field ID.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [field])

  useEffect(() => {
    if (!fieldId) return
    const controller = new AbortController()
    async function loadArchive() {
      try {
        const response = await fetch(`/api/fields/${fieldId}/metrics`, { cache: "no-store", signal: controller.signal })
        if (!response.ok) return
        const result = await response.json()
        if (!controller.signal.aborted && result.field?.id === fieldId && Array.isArray(result.timeline)) {
          setArchive(result.timeline.filter(validChronology))
        }
      } catch {
        // Field details and the current verified observation are available independently.
      }
    }
    void loadArchive()
    return () => controller.abort()
  }, [fieldId])

  if (!field) {
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="icon">
          <Link href="/dashboard/fields" aria-label={lang === "ar" ? "رجوع" : "Back"}>
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <p className="text-muted-foreground">{unavailable ? (lang === "ar" ? "تعذّر تحميل بيانات الحقل. أعد المحاولة." : "Could not load this field. Please retry.") : (lang === "ar" ? "لم يتم العثور على هذا الحقل" : "Field not found")}</p>
      </div>
    )
  }

  const areaHa = parseMaybeNumber(field.area_ha)
  const areaFormat = new Intl.NumberFormat(lang, { maximumFractionDigits: 3 })

  const farm = field.farm ?? field.farms ?? null
  const hasNdvi = archive.some(row => Number.isFinite(row.ndvi))
  const hasEvi = archive.some(row => Number.isFinite(row.evi))
  const indexValue = (value: number | null) => typeof value === "number" && Number.isFinite(value)
    ? value.toLocaleString(lang, { maximumFractionDigits: 3 })
    : "—"

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-4">
          <Button asChild variant="ghost" size="icon">
            <Link href="/dashboard/fields" aria-label={lang === "ar" ? "رجوع" : "Back"}>
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div>
            <h1 className="break-words text-3xl font-bold text-foreground">{field.name}</h1>
            {farm?.name && <p className="text-sm text-muted-foreground">{farm.name}</p>}
          </div>
        </div>

      </div>

      <WorkspaceFieldMap detail writable={canEdit} fields={mappedFields} lang={lang} />
      {children}

      {/* معلومات أساسية */}
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        <Card className="p-4 border-border bg-card">
          <p className="text-xs text-muted-foreground">{lang === "ar" ? "المساحة" : "Area"}</p>
          <p className="text-xl font-semibold text-foreground">
            {areaHa == null ? "—" : <>{areaFormat.format(areaHa)} {lang === "ar" ? "هكتار" : "ha"} <small className="block text-sm font-normal">{areaFormat.format(areaHa / 0.42)} {lang === "ar" ? "فدان" : "feddan"}</small></>}
          </p>
          <p className="text-xs text-muted-foreground mt-1">{cropLabel ? cropLabel[lang] : field.crop_type || "--"}</p>
        </Card>

        <Card className="p-4 border-border bg-card">
          <p className="text-xs text-muted-foreground">{lang === "ar" ? "الموقع" : "Location"}</p>
          <p className="text-sm font-mono text-foreground">
            {field.latitude != null && field.longitude != null
              ? `${Number(field.latitude).toFixed(5)}, ${Number(field.longitude).toFixed(5)}`
              : "--"}
          </p>
          {farm?.location && <p className="text-xs text-muted-foreground mt-1">{farm.location}</p>}
        </Card>

        <Card className="p-4 border-border bg-card">
          <p className="text-xs text-muted-foreground">{lang === "ar" ? "نوع التربة" : "Soil type"}</p>
          <p className="text-lg font-semibold text-foreground">{soilLabel ? soilLabel[lang] : field.soil_type || "--"}</p>
        </Card>
      </div>

      {archive.length > 0 && (
        <Card className="space-y-3 border-border bg-card p-5">
          <h2 className="text-lg font-semibold">{lang === "ar" ? "سجل مؤشرات الغطاء النباتي" : "Vegetation readings in the field log"}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border text-muted-foreground">
                <th scope="col" className="p-2 text-start">{lang === "ar" ? "تاريخ الرصد" : "Observation date"}</th>
                {hasNdvi && <th scope="col" className="p-2 text-start">NDVI</th>}
                {hasEvi && <th scope="col" className="p-2 text-start">EVI</th>}
              </tr></thead>
              <tbody>{archive.map((entry, i) => (
                <tr key={entry.date + "-" + i} className="border-b border-border last:border-0">
                  <th scope="row" className="p-2 text-start font-normal">
                    <time dateTime={entry.date}>{formatDateTimeLocale(entry.date, lang, { dateStyle: "medium", timeZone: "UTC" }, entry.date)}</time>
                  </th>
                  {hasNdvi && <td className="p-2"><bdi>{indexValue(entry.ndvi)}</bdi></td>}
                  {hasEvi && <td className="p-2"><bdi>{indexValue(entry.evi)}</bdi></td>}
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  )
}
