import type { ReactNode } from "react"
import { createClient } from "@/lib/supabase/server"
import { CommunityStatus } from "./community-status"

export type CommunityService = "forum_posts" | "marketplace_products"

export async function CommunityAvailability({ table, children }: { table: CommunityService; children: ReactNode }) {
  try {
    const supabase = await createClient()
    const { error } = await supabase.from(table).select("id").limit(0)
    if (!error) return children
    return <CommunityStatus table={table} configured={!["PGRST205", "42P01"].includes(error.code)} />
  } catch { return <CommunityStatus table={table} configured /> }
}
