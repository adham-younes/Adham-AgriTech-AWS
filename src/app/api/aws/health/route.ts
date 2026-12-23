import { NextResponse } from "next/server"

import { checkPostgresHealth } from "@/lib/aws/db"
import { getAwsReadinessSummary, getAwsRuntimeConfig, hasAmplifyBackendConnection } from "@/lib/aws/config"

export const dynamic = "force-dynamic"

/**
 * Secret-free AWS readiness & health endpoint for Amplify / load balancer probes.
 * Never returns connection strings, tokens, secrets, or stack traces.
 */
export async function GET() {
  const summary = getAwsReadinessSummary()
  const cfg = getAwsRuntimeConfig()
  const databaseConfigured = Boolean(cfg.databaseUrl) || hasAmplifyBackendConnection()

  const database = databaseConfigured
    ? await checkPostgresHealth()
    : { connected: false, error: "NOT_CONFIGURED" }

  const healthy =
    summary.warnings.length === 0 &&
    (!databaseConfigured || database.connected)

  return NextResponse.json(
    {
      status: healthy ? (databaseConfigured ? "operational" : "unconfigured") : "degraded",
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
