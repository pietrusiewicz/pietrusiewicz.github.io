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
 // Rounded panels use a coarse box projected onto the inset core plus a fillet.
 function cushion(g,w,h,d,x,y,z,c,r){
  const half=new THREE.Vector3(w/2,h/2,d/2)
  r=Math.min(r,half.x*.96,half.y*.96,half.z*.96)
  const inner=half.clone().addScalar(-r),lo=inner.clone().negate()
  const geo=new THREE.BoxGeometry(2,2,2,5,5,5),p=geo.attributes.position,n=geo.attributes.normal
  const v=new THREE.Vector3(),core=new THREE.Vector3()
  for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i)
   for(const axis of ['x','y','z']){
    const t=Math.abs(v[axis])
    v[axis]=Math.sign(v[axis])*(inner[axis]+r*(t-.2)/.8)
   }
   core.copy(v).clamp(lo,inner);v.sub(core)
   if(v.lengthSq()<1e-10)v.fromBufferAttribute(n,i)
   v.normalize();n.setXYZ(i,v.x,v.y,v.z)
   v.multiplyScalar(r).add(core);p.setXYZ(i,v.x,v.y,v.z)
  }
  const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:c}))
  m.position.set(x,y,z);g.add(m);return m
 }
 // No moving parts inside these two assemblies. Keep the existing FPP/TPP visibility switch.
 function bake(g){
  const pos=[],norm=[],colors=[]
  for(const m of [...g.children]){
   m.updateMatrix()
   const geo=m.geometry.index?m.geometry.toNonIndexed():m.geometry
   geo.applyMatrix4(m.matrix)
   pos.push(...geo.attributes.position.array);norm.push(...geo.attributes.normal.array)
   const {r,g:green,b}=m.material.color
   for(let i=0;i<geo.attributes.position.count;i++)colors.push(r,green,b)
   g.remove(m);geo.dispose();m.geometry.dispose();m.material.dispose()
  }
  const geo=new THREE.BufferGeometry()
  for(const [key,data] of Object.entries({position:pos,normal:norm,color:colors}))geo.setAttribute(key,new THREE.Float32BufferAttribute(data,3))
  g.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.72})))
 }
 function vehicle(parent,k,x,z){
  const coach=k==="coach",w=coach?2.9:2.2,l=coach?10:4.7,h=coach?3.5:1.75
  const paint=coach?0x277489:0xd67438,glass=0x284352,ink=0x202c34,silver=0xd2d8d1
  const g=new THREE.Group();parent.add(g);g.position.set(x,0,z)
  const panel=(...args)=>cushion(g,...args)
  const belt=coach?1.64:1.04
  panel(w,belt-.23,l,0,(belt+.31)/2,0,paint,.21)
  panel(w-.08,.24,l+.02,0,.42,0,ink,.105)
  if(coach){
   panel(w-.085,1.66,l-.13,0,2.38,0,glass,.18)
   panel(w,.37,l-.09,0,3.3,0,0xe6eee8,.16)
   panel(w*.68,.18,4,0,3.54,.18,0xb9c5c6,.08)
   for(let i=0;i<7;i++)box(g,1.42,.022,.09,0,3.634,i*.19-.27,ink)
   for(const side of [-1,1]){
    for(let i=0;i<6;i++)box(g,.048,1.55,.087,side*1.41,2.38,-3.85+i*1.53,ink)
    for(let i=0;i<4;i++)box(g,.02,.7,.026,side*1.45,.99,-2+i*1.33,ink)
    box(g,.022,.1,9.52,side*1.45,1.36,0,0xf4ba68)
    box(g,.18,1.53,.145,side*1.33,2.37,4.872,paint)
   }
   panel(1.86,.42,.09,0,1.05,5,ink,.04)
   for(let i=0;i<5;i++)box(g,1.72,.026,.026,0,.92+i*.067,5.05,0x65727a)
  }else{
   // Sloping windscreen and rear hatch, with an inset glasshouse.
   panel(1.93,.772,2.57,0,1.344,.26,glass,.24)
   panel(1.91,.132,2.48,0,1.69,.25,paint,.065)
   for(const end of [-1,1]){
    const pane=panel(1.78,.92,.085,0,1.36,.26+end*1.42,glass,.04)
    pane.rotation.x=-end*.6
    for(const side of [-1,1])box(g,.108,.916,.119,side*.881,1.356,.26+end*1.416,paint).rotation.x=pane.rotation.x
   }
   for(const side of [-1,1]){
    box(g,.05,.68,.094,side*.962,1.36,.17,ink)
    for(const door of [-.54,.57])box(g,.04,.05,.21,side*1.105,.872,door,silver)
   }
   panel(1.85,.13,.8,0,1.061,1.899,paint,.06)
  }
  for(const side of [-1,1]){
   const y=coach?2.6:1.18
   box(g,.39,.066,.094,side*w*.5,y,-l*.28,ink)
   panel(.21,coach?.45:.16,.22,side*(w*.5+.11),y,-l*.28,paint,.075)
   for(const end of [-1,1]){
    const offset=l*.31*end
    for(const [r,depth,dx,color] of [[.42,.25,-.052,0x202328],[.276,.03,.079,silver],[.204,.032,.092,0x37484e],[.091,.055,.107,silver]]){
     const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,depth,24),new THREE.MeshStandardMaterial({color}))
     m.rotation.z=Math.PI/2;m.position.set(side*(w/2+dx),.35,offset);g.add(m)
    }
    for(let i=0;i<6;i++){
     const a=i*Math.PI/3
     box(g,.022,.19,.04,side*(w/2+.116),.35+.147*Math.cos(a),offset+.147*Math.sin(a),silver).rotation.x=a
    }
    const rear=end>0,ly=rear&&coach?1.22:.829
    panel(.476,.217,.092,side*(w*.5-.337),ly,end*l*.5,ink,.043)
    box(g,.397,.108,.041,side*(w*.5-.337),ly,end*(l*.5+.054),rear?0xff3932:0xfff0b5)
    box(g,.157,.028,.02,side*(w*.5-.226),ly+.028,end*(l*.5+.08),rear?0xffac73:0xffffff)
   }
  }
  box(g,.52,.139,.04,0,.65,l/2+.027,0xe7e6d9)
  box(g,.7,.042,.053,0,h-.19,coach?4.95:1.612,0xe54b39)
  bake(g)
 }
 function roadCabin(g,coach,w,l,h){
  const fabric=coach?0x2d6171:0x394b59,ink=0x202c35,accent=coach?0xe2a752:0xc0794b,liner=0xc4c8bd
  const panel=(...args)=>cushion(g,...args)
  const bar=(...args)=>box(g,...args)
  bar(w,.13,l,0,.03,0,ink)
  bar(w,.11,l,0,h,0,liner)
  for(const n of [-1,1]){
   const x=n*w/2
   bar(.11,.768,l,x,.412,0,ink)
   bar(.102,.244,l,x,h-.14,0,liner)
   bar(.123,.038,l,x,.8,0,0x768384)
   bar(.137,.024,l,x,.741,0,accent)
   for(let z=coach?-l/2:1.324;z<l/2;z+=coach?1.86:2.22){
    bar(.13,h-.86,.115,x,h*.5+.296,z,ink)
    bar(.075,h-.87,.082,x-n*.049,h*.5+.296,z,liner)
   }
   if(coach){
    panel(.644,.166,l-.32,x-n*.28,h-.293,0,0x52636c,.07)
    bar(.065,.02,l-.45,x-n*.51,h-.38,0,0xffeac2)
    for(let i=0;i<5;i++)bar(.57,.05,.106,x-n*.28,h-.38,-4+i*1.86,ink)
   }else{
    panel(.13,.105,1.08,x-n*.105,.624,.39,fabric,.05)
    bar(.115,.996,.14,x-n*.035,1.236,-1.62,ink).rotation.x=.54
    panel(.318,.197,.09,x+n*.17,1.046,-1.4,ink,.04)
    bar(.256,.131,.035,x+n*.17,1.052,-1.351,0x83a6b0)
   }
  }
  function seat(x,z){
   const sw=coach?.851:.799
   bar(.36,.43,.34,x,.297,z,ink)
   panel(sw,.179,.745,x,.529,z,fabric,.083)
   const back=panel(sw,.78,.197,x,.913,z+.31,fabric,.089)
   back.rotation.x=.107
   panel(sw*.63,.19,.197,x,1.319,z+.366,fabric,.063)
   panel(sw*.64,.112,.206,x,1.446,z+.366,coach?0xd4dacd:accent,.043)
   for(const n of [-1,1]){
    bar(.019,.592,.016,x+n*sw*.388,.941,z+.411,accent).rotation.x=.107
    bar(.075,.078,.561,x+n*sw*.516,.732,z+.031,ink)
   }
   if(coach){
    panel(.57,.366,.052,x,.862,z+.41,0xabb9b3,.024).rotation.x=.107
    bar(.121,.04,.031,x,1.038,z+.467,ink)
    bar(.547,.028,.056,x,.667,z+.443,0x3e5057)
    for(const n of [-1,1])bar(.05,.178,.035,x+n*.208,.65,z+.432,ink)
   }
  }
  // Passenger eye is just ahead of the headrest; retain an open sightline.
  for(const z of coach?[-3.79,-2.16,.093,1.786,3.54]:[.768,1.96]){
   for(const n of [-1,1])seat(n*w*.25,z)
  }
  const front=coach?-4.63:-.859,driver=-w*.25
  panel(w-.05,.45,.691,0,.708,front,ink,.085)
  panel(w-.049,.124,.74,0,.938,front,fabric,.058)
  bar(w-.175,.027,.039,0,.856,front+.349,accent)
  panel(.694,.182,.047,w*.249,.705,front+.348,0x344452,.022)
  bar(.155,.022,.032,w*.249,.753,front+.385,0x879291)
  panel(.399,.299,.085,0,1.077,front+.327,ink,.04)
  bar(.35,.201,.019,0,1.088,front+.376,0x52727d)
  for(let i=0;i<5;i++)bar(.021,.027+i*.021,.012,-.101+i*.05,1.064,front+.391,0xe0b978)
  for(const x of [w*.43,-w*.43]){
   bar(.166,.094,.048,x,.918,front+.36,ink)
   for(let i=0;i<3;i++)bar(.146,.008,.021,x,.894+i*.024,front+.39,0x94a2a3)
  }
  const wheel=new THREE.Mesh(new THREE.TorusGeometry(.191,.024,8,24),new THREE.MeshStandardMaterial({color:ink}))
  wheel.position.set(driver,1.038,front+.519);wheel.rotation.x=-.26;g.add(wheel)
  bar(.36,.049,.048,driver,1.038,front+.52,ink)
  panel(.153,.113,.09,driver,1.038,front+.52,fabric,.039)
  const headZ=coach?-3.827:.678
  panel(.435,.478,.256,driver,.865,headZ,fabric,.106)
  panel(.215,.247,.226,driver,1.227,headZ-.042,0xbb7951,.105)
  panel(.226,.136,.239,driver,1.306,headZ-.042,0x352a2a,.064)
  if(!coach){
   panel(1.95,.148,1.62,0,.86,-2.016,0xb5562c,.069)
   bar(.049,.147,.05,0,1.69,-1.472,ink)
   panel(.462,.141,.073,0,1.589,-1.472,ink,.034)
   bar(.401,.092,.02,0,1.589,-1.428,0x73949a)
   panel(.341,.4,1.39,0,.42,.201,ink,.08)
  }
  bake(g)
 }
 function render(g,k,traveller){
 const waiting=(g,x,z,color)=>{
  if(!traveller)return npc(g,x,z,color)
  const model=traveller(x,z,color)
  model.rotation.y=Math.PI+Math.atan2(x,10-z)
 }
 g.background=new THREE.Color(0xa6cddd);box(g,30,.12,38,0,-.08,0,0x79916d);box(g,16,.06,36,0,-.01,0,0xb7b9b3);box(g,5,.05,36,-5,.02,0,0x646e73);for(let z=-16;z<18;z+=4)box(g,.1,.015,2,-5,.06,z,0xe9e9d8);box(g,15,3.2,3.2,0,1.6,-17,0xe7d8bd);box(g,15,.25,3.8,0,3.28,-17,0x474f52);for(let i=-5;i<6;i+=2.5)box(g,1.3,1.15,.06,i,1.85,-15.36,0x7898a2);vehicle(g,k,-5.5,-7);waiting(g,1.2,4.7,k==="coach"?0x427b57:0xb26a40);waiting(g,2,2.8,0x63849b);if(k==="coach"){waiting(g,-1.7,3.4,0xa46e85);waiting(g,-2,7.1,0x7d7e4f);box(g,.65,.7,.4,2.7,.35,3.5,0xc17b35)}for(const x of [-12,11])for(let z=-11;z<16;z+=7)tree(g,x,z);box(g,5,.14,.12,0,3.2,5,0xffcf78);}
 function minimap(svg,k){const ns="http://www.w3.org/2000/svg",add=(tag,attrs,t)=>{const e=document.createElementNS(ns,tag);for(const [a,b] of Object.entries(attrs))e.setAttribute(a,b);if(t)e.textContent=t;svg.append(e);return e};svg.replaceChildren();svg.setAttribute("viewBox","-15 -20 30 40");add("rect",{x:-13,y:-18,width:26,height:36,fill:"#c8d4c3"});add("rect",{x:-8,y:-14,width:5,height:13,fill:"#486d7e"});add("path",{d:"M0 14L0 5L-1.5 -7",stroke:"#b78d41","stroke-width":1.2,fill:"none"});for(const p of points(k)){add("circle",{cx:p.x,cy:p.z,r:1.4,fill:"#ffc56b"});add("text",{x:p.x+2,y:p.z,"font-size":2.4,fill:"#29434b"},p.id==="pickup"?"I":"B")}add("path",{id:"map-player",d:"M0 -1.7L-1 1L0 .4L1 1Z",fill:"#166e8c",stroke:"white","stroke-width":.28});svg.dataset.roads="0";svg.dataset.buildings="0";svg.dataset.water="0"}
 let ride=null;
 function renderRide(g,k){
 const plane=k==="plane",coach=k==="coach",w=plane?3.7:coach?2.9:2.2,l=plane?12:coach?10:5.5,h=plane?2.6:coach?2.6:1.8;
 g.background=new THREE.Color(0xa5ccdf);g.fog=new THREE.Fog(0xa5ccdf,90,160);
 const interior=new THREE.Group(),exterior=new THREE.Group(),land=new THREE.Group();g.add(interior,exterior,land);
 if(!plane)roadCabin(interior,coach,w,l,h)
 else{
 // Real open window apertures, not opaque glass blocks. Forward view is open.
 box(interior,w,.13,l,0,.03,0,0x6b777c);box(interior,w,.10,l,0,h,0,0xd7d8cc);
 for(const side of [-1,1]){box(interior,.12,plane?1.08:.65,l,side*w/2,plane?.55:.36,0,0xc9d2cf);box(interior,.12,plane?.55:.3,l,side*w/2,h-(plane?.28:.16),0,0xdedfd6);for(let z=-l/2;z<l/2;z+=1.55){box(interior,.13,h-.65,plane?.65:.14,side*w/2,h*.6,z,0xe9e5d7);if(plane)box(interior,.20,.12,1.55,side*w/2,1.09,z+.77,0x899aa0)}}
 const rows=4;
 for(let row=0;row<rows;row++)for(const side of [-1,1]){const z=-l/2+1.4+row*1.65,x=side*w*.26;box(interior,w*.33,.19,.78,x,.57,z,0x3c667f);box(interior,w*.33,.88,.18,x,.95,z+.32,0x416e88);box(interior,.23,.22,.20,x,1.4,z+.32,0x527f98)}
 }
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