/* Explicit offline four-chunk loading experiment. No external provider requests. */
(function(){
 'use strict';
 let windowGraph=null,index=0,busy=false,failed=false,notice=null;
 function status(text){if(!notice){notice=document.createElement('small');notice.id='rr-stream-status';notice.setAttribute('role','status');document.querySelector('#free-hud div')?.append(notice)}notice.textContent=text}
 function init(tile){const [u,v]=tile.graph.spawn,w=tile.graph.ways.find(w=>w.segments.some(([a,b])=>a===u&&b===v||a===v&&b===u));windowGraph=RollingWindowPrototype.create(tile,{id:w.id,u,v});return windowGraph.current}
 function prepare(tile,edge){return windowGraph.prepare(tile,{id:edge.id,u:edge.u.id,v:edge.v.id})}
 function tick(p,net,extend){
  if(busy||failed||state!=='drive')return;
  if(!notice)status('Demo offline: 1/4 wczytany; aktywne maks. 3 obszary.');
  if(index>=3||p.speed<1)return;
  const meta=RollingDemoMeta.tiles[index+1],n=[...net.nodes].find(n=>n.id===meta.seam);
  if(!n)return;
  const dx=n.x-p.x,dz=n.z-p.z,dist=Math.hypot(dx,dz),dot=(-Math.sin(p.yaw)*dx-Math.cos(p.yaw)*dz)/Math.max(.01,dist);
  if(dist>100||dot<.25)return;
  busy=true;status('Doładowuję lokalny obszar '+meta.token+'…');
  RoadRacerBoot.script('rolling-demo-'+meta.token.toLowerCase()+'.js').then(()=>{
   const tile=window.RollingDemoTile;delete window.RollingDemoTile;if(tile?.token!==meta.token)throw Error('Brak lokalnego obszaru.');
   const apply=()=>{try{const result=extend(tile);index++;busy=false;status('Demo offline: '+(index+1)+'/4 wczytane, aktywne '+windowGraph.current.active.join(', ')+'. '+Math.round(result.ms)+' ms przebudowy.')}catch(e){failed=true;busy=false;status('Granica mapy: '+e.message)}};
   if(window.requestIdleCallback)requestIdleCallback(apply,{timeout:1000});else setTimeout(apply,0);
  }).catch(e=>{failed=true;busy=false;status('Granica mapy: '+e.message)});
 }
 window.RollingDemoController={init,prepare,tick};
})();
