import { resolveTenantScope, ScopeError } from "@/lib/supabase/tenant-scope"
import { checkedId, fieldFor, ok, errorResponse } from "@/lib/supabase/mvp-data"
import { fieldReviewObservation, ndviObservationColumns } from "@/lib/reports/field-review"
import { observationBoundaryHash, PROCESSOR_VERSION } from "@/lib/supabase/observations"

export const dynamic = "force-dynamic"
const capacityReasons = new Set(["FREE_DAILY_LIMIT", "FREE_MONTHLY_LIMIT", "FREE_DB_SIZE_LIMIT"])
const capacityReason = (value: unknown) => typeof value === "string" && capacityReasons.has(value) ? value : null

export async function GET(_request: Request, { params }: { params: Promise<{ fieldId: string }> }) {
  try {
    const scope = await resolveTenantScope()
    const field = await fieldFor(scope, checkedId((await params).fieldId))
    let hash: string
    try { hash = observationBoundaryHash(field.geometry) } catch { return ok({refresh:null}) }
    const [refreshRow, optical, shared] = await Promise.all([
      scope.supabase.from("field_refresh_status")
        .select("status,checked_at,reason,last_scene_id,last_checked_boundary_hash,last_successful_observation_id,last_successful_captured_at,last_successful_boundary_hash")
        .eq("tenant_id",field.tenant_id).eq("field_id",field.id).maybeSingle(),
      scope.supabase.from("mvp_observations").select(ndviObservationColumns)
        .eq("tenant_id",field.tenant_id).eq("field_id",field.id).eq("kind","optical")
        .eq("boundary_hash",hash).eq("processor_version",PROCESSOR_VERSION)
        .eq("payload->result->>status","verified").eq("payload->result->indices->NDVI->>quality","valid")
        .order("captured_at",{ascending:false}).order("id",{ascending:false}).limit(20).returns<Record<string,unknown>[]>(),
      scope.supabase.from("field_refresh_capacity").select("limit_reason,next_check_at").eq("singleton",true).maybeSingle(),
    ])
    const globalReason = capacityReason(shared.data?.limit_reason)
    const nextCheck = shared.data?.next_check_at
    const capacity = globalReason ? { limit_reason: globalReason, next_check_at: typeof nextCheck === "string" && Number.isFinite(Date.parse(nextCheck)) ? nextCheck : null } : null
    const data = refreshRow.data
    const sameCheck = data?.last_checked_boundary_hash === hash
    const sameImage = data?.last_successful_boundary_hash === hash
    let lastId = sameImage ? data.last_successful_observation_id : null
    let capturedAt = sameImage ? data.last_successful_captured_at : null
    for (const row of optical.data ?? []) {
      const image = fieldReviewObservation(row, hash, PROCESSOR_VERSION)
      if (!image.id || !image.captured_at || !image.measurements.some(m => m.name === "NDVI")) continue
      if (!lastId || !capturedAt || Date.parse(image.captured_at) > Date.parse(capturedAt)) {
        lastId = image.id
        capturedAt = image.captured_at
      }
      break
    }
    if (!data && !lastId) {
      if (refreshRow.error || optical.error) throw new ScopeError("REFRESH_STATUS_UNAVAILABLE", 503)
      if (!capacity) return ok({ refresh: null, capacity: null })
    }
    const status = refreshRow.error ? "unavailable" : data?.status === "running" ? "running" : sameCheck ? data.status : "queued"
    // A shared limit only places a field on hold while its own check is pending.
    const waiting = status === "queued" ? capacityReason(data?.reason) ?? globalReason : null
    return ok({ capacity, refresh: {
      status,
      waiting_for_capacity: waiting,
      next_capacity_check_at: waiting && waiting === globalReason ? capacity?.next_check_at ?? null : null,
      checked_at: sameCheck ? data.checked_at : null,
      reason: sameCheck ? data.reason : null,
      last_scene_id: sameCheck ? data.last_scene_id : null,
      last_successful_observation_id: lastId,
      last_successful_captured_at: capturedAt,
    } })
  } catch (error) { return errorResponse(error) }
}
