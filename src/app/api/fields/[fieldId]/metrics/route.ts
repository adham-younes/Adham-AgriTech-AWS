import { resolveTenantScope, ScopeError } from "@/lib/supabase/tenant-scope"
import { checkedId, fieldFor, ok, errorResponse } from "@/lib/supabase/mvp-data"

export const dynamic = "force-dynamic"

export async function GET(_request: Request, { params }: { params: Promise<{ fieldId: string }> }) {
  try {
    const scope = await resolveTenantScope()
    const field = await fieldFor(scope, checkedId((await params).fieldId))
    const { data, error } = await scope.supabase.from("ndvi_records").select("obs_date,ndvi_mean,evi_mean")
      .eq("tenant_id", field.tenant_id).eq("field_id", field.id)
      .order("obs_date", { ascending: false }).order("id", { ascending: false }).limit(60)
    if (error) throw new ScopeError("METRICS_LOOKUP_FAILED", 503)
    const timeline = data.map(row => ({
      date: row.obs_date, ndvi: row.ndvi_mean === null ? null : Number(row.ndvi_mean),
      evi: row.evi_mean === null ? null : Number(row.evi_mean), type: "ndvi",
    }))
    const summary = (metric: "ndvi" | "evi") => {
      const records = timeline.filter(row => row[metric] !== null && Number.isFinite(row[metric]))
      return { latest: records[0]?.[metric] ?? null, date: records[0]?.date ?? null, history: records.map(row => row[metric]).reverse() }
    }
    return ok({ field: { id: field.id, name: field.name }, ndvi: summary("ndvi"), evi: summary("evi"), timeline })
  } catch (error) { return errorResponse(error) }
}
