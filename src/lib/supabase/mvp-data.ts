import "server-only"
import {readJsonObject,RequestInputError} from "@/lib/http/request-policy"
import { NextResponse } from "next/server"
import { resolveTenantScope, ScopeError, uuidPattern } from "./tenant-scope"
import { validateFieldPolygon } from "@/lib/geospatial/field-polygon"

export const FARM_COLUMNS="id,tenant_id,name,location_name,location_lat,location_lng,country,governorate,created_at,updated_at"
export const FIELD_COLUMNS="id,tenant_id,farm_id,name,geometry,area_ha,centroid_lat,centroid_lng,crop_type,current_crop,soil_type,planting_date,irrigation_method,updated_at"
type Scope=Awaited<ReturnType<typeof resolveTenantScope>>
type RecordBody=Record<string,unknown>

export function errorResponse(error:unknown) {
  const status=error instanceof ScopeError?error.status:503
  const code=error instanceof ScopeError?error.code:"SERVICE_UNAVAILABLE"
  return NextResponse.json({error:code},{status,headers:{"cache-control":"no-store"}})
}
export function ok(data:unknown,status=200){return NextResponse.json(data,{status,headers:{"cache-control":"no-store"}})}
export function checkedId(value:unknown){if(typeof value!=="string"||!uuidPattern.test(value))throw new ScopeError("INVALID_ID",400);return value}
export function cleanText(value:unknown,max=120,required=false){
  if(value==null&&!required)return null
  if(typeof value!=="string")throw new ScopeError("INVALID_INPUT",400)
  const v=value.trim()
  if((required&&!v)||v.length>max)throw new ScopeError("INVALID_INPUT",400)
  return v||null
}
export function coord(value:unknown,max:number){
  if(value==null||value==="")return null
  if(typeof value!=="number"||!Number.isFinite(value)||Math.abs(value)>max)throw new ScopeError("INVALID_COORDINATES",400)
  return value
}
export async function body(request:Request):Promise<RecordBody>{
  try{return await readJsonObject(request,150000)}
  catch(e){if(e instanceof RequestInputError)throw new ScopeError(e.code,e.status);throw e}
}
export async function writeTenant(scope:Scope,requested:unknown){
  if(!scope.tenantIds.length){
    if(requested!=null&&requested!=="")throw new ScopeError("WORKSPACE_NOT_FOUND",404)
    const {data,error}=await scope.supabase.rpc("mvp_ensure_workspace")
    if(error||typeof data!=="string"||!uuidPattern.test(data))throw new ScopeError("CONFIRMED_WORKSPACE_REQUIRED",403)
    scope=await resolveTenantScope(scope.supabase)
  }
  const writable=scope.memberships.filter(m=>m.role==="owner"||m.role==="ops_manager")
  if(requested!=null&&requested!==""){
    const id=checkedId(requested)
    if(!writable.some(m=>m.tenant_id===id))throw new ScopeError("WORKSPACE_NOT_FOUND",404)
    return id
  }
  if(writable.length===1)return writable[0].tenant_id as string
  throw new ScopeError(writable.length?"SELECT_WORKSPACE":"WORKSPACE_READ_ONLY",writable.length?409:403)
}
export async function farmFor(scope:Scope,id:string){
  if(!scope.tenantIds.length)throw new ScopeError("FARM_NOT_FOUND",404)
  const {data,error}=await scope.supabase.from("farms").select(FARM_COLUMNS).eq("id",id).in("tenant_id",scope.tenantIds).maybeSingle()
  if(error)throw new ScopeError("FARM_LOOKUP_FAILED",503)
  if(!data)throw new ScopeError("FARM_NOT_FOUND",404)
  return data
}
export async function fieldFor(scope:Scope,id:string){
  if(!scope.tenantIds.length)throw new ScopeError("FIELD_NOT_FOUND",404)
  const {data,error}=await scope.supabase.from("fields").select(FIELD_COLUMNS).eq("id",id).in("tenant_id",scope.tenantIds).maybeSingle()
  if(error)throw new ScopeError("FIELD_LOOKUP_FAILED",503)
  if(!data)throw new ScopeError("FIELD_NOT_FOUND",404)
  return data
}
export function canWrite(scope:Scope,tenant:string){return scope.memberships.some(m=>m.tenant_id===tenant&&(m.role==="owner"||m.role==="ops_manager"))}
export async function saveField(scope:Scope,input:RecordBody,fieldId:string|null){
  const farmId=checkedId(input.farm_id)
  const farm=await farmFor(scope,farmId)
  if(!canWrite(scope,farm.tenant_id))throw new ScopeError("WORKSPACE_READ_ONLY",403)
  if(fieldId){const old=await fieldFor(scope,fieldId);if(old.tenant_id!==farm.tenant_id)throw new ScopeError("FIELD_NOT_FOUND",404)}
  const name=cleanText(input.name,120,true)
  let polygon
  try{polygon=validateFieldPolygon(input.geometry??input.boundary_coordinates).polygon}catch{throw new ScopeError("INVALID_POLYGON",422)}
  const {data,error}=await scope.supabase.rpc("mvp_save_field",{p_farm_id:farmId,p_name:name,p_geometry:polygon,p_crop:cleanText(input.crop_type),p_soil:cleanText(input.soil_type),p_field_id:fieldId})
  if(error||!data)throw new ScopeError(error?.code==="42501"?"FIELD_WRITE_DENIED":"FIELD_SAVE_FAILED",error?.code==="42501"?403:422)
  return data
}
