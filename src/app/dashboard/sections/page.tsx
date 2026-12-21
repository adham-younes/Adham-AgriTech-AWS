"use client"

import { DashboardNavigation } from "@/components/dashboard/dashboard-navigation"
import { useTranslation } from "@/lib/i18n/use-language"

export default function DashboardSections() {
  const { language } = useTranslation()
  return <div className="space-y-6">
    <h1 className="text-3xl font-bold sm:text-4xl">{language === "ar" ? "كل الأقسام" : "All sections"}</h1>
    <DashboardNavigation directory />
  </div>
}
