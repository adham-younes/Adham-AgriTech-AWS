import type { AnalysisIndex } from './index-catalog'
export type IndexName="NDVI"|"EVI"|"NDRE"|"NDMI"
export function normalizedDifference(a:number,b:number):number|null {
  const d=a+b
  return Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&b>=0&&d>1e-8?(a-b)/d:null
}
export function enhancedVegetation(nir:number,red:number,blue:number):number|null {
  const d=nir+6*red-7.5*blue+1
  return [nir,red,blue].every(x=>Number.isFinite(x)&&x>=0)&&d>1e-8?2.5*(nir-red)/d:null
}
export function reflectance(dn:number,scale:number,offset:number,nodata:number|null):number|null {
  if(!Number.isFinite(dn)||(nodata!==null&&dn===nodata))return null
  const r=dn*scale+offset
  return Number.isFinite(r)&&r>=0?r:null
}
export function isClearLand(scl:number) {return scl===4||scl===5}
export type IndexSummary={insidePixels:number;validPixels:number;coverage:number;mean:number|null;min:number|null;max:number|null;stddev:number|null;quality:"valid"|"insufficient"}
export const MIN_VALID_FIELD_PIXELS = 4
export const MIN_VALID_FIELD_COVERAGE = 0.3
export function summarize(values:Float32Array,insidePixels:number):IndexSummary {
  let n=0,mean=0,m2=0,min=Infinity,max=-Infinity
  for(const x of values)if(Number.isFinite(x)){
    n++;const d=x-mean;mean+=d/n;m2+=d*(x-mean);min=Math.min(min,x);max=Math.max(max,x)
  }
  const coverage=insidePixels>0?n/insidePixels:0
  const quality=n>=MIN_VALID_FIELD_PIXELS&&coverage>=MIN_VALID_FIELD_COVERAGE?"valid":"insufficient"
  return {insidePixels,validPixels:n,coverage,mean:quality==="valid"?mean:null,min:quality==="valid"?min:null,max:quality==="valid"?max:null,stddev:quality==="valid"?Math.sqrt(m2/n):null,quality}
}
type RGB = [number, number, number]
type Stops = [RGB, number][]
function ramp(low: RGB, middle: RGB, high: RGB): Stops {
  return [[low, -1], [middle, 0], [high, 1]]
}
// Display colors only. The numerical observations and GeoTIFF values retain their full range.
const palettes: Record<AnalysisIndex, Stops> = {
  NDVI: [[[151,42,48],-1],[[183,83,57],0],[[220,167,93],0.2],[[203,210,121],0.4],[[98,166,104],0.6],[[44,113,69],0.8],[[20,74,48],1]],
  EVI: ramp([111,65,43], [228,214,171], [26,110,84]),
  NDRE: ramp([107,70,131], [224,221,202], [38,117,83]),
  NDMI: ramp([145,82,38], [233,221,189], [28,101,153]),
  SAVI: ramp([122,72,42], [229,206,157], [46,111,63]),
  MSAVI2: ramp([127,83,51], [233,216,176], [34,109,61]),
  GNDVI: ramp([126,79,64], [225,221,167], [43,121,63]),
  NDWI: ramp([126,91,49], [222,225,196], [29,125,143]),
  MNDWI: ramp([126,84,54], [226,223,202], [35,115,163]),
  BSI: ramp([44,106,75], [228,224,207], [151,83,42]),
  NBR: ramp([123,68,88], [225,215,191], [43,113,81]),
}
export function spectralGradient(index: AnalysisIndex) {
  const stops = palettes[index].map(([color, value]) =>
    'rgb(' + color.join(',') + ') ' + (value + 1) * 50 + '%')
  return 'linear-gradient(to right,' + stops.join(',') + ')'
}
export function spectralColor(value: number, index: AnalysisIndex = 'NDVI'): [number, number, number, number] {
  if (!Number.isFinite(value)) return [0, 0, 0, 0]
  const stops = palettes[index]
  const x = Math.max(-1, Math.min(1, value))
  for (let i = 1; i < stops.length; i++) {
    const [a, low] = stops[i - 1], [b, high] = stops[i]
    if (x <= high) {
      const t = (x - low) / (high - low)
      const channel = (c: number) => Math.round(a[c] + t * (b[c] - a[c]))
      return [channel(0), channel(1), channel(2), 235]
    }
  }
  return [...stops[stops.length - 1][0], 235]
}
