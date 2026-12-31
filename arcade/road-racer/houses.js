// OSM plan in the road's tangent plane. Architectural details are illustrative.
function blockedByHouse(p,r){
  return buildings.some(b=>p.x>b.minX-r&&p.x<b.maxX+r&&p.z>b.minZ-r&&p.z<b.maxZ+r)
}
// Shared original procedural building vocabulary, loaded only with 3D scenery.
const rrArchitecture=OSMSceneKit.createThree(THREE,document)
const {facadeTexture,facadeUV,facadePanels,emitFacade,buildingRoofTexture,gableRoof,buildingRoof,roofChimney}=rrArchitecture
function buildHouses(){
  const outlines=new Map(mapOSM.blocks),groups=new Map(),placed=[],facades=facadeTexture(),roofMap=buildingRoofTexture()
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
    const style=OSMSceneKit.describeBuilding({id,footprint:ring.map(p=>[p.x,p.y]),heightMeters:h,heightSource:height?"height":levels?"levels":"estimate",levels,kind:type,roof:ridge?(roof||"gabled"):"flat"})
    const tile=style.roofColor,paint=style.wallColor
    const block=Math.floor(d/256)
    function triangle(a,b,c,color,material='plain'){
      const key=block+':'+material
      if(!groups.has(key))groups.set(key,{block,material,pos:[],colors:[],uv:[]})
      const {pos,colors,uv}=groups.get(key),rgb=new T.Color(color)
      for(const [p,y,u=0,v=0] of [a,b,c]){
        pos.push(p.x,y,p.y);colors.push(rgb.r,rgb.g,rgb.b);uv.push(u,v)
      }
    }
    function quad(a,b,c,d,col,material){
      triangle(a,b,c,col,material);triangle(a,c,d,col,material)
    }
    const entry=edges.reduce((best,e)=>e.length>best.length?e:best,edges[0]),windowBudget={left:8}
    const commercial=/retail|office|supermarket|service/.test(type)
    for(const edge of edges){
      const {a,b,length}=edge
      const sill=base+.12
      quad([a,bottom],[b,bottom],[b,sill],[a,sill],0x8c877d)
      const mode=utility||type==='outbuilding'?2:commercial?3:edge===entry?1:0
      facadePanels(a,b,length,floors,mode,(p,q,uv,low,high,layout)=>{
        const bottomY=T.MathUtils.lerp(sill,eave-.15,low),topY=T.MathUtils.lerp(sill,eave-.15,high)
        emitFacade(p,q,uv,bottomY,topY,paint,layout,ring,windowBudget,triangle)
      })
      quad([a,eave-.15],[b,eave-.15],[b,eave],[a,eave],0xb1a99c)
    }
    const roofVertex=([p,y])=>[p,y,p.x/4,p.y/4]
    if(ridge){
      const faces=[]
      buildingRoof(ring,eave,ridge,roof,(a,b,c,wall)=>{
        if(wall)triangle(a,b,c,paint)
        else{faces.push([a,b,c]);triangle(roofVertex(a),roofVertex(b),roofVertex(c),tile,'roof')}
      })
      if(!utility&&!commercial&&id%3===0)roofChimney(ring,faces,base+h,(a,b,c,col)=>triangle(a,b,c,col))
    }else{
      for(const face of T.ShapeUtils.triangulateShape(ring,[])){
        const [a,b,c]=face.map(i=>roofVertex([ring[i],eave]))
        triangle(a,b,c,0x777c79,'roof')
      }
    }
    placed.push({id,d,height,levels,h,clearance,base,bottom,minX:bounds.min.x,maxX:bounds.max.x,minZ:bounds.min.y,maxZ:bounds.max.y})
  }
  for(const {block,material,pos,colors,uv} of groups.values()){
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.computeVertexNormals()
    const batch=mesh(geometry,{side:T.DoubleSide,vertexColors:true,map:material==='facade'?facades:material==='roof'?roofMap:null})
    clusters.push({batch,center:block*256+128,extent:660})
  }
  return placed
}
