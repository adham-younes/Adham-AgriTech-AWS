const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const ts=require("typescript");
const root=path.join(__dirname,"..","src");
function load(file,modules){
 const source=fs.readFileSync(path.join(root,file),"utf8");
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 const r=name=>{if(Object.hasOwn(modules,name))return modules[name];throw Error("unexpected dependency "+name)};
 vm.runInThisContext("(function(require,module,exports,Request,Response,AbortSignal){"+js+"\n})",{filename:file})(r,mod,mod.exports,Request,Response,AbortSignal);
 return mod.exports;
}
const a="11111111-1111-4111-8111-111111111111",b="22222222-2222-4222-8222-222222222222",t1="33333333-3333-4333-8333-333333333333",t2="44444444-4444-4444-8444-444444444444",f1="55555555-5555-4555-8555-555555555555",f2="66666666-6666-4666-8666-666666666666";
const polygon={type:"Polygon",coordinates:[[[32.53,25.30],[32.535,25.30],[32.535,25.305],[32.53,25.30]]]};
const rows={memberships:[{user_id:a,tenant_id:t1,role:"admin"},{user_id:b,tenant_id:t2,role:"admin"}],fields:[{id:f1,tenant_id:t1,name:"A",geometry:polygon},{id:f2,tenant_id:t2,name:"B",geometry:polygon}]};
function db(user){
 return {auth:{getUser:async()=>({data:{user:user?{id:user}:null},error:null})},from(table){
  let data=[...rows[table]];
  const chain={select(){return chain},eq(k,v){data=data.filter(r=>r[k]===v);return chain},in(k,v){data=data.filter(r=>v.includes(r[k]));return chain},order(){return chain},limit(n){data=data.slice(0,n);return chain},maybeSingle:async()=>({data:data[0]||null,error:null}),then(resolve,reject){return Promise.resolve({data,error:null}).then(resolve,reject)}};
  return chain;
 }};
}
function fixture(user){
 const scope=load("lib/supabase/tenant-scope.ts",{"./server":{createClient:async()=>db(user)}});
 let calls=0;
 const route=load("app/api/fields/[fieldId]/spectral/route.ts",{
  "@/lib/http/request-policy":load("lib/http/request-policy.ts"),
  "next/server":{NextResponse:{json:(data,init)=>Response.json(data,init)}},
  "@/lib/supabase/tenant-scope":scope,
  "@/lib/supabase/observation-access":{confirmObservationAccess:async()=>true},
  "@/lib/supabase/observations":{persistObservation:async()=>({persisted:false,reason:"TEST_FIXTURE"})},
  "@/lib/geospatial/earth-search":{analyzeSentinel2:async()=>{calls++;return {status:"verified"}}},
  "@/lib/geospatial/field-polygon":{validateFieldPolygon:x=>{if(!x)throw Error("invalid");return {polygon:x}}}
 });
 return {post:id=>route.POST(new Request("https://example.invalid",{method:"POST"}),{params:Promise.resolve({fieldId:id})}),calls:()=>calls};
}
test("unauthenticated observation is denied before external request",async()=>{const x=fixture(null);assert.equal((await x.post(f1)).status,401);assert.equal(x.calls(),0)});
test("cross-tenant field ID is denied before external request",async()=>{const x=fixture(a);assert.equal((await x.post(f2)).status,404);assert.equal(x.calls(),0)});
test("own saved field reaches analysis exactly once",async()=>{const x=fixture(a);assert.equal((await x.post(f1)).status,200);assert.equal(x.calls(),1)});
test("second tenant cannot read the first tenant field",async()=>{const x=fixture(b);assert.equal((await x.post(f1)).status,404);assert.equal(x.calls(),0)});
test("malformed field identifier is rejected",async()=>{const x=fixture(a);assert.equal((await x.post("not-a-uuid")).status,400);assert.equal(x.calls(),0)});

function accessFixture({user=a,tenant=t1,geometry=polygon,writable=true,missing=false}={}){
 const {ScopeError}=load("lib/supabase/tenant-scope.ts",{"./server":{}});
 return load("lib/supabase/observation-access.ts",{
  "server-only":{},
  "./tenant-scope":{ScopeError,resolveTenantScope:async()=>({userId:user})},
  "./mvp-data":{fieldFor:async()=>{if(missing)throw new ScopeError("FIELD_NOT_FOUND",404);return {tenant_id:tenant,geometry}},canWrite:()=>writable},
  "./observations":{observationBoundaryHash:x=>JSON.stringify(x)}
 }).confirmObservationAccess;
}
const expected={userId:a,fieldId:f1,tenantId:t1,polygon};
const signal=new AbortController().signal;
test("post-analysis owner authorization permits storage",async()=>assert.equal(await accessFixture()({},expected,signal),true));
test("post-analysis read-only member cannot write storage",async()=>assert.equal(await accessFixture({writable:false})({},expected,signal),false));
test("post-analysis revoked field access and changed tenant fail closed",async()=>{
 for(const options of [{missing:true},{tenant:t2}])await assert.rejects(accessFixture(options)({},expected,signal),{code:"FIELD_NOT_FOUND"});
});
test("post-analysis changed geometry is rejected",async()=>assert.rejects(accessFixture({geometry:{...polygon,coordinates:[]}})({},expected,signal),{code:"FIELD_BOUNDARY_CHANGED"}));
test("post-analysis changed identity is rejected",async()=>assert.rejects(accessFixture({user:b})({},expected,signal),{code:"AUTH_REQUIRED"}));
test("post-analysis cancellation prevents storage",async()=>assert.rejects(accessFixture()({},expected,AbortSignal.abort()),{code:"ANALYSIS_CANCELLED"}));
