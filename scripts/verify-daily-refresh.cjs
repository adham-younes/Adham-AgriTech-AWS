const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(file, modules) {
  const code = fs.readFileSync(path.join(__dirname,'../src',file),'utf8');
  const compiled = ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const target = {exports:{}};
  new Function('require','module','exports',compiled)(name=>{
    if (!Object.hasOwn(modules,name)) throw Error('Unexpected import: '+name);
    return modules[name];
  },target,target.exports);
  return target.exports;
}

const engine = load('lib/jobs/field-refresh.ts',{
  'server-only':{},'@/lib/geospatial/earth-search':{},'@/lib/geospatial/field-polygon':{},'@/lib/supabase/observations':{},
});
const dates = [1,2,3,4,5].map(day=>'2026-11-0'+day+'T12:00:00Z');
const scenes = dates.map((datetime,id)=>({id:'scene-'+id,properties:{datetime}}));
const signal = new AbortController().signal;
function repository(list, responses = {}) {
  const calls=[];
  return {calls,search:async()=>list,analyze:async(_p,{scene})=>{
    calls.push(scene.id);
    const mode=responses[scene.id];
    if (mode instanceof Error) throw mode;
    return {sceneId:scene.id,capturedAt:scene.properties.datetime,status:mode||'verified',indices:{NDVI:{quality:mode?'insufficient':'valid'}}};
  }};
}

test('no reread of an existing current-boundary image; absent catalogue preserves it',async()=>{
  const existing={source_key:scenes[3].id,captured_at:dates[3]};
  const source=repository(scenes.slice(0,4));
  assert.equal((await engine.checkLatestScene(null,existing,signal,source)).status,'unchanged');
  assert.equal(source.calls.length,0);
  assert.equal((await engine.checkLatestScene(null,existing,signal,repository([]))).status,'no_scene');
});
test('select latest valid clear pixels, bounded to three unique scenes',async()=>{
  const source=repository([...scenes,scenes[4]],{'scene-4':'insufficient_coverage'});
  const value=await engine.checkLatestScene(null,null,signal,source);
  assert.equal(value.sceneId,'scene-3');assert.equal(value.status,'updated');
  assert.deepEqual(source.calls,['scene-4','scene-3']);
  const clouds=repository(scenes,Object.fromEntries(scenes.map(s=>[s.id,'insufficient_coverage'])));
  const cloudy=await engine.checkLatestScene(null,null,signal,clouds);
  assert.equal(cloudy.status,'cloudy');assert.equal(cloudy.sceneId,'scene-4');assert.equal(clouds.calls.length,3);assert.ok(!cloudy.result);
});
test('provider and large-window failures stay retryable, partial footprint means no scene',async()=>{
  const last=[scenes[4]];
  const run=msg=>engine.checkLatestScene(null,null,signal,repository(last,{'scene-4':new Error(msg)}));
  assert.equal((await run('private upstream details')).reason,'SATELLITE_DATA_UNAVAILABLE');
  assert.equal((await run('RASTER_WINDOW_TOO_LARGE')).reason,'RASTER_WINDOW_TOO_LARGE');
  assert.equal((await run('FIELD_NOT_FULLY_COVERED')).status,'no_scene');
});
test('worker accepts no malformed or absent credential and never creates a service client',async()=>{
  const route=load('app/api/jobs/daily-field-review/route.ts',{'@/lib/db/server-client':{createServiceDbClient(){throw Error('unexpected client')}},'@/lib/jobs/field-refresh':engine});
  for(const auth of ['', 'Bearer arbitrary','Bearer '+'a'.repeat(63),'Bearer '+'a'.repeat(65)]){
    const req=new Request('https://example.invalid/api/jobs/daily-field-review',{method:'POST',headers:{authorization:auth}});
    assert.equal((await route.POST(req)).status,401);
  }
});
test('revoked, used or expired ticket cannot claim a second job',async()=>{
  const error={code:'28000'};const calls=[];
  const client={rpc(name){calls.push(name);return {maybeSingle:async()=>({error})}}};
  await assert.rejects(engine.runDailyFieldReview(client,'f'.repeat(64),signal),e=>e.status===401);
  assert.deepEqual(calls,['claim_field_refresh']);
});

const ec = load('lib/ai/observation-evidence.ts',{});
const review = load('lib/reports/field-review.ts',{'@/lib/ai/observation-evidence':ec});
const hash='5'.repeat(64);
const optical={id:'stored',kind:'optical',source_key:'scene-good',captured_at:dates[3],processor_version:'v1',boundary_hash:hash,
  provider:'Copernicus Sentinel-2 L2A / Earth Search',scene:'scene-good',acquisition:dates[3],quality_status:'verified',
  ndvi_quality:'valid',ndvi_mean:0,ndvi_validpixels:272,ndvi_insidepixels:272,ndvi_coverage:1,ndvi_resolutionm:10};

async function readStatus(status,images,capacity=null) {
  const calls=[];
  const supabase={from(table){
    const response=table==='field_refresh_status'?{data:status,error:null}:table==='field_refresh_capacity'?{data:capacity,error:null}:{data:images,error:null};
    const query={select(cols){calls.push([table,cols]);return query},eq(){return query},order(){return query},limit(){return query},
      maybeSingle:async()=>response,returns:async()=>response};
    return query;
  }};
  const route=load('app/api/fields/[fieldId]/refresh-status/route.ts',{
    '@/lib/reports/field-review':review,
    '@/lib/supabase/tenant-scope':{resolveTenantScope:async()=>({supabase})},
    '@/lib/supabase/mvp-data':{checkedId:id=>id,fieldFor:async()=>({id:'field',tenant_id:'tenant',geometry:{}}),ok:r=>Response.json(r)},
    '@/lib/supabase/observations':{observationBoundaryHash:()=>hash,PROCESSOR_VERSION:'v1'},
  });
  const result=await route.GET(null,{params:Promise.resolve({fieldId:'field'})});
  return {result:(await result.json()).refresh,calls};
}

test('manual current-boundary image is available before first scheduled check and a new image supersedes an old pointer',async()=>{
  const before=await readStatus(null,[optical]);
  assert.equal(before.result.status,'queued');assert.equal(before.result.last_successful_observation_id,'stored');
  assert.ok(before.calls.find(([table,cols])=>table==='mvp_observations'&&!cols.split(',').includes('payload')&&!cols.includes('overlay')));
  const after=await readStatus({status:'cloudy',last_checked_boundary_hash:hash,last_successful_boundary_hash:hash,last_successful_observation_id:'older',last_successful_captured_at:dates[2]},[optical]);
  assert.equal(after.result.status,'cloudy');assert.equal(after.result.last_successful_observation_id,'stored');
});
test('changed boundary hides old scene, last check and saved image; bad coverage cannot populate first image',async()=>{
  const old=await readStatus({status:'updated',last_checked_boundary_hash:'old',last_successful_boundary_hash:'old',last_scene_id:'old',checked_at:dates[4],last_successful_observation_id:'old'},[]);
  assert.equal(old.result.status,'queued');assert.equal(old.result.last_successful_observation_id,null);
  assert.equal(old.result.last_scene_id,null);assert.equal(old.result.checked_at,null);
  assert.equal((await readStatus(null,[{...optical,ndvi_coverage:0.5}])).result,null);
});

test('capacity notice only applies to a pending field and retains the last image',async()=>{
  const cap={limit_reason:'FREE_MONTHLY_LIMIT',next_check_at:'2026-12-01T14:36:00Z'};
  const waiting=await readStatus(null,[optical],cap);
  assert.equal(waiting.result.waiting_for_capacity,cap.limit_reason);
  assert.equal(waiting.result.next_capacity_check_at,cap.next_check_at);
  assert.equal(waiting.result.last_successful_observation_id,'stored');
  const completed=await readStatus({status:'updated',last_checked_boundary_hash:hash},[optical],cap);
  assert.equal(completed.result.waiting_for_capacity,null);
  const storage=await readStatus({status:'queued',reason:'FREE_DB_SIZE_LIMIT'},[],null);
  assert.equal(storage.result.waiting_for_capacity,'FREE_DB_SIZE_LIMIT');assert.equal(storage.result.next_capacity_check_at,null);
  const first=await readStatus(null,[],cap);assert.equal(first.result.status,'queued');assert.equal(first.result.waiting_for_capacity,cap.limit_reason);
});
