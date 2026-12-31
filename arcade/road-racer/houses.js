// OSM plan in the road's tangent plane. Architectural details are illustrative.
function blockedByHouse(p,r){
  return buildings.some(b=>p.x>b.minX-r&&p.x<b.maxX+r&&p.z>b.minZ-r&&p.z<b.maxZ+r)
}
// Small original façade atlas, not imagery of the actual buildings. Each tile
// paints an entire elevation, so entrances, windows and plinths cost no geometry.
let facadeAtlas,roofAtlas
function facadeTexture(){
  if(facadeAtlas)return facadeAtlas
  const c=document.createElement('canvas'),size=192,pixels=128
  c.width=c.height=pixels*8
  const g=c.getContext('2d')
  let seed=2179
  const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647}
  const rect=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
  function windowAt(x,y,w,h,mode){
    rect('#bcb7aa',x-3,y-3,w+6,h+7)
    rect('#eeeae0',x-3,y-3,w+6,h+6)
    rect('#263b43',x,y,w,h)
    const glass=g.createLinearGradient(x,y,x+w,y+h)
    glass.addColorStop(0,'#a4bac0');glass.addColorStop(.42,'#607d89');glass.addColorStop(1,'#334951')
    rect(glass,x+2,y+2,w-4,h-4)
    if(mode%2===0)rect('#dcd8c7',x+2,y+3,w*.22,h-5)
    rect('#dce2dd',x+w*.48,y+1,3,h-2)
    if(mode%3!==1)rect('#dce2dd',x+1,y+h*.38,w-2,2)
    rect('#ece7dc',x-5,y+h+1,w+10,3)
    rect('#a9a49a',x-4,y+h+4,w+8,2)
  }
  for(let mode=0;mode<4;mode++)for(let floors=1;floors<=4;floors++)for(let bays=1;bays<=4;bays++){
    const tile=(mode*4+floors-1)*4+bays-1
    g.save();g.translate((tile%8)*pixels,Math.floor(tile/8)*pixels);g.scale(pixels/size,pixels/size)
    rect('#f1eee5',0,0,size,size)
    for(let i=0;i<430;i++){
      const n=rand(),x=rand()*size,y=rand()*size
      rect(n>.5?'#b8b4a31b':'#ffffff35',x,y,1+rand()*5,1+rand()*2)
    }
    const base=11,eaves=7,row=(size-base-eaves)/floors,bay=size/bays
    rect('#e2ddd0',0,0,size,3);rect('#c4beb0',0,4,size,3)
    for(const x of [0,size-5]){rect('#ded9ca',x,eaves,5,size-base-eaves);for(let y=eaves+13;y<size-base;y+=14)rect('#bdb7aa',x,y,5,1)}
    rect('#9c978a',0,size-base,size,base)
    for(let y=size-base+4;y<size;y+=4){
      rect('#7e807a',0,y,size,1)
      for(let x=(y%8===0?10:0);x<size;x+=22)rect('#777b75',x,y-3,1,3)
    }
    for(let floor=0;floor<floors;floor++){
      const y=eaves+floor*row,ground=floor===floors-1
      if(floor>0)rect('#d8d2c2',0,y-1,size,2)
      for(let i=0;i<bays;i++){
        const center=(i+.5)*bay,w=Math.min(bay*.57,row*.49),h=row*.48
        const door=mode===1&&ground&&i===Math.floor((bays-1)/2)
        if(door){
          const dw=Math.min(bay*.51,row*.39),dh=row*.78,dx=center-dw/2,dy=size-base-dh
          rect('#bcb6a6',dx-4,dy-4,dw+8,dh+4)
          rect('#d9d4c7',dx-2,dy-2,dw+4,dh+2)
          rect('#614f45',dx,dy,dw,dh)
          rect('#789098',dx+3,dy+4,dw-6,dh*.34)
          rect('#a28f72',dx+3,dy+dh*.53,dw-6,dh*.38)
          rect('#302a25',dx+dw-5,dy+dh*.52,3,2)
          rect('#c5c0b3',dx-5,size-base,dw+10,3)
        }else if(mode===2){
          // Small ancillary/outbuilding elevation: one shutter, small vents.
          if(ground&&i===Math.floor((bays-1)/2)){
            const dw=bay*.76,dh=row*.68,dx=center-dw/2,dy=size-base-dh
            rect('#b8b1a1',dx-3,dy-3,dw+6,dh+3);rect('#75817c',dx,dy,dw,dh)
            for(let yy=dy+4;yy<size-base;yy+=5)rect('#58625f',dx+1,yy,dw-2,1)
          }else if(floor===0)windowAt(center-w*.22,y+row*.36,w*.44,h*.48,i+floor)
        }else if(mode===3&&ground){
          // Stylized commercial glazing and fascia, without invented brands.
          const ww=bay*.81,hh=row*.56,xx=center-ww/2,yy=size-base-hh
          rect('#8c948d',xx-2,yy-2,ww+4,hh+2);rect('#263e43',xx,yy,ww,hh)
          rect('#7f9fa6',xx+2,yy+2,ww-4,hh*.55);rect('#b9c9c8',xx+ww*.48,yy,2,hh)
          rect('#6e7264',xx-3,yy-9,ww+6,7);rect('#b2a58c',xx-3,yy-9,ww+6,2)
        }else{
          windowAt(center-w/2,y+row*.22,w,h,i+floor+bays)
          if(mode===0&&bays%2===0&&i%2===0){
            const sw=Math.min(9,w*.21)
            for(const xx of [center-w/2-sw-4,center+w/2+4]){
              rect('#899087',xx,y+row*.22,sw,h)
              for(let yy=y+row*.22+4;yy<y+row*.22+h;yy+=5)rect('#696f67',xx+1,yy,sw-2,1)
            }
          }
        }
      }
    }
    g.restore()
  }
  facadeAtlas=new T.CanvasTexture(c)
  facadeAtlas.colorSpace=T.SRGBColorSpace;facadeAtlas.anisotropy=4
  // 1024² atlas: mipmaps and anisotropy keep distant façades stable.
  // Shared plaster edge colors limit cross-tile bleed.
  return facadeAtlas
}
// Four corners in bottom-left, bottom-right, top-right, top-left order.
function facadeUV(floors,bays,mode){
  const tile=(mode*4+Math.max(1,Math.min(4,floors))-1)*4+Math.max(1,Math.min(4,bays))-1
  const x=tile%8,y=Math.floor(tile/8),pad=1/(128*8)
  const l=x/8+pad,r=(x+1)/8-pad,t=1-y/8-pad,b=1-(y+1)/8+pad
  return [[l,b],[r,b],[r,t],[l,t]]
}
function facadePanels(a,b,length,floors,mode,emit){
  // Wide elevations are divided by whole bays, not by arbitrary UV stretch.
  const bays=Math.max(1,Math.round(length/(mode===2?4.8:3.2)))
  const panels=Math.ceil(bays/4)
  for(let k=0,used=0;k<panels;k++){
    const count=Math.ceil((bays-used)/(panels-k))
    const p=a.clone().lerp(b,used/bays),q=a.clone().lerp(b,(used+count)/bays)
    const faceMode=mode===1&&k!==Math.floor(panels/2)?0:mode
    for(let floor=0;floor<floors;floor+=4){
      const levels=Math.min(4,floors-floor)
      const visualMode=floor>0&&(faceMode===1||faceMode===3)?0:faceMode
      emit(p,q,facadeUV(levels,count,visualMode),floor/floors,(floor+levels)/floors)
    }
    used+=count
  }
}
function buildingRoofTexture(){
  if(roofAtlas)return roofAtlas
  const c=document.createElement('canvas');c.width=c.height=256
  const g=c.getContext('2d')
  g.fillStyle='#ded9cf';g.fillRect(0,0,256,256)
  let seed=438
  for(let y=0;y<256;y+=16)for(let x=-16;x<256;x+=32){
    const u=x+(y%32?16:0)
    seed=seed*16807%2147483647
    g.fillStyle=['#c2bcb2','#c9c3ba','#d2cbc1','#d9d3c9'][seed%4]
    g.fillRect(u,y,31,16);g.fillStyle='#8c8984';g.fillRect(u,y+15,31,1)
    g.fillStyle='#efebe2';g.fillRect(u+1,y+1,28,2)
  }
  roofAtlas=new T.CanvasTexture(c);roofAtlas.colorSpace=T.SRGBColorSpace
  roofAtlas.wrapS=roofAtlas.wrapT=T.RepeatWrapping;roofAtlas.anisotropy=4
  return roofAtlas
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
// Convex four-sided footprints may have a hipped roof; irregular plans retain
// the existing ridge triangulator so no overhang escapes an OSM outline.
function buildingRoof(ring,eave,rise,form,emit){
  if(form!=='hipped'&&form!=='pyramidal'||ring.length!==4)return gableRoof(ring,eave,rise,emit)
  const turns=ring.map((p,i)=>{
    const q=ring[(i+1)%4],r=ring[(i+2)%4]
    return (q.x-p.x)*(r.y-q.y)-(q.y-p.y)*(r.x-q.x)
  })
  if(!turns.every(x=>x>0)&&!turns.every(x=>x<0))return gableRoof(ring,eave,rise,emit)
  let start=0
  if(ring[0].distanceTo(ring[1])+ring[2].distanceTo(ring[3])<ring[1].distanceTo(ring[2])+ring[3].distanceTo(ring[0]))start=1
  const [a,b,c,d]=Array.from({length:4},(_,i)=>ring[(i+start)%4])
  const m=a.clone().lerp(d,.5),n=b.clone().lerp(c,.5)
  const inset=form==='pyramidal'?.5:Math.min(.5,(a.distanceTo(d)+b.distanceTo(c))/4/Math.max(.1,m.distanceTo(n)))
  const p=m.clone().lerp(n,inset),q=n.clone().lerp(m,inset)
  const A=[a,eave],B=[b,eave],C=[c,eave],D=[d,eave],P=[p,eave+rise],Q=[q,eave+rise]
  emit(A,B,P,false);if(p.distanceTo(q)>.001)emit(B,Q,P,false)
  emit(B,C,Q,false);emit(C,D,Q,false);if(p.distanceTo(q)>.001)emit(D,P,Q,false);emit(D,A,P,false)
}
// Small masonry chimney within a roof plane. It is an illustrative detail,
// never extends outside the mapped footprint or above the existing roof peak.
function roofChimney(ring,faces,peak,emit){
  let best=null,area=0
  for(const tri of faces){
    const points=tri.map(v=>v[0]),measure=Math.abs(T.ShapeUtils.area(points))
    if(measure>area){area=measure;best=tri}
  }
  if(!best||area<5)return
  const p=best[0][0].clone().add(best[1][0]).add(best[2][0]).multiplyScalar(1/3)
  const y=best.reduce((sum,v)=>sum+v[1],0)/3,top=Math.min(peak,y+.9)
  if(top-y<.48)return
  const distance=(a,b)=>{
    const d=b.clone().sub(a),t=T.MathUtils.clamp(p.clone().sub(a).dot(d)/Math.max(.00001,d.lengthSq()),0,1)
    return p.distanceTo(a.clone().addScaledVector(d,t))
  }
  if(ring.some((a,i)=>distance(a,ring[(i+1)%ring.length])<.7))return
  const shape=[[-.28,-.35],[.28,-.35],[.28,.35],[-.28,.35]].map(([x,z])=>p.clone().add(new T.Vector2(x,z)))
  for(let i=0;i<4;i++){
    const a=shape[i],b=shape[(i+1)%4]
    emit([a,y-.38],[b,y-.38],[b,top],0x8e5840)
    emit([a,y-.38],[b,top],[a,top],0x8e5840)
  }
  emit([shape[0],top],[shape[1],top],[shape[2],top],0x5c554b)
  emit([shape[0],top],[shape[2],top],[shape[3],top],0x5c554b)
}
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
    const tile=[0x944c3b,0x6a5650,0xa35b45,0x606468,0x875041][id%5]
    const paint=[0xf1dfcb,0xe9e8d9,0xdfc79e,0xd6c6b7,0xdbe0d8,0xbfc6bf][id%6]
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
    const entry=edges.reduce((best,e)=>e.length>best.length?e:best,edges[0])
    const commercial=/retail|office|supermarket|service/.test(type)
    for(const edge of edges){
      const {a,b,length}=edge
      const sill=base+.12
      quad([a,bottom],[b,bottom],[b,sill],[a,sill],0x8c877d)
      const mode=utility||type==='outbuilding'?2:commercial?3:edge===entry?1:0
      facadePanels(a,b,length,floors,mode,(p,q,uv,low,high)=>{
        const bottomY=T.MathUtils.lerp(sill,eave-.15,low),topY=T.MathUtils.lerp(sill,eave-.15,high)
        quad([p,bottomY,...uv[0]],[q,bottomY,...uv[1]],[q,topY,...uv[2]],[p,topY,...uv[3]],paint,'facade')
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
