import "server-only"
import { createHash } from "node:crypto"
import { createServiceDbClient } from "@/lib/db/server-client"
import { validateFieldPolygon } from "@/lib/geospatial/field-polygon"

export const PROCESSOR_VERSION = "agri-spectral-1"
export function observationBoundaryHash(input: unknown) {
  return createHash("sha256").update(JSON.stringify(validateFieldPolygon(input).polygon)).digest("hex")
}
type StoredInput = {
  tenantId: string
  fieldId: string
  kind: "optical" | "radar"
  sceneId: string
  capturedAt: string
  polygon: unknown
  result: unknown
}
export async function persistObservation(input: StoredInput) {
  try {
    const payload = { polygon: input.polygon, result: input.result }
    if (Buffer.byteLength(JSON.stringify(payload), "utf8") > 2_000_000)
      return { persisted: false as const, reason: "OBSERVATION_TOO_LARGE" }
    const boundary_hash = observationBoundaryHash(input.polygon)
    const s = createServiceDbClient()
    const row = {
      tenant_id: input.tenantId,
      field_id: input.fieldId,
      kind: input.kind,
      source_key: input.sceneId,
      processor_version: PROCESSOR_VERSION,
      boundary_hash,
      captured_at: input.capturedAt,
      payload,
    }
    const { data: existing, error: lookupError } = await s
      .from("mvp_observations")
      .select("id")
      .eq("field_id", input.fieldId)
      .eq("tenant_id", input.tenantId)
      .eq("kind", input.kind)
      .eq("source_key", input.sceneId)
      .eq("processor_version", PROCESSOR_VERSION)
      .eq("boundary_hash", boundary_hash)
      .maybeSingle()
    if (lookupError) return { persisted: false as const, reason: "STORAGE_UNAVAILABLE" }
    if (existing) return { persisted: true as const, id: existing.id }
    const { count, error: countError } = await s
      .from("mvp_observations")
      .select("id", { count: "exact", head: true })
      .eq("field_id", input.fieldId)
      .eq("tenant_id", input.tenantId)
      .eq("acquisition_mode", "manual")
    if (countError || count === null || count === undefined)
      return { persisted: false as const, reason: "STORAGE_UNAVAILABLE" }
    if (count >= 20) return { persisted: false as const, reason: "FIELD_OBSERVATION_LIMIT" }
    const { data, error } = await s
      .from("mvp_observations")
      .upsert(row, { onConflict: "field_id,kind,source_key,processor_version,boundary_hash" })
      .select("id")
      .single()
    if (error || !data) return { persisted: false as const, reason: "STORAGE_UNAVAILABLE" }
    return { persisted: true as const, id: data.id }
  } catch {
    return { persisted: false as const, reason: "STORAGE_UNAVAILABLE" }
  }
}
