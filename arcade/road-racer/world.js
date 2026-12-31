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
scene.background=new T.Color(0x8bc4e7)
scene.fog=new T.FogExp2(0xe0e7dc,.0056)
scene.add(new T.HemisphereLight(0xfffaff,0xc3d1e6,1.97))
const sun=new T.DirectionalLight(0xfff0d7,1.77)
sun.position.set(-5,9,3)
scene.add(sun)

// Local tangent plane, north along -Z. Extend the road beyond both gates.
const [,,lon,lat]=freeGraph?freeGraph.nodes[0]:route.points[0]
const points=(freeGraph?freeGraph.nodes.slice(0,2):route.points).map(([,,x,y])=>new V((x-lon)*111195*Math.cos(lat*Math.PI/180),0,(lat-y)*111195))
const curve=new T.CatmullRomCurve3(points)
const crossCountry=!freeGraph&&(route===northRoute||route.corridor)
const inland=route.custom||crossCountry
curve.arcLengthDivisions=crossCountry||route.regional?60000:route.online?12000:4000
const lengthM=curve.getLength()
// Custom DK63 paths use the existing measured DTM, translated to the chosen start and direction.
let corridorRefStart=0,corridorRefEnd=lengthM,corridorRefLength=lengthM
if(route.corridor){
  const [,,a,b]=northRoute.points[0]
  const profileCurve=new T.CatmullRomCurve3(northRoute.points.map(([,,x,y])=>new V((x-a)*111195*Math.cos(b*Math.PI/180),0,(b-y)*111195)))
  profileCurve.arcLengthDivisions=60000
  const profile=profileCurve.getLengths(60000)
  corridorRefLength=profile.at(-1)
  const ref=id=>{
   const i=northRoute.points.findIndex(p=>p[0]===id)
   if(i>=0)return profile[Math.round(i/(northRoute.points.length-1)*60000)]
   // Separately mapped roundabout lanes lie adjacent to the measured reference.
   // Locate their nearest reference sample in world coordinates, not by guessing distance.
   const node=route.points.find(p=>p[0]===id)
   if(!node)throw Error('Nieznany punkt profilu DK63')
   const pos=new V((node[2]-a)*111195*Math.cos(b*Math.PI/180),0,(b-node[3])*111195)
   let best=Infinity,at=0
   for(let j=0;j<=60000;j+=5){const d=profileCurve.getPoint(j/60000).distanceToSquared(pos);if(d<best){best=d;at=j}}
   if(best>10000)throw Error('Punkt poza zasięgiem profilu wysokości DK63')
   return profile[at]
  }
  corridorRefStart=ref(route.start);corridorRefEnd=ref(route.finish)
}
const corridorDirection=corridorRefEnd>=corridorRefStart?1:-1
const referenceDistance=s=>corridorRefStart+s*(corridorRefEnd-corridorRefStart)/Math.max(1,lengthM)
const localDistance=s=>(s-corridorRefStart)*lengthM/(corridorRefEnd-corridorRefStart)
const survey=crossCountry?elevationModel(dkTerrain,corridorRefLength):null
const relief=survey?{height:d=>survey.height(referenceDistance(d)),side:(d,x)=>survey.side(referenceDistance(d),x*corridorDirection)}:null
let ground=null
const elevation=s=>relief?relief.height(s)-120:0
function frame(s){
  const u=T.MathUtils.clamp(s/lengthM,0,1), f=curve.getTangentAt(u)
  const p=curve.getPointAt(u).addScaledVector(f,s-u*lengthM)
  const r=new V(-f.z,0,f.x)
  p.y=elevation(s)
  return {p,f,r,yaw:Math.atan2(-f.x,-f.z),at:(x,y=0)=>{
    const point=p.clone().addScaledVector(r,x)
    if(ground&&Math.abs(x)>6.1)point.y=ground(point.x,point.z)??p.y
    point.y+=y
    return point
  }}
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
const asphalt=texture('#505660',78000,['#19253514','#eeeeff0c','#171d300f'])
// Artwork only. One 512 px repeat covers the full 8.90 m strip. Keep the
// scenery seed intact and bake the wheel tracks into this single surface.
if(!freeGraph){
  const g=asphalt.image.getContext('2d'),image=g.getImageData(0,0,512,512)
  let grain=931
  for(let i=0;i<512;i++){
    const x=Math.abs((i+.5)/512-.5)*8.9
    const wear=Math.min(Math.abs(x-1.08),Math.abs(x-2.68))
    const shade=-10*Math.exp(-12*wear*wear)-14*T.MathUtils.smoothstep(x,3.8,4.45)
    for(let j=0;j<512;j++){
      grain=grain*16807%2147483647
      const k=4*(j*512+i),stone=grain/2147483647
      const delta=shade+3+(stone-.5)*31+(stone>.96?19:stone<.04?-15:0)
      image.data[k]+=delta+2
      image.data[k+1]+=delta
      image.data[k+2]+=delta-6
    }
  }
  g.putImageData(image,0,0)
}
const grass=texture('#7c9f55',38000,['#38762e1e','#cde46522'])
const gravel=texture('#b99b71',41000,['#745b4220','#ffedb926'])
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
    const edge=typeof top==='function'?top(p.x+r.x*b,p.z+r.z*b):p.y+top
    pos.push(p.x+r.x*a,p.y+y,p.z+r.z*a,p.x+r.x*b,edge,p.z+r.z*b)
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
if(!freeGraph){
const soil=texture('#917853',27000,['#493f2a66','#cfad7340'])
ribbon(-6.1,6.1,-.03,0xffffff,soil,5)
ribbon(-5.4,5.4,-.014,0xffffff,gravel)
ribbon(-4.45,4.45,0,0xffffff,asphalt,8.9)
for(const side of [-1,1]){
  const edge=side*railX
  ribbon(edge,edge,.29,0x59666b,null,8,false,.55)
  ribbon(edge,edge+side*.16,.55,0xd3d5cb)
  ribbon(edge,edge-side*.025,.39,0xa9b3b0,null,8,false,.46)
  ribbon(side*4.51,side*4.68,-.009,0xffe6c6,gravel,4)
}
// Two 3.75 m visual lanes plus paved margins, with 15 cm edge paint.
for(const x of [-3.75,3.75])ribbon(x-.075,x+.075,.012,0xfffcf4)
ribbon(-.08,.08,.013,0xfff9df,null,8,true)
}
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
if(crossCountry||freeGraph){
  // Built below, after the land cover index.
}else if(inland){
  // Arbitrary orientations use a single flat terrain plane, not the narrow
  // north-to-south lake strips designed only for the three preset scenes.
  const minZ=Math.min(...samples.map(v=>v.p.z))-180,maxZ=Math.max(...samples.map(v=>v.p.z))+180
  const width=worldEast-worldWest,depth=maxZ-minZ,tex=route.online?null:grass.clone()
  if(tex){tex.repeat.set(width/14,depth/14);tex.needsUpdate=true}
  const base=mesh(new T.PlaneGeometry(width,depth),{color:route.online?0xa9b3a9:0xffffff,map:tex})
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
// Store local canopy footprints for a one-time vertex tint. No shadow pass.
const canopies=new Map()
function tree(s,x,h){
  const {at}=frame(s)
  if(crossCountry&&blockedByHouse(at(x),h*.36))return
  if(x>0&&x<17&&signs.some(a=>s>=a.distance-55&&s<=a.distance+8))return
  if(inland&&nearOtherRoad(at(x),s,7))return
  if(Math.abs(x)<32){
    const p=at(x)
    const cx=p.x+h*.33,cz=p.z-h*.2,r=h*.51
    for(let i=Math.floor((cx-r)/16);i<=Math.floor((cx+r)/16);i++){
      for(let j=Math.floor((cz-r)/16);j<=Math.floor((cz+r)/16);j++){
        const key=i*65536+j
        if(!canopies.has(key))canopies.set(key,[])
        canopies.get(key).push({cx,cz,r2:r*r})
      }
    }
  }
  if(!crossCountry)put('disk',at(x+1,-.044),h*.29,1,h*.22,0x558541)
  const birch=random()<.38
  put('box',at(x,h*.22),.29,h*.52,.29,birch?0xe2d6bb:0x614539)
  if(birch)for(let k=1;k<=3;k++)put('box',at(x,h*.09*k),.30,.09,.30,0x595745)
  if(!birch&&random()<.76){
    for(let i=0;i<3;i++)put('pine',at(x,h*(.42+.2*i)),h*(.25-i*.049),h*.49,h*(.25-i*.049),[0x285e4a,0x398259,0x67a15b][i])
  }else{
    for(let i=-1;i<=1;i++)put('ball',at(x+i*h*.135,h*(i<0?.54:i?.62:.78)),h*.22,h*.29,h*.23,[0x407541,0x93b94e,0x619c46][i+1],random()*3)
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
      if(list)for(const i of list)if(Math.abs(i-40-s)>24&&Math.hypot(samples[i].p.x-p.x,samples[i].p.z-p.z)<radius)return true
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
// Original materials for the illustrative homes on the short timed routes.
// Placement and metric dimensions are unchanged; these are not surveyed façades.
function cottagePaint(roof){
  const c=document.createElement('canvas');c.width=c.height=256
  const g=c.getContext('2d')
  g.fillStyle=roof?'#d7cfc2':'#f2eee5';g.fillRect(0,0,256,256)
  let seed=341
  for(let i=0;i<1300;i++){
    seed=seed*16807%2147483647
    g.fillStyle=i%2?'#ffffff24':'#6d665c13'
    g.fillRect(seed%256,Math.floor(seed/256)%256,1+i%3,1+i%2)
  }
  if(roof){
    for(let y=0;y<256;y+=16){
      g.fillStyle='#8c877f55';g.fillRect(0,y,256,1)
      for(let x=y%32?16:0;x<256;x+=32)g.fillRect(x,y,1,16)
    }
  }else{
    g.fillStyle='#c7c1b4';g.fillRect(0,235,256,21)
    g.fillStyle='#e2ddd0';g.fillRect(0,0,256,8)
    g.fillStyle='#b9b2a5';g.fillRect(0,8,256,3)
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}
const paints=crossCountry?{lake:surfacePaint(true),crop:surfacePaint(false)}:
  freeGraph||route.online?{}:{housewall:cottagePaint(false),housetile:cottagePaint(true)}
shapes.housewall=shapes.housetile=shapes.box
shapes.lake=shapes.crop=new T.PlaneGeometry().rotateX(-Math.PI/2)
const zones=[[],[]]
for(const [side,a,b,kind] of sceneryOSM.land){
  for(let d=a;d<b;d+=20)zones[+(side>0)][d/20]=kind
}
function landscape(s,side){
  if(!crossCountry)return 'residential'
  return zones[+(side*corridorDirection>0)][Math.floor(referenceDistance(s)/20)]||'meadow'
}
function shore(kind){return kind==='water'||kind==='wetland'}
function grove(kind){return kind==='forest'||kind==='wood'}
function field(kind){return kind==='farmland'||kind==='meadow'}
if(crossCountry){
  ground=makeLand()
  for(const side of [-1,1]){
    ribbon(side*6,side*10,-.04,0xffffff,grass,5,false,(x,z)=>ground(x,z)-.06)
  }
  for(const [sourceSide,a,b,kind] of sceneryOSM.land){
    if(!shore(kind)&&kind!=='farmland')continue
    const side=sourceSide*corridorDirection,start=Math.max(0,Math.min(localDistance(a),localDistance(b))),end=Math.min(lengthM,Math.max(localDistance(a),localDistance(b)))
    for(let d=start;d<end;d+=10){
      section=Math.floor(d/256)
      const {at,yaw}=frame(d)
      if(shore(kind)){
        for(let i=0;i<6;i++)put('pine',frame(d+random()*9).at(side*(12+random()*4),.28),.16,.85,.16,i%2?0xa9a253:0x768944)
      }else if(random()<.18)put('bale',at(side*(18+random()*15),.72),.83,1.58,.83,0xd4ae65,yaw)
    }
  }
}
if(route.online){ground=()=>0;if(globalRouteData.contextLoaded)GlobalRoutes.sideRoads(T,mesh,mapOSM,lon,lat)}
const buildings=crossCountry||route.online&&mapOSM.pilot.length?buildHouses():[]
const signs=freeGraph||route.online?[]:generateSigns()
if(!freeGraph){
for(let s=-22;!route.online&&s<lengthM+65;s+=(crossCountry||route.regional?6:3)+random()*6){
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
  for(let i=0;i<(crossCountry||route.regional?2:5);i++){
    const x=(random()>.5?1:-1)*(6+random()*7)
    if(inland&&nearOtherRoad(at(x),s,5))continue
    for(let k=0;k<3;k++)put('pine',at(x+k*.21,.1),.16,.22+random()*.32,.18,k%2?0xc1ba62:0x739449)
    if(i===1)put('ball',at(x,.09),.56,.42,.49,0x597c38)
  }
}
// Sparse garden boundaries only on settled verges close to mapped buildings.
if(crossCountry)for(let s=10;s<lengthM-10;s+=4){
  section=Math.floor(s/256)
  for(const side of [-1,1]){
    if(landscape(s,side)!=='residential'||s%32===2)continue
    const {at,yaw}=frame(s),x=side*8.6,p=at(x)
    if(!blockedByHouse(p,22)||blockedByHouse(p,2.4)||nearOtherRoad(p,s,9))continue
    if(signs.some(a=>Math.abs(a.distance-s)<7))continue
    const ends=[frame(s-2).at(x),frame(s+2).at(x)]
    if(ends.some(q=>Math.abs(q.y-p.y)>.24||q.distanceTo(p)>2.25))continue
    put('box',at(x,.36),.17,1.32,.17,0x87573a,yaw)
    for(const y of [.35,.78])put('box',at(x,y),.11,.16,4,0xb88454,yaw)
    if(!blockedByHouse(at(x+side),2.5))put('box',at(x+side,.31),1,1.27,3.98,0x56813c,yaw)
  }
}
for(let s=35;!route.online&&!crossCountry&&s<lengthM;s+=118){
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
  put('housewall',at(home,2),8,4,10,paint,yaw)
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
  for(const z of [-3,3]){
    const p=at(home-side*4.04,2.1).addScaledVector(f,z)
    put('box',p,.18,1.95,1.65,0xffefd2,yaw)
    put('box',p,.22,1.64,1.36,0x486570,yaw)
    put('box',p,.24,1.66,.08,0xffefd2,yaw)
  }
  // One readable entrance toward the road, with an inset door and stone lintel.
  put('box',at(home-side*4.05,1.35),.15,2.35,1.22,0xe3d9c6,yaw)
  put('box',at(home-side*4.14,1.33),.16,2.11,.98,0x775241,yaw)
  put('box',at(home-side*4.24,1.83),.09,.75,.66,0x4e6970,yaw)
  put('box',at(home-side*4.2,2.49),.22,.14,1.4,0xa99d8d,yaw)
  for(const sign of [-1,1]){
    const roof=new T.Matrix4().makeRotationY(yaw).multiply(new T.Matrix4().makeRotationZ(-sign*.51))
    roof.scale(new V(5.3,.33,11)).setPosition(at(home+sign*2.2,5.13))
    groupFor("housetile").push([roof,new T.Color(tiles)])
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
for(let s=0;!route.online&&s<lengthM+50;s+=20){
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
    if(crossCountry)continue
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
// Cast soft, static shade from nearby crowns on the road and verge.
for(const obj of scene.children){
  if(!obj.isMesh||![grass,asphalt,gravel].includes(obj.material.map))continue
  const g=obj.geometry,pos=g.attributes.position
  const colors=new Uint8Array(pos.count*3).fill(255)
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    const trees=canopies.get(Math.floor(x/16)*65536+Math.floor(z/16))
    if(!trees)continue
    let shade=0
    for(const {cx,cz,r2} of trees)shade=Math.max(shade,1-((x-cx)**2+(z-cz)**2)/r2)
    colors[i*3]=255-123*shade;colors[i*3+1]=255-107*shade;colors[i*3+2]=255-74*shade
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3,true))
  obj.material.vertexColors=true
}
canopies.clear()
// Illustrative bend guides, facing the approaching driver. Use the existing
// warning peaks and check the local turn again before placing each board.
for(const {bend,turn} of signs){
  if(!turn)continue
  for(const d of [bend-9,bend+3,bend+15]){
    const approach=frame(d-19),exit=frame(d+13),{at}=frame(d)
    if(turn*exit.f.dot(approach.r)<.12||signs.some(a=>Math.abs(a.distance-d)<5))continue
    const x=-turn*5.96,base=at(x)
    if(nearOtherRoad(base,d,7)||(crossCountry&&blockedByHouse(base,1.2)))continue
    section=Math.floor(d/256)
    const yaw=Math.atan2(approach.p.x-base.x,approach.p.z-base.z)
    put('box',at(x,.65),.09,1.55,.09,0x59666b,yaw)
    put('box',at(x,1.38),1.04,1.04,.08,0xfff9e9,yaw)
    for(const side of [-1,1]){
      const m=new T.Matrix4().makeRotationY(yaw)
      m.multiply(new T.Matrix4().makeTranslation(0,side*.206,.055))
      m.multiply(new T.Matrix4().makeRotationZ(-turn*side*.77))
      groupFor('box').push([m.scale(new V(.68,.21,.03)).setPosition(new V().setFromMatrixPosition(m).add(at(x,1.38))),new T.Color(0xcd3023)])
    }
  }
}
for(const {type,center,items} of batches.values()){
  const batch=new T.InstancedMesh(shapes[type],new T.MeshLambertMaterial({flatShading:true,map:paints[type]||null}),items.length)
  items.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c)})
  scene.add(batch)
  clusters.push({batch,center,extent:type==='disk'?340:660})
}
batches.clear()
}
