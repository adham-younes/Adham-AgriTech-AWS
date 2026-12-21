import {NextResponse} from "next/server"
import {resolveTenantScope,ScopeError} from "@/lib/supabase/tenant-scope"
export const dynamic="force-dynamic"
export async function GET(){
  try{
    const {supabase,tenantIds}=await resolveTenantScope()
    if(!tenantIds.length)return NextResponse.json({fields:[]})
    const {data,error}=await supabase.from("fields").select("id,name,geometry,area_ha,crop_type,current_crop").in("tenant_id",tenantIds).order("name").limit(200)
    if(error)throw new ScopeError("FIELD_LOOKUP_FAILED",503)
    return NextResponse.json({fields:(data??[]).map(f=>({id:f.id,name:f.name,areaHa:f.area_ha,crop:f.crop_type??f.current_crop,hasGeometry:!!f.geometry}))},{headers:{"cache-control":"no-store"}})
  }catch(e){
    return NextResponse.json({error:e instanceof ScopeError?e.code:"FIELD_LOOKUP_FAILED"},{status:e instanceof ScopeError?e.status:503})
  }
}
