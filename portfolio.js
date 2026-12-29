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
let reedEngine=null,birdEngine=null;
// Keep the existing classic entry point and load only the independent engines.
const enginesReady=Promise.allSettled([
  import("./reed-engine.mjs?v=1").then(({createReedEngine})=>{reedEngine=createReedEngine(reduced);}),
  import("./bird-engine.mjs?v=1").then(({createBirdEngine})=>{birdEngine=createBirdEngine(reduced);})
]);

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
// Reflections reuse the actual illustrated shoreline, not random marks.
// One static, faded mirror per land section; the live height-field remains above it.
function addShoreReflections(svg,water,lakeName,make){
  const defs=svg.querySelector("defs");
  if(!defs)return;
  const shoreGroups=[...svg.querySelectorAll(".shore")];
  const shore=shoreGroups[0];
  const direct=[...svg.children].filter(n=>n.localName==="path"&&n.getAttribute("fill")!=="none");
  const segments=[];
  const add=(axis,depth,nodes)=>{if(nodes.length)segments.push({axis:Math.max(252,axis),depth,nodes});};
  const originals=new Set(["goldap","niegocin","kisajno","talty","mikolajskie","beldany","ros","nidzkie"]);
  if(originals.has(lakeName)&&shore){
    // Each island or peninsula has its own real waterline. The dark paths at
    // the bottom of the foreground are not part of its reflection.
    let axis=252,depth=65,nodes=[];
    for(const node of shore.children){
      const fill=node.getAttribute("fill");
      if(node.localName==="path"&&fill==="#444335")break;
      if(node.localName==="path"&&fill==="#615039"){
        add(axis,depth,nodes);nodes=[];
        const b=node.getBBox();
        axis=Math.max(252,b.y+b.height);
        depth=Math.min(122,Math.max(48,b.height*.66+16));
      }
      if(["g","path","rect","polygon","ellipse","circle"].includes(node.localName))nodes.push(node);
    }
    add(axis,depth,nodes);
  }else if(lakeName==="sniardwy"){
    add(260,62,[...direct,...(shore?[shore]:[])]);
  }else if(lakeName==="dobskie"&&shore){
    add(252,55,direct);
    const island=[...shore.children].filter(n=>n.getAttribute("color")||n.localName==="path"&&n.getAttribute("d")?.startsWith("M116 283Q"));
    // The old angular reflection is replaced by the smooth mirrored land.
    shore.querySelector('path[pointer-events="none"][fill="#301814"]')?.remove();
    add(288,105,island);
  }else if(shore){
    const woods=[...shore.children].filter(n=>n.querySelector('use[href="#woods"]'));
    add(252,78,[...direct,...(lakeName==="mamry"?woods.slice(0,1):woods)]);
    if(lakeName==="mamry"&&woods.length>1)add(325,110,[woods[1]]);
  }else add(252,60,direct);

  const filter=make("filter",{id:"shore-reflect-soft",x:"-4%",y:"-8%",width:"108%",height:"116%","color-interpolation-filters":"sRGB"});
  filter.append(make("feGaussianBlur",{in:"SourceAlpha",stdDeviation:".85 .65",result:"silhouette"}),
    make("feFlood",{"flood-color":"#392b29",style:"flood-color:var(--lake-shore-reflection-color,#392b29)",result:"tint"}),
    make("feComposite",{in:"tint",in2:"silhouette",operator:"in"}));
  defs.append(filter);
  const layer=make("g",{class:"shore-reflections","pointer-events":"none","aria-hidden":"true"});
  let index=0;
  let shapeCount=0;
  segments.forEach(({axis,depth,nodes},i)=>{
    const fadeId="shore-reflect-fade-"+i,maskId="shore-reflect-mask-"+i;
    const fade=make("linearGradient",{id:fadeId,gradientUnits:"userSpaceOnUse",x1:"0",y1:axis-2,x2:"0",y2:axis+depth});
    for(const [offset,opacity] of [["0%",".42"],["35%",".34"],["72%",".13"],["100%","0"]]){
      fade.append(make("stop",{offset,"stop-color":"#fff","stop-opacity":opacity}));
    }
    const mask=make("mask",{id:maskId,maskUnits:"userSpaceOnUse",maskContentUnits:"userSpaceOnUse",x:"0",y:axis-2,width:"1600",height:depth+2});
    mask.append(make("rect",{x:"0",y:axis-2,width:"1600",height:depth+2,fill:"url(#"+fadeId+")"}));
    defs.append(fade,mask);
    const section=make("g",{mask:"url(#"+maskId+")"});
    const soft=make("g",{filter:"url(#shore-reflect-soft)"});
    const mirror=make("g",{transform:"translate(0 "+(axis*1.67)+") scale(1 -.67)"});
    // Limit reflected tree instances. Land shapes and silhouettes remain
    // geometrically tied to the scene and never animate independently.
    const isTree=n=>n.localName==="g"&&!n.classList.contains("lake-house");
    const treeCount=nodes.filter(isTree).length;
    const stride=Math.max(1,Math.ceil(treeCount/64));let treeNo=0;
    for(const node of nodes){
      if(isTree(node)&&treeNo++%stride!==0)continue;
      if(!node.id)node.id="shore-reflect-src-"+index++;
      mirror.append(make("use",{href:"#"+node.id,"pointer-events":"none"}));
      shapeCount++;
    }
    soft.append(mirror);section.append(soft);layer.append(section);
  });
  layer.dataset.sections=String(segments.length);
  layer.dataset.shapes=String(shapeCount);
  water.append(layer);
}

function animateLake(svg, lakeName) {
  const water = svg.querySelector(".water");
  if (!water) return;
  const ns = svg.namespaceURI;
  const make = (tag, attrs = {}) => {
    const node = document.createElementNS(ns, tag);
    for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, val);
    return node;
  };
  // A clean open-water surface. Remove the old drawn scratches entirely.
  water.querySelector('rect[fill="url(#ripples)"]')?.remove();
  [...water.children].filter(el=>el.localName==="path").forEach(el=>el.remove());
  let randomSeed = [...lakeName].reduce((a,ch)=>Math.imul(a,31)+ch.charCodeAt(0),1729)>>>0;
  const rand = () => { randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0; return randomSeed/4294967296; };
  addShoreReflections(svg,water,lakeName,make);
  // Soft sunset reflection without lines or sharp edges. Its tint follows daylight.
  const reflection=make("g",{class:"lake-reflection","pointer-events":"none"});
  const gradient=make("radialGradient",{id:"water-soft-reflection",cx:"50%",cy:"4%",r:"58%"});
  for(const [offset,color,opacity] of [["0%","#d6b69b",".25"],["23%","#d0aa89",".11"],["57%","#b17c5e",".025"],["100%","#b17c5e","0"]]){
    gradient.append(make("stop",{offset,"stop-color":color,"stop-opacity":opacity}));
  }
  reflection.append(gradient,make("rect",{x:"1290",y:"252",width:"340",height:"348",fill:"url(#water-soft-reflection)"}));
  water.append(reflection);
  // One canvas-backed physical surface belongs to this lake and its zoom.
  try { waterSurface=new LakeWater.Surface(water); } catch { waterSurface=null; }

  // Vegetation is inert; the cormorants stay perched in the Dobskie artwork.
  if(lakeName==="sniardwy"){
    for(const node of svg.querySelectorAll('.shore > g[pointer-events="none"]')){
      node.classList.add("lake-vegetation");node.setAttribute("pointer-events","visiblePainted");
    }
  }
  reedEngine?.mount(svg,rand,make);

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
  reedEngine?.reset();
  birdEngine?.reset(ridges);
  waterSurface?.dispose();waterSurface=null;hoverSample=null;
  ridges.replaceChildren();
  resetZoom();
  const url = lake + ".svg?v=shore-3";
  try {
    const response = await fetch(url);
    if (!response.ok) throw Error(response.status);
    const svg = new DOMParser().parseFromString(await response.text(),"image/svg+xml").documentElement;
    await enginesReady;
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
function setDockVisible(visible) {
  dock.dataset.visible=String(visible);
  if(!visible){credits.open=false;if(dock.contains(document.activeElement))document.activeElement.blur();}
}
dock.addEventListener("focusin",()=>setDockVisible(true));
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
    else if (scene.inert) { explore(false); setDockVisible(false); card.focus(); }
    else if (dock.dataset.visible==="true") { setDockVisible(false); card.focus(); }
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

function backgroundTarget(target){
  if(!(target instanceof Element)||target.closest(".scene,.dock,.sky-brightness"))return false;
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
  if (!e.isPrimary || e.button !== 0 || e.target.closest(".scene,.dock,.tech-game,.sky-brightness")) return stopDrag();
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
  reedEngine?.brush(e);
  wave(e,false);
});
window.addEventListener("pointerup",e => {
  if (!drag || drag.id !== e.pointerId) return;
  const tap = !drag.moved && e.button === 0;
  const origin = drag.action, wasBackground = drag.background;
  const target = document.elementFromPoint(e.clientX,e.clientY);
  const action = interactionTarget(target);
  stopDrag();
  if (!tap || credits.open || target?.closest(".dock,.scene,.sky-brightness")) return;
  // A background tap reveals the controls and keeps all lake interactions active.
  // Repeated taps on water, birds and reeds do not hide the controls.
  if (wasBackground && backgroundTarget(target)) {
    if (!scene.inert) { explore(true); setDockVisible(true); }
    else if (dock.dataset.visible!=="true") setDockVisible(true);
    else if (!action) setDockVisible(false);
  }
  if (!action || !origin || action.element !== origin.element) return;
  if (action.kind==="water") wave({target,clientX:e.clientX,clientY:e.clientY,timeStamp:e.timeStamp},true);
  else if(action.kind==="cormorant")birdEngine?.fly(action.element);
  else if(action.kind==="reed")reedEngine?.tap(action.element,waterSurface);
});
reduced.onchange = () => {
  ridges.style.transform = "";
  hideWake();
  waterSurface?.reset();
  reedEngine?.reset();
  birdEngine?.reset(ridges);
};
let last;
try { last = sessionStorage.getItem("kp-lake"); } catch {}
const other = views.filter(view => view.dataset.lake !== last);
chooseLake(other[Math.floor(Math.random()*other.length)].dataset.lake);
setDockVisible(false);
dock.hidden = false;
