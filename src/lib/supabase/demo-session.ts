import type { SupabaseClient, User } from "@supabase/supabase-js"
import { redirect } from "next/navigation"

type ProfileRow = {
  id: string
  email?: string | null
  full_name?: string | null
  role?: string | null
  language?: string | null
  [key: string]: unknown
}

export async function resolveActiveProfile(
  supabase: SupabaseClient,
): Promise<{ user: User; profile: ProfileRow }> {
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) redirect("/auth/login")

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, language")
    .eq("id", user.id)
    .maybeSingle()

  return {
    user,
    profile: profile ?? {
      id: user.id,
      email: user.email ?? null,
      full_name: typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : null,
      role: "farmer",
      language: "ar",
    },
  }
}
