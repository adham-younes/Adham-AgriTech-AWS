import type React from "react"
import { createClient } from "@/lib/supabase/server"
import { DashboardSidebar } from "@/components/dashboard/sidebar"
import { FieldNavigationProvider } from "@/components/dashboard/field-navigation"
import { DashboardHeader } from "@/components/dashboard/header"
import { resolveActiveProfile } from "@/lib/supabase/demo-session"

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { user, profile } = await resolveActiveProfile(supabase)

  return (
    <FieldNavigationProvider><div className="flex h-dvh overflow-hidden bg-background">
      <div className="hidden md:flex md:w-64 md:flex-col">
        <DashboardSidebar user={user} profile={profile} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <DashboardHeader name={profile?.full_name} />
        <main id="main-content" tabIndex={-1} className="dashboard-content min-w-0 flex-1 overflow-y-auto"><div className="dashboard-page">{children}</div></main>
      </div>
    </div></FieldNavigationProvider>
  )
}
