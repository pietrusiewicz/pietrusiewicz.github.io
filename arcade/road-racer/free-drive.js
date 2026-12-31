// Local, bidirectional OSM component. No route synthesis or camera-relative turns.
function freeNetwork(graph){
  const first=graph.city==='Węgorzewo'?[1954828859,2010658607]:[1850364851,1850364840]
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
  const clamp=T.MathUtils.clamp
  function nearest(x,z,edge){
    // Crossing roads do not connect unless they share an OSM node.
    let best=null,dist=Infinity
    for(const e of [edge,...edge.u.edges,...edge.v.edges]){
      if(e!==edge){
        const n=e.u===edge.u||e.v===edge.u?edge.u:edge.v
        if(Math.hypot(x-n.x,z-n.z)>5.5)continue
      }
      const along=(x-e.u.x)*e.dx+(z-e.u.z)*e.dz
      const t=clamp(along,0,e.len)
      const dx=x-e.u.x-e.dx*t,dz=z-e.u.z-e.dz*t
      const gap=Math.hypot(dx,dz)
      if(gap<dist){
        dist=gap
        const end=(e.u.edges.length===1&&along<0)||(e.v.edges.length===1&&along>e.len)
        best={edge:e,gap,end}
      }
    }
    return best
  }
  return {nodes:active,roads,spawn,heading,start,towards,nearest}
}

function createFreeDrive(graph){
  const net=freeNetwork(graph)
  const cullCity=buildFreeCity(net)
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
    lastCell=lastStreet=''
  }
  reset()
  function turnBack(){
    if(state==='drive'&&!pose.turn)pose.turn=Math.PI
  }
  function drive(dt){
    const p=pose
    const power=keys.has('KeyW')||!!(pedals&1),stop=!!braking(),slide=keys.has('Space')
    const reverse=stop&&!power&&p.speed<.05&&!slide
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
    const nx=p.x-Math.sin(p.bearing)*p.speed*dt,nz=p.z-Math.cos(p.bearing)*p.speed*dt
    const hit=net.nearest(nx,nz,p.edge)
    if(hit.end||hit.gap>3.7){
      p.speed=0;p.blocked=true;p.end=hit.end
    }else if(p.speed){
      p.edge=hit.edge;p.x=nx;p.z=nz;p.blocked=false;p.end=false
      s+=Math.abs(p.speed)*dt
    }
    v=Math.abs(p.speed)
    p.view+=wrap(p.yaw-p.view)*(1-Math.exp(-7*dt))
  }
  function render(intro,fast){
    const p=pose
    car.position.set(p.x,0,p.z)
    cullCity(car.position)
    car.rotation.set(0,p.yaw,-steer*v*.0018,'YXZ')
    const look=intro?p.yaw-.48:p.view
    const f=new V(-Math.sin(look),0,-Math.cos(look))
    const portrait=1-T.MathUtils.smoothstep(camera.aspect,.5,.9)
    camera.position.copy(car.position).addScaledVector(f,intro?-7.7:-7.9+.55*fast).setY(intro?2.45:3.85-.5*fast)
    camera.lookAt(car.position.clone().addScaledVector(f,intro?-.5:8).setY(intro?1:.86-1.6*portrait))
    const cell=Math.floor(p.x/50)+':'+Math.floor(p.z/50)
    if(lastCell!==cell){refreshContext(car.position);lastCell=cell}
    const deg=p.view*180/Math.PI
    $('#mini-world').setAttribute('transform','translate(72 72) rotate('+deg+') translate('+(-p.x*mapScale)+' '+(-p.z*mapScale)+')')
    $('#mini-player').setAttribute('transform','translate(72 72) rotate('+((p.view-p.yaw)*180/Math.PI)+')')
    $('#mini-north').setAttribute('transform','rotate('+deg+' 72 72) translate(72 13) rotate('+(-deg)+')')
    const street=p.turn?'Nawrót':p.blocked?(p.end?'Koniec sieci · zawróć':'Pobocze · cofnij'):(p.edge.name||graph.city)
    if(street!==lastStreet){$('#free-street').textContent=street;lastStreet=street}
    $('#gear').textContent=p.speed<0?'R':gear
  }
  function mount(){
    $('#mini-track').setAttribute('d',[...net.roads].map(({u,v})=>'M'+u.x*mapScale+' '+u.z*mapScale+'L'+v.x*mapScale+' '+v.z*mapScale).join(''))
    $('#mini-title').textContent='Free Drive · '+graph.city+' · jasne drogi są przejezdne'
    $('#free-ends').setAttribute('d',[...net.nodes].filter(n=>n.edges.length===1).map(n=>'M'+(n.x*mapScale-3)+' '+(n.z*mapScale-3)+'h6v6h-6Z').join(''))
    $('#free-turn').onclick=turnBack
    document.body.classList.add('freestyle')
    $('footer span').textContent='BEGINNER3D / Free Drive · '+graph.city
    $('#free-hud').hidden=false
    $('#leave-free').hidden=false
    $('#assist').hidden=true
    $('#assist-info').textContent='Sterujesz ręcznie. Przytrzymaj hamulec po zatrzymaniu, by cofać. Spacja włącza ręczny. U wykonuje nawrót.'
  }
  return {net,pose,drive,reset,render,turnBack,mount}
}
