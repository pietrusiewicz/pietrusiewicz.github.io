/* Small, deterministic, offline OSM road-graph router. No remote requests. */
(function(root,factory){
 const api=factory()
 if(typeof module==='object'&&module.exports)module.exports=api
 else root.CustomRoutes=api
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict'
 const MIN=350,MAX=2400,MAX_TURN=80,MAX_CURVATURE=.18
 const radians=Math.PI/180
 function distance(a,b){return Math.hypot((b[2]-a[2])*111195*Math.cos((a[3]+b[3])*.5*radians),(b[3]-a[3])*111195)}
 function turn(a,b,c){
  const co=Math.cos(b[3]*radians),ax=(b[2]-a[2])*co,ay=b[3]-a[3],bx=(c[2]-b[2])*co,by=c[3]-b[3]
  return Math.acos(Math.max(-1,Math.min(1,(ax*bx+ay*by)/Math.max(1e-20,Math.hypot(ax,ay)*Math.hypot(bx,by)))))/radians
 }
 function index(graph){
  const nodes=new Map(graph.nodes.map(n=>[n[0],n])),adj=new Map(graph.nodes.map(n=>[n[0],[]])),names=new Map()
  for(const w of graph.ways)for(const [a,b] of w.segments){
   if(!nodes.has(a)||!nodes.has(b))continue
   const len=distance(nodes.get(a),nodes.get(b));if(len<.1)continue
   if(w.direction>=0)adj.get(a).push({to:b,len,way:w.id})
   if(w.direction<=0)adj.get(b).push({to:a,len,way:w.id})
   for(const id of [a,b])if(w.name&&!names.has(id))names.set(id,w.name)
  }
  return {nodes,adj,names}
 }
 function route(graph,start,finish){
  const {nodes,adj}=index(graph),limit=graph.corridor?24000:MAX
  if(!nodes.has(start)||!nodes.has(finish)||start===finish)return {ok:false,reason:'Wskaż dwa różne punkty drogi.'}
  // Dijkstra over (previous,current) states; never allow acute / U-turns.
  const key=(a,b)=>a+':'+b,initial={from:0,to:start,cost:0,key:key(0,start),parent:null,way:null}
  const frontier=[initial],best=new Map([[initial.key,0]])
  let solution=null
  while(frontier.length){
   frontier.sort((a,b)=>a.cost-b.cost||a.to-b.to||a.from-b.from)
   const current=frontier.shift()
   if(current.cost!==best.get(current.key))continue
   if(current.to===finish){solution=current;break}
   if(current.cost>limit)continue
   for(const e of adj.get(current.to)||[]){
    if(e.to===current.from)continue
    if(current.from&&turn(nodes.get(current.from),nodes.get(current.to),nodes.get(e.to))>MAX_TURN)continue
    const cost=current.cost+e.len,k=key(current.to,e.to)
    if(cost>limit||cost>=(best.get(k)??Infinity))continue
    best.set(k,cost);frontier.push({from:current.to,to:e.to,cost,key:k,parent:current,way:e.way})
   }
  }
  if(!solution)return {ok:false,reason:'Nie ma przejezdnego połączenia (kierunek lub limit '+(graph.corridor?'24':'2,4')+' km).'}
  if(solution.cost<MIN)return {ok:false,reason:'Za krótka trasa. Wybierz metę co najmniej 350 m dalej.'}
  const ids=[],ways=[]
  for(let p=solution;p;p=p.parent){ids.unshift(p.to);if(p.way!==null)ways.unshift(p.way)}
  if(new Set(ids).size!==ids.length)return {ok:false,reason:'Trasa zawiera pętlę. Wybierz inne punkty.'}
  return {ok:true,ids,ways:[...new Set(ways)],points:ids.map(id=>nodes.get(id)),distance:solution.cost}
 }
 function build(graph,start,finish,T){
  const result=route(graph,start,finish)
  if(!result.ok)return result
  const [,,lon,lat]=result.points[0]
  const points=result.points.map(([,,x,y])=>new T.Vector3((x-lon)*111195*Math.cos(lat*radians),0,(lat-y)*111195))
  const curve=new T.CatmullRomCurve3(points);curve.arcLengthDivisions=graph.corridor?60000:4000
  const length=curve.getLength()
  if(length<MIN||length>(graph.corridor?24000:MAX))return {ok:false,reason:'Odcinek poza dopuszczalną długością (350 m – '+(graph.corridor?'24':'2,4')+' km).'}
  // Protect ribbon geometry. The minimum radius must exceed half its width.
  // Samples use the same path and scale as world.js.
  let previous=curve.getTangentAt(0),lastS=0
  for(let s=1;s<=length+1;s+=1){
   const d=Math.min(length,s),tangent=curve.getTangentAt(d/length)
   const a=Math.acos(Math.max(-1,Math.min(1,tangent.dot(previous))))
   if(d>lastS&&a/(d-lastS)>(graph.corridor?.48:MAX_CURVATURE))return {ok:false,reason:'Zakręt jest zbyt ciasny dla obecnego toru 3D. Wybierz łagodniejszy odcinek.'}
   previous=tangent;lastS=d
  }
  const ways=result.ways.map(id=>graph.ways.find(w=>w.id===id)).map(w=>[w.id,w.version,w.timestamp,w.segments.length+1])
  return {...result,length,route:{id:'custom',city:graph.city,name:graph.corridor?'Własna trasa · DK63':'Własna trasa',custom:true,corridor:!!graph.corridor,area:graph.area,start,finish,source:graph.source,attribution:graph.attribution,ways,points:result.points,recordKey:(graph.corridor?'rr-dk63-custom-v':graph.city==='Giżycko'?'rr-giz-custom-v':graph.city==='Węgorzewo'?'rr-weg-custom-v':'rr-custom-v')+graph.version+'-'+start+'-'+finish}}
 }
 function fromQuery(graph,params,T){
  if(params.get('route')!=='custom')return null
  const a=params.get('start'),b=params.get('finish')
  if(!/^\d+$/.test(a||'')||!/^\d+$/.test(b||''))return null
  const start=Number(a),finish=Number(b)
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(finish))return null
  const result=build(graph,start,finish,T)
  return result.ok?result.route:null
 }
 return {MIN,MAX,distance,turn,index,route,build,fromQuery}
})
