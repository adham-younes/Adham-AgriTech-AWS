import { errorResponse } from "@/lib/supabase/mvp-data"
import { resolveTenantScope, ScopeError } from "@/lib/supabase/tenant-scope"

export async function POST() {
  try {
    await resolveTenantScope()
    // The live alert status is shared by the workspace. Viewing an alert must never resolve it for other members.
    throw new ScopeError("PERSONAL_READ_STATUS_UNAVAILABLE", 409)
  } catch (error) { return errorResponse(error) }
}
