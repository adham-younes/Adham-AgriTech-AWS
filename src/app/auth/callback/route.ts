import { NextRequest } from "next/server"
import { completionRedirect } from "../completion-redirect"
import { consumePasswordResetToken } from "@/lib/auth/service"
import { createSessionForProfile } from "@/lib/auth/http"
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/auth/token"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const token = params.get("token")
  if (token && /^[0-9a-f]{64}$/i.test(token)) {
    try {
      const profile = await consumePasswordResetToken(token)
      if (profile) {
        const { token: sessionToken } = await createSessionForProfile(profile)
        const response = completionRedirect("/auth/reset-password")
        const secure = request.nextUrl.protocol === "https:" || process.env.NODE_ENV === "production"
        response.cookies.set(SESSION_COOKIE, sessionToken, sessionCookieOptions(secure))
        return response
      }
    } catch {
      // Fall through to the generic confirmation error page.
    }
  }
  return completionRedirect("/auth/error?error=confirmation_failed")
}
