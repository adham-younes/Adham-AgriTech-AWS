import "server-only"
import type {SupabaseClient} from "@supabase/supabase-js"
import {resolveTenantScope,ScopeError} from "./tenant-scope"
import {fieldFor,canWrite} from "./mvp-data"
import {observationBoundaryHash} from "./observations"

// Provider work can take over a minute; recheck user, tenant and geometry before returning or saving.
export async function confirmObservationAccess(
  client:SupabaseClient,
  expected:{userId:string;fieldId:string;tenantId:string;polygon:unknown},
  signal:AbortSignal
){
  if(signal.aborted)throw new ScopeError("ANALYSIS_CANCELLED",408)
  const scope=await resolveTenantScope(client)
  if(scope.userId!==expected.userId)throw new ScopeError("AUTH_REQUIRED",401)
  const current=await fieldFor(scope,expected.fieldId)
  if(current.tenant_id!==expected.tenantId)throw new ScopeError("FIELD_NOT_FOUND",404)
  let unchanged=false
  try{unchanged=observationBoundaryHash(current.geometry)===observationBoundaryHash(expected.polygon)}catch{}
  if(!unchanged)throw new ScopeError("FIELD_BOUNDARY_CHANGED",409)
  if(signal.aborted)throw new ScopeError("ANALYSIS_CANCELLED",408)
  return canWrite(scope,expected.tenantId)
}
