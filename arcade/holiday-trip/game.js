"use strict";
const $=id=>document.getElementById(id);
const routes={liepaja:{name:"Lipawa",from:"Elbląg",budget:48,deadline:1020,land:"Elbląg → Suwałki → Kowno → Kłajpeda → Lipawa",air:"Elbląg → lotnisko → Ryga (przesiadka) → Lipawa"}};
const transports={
 car:{name:"Samochód",icon:"AUTO",cost:18,arrival:625,detail:"Własne tempo"},
 coach:{name:"Autokar",icon:"BUS",cost:12,arrival:670,detail:"Więcej kieszonkowego"},
 plane:{name:"Samolot",icon:"LOT",cost:25,arrival:575,detail:"Transfer i przesiadka"}
};
const points=[
 {id:"return",name:"Punkt powrotu",x:-18,z:18,color:0xe38942},
 {id:"map",name:"Tablica z mapą",x:-18,z:0,color:0xf9cf71},
 {id:"museum",name:"Muzeum portowe",x:0,z:-16,color:0xf9cf71},
 {id:"photo",name:"Widok na port",x:24,z:0,color:0xf9cf71}
];
const labels={map:"Poznaj mapę",museum:"Odwiedź muzeum (8 €)",photo:"Zrób pamiątkowe zdjęcie"};
let mode="menu",trip=routes.liepaja,selected="coach",state,journeyTimer,renderer,scene,camera,player,legs=[],last=0,keys=new Set(),currentPoint=null,frame=0,cameraZoom=1,cameraTarget=1,heading=0,hudSignature="";
function screen(name){mode=name;for(const x of ["menu","journey","play","summary"])$(x).hidden=x!==name;}
function choose(k){selected=k;document.querySelectorAll(".transport").forEach(b=>b.setAttribute("aria-pressed",b.dataset.kind===k));}
for(const [k,v] of Object.entries(transports)){const b=document.createElement("button");b.className="transport";b.dataset.kind=k;b.innerHTML='<small>'+v.icon+'</small><strong>'+v.name+'</strong><span>'+v.cost+' € · '+time(v.arrival)+'</span><small>'+v.detail+'</small>';b.addEventListener("click",()=>choose(k));$("transport").append(b);}
choose(selected);
function time(m){m=Math.floor(m);return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");}
function start(){trip=routes[$("route-choice").value];const t=transports[selected];state={wallet:trip.budget-t.cost,minutes:t.arrival,done:{map:false,museum:false,photo:false},paused:false,x:-18,z:13};$("journey-title").textContent=t.name+" do Lipawy";$("journey-route").textContent=selected==="plane"?trip.air:trip.land;$("journey-info").textContent="Koszt w grze: "+t.cost+" € · Przyjazd: "+time(t.arrival);$("vehicle").textContent=t.icon;screen("journey");clearTimeout(journeyTimer);journeyTimer=setTimeout(arrive,4100);}
$("depart").addEventListener("click",start);$("skip").addEventListener("click",arrive);
function clearWorld(){if(frame)cancelAnimationFrame(frame);frame=0;if(renderer){scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});renderer.dispose();renderer.domElement.remove();renderer=null;}}
function arrive(){if(mode!=="journey")return;clearTimeout(journeyTimer);screen("play");try{build();hud();last=performance.now();frame=requestAnimationFrame(loop);open("WITAJ W LIPAWIE","Dzień dobry, podróżniku!","Masz trzy atrakcje i czas do 17:00. To fikcyjna, nadmorska dzielnica inspirowana Lipawą. Ruszaj w stronę mapy, muzeum albo portu. Wróć do pomarańczowego punktu na mapie.",[["Zwiedzam",close]]);}catch(e){clearWorld();open("PROBLEM Z GRAFIKĄ","Nie można uruchomić 3D","Sprawdź, czy przeglądarka obsługuje WebGL. Możesz wrócić do wyboru podróży.",[["Powrót",()=>{close();screen("menu");}]]);}}
function mat(color){return new THREE.MeshStandardMaterial({color,roughness:.92});}
function mesh(g,c,x,y,z,parent=scene){const m=new THREE.Mesh(g,mat(c));m.position.set(x,y,z);parent.add(m);return m;}
function box(w,h,d,c,x,y,z,parent){return mesh(new THREE.BoxGeometry(w,h,d),c,x,y,z,parent);}
function cylinder(r1,r2,h,c,x,y,z,parent,n=10){return mesh(new THREE.CylinderGeometry(r1,r2,h,n),c,x,y,z,parent);}
function tree(x,z){cylinder(.19,.28,2.4,0x765844,x,1.2,z);mesh(new THREE.ConeGeometry(1.7,3.8,7),0x466e43,x,3.5,z);mesh(new THREE.ConeGeometry(1.2,2.7,7),0x58864e,x,5,z);}
function house(x,z,w,d,h,c,roof){box(w,h,d,c,x,h/2,z);const shape=new THREE.Shape();shape.moveTo(-w/2,0);shape.lineTo(0,h*.45);shape.lineTo(w/2,0);shape.closePath();mesh(new THREE.ExtrudeGeometry(shape,{depth:d+.5,bevelEnabled:false}),roof,x,h,z-d/2-.25);for(let i=-1;i<=1;i++){box(.72,.95,.1,0x426471,x+i*w*.26,h*.6,z+d/2+.06);box(.78,.08,.2,0xf5dfb1,x+i*w*.26,h*.30,z+d/2+.12);}box(.95,1.7,.12,0x483e35,x,.85,z+d/2+.09);}
function person(x,z,coat,hero=false){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);cylinder(.42,.36,.83,coat,0,1.33,0,g);mesh(new THREE.SphereGeometry(.31,10,8),0xecc5a3,0,2.03,0,g);mesh(new THREE.SphereGeometry(.33,10,6,0,Math.PI*2,0,Math.PI*.50),0x594236,0,2.04,0,g);for(const n of [-1,1]){const l=box(.23,.75,.22,0x243b50,n*.19,.40,0,g);box(.28,.18,.42,0x443832,n*.19,.10,-.08,g);box(.19,.65,.22,coat,n*.52,1.31,0,g);if(hero)legs.push(l);}if(hero){box(.66,.7,.28,0xd78c45,0,1.33,.42,g);box(.54,.18,.32,0xc67334,0,1.63,.43,g);}return g;}
function marker(p){cylinder(.25,.25,2.7,0x576369,p.x,1.35,p.z);mesh(new THREE.OctahedronGeometry(.63),p.color,p.x,3.05,p.z);cylinder(1.8,1.8,.045,p.color,p.x,.03,p.z);}
function build(){
 clearWorld();legs=[];cameraZoom=1;cameraTarget=1;heading=0;scene=new THREE.Scene();scene.background=new THREE.Color(0x9bd4e4);scene.fog=new THREE.Fog(0x9bd4e4,58,125);
 camera=new THREE.PerspectiveCamera(54,1,.1,150);
 renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"low-power"});renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.4));$("world").appendChild(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xffefd7,0x496b66,2));const sun=new THREE.DirectionalLight(0xffdfaf,2.2);sun.position.set(-30,60,-16);scene.add(sun);
 box(90,.3,80,0x9cb583,-5,-.17,0);box(48,.3,90,0x579fb2,52,-.08,0);box(6,.12,70,0xe9d2a4,26,.0,0);
 for(const [w,d,x,z] of [[48,5,0,18],[5,38,-18,0],[24,5,-12,-16],[5,34,0,0],[48,5,0,0],[5,36,22,0]])box(w,.07,d,0xd4c4a6,x,.015,z);
 for(let i=0;i<8;i++){let x=-34+i*7.7;house(x,-25,6,6,3.6+(i%2),[0xe9d5a5,0xc98668,0xcedecc,0xe4c196][i%4],i%2?0x755347:0xa85847);}
 for(let i=0;i<5;i++){house(-31,-12+i*8,6,6,4,[0xb88f71,0xe4c3a1,0xdbe0cb][i%3],0x835b50);}
 house(0,-22,13,7,5.1,0xaf7758,0x614d44);box(2.4,.6,.18,0xecdcb2,0,3,-18.42);
 for(let i=0;i<6;i++)tree(-10+i*5,10+(i%2)*2);
 for(let i=0;i<6;i++){tree(-25,-20+i*7);tree(16,-25+i*7);}
 for(let i=0;i<6;i++){box(3,.19,.7,0x926a42,-10+i*5,.7,-6);box(.18,.67,.40,0x594f45,-11+i*5,.34,-6);box(.18,.67,.40,0x594f45,-9+i*5,.34,-6);}
 box(20,.4,4,0x9a7951,35,.12,0);for(let i=0;i<9;i++){box(.13,.05,4,0x645641,26+i*2.15,.35,0);}
 cylinder(1.1,1.6,7,0xf6e7c2,25,3.5,-21);cylinder(1.45,1.4,1.1,0xbb5849,25,7.3,-21);cylinder(.15,1.65,1.2,0x5d4a44,25,8.35,-21);
 for(let i=0;i<7;i++){const z=-30+i*10;cylinder(.15,.16,3,0x465b55,24,1.5,z);mesh(new THREE.SphereGeometry(.27,8,6),0xffedb5,24,3.1,z);}
 person(-13,-3,0x285e84);person(4,-11,0x8c534d);person(20,5,0x54826b);person(-12,19,0x826b97);points.forEach(marker);
 player=person(state.x,state.z,0x2b6477,true);resize();
}
function resize(){if(!renderer||mode!=="play")return;const w=$("world").clientWidth,h=$("world").clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}window.addEventListener("resize",resize);
function hud(){const signature=[Math.floor(state.minutes),state.wallet,...Object.values(state.done)].join("|");if(signature===hudSignature)return;hudSignature=signature;$("clock").textContent=time(state.minutes);$("wallet").textContent=state.wallet+" €";$("progress").textContent=Object.values(state.done).filter(Boolean).length+" / 3";$("tasks").innerHTML=Object.entries(labels).map(([k,v])=>'<li class="'+(state.done[k]?"done":"")+'">'+(state.done[k]?"✓":"○")+" "+v+"</li>").join("");}
function loop(now){if(mode!=="play"||!renderer)return;const dt=Math.min(.10,(now-last)/1000);last=now;
 if(!state.paused){const dx=(keys.has("right")?1:0)-(keys.has("left")?1:0),dz=(keys.has("down")?1:0)-(keys.has("up")?1:0);const length=Math.hypot(dx,dz);if(length){state.x=THREE.MathUtils.clamp(state.x+dx/length*7.8*dt,-25,24.5);state.z=THREE.MathUtils.clamp(state.z+dz/length*7.8*dt,-18,25);heading=Math.atan2(dx,-dz);player.rotation.y=-heading;legs.forEach((l,i)=>l.rotation.x=Math.sin(now*.013+i*Math.PI)*.55);}else legs.forEach(l=>l.rotation.x=0);
 state.minutes+=dt*.78;if(state.minutes>=trip.deadline){finish(false);return;}hud();player.position.set(state.x,0,state.z);
 currentPoint=points.find(p=>Math.hypot(p.x-state.x,p.z-state.z)<4.0)||null;$("near").textContent=currentPoint?currentPoint.name:"Podejdź do punktu oznaczonego na mapie.";$("interact").disabled=!currentPoint;$("interact").textContent=currentPoint?"E · "+(currentPoint.id==="return"?"Zakończ dzień":"Odwiedź"):"E · Interakcja";
 const map=$("map-player");map.setAttribute("cx",45+(state.x+18)*2.5);map.setAttribute("cy",80+state.z*2.78);map.dataset.x=state.x.toFixed(2);map.dataset.z=state.z.toFixed(2);
 }
 cameraZoom+=(cameraTarget-cameraZoom)*Math.min(1,dt*9);if(Math.abs(cameraZoom-cameraTarget)<.015)cameraZoom=cameraTarget;
 const first=cameraZoom===0;
 player.visible=cameraZoom>.12;
 const forwardX=Math.sin(heading),forwardZ=-Math.cos(heading);
 // Keep the eye at walking height at the first-person endpoint; move back/up continuously.
 const back=13.5*cameraZoom, height=2.06+7.24*cameraZoom;
 const target=new THREE.Vector3(state.x-forwardX*back,height,state.z-forwardZ*back);
 if(camera.position.length()<1||first)camera.position.copy(target);else camera.position.lerp(target,.22);
 camera.lookAt(state.x+forwardX*(7-5*cameraZoom),2.06-.66*cameraZoom,state.z+forwardZ*(7-5*cameraZoom));
 camera.near=first?.08:.18;camera.updateProjectionMatrix();
 $("world").dataset.camera=first?"fpp":"tpp";$("world").dataset.avatar=String(player.visible);$("camera-mode").textContent=cameraTarget===0?"FPP":"TPP";
 renderer.render(scene,camera);frame=requestAnimationFrame(loop);}
function open(k,t,s,actions){state.paused=true;keys.clear();$("dialog-kicker").textContent=k;$("dialog-title").textContent=t;$("dialog-text").textContent=s;$("dialog-actions").replaceChildren();actions.forEach(([label,fn])=>{const b=document.createElement("button");b.textContent=label;b.addEventListener("click",fn);$("dialog-actions").append(b);});if(!$("dialog").open)$("dialog").showModal();}
function close(){$("dialog").close();if(state)state.paused=false;keys.clear();}
$("dialog").addEventListener("cancel",e=>{e.preventDefault();close();});
function mark(k){if(state.done[k])return false;state.done[k]=true;hud();return true;}
function interact(){if(mode!=="play"||state.paused||!currentPoint)return;
 const id=currentPoint.id;
 if(id==="map")open("PUNKT INFORMACJI","Mapa nadmorskiej dzielnicy","Lipawa (Liepāja) leży w zachodniej Łotwie, nad Bałtykiem. Na naszej stylizowanej mapie port jest na wschód, muzeum na północ, a punkt powrotu na południowy zachód.",[["Zapisz w dzienniku",()=>{mark("map");close();}]]);
 if(id==="museum")open("MUZEUM","Muzeum portowe",state.done.museum?"Bilet jest już opłacony. Porty łączą transport wodny z lądowym.":state.wallet<8?"Nie wystarczy pieniędzy na bilet.":"Bilet kosztuje w grze 8 €. Na wystawie dowiesz się, jak porty łączą transport morski i lądowy.",state.done.museum||state.wallet<8?[["Wróć",close]]:[["Kup bilet 8 €",()=>{if(!state.done.museum&&state.wallet>=8){state.wallet-=8;mark("museum");}close();}],["Nie teraz",close]]);
 if(id==="photo")open("PORT","Pamiątkowe zdjęcie","Widok na nabrzeże i stylizowaną latarnię. Zapisujesz pamiątkę w dzienniku gry, bez użycia kamery.",[["Zapisz zdjęcie",()=>{mark("photo");close();}]]);
 if(id==="return")open("POWRÓT","Koniec zwiedzania?","Możesz zakończyć wcześniej lub jeszcze odwiedzić atrakcje.",[["Zakończ dzień",()=>finish(true)],["Zwiedzaj dalej",close]]);
}
function finish(onTime){if($("dialog").open)close();keys.clear();clearWorld();screen("summary");const n=Object.values(state.done).filter(Boolean).length;$("summary-title").textContent=onTime?"Podróż zakończona":"Minęła godzina powrotu";$("summary-text").textContent=onTime?(n===3?"Brawo! Wszystkie atrakcje zaliczone i wróciłeś na czas.":"Wróciłeś na czas. Następnym razem odkryj pozostałe atrakcje."):"Nie udało się dotrzeć do punktu powrotu przed 17:00.";const stats=[["Atrakcje",n+" / 3"],["Portfel",state.wallet+" €"],["Godzina",time(state.minutes)]];$("summary-stats").innerHTML=stats.map(([a,b])=>"<div><small>"+a+"</small><strong>"+b+"</strong></div>").join("");}
function zoom(delta){if(mode!=="play")return;cameraTarget=THREE.MathUtils.clamp(cameraTarget+delta,0,1);}
function toggleCamera(){cameraTarget=cameraTarget===0?1:0;}
$("world").addEventListener("wheel",e=>{if(mode==="play"){e.preventDefault();zoom(e.deltaY>0?.25:-.25);}}, {passive:false});
$("zoom-in").addEventListener("click",()=>zoom(-.25));$("zoom-out").addEventListener("click",()=>zoom(.25));$("camera-mode").addEventListener("click",toggleCamera);
function pause(){if(mode!=="play"||state.paused)return;open("PAUZA","Chwila odpoczynku","Czas w grze jest zatrzymany.",[["Wznów",close],["Zacznij od nowa",()=>{close();clearWorld();screen("menu");}]]);}
$("pause").addEventListener("click",pause);$("interact").addEventListener("click",interact);$("retry").addEventListener("click",()=>screen("menu"));
const keymap={w:"up",arrowup:"up",s:"down",arrowdown:"down",a:"left",arrowleft:"left",d:"right",arrowright:"right"};
window.addEventListener("keydown",e=>{if(mode!=="play")return;const k=e.key.toLowerCase();if(keymap[k]){e.preventDefault();if(!state.paused)keys.add(keymap[k]);}if((k==="e"||k==="enter")&&!state.paused){e.preventDefault();if(!e.repeat)interact();}if(k==="v"&&!state.paused&&!e.repeat)toggleCamera();if(k==="escape"&&!state.paused){e.preventDefault();pause();}});
window.addEventListener("keyup",e=>keys.delete(keymap[e.key.toLowerCase()]));window.addEventListener("blur",()=>keys.clear());document.addEventListener("visibilitychange",()=>{if(document.hidden)keys.clear();});
document.querySelectorAll("[data-move]").forEach(b=>{b.addEventListener("pointerdown",e=>{e.preventDefault();if(!state.paused){b.setPointerCapture(e.pointerId);keys.add(b.dataset.move);}});for(const t of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(t,()=>keys.delete(b.dataset.move));});
