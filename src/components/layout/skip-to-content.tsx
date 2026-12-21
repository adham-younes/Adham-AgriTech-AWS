"use client"

import { useTranslation } from "@/lib/i18n/use-language"

export function SkipToContent() {
  const { language } = useTranslation()
  return <a className="skip-to-content" href="#main-content">
    {language === "ar" ? "تخطَّ إلى المحتوى" : "Skip to content"}
  </a>
}
