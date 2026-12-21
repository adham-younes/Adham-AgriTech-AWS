import area from "@turf/area"
import type { Polygon } from "geojson"

type Pair = [number, number]
const same = (a: Pair, b: Pair) => a[0] === b[0] && a[1] === b[1]
function cross(a: Pair, b: Pair, c: Pair) {
  return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
}
function onSegment(a: Pair, b: Pair, p: Pair) {
  return Math.abs(cross(a,b,p)) < 1e-12 &&
    p[0] >= Math.min(a[0],b[0])-1e-12 && p[0] <= Math.max(a[0],b[0])+1e-12 &&
    p[1] >= Math.min(a[1],b[1])-1e-12 && p[1] <= Math.max(a[1],b[1])+1e-12
}
function intersect(a: Pair,b: Pair,c: Pair,d: Pair) {
  const p=cross(a,b,c),q=cross(a,b,d),r=cross(c,d,a),s=cross(c,d,b)
  return ((p>0 && q<0 || p<0 && q>0) && (r>0 && s<0 || r<0 && s>0)) ||
    onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b)
}
export function pointInRing(x: number, y: number, ring: Pair[]) {
  let inside = false
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const a=ring[i],b=ring[j]
    if ((a[1]>y)!==(b[1]>y) && x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) inside=!inside
  }
  return inside
}
export function pointInPolygon(x:number,y:number,rings:Pair[][]) {
  return pointInRing(x,y,rings[0]) && !rings.slice(1).some(r=>pointInRing(x,y,r))
}

export function validateFieldPolygon(input: unknown): { polygon: Polygon; areaM2: number } {
  if (typeof input==="string") {
    if(input.length>100_000) throw new Error("BOUNDARY_TOO_LARGE")
    try {input=JSON.parse(input)} catch {throw new Error("INVALID_BOUNDARY")}
  }
  if (!input || typeof input!=="object" || (input as {type?:string}).type!=="Polygon") throw new Error("POLYGON_REQUIRED")
  const coords=(input as {coordinates?:unknown}).coordinates
  if (!Array.isArray(coords)||coords.length<1||coords.length>12) throw new Error("INVALID_BOUNDARY")
  let total=0
  const rings:Pair[][]=coords.map(raw=>{
    if(!Array.isArray(raw)||raw.length<4||raw.length>501) throw new Error("INVALID_RING")
    total+=raw.length
    if(total>1000)throw new Error("BOUNDARY_TOO_LARGE")
    const ring:Pair[]=raw.map(p=>{
      if(!Array.isArray(p)||p.length!==2||typeof p[0]!=="number"||typeof p[1]!=="number"||
        !Number.isFinite(p[0])||!Number.isFinite(p[1])||p[0]<-180||p[0]>180||p[1]<-80||p[1]>84)
        throw new Error("INVALID_COORDINATES")
      return [p[0],p[1]]
    })
    if(!same(ring[0],ring[ring.length-1]))throw new Error("UNCLOSED_RING")
    const n=ring.length-1
    for(let i=0;i<n;i++){
      if(same(ring[i],ring[i+1]))throw new Error("DUPLICATE_VERTEX")
      for(let j=i+1;j<n;j++){
        if(j===i+1||(i===0&&j===n-1))continue
        if(intersect(ring[i],ring[i+1],ring[j],ring[j+1]))throw new Error("SELF_INTERSECTING_RING")
      }
    }
    return ring
  })
  for(let i=1;i<rings.length;i++){
    const hole=rings[i]
    if(!hole.slice(0,-1).every(p=>pointInRing(p[0],p[1],rings[0])))throw new Error("HOLE_OUTSIDE_FIELD")
    for(let j=0;j<i;j++){
      for(let a=0;a<hole.length-1;a++)for(let b=0;b<rings[j].length-1;b++){
        if(intersect(hole[a],hole[a+1],rings[j][b],rings[j][b+1]))throw new Error("INTERSECTING_RINGS")
      }
      if(j>0&&(pointInRing(hole[0][0],hole[0][1],rings[j])||pointInRing(rings[j][0][0],rings[j][0][1],hole)))throw new Error("OVERLAPPING_HOLES")
    }
  }
  const flat=rings.flat()
  const span=Math.max(...flat.map(p=>p[0]))-Math.min(...flat.map(p=>p[0]))
  if(span>2)throw new Error("FIELD_SPAN_TOO_LARGE")
  const polygon:Polygon={type:"Polygon",coordinates:rings}
  const areaM2=area(polygon)
  if(!Number.isFinite(areaM2)||areaM2<=0||areaM2>10_000_000)throw new Error("FIELD_AREA_OUT_OF_RANGE")
  return {polygon,areaM2}
}
