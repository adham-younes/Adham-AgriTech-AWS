import { createClient } from "@supabase/supabase-js"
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
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (url !== "https://utuhqykvoqurmqzpovuu.supabase.co" || !key) return reply({ error: "WORKER_UNAVAILABLE" }, 503)
  try {
    // The SQL claim consumes a one-time field-bound ticket. The caller supplies neither geometry nor a tenant selector.
    const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    const result = await runDailyFieldReview(client, bearer[1], AbortSignal.any([request.signal, AbortSignal.timeout(90_000)]))
    return reply(result)
  } catch (error) {
    return error instanceof RefreshRequestError ? reply({ error: error.code }, error.status) : reply({ error: "WORKER_UNAVAILABLE" }, 503)
  }
}
