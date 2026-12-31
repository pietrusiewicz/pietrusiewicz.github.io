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
  // Rounded headliner coves and soft seat piping, believable safety trim.
  for(const n of [-1,1]){
   const x=n*w*.39;const fillet=panel(coach?.39:.29,.19,l-.16,x,h-.115,0,liner,.082);fillet.rotation.z=n*.26;
   if(coach){for(let z=-4.5;z<4.7;z+=1.86){panel(.29,.077,.14,x,h-.42,z,ink,.035);bar(.19,.012,.06,x,h-.457,z,0xffe6bd)}}
   else{panel(.40,.07,.29,n*.45,h-.09,-.98,liner,.031);bar(.23,.015,.11,n*.45,h-.13,-.98,0xffe5c4);panel(.14,.095,.34,n*w*.46,.87,.30,ink,.04);bar(.11,.019,.19,n*w*.46,.925,.30,accent)}
  }
  for(const z of coach?[-3.79,-2.16,.093,1.786,3.54]:[.768,1.96])for(const n of [-1,1]){const x=n*w*.25;panel(.075,.054,.105,x+n*.25,.64,z+.16,0x26373e,.024);bar(.042,.015,.055,x+n*.25,.676,z+.16,0xc86b4c);if(coach)panel(.41,.19,.031,x,.74,z+.441,0x6a8087,.015);}
  bake(g);
  const V=TravelVisual;V.surface(g,w*.27,l-.16,0,.104,0,'carpet',1,5);
  // Low-opacity safety glazing preserves the passenger outward view and window apertures.
  for(const n of [-1,1]){const x=n*w/2;const zs=coach?[-4.0,-2.15,-.29,1.57,3.43]:[.34,-.88];const ww=coach?1.67:1.04;for(const z of zs)V.box(g,.018,coach?1.33:.74,ww,x,.82+(coach?.65:.37),z,0xb4d5e0,{transparent:true,opacity:.08,depthWrite:false,roughness:.18})}
 }
 function render(g,k,traveller){
  const V=TravelVisual,coach=k==='coach',paint=coach?0x277489:0xd67438,accent=coach?'#e1b065':'#eea46e';
  const waiting=(x,z,color)=>{if(!traveller)return npc(g,x,z,color);const model=traveller(x,z,color);model.rotation.y=Math.PI+Math.atan2(x,10-z)};
  g.background=new THREE.Color(0xa6cddd);
  V.surface(g,32,40,0,-.045,0,'grass',4,5);V.surface(g,18,37,0,.001,0,'pavers',4,8);V.surface(g,5.4,37,-5.7,.012,0,'asphalt',1,7);
  const station=new THREE.Group();g.add(station);
  // Platform borders and painted pickup bay. All bollards and building details stay outside walking paths.
  for(const x of [-8.45,-2.95]){V.round(station,.26,.18,36,x,.09,0,0x89958e,.045);for(let z=-15;z<17;z+=3)V.box(station,.08,.019,1.3,x+(x< -5?.28:-.28),.026,z,0xf5ebca)}
  for(let z=-16;z<18;z+=5)V.box(station,.14,.018,2.4,-5.7,.03,z,0xe9e9d8);
  V.box(station,19,3.8,2.6,0,1.9,-18.5,0xcacbc1);V.round(station,19.5,.36,3.2,0,3.88,-18.36,0x334f59,.12);
  for(let x=-7.65;x<8;x+=2.55){V.round(station,2.18,2.12,.12,x,1.44,-17.15,0x486775,.055);V.box(station,.055,2.14,.06,x,1.44,-17.07,0xc9d2cf);V.box(station,2.18,.05,.06,x,1.4,-17.07,0xc9d2cf)}
  V.box(station,3.0,2.46,.16,0,1.23,-17.02,0x365966);for(const n of [-1,1]){V.box(station,.08,2.52,.12,n*1.52,1.25,-16.93,0xd4dfdc);V.round(station,.07,.07,.54,n*.16,1.03,-16.89,0xcbd6d0,.03).rotation.y=Math.PI/2}
  // Broad realistic canopy, glazed terminal with entrance sheltered on the apron.
  V.round(station,18.3,.24,2.5,0,3.18,-15.75,0x607e87,.10);for(const x of [-8.65,8.65]){V.cylinder(station,.11,.13,3.1,x,1.55,-14.72,0x71838a);V.cylinder(station,.22,.22,.14,x,.07,-14.72,0x4f6168)}
  for(let x=-7;x<=7;x+=3.5)V.round(station,1.8,.05,.16,x,3.02,-15.72,0xffe8c1,.02,{emissive:0xc2a77e,emissiveIntensity:.3});
  V.sign(g,coach?'DWORZEC / AUTOKARY':'PUNKT ODBIORU','LIPAWA • STREFA PODRÓŻY',9,1.22,0,2.61,-16.81,{accent});
  // Clear freestanding wayfinding and service details outside active lane.
  for(const x of [-11.4,10.8]){for(const z of [-11,-3,8.2,15])V.tree(station,x,z,.9);V.bench(station,x,-.1,2.0,0x647d82);V.round(station,1.0,.38,1.0,x+.15,.19,4.0,0x9ca99e,.12);V.tree(station,x+.15,4.05,.55)}
  for(const x of [-9.55,9.55])for(const z of [-14,-12,-10]){V.cylinder(station,.055,.075,.68,x,.34,z,0x647d83);V.round(station,.13,.06,.12,x,.7,z,0xf1c87d,.025)}
  for(const x of [-7.8,7.8]){V.cylinder(station,.08,.11,4.4,x,2.2,11.8,0x6e858a);V.round(station,.65,.13,.24,x,4.38,11.8,0xf5e4bd,.055);}
  for(const x of [3.15,6.25]){V.cylinder(station,.055,.065,3.0,x,1.50,5.03,0x71858c);V.cylinder(station,.115,.115,.12,x,.06,5.03,0x657980)}V.sign(g,coach?'STANOWISKO 01':'ODBIÓR / AUTO','Zbiórka • Elbląg',3.3,.84,4.7,3.32,5.0,{accent});
  vehicle(g,k,-5.5,-7);waiting(1.2,4.7,coach?0x427b57:0xb26a40);waiting(2,2.8,0x63849b);V.suitcase(station,2.55,3.55,0x9e6d44);if(coach){waiting(-1.7,3.4,0xa46e85);waiting(-2,7.1,0x7d7e4f);V.suitcase(station,-2.35,6.6,0x3c7589)}
  bake(station);
 } function minimap(svg,k){const ns="http://www.w3.org/2000/svg",add=(tag,attrs,t)=>{const e=document.createElementNS(ns,tag);for(const [a,b] of Object.entries(attrs))e.setAttribute(a,b);if(t)e.textContent=t;svg.append(e);return e};svg.replaceChildren();svg.setAttribute("viewBox","-15 -20 30 40");add("rect",{x:-13,y:-18,width:26,height:36,fill:"#c8d4c3"});add("rect",{x:-8,y:-14,width:5,height:13,fill:"#486d7e"});add("path",{d:"M0 14L0 5L-1.5 -7",stroke:"#b78d41","stroke-width":1.2,fill:"none"});for(const p of points(k)){add("circle",{cx:p.x,cy:p.z,r:1.4,fill:"#ffc56b"});add("text",{x:p.x+2,y:p.z,"font-size":2.4,fill:"#29434b"},p.id==="pickup"?"I":"B")}add("path",{id:"map-player",d:"M0 -1.7L-1 1L0 .4L1 1Z",fill:"#166e8c",stroke:"white","stroke-width":.28});svg.dataset.roads="0";svg.dataset.buildings="0";svg.dataset.water="0"}
 let ride=null;
 function renderRide(g,k){
 const plane=k==="plane",coach=k==="coach",w=plane?3.7:coach?2.9:2.2,l=plane?12:coach?10:5.5,h=plane?2.6:coach?2.6:1.8;
 g.background=new THREE.Color(0xa5ccdf);g.fog=new THREE.Fog(0xa5ccdf,90,160);
 const interior=new THREE.Group(),exterior=new THREE.Group(),land=new THREE.Group();g.add(interior,exterior,land);
 if(!plane)roadCabin(interior,coach,w,l,h)
 else{
  const V=TravelVisual,trim=0x465f6b,liner=0xe6e5dc,fabric=0x3c667f;
  box(interior,w,.13,l,0,.03,0,0x63727a);
  // A rounded single-aisle cabin shell with genuine elliptic window apertures.
  box(interior,w*.61,.14,l,0,h,0,liner);
  for(const n of [-1,1]){
   const x=n*w/2;const shoulder=V.round(interior,.72,.28,l-.05,n*w*.35,h-.14,0,liner,.13);shoulder.rotation.z=n*.34;
   const wall=new THREE.Shape();wall.moveTo(-l/2,.12);wall.lineTo(l/2,.12);wall.lineTo(l/2,2.43);wall.lineTo(-l/2,2.43);wall.closePath();
   for(let z=-4.9;z<5.4;z+=1.46){const hole=new THREE.Path();hole.absellipse(-n*z,1.55,.305,.44,0,Math.PI*2,false);wall.holes.push(hole)}
   const geo=new THREE.ShapeGeometry(wall,16),m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:liner,roughness:.72,side:THREE.DoubleSide}));m.rotation.y=n*Math.PI/2;m.position.set(x,0,0);interior.add(m);
   for(let z=-4.9;z<5.4;z+=1.46){const frame=new THREE.Mesh(new THREE.TorusGeometry(.31,.045,7,24),new THREE.MeshStandardMaterial({color:0xb5c0c1,roughness:.53}));frame.scale.y=1.42;frame.rotation.y=Math.PI/2;frame.position.set(x-n*.038,1.55,z);interior.add(frame);V.round(interior,.18,.11,.65,x-n*.10,1.04,z,0xa8b5b8,.045)}
   V.round(interior,.72,.35,l-.38,x-n*.46,h-.34,0,0xd0d5cf,.16);
   for(let z=-4.6;z<5;z+=1.6){V.round(interior,.50,.045,.045,x-n*.49,h-.455,z,0x607c85,.018);V.round(interior,.36,.027,.035,x-n*.50,h-.49,z,0xfff0cc,.012,{emissive:0xe9d2a3,emissiveIntensity:.4})}
   for(let z=-3.9;z<4.2;z+=1.8){for(const px of [n*.65,n*1.29]){V.round(interior,.56,.17,.72,px,.54,z,fabric,.075);const back=V.round(interior,.56,.73,.19,px,.94,z+.31,fabric,.08);back.rotation.x=.10;V.round(interior,.40,.22,.20,px,1.36,z+.34,0x547b90,.075);V.round(interior,.40,.115,.205,px,1.49,z+.34,0xe0ded2,.04);V.round(interior,.42,.29,.045,px,.92,z+.43,0xc6cdca,.02);V.round(interior,.13,.035,.035,px,1.05,z+.46,trim,.014);for(const side of [-1,1])V.round(interior,.045,.055,.50,px+side*.30,.77,z,.0+trim,.02);box(interior,.22,.39,.30,px,.28,z,0x55646b);}}
  }
  // Discrete ceiling cove lights and centre aisle carpet, no obstructive glass.
  V.round(interior,.16,.04,l-.45,0,h-.12,0,0xf8ebc8,.02,{emissive:0xffe0b0,emissiveIntensity:.45});
  V.surface(interior,w*.29,l-.1,0,.102,0,'carpet',1,6);
  V.sign(interior,'SAFETY / EXIT','SIMULATED FLIGHT',1.45,.42,0,1.89,-l/2+.24,{accent:'#97d1ba'});
 } if(plane){
  const V=TravelVisual,body=new THREE.Mesh(new THREE.CylinderGeometry(1.65,1.65,l,32,1),new THREE.MeshStandardMaterial({color:0xe9efed,roughness:.48}));body.rotation.x=Math.PI/2;body.position.y=1.35;exterior.add(body);
  for(const z of [-l/2,l/2]){const n=new THREE.Mesh(new THREE.SphereGeometry(1.65,28,18),new THREE.MeshStandardMaterial({color:0xe9efed,roughness:.48}));n.scale.z=z<0?1.0:.72;n.position.set(0,1.35,z);exterior.add(n)}
  function wing(parent,n,tail=false){const span=tail?2.45:5.7,root=tail?.3:1.0,z0=tail?4.7:-.6,poly=[[root,z0-1.08],[root+span,z0+.67],[root+span*.98,z0+1.00],[root,z0+1.34]].map(([x,z])=>[n*x,z]);const pos=[],idx=[];for(const y of [tail?1.54:.77,tail?1.62:.91])for(const [x,z] of poly)pos.push(x,y,z);const tri=[0,1,2,0,2,3,4,6,5,4,7,6];for(let i=0;i<4;i++){const j=(i+1)%4;tri.push(i,j,j+4,i,j+4,i+4)}if(n>0)for(let i=0;i<tri.length;i+=3){idx.push(tri[i],tri[i+2],tri[i+1])}else idx.push(...tri);const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();V.mesh(parent,geo,0xd7e2e0,0,0,0,{roughness:.55,side:THREE.DoubleSide})}
  for(const n of [-1,1]){
   for(let z=-4.5;z<5;z+=1.46)V.round(exterior,.048,.42,.59,n*1.615,1.62,z,0x446d80,.018);
   V.round(exterior,.058,.80,.52,n*1.61,1.40,-4.95,0xb6c7c8,.027);wing(exterior,n);wing(interior,n);wing(exterior,n,true);
   const engine=V.cylinder(exterior,.43,.50,1.28,n*3.3,.51,.02,0xc0d0d2,24);engine.rotation.x=Math.PI/2;const inlet=V.cylinder(exterior,.37,.37,.06,n*3.3,.51,-.63,0x314852,24);inlet.rotation.x=Math.PI/2;
   const fan=V.cylinder(exterior,.095,.095,.12,n*3.3,.51,-.68,0x9caeb2,16);fan.rotation.x=Math.PI/2;
   for(let z=-4.8;z<5.4;z+=.4)V.box(exterior,.045,.045,.20,n*1.63,.98,z,0x39758a);
  }
  const fin=new THREE.Shape();fin.moveTo(3.75,1.92);fin.lineTo(5.15,4.0);fin.lineTo(5.95,4.0);fin.lineTo(5.75,1.82);fin.closePath();const finMesh=V.mesh(exterior,new THREE.ExtrudeGeometry(fin,{depth:.13,bevelEnabled:false}),0x427c8c,0,0,0,{side:THREE.DoubleSide});finMesh.rotation.y=-Math.PI/2;finMesh.position.x=-.065;
  V.round(exterior,.78,.26,.92,0,.39,-4.25,0x6a8290,.10);V.round(exterior,1.04,.26,.92,0,.39,1.1,0x6a8290,.10); }else vehicle(exterior,k,0,0);
 const V=TravelVisual,strips=[];
 for(let i=0;i<7;i++){
  const s=new THREE.Group(),props=new THREE.Group();land.add(s);s.add(props);s.position.z=-i*28+28;V.surface(s,100,28,0,-.20,0,'grass',9,4);
  if(plane){if(i<3){V.surface(s,8,28,0,-.16,0,'asphalt',1,6);for(let z=-12;z<13;z+=5)box(props,.19,.018,2,0,-.11,z,0xf0f0d7);for(const n of [-1,1])box(props,.12,.02,28,n*3.8,-.10,0,0xf7edd7)}
   for(let j=0;j<5;j++)box(props,12,.028,9,-28+j*14,-.12,-6+(j%2)*12,[0x9abd80,0x668d62,0x9bba8a,0x82a1a0][j%4]);
  }else{
   V.surface(s,7,28,0,-.16,0,'asphalt',1,6);V.surface(s,1.1,28,-4.05,-.17,0,'pavers',1,6);V.surface(s,1.1,28,4.05,-.17,0,'pavers',1,6);
   for(let z=-12;z<13;z+=5)box(props,.12,.018,2,0,-.11,z,0xf0e3c9);
   for(const n of [-1,1]){box(props,.12,.023,28,n*3.33,-.105,0,0xf4ead8);for(let z=-11;z<14;z+=8){V.round(props,.13,.81,.12,n*4.85,.30,z,0xe8e8d8,.02);box(props,.14,.18,.13,n*4.85,.51,z,0x354858);box(props,.145,.045,.023,n*4.85,.59,z+.075,0xf0c66f)}}
   for(let j=0;j<3;j++){V.tree(props,-8-j*4,-9+j*8,1+(i%3)*.10);V.tree(props,8+j*4,8-j*7,.95+(j%2)*.16)}
   // Original rural building, a plausible gabled roof and recessed dark joinery.
   const x=12+(i%3)*3,z=-5+(i%2)*8;box(props,4.5,2.7,5.6,x,1.35,z,[0xe0d5bf,0xc7d4ca,0xdacaaf][i%3]);const roof=new THREE.Mesh(new THREE.CylinderGeometry(3.5,3.5,5.9,3,1),new THREE.MeshStandardMaterial({color:0x785149,roughness:.96}));roof.rotation.z=Math.PI/2;roof.rotation.y=Math.PI/2;roof.scale.y=.40;roof.position.set(x,2.9,z);props.add(roof);
   for(const side of [-1,1])for(const zz of [z-1.6,z+1.6]){box(props,.08,.91,.86,x+side*2.28,1.62,zz,0x3c5962);box(props,.09,.056,.89,x+side*2.31,1.62,zz,0xe2e1cd);box(props,.09,.91,.06,x+side*2.31,1.62,zz,0xe2e1cd)}
   box(props,.12,1,1.25,x-2.31,.91,z,0x765d46);
  }bake(props);strips.push(s)
 } const clouds=new THREE.Group();g.add(clouds);if(plane)for(let i=0;i<12;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(3+(i%3),8,5),new THREE.MeshStandardMaterial({color:0xf9fcff}));m.position.set((i%2?1:-1)*(12+i%4*4),-5-(i%3)*3,-i*14);clouds.add(m)}
 ride={k,interior,exterior,land,strips,clouds,w,l,h};
 }
 function updateRide(camera,progress,tpp,heading,pitch,dt){if(!ride)return;const r=ride,plane=r.k==="plane";for(const s of r.strips){s.position.z+=dt*(plane?33:19);if(s.position.z>56)s.position.z-=196}r.land.position.y=plane?-2-Math.sin(Math.PI*progress)*19:0;r.clouds.position.z=(progress*130)%50;r.clouds.visible=plane&&progress>.12&&progress<.9;r.interior.visible=!tpp;r.exterior.visible=tpp;
 if(tpp){camera.position.set(Math.sin(heading)*7,4.5+Math.sin(pitch)*2,Math.cos(heading)*9);camera.lookAt(0,1,0)}
 else {const x=plane?r.w*.35:r.w*.25,y=plane?1.58:r.k==="coach"?1.64:1.31,z=plane?1.46:r.k==="car"?.8:.1;camera.position.set(x,y,z);camera.lookAt(x+Math.sin(heading)*8,y+Math.tan(pitch)*8-(plane?.8:0),z-Math.cos(heading)*8)}
 }
 return {stage,points,blocked,move,cameraDistance,render,minimap,renderRide,updateRide};
})();