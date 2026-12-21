import { createClient } from "@/lib/supabase/server"
import { completionRedirect } from "../completion-redirect"

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const code = params.get("code")
  if (code && code.length <= 4096) {
    try {
      const supabase = await createClient()
      const { error } = await supabase.auth.exchangeCodeForSession(code)
      if (!error) return completionRedirect(params.get("next") === "reset" ? "/auth/reset-password" : "/dashboard")
    } catch {
      // Offer a fresh link if the auth service is unavailable.
    }
  }
  return completionRedirect("/auth/error?error=confirmation_failed")
}
