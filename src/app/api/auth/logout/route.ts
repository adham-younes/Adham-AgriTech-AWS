import { NextRequest } from "next/server"
import { clearSessionCookie, jsonResponse } from "@/lib/auth/http"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function POST(request: NextRequest) {
  const response = jsonResponse({ success: true })
  clearSessionCookie(response, request)
  return response
}
