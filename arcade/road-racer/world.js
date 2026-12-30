const T=THREE, V=T.Vector3, scene=new T.Scene(), camera=new T.PerspectiveCamera(61,1,.1,540)
const renderer=new T.WebGLRenderer({antialias:true})
document.body.append(renderer.domElement)
function resize(){
  camera.aspect=innerWidth/innerHeight
  camera.fov=camera.aspect<1?75:61
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  renderer.setSize(innerWidth,innerHeight,false)
}
resize()
addEventListener('resize',resize)
scene.background=new T.Color(0x98c8e3)
scene.fog=new T.FogExp2(0xe0e7dc,.0056)
scene.add(new T.HemisphereLight(0xfffaff,0xb7c5df,1.74))
const sun=new T.DirectionalLight(0xffebbc,2.1)
sun.position.set(-5,9,3)
scene.add(sun)

// Local tangent plane, north along -Z. Extend the road beyond both gates.
const [,,lon,lat]=route.points[0]
const points=route.points.map(([,,x,y])=>new V((x-lon)*111195*Math.cos(lat*Math.PI/180),0,(lat-y)*111195))
const curve=new T.CatmullRomCurve3(points)
const crossCountry=route===northRoute
const inland=route.custom||crossCountry
curve.arcLengthDivisions=crossCountry?60000:4000
const lengthM=curve.getLength()
function frame(s){
  const u=T.MathUtils.clamp(s/lengthM,0,1), f=curve.getTangentAt(u)
  const p=curve.getPointAt(u).addScaledVector(f,s-u*lengthM)
  const r=new V(-f.z,0,f.x)
  return {p,f,r,yaw:Math.atan2(-f.x,-f.z),at:(x,y=0)=>p.clone().addScaledVector(r,x).setY(y)}
}
let seed=902
function random(){seed=seed*16807%2147483647;return seed/2147483647}
function texture(base,n,palette){
  const c=document.createElement('canvas')
  c.width=c.height=512
  const g=c.getContext('2d')
  g.fillStyle=base;g.fillRect(0,0,512,512)
  for(let i=0;i<n;i++){
    g.fillStyle=palette[i%palette.length]
    g.fillRect(random()*512,random()*512,1+random()*3,1+random()*4)
  }
  // Multi-scale painted patches break up the fine-grained aggregate.
  for(let i=0;i<420;i++){
    g.fillStyle=palette[i%palette.length]
    g.globalAlpha=.16
    g.fillRect(random()*512,random()*512,4+random()*25,10+random()*59)
  }
  g.globalAlpha=1
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
const asphalt=texture('#55585a',78000,['#19253535','#eeeeff20','#171d3022'])
const grass=texture('#82964e',38000,['#38762e45','#cde46566'])
const gravel=texture('#b99b71',41000,['#745b4244','#ffedb958'])
function mesh(geo,options,parent=scene){
  const m=new T.Mesh(geo,new T.MeshLambertMaterial(options))
  parent.add(m);return m
}
// Limit road index ranges to a corridor around the car. Distances are
// measured on the spline, so bends do not displace the active window.
const surfaces=[],clusters=[]
function updateScenery(distance){
  for(const {g,offsets} of surfaces){
    const first=offsets[Math.max(0,Math.floor(distance)-50)]
    const last=offsets[Math.min(offsets.length-1,Math.ceil(distance)+535)]
    g.setDrawRange(first,last-first)
  }
  for(const {batch,center,extent} of clusters){
    batch.visible=Math.abs(center-distance)<extent
  }
}
const samples=Array.from({length:Math.ceil(lengthM)+131},(_,i)=>frame(i-40))
function ribbon(a,b,y,color,map,period=8,dashed=false,top=y){
  const pos=[],uv=[],idx=[],offsets=[]
  samples.forEach(({p,r},i)=>{
    offsets.push(idx.length)
    pos.push(p.x+r.x*a,y,p.z+r.z*a,p.x+r.x*b,top,p.z+r.z*b)
    uv.push(0,i/period,(b-a)/period,i/period)
    const k=2*i
    if(i && (!dashed || i%10<4)) idx.push(k-2,k-1,k,k,k-1,k+1)
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  offsets.push(idx.length)
  surfaces.push({g,offsets})
  mesh(g,{color,map:map||null,side:T.DoubleSide})
}
const railLimit=4.32
const railX=railLimit+1.08
const soil=texture('#917853',27000,['#493f2a66','#cfad7340'])
ribbon(-6.1,6.1,-.03,0xffffff,soil,5)
ribbon(-5.4,5.4,-.014,0xffffff,gravel)
ribbon(-4.45,4.45,0,0xffffff,asphalt)
for(const side of [-1,1]){
  const edge=side*railX
  ribbon(edge,edge,.29,0x59666b,null,8,false,.55)
  ribbon(edge,edge+side*.16,.55,0xd3d5cb)
  ribbon(edge,edge-side*.025,.39,0xa9b3b0,null,8,false,.46)
  ribbon(side*4.29,side*4.45,.005,0xb7af9a,asphalt)
  ribbon(side*4.51,side*4.68,-.009,0xffe6c6,gravel,4)
  for(const lane of [1.25,3.05]){
    const x=side*lane
    ribbon(x-.18,x+.18,.003,0xe9e9ea,asphalt,8)
  }
}
for(const x of [-4.16,4.16])ribbon(x-.07,x+.07,.012,0xfff9df)
ribbon(-.08,.08,.013,0xfff9df,null,8,true)
// The road runs north to south. A wide normal-offset ribbon can fold when
// its width exceeds a bend radius. Keep the shoreline tied to the route,
// but extend terrain to a fixed world-X boundary instead of rotating its far edge.
function terrainStrip(farX,y,color,map){
  const pos=[],uv=[],idx=[]
  samples.forEach(({at},i)=>{
    const shore=at(15,y)
    pos.push(shore.x,y,shore.z,farX,y,shore.z)
    uv.push(shore.x/14,shore.z/14,farX/14,shore.z/14)
    const k=2*i
    if(i)idx.push(k-2,k-1,k,k,k-1,k+1)
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  mesh(g,{color,map:map||null,side:T.DoubleSide})
}
const worldWest=Math.min(...samples.map(v=>v.p.x))-180
const worldEast=Math.max(...samples.map(v=>v.p.x))+180
if(inland){
  // Arbitrary orientations use a single flat terrain plane, not the narrow
  // north-to-south lake strips designed only for the three preset scenes.
  const minZ=Math.min(...samples.map(v=>v.p.z))-180,maxZ=Math.max(...samples.map(v=>v.p.z))+180
  const width=worldEast-worldWest,depth=maxZ-minZ,tex=grass.clone()
  tex.repeat.set(width/14,depth/14);tex.needsUpdate=true
  const base=mesh(new T.PlaneGeometry(width,depth),{color:0xffffff,map:tex})
  base.rotation.x=-Math.PI/2;base.position.set((worldWest+worldEast)/2,-.06,(minZ+maxZ)/2)
}else{
  terrainStrip(worldEast,-.06,0xffffff,grass)
  terrainStrip(worldWest,-.12,0xffffff,texture('#318ba0',20000,['#9bdada44','#29697728']))
  ribbon(14.15,15.1,-.052,0xf5d694)
}

// Static scenery batched by shape.
const shapes={
  box:new T.BoxGeometry(),bale:new T.CylinderGeometry(1,1,1,14).rotateZ(Math.PI/2),pine:new T.ConeGeometry(1,1,7),
  ball:new T.DodecahedronGeometry(1,0),disk:new T.CylinderGeometry(1,1,.01,12)
}
// Separate 256 m batches; cull fine detail before trees and terrain.
let section=0
const batches=new Map()
function groupFor(type){
  const key=section+':'+type
  if(!batches.has(key))batches.set(key,{type,center:section*256+128,items:[]})
  return batches.get(key).items
}
function put(type,p,x,y,z,color,yaw=0){
  const m=new T.Matrix4().makeRotationY(yaw).scale(new V(x,y,z)).setPosition(p)
  groupFor(type).push([m,new T.Color(color)])
}
function tree(s,x,h){
  const {at}=frame(s)
  if(x>0&&x<17&&signs.some(a=>s>=a.distance-55&&s<=a.distance+8))return
  if(inland&&nearOtherRoad(at(x),s,7))return
  put('disk',at(x+1,-.044),h*.29,1,h*.22,0x558541)
  const birch=random()<.38
  put('box',at(x,h*.22),.29,h*.52,.29,birch?0xe2d6bb:0x614539)
  if(birch)for(let k=1;k<=3;k++)put('box',at(x,h*.09*k),.30,.09,.30,0x595745)
  if(!birch&&random()<.76){
    for(let i=0;i<3;i++)put('pine',at(x,h*(.42+.2*i)),h*(.25-i*.049),h*.49,h*(.25-i*.049),[0x15564a,0x21775a,0x379060][i])
  }else{
    for(let i=-1;i<=1;i++)put('ball',at(x+i*h*.13,h*(i?.56:.77)),h*.22,h*.29,h*.23,[0x579039,0x91b649,0x70aa38][i+1],random()*3)
  }
}
const cells=new Map()
for(let i=0;i<samples.length;i+=3){
  const p=samples[i].p,key=Math.floor(p.x/64)+':'+Math.floor(p.z/64)
  if(!cells.has(key))cells.set(key,[])
  cells.get(key).push(i)
}
function nearOtherRoad(p,s,radius){
  for(let x=Math.floor((p.x-radius)/64);x<=Math.floor((p.x+radius)/64);x++){
    for(let z=Math.floor((p.z-radius)/64);z<=Math.floor((p.z+radius)/64);z++){
      const list=cells.get(x+':'+z)
      if(list)for(const i of list)if(Math.abs(i-40-s)>24&&samples[i].p.distanceTo(p)<radius)return true
    }
  }
  return false
}
// Sampled land cover informs the palette on either side, not a cadastral map.
// Tileable brush strokes on the lake and grain. Keep texture noise independent
// of the seeded placement of roadside objects.
function surfacePaint(wet){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const ctx=canvas.getContext('2d')
  ctx.fillStyle=wet?'#458fa1':'#ede7ba'
  ctx.fillRect(0,0,256,256)
  let state=71
  for(let i=0;i<1300;i++){
    state=state*16807%2147483647
    const u=state%256,v=Math.floor(state/256)%256
    ctx.fillStyle=i%3?'#ffffff36':'#18343138'
    ctx.fillRect(u,v,wet?1.4:2,2+state%(wet?32:11))
  }
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(wet?8:10,1)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
const paints=crossCountry?{lake:surfacePaint(true),crop:surfacePaint(false)}:{}
shapes.lake=shapes.crop=new T.PlaneGeometry().rotateX(-Math.PI/2)
const zones=[[],[]]
for(const [side,a,b,kind] of sceneryOSM.land){
  for(let d=a;d<b;d+=20)zones[+(side>0)][d/20]=kind
}
function landscape(s,side){
  if(!crossCountry)return 'residential'
  return zones[+(side>0)][Math.floor(s/20)]||'meadow'
}
function shore(kind){return kind==='water'||kind==='wetland'}
function grove(kind){return kind==='forest'||kind==='wood'}
function field(kind){return kind==='farmland'||kind==='meadow'}
if(crossCountry){
  // The paint is horizontal. The asphalt and gravel remain above it.
  for(const [side,a,b,kind] of sceneryOSM.land){
    if(!shore(kind)&&kind!=='farmland')continue
    for(let d=a;d<b;d+=10){
      section=Math.floor(d/256)
      const {at,yaw}=frame(d+5),wet=shore(kind)
      const color=wet?(kind==='water'?0x408fa1:0x688e76):[0xc0ad62,0xa7a546,0xc39b54][a%3]
      put(wet?'lake':'crop',at(side*61,-.039),102,1,14,wet?(kind==='water'?0xffffff:0x9ab983):color,yaw)
      if(wet){
        if(d%40===0&&!nearOtherRoad(at(side*119),d,40)){
          put('ball',at(side*119,-5),21,9,47,0x597c52,yaw)
          for(let j=0;j<6;j++){
            const p=at(side*(115+j),5).addScaledVector(frame(d+5).f,6*j-15)
            put('pine',p,4,7+j%3,4,0x38694c,yaw)
          }
        }
        for(let i=0;i<11;i++){
          const x=13+random()*74
          put('box',at(side*x,-.032).addScaledVector(frame(d+5).f,random()*10-5),.16,.006,1+random()*5,i%2?0x9ec8c1:0x568f9c,yaw)
        }
        for(let i=0;i<7;i++){
          const p=at(side*(9+random()*3),.31).addScaledVector(frame(d+5).f,random()*10-5)
          put('pine',p,.17,.7+random()*.8,.15,i%2?0xa9a253:0x768944)
        }
      }else{
        for(let i=0;i<10;i++)put('box',at(side*(12+i*3),-.031),.38,.012,11,0x948347,yaw)
        if(random()<.18){
          const p=at(side*(15+random()*20),.77)
          put('bale',p,.83,1.58,.83,0xd4ae65,yaw)
        }
      }
    }
  }
}
const signs=generateSigns()
for(let s=-22;s<lengthM+65;s+=(crossCountry?6:3)+random()*6){
  section=Math.floor(s/256)
  const {at,yaw}=frame(s)
  for(const side of [-1,1]){
    const kind=landscape(s,side)
    if(shore(kind))continue
    if(grove(kind)){
      for(const x of [9,16,24,34])tree(s,side*(x+random()*5),8+random()*10)
    }else if(field(kind)){
      if(random()<.15)tree(s,side*(10+random()*22),5+random()*7)
      if(random()<.63)tree(s,side*(44+random()*22),6+random()*6)
    }else{
      if(inland||side<0)tree(s,side*(26+random()*12),6+random()*8)
      if(random()<.32)tree(s,side*(7.8+random()),5+random()*5)
    }
  }
  if(!inland)put('box',at(18+random()*56,-.107),1+random()*7,.01,.16,0x8ddfec,yaw)
  for(let i=0;i<(crossCountry?2:5);i++){
    const x=(random()>.5?1:-1)*(6+random()*7)
    if(inland&&nearOtherRoad(at(x),s,5))continue
    for(let k=0;k<3;k++)put('pine',at(x+k*.21,.1),.16,.22+random()*.32,.18,k%2?0xc1ba62:0x739449)
    if(i===1)put('ball',at(x,.09),.56,.42,.49,0x597c38)
  }
}
for(let s=35;s<lengthM;s+=crossCountry?34+random()*28:118){
  const right=landscape(s,1)==='residential',left=landscape(s,-1)==='residential'
  if(!left&&!right)continue
  const side=inland&&right&&(!left||random()<.48)?1:-1
  if(side>0&&signs.some(a=>Math.abs(a.distance-s)<30))continue
  const home=side*(15+random()*5)
  section=Math.floor(s/256)
  if(inland&&nearOtherRoad(frame(s).at(home),s,14))continue
  const {at,yaw,f}=frame(s)
  const paint=[0xffe6bc,0xc3b192,0xf5e8d8,0xb87556][Math.floor(random()*4)]
  const tiles=random()>.36?0x9b472e:0x43515b
  put('box',at(home,2),8,4,10,paint,yaw)
  put('box',at(home,.25),8.1,.55,10.1,0x7d7462,yaw)
  for(const dz of [-5,5]){
    for(let row=0;row<8;row++){
      put('box',at(home,4+row*.25).addScaledVector(f,dz),7.8-row*.94,.26,.16,paint,yaw)
    }
    for(const dx of [-2,2]){
      const p=at(home+dx,2.1).addScaledVector(f,dz)
      put('box',p,1.52,1.76,.18,0xf4deb4,yaw)
      put('box',p,1.32,1.57,.2,0x3e5962,yaw)
      put('box',p,.08,1.57,.22,0xe4ccae,yaw)
    }
  }
  for(let dz=-8;dz<9;dz+=2)put('box',at(side*9,.47).addScaledVector(f,dz),.15,1,.15,0x69513c,yaw)
  for(const y of [.36,.78])put('box',at(side*9,y),.13,.14,16,0xa98158,yaw)
  for(const z of [-3,0,3]){
    const p=at(home-side*4.04,2.1).addScaledVector(f,z)
    put('box',p,.18,1.95,1.65,0xffefd2,yaw)
    put('box',p,.22,1.64,1.36,0x486570,yaw)
    put('box',p,.24,1.66,.08,0xffefd2,yaw)
  }
  for(const sign of [-1,1]){
    const roof=new T.Matrix4().makeRotationY(yaw).multiply(new T.Matrix4().makeRotationZ(-sign*.51))
    roof.scale(new V(5.3,.33,11)).setPosition(at(home+sign*2.2,5.13))
    groupFor("box").push([roof,new T.Color(tiles)])
    if(sign===side)for(const z of [-3,0,3])put('box',at(home+sign*4,2.1).addScaledVector(f,z),.14,1.7,1.4,0x345268,yaw)
  }
  put('box',at(home-1,5.9),.75,2,.75,0x704237,yaw)
}
for(let s=-16;s<lengthM+48;s+=4){
  section=Math.floor(s/256)
  const {at,yaw}=frame(s)
  for(const side of [-1,1]){
    put('box',at(side*(railX+.12),.23),.13,.62,.18,0x616969,yaw)
    if(s%12===0)put('box',at(side*railX,.48),.06,.08,.28,side>0?0xff653c:0xfff1cf,yaw)
  }
}
for(let s=0;s<lengthM+50;s+=20){
  section=Math.floor(s/256)
  const {at,yaw}=frame(s)
  for(const x of [-5.7,5.7]){
    if(x>0&&signs.some(a=>Math.abs(a.distance-s)<4))continue
    put('box',at(x,.51),.14,1.15,.12,0xfffaeb,yaw)
    put('box',at(x,.81),.15,.22,.13,0xc43429,yaw)
    put('box',at(x,.81),.08,.085,.14,x>0?0xff7c4f:0xfffdfa,yaw)
  }
  for(const side of [-1,1]){
    const kind=landscape(s,side)
    if(shore(kind))continue
    const bank=at(side*(side===1&&!inland?106+random()*25:54+random()*12),-6)
    if(!nearOtherRoad(bank,s,48)){
      put('ball',bank,39,7.5+random()*4,40,side===1?0x75914c:0x869953)
      const ridge=at(side*(132+random()*25),-18)
      if(!nearOtherRoad(ridge,s,70))put('ball',ridge,66,23+random()*7,75,0x64876a)
    }
  }
  if(s%120===0)for(let j=0;j<4;j++)put('ball',at(120*Math.sin(s)+j*12,43+random()*8),21,6+random()*5,11,0xffffff)
}
for(const s of [0,lengthM]){
  section=Math.floor(s/256)
  const {at,yaw}=frame(s)
  for(const x of [-5,5])put('box',at(x*1.12,3),.4,6,.45,0x142434,yaw)
  put('box',at(0,5.6),11.7,1.2,.56,0x142434,yaw)
  for(let i=0;i<20;i++)for(let j=0;j<2;j++){
    const color=(i+j)%2?0x142434:0xd9ff46
    put('box',at((i-9.5)*.49,5.36+j*.48),.49,.48,.6,color,yaw)
    put('box',at((i-9.5)*.44,.016).addScaledVector(frame(s).f,j*.44),.44,.009,.44,color,yaw)
  }
}
for(const {type,center,items} of batches.values()){
  const batch=new T.InstancedMesh(shapes[type],new T.MeshLambertMaterial({flatShading:true,map:paints[type]||null}),items.length)
  items.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c)})
  scene.add(batch)
  clusters.push({batch,center,extent:type==='disk'?340:660})
}
batches.clear()
