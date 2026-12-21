// Cache public, immutable static assets only. Never cache account pages, RSC, APIs or third-party requests.
const CACHE = "adham-agritech-static-v7";
const PUBLIC_FILES = new Set(["/offline.html","/favicon.svg","/icon-192x192.png","/icon-512x512.png","/manifest.webmanifest","/manifest.json"]);
self.addEventListener("install",event=>{
 event.waitUntil(caches.open(CACHE).then(c=>c.add("/offline.html")).then(()=>self.skipWaiting()));
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys()){
   if(key!==CACHE&&(key.startsWith("adham-agritech-")||key==="satellite-tiles-v1"))await caches.delete(key);
  }
  await self.clients.claim();
 })());
});
self.addEventListener("fetch",event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=="GET"||url.origin!==self.location.origin)return;
 if(req.mode==="navigate"){
  event.respondWith(fetch(req,{cache:"no-store"}).catch(()=>caches.open(CACHE).then(c=>c.match("/offline.html")).then(r=>r||new Response("Offline",{status:503}))));
  return;
 }
 if(url.search||req.headers.has("RSC")||req.headers.has("Authorization"))return;
 if(!PUBLIC_FILES.has(url.pathname)&&!url.pathname.startsWith("/_next/static/"))return;
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  const cached=await cache.match(req);if(cached)return cached;
  const response=await fetch(req);
  if(response.ok&&response.type==="basic"&&!response.redirected&&!/no-store|private|no-cache/i.test(response.headers.get("Cache-Control")||"")&&response.headers.get("Vary")!=="*"){
   try{await cache.put(req,response.clone())}catch{/* quota or browser storage failure must not break a valid asset response */}
  }
  return response;
 })());
});
