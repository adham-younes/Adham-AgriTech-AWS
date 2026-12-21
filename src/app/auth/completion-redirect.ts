import { NextResponse } from "next/server"

export function completionRedirect(path: "/dashboard" | "/auth/reset-password" | "/auth/error?error=confirmation_failed") {
  return new NextResponse(null, {
    status: 303,
    headers: { Location: path, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  })
}
