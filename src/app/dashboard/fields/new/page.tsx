"use client"

import type React from "react"
import { BoundaryImport } from "@/components/maps/boundary-import"
import { validateFieldPolygon } from "@/lib/geospatial/field-polygon"

import { useState, useEffect, useMemo } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"

import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

import { ArrowLeft, Loader2 } from "lucide-react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { useTranslation } from "@/lib/i18n/use-language"

const FieldBoundaryEditor = dynamic(
  () => import("@/components/maps/field-boundary-editor").then((mod) => mod.FieldBoundaryEditor),
  { ssr: false },
)

type Polygon = GeoJSON.Polygon | null

type FarmRecord = {
  id: string
  name: string
  area?: number | null
  latitude?: number | null
  longitude?: number | null
}

type FarmOwnerRow = {
  farm_id?: string | null
}

type FormData = {
  name: string
  farm_id: string
  crop_type: string
  soil_type: string
}

const SQUARE_METERS_PER_FEDDAN = 4200
const SQUARE_METERS_PER_HECTARE = 10_000

export default function NewFieldPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { language } = useTranslation()
  const farmIdParam = searchParams?.get("farm_id") ?? ""

  const [loading, setLoading] = useState(false)
  const [farms, setFarms] = useState<FarmRecord[]>([])
  const lang = language
  const [boundary, setBoundary] = useState<Polygon>(null)
  const [boundaryError, setBoundaryError] = useState<string | null>(null)
  const [autoAreaMeters, setAutoAreaMeters] = useState<number | null>(null)
  const [useManualArea, setUseManualArea] = useState(false)
  const [manualArea, setManualArea] = useState("")
  const [manualUnit, setManualUnit] = useState<"ha" | "feddan">("ha")
  const [formError, setFormError] = useState<string | null>(null)
  const [formData, setFormData] = useState<FormData>({
    name: "",
    farm_id: farmIdParam,
    crop_type: "",
    soil_type: "",
  })

  const selectedFarm = useMemo(
    () => farms.find((farm) => farm.id === formData.farm_id) ?? null,
    [farms, formData.farm_id],
  )

  const selectedFarmCoordsText = useMemo(() => {
    if (!selectedFarm || selectedFarm.latitude == null || selectedFarm.longitude == null) return null
    const lat = Number(selectedFarm.latitude).toFixed(5)
    const lng = Number(selectedFarm.longitude).toFixed(5)
    return `${lat}, ${lng}`
  }, [selectedFarm])

  const updateFormField = (field: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleInputChange = (field: keyof FormData) => (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    updateFormField(field, event.target.value)
  }

  const handleManualAreaChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setManualArea(event.target.value)
  }

  useEffect(() => {
    fetchFarms()
  }, [])

  useEffect(() => {
    if (!formData.farm_id && farms.length > 0) {
      setFormData((prev) => ({ ...prev, farm_id: prev.farm_id || farms[0].id }))
    }
  }, [farms, formData.farm_id])

  async function fetchFarms() {
    try {
      const response = await fetch("/api/farms", { credentials: "include" })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload?.message ?? "Unable to load farms")
      const writable = new Set((payload.workspaces ?? []).filter((w: { role: string }) => ["owner", "ops_manager"].includes(w.role)).map((w: { id: string }) => w.id))
      const available = (payload.farms ?? []).filter((f: { tenant_id: string }) => writable.has(f.tenant_id))
      setFarms(available)
      if (farmIdParam && available.some((f: { id: string }) => f.id === farmIdParam)) {
        const saved = sessionStorage.getItem("first-field-" + farmIdParam)
        if (saved) {
          const draft = JSON.parse(saved)
          if (typeof draft.crop === "string") setFormData(prev => ({ ...prev, crop_type: draft.crop }))
          if (typeof draft.area === "string" && draft.area) { setUseManualArea(true); setManualUnit(draft.unit === "ha" ? "ha" : "feddan"); setManualArea(draft.area) }
        }
      }
    } catch (error) {
      console.error("[v0] Error fetching farms:", error)
      setFarms([])
    }
  }

  const t = {
    ar: {
      title: "إضافة حقل جديد",
      back: "رجوع",
      name: "اسم الحقل",
      namePlaceholder: "اكتب اسم الحقل",
      nameRequired: "يرجى إدخال اسم الحقل قبل الحفظ.",
      farm: "اختر المزرعة",
      farmLocationLabel: "إحداثيات المزرعة (مركز تقريبي)",
      selectFarm: "حدد المزرعة",
      areaCardTitle: "المساحة المحسوبة تلقائياً",
      areaReady: "جاهز",
      areaWaiting: "بانتظار الحدود",
      areaFeddan: "المساحة بالفدان",
      areaHectare: "المساحة بالهكتار",
      manualEnable: "مقارنة مساحة مساحية",
      manualDisable: "إخفاء المقارنة",
      manualLabel: "تقدير للمقارنة",
      manualPlaceholder: "مثال: 12.5",
      manualHelp: "تُحفظ المساحة المحسوبة من الحدود.",
      cropType: "المحصول الرئيسي",
      cropPlaceholder: "قمح، ذرة، قطن، إلخ",
      soilType: "نوع التربة",
      soilPlaceholder: "طينية، رملية، إلخ",
      boundary: "ارسم حدود الحقل على الخريطة",
      cancel: "إلغاء",
      save: "حفظ الحقل",
      saving: "جاري الحفظ...",
      boundaryRequired: "يرجى رسم حدود الحقل قبل الحفظ.",
      successRedirect: "/dashboard/fields",
      farmRequired: "يرجى اختيار المزرعة قبل حفظ الحقل.",
    },
    en: {
      title: "Add New Field",
      back: "Back",
      name: "Field Name",
      namePlaceholder: "Enter field name",
      nameRequired: "Please enter a field name before saving.",
      farm: "Farm",
      farmLocationLabel: "Farm location (approximate center)",
      selectFarm: "Select farm",
      areaCardTitle: "Auto-calculated area",
      areaReady: "Ready",
      areaWaiting: "Awaiting boundary",
      areaFeddan: "Area (feddan)",
      areaHectare: "Area (hectare)",
      manualEnable: "Compare a survey estimate",
      manualDisable: "Hide comparison",
      manualLabel: "Survey estimate",
      manualPlaceholder: "e.g. 12.5",
      manualHelp: "The saved area is measured from the boundary.",
      cropType: "Crop Type",
      cropPlaceholder: "Wheat, Corn, Cotton, etc.",
      soilType: "Soil Type",
      soilPlaceholder: "Clay, Sandy, etc.",
      boundary: "Draw the field boundary on the map",
      cancel: "Cancel",
      save: "Save Field",
      saving: "Saving...",
      boundaryRequired: "Please draw the field boundary before saving.",
      successRedirect: "/dashboard/fields",
      farmRequired: "Please select a farm before saving the field.",
    },
  } as const
  const autoAreaFeddan = useMemo(() => {
    if (!autoAreaMeters) return null
    return autoAreaMeters / SQUARE_METERS_PER_FEDDAN
  }, [autoAreaMeters])

  const autoAreaHectare = useMemo(() => {
    if (!autoAreaMeters) return null
    return autoAreaMeters / SQUARE_METERS_PER_HECTARE
  }, [autoAreaMeters])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setFormError(null)

    try {
      if (!formData.name.trim()) {
        setFormError(t[lang].nameRequired)
        setLoading(false)
        return
      }

      if (!formData.farm_id) {
        setFormError(t[lang].farmRequired)
        setLoading(false)
        return
      }

      if (!boundary) {
        const message = t[lang].boundaryRequired
        setBoundaryError(message)
        setFormError(message)
        setLoading(false)
        return
      }
      setBoundaryError(null)
      try { validateFieldPolygon(boundary) }
      catch {
        setBoundaryError(lang === "ar" ? "تحقق من ترتيب الزوايا. يجب ألا تتقاطع الحدود أو تتجاوز مساحة الحقل ١٠٠٠ هكتار." : "Check the corner order. The boundary must not cross itself or exceed 1,000 hectares.")
        return
      }

      const payload = {
        farm_id: formData.farm_id, name: formData.name.trim(), geometry: boundary,
        crop_type: formData.crop_type.trim() || null, soil_type: formData.soil_type.trim() || null,
      }

      const response = await fetch("/api/fields", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      })

      const result = (await response.json().catch(() => ({}))) as {
        error?: string
        message?: string
        id?: string
        details?: string | null
      }

      if (!response.ok) {
        const base =
          lang === "ar" ? "حدث خطأ أثناء إنشاء الحقل" : "Error creating field"
        const serverMessage = result?.message || result?.error || result?.details || ""
        const fullMessage =
          serverMessage && serverMessage !== "Failed to create field"
            ? `${base}: ${serverMessage}`
            : base

        console.error("[v0] Error creating field (API error):", {
          status: response.status,
          body: result,
        })

        setFormError(fullMessage)
        return
      }

      try { sessionStorage.removeItem("first-field-" + formData.farm_id) } catch {}
      router.push(result.id ? `/dashboard/fields/${result.id}` : t[lang].successRedirect)
    } catch (error) {
      console.error("[v0] Error creating field (unexpected):", error)
      const fallback =
        lang === "ar" ? "حدث خطأ أثناء إنشاء الحقل" : "Error creating field"
      setFormError(fallback)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button asChild variant="ghost" size="icon">
            <Link href="/dashboard/fields" aria-label={lang === "ar" ? "رجوع" : "Back"}>
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <h1 className="text-3xl font-bold">{t[lang].title}</h1>
        </div>

      </div>

      <Card className="p-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="name">{t[lang].name}</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={handleInputChange("name")}
              placeholder={t[lang].namePlaceholder}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="farm">{t[lang].farm}</Label>
            <Select
              value={formData.farm_id}
              onValueChange={(value) => setFormData({ ...formData, farm_id: value })}
              disabled={farms.length === 0}
            >
              <SelectTrigger id="farm">
                <SelectValue placeholder={t[lang].selectFarm} />
              </SelectTrigger>
              <SelectContent>
                {farms.map((farm) => (
                  <SelectItem key={farm.id} value={farm.id}>
                    {farm.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {formError && <p className="text-sm text-destructive">{formError}</p>}
          </div>

          <div className="space-y-6">
            <div className="space-y-4 rounded-2xl border border-primary/20 bg-muted/30 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <div>
                  <p className="text-base font-semibold">{t[lang].areaCardTitle}</p>
                </div>
                <span
                  className={`text-xs font-semibold ${autoAreaMeters ? "text-emerald-600" : "text-amber-600"
                    }`}
                >
                  {autoAreaMeters ? t[lang].areaReady : t[lang].areaWaiting}
                </span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-background/70 p-3 shadow-inner">
                  <p className="text-xs text-muted-foreground">{t[lang].areaHectare}</p>
                  <p className="text-2xl font-bold">{autoAreaHectare ? autoAreaHectare.toFixed(3) : "\u2014"}</p>
                </div>
                <div className="rounded-xl bg-background/70 p-3 shadow-inner">
                  <p className="text-xs text-muted-foreground">{t[lang].areaFeddan}</p>
                  <p className="text-2xl font-bold">{autoAreaFeddan ? autoAreaFeddan.toFixed(2) : "\u2014"}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setUseManualArea((prev) => !prev)}
                >
                  {useManualArea ? t[lang].manualDisable : t[lang].manualEnable}
                </Button>
                {useManualArea && <span className="text-xs text-muted-foreground">{t[lang].manualHelp}</span>}
              </div>
              {useManualArea && (
                <div className="grid gap-2 md:grid-cols-[max-content,1fr] md:items-center">
                  <Label htmlFor="manual-area" className="text-sm font-medium">
                    {t[lang].manualLabel}
                  </Label>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      id="manual-area"
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={manualArea}
                      onChange={handleManualAreaChange}
                      placeholder={t[lang].manualPlaceholder}
                      className="sm:max-w-[200px]"
                    />
                    <select aria-label={lang === "ar" ? "وحدة التقدير" : "Survey estimate unit"} value={manualUnit}
                      onChange={e=>{const unit=e.target.value as "ha"|"feddan"; if(manualArea.trim()&&Number.isFinite(Number(manualArea)))setManualArea(String(Number((Number(manualArea)*(unit==="ha"?0.42:1/0.42)).toFixed(4))));setManualUnit(unit)}}
                      className="rounded border bg-background p-2 text-sm">
                      <option value="ha">{lang==="ar"?"هكتار":"Hectares"}</option><option value="feddan">{lang==="ar"?"فدان":"Feddans"}</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="crop_type">{t[lang].cropType}</Label>
              <Input
                id="crop_type"
                value={formData.crop_type}
                onChange={handleInputChange("crop_type")}
                placeholder={t[lang].cropPlaceholder}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="soil_type">{t[lang].soilType}</Label>
              <Textarea
                id="soil_type"
                value={formData.soil_type}
                onChange={handleInputChange("soil_type")}
                placeholder={t[lang].soilPlaceholder}
                rows={2}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>{t[lang].boundary}</Label>
            {selectedFarmCoordsText && (
              <p className="text-xs text-muted-foreground">
                {t[lang].farmLocationLabel}:{" "}
                <span dir="ltr">{selectedFarmCoordsText}</span>
              </p>
            )}
            <BoundaryImport lang={lang} onImport={(polygon,area)=>{
              setBoundary(polygon);setAutoAreaMeters(area);setBoundaryError(null);setFormError(null)
            }}/>
            <FieldBoundaryEditor
              lang={lang}
              value={boundary}
              onChange={(geom: Polygon) => {
                setBoundary(geom)
                if (geom) {
                  setBoundaryError(null)
                  setFormError((prev) => (prev === t[lang].boundaryRequired ? null : prev))
                }
              }}
              onAreaChange={setAutoAreaMeters}
              initialCenter={
                selectedFarm && selectedFarm.latitude != null && selectedFarm.longitude != null
                  ? [Number(selectedFarm.longitude), Number(selectedFarm.latitude)]
                  : undefined
              }
              height={420}
            />
            {boundaryError && <p role="alert" className="text-xs text-destructive">{boundaryError}</p>}
          </div>

          <div className="flex items-center gap-4 pt-4">
            <Button asChild variant="outline" className="w-full bg-transparent">
              <Link href="/dashboard/fields" className="flex-1">
                {t[lang].cancel}
              </Link>
            </Button>
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t[lang].saving}
                </>
              ) : (
                t[lang].save
              )}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}



