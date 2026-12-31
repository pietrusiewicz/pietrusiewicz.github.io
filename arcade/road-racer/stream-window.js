/* Bounded rolling graph from independently supplied OSM chunks. Used only by explicit offline experiment. */
(function(){
 'use strict';
 const edgeKey=(id,u,v)=>`${id}:${Math.min(u,v)}:${Math.max(u,v)}`;
 function assemble(chunks,pose){
  if(chunks.length<1||chunks.length>3)throw Error('Active chunk limit');
  const nodes=new Map(),edges=new Map(),arms=new Map(),blocks=new Map();
  for(const area of chunks){
   if(!area.graph?.onlineArea)throw Error('Invalid area');
   for(const n of area.graph.nodes){const prev=nodes.get(n[0]);if(prev&&GlobalRoutes.distance(prev.slice(2),n.slice(2))>.15)throw Error('Conflicting OSM coordinates');nodes.set(n[0],prev||n)}
   for(const w of area.graph.ways){if(w.direction!==0)throw Error('Unsupported direction');for(const [a,b] of w.segments){if(a===b||!nodes.has(a)||!nodes.has(b))throw Error('Invalid edge');const k=edgeKey(w.id,a,b);if(edges.has(k))continue;edges.set(k,{w,a,b});for(const [u,v] of [[a,b],[b,a]]){if(!arms.has(u))arms.set(u,[]);arms.get(u).push(v)}}}
   for(const row of area.map.blocks)blocks.set(row[0],row)
  }
  if(!edges.has(edgeKey(pose.id,pose.u,pose.v)))throw Error('Cannot evict occupied road');
  const active=new Set([pose.u]);for(const n of active)for(const m of arms.get(n)||[])active.add(m);
  const ways=new Map();let count=0;
  for(const {w,a,b} of edges.values())if(active.has(a)&&active.has(b)){if(!ways.has(w.id))ways.set(w.id,{...w,segments:[]});ways.get(w.id).segments.push([a,b]);count++}
  if(active.size>5400||count>10800||ways.size>1350||blocks.size>780)throw Error('Rolling window capacity exceeded');
  const first=[nodes.get(pose.u),nodes.get(pose.v)];
  const graph={...chunks[0].graph,spawn:[pose.u,pose.v],nodes:[...first,...[...active].filter(n=>!first.some(x=>x[0]===n)).map(n=>nodes.get(n))],ways:[...ways.values()]};
  const road=graph.ways.flatMap(w=>w.segments.map(([a,b])=>[w.id,[...nodes.get(a).slice(2),...nodes.get(b).slice(2)].map(x=>Math.round(x*1e7))]));
  const metadata={};for(const k of ['roundabouts','places','signs'])metadata[k]=[...new Map(chunks.flatMap(c=>c.metadata?.[k]||[]).map(v=>[v.id,v])).values()].slice(0,300);
  return {graph,map:{blocks:[...blocks.values()],pilot:[],road},metadata,count,active:chunks.map(c=>c.token)}
 }
 function create(first,pose){
  let chunks=[first],current=assemble(chunks,pose);
  function prepare(area,edge,options={}){
   if(chunks.some(c=>c.token===area.token))throw Error('Already loaded');
   const oldEdges=new Set(current.graph.ways.flatMap(w=>w.segments.map(([a,b])=>edgeKey(w.id,a,b))));
   const poseNode=current.graph.nodes.find(n=>n[0]===edge.u),centre=poseNode?.slice(2)||chunks.at(-1).center;
   // Try farthest old chunks first; do not evict an occupied edge or disconnect the requested seam.
   const evictions=chunks.length<3?[null]:[...chunks].sort((a,b)=>GlobalRoutes.distance(b.center,centre)-GlobalRoutes.distance(a.center,centre));
   let error=null;
   for(const drop of evictions){
    const next=[...chunks.filter(c=>c!==drop),area];
    try{
     const candidate=assemble(next,edge);
     const added=candidate.graph.ways.flatMap(w=>w.segments.map(([a,b])=>edgeKey(w.id,a,b))).filter(x=>!oldEdges.has(x)).length;
     if(!added)throw Error('No new connected road');
     if(options.seam!=null&&candidate.graph.ways.flatMap(w=>w.segments).filter(s=>s.includes(options.seam)).length<2)throw Error('Brak rzeczywistej kontynuacji wybranej drogi.');
     return {data:{...candidate,added},added,chunks:next,commit(){chunks=next;current=candidate}};
    }catch(e){error=e}
   }
   throw error||Error('Cannot preserve occupied road and continuation');
  }
  function append(area,edge){const tx=prepare(area,edge);tx.commit();return tx}
  return {get current(){return current},append,prepare}
 }
 window.RollingWindowPrototype={create,assemble,edgeKey};
})();
