import {resolveTenantScope,ScopeError} from "@/lib/supabase/tenant-scope"
import {checkedId,errorResponse,ok,fieldFor} from "@/lib/supabase/mvp-data"
export const dynamic="force-dynamic"
export async function GET(request:Request){
 try{
  const scope=await resolveTenantScope()
  if(!scope.tenantIds.length)return ok({observations:[]})
  let q=scope.supabase.from("mvp_observations").select("id,field_id,kind,source_key,processor_version,captured_at,created_at").in("tenant_id",scope.tenantIds)
  const id=new URL(request.url).searchParams.get("field_id")
  if(id){await fieldFor(scope,checkedId(id));q=q.eq("field_id",id)}
  const {data,error}=await q.order("captured_at",{ascending:false}).limit(100)
  if(error)throw new ScopeError("OBSERVATION_LOOKUP_FAILED",503)
  return ok({observations:data??[]})
 }catch(e){return errorResponse(e)}
}
