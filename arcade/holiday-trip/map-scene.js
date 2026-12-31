"use strict";
window.HolidayMap=(()=>{
 const map=window.HOLIDAY_OSM, [left,right,top,bottom]=map.bounds;
 const points=map.points.map(p=>({id:p.id,name:p.name,x:p.p[0],z:p.p[1],color:p.id==="return"?0xe38942:0xf9cf71}));
 const boundsFor=p=>[Math.min(...p.map(v=>v[0])),Math.max(...p.map(v=>v[0])),Math.min(...p.map(v=>v[1])),Math.max(...p.map(v=>v[1]))];
 const polygons=[...map.buildings,...map.water].map(o=>({...o,b:boundsFor(o.p)}));
 function inside(x,z,p){let hit=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
 function blocked(x,z,r=.38){if(x<left+r||x>right-r||z<top+r||z>bottom-r)return true;return polygons.some(o=>x>=o.b[0]-r&&x<=o.b[1]+r&&z>=o.b[2]-r&&z<=o.b[3]+r&&[[0,0],[r,0],[-r,0],[0,r],[0,-r]].some(([dx,dz])=>inside(x+dx,z+dz,o.p)));}
 function move(x,z,dx,dz){let n=x,m=z;const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.4));for(let i=0;i<steps;i++){const a=n+dx/steps,b=m+dz/steps;if(!blocked(a,b)){n=a;m=b;}else{if(!blocked(a,m))n=a;if(!blocked(n,b))m=b;}}return [n,m];}
 function cameraDistance(x,z,fx,fz,dist){for(let d=.65;d<=dist;d+=.65)if(blocked(x-fx*d,z-fz*d,.12))return Math.max(.25,d-.65);return dist;}
 // Batch static geometry with vertex colors: no per-building draw-call explosion.
 function render(scene){
  const pos=[],norm=[],colors=[];
  function append(geom,color,roof){
   const g=geom.index?geom.toNonIndexed():geom;const p=g.attributes.position,n=g.attributes.normal;const c=new THREE.Color(color),r=new THREE.Color(roof??color);
   for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));norm.push(n.getX(i),n.getY(i),n.getZ(i));const v=n.getY(i)>.85?r:c;colors.push(v.r,v.g,v.b);}
   if(g!==geom)g.dispose();geom.dispose();
  }
  function shape(p){const s=new THREE.Shape();p.forEach(([x,z],i)=>i?s.lineTo(x,-z):s.moveTo(x,-z));s.closePath();return s;}
  function area(p,color,y){const g=new THREE.ShapeGeometry(shape(p));g.rotateX(-Math.PI/2);g.translate(0,y,0);append(g,color);}
  function box(w,h,d,x,y,z,c,angle=0){const g=new THREE.BoxGeometry(w,h,d);g.rotateY(angle);g.translate(x,y,z);append(g,c);}
  function strip(a,b,w,y,c){const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.01)return;box(w,.035,len+.10,(a[0]+b[0])/2,y,(a[1]+b[1])/2,c,Math.atan2(dx,dz));}
  function disk(x,z,r,y,c){const g=new THREE.CircleGeometry(r,12);g.rotateX(-Math.PI/2);g.translate(x,y,z);append(g,c);}
  box(right-left+4,.4,bottom-top+4,(left+right)/2,-.25,(top+bottom)/2,0xa9ad99);
  map.green.forEach(o=>area(o.p,0x829c73,.015));map.water.forEach(o=>area(o.p,0x4c899f,.018));
  const roadColors={footway:0xd9cdae,cycleway:0xbcaaa0,path:0xd4c59e,pedestrian:0xc9bea5,steps:0xc9bea5,track:0xb8a17e};
  for(const road of map.roads){const c=roadColors[road.kind]??0x777e81;for(const [a,b] of road.s){strip(a,b,road.w+(roadColors[road.kind]?0:1.9),.041,roadColors[road.kind]?c:0xc7c3b4);disk(a[0],a[1],(road.w+(roadColors[road.kind]?0:1.9))/2,.063,roadColors[road.kind]?c:0xc7c3b4);disk(b[0],b[1],(road.w+(roadColors[road.kind]?0:1.9))/2,.063,roadColors[road.kind]?c:0xc7c3b4);}}
  for(const road of map.roads){const c=roadColors[road.kind]??0x777e81;for(const [a,b] of road.s){strip(a,b,road.w,.075,c);disk(a[0],a[1],road.w/2,.095,c);disk(b[0],b[1],road.w/2,.095,c);if(["secondary","tertiary","primary"].includes(road.kind)){const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);for(let t=3;t<len-2;t+=9){const x=a[0]+dx*t/len,z=a[1]+dz*t/len;box(.1,.01,2.4,x,.106,z,0xe5dfb9,Math.atan2(dx,dz));}}}}
  const walls=[0xd4c0a3,0xe7d8b8,0xc38975,0xb7bbb0,0xd1ae82,0xc8d1c5,0xbdb6a9];
  const roofs=[0x8c5847,0x77716b,0x766159,0x555f60];
  for(const b of map.buildings){const h=b.h,g=new THREE.ExtrudeGeometry(shape(b.p),{depth:h,bevelEnabled:false});g.rotateX(-Math.PI/2);append(g,b.id===305602687?0xe0b28d:walls[b.id%walls.length],roofs[b.id%roofs.length]);
   // Stylized facade details, not surveyed window/roof imagery.
   if(h>=5){for(let i=0;i<b.p.length;i++){const a=b.p[i],c=b.p[(i+1)%b.p.length],dx=c[0]-a[0],dz=c[1]-a[1],len=Math.hypot(dx,dz);if(len<5||len>85)continue;const nx=-dz/len,nz=dx/len;const midX=(a[0]+c[0])/2,midZ=(a[1]+c[1])/2;const out=inside(midX+nx*.2,midZ+nz*.2,b.p)?-1:1;
    const count=Math.floor(len/3.6),levels=Math.min(5,Math.floor((h-.7)/3));for(let k=1;k<=count;k++){const t=k/(count+1);for(let f=0;f<levels;f++){const x=a[0]+dx*t+nx*out*.05,z=a[1]+dz*t+nz*out*.05,y=1.6+f*3;box(.85,1.05,.08,x,y,z,0x516a73,Math.atan2(-dz,dx));}}}}
  }
  const combined=new THREE.BufferGeometry();combined.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));combined.setAttribute("normal",new THREE.Float32BufferAttribute(norm,3));combined.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));combined.computeBoundingSphere();scene.add(new THREE.Mesh(combined,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92})));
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
 return {map,points,blocked,move,cameraDistance,render,minimap};
})();
