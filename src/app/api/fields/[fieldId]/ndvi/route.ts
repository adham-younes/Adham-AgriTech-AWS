import { resolveTenantScope, ScopeError } from "@/lib/supabase/tenant-scope"
import { checkedId, fieldFor, ok, errorResponse } from "@/lib/supabase/mvp-data"

export const dynamic = "force-dynamic"

function readDate(raw: string | null) {
  if (!raw) return null
  const parsed = new Date(raw)
  if (!Number.isFinite(parsed.getTime())) throw new ScopeError("INVALID_DATE", 400)
  return parsed.toISOString().slice(0, 10)
}

export async function GET(request: Request, { params }: { params: Promise<{ fieldId: string }> }) {
  try {
    const scope = await resolveTenantScope()
    const field = await fieldFor(scope, checkedId((await params).fieldId))
    const search = new URL(request.url).searchParams
    const count = Number(search.get("limit"))
    const limit = Number.isInteger(count) && count > 0 ? Math.min(count, 90) : 30
    const to = readDate(search.get("to"))
    let from = readDate(search.get("from"))
    const days = Number(search.get("days"))
    if (!from && days > 0) {
      if (!Number.isInteger(days) || days > 36500) throw new ScopeError("INVALID_DAYS", 400)
      from = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10)
    }
    if (from && to && from > to) throw new ScopeError("INVALID_DATE_RANGE", 400)
    let query = scope.supabase.from("ndvi_records")
      .select("id,obs_date,ndvi_mean,evi_mean,data_source,scene_id,image_ref")
      .eq("tenant_id", field.tenant_id).eq("field_id", field.id)
      .order("obs_date", { ascending: false }).order("id", { ascending: false }).limit(limit)
    if (from) query = query.gte("obs_date", from)
    if (to) query = query.lte("obs_date", to)
    const { data, error } = await query
    if (error) throw new ScopeError("NDVI_FETCH_FAILED", 503)
    const series = data.map(row => ({
      id: row.id, provider: row.data_source, computedAt: row.obs_date, ndvi: row.ndvi_mean, evi: row.evi_mean,
      ndwi: null,
      image: typeof row.image_ref === "string" && row.image_ref.startsWith("https://")
        ? { id: row.scene_id, capturedAt: row.obs_date, previewUrl: row.image_ref } : null,
    }))
    const latest = series[0] ?? null
    return ok({ field: { id: field.id, name: field.name, lastNdvi: latest?.ndvi ?? null, lastReadingAt: latest?.computedAt ?? null },
      count: series.length, series, latest, filters: { limit, from, to } })
  } catch (error) { return errorResponse(error) }
}
