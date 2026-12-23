import "server-only"

import type { PoolClient } from "pg"
import { getPostgresPool } from "@/lib/aws/db"
import type { AdapterError, AdapterResult, Filter, QueryAST } from "./ast"
import type { DbResult } from "./query"
import {
  ALLOWED_TABLES,
  FARM_CHILD_TABLES,
  FIELD_CHILD_TABLES,
  OWNED_TABLES,
  PUBLIC_READ_TABLES,
  READ_ONLY_TABLES,
  TENANT_TABLES,
} from "./schema"
import {
  addParam,
  assertIdent,
  buildOrderSql,
  buildWhereSql,
  parseSelect,
  type ParsedSelect,
} from "./sql"

export type ExecMode = "browser" | "server" | "service"

export type ExecContext = {
  mode: ExecMode
  userId?: string | null
  tenantIds?: string[]
}

const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/
const RPC_ALLOWLIST = new Set([
  "mvp_ensure_workspace",
  "mvp_save_field",
  "claim_field_refresh",
  "finish_field_refresh",
  "claim_field_interpretation",
  "begin_field_interpretation",
  "finish_field_interpretation",
])
const BROWSER_RPC_ALLOWLIST = new Set(["mvp_ensure_workspace", "mvp_save_field"])
const PRIVATE_OWNER_TABLES = new Set([
  "mvp_private_assistant_history",
  "usage_metrics",
  "notifications",
  "ai_chat_history",
])
const COMMUNITY_TABLES = new Set([
  "forum_posts",
  "forum_comments",
  "forum_likes",
  "marketplace_products",
  "marketplace_orders",
  "profiles",
])

class DbQueryError extends Error {
  code: string
  details?: string | null
  hint?: string | null
  constructor(code: string, message: string, details: string | null = null, hint: string | null = null) {
    super(message)
    this.name = "DbQueryError"
    this.code = code
    this.details = details
    this.hint = hint
  }
}

function toAdapterError(error: unknown): AdapterError {
  if (error instanceof DbQueryError) {
    return { code: error.code, message: error.message, details: error.details ?? null, hint: error.hint ?? null }
  }
  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>
    const code = typeof record.code === "string" ? record.code : "DATABASE_ERROR"
    const message = typeof record.message === "string" ? record.message : "Database request failed"
    return {
      code,
      message,
      details: typeof record.detail === "string" ? record.detail : typeof record.details === "string" ? record.details : null,
      hint: typeof record.hint === "string" ? record.hint : null,
    }
  }
  return { code: "DATABASE_ERROR", message: "Database request failed", details: null, hint: null }
}

function errorResult<T>(error: unknown): AdapterResult<T> {
  const mapped = toAdapterError(error)
  const status = mapped.code === "42501" || mapped.code === "28000" ? 403 : 400
  return { data: null, error: mapped, status, statusText: "ERROR" }
}

function assertTable(table: string): string {
  if (!ALLOWED_TABLES.has(table)) {
    throw new DbQueryError("PGRST205", `Could not find the table 'public.${table}' in the schema cache`)
  }
  return `"${table}"`
}

function coerceRow(row: Record<string, unknown>): Record<string, unknown> {
  return row
}

/* -------------------------------------------------------------------------- */
/* Browser data isolation (defense in depth on top of explicit app filters)    */
/* -------------------------------------------------------------------------- */

type ScopePlan = {
  extraWhere?: (params: unknown[]) => string
  inject?: Record<string, unknown>
  verify?: (client: PoolClient, row: Record<string, unknown>) => Promise<void>
  sanitize?: (row: Record<string, unknown>) => Record<string, unknown>
  deny?: string
}

async function writeAllowedFor(table: string, action: QueryAST["action"], ctx: ExecContext): Promise<ScopePlan> {
  if (ctx.mode !== "browser") return {}
  const userId = ctx.userId
  if (!userId) throw new DbQueryError("28000", "AUTH_REQUIRED")
  const tenantIds = ctx.tenantIds ?? []
  const isWrite = action !== "select"
  const denyWrite = (): ScopePlan => ({ deny: "Workspace data is read-only from the browser." })
  const denyAll = (): ScopePlan => ({ deny: "This table is not available from the browser." })

  if (table === "memberships") {
    if (isWrite) return denyWrite()
    return { extraWhere: (params) => `"user_id" = ${addParam(params, userId)}` }
  }
  if (table === "tenants") {
    if (isWrite) return denyWrite()
    if (!tenantIds.length) return { extraWhere: () => "false" }
    return { extraWhere: (params) => `"id" = ANY(${addParam(params, tenantIds)}::uuid[])` }
  }
  if (table === "profiles") {
    if (!isWrite) {
      return {
        sanitize: (row) => {
          if (row.id === userId) return row
          const copy = { ...row }
          delete copy.email
          delete copy.phone
          return copy
        },
      }
    }
    if (action === "insert") return denyWrite()
    return {
      inject: {},
      extraWhere: (params) => `"id" = ${addParam(params, userId)}`,
    }
  }
  if (table === "farm_owners") {
    if (isWrite) return denyWrite()
    return { extraWhere: (params) => `"user_id" = ${addParam(params, userId)}` }
  }
  if (table === "irrigation_schedules") {
    if (isWrite) return denyWrite()
    return {
      extraWhere: (params) =>
        `"irrigation_system_id" IN (SELECT fs."id" FROM public."irrigation_systems" fs JOIN public."fields" f ON f."id" = fs."field_id" WHERE f."tenant_id" = ANY(${addParam(params, tenantIds)}::uuid[]))`,
    }
  }
  if (table === "ingestion_jobs" || table === "users") {
    if (!isWrite) return denyAll()
    return denyWrite()
  }
  if (TENANT_TABLES.has(table)) {
    if (isWrite && READ_ONLY_TABLES.has(table)) return denyWrite()
    if (!tenantIds.length && isWrite) return denyAll()
    if (!isWrite && !tenantIds.length) return { extraWhere: () => "false" }
    const plan: ScopePlan = {
      extraWhere: (params) => `"tenant_id" = ANY(${addParam(params, tenantIds)}::uuid[])`,
    }
    if (isWrite) {
      plan.verify = async (_client, row) => {
        if (row.tenant_id != null && row.tenant_id !== "" && !tenantIds.includes(String(row.tenant_id))) {
          throw new DbQueryError("42501", "Workspace does not belong to your account")
        }
      }
    }
    if (action === "insert" || action === "upsert") {
      plan.inject = { tenant_id: tenantIds[0] }
    }
    if (table === "fields" && (action === "insert" || action === "upsert" || action === "update")) {
      const baseVerify = plan.verify
      plan.verify = async (client, row) => {
        if (baseVerify) await baseVerify(client, row)
        if (row.farm_id == null) return
        const result = await client.query(
          `SELECT 1 FROM public."farms" WHERE "id" = $1 AND "tenant_id" = ANY($2::uuid[]) LIMIT 1`,
          [row.farm_id, tenantIds]
        )
        if (!result.rows.length) throw new DbQueryError("42501", "Farm does not belong to your workspace")
      }
    }
    if (table === "sensors" && (action === "insert" || action === "upsert" || action === "update")) {
      const baseVerify = plan.verify
      plan.verify = async (client, row) => {
        if (baseVerify) await baseVerify(client, row)
        if (row.field_id == null) return
        const result = await client.query(
          `SELECT 1 FROM public."fields" WHERE "id" = $1 AND "tenant_id" = ANY($2::uuid[]) LIMIT 1`,
          [row.field_id, tenantIds]
        )
        if (!result.rows.length) throw new DbQueryError("42501", "Field does not belong to your workspace")
      }
    }
    return plan
  }
  if (FIELD_CHILD_TABLES.has(table)) {
    if (isWrite && READ_ONLY_TABLES.has(table)) return denyWrite()
    if (!tenantIds.length) return { extraWhere: () => "false" }
    const plan: ScopePlan = {
      extraWhere: (params) =>
        `"field_id" IN (SELECT "id" FROM public."fields" WHERE "tenant_id" = ANY(${addParam(params, tenantIds)}::uuid[]))`,
    }
    if (isWrite) {
      plan.verify = async (client, row) => {
        if (row.field_id == null) throw new DbQueryError("42501", "A field is required")
        const result = await client.query(
          `SELECT 1 FROM public."fields" WHERE "id" = $1 AND "tenant_id" = ANY($2::uuid[]) LIMIT 1`,
          [row.field_id, tenantIds]
        )
        if (!result.rows.length) throw new DbQueryError("42501", "Field does not belong to your workspace")
      }
    }
    return plan
  }
  if (FARM_CHILD_TABLES.has(table)) {
    if (isWrite && READ_ONLY_TABLES.has(table)) return denyWrite()
    if (!tenantIds.length) return { extraWhere: () => "false" }
    const plan: ScopePlan = {
      extraWhere: (params) =>
        `"farm_id" IN (SELECT "id" FROM public."farms" WHERE "tenant_id" = ANY(${addParam(params, tenantIds)}::uuid[]))`,
      verify: isWrite
        ? async (client, row) => {
            if (row.farm_id == null) throw new DbQueryError("42501", "A farm is required")
            const result = await client.query(
              `SELECT 1 FROM public."farms" WHERE "id" = $1 AND "tenant_id" = ANY($2::uuid[]) LIMIT 1`,
              [row.farm_id, tenantIds]
            )
            if (!result.rows.length) throw new DbQueryError("42501", "Farm does not belong to your workspace")
          }
        : undefined,
    }
    return plan
  }
  const ownerColumn = OWNED_TABLES[table]
  if (ownerColumn) {
    if (READ_ONLY_TABLES.has(table) && isWrite) return denyWrite()
    if (COMMUNITY_TABLES.has(table)) {
      if (!isWrite) return {}
      const plan: ScopePlan = {
        extraWhere: (params) => `"${ownerColumn}" = ${addParam(params, userId)}`,
      }
      if (action === "insert" || action === "upsert") plan.inject = { [ownerColumn]: userId }
      if (action === "update") plan.inject = { [ownerColumn]: userId }
      return plan
    }
    const plan: ScopePlan = {
      extraWhere: (params) => `"${ownerColumn}" = ${addParam(params, userId)}`,
    }
    if (action === "insert" || action === "upsert") plan.inject = { [ownerColumn]: userId }
    if (action === "update") plan.inject = { [ownerColumn]: userId }
    return plan
  }
  if (PUBLIC_READ_TABLES.has(table)) {
    return isWrite ? denyWrite() : {}
  }
  return denyAll()
}

async function loadTenantIds(client: PoolClient, userId: string): Promise<string[]> {
  const result = await client.query<{ tenant_id: string }>(
    `SELECT "tenant_id" FROM public."memberships" WHERE "user_id" = $1 ORDER BY "created_at"`,
    [userId]
  )
  return result.rows.map((row) => row.tenant_id)
}

/* -------------------------------------------------------------------------- */
/* Embedded relation loading                                                  */
/* -------------------------------------------------------------------------- */

type Relation = { parentKey: string; childKey: string; type: "one" | "many" }
const RELATIONS: Record<string, Record<string, Relation>> = {
  fields: { farms: { parentKey: "farm_id", childKey: "id", type: "one" } },
  forum_posts: {
    profiles: { parentKey: "author_id", childKey: "id", type: "one" },
    forum_comments: { parentKey: "id", childKey: "post_id", type: "many" },
  },
  marketplace_products: { profiles: { parentKey: "seller_id", childKey: "id", type: "one" } },
  crop_monitoring: { fields: { parentKey: "field_id", childKey: "id", type: "one" } },
  irrigation_systems: { fields: { parentKey: "field_id", childKey: "id", type: "one" } },
  soil_analysis: { fields: { parentKey: "field_id", childKey: "id", type: "one" } },
  crop_diseases: { disease_pests: { parentKey: "disease_id", childKey: "id", type: "one" } },
  issue_treatments: { treatments: { parentKey: "treatment_id", childKey: "id", type: "one" } },
}

function inferRelation(parentTable: string, childTable: string): Relation {
  const known = RELATIONS[parentTable]?.[childTable]
  if (known) return known
  const singular = childTable.endsWith("s") ? childTable.slice(0, -1) : childTable
  const singularKey = `${singular}_id`
  if (["farm", "field", "profile", "post", "comment", "product", "disease_pest", "treatment", "crop"].includes(singular)) {
    return { parentKey: singularKey === "profile_id" ? "author_id" : singularKey, childKey: "id", type: "one" }
  }
  throw new DbQueryError("PGRST200", `Could not find a relationship between '${parentTable}' and '${childTable}'`)
}

async function shapeRows(
  client: PoolClient,
  table: string,
  rows: Record<string, unknown>[],
  parsed: ParsedSelect
): Promise<Record<string, unknown>[]> {
  if (!rows.length) return rows
  const shaped: Record<string, unknown>[] = rows.map((row) => {
    if (parsed.baseAll) return { ...row }
    const out: Record<string, unknown> = {}
    for (const col of parsed.columns) out[col] = row[col]
    return out
  })
  for (const embed of parsed.embeds) {
    const relation = inferRelation(table, embed.childTable)
    const keys = [...new Set(rows.map((row) => row[relation.parentKey]).filter((key) => key != null))]
    if (embed.isCount) {
      const counts = new Map<string, number>()
      if (keys.length) {
        const result = await client.query<{ k: string; c: number }>(
          `SELECT "${relation.childKey}"::text AS k, count(*)::int AS c FROM public."${embed.childTable}" WHERE "${relation.childKey}" IN (${keys
            .map((_, i) => `$${i + 1}`)
            .join(",")}) GROUP BY "${relation.childKey}"`,
          keys
        )
        for (const row of result.rows) counts.set(String(row.k), Number(row.c))
      }
      rows.forEach((row, index) => {
        const key = row[relation.parentKey]
        const count = key == null ? 0 : counts.get(String(key)) ?? 0
        shaped[index][embed.key] = { count }
      })
      if (embed.inner) {
        for (let i = shaped.length - 1; i >= 0; i--) {
          const value = shaped[i][embed.key] as { count?: number } | null
          if (!value || !value.count) shaped.splice(i, 1)
        }
      }
      continue
    }
    const childParsed = embed.select ?? { baseAll: true, columns: [], embeds: [] }
    const grouped = new Map<string, Record<string, unknown>[]>()
    if (keys.length) {
      const result = await client.query(
        `SELECT c."${relation.childKey}" AS __relation_key, c.* FROM public."${embed.childTable}" c WHERE c."${relation.childKey}" IN (${keys
          .map((_, i) => `$${i + 1}`)
          .join(",")})`,
        keys
      )
      const rawChildren = result.rows.map((row) => {
        const { __relation_key: _ignored, ...child } = row as Record<string, unknown>
        return child
      })
      const shapedChildren = await shapeRows(client, embed.childTable, rawChildren, childParsed)
      result.rows.forEach((row, i) => {
        const key = String((row as Record<string, unknown>).__relation_key)
        const list = grouped.get(key) ?? []
        list.push(shapedChildren[i])
        grouped.set(key, list)
      })
    }
    rows.forEach((row, index) => {
      const key = row[relation.parentKey]
      const matches = key == null ? [] : grouped.get(String(key)) ?? []
      shaped[index][embed.key] = relation.type === "one" ? matches[0] ?? null : matches
    })
    if (embed.inner && relation.type === "one") {
      for (let i = shaped.length - 1; i >= 0; i--) {
        if (shaped[i][embed.key] == null) shaped.splice(i, 1)
      }
    } else if (embed.inner) {
      for (let i = shaped.length - 1; i >= 0; i--) {
        const value = shaped[i][embed.key] as unknown[]
        if (!Array.isArray(value) || !value.length) shaped.splice(i, 1)
      }
    }
  }
  return shaped
}

/* -------------------------------------------------------------------------- */
/* Query execution                                                            */
/* -------------------------------------------------------------------------- */

function applyScopePlan(plan: ScopePlan, params: unknown[]): string {
  return plan.extraWhere ? plan.extraWhere(params) : ""
}

function whereSql(filters: Filter[], plan: ScopePlan, params: unknown[]): string {
  const parts: string[] = []
  const base = buildWhereSql(filters, params)
  if (base) parts.push(base.replace(/^ WHERE /, ""))
  const extra = applyScopePlan(plan, params)
  if (extra) parts.push(`(${extra})`)
  return parts.length ? ` WHERE ${parts.join(" AND ")}` : ""
}

function cardinalityResult<T>(
  rows: T[],
  cardinality: QueryAST["cardinality"]
): { data: T | T[] | null; error: AdapterError | null } {
  if (cardinality === "single") {
    if (rows.length !== 1) {
      return {
        data: null,
        error: {
          code: "PGRST116",
          message: "JSON object requested, multiple (or no) rows returned",
          details: `The result contains ${rows.length} rows`,
        },
      }
    }
    return { data: rows[0], error: null }
  }
  if (cardinality === "maybeSingle") {
    if (rows.length > 1) {
      return {
        data: null,
        error: {
          code: "PGRST116",
          message: "JSON object requested, multiple (or no) rows returned",
          details: `The result contains ${rows.length} rows`,
        },
      }
    }
    return { data: rows[0] ?? null, error: null }
  }
  return { data: rows, error: null }
}

function prepareValues(
  action: QueryAST["action"],
  rawValues: unknown,
  plan: ScopePlan
): Record<string, unknown>[] {
  const rows = Array.isArray(rawValues)
    ? rawValues.map((row) => ({ ...(row as Record<string, unknown>) }))
    : rawValues && typeof rawValues === "object"
      ? [{ ...(rawValues as Record<string, unknown>) }]
      : []
  if (!rows.length) throw new DbQueryError("PGRST100", "A row payload is required")
  for (const row of rows) {
    if (plan.inject) {
      for (const [key, value] of Object.entries(plan.inject)) {
        if (row[key] == null || row[key] === "") row[key] = value
      }
    }
    for (const key of Object.keys(row)) {
      if (!IDENT.test(key)) throw new DbQueryError("PGRST204", `Invalid column name: ${key}`)
    }
  }
  return rows
}

function nodeValue(value: unknown): unknown {
  if (value === undefined) return null
  if (value && typeof value === "object" && !(value instanceof Date)) {
    if (Array.isArray(value)) return value
    return value
  }
  return value
}

async function executeSelect(
  ast: QueryAST,
  client: PoolClient,
  plan: ScopePlan
): Promise<AdapterResult> {
  const tableSql = assertTable(ast.table)
  const parsed = parseSelect(ast.columns)
  const params: unknown[] = []
  const where = whereSql(ast.filters, plan, params)
  const order = buildOrderSql(ast.orders)

  let count: number | null = null
  if (ast.count === "exact" || ast.count === "planned" || ast.head) {
    const countResult = await client.query<{ count: number }>(
      `SELECT count(*)::int AS count FROM ${tableSql} t${where}`,
      params
    )
    count = Number(countResult.rows[0]?.count ?? 0)
  }
  if (ast.head) {
    return { data: null, error: null, count, status: 200, statusText: "OK" }
  }

  const queryParams = [...params]
  let limitSql = ""
  const limit = typeof ast.limit === "number" ? Math.max(0, Math.min(5000, Math.trunc(ast.limit))) : null
  const offset = typeof ast.offset === "number" ? Math.max(0, Math.trunc(ast.offset)) : 0
  if (limit !== null) {
    limitSql += ` LIMIT ${addParam(queryParams, limit)}`
    if (offset) limitSql += ` OFFSET ${addParam(queryParams, offset)}`
  } else if (offset) {
    limitSql += ` OFFSET ${addParam(queryParams, offset)}`
  }

  const result = await client.query(
    `SELECT t.* FROM ${tableSql} t${where}${order}${limitSql}`,
    queryParams
  )
  let rows = result.rows as Record<string, unknown>[]
  if (plan.sanitize) rows = rows.map((row) => plan.sanitize!(row))
  if (parsed.embeds.length) rows = await shapeRows(client, ast.table, rows, parsed)
  else if (!parsed.baseAll) {
    rows = rows.map((row) => {
      const out: Record<string, unknown> = {}
      for (const col of parsed.columns) out[col] = row[col]
      return out
    })
  }
  const cardinality = cardinalityResult(rows, ast.cardinality)
  if (cardinality.error) {
    return { data: null, error: cardinality.error, count, status: 406, statusText: "Not Acceptable" }
  }
  return { data: cardinality.data, error: null, count, status: 200, statusText: "OK" }
}

function returningColumns(source: string | undefined, parsed?: ParsedSelect): string[] | null {
  if (!source && !parsed) return null
  const p = parsed ?? parseSelect(source)
  if (p.baseAll) return null
  return p.columns.length ? p.columns : []
}

async function executeInsert(
  ast: QueryAST,
  client: PoolClient,
  plan: ScopePlan
): Promise<AdapterResult> {
  const tableSql = assertTable(ast.table)
  const action = ast.action
  if (action === "update" || action === "delete") throw new DbQueryError("PGRST100", "Unsupported mutation")
  const rows = prepareValues(action, ast.values, plan)
  const parsed = ast.returning ? parseSelect(ast.columns) : undefined

  // Reject attempts to overwrite a different tenant/owner through injected columns.
  for (const row of rows) {
    if (plan.verify) await plan.verify(client, row)
    if (plan.inject) {
      for (const [key, injected] of Object.entries(plan.inject)) {
        if (row[key] != null && row[key] !== "" && String(row[key]) !== String(injected)) {
          if (key === "tenant_id") continue
          if (key === "seller_id" || key === "author_id" || key === "user_id") {
            if (String(row[key]) !== String(injected)) {
              throw new DbQueryError("42501", "You cannot write data on behalf of another user")
            }
          }
        }
      }
    }
  }

  const returnedRows: Record<string, unknown>[] = []
  for (const row of rows) {
    const keys = Object.keys(row)
    if (!keys.length) throw new DbQueryError("PGRST100", "No columns were provided")
    const params = keys.map((key) => nodeValue(row[key]))
    const cols = keys.map((key) => `"${key}"`).join(", ")
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(", ")
    let sql = `INSERT INTO ${tableSql} (${cols}) VALUES (${placeholders})`
    if (action === "upsert") {
      const conflictCols = (ast.onConflict ?? "")
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
      if (conflictCols.length) {
        const conflictSql = conflictCols.map((col) => assertIdent(col)).join(", ")
        const updateCols = keys.filter((key) => !conflictCols.includes(key))
        if (updateCols.length) {
          sql += ` ON CONFLICT (${conflictSql}) DO UPDATE SET ${updateCols
            .map((col) => `"${col}" = EXCLUDED."${col}"`)
            .join(", ")}`
        } else {
          sql += ` ON CONFLICT (${conflictSql}) DO NOTHING`
        }
      } else {
        sql += " ON CONFLICT DO NOTHING"
      }
    }
    sql += ast.returning ? " RETURNING *" : " RETURNING *"
    const result = await client.query(sql, params)
    returnedRows.push(...(result.rows as Record<string, unknown>[]))
  }

  if (!ast.returning) return { data: null, error: null, status: 201, statusText: "Created" }
  if (parsed?.embeds.length) {
    const shapedAll: Record<string, unknown>[] = []
    for (const row of returnedRows) {
      const shaped = await shapeRows(client, ast.table, [row], parsed)
      shapedAll.push(...shaped)
    }
    const cardinality = cardinalityResult(shapedAll, ast.cardinality)
    return { data: cardinality.data, error: cardinality.error, status: 201, statusText: "Created" }
  }
  let shapedRows = returnedRows
  if (parsed && !parsed.baseAll) {
    shapedRows = returnedRows.map((row) => {
      const out: Record<string, unknown> = {}
      for (const col of parsed.columns) out[col] = row[col]
      return out
    })
  }
  const cardinality = cardinalityResult(shapedRows, ast.cardinality)
  return { data: cardinality.data, error: cardinality.error, status: 201, statusText: "Created" }
}

async function executeUpdateOrDelete(
  ast: QueryAST,
  client: PoolClient,
  plan: ScopePlan
): Promise<AdapterResult> {
  const tableSql = assertTable(ast.table)
  const params: unknown[] = []
  let setSql = ""
  if (ast.action === "update") {
    const rows = prepareValues("update", ast.values, plan)
    const row = rows[0]
    if (plan.verify) await plan.verify(client, row)
    const keys = Object.keys(row)
    if (!keys.length) throw new DbQueryError("PGRST100", "No columns were provided")
    setSql =
      " SET " +
      keys.map((key) => `"${key}" = ${addParam(params, nodeValue(row[key]))}`).join(", ")
  }
  const where = whereSql(ast.filters, plan, params)
  if (!ast.filters.length && ast.action !== "update" && plan.deny) {
    throw new DbQueryError("PGRST100", "A filter is required")
  }
  const parsed = ast.returning ? parseSelect(ast.columns) : undefined
  const sql = `${ast.action === "update" ? "UPDATE" : "DELETE FROM"} ${tableSql}${setSql}${where} RETURNING *`
  const result = await client.query(sql, params)
  if (!ast.returning) return { data: null, error: null, status: 200, statusText: "OK" }
  let rows = result.rows as Record<string, unknown>[]
  if (plan.sanitize) rows = rows.map((row) => plan.sanitize!(row))
  if (parsed && !parsed.baseAll) {
    rows = rows.map((row) => {
      const out: Record<string, unknown> = {}
      for (const col of parsed.columns) out[col] = row[col]
      return out
    })
  }
  const cardinality = cardinalityResult(rows, ast.cardinality)
  return { data: cardinality.data, error: cardinality.error, status: 200, statusText: "OK" }
}

export async function executeQueryOnClient(
  ast: QueryAST,
  client: PoolClient,
  ctx: ExecContext
): Promise<AdapterResult> {
  try {
    if (!ast || typeof ast.table !== "string" || !IDENT.test(ast.table)) {
      throw new DbQueryError("PGRST100", "Invalid table name")
    }
    assertTable(ast.table)
    if (ast.filters.some((filter) => filter.op === "raw") && ctx.mode === "browser") {
      throw new DbQueryError("PGRST100", "Raw filters are not accepted from the browser")
    }
    if (ast.action === "select" && (ctx.mode === "browser" || ctx.mode === "server" || ctx.mode === "service")) {
      // read allowed in all modes; browser scope applies in preparePlan below.
    }
    const plan = await writeAllowedFor(ast.table, ast.action, ctx)
    if (plan.deny) throw new DbQueryError("42501", plan.deny)
    if (ast.action === "select") return await executeSelect(ast, client, plan)
    if (ast.action === "insert" || ast.action === "upsert") return await executeInsert(ast, client, plan)
    if (ast.action === "update" || ast.action === "delete") return await executeUpdateOrDelete(ast, client, plan)
    throw new DbQueryError("PGRST100", "Unsupported query action")
  } catch (error) {
    return errorResult(error)
  }
}

export async function executeRpcOnClient(
  fn: string,
  args: Record<string, unknown>,
  cardinality: "single" | "maybeSingle" | null | undefined,
  client: PoolClient,
  ctx: ExecContext
): Promise<DbResult> {
  try {
    if (!IDENT.test(fn) || !RPC_ALLOWLIST.has(fn)) {
      throw new DbQueryError("PGRST202", `Could not find the function public.${fn}`)
    }
    if (ctx.mode === "browser" && !BROWSER_RPC_ALLOWLIST.has(fn)) {
      throw new DbQueryError("42501", "This function is not available from the browser")
    }
    if ((fn === "mvp_ensure_workspace" || fn === "mvp_save_field") && !ctx.userId) {
      throw new DbQueryError("42501", "AUTH_REQUIRED")
    }
    const entries = Object.entries(args ?? {})
    for (const [key] of entries) {
      if (!IDENT.test(key)) throw new DbQueryError("PGRST100", `Invalid argument name: ${key}`)
    }
    const params = entries.map(([, value]) => nodeValue(value))
    const callArgs = entries
      .map(([key], i) => `"${key}" => $${i + 1}`)
      .join(", ")
    const result = await client.query(`SELECT * FROM public."${fn}"(${callArgs})`, params)
    const rows = result.rows as Record<string, unknown>[]
    let data: unknown
    let error: AdapterError | null = null
    const singleColumn = result.fields.length === 1 ? result.fields[0].name : null
    if (singleColumn && (rows.length === 0 || rows.length === 1)) {
      const scalarRows = rows.map((row) => row[singleColumn])
      if (cardinality === "maybeSingle") {
        data = scalarRows[0] ?? null
      } else if (cardinality === "single") {
        if (scalarRows.length !== 1) error = { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned" }
        else data = scalarRows[0]
      } else if (rows.length === 1 && fn !== "claim_field_refresh" && fn !== "claim_field_interpretation") {
        data = scalarRows[0]
      } else {
        data = scalarRows
      }
    } else {
      const card = cardinalityResult(rows, cardinality ?? null)
      data = card.data
      error = card.error
    }
    if (error) return { data: null, error, status: 406, statusText: "Not Acceptable" }
    return { data: data as never, error: null, status: 200, statusText: "OK" }
  } catch (error) {
    const mapped = toAdapterError(error)
    return {
      data: null,
      error: mapped,
      status: mapped.code === "PGRST116" ? 406 : mapped.code === "42501" || mapped.code === "28000" ? 403 : 400,
      statusText: "ERROR",
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Transactions + public entry points                                         */
/* -------------------------------------------------------------------------- */

async function withClient<T>(
  userId: string | null | undefined,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const pool = await getPostgresPool()
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    if (userId) await client.query("SELECT set_config('app.current_user_id', $1, true)", [userId])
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

async function prepareBrowserContext(client: PoolClient, ctx: ExecContext): Promise<ExecContext> {
  if (ctx.mode !== "browser") return ctx
  if (!ctx.userId) throw new DbQueryError("28000", "AUTH_REQUIRED")
  const tenantIds = ctx.tenantIds ?? (await loadTenantIds(client, ctx.userId))
  return { ...ctx, tenantIds }
}

export async function runQuery(ast: QueryAST, ctx: ExecContext): Promise<AdapterResult> {
  try {
    return await withClient(ctx.userId, async (client) => {
      const effective = await prepareBrowserContext(client, ctx)
      return executeQueryOnClient(ast, client, effective)
    })
  } catch (error) {
    return errorResult(error)
  }
}

export async function runRpc(
  fn: string,
  args: Record<string, unknown>,
  cardinality: "single" | "maybeSingle" | null | undefined,
  ctx: ExecContext
): Promise<DbResult> {
  try {
    return await withClient(ctx.userId, async (client) => {
      const effective = await prepareBrowserContext(client, ctx)
      return executeRpcOnClient(fn, args, cardinality, client, effective)
    })
  } catch (error) {
    const mapped = toAdapterError(error)
    return { data: null, error: mapped, status: 400, statusText: "ERROR" }
  }
}

export function isDbQueryError(error: unknown): error is DbQueryError {
  return error instanceof DbQueryError
}
