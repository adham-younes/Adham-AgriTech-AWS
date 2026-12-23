import { NextRequest } from "next/server"
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/token"
import { loadProfileById, publicUser } from "@/lib/auth/service"
import { jsonResponse } from "@/lib/auth/http"
import type { AuthSession } from "@/lib/db/query"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(request: NextRequest) {
  const payload = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)
  if (!payload) return jsonResponse({ session: null, user: null })
  const profile = await loadProfileById(payload.sub).catch(() => null)
  if (!profile) return jsonResponse({ session: null, user: null })
  const user = publicUser(profile)
  const session: AuthSession = {
    access_token: "cookie-session",
    token_type: "bearer",
    expires_in: 60 * 60 * 24 * 30,
    user,
  }
  return jsonResponse({ session, user })
}
