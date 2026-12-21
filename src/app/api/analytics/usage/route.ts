import { NextResponse } from "next/server"
import { z } from "zod"

import { getUsageSummary, trackUsageEvent } from "@/lib/analytics"
import { DEFAULT_PLAN_ID } from "@/lib/domain/types/billing"
import { readJsonObject, RequestInputError } from "@/lib/http/request-policy"
import { createClient } from "@/lib/supabase/server"

const eventSchema = z.object({
  userId: z.string().uuid().optional(),
  workspaceId: z.string().uuid().optional(),
  featureId: z.string().trim().min(1).max(128),
  action: z.enum(["view", "generate", "update", "export"]),
  units: z.number().int().positive().max(10000).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  occurredAt: z.string().datetime({ offset: true }).optional(),
})

function json(data: unknown, status: number) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } })
}

export async function GET(request: Request) {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) return json({ error: "AUTH_REQUIRED" }, 401)

  const params = new URL(request.url).searchParams
  const requestedUser = params.get("userId")
  if (requestedUser && requestedUser !== user.id) return json({ error: "FORBIDDEN" }, 403)
  if (params.get("flushMemory") === "true") return json({ error: "UNSUPPORTED_PARAMETER" }, 400)

  const summary = await getUsageSummary({
    userId: user.id, planId: DEFAULT_PLAN_ID, supabaseOverride: supabase,
    from: params.get("from") ?? undefined, to: params.get("to") ?? undefined,
  })
  return json(summary, 200)
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) return json({ error: "AUTH_REQUIRED" }, 401)

  try {
    const parsed = eventSchema.safeParse(await readJsonObject(request, 16384))
    if (!parsed.success) return json({ error: "INVALID_EVENT" }, 422)
    const input = parsed.data
    if (input.userId && input.userId !== user.id) return json({ error: "FORBIDDEN" }, 403)
    if (input.workspaceId) {
      const membership = await supabase.from("memberships").select("tenant_id")
        .eq("user_id", user.id).eq("tenant_id", input.workspaceId).maybeSingle()
      if (membership.error) return json({ error: "MEMBERSHIP_UNAVAILABLE" }, 503)
      if (!membership.data) return json({ error: "FORBIDDEN" }, 403)
    }
    const result = await trackUsageEvent({ ...input, userId: user.id, planId: DEFAULT_PLAN_ID }, supabase)
    return result.success ? json({ success: true }, 201) : json({ error: "ANALYTICS_UNAVAILABLE" }, 503)
  } catch (e) {
    if (e instanceof RequestInputError) return json({ error: e.code }, e.status)
    return json({ error: "ANALYTICS_UNAVAILABLE" }, 503)
  }
}
