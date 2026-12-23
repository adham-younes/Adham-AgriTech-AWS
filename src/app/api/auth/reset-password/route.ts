import { NextRequest } from "next/server"
import { z } from "zod"
import { readJsonObject, RequestInputError } from "@/lib/http/request-policy"
import { hashPassword, validPassword } from "@/lib/auth/password"
import { consumePasswordResetToken, setCredentialsPassword } from "@/lib/auth/service"
import { applySessionCookie, createSessionForProfile, errorResponse, jsonResponse } from "@/lib/auth/http"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const schema = z.object({
  token: z.string().regex(/^[0-9a-f]{64}$/i),
  password: z.string().max(128),
})

export async function POST(request: NextRequest) {
  try {
    const parsed = schema.safeParse(await readJsonObject(request, 8192))
    if (!parsed.success || !validPassword(parsed.data.password)) return errorResponse("INVALID_RESET", 400)
    const profile = await consumePasswordResetToken(parsed.data.token)
    if (!profile) return errorResponse("INVALID_RESET", 400)
    await setCredentialsPassword(profile.id, await hashPassword(parsed.data.password))
    const { session, token } = await createSessionForProfile(profile)
    const response = jsonResponse({ success: true, session, user: session.user })
    applySessionCookie(response, request, token)
    return response
  } catch (error) {
    if (error instanceof RequestInputError) return errorResponse(error.code, error.status)
    return errorResponse("RESET_FAILED", 503)
  }
}
