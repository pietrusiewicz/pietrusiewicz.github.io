function buildFreeCity(net){
  const roads=[...net.roads],ends=[...net.nodes].filter(n=>n.edges.length===1)
  const grassTile=grass.clone()
  grassTile.repeat.set(125,125);grassTile.needsUpdate=true
  const base=mesh(new T.PlaneGeometry(3600,3600),{map:grassTile})
  base.rotation.x=-Math.PI/2;base.position.y=-.065
  // Every surface previously submitted the entire town in every frame.
  // Keep the same batches and all local triangles, indexing only nearby
  // geometry. A cell is retained until even its nearest vertex bounds
  // are beyond the fog. Long road triangles use their entire bounding box.
  const surfaces=[]
  function localSurface(g){
    const pos=g.attributes.position
    const indices=pos.count>65535?new Uint32Array(pos.count):new Uint16Array(pos.count)
    const index=new T.BufferAttribute(indices,1).setUsage(T.DynamicDrawUsage)
    const cells=new Map()
    for(let i=0;i<pos.count;i+=3){
      const x=pos.getX(i),z=pos.getZ(i)
      const key=Math.floor(x/80)+':'+Math.floor(z/80)
      if(!cells.has(key))cells.set(key,{bounds:new T.Box3(),ids:[]})
      const cell=cells.get(key)
      for(let j=i;j<i+3;j++){
        cell.bounds.expandByPoint(new V(pos.getX(j),pos.getY(j),pos.getZ(j)))
        cell.ids.push(j)
      }
    }
    g.setIndex(index)
    surfaces.push(p=>{
      let count=0
      for(const {bounds,ids} of cells.values())if(bounds.distanceToPoint(p)<455){
        indices.set(ids,count);count+=ids.length
      }
      g.setDrawRange(0,count)
      index.needsUpdate=true
    })
  }
  const rows=new Map()
  function tri(key,a,b,c,y,map,color){
    if(!rows.has(key))rows.set(key,{pos:[],uv:[],map,color})
    const part=rows.get(key)
    for(const p of [a,b,c]){
      part.pos.push(p.x,y,p.z)
      part.uv.push(p.x/9,p.z/9)
    }
  }
  for(const [key,r,y,map,color] of [['walk',6.55,-.045,null,0xcac1ab],['curb',4.88,-.02,null,0xffeed3],['lane',net.lane,0,asphalt,0xffffff]]){
    for(const e of roads){
      const offset=(p,k)=>({x:p.x-e.dz*k,z:p.z+e.dx*k})
      const a=offset(e.u,-r),b=offset(e.v,-r),c=offset(e.v,r),d=offset(e.u,r)
      tri(key,a,b,c,y,map,color);tri(key,c,d,a,y,map,color)
      if(key!=='lane')continue
      const start=e.u.edges.length>2?7:1,end=e.v.edges.length>2?7:1
      for(let t=start;t<e.len-end-1;t+=8){
        const point=(dt,k)=>offset({x:e.u.x+e.dx*dt,z:e.u.z+e.dz*dt},k)
        const j=Math.min(e.len-end,t+3)
        const stripe=(a,b,c)=>tri('paint',a,b,c,.014,null,0xf7edd0)
        stripe(point(t,-.08),point(j,-.08),point(j,.08))
        stripe(point(j,.08),point(t,.08),point(t,-.08))
      }
    }
    for(const n of net.nodes){
      const ring=i=>({x:n.x+r*Math.cos(i*Math.PI/10),z:n.z+r*Math.sin(i*Math.PI/10)})
      for(let i=0;i<20;i++)tri(key,n,ring(i),ring(i+1),y,map,color)
    }
  }
  // Mark the approach to each actual barrier in the existing paint batch.
  for(const n of ends){
    const e=n.edges[0],sign=n===e.u?1:-1
    const line=(d,x)=>({x:n.x+sign*d*e.dx+x*e.dz,z:n.z+sign*d*e.dz-x*e.dx})
    const t=Math.min(2,e.len*.4)
    if(t<.5)continue
    const a=line(t,-4),b=line(t,4),c=line(t+.32,4),d=line(t+.32,-4)
    tri('paint',a,b,c,.018,null,0xf7edd0);tri('paint',a,c,d,.018,null,0xf7edd0)
  }
  for(const {pos,uv,map,color} of rows.values()){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.computeVertexNormals();localSurface(g);mesh(g,{side:T.DoubleSide,map,color})
  }
  const batches=new Map(),detail=[]
  function add(shape,p,w,h,d,yaw,color){
    const key=shape+':'+Math.floor(p.x/144)+':'+Math.floor(p.z/144)
    if(!batches.has(key))batches.set(key,{shape,items:[]})
    const m=new T.Matrix4().makeRotationY(yaw).scale(new V(w,h,d)).setPosition(p)
    batches.get(key).items.push([m,color])
  }
  for(const n of ends){
    const e=n.edges[0],sign=n===e.u?-1:1,yaw=Math.atan2(e.dx,e.dz)
    const at=(x,y)=>new V(n.x+2.7*sign*e.dx+x*e.dz,y,n.z+2.7*sign*e.dz-x*e.dx)
    for(const x of [-3,3])add('box',at(x,.56),.22,1.3,.22,yaw,0x535e5a)
    for(let i=0;i<12;i++)add('box',at((i-5.5)*.72,.92),.72,.48,.21,yaw,i%2?0xef553e:0xf9efd9)
  }
  const kx=111195*Math.cos(lat*Math.PI/180)
  function clear(x,z,r){
    return !roads.some(e=>{
      const t=T.MathUtils.clamp((x-e.u.x)*e.dx+(z-e.u.z)*e.dz,0,e.len)
      return (x-e.u.x-e.dx*t)**2+(z-e.u.z-e.dz*t)**2<r*r
    })
  }
  const lots=[],walls=[],uv=[],colors=[],roofs=[],trim=[]
  for(const [id,coords] of mapOSM.blocks){
    const ring=[]
    for(let i=0;i<coords.length;i+=2)ring.push(new T.Vector2((coords[i]/1e7-lon)*kx,(lat-coords[i+1]/1e7)*111195))
    const b=new T.Box2().setFromPoints(ring),p=b.getCenter(new T.Vector2())
    if(clear(p.x,p.y,110)||!clear(p.x,p.y,7)||Math.abs(T.ShapeUtils.area(ring))<7)continue
    let blocked=false
    for(let i=0;i<ring.length;i++){
      const a=ring[i],q=ring[(i+1)%ring.length],count=Math.ceil(a.distanceTo(q)/2)
      for(let j=0;j<count&&!blocked;j++){
        const point=a.clone().lerp(q,j/count)
        if(!clear(point.x,point.y,7))blocked=true
      }
    }
    if(blocked)continue
    lots.push(b)
    const floors=Math.abs(T.ShapeUtils.area(ring))>250?3:1+id%2,h=floors*3.18
    const rgb=new T.Color([0xffedd2,0xffdaa4,0xfff6e1,0xffeee0][id%4])
    for(let i=0;i<ring.length;i++){
      const a=ring[i],q=ring[(i+1)%ring.length],w=Math.max(1,Math.round(a.distanceTo(q)/3.6))
      for(const [v,y,u] of [[a,0,0],[q,0,w],[q,h,w],[q,h,w],[a,h,0],[a,0,0]]){
        walls.push(v.x,y-.1,v.y);colors.push(rgb.r,rgb.g,rgb.b);uv.push(u,y/h*floors)
      }
    }
    if(floors<3)gableRoof(ring,h-.1,1.95,(a,b,c,wall)=>{
      for(const [p,y] of [a,b,c])(wall?trim:roofs).push(p.x,y,p.y)
    })
    else for(const tri of T.ShapeUtils.triangulateShape(ring,[]))for(const i of tri)roofs.push(ring[i].x,h-.1,ring[i].y)
  }
  for(const [arr,wall] of [[walls,true],[roofs,false],[trim,false]]){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(arr,3))
    if(wall){
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    }
    g.computeVertexNormals();localSurface(g)
    mesh(g,{side:T.DoubleSide,vertexColors:wall,map:wall?windowTexture():null,color:wall?0xffffff:arr===trim?0xffeed3:0xc34b2c})
  }
  // Reserve the entire junction and pavement width around every graph edge.
  const available=(x,z,r)=>clear(x,z,6.6+r)&&!lots.some(b=>x>b.min.x-r&&x<b.max.x+r&&z>b.min.y-r&&z<b.max.y+r)
  for(const e of roads)for(const side of [-1,1]){
    const yaw=Math.atan2(e.dx,e.dz)
    for(let i=4;i<e.len-4;i+=3){
      const x=e.u.x+e.dx*i+side*8.5*e.dz,z=e.u.z+e.dz*i-side*8.5*e.dx
      if(!available(x,z,1.65)||i%24===4)continue
      add('box',new V(x,.35,z),.9,.94,2.99,yaw,i%6===4?0x578437:0x608c41)
      add('box',new V(x-side*.46*e.dz,.46,z+side*.46*e.dx),.2,1.19,.2,yaw,0xa37b58)
    }
  }
  for(const e of roads)for(let i=0;i<e.len;i+=9){
    const k=(random()<.5?1:-1)*(10+random()*54)
    const x=e.u.x+e.dx*i+k*e.dz,z=e.u.z+e.dz*i-k*e.dx,h=5+random()*6
    if(!available(x,z,h*.32)||lots.some(b=>x>b.min.x-3&&x<b.max.x+3&&z>b.min.y-3&&z<b.max.y+3))continue
    add('box',new V(x,h*.23,z),.38,h*.5,.38,0,0x604739)
    for(let j=0;j<3;j++)add('ball',new V(x+(j-1)*h*.09,h*(.54+j*.137),z),h*.21,h*.239,h*.229,i+j,[0x417646,0x619744,0x94b54c][j])
    add('disk',new V(x,-.055,z),h*.29,1,h*.26,0,0x577a40)
  }
  for(const {shape:type,items} of batches.values()){
    const batch=new T.InstancedMesh(shapes[type],new T.MeshLambertMaterial({flatShading:true}),items.length)
    items.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,new T.Color(c))})
    batch.computeBoundingSphere()
    detail.push(batch)
    scene.add(batch)
  }
  let lastX=Infinity,lastZ=Infinity
  return p=>{
    if((p.x-lastX)**2+(p.z-lastZ)**2>40**2){
      lastX=p.x;lastZ=p.z
      for(const update of surfaces)update(p)
    }
    for(const b of detail)b.visible=b.boundingSphere.center.distanceToSquared(p)<(240+b.boundingSphere.radius)**2
  }
}
