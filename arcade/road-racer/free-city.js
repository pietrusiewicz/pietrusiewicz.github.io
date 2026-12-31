// Original, periodic surface grain. The independent random stream avoids
// changing the distribution of existing scenery when a material is updated.
function freeSurface(kind){
  const c=document.createElement('canvas'),n=512
  c.width=c.height=n
  const g=c.getContext('2d'),im=g.createImageData(n,n)
  let state=8721
  const rand=()=>{state=state*16807%2147483647;return state/2147483647}
  const coarse=Array.from({length:64},rand)
  const fine=Array.from({length:1024},rand)
  function noise(x,z,grid,k){
    const u=x*k/n,v=z*k/n,i=Math.floor(u),j=Math.floor(v)
    const a=u-i,b=v-j,blend=(a,b,t)=>a+(b-a)*t*t*(3-2*t)
    const at=(x,z)=>grid[((z+k)%k)*k+(x+k)%k]
    return blend(blend(at(i,j),at(i+1,j),a),blend(at(i,j+1),at(i+1,j+1),a),b)-.5
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const patch=noise(x,y,coarse,8),grain=noise(x,y,fine,32),speck=rand()-.5
    let rgb,d
    if(kind==='road'){
      rgb=[73,77,79];d=patch*10+grain*14+speck*30
      if(speck>.435)d+=18
    }else if(kind==='grass'){
      rgb=[91,127,63];d=patch*40+grain*25+speck*25
    }else if(kind==='walk'){
      rgb=[164,158,143];d=patch*11+grain*8+speck*10
      const row=Math.floor(y/32),sx=(x+16*(row%2))%32
      if(y%32<2||sx<2)d-=32
    }else{
      rgb=[193,186,174];d=patch*13+grain*9+speck*11
      if(y%32<2)d-=25
      if(x%64<2)d-=10
    }
    const i=4*(y*n+x)
    for(let k=0;k<3;k++)im.data[i+k]=rgb[k]+d
    im.data[i+3]=255
  }
  g.putImageData(im,0,0)
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}
function buildFreeCity(net,reuse=null){
  const roads=[...net.roads],ends=[...net.nodes].filter(n=>n.edges.length===1)
  const grassTile=reuse?.grassTile||freeSurface('grass')
  grassTile.repeat.set(400,400);grassTile.needsUpdate=true
  const roadTile=reuse?.roadTile||freeSurface('road'),walkTile=reuse?.walkTile||freeSurface('walk'),roofTile=buildingRoofTexture()
  const grid=window.driveDEM?.grid
  if(!grid){
    const base=mesh(new T.PlaneGeometry(3600,3600),{map:grassTile})
    base.rotation.x=-Math.PI/2;base.position.y=-.065;if(net.nodes.size){let x=0,z=0;for(const n of net.nodes){x+=n.x;z+=n.z}base.position.x=x/net.nodes.size;base.position.z=z/net.nodes.size}
  }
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
    if(grid){
      grid.drapeTriangle([a.x,a.z],[b.x,b.z],[c.x,c.z],(...vertices)=>{
        for(const [x,h,z] of vertices){part.pos.push(x,h+y,z);part.uv.push(x/9,z/9)}
      })
      return
    }
    for(const p of [a,b,c]){
      part.pos.push(p.x,y,p.z)
      part.uv.push(p.x/9,p.z/9)
    }
  }
  for(const [key,r,y,map,color] of [['walk',6.55,-.045,walkTile,0xffffff],['curb',4.88,-.02,null,0xaaa99e],['lane',net.lane,0,roadTile,0xffffff]]){
    for(const e of roads){
      const offset=(p,k)=>({x:p.x-e.dz*k,z:p.z+e.dx*k})
      const a=offset(e.u,-r),b=offset(e.v,-r),c=offset(e.v,r),d=offset(e.u,r)
      tri(key,a,b,c,y,map,color);tri(key,c,d,a,y,map,color)
      if(key!=='lane')continue
      const start=e.u.edges.length!==2?7:0,end=e.v.edges.length!==2?7:0
      const point=(dt,k)=>offset({x:e.u.x+e.dx*dt,z:e.u.z+e.dz*dt},k)
      const stripe=(a,b,c)=>tri('paint',a,b,c,.014,null,0xf7edd0)
      // Edge lines are stylized lane delineation, not survey data: never
      // run them across junctions or across the drivability boundaries.
      if(e.len>start+end+2)for(const side of [-1,1]){
        const a=side*(r-.48),b=a+side*.12,j=e.len-end
        stripe(point(start,a),point(j,a),point(j,b))
        stripe(point(j,b),point(start,b),point(start,a))
      }
      for(let t=start;t<e.len-end-1;t+=8){
        const j=Math.min(e.len-end,t+3)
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
  for(const [key,{pos,uv,map,color}] of rows){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.computeVertexNormals();localSurface(g);const surface=mesh(g,{side:T.DoubleSide,map,color});if(grid&&key==='lane')surface.name='online-road'
  }
  const batches=new Map(),detail=[]
  function add(shape,p,w,h,d,yaw,color){
    if(grid){
      if(shape==='disk')return
      p.y+=grid.sample(p.x,p.z)
    }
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
  const lots=[],walls=[],uv=[],colors=[],roofs=[],trim=[],roofUV=[],roofColors=[],trimColors=[]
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
    const levels=grid?ring.map(p=>grid.sample(p.x,p.y)):[0]
    const bottom=Math.min(...levels),baseY=Math.max(...levels)
    const starts=[walls.length,roofs.length,trim.length]
    lots.push(b)
    if(net.catLots)net.catLots.push({ring,b})
    // No height/type metadata exists in these city extracts. This is a
    // plausible architectural silhouette; OSM footprint coordinates stay exact.
    const area=Math.abs(T.ShapeUtils.area(ring)),utility=area<36
    const floors=utility?1:area>250?3:1+id%2,h=utility?2.65:floors*3.18
    const style=OSMSceneKit.describeBuilding({id,footprint:ring.map(p=>[p.x,p.y]),heightMeters:h,heightSource:"estimate",levels:floors,kind:utility?"garage":"yes",roof:floors<3&&(!utility||id%3!==0)?(id%3===0?"hipped":"gabled"):"flat"})
    const rgb=new T.Color(style.wallColor),roofColor=new T.Color(style.roofColor)
    const roofVertex=(p,y)=>{roofs.push(p.x,y,p.y);roofUV.push(p.x/4,p.y/4);roofColors.push(roofColor.r,roofColor.g,roofColor.b)}
    const edges=ring.map((a,i)=>({a,q:ring[(i+1)%ring.length],length:a.distanceTo(ring[(i+1)%ring.length])}))
    const entrance=edges.reduce((best,e)=>e.length>best.length?e:best,edges[0]),windowBudget={left:8}
    for(const edge of edges){
      const {a,q,length}=edge
      if(length<.1)continue
      const mode=utility?2:edge===entrance?1:0
      facadePanels(a,q,length,floors,mode,(p,b,tex,low,high,layout)=>{
        emitFacade(p,b,tex,low*h-.1,high*h-.1,style.wallColor,layout,ring,windowBudget,(a,b,c,color,category)=>{
          const paint=new T.Color(color)
          for(const [v,y,u=0,w=0] of [a,b,c]){
            if(category==='facade'){walls.push(v.x,y,v.y);colors.push(paint.r,paint.g,paint.b);uv.push(u,w)}
            else {trim.push(v.x,y,v.y);trimColors.push(paint.r,paint.g,paint.b)}
          }
        })
      })
    }
    const width=Math.min(b.max.x-b.min.x,b.max.y-b.min.y)
    const rise=Math.min(utility?.85:2.55,Math.max(.7,width*.23))
    if(floors<3&&(!utility||id%3!==0)){
      const faces=[]
      buildingRoof(ring,h-.1,rise,id%3===0?'hipped':'gabled',(a,b,c,wall)=>{
        if(!wall)faces.push([a,b,c])
        for(const [p,y] of [a,b,c]){
          if(wall){trim.push(p.x,y,p.y);trimColors.push(rgb.r,rgb.g,rgb.b)}else roofVertex(p,y)
        }
      })
      if(!utility&&id%3===0)roofChimney(ring,faces,h-.1+rise,(a,b,c,col)=>{
        const color=new T.Color(col)
        for(const [p,y] of [a,b,c]){trim.push(p.x,y,p.y);trimColors.push(color.r,color.g,color.b)}
      })
    }
    else for(const tri of T.ShapeUtils.triangulateShape(ring,[]))for(const i of tri)roofVertex(ring[i],h-.1)
    // Keep façades vertical and extend foundations below the lowest footprint corner.
    if(grid)[walls,roofs,trim].forEach((arr,k)=>{
      for(let i=starts[k]+1;i<arr.length;i+=3)arr[i]+=k===0&&arr[i]<0?bottom-.15:baseY
    })
  }
  for(const [arr,wall] of [[walls,true],[roofs,false],[trim,false]]){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(arr,3))
    if(wall){
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    }else{
      g.setAttribute('color',new T.Float32BufferAttribute(arr===roofs?roofColors:trimColors,3))
      if(arr===roofs)g.setAttribute('uv',new T.Float32BufferAttribute(roofUV,2))
    }
    g.computeVertexNormals();localSurface(g)
    mesh(g,{side:T.DoubleSide,vertexColors:true,map:wall?facadeTexture():arr===roofs?roofTile:null,color:0xffffff})
  }
  // Reserve the entire junction and pavement width around every graph edge.
  const available=(x,z,r)=>clear(x,z,6.6+r)&&!lots.some(b=>x>b.min.x-r&&x<b.max.x+r&&z>b.min.y-r&&z<b.max.y+r)
  for(const e of roads)for(const side of [-1,1]){
    const yaw=Math.atan2(e.dx,e.dz)
    for(let i=4;i<e.len-4;i+=3){
      const x=e.u.x+e.dx*i+side*8.5*e.dz,z=e.u.z+e.dz*i-side*8.5*e.dx
      if(!available(x,z,1.65)||i%24===4)continue
      add('box',new V(x,.35,z),.9,.94,2.99,yaw,i%6===4?0x496a36:0x5c773c)
      add('box',new V(x-side*.46*e.dz,.46,z+side*.46*e.dx),.2,1.19,.2,yaw,0x837760)
    }
  }
  for(const e of roads)for(let i=0;i<e.len;i+=9){
    const k=(random()<.5?1:-1)*(10+random()*54)
    const x=e.u.x+e.dx*i+k*e.dz,z=e.u.z+e.dz*i-k*e.dx,h=5+random()*6
    if(!available(x,z,h*.32)||lots.some(b=>x>b.min.x-3&&x<b.max.x+3&&z>b.min.y-3&&z<b.max.y+3))continue
    const birch=(Math.floor(x+z)&3)===0
    const yaw= i*.37
    add('box',new V(x,h*.25,z),h*.037,h*.55,h*.036,yaw,birch?0xc2b7a3:0x655141)
    for(let j=0;j<3;j++){
      const a=yaw+j*Math.PI*2/3,k=j===1?.035:.14
      add('ball',new V(x+Math.cos(a)*h*k,h*(j===1?.76:.59),z+Math.sin(a)*h*k),
        h*.26,h*(birch?.31:.24),h*.25,yaw+j,birch?[0x537a39,0x829e4a,0x638d41][j]:[0x315e37,0x587e3b,0x3e713e][j])
    }
    add('disk',new V(x+.7,-.055,z+.3),h*.37,1,h*.29,yaw,0x506f37)
  }
  for(const {shape:type,items} of batches.values()){
    const batch=new T.InstancedMesh(shapes[type],new T.MeshLambertMaterial({flatShading:true}),items.length)
    items.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,new T.Color(c))})
    batch.computeBoundingSphere()
    detail.push(batch)
    scene.add(batch)
  }
  let lastX=Infinity,lastZ=Infinity
  const cull=p=>{
    if((p.x-lastX)**2+(p.z-lastZ)**2>40**2){
      lastX=p.x;lastZ=p.z
      for(const update of surfaces)update(p)
    }
    for(const b of detail)b.visible=b.boundingSphere.center.distanceToSquared(p)<(240+b.boundingSphere.radius)**2
  }
  cull.textures={grassTile,roadTile,walkTile};cull.dispose=()=>[grassTile,roadTile,walkTile].forEach(t=>t.dispose());return cull
}
