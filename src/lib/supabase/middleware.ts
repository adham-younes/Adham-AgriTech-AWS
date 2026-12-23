import { NextResponse, type NextRequest } from "next/server"
import { authSecretConfigured, SESSION_COOKIE, verifySessionToken } from "@/lib/auth/token"

export async function updateSession(request: NextRequest, requireApiUser = false) {
  if (!authSecretConfigured()) {
    console.error("AUTH_SESSION_SECRET is not configured")
    if (requireApiUser) return NextResponse.json({ error: "AUTH_UNAVAILABLE" }, { status: 503 })
    if (request.nextUrl.pathname.startsWith("/dashboard")) {
      return NextResponse.redirect(new URL("/auth/login", request.url))
    }
    return NextResponse.next({ request })
  }

  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)
  const user = session ? { id: session.sub, email: session.email } : null
  const pathname = request.nextUrl.pathname

  if (requireApiUser && !user) {
    return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }

  const isAuthRoute = pathname.startsWith("/auth") || pathname === "/login" || pathname === "/signup" || pathname === "/signup-success"
  const sessionRoutes = ["/auth/logout", "/auth/callback", "/auth/confirm", "/auth/reset-password"]
  const isLandingRoute = pathname === "/"
  const isDashboardRoute = pathname.startsWith("/dashboard")

  if (isLandingRoute) return NextResponse.next({ request })

  if (!user && isDashboardRoute) {
    const url = request.nextUrl.clone()
    url.search = ""
    url.pathname = "/auth/login"
    url.searchParams.set("next", pathname + request.nextUrl.search)
    return NextResponse.redirect(url)
  }

  if (user && isAuthRoute && !sessionRoutes.includes(pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = "/dashboard"
    url.search = ""
    return NextResponse.redirect(url)
  }

  return NextResponse.next({ request })
}
