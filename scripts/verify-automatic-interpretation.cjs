const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function load(file, modules, env = {}) {
  const source = fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
  } }).outputText;
  const m = { exports: {} };
  new Function('require', 'module', 'exports', 'process', compiled)(
    name => Object.hasOwn(modules, name) ? modules[name] : require(name), m, m.exports, { env });
  return m.exports;
}
const ids = Array.from({length: 7}, (_, i) => 'cc310000-0000-4000-8000-00000000000' + i);
const [jobId, leaseId, tenant, field, observation, prior] = ids;
const hash = 'a'.repeat(64);
const processor = 'synthetic-version';
const current = {
  id: observation, field_id: field, tenant_id: tenant, kind: 'optical', acquisition_mode: 'scheduled',
  captured_at: '2026-11-24T18:15:09Z', source_key: 'SOME_PRIVATE_TILE_42',
  processor_version: processor, boundary_hash: hash, provider: 'Copernicus Sentinel-2 L2A / Earth Search',
  scene: 'SOME_PRIVATE_TILE_42', acquisition: '2026-11-24T18:15:09Z', quality_status: 'verified',
  ndvi_quality: 'valid', ndvi_mean: 0.19, ndvi_validpixels: 339, ndvi_insidepixels: 339,
  ndvi_resolutionm: 10, ndvi_coverage: 1,
};
const historical = { ...current, id: prior, acquisition_mode: 'manual', captured_at: '2026-11-15T11:15:00Z',
  acquisition: '2026-11-15T11:15:00Z', source_key: 'OTHER_PRIVATE_TILE', scene: 'OTHER_PRIVATE_TILE', ndvi_mean: 0.13 };
const claim = { job_id: jobId, lease_id: leaseId, tenant_id: tenant, field_id: field, observation_id: observation,
  source_key: current.scene, captured_at: current.captured_at, boundary_hash: hash, processor_version: processor };
const evidence = load('lib/ai/observation-evidence.ts', {});
const reports = load('lib/ai/specialist-report.ts', {'../scouting/visit':load('lib/scouting/visit.ts', {})});
const projection = load('lib/reports/field-review.ts', {'@/lib/ai/observation-evidence': evidence});

function fixture(options = {}) {
  const calls = [], generates = [], selects = [], finishes = [];
  const advisor = load('lib/ai/mvp-advisor.ts', {
    'server-only': {}, '@ai-sdk/groq': { createGroq: () => model => model },
    './specialist-report': reports, './observation-evidence': evidence,
    ai: { generateText: async params => {
      generates.push(params);
      if (options.rejection) throw options.rejection;
      return { text: JSON.stringify(options.decision ?? { priorities: [{role:'remote',ref:'S1'}] }),
        response: { headers: { 'x-ratelimit-limit-requests':'1000', 'x-ratelimit-remaining-tokens':'800',
          'x-ratelimit-remaining-requests':'invalid', 'set-cookie':'private', 'x-request-id':field } } };
    } },
  }, { GROQ_API_KEY: 'fake-test', GROQ_MODEL:'openai/gpt-oss-120b' });
  const worker = load('lib/jobs/field-interpretation.ts', {
    'server-only':{}, '@/lib/ai/mvp-advisor':advisor, '@/lib/ai/specialist-report':reports,
    '@/lib/reports/field-review':projection, '@/lib/supabase/observations':{
      PROCESSOR_VERSION:processor, observationBoundaryHash:g=>g?.hash ?? 'changed',
    },
  });
  let claimed = false;
  const client = {
    rpc(name, args) {
      calls.push(name);
      if (name === 'claim_field_interpretation') return {
        maybeSingle: async () => {
          if (claimed || options.invalid) return {error:{code:'28000'}};
          claimed = true;
          return {data:claim};
        },
      };
      assert.equal(args.p_job_id, jobId);
      assert.equal(args.p_lease_id, leaseId);
      if (name === 'begin_field_interpretation') return Promise.resolve({data: options.expired ? false : true});
      assert.equal(name,'finish_field_interpretation');
      finishes.push(args);
      return Promise.resolve({data:args.p_status});
    },
    from(table) {
      const filters = [];
      let priorQuery = false;
      const query = {
        select(columns) { selects.push({table,columns,filters}); return query; },
        eq(...args) { filters.push(args);return query; },
        lt(...args) { priorQuery = true; filters.push(args);return query; },
        neq(...args) { filters.push(args); return query; }, order() {return query;}, limit(n) { assert.ok(n <= 4);return query;},
        maybeSingle() { return Promise.resolve(table === 'fields' ?
          {data:{geometry:{hash:options.changed?'changed':hash},name:'Personal Field Name'}} :
          {data:{...current, ...options.row}}); },
        then(resolve, reject) { assert.ok(priorQuery);return Promise.resolve({data:options.history ?? [historical]}).then(resolve,reject); },
      };
      return query;
    },
  };
  return { calls, generates, selects, finishes, worker, run:()=>worker.runFieldInterpretation(client,'f'.repeat(64)) };
}

test('one scoped Groq decision produces two localized, durable evidence reports and a redacted quota receipt', async () => {
  const f = fixture();
  const receipt = await f.run();
  assert.deepEqual(receipt,{processed:1,outcome:'ready',cached:false,languages:2,provider_limits:{'limit-requests':1000,'remaining-tokens':800}});
  assert.deepEqual(f.calls,['claim_field_interpretation','begin_field_interpretation','finish_field_interpretation']);
  assert.equal(f.generates.length,1);
  const req=f.generates[0], packet=JSON.parse(req.prompt);
  assert.equal(req.maxRetries,0);assert.ok(req.maxOutputTokens<=600);
  assert.ok(packet.permittedPairs.every(p=>p.ref==='S1'));
  assert.equal(packet.sources.length,2);assert.equal(packet.sources[0].metrics[0].pixels,339);
  for (const secret of [...ids, hash, current.scene, historical.scene, current.captured_at, 'Personal Field Name', 'coordinates', 'geometry', 'user_id', 'x-request-id']) {
    assert.ok(!req.prompt.includes(secret)); assert.ok(!JSON.stringify(receipt).includes(secret));
  }
  for (const read of f.selects) {
    assert.ok(read.filters.some(([k,v])=>k==='tenant_id'&&v===tenant));
    assert.ok(read.filters.some(([k,v])=>k===(read.table==='fields'?'id':'field_id')&&v===field));
    assert.ok(!read.columns.split(',').includes('payload'));assert.ok(!read.columns.includes('overlay'));
  }
  const {ar,en}=f.finishes[0].p_report;
  assert.equal(ar.fieldId,field);assert.equal(en.fieldId,field);
  assert.equal(ar.generatedAt,en.generatedAt);assert.equal(ar.language,'ar');assert.equal(en.language,'en');
  assert.match(ar.synthesis,/[\u0600-\u06ff]/);assert.match(en.synthesis,/Valid coverage/);
  assert.equal(ar.priorities[0].sourceId,observation);assert.equal(ar.sources[0].scene,current.scene);
  assert.equal(en.comparisons[0].previousId,prior);
  await assert.rejects(f.run(),err=>err.status===401);assert.equal(f.generates.length,1);
});
test('changed fields, foreign or unverified measurements, and expired leases do not submit inference', async () => {
  for (const options of [{changed:true},{row:{ndvi_coverage:.4}},{row:{tenant_id:ids[6]}},{row:{acquisition_mode:'manual'}}]) {
    const f=fixture(options);assert.equal((await f.run()).outcome,'unavailable');assert.equal(f.generates.length,0);
  }
  const f=fixture({expired:true});await assert.rejects(f.run(),err=>err.status===409);assert.equal(f.generates.length,0);assert.equal(f.finishes.length,0);
});
test('previous field boundaries cannot influence current report; supplied historical reference cannot replace target', async () => {
  const f=fixture({history:[{...historical,boundary_hash:'different'}]});await f.run();
  assert.equal(f.finishes[0].p_report.en.sources.length,1);assert.deepEqual(f.finishes[0].p_report.en.comparisons,[]);
  const forged=fixture({decision:{priorities:[{role:'remote',ref:'S2'}]}});assert.equal((await forged.run()).outcome,'unavailable');
  assert.equal(forged.finishes[0].p_reason,'UNVERIFIED_SYNTHESIS');assert.equal(forged.finishes[0].p_report,null);
});
test('only explicit HTTP 429 retries after submission; ambiguous delivery is isolated from raster and never blindly repeated', async () => {
  for (const [rejection,status,reason] of [[Object.assign(Error('private provider response'),{statusCode:429}),'retry','GROQ_RATE_LIMIT'],[Error('network failure'),'unavailable','DELIVERY_UNCERTAIN']]) {
    const f=fixture({rejection});assert.equal((await f.run()).outcome,status);
    assert.equal(f.finishes[0].p_reason,reason);assert.equal(f.generates.length,1);assert.equal(f.finishes[0].p_report,null);
  }
});
test('worker requires a single-use ticket before opening its service client', async () => {
  const route=load('app/api/jobs/field-observation-interpretation/route.ts',{
    '@/lib/db/server-client':{createServiceDbClient(){throw Error('unexpected service client');}},'@/lib/jobs/field-interpretation':{},
  });
  for (const auth of ['', 'Bearer '+field,'Bearer '+'0'.repeat(63)]) {
    const res=await route.POST(new Request('https://example.invalid',{method:'POST',headers:{authorization:auth}}));assert.equal(res.status,401);
  }
});

async function openSavedReview(options = {}) {
  const calls = [];
  class ScopeError extends Error {constructor(code,status) {super(code);this.code=code;this.status=status;}}
  const supabase={from(table) {
    const filters = {};
    const query = {
      select(columns) {calls.push({table,columns,filters});return query;},
      eq(key,value) {filters[key]=value;return query;},
      async maybeSingle() {
        if (filters.field_id!==field || filters.tenant_id!==tenant) return {data:null};
        if (table==='mvp_observations') return {data:filters.id===observation?current:null};
        assert.equal(table,'field_observation_interpretations');
        const language=filters.language;
        return {data:{status:'ready',completed_at:current.captured_at,report:{language,fieldId:field,sources:[{id:observation}],...options.report}}};
      },
    };
    return query;
  }};
  const route=load('app/api/fields/[fieldId]/automatic-review/route.ts',{
    '@/lib/supabase/tenant-scope':{
      ScopeError,resolveTenantScope:async()=>{if(options.guest)throw new ScopeError('AUTH_REQUIRED',401);return {supabase};},
    },
    '@/lib/supabase/mvp-data':{
      checkedId:id=>id,fieldFor:async(_scope,id)=>{
        if(options.foreign||id!==field)throw new ScopeError('FIELD_NOT_FOUND',404);return {id:field,tenant_id:tenant,geometry:{hash:options.changed?'changed':hash}};
      },ok:data=>Response.json(data),errorResponse:e=>Response.json({error:e.code},{status:e.status}),
    },
    '@/lib/supabase/observations':{observationBoundaryHash:g=>g.hash,PROCESSOR_VERSION:processor},
  });
  const url=new URL('https://example.invalid/api/fields/'+field+'/automatic-review');
  url.searchParams.set('observation_id',options.id||observation);url.searchParams.set('language',options.lang||'en');
  const response=await route.GET(new Request(url),{params:Promise.resolve({fieldId:field})});
  return {code:response.status,record:await response.json(),calls};
}
test('saved-review GET returns the requested member language and performs only narrow, read-only queries',async()=>{
  for (const lang of ['ar','en']) {
    const r=await openSavedReview({lang});assert.equal(r.code,200);assert.equal(r.record.status,'ready');assert.equal(r.record.report.language,lang);
    assert.deepEqual(r.calls.map(c=>c.table),['mvp_observations','field_observation_interpretations']);
    assert.deepEqual(r.calls[1].filters,{tenant_id:tenant,field_id:field,observation_id:observation,language:lang,boundary_hash:hash});
    assert.ok(r.calls.every(c=>!c.columns.includes('payload')));
  }
});
test('saved-review GET denies invalid languages/foreign or missing records and never returns data from an earlier boundary or corrupt report',async()=>{
  for (const [options,status,reads] of [[{lang:'fr'},400,0],[{guest:true},401,0],[{foreign:true},404,0],[{id:ids[6]},404,1],[{changed:true},200,1],[{report:{fieldId:ids[6]}},503,2],[{report:{sources:[]}},503,2]]) {
    const r=await openSavedReview(options);assert.equal(r.code,status);assert.equal(r.calls.length,reads);
    assert.equal(r.record.report,undefined);
    if(options.changed)assert.equal(r.record.status,'earlier_boundary');
  }
});
