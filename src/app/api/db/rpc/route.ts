import { NextRequest, NextResponse } from "next/server"
import { readJsonObject, RequestInputError } from "@/lib/http/request-policy"
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/token"
import { runRpc } from "@/lib/db/executor"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  const payload = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)
  if (!payload) {
    return NextResponse.json(
      { data: null, error: { code: "28000", message: "AUTH_REQUIRED" }, status: 401 },
      { status: 401, headers: { "cache-control": "no-store" } }
    )
  }
  try {
    const body = await readJsonObject(request, 1024 * 1024)
    if (typeof body.fn !== "string" || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(body.fn)) {
      return NextResponse.json(
        { data: null, error: { code: "PGRST202", message: "Invalid function" }, status: 400 },
        { status: 200, headers: { "cache-control": "no-store" } }
      )
    }
    const args =
      body.args && typeof body.args === "object" && !Array.isArray(body.args)
        ? (body.args as Record<string, unknown>)
        : {}
    const cardinality =
      body.cardinality === "single" || body.cardinality === "maybeSingle" ? body.cardinality : null
    const result = await runRpc(body.fn, args, cardinality, { mode: "browser", userId: payload.sub })
    return NextResponse.json(result, { status: 200, headers: { "cache-control": "no-store" } })
  } catch (error) {
    if (error instanceof RequestInputError) {
      return NextResponse.json(
        { data: null, error: { code: error.code, message: error.code } },
        { status: error.status, headers: { "cache-control": "no-store" } }
      )
    }
    return NextResponse.json(
      { data: null, error: { code: "DB_UNAVAILABLE", message: "Database request failed" }, status: 503 },
      { status: 503, headers: { "cache-control": "no-store" } }
    )
  }
}
