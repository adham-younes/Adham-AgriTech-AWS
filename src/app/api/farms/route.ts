import { resolveTenantScope, ScopeError } from "@/lib/supabase/tenant-scope"
import { FARM_COLUMNS, ok, errorResponse, body, cleanText, coord, writeTenant } from "@/lib/supabase/mvp-data"
import { farmLocation, farmPresentation } from "@/lib/supabase/farm-presentations"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const scope = await resolveTenantScope()
    if (!scope.tenantIds.length) return ok({ farms: [], workspaces: [] })
    const [farms, tenants] = await Promise.all([
      scope.supabase.from("farms").select(`${FARM_COLUMNS},fields!mvp_fields_farm_tenant_fk(id,name,area_ha,crop_type)`).in("tenant_id", scope.tenantIds).order("name"),
      scope.supabase.from("tenants").select("id,name").in("id", scope.tenantIds),
    ])
    if (farms.error || tenants.error) throw new ScopeError("FARM_LOOKUP_FAILED", 503)
    return ok({
      farms: farms.data.map(farm => farmPresentation(farm, farm.fields ?? [])),
      workspaces: tenants.data.map(t => ({ ...t, role: scope.memberships.find(m => m.tenant_id === t.id)?.role })),
    })
  } catch (error) { return errorResponse(error) }
}

export async function POST(request: Request) {
  try {
    const input = await body(request)
    const scope = await resolveTenantScope()
    const name = cleanText(input.name, 120, true)
    const location = cleanText(input.location_name ?? input.location, 200)
    const lat = coord(input.location_lat ?? input.latitude, 90)
    const lng = coord(input.location_lng ?? input.longitude, 180)
    if ((lat === null) !== (lng === null)) throw new ScopeError("COORDINATE_PAIR_REQUIRED", 400)
    const tenant_id = await writeTenant(scope, input.tenant_id)
    const { data, error } = await scope.supabase.from("farms")
      .insert({ tenant_id, name, location_name: location, location_lat: lat, location_lng: lng }).select(FARM_COLUMNS).single()
    if (error || !data) throw new ScopeError("FARM_SAVE_FAILED", 422)
    return ok({ id: data.id, farm: farmLocation(data) }, 201)
  } catch (error) { return errorResponse(error) }
}
