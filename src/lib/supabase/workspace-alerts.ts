import type { resolveTenantScope } from "./tenant-scope"

export type WorkspaceAlert = {
  id: string
  title: string
  message: string | null
  severity: string | null
  status: string | null
  field_id: string | null
  triggered_at: string | null
  created_at: string | null
  resolved_at: string | null
}

export async function loadWorkspaceAlerts(scope: Awaited<ReturnType<typeof resolveTenantScope>>, limit: number) {
  if (!scope.tenantIds.length) return { data: [] as WorkspaceAlert[], error: null }
  return scope.supabase.from("alerts")
    .select("id,title,message,severity,status,field_id,triggered_at,created_at,resolved_at")
    .in("tenant_id", scope.tenantIds)
    .order("triggered_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(limit)
}
