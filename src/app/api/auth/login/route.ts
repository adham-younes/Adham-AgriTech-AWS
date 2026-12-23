import { NextRequest } from "next/server"
import { z } from "zod"
import { readJsonObject, RequestInputError } from "@/lib/http/request-policy"
import { verifyPassword } from "@/lib/auth/password"
import { findCredentialByEmail, publicUser } from "@/lib/auth/service"
import { applySessionCookie, createSessionForProfile, errorResponse, jsonResponse } from "@/lib/auth/http"
import { clearAttempts, takeAttempt } from "@/lib/auth/rate-limit"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const schema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256),
})

function clientKey(request: Request, email: string): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  return `${forwarded ?? "local"}:${email.toLowerCase()}`
}

export async function POST(request: NextRequest) {
  try {
    const parsed = schema.safeParse(await readJsonObject(request, 8192))
    if (!parsed.success) return errorResponse("INVALID_CREDENTIALS", 401)
    const email = parsed.data.email.trim().toLowerCase()
    const key = clientKey(request, email)
    const limit = takeAttempt(key, 10, 10 * 60 * 1000)
    if (!limit.allowed) return jsonResponse({ error: "RATE_LIMITED", retryAfter: limit.retryAfter }, 429)
    const credential = await findCredentialByEmail(email)
    const valid = credential ? await verifyPassword(parsed.data.password, credential.password_hash) : false
    if (!credential || !valid) return errorResponse("INVALID_CREDENTIALS", 401)
    clearAttempts(key)
    const { session, token } = await createSessionForProfile(credential)
    const response = jsonResponse({ session, user: publicUser(credential) })
    applySessionCookie(response, request, token)
    return response
  } catch (error) {
    if (error instanceof RequestInputError) return errorResponse(error.code, error.status)
    return errorResponse("AUTH_UNAVAILABLE", 503)
  }
}
