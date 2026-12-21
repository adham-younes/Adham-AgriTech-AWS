import { createClient } from "@/lib/supabase/server"
import { completionRedirect } from "../completion-redirect"

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const token_hash = params.get("token_hash")
  const type = params.get("type")
  if (token_hash && token_hash.length <= 4096 && (type === "email" || type === "signup" || type === "recovery")) {
    try {
      const supabase = await createClient()
      const { error } = await supabase.auth.verifyOtp({ token_hash, type })
      if (!error) return completionRedirect(type === "recovery" ? "/auth/reset-password" : "/dashboard")
    } catch {
      // Offer a fresh link if the auth service is unavailable.
    }
  }
  return completionRedirect("/auth/error?error=confirmation_failed")
}
