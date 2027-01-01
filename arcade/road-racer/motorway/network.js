// Coordinates in local metres. Windows affect drawing only, never connectivity.
function network({nodes,ways,rules}){
 const [lon,lat]=Object.values(nodes)[0],k=111320*Math.cos(lat*Math.PI/180)
 const pos=id=>[(nodes[id][0]-lon)*k,(lat-nodes[id][1])*111320]
 const out=new Map(),incoming=new Map(),cells=new Map(),edges=[]
 function add(map,id,e){if(!map.has(id))map.set(id,[]);map.get(id).push(e)}
 function arc(w,id,a,b,paint){
  const [x,y]=pos(a),[u,v]=pos(b),len=Math.hypot(u-x,v-y)
  if(!len)return
  const e={w,id:+id,a,b,x,y,u,v,len,angle:Math.atan2(v-y,u-x)}
  edges.push(e);add(out,a,e);add(incoming,b,e)
  if(paint)for(let i=Math.floor(Math.min(x,u)/500);i<=Math.floor(Math.max(x,u)/500);i++)
   for(let j=Math.floor(Math.min(y,v)/500);j<=Math.floor(Math.max(y,v)/500);j++)add(cells,i+','+j,e)
 }
 for(const [id,w] of Object.entries(ways))if(!w.blocked)for(const [a,b] of w.edges){
  if(w.d>=0)arc(w,id,a,b,true)
  if(w.d<=0)arc(w,id,b,a,w.d<0)
 }
 const main=e=>['motorway','trunk'].includes(e.w.kind)
 function next(e){
  const legal=(out.get(e.b)||[]).filter(f=>f.b!==e.a&&rules.every(([from,via,to,tag])=>
    from!==e.id||via!==e.b||(tag==='no_u_turn'&&from===f.id&&to.includes(from))||
    (tag.startsWith('only_')===to.includes(f.id))))
  const score=f=>4*(main(e)&&!main(f))+2*(e.w.kind!==f.w.kind)+1-Math.cos(f.angle-e.angle)
  return legal.sort((a,b)=>score(a)-score(b))
 }
 const starts=edges.filter(e=>main(e)&&!(incoming.get(e.a)||[]).some(f=>main(f)&&f.w.ref===e.w.ref&&next(f).includes(e)))
 // Offer a short approach to each actual merge as an additional start.
 for(const e of edges)if(['motorway_link','trunk_link'].includes(e.w.kind)&&next(e).some(main)){
  let r=e,dist=e.len
  while(dist<400){
   const prev=(incoming.get(r.a)||[]).filter(f=>f.w.kind===e.w.kind&&next(f)[0]===r)
   if(prev.length!==1)break
   r=prev[0];dist+=r.len
  }
  if(!starts.includes(r))starts.push(r)
 }
 function view(x,y){
  const roads=new Set()
  for(let i=Math.floor(x/500)-1;i<=Math.floor(x/500)+1;i++)
   for(let j=Math.floor(y/500)-1;j<=Math.floor(y/500)+1;j++)
    for(const e of cells.get(i+','+j)||[])roads.add(e)
  return [...roads].sort((a,b)=>a.w.layer-b.w.layer)
 }
 return {edges,starts,next,view}
}
function drive(net,start){
 const car={edge:start,offset:0,metres:0,choice:0,end:false}
 car.move=distance=>{
  while(distance>0&&!car.end){
   const e=car.edge,left=e.len-car.offset,step=Math.min(distance,left)
   car.offset+=step;car.metres+=step;distance-=step
   if(step===left){
    const choices=net.next(e)
    if(!choices.length){car.end=true;break}
    car.edge=choices[car.choice%choices.length];car.offset=0
    if(choices.length>1)car.choice=0
   }
  }
 }
 car.fork=()=>{
  let e=car.edge,m=e.len-car.offset
  for(let i=0;i<200&&m<600;i++){
   const options=net.next(e)
   if(options.length!==1)return {m,options}
   e=options[0];m+=e.len
  }
 }
 return car
}
if(typeof module!=='undefined')module.exports={network,drive}
