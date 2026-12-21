import {assertSameOrigin, RequestInputError} from "@/lib/http/request-policy"
import {NextResponse} from "next/server"
import {resolveTenantScope,ScopeError,uuidPattern} from "@/lib/supabase/tenant-scope"
import {analyzeSentinel2} from "@/lib/geospatial/earth-search"
import {confirmObservationAccess} from "@/lib/supabase/observation-access"
import {persistObservation} from "@/lib/supabase/observations"
import {validateFieldPolygon} from "@/lib/geospatial/field-polygon"

export const runtime="nodejs"
export const dynamic="force-dynamic"
export const maxDuration=120
const activeRequests=new Set<string>()
export async function POST(request:Request,{params}:{params:Promise<{fieldId:string}>}){
  let activeUser:string|null=null
  try{
    try { assertSameOrigin(request) } catch (error) {
      if (error instanceof RequestInputError) return Response.json({error:error.code},{status:error.status})
      throw error
    }
    const {fieldId}=await params
    if(!uuidPattern.test(fieldId))throw new ScopeError("INVALID_FIELD",400)
    const {supabase,userId,tenantIds}=await resolveTenantScope()
    if(!tenantIds.length)throw new ScopeError("FIELD_NOT_FOUND",404)
    const {data:field,error}=await supabase.from("fields").select("id,name,tenant_id,geometry").eq("id",fieldId).in("tenant_id",tenantIds).maybeSingle()
    if(error)throw new ScopeError("FIELD_LOOKUP_FAILED",503)
    if(!field)throw new ScopeError("FIELD_NOT_FOUND",404)
    let polygon
    try {polygon=validateFieldPolygon(field.geometry).polygon}
    catch{throw new ScopeError("FIELD_BOUNDARY_REQUIRED",422)}
    if(activeRequests.has(userId))throw new ScopeError("ANALYSIS_ALREADY_RUNNING",429)
    activeRequests.add(userId);activeUser=userId
    const result=await analyzeSentinel2(polygon,{signal:AbortSignal.any([request.signal,AbortSignal.timeout(110000)])})
    const writable=await confirmObservationAccess(supabase,{userId,fieldId:field.id,tenantId:field.tenant_id,polygon},request.signal)
    const storage=result.status!=="verified"?{persisted:false,reason:"INSUFFICIENT_COVERAGE"}:!writable?{persisted:false,reason:"WORKSPACE_READ_ONLY"}:await persistObservation({tenantId:field.tenant_id,fieldId:field.id,kind:"optical",sceneId:result.sceneId,capturedAt:result.capturedAt,polygon,result})
    return NextResponse.json({field:{id:field.id,name:field.name,polygon},analysis:result,storage},{headers:{"cache-control":"no-store"}})
  }catch(e){
    if(e instanceof ScopeError)return NextResponse.json({error:e.code},{status:e.status,headers:{"cache-control":"no-store"}})
    const reason=e instanceof Error?e.message:""
    if (["NO_SCENE_COVERING_FIELD","FIELD_NOT_FULLY_COVERED","RASTER_WINDOW_TOO_LARGE"].includes(reason))
      return NextResponse.json({error:reason},{status:422,headers:{"cache-control":"no-store"}})
    if (reason==="SATELLITE_REQUEST_TIMEOUT" || (e instanceof Error && e.name==="TimeoutError"))
      return NextResponse.json({error:"SATELLITE_REQUEST_TIMEOUT"},{status:504,headers:{"cache-control":"no-store"}})
    return NextResponse.json({error:"SATELLITE_DATA_UNAVAILABLE"},{status:503,headers:{"cache-control":"no-store"}})
  }finally{if(activeUser)activeRequests.delete(activeUser)}
}
