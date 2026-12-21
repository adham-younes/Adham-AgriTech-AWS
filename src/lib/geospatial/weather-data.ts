// Pure normalization of the OpenWeather current and 3-hourly forecast responses.
const record=(v:unknown):Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:{}
const finite=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&v!==-999&&v!==-9999
const bounded=(v:unknown,min:number,max:number)=>finite(v)&&v>=min&&v<=max?v:null
const temperature=(v:unknown)=>bounded(v,-100,70)
function timestamp(v:unknown):number|null{
 return finite(v)&&Number.isInteger(v)&&v>=946684800&&v<=4102444800?v:null
}
export function parseOpenWeather(currentInput:unknown,forecastInput:unknown){
 const current=record(currentInput),forecast=record(forecastInput),main=record(current.main),wind=record(current.wind)
 const observed=timestamp(current.dt),temp=temperature(main.temp)
 const offset=bounded(record(forecast.city).timezone,-43200,50400)
 if(observed===null||temp===null||offset===null||!Array.isArray(forecast.list))throw Error("FORECAST_INVALID_DATA")
 const groups=new Map<string,{min:number;max:number;rain:number;count:number;rainCount:number;conditions:Map<string,number>}>()
 const seen=new Set<number>()
 for(const input of forecast.list){
  const x=record(input),m=record(x.main),dt=timestamp(x.dt),min=temperature(m.temp_min),max=temperature(m.temp_max)
  if(dt===null||dt<observed-10800||dt>observed+6*86400||min===null||max===null||min>max||seen.has(dt))continue
  seen.add(dt)
  const date=new Date((dt+offset)*1000).toISOString().slice(0,10)
  const d=groups.get(date)??{min:Infinity,max:-Infinity,rain:0,count:0,rainCount:0,conditions:new Map<string,number>()}
  d.min=Math.min(d.min,min);d.max=Math.max(d.max,max);d.count++
  const rain=bounded(record(x.rain)["3h"],0,1000)
  if(rain!==null){d.rain+=rain;d.rainCount++}
  else if(x.rain==null)d.rainCount++ // provider omits rain when none is forecast
  const description=Array.isArray(x.weather)?record(x.weather[0]).description:null
  if(typeof description==="string" && description.trim()) d.conditions.set(description,(d.conditions.get(description)??0)+1)
  groups.set(date,d)
 }
 if(!groups.size)throw Error("FORECAST_NO_DATA")
 const description=Array.isArray(current.weather)?record(current.weather[0]).description:null
 return {status:"available" as const,source:"OpenWeather",observedAt:new Date(observed*1000).toISOString(),retrievedAt:new Date().toISOString(),current:{temperatureC:temp,humidityPct:bounded(main.humidity,0,100),windMps:bounded(wind.speed,0,150),condition:typeof description==="string"?description:null},days:[...groups].sort(([a],[b])=>a.localeCompare(b)).map(([date,d])=>({date,minC:d.min,maxC:d.max,condition:[...d.conditions].sort((a,b)=>b[1]-a[1])[0]?.[0]??"",precipMm:d.rainCount===d.count?d.rain:null,forecastSamples:d.count,partialDay:d.count!==8}))}
}
