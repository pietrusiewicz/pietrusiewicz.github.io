/* OSM Scene Kit: original procedural low-poly architecture, not photographs or surveyed facades.
   Footprints and dimensions remain the caller's OSM geometry; details are illustrative.
   Browser classic script and CommonJS test API. Three.js is supplied by the caller. */
(function(root,factory){const kit=factory();if(typeof module==='object'&&module.exports)module.exports=kit;else root.OSMSceneKit=kit})(globalThis,function(){
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const paints=[0xf1dfcb,0xe9e8d9,0xdfc79e,0xd6c6b7,0xdbe0d8,0xbfc6bf];
const tiles=[0x944c3b,0x6a5650,0xa35b45,0x606468,0x875041];
const number=v=>v!==null&&v!==''&&Number.isFinite(Number(v))&&Number(v)>0?Number(v):null;
function seedOf(v){if(Number.isSafeInteger(Number(v)))return Math.abs(Number(v));let h=2166136261;for(const c of String(v??'')){h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;}return h;}
function footprintArea(p){return Math.abs(p.reduce((v,a,i)=>{const b=p[(i+1)%p.length];return v+a[0]*b[1]-a[1]*b[0]},0)/2);}
// Do not infer surveyed roof forms, windows, levels or colors from a footprint.
function describeBuilding(input){
  const p=input.footprint,seed=seedOf(input.seed??input.id),kind=String(input.kind||input.tags?.building||'yes'),area=footprintArea(p);
  const utility=/garage|shed|barn|farm_auxiliary|industrial|warehouse|roof|outbuilding/.test(kind);
  const commercial=/retail|office|supermarket|service|commercial/.test(kind);
  const taggedLevels=number(input.levels??input.tags?.['building:levels']);
  const measured=number(input.heightMeters??input.tags?.height);
  const floors=clamp(Math.round(taggedLevels|| (measured?measured/3.2:utility?1:area>250?3:1+seed%2)),1,12);
  const height=measured||floors*3.1+(utility?.45:1.55);
  const heightSource=input.heightSource||(measured?'height':taggedLevels?'levels':'estimate');
  const taggedRoof=input.roof??input.tags?.['roof:shape'];
  const supported=['flat','gabled','hipped','pyramidal'].includes(taggedRoof);
  const form=supported?taggedRoof:(floors>=4||commercial?'flat':seed%3===0?'hipped':'gabled');
  const rise=form==='flat'||height<4?0:Math.min(height*.29,2.65);
  const turns=p.map((a,i)=>{const b=p[(i+1)%p.length],c=p[(i+2)%p.length];return (b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])});
  const convexQuad=p.length===4&&(turns.every(v=>v>0)||turns.every(v=>v<0));
  const renderedRoofForm=!rise?'flat':(form==='hipped'||form==='pyramidal')&&!convexQuad?'gabled':form;
  return {seed,kind,height,heightSource,floors,floorsSource:taggedLevels?'levels':'estimate',roofForm:form,renderedRoofForm,taggedRoof:taggedRoof||null,roofSource:supported?'roof:shape':'stylized',rise,eave:height-rise,wallColor:paints[seed%paints.length],roofColor:rise?tiles[seed%tiles.length]:0x777c79,utility,commercial,balconies:!utility&&!commercial&&floors>=3,appearance:'stylized'};
}
function createThree(T,document){
 if(!T||!document)throw new Error('Three.js and a canvas-capable document are required');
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
          if(mode===0&&floors>=3&&!ground&&i%2===0){
            const xx=center-w*.7,yy=y+row*.68,bw=w*1.4,bh=row*.16
            rect('#a79f8e',xx-2,yy+bh,bw+4,3);rect('#746e64',xx,yy,bw,2);rect('#a9a295',xx,yy+bh-2,bw,2)
            for(let xx2=xx;xx2<xx+bw;xx2+=4)rect('#77766a',xx2,yy,1.4,bh)
          }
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
  // 1024┬▓ atlas: mipmaps and anisotropy keep distant fa├žades stable.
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
      emit(p,q,facadeUV(levels,count,visualMode),floor/floors,(floor+levels)/floors,{levels,bays:count,mode:visualMode,floor})
    }
    used+=count
  }
}
// Real inset window holes in the wall mesh, not a second plane in front of it.
// A small per-building budget limits triangles; remaining windows keep their atlas.
function emitFacade(p,q,uv,lo,hi,paint,layout,ring,budget,emit){
  const coord=(x,y,d=0)=>p.clone().lerp(q,x).addScaledVector(inward,d);
  const v=(x,y,d=0)=>[coord(x,y,d),lo+y*(hi-lo),T.MathUtils.lerp(uv[0][0],uv[1][0],x),T.MathUtils.lerp(uv[0][1],uv[3][1],y)];
  const quad=(a,b,c,d,col,material)=>{emit(a,b,c,col,material);emit(a,c,d,col,material)};
  const wall=(x0,x1,y0,y1,depth=0,col=paint,mat='facade')=>{if(x1-x0>1e-6&&y1-y0>1e-6)quad(v(x0,y0,depth),v(x1,y0,depth),v(x1,y1,depth),v(x0,y1,depth),col,mat)};
  const edge=q.clone().sub(p),length=edge.length(),signed=T.ShapeUtils.area(ring),inward=new T.Vector2(-edge.y,edge.x).normalize().multiplyScalar(signed>=0?1:-1);
  const inside=v=>{let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a.y>v.y)!==(b.y>v.y)&&v.x<(b.x-a.x)*(v.y-a.y)/(b.y-a.y)+a.x)yes=!yes;}return yes};
  const {levels,bays,mode,floor}=layout;
  if(!budget.left||length<2.1||hi-lo<1.6||mode===2||floor>0){wall(0,1,0,1);return 0;}
  // Match the exact pixel coordinates of the existing atlas's lowest row.
  // Door and commercial shopfront stay flat: never claim surveyed openings.
  const size=192,row=(size-11-7)/levels,bay=size/bays,w=Math.min(bay*.57,row*.49),h=row*.48,atlasY=7+(levels-1)*row+row*.22;
  const y0=1-(atlasY+h)/size,y1=1-atlasY/size,holes=[];
  const candidates=Array.from({length:bays},(_,i)=>i).sort((a,b)=>Math.abs(a-(bays-1)/2)-Math.abs(b-(bays-1)/2));
  for(const i of candidates){
    if(!budget.left||holes.length>=2)break;
    if(mode===3||mode===1&&i===Math.floor((bays-1)/2))continue;
    const center=(i+.5)*bay,x0=(center-w/2)/size,x1=(center+w/2)/size;
    const depth=Math.min(.32,(x1-x0)*length*.29,(y1-y0)*(hi-lo)*.25);
    if(depth<.12||![x0,(x0+x1)/2,x1].every(x=>inside(coord(x,0,depth))))continue;
    holes.push({x0,x1,depth});budget.left--;
  }
  if(!holes.length){wall(0,1,0,1);return 0;}
  holes.sort((a,b)=>a.x0-b.x0);wall(0,1,0,y0);wall(0,1,y1,1);
  let cursor=0;
  for(const {x0,x1,depth} of holes){
    wall(cursor,x0,y0,y1);cursor=x1;
    const front=[v(x0,y0),v(x1,y0),v(x1,y1),v(x0,y1)],back=[v(x0,y0,depth),v(x1,y0,depth),v(x1,y1,depth),v(x0,y1,depth)];
    // Four actual reveal faces; the bottom is a light stone sill contained
    // within the mapped footprint. The glass sits behind the facade plane.
    quad(front[0],front[1],back[1],back[0],0xc8bda8,'plain');
    quad(front[1],front[2],back[2],back[1],0x99978c,'plain');
    quad(front[2],front[3],back[3],back[2],0x77796f,'plain');
    quad(front[3],front[0],back[0],back[3],0xaaa79a,'plain');
    wall(x0,x1,y0,y1,depth,0xe6e2d6,'facade');
    // Raised rear frame and mullion have thickness in depth, distinct from
    // the front wall; reuse the existing plain batch, no new material.
    const frame=Math.min(.065/length,(x1-x0)*.10),fh=Math.min(.065/(hi-lo),(y1-y0)*.10),fr=depth-.05;
    wall(x0,x0+frame,y0,y1,fr,0xe3e0d4,'plain');wall(x1-frame,x1,y0,y1,fr,0xe3e0d4,'plain');
    wall(x0+frame,x1-frame,y0,y0+fh,fr,0xcac9b9,'plain');wall(x0+frame,x1-frame,y1-fh,y1,fr,0xe3e0d4,'plain');
    const mid=(x0+x1)/2;wall(mid-frame*.5,mid+frame*.5,y0+fh,y1-fh,fr,0xe0ded2,'plain');
  }
  wall(cursor,1,y0,y1);return holes.length;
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

 // Emit original geometry into caller-owned batching; no scene or game coupling.
 // Vertices [Vector2(x,z), y, u, v], category facade/roof/plain.
 function emitBuilding(input,emit){
  const desc=describeBuilding(input),base=Number(input.baseY)||0,ring=input.footprint.map(([x,z])=>new T.Vector2(x,z));
  const edges=ring.map((a,i)=>({a,b:ring[(i+1)%ring.length],length:a.distanceTo(ring[(i+1)%ring.length])})).filter(e=>e.length>.05);
  if(edges.length<3||footprintArea(input.footprint)<.01)return desc;
  const entry=edges.reduce((best,e)=>e.length>best.length?e:best,edges[0]);const budget={left:8};
  const eave=base+desc.eave,sill=base+Math.min(.12,desc.eave*.09),trim=Math.min(.15,desc.eave*.08);
  const v=(p,y,uv=[0,0])=>[p,y,...uv];
  const quad=(a,b,c,d,col,material)=>{emit(a,b,c,col,material);emit(a,c,d,col,material);};
  for(const edge of edges){const {a,b,length}=edge;
    quad(v(a,base),v(b,base),v(b,sill),v(a,sill),0x8c877d,'plain');
    const mode=desc.utility?2:desc.commercial?3:edge===entry?1:0;
    facadePanels(a,b,length,desc.floors,mode,(p,q,uv,low,high,layout)=>{const lo=T.MathUtils.lerp(sill,eave-trim,low),hi=T.MathUtils.lerp(sill,eave-trim,high);emitFacade(p,q,uv,lo,hi,desc.wallColor,layout,ring,budget,emit)});
    quad(v(a,eave-trim),v(b,eave-trim),v(b,eave),v(a,eave),0xb1a99c,'plain');
  }
  const rv=([p,y])=>v(p,y,[p.x/4,p.y/4]),faces=[];
  if(desc.rise){buildingRoof(ring,eave,desc.rise,desc.renderedRoofForm,(a,b,c,wall)=>{if(wall)emit(a,b,c,desc.wallColor,'plain');else{faces.push([a,b,c]);emit(rv(a),rv(b),rv(c),desc.roofColor,'roof')}});if(!desc.utility&&!desc.commercial&&desc.seed%3===0)roofChimney(ring,faces,base+desc.height,(a,b,c,col)=>emit(a,b,c,col,'plain'));}
  else for(const face of T.ShapeUtils.triangulateShape(ring,[]))emit(...face.map(i=>rv([ring[i],eave])),desc.roofColor,'roof');
  return desc;
 }
 return {facadeTexture,facadeUV,facadePanels,emitFacade,buildingRoofTexture,gableRoof,buildingRoof,roofChimney,emitBuilding};
}
return Object.freeze({describeBuilding,footprintArea,createThree});
});