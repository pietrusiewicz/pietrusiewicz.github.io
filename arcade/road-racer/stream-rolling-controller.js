/* Continuous opt-in OSM rolling window: one in-flight request, bounded rate/cache/active geometry. */
(function(){
 'use strict';
 const INTERVAL=10000,WINDOW_MS=60000,WINDOW_MAX=4,RETRY_DELAY=30000,FAILURE_MAX=48;
 let rolling=null,active=[],count=0,last=0,controller=null,busy=false,notice=null,pending=null,lastForward=null,lastProbe=-Infinity,showUntil=0,history=[],failed=new Map(),sessionGeneration=0,barrierKey=null,gate=null,manual=null,cancelled=null,gateModel=null,gateLoading=false;
 const dist=(a,b)=>GlobalRoutes.distance(a,b);
 const errorLabel=message=>String(message||'').match(/HTTP \d{3}/)?.[0]||String(message||'');
 function status(text){if(!notice){notice=document.createElement('small');notice.id='rr-stream-status';notice.setAttribute('role','status');document.querySelector('#free-hud div')?.append(notice)}if(notice.textContent!==text)notice.textContent=text}
 function barrierOffer(c,f){
  const key=c&&c.distance<=100&&/\bHTTP 5\d\d\b/i.test(f?.message||'')&&!window.OfflineRegions?.active?c.id+':'+c.center.join(','):null;
  if(key===barrierKey)return;barrierKey=key;
  if(!key){window.OfflineRegions?.hideBarrier?.();return}
  if(!window.RoadRacerBoot?.script)return;
  RoadRacerBoot.script('offline-region-manager.js').then(()=>{if(key===barrierKey)OfflineRegions.offerBarrier(c.center)}).catch(()=>{});
 }
 function showContinuation(model){gateModel=model;if(window.OfflineRegions?.offerContinuation){OfflineRegions.offerContinuation(model);return}if(!model||gateLoading||!window.RoadRacerBoot?.script)return;gateLoading=true;RoadRacerBoot.script('offline-region-manager.js').then(()=>OfflineRegions.offerContinuation(gateModel)).catch(()=>{}).finally(()=>{gateLoading=false})}
 function clearGate(){gate=null;manual=null;cancelled=null;showContinuation(null)}
 function updateGate(raw,p,net,now,localPack){if(localPack){clearGate();return null}
  if(gate){const node=[...net.nodes].find(n=>n.id===gate.c.id);if(!node||node.edges.length!==1||Math.hypot(p.x-gate.x,p.z-gate.z)>125||raw&&raw.id!==gate.c.id&&!p.end){clearGate()}}
  if(!gate&&raw&&raw.distance<=100)gate={c:raw,x:p.x,z:p.z,closed:false};
  if(!gate)return null;const n=[...net.nodes].find(n=>n.id===gate.c.id);if(n)gate.c={...gate.c,distance:Math.hypot(n.x-p.x,n.z-p.z)};const c=gate.c;if(gate.closed)return c;
  const f=failed.get(c.id),offline=typeof navigator!=='undefined'&&navigator.onLine===false,queued=manual===c.id,loading=busy&&pending?.id===c.id,cool=f?.permanent&&f.retryAt?Math.max(0,Math.ceil((f.retryAt-now)/1000)):0,permanent=f?.permanent&&!f.retryAt,retry=f&&!f.permanent&&f.at>now?Math.ceil((f.at-now)/1000):0;
  let text=offline?'Brak sieci. Możesz jechać po już zapisanych drogach. Nowy fragment wymaga połączenia.':permanent?'Nie potwierdzono dalszej przejezdnej drogi. Zawróć lub wybierz inną trasę.':cool?'Dostawca nie odpowiedział. Ręczne ponowienie za '+cool+' s.':queued?(loading?'Pobieram i sprawdzam rzeczywiste połączenie…':retry?'Pobranie oczekuje na bezpieczne ponowienie za '+retry+' s.':'Pobranie oczekuje na limit zapytań…'):cancelled===c.id?'Pobieranie anulowane. Możesz zlecić je ponownie.':loading?'Sprawdzam połączenie. Możesz zapisać ten fragment bez ponownego zapytania.':retry?'Dostawca: '+errorLabel(f.message)+'. Możesz zlecić zapis po ponowieniu za '+retry+' s.':'Sprawdź i zapisz kolejny połączony fragment mapy. Tylko rzeczywiste przejezdne drogi.';
  showContinuation({text,enabled:!offline&&!permanent&&!cool&&!queued&&(!busy||loading),pending:queued,download(){if(offline||manual===c.id||busy&&!loading||permanent||cool)return;if(f?.permanent)failed.delete(c.id);cancelled=null;manual=c.id;updateGate(c,p,net,Date.now(),false)},cancel(){if(manual!==c.id)return;manual=null;cancelled=c.id;if(busy&&pending?.id===c.id){controller?.abort();busy=false;pending=null}status('Pobieranie anulowane. Obecna mapa i pozycja bez zmian.');updateGate(c,p,net,Date.now(),false)},close(){if(manual===c.id){manual=null;cancelled=c.id;if(busy&&pending?.id===c.id){controller?.abort();busy=false;pending=null}}if(gate?.c.id===c.id)gate.closed=true;showContinuation(null)}});
  return c
 }
 function rememberFailure(id,value){failed.delete(id);failed.set(id,value);while(failed.size>FAILURE_MAX)failed.delete(failed.keys().next().value)}
 function candidate(p,net,areas,skip=()=>false){
  const k=111195*Math.cos(lat*Math.PI/180),forwardX=-Math.sin(p.yaw),forwardZ=-Math.cos(p.yaw),lookAhead=Math.max(205,Math.min(320,Math.abs(p.speed)*12));let best=null;
  for(const n of net.nodes){
   if(n.edges.length!==1||n.restricted||skip(n.id))continue;
   const dx=n.x-p.x,dz=n.z-p.z,d=Math.hypot(dx,dz);if(d>lookAhead||d<.1&&!p.end)continue;
   const e=n.edges[0],other=e.u===n?e.v:e.u,ux=(n.x-other.x)/e.len,uz=(n.z-other.z)/e.len;
   // Off-centre at the stop plane the node points sideways, even when
   // the car faces straight down its own road. Use its tangent there.
   const current=e===p.edge&&ux*forwardX+uz*forwardZ>=.35;
   if(!current&&d>=.1&&(dx*forwardX+dz*forwardZ)/d<.35)continue;
   for(const area of areas){
    const cx=(area.center[0]-lon)*k,cz=(lat-area.center[1])*111195,x=n.x-cx,z=n.z-cz;
    const edgeDistance=Math.max(Math.abs(x),Math.abs(z));if(edgeDistance>252)continue;
    if(edgeDistance>=90&&x*ux+z*uz<20)continue;
    // Move the next square along the actual terminal road direction; overlap preserves real shared OSM nodes.
    const offset=edgeDistance<90?215:175,center=[lon+(n.x+offset*ux)/k,lat-(n.z+offset*uz)/111195].map(v=>+v.toFixed(5));
    if(areas.some(a=>dist(a.center,center)<200))continue;
    try{GlobalAreas.bounds(center)}catch{continue}
    if(current)return {center,id:n.id,distance:d};
    if(!best||d<best.distance)best={center,id:n.id,distance:d}
   }
  }
  return best
 }
 function init(tile){
  const [u,v]=tile.graph.spawn,w=tile.graph.ways.find(w=>w.segments.some(([a,b])=>a===u&&b===v||a===v&&b===u));
  rolling=RollingWindowPrototype.create(tile,{id:w.id,u,v});active=[tile];last=tile.time;history=[tile.time];count=0;failed.clear();lastForward=null;lastProbe=-Infinity;currentSession();return tile
 }
 function currentSession(){clearGate();barrierOffer(null,null);sessionGeneration++;controller?.abort();busy=false;pending=null}
 function prepare(tile,edge){
  if(!pending)throw Error('Brak żądania sąsiedniego obszaru.');
  const tx=rolling.prepare(tile,{id:edge.id,u:edge.u.id,v:edge.v.id},{seam:pending.id});
  return {...tx,commit(){tx.commit();active=tx.chunks}}
 }
 function tick(p,net,extend){
  if(state!=='drive')return;
  if(p.speed>=1)lastForward=p.yaw;else if(lastForward===null){if(!notice)status('Auto: doładowanie mapy w czasie jazdy, maks. 3 aktywne obszary.');return}
  const now=Date.now();if(now-lastProbe<250)return;lastProbe=now;const probe=p.end&&p.speed<1?{...p,yaw:lastForward}:p;
  const raw=candidate(probe,net,active),localPack=!!window.OfflineRegions?.active,sticky=updateGate(raw,p,net,now,localPack);barrierOffer(gate?.closed?null:sticky||raw,(sticky||raw)&&failed.get((sticky||raw).id));
  if(busy)return;
  const requested=manual!=null&&sticky?.id===manual?sticky:raw;
  const c=requested&&failed.get(requested.id)?.permanent?candidate(probe,net,active,id=>failed.get(id)?.permanent===true):requested;
  if(!c){if(now<showUntil)return;const any=candidate(probe,net,active);const f=any&&failed.get(any.id);status(f?.permanent?'Granica mapy: '+f.message+' Zawróć lub wybierz inną drogę.':p.end?'Granica mapy: brak potwierdzonego połączenia. Zawróć.':'Auto: doładowano '+count+'; aktywne '+active.length+'. Jedź w kierunku granicy mapy.');return}
  const cached=GlobalAreas.cachedAdjacent?.(c.center,rolling.current,c.id);if(cancelled===c.id&&!cached)return;
  if(!cached&&!localPack&&typeof navigator!=='undefined'&&navigator.onLine===false){status('Auto: offline. Zapisane obszary pozostają przejezdne; czekam na sieć.');return}
  const f=failed.get(c.id);if(f&&now<f.at&&(!cached||f.dem)){status(errorLabel(f.message)+' · Ponowienie za '+Math.ceil((f.at-now)/1000)+' s.');return}
  history=history.filter(t=>now-t<WINDOW_MS);const wait=Math.ceil(Math.max(0,INTERVAL-(now-last),history.length>=WINDOW_MAX?WINDOW_MS-(now-history[0]):0)/1000);
  if(!cached&&!localPack&&wait){status('Auto: granica za '+Math.round(c.distance)+' m; limit częstotliwości '+wait+' s.');return}
  pending=c;busy=true;if(!cached&&!localPack){last=now;history.push(now)}controller=new AbortController();const signal=controller.signal,generation=sessionGeneration,retrying=!!f;
  status(cached||localPack?'Auto: odczytuję zapisany obszar.':retrying?'Auto: ponawiam pobranie przy granicy.':'Auto: pobieram kolejny obszar; granica za '+Math.round(c.distance)+' m.');
  (cached?Promise.resolve(cached):GlobalAreas.adjacent(c.center,rolling.current,signal,c.id)).then(async tile=>{
   if(signal.aborted||generation!==sessionGeneration)return;
   if(window.driveDEM?.ensure){status('Auto: sprawdzam wspólną wysokość terenu…');await window.driveDEM.ensure([...rolling.current.graph.nodes,...tile.graph.nodes],p)}
   if(signal.aborted||generation!==sessionGeneration)return;
   const apply=async()=>{if(signal.aborted||generation!==sessionGeneration)return;try{
    const explicitly=manual===c.id,result=extend(tile);count++;failed.delete(c.id);clearGate();barrierOffer(null,null);showUntil=Date.now()+2500;
    if(explicitly){status('Połączono. Zapisuję rzeczywiste fragmenty mapy…');try{GlobalAreas.saveConnected(active);let appReady=false;try{await RoadRacerBoot.script('offline-region-manager.js');appReady=await OfflineRegions.preparedAppReady()||await OfflineRegions.preparedApp(signal)}catch{}status('Połączono i zapisano fragmenty mapy. '+(appReady?'Dostępne w Pobrane mapy także offline.':'Zapisano drogi; aplikacja offline wymaga przygotowania.'));showUntil=Date.now()+7000}catch(e){status('Połączenie działa, ale nie zapisano trwale: '+e.message);showUntil=Date.now()+7000}}else status('Auto: dołączono obszar '+count+'; aktywne '+active.length+'. '+Math.round(result.ms)+' ms przebudowy.');
   }catch(e){if(manual===c.id)manual=null;rememberFailure(c.id,{permanent:true,message:e.message});status('Granica mapy: '+e.message+' Wybierz inną drogę.')}finally{busy=false;pending=null}};
   if(window.requestIdleCallback)requestIdleCallback(apply,{timeout:1000});else setTimeout(apply,0);
  }).catch(e=>{if(signal.aborted||generation!==sessionGeneration)return;busy=false;pending=null;
   const transient=/\bHTTP (504|502|503|429)\b|abort|network|fetch|Brak sieci/i.test(e.message),dem=/DEM/i.test(e.message);
   if(transient&&!retrying){const delay=/HTTP 429/.test(e.message)?60000:RETRY_DELAY;rememberFailure(c.id,{at:Date.now()+delay,message:e.message,dem});status(errorLabel(e.message)+' · Ponowienie za '+(delay/1000)+' s.');return}
   if(manual===c.id)manual=null;rememberFailure(c.id,{permanent:true,message:e.message,retryAt:transient?Date.now()+60000:0});status('Granica mapy: '+e.message+' Bez dalszych prób tej drogi; zawróć lub wybierz inną.');
  });
 }
 window.addEventListener('pagehide',currentSession,{once:true});
 window.OnlineRollingController={init,prepare,tick,candidate};
})();