import { resolveTenantScope, ScopeError } from "@/lib/supabase/tenant-scope"
import { FIELD_COLUMNS, ok, errorResponse, checkedId, body, saveField } from "@/lib/supabase/mvp-data"
import { fieldPresentation } from "@/lib/supabase/farm-presentations"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  try {
    const scope = await resolveTenantScope()
    if (!scope.tenantIds.length) return ok({ fields: [] })
    let query = scope.supabase.from("fields").select(`${FIELD_COLUMNS},farms!mvp_fields_farm_tenant_fk(id,name)`).in("tenant_id", scope.tenantIds)
    const farmId = new URL(request.url).searchParams.get("farm_id")
    if (farmId) query = query.eq("farm_id", checkedId(farmId))
    const { data, error } = await query.order("name")
    if (error) throw new ScopeError("FIELD_LOOKUP_FAILED", 503)
    return ok({ fields: data.map(fieldPresentation) })
  } catch (error) { return errorResponse(error) }
}

export async function POST(request: Request) {
  try {
    const input = await body(request)
    const scope = await resolveTenantScope()
    const field = await saveField(scope, input, null)
    return ok({ id: field.id, field }, 201)
  } catch (error) { return errorResponse(error) }
}
