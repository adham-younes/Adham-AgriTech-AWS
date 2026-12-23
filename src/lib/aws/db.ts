import "server-only"

import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg"

import { getAwsRuntimeConfig, hasAmplifyBackendConnection } from "./config"

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

let poolInstance: Pool | null = null
let poolPromise: Promise<Pool> | null = null

async function createPool(): Promise<Pool> {
  const cfg = getAwsRuntimeConfig()

  if (hasAmplifyBackendConnection()) {
    // AWS Amplify Gen 3 backend: short-lived credentials for the branch database
    // through the AWS Sign-In token minted by @aws-amplifygen3/db-js.
    const { createDatabaseConnector } = await import("@aws-amplifygen3/db-js")
    const connector = createDatabaseConnector()
    const amplifyPgConfig = await connector.pgConfig()
    return new Pool({ ...amplifyPgConfig, max: cfg.databasePoolMax })
  }

  if (!cfg.databaseUrl) {
    throw new Error(
      "No database is configured: set AMPLIFY_BACKEND_BRANCH_ARN (Amplify Gen 3 backend) or DATABASE_URL (Amazon RDS / PostgreSQL)"
    )
  }

  return new Pool({
    connectionString: cfg.databaseUrl,
    max: cfg.databasePoolMax,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ssl: cfg.databaseSslMode === "disable" ? false : { rejectUnauthorized: true },
  })
}

/**
 * Returns the shared PostgreSQL pool.
 * - On an Amplify Gen 3 backend deployment, credentials come from @aws-amplifygen3/db-js
 *   (AMPLIFY_BACKEND_BRANCH_ARN / AMPLIFY_BACKEND_URL).
 * - Otherwise it uses DATABASE_URL (Amazon RDS or any standard PostgreSQL).
 */
export async function getPostgresPool(): Promise<Pool> {
  if (poolInstance) return poolInstance
  if (!poolPromise) {
    poolPromise = createPool()
      .then((pool) => {
        poolInstance = pool
        return pool
      })
      .catch((error) => {
        poolPromise = null
        throw error
      })
  }
  return poolPromise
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

  const client = await (await getPostgresPool()).connect()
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
  return (await getPostgresPool()).query<T>(text, params)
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
    poolPromise = null
  }
}
