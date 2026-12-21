import type { SupabaseClient } from "@supabase/supabase-js"
import { createClient } from "./server"

export const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export class ScopeError extends Error {
  constructor(public readonly code:string,public readonly status:number){super(code)}
}
export async function resolveTenantScope(client?:SupabaseClient) {
  const supabase=client??await createClient()
  const {data:{user},error:authError}=await supabase.auth.getUser()
  if(authError||!user)throw new ScopeError("AUTH_REQUIRED",401)
  const {data,error}=await supabase.from("memberships").select("tenant_id,role").eq("user_id",user.id).limit(101)
  if(error)throw new ScopeError("MEMBERSHIP_LOOKUP_FAILED",503)
  if((data??[]).length>100)throw new ScopeError("WORKSPACE_LIMIT",503)
  const memberships=(data??[]).filter(m=>typeof m.tenant_id==="string"&&uuidPattern.test(m.tenant_id))
  return {supabase,userId:user.id,memberships,tenantIds:[...new Set(memberships.map(m=>m.tenant_id as string))]}
}
