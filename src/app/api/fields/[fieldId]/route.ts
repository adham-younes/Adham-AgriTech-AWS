import { assertSameOrigin, RequestInputError } from "@/lib/http/request-policy"
import { resolveTenantScope, ScopeError } from "@/lib/supabase/tenant-scope"
import { ok, errorResponse, checkedId, fieldFor, farmFor, body, saveField, canWrite, cleanText } from "@/lib/supabase/mvp-data"
import { fieldPresentation, farmLocation } from "@/lib/supabase/farm-presentations"

export const dynamic = "force-dynamic"
type Context = { params: Promise<{ fieldId: string }> }

export async function GET(_request: Request, { params }: Context) {
  try {
    const scope = await resolveTenantScope()
    const field = await fieldFor(scope, checkedId((await params).fieldId))
    const farm = farmLocation(await farmFor(scope, field.farm_id))
    return ok({ field: { ...fieldPresentation(field), farms: farm }, farm, canEdit: canWrite(scope, field.tenant_id) })
  } catch (error) { return errorResponse(error) }
}

export async function PUT(request: Request, { params }: Context) {
  try {
    const input = await body(request)
    const scope = await resolveTenantScope()
    const field = await fieldFor(scope, checkedId((await params).fieldId))
    if (!canWrite(scope, field.tenant_id)) throw new ScopeError("WORKSPACE_READ_ONLY", 403)
    if (input.status !== undefined) throw new ScopeError("UNSUPPORTED_FIELD_STATUS", 422)
    const geometry = input.geometry ?? input.boundary_coordinates ?? input.boundaries
    if (geometry !== undefined || input.farm_id !== undefined) {
      const saved = await saveField(scope, {
        farm_id: input.farm_id ?? field.farm_id, name: input.name ?? field.name,
        geometry: geometry ?? field.geometry, crop_type: input.crop_type ?? field.crop_type, soil_type: input.soil_type ?? field.soil_type,
      }, field.id)
      return ok({ status: "updated", field: saved })
    }
    if (["area", "latitude", "longitude"].some(key => input[key] !== undefined)) throw new ScopeError("BOUNDARY_REQUIRED", 422)
    const updates: Record<string, string | null> = {}
    if ("name" in input) updates.name = cleanText(input.name, 120, true)
    if ("crop_type" in input) updates.crop_type = updates.current_crop = cleanText(input.crop_type, 120)
    if ("soil_type" in input) updates.soil_type = cleanText(input.soil_type, 120)
    if (!Object.keys(updates).length) throw new ScopeError("NO_CHANGES", 400)
    const { data, error } = await scope.supabase.from("fields").update(updates)
      .eq("id", field.id).eq("tenant_id", field.tenant_id).select("id").maybeSingle()
    if (error || !data) throw new ScopeError("FIELD_UPDATE_FAILED", 422)
    return ok({ status: "updated" })
  } catch (error) { return errorResponse(error) }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    assertSameOrigin(request)
    const scope = await resolveTenantScope()
    const field = await fieldFor(scope, checkedId((await params).fieldId))
    if (!canWrite(scope, field.tenant_id)) throw new ScopeError("WORKSPACE_READ_ONLY", 403)
    const { data, error } = await scope.supabase.from("fields").delete()
      .eq("id", field.id).eq("tenant_id", field.tenant_id).select("id").maybeSingle()
    if (error || !data) throw new ScopeError("FIELD_DELETE_FAILED", 422)
    return ok({ status: "deleted" })
  } catch (error) {
    if (error instanceof RequestInputError) return errorResponse(new ScopeError(error.code, error.status))
    return errorResponse(error)
  }
}
