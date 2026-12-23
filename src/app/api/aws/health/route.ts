import { NextResponse } from "next/server"

import { checkPostgresHealth } from "@/lib/aws/db"
import { getAwsReadinessSummary, getAwsRuntimeConfig } from "@/lib/aws/config"

export const dynamic = "force-dynamic"

/**
 * Secret-free AWS readiness & health endpoint for Amplify / load balancer probes.
 * Never returns connection strings, tokens, secrets, or stack traces.
 */
export async function GET() {
  const summary = getAwsReadinessSummary()
  const cfg = getAwsRuntimeConfig()

  const database = cfg.databaseUrl
    ? await checkPostgresHealth()
    : { connected: false, error: "NOT_CONFIGURED" }

  const healthy =
    summary.warnings.length === 0 &&
    (!cfg.databaseUrl || database.connected)

  return NextResponse.json(
    {
      status: healthy ? (cfg.databaseUrl ? "operational" : "unconfigured") : "degraded",
      checkedAt: new Date().toISOString(),
      aws: summary,
      database: {
        connected: database.connected,
        postgisVersion: database.postgisVersion ?? null,
        pgvectorVersion: database.pgvectorVersion ?? null,
        latencyMs: database.latencyMs ?? null,
      },
    },
    {
      status: healthy ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    }
  )
}
