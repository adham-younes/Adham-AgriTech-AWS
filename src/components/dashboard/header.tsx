"use client"

import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import { useTranslation } from "@/lib/i18n/use-language"

import { observationHref, withFieldId } from "@/lib/domain/field-tools"
import { useNavigationField } from "./field-navigation"

const shortcuts = [
  { href: "/dashboard/fields", ar: "الحقول", en: "Fields" },
  { href: "/dashboard/fields/map", ar: "الخريطة", en: "Map" },
  { href: observationHref("history", null), ar: "القراءات", en: "Readings" },
  { href: "/dashboard/services", ar: "الخدمات", en: "Services" },
  { href: "/dashboard/sections", ar: "كل الأقسام", en: "All sections" },
] as const

export function DashboardHeader({ name }: { name?: string | null }) {
  const { language, toggleLanguage } = useTranslation()
  const ar = language === "ar"
  const pathname = usePathname()
  const kind = useSearchParams()?.get("kind")
  const fieldId = useNavigationField()
  return <header className="shrink-0 border-b border-border bg-background">
    <div className="flex min-h-14 items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
      <Link href="/dashboard" className="min-w-0 truncate py-2 font-semibold">{name || (ar ? "حساب المزرعة" : "Farm account")}</Link>
      <div className="flex shrink-0 items-center gap-0.5">
        <Link href="/dashboard/notifications" className="site-nav-link">{ar ? "التنبيهات" : "Alerts"}</Link>
        <Link href="/dashboard/settings#account-profile" className="site-nav-link">{ar ? "حسابي" : "Account"}</Link>
        <Link href="/auth/logout" prefetch={false} className="site-nav-link">{ar ? "خروج" : "Sign out"}</Link>
        <button type="button" className="site-nav-control" onClick={toggleLanguage} lang={ar ? "en" : "ar"} aria-label={ar ? "English" : "العربية"}>{ar ? "EN" : "ع"}</button>
      </div>
    </div>
    <nav aria-label={ar ? "تنقّل المزرعة" : "Farm navigation"} className="grid grid-cols-5 border-t border-border md:flex md:px-6">
      {shortcuts.map(item => <Link key={item.href} href={withFieldId(item.href, fieldId)} prefetch={false} aria-current={(pathname === item.href || (item.href === observationHref("history", null) && pathname === "/dashboard/fields/observations" && kind === "history")) ? "page" : undefined} className="site-nav-link min-w-0 justify-center px-0.5 text-center text-xs sm:px-3 sm:text-sm">{item[language]}</Link>)}
    </nav>
  </header>
}
