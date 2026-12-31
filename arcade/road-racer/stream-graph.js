/* Feasibility-only exact OSM seam stitching; never join geometric near-misses. */
(function(){
 'use strict'
 const edgeKey=(id,a,b)=>id+':'+Math.min(a,b)+':'+Math.max(a,b)
 function merge(base,adjacent){
  const a=base.graph,b=adjacent.graph
  if(!a?.onlineArea||!b?.onlineArea)throw Error('To nie są obszary online.')
  const nodes=new Map(a.nodes.map(n=>[n[0],n])),ways=new Map(),edges=new Set(),newKeys=new Set()
  for(const n of b.nodes){
   const old=nodes.get(n[0])
   if(old&&GlobalRoutes.distance(old.slice(2),n.slice(2))>.15)throw Error('Niespójne współrzędne wspólnego węzła OSM.')
   if(!old)nodes.set(n[0],n)
  }
  // Old segment order is retained. New links require actual shared OSM ids.
  for(const [g,isNew] of [[a,false],[b,true]])for(const w of g.ways){
   if(w.direction!==0)throw Error('Jednokierunkowa droga poza zakresem Free Drive.')
   let target=ways.get(w.id);if(!target){target={...w,segments:[]};ways.set(w.id,target)}
   for(const [u,v] of w.segments){
    if(!nodes.has(u)||!nodes.has(v)||u===v)throw Error('Nieprawidłowy segment OSM.')
    const key=edgeKey(w.id,u,v);if(edges.has(key))continue;edges.add(key);target.segments.push([u,v]);if(isNew)newKeys.add(key)
   }
  }
  const arms=new Map();for(const w of ways.values())for(const [u,v] of w.segments){if(!arms.has(u))arms.set(u,[]);if(!arms.has(v))arms.set(v,[]);arms.get(u).push(v);arms.get(v).push(u)}
  const active=new Set([a.spawn[0]]);for(const n of active)for(const v of arms.get(n)||[])active.add(v)
  const connected=[];let added=0
  for(const w of ways.values()){const segments=w.segments.filter(([u,v])=>active.has(u)&&active.has(v));if(!segments.length)continue;for(const [u,v] of segments)if(newKeys.has(edgeKey(w.id,u,v)))added++;connected.push({...w,segments})}
  if(!added)throw Error('Brak wspólnej przejezdnej sieci w następnym obszarze.')
  if(active.size>3600||edges.size>7200||connected.length>900)throw Error('Limit dwóch obszarów przekroczony.')
  const graph={...a,nodes:[...nodes.values()].filter(n=>active.has(n[0])),ways:connected};
  const blocks=new Map();for(const row of [...base.map.blocks,...adjacent.map.blocks])if(!blocks.has(row[0]))blocks.set(row[0],row)
  if(blocks.size>520)throw Error('Limit budynków dwóch obszarów przekroczony.')
  const road=connected.flatMap(w=>w.segments.map(([u,v])=>[w.id,[...nodes.get(u).slice(2),...nodes.get(v).slice(2)].map(x=>Math.round(x*1e7))]))
  const metadata={};for(const k of ['roundabouts','places','signs'])metadata[k]=[...new Map([...(base.metadata?.[k]||[]),...(adjacent.metadata?.[k]||[])].map(v=>[v.id,v])).values()].slice(0,300)
  return {...base,graph,map:{blocks:[...blocks.values()],pilot:[],road},metadata,added}
 }
 window.GlobalStreamGraph={merge,edgeKey}
})();
