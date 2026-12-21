import { errorResponse, ok } from "@/lib/supabase/mvp-data"
import { resolveTenantScope, ScopeError } from "@/lib/supabase/tenant-scope"
import { loadWorkspaceAlerts } from "@/lib/supabase/workspace-alerts"

export async function GET(request: Request) {
  try {
    const scope = await resolveTenantScope()
    const params = new URL(request.url).searchParams
    const limit = Number(params.get("limit") || 50)
    if (!Number.isInteger(limit) || limit <= 0) throw new ScopeError("INVALID_LIMIT", 400)
    if (params.get("unread") === "true") throw new ScopeError("PERSONAL_READ_STATUS_UNAVAILABLE", 409)
    const { data, error } = await loadWorkspaceAlerts(scope, Math.min(limit, 100))
    if (error) throw new ScopeError("ALERTS_UNAVAILABLE", 503)
    return ok({ notifications: data, source: "workspace_alerts", supports_read_status: false })
  } catch (error) { return errorResponse(error) }
}
