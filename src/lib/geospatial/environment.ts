import "server-only"
import {fromArrayBuffer} from "geotiff"
import {parseOpenWeather} from "./weather-data"
export type GeoPoint={lat:number;lon:number}
const providerFetch=(url:string,options:RequestInit & {next?:{revalidate:number}})=>fetch(url,options)
const finite=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&v!==-999&&v!==-9999
export function checkedPoint(p:GeoPoint){if(!finite(p.lat)||!finite(p.lon)||Math.abs(p.lat)>90||Math.abs(p.lon)>180)throw Error("INVALID_POINT");return p}
function day(d:Date){return d.toISOString().slice(0,10).replace(/-/g,"")}
export function referenceEt0(lat:number,date:string,min:number,max:number,mean:number){
 // Hargreaves-Samani, FAO-56 extraterrestrial radiation. Ra converted from MJ/m²/day to equivalent mm/day.
 if(![lat,min,max,mean].every(Number.isFinite)||max<min||mean<min||mean>max||Math.abs(lat)>=66)return null
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return null
 const dt=new Date(date+"T12:00:00Z");if(!Number.isFinite(dt.getTime())||dt.toISOString().slice(0,10)!==date)return null
 const j=Math.floor((Date.UTC(dt.getUTCFullYear(),dt.getUTCMonth(),dt.getUTCDate())-Date.UTC(dt.getUTCFullYear(),0,1))/86400000)+1
 const phi=lat*Math.PI/180,dr=1+0.033*Math.cos(2*Math.PI*j/365),delta=0.409*Math.sin(2*Math.PI*j/365-1.39)
 const ws=Math.acos(Math.max(-1,Math.min(1,-Math.tan(phi)*Math.tan(delta))))
 const ra=(24*60/Math.PI)*0.0820*dr*(ws*Math.sin(phi)*Math.sin(delta)+Math.cos(phi)*Math.cos(delta)*Math.sin(ws))
 return Math.max(0,0.0023*(mean+17.8)*Math.sqrt(max-min)*ra*0.408)
}
const record=(v:unknown):Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{}
export function normalizeClimate(input:unknown,point:GeoPoint,start:Date,end:Date){
 const p=checkedPoint(point),j=record(input),header=record(j.header),parameters=record(j.parameters),s=record(record(j.properties).parameter)
 const startKey=day(start),endKey=day(end)
 if(header.start!==startKey||header.end!==endKey||!Object.keys(record(s.T2M)).length)throw Error("CLIMATE_INVALID_DATA")
 const fill=header.fill_value
 const value=(name:string,k:string,min:number,max:number,units:string)=>{
  const v=record(s[name])[k]
  return record(parameters[name]).units===units&&finite(v)&&v!==fill&&v>=min&&v<=max?v:null
 }
 const days=[]
 for(let t=start.getTime();t<=end.getTime();t+=86400000){
  const k=day(new Date(t)),date=k.slice(0,4)+"-"+k.slice(4,6)+"-"+k.slice(6,8)
  const rawMin=value("T2M_MIN",k,-100,70,"C"),rawMax=value("T2M_MAX",k,-100,70,"C"),rawMean=value("T2M",k,-100,70,"C")
  const consistent=!(rawMin!==null&&rawMax!==null&&rawMin>rawMax)&&!(rawMean!==null&&((rawMin!==null&&rawMean<rawMin)||(rawMax!==null&&rawMean>rawMax)))
  const min=consistent?rawMin:null,max=consistent?rawMax:null,mean=consistent?rawMean:null
  const radiationMj=value("ALLSKY_SFC_SW_DWN",k,0,50,"MJ/m^2/day")
  const radiationKwh=value("ALLSKY_SFC_SW_DWN",k,0,50/3.6,"kW-hr/m^2/day")
  days.push({date,meanC:mean,minC:min,maxC:max,precipMm:value("PRECTOTCORR",k,0,2000,"mm/day"),humidityPct:value("RH2M",k,0,100,"%"),radiationKwhM2:radiationMj===null?radiationKwh:radiationMj/3.6,et0EstimateMm:min!==null&&max!==null&&mean!==null?referenceEt0(p.lat,date,min,max,mean):null})
 }
 if(!days.some(x=>x.meanC!==null))throw Error("CLIMATE_NO_DATA")
 const version=record(header.api).version
 return {source:"NASA POWER daily agroclimatology",version:typeof version==="string"?version:null,retrievedAt:new Date().toISOString(),point:{lat:p.lat,lon:p.lon},resolution:"Source-native regional model grid; not a farm weather station",period:"Historical window ending 30 days before request",method:"Hargreaves-Samani reference ET0 estimate, not crop irrigation demand",days}
}
export async function climateHistory(point:GeoPoint){
 const p=checkedPoint(point),end=new Date(Date.now()-30*86400000),start=new Date(end.getTime()-6*86400000)
 const q=new URLSearchParams({parameters:"T2M,T2M_MAX,T2M_MIN,PRECTOTCORR,RH2M,ALLSKY_SFC_SW_DWN",community:"AG",longitude:p.lon.toFixed(2),latitude:p.lat.toFixed(2),start:day(start),end:day(end),format:"JSON"})
 const r=await providerFetch("https://power.larc.nasa.gov/api/temporal/daily/point?"+q,{signal:AbortSignal.timeout(25000),next:{revalidate:86400}})
 if(!r.ok)throw Error("CLIMATE_PROVIDER_UNAVAILABLE")
 return normalizeClimate(await r.json(),p,start,end)
}
const properties={
 phh2o:{label:"pH",factor:10,unit:"pH",min:0,max:14},
 clay:{label:"Clay",factor:10,unit:"%",min:0,max:100},
 sand:{label:"Sand",factor:10,unit:"%",min:0,max:100},
 soc:{label:"Organic carbon",factor:10,unit:"g/kg",min:0,max:1000},
} as const
type SoilProperty=keyof typeof properties
async function soilValue(point:GeoPoint,prop:SoilProperty,stat:"mean"|"Q0.05"|"Q0.95"){
 const p=checkedPoint(point),x=Number(p.lon.toFixed(3)),y=Number(p.lat.toFixed(3)),d=.0025
 const q=new URLSearchParams({map:"/map/"+prop+".map",SERVICE:"WCS",VERSION:"2.0.1",REQUEST:"GetCoverage",COVERAGEID:prop+"_0-5cm_"+stat,FORMAT:"GEOTIFF_INT16",SUBSETTINGCRS:"http://www.opengis.net/def/crs/EPSG/0/4326",OUTPUTCRS:"http://www.opengis.net/def/crs/EPSG/0/4326"})
 q.append("SUBSET","long("+(x-d).toFixed(5)+","+(x+d).toFixed(5)+")");q.append("SUBSET","lat("+(y-d).toFixed(5)+","+(y+d).toFixed(5)+")")
 const r=await providerFetch("https://maps.isric.org/mapserv?"+q,{signal:AbortSignal.timeout(15000),next:{revalidate:604800}})
 if(!r.ok||!r.headers.get("content-type")?.includes("tiff"))throw Error("SOIL_PROVIDER_UNAVAILABLE")
 const bytes=await r.arrayBuffer();if(bytes.byteLength>2_000_000)throw Error("SOIL_RESPONSE_TOO_LARGE")
 const tif=await fromArrayBuffer(bytes)
 try{
 const im=await tif.getImage();const [left,bottom,right,top]=im.getBoundingBox()
 if(p.lon<left||p.lon>right||p.lat<bottom||p.lat>top)throw Error("SOIL_COVERAGE_MISMATCH")
 const w=im.getWidth(),h=im.getHeight();if(w*h>16384)throw Error("SOIL_GRID_TOO_LARGE")
 const col=Math.min(w-1,Math.max(0,Math.floor((p.lon-left)/(right-left)*w))),row=Math.min(h-1,Math.max(0,Math.floor((top-p.lat)/(top-bottom)*h)))
 const raw=await im.readRasters({window:[col,row,col+1,row+1],samples:[0],interleave:true})
 const value=Number(raw[0])/properties[prop].factor
 if(!finite(value)||Number(raw[0])===im.getGDALNoData()||value<properties[prop].min||value>properties[prop].max)return null
 return value
 }finally{await tif.close()}
}
export async function modeledSoil(point:GeoPoint){
 const values:Record<string,{value:number|null;unit:string;lower?:number|null;upper?:number|null}>={}
 // Sequential requests respect shared-provider capacity; a failed property stays missing.
 for(const prop of Object.keys(properties) as SoilProperty[]){
  let value:number|null=null;try{value=await soilValue(point,prop,"mean")}catch{}
  values[prop]={value,unit:properties[prop].unit}
 }
 if(values.phh2o.value!==null){
  try{values.phh2o.lower=await soilValue(point,"phh2o","Q0.05")}catch{values.phh2o.lower=null}
  try{values.phh2o.upper=await soilValue(point,"phh2o","Q0.95")}catch{values.phh2o.upper=null}
  if(values.phh2o.lower!=null&&values.phh2o.upper!=null&&values.phh2o.lower>values.phh2o.upper){values.phh2o.lower=null;values.phh2o.upper=null}
 }
 if(!Object.values(values).some(v=>v.value!==null))throw Error("SOIL_NO_DATA")
 return {source:"ISRIC SoilGrids 2.0 WCS · CC BY 4.0",depthCm:[0,5],nativeResolutionM:250,retrievedAt:new Date().toISOString(),interpretation:"Modeled regional predictions, not laboratory measurements or current soil moisture",values}
}
export async function fieldForecast(point:GeoPoint){
 const p=checkedPoint(point),key=process.env.OPENWEATHER_API_KEY
 if(!key)return {status:"unavailable" as const,reason:"FORECAST_PROVIDER_NOT_CONFIGURED"}
 const q=new URLSearchParams({lat:String(p.lat),lon:String(p.lon),appid:key,units:"metric",lang:"en"})
 const [a,b]=await Promise.all([providerFetch("https://api.openweathermap.org/data/2.5/weather?"+q,{signal:AbortSignal.timeout(15000),next:{revalidate:600}}),providerFetch("https://api.openweathermap.org/data/2.5/forecast?"+q,{signal:AbortSignal.timeout(15000),next:{revalidate:1800}})])
 if(!a.ok||!b.ok)throw Error("FORECAST_PROVIDER_UNAVAILABLE")
 const current=await a.json(),forecast=await b.json()
 return parseOpenWeather(current,forecast)
}
