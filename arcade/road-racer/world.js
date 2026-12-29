const T=THREE, V=T.Vector3, scene=new T.Scene(), camera=new T.PerspectiveCamera(61,1,.1,540)
const renderer=new T.WebGLRenderer({antialias:true})
document.body.append(renderer.domElement)
function resize(){
  camera.aspect=innerWidth/innerHeight
  camera.fov=camera.aspect<1?75:61
  camera.updateProjectionMatrix()
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
  renderer.setSize(innerWidth,innerHeight)
}
resize()
addEventListener('resize',resize)
scene.background=new T.Color(0x86cef6)
scene.fog=new T.FogExp2(0xc7e6f4,.0055)
scene.add(new T.HemisphereLight(0xfffaff,0xb7c5df,1.74))
const sun=new T.DirectionalLight(0xffebbc,2.1)
sun.position.set(-5,9,3)
scene.add(sun)

// Local tangent plane, north along -Z. Extend the road beyond both gates.
const [,,lon,lat]=route.points[0]
const points=route.points.map(([,,x,y])=>new V((x-lon)*111195*Math.cos(lat*Math.PI/180),0,(lat-y)*111195))
const curve=new T.CatmullRomCurve3(points)
curve.arcLengthDivisions=4000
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
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
const asphalt=texture('#505665',78000,['#19253535','#eeeeff20','#171d3022'])
const grass=texture('#86b753',38000,['#38762e45','#cde46566'])
const gravel=texture('#c9aa76',41000,['#745b4244','#ffedb958'])
function mesh(geo,options,parent=scene){
  const m=new T.Mesh(geo,new T.MeshLambertMaterial(options))
  parent.add(m);return m
}
const samples=Array.from({length:Math.ceil(lengthM)+131},(_,i)=>frame(i-40))
function ribbon(a,b,y,color,map,period=8,dashed=false){
  const pos=[],uv=[],idx=[]
  samples.forEach(({at},i)=>{
    pos.push(...at(a,y).toArray(),...at(b,y).toArray())
    uv.push(0,i/period,(b-a)/period,i/period)
    const k=2*i
    if(i && (!dashed || i%10<4)) idx.push(k-2,k-1,k,k,k-1,k+1)
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  mesh(g,{color,map:map||null,side:T.DoubleSide})
}
ribbon(-5.4,5.4,-.014,0xffffff,gravel)
ribbon(-4.45,4.45,0,0xffffff,asphalt)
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
if(route.custom){
  // Arbitrary orientations use a single flat terrain plane, not the narrow
  // north-to-south lake strips designed only for the three preset scenes.
  const minZ=Math.min(...samples.map(v=>v.p.z))-180,maxZ=Math.max(...samples.map(v=>v.p.z))+180
  const width=worldEast-worldWest,depth=maxZ-minZ,tex=grass.clone()
  tex.repeat.set(width/14,depth/14);tex.needsUpdate=true
  const base=mesh(new T.PlaneGeometry(width,depth),{color:0xffffff,map:tex})
  base.rotation.x=-Math.PI/2;base.position.set((worldWest+worldEast)/2,-.06,(minZ+maxZ)/2)
}else{
  terrainStrip(worldEast,-.06,0xffffff,grass)
  terrainStrip(worldWest,-.12,0x33a7be,null)
  ribbon(14.15,15.1,-.052,0xf5d694)
}

// Static scenery batched by shape.
const shapes={
  box:new T.BoxGeometry(),pine:new T.ConeGeometry(1,1,7),
  ball:new T.DodecahedronGeometry(1,0),disk:new T.CylinderGeometry(1,1,.01,12)
}
const batches={}
function put(type,p,x,y,z,color,yaw=0){
  const m=new T.Matrix4().makeRotationY(yaw).scale(new V(x,y,z)).setPosition(p)
  ;(batches[type]??=[]).push([m,new T.Color(color)])
}
function tree(s,x,h){
  const {at}=frame(s)
  if(route.custom&&nearOtherRoad(at(x),s,7))return
  put('disk',at(x+1,-.044),h*.29,1,h*.22,0x558541)
  put('box',at(x,h*.22),.36,h*.5,.36,0x614539)
  if(random()<.53){
    for(let i=0;i<3;i++)put('pine',at(x,h*(.42+.2*i)),h*(.25-i*.049),h*.49,h*(.25-i*.049),[0x15564a,0x21775a,0x379060][i])
  }else{
    for(let i=-1;i<=1;i++)put('ball',at(x+i*h*.13,h*(i?.56:.77)),h*.22,h*.29,h*.23,[0x579039,0x91bf39,0x70aa38][i+1],random()*3)
  }
}
function nearOtherRoad(p,s,radius){
  for(let i=0;i<samples.length;i+=3){if(Math.abs(i-40-s)>24&&samples[i].p.distanceTo(p)<radius)return true}
  return false
}
for(let s=-22;s<lengthM+65;s+=3+random()*6){
  const {at,yaw}=frame(s)
  tree(s,-20-random()*21,7+random()*11)
  if(s%135>30)tree(s,-7.8-random()*5,5+random()*8)
  if(random()<.34)tree(s,9+random()*4,5+random()*6)
  if(!route.custom)put('box',at(18+random()*56,-.107),1+random()*7,.01,.16,0x8ddfec,yaw)
  for(let i=0;i<5;i++){
    const x=(random()>.5?1:-1)*(6+random()*7)
    put('pine',at(x,.13),.18,.55,.16,0x84a82c)
  }
}
for(let s=14;!route.custom&&s<lengthM;s+=135){
  const {at,yaw,f}=frame(s)
  put('box',at(-15,2),8,4,10,0xffe6bc,yaw)
  for(const sign of [-1,1]){
    const roof=new T.Matrix4().makeRotationY(yaw).multiply(new T.Matrix4().makeRotationZ(-sign*.51))
    roof.scale(new V(5.3,.33,11)).setPosition(at(-15+sign*2.2,5.13))
    batches.box.push([roof,new T.Color(0xb64932)])
    for(const z of [-3,0,3])put('box',at(-15+sign*4,2.1).addScaledVector(f,z),.14,1.7,1.4,0x345268,yaw)
  }
  put('box',at(-16,5.9),.75,2,.75,0x704237,yaw)
}
for(let s=0;s<lengthM+50;s+=20){
  const {at,yaw}=frame(s)
  for(const x of [-5.7,5.7]){
    put('box',at(x,.43),.17,1,.14,0xfffaeb,yaw)
    put('box',at(x,.71),.18,.17,.16,0xdf4531,yaw)
  }
  put('ball',at(108+random()*35,-7),44,14+random()*14,43,0x447c65)
  put('ball',at(-64,-4),37,18,40,0x467c4b)
  for(let j=0;j<4;j++)put('ball',at(120*Math.sin(s)+j*12,43+random()*8),21,6+random()*5,11,0xffffff)
}
for(const s of [0,lengthM]){
  const {at,yaw}=frame(s)
  for(const x of [-5,5])put('box',at(x,3),.4,6,.45,0x142434,yaw)
  put('box',at(0,5.6),10.5,1.2,.56,0x142434,yaw)
  for(let i=0;i<20;i++)for(let j=0;j<2;j++){
    const color=(i+j)%2?0x142434:0xd9ff46
    put('box',at((i-9.5)*.49,5.36+j*.48),.49,.48,.6,color,yaw)
    put('box',at((i-9.5)*.44,.016).addScaledVector(frame(s).f,j*.44),.44,.009,.44,color,yaw)
  }
}
for(const [type,items] of Object.entries(batches)){
  const batch=new T.InstancedMesh(shapes[type],new T.MeshLambertMaterial({flatShading:true}),items.length)
  items.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c)})
  scene.add(batch)
}
