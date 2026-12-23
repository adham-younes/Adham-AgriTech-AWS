import { NextResponse, type NextRequest } from "next/server"
import { SESSION_COOKIE, sessionCookieOptions, signSessionToken, type SessionPayload } from "./token"
import { publicUser, type ProfileRecord } from "./service"
import type { AuthSession } from "@/lib/db/query"

export function requestIsHttps(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto")
  if (forwarded === "https") return true
  if (forwarded === "http") return false
  return request.url.startsWith("https://")
}

export function applySessionCookie(response: NextResponse, request: Request, token: string) {
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions(requestIsHttps(request)))
}

export function clearSessionCookie(response: NextResponse, request: Request) {
  response.cookies.set(SESSION_COOKIE, "", {
    ...sessionCookieOptions(requestIsHttps(request)),
    maxAge: 0,
    expires: new Date(0),
  })
}

export async function createSessionForProfile(profile: ProfileRecord): Promise<{ session: AuthSession; token: string }> {
  const user = publicUser(profile)
  const payload: SessionPayload = {
    sub: user.id,
    email: user.email,
    role: (profile.role ?? "farmer") as string,
    full_name: profile.full_name ?? null,
    phone: profile.phone ?? null,
    occupation: profile.role ?? "farmer",
  }
  const token = await signSessionToken(payload)
  return {
    token,
    session: {
      access_token: "cookie-session",
      token_type: "bearer",
      expires_in: 60 * 60 * 24 * 30,
      user,
    },
  }
}

export function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })
}

export function errorResponse(error: string, status: number, extra: Record<string, unknown> = {}) {
  return NextResponse.json({ error, ...extra }, { status, headers: { "cache-control": "no-store" } })
}
