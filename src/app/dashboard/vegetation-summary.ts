import "server-only"
import { fieldReviewObservation, ndviObservationColumns } from "@/lib/reports/field-review"
import { observationBoundaryHash, PROCESSOR_VERSION } from "@/lib/supabase/observations"
import type { resolveTenantScope } from "@/lib/supabase/tenant-scope"

type Scope = Awaited<ReturnType<typeof resolveTenantScope>>
type Field = { id: string; tenant_id: string; geometry: unknown }
type Reading = { value: number; time: number; verified: boolean }
async function readField(scope: Scope, field: Field) {
  let hash: string | null = null
  try { hash = observationBoundaryHash(field.geometry) } catch { /* Historical rows may exist without a current usable boundary. */ }
  const [optical, historical] = await Promise.all([
    hash ? scope.supabase.from("mvp_observations").select(ndviObservationColumns)
      .eq("tenant_id", field.tenant_id).eq("field_id", field.id).eq("boundary_hash", hash)
      .eq("kind", "optical").eq("processor_version", PROCESSOR_VERSION)
      .order("captured_at", { ascending: false }).order("id", { ascending: false }).limit(20).returns<Record<string, unknown>[]>()
      : { data: [], error: null },
    scope.supabase.from("ndvi_records").select("obs_date,scene_id,ndvi_mean")
      .eq("tenant_id", field.tenant_id).eq("field_id", field.id)
      .not("obs_date", "is", null).neq("scene_id", "").gte("ndvi_mean", -1).lte("ndvi_mean", 1)
      .order("obs_date", { ascending: false }).order("id", { ascending: false }).limit(1),
  ])
  const older = historical.data?.[0]
  const date = older?.obs_date ? Date.parse(older.obs_date) : NaN
  let latest: Reading | null = older?.scene_id && Number.isFinite(older.ndvi_mean) && Number.isFinite(date)
    ? { value: Number(older.ndvi_mean), time: date, verified: false } : null
  for (const row of optical.data ?? []) {
    const record = fieldReviewObservation(row, hash, PROCESSOR_VERSION)
    const index = record.measurements.find(metric => metric.name === "NDVI")
    if (!index || !record.captured_at) continue
    const time = Date.parse(record.captured_at)
    if (!latest || time >= latest.time) latest = { value: index.value, time, verified: true }
    break
  }
  return { latest, incomplete: Boolean(optical.error || historical.error) }
}

export async function dashboardVegetation(scope: Scope, fields: Field[]) {
  const readings: Reading[] = []
  let incomplete = false
  // The overview displays at most 12 fields. Limit concurrent field lookups as well as rows per source.
  for (let offset = 0; offset < fields.length; offset += 4) {
    const batch = await Promise.all(fields.slice(offset, offset + 4).map(field => readField(scope, field)))
    for (const record of batch) {
      if (record.latest) readings.push(record.latest)
      if (record.incomplete) incomplete = true
    }
  }
  return {
    fields: readings.length, verified: readings.filter(row => row.verified).length, incomplete,
    mean: readings.length ? readings.reduce((sum, row) => sum + row.value, 0) / readings.length : null,
    newest: readings.length ? new Date(Math.max(...readings.map(row => row.time))).toISOString().slice(0, 10) : null,
  }
}
