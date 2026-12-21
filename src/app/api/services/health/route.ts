import { coreServiceStatus } from "@/lib/domain/field-service-status"
import reference from "../../../../../public/mvp-evidence/reference-observation.json"
import { testWeatherConnection } from "@/lib/services/weather"
import { testSensorNetworkConnection } from "@/lib/services/sensors"
import { checkCdseCatalog } from "@/lib/geospatial/cdse-catalog"
import { checkGeoapifyTile } from "@/lib/services/basemap"
import { createClient as createSupabaseServerClient } from "@/lib/supabase/server"

type IntegrationKey =
  | "weather"
  | "sensors"
  | "copernicus_catalog"
  | "geoapify_maps"
  | "supabase"

const serviceChecks: Record<IntegrationKey, () => Promise<{ status: string; message: string }>> = {
  weather: testWeatherConnection,
  sensors: testSensorNetworkConnection,
  copernicus_catalog: () => checkCdseCatalog(reference.geometry, reference.properties.layers[0].date.slice(0, 10)),
  geoapify_maps: checkGeoapifyTile,
  supabase: async () => {
    try {
      const client = await createSupabaseServerClient()
      const { error } = await client.from("fields").select("id", { head: true }).limit(1)
      return error
        ? { status: "error", message: "Database read probe failed" }
        : { status: "success", message: "Database read probe succeeded; write access and isolation not tested" }
    } catch {
      return { status: "error", message: "Database read probe unavailable" }
    }
  },
}

async function measureService(key: IntegrationKey) {
  const startedAt = new Date().toISOString()
  const started = performance.now()
  const result = await serviceChecks[key]().catch(() => ({
    status: "error", message: "Service probe failed",
  }))
  const latencyMs = Math.round(performance.now() - started)
  return {
    key,
    startedAt,
    status: result.status,
    message: result.message,
    latencyMs,
  }
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url)
    const mode = url.searchParams.get("mode") === "sync" ? "sync" : "async"

    const timeline: Array<{
      service: string
      status: string
      latencyMs: number
      startedAt: string
    }> = []

    const services: Record<string, { status: string; message: string; latencyMs: number | null }> = {}

    if (mode === "sync") {
      for (const key of Object.keys(serviceChecks) as IntegrationKey[]) {
        const measurement = await measureService(key)
        services[key] = {
          status: measurement.status,
          message: measurement.message,
          latencyMs: measurement.latencyMs,
        }
        timeline.push({
          service: key,
          status: measurement.status,
          latencyMs: measurement.latencyMs,
          startedAt: measurement.startedAt,
        })
      }
    } else {
      const measurements = await Promise.all(
        (Object.keys(serviceChecks) as IntegrationKey[]).map(async (key) => measureService(key)),
      )

      for (const measurement of measurements) {
        services[measurement.key] = {
          status: measurement.status,
          message: measurement.message,
          latencyMs: measurement.latencyMs,
        }
        timeline.push({
          service: measurement.key,
          status: measurement.status,
          latencyMs: measurement.latencyMs,
          startedAt: measurement.startedAt,
        })
      }
    }

    return Response.json(
      {
        status: coreServiceStatus(services),
        mode,
        timestamp: new Date().toISOString(),
        services,
        timeline,
      },
      {
        status: 200,
        headers: { "cache-control": "no-store" },
      },
    )
  } catch (error) {
    return Response.json(
      {
        status: "error",
        message: "Health check failed",
        timestamp: new Date().toISOString(),
      },
      { status: 500 },
    )
  }
}
export const dynamic = "force-dynamic"
export const runtime = "nodejs"
