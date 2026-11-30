const CACHE = "funds-manager-v6";
const ASSETS = ["./","./index.html","./style.css","./app.js","./bank-import.js","./analytics.js","./wealth.js","./planner.js","./manifest.webmanifest","./icon.svg","./icon-192.png","./icon-512.png"];
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS))));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("funds-manager-")&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET"||!request.url.startsWith(self.registration.scope))return;
  event.respondWith(fetch(request).then(response=>{if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(request,copy)).catch(()=>{}));}return response;}).catch(async()=>{const cached=await caches.match(request);if(cached)return cached;if(request.mode==="navigate"){const fallback=await caches.match("./index.html");if(fallback)return fallback;}return new Response("Hors ligne",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});}));
});
