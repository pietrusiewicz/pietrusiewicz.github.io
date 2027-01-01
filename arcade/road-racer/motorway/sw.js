const shell='rr-motorway-ui-1'
self.oninstall=e=>e.waitUntil(caches.open(shell).then(c=>c.addAll(['index.html','network.js','play.js'])).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{
 if(['index.html','network.js','play.js'].some(path=>new URL(path,self.registration.scope).href===e.request.url))
  e.respondWith(fetch(e.request).catch(()=>caches.open(shell).then(c=>c.match(e.request))))
}
