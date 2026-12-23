import { NextResponse, type NextRequest } from "next/server"

import { assertSameOrigin, RequestInputError } from "./lib/http/request-policy"
import { updateSession } from "./lib/supabase/middleware"

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname

  if (!path.startsWith("/api/")) return updateSession(request)

  if (process.env.NODE_ENV === "production" && /^\/api\/(?:test(?:-|\/)|debug\/|migrations\/|platform-test(?:\/|$)|mapbox\/validate(?:\/|$))/.test(path)) {
    return new NextResponse(null, { status: 404 })
  }

  // Each worker consumes a separate short-lived ticket minted for its exact job.
  if (["/api/jobs/daily-field-review", "/api/jobs/field-observation-interpretation"].includes(path)) return NextResponse.next()

  // Unavailable ingestion and analysis jobs return their route-specific status.
  if (["/api/sensors/ingest", "/api/cron/analytics", "/api/ndvi/update"].includes(path)) return NextResponse.next()

  const readOnly = ["GET", "HEAD", "OPTIONS"].includes(request.method)
  if (!readOnly) {
    try {
      assertSameOrigin(request)
    } catch (error) {
      if (error instanceof RequestInputError) return NextResponse.json({ error: error.code }, { status: error.status })
      throw error
    }
  }

  const publicRead = path.startsWith("/api/knowledge-hub/") ||
    ["/api/weather", "/api/agricultural-knowledge", "/api/ai-assistant/providers", "/api/aws/health"].includes(path)
  if (path === "/api/auth/signup" || (publicRead && readOnly)) return NextResponse.next()

  return updateSession(request, true)
}

export const config = {
  matcher: [
    "/api/:path*",
    "/dashboard/:path*",
    "/auth/:path*",
    "/login",
    "/signup",
    "/signup-success",
  ],
}
