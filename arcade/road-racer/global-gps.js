/* Local GPS on the real reachable Free Drive graph. No steering or physical corridor. */
(function(){
 'use strict'
 const ns='http://www.w3.org/2000/svg',distance=GlobalRoutes.distance;
 function shortest(nodes,adj,goal){
  if(!nodes.has(goal))throw Error('Cel poza wczytanym obszarem.')
  const dist=new Map([[goal,0]]),next=new Map(),pending=new Set([goal]);
  while(pending.size){
   let u=null,best=Infinity;for(const id of pending){const d=dist.get(id);if(d<best){best=d;u=id}}
   pending.delete(u);
   for(const e of adj.get(u)||[]){const d=best+e.len;if(d<(dist.get(e.to)??Infinity)){dist.set(e.to,d);next.set(e.to,u);pending.add(e.to)}}
  }
  return {dist,next}
 }
 function graphIndex(graph){
  const nodes=new Map(graph.nodes.map(n=>[n[0],n.slice(2)])),adj=new Map();
  for(const w of graph.ways)if(w.direction===0)for(const [a,b] of w.segments){
   if(!nodes.has(a)||!nodes.has(b))continue;const len=distance(nodes.get(a),nodes.get(b));
   for(const [u,v] of [[a,b],[b,a]]){if(!adj.has(u))adj.set(u,[]);adj.get(u).push({to:v,len,name:w.name})}
  }
  return {nodes,adj}
 }
 function chain(first,goal,next,limit){const ids=[first];let u=first;while(u!==goal&&ids.length<=limit){u=next.get(u);if(u===undefined||ids.includes(u))throw Error('Brak połączonej drogi do celu.');ids.push(u)}if(u!==goal)throw Error('Nie można wyznaczyć GPS.');return ids}
 function preview(graph,goal){
  const {nodes,adj}=graphIndex(graph),route=shortest(nodes,adj,goal),start=graph.spawn[0];
  if(!route.dist.has(start))throw Error('Cel znajduje się poza połączoną siecią dróg.')
  return {ids:chain(start,goal,route.next,nodes.size),meters:route.dist.get(start),coords:chain(start,goal,route.next,nodes.size).map(id=>nodes.get(id)),name:(adj.get(goal)||[]).find(e=>e.name)?.name||'Punkt na mapie'}
 }
 function choose(graph,p){
  if(!GlobalRoutes.valid(p))throw Error('Nieprawidłowy punkt celu.')
  let id=null,best=Infinity;for(const n of graph.nodes){const d=distance(p,n.slice(2));if(d<best){id=n[0];best=d}}
  if(id===null||best>65)throw Error('Kliknij bliżej jednej z zielonych, przejezdnych dróg.')
  const route=preview(graph,id);if(route.meters<25)throw Error('Wybierz cel dalej od punktu startu.')
  return {id,snapM:Math.round(best),...route}
 }
 let netSeen=null,index=null,lastEdge=null,last=0,goal=null,arrived=false,pathEl=null,pin=null,statusEl=null;
 function mount(){
  if(pathEl)return;
  const svg=document.querySelector('#mini-world');if(!svg)return;
  pathEl=document.createElementNS(ns,'path');pathEl.id='free-gps-path';pathEl.setAttribute('fill','none');pathEl.setAttribute('stroke','#79e5ff');pathEl.setAttribute('stroke-width','4.4');pathEl.setAttribute('stroke-linecap','round');pathEl.setAttribute('stroke-linejoin','round');pathEl.setAttribute('stroke-opacity','.94');svg.insertBefore(pathEl,document.querySelector('#free-ends'));
  pin=document.createElementNS(ns,'circle');pin.id='free-gps-goal';pin.setAttribute('r','5');pin.setAttribute('fill','#68dfff');pin.setAttribute('stroke','#14313a');pin.setAttribute('stroke-width','1.5');pin.setAttribute('display','none');svg.append(pin);
  statusEl=document.createElement('small');statusEl.id='free-gps-status';statusEl.setAttribute('role','status');statusEl.style.color='#79e5ff';statusEl.style.maxWidth='min(220px,40vw)';statusEl.style.overflowWrap='anywhere';document.querySelector('#free-hud div')?.append(statusEl);
  const raw=new URLSearchParams(location.search).get('gps');goal=raw&&/^\d+$/.test(raw)?Number(raw):null;
 }
 function runtimeIndex(net){
  const nodes=new Map([...net.nodes].map(n=>[n.id,n])),adj=new Map();
  for(const n of net.nodes)adj.set(n.id,n.edges.map(e=>({to:(e.u===n?e.v:e.u).id,len:e.len,name:e.name})));
  return {nodes,adj,...shortest(nodes,adj,goal)}
 }
 function routeFromPose(p,net,i){
  const e=p.edge,t=Math.max(0,Math.min(e.len,(p.x-e.u.x)*e.dx+(p.z-e.u.z)*e.dz)),
    a=t+(i.dist.get(e.u.id)??Infinity),b=e.len-t+(i.dist.get(e.v.id)??Infinity);
  if(!Number.isFinite(Math.min(a,b)))throw Error('Brak drogi do celu w wczytanym obszarze.')
  const start=a<=b?e.u.id:e.v.id,ids=chain(start,goal,i.next,i.nodes.size),meters=Math.min(a,b);
  return {ids,meters}
 }
 function tick(p,net){
  mount();if(!goal||!statusEl)return;
  const now=performance.now(),changed=net!==netSeen||p.edge!==lastEdge;if(!changed&&now-last<250)return;last=now;lastEdge=p.edge;
  try{
   if(net!==netSeen){index=runtimeIndex(net);netSeen=net}
   const target=index.nodes.get(goal),result=routeFromPose(p,net,index);
   if(result.meters<=8&&Math.hypot(p.x-target.x,p.z-target.z)<=8)arrived=true;
   pin.setAttribute('cx',target.x*mapScale);pin.setAttribute('cy',target.z*mapScale);pin.removeAttribute('display');
   const name=target.edges.find(e=>e.name)?.name||'Punkt';
   const coords=[[p.x,p.z],...result.ids.map(id=>{const n=index.nodes.get(id);return [n.x,n.z]})];
   pathEl.setAttribute('d',arrived?'':coords.map((q,i)=>(i?'L':'M')+q[0]*mapScale+' '+q[1]*mapScale).join(''));
   pathEl.dataset.nodes=result.ids.join(',');statusEl.dataset.meters=String(Math.round(result.meters));
   statusEl.textContent=arrived?'GPS: cel osiągnięty. Jedź dalej.':'GPS: '+Math.round(result.meters)+' m · '+name
  }catch(e){pathEl.setAttribute('d','');pin.setAttribute('display','none');statusEl.textContent='GPS: '+e.message}
 }
 window.GlobalGPS={choose,preview,shortest,tick,routeFromPose}
})();
