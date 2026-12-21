"use client"

import { FieldServiceDirectory } from "@/components/dashboard/field-service-directory"
import Link from "next/link"
import { useTranslation } from "@/lib/i18n/use-language"

export default function Solutions() {
  const { language } = useTranslation(),
    ar = language === "ar"
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl space-y-8 px-5 py-12">
      <header className="max-w-3xl space-y-3">
        <h1 className="text-4xl font-semibold">{ar ? "خدمات الحقل" : "Field services"}</h1>
      </header>
      <FieldServiceDirectory language={language}/>
      <Link className="inline-flex min-h-11 items-center text-primary underline" href="/business-model">
        {ar ? "الاشتراك والأسعار" : "Plans and pricing"}
      </Link>
    </main>
  )
}
