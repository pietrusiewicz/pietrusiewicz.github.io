// Menu is immediately usable before the selected region's 3D assets are loaded.
// Classic scripts (not fetch/modules) keep the portable file:// version working.
(function(){
 const scripts=new Map(), params=new URLSearchParams(location.search)
 const boot=window.RoadRacerBoot={
  menuOnly:!params.has('route')&&!params.has('free'),
  script(name){
   if(scripts.has(name))return scripts.get(name)
   const promise=new Promise((resolve,reject)=>{
    const el=document.createElement('script')
    el.src=name+(["custom-route-picker.js","game.js","global-route-picker.js","global-routes.js","menu-shell.js","route.js","world.js"].includes(name)?'?v=global-window1':(["custom-route-picker.js","custom-routes.js","game.js","map-viewport.js","mazury-graph.js","route.js","world.js"].includes(name)?"?v=mazury1":name==="../assets/osm-scene-kit.js"?"?v=windows1":["free-city.js","houses.js"].includes(name)?"?v=windows1":name==="world.js"?"?v=buildings1":["custom-route-picker.js","custom-routes.js","dk63-graph.js","free-drive.js","game.js","map-viewport.js","regional-overview.js","relief.js","route.js","signs.js"].includes(name)?"?v=intercity1":["gizycko-graph.js","regional-map-data.js","route-picker.js"].includes(name)?"?v=regional2":name==="menu-shell.js"?"?v=visual1":"?v=lazy1"));el.async=false
    el.onload=()=>resolve();el.onerror=()=>{el.remove();reject(new Error('Nie można wczytać '+name))}
    document.head.append(el)
   }).catch(error=>{scripts.delete(name);throw error})
   scripts.set(name,promise);return promise
  },
  async graph(area){
   if(area==='mazury'){await boot.script('mazury-graph.js');return MAZURY_GRAPH}
   if(area==='dk63'){await boot.script('dk63-graph.js');return DK63_GRAPH}
   if(area==='wegorzewo'){await boot.script('weg-graph.js');return WEG_GRAPH}
   if(area==='gizycko'){await boot.script('gizycko-graph.js');return GIZYCKO_GRAPH}
   if(area==='goldap'){await boot.script('road-graph.js');return RR_OSM_GRAPH}
   throw Error('Wybierz obszar')
  },
  async planner(){
   await boot.script('vendor/three.min.js')
   await boot.script('custom-routes.js')
  }
 }
 const status=document.querySelector('#rr-loading')
 const message=document.querySelector('#rr-loading-text')
 const title=document.querySelector('#rr-loading-title')
 const retry=document.querySelector('#rr-loading-retry')
 retry.onclick=()=>location.reload()
 document.querySelector('#rr-loading-back').onclick=()=>{
  const url=new URL(location.href)
  for(const key of ['route','free','area','start','finish','global'])url.searchParams.delete(key)
  location.assign(url.href)
 }
 const show=(phase)=>{status.hidden=false;message.textContent=phase}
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
  if(params.get('route')==='custom'){
   // A previous custom race may remain in the URL while entering Free Drive.
   // Preserve the saved route, but its graph is not needed until returning.
   await boot.script('custom-routes.js')
   if(!free)await boot.graph(area)
  }
  if(params.get('route')==='global'&&!free){await boot.script('global-routes.js');window.globalRouteData=GlobalRoutes.load(params.get('global'),THREE)}
  await boot.script('north.js');await boot.script('route.js')
  const region=freeGraph?(freeGraph.city==='Węgorzewo'?'wegorzewo':'goldap'):
    route.online?'global':route.custom?area:route===northRoute?'dk63':route.id
  if(region==='global'){window.mapOSM=globalRouteData.map;window.sceneryOSM={land:[],goldap:[],localities:[]}}
  else if(region==='mazury'){
   const xy=new Map(MAZURY_GRAPH.nodes.map(([id,,x,y])=>[id,[Math.round(x*1e7),Math.round(y*1e7)]]))
   window.mapOSM={blocks:[],road:MAZURY_GRAPH.ways.map(w=>[w.id,[...xy.get(w.segments[0][0]),...w.segments.flatMap(([,b])=>xy.get(b))]])}
  }else await boot.script('context-'+region+'.js')
  if(region!=='global'){await boot.script('scenery.js');await boot.script('signs.js')}
  if(region==='dk63'){await boot.script('relief-data.js');await boot.script('relief.js')}
  if(region==='dk63'||freeGraph||region==='global'&&mapOSM.pilot.length){await boot.script('../assets/osm-scene-kit.js');await boot.script('houses.js')}
  show('Budowanie drogi, terenu i samochodu…')
  // Let the browser paint the loading phase before CPU-heavy world creation.
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
  await boot.script('world.js');await boot.script('engine-audio.js')
  if(freeGraph){await boot.script('free-city.js');await boot.script('free-drive.js')}
  await boot.script('game.js')
  await picker()
  if(typeof previous==='undefined')throw Error('Nie udało się uruchomić sceny 3D (sprawdź obsługę WebGL).')
  if(!failed)status.hidden=true
 }
 let failed=false
 function fail(err){
  if(failed)return;failed=true
  title.textContent='Nie udało się wczytać';message.textContent=err.message||'Wystąpił błąd.'
  retry.hidden=false;status.hidden=false
 }
 window.addEventListener('error',e=>{if(!status.hidden)fail(e.error||new Error(e.message||'Błąd wczytywania'))})
 start().catch(fail)
})()
