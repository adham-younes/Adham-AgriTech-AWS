import { NextRequest } from "next/server"
import { z } from "zod"
import { readJsonObject, RequestInputError } from "@/lib/http/request-policy"
import { createPasswordReset, normalizeEmail, sendPasswordResetEmail } from "@/lib/auth/service"
import { errorResponse, jsonResponse, requestIsHttps } from "@/lib/auth/http"
import { takeAttempt } from "@/lib/auth/rate-limit"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const schema = z.object({
  email: z.string().trim().email().max(254),
  redirectTo: z.string().max(500).optional(),
})

export async function POST(request: NextRequest) {
  try {
    const parsed = schema.safeParse(await readJsonObject(request, 8192))
    if (!parsed.success) return errorResponse("INVALID_INPUT", 422)
    const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"
    const limit = takeAttempt(`forgot:${forwarded}`, 5, 15 * 60 * 1000)
    if (!limit.allowed) return jsonResponse({ error: "RATE_LIMITED" }, 429)

    const email = normalizeEmail(parsed.data.email)
    const reset = await createPasswordReset(email)
    const devResetUrl: string | undefined = undefined
    if (reset) {
      const forwardedProto = request.headers.get("x-forwarded-proto")
      const host = request.headers.get("host")
      const base =
        process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "") ||
        (host ? `${forwardedProto === "http" || !requestIsHttps(request) ? "http" : "https"}://${host}` : new URL(request.url).origin)
      const resetUrl = `${base}/auth/callback?token=${reset.token}&type=recovery`
      await sendPasswordResetEmail(email, resetUrl)
      if (process.env.NODE_ENV !== "production" || process.env.AUTH_EXPOSE_RESET_LINK === "true") {
        return jsonResponse({ success: true, resetUrl })
      }
    }
    return jsonResponse({ success: true, ...(devResetUrl ? { resetUrl: devResetUrl } : {}) })
  } catch (error) {
    if (error instanceof RequestInputError) return errorResponse(error.code, error.status)
    return errorResponse("RECOVERY_FAILED", 503)
  }
}
