// OSM plan in the road's tangent plane. Architectural details are illustrative.
function blockedByHouse(p,r){
  return buildings.some(b=>p.x>b.minX-r&&p.x<b.maxX+r&&p.z>b.minZ-r&&p.z<b.maxZ+r)
}
function windowTexture(){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const g=c.getContext('2d')
  g.fillStyle='#fff';g.fillRect(0,0,128,128)
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
  rect('#eedfcd',0,124,128,4)
  rect('#b9ad9c',28,18,72,86)
  rect('#fffcf4',30,20,68,82)
  rect('#273f51',35,24,58,74)
  rect('#76a1b7',37,27,54,24)
  rect('#476777',37,56,54,40)
  rect('#557d8e',37,56,13,40)
  rect('#fff9eb',62,24,4,74)
  rect('#fff9eb',35,51,58,4)
  rect('#ab9984',24,102,80,6)
  rect('#fff9eb',23,99,82,5)
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}
// Split each footprint triangle at the ridge. Both slopes share the same
// height function, even on L-shaped lots. All geometry stays inside the plan.
function gableRoof(ring,eave,rise,emit){
  let longest=0,n
  ring.forEach((a,i)=>{
    const d=ring[(i+1)%ring.length].clone().sub(a)
    if(d.lengthSq()>longest){longest=d.lengthSq();n=new T.Vector2(-d.y,d.x).normalize()}
  })
  const values=ring.map(p=>p.dot(n)),lo=Math.min(...values),hi=Math.max(...values)
  const center=(hi+lo)/2,width=(hi-lo)/2
  const side=p=>p.dot(n)-center,top=p=>[p,eave+rise*(1-Math.abs(side(p))/width)]
  const cut=(a,b)=>a.clone().lerp(b,side(a)/(side(a)-side(b)))
  for(const face of T.ShapeUtils.triangulateShape(ring,[])){
    const tri=face.map(i=>ring[i])
    for(const sign of [-1,1]){
      const poly=[]
      tri.forEach((a,i)=>{
        const b=tri[(i+1)%3]
        if(sign*side(a)>=0)poly.push(top(a))
        if(side(a)*side(b)<0)poly.push(top(cut(a,b)))
      })
      for(let j=2;j<poly.length;j++)emit(poly[0],poly[j-1],poly[j],false)
    }
  }
  ring.forEach((a,i)=>{
    const b=ring[(i+1)%ring.length],points=[a,b]
    if(side(a)*side(b)<0)points.splice(1,0,cut(a,b))
    for(let j=1;j<points.length;j++){
      const p=points[j-1],q=points[j]
      if(top(p)[1]>eave+.0001)emit([p,eave],top(p),top(q),true)
      if(top(q)[1]>eave+.0001)emit([p,eave],top(q),[q,eave],true)
    }
  })
}
function buildHouses(){
  const outlines=new Map(mapOSM.blocks),groups=new Map(),placed=[],windows=windowTexture()
  const kx=111195*Math.cos(lat*Math.PI/180)
  for(const [id,height,levels,type,roof] of mapOSM.pilot){
    const coords=outlines.get(id),ring=[]
    for(let i=0;i<coords.length;i+=2)ring.push(new T.Vector2((coords[i]/1e7-lon)*kx,(lat-coords[i+1]/1e7)*111195))
    const bounds=new T.Box2().setFromPoints(ring),center=bounds.getCenter(new T.Vector2())
    if(Math.abs(T.ShapeUtils.area(ring))<5)continue
    let distance=Infinity,d=0
    for(let i=40;i<samples.length-90;i+=5){
      const p=samples[i].p,r=(p.x-center.x)**2+(p.z-center.y)**2
      if(r<distance){distance=r;d=i-40}
    }
    const heights=[],edges=[]
    let clearance=Infinity
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length],delta=b.clone().sub(a)
      const length=delta.length()
      if(length<.01)continue
      edges.push({a,b,length})
      const steps=Math.ceil(length/3)
      for(let j=0;j<steps;j++){
        const point=a.clone().lerp(b,j/steps)
        heights.push(ground(point.x,point.y))
      }
      for(let j=Math.max(0,d-130);j<Math.min(lengthM,d+130);j++){
        const p=samples[j+40].p
        const u=T.MathUtils.clamp(((p.x-a.x)*delta.x+(p.z-a.y)*delta.y)/(length*length),0,1)
        clearance=Math.min(clearance,Math.hypot(p.x-a.x-u*delta.x,p.z-a.y-u*delta.y))
      }
    }
    if(clearance<7||heights.includes(null)||edges.length<3)continue
    const base=Math.max(...heights),bottom=Math.min(...heights)-.45
    const utility=/garage|shed|barn|farm_auxiliary|industrial|warehouse|roof/.test(type)
    const floors=Math.max(1,Math.min(12,levels||Math.round(height/3.2)||1))
    const h=height||floors*3.1+(utility?.45:1.55)
    const ridge=roof!=='flat'&&floors<4&&h>=4?Math.min(h*.29,2.65):0
    const eave=base+h-ridge
    const tile=[0xc34c31,0xb34128,0xd3653d,0x99392a][id%4]
    const paint=[0xfff6df,0xffefd7,0xffdfa8,0xf5ebdf,0xffcfab][id%5]
    const block=Math.floor(d/256)
    function triangle(a,b,c,color,glass=false){
      const key=block+':'+glass
      if(!groups.has(key))groups.set(key,{block,glass,pos:[],colors:[],uv:[]})
      const {pos,colors,uv}=groups.get(key),rgb=new T.Color(color)
      for(const [p,y,u=0,v=0] of [a,b,c]){
        pos.push(p.x,y,p.y);colors.push(rgb.r,rgb.g,rgb.b);uv.push(u,v)
      }
    }
    function quad(a,b,c,d,col,glass){
      triangle(a,b,c,col,glass);triangle(a,c,d,col,glass)
    }
    for(const {a,b,length} of edges){
      const w=Math.max(1,Math.round(length/3.8)),sill=base+.28
      quad([a,bottom],[b,bottom],[b,sill],[a,sill],0x897e70)
      quad([a,sill],[b,sill,w],[b,eave-.15,w,floors],[a,eave-.15,0,floors],paint,!utility&&length>2)
    }
    for(const {a,b} of edges){
      quad([a,eave-.15],[b,eave-.15],[b,eave],[a,eave],tile)
    }
    if(ridge){
      gableRoof(ring,eave,ridge,(a,b,c,wall)=>triangle(a,b,c,wall?paint:tile))
    }else{
      for(const face of T.ShapeUtils.triangulateShape(ring,[])){
        const [a,b,c]=face.map(i=>[ring[i],eave])
        triangle(a,b,c,utility?0x72787a:tile)
      }
    }
    placed.push({id,d,height,levels,h,clearance,base,bottom,minX:bounds.min.x,maxX:bounds.max.x,minZ:bounds.min.y,maxZ:bounds.max.y})
  }
  for(const {block,glass,pos,colors,uv} of groups.values()){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.computeVertexNormals()
    const batch=mesh(geometry,{side:T.DoubleSide,vertexColors:true,map:glass?windows:null})
    clusters.push({batch,center:block*256+128,extent:660})
  }
  return placed
}
