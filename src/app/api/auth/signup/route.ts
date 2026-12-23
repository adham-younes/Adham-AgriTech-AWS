import { NextRequest } from "next/server"
import { z } from "zod"
import { readJsonObject, RequestInputError } from "@/lib/http/request-policy"
import { hashPassword, validPassword } from "@/lib/auth/password"
import { createAccount, normalizeEmail, publicUser } from "@/lib/auth/service"
import { applySessionCookie, createSessionForProfile, errorResponse, jsonResponse } from "@/lib/auth/http"
import { takeAttempt, clearAttempts } from "@/lib/auth/rate-limit"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const schema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
  fullName: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(32).optional().nullable(),
  role: z.enum(["farmer", "engineer", "manager"]).optional(),
})

export async function POST(request: NextRequest) {
  try {
    const parsed = schema.safeParse(await readJsonObject(request, 8192))
    if (!parsed.success || !validPassword(parsed.data.password)) {
      return errorResponse("INVALID_SIGNUP", 422)
    }
    const email = normalizeEmail(parsed.data.email)
    const throttleKey = `signup:${request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local"}`
    const limit = takeAttempt(throttleKey, 20, 60 * 60 * 1000)
    if (!limit.allowed) return jsonResponse({ error: "TRY_LATER" }, 429)

    const passwordHash = await hashPassword(parsed.data.password)
    let profile
    try {
      profile = await createAccount({
        email,
        passwordHash,
        fullName: parsed.data.fullName?.trim() || null,
        phone: parsed.data.phone?.trim() || null,
        role: parsed.data.role ?? "farmer",
      })
    } catch (error) {
      if (error && typeof error === "object" && (error as { code?: string }).code === "EMAIL_EXISTS") {
        return jsonResponse({ error: "SIGNUP_FAILED" }, 400)
      }
      throw error
    }
    clearAttempts(throttleKey)
    const { session, token } = await createSessionForProfile(profile)
    const response = jsonResponse({
      success: true,
      requiresConfirmation: false,
      session,
      user: publicUser(profile),
    })
    applySessionCookie(response, request, token)
    return response
  } catch (error) {
    if (error instanceof RequestInputError) return errorResponse(error.code, error.status)
    return errorResponse("SIGNUP_UNAVAILABLE", 503)
  }
}
