/* Explicit opt-in bounded online rolling window; at most 3 automatic requests, 10s apart. */
(function(){
 'use strict';
 const MAX=3,INTERVAL=10000;
 let rolling=null,active=[],count=0,last=0,controller=null,busy=false,failed=false,notice=null,pending=null,lastForward=null;
 const dist=(a,b)=>GlobalRoutes.distance(a,b);
 function status(text){if(!notice){notice=document.createElement('small');notice.id='rr-stream-status';notice.setAttribute('role','status');document.querySelector('#free-hud div')?.append(notice)}if(notice.textContent!==text)notice.textContent=text}
 function candidate(p,net,areas){
  const k=111195*Math.cos(lat*Math.PI/180),forwardX=-Math.sin(p.yaw),forwardZ=-Math.cos(p.yaw),lookAhead=Math.max(205,Math.min(320,Math.abs(p.speed)*12));let best=null;
  for(const n of net.nodes){
   if(n.edges.length!==1||n.restricted)continue;
   const dx=n.x-p.x,dz=n.z-p.z,d=Math.hypot(dx,dz);if(d>lookAhead||d<.1&&!p.end||d>=.1&&(dx*forwardX+dz*forwardZ)/d<.35)continue;
   const e=n.edges[0],other=e.u===n?e.v:e.u,ux=(n.x-other.x)/e.len,uz=(n.z-other.z)/e.len;
   for(const area of areas){
    const cx=(area.center[0]-lon)*k,cz=(lat-area.center[1])*111195,x=n.x-cx,z=n.z-cz;
    if(Math.max(Math.abs(x),Math.abs(z))<90||Math.max(Math.abs(x),Math.abs(z))>252)continue;
    if(x*ux+z*uz<20)continue;
    // Move the next square along the actual terminal road direction; overlap preserves real shared OSM nodes.
    const center=[lon+(n.x+175*ux)/k,lat-(n.z+175*uz)/111195].map(v=>+v.toFixed(5));
    if(areas.some(a=>dist(a.center,center)<200))continue;
    try{GlobalAreas.bounds(center)}catch{continue}
    if(!best||d<best.distance)best={center,id:n.id,distance:d}
   }
  }
  return best
 }
 function init(tile){
  const [u,v]=tile.graph.spawn,w=tile.graph.ways.find(w=>w.segments.some(([a,b])=>a===u&&b===v||a===v&&b===u));
  rolling=RollingWindowPrototype.create(tile,{id:w.id,u,v});active=[tile];last=tile.time;return tile
 }
 function prepare(tile,edge){
  if(!pending)throw Error('Brak żądania sąsiedniego obszaru.');
  const tx=rolling.prepare(tile,{id:edge.id,u:edge.u.id,v:edge.v.id});
  const degree=tx.data.graph.ways.flatMap(w=>w.segments).filter(s=>s.includes(pending.id)).length;
  if(degree<2)throw Error('Brak rzeczywistej kontynuacji drogi na wybranej granicy.');
  return {...tx,commit(){tx.commit();active=[...active,tile].slice(-3)}}
 }
 function tick(p,net,extend){
  if(state!=='drive'||failed||busy)return;
  if(count>=MAX){status('Auto online: limit 3 dodatkowych pobrań. Wczytane '+active.length+' obszary. Dalej tylko dostępne drogi.');return}
  if(!notice)status('Auto online: oczekiwanie na granicę drogi (maks. 3 dodatkowe pobrania).');
  if(p.speed>=1)lastForward=p.yaw;else if(lastForward===null)return;
  const probe=p.end&&p.speed<1?{...p,yaw:lastForward}:p;
  const c=candidate(probe,net,active);
  if(!c){status(p.end?'Granica mapy: nie znaleziono potwierdzonego kierunku do kolejnego obszaru. Zawróć.':'Auto online: jedź w kierunku granicy mapy. Pobrano '+count+'/3; aktywne '+active.length+'.');return}
  const wait=Math.ceil(Math.max(0,INTERVAL-(Date.now()-last))/1000);
  if(wait){status('Auto online: granica za '+Math.round(c.distance)+' m; limit częstotliwości '+wait+' s.');return}
  pending=c;busy=true;count++;last=Date.now();controller=new AbortController();status('Auto online: pobieram '+count+'/3 obszar; granica za '+Math.round(c.distance)+' m.');
  GlobalAreas.adjacent(c.center,rolling.current,controller.signal).then(tile=>{
   if(controller.signal.aborted)return;
   const apply=()=>{if(controller.signal.aborted)return;try{const result=extend(tile);status('Auto online: dołączono obszar '+count+'/3; aktywne '+active.length+'. '+Math.round(result.ms)+' ms przebudowy.');busy=false;pending=null}catch(e){failed=true;busy=false;status('Granica mapy: '+e.message+' Bez automatycznej ponownej próby.')}};
   if(window.requestIdleCallback)requestIdleCallback(apply,{timeout:1000});else setTimeout(apply,0);
  }).catch(e=>{if(!controller.signal.aborted){failed=true;busy=false;status('Granica mapy: '+e.message+' Bez automatycznej ponownej próby.')}});
 }
 window.addEventListener('pagehide',()=>controller?.abort(),{once:true});
 window.OnlineRollingController={init,prepare,tick,candidate};
})();
