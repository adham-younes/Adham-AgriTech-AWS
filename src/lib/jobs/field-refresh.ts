import "server-only"
import type { SupabaseClient } from "@supabase/supabase-js"
import type { Polygon } from "geojson"
import { analyzeSentinel2, searchFieldScenes, type FieldSpectralResult, type Scene } from "@/lib/geospatial/earth-search"
import { validateFieldPolygon } from "@/lib/geospatial/field-polygon"
import { observationBoundaryHash, PROCESSOR_VERSION } from "@/lib/supabase/observations"

export type RefreshOutcome = "updated" | "unchanged" | "cloudy" | "no_scene" | "error"
type Update = {
  status: RefreshOutcome
  reason: string
  sceneId?: string
  capturedAt?: string
  result?: FieldSpectralResult
}
type Existing = { source_key: string; captured_at: string }
type Claim = { lease_id: string; tenant_id: string; field_id: string; geometry: unknown }

const maxCandidateScenes = 3
const maxResultBytes = 2_000_000
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i

function failureReason(error: unknown, signal: AbortSignal) {
  if (signal.aborted) return "PROVIDER_TIMEOUT"
  const code = error instanceof Error ? error.message : ""
  if (code === "RASTER_WINDOW_TOO_LARGE") return code
  if (code === "OBSERVATION_LOOKUP_FAILED") return code
  return "SATELLITE_DATA_UNAVAILABLE"
}

export async function checkLatestScene(polygon: Polygon, previous: Existing | null, signal: AbortSignal, source = {
  search: searchFieldScenes, analyze: analyzeSentinel2,
}): Promise<Update> {
  const scenes = await source.search(polygon, new Date(), signal)
  const lastTime = previous ? Date.parse(previous.captured_at) : -Infinity
  const sorted = [...scenes].sort((a,b) => Date.parse(b.properties.datetime) - Date.parse(a.properties.datetime))
  const candidates = new Map<string, Scene>()
  for (const scene of sorted) {
    if (!scene.id || !Number.isFinite(Date.parse(scene.properties.datetime))) continue
    if (Date.parse(scene.properties.datetime) <= lastTime || scene.id === previous?.source_key) continue
    candidates.set(scene.id, scene)
    if (candidates.size === maxCandidateScenes) break
  }
  if (!candidates.size) {
    if (previous && scenes.length) return { status: "unchanged", reason: "NO_NEWER_SCENE", sceneId: previous.source_key, capturedAt: previous.captured_at }
    return { status: "no_scene", reason: "NO_SCENE_IN_WINDOW" }
  }
  let cloudy: Update | null = null
  let partialFootprint = false
  let providerFailure: string | null = null
  for (const scene of candidates.values()) {
    signal.throwIfAborted()
    try {
      const result = await source.analyze(polygon, { scene, signal })
      const observation = { sceneId: result.sceneId, capturedAt: result.capturedAt }
      if (result.status === "verified" && result.indices.NDVI.quality === "valid") {
        return { status: "updated", reason: "VERIFIED_OPTICAL_SCENE", ...observation, result }
      }
      cloudy ??= { status: "cloudy", reason: "INSUFFICIENT_CLEAR_PIXELS", ...observation }
    } catch (error) {
      if (signal.aborted) throw error
      if (error instanceof Error && error.message === "FIELD_NOT_FULLY_COVERED") partialFootprint = true
      else providerFailure ??= failureReason(error, signal)
    }
  }
  // A provider error leaves the check incomplete. The scheduler will retry before the next daily run.
  if (providerFailure) return { status: "error", reason: providerFailure }
  if (cloudy) return cloudy
  return { status: "no_scene", reason: partialFootprint ? "FIELD_NOT_FULLY_COVERED" : "NO_SCENE_IN_WINDOW" }
}

export class RefreshRequestError extends Error {
  constructor(public readonly status: number, readonly code: string) { super(code) }
}

export async function runDailyFieldReview(client: SupabaseClient, ticket: string, signal: AbortSignal) {
  const claim = await client.rpc("claim_field_refresh", { p_dispatch_token: ticket }).maybeSingle()
  if (claim.error?.code === "28000") throw new RefreshRequestError(401, "INVALID_DISPATCH")
  if (claim.error) throw new RefreshRequestError(503, "CLAIM_UNAVAILABLE")
  if (!claim.data) return { processed: 0, outcome: "idle" }
  const job = claim.data as Claim
  if (![job.lease_id, job.tenant_id, job.field_id].every(id => typeof id === "string" && uuid.test(id))) {
    throw new RefreshRequestError(503, "INVALID_LEASE")
  }
  let hash: string | null = null
  let outcome: Update
  try {
    const {polygon} = validateFieldPolygon(job.geometry)
    hash = observationBoundaryHash(polygon)
    const last = await client.from("mvp_observations").select("source_key,captured_at")
      .eq("tenant_id",job.tenant_id).eq("field_id",job.field_id).eq("boundary_hash",hash)
      .eq("processor_version",PROCESSOR_VERSION).eq("kind","optical")
      .eq("payload->result->>status","verified").eq("payload->result->indices->NDVI->>quality","valid")
      .order("captured_at",{ascending:false}).order("id",{ascending:false}).limit(1).maybeSingle()
    if (last.error) throw new Error("OBSERVATION_LOOKUP_FAILED")
    outcome = await checkLatestScene(polygon, last.data, signal)
    if (outcome.result && Buffer.byteLength(JSON.stringify({polygon,result:outcome.result}), "utf8") > maxResultBytes) {
      outcome = { status: "error", reason: "OBSERVATION_TOO_LARGE" }
    }
  } catch (error) {
    outcome = { status: "error", reason: hash ? failureReason(error, signal) : "INVALID_FIELD_BOUNDARY" }
  }
  const finished = await client.rpc("finish_field_refresh", {
    p_field_id: job.field_id, p_tenant_id: job.tenant_id, p_lease_id: job.lease_id,
    p_geometry: job.geometry, p_boundary_hash: hash, p_processor_version: PROCESSOR_VERSION,
    p_status: outcome.status, p_reason: outcome.reason, p_scene_id: outcome.sceneId ?? null,
    p_captured_at: outcome.capturedAt ?? null, p_result: outcome.result ?? null,
  })
  if (finished.error?.code === "40001") throw new RefreshRequestError(409, "LEASE_EXPIRED")
  if (finished.error) throw new RefreshRequestError(503, "FINISH_UNAVAILABLE")
  const known = ["updated","unchanged","cloudy","no_scene","error"]
  if (!known.includes(finished.data)) throw new RefreshRequestError(503, "FINISH_UNAVAILABLE")
  return { processed: 1, outcome: finished.data as string }
}
