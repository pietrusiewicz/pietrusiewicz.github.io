/* Original, separate on-foot prototype. No car, motor, timed route or XP. */
(function(){
  const net=freeNetwork(freeGraph)
  net.catLots=[]
  const cull=buildFreeCity(net),roads=[...net.roads]
  const clamp=T.MathUtils.clamp
  const root=new T.Group(),body=new T.Group()
  scene.add(root);root.add(body)
  // Original short tabby hair painted into a compact repeating coat texture.
  // No individual strands or external assets.
  const coat=document.createElement('canvas');coat.width=coat.height=256
  const cg=coat.getContext('2d');cg.fillStyle='#ca874e';cg.fillRect(0,0,256,256)
  let furSeed=711
  const furRand=()=>((furSeed=Math.imul(furSeed,1664525)+1013904223>>>0)/4294967296)
  for(let i=0;i<7500;i++){
    const x=furRand()*256,y=furRand()*256
    cg.strokeStyle=['#a36537','#e8b17a','#b37748','#d7985d'][Math.floor(furRand()*4)]
    cg.globalAlpha=.43;cg.lineWidth=.6+furRand()*.8;cg.beginPath()
    cg.moveTo(x,y);cg.lineTo(x+2+furRand()*3,y+1+furRand()*2);cg.stroke()
  }
  cg.globalAlpha=.38;cg.fillStyle='#6c4226'
  for(let y=21;y<256;y+=56){
    cg.beginPath();cg.moveTo(0,y);cg.bezierCurveTo(64,y-9,192,y+9,256,y);cg.lineTo(256,y+10);cg.bezierCurveTo(192,y+19,64,y+1,0,y+10);cg.fill()
  }
  const coatMap=new T.CanvasTexture(coat);coatMap.colorSpace=T.SRGBColorSpace;coatMap.anisotropy=4
  const fur=new T.MeshLambertMaterial({map:coatMap,flatShading:true})
  const stripe=new T.MeshLambertMaterial({color:0x825032,flatShading:true})
  const cream=new T.MeshLambertMaterial({color:0xffe6c6,flatShading:true})
  const nose=new T.MeshLambertMaterial({color:0x57372c})
  const iris=new T.MeshLambertMaterial({color:0x9ca94b})
  const pink=new T.MeshLambertMaterial({color:0xc59088})
  const pupil=new T.MeshLambertMaterial({color:0x1e2623})
  const ball=new T.SphereGeometry(1,10,7),earShape=new T.ConeGeometry(1,1,4)
  function shape(parent,mat,x,y,z,sx,sy,sz,geo=ball){
    const m=new T.Mesh(geo,mat)
    m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m
  }
  shape(body,fur,0,.37,.025,.16,.18,.31)
  shape(body,cream,0,.29,-.13,.14,.12,.17)
  shape(body,fur,0,.42,-.22,.13,.16,.15)
  const head=new T.Group();head.position.set(0,.52,-.30);body.add(head)
  shape(head,fur,0,0,0,.157,.14,.145)
  for(const side of [-1,1]){
    const ear=shape(head,fur,side*.098,.145,.015,.066,.15,.058,earShape)
    ear.rotation.z=-side*.22;ear.rotation.y=Math.PI/4
    shape(head,pink,side*.098,.146,-.029,.035,.086,.016,earShape).rotation.z=-side*.22
    shape(head,cream,side*.05,-.055,-.119,.068,.052,.044)
    shape(head,iris,side*.075,.02,-.113,.036,.045,.02)
    shape(head,pupil,side*.075,.022,-.131,.009,.031,.009)
    for(let i=0;i<2;i++){
      const tuft=shape(head,fur,side*(.139+i*.004),-.047+i*.034,.017,.043,.038,.068,earShape)
      tuft.rotation.z=-side*Math.PI*.42
    }
    const whisker=[]
    for(let i=0;i<3;i++)whisker.push(side*.096,-.051+i*.012,-.145,side*(.23+i*.012),-.076+i*.043,-.156)
    const whiskers=new T.BufferGeometry();whiskers.setAttribute('position',new T.Float32BufferAttribute(whisker,3))
    head.add(new T.LineSegments(whiskers,new T.LineBasicMaterial({color:0xeee0bf,transparent:true,opacity:.8})))
  }
  shape(head,nose,0,-.041,-.16,.031,.019,.015)

  const legs=[]
  for(const z of [-.18,.21])for(const side of [-1,1]){
    const leg=new T.Group();leg.position.set(side*.107,.29,z);body.add(leg)
    shape(leg,fur,0,-.085,0,.055,.12,.071)
    const lower=new T.Group();lower.position.y=-.16;leg.add(lower)
    shape(lower,cream,0,-.075,-.018,.04,.088,.05)
    shape(lower,cream,0,-.12,-.036,.058,.035,.08)
    legs.push({leg,lower,phase:(z>0?Math.PI:0)+(side>0?Math.PI:0)})
  }
  const tail=new T.Group();tail.position.set(0,.38,.28);body.add(tail)
  let joint=tail
  for(let i=0;i<5;i++){
    shape(joint,i%2?stripe:fur,0,.055,.026,.043-i*.004,.077,.046-i*.004)
    const next=new T.Group();next.position.set(0,.10,.045);next.rotation.x=.22-i*.055;joint.add(next);joint=next
  }
  const shadow=shape(root,new T.MeshBasicMaterial({color:0x272d20,transparent:true,opacity:.2,depthWrite:false}),0,.01,0,.225,.013,.43)
  const pose={x:net.start.x,z:net.start.z,yaw:net.heading,speed:0,total:0,gait:0,turn:0,blocked:false}
  const keys=new Set()
  let touchRun=false
  const edgeDistance=(x,z,e)=>{
    const t=clamp((x-e.u.x)*e.dx+(z-e.u.z)*e.dz,0,e.len)
    return Math.hypot(x-e.u.x-e.dx*t,z-e.u.z-e.dz*t)
  }
  function nearest(x,z){
    let gap=Infinity,edge=null
    for(const e of roads){const d=edgeDistance(x,z,e);if(d<gap){gap=d;edge=e}}
    return {gap,edge}
  }
  function solid(x,z,r=.16){
    for(const {ring,b} of net.catLots){
      if(x<b.min.x-r||x>b.max.x+r||z<b.min.y-r||z>b.max.y+r)continue
      let inside=false
      for(let i=0,j=ring.length-1;i<ring.length;j=i++){
        const a=ring[i],q=ring[j],dx=q.x-a.x,dz=q.y-a.y
        if((a.y>z)!==(q.y>z)&&x<(q.x-a.x)*(z-a.y)/(q.y-a.y)+a.x)inside=!inside
        const t=clamp(((x-a.x)*dx+(z-a.y)*dz)/Math.max(1e-8,dx*dx+dz*dz),0,1)
        if((x-a.x-dx*t)**2+(z-a.y-dz*t)**2<r*r)return true
      }
      if(inside)return true
    }
    return false
  }
  // Existing mapped road and sidewalks, narrow verge. Do not trespass beyond
  // the available extract or promise a surveyed pedestrian navigation graph.
  let estate=null
  const insideEstate=(x,z)=>!estate||(x>=estate.minX&&x<=estate.maxX&&z>=estate.minZ&&z<=estate.maxZ)
  const allowed=(x,z)=>insideEstate(x,z)&&nearest(x,z).gap<=7.25&&!solid(x,z)
  const e=net.spawn,a=net.start,b=net.towards
  const t=Math.max(0,e.len-20)/e.len
  pose.x=a.x+(b.x-a.x)*t;pose.z=a.z+(b.z-a.z)*t
  for(const side of [1,-1]){
    const x=pose.x+Math.cos(pose.yaw)*5.7*side,z=pose.z-Math.sin(pose.yaw)*5.7*side
    if(allowed(x,z)){pose.x=x;pose.z=z;break}
  }
  // A deliberately closed 190 x 190 m playable residential fragment.
  // The enclosing rectangle is a game boundary, not a mapped estate border.
  estate={minX:pose.x-95,maxX:pose.x+95,minZ:pose.z-95,maxZ:pose.z+95}
  const detailRoot=new T.Group();scene.add(detailRoot)
  const detailMesh=new T.Mesh(new T.BufferGeometry(),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}))
  detailMesh.frustumCulled=false;detailRoot.add(detailMesh)
  let detailTriangles=0,detailX=Infinity,detailZ=Infinity
  function buildDetails(){
    if(Math.hypot(pose.x-detailX,pose.z-detailZ)<11)return
    detailX=pose.x;detailZ=pose.z
    const nearby=roads.filter(e=>edgeDistance(pose.x,pose.z,e)<42)
    const localGap=(x,z)=>{let gap=Infinity;for(const e of nearby)gap=Math.min(gap,edgeDistance(x,z,e));return gap}
    const verts=[],colors=[],col=new T.Color(),tri=(a,b,c,color)=>{
      verts.push(...a,...b,...c);col.setHex(color)
      for(let j=0;j<3;j++)colors.push(col.r,col.g,col.b)
    }
    const quad=(a,b,c,d,color)=>{tri(a,b,c,color);tri(c,d,a,color)}
    const hash=(x,z)=>((Math.imul(x,73856093)^Math.imul(z,19349663))>>>0)/4294967296
    // Tiny scattered meadow grass on real rendered verges, never the walkway,
    // with an inexpensive mesh rebuilt only after moving to another cell.
    const candidates=[]
    for(const e of nearby){
      const along=clamp((pose.x-e.u.x)*e.dx+(pose.z-e.u.z)*e.dz,0,e.len)
      for(let d=Math.max(1,Math.ceil((along-27)*2)/2);d<Math.min(e.len-1,along+27);d+=.5){
        for(const side of [-1,1]){
          const r=hash(Math.round(e.u.x+d*2),Math.round(e.u.z+side*7))
          if(r<.17)continue
          const offset=6.78+r*1.22
          const x=e.u.x+e.dx*d-e.dz*offset*side,z=e.u.z+e.dz*d+e.dx*offset*side
          if(!insideEstate(x,z)||Math.hypot(x-pose.x,z-pose.z)>27)continue
          const gap=localGap(x,z)
          if(gap<6.68||gap>8.15||solid(x,z,.13))continue
          candidates.push({x,z,r,dist2:(x-pose.x)**2+(z-pose.z)**2})
        }
      }
    }
    candidates.sort((a,b)=>a.dist2-b.dist2)
    for(const {x,z,r} of candidates.slice(0,320)){
      const h=.14+r*.16,y=-.06
      for(let k=0;k<4;k++){
        const a=r*6.28+k*1.57,dx=Math.cos(a),dz=Math.sin(a),w=.038+r*.018
        tri([x-dz*w,y,z+dx*w],[x+dz*w,y,z-dx*w],[x+dx*h*.55,y+h,z+dz*h*.55],k%2?0x8eaa4c:0x416e31)
      }
      if(r>.84){
        const y2=y+h*.76
        tri([x-.05,y2,z],[x+.05,y2,z],[x,y2+.04,z+.05],0xffe6a3)
        tri([x-.05,y2,z],[x+.05,y2,z],[x,y2+.04,z-.05],0xffd966)
      }
    }
    // Curb stone joints and narrow dark drainage seam on free-city's
    // existing stylized curb strip. Skip junctions where road strips overlap.
    let seams=0
    for(const e of nearby){
      const along=clamp((pose.x-e.u.x)*e.dx+(pose.z-e.u.z)*e.dz,0,e.len)
      if(edgeDistance(pose.x,pose.z,e)>32)continue
      for(let d=Math.max(2,Math.ceil(along-29));d<Math.min(e.len-2,along+29);d+=1){
        for(const side of [-1,1]){
          const x=e.u.x+e.dx*d-e.dz*4.77*side,z=e.u.z+e.dz*d+e.dx*4.77*side
          if(!insideEstate(x,z)||Math.hypot(x-pose.x,z-pose.z)>31||seams>=250||Math.abs(localGap(x,z)-4.77)>.04)continue
          seams++
          const at=(a,b)=>[x+e.dx*a-e.dz*b*side,-.014,z+e.dz*a+e.dx*b*side]
          quad(at(-.012,-.105),at(.012,-.105),at(.012,.105),at(-.012,.105),0x6d7069)
          if(d%4===0)quad(at(-.09,.075),at(.09,.075),at(.09,.112),at(-.09,.112),0x626963)
        }
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals()
    const old=detailMesh.geometry;detailMesh.geometry=g;old.dispose()
    detailTriangles=verts.length/9
  }
  // Boundary cues at actual mapped road crossing points. These are stylized
  // wooden game gates, not mapped fences or regulatory traffic signs.
  const gates=[]
  for(const e of roads)for(const axis of ['x','z'])for(const boundary of [axis==='x'?estate.minX:estate.minZ,axis==='x'?estate.maxX:estate.maxZ]){
    const delta=e.v[axis]-e.u[axis]
    if(Math.abs(delta)<.01)continue
    const t=(boundary-e.u[axis])/delta
    if(t<0||t>1)continue
    const x=axis==='x'?boundary:e.u.x+(e.v.x-e.u.x)*t,z=axis==='z'?boundary:e.u.z+(e.v.z-e.u.z)*t
    if(!insideEstate(x,z)||gates.some(g=>Math.hypot(g.x-x,g.z-z)<9))continue
    gates.push({x,z,axis})
  }
  const gateGeo=new T.BoxGeometry(1,1,1),gateMat=new T.MeshLambertMaterial({color:0xab8357})
  const gateMesh=new T.InstancedMesh(gateGeo,gateMat,gates.length*7),mat=new T.Matrix4(),size=new V()
  let gateIndex=0
  for(const {x,z,axis} of gates){
    const place=(offset,y,w,h,d)=>{
      size.set(axis==='x'?d:w,h,axis==='x'?w:d)
      mat.makeScale(size.x,size.y,size.z);mat.setPosition(x+(axis==='z'?offset:0),y,z+(axis==='x'?offset:0));gateMesh.setMatrixAt(gateIndex++,mat)
    }
    for(const side of [-7,-3.5,0,3.5,7])place(side,.48,.12,1.05,.14)
    place(0,.35,14.2,.11,.11);place(0,.72,14.2,.11,.11)
  }
  scene.add(gateMesh)
  function advance(dt){
    const move=Number(keys.has('KeyW'))-Number(keys.has('KeyS'))
    const turn=Number(keys.has('KeyA'))-Number(keys.has('KeyD'))
    const run=touchRun||keys.has('ShiftLeft')||keys.has('ShiftRight')
    pose.yaw+=turn*2.35*dt
    const target=move*(run&&move>0?3.7:move<0?.85:1.55)
    pose.speed+=(target-pose.speed)*(1-Math.exp(-11*dt))
    if(Math.abs(pose.speed)<.025)pose.speed=0
    const dx=-Math.sin(pose.yaw)*pose.speed*dt,dz=-Math.cos(pose.yaw)*pose.speed*dt
    pose.blocked=false
    const x0=pose.x,z0=pose.z

    if(allowed(pose.x+dx,pose.z+dz)){pose.x+=dx;pose.z+=dz}
    else if(allowed(pose.x+dx,pose.z)&&Math.abs(dx)>.001){pose.x+=dx}
    else if(allowed(pose.x,pose.z+dz)&&Math.abs(dz)>.001){pose.z+=dz}
    else if(dx||dz){pose.speed=0;pose.blocked=true}
    const d=Math.hypot(pose.x-x0,pose.z-z0)
    pose.total+=d;pose.gait+=d*13.5;pose.turn=turn
    const moving=Math.min(1,Math.abs(pose.speed)/1.1)
    const stride=(run?.53:.36)*moving
    for(const {leg,lower,phase} of legs){
      const swing=Math.sin(pose.gait+phase),lift=Math.max(0,Math.cos(pose.gait+phase))
      leg.rotation.x=swing*stride
      lower.rotation.x=lift*stride*.9
    }
    body.position.y=Math.abs(Math.sin(pose.gait))*moving*.022
    head.rotation.y=-turn*.12
    tail.rotation.z=Math.sin(performance.now()*.003)*(.16+.22*moving)
  }
  const $=s=>document.querySelector(s)
  $('aside').hidden=true;$('#arcade-header').hidden=true
  document.body.classList.add('cat-mode')
  const style=document.createElement('style');style.textContent=`
    .cat-bar{position:fixed;z-index:5;top:15px;left:15px;right:15px;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;pointer-events:none}
    .cat-bar>div{background:#243527ed;border:1px solid #76815f;color:#fff4d8;border-radius:12px;padding:12px 15px;box-shadow:0 3px 16px #13200c66}
    .cat-bar strong{display:block;color:#ffca78;font-size:20px}.cat-bar span{display:block;font:600 12px system-ui;margin-top:3px}
    .cat-bar a{pointer-events:auto;background:#243527ed;border-radius:9px;border:1px solid #76815f;padding:12px 15px;text-decoration:none}
    .cat-controls{display:none;position:fixed;z-index:5;bottom:40px;left:12px;right:12px;justify-content:space-between;pointer-events:none}
    .cat-controls div{display:flex;gap:6px;align-items:flex-end}.cat-controls button{pointer-events:auto;touch-action:none;padding:17px 19px;font-size:18px;background:#233526dc;border:1px solid #83916f;border-radius:12px}
    .cat-controls button:active,.cat-controls button[aria-pressed=true]{background:#976c3b}
    .cat-mode #minimap{bottom:42px}
    @media(pointer:coarse),(max-width:760px){.cat-controls{display:flex}.cat-key-help{display:none!important}.cat-mode #minimap{bottom:126px}.cat-bar>div{padding:9px}.cat-bar strong{font-size:17px}.cat-bar a{font-size:12px;padding:10px}}
    @media(max-width:390px){.cat-controls button{padding:16px 13px}.cat-controls{gap:4px;left:8px;right:8px}}
  `
  document.head.append(style)
  const hud=document.createElement('header');hud.className='cat-bar'
  hud.innerHTML='<div><strong>🐈 Koci Free Drive</strong><span>Węgorzewo • zamknięte osiedle 190 × 190 m</span><span id="cat-street"></span><span id="cat-motion">Spokojny kot</span><span class="cat-key-help">W/S ruch · A/D obrót · Shift bieg</span></div><a id="cat-return" href="./">Wróć do garażu</a>'
  document.body.append(hud)
  $('#cat-return').href=location.pathname
  const controls=document.createElement('nav');controls.className='cat-controls';controls.setAttribute('aria-label','Sterowanie kotem')
  controls.innerHTML='<div><button data-cat-key="KeyA" aria-label="Obrót w lewo">←</button><button data-cat-key="KeyD" aria-label="Obrót w prawo">→</button></div><div><button data-cat-run aria-label="Przełącz bieg" aria-pressed="false">Bieg</button><button data-cat-key="KeyS" aria-label="Cofnij">↓</button><button data-cat-key="KeyW" aria-label="Idź">↑</button></div>'
  document.body.append(controls)
  const aliases={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'}
  const accepted=new Set(['KeyW','KeyS','KeyA','KeyD','ShiftLeft','ShiftRight'])
  addEventListener('keydown',e=>{
    if(e.code==='Escape'){location.assign(location.pathname);return}
    const key=aliases[e.code]||e.code;if(accepted.has(key)){e.preventDefault();keys.add(key)}
  })
  addEventListener('keyup',e=>keys.delete(aliases[e.code]||e.code))
  addEventListener('blur',()=>keys.clear())
  document.addEventListener('visibilitychange',()=>{if(document.hidden)keys.clear()})
  controls.querySelector('[data-cat-run]').onclick=e=>{touchRun=!touchRun;e.target.setAttribute('aria-pressed',String(touchRun))}
  for(const el of controls.querySelectorAll('[data-cat-key]')){
    el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keys.add(el.dataset.catKey)}
    el.onpointerup=el.onlostpointercapture=el.onpointercancel=()=>keys.delete(el.dataset.catKey)
  }
  $('footer span').textContent='BEGINNER3D / Koci spacer • granica gry, otoczenie stylizowane'
  $('#minimap').hidden=false
  $('#mini-title').textContent='Koci spacer • granica osiedla gry'
  const scale=.62
  const localLots=net.catLots.filter(({b})=>b.min.x<=estate.maxX&&b.max.x>=estate.minX&&b.min.y<=estate.maxZ&&b.max.y>=estate.minZ)
  $('#mini-blocks').setAttribute('d',localLots.map(({ring})=>ring.map((p,i)=>(i?'L':'M')+p.x*scale+' '+p.y*scale).join('')+'Z').join(''))
  $('#mini-blocks').setAttribute('fill','#b4c39f')
  $('#mini-track').setAttribute('d',roads.map(({u,v})=>'M'+u.x*scale+' '+u.z*scale+'L'+v.x*scale+' '+v.z*scale).join(''))
  for(const id of ['#mini-start','#mini-finish','#mini-north'])$(id).style.display='none'
  $('#mini-player').setAttribute('transform','translate(72 72)')
  const boundary=document.createElementNS('http://www.w3.org/2000/svg','rect')
  boundary.setAttribute('x',estate.minX*scale);boundary.setAttribute('y',estate.minZ*scale)
  boundary.setAttribute('width',(estate.maxX-estate.minX)*scale);boundary.setAttribute('height',(estate.maxZ-estate.minZ)*scale)
  boundary.setAttribute('fill','none');boundary.setAttribute('stroke','#efb578');boundary.setAttribute('stroke-width','2.3');boundary.setAttribute('stroke-dasharray','4 3')
  $('#mini-world').append(boundary)
  const forward=new V(),camTarget=new V(),aim=new V()
  let previous=performance.now(),initialized=false,lastText='',lastStreet=''
  let frames=0
  function loop(now){
    const dt=Math.min(.06,(now-previous)/1000);previous=now
    if(!document.hidden){
      advance(dt)
      const location=nearest(pose.x,pose.z)
      root.position.set(pose.x,location.gap<4.88?0:location.gap<6.55?-.045:-.065,pose.z)
      root.rotation.y=pose.yaw
      cull(root.position);buildDetails()
      forward.set(-Math.sin(pose.yaw),0,-Math.cos(pose.yaw))
      let back=2.15
      while(back>.7&&solid(pose.x-forward.x*back,pose.z-forward.z*back,.24))back-=.25
      camTarget.copy(root.position).addScaledVector(forward,-back);camTarget.y+=1.02
      const side=.78
      const cx=camTarget.x+Math.cos(pose.yaw)*side,cz=camTarget.z-Math.sin(pose.yaw)*side
      if(!solid(cx,cz,.24)){camTarget.x=cx;camTarget.z=cz}
      if(!initialized){camera.position.copy(camTarget);initialized=true}
      else camera.position.lerp(camTarget,1-Math.exp(-12*dt))
      aim.copy(root.position).addScaledVector(forward,.70);aim.y+=.57
      camera.lookAt(aim)
      $('#mini-world').setAttribute('transform','translate(72 72) rotate('+pose.yaw*180/Math.PI+') translate('+(-pose.x*scale)+' '+(-pose.z*scale)+')')
      const street=location.edge?.name||'Osiedle'
      if(street!==lastStreet){$('#cat-street').textContent=street;lastStreet=street}
      const edge=Math.min(pose.x-estate.minX,estate.maxX-pose.x,pose.z-estate.minZ,estate.maxZ-pose.z)
      const text=pose.blocked?'Granica spaceru · zawróć':edge<12?'Koniec osiedla · '+Math.ceil(edge)+' m':Math.abs(pose.speed)>2.1?'Bieg':Math.abs(pose.speed)>.08?'Spacer':'Spokojny kot'
      if(text!==lastText){$('#cat-motion').textContent=text;lastText=text}
      renderer.render(scene,camera);frames++
    }
    requestAnimationFrame(loop)
  }
  window.CatDrive={canWalk:allowed,snapshot:()=>({...pose,frames,legAngles:legs.map(({leg})=>leg.rotation.x),tailAngle:tail.rotation.z,cat:root.position.toArray(),camera:camera.position.toArray(),triangles:renderer.info.render.triangles,calls:renderer.info.render.calls,lots:net.catLots.length,estate:{...estate},gates:gates.length,detailTriangles,miniLots:localLots.length,fur:coatMap.image.width})}
  requestAnimationFrame(loop)
})();
