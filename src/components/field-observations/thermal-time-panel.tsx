"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { Card } from "@/components/ui/card"
import { thermalTime, type ThermalDay } from "@/lib/geospatial/thermal-time"

export function ThermalTimePanel({ days, ar }: { days: ThermalDay[]; ar: boolean }) {
  const [base, setBase] = useState("")
  const [ceiling, setCeiling] = useState("")
  const result = base.trim() && ceiling.trim() ? thermalTime(days, Number(base), Number(ceiling)) : null
  const format = (value: number) =>
    new Intl.NumberFormat(ar ? "ar" : "en", { maximumFractionDigits: 1 }).format(value)
  return (
    <Card className="space-y-3 p-5">
      <h2 className="font-medium">
        {ar ? "التراكم الحراري خلال فترة الرصد" : "Growing degree days during the observed period"}
      </h2>
      <p className="text-sm text-muted-foreground">
        {ar
          ? "أدخل درجتَي الأساس والسقف المعتمدتين للمحصول. يُحسب التراكم من الصغرى والعظمى اليومية في السجل المناخي أعلاه، ويبدأ من أول يوم في الجدول."
          : "Enter the base and upper temperature for the crop model. The calculation uses daily lows and highs in the climate record above and starts on the first date in the table."}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm">
          {ar ? "درجة الأساس (°م)" : "Base temperature (°C)"}
          <Input type="number" step="any" value={base} onChange={e => setBase(e.target.value)} />
        </label>
        <label className="grid gap-2 text-sm">
          {ar ? "السقف الحراري (°م)" : "Upper threshold (°C)"}
          <Input type="number" step="any" value={ceiling} onChange={e => setCeiling(e.target.value)} />
        </label>
      </div>
      {base && ceiling && !result && (
        <p role="alert">
          {ar ? "أدخل سقفًا أعلى من درجة الأساس." : "Enter an upper threshold above the base."}
        </p>
      )}
      {result && (
        <div aria-live="polite" className="space-y-2">
          <p>
            {ar ? "مجموع الأيام ذات القراءات الصالحة" : "Sum over days with valid readings"} ·{" "}
            <strong>{result.observedTotal === null ? "—" : format(result.observedTotal)} °C·d</strong> ·{" "}
            <bdi>
              {result.count}/{result.expected}
            </bdi>{" "}
            {ar ? "أيام" : "days"}
          </p>
          {result.count < result.expected && (
            <p className="text-sm text-muted-foreground">
              {ar
                ? "التغطية جزئية. استُبعد اليوم الذي تنقصه قراءة."
                : "Coverage is partial. Days missing an extreme are excluded."}
            </p>
          )}
          <section>
            <h3 className="text-sm font-medium">
              {ar ? "الوحدات الحرارية لكل يوم" : "Daily heat units"}
            </h3>
            <ul className="mt-2 grid max-h-56 gap-1 overflow-y-auto text-sm sm:grid-cols-2">
              {result.series.map(d => (
                <li key={d.date}>
                  <bdi>{d.date}</bdi> · {d.degreeDays === null ? "—" : format(d.degreeDays) + " °C·d"}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
      <p className="text-xs leading-6 text-muted-foreground">
        {ar ? "ابدأ الحساب من تاريخ الزراعة واختر حدود الحرارة المناسبة للصنف." : "Use the planting date and temperature limits for your variety."}
      </p>
    </Card>
  )
}
