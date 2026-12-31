"use strict";
const $=id=>document.getElementById(id);
const routes={liepaja:{name:"Lipawa",from:"Elbląg",budget:48,deadline:1020,land:"Elbląg → Suwałki → Kowno → Kłajpeda → Lipawa",air:"Elbląg → lotnisko → Ryga (przesiadka) → Lipawa"}};
const transports={
 car:{name:"Samochód",icon:"AUTO",cost:18,arrival:625,detail:"Własne tempo"},
 coach:{name:"Autokar",icon:"BUS",cost:12,arrival:670,detail:"Więcej kieszonkowego"},
 plane:{name:"Samolot",icon:"LOT",cost:25,arrival:575,detail:"Transfer i przesiadka"}
};
const points=HolidayMap.points;
function cityStage(){return !!state&&!state.ride&&!state.airport&&!state.ground;}
function groundHeight(x,z){return cityStage()?(HolidayMap.heightAt(x,z)??0):0;}
function activeWorld(){return state?.ground?PassengerScene:state?.airport?AirportScene:HolidayMap;}
function activePoints(){return state?.ground?PassengerScene.points(state.ground):state?.airport?AirportScene.points(state.airport):points;}
const labels={map:"Poznaj mapę",museum:"Odwiedź muzeum (8 €)",photo:"Zrób pamiątkowe zdjęcie"};
let mode="menu",trip=routes.liepaja,selected="coach",state,journeyTimer,renderer,scene,camera,player,legs=[],last=0,keys=new Set(),currentPoint=null,frame=0,cameraZoom=1,cameraTarget=1,heading=0,pitch=0,drag=null,lastUnlock=-Infinity,hudSignature="";
function screen(name){mode=name;for(const x of ["menu","journey","play","summary"])$(x).hidden=x!==name;}
function choose(k){selected=k;document.querySelectorAll(".transport").forEach(b=>b.setAttribute("aria-pressed",b.dataset.kind===k));}
for(const [k,v] of Object.entries(transports)){const b=document.createElement("button");b.className="transport";b.dataset.kind=k;b.innerHTML='<small>'+v.icon+'</small><strong>'+v.name+'</strong><span>'+v.cost+' € · '+time(v.arrival)+'</span><small>'+v.detail+'</small>';b.addEventListener("click",()=>choose(k));$("transport").append(b);}
choose(selected);
function time(m){m=Math.floor(m);return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");}
function start(){trip=routes[$("route-choice").value];const t=transports[selected];state={wallet:trip.budget-t.cost,minutes:t.arrival,done:{map:false,museum:false,photo:false},paused:false,airport:null,airportChecked:false,airportMilestones:0,x:points[0].x+10,z:points[0].z-2};if(selected==="plane"){beginAirport("departure");return;}beginGround(selected);}
$("depart").addEventListener("click",start);$("skip").addEventListener("click",arrive);
let mapStream=null;
function clearWorld(){mapStream?.dispose();mapStream=null;if(document.pointerLockElement)document.exitPointerLock();drag=null;if(frame)cancelAnimationFrame(frame);frame=0;if(renderer){if(player?.userData?.human){player.remove(player.userData.human.rig);player.userData.human.dispose();}scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});renderer.dispose();renderer.domElement.remove();renderer=null;}}
function runScene(k,title,text,actions){
 screen("play");hudSignature="";currentPoint=null;
 try{build();hud();last=performance.now();frame=requestAnimationFrame(loop);open(k,title,text,actions);}
 catch(e){clearWorld();open("PROBLEM Z GRAFIKĄ","Nie można uruchomić 3D","Sprawdź, czy przeglądarka obsługuje WebGL. Możesz wrócić do wyboru podróży.",[["Powrót",()=>{close();screen("menu");}]]);}
}
function beginGround(k){
 state.ground=k;state.groundChecked=false;state.ride=null;[state.x,state.z]=PassengerScene.stage(k).spawn;
 runScene("PODRÓŻ TESTOWA",k==="coach"?"Zbiórka autokaru":"Samochod czeka","Podejdź do osoby czekającej, potwierdz gotowość i wejdź do pojazdu. Przejazd jest stylizowany i skrócony.",[["Zaczynam",close],["Pomiń podróż",arrive]]);
}
function beginRide(kind,next){
 state.ground=null;state.airport=null;state.ride={kind,next,elapsed:0,duration:kind==="plane"?24:32};state.x=0;state.z=0;
 runScene("PODRÓŻ TESTOWA","Na pokladzie",kind==="plane"?"Zobacz start, przelot oraz lądowanie z okna.":"Obserwuj mijane drogi, drzewa i zabudowania. Czas podróży jest skrócony.",[["Ruszamy",close],["Pomiń przejazd",completeRide]]);
}
function completeRide(){const next=state.ride?.next;if(!next)return;window.HolidayPhone?.closeForStage();if(next==="transfer"){state.ride=null;beginAirport("transfer");}else arrive();}
function groundInteract(id){
 if(id==="pickup"){open("SPOTKANIE",state.ground==="coach"?"Opiekun grupy czeka":"Rodzina czeka",state.ground==="coach"?"Zbiórka zakończona, możesz podejsc do autokaru.":"Bagaż jest gotowy. Podejdź do drzwi pasażera.",[["Jestem gotowy",()=>{state.groundChecked=true;hud();close()}]]);return}
 if(!state.groundChecked){open("PODRÓŻ","Najpierw potwierdz zbiórkę","Podejdź do czekającej osoby.",[["Wracam",close]]);return}
 open("BOARDING","Wsiadasz do pojazdu","Zajmij miejsce i ruszaj w drogę.",[["Wsiadam",()=>beginRide(state.ground,"lipawa")],["Jeszcze chwila",close]]);
}
function beginAirport(stage){
 clearTimeout(journeyTimer);if($("dialog").open)close();state.ride=null;state.ground=null;state.airport=stage;state.airportChecked=false;[state.x,state.z]=AirportScene.stage(stage).spawn;
 const departure=stage==="departure";
 runScene("LOTNISKO · SYMULACJA",departure?"Terminal odlotów":"Przesiadka w Rydze",departure?"To fikcyjny terminal podróży testowej, nie prawdziwy plan lotniska. Podejdź do punktu odprawy, potwierdź kartę pokładową, a potem idź do bramki A12. Na komputerze kliknij widok raz i patrz myszą.":"Pierwszy lot zakończony. Przejdź do tablicy przesiadek, sprawdź bramkę B04, a następnie wejdź na pokład do Lipawy. To stylizowana scenka, nie rzeczywisty rozkład połączeń.",[["Zaczynam",close],["Pomiń podróż",arrive]]);
}
function arrive(){if(mode!=="journey"&&!(mode==="play"&&(state?.airport||state?.ground||state?.ride)))return;clearTimeout(journeyTimer);if($("dialog").open)close();state.airport=null;state.ground=null;state.ride=null;state.x=points[0].x+10;state.z=points[0].z-2;runScene("WITAJ W LIPAWIE","Dzień dobry, podróżniku!","Masz trzy atrakcje i czas do 17:00. Spacerujesz po fragmencie centrum Lipawy, z rzeczywistymi obrysami budynków i dróg z OpenStreetMap. Wysokość terenu pochodzi z pomiarów LiDAR LĢIA (siatka 10 m, przybliżona). Wygląd i niepomierzone wysokości budynków są stylizowane. Ruszaj w stronę mapy, muzeum albo portu. Wróć do pomarańczowego punktu na mapie. Na komputerze kliknij raz w widok, potem ruszaj myszą bez przytrzymywania. Esc zwalnia kursor.",[["Zwiedzam",close]]);}
function mat(color){return new THREE.MeshStandardMaterial({color,roughness:.92});}
function mesh(g,c,x,y,z,parent=scene){const m=new THREE.Mesh(g,mat(c));m.position.set(x,y,z);parent.add(m);return m;}
function box(w,h,d,c,x,y,z,parent){return mesh(new THREE.BoxGeometry(w,h,d),c,x,y,z,parent);}
function cylinder(r1,r2,h,c,x,y,z,parent,n=10){return mesh(new THREE.CylinderGeometry(r1,r2,h,n),c,x,y,z,parent);}
// Articulated original avatar. Legs, shoes and arms share their joint
// pivots; world displacement drives the gait, not elapsed time or held keys.
function person(x,z,coat,hero=false){
 if(hero&&window.ArcadeHuman){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);if(state?.ride)return g;const model=ArcadeHuman.create(THREE,window.ArcadeHumanData,window.HolidayCharacter?.load());g.add(model.rig);model.rig.scale.setScalar(1.055);g.rotation.y=Math.PI;g.userData.human=model;g.userData.gait=model.gait;g.userData.rig=model.rig;g.userData.joints=['l','r'].map(k=>({hip:model.bones['thigh_'+k],knee:model.bones['calf_'+k],shoe:model.bones['foot_'+k],shoulder:model.bones['upperarm_'+k],elbow:model.bones['lowerarm_'+k]}));legs.push(...g.userData.joints.map(j=>j.hip));return g;}

 // Same dimensions in metres as the projected Goal Atlas player.
 const {body:shape,palette}=ArcadeGait.figure
 const g=new THREE.Group(),rig=new THREE.Group(),body=new THREE.Group()
 g.position.set(x,0,z);scene.add(g);g.add(rig);rig.add(body);body.position.y=.88
 const {skin,hair,trim,denim,shoe:shoeColor}=palette
 function oval(rx,ry,rz,color,x,y,z,parent=body,n=10){
  const m=mesh(new THREE.SphereGeometry(1,n,Math.ceil(n*.65)),color,x,y,z,parent)
  m.scale.set(rx,ry,rz);return m
 }
 // Elliptical sections, bottom to top. Last coordinate shifts the profile forward/back.
 function form(parent,color,sections,count=14){
  const pos=[],idx=[]
  for(const [y,w,d,z=0] of sections)for(let j=0;j<count;j++){
   const a=j*2*Math.PI/count,i=pos.length/3,k=i-j+(j+1)%count
   pos.push(w*Math.sin(a),y,z+d*Math.cos(a))
   if(i>=count)idx.push(i-count,k-count,k,i-count,k,i)
  }
  for(const base of [0,(sections.length-1)*count])for(let i=1;i<count-1;i++){
   if(base)idx.push(base,base+i,base+i+1);else idx.push(0,i+1,i)
  }
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals()
  return mesh(geo,color,0,0,0,parent)
 }
 const {waist,chest,head,neck,hand}=shape
 form(body,denim,[[-.107,.171,.101],[-.04,.186,.121],[.037,.165,.111]])
 form(body,coat,[[0,.18,.122],[.042,.183,.126],[.15,waist,.114],[.29,.185,.132,-.01],
  [.395,chest,.138,-.012],[.475,.218,.122],[.519,.189,.108],[.561,.087,.085]],20)
 form(body,trim,[[.005,.186,.127],[.024,.188,.132]])
 form(body,skin,[[.51,neck+.025,.08],[.583,neck,.063],[.67,neck,.07,-.009]])
 form(body,trim,[[.539,.122,.095],[.565,.094,.084],[.579,.089,.075]])
 for(const n of [-1,1]){
  const lapel=box(.058,.093,.017,trim,n*.057,.516,-.105,body)
  lapel.rotation.z=-n*.53;lapel.rotation.x=.45
 }
 for(const y of [.43,.457])oval(.006,.006,.006,0xf6e7c7,0,y,-.143)
 // Chin, cheekbones and temples share one continuous surface.
 form(body,skin,[[.616,.036,.055,-.036],[.64,.072,.077,-.026],[.685,.094,.095,-.014],
  [.735,head,.104,-.009],[.791,head,.102],[.842,.089,.083],[.866,.045,.045]],20)
 for(const n of [-1,1]){
  oval(.018,.031,.019,skin,n*head,.729,-.002)
  oval(.009,.019,.008,0xb36a45,n*(head+.003),.73,-.015)
  const x=n*shape.eye
  oval(.023,.006,.007,hair,x,.765,-.103).rotation.z=-n*.12
  oval(.016,.008,.006,0xf7e5d0,x,.745,-.105)
  oval(.007,.008,.005,0x382622,x,.745,-.11)
  oval(.012,.036,.027,hair,n*.099,.784,-.024)
 }
 oval(.016,.03,.017,0xc17a52,0,.722,-.11)
 oval(.023,.006,.006,0x874838,0,.672,-.108)
 oval(.113,.079,.114,hair,0,.821,.007,body,16)
 oval(.106,.092,.063,hair,0,.77,.055,body,14)
 oval(.09,.043,.058,hair,-.019,.838,-.061,body,14).rotation.z=.22
 oval(.071,.018,.032,0x483538,-.012,.857,-.085).rotation.z=.24
 const joints=[]
 for(const n of [-1,1]){
  const hip=new THREE.Group(),knee=new THREE.Group(),shoe=new THREE.Group()
  rig.add(hip);hip.position.set(n*.105,.82,0);hip.add(knee);knee.position.y=-.36;knee.add(shoe);shoe.position.y=-.35
  form(hip,denim,[[-.36,.068,.07],[-.29,.074,.081],[-.16,.093,.101],[.008,.097,.106]])
  oval(.072,.071,.074,denim,0,0,0,knee)
  form(knee,denim,[[-.344,.054,.06],[-.28,.052,.055],[-.12,.071,.075,.011],[-.04,.068,.069],[.001,.066,.065]])
  form(knee,trim,[[-.336,.057,.061],[-.309,.056,.061]])
  form(shoe,shoeColor,[[-.053,.081,.142,-.057],[-.014,.078,.141,-.058],[.025,.072,.116,-.037],[.058,.061,.077,-.007]])
  form(shoe,trim,[[-.078,.078,.141,-.057],[-.051,.083,.145,-.057]])
  for(let i=0;i<3;i++)box(.072,.01,.012,0xf5eddc,0,.026+i*.009,-.14+i*.021,shoe)
  const shoulder=new THREE.Group(),elbow=new THREE.Group()
  body.add(shoulder);shoulder.position.set(n*.235,.48,0);shoulder.add(elbow);elbow.position.y=-.30
  form(shoulder,coat,[[-.162,.073,.077],[-.052,.079,.089],[.004,.073,.08],[.04,.051,.056],[.052,.018,.026]]).position.x=-n*.014
  form(shoulder,trim,[[-.17,.074,.079],[-.147,.076,.08]])
  form(shoulder,skin,[[-.303,.047,.049],[-.221,.06,.062],[-.15,.06,.062]])
  oval(.048,.051,.049,skin,0,0,0,elbow)
  form(elbow,skin,[[-.225,.032,.034],[-.155,.038,.041],[-.064,.052,.053],[0,.047,.048]])
  oval(.036,.054,hand,skin,0,-.251,0,elbow)
  oval(.02,.037,.017,skin,-n*.021,-.251,-.036,elbow).rotation.x=.32
  for(let i=0;i<4;i++)oval(.017,.036-.003*Math.abs(i-1),.012,skin,-n*.006,-.291,(i-1.5)*.018,elbow,8).rotation.z=-n*.2
  if(n===-1){
   form(elbow,trim,[[-.205,.038,.041],[-.177,.039,.043]])
   oval(.009,.022,.021,0xbfc6b6,-.036,-.19,0,elbow)
  }
  joints.push({hip,knee,shoe,shoulder,elbow});if(hero)legs.push(hip)
 }
 if(hero){
  form(body,palette.pack,[[.074,.12,.07,.161],[.102,.164,.099,.173],[.333,.166,.098,.175],
   [.451,.148,.085,.168],[.494,.09,.06,.15]])
  oval(.141,.094,.044,0xb75c31,0,.204,.259)
  oval(.13,.009,.014,trim,0,.254,.293)
  oval(.085,.044,.008,0xe9a954,0,.386,.267)
  for(const n of [-1,1]){
   oval(.026,.214,.026,trim,n*.131,.329,-.115).rotation.z=-n*.036
   oval(.027,.048,.118,trim,n*.132,.512,-.021)
   box(.048,.03,.024,0xc3b590,n*.131,.302,-.138,body)
  }
 }
 // Batch static details on each joint into one vertex-coloured mesh. The
 // articulated groups remain independent; this saves draws on mobile.
 const paletteMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92});
 const batch=part=>{const parts=part.children.filter(child=>child.isMesh);if(!parts.length)return;const pos=[],normal=[],colors=[];
  for(const piece of parts){piece.updateMatrix();const geom=piece.geometry.index?piece.geometry.toNonIndexed():piece.geometry.clone();geom.applyMatrix4(piece.matrix);const p=geom.getAttribute('position'),n=geom.getAttribute('normal'),c=piece.material.color;
   for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));normal.push(n.getX(i),n.getY(i),n.getZ(i));colors.push(c.r,c.g,c.b);}geom.dispose();piece.geometry.dispose();piece.material.dispose();part.remove(piece);}
  const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geom.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));geom.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));part.add(new THREE.Mesh(geom,paletteMaterial));
 };
 if(!hero){
  // Waiting travellers are stationary. Bake all joint transforms in local space.
  const parts=[]
  for(const j of joints)j.elbow.rotation.x=.115
  rig.traverse(m=>{if(m.isMesh)parts.push(m)})
  for(const m of parts)g.attach(m)
  g.remove(rig);batch(g);return g
 }
 batch(body);for(const j of joints)for(const part of [j.hip,j.knee,j.shoe,j.shoulder,j.elbow])batch(part);
 g.userData.gait=ArcadeGait.create();g.userData.rig=rig;g.userData.body=body;g.userData.joints=joints;return g;
}
function animatePerson(g,dx,dz,dt){
 if(g.userData.human){const human=g.userData.human;const direction=Math.hypot(dx,dz)>1e-5?Math.atan2(dx,dz):g.rotation.y;const floor=groundHeight(state.x,state.z);const terrain=cityStage()?(x,z)=>groundHeight(state.x+x*Math.cos(direction)+z*Math.sin(direction),state.z-x*Math.sin(direction)+z*Math.cos(direction))-floor:null;HolidayHeroGait.apply(human,dx,dz,dt,terrain);if(Math.hypot(dx,dz)>1e-5)g.rotation.y=human.gait.direction;return;}

 const {gait,rig,body,joints}=g.userData;ArcadeGait.advance(gait,dx,dz,dt);
 if(Math.hypot(dx,dz)>1e-5)g.rotation.y=gait.direction-Math.PI;
 rig.position.y=gait.bob;body.rotation.x=-gait.lean;body.rotation.y=gait.torsoYaw;body.rotation.z=gait.torsoRoll;
 for(let i=0;i<2;i++){
  const j=joints[i],leg=i?gait.legRight:gait.legLeft,knee=i?gait.kneeRight:gait.kneeLeft,arm=i?gait.armRight:gait.armLeft;
  j.hip.rotation.x=leg;j.knee.rotation.x=knee;j.shoe.rotation.x=-(leg+knee)*.72;
  j.shoulder.rotation.x=arm;j.elbow.rotation.x=.115-(.235+.18*Math.abs(arm))*gait.weight;
 }
}
function marker(p){const y=groundHeight(p.x,p.z);if(state.airport||state.ground){const ring=mesh(new THREE.TorusGeometry(.92,.045,7,28),p.color,p.x,y+.035,p.z);ring.rotation.x=-Math.PI/2;mesh(new THREE.OctahedronGeometry(.25),p.color,p.x,y+1.68,p.z);return;}cylinder(.25,.25,2.7,0x576369,p.x,y+1.35,p.z);mesh(new THREE.OctahedronGeometry(.63),p.color,p.x,y+3.05,p.z);cylinder(1.8,1.8,.045,p.color,p.x,y+.03,p.z);}
function build(){
 clearWorld();legs=[];cameraZoom=(state.airport||state.ground||state.ride)?0:1;cameraTarget=cameraZoom;heading=state.ride?.kind==="plane"?1.05:0;pitch=0;lastUnlock=-Infinity;$("world").dataset.mouseLocked="false";$("look-help").textContent=idleHelp;scene=new THREE.Scene();scene.background=new THREE.Color(0x9bd4e4);scene.fog=new THREE.Fog(0x9bd4e4,85,118);
 camera=new THREE.PerspectiveCamera(62,1,.1,500);
 renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"low-power"});renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.4));$("world").appendChild(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xffefd7,0x496b66,2));const sun=new THREE.DirectionalLight(0xffdfaf,2.2);sun.position.set(-30,60,-16);scene.add(sun);
 if(state.ride){PassengerScene.renderRide(scene,state.ride.kind);$("map-svg").replaceChildren();$("map-svg").setAttribute("viewBox","0 0 100 40");$("map-svg").setAttribute("aria-label","Postęp podróży");}
 else{if(state.ground)PassengerScene.render(scene,state.ground,person);else if(state.airport)AirportScene.render(scene,state.airport);else mapStream=HolidayMap.render(scene,state.x,state.z);activeWorld().minimap($("map-svg"),state.ground||state.airport);activePoints().forEach(marker);}
 $("world").dataset.stage=state.ride?"ride-"+state.ride.kind:state.ground?"pickup-"+state.ground:state.airport||"lipawa";
 $("play").classList.toggle("riding",!!state.ride);document.querySelector(".osm-attribution").hidden=!!(state.airport||state.ground||state.ride);$("terrain-attribution").hidden=!cityStage();if(!cityStage())$("hud-location").removeAttribute("title");
 $("airport-skip").hidden=!(state.airport||state.ground||state.ride);$("airport-skip").textContent=state.ride?"Pomiń etap":state.airport?"Pomiń terminale":"Pomiń podróż";
 player=person(state.x,state.z,0x2b6477,true);player.position.y=groundHeight(state.x,state.z);resize();
}
function resize(){if(!renderer||mode!=="play")return;const w=$("world").clientWidth,h=$("world").clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}window.addEventListener("resize",resize);
function hud(){const altitude=cityStage()?HolidayMap.heightAt(state.x,state.z):null;const altitudeText=Number.isFinite(altitude)?"LIPAWA · "+altitude.toFixed(1).replace(".",",")+" m n.p.m.":"LIPAWA";const signature=[state.ride?Math.floor(state.ride.elapsed):state.ground||state.airport||"lipawa",state.groundChecked,state.airportMilestones,state.airportChecked,Math.floor(state.minutes),state.wallet,cityStage()?altitudeText:"",...Object.values(state.done)].join("|");if(signature===hudSignature)return;hudSignature=signature;
 $("wallet").textContent=state.wallet+" €";
 if(state.ride){
  const r=state.ride,pct=Math.min(100,Math.floor(r.elapsed/r.duration*100));
  $("hud-location").textContent=transports[r.kind].name.toUpperCase()+" / W DRODZE";$("clock").textContent=pct+"%";$("hud-goal").textContent="PODRÓŻ";$("progress").textContent=pct+"%";
  $("guide-title").textContent=r.kind==="plane"?(pct<20?"START":pct<80?"PRZELOT":"LĄDOWANIE"):"PRZEJAZD";$("tasks").innerHTML="<li>Obserwuj widok z pojazdu</li><li>"+(r.next==="transfer"?"Następnie terminal transferowy":"Następnie Lipawa")+"</li>";$("guide-footer").textContent="Skrócona, fikcyjna podróż."; $("map-legend").textContent="Postęp etapu: "+pct+"%";
 }else if(state.ground){
  const st=PassengerScene.stage(state.ground);$("hud-location").textContent=st.label;$("clock").textContent="START";$("hud-goal").textContent="PODRÓŻ";$("progress").textContent=(state.groundChecked?1:0)+" / 2";
  $("guide-title").textContent=st.label;$("tasks").innerHTML="<li>"+(state.groundChecked?"OK":"-")+" Potwierdz gotowość</li><li>Wejdz do pojazdu</li>";$("guide-footer").textContent="Fikcyjne miejsce odbioru.";$("map-legend").textContent="I spotkanie / B boarding";
 }else if(state.airport){
  const st=AirportScene.stage(state.airport),departure=state.airport==="departure";
  $("hud-location").textContent=departure?"ODLOT / ETAP 1":"TRANSFER / ETAP 2";$("clock").textContent=st.gate;$("hud-goal").textContent="PODRÓŻ";$("progress").textContent=state.airportMilestones+" / 4";
  $("guide-title").textContent=st.label;$("tasks").innerHTML='<li class="'+(state.airportChecked?"done":"")+'">'+(state.airportChecked?"✓":"○")+(departure?" Potwierdź kartę pokładową":" Sprawdź bramkę transferu")+'</li><li>○ Idź do bramki '+st.gate+' i wejdź na pokład</li>';
  $("guide-footer").textContent="Fikcyjny terminal. Czas zwiedzania zacznie się po przylocie.";$("map-legend").textContent="I informacja · "+st.gate+" bramka";
 }else{
  $("hud-location").textContent=altitudeText;$("hud-location").title="Przybliżony teren z LĢIA LiDAR, siatka 10 m, LAS-2000.5";$("clock").textContent=time(state.minutes);$("hud-goal").textContent="ZADANIA";$("progress").textContent=Object.values(state.done).filter(Boolean).length+" / 3";
  $("guide-title").textContent="DZIENNIK PODRÓŻY";$("tasks").innerHTML=Object.entries(labels).map(([k,v])=>'<li class="'+(state.done[k]?"done":"")+'">'+(state.done[k]?"✓":"○")+" "+v+"</li>").join("");$("guide-footer").textContent="Wróć do stacji przed 17:00.";$("map-legend").textContent="R powrót · M mapa · MU muzeum · P port";
 }
}
function loop(now){if(mode!=="play"||!renderer)return;const dt=Math.min(.10,(now-last)/1000);last=now;
 if(state.ride){
  if(!state.paused){if(keys.has("look-left"))heading-=dt*1.65;if(keys.has("look-right"))heading+=dt*1.65;if(keys.has("look-up"))pitch=Math.min(.85,pitch+dt*1.2);if(keys.has("look-down"))pitch=Math.max(-.85,pitch-dt*1.2);state.ride.elapsed+=dt;if(state.ride.elapsed>=state.ride.duration){completeRide();return}}
  player.visible=false;PassengerScene.updateRide(camera,state.ride.elapsed/state.ride.duration,cameraTarget>0,heading,pitch,state.paused?0:dt);$("world").dataset.camera=cameraTarget>0?"tpp":"fpp";$("world").dataset.avatar="false";$("camera-mode").textContent=cameraTarget>0?"TPP":"FPP";$("near").textContent="Jesteś pasażerem. Rozglądaj się lub pomiń etap.";$("interact").disabled=true;hud();window.HolidayPhone?.refreshJourney();renderer.render(scene,camera);frame=requestAnimationFrame(loop);return;
 }
 if(!state.paused){
 if(keys.has("look-left"))heading-=dt*1.65;if(keys.has("look-right"))heading+=dt*1.65;
 if(keys.has("look-up"))pitch=Math.min(.85,pitch+dt*1.2);if(keys.has("look-down"))pitch=Math.max(-.85,pitch-dt*1.2);
 const dx=(keys.has("right")?1:0)-(keys.has("left")?1:0),dz=(keys.has("down")?1:0)-(keys.has("up")?1:0),length=Math.hypot(dx,dz);
 const fromX=state.x,fromZ=state.z;
 if(length){const fx=Math.sin(heading),fz=-Math.cos(heading),rx=Math.cos(heading),rz=Math.sin(heading);const mx=(rx*dx-fx*dz)/length,mz=(rz*dx-fz*dz)/length;const speed=(state.airport||state.ground)?4.7:8.6;[state.x,state.z]=activeWorld().move(state.x,state.z,mx*speed*dt,mz*speed*dt);}
 animatePerson(player,state.x-fromX,state.z-fromZ,dt);
 if(!state.airport&&!state.ground){state.minutes+=dt*.78;if(state.minutes>=trip.deadline){finish(false);return;}}hud();player.position.set(state.x,groundHeight(state.x,state.z),state.z);
 currentPoint=activePoints().find(p=>Math.hypot(p.x-state.x,p.z-state.z)<((state.airport||state.ground)?3.2:9.0))||null;$("near").textContent=currentPoint?currentPoint.name:state.ground?"Podejdź do osoby lub pojazdu.":state.airport?"Idź do informacji albo bramki.":"Podejdź do punktu oznaczonego na mapie.";$("interact").disabled=!currentPoint;$("interact").textContent=currentPoint?"E · "+(currentPoint.id==="return"?"Zakończ dzień":currentPoint.id==="terminal-check"?"Sprawdź":currentPoint.id==="terminal-gate"?"Bramka":"Odwiedź"):"E · Interakcja";
 const map=$("map-player");map.setAttribute("transform","translate("+state.x+" "+state.z+") rotate("+(heading*180/Math.PI)+")");map.dataset.x=state.x.toFixed(2);map.dataset.z=state.z.toFixed(2);HolidayMiniMap.update(state,heading);
 }
 cameraZoom+=(cameraTarget-cameraZoom)*Math.min(1,dt*9);if(Math.abs(cameraZoom-cameraTarget)<.015)cameraZoom=cameraTarget;
 const first=cameraZoom===0;
 player.visible=cameraZoom>.12;
 const forwardX=Math.sin(heading),forwardZ=-Math.cos(heading);
 // The first-person camera is at eye height; the third-person orbit respects mapped walls.
 const desired=10.5*cameraZoom,back=first?0:activeWorld().cameraDistance(state.x,state.z,forwardX,forwardZ,desired);
 const eyeBase=groundHeight(state.x,state.z),height=eyeBase+2.06+(4.0-Math.sin(pitch)*3.1)*cameraZoom;
 const cx=state.x-forwardX*back,cz=state.z-forwardZ*back,target=new THREE.Vector3(cx,first?height:Math.max(height,groundHeight(cx,cz)+1.4),cz);
 if(camera.position.length()<1||first)camera.position.copy(target);else camera.position.lerp(target,.32);
 if(first){camera.lookAt(state.x+forwardX*20,eyeBase+2.06+Math.tan(pitch)*20,state.z+forwardZ*20);}
 else {camera.lookAt(state.x+forwardX*4,eyeBase+2.06+Math.tan(pitch)*6,state.z+forwardZ*4);}
 camera.near=first?.08:.18;camera.updateProjectionMatrix();
 $("world").dataset.camera=first?"fpp":"tpp";$("world").dataset.avatar=String(player.visible);$("world").dataset.yaw=heading.toFixed(5);$("world").dataset.pitch=pitch.toFixed(5);$("camera-mode").textContent=cameraTarget===0?"FPP":"TPP";
 mapStream?.update(state.x,state.z);renderer.render(scene,camera);frame=requestAnimationFrame(loop);}
function open(k,t,s,actions){if(document.pointerLockElement)document.exitPointerLock();drag=null;state.paused=true;keys.clear();$("dialog-kicker").textContent=k;$("dialog-title").textContent=t;$("dialog-text").textContent=s;$("dialog-actions").replaceChildren();actions.forEach(([label,fn])=>{const b=document.createElement("button");b.textContent=label;bindAction(b,fn);$("dialog-actions").append(b);});if(!$("dialog").open)$("dialog").showModal();}
function close(){$("dialog").close();if(state)state.paused=false;keys.clear();}
$("dialog").addEventListener("cancel",e=>{e.preventDefault();close();});
function mark(k){if(state.done[k])return false;state.done[k]=true;hud();return true;}
function airportInteract(id){
 const departure=state.airport==="departure",st=AirportScene.stage(state.airport);
 if(id==="terminal-check"){
  open("PODRÓŻ TESTOWA",departure?"Karta pokładowa":"Tablica przesiadek",state.airportChecked?"Informacja została już potwierdzona. Twoja bramka: "+st.gate+".":departure?"Karta pokładowa w grze jest gotowa. Potwierdź ją i przejdź do bramki A12.":"Twoje następne połączenie w grze prowadzi do Lipawy. Sprawdź oznaczenie B04 i przejdź do tej bramki.",[[state.airportChecked?"Wróć":"Potwierdź",()=>{if(!state.airportChecked){state.airportChecked=true;state.airportMilestones++;hud();}close();}]]);
 }
 if(id==="terminal-gate"){
  if(!state.airportChecked){open("BRAMKA "+st.gate,"Najpierw sprawdź informacje",departure?"Wróć do odprawy, aby potwierdzić kartę pokładową.":"Najpierw sprawdź tablicę połączeń transferowych.",[["Wracam",close]]);return;}
  open("BOARDING · "+st.gate,departure?"Gotowy do odlotu":"Gotowy do dalszego lotu",departure?"Wejdź na pokład. Następnym etapem będzie fikcyjny terminal przesiadkowy w Rydze.":"Wejdź na pokład połączenia testowego. Po tym etapie rozpoczniesz zwiedzanie Lipawy.",[["Wejdź na pokład",()=>{state.airportMilestones++;beginRide("plane",departure?"transfer":"lipawa");}],["Jeszcze chwilę",close]]);
 }
}
function skipAirport(){if(mode!=="play"||state.paused||!(state.airport||state.ground||state.ride))return; if(state.ride){completeRide();return;} if(state.ground){arrive();return;}open("POMIŃ PODRÓŻ","Przejść od razu do Lipawy?","Pomińięcie terminali nie zmienia opłaconego transportu, budżetu ani godziny przyjazdu.",[["Tak, jedź do Lipawy",arrive],["Zostań",close]]);}
function interact(){if(mode!=="play"||state.paused||!currentPoint)return;
 const id=currentPoint.id;if(state.ground){groundInteract(id);return;}if(state.airport){airportInteract(id);return;}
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
bindAction($("pause"),pause);bindAction($("interact"),interact);bindAction($("airport-skip"),skipAirport);$("retry").addEventListener("click",()=>screen("menu"));
const keymap={j:"look-left",l:"look-right",i:"look-up",k:"look-down",w:"up",arrowup:"up",s:"down",arrowdown:"down",a:"left",arrowleft:"left",d:"right",arrowright:"right"};
window.addEventListener("keydown",e=>{if(mode!=="play")return;const k=e.key.toLowerCase();if(keymap[k]){e.preventDefault();if(!state.paused)keys.add(keymap[k]);}if((k==="e"||k==="enter")&&!state.paused){e.preventDefault();if(!e.repeat)interact();}if(k==="v"&&!state.paused&&!e.repeat)toggleCamera();if(k==="escape"&&!state.paused){e.preventDefault();if(document.pointerLockElement){keys.clear();document.exitPointerLock();return;}if(performance.now()-lastUnlock<250)return;pause();}});
window.addEventListener("keyup",e=>keys.delete(keymap[e.key.toLowerCase()]));window.addEventListener("blur",()=>keys.clear());document.addEventListener("visibilitychange",()=>{if(document.hidden)keys.clear();});
document.querySelectorAll("[data-move]").forEach(b=>{b.addEventListener("pointerdown",e=>{e.preventDefault();if(!state.paused){b.setPointerCapture(e.pointerId);keys.add(b.dataset.move);}});for(const t of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(t,()=>keys.delete(b.dataset.move));});

function look(dx,dy){if(mode!=="play"||state.paused)return;heading+=dx*.0045;pitch=THREE.MathUtils.clamp(pitch-dy*.0045,-.85,.85);}
const view=$("world"),mouseButton=$("mouse-look"),lookHelp=$("look-help");
const idleHelp="WASD: ruch · kliknij raz widok lub Steruj myszą · kółko / V: kamera · E: akcja · M / P: telefon";
const lockedHelp="Mysz aktywna: patrz bez przytrzymywania · WASD: ruch · kółko / V: kamera · Esc: uwolnij kursor · M / P: telefon";
const fallbackHelp="Mysz niedostępna: przeciągnij widok lub użyj J/L/I/K · WASD: ruch · kółko / V: kamera · M / P: telefon";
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
