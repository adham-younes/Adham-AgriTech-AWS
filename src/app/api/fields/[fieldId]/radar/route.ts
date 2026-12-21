import {assertSameOrigin, RequestInputError} from "@/lib/http/request-policy"
import {resolveTenantScope,ScopeError} from "@/lib/supabase/tenant-scope"
import {checkedId,fieldFor,errorResponse,ok} from "@/lib/supabase/mvp-data"
import {confirmObservationAccess} from "@/lib/supabase/observation-access"
import {persistObservation} from "@/lib/supabase/observations"
import {analyzeRadar} from "@/lib/geospatial/radar"
export const runtime="nodejs"
export const dynamic="force-dynamic"
export const maxDuration=120
const busy=new Set<string>()
export async function POST(request:Request,{params}:{params:Promise<{fieldId:string}>}){
 let user:string|null=null
 try{
    try { assertSameOrigin(request) } catch (error) {
      if (error instanceof RequestInputError) return Response.json({error:error.code},{status:error.status})
      throw error
    }
 const scope=await resolveTenantScope(),f=await fieldFor(scope,checkedId((await params).fieldId))
 if(!f.geometry)throw new ScopeError("FIELD_BOUNDARY_REQUIRED",422)
 if(busy.has(scope.userId))throw new ScopeError("ANALYSIS_ALREADY_RUNNING",429)
 user=scope.userId;busy.add(user)
 const observation=await analyzeRadar(f.geometry,{signal:AbortSignal.any([request.signal,AbortSignal.timeout(110000)])})
 const writable=await confirmObservationAccess(scope.supabase,{userId:scope.userId,fieldId:f.id,tenantId:f.tenant_id,polygon:f.geometry},request.signal)
 const storage=!writable?{persisted:false,reason:"WORKSPACE_READ_ONLY"}:await persistObservation({tenantId:f.tenant_id,fieldId:f.id,kind:"radar",sceneId:observation.sceneId,capturedAt:observation.capturedAt,polygon:f.geometry,result:observation})
 return ok({field:{id:f.id,name:f.name,polygon:f.geometry},observation,storage})
 }catch(e){return errorResponse(e)}
 finally{if(user)busy.delete(user)}
}
