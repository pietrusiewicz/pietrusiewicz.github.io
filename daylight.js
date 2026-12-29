/* Local solar time for the four illustrated Masurian lakes; no location permission/API. */
(function(){
  "use strict";
  const RAD=Math.PI/180;
  const norm=degrees=>((degrees%360)+360)%360;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const coords={mamry:[54.13,21.68],sniardwy:[53.75,21.75],swiecajty:[54.18,21.78],dobskie:[54.03,21.65]};
  // Approximate solar coordinates in the J2000 frame. The longitude accounts for
  // local solar time independently of the visitor's time zone.
  function solarAltitude(date,lat,lon){
    const d=date.getTime()/86400000+2440587.5-2451545;
    const L=norm(280.46+.9856474*d),g=norm(357.528+.9856003*d);
    const lambda=(L+1.915*Math.sin(g*RAD)+.020*Math.sin(2*g*RAD))*RAD;
    const epsilon=(23.439-.0000004*d)*RAD;
    const ascension=Math.atan2(Math.cos(epsilon)*Math.sin(lambda),Math.cos(lambda))/RAD;
    const declination=Math.asin(Math.sin(epsilon)*Math.sin(lambda));
    const hour=norm(280.46061837+360.98564736629*d+lon-ascension)*RAD;
    return Math.asin(clamp(Math.sin(lat*RAD)*Math.sin(declination)+Math.cos(lat*RAD)*Math.cos(declination)*Math.cos(hour),-1,1))/RAD;
  }
  function lighting(altitude){
    const day=clamp(altitude/8,0,1),night=clamp(-altitude/8,0,1);
    return {day,night,mode:day>=1?"day":night>=1?"night":"twilight"};
  }
  function resolveMode(override,exploring=false){
    const aliases={dzien:"day",day:"day",noc:"night",night:"night",zachod:"twilight",sunset:"twilight",twilight:"twilight",auto:"auto"};
    return Object.hasOwn(aliases,override)?aliases[override]:(exploring?"auto":"twilight");
  }
  if(typeof module!=="undefined"&&module.exports)module.exports={solarAltitude,lighting,coords,resolveMode};
  if(typeof document==="undefined")return;
  const root=document.documentElement,ridges=document.querySelector(".ridges");
  if(!ridges)return;
  const parse=hex=>{
    if(!/^#[\da-f]{3}([\da-f]{3})?$/i.test(hex||""))return null;
    const s=hex.length===4?hex.slice(1).split("").map(ch=>ch+ch).join(""):hex.slice(1);
    return [0,2,4].map(i=>parseInt(s.slice(i,i+2),16));
  };
  const hex=rgb=>"#"+rgb.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,"0")).join("");
  const blend=(a,b,t)=>hex(a.map((v,i)=>v+(b[i]-v)*t));
  const mix=(a,b,t)=>blend(parse(a),parse(b),t);
  const sunset=["#1b1614","#693024","#c06a47","#281b18"];
  const daySky=["#719ab7","#a6c5d4","#e2d9c2","#69858d"];
  const nightSky=["#080f1c","#17263e","#2b3c58","#101e2b"];
  const palette={
    day:{
      water:["#718d92","#5a7883","#365b66","#25434d"],
      reflection:["#dbebde","#f5f1d8"],shoreReflection:"#324b48",
      glow:"#f7e7b6",wave:"#e7f2ef",
      terrain:["#1a3b31","#668052","#b7aa6e"],
      building:{wall:"#d7c8b3",side:"#988b7e",roof:"#9a5743",roofShade:"#6f473e",window:"#4a626c",door:"#67554a"},
      boat:["#2b424b","#a9815f","#f2f1e2"],
      cloud:"#f2f4e9"
    },
    night:{
      water:["#233548","#192e3d","#102737","#081a27"],
      reflection:["#6d87aa","#b3c9de"],shoreReflection:"#14262c",
      glow:"#819ec0",wave:"#bed8ed",
      terrain:["#09151e","#1d3035","#4c5c58"],
      building:{wall:"#46515b",side:"#303a42",roof:"#38383f",roofShade:"#252c35",window:"#253845",door:"#34363c"},
      boat:["#101e2a","#4c5860","#aab8c7"],
      cloud:"#7188a6"
    }
  };
  const originals=new WeakMap();
  function original(node,attr){
    let values=originals.get(node);
    if(!values){values={};originals.set(node,values);}
    if(!(attr in values))values[attr]=node.getAttribute(attr);
    return values[attr];
  }
  function recolor(node,attr,to,weight){
    const from=original(node,attr);
    if(!parse(from)||!parse(to))return;
    node.setAttribute(attr,mix(from,to,weight));
  }
  function at(stops,t){
    const f=clamp(t,0,1)*(stops.length-1),i=Math.min(stops.length-2,Math.floor(f));
    return mix(stops[i],stops[i+1],f-i);
  }
  function luminance(value){
    const rgb=parse(value)||[0,0,0];
    return clamp((.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]-14)/175,0,1);
  }
  function tintElements(nodes,stops,weight){
    for(const node of nodes)for(const attr of ["fill","stroke","color"]){
      if(!node.hasAttribute(attr))continue;
      const from=original(node,attr);
      if(parse(from))recolor(node,attr,at(stops,luminance(from)),weight);
    }
  }
  const override=new URLSearchParams(location.search).get("pora");
  const forced={day:30,night:-25,twilight:0};
  const names={day:"Dzień",twilight:"Zachód",night:"Noc"};
  const scene=document.querySelector(".scene");
  let selected=resolveMode(override,scene?.hasAttribute("inert"));
  const indicator=document.createElement("div");
  indicator.className="sky-brightness";
  indicator.setAttribute("aria-hidden","true");
  indicator.innerHTML='<div class="sky-brightness-top"><span data-light-label></span><strong data-light-value></strong></div><div class="sky-brightness-track"><i></i></div><span class="sky-brightness-hint">Pora dnia na Mazurach</span>';
  document.body.append(indicator);
  function updateIndicator(){
    const visible=Boolean(scene?.hasAttribute("inert"));
    indicator.classList.toggle("is-visible",visible);
    indicator.setAttribute("aria-hidden",String(!visible));
    indicator.querySelector(".sky-brightness-hint").textContent=selected==="auto"?"Pora dnia na Mazurach":"Podgląd pory dnia";
  }
  function renderLighting(){
    selected=resolveMode(override,scene?.hasAttribute("inert"));
    updateIndicator();
    const svg=ridges.querySelector("svg");
    const lake=svg?.dataset.lake||"mamry";
    const [lat,lon]=coords[lake]||coords.mamry;
    const actualAltitude=solarAltitude(new Date(),lat,lon);
    const altitude=selected==="auto"?actualAltitude:forced[selected];
    const info=lighting(altitude),night=altitude<0,weight=night?info.night:info.day;
    const target=night?palette.night:palette.day;
    const sky=night?nightSky:daySky;
    root.dataset.poraDnia=info.mode;
    root.dataset.trybPory=selected;
    const brightness=Math.round(58+42*info.day-38*info.night);
    indicator.querySelector("[data-light-label]").textContent=(selected==="auto"?"Auto · ":"")+names[info.mode];
    indicator.querySelector("[data-light-value]").textContent=brightness+"%";
    indicator.querySelector(".sky-brightness-track i").style.width=brightness+"%";
    root.style.setProperty("--night-stars",String(info.night*.53));
    ["top","middle","horizon","bottom"].forEach((key,i)=>root.style.setProperty("--sky-"+key,mix(sunset[i],sky[i],weight)));
    root.style.setProperty("--lake-wave-light",mix("#ffdfb6",target.wave,weight));
    root.style.setProperty("--lake-shore-reflection-color",mix("#392b29",target.shoreReflection,weight));
    if(!svg)return;
    const waterStops=[...svg.querySelectorAll('linearGradient[id="water"] stop')];
    waterStops.forEach((element,i)=>{
      const from=original(element,"stop-color"),t=i/Math.max(1,waterStops.length-1);
      if(!parse(from))return;
      const muted=mix(from,"#354451",.22-t*.1);
      element.setAttribute("stop-color",mix(muted,at(target.water,t),weight));
    });
    const glowStops=svg.querySelectorAll('radialGradient[id="dusk"] stop');
    glowStops.forEach(element=>{
      recolor(element,"stop-color",target.glow,weight);
      const opacity=original(element,"stop-opacity");
      if(opacity!=null){
        const value=Number(opacity);
        element.setAttribute("stop-opacity",String(value*(1-weight*.58)));
      }
    });
    [...svg.querySelectorAll(".lake-reflection stop")].forEach((node,i)=>recolor(node,"stop-color",target.reflection[i<2?1:0],weight));
    const shoreNodes=[...svg.querySelectorAll(".shore,.shore [fill],.shore [stroke],.shore [color]")].filter(node=>!node.closest(".lake-boat,.lake-house"));
    tintElements(shoreNodes,target.terrain,weight);
    // Building materials retain their own characteristic colours, not the forest tint.
    for(const node of svg.querySelectorAll(".lake-house [data-building-material]")){
      const material=node.dataset.buildingMaterial,to=target.building[material];
      if(!to)continue;
      if(night&&material==="window"&&node.dataset.lit==="true")recolor(node,"fill","#b39561",weight*.88);
      else recolor(node,"fill",to,weight*(night?.82:.48));
    }
    tintElements([...svg.children].filter(node=>node.localName==="path"),target.terrain,weight);
    for(const group of [...svg.children].filter(node=>node.localName==="g"&&!node.classList.contains("shore")&&!node.classList.contains("water"))){
      group.querySelectorAll("path[stroke]").forEach(node=>recolor(node,"stroke",target.cloud,weight));
    }
    const boatNodes=[...svg.querySelectorAll(".lake-boat [fill],.lake-boat [stroke],.lake-boat [color]")];
    tintElements(boatNodes,target.boat,weight);
  }
  renderLighting();
  new MutationObserver(renderLighting).observe(ridges,{childList:true});
  if(scene)new MutationObserver(renderLighting).observe(scene,{attributes:true,attributeFilter:["inert"]});
  setInterval(renderLighting,60000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)renderLighting();});
})();
