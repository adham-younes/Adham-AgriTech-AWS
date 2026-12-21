// A bounded, data-only summary; never send raw raster imagery or arbitrary metadata to a model.
export type Evidence={kind:string;source:string;capturedAt:string;sceneId:string;values:Record<string,unknown>;quality:string}
const record=(x:unknown):Record<string,unknown>|null=>x!==null&&typeof x==="object"&&!Array.isArray(x)?x as Record<string,unknown>:null
const finite=(x:unknown):x is number=>typeof x==="number"&&Number.isFinite(x)
const count=(x:unknown):x is number=>finite(x)&&Number.isSafeInteger(x)&&x>=4
const validCoverage=(x:unknown):x is number=>finite(x)&&x>=.3&&x<=1
export function summarizeObservation(input:unknown):Evidence|null{
 const row=record(input),r=record(record(row?.payload)?.result)
 if(!row||!r||typeof row.source_key!=="string"||!/^[A-Za-z0-9_.-]{1,200}$/.test(row.source_key)||row.source_key!==r.sceneId)return null
 if(typeof row.captured_at!=="string"||typeof r.capturedAt!=="string")return null
 const date=Date.parse(row.captured_at)
 if(!Number.isFinite(date)||date!==Date.parse(r.capturedAt))return null
 const base={capturedAt:new Date(date).toISOString(),sceneId:row.source_key}
 if(row.kind==="optical"&&r.source==="Copernicus Sentinel-2 L2A / Earth Search"&&r.status==="verified"){
  const values:Record<string,unknown>={},indices=record(r.indices)
  for(const k of ["NDVI","EVI","NDRE","NDMI"]){
   const v=record(indices?.[k])
   if(!v||v.quality!=="valid"||!finite(v.mean)||!count(v.validPixels)||!validCoverage(v.coverage)||!count(v.insidePixels)||v.validPixels>v.insidePixels||Math.abs(v.coverage-v.validPixels/v.insidePixels)>1e-6||v.resolutionM!==(k==="NDVI"||k==="EVI"?10:20))continue
   if(k!=="EVI"&&Math.abs(v.mean)>1)continue
   values[k]={mean:v.mean,validPixels:v.validPixels,coverage:v.coverage,resolutionM:v.resolutionM}
  }
  if(!Object.keys(values).length)return null
  return {...base,kind:"optical",source:r.source,values,quality:"Provider-derived optical indices; not a disease or lab diagnosis"}
 }
 if(row.kind==="radar"&&r.source==="Copernicus Sentinel-1 RTC / Microsoft Planetary Computer"){
  const db=record(r.meanBackscatterDb)
  if(!finite(db?.vv)||!finite(db?.vh)||!finite(r.vhVvRatioDb)||Math.abs(db.vh-db.vv-r.vhVvRatioDb)>1e-6||!count(r.validPixels)||!count(r.insidePixels)||r.validPixels>r.insidePixels||!validCoverage(r.coverage)||Math.abs(r.coverage-r.validPixels/r.insidePixels)>1e-6)return null
  return {...base,kind:"radar",source:r.source,values:{vvDb:db.vv,vhDb:db.vh,ratioDb:r.vhVvRatioDb,coverage:r.coverage,orbit:r.orbit==="ascending"||r.orbit==="descending"?r.orbit:null,relativeOrbit:finite(r.relativeOrbit)&&Number.isInteger(r.relativeOrbit)&&r.relativeOrbit>=1&&r.relativeOrbit<=175?r.relativeOrbit:null},quality:"RTC backscatter; not direct volumetric soil moisture"}
 }
 return null
}
