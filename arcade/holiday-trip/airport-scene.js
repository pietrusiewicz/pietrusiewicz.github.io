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
    box(w+.18,h+.18,.13,x,y,z-.07,0x263e49);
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
  // Seating islands at sides; the aisle stays clear for keyboard and touch movement.
  for(const side of [-1,1])for(let row=0;row<3;row++)for(let i=0;i<4;i++){const x=side*(5.8+i*1.35),z=-9+row*3;box(1.08,.14,.95,x,.56,z,s.accent);box(1.08,.72,.14,x,.93,z+.46,s.accent);box(.12,.48,.12,x-.35,.25,z,0x576a70);box(.12,.48,.12,x+.35,.25,z,0x576a70);}
  // Check-in/transfer counters with departure board and luggage icons.
  for(const side of [-1,1]){box(6.7,1.1,2.2,side*8.6,.55,8.5,0xf0f0ec);box(6.85,.13,2.3,side*8.6,1.13,8.5,s.accent);box(6.6,.19,.08,side*8.6,.75,9.64,s.accent);for(let i=0;i<2;i++){box(.68,.46,.13,side*(7+i*2),1.41,8.22,0x253f4c);box(.12,.18,.12,side*(7+i*2),1.17,8.22,0x50676d);}}
  sign(name==="transfer"?"TRANSFER  /  B04":"ODPRAWY  /  CHECK-IN",name==="transfer"?"SPRAWDŹ POŁĄCZENIE":"PRZYGOTUJ KARTĘ POKŁADOWĄ",0,4.35,5.0,9,2.25);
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
