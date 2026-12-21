"use client"

import { useState } from "react"
import Link from "next/link"
import { catalogue } from "./feature-catalogue"
import { PLATFORM_FEATURES } from "@/lib/domain/types/feature-status"
import { useTranslation } from "@/lib/i18n/use-language"

const categories = {
  core: ["إدارة المزرعة", "Farm management"],
  advanced: ["متابعة الحقل", "Field monitoring"],
  experimental: ["خدمات تجريبية", "Experimental services"],
  premium: ["خدمات إضافية", "Other services"],
} as const

const statuses = {
  production: ["متاحة", "Available"],
  beta: ["متاحة للتجربة", "Available to try"],
  alpha: ["معاينة أولية", "Early preview"],
  development: ["قيد التطوير", "In development"],
  planned: ["مخطط لها", "Planned"],
} as const

export function FeatureStatusPanel() {
  const { language } = useTranslation()
  const ar = language === "ar"
  const index = ar ? 0 : 1
  const [category, setCategory] = useState("all")
  const [status, setStatus] = useState("all")
  const services = Object.entries(catalogue).filter(([id]) => {
    const feature = PLATFORM_FEATURES[id]
    return (category === "all" || category === feature.category)
      && (status === "all" || status === feature.status)
  })

  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
        {ar ? "دليل خدمات المزرعة" : "Farm service guide"}
      </h1>
      <fieldset className="rounded-lg border border-border bg-card px-4">
        <legend className="px-2 text-sm font-medium">{ar ? "تصفية الخدمات" : "Filter services"}</legend>
        <div className="grid gap-3 pb-4 sm:max-w-lg sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm" htmlFor="feature-category-filter">
            {ar ? "نوع الخدمة" : "Service type"}
            <select id="feature-category-filter" className="min-h-11 rounded-md border bg-background px-3"
              value={category} onChange={event => setCategory(event.target.value)}>
              <option value="all">{ar ? "الكل" : "All types"}</option>
              {Object.entries(categories).map(([key, labels]) => <option key={key} value={key}>{labels[index]}</option>)}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm" htmlFor="feature-status-filter">
            {ar ? "الإتاحة" : "Availability"}
            <select id="feature-status-filter" className="min-h-11 rounded-md border bg-background px-3"
              value={status} onChange={event => setStatus(event.target.value)}>
              <option value="all">{ar ? "الكل" : "All statuses"}</option>
              {Object.entries(statuses).map(([key, labels]) => <option key={key} value={key}>{labels[index]}</option>)}
            </select>
          </label>
        </div>
      </fieldset>
      <div className="grid gap-3 md:grid-cols-2">
        {services.map(([id, service]) => {
          const available = PLATFORM_FEATURES[id].status
          const [name, description] = service[language]
          return (
            <article key={id} className="rounded-lg border border-border bg-card px-4 pb-4 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-x-3">
                <h2 className="text-lg font-semibold">
                  {service.href ? (
                    <Link href={service.href} className="inline-flex min-h-11 items-center text-foreground underline decoration-primary underline-offset-4 hover:text-primary">
                      {name}
                    </Link>
                  ) : <span className="inline-flex min-h-11 items-center">{name}</span>}
                </h2>
                <span className="text-xs text-muted-foreground">{statuses[available][index]}</span>
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
            </article>
          )
        })}
      </div>
      {services.length === 0 && (
        <p role="status" className="text-sm text-muted-foreground">
          {ar ? "لا توجد خدمات تطابق الاختيارات الحالية." : "No services match these filters."}
        </p>
      )}
    </section>
  )
}
