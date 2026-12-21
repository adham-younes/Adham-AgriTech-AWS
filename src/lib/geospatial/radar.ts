import "server-only"
import {fromUrl} from "geotiff"
import proj4 from "proj4"
import {validateFieldPolygon,pointInPolygon} from "./field-polygon"
import {rgbaPng} from "./png"
type Pair=[number,number]
type RadarScene={id:string;collection:string;properties:Record<string,any>;assets:Record<string,{href:string;"raster:bands"?:{nodata?:number}[]}>}
const CATALOG="https://planetarycomputer.microsoft.com/api/stac/v1/search"
const HOST="sentinel1euwestrtc.blob.core.windows.net"
async function signedRaster(asset:string,signal:AbortSignal){
 const url=new URL(asset)
 if(url.protocol!=="https:"||url.hostname!==HOST||!url.pathname.startsWith("/sentinel1-grd-rtc/")||url.search)throw Error("UNTRUSTED_RADAR_ASSET")
 const r=await fetch("https://planetarycomputer.microsoft.com/api/sas/v1/sign?"+new URLSearchParams({href:url.href}),{signal,cache:"no-store"})
 if(!r.ok)throw Error("RADAR_DATA_UNAVAILABLE")
 const j=await r.json(),signed=new URL(j.href)
 if(signed.protocol!=="https:"||signed.hostname!==HOST||signed.pathname!==url.pathname)throw Error("RADAR_DATA_UNAVAILABLE")
 return signed.href
}
export async function analyzeRadar(input:unknown,options:{scene?:RadarScene;signal?:AbortSignal}={}){
 const {polygon,areaM2}=validateFieldPolygon(input)
 const signal=options.signal??AbortSignal.timeout(110000)
 let scenes:RadarScene[]
 if(options.scene)scenes=[options.scene]
 else{
 const end=new Date(),start=new Date(end.getTime()-90*86400000)
 const r=await fetch(CATALOG,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({collections:["sentinel-1-rtc"],intersects:polygon,datetime:start.toISOString()+"/"+end.toISOString(),limit:6,sortby:[{field:"properties.datetime",direction:"desc"}]}),signal,cache:"no-store"})
 if(!r.ok)throw Error("RADAR_CATALOG_UNAVAILABLE")
 scenes=(await r.json()).features??[]
 }
 for(const s of scenes.slice(0,3)){
  try{
   if(s.collection!=="sentinel-1-rtc"||!s.assets?.vv||!s.assets?.vh)continue
   const p=s.properties,epsg=Number(String(p["proj:code"]??p["proj:epsg"]).replace("EPSG:",""))
   if(!((epsg>=32601&&epsg<=32660)||(epsg>=32701&&epsg<=32760)))continue
   const crs="+proj=utm +zone="+(epsg%100)+(epsg>=32701?" +south":"")+" +datum=WGS84 +units=m +no_defs"
   const rings=polygon.coordinates.map(r=>r.map(x=>proj4("EPSG:4326",crs,[x[0],x[1]]) as Pair))
   const flat=rings.flat(),tx=p["proj:transform"],shape=p["proj:shape"]
   if(!Array.isArray(tx)||!Array.isArray(shape)||tx[0]!==10||tx[1]!==0||tx[3]!==0||tx[4]!==-10)continue
   const x0=Math.floor((Math.min(...flat.map(x=>x[0]))-tx[2])/10),x1=Math.ceil((Math.max(...flat.map(x=>x[0]))-tx[2])/10)
   const y0=Math.floor((tx[5]-Math.max(...flat.map(x=>x[1])))/10),y1=Math.ceil((tx[5]-Math.min(...flat.map(x=>x[1])))/10)
   const w=x1-x0,h=y1-y0
   if(x0<0||y0<0||x1>shape[1]||y1>shape[0]||w<1||h<1||w*h>262144)continue
   const bands=await Promise.all(["vv","vh"].map(async k=>{
    const href=await signedRaster(s.assets[k].href,signal),tif=await fromUrl(href,{allowFullFile:false},signal)
    try{const im=await tif.getImage(),o=im.getOrigin(),r=im.getResolution();if(im.getWidth()!==shape[1]||im.getHeight()!==shape[0]||Math.abs(o[0]-tx[2])>.01||Math.abs(o[1]-tx[5])>.01||Math.abs(r[0]-10)>.01||Math.abs(r[1]+10)>.01)throw Error("RADAR_GRID_MISMATCH")
    const v=await im.readRasters({window:[x0,y0,x1,y1],samples:[0],interleave:true,signal});if(v.length!==w*h)throw Error("RADAR_GRID_MISMATCH");return v}
    finally{await tif.close()}
   }))
   let inside=0,valid=0,sumV=0,sumH=0
   const vvRgba=new Uint8Array(w*h*4),vhRgba=new Uint8Array(w*h*4)
   const left=tx[2]+x0*10,top=tx[5]-y0*10
   const color=(v:number,min:number,max:number)=>{const t=Math.max(0,Math.min(1,(10*Math.log10(v)-min)/(max-min)));return [Math.round(31+205*t),Math.round(44+196*t),Math.round(73+151*t),235]}
   for(let row=0;row<h;row++)for(let col=0;col<w;col++){
    const i=row*w+col,x=left+(col+.5)*10,y=top-(row+.5)*10
    if(!pointInPolygon(x,y,rings))continue
    inside++;const vv=Number(bands[0][i]),vh=Number(bands[1][i])
    if(!Number.isFinite(vv)||!Number.isFinite(vh)||vv<=0||vh<=0||vv===s.assets.vv["raster:bands"]?.[0]?.nodata||vh===s.assets.vh["raster:bands"]?.[0]?.nodata)continue
    valid++;sumV+=vv;sumH+=vh;vvRgba.set(color(vv,-25,0),i*4);vhRgba.set(color(vh,-35,-5),i*4)
   }
   if(valid<4||inside===0||valid/inside<.3)continue
   const corners:Pair[]=[[left,top],[left+w*10,top],[left+w*10,top-h*10],[left,top-h*10]].map(x=>proj4(crs,"EPSG:4326",x) as Pair)
   return {source:"Copernicus Sentinel-1 RTC / Microsoft Planetary Computer",sceneId:s.id,capturedAt:p.datetime,areaM2,pixelSpacingM:10,nominalResolutionM:[p["sar:resolution_range"]??null,p["sar:resolution_azimuth"]??null],orbit:p["sat:orbit_state"]??null,relativeOrbit:p["sat:relative_orbit"]??null,insidePixels:inside,validPixels:valid,coverage:valid/inside,meanLinear:{vv:sumV/valid,vh:sumH/valid},meanBackscatterDb:{vv:10*Math.log10(sumV/valid),vh:10*Math.log10(sumH/valid)},vhVvRatioDb:10*Math.log10(sumH/sumV),overlay:{vv:"data:image/png;base64,"+rgbaPng(w,h,vvRgba).toString("base64"),vh:"data:image/png;base64,"+rgbaPng(w,h,vhRgba).toString("base64"),corners},method:"Polygon pixel-center mask; positive linear RTC power; dB of mean linear power. No retrieval of volumetric soil moisture, no diagnosis. Compare only similar orbit and acquisition geometry."}
  }catch{if(signal.aborted)throw Error("RADAR_REQUEST_TIMEOUT")}
 }
 throw Error("RADAR_NO_VALID_OBSERVATION")
}
