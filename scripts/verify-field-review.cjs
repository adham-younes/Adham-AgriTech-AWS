const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(file, dependencies = {}, env = {}) {
  const input = fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
  const js = ts.transpileModule(input, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const module = { exports: {} };
  function localRequire(name) {
    if (!Object.hasOwn(dependencies, name)) throw Error('Unexpected dependency ' + name);
    return dependencies[name];
  }
  new Function('require', 'module', 'exports', 'process', js)(localRequire, module, module.exports, { env });
  return module.exports;
}

const review = load('lib/reports/field-review.ts', { '@/lib/ai/observation-evidence': load('lib/ai/observation-evidence.ts') });
const hash = 'a'.repeat(64), oldHash = 'b'.repeat(64), date = '2026-11-25T23:59:58Z', processor = 'agri-spectral-1';
const tenant = 't1', field = 'f1', id = 'r1';
const optical = {
  id: 'o1', field_id: field, tenant_id: tenant, kind: 'optical', source_key: 'S2-A', captured_at: date, boundary_hash: hash, processor_version: processor,
  payload: { result: { source: 'Copernicus Sentinel-2 L2A / Earth Search', sceneId: 'S2-A', capturedAt: date, status: 'verified',
    indices: { NDVI: { quality: 'valid', mean: 0, validPixels: 4, insidePixels: 8, coverage: 0.5, resolutionM: 10, overlay: 'PRIVATE_RASTER' } } } },
};
const radar = {
  ...optical, id: 'rdr', kind: 'radar', source_key: 'S1-A', payload: { result: { source: 'Copernicus Sentinel-1 RTC / Microsoft Planetary Computer',
    sceneId: 'S1-A', capturedAt: date, meanBackscatterDb: { vv: -10, vh: -17 }, vhVvRatioDb: -7, validPixels: 4, insidePixels: 8, coverage: .5,
    orbit: 'ascending', relativeOrbit: 105 } },
};
const note = { tenant_id: tenant, field_id: field, observed_on: '2026-11-25', note: 'Checked the northern edge.', category: 'water_irrigation', action_taken: 'Checked emitter', follow_up_on: '2026-11-27', author_id: 'author', created_at: date, internal: 'PRIVATE_COLUMN' };
const oldVegetation = { tenant_id: tenant, field_id: field, obs_date: '2026-11-25', ndvi_mean: 0, evi_mean: null, scene_id: 'S2-A', data_source: 'Imported observation' };
const input = { id, field_id: field, type: 'field_review', title: 'Weekly review', start: '2026-11-25', end: '2026-11-25' };
const request = (body = input) => new Request('http://fixture/reports', { method: 'POST', body: JSON.stringify(body) });

function projected(row, select) {
  if (select === '*') return structuredClone(row);
  const entries = select.split(',').map(piece => {
    const [alias, expression] = piece.split(':');
    const value = (expression ?? alias).split('->').reduce((v, k) => v?.[k], row);
    return [alias, value ?? null];
  });
  return Object.fromEntries(entries);
}

class ScopeError extends Error { constructor(code, status) { super(code); this.status=status; this.code=code; } }
function runtime({ archive = false, writer = true, geometry = hash, data = {}, sourceError } = {}) {
  const tables = { reports: [], mvp_observations: [optical, radar], field_scouting_notes: [note], ndvi_records: [oldVegetation], ...data };
  const uploaded = [];
  function from(table) {
    const filters=[];let select='*', order, limit, insert;
    function execute(single = false) {
      if (table === sourceError) return { data: null, error: { code: 'TEST_UNAVAILABLE' } };
      if (insert) tables[table].push(insert);
      let rows = insert ? [insert] : tables[table].filter(row => filters.every(f => f(row)));
      if (order) rows = [...rows].sort((a,b) => String(a[order]).localeCompare(String(b[order])));
      if (limit) rows = rows.slice(0,limit);
      rows = rows.map(row => projected(row,select));
      return { data: single ? rows[0] ?? null : rows, error: null };
    }
    return {
      select(s) { select=s; return this; }, eq(k,v) { filters.push(row => row[k]===v); return this; },
      in(k,v) { filters.push(row => v.includes(row[k])); return this; },
      gte(k,v) { filters.push(row => Date.parse(row[k])>=Date.parse(v)); return this; },
      lt(k,v) { filters.push(row => Date.parse(row[k])<Date.parse(v)); return this; },
      order(k) { order=k; return this; }, limit(v) { limit=v; return this; }, insert(v) { insert=v; return this; },
      maybeSingle() { return Promise.resolve(execute(true)); }, single() {return Promise.resolve(execute(true));},
      then(resolve,reject) {return Promise.resolve(execute()).then(resolve,reject);},
    };
  }
  const scope = {userId:'person', tenantIds:[tenant], supabase:{from}};
  const s3 = {
    archiveTenantJsonReport: async ({tenantId, reportId, body}) => {
      if (!archive) return {archived:false};
      const key = 'exports/' + tenantId + '/' + reportId + '.json';
      uploaded.push({key, payload: JSON.stringify(body)});
      return {archived:true, key};
    },
    deleteTenantS3Object: async () => {},
  };
  const api = load('app/api/field-reports/route.ts', {
    '@/lib/aws/s3': s3,
    '@/lib/supabase/mvp-data': {body:r=>r.json(),canWrite:()=>writer,checkedId:v=>v,
      fieldFor:async(s,i)=>{if(i!==field) throw new ScopeError('FIELD_NOT_FOUND',404);return{id:field,tenant_id:tenant,name:'North field',geometry};},
      ok:(value,status=200)=>Response.json(value,{status}),errorResponse:e=>Response.json({error:e.code},{status:e.status ?? 503})},
    '@/lib/supabase/observations':{observationBoundaryHash:g=>{if(!g)throw Error('invalid');return g;},PROCESSOR_VERSION:processor},
    '@/lib/reports/field-review':review,'@/lib/supabase/tenant-scope':{resolveTenantScope:async()=>scope,ScopeError},
  }, archive ? {NEXT_PUBLIC_SUPABASE_URL:'https://utuhqykvoqurmqzpovuu.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'local-fixture'} : {});
  return {api,tables,uploaded};
}

test('field review scopes day, field and tenant; exports validated zero, radar, structured manual notes and unverified legacy log separately',async()=>{
  const foreignRow = {...optical,id:'foreign',tenant_id:'other'};
  const outOfRange = {...optical,id:'next-day',captured_at:'2026-11-26T00:00:00Z'};
  const {api}=runtime({data:{mvp_observations:[optical,radar,foreignRow,outOfRange,{...optical,field_id:'another'}],field_scouting_notes:[note,{...note,tenant_id:'other'}]}});
  const response=await api.POST(request());assert.equal(response.status,200);
  const {report,archived}=await response.json();assert.equal(archived,false);assert.ok(review.isFieldReview(report));
  assert.equal(report.count,4);assert.deepEqual(report.records.map(r=>r.id),['o1','rdr']);
  assert.deepEqual(report.records[0].measurements,[{name:'NDVI',value:0,unit:'index',coverage:.5,valid_pixels:4,resolution_m:10}]);
  assert.deepEqual(report.records[1].measurements.map(m=>m.value),[-10,-17,-7]);assert.equal(report.records[1].relative_orbit,105);
  assert.equal(report.vegetation_log[0].ndvi_mean,0);assert.equal(report.vegetation_log[0].evi_mean,null);
  assert.equal(report.field_scouting_notes[0].action_taken,'Checked emitter');assert.equal(report.field_scouting_notes[0].follow_up_on,'2026-11-27');
  assert.doesNotMatch(JSON.stringify(report),/PRIVATE_(RASTER|COLUMN)/);
});
test('changed boundary, absent geometry, unknown processor and inconsistent provenance cannot yield current field values',()=>{
  const row=projected(optical,review.reviewObservationColumns);
  for(const [modified,current,status] of [
    [{...row,boundary_hash:oldHash},hash,'excluded_boundary'],[row,null,'excluded_boundary'],
    [{...row,processor_version:'new'},hash,'unsupported_processor'],[{...row,scene:'wrong'},hash,'unverified_result'],
    [{...row,ndvi_coverage:1},hash,'unverified_result']]){
    const result=review.fieldReviewObservation(modified,current,processor);
    assert.equal(result.status,status);assert.deepEqual(result.measurements,[]);
  }
});
test('private archive preserves JSON and report view; retry is idempotent',async()=>{
  const {api,uploaded}=runtime({archive:true});
  const result=await api.POST(request());assert.equal(result.status,201);assert.equal(uploaded.length,1);
  assert.equal(uploaded[0].key,'exports/'+tenant+'/'+id+'.json');
  const stored=await (await api.GET(new Request('http://fixture/reports?id='+id))).json();
  assert.deepEqual(stored.report.payload,JSON.parse(uploaded[0].payload));assert.ok(review.isFieldReview(stored.report.payload));
  assert.equal((await api.POST(request())).status,200);assert.equal(uploaded.length,1);
});
test('scouting-only review can be generated with no polygon and retains historical unstructured visits',async()=>{
  const old={...note,category:null,action_taken:null,follow_up_on:null};
  const {api}=runtime({geometry:null,data:{mvp_observations:[],ndvi_records:[],field_scouting_notes:[old]}});
  const {report}=await (await api.POST(request())).json();assert.equal(report.current_boundary_hash,null);assert.equal(report.records.length,0);
  assert.equal(report.field_scouting_notes[0].note,old.note);assert.equal(Object.hasOwn(report.field_scouting_notes[0],'category'),false);
  const legacy=await (await api.POST(request({...input,type:'scouting'}))).json();
  assert.deepEqual(legacy.report.records,report.field_scouting_notes);assert.equal(Object.hasOwn(legacy.report,'field_scouting_notes'),false);
});
test('no data, source failure, read-only roles and excessive date ranges produce no partial review',async()=>{
  for (const [config,payload,status] of [
    [{data:{mvp_observations:[],ndvi_records:[],field_scouting_notes:[]}},input,422],
    [{sourceError:'mvp_observations'},input,503],[{writer:false},input,403],
    [{},{...input,field_id:'another'},404],[{},{...input,start:'2025-01-01'},400],
    [{data:{field_scouting_notes:Array(501).fill(note)}},input,422],
  ]) assert.equal((await runtime(config).api.POST(request(payload))).status,status);
});
