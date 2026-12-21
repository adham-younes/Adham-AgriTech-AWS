import {resolveTenantScope,ScopeError} from "@/lib/supabase/tenant-scope"
import {checkedId,fieldFor,errorResponse,ok} from "@/lib/supabase/mvp-data"
import {climateHistory,modeledSoil,fieldForecast} from "@/lib/geospatial/environment"
export const runtime="nodejs"
export const dynamic="force-dynamic"
export const maxDuration=120
export async function GET(request:Request,{params}:{params:Promise<{fieldId:string}>}){
 try{
 const scope=await resolveTenantScope(),f=await fieldFor(scope,checkedId((await params).fieldId))
 if(f.centroid_lat==null||f.centroid_lng==null)throw new ScopeError("FIELD_BOUNDARY_REQUIRED",422)
 const point={lat:Number(f.centroid_lat),lon:Number(f.centroid_lng)},kind=new URL(request.url).searchParams.get("kind")
 if(kind==="soil")return ok({field:{id:f.id,name:f.name},soil:await modeledSoil(point)})
 if(kind==="history"){
   try{return ok({field:{id:f.id,name:f.name},history:await climateHistory(point)})}
   catch{throw new ScopeError("WEATHER_PROVIDER_UNAVAILABLE",503)}
 }
 if(kind!=="weather")throw new ScopeError("INVALID_REQUEST",400)
 const [history,forecast]=await Promise.allSettled([climateHistory(point),fieldForecast(point)])
 if(history.status==="rejected"&&(forecast.status==="rejected"||forecast.value.status!=="available"))throw new ScopeError("WEATHER_PROVIDER_UNAVAILABLE",503)
 return ok({field:{id:f.id,name:f.name},history:history.status==="fulfilled"?history.value:null,forecast:forecast.status==="fulfilled"?forecast.value:null})
 }catch(e){return errorResponse(e)}
}
