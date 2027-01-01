// Local, bidirectional OSM component. No route synthesis or camera-relative turns.
function freeNetwork(graph){
  const first=graph.spawn|| (graph.city==='Węgorzewo'?[1954828859,2010658607]:[1850364851,1850364840])
  const kx=111195*Math.cos(lat*Math.PI/180)
  const nodes=new Map(graph.nodes.map(([id,,x,y])=>[id,{id,x:(x-lon)*kx,z:(lat-y)*111195,edges:[]}]))
  for(const w of graph.ways)if(w.direction===0)for(const [a,b] of w.segments){
    const u=nodes.get(a),v=nodes.get(b)
    const dx=v.x-u.x,dz=v.z-u.z,len=Math.hypot(dx,dz)
    if(len<.1)continue
    const e={u,v,len,dx:dx/len,dz:dz/len,name:w.name,id:w.id}
    u.edges.push(e);v.edges.push(e)
  }
  const start=nodes.get(first[0]),towards=nodes.get(first[1])
  const active=new Set([start]),roads=new Set()
  for(const n of active)for(const e of n.edges){
    active.add(e.u);active.add(e.v);roads.add(e)
  }
  const spawn=start.edges.find(e=>e.u===towards||e.v===towards)
  const heading=Math.atan2(start.x-towards.x,start.z-towards.z)
  // Match the rendered width minus the car half-width. A shared junction
  // extends beyond its centre disk where two angled road strips overlap.
  const limit=3.7,lane=4.65
  // A mapped one-way continuation is excluded by this game mode. For
  // other tips the extract cannot distinguish a real dead end from a cut.
  const restricted=new Set(graph.ways.filter(w=>w.direction!==0).flatMap(w=>w.segments.flat()))
  for(const n of active)if(n.edges.length===1)n.restricted=restricted.has(n.id)
  // Follow degree-two geometry points up to the next decision, never
  // predicting a branch at a junction. This covers very short last edges.
  function terminal(edge,n){
    let distance=0
    while(n.edges.length===2&&distance<90){
      edge=n.edges.find(e=>e!==edge)
      distance+=edge.len
      n=edge.u===n?edge.v:edge.u
    }
    return n.edges.length===1?{distance,restricted:n.restricted}:null
  }
  for(const edge of roads){
    edge.ends=[terminal(edge,edge.u),terminal(edge,edge.v)]
    edge.links=[]
    for(const n of [edge.u,edge.v])for(const e of n.edges){
      if(e===edge)continue
      const dot=(edge.dx*e.dx+edge.dz*e.dz)*(edge.u===n?1:-1)*(e.u===n?1:-1)
      // Intersection of the two kerb lines along the angle bisector.
      const radius=Math.min(2*lane,Math.max(5.5,lane/Math.sqrt(Math.max(.01,(1-dot)/2))))
      edge.links.push({e,n,r2:radius*radius})
    }
  }
  const clamp=T.MathUtils.clamp
  function nearest(x,z,edge){
    // Crossing roads do not connect unless they share an OSM node.
    let best,dist2=Infinity,end=null,nx=0,nz=0
    for(let i=-1;i<edge.links.length;i++){
      const link=edge.links[i]
      if(link&&(x-link.n.x)**2+(z-link.n.z)**2>link.r2)continue
      const e=link?link.e:edge
      const along=(x-e.u.x)*e.dx+(z-e.u.z)*e.dz
      const t=clamp(along,0,e.len)
      const dx=x-e.u.x-e.dx*t,dz=z-e.u.z-e.dz*t
      const d2=dx*dx+dz*dz
      if(d2>=dist2)continue
      dist2=d2;best=e;nx=dx;nz=dz
      end=e.u.edges.length===1&&along<0?e.u:e.v.edges.length===1&&along>e.len?e.v:null
    }
    return {edge:best,gap:Math.sqrt(dist2),end:!!end,nx,nz}
  }
  return {nodes:active,roads,limit,lane,spawn,heading,start,towards,nearest}
}

function createFreeDrive(graph){
  const directed=graph.directed
  let net=directed||freeNetwork(graph)
  const dem=graph.onlineArea&&window.driveDEM
  if(dem)dem.mount(scene,camera)
  const height=(x,z)=>dem?dem.grid.sample(x,z):0
  const onlineSigns=graph.onlineArea&&window.OnlineSigns?OnlineSigns.create(T,scene,height,([x,y])=>[(x-lon)*111195*Math.cos(lat*Math.PI/180),(lat-y)*111195]):null
  let cullCity,cityObjects=[],expanded=false
  const citySeed=seed
  function buildCity(target,reuse=null){
    const before=new Set(scene.children),cull=buildFreeCity(target,reuse)
    return {cull,objects:scene.children.filter(o=>!before.has(o))}
  }
  function dropCity(objects,cull){
    const shared=new Set(Object.values(shapes)),geometry=new Set(),materials=new Set()
    for(const o of objects){scene.remove(o);o.traverse(x=>{if(x.geometry&&!shared.has(x.geometry))geometry.add(x.geometry);if(x.material){for(const m of Array.isArray(x.material)?x.material:[x.material])materials.add(m)}})}
    geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());cull?.dispose?.()
  }
  const initial=directed?{cull:DirectedRoads.mount(net),objects:[]}:buildCity(net);cullCity=initial.cull;cityObjects=initial.objects;onlineSigns?.replace(net,window.onlineAreaData?.metadata)

  const clamp=T.MathUtils.clamp
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
  const pose={}
  let lastCell='',lastStreet=''
  function reset(){
    const a=net.start,b=net.towards
    const initial=Math.max(0,net.spawn.len-38)/net.spawn.len
    Object.assign(pose,{x:a.x+(b.x-a.x)*initial,z:a.z+(b.z-a.z)*initial,
      yaw:net.heading,bearing:net.heading,view:net.heading,edge:net.spawn,
      speed:0,turn:0,blocked:false,end:false,braking:0})
    if(directed){pose.network=net;pose.cursor=window.drive(net,net.spawn);pose.lateral=net.spawn.w.kind.endsWith("_link")?0:1.9;pose.normal=net.spawn.angle;DirectedRoads.position(pose);pose.cameraPitch=pose.pitch;pose.bodyYaw=pose.yaw}
    lastCell=lastStreet=''
  }
  reset()
  function turnBack(){
    if(directed){
      if(!net.guidance)return
      const c=pose.cursor,f=c.fork()
      if(state==='drive'&&f?.options.length)c.choice=(c.choice+1)%f.options.length
      return
    }
    if(state==='drive'&&!pose.turn)pose.turn=Math.PI
  }
  function drive(dt){
    const p=pose
    const power=keys.has('KeyW')||!!(pedals&1),stop=!!braking(),slide=keys.has('Space')
    const reverse=!directed&&stop&&!power&&p.speed<.05&&!slide
    p.braking=reverse?p.braking+dt:0
    const throttle=reverse&&p.braking>.27?-1:power&&!stop?1:0
    transmission(dt)
    steer=approach(steer,steering(dt),10,dt)
    if(!p.turn){
      const force=slide?16:stop&&p.speed>0||power&&p.speed<0?13:0
      if(force||!throttle){
        const resistance=force||1.7+.012*v*v
        p.speed=Math.sign(p.speed)*Math.max(0,v-resistance*dt)
      }else{
        // Preserve the launch and reversing response at junction speeds.
        // Above 8 m/s the longer gearing reduces resistance progressively.
        const cruising=T.MathUtils.smoothstep(v,8,21)
        const thrust=throttle<0?-4.8:8+.6*cruising
        p.speed=clamp(p.speed+dt*(thrust-p.speed*(.32-.04*cruising)),-6,30)
      }
      if(directed)return DirectedRoads.move(p,dt)
      const yawRate=Math.min(v*.205,1.56,19/Math.max(1,v))
      p.yaw-=steer*Math.sign(p.speed)*yawRate*(slide?1.32:1)*dt
      p.bearing+=wrap(p.yaw-p.bearing)*(1-Math.exp(-(slide?4:15)*dt))
    }else{
      // Brake before the optional arcade pivot. The vehicle never changes
      // its coordinates during the pivot and cannot hop to another road.
      p.speed=Math.sign(p.speed)*Math.max(0,v-18*dt)
      if(!p.speed){
        const arc=Math.min(dt*2.7,p.turn)
        p.yaw+=arc;p.bearing=p.yaw;p.turn-=arc
      }
    }
    let dx=-Math.sin(p.bearing)*p.speed*dt,dz=-Math.cos(p.bearing)*p.speed*dt
    let hit=net.nearest(p.x+dx,p.z+dz,p.edge)
    if(!hit.end&&hit.gap>net.limit){
      // The collision normal follows the actual capsule boundary, including
      // the rounded end of a shared segment. Sliding along only the newly
      // nearest road axis could still be outside the old segment at a bend.
      const distance=Math.hypot(dx,dz),nx=hit.nx/hit.gap,nz=hit.nz/hit.gap
      const outward=dx*nx+dz*nz
      const tangent=Math.abs(dx*nz-dz*nx)
      let slideMove=null
      function consider(mx,mz){
        const travelled=Math.hypot(mx,mz)
        if(travelled<.75*distance||travelled>distance+1e-8||mx*dx+mz*dz<=0)return
        const test=net.nearest(p.x+mx,p.z+mz,p.edge)
        if(!test.end&&test.gap<=net.limit+1e-8&&(!slideMove||travelled>slideMove.travelled))
          slideMove={mx,mz,travelled,test}
      }
      if(outward>0&&tangent>.75*distance){
        const excess=hit.gap-net.limit+1e-7
        consider(dx-nx*excess,dz-nz*excess)
      }
      // A bend can have two valid tangent directions. Try both connected
      // segments, never a distant road or any move beyond the same limit.
      for(const e of new Set([hit.edge,p.edge])){
        const along=dx*e.dx+dz*e.dz
        if(Math.abs(along)>.75*distance)consider(along*e.dx,along*e.dz)
      }
      if(slideMove){
        dx=slideMove.mx;dz=slideMove.mz;hit=slideMove.test
        p.speed=Math.sign(p.speed)*slideMove.travelled/dt
        const heading=Math.atan2(-dx*Math.sign(p.speed),-dz*Math.sign(p.speed))
        p.bearing+=wrap(heading-p.bearing)
      }
    }
    if(hit.end||hit.gap>net.limit+1e-8){
      p.speed=0;p.blocked=true;p.end=hit.end
    }else if(p.speed){
      p.edge=hit.edge;p.x+=dx;p.z+=dz;p.blocked=false;p.end=false
      s+=Math.hypot(dx,dz)
    }
    v=Math.abs(p.speed)
    p.view+=wrap(p.yaw-p.view)*(1-Math.exp(-7*dt))
  }
  function render(intro,fast){
    const p=pose
    const y=directed?p.y:height(p.x,p.z)
    car.position.set(p.x,y,p.z)
    cullCity(car.position);onlineSigns?.update(car.position)
    if(!intro&&graph.onlineArea){(window.RollingDemoController||window.OnlineRollingController||window.GlobalStreamController)?.tick(p,net,extend);window.GlobalGPS?.tick(p,net)}
    car.rotation.set(directed?p.pitch:0,directed?p.bodyYaw:p.yaw,-steer*v*.0018,'YXZ')
    if(dem){
      const dx=-Math.sin(p.yaw),dz=-Math.cos(p.yaw)
      car.rotation.x=Math.atan2(height(p.x+dx,p.z+dz)-height(p.x-dx,p.z-dz),2)
      car.rotation.z+=Math.atan2(height(p.x-dz,p.z+dx)-height(p.x+dz,p.z-dx),2)
    }
    const look=intro?p.yaw-.48:p.view
    const f=new V(-Math.sin(look),0,-Math.cos(look))
    const portrait=1-T.MathUtils.smoothstep(camera.aspect,.5,.9)
    camera.position.copy(car.position).addScaledVector(f,intro?-7.7:-7.9+.55*fast)
    camera.position.y=(directed?y-7*Math.tan(p.cameraPitch):height(camera.position.x,camera.position.z))+(intro?2.45:2.9-.3*fast+portrait*.35)
    const aim=car.position.clone().addScaledVector(f,intro?-.5:8)
    aim.y=(directed?y+8*Math.tan(p.cameraPitch):height(aim.x,aim.z))+(intro?1:1.04-1.25*portrait)
    camera.lookAt(aim)
    const cell=Math.floor(p.x/100)+':'+Math.floor(p.z/100)
    if(lastCell!==cell){refreshContext(car.position);lastCell=cell}
    const deg=p.view*180/Math.PI
    $('#mini-world').setAttribute('transform','translate(72 72) rotate('+deg+') translate('+(-p.x*mapScale)+' '+(-p.z*mapScale)+')')
    $('#mini-player').setAttribute('transform','translate(72 72) rotate('+((p.view-p.yaw)*180/Math.PI)+')')
    $('#mini-north').setAttribute('transform','rotate('+deg+' 72 72) translate(72 13) rotate('+(-deg)+')')
    if(directed){DirectedRoads.hud(p);$('#gear').textContent=gear;return}
    const e=p.edge
    const forward=(-Math.sin(p.yaw)*e.dx-Math.cos(p.yaw)*e.dz)*(p.speed<0?-1:1)
    const tip=e.ends[forward>0?1:0]
    const along=(p.x-e.u.x)*e.dx+(p.z-e.u.z)*e.dz
    const remaining=tip?tip.distance+(forward>0?e.len-along:along):Infinity
    const warning=tip?.restricted?'Droga niedostępna':'Koniec sieci'
    const street=p.turn?'Nawrót':p.blocked?(p.end?'Zapora · zawróć':'Pobocze · cofnij'):
      remaining<Math.max(35,3*v)?warning+' · '+Math.max(1,Math.ceil(remaining))+' m':(e.name||graph.city)
    if(street!==lastStreet){$('#free-street').textContent=street;lastStreet=street}
    $('#gear').textContent=p.speed<0?'R':gear
  }
  function extend(adjacent){
    if(!graph.onlineArea||expanded&&!window.RollingDemoController&&!window.OnlineRollingController)throw Error('Dostępny jest najwyżej jeden dodatkowy obszar.')
    const tx=(window.RollingDemoController||window.OnlineRollingController)?.prepare(adjacent,pose.edge),next=tx?.data||GlobalStreamGraph.merge(window.onlineAreaData,adjacent),target=freeNetwork(next.graph),old=pose.edge;
    const match=[...target.roads].find(e=>GlobalStreamGraph.edgeKey(e.id,e.u.id,e.v.id)===GlobalStreamGraph.edgeKey(old.id,old.u.id,old.v.id))
    if(!match||target.nearest(pose.x,pose.z,match).gap>target.limit+1e-8)throw Error('Nie można zachować pozycji samochodu na wspólnej drodze.')
    const before=new Set(scene.children),previousMap=window.mapOSM,previousSeed=seed,t0=performance.now();let built
    try{window.mapOSM=next.map;seed=citySeed;built=buildCity(target,cullCity.textures)}
    catch(e){dropCity(scene.children.filter(o=>!before.has(o)));window.mapOSM=previousMap;throw e}
    finally{seed=previousSeed}
    dropCity(cityObjects);cityObjects=built.objects;cullCity=built.cull;net=target;pose.edge=match;graph=next.graph;window.onlineAreaData=next;expanded=true;tx?.commit();onlineSigns?.replace(net,next.metadata)
    refreshContext=mapContext();lastCell='';lastStreet='';mount();cullCity(new V(pose.x,height(pose.x,pose.z),pose.z))
    return {added:next.added,ms:performance.now()-t0}
  }
  function mount(){
    $('#mini-track').setAttribute('d',[...net.roads].map(({u,v})=>'M'+u.x*mapScale+' '+u.z*mapScale+'L'+v.x*mapScale+' '+v.z*mapScale).join(''))
    $('#mini-title').textContent='Free Drive · '+graph.city+' · jasne drogi są przejezdne'
    // Orange stop marks identify network limits, not legal road signs.
    $('#free-ends').setAttribute('fill-rule','evenodd')
    $('#free-ends').setAttribute('d',[...net.nodes].filter(n=>n.edges.length===1).map(n=>'M'+(n.x*mapScale-4)+' '+(n.z*mapScale-4)+'h8v8h-8Z m1 3h6v2h-6Z').join(''))
    $('#free-turn').onclick=turnBack
    if(directed){
      const b=$('#free-turn')
      b.hidden=!net.guidance;b.textContent='↔';b.title='Wybierz odnogę (U)';b.setAttribute('aria-label',b.title)
    }
    document.body.classList.add('freestyle')
    $('footer span').textContent='BEGINNER3D / Free Drive · '+graph.city
    if(onlineSigns)$('footer span').append(' · Znaki OSM (orientacyjne)')
    if(dem){
      const credit=document.createElement('a')
      credit.href='terrain-credits.html';credit.target='_blank';credit.rel='noopener'
      credit.textContent=' · DEM Mapzen / AWS'
      $('footer span').append(credit)
    }else if(window.driveDEM===null)$('footer span').append(' · Brak DEM, teren płaski')
    $('#free-hud').hidden=false
    $('#leave-free').hidden=false
    $('#assist').hidden=true
    $('#assist-info').textContent=directed&&!net.guidance?'Skręcaj A/D lub strzałkami. Profil przybliżony bez DEM.':directed?'Prowadzenie po jezdni. A/D zmieniają tor, U lub ↔ wybiera odnogę. Profil przybliżony, bez DEM.':'Sterujesz ręcznie. Przytrzymaj hamulec po zatrzymaniu, by cofać. Spacja włącza ręczny. U wykonuje nawrót.'
  }
  return {signs:()=>onlineSigns?.snapshot(),get net(){return net},pose,drive,reset,render,turnBack,mount,extend}
}
