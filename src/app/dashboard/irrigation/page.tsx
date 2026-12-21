"use client"

import { AgriculturalRecords } from "@/components/dashboard/agricultural-records"

import Link from "next/link"
import { useTranslation } from "@/lib/i18n/use-language"

export default function Page() {
  const { language } = useTranslation()
  return <div className="space-y-4"><Link href="/dashboard/irrigation/planner" className="inline-flex min-h-11 items-center text-primary underline">{language === "ar" ? "ميزانية مياه المحصول اليومية" : "Daily crop water budget"}</Link><AgriculturalRecords kind="irrigation" mode="list" /></div>
}
