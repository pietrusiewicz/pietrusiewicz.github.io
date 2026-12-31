/* One adjacent tile, with at most one delayed retry for HTTP 504. */
(function(){
 'use strict'
 let attempted=false,last=0,controller=null,notice=null,retry=null,retryUsed=false,busy=false;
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
  if(state!=='drive'||busy||performance.now()-last<350)return;last=performance.now();
  const base=window.onlineAreaData;
  if(Date.now()-base.time<5000)return;
  let center,requestPose;
  if(retry){
   const seconds=Math.ceil(Math.max(0,retry.at-Date.now())/1000);
   const near=Math.hypot(p.x-retry.x,p.z-retry.z)<=160;
   const aligned=Math.cos(p.yaw-retry.yaw)>.5;
   if(!near||!aligned){status('HTTP 504: wróć w kierunku niedoczytanej drogi, aby wznowić pobieranie.');return}
   if(seconds){status('HTTP 504: dostawca nie odpowiedział. Automatyczna próba ponownie za '+seconds+' s.');return}
   center=retry.center;requestPose=retry;retry=null;
  }else{
   if(attempted||p.speed<1)return;
   center=candidate(p,net,base);if(!center)return;
   requestPose={center,x:p.x,z:p.z,yaw:p.yaw};
  }
  attempted=true;busy=true;controller=new AbortController();status(retryUsed?'Ponawiam pobranie po HTTP 504.':'Doładowuję jeden sąsiedni obszar…');
  GlobalAreas.adjacent(center,base,controller.signal).then(data=>{
   if(controller.signal.aborted)return;
   const apply=()=>{if(controller.signal.aborted)return;try{const result=extend(data);status('Dołączono obszar · '+result.added+' odcinków. Limit 2 obszarów.')}catch(e){status('Granica mapy · '+e.message)}finally{busy=false}};
   if(window.requestIdleCallback)requestIdleCallback(apply,{timeout:1000});else setTimeout(apply,0)
  }).catch(e=>{if(controller.signal.aborted)return;busy=false;
   if(!retryUsed&&/\bHTTP 504\b/.test(e.message)){retryUsed=true;retry={...requestPose,at:Date.now()+30000};status('HTTP 504: dostawca nie odpowiedział. Automatyczna próba ponownie za 30 s.');return}
   status('Granica mapy · '+e.message+' Bez dalszych automatycznych prób.');
  });
 }
 window.addEventListener('pagehide',()=>controller?.abort(),{once:true});
 window.GlobalStreamController={tick,candidate}
})();
