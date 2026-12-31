"use strict";
/* Spatial ownership is independent from rendering/collision. Each source
   footprint and original way segment has exactly one owner; its actual
   coverage is indexed too, so long geometry cannot disappear at a tile edge. */
(function(root,factory){
 const api=factory();
 if(typeof module==="object"&&module.exports)module.exports=api;
 else root.HolidayMapChunks=api;
})(globalThis,()=>{
 const distance2=(b,x,z)=>Math.max(b[0]-x,0,x-b[1])**2+Math.max(b[2]-z,0,z-b[3])**2;
 const bounds=points=>[Math.min(...points.map(p=>p[0])),Math.max(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[1]))];
 function partition(map,size=80){
  const [left,,top]=map.bounds,chunks=new Map(),coverage=new Map();
  const ix=x=>Math.floor((x-left)/size),iz=z=>Math.floor((z-top)/size),key=(i,j)=>i+":"+j;
  function own(b){
   const i=ix((b[0]+b[1])/2),j=iz((b[2]+b[3])/2),id=key(i,j);
   let chunk=chunks.get(id);
   if(!chunk){chunk={id,i,j,b:b.slice(),roads:[],buildings:[],green:[],water:[],roadById:new Map(),segments:0};chunks.set(id,chunk);}
   chunk.b=[Math.min(chunk.b[0],b[0]),Math.max(chunk.b[1],b[1]),Math.min(chunk.b[2],b[2]),Math.max(chunk.b[3],b[3])];
   return chunk;
  }
  for(const kind of ["buildings","green","water"])for(const feature of map[kind])own(bounds(feature.p))[kind].push(feature);
  for(const road of map.roads)for(const segment of road.s){
   const b=bounds(segment),margin=road.w/2+2;
   const chunk=own([b[0]-margin,b[1]+margin,b[2]-margin,b[3]+margin]);
   let copy=chunk.roadById.get(road.id);
   if(!copy){copy={...road,s:[]};chunk.roadById.set(road.id,copy);chunk.roads.push(copy);}
   copy.s.push(segment);chunk.segments++;
  }
  for(const chunk of chunks.values()){
   delete chunk.roadById;
   const b=chunk.b;
   for(let i=ix(b[0]);i<=ix(b[1]);i++)for(let j=iz(b[2]);j<=iz(b[3]);j++){
    const id=key(i,j);if(!coverage.has(id))coverage.set(id,new Set());coverage.get(id).add(chunk);
   }
  }
  function query(x,z,radius){
   const hits=new Set();
   for(let i=ix(x-radius);i<=ix(x+radius);i++)for(let j=iz(z-radius);j<=iz(z+radius);j++)
    for(const chunk of coverage.get(key(i,j))||[])if(distance2(chunk.b,x,z)<=radius*radius)hits.add(chunk);
   return [...hits].sort((a,b)=>distance2(a.b,x,z)-distance2(b.b,x,z)||Math.hypot(a.i-ix(x),a.j-iz(z))-Math.hypot(b.i-ix(x),b.j-iz(z)));
  }
  return {chunks,query};
 }
 function create(index,{build,remove,visibility,metrics,now=()=>performance.now(),renderRadius=138,warmRadius=163,keepRadius=185}){
  const loaded=new Map();let queue=[],retire=[],focus=null,visible=new Set(),created=0,disposed=0,buildMax=0,buildTotal=0;
  function refocus(x,z){
   focus={x,z};const wanted=index.query(x,z,warmRadius);visible=new Set(index.query(x,z,renderRadius).map(c=>c.id));
   queue=wanted.filter(c=>!loaded.has(c.id));
   retire=[...loaded.keys()].filter(id=>distance2(index.chunks.get(id).b,x,z)>keepRadius*keepRadius);
   for(const [id,value] of loaded)visibility(value,visible.has(id));
  }
  function add(chunk){
   const start=now(),value=build(chunk),cost=now()-start;
   buildMax=Math.max(buildMax,cost);buildTotal+=cost;created++;loaded.set(chunk.id,value);
   visibility(value,visible.has(chunk.id));
  }
  function drop(id){
   const value=loaded.get(id);if(!value)return;remove(value);loaded.delete(id);disposed++;
  }
  function snapshot(){
   let triangles=0,bytes=0,buildings=0,segments=0,visibleCount=0;
   for(const [id,value] of loaded){const m=metrics(value),c=index.chunks.get(id);triangles+=m.triangles;bytes+=m.bytes;buildings+=c.buildings.length;segments+=c.segments;visibleCount+=Number(visible.has(id));}
   return {total:index.chunks.size,loaded:loaded.size,visible:visibleCount,queued:queue.length,created,disposed,buildings,segments,triangles,bytes,buildMax,buildTotal,ids:[...loaded.keys()]};
  }
  function start(x,z){
   refocus(x,z);
   // Only the immediate owner is constructed synchronously. Nearby geometry
   // gets priority and is prewarmed incrementally during the welcome/frames.
   if(queue.length)add(queue.shift());
  }
  function update(x,z){
   // Refresh on small movement, not every rendered frame. The warm margin
   // exceeds both the walking step and the maximum camera offset.
   if(!focus||Math.hypot(x-focus.x,z-focus.z)>=5)refocus(x,z);
   // Build/dispose at most one batch per frame. Never recreate resident chunks.
   if(retire.length)drop(retire.shift());
   else if(queue.length)add(queue.shift());
  }
  function dispose(){for(const id of [...loaded.keys()])drop(id);queue=[];retire=[];visible.clear();focus=null;}
  return {start,update,dispose,snapshot};
 }
 return {partition,create};
});
