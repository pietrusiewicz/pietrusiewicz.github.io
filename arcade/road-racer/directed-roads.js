// Compact topology is retained for one bounded pack. Only the active 3x3
// neighbourhood has Three.js geometry. All joins use OSM node identity.
window.DirectedRoads=(()=>{
 function prepare(data,index,city){
  const g=network(data),spawn=g.starts[index]
  if(!spawn||g.edges.length>24000)throw Error('Brak startu lub przekroczono limit sieci.')
  const nodes=new Map()
  function point(id,x,z){
   if(!nodes.has(id))nodes.set(id,{id,x,z,y:0,adj:[],edges:[]})
   return nodes.get(id)
  }
  const queue=[]
  for(const e of g.edges){
   e.uNode=point(e.a,e.x,e.y);e.vNode=point(e.b,e.u,e.v)
   const a=e.uNode,b=e.vNode
   a.adj.push([b,e.len]);b.adj.push([a,e.len])
   const h=6.5*e.w.layer
   for(const n of [a,b])if(Math.abs(n.y)<Math.abs(h)){n.y=h;n.fixed=true;queue.push(n)}
  }
  // Taper bridge and tunnel approaches along the actual road, not across
  // nearby roads. This is a schematic layer profile, not measured elevation.
  for(const n of queue)for(const [b,len] of n.adj){
   const h=Math.abs(n.y)-.041*len
   if(!b.fixed&&h>Math.abs(b.y)){b.y=Math.sign(n.y)*h;queue.push(b)}
  }
  const net={...g,spawn,heading:Math.atan2(spawn.x-spawn.u,spawn.y-spawn.v),
   start:spawn.uNode,towards:spawn.vNode,nodes:[],roads:[],windows:0}
  net.floor=0
  for(const n of nodes.values())if(!n.fixed)n.y=Math.sign(n.y)*6.5*smooth(Math.abs(n.y)/6.5)
  layout(net,data)
  const pair=[spawn.a,spawn.b].map(id=>[id,0,...data.nodes[id]])
  return {graph:{city,directed:net,nodes:pair},map:{blocks:[],road:[],pilot:[]}}
 }
 const fast=e=>['motorway','trunk'].includes(e?.w.kind)
 const link=e=>['motorway_link','trunk_link'].includes(e?.w.kind)
 const smooth=x=>{const t=Math.max(0,Math.min(1,x));return t*t*(3-2*t)}
 const delta=a=>Math.atan2(Math.sin(a),Math.cos(a))
 const slope=e=>(e.vNode.y-e.uNode.y)/e.len
 function profile(e,t){
  const d=e.vNode.y-e.uNode.y
  return e.uNode.y+d*smooth(t)+e.len*t*(1-t)*((1-t)*e.s0-t*e.s1)
 }
 function grade(p,e,t){
  p.y=profile(e,t)
  const lo=Math.max(0,t-.04),hi=Math.min(1,t+.04)
  p.pitch=Math.atan2(profile(e,hi)-profile(e,lo),e.len*(hi-lo))
 }
 function layout(net,data){
  const [lon,lat]=Object.values(data.nodes)[0],kx=111320*Math.cos(lat*Math.PI/180)
  net.woods=(data.woods||[]).map(row=>row.map((n,i)=>i%2?(lat-n/1e5)*111320:(n/1e5-lon)*kx))
  const incoming=new Map()
  for(const e of net.edges){
   if(!incoming.has(e.b))incoming.set(e.b,[])
   incoming.get(e.b).push(e)
  }
  const roads=net.edges.filter(e=>fast(e)||link(e))
  for(const e of roads){
   const out=net.next(e),prior=(incoming.get(e.a)||[]).filter(r=>net.next(r).includes(e))
   const best=rows=>rows.filter(r=>r.w.kind===e.w.kind&&Math.abs(delta(r.angle-e.angle))<.9)
    .sort((a,b)=>Math.cos(b.angle-e.angle)-Math.cos(a.angle-e.angle))[0]
   e.prev=best(prior);e.after=best(out)
   e.lanes=Math.min(5,Math.max(1,parseInt(e.w.lanes)|| (fast(e)?2:1)))
   e.exit=fast(e)&&out.find(link)
   e.entry=fast(e)&&prior.find(link)
   e.fork=out.length>1;e.merge=prior.length>1
   if(e.exit&&e.exit.w.destination){
    let a=e,d=45
    while(a.prev&&a.len<d){d-=a.len;a=a.prev}
    a.board={t:Math.max(0,1-d/a.len),name:e.exit.w.destination,ref:e.exit.w['destination:ref'],left:delta(e.exit.angle-e.angle)<0}
   }
  }
  for(const start of [...roads.filter(e=>!e.prev),...roads]){
   let e=start,at=0
   while(e&&e.station===undefined){e.station=at;at+=e.len;e=e.after}
  }
  // Blend lane additions across the actual interval tagged with extra lanes.
  for(const e of roads){
   let a=e,b=e,back=0,ahead=0
   while(back<65&&a.prev?.lanes===e.lanes){a=a.prev;back+=a.len}
   while(ahead<65&&b.after?.lanes===e.lanes){b=b.after;ahead+=b.len}
   e.taperIn=a.prev?.lanes<e.lanes&&!a.merge?back:Infinity
   e.taperOut=b.after?.lanes<e.lanes&&!b.fork?ahead:Infinity
   e.openStart=e.merge||!e.prev
   e.openEnd=e.fork||!e.after
   if(e.exit||e.entry){
    let r=e,remaining=65
    while(r&&remaining>0){
     r.openSide=true;remaining-=r.len
     r=e.exit?r.after:r.prev
    }
   }
  }
  // Keep markings and rail runs out of the paved merge/split area.
  // Acquire upstream and downstream neighbours only through graph joins.
  for(const e of roads){
   if(!link(e))continue
   for(const forward of [true,false]){
    if(forward?e.prev:e.after)continue
    let d=0,r=e
    while(r&&d<55){
     if(forward)r.splayIn=d
     else r.splayOut=d
     d+=r.len;r=forward?r.after:r.prev
    }
   }
  }
  for(const e of net.edges){
   const mean=(a,b)=>a*b>0?2*a*b/(a+b):0
   e.s0=e.prev?mean(slope(e.prev),slope(e)):0
   e.s1=e.after?mean(slope(e.after),slope(e)):0
  }
 }
 function right(e,t){
  if(!fast(e))return link(e)&&e.lanes>1?4.1:3.4
  return (e.lanes===1?3.4:4.6)+Math.max(0,e.lanes-2)*3.45*
   smooth((e.taperIn+t*e.len)/55)*smooth((e.taperOut+(1-t)*e.len)/55)
 }
 function frameAt(e,t){
  const a=e.prev?delta(e.prev.angle-e.angle)/2:0,b=e.after?delta(e.after.angle-e.angle)/2:0
  const k=Math.min(e.len,12),bend=k*t*(1-t)*((1-t)*a-t*b)
  const dx=Math.cos(e.angle),dz=Math.sin(e.angle)
  return {x:e.x+dx*t*e.len-dz*bend,z:e.y+dz*t*e.len+dx*bend,h:profile(e,t),
   angle:e.angle+(1-t)*a+t*b}
 }
 function pointAt(f,o,h){
  return [f.x-Math.sin(f.angle)*o,f.h+h,f.z+Math.cos(f.angle)*o]
 }
 function sign(e,group){
  const {name,ref,left,t}=e.board,canvas=document.createElement('canvas')
  canvas.width=768;canvas.height=216
  const g=canvas.getContext('2d')
  g.fillStyle='#095e4b';g.fillRect(0,0,768,216)
  g.strokeStyle='#fff';g.lineWidth=7;g.strokeRect(6,6,756,204)
  g.fillStyle='white';g.textBaseline='middle';g.font='bold 118px system-ui'
  g.save();g.translate(left?87:680,108);g.scale(left?-1:1,1)
  g.lineWidth=16;g.lineJoin='round';g.lineCap='square'
  g.beginPath();g.moveTo(-38,38);g.lineTo(38,-38);g.lineTo(38,20)
  g.moveTo(38,-38);g.lineTo(-20,-38);g.stroke();g.restore()
  const names=name.split(';').filter(Boolean),x=left?152:32
  g.font='bold 68px system-ui'
  g.fillText((ref?ref+'  ':'')+names[0],x,names.length>1?62:104,556)
  if(names.length>1)g.fillText(names.slice(1).join(' · '),x,149,556)
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace
  const board=new T.Mesh(new T.PlaneGeometry(7.3,2.05),new T.MeshBasicMaterial({map:tex}))
  const f=frameAt(e,t),side=left?-1:1,offset=left?-6.2:right(e,t)+1.3
  board.position.set(...pointAt(f,offset-side*3.4,6.6))
  board.rotation.y=-Math.PI/2-f.angle
  group.add(board)
  const back=new T.Mesh(new T.PlaneGeometry(7.3,2.05),new T.MeshLambertMaterial({color:0x78838c,side:T.BackSide}))
  back.position.copy(board.position);back.rotation.copy(board.rotation);back.translateZ(-.04)
  group.add(back)
  for(const [o,y,w,h] of [[offset,3.45,.2,6.9],[offset-side*3.4,6.7,7.3,.2]]){
   const pole=new T.Mesh(new T.BoxGeometry(w,h,.18),new T.MeshLambertMaterial({color:0x89949b}))
   pole.position.set(...pointAt(f,o,y));pole.rotation.y=board.rotation.y
   pole.translateZ(-.18);group.add(pole)
  }
 }
 function mount(net){
  const sky=document.createElement('canvas');sky.width=4;sky.height=256
  const ctx=sky.getContext('2d'),wash=ctx.createLinearGradient(0,0,0,256)
  wash.addColorStop(0,'#609fd4');wash.addColorStop(.43,'#bbdcee');wash.addColorStop(.59,'#e0e7dc')
  ctx.fillStyle=wash;ctx.fillRect(0,0,4,256)
  scene.background=new T.CanvasTexture(sky);scene.background.colorSpace=T.SRGBColorSpace
  const map=grass.clone();map.repeat.set(120,120);map.needsUpdate=true
  const base=mesh(new T.PlaneGeometry(2400,2400,240,240),{map,color:0xe0e1c4})
  base.rotation.x=-Math.PI/2
  const signs=new T.Group()
  scene.add(signs)
  let active=null
  return p=>{
   const ix=Math.floor(p.x/500),iz=Math.floor(p.z/500),key=ix+','+iz
   if(net.cell===key)return
   for(const o of [...signs.children]){
    o.geometry.dispose();o.material.map?.dispose();o.material.dispose();signs.remove(o)
   }
   const roads=net.view(p.x,p.z)
   const positions=[],colors=[]
   function tri(a,b,c,col){
    positions.push(...a,...b,...c)
    for(let j=0;j<3;j++)colors.push(col.r,col.g,col.b)
   }
   function quad(a,b,c,d,col){tri(a,b,c,col);tri(c,b,d,col)}
   const tint=n=>new T.Color(n)
   const surface=tint(0x424951),paint=tint(0xfffef3),steel=tint(0xadbac3),dark=tint(0x49525c),
    shoulder=tint(0x363a40),earth=tint(0x809a52),verge=tint(0x939181),red=tint(0xf23b21)
   const floor=net.floor
   for(const e of roads){
    const wide=fast(e),ramp=link(e),high=wide||ramp
    if(e.board)sign(e,signs)
    const left=wide&&e.lanes>1?-4.6:-3.4
    const steps=high?Math.ceil(e.len/5):1
    for(let j=0;j<steps;j++){
     const t=j/steps,u=(j+1)/steps,a=frameAt(e,t),b=frameAt(e,u)
     const ra=right(e,t),rb=right(e,u)
     const x=e.len*t,y=e.len*u
     function band(l,r,h,col,l2=l,r2=r,h2=h){
      quad(pointAt(a,l,h),pointAt(b,l2,h),pointAt(a,r,h2),pointAt(b,r2,h2),col)
     }
     band(left,ra,0,surface,left,rb)
     if(e.w.tunnel)band(left,ra,5.3,dark,left,rb)
     for(const side of [-1,1]){
      const l=side<0?left:ra,r=side<0?left:rb
      const gap=Math.min((e.splayIn??Infinity)+x,(e.splayOut??Infinity)+e.len-y)
      const opening=high&&(ramp?gap<45:side>0&&(e.openSide||e.openStart&&x<45||e.openEnd&&e.len-y<45))
      if(high){
       const paved=wide&&side===1?1.05:.42
       band(l,l+side*paved,-.01,shoulder,r,r+side*paved)
       if(!e.w.bridge&&!e.w.tunnel){
        band(l+side*paved,l+side*(paved+.5),-.025,verge,r+side*paved,r+side*(paved+.5))
        if(!opening&&Math.max(a.h,b.h)>.12){
         quad(pointAt(a,l+side*(paved+.5),-.04),pointAt(b,r+side*(paved+.5),-.04),
          pointAt(a,l+side*(paved+.5+a.h*1.4),floor-a.h-.2),pointAt(b,r+side*(paved+.5+b.h*1.4),floor-b.h-.2),earth)
        }
       }
       if(!opening&&(wide||e.w.bridge||e.w.tunnel||ramp&&e.prev&&e.after)){
        const q=l+side*paved,z=r+side*paved
        band(q,q,.84,steel,z,z,.55)
        band(q,q+side*.12,.85,paint,z,z+side*.12)
        band(q,q,.55,dark,z,z,.49)
        band(q,q+.12*side,.62,dark,z,z+.12*side)
        const post=pointAt(a,q,0),top=pointAt(a,q,.79)
        const dx=.13*Math.cos(a.angle),dz=.13*Math.sin(a.angle)
        quad(post,[post[0]+dx,post[1],post[2]+dz],top,[top[0]+dx,top[1],top[2]+dz],dark)
        if(j%4===0){
         const tag=side===1?red:paint
         quad(pointAt(a,q,.91),pointAt(a,q-side*.15,.91),pointAt(a,q,.72),pointAt(a,q-side*.15,.72),tag)
        }
       }
      }
      if(e.w.bridge)band(l,l,0,dark,r,r,-.74)
      if(e.w.tunnel)band(l,l,5.3,dark,r,r,0)
      if(!opening||ramp&&side>0&&gap>18||wide&&!e.openSide)band(l-side*.52,l-side*.34,.024,paint,r-side*.52,r-side*.34)
     }
     if(wide&&e.w['turn:lanes']&&e.lanes>=2&&x<e.len*.35&&y>=e.len*.35&&e.len>=32){
      const turns=e.w['turn:lanes'].split('|')
      if(turns.length===e.lanes)turns.forEach((turn,k)=>{
       if(!['slight_right','slight_left','merge_to_left','merge_to_right','through'].includes(turn))return
       const side=turn.endsWith('right')?1:turn.endsWith('left')?-1:0
       const center=-1.725+3.45*k
       if(center+1>ra)return
       const xy=(d,l)=>pointAt(frameAt(e,.35+d/e.len),center+l,.045)
       quad(xy(-5,-.14),xy(-5,.14),xy(-.1,-.14),xy(-.1,.14),paint)
       quad(xy(-.2,-.14),xy(-.2,.14),xy(1.4,side*.65-.14),xy(1.4,side*.65+.14),paint)
       tri(xy(1.45,side*.65-.55),xy(1.45,side*.65+.55),xy(3.8,side*1.2),paint)
      })
     }
     const count=high?e.lanes:e.w.d?1:2
     for(let k=1;k<count;k++){
      const center=wide?(k-1)*3.45:0
      if(center>Math.min(ra,rb)-1)continue
      const period=k>1?6:12,phase=e.station||0
      for(let h=Math.floor((x+phase)/period)*period-phase;h<y;h+=period){
       const from=Math.max(x,h),to=Math.min(y,h+period*.4)
       if(to<=from)continue
       const f=frameAt(e,from/e.len),g=frameAt(e,to/e.len),w=k>1?.145:.09
       quad(pointAt(f,center-w,.03),pointAt(g,center-w,.03),pointAt(f,center+w,.03),pointAt(g,center+w,.03),paint)
      }
     }
    }
   }
   // Stylised tree silhouettes on mapped woodland edges only.
   const foliage=[0x355938,0x3c6841,0x456f3c,0x587948].map(tint)
   for(const row of net.woods)for(let i=2;i<row.length;i+=2){
    const x=row[i-2],z=row[i-1],dx=row[i]-x,dz=row[i+1]-z,len=Math.hypot(dx,dz)
    if(Math.abs(x-p.x)>1100||Math.abs(z-p.z)>1100||len>160)continue
    for(let k=0;k<len;k+=7){
     const X=x+dx*k/len,Z=z+dz*k/len
     if(Math.abs(X-p.x)>850||Math.abs(Z-p.z)>850)continue
     const seed=Math.abs(Math.floor(X*17+Z*31)),h=7+seed%8,r=3+seed%3
     const top=[X,h,Z],bottom=[X,0,Z]
     const ring=(j,f,y)=>[X+f*r*Math.cos(j*Math.PI/3),y,Z+f*r*Math.sin(j*Math.PI/3)]
     for(let j=0;j<6;j++){
      const a=ring(j,1,h*.45),b=ring(j+1,1,h*.45),c=ring(j,.7,h*.82),d=ring(j+1,.7,h*.82)
      tri(a,b,bottom,foliage[0]);quad(a,c,b,d,foliage[seed%3])
      tri(c,d,top,foliage[1+seed%3])
     }
    }
   }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
   geo.computeVertexNormals()
   if(active){active.geometry.dispose();active.geometry=geo}
   else active=mesh(geo,{vertexColors:true,side:T.DoubleSide})
   // Cut a shallow trough around negative levels. Keep the grid aligned
   // with world coordinates so its texture and heights survive window swaps.
   const grid=base.geometry.attributes.position
   for(let i=0;i<grid.count;i++)grid.setZ(i,0)
   for(const e of roads)if(Math.min(e.uNode.y,e.vNode.y)<0){
    for(let m=0;m<e.len+5;m+=5){
     const t=Math.min(1,m/e.len),f=frameAt(e,t)
     const i=Math.round((f.x-ix*500)/10)+120,j=Math.round((f.z-iz*500)/10)+120
     for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++){
      const k=(j+dz)*241+i+dx
      if(k>=0&&k<grid.count)grid.setZ(k,Math.min(grid.getZ(k),f.h-.2))
     }
    }
   }
   grid.needsUpdate=true
   base.position.set(ix*500,floor-.15,iz*500)
   net.cell=key;net.windows++;net.vertices=positions.length/3
   net.roads=roads.map(e=>({u:e.uNode,v:e.vNode}))
   $('#mini-track').setAttribute('d',net.roads.map(({u,v})=>'M'+u.x*mapScale+' '+u.z*mapScale+'L'+v.x*mapScale+' '+v.z*mapScale).join(''))
  }
 }
 function position(p){
  const c=p.cursor,e=p.edge=c.edge,t=c.offset/e.len
  p.x=e.x+(e.u-e.x)*t-Math.sin(p.normal)*p.lateral
  p.z=e.y+(e.v-e.y)*t+Math.cos(p.normal)*p.lateral
  grade(p,e,t)
  p.yaw=p.bearing=Math.atan2(e.x-e.u,e.y-e.v)
 }
 // Manual world-space steering. Only cross the end plane into an allowed
 // successor. A projected road crossing or a parallel lane cannot be selected.
 function manual(p,dt){
  const c=p.cursor
  let e=c.edge
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
  const axis=e=>-Math.PI/2-e.angle
  const half=e=>['motorway','trunk'].includes(e.w.kind)?3.75:2.35
  p.speed=Math.max(0,p.speed)
  const rate=Math.min(p.speed*.21,1.5,18/Math.max(1,p.speed))
  p.yaw-=steer*rate*dt
  const yaw=wrap(p.yaw-axis(e))
  // The road boundary rejects backwards motion and absorbs outward velocity.
  if(Math.abs(yaw)>1.48)p.yaw=axis(e)+Math.sign(yaw)*1.48
  p.bearing=p.yaw
  const x=p.x,z=p.z
  let px=x-Math.sin(p.yaw)*p.speed*dt,pz=z-Math.cos(p.yaw)*p.speed*dt
  const along=r=>(px-r.x)*Math.cos(r.angle)+(pz-r.y)*Math.sin(r.angle)
  const across=r=>-(px-r.x)*Math.sin(r.angle)+(pz-r.y)*Math.cos(r.angle)
  p.blocked=false
  if(along(e)>=e.len){
   const options=p.network.next(e)
   // Prefer the direction actually aimed at, with a small allowance for
   // already occupying the exit side of a split.
   const score=r=>Math.abs(wrap(p.yaw-axis(r)))+.018*Math.abs(across(r))
   const target=options.sort((a,b)=>score(a)-score(b))[0]
   if(!target||score(target)>1.62){
    p.speed=v=0;p.blocked=true;p.end=c.end=!target;return
   }
   e=c.edge=p.edge=target
  }
  const d=across(e),limit=half(e),side=T.MathUtils.clamp(d,e.w.d?-limit:0,right(e,c.offset/e.len)-.9)
  if(side!==d){
   p.blocked=true
   const correction=Math.min(Math.abs(d-side),p.speed*dt)
   px+=Math.sin(e.angle)*Math.sign(d-side)*correction
   pz-=Math.cos(e.angle)*Math.sign(d-side)*correction
   p.speed*=Math.exp(-dt*3)
  }
  c.offset=T.MathUtils.clamp(along(e),0,e.len)
  p.x=px;p.z=pz;p.lateral=across(e)
  grade(p,e,c.offset/e.len)
  const travelled=Math.hypot(px-x,pz-z)
  s+=travelled;c.metres+=travelled;v=p.speed
  p.view+=wrap(p.yaw-p.view)*(1-Math.exp(-7*dt))
 }
 function stabilize(p,dt){
  p.cameraPitch+=(p.pitch-p.cameraPitch)*(1-Math.exp(-5*dt))
  p.bodyYaw+=delta(p.yaw-p.bodyYaw)*(1-Math.exp(-16*dt))
 }
 function move(p,dt){
  if(!p.network.guidance){manual(p,dt);stabilize(p,dt);return}
  const c=p.cursor
  p.speed=Math.max(0,p.speed)
  const before=c.metres
  c.move(p.speed*dt)
  if(c.end)p.speed=0
  p.end=p.blocked=c.end
  const bound=['motorway','trunk'].includes(c.edge.w.kind)?3.2:2
  p.lateral=T.MathUtils.clamp(p.lateral+steer*Math.min(5,p.speed*.32)*dt,c.edge.w.d?-bound:0,bound)
  const delta=c.edge.angle-p.normal
  p.normal+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-10*dt))
  position(p)
  stabilize(p,dt)
  s+=c.metres-before;v=p.speed
  p.view+=Math.atan2(Math.sin(p.yaw-p.view),Math.cos(p.yaw-p.view))*(1-Math.exp(-7*dt))
 }
 function hud(p){
  const c=p.cursor,f=c.fork(),o=f?.options[c.choice],w=c.edge.w
  const label=o?(o.w.kind.endsWith('_link')?'Zjazd ':'')+(o.w.ref||o.w.kind)+' '+(c.choice+1)+'/'+f.options.length:'Koniec sieci'
  const destination=f?.options.find(a=>link(a)&&a.w.destination)?.w.destination
  const text=(w.ref||(w.kind.endsWith('_link')?'Łącznica':'Droga'))+(w.bridge?' · most / wiadukt':w.tunnel?' · tunel':'')+
   (c.end?' · Koniec danych':f?' · '+Math.ceil(f.m)+' m '+(p.network.guidance?'→ '+label:o?'· '+(destination?.split(';')[0]||'rozwidlenie'):'· koniec danych'):'')+(p.blocked&&!c.end?' · krawędź':'')+' · profil przybl.'
  if($('#free-street').textContent!==text)$('#free-street').textContent=text
  $('#free-turn').disabled=!o
 }
 return {prepare,mount,position,move,hud,profile}
})()
