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

  const healthy = databaseConfigured && database.connected
  const blockingWarnings = summary.warnings.filter((warning) =>
    warning.startsWith("PROTECTED_DATA_LAKE_BUCKET_SELECTED") || warning.startsWith("AWS_PROFILE_IN_HOSTED_RUNTIME")
  )

  return NextResponse.json(
    {
      status: healthy && blockingWarnings.length === 0 ? "operational" : databaseConfigured ? "degraded" : "unconfigured",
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
      // A healthy or intentionally unconfigured runtime answers 200; only an
      // unexpected degraded state (for example DB configured but unreachable)
      // returns 503 for probes and uptime checks.
      status: !databaseConfigured || (healthy && blockingWarnings.length === 0) ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    }
  )
}
