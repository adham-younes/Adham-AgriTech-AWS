import { NextRequest } from "next/server"
import { z } from "zod"
import { readJsonObject, RequestInputError } from "@/lib/http/request-policy"
import { hashPassword, validPassword } from "@/lib/auth/password"
import { loadProfileById, setCredentialsPassword, updateProfileFields } from "@/lib/auth/service"
import { applySessionCookie, createSessionForProfile, errorResponse, jsonResponse } from "@/lib/auth/http"
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/token"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const schema = z.object({
  data: z
    .object({
      full_name: z.string().trim().min(1).max(120).optional().nullable(),
      phone: z.string().trim().max(32).optional().nullable(),
      language: z.enum(["ar", "en"]).optional(),
    })
    .optional(),
  password: z.string().max(128).optional(),
})

export async function PATCH(request: NextRequest) {
  try {
    const payload = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)
    if (!payload) return errorResponse("AUTH_REQUIRED", 401)
    const parsed = schema.safeParse(await readJsonObject(request, 8192))
    if (!parsed.success) return errorResponse("INVALID_INPUT", 422)

    const patch: { full_name?: string | null; phone?: string | null; language?: string | null } = {}
    if (parsed.data.data) {
      const { full_name, phone, language } = parsed.data.data
      if (full_name !== undefined) patch.full_name = full_name ? full_name : null
      if (phone !== undefined) patch.phone = phone ? phone : null
      if (language !== undefined) patch.language = language
    }
    if (parsed.data.password !== undefined) {
      if (!validPassword(parsed.data.password)) return errorResponse("WEAK_PASSWORD", 422)
      await setCredentialsPassword(payload.sub, await hashPassword(parsed.data.password))
    }
    if (Object.keys(patch).length) {
      const updated = await updateProfileFields(payload.sub, patch)
      if (!updated) return errorResponse("ACCOUNT_NOT_FOUND", 404)
    }
    const profile = await loadProfileById(payload.sub)
    if (!profile) return errorResponse("ACCOUNT_NOT_FOUND", 404)
    const { session, token } = await createSessionForProfile(profile)
    const response = jsonResponse({ session, user: session.user })
    applySessionCookie(response, request, token)
    return response
  } catch (error) {
    if (error instanceof RequestInputError) return errorResponse(error.code, error.status)
    return errorResponse("UPDATE_FAILED", 503)
  }
}
