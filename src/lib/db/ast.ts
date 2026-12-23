/**
 * Shared query AST used by the AWS-native PostgREST-compatible adapter.
 * The browser never talks to PostgreSQL directly: it sends one of these
 * descriptions to /api/db/query, where it is validated against an allowlist
 * and scoped to the authenticated user's workspace.
 */

export type QueryAction = "select" | "insert" | "update" | "upsert" | "delete"

export type Filter =
  | { op: "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "like" | "ilike"; column: string; value: unknown }
  | { op: "in"; column: string; values: unknown[] }
  | { op: "is"; column: string; value: null | boolean }
  | { op: "not"; innerOp: "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "like" | "ilike" | "in" | "is"; column: string; value: unknown }
  | { op: "or"; conditions: string }
  /** Server-generated only. Browser payloads with `raw` filters are rejected. */
  | { op: "raw"; sql: string; params: unknown[] }

export type Order = { column: string; ascending?: boolean; nullsFirst?: boolean }

export type QueryAST = {
  table: string
  action: QueryAction
  /** Raw PostgREST-style select list (columns, aliases, embedded relations). */
  columns?: string
  count?: "exact" | "planned" | "estimated"
  head?: boolean
  values?: Record<string, unknown> | Record<string, unknown>[]
  onConflict?: string
  filters: Filter[]
  orders: Order[]
  limit?: number
  offset?: number
  cardinality?: "single" | "maybeSingle" | null
  /** True when insert/update/delete chained `.select(...)`. */
  returning?: boolean
}

export type AdapterError = {
  code: string
  message: string
  details?: string | null
  hint?: string | null
}

export type AdapterResult<T = unknown> = {
  data: T | null
  error: AdapterError | null
  count?: number | null
  status: number
  statusText?: string
}
