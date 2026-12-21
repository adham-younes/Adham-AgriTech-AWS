import { summarizeObservation } from "@/lib/ai/observation-evidence"
import { body, checkedId, errorResponse, fieldFor, ok } from "@/lib/supabase/mvp-data"
import { observationBoundaryHash, PROCESSOR_VERSION } from "@/lib/supabase/observations"
import { resolveTenantScope, ScopeError } from "@/lib/supabase/tenant-scope"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  try {
    const scope = await resolveTenantScope()
    const input = await body(request)
    const field = await fieldFor(scope, checkedId(input.fieldId))
    if (!field.geometry) throw new ScopeError("FIELD_BOUNDARY_REQUIRED", 422)
    const { data, error } = await scope.supabase.from("mvp_observations")
      .select("kind,source_key,captured_at,payload")
      .eq("tenant_id", field.tenant_id).eq("field_id", field.id).eq("kind", "optical")
      .eq("processor_version", PROCESSOR_VERSION).eq("boundary_hash", observationBoundaryHash(field.geometry))
      .order("captured_at", { ascending: false }).limit(4)
    if (error) throw new ScopeError("OBSERVATION_LOOKUP_FAILED", 503)
    for (const row of data ?? []) {
      const evidence = summarizeObservation(row)
      const ndvi = evidence?.values.NDVI as { mean?: number } | undefined
      if (!evidence || typeof ndvi?.mean !== "number") continue
      return ok({
        field: { id: field.id, name: field.name },
        satellite: { ndviMean: ndvi.mean, ndviValue: ndvi.mean, capturedAt: evidence.capturedAt },
        metadata: { source: evidence.source, sceneId: evidence.sceneId },
      })
    }
    throw new ScopeError("VERIFIED_OPTICAL_RECORD_REQUIRED", 422)
  } catch (error) { return errorResponse(error) }
}
