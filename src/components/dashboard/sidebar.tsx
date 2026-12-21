"use client"

import { Sprout } from "lucide-react"
import { useTranslation } from "@/lib/i18n/use-language"
import { DashboardNavigation } from "./dashboard-navigation"

export function DashboardSidebar(_props: { user: unknown; profile: unknown }) {
  const { t } = useTranslation()
  return (
    <aside className="flex min-h-0 w-full flex-col border-e border-sidebar-border bg-sidebar">
      <div className="flex min-h-16 items-center gap-3 border-b border-sidebar-border px-6">
        <div className="glow-primary flex h-10 w-10 items-center justify-center rounded-xl bg-primary shadow-lg">
          <Sprout className="h-5 w-5 text-primary-foreground" aria-hidden="true" />
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-semibold">{t("branding.name")}</span>
          <span className="text-xs text-muted-foreground">{t("branding.tagline")}</span>
        </div>
      </div>
      <DashboardNavigation />
    </aside>
  )
}
