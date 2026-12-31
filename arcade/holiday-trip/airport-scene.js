"use strict";
/* Fictional playable terminals for the test itinerary, not real airport floorplans or schedules. */
window.AirportScene=(()=>{
 const stages={
  departure:{label:"TERMINAL ODLOTÓW",place:"POLSKA · LOTNISKO",gate:"A12",accent:0x257982,accentHex:"#257982",spawn:[0,18],points:[
   {id:"terminal-check",name:"Odprawa · karta pokładowa",x:0,z:6,color:0xffc56b},
   {id:"terminal-gate",name:"Bramka A12 · odlot",x:0,z:-17,color:0xffc56b}
  ]},
  transfer:{label:"TERMINAL PRZESIADKOWY",place:"RYGA · TRANSFER (SYMULACJA)",gate:"B04",accent:0x4666a0,accentHex:"#4666a0",spawn:[0,18],points:[
   {id:"terminal-check",name:"Tablica przesiadek · sprawdź bramkę",x:0,z:5,color:0xffc56b},
   {id:"terminal-gate",name:"Bramka B04 · dalsza podróż",x:7,z:-16,color:0xffc56b}
  ]}
 };
 const bounds=[-13.5,13.5,-23,21];
 // Open center aisle; side furniture footprints are collision obstacles.
 const obstacles=[[-12,-5,-11,-1],[5,12,-11,-1],[-12,-5,7,10],[5,12,7,10]];
 const textures=new Map();
 function stage(name){return stages[name]||stages.departure;}
 function points(name){return stage(name).points;}
 function blocked(x,z,r=.34){return x<bounds[0]+r||x>bounds[1]-r||z<bounds[2]+r||z>bounds[3]-r||obstacles.some(([a,b,c,d])=>x>a-r&&x<b+r&&z>c-r&&z<d+r);}
 function move(x,z,dx,dz){let a=x,b=z;const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.35));for(let i=0;i<n;i++){const nx=a+dx/n,nz=b+dz/n;if(!blocked(nx,nz)){a=nx;b=nz;}else{if(!blocked(nx,b))a=nx;if(!blocked(a,nz))b=nz;}}return [a,b];}
 function cameraDistance(x,z,fx,fz,dist){for(let d=.55;d<=dist;d+=.55)if(blocked(x-fx*d,z-fz*d,.12))return Math.max(.25,d-.55);return dist;}
 function signTexture(title,sub,accent){
  const key=title+"|"+sub+"|"+accent;if(textures.has(key))return textures.get(key);
  const c=document.createElement("canvas");c.width=1024;c.height=256;const g=c.getContext("2d");
  g.fillStyle="#142d39";g.fillRect(0,0,c.width,c.height);g.fillStyle=accent;g.fillRect(0,0,22,c.height);
  g.fillStyle="#ffdb9a";g.font="bold 80px system-ui, sans-serif";g.fillText(title,46,99,930);
  g.fillStyle="#d8e6e5";g.font="46px system-ui, sans-serif";g.fillText(sub,46,175,930);
  g.fillStyle="#6a8e97";g.fillRect(46,212,930,4);
  const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;textures.set(key,tex);return tex;
 }
 function floorTexture(){
  if(textures.has("floor"))return textures.get("floor");
  const c=document.createElement("canvas");c.width=c.height=256;const g=c.getContext("2d");g.fillStyle="#b9c3c4";g.fillRect(0,0,256,256);
  for(let y=0;y<4;y++)for(let x=0;x<4;x++){g.fillStyle=(x+y)%2?"#c6cdca":"#c0c8c8";g.fillRect(x*64+1,y*64+1,62,62);}
  g.strokeStyle="#909e9f";g.lineWidth=1;for(let i=0;i<=256;i+=64){g.beginPath();g.moveTo(i,0);g.lineTo(i,256);g.moveTo(0,i);g.lineTo(256,i);g.stroke();}
  const tex=new THREE.CanvasTexture(c);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(7,11);tex.colorSpace=THREE.SRGBColorSpace;textures.set("floor",tex);return tex;
 }
 function render(scene,name){
  const s=stage(name);
  scene.background=new THREE.Color(0xb6d5e1);scene.fog=new THREE.Fog(0xb6d5e1,65,125);
  function box(w,h,d,x,y,z,color,extra={}){
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.72,...extra}));m.position.set(x,y,z);scene.add(m);return m;
  }
  function sign(title,sub,x,y,z,w=8,h=2){
    box(w+.18,h+.18,.13,x,y,z-.07,0x263e49);const top=y+h/2;for(const n of [-1,1])box(.065,Math.max(.12,6.23-top),.065,x+n*w*.36,(6.23+top)/2,z-.05,0x81979d);
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:signTexture(title,sub,s.accentHex)}));m.position.set(x,y,z+.004);scene.add(m);
  }
  // Main terminal shell and original tiled floor, glass and visible apron.
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(28,46),new THREE.MeshStandardMaterial({map:floorTexture(),roughness:.48}));floor.rotation.x=-Math.PI/2;floor.position.set(0,0,-1);scene.add(floor);
  box(28.5,.18,46.6,0,6.8,-1,0xe8edeb);box(.35,6.8,46.5,-14,3.4,-1,0xd4e1df);
  box(28,6.8,.34,0,3.4,22,0xe4ebe8);box(28,6.8,.34,0,3.4,-24,0xd5e0dc);
  box(.48,1.05,46,14,0.52,-1,0xc0c9c7);box(.48,.6,46,14,6.47,-1,0xc0c9c7);
  for(let z=-22;z<=20;z+=4.2){box(.22,5.9,.18,14,3.8,z,0x829eaa);}
  box(.055,5.0,45,14,3.75,-1,0x9dc5d6,{transparent:true,opacity:.22,depthWrite:false,roughness:.18});
  box(34,.12,60,31,-.15,-3,0x899aa0);box(2,.018,42,19,-.08,-1,0xead8a3);
  const planeColor=0xe6eeee;
  const fuselage=new THREE.Mesh(new THREE.CylinderGeometry(.85,.85,16,16),new THREE.MeshStandardMaterial({color:planeColor,roughness:.5}));fuselage.rotation.x=Math.PI/2;fuselage.position.set(24,1.6,-7);scene.add(fuselage);
  for(const z of [-15,1]){const tip=new THREE.Mesh(new THREE.SphereGeometry(.85,12,8),new THREE.MeshStandardMaterial({color:planeColor}));tip.position.set(24,1.6,z);scene.add(tip);}
  const wing=box(13,.16,2.4,24,1.45,-6,0xd1dada);wing.rotation.y=.27;box(.18,2.25,2.4,24,3,-13,s.accent);
  for(let z=-12;z<=-1;z+=1){box(.018,.28,.48,23.14,1.83,z,0x365b70);}
  for(let z=-22;z<=21;z+=6){box(28,.24,.18,0,6.25,z,0x8c9fa4);box(9,.08,.2,0,6.08,z,0xf5f2d5,{emissive:0xe6eddd,emissiveIntensity:.65});}
  // Accent guide stripe and directional chevrons, no real airport signage.
  box(1.05,.012,37,0,.015,-.5,s.accent);
  for(let z=17;z>=-15;z-=5){const a=box(.13,.02,.72,-.16,.031,z,0xffe6aa);a.rotation.y=-.55;const b=box(.13,.02,.72,.16,.031,z,0xffe6aa);b.rotation.y=.55;}
  // Refined seating islands and check-in desks remain within the existing collision rectangles.
  const V=TravelVisual,props=new THREE.Group();scene.add(props);
  for(const side of [-1,1])for(let row=0;row<3;row++)for(let i=0;i<4;i++){
   const x=side*(5.8+i*1.35),z=-9+row*3;V.round(props,1.08,.14,.95,x,.56,z,s.accent,.068);const back=V.round(props,1.08,.69,.19,x,.965,z+.46,s.accent,.086);back.rotation.x=.095;
   V.round(props,.83,.11,.21,x,1.30,z+.50,0x80999d,.05);for(const n of [-1,1]){V.cylinder(props,.045,.045,.48,x+n*.35,.25,z,0x526970,10);V.round(props,.075,.075,.59,x+n*.49,.81,z+.02,0xc0c9c4,.034);V.cylinder(props,.039,.039,.25,x+n*.49,.69,z+.19,0x75868c,8)}V.box(props,.94,.045,.13,x,.27,z,0x586f77);
  }
  for(const side of [-1,1]){
   V.round(props,6.7,1.09,2.2,side*8.6,.55,8.5,0xe3e7df,.10);V.round(props,6.85,.13,2.3,side*8.6,1.13,8.5,s.accent,.06);V.round(props,6.6,.2,.08,side*8.6,.78,9.64,s.accent,.035);
   for(let i=0;i<2;i++){const x=side*(7+i*2);V.round(props,.72,.47,.13,x,1.41,8.22,0x253f4c,.055);V.round(props,.63,.36,.025,x,1.42,8.302,0x80acb5,.024);V.cylinder(props,.055,.07,.18,x,1.18,8.22,0x50676d);V.round(props,.40,.025,.19,x,1.22,8.66,0x344c56,.02);}
   for(const z of [-10.2,-2.0]){V.round(props,.55,.44,.55,side*11.7,.22,z,0x9caea9,.09);V.tree(props,side*11.7,z,.42)}
   V.suitcase(props,side*10.4,9.15,side>0?0xc38651:0x48768b);V.suitcase(props,side*11.25,8.9,0x655f57);
  }
  // Overhead light coves, exposed curved structural supports and glazing frame.
  for(let z=-20;z<22;z+=7){for(const x of [-12.7,12.7]){V.cylinder(props,.13,.16,6.1,x,3.05,z,0x8caaa8,12);V.cylinder(props,.24,.24,.08,x,.04,z,0x667f87,12)}for(const x of [-7,7])V.round(props,6.4,.09,.16,x,6.08,z,0xf5edcf,.04)}
  for(const x of [-10.9,10.9])V.round(props,.32,.16,43,x,6.5,-1,0x95afb2,.075);
  for(let z=-19.5;z<=19;z+=4.2)V.box(props,.08,.105,4.0,13.97,2.42,z,0x94afb5);
  for(const side of [-1,1]){V.round(props,.92,.16,.65,side*2.7,.08,-20,0xb6c4c0,.065);V.cylinder(props,.047,.055,1.10,side*2.7,.55,-20,0x738a92,10);V.round(props,.12,.08,.12,side*2.7,1.12,-20,s.accent,.04);}
  V.batch(props);
  for(const x of [6.4,10.4])V.cylinder(scene,.035,.035,1.95,x,5.27,7.87,0x81979d,8);for(const x of [-9.7,-7.5])V.cylinder(scene,.035,.035,.94,x,1.59,8.22,0x81979d,8);V.sign(scene,'ODLOTY / DEPARTURES',name==='transfer'?'B04 • TRANSFER':'A12 • CHECK-IN',6.3,1.25,8.4,3.72,7.9,{accent:"#e4b979"});
  V.sign(scene,'INFORMACJA','KIERUNEK → BRAMKI',3.3,.82,-8.6,2.45,8.25,{accent:"#e4b979"});  sign(name==="transfer"?"TRANSFER  /  B04":"ODPRAWY  /  CHECK-IN",name==="transfer"?"SPRAWDŹ POŁĄCZENIE":"PRZYGOTUJ KARTĘ POKŁADOWĄ",0,4.35,5.0,9,2.25);
  sign(s.gate+"  ·  BOARDING",name==="transfer"?"LIPAWA  /  PODRÓŻ TESTOWA":"RYGA  /  POŁĄCZENIE TESTOWE",s.points[1].x,4.35,-20.4,8.5,2.12);
  box(4.4,3.3,.16,s.points[1].x,1.65,-23.65,0x3a606e);box(.13,3.2,.19,s.points[1].x-2.25,1.6,-23.53,0xadc2c8);box(.13,3.2,.19,s.points[1].x+2.25,1.6,-23.53,0xadc2c8);
  box(3.9,.18,.35,s.points[1].x,3.54,-23.45,s.accent);
  // An extra information board distinguishes the two terminal scenes.
  sign(name==="transfer"?"RYGA  ·  TRANSFER":"ODLOTY  ·  DEPARTURES",name==="transfer"?"B04  /  PRZESIADKA":"HT 01  /  BRAMKA A12",-8.0,3.65,-14.5,7.2,1.8);
 }
 function minimap(svg,name){
  const s=stage(name),ns="http://www.w3.org/2000/svg";
  const add=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;svg.append(e);return e;};
  svg.replaceChildren();svg.setAttribute("viewBox","-15 -25 30 48");svg.setAttribute("aria-label","Schemat fikcyjnego terminala");
  add("rect",{x:-14,y:-24,width:28,height:46,rx:1,fill:"#c9d8d8",stroke:"#466574","stroke-width":.6});
  add("path",{d:"M0 19L0 6L0 -16L"+s.points[1].x+" -16",stroke:s.accentHex,"stroke-width":1.8,fill:"none"});
  for(const [a,b,c,d] of obstacles)add("rect",{x:a,y:c,width:b-a,height:d-c,fill:"#809ba2",rx:.3});
  for(const p of s.points){add("circle",{cx:p.x,cy:p.z,r:1.55,fill:"#ffc56b",stroke:"#263e49","stroke-width":.35});add("text",{x:p.x,y:p.z-2.0,"font-size":2.5,"font-weight":800,"font-family":"sans-serif","text-anchor":"middle",fill:"#263e49"},p.id==="terminal-check"?"I":s.gate);}
  const avatar=add("path",{id:"map-player",d:"M0 -1.7L-1 1L0 .4L1 1Z",fill:"#166e8c",stroke:"white","stroke-width":.28});
  svg.dataset.roads="0";svg.dataset.buildings="0";svg.dataset.water="0";return avatar;
 }
 return {stage,points,blocked,move,cameraDistance,render,minimap};
})();
