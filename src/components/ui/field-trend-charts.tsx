"use client"

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Card } from "@/components/ui/card"
import { fieldIndices, indexLabel, measured, reading, type DatedReadings, type FieldLanguage } from "@/lib/field-readings"

export default function FieldTrendCharts({ rows, lang }: { rows: DatedReadings[]; lang: FieldLanguage }) {
  const ar = lang === "ar"
  const formatDate = new Intl.DateTimeFormat(ar ? "ar-EG" : "en-US", { dateStyle: "medium", timeZone: "UTC" })
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {fieldIndices.map(index => {
        const observed = rows.filter(row => measured(row[index]))
        if (!observed.length) return null
        const chartRows = rows.map(row => ({ time: Date.parse(row.date), value: measured(row[index]) ? row[index] : null }))
        const multipleDates = Date.parse(observed[0].date) !== Date.parse(observed[observed.length - 1].date)
        const name = indexLabel(index, lang)
        const unit = index === "moisture" ? "%" : ""
        return (
          <Card className="min-w-0 gap-3 p-4" key={index}>
            <h3 className="font-semibold text-foreground">{name}</h3>
            {multipleDates && <div className="h-44" aria-hidden="true" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartRows} margin={{ left: 2, right: 12, top: 6, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="time" type="number" scale="time" domain={["dataMin", "dataMax"]} tickFormatter={time => formatDate.format(Number(time))} minTickGap={30} stroke="var(--muted-foreground)" fontSize={11} />
                  <YAxis width={45} domain={["auto", "auto"]} stroke="var(--muted-foreground)" fontSize={11} />
                  <Tooltip labelFormatter={time => formatDate.format(Number(time))} contentStyle={{ background: "var(--popover)", color: "var(--popover-foreground)", borderColor: "var(--border)" }} />
                  <Line type="linear" name={name} dataKey="value" unit={unit} stroke="var(--primary)" strokeWidth={2} dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>}
            <ul aria-label={ar ? "القراءات حسب التاريخ" : "Dated readings"} className="max-h-56 divide-y divide-border overflow-y-auto text-sm">
                {observed.map((row, i) => <li key={`${row.date}-${i}`} className="flex flex-wrap justify-between gap-2 py-2">
                  <time dateTime={row.date}>{formatDate.format(new Date(row.date))}</time>
                  <bdi dir="ltr" className="tabular-nums">{reading(row[index], unit)}</bdi>
                </li>)}
              </ul>
          </Card>
        )
      })}
    </div>
  )
}
