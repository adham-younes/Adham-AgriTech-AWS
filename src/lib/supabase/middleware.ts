import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

export async function updateSession(request: NextRequest, requireApiUser = false) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    console.error("Missing Supabase environment variables")
    if (requireApiUser) return NextResponse.json({ error: "AUTH_UNAVAILABLE" }, { status: 503 })
    if (request.nextUrl.pathname.startsWith("/dashboard")) {
      return NextResponse.redirect(new URL("/auth/login", request.url))
    }
    return NextResponse.next({ request })
  }

  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({
          request,
        })
        cookiesToSet.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options))
      },
    },
  })

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname

  if (requireApiUser && !user) {
    return NextResponse.json({ error: "AUTH_REQUIRED" }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }

  const isAuthRoute =
    pathname.startsWith("/auth") || pathname === "/login" || pathname === "/signup" || pathname === "/signup-success"
  const sessionRoutes = ["/auth/logout", "/auth/callback", "/auth/confirm", "/auth/reset-password"]
  const isLandingRoute = pathname === "/"

  const isDashboardRoute = pathname.startsWith("/dashboard")

  if (isLandingRoute) {
    return supabaseResponse
  }

  // Redirect to login if not authenticated and trying to access protected dashboard routes
  if (!user && isDashboardRoute) {
    const url = request.nextUrl.clone()
    url.search = ""
    url.pathname = "/auth/login"
    url.searchParams.set("next", pathname + request.nextUrl.search)
    return NextResponse.redirect(url)
  }

  // Redirect to dashboard if authenticated and trying to access auth pages
  if (user && isAuthRoute && !sessionRoutes.includes(pathname)) {
    const url = request.nextUrl.clone()
    url.pathname = "/dashboard"
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}
