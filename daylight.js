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
  function nextMode(current,solarMode){
    const cycle=["day","twilight","night","auto"];
    if(current==="auto")return solarMode==="day"?"twilight":solarMode==="twilight"?"night":"day";
    return cycle[(cycle.indexOf(current)+1)%cycle.length];
  }
  if(typeof module!=="undefined"&&module.exports)module.exports={solarAltitude,lighting,coords,nextMode};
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
      water:["#a8c0bd","#799ca5","#46737f","#274c5b"],
      texture:["#e5e9dd","#9ac0c9","#294e5f"],
      reflection:["#dbebde","#f5f1d8"],
      glow:"#f7e7b6",wave:"#e7f2ef",
      terrain:["#1a3b31","#668052","#b7aa6e"],
      boat:["#2b424b","#a9815f","#f2f1e2"],
      cloud:"#f2f4e9"
    },
    night:{
      water:["#293b53","#20374b","#112b3d","#081a2b"],
      texture:["#6786aa","#47677f","#070f1c"],
      reflection:["#6d87aa","#b3c9de"],
      glow:"#819ec0",wave:"#bed8ed",
      terrain:["#09151e","#1d3035","#4c5c58"],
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
  const aliases={dzien:"day",day:"day",noc:"night",night:"night",zachod:"twilight",sunset:"twilight",twilight:"twilight"};
  const forced={day:30,night:-25,twilight:0};
  const names={day:"Dzień",twilight:"Zachód",night:"Noc"};
  let selected=Object.hasOwn(aliases,override)?aliases[override]:"auto",solarMode="twilight";
  const indicator=document.createElement("div");
  indicator.className="sky-brightness";
  indicator.setAttribute("aria-hidden","true");
  indicator.innerHTML='<div class="sky-brightness-top"><span data-light-label></span><strong data-light-value></strong></div><div class="sky-brightness-track"><i></i></div><span class="sky-brightness-hint">Kliknij, aby zmienić</span>';
  document.body.append(indicator);
  let indicatorTimer;
  function showIndicator(){
    clearTimeout(indicatorTimer);
    indicator.classList.add("is-visible");
    root.dataset.skyHover="true";
  }
  function hideIndicator(){
    clearTimeout(indicatorTimer);
    indicator.classList.remove("is-visible");
    delete root.dataset.skyHover;
  }
  function emptySkyTarget(target){
    if(!(target instanceof Element)||target.closest(".scene,.dock,.water,.shore,.lake-boat,.lake-vegetation,.bird-habitat"))return false;
    return target===document.body||target===root||Boolean(target.closest(".bg"));
  }
  window.addEventListener("pointermove",e=>{
    if(e.pointerType!=="mouse"||e.buttons||!emptySkyTarget(e.target)){hideIndicator();return;}
    showIndicator();
  });
  document.documentElement.addEventListener("pointerleave",hideIndicator);
  window.addEventListener("blur",hideIndicator);
  document.addEventListener("portfolio:cycle-light",e=>{
    selected=nextMode(selected,solarMode);
    renderLighting();
    showIndicator();
    if(e.detail?.pointerType!=="mouse")indicatorTimer=setTimeout(hideIndicator,1800);
  });
  function renderLighting(){
    const svg=ridges.querySelector("svg");
    const lake=svg?.dataset.lake||"mamry";
    const [lat,lon]=coords[lake]||coords.mamry;
    const actualAltitude=solarAltitude(new Date(),lat,lon);
    solarMode=lighting(actualAltitude).mode;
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
    if(!svg)return;
    const waterStops=[...svg.querySelectorAll('linearGradient[id="water"] stop')];
    waterStops.forEach((element,i)=>recolor(element,"stop-color",at(target.water,i/Math.max(1,waterStops.length-1)),weight));
    const glowStops=svg.querySelectorAll('radialGradient[id="dusk"] stop');
    glowStops.forEach(element=>{
      recolor(element,"stop-color",target.glow,weight);
      const opacity=original(element,"stop-opacity");
      if(opacity!=null){
        const value=Number(opacity);
        element.setAttribute("stop-opacity",String(value*(1-weight*.58)));
      }
    });
    [...svg.querySelectorAll(".lake-texture path")].forEach((node,i)=>recolor(node,"fill",target.texture[i%3],weight));
    [...svg.querySelectorAll(".lake-reflection path")].forEach((node,i)=>recolor(node,"fill",target.reflection[i%2],weight));
    const shoreNodes=[...svg.querySelectorAll(".shore,.shore [fill],.shore [stroke],.shore [color]")].filter(node=>!node.closest(".lake-boat"));
    tintElements(shoreNodes,target.terrain,weight);
    tintElements([...svg.children].filter(node=>node.localName==="path"),target.terrain,weight);
    for(const group of [...svg.children].filter(node=>node.localName==="g"&&!node.classList.contains("shore")&&!node.classList.contains("water"))){
      group.querySelectorAll("path[stroke]").forEach(node=>recolor(node,"stroke",target.cloud,weight));
    }
    const boatNodes=[...svg.querySelectorAll(".lake-boat [fill],.lake-boat [stroke],.lake-boat [color]")];
    tintElements(boatNodes,target.boat,weight);
  }
  renderLighting();
  new MutationObserver(renderLighting).observe(ridges,{childList:true});
  setInterval(renderLighting,60000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)renderLighting();});
})();
