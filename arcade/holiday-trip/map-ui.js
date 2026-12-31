"use strict";
// Navigation overlay for the existing Lipawa OSM extract. The 3D world,
// movement/collision and quest state are never modified here.
window.HolidayMiniMap=(()=>{
 const map=HolidayMap.map,points=HolidayMap.points;
 const [left,right,top,bottom]=map.bounds,W=240,H=174;
 const NS="http://www.w3.org/2000/svg";
 const short={return:"Powrót",map:"Mapa",museum:"Muzeum",photo:"Port"};
 const symbols={return:"R",map:"M",museum:"MU",photo:"P"};
 const zooms=[.62,.95,1.45],walkKinds=new Set(["footway","cycleway","path","pedestrian","steps","track"]);
 let svg,panel,world,playerWorld,avatar,playerShape,markers,roadLabels,watcher,controls,status,targetText,streetText,buttons;
 let full=false,zoom=1,target="map",lastX=NaN,lastZ=NaN,lastUi=0,lastDone="",cachedState=null,cachedHeading=0;
 const set=(el,attrs)=>{for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el};
 function make(tag,attrs={},parent=svg){const node=set(document.createElementNS(NS,tag),attrs);parent.append(node);return node}
 function text(parent,x,y,value,attrs={}){const t=make("text",{x,y,...attrs},parent);t.textContent=value;return t}
 const polygon=o=>o.p.map(p=>p.join(",")).join(" ");
 function pathFor(r){return r.s.map(([a,b])=>"M"+a.join(",")+"L"+b.join(",")).join(" ")}
 function button(id,label,aria,action){
  const btn=document.createElement("button");btn.type="button";btn.id=id;btn.textContent=label;btn.setAttribute("aria-label",aria);
  btn.addEventListener("click",action);controls.append(btn);return btn
 }
 function refreshControls(){
  buttons.out.disabled=full||zoom===0;buttons.in.disabled=full||zoom===zooms.length-1;
  buttons.full.textContent=full?"Wróć":"Cała";
  buttons.full.setAttribute("aria-label",full?"Wróć do mapy śledzącej gracza":"Pokaż cały dostępny fragment Lipawy");
  buttons.full.setAttribute("aria-pressed",String(full));
  panel.classList.toggle("map-wide",full);
  const legend=svg.querySelector("#map-layer-legend");if(legend)legend.setAttribute("display",full?"inline":"none");
  svg.dataset.follow=String(!full);svg.dataset.zoom=String(zoom);
 }
 function rerender(){if(cachedState)render(cachedState,cachedHeading,true);else refreshControls()}
 function select(id){target=id;lastUi=0;rerender()}
 function initPanel(){
  panel=svg.closest(".minimap");
  if(!panel)return;
  controls=panel.querySelector("#map-nav-tools");
  if(!controls){
   controls=document.createElement("div");controls.id="map-nav-tools";controls.className="map-nav-tools";controls.setAttribute("aria-label","Sterowanie mapą");
   panel.insertBefore(controls,svg);
   buttons={
    out:button("map-zoom-out","−","Oddal minimapę",()=>{zoom=Math.max(0,zoom-1);rerender()}),
    in:button("map-zoom-in","+","Przybliż minimapę",()=>{zoom=Math.min(zoom+1,zooms.length-1);rerender()}),
    full:button("map-overview","Cała","Pokaż cały dostępny fragment Lipawy",()=>{full=!full;rerender()}),
    next:button("map-next-target","Cel ›","Wybierz następny punkt podróży",()=>{
     const order=["map","museum","photo","return"];select(order[(order.indexOf(target)+1)%order.length])
    })
   };
   status=document.createElement("div");status.id="map-nav-status";status.className="map-nav-status";
   targetText=document.createElement("p");targetText.id="map-target-distance";targetText.setAttribute("aria-live","off");status.append(targetText);
   streetText=document.createElement("small");streetText.id="map-street";status.append(streetText);
   panel.insertBefore(status,svg.nextSibling);
   // A map control's Enter/arrow must not trigger the game's E/Enter or move keys.
   panel.addEventListener("keydown",e=>{if(e.target.closest("#map-nav-tools,#map-svg"))e.stopPropagation()});
  }else{
   buttons={out:panel.querySelector("#map-zoom-out"),in:panel.querySelector("#map-zoom-in"),full:panel.querySelector("#map-overview"),next:panel.querySelector("#map-next-target")};
   status=panel.querySelector("#map-nav-status");targetText=panel.querySelector("#map-target-distance");streetText=panel.querySelector("#map-street")
  }
  panel.classList.add("map-city");controls.hidden=false;status.hidden=false;
 }
 function mount(citySvg){
  if(watcher)watcher.disconnect();
  svg=citySvg;svg.replaceChildren();
  svg.setAttribute("viewBox","0 0 "+W+" "+H);
  svg.setAttribute("aria-label","Mapa centrum Lipawy z OpenStreetMap; północ u góry");
  svg.dataset.roads=map.roads.length;svg.dataset.buildings=map.buildings.length;svg.dataset.water=map.water.length;
  svg.dataset.mapMode="city";
  full=false;zoom=1;target="map";cachedState=null;lastX=NaN;lastZ=NaN;lastUi=0;lastDone="";
  initPanel();
  const defs=make("defs"),outside=make("pattern",{id:"map-outside",width:8,height:8,patternUnits:"userSpaceOnUse"},defs);
  make("rect",{width:8,height:8,fill:"#b8c5bd"},outside);make("path",{d:"M-2 2L2 -2M0 8L8 0M6 10L10 6",stroke:"#a1b3aa","stroke-width":.65},outside);
  make("rect",{width:W,height:H,fill:"url(#map-outside)"});
  world=make("g",{"data-layer":"geography"});
  make("rect",{x:left,y:top,width:right-left,height:bottom-top,fill:"#dce4d9",stroke:"#7b968c","stroke-width":1},world);
  const green=make("g",{"data-layer":"parks"},world);
  for(const g of map.green)make("polygon",{points:polygon(g),fill:"#a6c798"},green);
  const water=make("g",{"data-layer":"water"},world);
  for(const w of map.water)make("polygon",{points:polygon(w),fill:"#6fa8bd",stroke:"#5996a8","stroke-width":.6},water);
  // Distinguish OSM road class from mapped pedestrian routes, using existing widths.
  const roads=make("g",{"data-layer":"roads"},world),paths=make("g",{"data-layer":"paths"},world);
  for(const r of map.roads){
   if(walkKinds.has(r.kind))continue;
   const d=pathFor(r),main=["secondary","tertiary","primary"].includes(r.kind);
   make("path",{d,fill:"none",stroke:"#a5b1a9","stroke-width":r.w+1.5,"stroke-linecap":"round","stroke-linejoin":"round"},roads);
   make("path",{d,fill:"none",stroke:main?"#fff0c8":"#fbfaf1","stroke-width":r.w,"stroke-linecap":"round","stroke-linejoin":"round"},roads)
  }
  for(const r of map.roads)if(walkKinds.has(r.kind))make("path",{d:pathFor(r),fill:"none",stroke:r.kind==="cycleway"?"#83a7a4":"#ad9870","stroke-width":Math.max(r.w,1.5),"stroke-dasharray":r.kind==="cycleway"?"4 2":"2.2 1.4","stroke-linecap":"round"},paths);
  const buildings=make("g",{"data-layer":"buildings"},world);
  for(const b of map.buildings)make("polygon",{points:polygon(b),fill:"#869997",stroke:"#627d7c","stroke-width":.45},buildings);
  // Named roads only from OSM: keep nearest major label legible rather than
  // squeezing invented street names into the small view.
  const labelGroup=make("g",{"data-layer":"road-labels","aria-hidden":"true"},world),named=new Map();roadLabels=[];
  for(const r of map.roads)if(r.name&&!walkKinds.has(r.kind))for(const [a,b] of r.s){
   const len=Math.hypot(b[0]-a[0],b[1]-a[1]),old=named.get(r.name);
   if(!old||len>old.len)named.set(r.name,{a,b,len})
  }
  const mainNames=[...named.entries()].sort((a,b)=>b[1].len-a[1].len).slice(0,14);
  for(const [name,{a,b,len}] of mainNames){
   if(len<22)continue;
   const x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
   let angle=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;
   if(angle>90)angle-=180;if(angle<-90)angle+=180;
   roadLabels.push(text(labelGroup,x,y,name,{"font-size":"7","text-anchor":"middle","paint-order":"stroke",stroke:"#e6e9db","stroke-width":1.5,fill:"#526962",transform:"rotate("+angle+" "+x+" "+y+")"}))
  }
  // Existing position marker contract: game updates translate/rotate and dataset x,z.
  avatar=make("g",{id:"map-player"},world);playerShape=make("g",{},avatar);
  make("circle",{r:8,fill:"#12313b",stroke:"#fff8ef","stroke-width":1.5},playerShape);
  make("path",{d:"M0 -9L-5 5L0 2.8L5 5Z",fill:"#4cddf5",stroke:"#102f3b","stroke-width":.75},playerShape);
  markers=new Map();
  const overlay=make("g",{"data-layer":"missions"});
  for(const p of points){
   const g=make("g",{"data-point":p.id,role:"button",tabindex:0,"aria-label":p.name},overlay);
   const dot=make("circle",{r:7,stroke:"#23383f","stroke-width":1.4},g);
   const icon=text(g,0,2.4,symbols[p.id],{"font-size":6.2,"font-weight":900,"text-anchor":"middle",fill:"#17333a"});
   const label=text(g,0,-10,short[p.id],{"font-size":9,"font-weight":800,"text-anchor":"middle",fill:"#17333a",stroke:"#f5f2e3","stroke-width":2.8,"paint-order":"stroke"});
   const title=make("title",{},g);title.textContent=p.name;
   g.addEventListener("click",()=>select(p.id));g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();e.stopPropagation();select(p.id)}});
   markers.set(p.id,{g,dot,icon,label,title})
  }
  playerWorld=make("g",{"data-layer":"player"});playerWorld.append(avatar);
  const compass=make("g",{transform:"translate(15 14)","aria-hidden":"true"});
  make("circle",{r:10,fill:"#14343dcf"},compass);text(compass,0,2,"N",{"font-size":8,"font-weight":900,"text-anchor":"middle",fill:"#fff4df"});
  make("path",{d:"M0 -10l-2.5 4h5Z",fill:"#ffc26e"},compass);
  const legend=make("g",{id:"map-layer-legend",transform:"translate(8 35)","aria-hidden":"true","display":"none"});
  [["Drogi","#fff0c8"],["Ścieżki","#ad9870"],["Budynki","#869997"],["Woda","#6fa8bd"],["Parki","#a6c798"],["Poza mapą","#a1b3aa"]].forEach(([name,color],i)=>{const y=i*11;make("rect",{x:0,y,width:6,height:6,rx:1,fill:color,stroke:"#617c73","stroke-width":.35},legend);text(legend,9,y+5.4,name,{"font-size":6.2,fill:"#234443","font-weight":700})});
  // Scale legend in screen space, refreshed when zoom changes.
  make("path",{id:"map-distance-scale",d:"M12 164h30",stroke:"#294343","stroke-width":1.5},svg);
  text(svg,12,159,"50 m",{id:"map-scale-label","font-size":8,fill:"#234443","font-weight":750});
  refreshControls();
  const initial={x:points[0].x+10,z:points[0].z-2,done:{}};
  avatar.setAttribute("transform","translate("+initial.x+" "+initial.z+") rotate(0)");
  avatar.dataset.x=initial.x.toFixed(2);avatar.dataset.z=initial.z.toFixed(2);
  render(initial,0,true);
  // Only watch replacement of direct SVG children, never the moving transforms.
  watcher=new MutationObserver(()=>{if(avatar&&document.getElementById("map-player")!==avatar)deactivate()});
  watcher.observe(svg,{childList:true});
  return avatar
 }
 function nearestRoad(x,z){
  let name="",best=20*20;
  for(const road of map.roads)if(road.name)for(const [a,b] of road.s){
   const dx=b[0]-a[0],dz=b[1]-a[1],d=dx*dx+dz*dz;
   const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/Math.max(d,.0001)));
   const gap=(x-a[0]-t*dx)**2+(z-a[1]-t*dz)**2;
   if(gap<best){best=gap;name=road.name}
  }
  return name
 }
 function render(state,heading,force){
  cachedState=state;cachedHeading=heading;
  const x=state.x,z=state.z;if(!Number.isFinite(x)||!Number.isFinite(z))return;
  const scale=full?Math.min((W-24)/(right-left),(H-20)/(bottom-top)):zooms[zoom];
  const cx=full?(left+right)/2:x,cz=full?(top+bottom)/2:z;
  const project=(x,z)=>[W/2+(x-cx)*scale,H/2+(z-cz)*scale];
  if(force||x!==lastX||z!==lastZ){
   const transform="translate("+W/2+" "+H/2+") scale("+scale+") translate("+(-cx)+" "+(-cz)+")";
   world.setAttribute("transform",transform);playerWorld.setAttribute("transform",transform);
   playerShape.setAttribute("transform","scale("+(1/scale)+")");
   if(force)roadLabels.forEach((label,i)=>{label.setAttribute("font-size",(full?6.8:7.8)/scale);label.setAttribute("stroke-width",1.3/scale);label.setAttribute("display",full&&i>=8?"none":"inline")});
   lastX=x;lastZ=z
  }
  // Update static-size mission symbols and distance text at 8 Hz, not every frame.
  const now=performance.now(),doneKey=["map","museum","photo"].map(id=>Number(!!state.done?.[id])).join("");
  if(!force&&doneKey===lastDone&&now-lastUi<125)return;
  lastUi=now;
  if(doneKey!==lastDone&&state.done?.[target]&&target!=="return"){
   target=["map","museum","photo"].find(id=>!state.done[id])||"return";
  }
  lastDone=doneKey;
  refreshControls();
  const placed=[];
  for(const p of [...points].sort((a,b)=>Number(b.id===target)-Number(a.id===target))){
   const {g,dot,icon,label,title}=markers.get(p.id),distance=Math.round(Math.hypot(p.x-x,p.z-z));
   const [px,py]=project(p.x,p.z),inside=px>=12&&px<=W-12&&py>=13&&py<=H-13;
   const selected=p.id===target,finished=!!state.done?.[p.id];
   if(!inside&&!selected&&!full){g.setAttribute("display","none");g.setAttribute("tabindex","-1");continue}
   g.removeAttribute("display");g.setAttribute("tabindex","0");
   let mx=px,my=py;
   if(!inside){
    // Selected mission beyond zoom range: intersect the bearing with the view edge.
    const dx=px-W/2,dy=py-H/2,k=Math.min((W/2-13)/Math.max(.001,Math.abs(dx)),(H/2-16)/Math.max(.001,Math.abs(dy)));
    mx=W/2+dx*k;my=H/2+dy*k
   }
   g.setAttribute("transform","translate("+mx+" "+my+")");
   g.dataset.distance=distance;g.dataset.offscreen=String(!inside);
   g.setAttribute("aria-label",p.name+", "+distance+" m w linii prostej"+(finished?", wykonano":""));
   dot.setAttribute("fill",finished?"#8bcc83":p.id==="return"?"#f2a565":"#f3d37a");
   dot.setAttribute("stroke",selected?"#137f9b":"#23383f");dot.setAttribute("stroke-width",selected?"3":"1.4");
   icon.textContent=inside?(finished?"✓":symbols[p.id]):"›";
   icon.setAttribute("transform",inside?"":"rotate("+(Math.atan2(py-H/2,px-W/2)*180/Math.PI)+")");
   title.textContent=p.name+" · "+distance+" m (w linii prostej)";
   // Labels avoid overlapping the nearby player and each other; all remain
   // available with their full text in the target control and accessible name.
   const ax=Math.max(24,Math.min(W-24,mx));
   let ay=my<25?my+17:my-11;
   const overlapsAt=y=>placed.some(q=>Math.abs(q.x-ax)<43&&Math.abs(q.y-y)<13);
   if(full&&overlapsAt(ay)){const alternate=[my+17,my-22,my+28].find(y=>y>9&&y<H-7&&!overlapsAt(y));if(alternate!==undefined)ay=alternate}
   const overlaps=overlapsAt(ay);
   if(overlaps&&!selected&&!full)label.setAttribute("display","none");
   else{label.removeAttribute("display");label.setAttribute("x",ax-mx);label.setAttribute("y",ay-my);label.textContent=short[p.id];placed.push({x:ax,y:ay})}
  }
  const objective=points.find(p=>p.id===target)||points[0],distance=Math.round(Math.hypot(objective.x-x,objective.z-z));
  const summary=short[objective.id]+" · "+distance+" m";
  targetText.textContent=summary;targetText.title=objective.name+" — odległość w linii prostej";
  targetText.dataset.point=objective.id;targetText.dataset.distance=distance;
  streetText.textContent=nearestRoad(x,z)||"Lipawa · dojście";streetText.title="Najbliższa nazwana ulica OSM";
  const metres=scale>=1?25:scale>=.6?50:100;
  svg.querySelector("#map-distance-scale").setAttribute("d","M12 164h"+metres*scale);
  svg.querySelector("#map-scale-label").textContent=metres+" m"
 }
 function deactivate(){
  if(panel){panel.classList.remove("map-city","map-wide");if(controls)controls.hidden=true;if(status)status.hidden=true}
  if(watcher)watcher.disconnect();cachedState=null;avatar=null;
 }
 function update(state,heading){
  // Airport/other stages use their own existing SVG; never replace it.
  if(!svg||!avatar)return;
  if(document.getElementById("map-player")!==avatar){deactivate();return}
  render(state,heading,false)
 }
 HolidayMap.minimap=mount;
 return {update}
})();
