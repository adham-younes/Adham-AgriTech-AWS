import { resolveTenantScope, ScopeError } from "@/lib/supabase/tenant-scope"
import { FIELD_COLUMNS, ok, errorResponse, checkedId, farmFor, canWrite } from "@/lib/supabase/mvp-data"
import { fieldPresentation, farmPresentation } from "@/lib/supabase/farm-presentations"

export const dynamic = "force-dynamic"

export async function GET(_request: Request, { params }: { params: Promise<{ farmId: string }> }) {
  try {
    const scope = await resolveTenantScope()
    const farm = await farmFor(scope, checkedId((await params).farmId))
    const { data, error } = await scope.supabase.from("fields").select(FIELD_COLUMNS)
      .eq("farm_id", farm.id).eq("tenant_id", farm.tenant_id).order("name")
    if (error) throw new ScopeError("FIELD_LOOKUP_FAILED", 503)
    const fields = data.map(fieldPresentation)
    return ok({ farm: farmPresentation(farm, fields), fields, canEdit: canWrite(scope, farm.tenant_id) })
  } catch (error) { return errorResponse(error) }
}
