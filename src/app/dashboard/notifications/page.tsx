"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { Bell } from "lucide-react"
import { Card } from "@/components/ui/card"
import { useTranslation } from "@/lib/i18n/use-language"
import { formatDateTimeLocale } from "@/lib/utils/date"
import type { WorkspaceAlert } from "@/lib/supabase/workspace-alerts"

export default function NotificationsPage() {
  const { language } = useTranslation()
  const ar = language === "ar"
  const [alerts, setAlerts] = useState<WorkspaceAlert[]>([])
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading")
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    async function load() {
      setState("loading")
      try {
        const response = await fetch("/api/notifications", { cache: "no-store", signal: controller.signal })
        if (!response.ok) throw new Error("ALERTS_UNAVAILABLE")
        const { notifications } = await response.json()
        if (!controller.signal.aborted) {
          setAlerts(notifications)
          setState("ready")
        }
      } catch { if (!controller.signal.aborted) setState("unavailable") }
    }
    void load()
    return () => controller.abort()
  }, [attempt])
  return (
    <div className="space-y-6">
      <header>
        <h1 className="flex items-center gap-2 text-3xl font-bold"><Bell className="size-8 text-primary" />{ar ? "التنبيهات" : "Notifications"}</h1>
        <p className="mt-1 text-muted-foreground">{ar ? "تظهر هنا آخر 50 تنبيهًا مسجلًا في مساحات عملك." : "The latest 50 alerts recorded in your workspaces appear here."}</p>
      </header>
      {state === "loading" && <p role="status">{ar ? "جارٍ تحميل التنبيهات…" : "Loading alerts…"}</p>}
      {state === "unavailable" && <Card className="space-y-3 p-5"><p role="status">{ar ? "تعذّر تحميل سجل التنبيهات." : "The alert history could not be loaded."}</p><button className="text-primary underline" onClick={() => setAttempt(attempt + 1)}>{ar ? "إعادة المحاولة" : "Try again"}</button></Card>}
      {state === "ready" && !alerts.length && <Card className="p-5">{ar ? "لا توجد تنبيهات مسجلة في مساحة عملك حتى الآن." : "No alerts have been recorded in your workspace yet."}</Card>}
      {state === "ready" && alerts.map(alert => {
        const date = alert.triggered_at ?? alert.created_at
        return (
          <Card key={alert.id} className="space-y-2 p-5">
            <h2 className="font-semibold">{alert.title}</h2>
            {alert.message && <p>{alert.message}</p>}
            {date && <time className="block text-sm text-muted-foreground" dateTime={date}>{formatDateTimeLocale(date, ar ? "ar-EG" : "en", { dateStyle: "medium", timeStyle: "short" }, date)}</time>}
            {alert.field_id && <Link className="text-sm text-primary underline" href={`/dashboard/fields/${alert.field_id}`}>{ar ? "فتح الحقل" : "Open field"}</Link>}
          </Card>
        )
      })}
    </div>
  )
}
