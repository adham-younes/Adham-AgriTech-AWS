import { NextRequest, NextResponse } from "next/server"
import { readJsonObject, RequestInputError } from "@/lib/http/request-policy"
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/token"
import { runQuery } from "@/lib/db/executor"
import type { QueryAST } from "@/lib/db/ast"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const ACTIONS = new Set(["select", "insert", "update", "upsert", "delete"])
const MAX_BODY = 1024 * 1024

function unauthorized() {
  return NextResponse.json(
    { data: null, error: { code: "28000", message: "AUTH_REQUIRED", details: null, hint: null }, status: 401 },
    { status: 401, headers: { "cache-control": "no-store" } }
  )
}

function normalizeAst(input: unknown): QueryAST | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null
  const raw = input as Record<string, unknown>
  if (typeof raw.table !== "string" || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(raw.table)) return null
  if (typeof raw.action !== "string" || !ACTIONS.has(raw.action)) return null
  if (raw.filters !== undefined && !Array.isArray(raw.filters)) return null
  if (raw.orders !== undefined && !Array.isArray(raw.orders)) return null
  if (raw.columns !== undefined && typeof raw.columns !== "string") return null
  if (raw.values !== undefined && (typeof raw.values !== "object" || raw.values === null)) return null
  const count = raw.count === "exact" || raw.count === "planned" || raw.count === "estimated" ? raw.count : undefined
  const cardinality =
    raw.cardinality === "single" || raw.cardinality === "maybeSingle" ? raw.cardinality : null
  return {
    table: raw.table,
    action: raw.action as QueryAST["action"],
    columns: typeof raw.columns === "string" ? raw.columns : undefined,
    values: raw.values as QueryAST["values"],
    onConflict: typeof raw.onConflict === "string" ? raw.onConflict : undefined,
    filters: (raw.filters as QueryAST["filters"]) ?? [],
    orders: (raw.orders as QueryAST["orders"]) ?? [],
    limit: typeof raw.limit === "number" && Number.isFinite(raw.limit) ? Math.trunc(raw.limit) : undefined,
    offset: typeof raw.offset === "number" && Number.isFinite(raw.offset) ? Math.trunc(raw.offset) : undefined,
    count,
    head: raw.head === true ? true : undefined,
    cardinality,
    returning: raw.returning === true,
  }
}

export async function POST(request: NextRequest) {
  const payload = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)
  if (!payload) return unauthorized()
  try {
    const body = await readJsonObject(request, MAX_BODY)
    const ast = normalizeAst(body.ast)
    if (!ast) {
      return NextResponse.json(
        { data: null, error: { code: "PGRST100", message: "Invalid query payload" }, status: 400 },
        { status: 200, headers: { "cache-control": "no-store" } }
      )
    }
    const result = await runQuery(ast, { mode: "browser", userId: payload.sub })
    return NextResponse.json(result, { status: 200, headers: { "cache-control": "no-store" } })
  } catch (error) {
    if (error instanceof RequestInputError) {
      return NextResponse.json(
        { data: null, error: { code: error.code, message: error.code }, status: error.status },
        { status: error.status, headers: { "cache-control": "no-store" } }
      )
    }
    return NextResponse.json(
      { data: null, error: { code: "DB_UNAVAILABLE", message: "Database request failed" }, status: 503 },
      { status: 503, headers: { "cache-control": "no-store" } }
    )
  }
}
