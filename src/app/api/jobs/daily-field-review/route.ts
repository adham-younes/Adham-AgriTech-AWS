import { createServiceDbClient } from "@/lib/db/server-client"
import { RefreshRequestError, runDailyFieldReview } from "@/lib/jobs/field-refresh"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const maxDuration = 120

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } })
}

export async function POST(request: Request) {
  const bearer = /^Bearer ([0-9a-f]{64})$/i.exec(request.headers.get("authorization") ?? "")
  if (!bearer) return reply({ error: "INVALID_DISPATCH" }, 401)
  try {
    // The SQL claim consumes a one-time field-bound ticket. The caller supplies neither geometry nor a tenant selector.
    const client = createServiceDbClient()
    const result = await runDailyFieldReview(client, bearer[1], AbortSignal.any([request.signal, AbortSignal.timeout(90_000)]))
    return reply(result)
  } catch (error) {
    return error instanceof RefreshRequestError ? reply({ error: error.code }, error.status) : reply({ error: "WORKER_UNAVAILABLE" }, 503)
  }
}
