"use client"

import { FieldServiceDirectory } from "@/components/dashboard/field-service-directory"
import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { AlertCircle, CheckCircle2, Loader2, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { coreServiceStatus, fieldServiceLabels, type FieldService } from "@/lib/domain/field-service-status"
import { useTranslation } from "@/lib/i18n/use-language"

type Health = { timestamp: string; services: Record<string, { status: string }> }

export default function ServicesPage() {
  const { language } = useTranslation()
  const ar = language === "ar"
  const fieldId = useSearchParams()?.get("field_id") ?? null
  const [health, setHealth] = useState<Health | null>(null)
  const [refresh, setRefresh] = useState(0)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!refresh) return
    const controller = new AbortController()
    setLoading(true)
    setFailed(false)
    async function check() {
      try {
        const response = await fetch("/api/services/health?mode=async", { cache: "no-store", signal: controller.signal })
        if (!response.ok) throw new Error()
        const data: Health = await response.json()
        if (!data.services || !data.timestamp) throw new Error()
        if (!controller.signal.aborted) setHealth(data)
      } catch {
        if (!controller.signal.aborted) {
          setHealth(null)
          setFailed(true)
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }
    void check()
    return () => controller.abort()
  }, [refresh])

  const overall = health ? coreServiceStatus(health.services) : null
  return <div className="space-y-6">
    <header>
      <h1 className="text-3xl font-bold sm:text-4xl">{ar ? "خدمات الحقل" : "Field services"}</h1>
    </header>
    <FieldServiceDirectory language={language} fieldId={fieldId} />
    <section className="border-t border-border pt-4">
      <h2 className="font-semibold">{ar ? "اتصال خدمات الحقل" : "Field service connections"}</h2>
      <div className="mt-4 space-y-4" aria-busy={loading}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p role="status" className="text-sm">{failed ? (ar ? "تعذّر التحقق من توافر المصادر. أعد المحاولة." : "Could not check these sources. Try again.") : loading ? (ar ? "جارٍ فحص المصادر…" : "Checking sources…") : overall === "healthy" ? (ar ? "مصادر البيانات الأساسية متاحة." : "Core data sources are available.") : overall === "error" ? (ar ? "تعذّرت قراءة السجلات المحفوظة." : "Saved records could not be read.") : overall === "degraded" ? (ar ? "بعض مصادر البيانات غير متاحة حاليًا." : "Some data sources are currently unavailable.") : null}</p>
          <Button variant="outline" size="sm" disabled={loading} onClick={() => setRefresh(n => n + 1)}>
            {loading ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <RefreshCw aria-hidden className="size-4" />}{ar ? "فحص الآن" : "Check now"}
          </Button>
        </div>
        {health && <>
          <ul className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(fieldServiceLabels) as FieldService[]).map(key => {
              const ok = health.services[key]?.status === "success"
              const message = key === "sensors" ? (ok ? (ar ? "الشبكة تستجيب. راجع سجل الحساس لآخر قراءة." : "Network responding. Check the sensor record for its last reading.") : (ar ? "لم يتأكد اتصال الحساس." : "Sensor connection unconfirmed.")) : ok ? (ar ? "استجاب المصدر عند الفحص." : "The source responded to this check.") : (ar ? "تعذّر التحقق من المصدر الآن." : "The source could not be verified.")
              return <li key={key}><Card className="space-y-2 p-4">
                <h3 className="flex items-center gap-2 font-medium">{ok ? <CheckCircle2 aria-hidden className="size-4 text-primary"/> : <AlertCircle aria-hidden className="size-4 text-muted-foreground"/>}{fieldServiceLabels[key][ar ? 0 : 1]}</h3>
                <p className="text-sm text-muted-foreground">{message}</p>
              </Card></li>
            })}
          </ul>
          <p className="text-xs text-muted-foreground">{ar ? "وقت الفحص" : "Checked"} · <time dateTime={health.timestamp}>{new Date(health.timestamp).toLocaleString(language)}</time></p>
        </>}
      </div>
    </section>
  </div>
}
