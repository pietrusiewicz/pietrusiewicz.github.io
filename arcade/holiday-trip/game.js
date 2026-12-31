"use strict";
const $=id=>document.getElementById(id);
const routes={liepaja:{name:"Lipawa",from:"Elbląg",budget:48,deadline:1020,land:"Elbląg → Suwałki → Kowno → Kłajpeda → Lipawa",air:"Elbląg → lotnisko → Ryga (przesiadka) → Lipawa"}};
const transports={
 car:{name:"Samochód",icon:"AUTO",cost:18,arrival:625,detail:"Własne tempo"},
 coach:{name:"Autokar",icon:"BUS",cost:12,arrival:670,detail:"Więcej kieszonkowego"},
 plane:{name:"Samolot",icon:"LOT",cost:25,arrival:575,detail:"Transfer i przesiadka"}
};
const points=HolidayMap.points;
const labels={map:"Poznaj mapę",museum:"Odwiedź muzeum (8 €)",photo:"Zrób pamiątkowe zdjęcie"};
let mode="menu",trip=routes.liepaja,selected="coach",state,journeyTimer,renderer,scene,camera,player,legs=[],last=0,keys=new Set(),currentPoint=null,frame=0,cameraZoom=1,cameraTarget=1,heading=0,pitch=0,drag=null,lastUnlock=-Infinity,hudSignature="";
function screen(name){mode=name;for(const x of ["menu","journey","play","summary"])$(x).hidden=x!==name;}
function choose(k){selected=k;document.querySelectorAll(".transport").forEach(b=>b.setAttribute("aria-pressed",b.dataset.kind===k));}
for(const [k,v] of Object.entries(transports)){const b=document.createElement("button");b.className="transport";b.dataset.kind=k;b.innerHTML='<small>'+v.icon+'</small><strong>'+v.name+'</strong><span>'+v.cost+' € · '+time(v.arrival)+'</span><small>'+v.detail+'</small>';b.addEventListener("click",()=>choose(k));$("transport").append(b);}
choose(selected);
function time(m){m=Math.floor(m);return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");}
function start(){trip=routes[$("route-choice").value];const t=transports[selected];state={wallet:trip.budget-t.cost,minutes:t.arrival,done:{map:false,museum:false,photo:false},paused:false,x:points[0].x+10,z:points[0].z-2};$("journey-title").textContent=t.name+" do Lipawy";$("journey-route").textContent=selected==="plane"?trip.air:trip.land;$("journey-info").textContent="Koszt w grze: "+t.cost+" € · Przyjazd: "+time(t.arrival);$("vehicle").textContent=t.icon;screen("journey");clearTimeout(journeyTimer);journeyTimer=setTimeout(arrive,4100);}
$("depart").addEventListener("click",start);$("skip").addEventListener("click",arrive);
function clearWorld(){if(document.pointerLockElement)document.exitPointerLock();drag=null;if(frame)cancelAnimationFrame(frame);frame=0;if(renderer){scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});renderer.dispose();renderer.domElement.remove();renderer=null;}}
function arrive(){if(mode!=="journey")return;clearTimeout(journeyTimer);screen("play");try{build();hud();last=performance.now();frame=requestAnimationFrame(loop);open("WITAJ W LIPAWIE","Dzień dobry, podróżniku!","Masz trzy atrakcje i czas do 17:00. Spacerujesz po fragmencie centrum Lipawy, z rzeczywistymi obrysami budynków i dróg z OpenStreetMap. Wysokości i wygląd są stylizowane. Ruszaj w stronę mapy, muzeum albo portu. Wróć do pomarańczowego punktu na mapie. Na komputerze kliknij raz w widok, potem ruszaj myszą bez przytrzymywania. Esc zwalnia kursor.",[["Zwiedzam",close]]);}catch(e){clearWorld();open("PROBLEM Z GRAFIKĄ","Nie można uruchomić 3D","Sprawdź, czy przeglądarka obsługuje WebGL. Możesz wrócić do wyboru podróży.",[["Powrót",()=>{close();screen("menu");}]]);}}
function mat(color){return new THREE.MeshStandardMaterial({color,roughness:.92});}
function mesh(g,c,x,y,z,parent=scene){const m=new THREE.Mesh(g,mat(c));m.position.set(x,y,z);parent.add(m);return m;}
function box(w,h,d,c,x,y,z,parent){return mesh(new THREE.BoxGeometry(w,h,d),c,x,y,z,parent);}
function cylinder(r1,r2,h,c,x,y,z,parent,n=10){return mesh(new THREE.CylinderGeometry(r1,r2,h,n),c,x,y,z,parent);}
function person(x,z,coat,hero=false){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);cylinder(.42,.36,.83,coat,0,1.33,0,g);mesh(new THREE.SphereGeometry(.31,10,8),0xecc5a3,0,2.03,0,g);mesh(new THREE.SphereGeometry(.33,10,6,0,Math.PI*2,0,Math.PI*.50),0x594236,0,2.04,0,g);for(const n of [-1,1]){const l=box(.23,.75,.22,0x243b50,n*.19,.40,0,g);box(.28,.18,.42,0x443832,n*.19,.10,-.08,g);box(.19,.65,.22,coat,n*.52,1.31,0,g);if(hero)legs.push(l);}if(hero){box(.66,.7,.28,0xd78c45,0,1.33,.42,g);box(.54,.18,.32,0xc67334,0,1.63,.43,g);}return g;}
function marker(p){cylinder(.25,.25,2.7,0x576369,p.x,1.35,p.z);mesh(new THREE.OctahedronGeometry(.63),p.color,p.x,3.05,p.z);cylinder(1.8,1.8,.045,p.color,p.x,.03,p.z);}
function build(){
 clearWorld();legs=[];cameraZoom=1;cameraTarget=1;heading=0;pitch=0;lastUnlock=-Infinity;$("world").dataset.mouseLocked="false";$("look-help").textContent=idleHelp;scene=new THREE.Scene();scene.background=new THREE.Color(0x9bd4e4);scene.fog=new THREE.Fog(0x9bd4e4,160,440);
 camera=new THREE.PerspectiveCamera(62,1,.1,500);
 renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"low-power"});renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.4));$("world").appendChild(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xffefd7,0x496b66,2));const sun=new THREE.DirectionalLight(0xffdfaf,2.2);sun.position.set(-30,60,-16);scene.add(sun);
 HolidayMap.render(scene);HolidayMap.minimap($("map-svg"));points.forEach(marker);
 player=person(state.x,state.z,0x2b6477,true);resize();
}
function resize(){if(!renderer||mode!=="play")return;const w=$("world").clientWidth,h=$("world").clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}window.addEventListener("resize",resize);
function hud(){const signature=[Math.floor(state.minutes),state.wallet,...Object.values(state.done)].join("|");if(signature===hudSignature)return;hudSignature=signature;$("clock").textContent=time(state.minutes);$("wallet").textContent=state.wallet+" €";$("progress").textContent=Object.values(state.done).filter(Boolean).length+" / 3";$("tasks").innerHTML=Object.entries(labels).map(([k,v])=>'<li class="'+(state.done[k]?"done":"")+'">'+(state.done[k]?"✓":"○")+" "+v+"</li>").join("");}
function loop(now){if(mode!=="play"||!renderer)return;const dt=Math.min(.10,(now-last)/1000);last=now;
 if(!state.paused){
 if(keys.has("look-left"))heading-=dt*1.65;if(keys.has("look-right"))heading+=dt*1.65;
 if(keys.has("look-up"))pitch=Math.min(.85,pitch+dt*1.2);if(keys.has("look-down"))pitch=Math.max(-.85,pitch-dt*1.2);
 const dx=(keys.has("right")?1:0)-(keys.has("left")?1:0),dz=(keys.has("down")?1:0)-(keys.has("up")?1:0),length=Math.hypot(dx,dz);
 if(length){const fx=Math.sin(heading),fz=-Math.cos(heading),rx=Math.cos(heading),rz=Math.sin(heading);const mx=(rx*dx-fx*dz)/length,mz=(rz*dx-fz*dz)/length;[state.x,state.z]=HolidayMap.move(state.x,state.z,mx*8.6*dt,mz*8.6*dt);player.rotation.y=-Math.atan2(mx,-mz);legs.forEach((l,i)=>l.rotation.x=Math.sin(now*.013+i*Math.PI)*.55);}else legs.forEach(l=>l.rotation.x=0);
 state.minutes+=dt*.78;if(state.minutes>=trip.deadline){finish(false);return;}hud();player.position.set(state.x,0,state.z);
 currentPoint=points.find(p=>Math.hypot(p.x-state.x,p.z-state.z)<9.0)||null;$("near").textContent=currentPoint?currentPoint.name:"Podejdź do punktu oznaczonego na mapie.";$("interact").disabled=!currentPoint;$("interact").textContent=currentPoint?"E · "+(currentPoint.id==="return"?"Zakończ dzień":"Odwiedź"):"E · Interakcja";
 const map=$("map-player");map.setAttribute("transform","translate("+state.x+" "+state.z+") rotate("+(heading*180/Math.PI)+")");map.dataset.x=state.x.toFixed(2);map.dataset.z=state.z.toFixed(2);
 }
 cameraZoom+=(cameraTarget-cameraZoom)*Math.min(1,dt*9);if(Math.abs(cameraZoom-cameraTarget)<.015)cameraZoom=cameraTarget;
 const first=cameraZoom===0;
 player.visible=cameraZoom>.12;
 const forwardX=Math.sin(heading),forwardZ=-Math.cos(heading);
 // The first-person camera is at eye height; the third-person orbit respects mapped walls.
 const desired=10.5*cameraZoom,back=first?0:HolidayMap.cameraDistance(state.x,state.z,forwardX,forwardZ,desired);
 const height=2.06+(4.0-Math.sin(pitch)*3.1)*cameraZoom;
 const target=new THREE.Vector3(state.x-forwardX*back,height,state.z-forwardZ*back);
 if(camera.position.length()<1||first)camera.position.copy(target);else camera.position.lerp(target,.32);
 if(first){camera.lookAt(state.x+forwardX*20,2.06+Math.tan(pitch)*20,state.z+forwardZ*20);}
 else {camera.lookAt(state.x+forwardX*4,2.06+Math.tan(pitch)*6,state.z+forwardZ*4);}
 camera.near=first?.08:.18;camera.updateProjectionMatrix();
 $("world").dataset.camera=first?"fpp":"tpp";$("world").dataset.avatar=String(player.visible);$("world").dataset.yaw=heading.toFixed(5);$("world").dataset.pitch=pitch.toFixed(5);$("camera-mode").textContent=cameraTarget===0?"FPP":"TPP";
 renderer.render(scene,camera);frame=requestAnimationFrame(loop);}
function open(k,t,s,actions){if(document.pointerLockElement)document.exitPointerLock();drag=null;state.paused=true;keys.clear();$("dialog-kicker").textContent=k;$("dialog-title").textContent=t;$("dialog-text").textContent=s;$("dialog-actions").replaceChildren();actions.forEach(([label,fn])=>{const b=document.createElement("button");b.textContent=label;b.addEventListener("click",fn);$("dialog-actions").append(b);});if(!$("dialog").open)$("dialog").showModal();}
function close(){$("dialog").close();if(state)state.paused=false;keys.clear();}
$("dialog").addEventListener("cancel",e=>{e.preventDefault();close();});
function mark(k){if(state.done[k])return false;state.done[k]=true;hud();return true;}
function interact(){if(mode!=="play"||state.paused||!currentPoint)return;
 const id=currentPoint.id;
 if(id==="map")open("PUNKT INFORMACJI","Mapa nadmorskiej dzielnicy","Lipawa (Liepāja) leży w zachodniej Łotwie, nad Bałtykiem. Mapa pokazuje prawdziwy układ ulic. Muzeum znajduje się przy Kūrmājas prospekts, kanał na północ, a punkt powrotu na południowy zachód.",[["Zapisz w dzienniku",()=>{mark("map");close();}]]);
 if(id==="museum")open("MUZEUM","Liepājas muzejs",state.done.museum?"Bilet jest już opłacony. Porty łączą transport wodny z lądowym.":state.wallet<8?"Nie wystarczy pieniędzy na bilet.":"Bilet kosztuje w grze 8 €. Na wystawie dowiesz się, jak porty łączą transport morski i lądowy.",state.done.museum||state.wallet<8?[["Wróć",close]]:[["Kup bilet 8 €",()=>{if(!state.done.museum&&state.wallet>=8){state.wallet-=8;mark("museum");}close();}],["Nie teraz",close]]);
 if(id==="photo")open("PORT","Pamiątkowe zdjęcie","Widok w stronę Tirdzniecības kanāls (Kanału Handlowego). Zapisujesz pamiątkę w dzienniku gry, bez użycia kamery.",[["Zapisz zdjęcie",()=>{mark("photo");close();}]]);
 if(id==="return")open("POWRÓT","Koniec zwiedzania?","Możesz zakończyć wcześniej lub jeszcze odwiedzić atrakcje.",[["Zakończ dzień",()=>finish(true)],["Zwiedzaj dalej",close]]);
}
function finish(onTime){if($("dialog").open)close();keys.clear();clearWorld();screen("summary");const n=Object.values(state.done).filter(Boolean).length;$("summary-title").textContent=onTime?"Podróż zakończona":"Minęła godzina powrotu";$("summary-text").textContent=onTime?(n===3?"Brawo! Wszystkie atrakcje zaliczone i wróciłeś na czas.":"Wróciłeś na czas. Następnym razem odkryj pozostałe atrakcje."):"Nie udało się dotrzeć do punktu powrotu przed 17:00.";const stats=[["Atrakcje",n+" / 3"],["Portfel",state.wallet+" €"],["Godzina",time(state.minutes)]];$("summary-stats").innerHTML=stats.map(([a,b])=>"<div><small>"+a+"</small><strong>"+b+"</strong></div>").join("");}
function zoom(delta){if(mode!=="play")return;cameraTarget=THREE.MathUtils.clamp(cameraTarget+delta,0,1);}
function toggleCamera(){cameraTarget=cameraTarget===0?1:0;}
$("world").addEventListener("wheel",e=>{if(mode==="play"){e.preventDefault();zoom(e.deltaY>0?.25:-.25);}}, {passive:false});
function bindAction(button,action){let lastTouch=-Infinity;button.addEventListener("pointerup",e=>{if(e.pointerType!=="touch")return;const r=button.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;e.preventDefault();lastTouch=performance.now();action();});button.addEventListener("click",e=>{if(e.pointerType==="touch"||(e.detail>0&&performance.now()-lastTouch<550))return;action();});}
bindAction($("zoom-in"),()=>zoom(-.25));bindAction($("zoom-out"),()=>zoom(.25));bindAction($("camera-mode"),toggleCamera);
function pause(){if(mode!=="play"||state.paused)return;open("PAUZA","Chwila odpoczynku","Czas w grze jest zatrzymany.",[["Wznów",close],["Zacznij od nowa",()=>{close();clearWorld();screen("menu");}]]);}
bindAction($("pause"),pause);bindAction($("interact"),interact);$("retry").addEventListener("click",()=>screen("menu"));
const keymap={j:"look-left",l:"look-right",i:"look-up",k:"look-down",w:"up",arrowup:"up",s:"down",arrowdown:"down",a:"left",arrowleft:"left",d:"right",arrowright:"right"};
window.addEventListener("keydown",e=>{if(mode!=="play")return;const k=e.key.toLowerCase();if(keymap[k]){e.preventDefault();if(!state.paused)keys.add(keymap[k]);}if((k==="e"||k==="enter")&&!state.paused){e.preventDefault();if(!e.repeat)interact();}if(k==="v"&&!state.paused&&!e.repeat)toggleCamera();if(k==="escape"&&!state.paused){e.preventDefault();if(document.pointerLockElement){keys.clear();document.exitPointerLock();return;}if(performance.now()-lastUnlock<250)return;pause();}});
window.addEventListener("keyup",e=>keys.delete(keymap[e.key.toLowerCase()]));window.addEventListener("blur",()=>keys.clear());document.addEventListener("visibilitychange",()=>{if(document.hidden)keys.clear();});
document.querySelectorAll("[data-move]").forEach(b=>{b.addEventListener("pointerdown",e=>{e.preventDefault();if(!state.paused){b.setPointerCapture(e.pointerId);keys.add(b.dataset.move);}});for(const t of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(t,()=>keys.delete(b.dataset.move));});

function look(dx,dy){if(mode!=="play"||state.paused)return;heading+=dx*.0045;pitch=THREE.MathUtils.clamp(pitch-dy*.0045,-.85,.85);}
const view=$("world"),mouseButton=$("mouse-look"),lookHelp=$("look-help");
const idleHelp="WASD: ruch · kliknij raz widok lub Steruj myszą · kółko / V: kamera · E: akcja";
const lockedHelp="Mysz aktywna: patrz bez przytrzymywania · WASD: ruch · kółko / V: kamera · Esc: uwolnij kursor";
const fallbackHelp="Mysz niedostępna: przeciągnij widok lub użyj J/L/I/K · WASD: ruch · kółko / V: kamera";
function requestLook(){
 if(mode!=="play"||state.paused||!renderer||document.pointerLockElement)return;
 const failed=()=>{if(mode==="play"&&!document.pointerLockElement)lookHelp.textContent=fallbackHelp;};
 try{if(!renderer.domElement.requestPointerLock){failed();return;}const pending=renderer.domElement.requestPointerLock();if(pending?.catch)pending.catch(failed);}catch{failed();}
}
view.addEventListener("pointerdown",e=>{if(mode!=="play"||state.paused||document.pointerLockElement||e.button!==0)return;e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false};view.setPointerCapture(e.pointerId);view.classList.add("dragging");});
view.addEventListener("pointermove",e=>{if(!drag||drag.id!==e.pointerId)return;if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)>4)drag.moved=true;look(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;});
function clearDrag(){drag=null;view.classList.remove("dragging");}
view.addEventListener("pointerup",e=>{const activate=drag&&drag.id===e.pointerId&&!drag.moved&&e.pointerType==="mouse"&&!state.paused;clearDrag();if(view.hasPointerCapture(e.pointerId))view.releasePointerCapture(e.pointerId);if(activate)requestLook();});
for(const event of ["pointercancel","lostpointercapture"])view.addEventListener(event,clearDrag);
mouseButton.addEventListener("click",requestLook);
document.addEventListener("mousemove",e=>{if(document.pointerLockElement===renderer?.domElement)look(e.movementX,e.movementY);});
document.addEventListener("pointerlockerror",()=>{if(mode==="play")lookHelp.textContent=fallbackHelp;});
document.addEventListener("pointerlockchange",()=>{const locked=!!document.pointerLockElement;view.classList.toggle("locked",locked);mouseButton.textContent=locked?"Esc: uwolnij":"Steruj myszą";lookHelp.textContent=locked?lockedHelp:idleHelp;view.dataset.mouseLocked=String(locked);if(!locked)lastUnlock=performance.now();keys.clear();});
window.addEventListener("blur",clearDrag);
