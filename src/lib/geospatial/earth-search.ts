import {fromUrl} from "geotiff"
import {corroborateCdseScenes, type CatalogProvenance} from "./cdse-catalog"
import proj4 from "proj4"
import {validateFieldPolygon,pointInPolygon} from "./field-polygon"
import {normalizedDifference,enhancedVegetation,reflectance,isClearLand,summarize,spectralColor,type IndexName,type IndexSummary} from "./spectral-math"
import {utmProjection as utm} from "./field-comparison"
import {bandResolution,indexCatalog,type AnalysisIndex,type BandKey} from "./index-catalog"
import {rgbaPng} from "./png"
import type {Polygon} from "geojson"

const CATALOG="https://earth-search.aws.element84.com/v1/search"
const HOST="e84-earth-search-sentinel-data.s3.us-west-2.amazonaws.com"
const COLLECTION="sentinel-2-c1-l2a"
type Pair=[number,number]
type Rect=[number,number,number,number]
type Asset={href:string;"proj:shape":number[];"proj:transform":number[];"raster:bands"?:{scale?:number;offset?:number;nodata?:number}[]}
export type Scene={id:string;collection:string;properties:{datetime:string;"s2:product_uri"?:string;"proj:epsg":number;"eo:cloud_cover"?:number};assets:Record<string,Asset>}
type Band={data:ArrayLike<number>;width:number;height:number;x:number;y:number;res:number;scale:number;offset:number;nodata:number|null}
export type SpectralIndex=IndexSummary & {colorScale?:IndexName;resolutionM:10|20;formula:string;overlay:{dataUrl:string;corners:Pair[]}|null}
export type FieldSpectralResult={status:"verified"|"insufficient_coverage";source:"Copernicus Sentinel-2 L2A / Earth Search";catalog?:CatalogProvenance;sceneId:string;capturedAt:string;analyzedAt:string;areaM2:number;epsg:number;indices:Record<IndexName,SpectralIndex>;tileCloudCover:number|null;method:string}
function bounds(rings:Pair[][]):Rect {
  const p=rings.flat();return [Math.min(...p.map(x=>x[0])),Math.min(...p.map(x=>x[1])),Math.max(...p.map(x=>x[0])),Math.max(...p.map(x=>x[1]))]
}
function plan(asset:Asset,bbox:Rect,expected:number) {
  const t=asset?.["proj:transform"],s=asset?.["proj:shape"]
  if(!Array.isArray(t)||!Array.isArray(s)||t[0]!==expected||t[1]!==0||t[3]!==0||t[4]!==-expected||!Number.isFinite(t[2])||!Number.isFinite(t[5]))throw new Error("UNSUPPORTED_RASTER_GRID")
  const [minX,minY,maxX,maxY]=bbox
  const x0=Math.floor((minX-t[2])/expected),x1=Math.ceil((maxX-t[2])/expected)
  const y0=Math.floor((t[5]-maxY)/expected),y1=Math.ceil((t[5]-minY)/expected)
  if(x0<0||y0<0||x1>s[1]||y1>s[0])throw new Error("FIELD_NOT_FULLY_COVERED")
  const width=x1-x0,height=y1-y0
  if(width<1||height<1||width>1024||height>1024||width*height>262144)throw new Error("RASTER_WINDOW_TOO_LARGE")
  return {window:[x0,y0,x1,y1] as Rect,width,height,x:t[2]+x0*expected,y:t[5]-y0*expected}
}
async function readBand(asset:Asset,bbox:Rect,expected:number,signal:AbortSignal,isMask=false):Promise<Band>{
  if(!asset)throw new Error("REQUIRED_BAND_MISSING")
  const u=new URL(asset.href)
  if(u.protocol!=="https:"||u.hostname!==HOST||!u.pathname.endsWith(".tif"))throw new Error("UNTRUSTED_RASTER_ASSET")
  const p=plan(asset,bbox,expected),m=asset["raster:bands"]?.[0]
  if(!m||(!isMask&&(!Number.isFinite(m.scale)||!Number.isFinite(m.offset))))throw new Error("RADIOMETRIC_METADATA_MISSING")
  const tif=await fromUrl(u.href,{allowFullFile:false},signal)
  try {
    const image=await tif.getImage()
    const o=image.getOrigin(),r=image.getResolution()
    const t=asset["proj:transform"],s=asset["proj:shape"]
    if(image.getWidth()!==s[1]||image.getHeight()!==s[0]||Math.abs(o[0]-t[2])>0.01||Math.abs(o[1]-t[5])>0.01||Math.abs(r[0]-expected)>0.01||Math.abs(r[1]+expected)>0.01)throw new Error("RASTER_METADATA_MISMATCH")
    const data=await image.readRasters({window:p.window,samples:[0],interleave:true,signal})
    if(data.length!==p.width*p.height)throw new Error("RASTER_SIZE_MISMATCH")
    return {...p,data,res:expected,scale:isMask?1:m.scale!,offset:isMask?0:m.offset!,nodata:typeof m.nodata==="number"?m.nodata:null}
  } finally {await tif.close()}
}
function pixel(b:Band,x:number,y:number) {
  const col=Math.floor((x-b.x)/b.res),row=Math.floor((b.y-y)/b.res)
  return col>=0&&row>=0&&col<b.width&&row<b.height?b.data[row*b.width+col]:NaN
}
function calibrated(b:Band,x:number,y:number){return reflectance(pixel(b,x,y),b.scale,b.offset,b.nodata)}
function gridValues(grid:Band,scl:Band,rings:Pair[][],fn:(x:number,y:number)=>number|null,water=false){
  let inside=0
  const values=new Float32Array(grid.width*grid.height);values.fill(NaN)
  for(let row=0;row<grid.height;row++)for(let col=0;col<grid.width;col++){
    const x=grid.x+(col+0.5)*grid.res,y=grid.y-(row+0.5)*grid.res
    if(!pointInPolygon(x,y,rings))continue
    inside++
    const classification=pixel(scl,x,y)
    if(!isClearLand(classification)&&!(water&&classification===6))continue
    const v=fn(x,y)
    if(v!==null&&Number.isFinite(v))values[row*grid.width+col]=v
  }
  return {values,inside}
}
function index(name:IndexName,grid:Band,scl:Band,rings:Pair[][],projection:string,formula:string,fn:(x:number,y:number)=>number|null):SpectralIndex{
  const {values,inside}=gridValues(grid,scl,rings,fn)
  const stats=summarize(values,inside)
  let overlay:SpectralIndex["overlay"]=null
  if(stats.quality==="valid"){
    const rgba=new Uint8Array(values.length*4)
    for(let i=0;i<values.length;i++)rgba.set(spectralColor(values[i],name),i*4)
    const corners:Pair[]=[[grid.x,grid.y],[grid.x+grid.width*grid.res,grid.y],[grid.x+grid.width*grid.res,grid.y-grid.height*grid.res],[grid.x,grid.y-grid.height*grid.res]]
    overlay={dataUrl:"data:image/png;base64,"+rgbaPng(grid.width,grid.height,rgba).toString("base64"),corners:corners.map(p=>proj4(projection,"EPSG:4326",p) as Pair)}
  }
  return {...stats,colorScale:name,resolutionM:grid.res as 10|20,formula,overlay}
}
export async function searchFieldScenes(polygon:Polygon,endDate:Date,signal:AbortSignal):Promise<Scene[]>{
  const end=endDate.toISOString(),start=new Date(endDate.getTime()-45*86400000).toISOString()
  const r=await fetch(CATALOG,{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/geo+json"},body:JSON.stringify({collections:[COLLECTION],intersects:polygon,datetime:start+"/"+end,limit:12,sortby:[{field:"properties.datetime",direction:"desc"}]}),signal,cache:"no-store"})
  if(!r.ok)throw new Error("CATALOG_HTTP_"+r.status)
  const j=await r.json() as {features?:Scene[]}
  if (!Array.isArray(j?.features)) throw new Error("CATALOG_UNAVAILABLE")
  return j.features.filter(s=>s.collection===COLLECTION&&typeof s.id==="string"&&Number.isFinite(Date.parse(s.properties?.datetime)))
}
export async function analyzeSentinel2(input:unknown,options:{endDate?:Date;signal?:AbortSignal;scene?:Scene}={}):Promise<FieldSpectralResult>{
  const {polygon,areaM2}=validateFieldPolygon(input)
  const signal=options.signal??AbortSignal.timeout(110000)
  const scenes=options.scene?[options.scene]:await searchFieldScenes(polygon,options.endDate??new Date(),signal)
  const catalog = await corroborateCdseScenes(scenes, polygon, signal)
  const ordered = [...scenes.filter(scene => catalog.matches.has(scene.id)), ...scenes.filter(scene => !catalog.matches.has(scene.id))]
  let lastError="NO_SCENE_COVERING_FIELD"
  for(const scene of ordered.slice(0,4)){
    try{
      const epsg=scene.properties["proj:epsg"],projection=utm(epsg)
      const rings=polygon.coordinates.map(r=>r.map(p=>proj4("EPSG:4326",projection,[p[0],p[1]]) as Pair))
      const rect=bounds(rings)
      const a=scene.assets
      const keys=[["red",10],["nir",10],["blue",10],["nir08",20],["rededge1",20],["swir16",20],["scl",20]] as const
      for(const [k,res] of keys)plan(a[k],rect,res)
      // Bound parallel range reads. Retry only a transient transport failure, once.
      const bands:Band[]=[]
      for(let start=0;start<keys.length;start+=2){
        const batch=keys.slice(start,start+2)
        const loaded=await Promise.all(batch.map(async ([k,res])=>{
          try{return await readBand(a[k],rect,res,signal,k==="scl")}
          catch(e){
            if(signal.aborted||!(e instanceof TypeError)||!e.message.includes("fetch"))throw e
            await new Promise(resolve=>setTimeout(resolve,350))
            return readBand(a[k],rect,res,signal,k==="scl")
          }
        }))
        bands.push(...loaded)
      }
      const [red,nir,blue,nir08,re,swir,scl]=bands
      const value=(band:Band,x:number,y:number)=>calibrated(band,x,y)??NaN
      const indices:Record<IndexName,SpectralIndex>={
        NDVI:index("NDVI",red,scl,rings,projection,"(B08-B04)/(B08+B04)",(x,y)=>normalizedDifference(value(nir,x,y),value(red,x,y))),
        EVI:index("EVI",red,scl,rings,projection,"2.5*(B08-B04)/(B08+6*B04-7.5*B02+1)",(x,y)=>enhancedVegetation(value(nir,x,y),value(red,x,y),value(blue,x,y))),
        NDRE:index("NDRE",re,scl,rings,projection,"(B8A-B05)/(B8A+B05)",(x,y)=>normalizedDifference(value(nir08,x,y),value(re,x,y))),
        NDMI:index("NDMI",swir,scl,rings,projection,"(B8A-B11)/(B8A+B11)",(x,y)=>normalizedDifference(value(nir08,x,y),value(swir,x,y)))
      }
      const status=indices.NDVI.quality==="valid"?"verified":"insufficient_coverage"
      return {status,source:"Copernicus Sentinel-2 L2A / Earth Search",catalog:catalog.matches.get(scene.id) ?? {status:catalog.fallback},sceneId:scene.id,capturedAt:scene.properties.datetime,analyzedAt:new Date().toISOString(),areaM2,epsg,indices,tileCloudCover:Number.isFinite(scene.properties["eo:cloud_cover"])?scene.properties["eo:cloud_cover"]!:null,method:"Native 10m/20m grid; STAC scale and offset; SCL 4/5 only; polygon pixel-center mask; minimum 4 valid pixels and 30% valid coverage. Index colors encode numeric values, not a disease diagnosis."}
    }catch(e){
      lastError=e instanceof Error?e.message:"RASTER_READ_FAILED"
      if(signal.aborted)throw new Error("SATELLITE_REQUEST_TIMEOUT")
    }
  }
  throw new Error(lastError)
}

// Retrieve a provider item by its canonical ID. Asset hosts are checked again before range reads.
export async function sceneById(id:string,signal:AbortSignal):Promise<Scene>{
  if(!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,179}$/.test(id))throw Error("INVALID_SCENE")
  const url="https://earth-search.aws.element84.com/v1/collections/"+COLLECTION+"/items/"+encodeURIComponent(id)
  const response=await fetch(url,{signal,cache:"no-store",redirect:"error"})
  if(!response.ok)throw Error(response.status===404?"SCENE_NOT_FOUND":"CATALOG_UNAVAILABLE")
  const item=await response.json() as Scene
  if(item.collection!==COLLECTION||item.id!==id||!Number.isFinite(Date.parse(item.properties?.datetime)))throw Error("INVALID_SCENE")
  return item
}

export async function readSceneIndex(input:unknown,scene:Scene,indexName:AnalysisIndex,signal:AbortSignal){
  const {polygon}=validateFieldPolygon(input),definition=indexCatalog[indexName]
  const epsg=scene.properties["proj:epsg"],projection=utm(epsg)
  const rings=polygon.coordinates.map(ring=>ring.map(p=>proj4("EPSG:4326",projection,[p[0],p[1]]) as Pair))
  const bbox=bounds(rings),res=bandResolution[definition.grid],target=plan(scene.assets[definition.grid],bbox,res)
  const footprint:Rect=[target.x,target.y-target.height*res,target.x+target.width*res,target.y]
  const keys=definition.bands as BandKey[]
  const loaded=new Map<BandKey,Band>()
  for(let i=0;i<keys.length;i+=2){
    await Promise.all(keys.slice(i,i+2).map(async key=>{
      const band=await readBand(scene.assets[key],footprint,bandResolution[key],signal)
      if(band.x!==target.x||band.y!==target.y||band.width*band.res!==target.width*res||band.height*band.res!==target.height*res)throw Error("INCOMPATIBLE_BAND_GRIDS")
      loaded.set(key,band)
    }))
  }
  const grid=loaded.get(definition.grid)!
  const mask=await readBand(scene.assets.scl,footprint,20,signal,true)
  const ordered=keys.map(key=>loaded.get(key)!)
  function sample(band:Band,x:number,y:number){
    if(band.res===res)return calibrated(band,x,y)
    // Aggregate four calibrated 10 m pixels to the aligned 20 m support. Require all four.
    if(band.res!==10||res!==20)throw Error("INCOMPATIBLE_BAND_GRIDS")
    const v=[calibrated(band,x-5,y-5),calibrated(band,x+5,y-5),calibrated(band,x-5,y+5),calibrated(band,x+5,y+5)]
    return v.every((n):n is number=>n!==null)?v.reduce((a,b)=>a+b,0)/4:null
  }
  const calculate=definition.calculate as (...values:number[])=>number|null
  const {values,inside}=gridValues(grid,mask,rings,(x,y)=>{
    const input=ordered.map(b=>sample(b,x,y))
    return input.every((n):n is number=>n!==null)?calculate(...input):null
  },definition.water)
  const corners:Pair[]=[[target.x,target.y],[footprint[2],target.y],[footprint[2],footprint[1]],[target.x,footprint[1]]]
  return {values,inside,stats:summarize(values,inside),grid:{epsg,x:target.x,y:target.y,width:target.width,height:target.height,resolutionM:res,corners:corners.map(c=>proj4(projection,"EPSG:4326",c) as Pair)},sceneId:scene.id,capturedAt:scene.properties.datetime}
}
