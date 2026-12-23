import "server-only"

import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg"

import { getAwsRuntimeConfig } from "./config"

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

let poolInstance: Pool | null = null

export function getPostgresPool(): Pool {
  if (poolInstance) return poolInstance

  const cfg = getAwsRuntimeConfig()
  if (!cfg.databaseUrl) {
    throw new Error("DATABASE_URL is not configured for AWS PostgreSQL connection")
  }

  poolInstance = new Pool({
    connectionString: cfg.databaseUrl,
    max: cfg.databasePoolMax,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ssl: cfg.databaseSslMode === "disable" ? false : { rejectUnauthorized: true },
  })

  return poolInstance
}

/**
 * Executes a callback inside a PostgreSQL transaction scoped to a verified user ID
 * so fail-closed Row Level Security policies evaluate against app.current_user_id.
 */
export async function withTenantTransaction<T>(
  appUserId: string,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  if (!UUID_RE.test(appUserId)) {
    throw new Error("Invalid application user UUID for tenant-scoped transaction")
  }

  const client = await getPostgresPool().connect()
  try {
    await client.query("BEGIN")
    await client.query("SELECT set_config('app.current_user_id', $1, true)", [appUserId])
    const result = await fn(client)
    await client.query("COMMIT")
    return result
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined)
    throw error
  } finally {
    client.release()
  }
}

export async function queryDb<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  return getPostgresPool().query<T>(text, params)
}

export async function checkPostgresHealth(): Promise<{
  connected: boolean
  postgisVersion?: string
  pgvectorVersion?: string
  latencyMs?: number
  error?: string
}> {
  const startedAt = Date.now()
  try {
    const res = await queryDb<{
      ok: number
      postgis_version: string | null
      vector_version: string | null
    }>(`
      SELECT
        1 AS ok,
        (SELECT extversion FROM pg_extension WHERE extname = 'postgis') AS postgis_version,
        (SELECT extversion FROM pg_extension WHERE extname = 'vector') AS vector_version
    `)
    const row = res.rows[0]
    return {
      connected: row?.ok === 1,
      postgisVersion: row?.postgis_version ?? undefined,
      pgvectorVersion: row?.vector_version ?? undefined,
      latencyMs: Date.now() - startedAt,
    }
  } catch (error) {
    return {
      connected: false,
      latencyMs: Date.now() - startedAt,
      error: error instanceof Error ? error.message : "Database health check failed",
    }
  }
}

export async function closePostgresPool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end()
    poolInstance = null
  }
}
