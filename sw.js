const CACHE="funds-manager-v20-rc1-json-restore";
const ASSETS=["./","./index.html","./style.css","./app.js","./bank-import.js","./analytics.js","./wealth.js","./planner.js","./cloud.js","./banking.js","./manifest.webmanifest","./icon.svg","./icon-192.png","./icon-512.png"];
const allowed=new Set(ASSETS.map(p=>new URL(p,self.registration.scope).href));
self.addEventListener("install",event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(p=>new Request(new URL(p,self.registration.scope),{cache:"reload"}))))));
self.addEventListener("activate",event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("funds-manager-")&&k!==CACHE).map(k=>caches.delete(k))))));
self.addEventListener("fetch",event=>{
 const request=event.request;if(request.method!=="GET")return;
 const url=new URL(request.url);url.hash="";
 if(!allowed.has(url.href))return;
 event.respondWith(caches.open(CACHE).then(async c=>await c.match(url.href)||fetch(request)));
});
