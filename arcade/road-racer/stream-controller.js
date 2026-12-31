/* One optional, automatically requested adjacent tile; never loops or retries. */
(function(){
 'use strict'
 let attempted=false,last=0,controller=null,notice=null;
 function status(text){
  if(!notice){notice=document.createElement('small');notice.id='rr-stream-status';notice.setAttribute('role','status');const hud=document.querySelector('#free-hud div');hud?.append(notice)}
  notice.textContent=text
 }
 function candidate(p,net,base){
  const [clon,clat]=base.center,kx=111195*Math.cos(lat*Math.PI/180),cx=(clon-lon)*kx,cz=(lat-clat)*111195;
  const forwardX=-Math.sin(p.yaw),forwardZ=-Math.cos(p.yaw);let best=null;
  for(const n of net.nodes){
   if(n.edges.length!==1||n.restricted)continue;
   const x=n.x-cx,z=n.z-cz,side=Math.abs(x)>=Math.abs(z)?'x':'z',signed=side==='x'?x:z;
   if(Math.abs(signed)<170)continue;
   const dx=n.x-p.x,dz=n.z-p.z,dist=Math.hypot(dx,dz);
   if(dist>140||dist<.1||(dx*forwardX+dz*forwardZ)/dist<.45)continue;
   if(!best||dist<best.dist)best={side,signed,dist}
  }
  if(!best)return null;
  const sign=Math.sign(best.signed),c=base.center.slice();
  if(best.side==='x')c[0]+=sign*400/(111195*Math.cos(c[1]*Math.PI/180));else c[1]-=sign*400/111195;
  return c
 }
 function tick(p,net,extend){
  if(state==='drive'&&!notice)status('Auto: jedź w stronę końca wczytanej drogi. Możliwe 1 dodatkowe pobranie przy granicy mapy.');
  if(attempted||state!=='drive'||p.speed<1||performance.now()-last<350)return;last=performance.now();
  const base=window.onlineAreaData;
  // No second request immediately after generation, including after reload.
  if(Date.now()-base.time<5000)return;
  const center=candidate(p,net,base);if(!center)return;
  attempted=true;controller=new AbortController();status('Doładowuję jeden sąsiedni obszar…');
  GlobalAreas.adjacent(center,base,controller.signal).then(data=>{
   if(controller.signal.aborted)return;
   // Work on an idle callback where available. The old geometry remains
   // active until the verified merge succeeds; no car teleport or reset.
   const apply=()=>{if(controller.signal.aborted)return;try{const result=extend(data);status('Dołączono obszar · '+result.added+' odcinków. Limit 2 obszarów.')}catch(e){status('Granica mapy · '+e.message)}};
   if(window.requestIdleCallback)requestIdleCallback(apply,{timeout:1000});else setTimeout(apply,0)
  }).catch(e=>{if(!controller.signal.aborted)status('Granica mapy · '+e.message)});
 }
 window.addEventListener('pagehide',()=>controller?.abort(),{once:true});
 window.GlobalStreamController={tick,candidate}
})();
