import {resolveTenantScope,ScopeError} from "@/lib/supabase/tenant-scope"
import {checkedId,errorResponse,ok,fieldFor} from "@/lib/supabase/mvp-data"
export const dynamic="force-dynamic"
export async function GET(_:Request,{params}:{params:Promise<{id:string}>}){
 try{
  const scope=await resolveTenantScope(),id=checkedId((await params).id)
  if(!scope.tenantIds.length)throw new ScopeError("OBSERVATION_NOT_FOUND",404)
  const {data,error}=await scope.supabase.from("mvp_observations").select("id,field_id,kind,source_key,processor_version,captured_at,payload").eq("id",id).in("tenant_id",scope.tenantIds).maybeSingle()
  if(error)throw new ScopeError("OBSERVATION_LOOKUP_FAILED",503)
  if(!data)throw new ScopeError("OBSERVATION_NOT_FOUND",404)
  const field=await fieldFor(scope,data.field_id)
  return ok({observation:data,field:{id:field.id,name:field.name}})
 }catch(e){return errorResponse(e)}
}
