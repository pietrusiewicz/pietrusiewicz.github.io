"use strict";
window.HolidayMap=(()=>{
 const map=window.HOLIDAY_OSM, [left,right,top,bottom]=map.bounds;
 const points=map.points.map(p=>({id:p.id,name:p.name,x:p.p[0],z:p.p[1],color:p.id==="return"?0xe38942:0xf9cf71}));
 const boundsFor=p=>[Math.min(...p.map(v=>v[0])),Math.max(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[1]))];
 const kit=OSMSceneKit.createThree(THREE,document),terrain=TerrainGrid.create(window.HOLIDAY_ELEVATION);
 const polygons=[...map.buildings,...map.water].map(o=>({...o,b:boundsFor(o.p)}));
 function inside(x,z,p){let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
 function blocked(x,z,r=.38){if(x<left+r||x>right-r||z<top+r||z>bottom-r)return true;return polygons.some(o=>x>=o.b[0]-r&&x<=o.b[1]+r&&z>=o.b[2]-r&&z<=o.b[3]+r&&[[0,0],[r,0],[-r,0],[0,r],[0,-r]].some(([dx,dz])=>inside(x+dx,z+dz,o.p)));}
 function move(x,z,dx,dz){let n=x,m=z;const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.4));for(let i=0;i<steps;i++){const a=n+dx/steps,b=m+dz/steps;if(!blocked(a,b)){n=a;m=b;}else{if(!blocked(a,m))n=a;if(!blocked(n,b))m=b;}}return [n,m];}
 function cameraDistance(x,z,fx,fz,dist){for(let d=.65;d<=dist;d+=.65)if(blocked(x-fx*d,z-fz*d,.12))return Math.max(.25,d-.65);return dist;}
 // Batch static geometry with vertex colors: no per-building draw-call explosion.
 function renderChunk(scene,chunk,junctions){
  const pos=[],norm=[],colors=[];
  function append(geom,color,roof){
   const g=geom.index?geom.toNonIndexed():geom;const p=g.attributes.position,n=g.attributes.normal;const c=new THREE.Color(color),r=new THREE.Color(roof??color);
   for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));norm.push(n.getX(i),n.getY(i),n.getZ(i));const v=n.getY(i)>.85?r:c;colors.push(v.r,v.g,v.b);}
   if(g!==geom)g.dispose();geom.dispose();
  }
  function shape(p){const s=new THREE.Shape();p.forEach(([x,z],i)=>i?s.lineTo(x,-z):s.moveTo(x,-z));s.closePath();return s;}
  function area(p,color,y,flat=false){const vec=p.map(([x,z])=>new THREE.Vector2(x,z)),points=[];for(const ids of THREE.ShapeUtils.triangulateShape(vec,[])){const tri=ids.map(i=>p[i]);if(flat){for(const [x,z] of tri)points.push(x,y,z);}else terrain.drapeTriangle(...tri,(...vs)=>{for(const [x,h,z] of vs)points.push(x,h+y,z);});}if(points.length){const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(points,3));g.computeVertexNormals();append(g,color);}}
  chunk.green.forEach(o=>area(o.p,0x829c73,.015));chunk.water.forEach(o=>area(o.p,0x4c899f,.018,true));
  HolidayRoadStyle.render(scene,chunk.roads,junctions,terrain);
  // Shared original architectural style. Retain every mapped footprint, source ID,
  // height and height provenance; roof and facade details are illustrative.
  const batches=new Map();
  function emitBuilding(a,b,c,color,category='plain'){
   if(!batches.has(category))batches.set(category,{pos:[],uv:[],colors:[]});
   const batch=batches.get(category),col=new THREE.Color(color);
   for(const [p,y,u=0,v=0] of [a,b,c]){batch.pos.push(p.x,y,p.y);batch.uv.push(u,v);batch.colors.push(col.r,col.g,col.b);}
  }
  for(const b of chunk.buildings){
   const outline=[];for(let i=0;i<b.p.length;i++){const a=b.p[i],q=b.p[(i+1)%b.p.length],count=Math.max(1,Math.ceil(Math.hypot(q[0]-a[0],q[1]-a[1])/4));for(let j=0;j<count;j++){const f=j/count,x=a[0]+(q[0]-a[0])*f,z=a[1]+(q[1]-a[1])*f;outline.push({p:new THREE.Vector2(x,z),h:terrain.sample(x,z)});}}
   const observed=outline.map(v=>v.h).filter(Number.isFinite);if(!observed.length)continue;
   const baseY=Math.max(...observed)+.035;
   kit.emitBuilding({id:b.id,footprint:b.p,heightMeters:b.h,heightSource:b.heightSource,levels:b.levels,kind:b.kind,roof:b.roof,baseY},emitBuilding);
   for(let i=0;i<outline.length;i++){const a=outline[i],q=outline[(i+1)%outline.length];if(!Number.isFinite(a.h)||!Number.isFinite(q.h))continue;emitBuilding([a.p,a.h-.065],[q.p,q.h-.065],[q.p,baseY],0x8c877d);emitBuilding([a.p,a.h-.065],[q.p,baseY],[a.p,baseY],0x8c877d);}
  }
  for(const [category,batch] of batches){
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(batch.pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(batch.colors,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(batch.uv,2));g.computeVertexNormals();g.computeBoundingSphere();
   const texture=category==='facade'?kit.facadeTexture():category==='roof'?kit.buildingRoofTexture():null;
   const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,map:texture,roughness:.92}));mesh.name='OSM Scene Kit '+category;scene.add(mesh);
  }
  if(pos.length){const combined=new THREE.BufferGeometry();combined.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));combined.setAttribute("normal",new THREE.Float32BufferAttribute(norm,3));combined.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));combined.computeBoundingSphere();scene.add(new THREE.Mesh(combined,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,side:THREE.DoubleSide})));}
 }
 // Continuous lightweight ground and full-world collision/minimap metadata
 // remain resident. Only the 3D feature batches are streamed and disposed.
 function render(scene,x,z){
  const land=[],holes=map.water.flatMap(o=>{const vec=o.p.map(([x,z])=>new THREE.Vector2(x,z));return THREE.ShapeUtils.triangulateShape(vec,[]).map(ids=>ids.map(i=>o.p[i]));});
  terrain.eachTriangle([left-2,right+2,top-2,bottom+2],(...vs)=>{for(const [x,h,z] of vs)land.push(x,h,z);},holes);
  const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(land,3));geom.computeVertexNormals();const ground=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({color:0xa9ad99,roughness:.92,side:THREE.DoubleSide}));ground.name='LGIA ground terrain';scene.add(ground);
  const index=HolidayMapChunks.partition(map),junctions=HolidayRoadStyle.topology(map.roads);
  // Fixed small shared texture set: warm once during initial loading so a
  // new road material cannot cause a large texture-generation spike mid-walk.
  HolidayRoadStyle.prepare(map.roads);kit.facadeTexture();kit.buildingRoofTexture();
  const stream=HolidayMapChunks.create(index,{
   build(chunk){
    const group=new THREE.Group();group.name="Holiday chunk "+chunk.id;group.userData.chunk=chunk.id;
    renderChunk(group,chunk,junctions);scene.add(group);return group;
   },
   remove(group){scene.remove(group);group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});},
   visibility(group,visible){group.visible=visible;},
   metrics(group){
    let triangles=0,bytes=0;
    group.traverse(o=>{if(!o.geometry)return;const g=o.geometry;triangles+=(g.index?g.index.count:g.attributes.position.count)/3;
     for(const a of Object.values(g.attributes))bytes+=a.array.byteLength;if(g.index)bytes+=g.index.array.byteLength;});
    return {triangles,bytes};
   }
  });
  stream.start(x,z);return stream;
 }
 function minimap(svg){
  const create=(tag,attrs)=>{const e=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);svg.append(e);return e;};
  svg.replaceChildren();svg.setAttribute("viewBox",[left,top,right-left,bottom-top].join(" "));
  create("rect",{x:left,y:top,width:right-left,height:bottom-top,fill:"#c3c4ad"});
  for(const g of map.green)create("polygon",{points:g.p.map(p=>p.join(",")).join(" "),fill:"#91aa7f"});
  for(const w of map.water)create("polygon",{points:w.p.map(p=>p.join(",")).join(" "),fill:"#569bae"});
  for(const b of map.buildings)create("polygon",{points:b.p.map(p=>p.join(",")).join(" "),fill:"#777d73",stroke:"#59645e","stroke-width":".7"});
  for(const r of map.roads)create("path",{d:r.s.map(([a,b])=>"M"+a.join(",")+"L"+b.join(",")).join(" "),fill:"none",stroke:"#ede5d0","stroke-width":Math.max(r.w,2.6),"stroke-linecap":"round"});
  for(const p of points){create("circle",{cx:p.x,cy:p.z,r:9,fill:p.id==="return"?"#d97035":"#f2bd61",stroke:"#213b45","stroke-width":2});const t=create("text",{x:p.x,y:p.z-13,"font-size":15,"font-weight":800,"font-family":"sans-serif","text-anchor":"middle",fill:"#183641",stroke:"#ebdfc4","stroke-width":2,"paint-order":"stroke"});t.textContent={return:"R",map:"M",museum:"MU",photo:"P"}[p.id];}
  const avatar=create("path",{id:"map-player",d:"M0 -12L-7 8L0 4L7 8Z",fill:"#166e8c",stroke:"white","stroke-width":2});
  svg.dataset.roads=map.roads.length;svg.dataset.buildings=map.buildings.length;svg.dataset.water=map.water.length;return avatar;
 }
 return {map,points,blocked,move,cameraDistance,render,minimap,heightAt:(x,z)=>terrain.sample(x,z),terrain};
})();
