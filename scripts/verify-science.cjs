const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),ts=require("typescript");
const {inflateSync}=require("node:zlib");
function load(relative,mocks={}){
 const file=path.join(__dirname,"../src",relative);
 const js=ts.transpileModule(fs.readFileSync(file,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const m={exports:{}};
 new Function("require","module","exports",js)(name=>Object.hasOwn(mocks,name)?mocks[name]:require(name),m,m.exports);
 return m.exports;
}
const m=load("lib/geospatial/spectral-math.ts");
const e=load("lib/geospatial/environment.ts",{"server-only":{},"geotiff":{},"./weather-data":load("lib/geospatial/weather-data.ts")});
const g=load("lib/geospatial/field-polygon.ts");
const {rgbaPng}=load("lib/geospatial/png.ts");
const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<=t,`${a} differs from ${b}`);
test("NDVI/NDRE/NDMI use normalized band differences",()=>{near(m.normalizedDifference(.6,.2),.5);near(m.normalizedDifference(.6,.3),1/3);near(m.normalizedDifference(.6,.4),.2);near(m.normalizedDifference(.2,.6),-.5)});
test("EVI reference reflectances",()=>near(m.enhancedVegetation(.4,.08,.04),.5063291139240507));
test("invalid spectral input remains null",()=>{for(const a of [[0,0],[-1,2],[NaN,1],[1,Infinity]])assert.equal(m.normalizedDifference(...a),null);assert.equal(m.enhancedVegetation(.1,.1,1),null)});
test("reflectance scaling honors no-data and offset",()=>{near(m.reflectance(4500,.0001,-.1,0),.35);assert.equal(m.reflectance(0,.0001,0,0),null);assert.equal(m.reflectance(1,.0001,-.1,null),null)});
test("only SCL classes 4 and 5 count as clear land",()=>assert.deepEqual(Array.from({length:12},(_,i)=>i).filter(m.isClearLand),[4,5]));
test("statistics ignore NaN and compute population deviation",()=>{const s=m.summarize(Float32Array.of(1,2,3,4,NaN),5);near(s.mean,2.5);near(s.stddev,Math.sqrt(1.25));near(s.coverage,.8);assert.equal(s.quality,"valid")});
test("insufficient sample or coverage cannot produce a mean",()=>{for(const [v,n] of [[Float32Array.of(1,2,3),3],[Float32Array.of(1,2,3,4),20]]){const s=m.summarize(v,n);assert.equal(s.quality,"insufficient");assert.equal(s.mean,null)}});
test("palette endpoints and missing-data transparency",()=>{assert.deepEqual(m.spectralColor(-1),[151,42,48,235]);assert.deepEqual(m.spectralColor(1),[20,74,48,235]);assert.equal(m.spectralColor(NaN)[3],0)});
test("each index legend uses its raster colors, clamps only displayed values and leaves missing pixels clear", () => {
  const seen = new Set();
  for (const index of ["NDVI","EVI","NDRE","NDMI","SAVI","MSAVI2","GNDVI","NDWI","MNDWI","BSI","NBR"]) {
    const legend = m.spectralGradient(index);
    for (const [value, position] of [[-1,0],[0,50],[1,100]]) {
      const color = m.spectralColor(value,index).slice(0,3).join(",");
      assert.ok(legend.includes("rgb(" + color + ") " + position + "%"));
    }
    assert.deepEqual(m.spectralColor(2,index),m.spectralColor(1,index));
    assert.equal(m.spectralColor(NaN,index)[3],0);
    seen.add(legend);
  }
  assert.equal(seen.size,11);
});
const outer=[[32.53,25.30],[32.535,25.30],[32.535,25.305],[32.53,25.305],[32.53,25.30]];
const hole=[[32.531,25.301],[32.532,25.301],[32.532,25.302],[32.531,25.302],[32.531,25.301]];
test("polygon holes reduce area and exclude pixels",()=>{const a=g.validateFieldPolygon({type:"Polygon",coordinates:[outer]}),b=g.validateFieldPolygon({type:"Polygon",coordinates:[outer,hole]});assert.ok(a.areaM2>b.areaM2&&b.areaM2>0);assert.equal(g.pointInPolygon(32.5315,25.3015,[outer,hole]),false);assert.equal(g.pointInPolygon(32.534,25.304,[outer,hole]),true)});
test("invalid polygons cannot enter analysis",()=>{for(const coords of [[outer.slice(0,-1)],[[outer[0],outer[2],outer[1],outer[3],outer[0]]],[outer,hole.map(([x,y])=>[x+.1,y])]])assert.throws(()=>g.validateFieldPolygon({type:"Polygon",coordinates:coords}))});
test("reference ET0 matches fixed numerical example",()=>near(e.referenceEt0(25.302,"2026-10-20",18.5,31.05,24.36),4.027380308955812,1e-9));
test("ET0 rejects inconsistent temperature and invalid dates",()=>{for(const a of [[25,"2026-02-30",10,20,15],[25,"2026-10-20",10,20,25],[25,"2026-10-20",20,10,15],[90,"2026-10-20",10,20,15]])assert.equal(e.referenceEt0(...a),null);assert.equal(e.referenceEt0(25,"2026-10-20",15,15,15),0)});
function decodePng(png){assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);let p=8,w,h,parts=[];while(p<png.length){const n=png.readUInt32BE(p),t=png.toString("ascii",p+4,p+8),v=png.subarray(p+8,p+8+n);if(t==="IHDR"){w=v.readUInt32BE(0);h=v.readUInt32BE(4);assert.equal(v[9],6)}if(t==="IDAT")parts.push(v);p+=n+12}const raw=inflateSync(Buffer.concat(parts));assert.equal(raw.length,h*(1+w*4));let visible=0;for(let y=0;y<h;y++){assert.equal(raw[y*(1+w*4)],0);for(let x=0;x<w;x++)if(raw[y*(1+w*4)+1+x*4+3])visible++}return {w,h,visible}}
test("PNG encoder roundtrip preserves transparent pixels",()=>assert.deepEqual(decodePng(rgbaPng(2,1,Uint8Array.of(1,2,3,255,0,0,0,0))),{w:2,h:1,visible:1}));
const evidenceDir=process.env.SCIENCE_EVIDENCE_DIR;
if(evidenceDir){
 const read=n=>JSON.parse(fs.readFileSync(path.join(evidenceDir,n+".json")));
 test("previous real Sentinel-2 rasters agree with reported valid counts",()=>{const o=read("spectral-live-result");for(const k of ["NDVI","EVI","NDRE","NDMI"]){const v=o.indices[k];assert.equal(decodePng(fs.readFileSync(path.join(evidenceDir,"spectral-"+k+".png"))).visible,v.validPixels);assert.ok(v.mean>=v.min&&v.mean<=v.max)}});
 test("previous real Sentinel-1 linear-to-dB conversion and masks",()=>{const o=read("radar-engine-live");near(o.meanBackscatterDb.vv,10*Math.log10(o.meanLinear.vv));near(o.meanBackscatterDb.vh,10*Math.log10(o.meanLinear.vh));near(o.vhVvRatioDb,10*Math.log10(o.meanLinear.vh/o.meanLinear.vv));near(o.coverage,o.validPixels/o.insidePixels);for(const k of ["vv","vh"])assert.equal(decodePng(fs.readFileSync(path.join(evidenceDir,"radar-"+k+".png"))).visible,o.validPixels)});
 test("previous real NASA POWER ET0 outputs recompute for every day",()=>{const o=read("climate-engine-live");assert.equal(o.days.length,7);for(const d of o.days)near(e.referenceEt0(o.point.lat,d.date,d.minC,d.maxC,d.meanC),d.et0EstimateMm,1e-9)});
}

const {parseOpenWeather}=load("lib/geospatial/weather-data.ts");
const epoch=Date.parse("2026-11-25T00:00:00Z")/1000;
const current={dt:epoch,main:{temp:24,humidity:52},wind:{speed:3}};
const sample=(dt,extra={})=>({dt,main:{temp_min:20,temp_max:25},...extra});
const forecast=(list,timezone=0)=>({city:{timezone},list});
test("forecast refuses missing location timezone, invalid current, or empty valid samples",()=>{
 for(const [a,b] of [[current,forecast([])],[{...current,dt:1e30},forecast([sample(epoch)])],[current,{list:[sample(epoch)]}],[current,forecast([sample(epoch,{main:{temp_min:30,temp_max:20}})])]])assert.throws(()=>parseOpenWeather(a,b));
});
test("forecast sums only unique valid local-day samples and marks partial days",()=>{
 const x=parseOpenWeather(current,forecast([sample(epoch+21*3600,{rain:{"3h":2}}),sample(epoch+21*3600,{rain:{"3h":9}}),sample(epoch+24*3600),sample(epoch+27*3600,{rain:{"3h":3}})],7200));
 assert.equal(x.days.length,2);assert.equal(x.days[0].forecastSamples,1);assert.equal(x.days[0].precipMm,2);assert.equal(x.days[1].precipMm,3);assert.equal(x.days[1].partialDay,true);
});
test("forecast invalid precipitation and current secondary values stay missing",()=>{
 const x=parseOpenWeather({...current,main:{temp:24,humidity:101},wind:{speed:-1}},forecast([sample(epoch,{rain:{"3h":-1}})]));
 assert.equal(x.days[0].precipMm,null);assert.equal(x.current.humidityPct,null);assert.equal(x.current.windMps,null);
});
test("forecast full eight unique 3-hourly samples form a complete local day",()=>{
 const x=parseOpenWeather(current,forecast(Array.from({length:8},(_,i)=>sample(epoch+i*10800))));
 assert.equal(x.days[0].partialDay,false);assert.equal(x.days[0].precipMm,0);
});

const {summarizeObservation}=load("lib/ai/observation-evidence.ts");
const {observationBoundaryHash}=load("lib/supabase/observations.ts",{"server-only":{},"@/lib/db/server-client":{createServiceDbClient(){throw Error("unexpected service client")}},"@/lib/geospatial/field-polygon":g});
const scene="TEST_SCENE_1", captured="2026-11-25T08:33:22.395Z";
const validIndex={quality:"valid",mean:.6,insidePixels:10,validPixels:5,coverage:.5,resolutionM:10,overlay:{raw:"not for AI"}};
const optical=(changes={})=>({kind:"optical",source_key:scene,captured_at:captured,payload:{result:{source:"Copernicus Sentinel-2 L2A / Earth Search",sceneId:scene,capturedAt:captured,status:"verified",indices:{NDVI:validIndex},...changes}}});
const radar=(changes={})=>({kind:"radar",source_key:scene,captured_at:captured,payload:{result:{source:"Copernicus Sentinel-1 RTC / Microsoft Planetary Computer",sceneId:scene,capturedAt:captured,meanBackscatterDb:{vv:-8,vh:-15},vhVvRatioDb:-7,validPixels:5,insidePixels:10,coverage:.5,orbit:"ascending",relativeOrbit:58,...changes}}});
test("AI evidence excludes raw imagery and incomplete indices",()=>{
 const summary=summarizeObservation(optical({indices:{NDVI:validIndex,EVI:{...validIndex,quality:"insufficient"}}}));
 assert.deepEqual(summary.values,{NDVI:{mean:.6,validPixels:5,coverage:.5,resolutionM:10}});
 assert.ok(!JSON.stringify(summary).includes("overlay"));
});
test("AI evidence refuses invalid provenance, capture date or scene mismatch",()=>{
 for(const row of [null,{},optical({source:"unknown"}),optical({status:"insufficient"}),optical({sceneId:"different"}),optical({capturedAt:"not-a-date"}),{...optical(),captured_at:"2026-11-24T00:00:00Z"}])assert.equal(summarizeObservation(row),null);
});
test("AI evidence refuses empty, nonfinite, undercovered and inconsistent optical data",()=>{
 for(const v of [{}, {...validIndex,mean:Infinity},{...validIndex,mean:1.2},{...validIndex,validPixels:3,coverage:.3},{...validIndex,coverage:.1},{...validIndex,coverage:.9},{...validIndex,resolutionM:20}])assert.equal(summarizeObservation(optical({indices:{NDVI:v}})),null);
});
test("AI evidence checks radar ratio and coverage; omits arbitrary orbit strings",()=>{
 assert.equal(summarizeObservation(radar()).values.ratioDb,-7);
 assert.equal(summarizeObservation(radar({orbit:"untrusted text"})).values.orbit,null);
 for(const r of [{vhVvRatioDb:1},{coverage:1.1},{validPixels:2},{meanBackscatterDb:{vv:NaN,vh:-15}},{coverage:.9}])assert.equal(summarizeObservation(radar(r)),null);
});
test("observation boundary hash ignores JSON property order but detects edited geometry",()=>{
 const a={type:"Polygon",coordinates:[outer]},b={coordinates:[outer],type:"Polygon"};
 assert.equal(observationBoundaryHash(a),observationBoundaryHash(b));
 assert.notEqual(observationBoundaryHash(a),observationBoundaryHash({type:"Polygon",coordinates:[outer,hole]}));
 assert.throws(()=>observationBoundaryHash(null));
});
if(evidenceDir){
 test("AI summary accepts archived real optical and radar observations without raster payloads",()=>{
  for(const [kind,name] of [["optical","spectral-live-result"],["radar","radar-engine-live"]]){
   const result=JSON.parse(fs.readFileSync(path.join(evidenceDir,name+".json")));
   const summary=summarizeObservation({kind,source_key:result.sceneId,captured_at:result.capturedAt,payload:{result}});
   assert.ok(summary,kind);assert.ok(Object.keys(summary.values).length>0);assert.ok(!JSON.stringify(summary).includes("overlay"));
  }
 });
}


const climateStart=new Date("2026-10-20T00:00:00Z"),climateEnd=new Date("2026-10-21T00:00:00Z"),climatePoint={lat:25.302,lon:32.53};
function climateFixture(){
 const units={T2M:"C",T2M_MIN:"C",T2M_MAX:"C",PRECTOTCORR:"mm/day",RH2M:"%",ALLSKY_SFC_SW_DWN:"MJ/m^2/day"};
 const values={T2M:24.36,T2M_MIN:18.5,T2M_MAX:31.05,PRECTOTCORR:0,RH2M:29.21,ALLSKY_SFC_SW_DWN:19.34};
 return {header:{start:"20261020",end:"20261021",fill_value:-999},parameters:Object.fromEntries(Object.entries(units).map(([k,units])=>[k,{units}])),properties:{parameter:Object.fromEntries(Object.entries(values).map(([k,v])=>[k,{"20261020":v,"20261021":v}]))}};
}
test("NASA POWER AG radiation in MJ converts to kWh, not a mislabeled raw value",()=>{const d=e.normalizeClimate(climateFixture(),climatePoint,climateStart,climateEnd).days[0];near(d.radiationKwhM2,19.34/3.6);near(d.et0EstimateMm,4.027380308955812);assert.equal(d.precipMm,0)});
test("climate rejects inconsistent units, negative rain, invalid humidity, and inverted temperature ranges",()=>{const x=climateFixture(),s=x.properties.parameter;s.T2M_MIN["20261020"]=40;s.PRECTOTCORR["20261020"]=-2;s.RH2M["20261020"]=105;x.parameters.ALLSKY_SFC_SW_DWN.units="unknown";const d=e.normalizeClimate(x,climatePoint,climateStart,climateEnd).days[0];for(const k of ["meanC","minC","maxC","precipMm","humidityPct","radiationKwhM2","et0EstimateMm"])assert.equal(d[k],null)});
test("climate retains missing days and refuses mismatched date-window metadata",()=>{const x=climateFixture();for(const v of Object.values(x.properties.parameter))delete v["20261021"];x.properties.parameter.T2M["20261022"]=30;const days=e.normalizeClimate(x,climatePoint,climateStart,climateEnd).days;assert.deepEqual(days.map(d=>d.date),["2026-10-20","2026-10-21"]);assert.equal(days[1].meanC,null);x.header.end="20261022";assert.throws(()=>e.normalizeClimate(x,climatePoint,climateStart,climateEnd))});
if(evidenceDir)test("saved real NASA POWER AG payload passes unit and date normalization",()=>{const x=JSON.parse(fs.readFileSync(path.join(evidenceDir,"nasa-power-test.json")));const days=e.normalizeClimate(x,climatePoint,new Date("2026-10-15T00:00:00Z"),new Date("2026-10-21T00:00:00Z")).days;assert.equal(days.length,7);const raw=x.properties.parameter.ALLSKY_SFC_SW_DWN;for(const d of days)near(d.radiationKwhM2,raw[d.date.replace(/-/g,"")]/3.6)});



const fieldReadings = load("lib/field-readings.ts");
test("field measurements retain independent equal readings and measured zero", () => {
  assert.equal(fieldReadings.measuredCount({ ndvi: 0, evi: 0, moisture: 0, chlorophyll: null }), 3);
  assert.equal(fieldReadings.measuredCount({ ndvi: NaN, moisture: Infinity }), 0);
  assert.equal(fieldReadings.reading(0, "%", 1), "0.0%");
  assert.equal(fieldReadings.reading(null, "%", 1), "—");
});
test("relative field comparisons require paired finite readings and a positive reference", () => {
  for (const [current, previous] of [[undefined, 3], [0, null], [2, 0], [0, 0], [1, -0.2], [NaN, 1]]) {
    assert.equal(fieldReadings.percentageChange(current, previous), null);
  }
  assert.equal(fieldReadings.percentageChange(0, 2), -100);
  assert.equal(fieldReadings.percentageChange(0.5, 0.5), 0);
  assert.equal(fieldReadings.percentageChange(0.6, 0.4).toFixed(1), "50.0");
});
test("field trends retain dated zero and order readings without reordering the incoming history", () => {
  const latest = { date: "2026-07-03", ndvi: 0.6 };
  const earliest = { date: "2026-07-01", ndvi: 0 };
  const gap = { date: "2026-07-02", ndvi: null };
  const records = [latest, { date: "bad", evi: 1 }, gap, earliest];
  assert.deepEqual(fieldReadings.chronologicalReadings(records), [earliest, gap, latest]);
  assert.deepEqual(fieldReadings.chronologicalReadings([gap]), []);
  assert.equal(records[0], latest);
});

const {dailyCropWater}=load("lib/geospatial/crop-water-budget.ts");
test("daily field water budget preserves surplus, shortfall, measured zeros and hectare volume",()=>{
 const x={referenceMm:5,cropCoefficient:1.2,effectiveRainMm:2,effectiveIrrigationMm:1};
 assert.deepEqual(dailyCropWater(x,2),{cropDemandMm:6,balanceMm:-3,volumeM3:-60});
 assert.equal(dailyCropWater({...x,effectiveRainMm:8},null).balanceMm,3);
 assert.deepEqual(dailyCropWater({referenceMm:0,cropCoefficient:0,effectiveRainMm:0,effectiveIrrigationMm:0},null),{cropDemandMm:0,balanceMm:0,volumeM3:null});
 assert.throws(()=>dailyCropWater({...x,referenceMm:NaN},2),RangeError);
 assert.throws(()=>dailyCropWater({...x,effectiveRainMm:-1},2),RangeError);
});
const {thermalTime}=load("lib/geospatial/thermal-time.ts");
test("thermal time clips both extremes and leaves partial coverage explicit",()=>{
  const days=[{date:"2026-10-10",minC:5,maxC:35},{date:"2026-10-11",minC:-2,maxC:7},{date:"2026-10-12",minC:null,maxC:20}];
  const r=thermalTime(days,10,30);
  assert.equal(r.observedTotal,10);assert.equal(r.count,2);assert.equal(r.expected,3);
  assert.deepEqual(r.series.map(d=>d.degreeDays),[10,0,null]);
  assert.equal(thermalTime(days,30,10),null);assert.equal(thermalTime(days.slice(2),10,30).observedTotal,null);
});
