(function(){
const scripts=new Map(),params=new URLSearchParams(location.search)
const boot=window.RoadRacerBoot={menuOnly:!params.has('route')&&!params.has('free'),
script(name){
if(scripts.has(name))return scripts.get(name)
const promise=new Promise((resolve,reject)=>{
const el=document.createElement('script')
const k=name.slice(0,-3);el.src=name+'?v='+(/(terrain-grid|relief)$/.test(k)?'terrain1':k==='cat-drive'?'cat-estate1':k==='game'?'polish1':['free-drive','offline-region-manager','directed-roads'].includes(k)?'polish1':/^(offline-region-manager|online-signs|global-areas|free-drive|custom-route-picker|global-route-picker|global-routes|free-city|route|stream-controller|stream-rolling-controller|stream-window|online-terrain)$/.test(k)?'nearby-gate1':/^(menu-shell|world)$/.test(k)?'home-menu2':/(osm-scene-kit|houses)$/.test(k)?'windows1':'mazury1');el.async=false
el.onload=()=>resolve();el.onerror=()=>{el.remove();reject(new Error('Nie można wczytać '+name))}
document.head.append(el)
}).catch(error=>{scripts.delete(name);throw error})
scripts.set(name,promise);return promise
},async graph(a){
const n={mazury:'mazury-graph',dk63:'dk63-graph',wegorzewo:'weg-graph',gizycko:'gizycko-graph',goldap:'road-graph'}[a];if(!n)throw Error('Wybierz obszar')
await boot.script(n+'.js')
return a==='mazury'?MAZURY_GRAPH:a==='dk63'?DK63_GRAPH:a==='wegorzewo'?WEG_GRAPH:a==='gizycko'?GIZYCKO_GRAPH:RR_OSM_GRAPH
},async planner(){
await boot.script('vendor/three.min.js')
await boot.script('custom-routes.js')
}
}
const $=s=>document.querySelector(s),status=$('#rr-loading'),message=$('#rr-loading-text')
const title=$('#rr-loading-title'),retry=$('#rr-loading-retry')
retry.onclick=()=>location.reload()
$('#rr-loading-back').onclick=()=>{
const url=new URL(location.href)
for(const key of ['route','free','area','start','finish','global','cat','gps','stream','dem','pack','place','play','prepared'])url.searchParams.delete(key)
location.assign(url.href)
}
const show=phase=>{status.hidden=false;message.textContent=phase}
async function picker(){
await boot.script('route-picker.js')
await boot.script('map-viewport.js')
await boot.script('custom-route-picker.js')
}
async function start(){
if(boot.menuOnly){
await boot.script('route-catalog.js')
await boot.script('menu-shell.js')
await picker()
if(!failed)status.hidden=true;return
}
show('Pobieranie wybranych danych…')
await boot.script('vendor/three.min.js')
const free=params.get('free'),area=['wegorzewo','gizycko','dk63','mazury'].includes(params.get('area'))?params.get('area'):'goldap'
if(free==='goldap'||free==='wegorzewo')await boot.graph(free)
if(free==='online'&&params.get('pack')?.startsWith('motor-')){
 await boot.script('offline-region-manager.js')
 await boot.script('motorway/network.js')
 await boot.script('directed-roads.js')
 window.onlineAreaData=await OfflineRegions.directed(params)
}else if(free==='online'){await boot.script('global-routes.js');await boot.script('global-areas.js');window.onlineAreaData=await GlobalAreas.runtime(params)}
if(params.get('route')==='custom'){
await boot.script('custom-routes.js')
if(!free)await boot.graph(area)
}
if(params.get('route')==='global'&&!free){await boot.script('global-routes.js');window.globalRouteData=GlobalRoutes.load(params.get('global'),THREE)}
await boot.script('north.js');await boot.script('route.js')
const region=freeGraph?(free==='online'?'online-area':free):
route.online?'global':route.custom?area:route===northRoute?'dk63':route.id
if(region==='online-area'||region==='global'){window.mapOSM=(freeGraph?onlineAreaData:globalRouteData).map;window.sceneryOSM={land:[],goldap:[],localities:[]}}
else if(region==='mazury'){
const xy=new Map(MAZURY_GRAPH.nodes.map(([id,,x,y])=>[id,[Math.round(x*1e7),Math.round(y*1e7)]]))
window.mapOSM={blocks:[],road:MAZURY_GRAPH.ways.map(w=>[w.id,[...xy.get(w.segments[0][0]),...w.segments.flatMap(([,b])=>xy.get(b))]])}
}else await boot.script('context-'+region+'.js')
if(region!=='global'&&region!=='online-area'){await boot.script('scenery.js');await boot.script('signs.js')}
if(region==='dk63'){await boot.script('../assets/terrain-grid.js');await boot.script('relief-data.js');await boot.script('relief.js')}
if(region==='dk63'||freeGraph||region==='global'&&mapOSM.pilot.length){await boot.script('../assets/osm-scene-kit.js');await boot.script('houses.js')}
show(params.has('cat')?'Koci spacer…':'Budowanie sceny…')
await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
await boot.script('world.js')
if(freeGraph){await boot.script('free-city.js');await boot.script('free-drive.js')}
if(free==='wegorzewo'&&params.get('cat')==='1'){await boot.script('cat-drive.js');if(!window.CatDrive)throw Error('Błąd spaceru');if(!failed)status.hidden=true;return}
await boot.script('engine-audio.js');await boot.script('game.js')
await picker()
if(typeof previous==='undefined')throw Error('Nie działa scena 3D. Sprawdź WebGL.')
if(!failed){status.hidden=true;if(free==='online'&&params.get('play')==='1')$('#go').click()}
}
let failed=false;function fail(err){
if(failed)return;failed=true
title.textContent='Nie udało się wczytać';message.textContent=err.message||'Wystąpił błąd.'
retry.hidden=false;status.hidden=false
}
window.addEventListener('error',e=>{if(!status.hidden)fail(e.error||new Error(e.message||'Błąd wczytywania'))})
start().catch(fail)
})()
