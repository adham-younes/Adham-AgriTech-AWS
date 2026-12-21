"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"

type ReferenceDay = { date: string; et0EstimateMm: number }

export function HistoricalEt0Picker({
  fieldId,
  ar,
  onPick,
}: {
  fieldId: string
  ar: boolean
  onPick: (day: ReferenceDay) => void
}) {
  const pending = useRef<AbortController | null>(null)
  const [days, setDays] = useState<ReferenceDay[]>([])
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "failed">("idle")
  useEffect(() => () => pending.current?.abort(), [])
  async function load() {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setStatus("loading")
    try {
      const response = await fetch(
        "/api/fields/" + encodeURIComponent(fieldId) + "/environment?kind=history",
        { signal: controller.signal, cache: "no-store" }
      )
      if (!response.ok) throw Error()
      const data = await response.json()
      if (data.field?.id !== fieldId || !Array.isArray(data.history?.days)) throw Error()
      const usable = data.history.days.filter(
        (d: ReferenceDay) =>
          /^\d{4}-\d{2}-\d{2}$/.test(d.date) &&
          typeof d.et0EstimateMm === "number" &&
          Number.isFinite(d.et0EstimateMm) &&
          d.et0EstimateMm >= 0
      )
      if (!controller.signal.aborted) {
        setDays(usable)
        setStatus("ready")
      }
    } catch {
      if (!controller.signal.aborted) setStatus("failed")
    } finally {
      pending.current = null
    }
  }
  return (
    <div className="space-y-2 sm:col-span-2">
      {status !== "ready" && (
        <Button type="button" variant="outline" disabled={status === "loading"} onClick={load}>
          {status === "loading"
            ? ar
              ? "جارٍ جلب السجل…"
              : "Loading records…"
            : ar
              ? "جلب تقديرات ET₀ التاريخية للحقل"
              : "Load historical ET₀ estimates for this field"}
        </Button>
      )}
      {status === "failed" && (
        <p role="alert" className="text-sm">
          {ar
            ? "تعذّر جلب السجل. يمكنك إدخال قراءة محطة الطقس يدويًا."
            : "The archive is unavailable. Enter a weather station reading manually."}
        </p>
      )}
      {status === "ready" &&
        (days.length ? (
          <label className="grid gap-2 text-sm">
            {ar ? "استخدام تقدير Hargreaves–Samani مؤرخ" : "Use a dated Hargreaves–Samani estimate"}
            <select
              className="min-h-11 rounded-md border bg-background px-3"
              defaultValue=""
              onChange={e => {
                const day = days.find(d => d.date === e.target.value)
                if (day) onPick(day)
              }}
            >
              <option value="">{ar ? "اختر تاريخًا من الأرشيف" : "Choose an archived day"}</option>
              {days.map(d => (
                <option key={d.date} value={d.date}>
                  {d.date} · {d.et0EstimateMm.toFixed(2)} mm
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p role="status" className="text-sm">
            {ar
              ? "الفترة لا تحتوي على تقدير ET₀ صالح لهذا الموقع."
              : "There are no valid ET₀ estimates for this location in the archive window."}
          </p>
        ))}
    </div>
  )
}
