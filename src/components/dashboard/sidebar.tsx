"use client"

import { Sprout } from "lucide-react"
import { useTranslation } from "@/lib/i18n/use-language"
import { DashboardNavigation } from "./dashboard-navigation"

export function DashboardSidebar(_props: { user: unknown; profile: unknown }) {
  const { t } = useTranslation()
  return (
    <aside className="flex min-h-0 w-full flex-col border-e border-sidebar-border bg-sidebar">
      <div className="flex min-h-16 items-center gap-2.5 border-b border-sidebar-border px-6">
        <Sprout className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-bold uppercase tracking-tight" dir="ltr" translate="no">
            <span className="text-white">Adham</span> <span className="text-primary">AgriTech</span>
          </span>
          <span className="truncate text-[11px] text-muted-foreground">{t("branding.tagline")}</span>
        </div>
      </div>
      <DashboardNavigation />
    </aside>
  )
}
