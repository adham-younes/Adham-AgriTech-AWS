import "server-only"

import { cookies } from "next/headers"
import type { AuthSession, AuthUser } from "@/lib/db/query"
import { normalizeAuthUser } from "@/lib/db/query"
import { SESSION_COOKIE, verifySessionToken, type SessionPayload } from "./token"

function userFromPayload(payload: SessionPayload): AuthUser {
  return normalizeAuthUser({
    id: payload.sub,
    email: payload.email,
    full_name: payload.full_name ?? null,
    role: payload.occupation ?? payload.role ?? "farmer",
    phone: payload.phone ?? null,
    created_at: null,
  })
}

export async function getSessionPayload(): Promise<SessionPayload | null> {
  try {
    const store = await cookies()
    return await verifySessionToken(store.get(SESSION_COOKIE)?.value)
  } catch (error) {
    // Never swallow Next.js dynamic-rendering bailouts: doing so would make a
    // cookie-bound page prerender as if the visitor had no session.
    if (error && typeof error === "object" && (error as { digest?: string }).digest === "DYNAMIC_SERVER_USAGE") {
      throw error
    }
    return null
  }
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const payload = await getSessionPayload()
  return payload ? userFromPayload(payload) : null
}

export async function getServerAuthSession(): Promise<AuthSession | null> {
  const payload = await getSessionPayload()
  if (!payload) return null
  return {
    access_token: "cookie-session",
    token_type: "bearer",
    expires_in: 60 * 60 * 24 * 30,
    user: userFromPayload(payload),
  }
}
