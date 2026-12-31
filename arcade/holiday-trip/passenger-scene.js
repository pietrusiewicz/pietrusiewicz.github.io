"use strict";
// Fictional, deliberately time-compressed transport scenes. No real schedules.
window.PassengerScene=(()=>{
 const stages={
 car:{spawn:[0,14],label:"ODBIÓR AUTEM",points:[{id:"pickup",name:"Rodzina czeka przy samochodzie",x:0,z:5,color:0xffc56b},{id:"board",name:"Drzwi pasażera",x:-1.5,z:-7,color:0xffc56b}]},
 coach:{spawn:[0,14],label:"ZBIÓRKA AUTOKARU",points:[{id:"pickup",name:"Opiekun czeka przy zbiórce",x:0,z:5,color:0xffc56b},{id:"board",name:"Wejście do autokaru",x:-1.5,z:-7,color:0xffc56b}]}
 };
 const stage=k=>stages[k],points=k=>stage(k).points;
 function blocked(x,z,r=.34){return x<-13+r||x>13-r||z<-18+r||z>18-r||(x<-3+r&&x>-8-r&&z<-1+r&&z>-14-r)}
 function move(x,z,dx,dz){const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.3));for(let i=0;i<n;i++){if(!blocked(x+dx/n,z))x+=dx/n;if(!blocked(x,z+dz/n))z+=dz/n}return [x,z]}
 function cameraDistance(x,z,fx,fz,d){for(let a=.5;a<=d;a+=.5)if(blocked(x-fx*a,z-fz*a,.1))return Math.max(.25,a-.5);return d}
 function box(g,w,h,d,x,y,z,c){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color:c,roughness:.8}));m.position.set(x,y,z);g.add(m);return m}
 function npc(g,x,z,color){box(g,.62,.9,.42,x,1.05,z,color);const h=new THREE.Mesh(new THREE.SphereGeometry(.27,12,8),new THREE.MeshStandardMaterial({color:0xe8c4a4}));h.position.set(x,1.75,z);g.add(h);for(const n of [-1,1])box(g,.22,.85,.25,x+n*.18,.45,z,0x354858)}
 function tree(g,x,z){box(g,.23,2.1,.23,x,1,z,0x6f5135);const m=new THREE.Mesh(new THREE.ConeGeometry(1.3,3.8,7),new THREE.MeshStandardMaterial({color:0x426c48}));m.position.set(x,3.1,z);g.add(m)}
 function vehicle(g,k,x,z){const coach=k==="coach",w=coach?2.9:2.2,l=coach?10:4.7,h=coach?3.5:1.75,c=coach?0x316f80:0xc57942;box(g,w,h*.48,l,x,h*.24+.28,z,c);box(g,w*.93,.08,l*.9,x,h+.24,z,c);box(g,w*.91,h*.39,l*.87,x,h*.68+.27,z,0x729baa);for(const n of [-1,1])for(const q of [-1,1]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.42,.42,.25,14),new THREE.MeshStandardMaterial({color:0x252d31}));wheel.rotation.z=Math.PI/2;wheel.position.set(x+n*w*.47,.45,z+q*l*.31);g.add(wheel)}for(let i=0;i<(coach?5:2);i++)box(g,.055,.7,.085,x+w*.47,h*.68+.28,z-l*.34+i*l*.17,c);box(g,w*.75,.15,.14,x,h*.40,z-l*.5,0xf5dfaa)}
 function render(g,k){g.background=new THREE.Color(0xa6cddd);box(g,30,.12,38,0,-.08,0,0x79916d);box(g,16,.06,36,0,-.01,0,0xb7b9b3);box(g,5,.05,36,-5,.02,0,0x646e73);for(let z=-16;z<18;z+=4)box(g,.1,.015,2,-5,.06,z,0xe9e9d8);box(g,15,3.2,3.2,0,1.6,-17,0xe7d8bd);box(g,15,.25,3.8,0,3.28,-17,0x474f52);for(let i=-5;i<6;i+=2.5)box(g,1.3,1.15,.06,i,1.85,-15.36,0x7898a2);vehicle(g,k,-5.5,-7);npc(g,1.2,4.7,k==="coach"?0x427b57:0xb26a40);npc(g,2,2.8,0x63849b);if(k==="coach"){npc(g,-1.7,3.4,0xa46e85);npc(g,-2,7.1,0x7d7e4f);box(g,.65,.7,.4,2.7,.35,3.5,0xc17b35)}for(const x of [-12,11])for(let z=-11;z<16;z+=7)tree(g,x,z);box(g,5,.14,.12,0,3.2,5,0xffcf78);}
 function minimap(svg,k){const ns="http://www.w3.org/2000/svg",add=(tag,attrs,t)=>{const e=document.createElementNS(ns,tag);for(const [a,b] of Object.entries(attrs))e.setAttribute(a,b);if(t)e.textContent=t;svg.append(e);return e};svg.replaceChildren();svg.setAttribute("viewBox","-15 -20 30 40");add("rect",{x:-13,y:-18,width:26,height:36,fill:"#c8d4c3"});add("rect",{x:-8,y:-14,width:5,height:13,fill:"#486d7e"});add("path",{d:"M0 14L0 5L-1.5 -7",stroke:"#b78d41","stroke-width":1.2,fill:"none"});for(const p of points(k)){add("circle",{cx:p.x,cy:p.z,r:1.4,fill:"#ffc56b"});add("text",{x:p.x+2,y:p.z,"font-size":2.4,fill:"#29434b"},p.id==="pickup"?"I":"B")}add("path",{id:"map-player",d:"M0 -1.7L-1 1L0 .4L1 1Z",fill:"#166e8c",stroke:"white","stroke-width":.28});svg.dataset.roads="0";svg.dataset.buildings="0";svg.dataset.water="0"}
 let ride=null;
 function renderRide(g,k){
 const plane=k==="plane",coach=k==="coach",w=plane?3.7:coach?2.9:2.2,l=plane?12:coach?10:5.5,h=plane?2.6:coach?2.6:1.8;
 g.background=new THREE.Color(0xa5ccdf);g.fog=new THREE.Fog(0xa5ccdf,90,160);
 const interior=new THREE.Group(),exterior=new THREE.Group(),land=new THREE.Group();g.add(interior,exterior,land);
 // Real open window apertures, not opaque glass blocks. Forward view is open.
 box(interior,w,.13,l,0,.03,0,0x6b777c);box(interior,w,.10,l,0,h,0,0xd7d8cc);
 for(const side of [-1,1]){box(interior,.12,plane?1.08:.65,l,side*w/2,plane?.55:.36,0,0xc9d2cf);box(interior,.12,plane?.55:.3,l,side*w/2,h-(plane?.28:.16),0,0xdedfd6);for(let z=-l/2;z<l/2;z+=1.55){box(interior,.13,h-.65,plane?.65:.14,side*w/2,h*.6,z,0xe9e5d7);if(plane)box(interior,.20,.12,1.55,side*w/2,1.09,z+.77,0x899aa0)}}
 const rows=plane?4:coach?3:1;
 for(let row=0;row<rows;row++)for(const side of [-1,1]){const z=-l/2+1.4+row*1.65,x=side*w*.26;box(interior,w*.33,.19,.78,x,.57,z,0x3c667f);box(interior,w*.33,.88,.18,x,.95,z+.32,0x416e88);box(interior,.23,.22,.20,x,1.4,z+.32,0x527f98)}
 if(!plane){box(interior,w*.89,.48,.42,0,.70,-l/2+.24,0x3b4c56);npc(interior,-w*.22,-l/2+.85,0x415b64)}
 if(plane){
 const fuselage=new THREE.Mesh(new THREE.CylinderGeometry(1.65,1.65,l,18),new THREE.MeshStandardMaterial({color:0xe9efed,roughness:.48}));fuselage.rotation.x=Math.PI/2;fuselage.position.y=1.35;exterior.add(fuselage);
 for(const z of [-l/2,l/2]){const n=new THREE.Mesh(new THREE.SphereGeometry(1.65,18,12),new THREE.MeshStandardMaterial({color:0xe9efed,roughness:.48}));n.scale.z=z<0?1.0:.65;n.position.set(0,1.35,z);exterior.add(n)}
 for(const side of [-1,1]){for(let z=-4.5;z<5;z+=1.45)box(exterior,.07,.45,.6,side*1.58,1.65,z,0x426b86);const wing=box(exterior,5.5,.18,2.1,side*3.4,.78,.3,0xd9e1df);wing.rotation.y=side*.22;const windowWing=box(interior,5.5,.18,2.1,side*3.4,.78,.3,0xd9e1df);windowWing.rotation.y=side*.22;box(exterior,1.1,.85,1.8,side*3.3,.32,.05,0x597782)}
 box(exterior,.16,2.1,2.4,0,2.5,l/2-.6,0x3c758a);box(exterior,4,.14,1.4,0,1.5,l/2-.8,0xd9e1df);
 }else vehicle(exterior,k,0,0);
 const strips=[];for(let i=0;i<7;i++){const s=new THREE.Group();land.add(s);s.position.z=-i*28+28;box(s,100,.1,28,0,-.25,0,0x7f9e70);
 if(plane&&i<3){box(s,6,.05,28,0,-.17,0,0x64737a);for(let z=-12;z<13;z+=5)box(s,.15,.018,2,0,-.11,z,0xf0f0d7)}if(!plane){box(s,7,.05,28,0,-.17,0,0x64737a);for(let z=-12;z<13;z+=5)box(s,.12,.018,2,0,-.11,z,0xf0e3c9);for(let j=0;j<4;j++){tree(s,-7-j*4,-9+j*6);tree(s,8+j*4,8-j*5)}box(s,4,3.2,5,10,1.4,-5,0xe3c598);box(s,4.6,.4,5.6,10,3,-5,0xa25943)}
 else {for(let j=0;j<5;j++)box(s,12,.05,9,-28+j*14,-.12,-6+(j%2)*12,[0x9abd80,0x668d62,0x9bba8a,0x82a1a0][j%4]);}strips.push(s)}
 const clouds=new THREE.Group();g.add(clouds);if(plane)for(let i=0;i<12;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(3+(i%3),8,5),new THREE.MeshStandardMaterial({color:0xf9fcff}));m.position.set((i%2?1:-1)*(12+i%4*4),-5-(i%3)*3,-i*14);clouds.add(m)}
 ride={k,interior,exterior,land,strips,clouds,w,l,h};
 }
 function updateRide(camera,progress,tpp,heading,pitch,dt){if(!ride)return;const r=ride,plane=r.k==="plane";for(const s of r.strips){s.position.z+=dt*(plane?33:19);if(s.position.z>56)s.position.z-=196}r.land.position.y=plane?-2-Math.sin(Math.PI*progress)*19:0;r.clouds.position.z=(progress*130)%50;r.clouds.visible=plane&&progress>.12&&progress<.9;r.interior.visible=!tpp;r.exterior.visible=tpp;
 if(tpp){camera.position.set(Math.sin(heading)*7,4.5+Math.sin(pitch)*2,Math.cos(heading)*9);camera.lookAt(0,1,0)}
 else {const x=r.w*.25,y=plane?1.55:r.k==="coach"?1.64:1.31,z=r.k==="car"?.8:.1;camera.position.set(x,y,z);camera.lookAt(x+Math.sin(heading)*8,y+Math.tan(pitch)*8-(plane?.8:0),z-Math.cos(heading)*8)}
 }
 return {stage,points,blocked,move,cameraDistance,render,minimap,renderRide,updateRide};
})();