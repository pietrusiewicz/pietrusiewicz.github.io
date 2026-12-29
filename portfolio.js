"use strict";
const $ = selector => document.querySelector(selector);
const card = $("#karta");
const scene = $(".scene");
const toggle = $(".view-toggle");
const dock = $(".dock");
const credits = $(".credits");
const picker = $("select");
const background = $(".bg");
const landscape = $(".landscape");
const ridges = $(".ridges");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

function flipCard() {
  const flipped = card.classList.toggle("is-flipped");
  $(".front").inert = flipped;
  $(".back").inert = !flipped;
  card.setAttribute("aria-label",flipped?"Projekty. Kliknij kartę lub naciśnij Enter, aby wrócić.":"Wizytówka. Kliknij kartę lub naciśnij Enter, aby ją obrócić.");
}
card.addEventListener("click", e => {
  if (e.target.closest("a, button, input, select, .tech-section")) return;
  flipCard();
});
card.addEventListener("keydown", e => {
  if(e.target!==card || !["Enter"," "].includes(e.key))return;
  e.preventDefault();flipCard();
});

const technologies = $(".tech-section");
let chosen;
function showTechnology(button = chosen) {
  $("output").textContent = button?.textContent.trim() || "";
}
technologies.querySelectorAll(".tech button").forEach(button => {
  button.setAttribute("aria-pressed", "false");
  button.onclick = () => {
    chosen?.setAttribute("aria-pressed", "false");
    chosen = chosen === button ? null : button;
    chosen?.setAttribute("aria-pressed", "true");
    showTechnology();
  };
});

// One selected view drives the illustration, source photograph and credits.
const views = [...credits.querySelectorAll("[data-lake]")];
for (const {dataset} of views) picker.add(new Option(dataset.name, dataset.lake));

// Ambient motion belongs to the lake, not to the whole illustration.
function animateLake(svg, lakeName) {
  const water = svg.querySelector(".water");
  if (!water) return;
  const ns = svg.namespaceURI;
  const make = (tag, attrs = {}) => {
    const node = document.createElementNS(ns, tag);
    for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, val);
    return node;
  };
  // Depth-dependent, irregular wave ribbons replace the tiled ruler-like lines.
  water.querySelector('rect[fill="url(#ripples)"]')?.remove();
  [...water.children].filter(el=>el.localName==="path").forEach(el=>el.remove());
  let randomSeed = [...lakeName].reduce((a,ch)=>Math.imul(a,31)+ch.charCodeAt(0),1729)>>>0;
  const rand = () => { randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0; return randomSeed/4294967296; };
  const clean = n => Math.round(n*10)/10;
  // Crests and troughs share a curved silhouette; larger towards the viewer.
  const ribbon=(x,y,w,h,phase=0)=>{
    const a=(.38+.16*Math.sin(phase))*h, b=(.65+.25*Math.cos(phase))*h;
    return `M${clean(x)} ${clean(y)} C${clean(x+w*.16)} ${clean(y+a)} ${clean(x+w*.22)} ${clean(y-b)} ${clean(x+w*.43)} ${clean(y-h*.42)}
      C${clean(x+w*.63)} ${clean(y-h*.12)} ${clean(x+w*.78)} ${clean(y+b*.45)} ${clean(x+w)} ${clean(y+h*.22)}
      C${clean(x+w*.79)} ${clean(y+h*.85)} ${clean(x+w*.62)} ${clean(y+h*.35)} ${clean(x+w*.43)} ${clean(y+h*.18)}
      C${clean(x+w*.23)} ${clean(y+h*.40)} ${clean(x+w*.13)} ${clean(y+h*.53)} ${clean(x)} ${clean(y)}Z`;
  };
  const texture=make("g",{class:"lake-texture","pointer-events":"none"});
  let crests="", mids="", troughs="";
  for(let i=0;i<215;i++){
    const depth=Math.pow(rand(),1.28),y=254+depth*343;
    const w=(13+rand()*53)*(.28+depth*1.9),h=(.95+rand()*2.9)*(.28+depth*1.9);
    const x=rand()*1600-w*.5,phase=rand()*Math.PI*2;
    crests+=ribbon(x,y,w,h*.66,phase);
    mids+=ribbon(x+w*.04,y+h*.42,w*.91,h*.80,phase+1.1);
    troughs+=ribbon(x-w*.03,y+h*.95,w*1.06,h*1.04,phase);
  }
  texture.append(make("path",{d:crests,fill:"#eab197",opacity:".19"}),
    make("path",{d:mids,fill:"#c68165",opacity:".18"}),
    make("path",{d:troughs,fill:"#211818",opacity:".27"}));
  water.append(texture);
  const reflection=make("g",{class:"lake-reflection","pointer-events":"none"});
  let shimmer="", glow="";
  for(let i=0;i<82;i++){
    const depth=rand()*.83,y=255+depth*348;
    const spread=12+depth*112;
    const x=1460+(rand()-.5)*spread*2;
    const w=4+rand()*(13+depth*47),h=.5+rand()*(.65+depth*2.8);
    const phase=rand()*6.28;
    shimmer+=ribbon(x-w/2,y,w,h,phase);
    if(i%3===0)glow+=ribbon(x-w*.7,y+h,w*1.4,h*2.2,phase+1);
  }
  reflection.append(make("path",{d:glow,fill:"#f1a06e",opacity:".14"}),make("path",{d:shimmer,fill:"#ffd2a1",opacity:".48"}));
  water.append(reflection);
  // One canvas-backed physical surface belongs to this lake and its zoom.
  try { waterSurface=new LakeWater.Surface(water); } catch { waterSurface=null; }

  // Vegetation is inert; the cormorants stay perched in the Dobskie artwork.
  if(lakeName==="sniardwy"){
    for(const node of svg.querySelectorAll('.shore > g[pointer-events="none"]')){
      node.classList.add("lake-vegetation");node.setAttribute("pointer-events","visiblePainted");
    }
  }
  // Animate selected stems at their own base. Keep the original SVG placement
  // on a separate group so CSS rotation never replaces the reed's position.
  const reeds=[...svg.querySelectorAll('.shore use[href^="#reed"],.shore use[href="#grass"]')];
  // Keep the dense artwork but cap independently animated SVG nodes. Large
  // numbers of animated use-elements force costly repaints on modest GPUs.
  reedBins.clear();
  const windBudget=matchMedia("(max-width: 670px)").matches?5:12;
  const stride=Math.max(1,Math.ceil(reeds.length/windBudget));
  reeds.forEach((plant,i)=>{
    plant.classList.add("lake-vegetation","reed-hit");
    indexReed(plant);
    if(i%stride!==0)return;
    const placement=make("g",{class:"lake-vegetation",transform:plant.getAttribute("transform")||""});
    const sway=make("g",{class:"reed-wind","pointer-events":"none"});
    sway.style.setProperty("--reed-period",(3.9+rand()*3.6).toFixed(2)+"s");
    sway.style.setProperty("--reed-delay",(-rand()*6.2).toFixed(2)+"s");
    sway.style.setProperty("--reed-bend",(1.0+rand()*1.7).toFixed(2)+"deg");
    plant.before(placement);
    plant.removeAttribute("transform");
    placement.append(sway);sway.append(plant);
  });

}

function loadPhoto() {
  const img=credits.querySelector("img"),selected=views.find(view=>view.dataset.lake===picker.value);
  const original=selected?.dataset.illustration==="original";
  const note=credits.querySelector("[data-photo-note]");
  if(note)note.hidden=original;
  if(original){img.hidden=true;img.removeAttribute("src");img.alt="";return;}
  img.alt="Jezioro "+picker.selectedOptions[0].text+" na zdjęciu źródłowym";
  img.src=picker.value+".jpg";img.hidden=false;
}
credits.ontoggle = () => { if (credits.open) loadPhoto(); };
async function chooseLake(lake) {
  picker.value = lake;
  try { sessionStorage.setItem("kp-lake",lake); } catch {}
  for (const view of views) view.hidden = view.dataset.lake !== lake;
  if (credits.open) loadPhoto();
  clearReedReactions();
  waterSurface?.dispose();waterSurface=null;hoverSample=null;
  ridges.replaceChildren();
  resetZoom();
  const url = lake + ".svg?v=physical-water-1";
  try {
    const response = await fetch(url);
    if (!response.ok) throw Error(response.status);
    const svg = new DOMParser().parseFromString(await response.text(),"image/svg+xml").documentElement;
    if (picker.value !== lake) return;
    if (svg.localName !== "svg") throw Error("SVG");
    ridges.style.background = "";
    svg.dataset.lake = lake;
    ridges.replaceChildren(svg);
    animateLake(svg, lake);
  } catch {
    if (picker.value === lake) ridges.style.background = 'url("' + url + '") center / 100% 100% no-repeat';
  }
}
picker.onchange = () => chooseLake(picker.value);
document.addEventListener("click", e => {
  if (!credits.contains(e.target)) credits.open = false;
});

// Keep the selected point stationary across changes in scale.
let scale = 1, left = 0, topOffset = 0;
const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
function render() {
  left = clamp(left, innerWidth * (1-scale), 0);
  topOffset = clamp(topOffset, innerHeight * (1-scale), 0);
  landscape.style.transform = `translate(${left}px,${topOffset}px) scale(${scale})`;
  document.body.classList.toggle("zoomed",scale > 1);
  $('[data-zoom="0"]').textContent = Math.round(scale * 100) + "%";
  $('[data-zoom="-1"]').disabled = scale === 1;
  $('[data-zoom="1"]').disabled = scale === 3;
}
function resetZoom() {
  scale = 1;
  render();
}
function zoom(factor, x = innerWidth/2, y = innerHeight*.65) {
  const next = clamp(scale * factor, 1, 3);
  left = x + (left-x) * next / scale;
  topOffset = y + (topOffset-y) * next / scale;
  scale = next;
  render();
}
$(".zoom").onclick = e => {
  const step = e.target.dataset.zoom;
  if (step === "0") resetZoom();
  else if (step) zoom(1.25 ** Number(step));
};
function explore(active) {
  scene.inert = active;
  document.body.classList.toggle("exploring",active);
  toggle.textContent = active ? "Pokaż wizytówkę" : "Ukryj wizytówkę";
  $(".zoom").hidden = !active;
  ridges.style.transform = "";
  resetZoom();
}
toggle.onclick = () => explore(!scene.inert);
// A browser can suppress the first synthetic click immediately after a swipe.
toggle.addEventListener("touchend", event => {
  const point = event.changedTouches[0];
  if (!event.cancelable || event.touches.length || document.elementFromPoint(point.clientX, point.clientY) !== toggle) return;
  event.preventDefault();
  toggle.click();
}, {passive:false});
window.addEventListener("resize",resetZoom);
window.addEventListener("wheel", e => {
  if (!scene.inert || e.ctrlKey || e.metaKey || dock.contains(e.target)) return;
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
  zoom(Math.exp(-e.deltaY * unit * .0016),e.clientX,e.clientY);
},{passive:false});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    if (credits.open) { credits.open = false; $("summary").focus(); }
    else if (scene.inert) { explore(false); toggle.focus(); }
    return;
  }
  if (!scene.inert || e.ctrlKey || e.metaKey || e.altKey || e.target === picker) return;
  switch (e.key) {
    case "+": case "=": zoom(1.25); break;
    case "-": zoom(.8); break;
    case "0": resetZoom(); break;
    case "ArrowLeft": left += 60; break;
    case "ArrowRight": left -= 60; break;
    case "ArrowUp": topOffset += 60; break;
    case "ArrowDown": topOffset -= 60; break;
    default: return;
  }
  e.preventDefault();
  render();
});

// Every pointer gesture injects energy into a continuous simulated surface.
let waterSurface=null,hoverSample=null,lastWaterImpulse=-Infinity;
function hideWake(){hoverSample=null;}
function wave(e,tap){
  const lake=e.target instanceof Element?e.target.closest(".water"):null;
  if(!lake||reduced.matches||!waterSurface||waterSurface.water!==lake){if(!tap)hideWake();return;}
  const matrix=lake.getScreenCTM();if(!matrix)return;
  const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
  if(tap){waterSurface.disturb(point.x,point.y,1.35,4.2);return;}
  const prior=hoverSample;
  hoverSample={lake,point,x:e.clientX,y:e.clientY,time:e.timeStamp};
  if(!prior||prior.lake!==lake||e.timeStamp-prior.time>250)return;
  const d=Math.hypot(e.clientX-prior.x,e.clientY-prior.y);
  if(d<1.6||e.timeStamp-lastWaterImpulse<30)return;
  const speed=d/Math.max(1,e.timeStamp-prior.time);
  const amplitude=clamp(.19+speed*.28,.20,.82);
  waterSurface.disturb(point.x,point.y,amplitude,2.1);
  lastWaterImpulse=e.timeStamp;
}
function reedWave(plant){
  if(reduced.matches||!waterSurface)return;
  const base=reedPositions.get(plant);
  if(base){
    // Put the stronger wave beside the plant's waterline rather than in the air.
    const delta=base.x<800?22:-22;
    waterSurface.disturb(clamp(base.x+delta,5,1595),clamp(base.y+8,258,594),2.65,7.3);
  }
}
// Only an actual perched cormorant can take off. The flight is SVG world-space:
// the same pan/zoom matrix used by the shore applies to the flying bird.
function cormorantFlight(perch){
  if(reduced.matches||perch.dataset.departed==="true")return;
  const svg=perch.closest("svg");
  const matrix=perch.getScreenCTM(), world=svg?.getScreenCTM();
  if(!matrix||!world)return;
  const origin=new DOMPoint(0,-6).matrixTransform(matrix).matrixTransform(world.inverse());
  const dir=origin.x<800?1:-1;
  const ns=svg.namespaceURI;
  const make=(tag,attrs={})=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
  let layer=svg.querySelector(".cormorant-flights");
  if(!layer){layer=make("g",{class:"cormorant-flights","pointer-events":"none"});svg.append(layer);}
  if(layer.childElementCount>=12)return;
  perch.dataset.departed="true";perch.style.visibility="hidden";
  const bird=make("g",{class:"flying-cormorant",fill:"#201614","pointer-events":"none"});
  const far=make("path",{fill:"#39271f"}),near=make("path",{fill:"#201614"});
  const body=make("path",{d:"M-19 1L-7-3Q0-8 9-4L16-8Q19-12 25-8L30-6L23-4L12 0Q5 7-5 5L-19 7L-12 3Z"});
  bird.append(far,body,near);layer.append(bird);
  const started=performance.now(), duration=6500+Math.abs(origin.x-800)*.48;
  const destinationX=clamp(origin.x+dir*(270+Math.abs(800-origin.x)*.18),40,1560);
  const destinationY=clamp(176+Math.sin(origin.x*.02)*15,100,200);
  const initialScale=.86, rise=Math.min(62,Math.max(14,origin.y*.58));
  function frame(now){
    if(!bird.isConnected||reduced.matches){bird.remove();perch.style.visibility="";delete perch.dataset.departed;return;}
    const p=clamp((now-started)/duration,0,1);
    const x=origin.x+(destinationX-origin.x)*p;
    const y=origin.y+(destinationY-origin.y)*p-Math.sin(p*Math.PI)*rise;
    const size=initialScale*(1-p*.77),flap=Math.sin(p*duration*.013);
    bird.setAttribute("transform",`translate(${x} ${y}) scale(${size*dir} ${size}) rotate(${-8*Math.sin(p*Math.PI)} )`);
    bird.setAttribute("opacity",String(p>.82?1-(p-.82)/.18:1));
    far.setAttribute("d",`M-8 0Q-16 ${-9-flap*19} -21 ${-19-flap*15}Q-5 ${-9-flap*18} 8 -2Z`);
    near.setAttribute("d",`M-5 2Q-8 ${9+flap*17} -21 ${16+flap*20}Q-3 ${13+flap*15} 11 1Z`);
    if(p<1)requestAnimationFrame(frame);else bird.remove();
  }
  requestAnimationFrame(frame);
}
function interactionTarget(target) {
  if (!(target instanceof Element)) return null;
  const reed=target.closest(".reed-hit");
  if(reed)return {kind:"reed",element:reed};
  if(target.closest(".lake-vegetation"))return null;
  const perch=target.closest(".perched-cormorant");
  if(perch&&!perch.dataset.departed)return {kind:"cormorant",element:perch};
  const lake=target.closest(".water");
  return lake ? {kind:"water",element:lake} : null;
}

// Spatially indexed reed clusters let a small, staggered wave propagate
// from the touched stem. Keep a hard cap on concurrent animations.
const reedReactions=new Map(),reedPositions=new WeakMap(),reedBins=new Map();
const REED_CELL=64,REED_BUDGET=5;
let lastReed=null,lastReedX=null,lastBrushTime=-Infinity;
function indexReed(plant){
  const m=(plant.getAttribute("transform")||"").match(/translate\(\s*(-?[\d.]+)[,\s]+(-?[\d.]+)\s*\)/);
  if(!m)return;
  const x=Number(m[1]),y=Number(m[2]),key=`${Math.floor(x/REED_CELL)},${Math.floor(y/REED_CELL)}`;
  const entry={plant,x,y};reedPositions.set(plant,entry);
  if(!reedBins.has(key))reedBins.set(key,[]);
  reedBins.get(key).push(entry);
}
function reedNeighbours(plant,dir){
  const origin=reedPositions.get(plant);
  if(!origin)return [];
  const ix=Math.floor(origin.x/REED_CELL),iy=Math.floor(origin.y/REED_CELL),found=[];
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    for(const entry of reedBins.get(`${ix+dx},${iy+dy}`)||[]){
      if(entry.plant===plant||reedReactions.has(entry.plant))continue;
      const vx=entry.x-origin.x,vy=entry.y-origin.y;
      const dist=Math.hypot(vx,vy*1.35);
      if(dist<=72)found.push({plant:entry.plant,dist,sort:dist+(vx*dir<0?13:0)});
    }
  }
  return found.sort((a,b)=>a.sort-b.sort).slice(0,4);
}
function clearReedReactions(){
  for(const [plant,motion] of reedReactions){
    motion.cancel();plant.classList.remove("reed-reacting");delete plant.dataset.reedDelay;
  }
  reedReactions.clear();lastReed=null;lastReedX=null;lastBrushTime=-Infinity;
}
function bendReed(plant,bend,delay,duration){
  if(reedReactions.has(plant)||reedReactions.size>=REED_BUDGET||!plant.isConnected)return;
  let matrix=new DOMMatrix();
  const list=plant.transform?.baseVal;
  if(list)for(let i=0;i<list.numberOfItems;i++)matrix=matrix.multiply(list.getItem(i).matrix);
  const base=`matrix(${matrix.a},${matrix.b},${matrix.c},${matrix.d},${matrix.e},${matrix.f})`;
  plant.classList.add("reed-reacting");
  plant.dataset.reedDelay=String(delay);
  const motion=plant.animate([
    {transform:`${base} rotate(0deg)`},
    {transform:`${base} rotate(${bend}deg)`,offset:.24},
    {transform:`${base} rotate(${-bend*.23}deg)`,offset:.59},
    {transform:`${base} rotate(${bend*.08}deg)`,offset:.82},
    {transform:`${base} rotate(0deg)`}
  ],{duration,delay,easing:"ease-in-out"});
  reedReactions.set(plant,motion);
  motion.onfinish=()=>{plant.classList.remove("reed-reacting");delete plant.dataset.reedDelay;reedReactions.delete(plant);};
}
function brushReeds(e){
  const plant=e.target instanceof Element?e.target.closest(".reed-hit"):null;
  const dx=lastReedX===null?0:e.clientX-lastReedX;
  lastReedX=e.clientX;
  if(!plant){lastReed=null;return;}
  if(plant===lastReed||reedReactions.has(plant)||reduced.matches||e.timeStamp-lastBrushTime<115)return;
  if(reedReactions.size>=REED_BUDGET)return;
  lastReed=plant;lastBrushTime=e.timeStamp;
  const dir=dx<0?-1:1,bend=dir*clamp(8+Math.abs(dx)*.08,8,15);
  bendReed(plant,bend,0,730);
  reedNeighbours(plant,dir).forEach(({plant:other,dist},i)=>{
    const attenuation=(.76-i*.11)*clamp(1-dist/135,.45,1);
    bendReed(other,bend*attenuation,65+i*72+Math.round(dist*.4),720+i*36);
  });
}
function backgroundTarget(target){
  if(!(target instanceof Element)||target.closest(".scene,.dock"))return false;
  return target===document.body||target===document.documentElement||Boolean(target.closest(".bg"));
}

// A drag or a swipe must not also trigger the click action.
let drag;
function stopDrag() {
  drag = null;
  document.body.classList.remove("dragging");
}
window.addEventListener("pointercancel",stopDrag);
window.addEventListener("blur",stopDrag);
window.addEventListener("pointerdown",e => {
  if (!e.isPrimary || e.button !== 0 || e.target.closest(".scene,.dock,.tech-game")) return stopDrag();
  drag = {x:e.clientX, y:e.clientY, moved:false, id:e.pointerId, action:interactionTarget(e.target), background:backgroundTarget(e.target)};
  if (scene.inert && e.target instanceof Element) e.target.setPointerCapture(e.pointerId);
});
window.addEventListener("pointermove",e => {
  if (drag && drag.id === e.pointerId) {
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<6) return;
    drag.moved = true;
    if (scene.inert) {
      if (e.pointerType === "touch" && !drag.mode)
        drag.mode = scale === 1 || Math.abs(dy)>Math.abs(dx)*2 ? "zoom" : "pan";
      if (drag.mode === "zoom") zoom(Math.exp(-dy*.0032));
      else {
        document.body.classList.add("dragging");
        left += dx;
        topOffset += dy;
        render();
      }
    }
    drag.x=e.clientX;
    drag.y=e.clientY;
    return;
  }
  if (e.pointerType !== "mouse" || e.buttons || reduced.matches) return;
  brushReeds(e);
  wave(e,false);
});
window.addEventListener("pointerup",e => {
  if (!drag || drag.id !== e.pointerId) return;
  const tap = !drag.moved && e.button === 0;
  const origin = drag.action, wasBackground = drag.background;
  const target = document.elementFromPoint(e.clientX,e.clientY);
  const action = interactionTarget(target);
  stopDrag();
  if (!tap || credits.open || target?.closest(".dock,.scene")) return;
  // Clicking anywhere on the landscape hides the card. Landscape interactions remain active.
  if (!scene.inert && wasBackground && backgroundTarget(target)) explore(true);
  if (!action || !origin || action.element !== origin.element) return;
  if (action.kind==="water") wave({target,clientX:e.clientX,clientY:e.clientY,timeStamp:e.timeStamp},true);
  else if(action.kind==="cormorant")cormorantFlight(action.element);
  else if(action.kind==="reed")reedWave(action.element);
});
reduced.onchange = () => {
  ridges.style.transform = "";
  hideWake();
  waterSurface?.reset();
  clearReedReactions();
  document.querySelectorAll(".cormorant-flights").forEach(r => r.remove());
  document.querySelectorAll(".perched-cormorant[data-departed]").forEach(r=>{r.style.visibility="";delete r.dataset.departed;});
};
let last;
try { last = sessionStorage.getItem("kp-lake"); } catch {}
const other = views.filter(view => view.dataset.lake !== last);
chooseLake(other[Math.floor(Math.random()*other.length)].dataset.lake);
dock.hidden = false;
