const {test}=require("node:test")
const assert=require("node:assert/strict")
const vm=require("node:vm")
const fs=require("node:fs")
const source=fs.readFileSync(require("node:path").join(__dirname,"../public/sw.js"),"utf8")
function harness({failPut=false,offline=false,headers={},redirected=false}={}){
 const handlers={},reads=[],writes=[],deletes=[],requests=[]
 const cache={match:async req=>{reads.push(req);return undefined},put:async(req,res)=>{if(failPut)throw Error("quota");writes.push(req)},add:async()=>{}}
 const response={ok:true,type:"basic",redirected,headers:new Headers(headers),clone(){return this}}
 const context={URL,Response,fetch:async(req,options)=>{requests.push([req,options]);if(offline)throw Error("offline");return response},caches:{open:async name=>{assert.equal(name,"adham-agritech-static-v7");return cache},match:async()=>{throw Error("must not query other caches")},keys:async()=>["adham-agritech-static-v7","adham-agritech-static-v6","adham-agritech-static-v5","adham-agritech-static-v4","satellite-tiles-v1","unrelated"],delete:async key=>deletes.push(key)},self:{location:{origin:"https://farm.example"},addEventListener:(name,fn)=>{handlers[name]=fn},skipWaiting:async()=>{},clients:{claim:async()=>{}}}}
 vm.runInNewContext(source,context)
 function dispatch(path,{method="GET",mode="cors",headers={}}={}){
  let promise;handlers.fetch({request:{url:new URL(path,"https://farm.example").href,method,mode,headers:new Headers(headers)},respondWith:p=>{promise=p}});return promise
 }
 return {dispatch,handlers,reads,writes,deletes,requests,response}
}
test("API, account fetches, RSC, auth headers, query assets and third-party requests bypass cache",()=>{
 const h=harness()
 for(const [p,opts] of [["/api/fields",{}],["/dashboard",{}],["/_next/static/a.js",{headers:{RSC:"1"}}],["/_next/static/a.js",{headers:{Authorization:"Bearer synthetic"}}],["/_next/static/a.js?x=1",{}],["https://tiles.example/a.png",{}],["/_next/static/a.js",{method:"POST"}]])assert.equal(h.dispatch(p,opts),undefined)
 assert.equal(h.reads.length,0)
})
test("static assets read and write only the current cache",async()=>{const h=harness();assert.equal(await h.dispatch("/_next/static/a.js"),h.response);assert.equal(h.reads.length,1);assert.equal(h.writes.length,1)})
test("redirected and non-cacheable asset responses are never stored",async()=>{for(const opts of [{redirected:true},{headers:{"cache-control":"private"}},{headers:{"cache-control":"no-store"}},{headers:{"cache-control":"no-cache"}},{headers:{vary:"*"}}]){const h=harness(opts);assert.equal(await h.dispatch("/_next/static/a.js"),h.response);assert.equal(h.writes.length,0)}})
test("cache quota failure does not break successful network response",async()=>{const h=harness({failPut:true});assert.equal(await h.dispatch("/_next/static/a.js"),h.response)})
test("account navigation is network-only and offline failure does not return another cache",async()=>{const h=harness({offline:true});const response=await h.dispatch("/dashboard",{mode:"navigate"});assert.equal(response.status,503);assert.equal(h.requests[0][1].cache,"no-store");assert.deepEqual(h.reads,["/offline.html"]);assert.equal(h.writes.length,0)})
test("activation deletes only obsolete project caches",async()=>{const h=harness();let promise;h.handlers.activate({waitUntil:p=>{promise=p}});await promise;assert.deepEqual(h.deletes,["adham-agritech-static-v6","adham-agritech-static-v5","adham-agritech-static-v4","satellite-tiles-v1"])})
