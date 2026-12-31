// Distances stay in the original horizontal spline metric, heights in metres.
function elevationModel(data,maxDistance=lengthM){
  const values=data.raw.map(h=>h/10)
  // OSM bridge 310511447 (4084–4147 m). The DTM dips to water below
  // the deck. Connect the two approaches, preserving raw observations.
  for(let i=409;i<415;i++)values[i]=values[408]+(values[415]-values[408])*(i-408)/7
  const get=(a,i)=>a[Math.max(0,Math.min(i,a.length-1))]
  const smooth=values.map((v,i)=>(get(values,i-1)+2*v+get(values,i+1))/4)
  function height(d){
    const t=Math.max(0,Math.min(d,maxDistance))/10,i=Math.floor(t),u=t-i
    const a=get(smooth,i),b=get(smooth,i+1)
    const m=(b-get(smooth,i-1))/2,n=(get(smooth,i+2)-a)/2
    return a+(m+((3*(b-a)-2*m-n)+(2*(a-b)+m+n)*u)*u)*u
  }
  function side(d,offset){
    const t=Math.max(0,Math.min(d,maxDistance))/50,i=Math.floor(t)
    const column=offset<0?0:1
    function sample(k){
      const j=k*4+column
      return (get(data.sides,j+i*4)*(1-t+i)+get(data.sides,j+(i+1)*4)*(t-i))/10
    }
    const a=sample(0),b=sample(1)
    const x=Math.abs(offset)
    return x<35?height(d)+(a-height(d))*Math.max(0,(x-8)/27):a+(b-a)*Math.min(1,(x-35)/70)
  }
  return {height,side}
}

// A single world-space lattice avoids folds where tight bends meet.
// A vertex belongs to the nearest centreline sample, refined along its tangent.
function makeLand(){
  // Swiecajty, OSM relation 74492. Intersect the actual shoreline
  // with the DTM and use the local water observations near Ogonki.
  const rings=mapOSM.shore.map(part=>part.map(([x,y])=>new T.Vector2(
    (x-lon)*111195*Math.cos(lat*Math.PI/180),(lat-y)*111195)))
  const hasWater=(x,z)=>{
    let inside=false
    for(const ring of rings){
      let a=ring.at(-1)
      for(const b of ring){
        if((a.y>z)!==(b.y>z)&&x<a.x+(b.x-a.x)*(z-a.y)/(b.y-a.y))inside=!inside
        a=b
      }
    }
    return inside
  }
  const waterLine=115.9-120
  const shoreGeometry=new T.BufferGeometry(),vertices=[],tex=[]
  const flat=rings.flat()
  for(const tri of T.ShapeUtils.triangulateShape(rings[0],rings.slice(1))){
    for(const i of tri){
      const p=flat[i]
      vertices.push(p.x,waterLine,p.y)
      tex.push(p.x/100,p.y/12)
    }
  }
  shoreGeometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  shoreGeometry.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  shoreGeometry.computeVertexNormals()
  clusters.push({batch:mesh(shoreGeometry,{map:paints.lake,side:T.DoubleSide}),center:localDistance(4200),extent:1400})
  const nodes=new Map(),key=(x,z)=>x*65536+z
  for(let i=0;i<samples.length;i+=10){
    const {p}=samples[i],cx=Math.round(p.x/10),cz=Math.round(p.z/10)
    for(let x=cx-16;x<=cx+16;x++)for(let z=cz-16;z<=cz+16;z++){
      const dx=x*10-p.x,dz=z*10-p.z,d2=dx*dx+dz*dz
      if(d2>160*160)continue
      const k=key(x,z),old=nodes.get(k)
      if(!old)nodes.set(k,{x,z,d2,i})
      else if(d2<old.d2){old.i=i;old.d2=d2}
    }
  }
  for(const n of nodes.values()){
    const {p,f,r}=samples[n.i],dx=n.x*10-p.x,dz=n.z*10-p.z
    const d=n.i-40+dx*f.x+dz*f.z,offset=dx*r.x+dz*r.z
    const dist=Math.sqrt(n.d2),kind=landscape(d,Math.sign(offset))
    const ref=referenceDistance(d),lakeside=ref>3300&&ref<5400&&offset*corridorDirection>0
    n.kind=dist<15||lakeside?'grass':shore(kind)?'lake':kind==='farmland'?'crop':'grass'
    const side=relief.side(d,offset)
    const h=relief.height(d)
    const wet=lakeside&&hasWater(n.x*10,n.z*10)
    const target=wet?115.9:side
    n.y=h-120-.36+(target-h)*T.MathUtils.smoothstep(dist,20,40)
    if(wet&&dist>20)n.y=waterLine-.5
    n.d=d
  }
  const batches=new Map()
  for(const {x,z,d,kind} of nodes.values()){
    const a=nodes.get(key(x,z)),b=nodes.get(key(x+1,z)),c=nodes.get(key(x,z+1)),e=nodes.get(key(x+1,z+1))
    if(!b||!c||!e)continue
    const block=Math.floor(d/256),id=block+kind
    if(!batches.has(id))batches.set(id,{pos:[],uv:[],kind,center:block*256+128})
    const part=batches.get(id)
    for(const n of [a,c,b,c,e,b]){
      part.pos.push(n.x*10,n.y,n.z*10)
      part.uv.push(n.x/(kind==='grass'?1.5:12),n.z/1.5)
    }
  }
  for(const {pos,uv,kind,center} of batches.values()){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals()
    const batch=mesh(g,{map:paints[kind]||grass,color:kind==='crop'?0xd4b85c:0xffffff})
    clusters.push({batch,center,extent:730})
  }
  // Sample the identical triangle that the renderer uses.
  return (x,z)=>{
    const i=Math.floor(x/10),j=Math.floor(z/10),u=x/10-i,v=z/10-j
    const a=nodes.get(key(i,j)),b=nodes.get(key(i+1,j)),c=nodes.get(key(i,j+1)),e=nodes.get(key(i+1,j+1))
    if(!a||!b||!c||!e)return null
    return u+v<=1?a.y*(1-u-v)+b.y*u+c.y*v:e.y*(u+v-1)+b.y*(1-v)+c.y*(1-u)
  }
}
