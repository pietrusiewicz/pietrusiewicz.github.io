/* Road Racer only. Installs no data; the user-facing manager verifies and commits downloads. */
'use strict';
const BASE=new URL(self.registration.scope),PREFIX='rr-offline-shell-v1-',MARK=new URL('__rr_shell_ready__',BASE).href;
const shared=new Set(['arcade-header.css','arcade-xp.js','osm-scene-kit.js','terrain-grid.js'].flatMap(x=>[new URL('../assets/'+x,BASE).pathname,new URL('../../assets/'+x,BASE).pathname]));
self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
async function ready(){const result=[];for(const name of (await caches.keys()).filter(x=>x.startsWith(PREFIX))){try{const cache=await caches.open(name),mark=await cache.match(MARK);if(!mark)continue;const data=await mark.json();if(data.schema==='rr-shell-v1'&&Array.isArray(data.files)&&typeof data.index==='string')result.push({cache,data})}catch{}}return result.sort((a,b)=>b.data.readyAt-a.data.readyAt)}
async function lookup(request,navigation){for(const {cache,data} of await ready()){const key=navigation?data.index:request.url;if(!navigation&&!data.files.includes(key))continue;const hit=await cache.match(key);if(hit)return hit}return null}
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==BASE.origin)return;
 const navigation=req.mode==='navigate'&&(u.pathname===BASE.pathname||u.pathname===new URL('index.html',BASE).pathname);
 if(!navigation&&!u.pathname.startsWith(BASE.pathname)&&!shared.has(u.pathname))return;
 // A downloaded pack explicitly uses the matching offline shell. Other visits are network-first.
 e.respondWith((async()=>{const client=e.clientId&&await self.clients.get(e.clientId),pack=navigation?u.searchParams.has('pack'):client&&new URL(client.url).searchParams.has('pack');
  if(pack){const hit=await lookup(req,navigation);if(hit)return hit}
  try{return await fetch(req)}catch(err){const hit=await lookup(req,navigation);if(hit)return hit;throw err}
 })());
});
