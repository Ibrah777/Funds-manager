const CACHE="funds-manager-v8";
const ASSETS=["./","./index.html","./style.css","./app.js","./bank-import.js","./analytics.js","./wealth.js","./planner.js","./cloud.js","./banking.js","./manifest.webmanifest","./icon.svg","./icon-192.png","./icon-512.png"];
const allowed=new Set(ASSETS.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS))));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("funds-manager-")&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
 const request=event.request;if(request.method!=="GET"||!allowed.has(request.url))return;
 event.respondWith(fetch(request).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(c=>c.put(request,copy)).catch(()=>{}));}return response;}).catch(async()=>await caches.match(request)||new Response("Hors ligne",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}})));
});
