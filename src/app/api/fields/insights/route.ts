import { fieldEvidence } from "@/lib/ai/field-evidence"
import { checkedId, fieldFor, ok, errorResponse } from "@/lib/supabase/mvp-data"
import { resolveTenantScope } from "@/lib/supabase/tenant-scope"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  try {
    const scope = await resolveTenantScope()
    const id = checkedId(new URL(request.url).searchParams.get("field_id"))
    const field = await fieldFor(scope, id)
    const [satellite, devices] = await Promise.all([
      fieldEvidence(scope, id),
      scope.supabase.from("sensors").select("id,type,unit").eq("tenant_id",field.tenant_id).eq("field_id", id),
    ])
    const byId = new Map((devices.data ?? []).map(sensor => [sensor.id, sensor]))
    const readings = byId.size ? await scope.supabase.from("sensor_readings")
      .select("sensor_id,ts,value,source,quality_flag").eq("tenant_id", field.tenant_id)
      .in("sensor_id", [...byId.keys()]).order("ts", { ascending:false }).limit(30) : null
    return ok({
      field: { id:field.id, name:field.name },
      evidence: satellite.evidence,
      sensorStatus: devices.error || readings?.error ? "unavailable" : "available",
      readings: (readings?.data ?? []).map(row => ({
        at: row.ts, type: byId.get(row.sensor_id)?.type, unit: byId.get(row.sensor_id)?.unit,
        value: row.value, quality: row.quality_flag,
      })),
    })
  } catch (error) { return errorResponse(error) }
}
