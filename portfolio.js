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
  const ribbon = (x,y,w,h) => {
    const bend=(rand()-.5)*h;
    return `M${clean(x)} ${clean(y)} C${clean(x+w*.16)} ${clean(y-h*.65)} ${clean(x+w*.29)} ${clean(y+bend)} ${clean(x+w*.48)} ${clean(y-h*.45)} S${clean(x+w*.84)} ${clean(y-h*.4)} ${clean(x+w)} ${clean(y)} C${clean(x+w*.72)} ${clean(y+h*.64)} ${clean(x+w*.3)} ${clean(y+h*.43)} ${clean(x)} ${clean(y)}Z`;
  };
  const texture=make("g",{class:"lake-texture","pointer-events":"none"});
  for(let layer=0;layer<3;layer++){
    let d="";
    for(let i=0;i<94;i++){
      const depth=Math.pow(rand(),1.42),y=254+depth*343;
      const w=(8+rand()*35)*(0.40+depth*1.85),h=(.6+rand()*1.7)*(.48+depth*1.55);
      d+=ribbon(rand()*1600-w*.5,y,w,h);
    }
    const tones=["#eab197","#c68165","#211818"];
    texture.append(make("path",{d,fill:tones[layer],opacity:[.16,.22,.21][layer]}));
  }
  water.append(texture);
  const reflection=make("g",{class:"lake-reflection","pointer-events":"none"});
  let shimmer="", glow="";
  for(let i=0;i<67;i++){
    const depth=rand()*.83,y=255+depth*348;
    const spread=13+depth*90;
    const x=1460+(rand()-.5)*spread*2;
    const w=4+rand()*(15+depth*43),h=.5+rand()*(.65+depth*1.8);
    shimmer+=ribbon(x-w/2,y,w,h);
    if(i%3===0)glow+=ribbon(x-w*.7,y+h,w*1.4,h*2.2);
  }
  reflection.append(make("path",{d:glow,fill:"#f1a06e",opacity:".17"}),make("path",{d:shimmer,fill:"#ffd2a1",opacity:".59"}));
  water.append(reflection);

  // Only painted, meaningful objects react to a click. Empty sky and bare banks do not.
  for(const node of svg.querySelectorAll('.shore use[href="#woods"],.shore use[href="#grove"],.shore use[href="#snag"]')) node.classList.add("bird-habitat");
  if(lakeName==="sniardwy"){
    for(const node of svg.querySelectorAll('.shore > g[transform]'))node.classList.add("bird-habitat");
    for(const node of svg.querySelectorAll('.shore > g[pointer-events="none"]')){
      node.classList.add("lake-vegetation");node.setAttribute("pointer-events","visiblePainted");
    }
  }
  for(const node of svg.querySelectorAll('.shore use[href="#reed"]'))node.classList.add("lake-vegetation");
  if(lakeName==="dobskie"){
    const island=svg.querySelector('.shore path[d^="M116 283Q"]');
    if(island){island.classList.add("bird-habitat");island.dataset.birdIsland="true";}
  }

  // Positions lie in open water and the shoreline remains in front of this layer.
  const boats = {
    mamry: [[780, 308, 1, 0]],
    sniardwy: [[1215, 429, 1.06, 0], [1490, 372, .88, -7]],
    swiecajty: [[800, 339, .96, -3]],
    dobskie: [[470, 430, 1.02, -5], [1120, 383, .94, -10]]
  };
  for (const [x, y, relativeSize, delay] of boats[lakeName] || []) {
    // On the water plane, apparent size grows approx. linearly with distance below the horizon.
    const depth=clamp((y-252)/348,0,1);
    const size=(.11+depth*.79)*relativeSize;
    const drift = make("g", {class: "lake-sailboat lake-boat", "aria-hidden": "true", "pointer-events": "visiblePainted"});
    drift.style.setProperty("--boat-delay", delay + "s");
    const boat = make("g", {transform: `translate(${x} ${y}) scale(${size})`});
    boat.append(
      make("rect",{x:"-31",y:"-57",width:"62",height:"72",fill:"transparent","pointer-events":"all"}),
      make("path", {d:"M-37 10q30 4 70 0M-25 16q14 2 44 0", stroke:"#e2a77e", "stroke-width":"1.4", fill:"none", opacity:".5", "stroke-linecap":"round"}),
      make("path", {d:"M-23 0H25L16 8H-16Z", fill:"#39251d", stroke:"#e8ad80", "stroke-width":"1.2"}),
      make("path", {d:"M0-54V0", stroke:"#e8c1a0", "stroke-width":"1.2"}),
      make("path", {d:"M-2-52L-24-4H-2Z", fill:"#ffca9b", opacity:".94"}),
      make("path", {d:"M2-40L18-4H2Z", fill:"#d77f54"})
    );
    const response=make("g",{class:"boat-response"});
    response.append(boat);drift.append(response);
    water.append(drift);
  }

  // The original moored boats on Święcajty keep their artwork and only bob in place.
  if (lakeName === "swiecajty") {
    const shore = svg.querySelector(".shore");
    const mainBoat = shore?.querySelector('g[transform="translate(1380 346)"]');
    const smallBoatStart = shore?.querySelector('path[d="M32 263h75l-11 7H45Z"]');
    if (mainBoat) {
      const bob = make("g", {class:"lake-moored lake-boat"});
      const response=make("g",{class:"boat-response"});
      mainBoat.before(bob);bob.append(response);response.append(mainBoat);
    }
    if (smallBoatStart) {
      const bob = make("g", {class:"lake-moored lake-moored-small lake-boat"});
      const response=make("g",{class:"boat-response"});
      const nodes = [];
      let n = smallBoatStart;
      for (let i=0; i<4 && n; i++, n=n.nextElementSibling) nodes.push(n);
      smallBoatStart.before(bob);bob.append(response);response.append(...nodes);
    }
  }
}

function loadPhoto() {
  const img = credits.querySelector("img");
  img.alt = "Jezioro " + picker.selectedOptions[0].text + " na zdjęciu źródłowym";
  img.src = picker.value + ".jpg";
  img.hidden = false;
}
credits.ontoggle = () => { if (credits.open) loadPhoto(); };
async function chooseLake(lake) {
  picker.value = lake;
  try { sessionStorage.setItem("kp-lake",lake); } catch {}
  for (const view of views) view.hidden = view.dataset.lake !== lake;
  if (credits.open) loadPhoto();
  ridges.replaceChildren();
  $(".sky").replaceChildren();
  resetZoom();
  const url = lake + ".svg" + (lake === "sniardwy" ? "?v=reedbed-2" : "");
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

// Ripples live inside the SVG behind the actual shoreline and boats.
let lastWave = -Infinity, hoverSample = null, wake = null, wakeTimer;
function hideWake() {
  if (wake) wake.style.opacity = "0";
  hoverSample = null;
}
function liveWake(lake, point, dx, dy, strength) {
  if (!wake || wake.parentNode !== lake) {
    wake = document.createElementNS(lake.namespaceURI,"g");
    wake.setAttribute("class","cursor-live-wake");
    wake.setAttribute("pointer-events","none");
    wake.setAttribute("fill","none");
    wake.setAttribute("stroke-linecap","round");
    wake.setAttribute("stroke","var(--lake-wave-light, #ffd7b4)");
    wake.style.opacity = "0";
    for (let i=0;i<3;i++) {
      const curve = document.createElementNS(lake.namespaceURI,"path");
      curve.setAttribute("vector-effect","non-scaling-stroke");
      curve.setAttribute("stroke-width",i===0 ? "1.5" : "1");
      curve.setAttribute("opacity",String(1-i*.25));
      wake.append(curve);
    }
    lake.append(wake);
  }
  const len = Math.hypot(dx,dy);
  const ux = len > .01 ? dx/len : 1;
  const uy = len > .01 ? dy/len : 0;
  wake.setAttribute("transform",`translate(${point.x} ${point.y})`);
  for (let i=0;i<3;i++) {
    const trail = i*(7+strength*4);
    const x = -ux*trail, y = -uy*trail;
    const rx = 10 + i*7 + strength*6, ry = 3 + i*2 + strength*1.6;
    wake.children[i].setAttribute("d",
      `M ${x-rx} ${y} Q ${x} ${y-ry*2} ${x+rx} ${y} Q ${x} ${y+ry*2} ${x-rx} ${y}`);
  }
  wake.style.opacity = String(Math.min(.96,.43+strength*.2));
  clearTimeout(wakeTimer);
  wakeTimer = setTimeout(hideWake,190);
}
function wave(e, tap) {
  const lake = e.target.closest(".water");
  if (!lake || reduced.matches || e.target.closest(".lake-boat,.lake-vegetation")) {
    if (!tap) hideWake();
    return;
  }
  const matrix = lake.getScreenCTM();
  if (!matrix) return;
  const point = new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
  let strength = .66, angle = 0, dx = 0, dy = 0;
  if (!tap) {
    if (hoverSample && hoverSample.lake === lake && e.timeStamp-hoverSample.time < 350) {
      const px = e.clientX-hoverSample.x, py = e.clientY-hoverSample.y;
      dx = point.x-hoverSample.point.x;
      dy = point.y-hoverSample.point.y;
      strength = clamp(Math.hypot(px,py)/Math.max(1,e.timeStamp-hoverSample.time), .22, 3.2);
      angle = clamp(Math.atan2(dy,Math.max(1,Math.abs(dx)))*180/Math.PI,-17,17);
    }
    hoverSample = {x:e.clientX,y:e.clientY,time:e.timeStamp,lake,point};
    liveWake(lake, point, dx, dy, strength);
    // The marker follows every pointer event; persistent rings form a short moving wake.
    if (e.timeStamp-lastWave < 42) return;
  }
  lastWave = e.timeStamp;
  const previous = lake.querySelectorAll(".cursor-wave");
  if (previous.length > 36) previous[0].remove();
  for (let i=0; i<(tap ? 2 : 1); i++) {
    const ring = document.createElementNS(lake.namespaceURI,"ellipse");
    ring.classList.add("cursor-wave");
    ring.setAttribute("cx",point.x);
    ring.setAttribute("cy",point.y);
    ring.setAttribute("rx",tap ? 84 : 25+strength*20);
    ring.setAttribute("ry",tap ? 17 : 5+strength*3.8);
    ring.setAttribute("fill","none");
    ring.setAttribute("stroke","var(--lake-wave-light, #ffdfb6)");
    ring.setAttribute("vector-effect","non-scaling-stroke");
    ring.style.cssText = "transform-box:fill-box;transform-origin:center;pointer-events:none";
    lake.append(ring);
    const effect = ring.animate([
      {transform:`rotate(${angle}deg) scale(.34)`,opacity:tap ? .92 : Math.min(.9,.36+strength*.18)},
      {transform:`rotate(${angle}deg) scale(1)`,opacity:0}
    ],{duration:tap ? 1450 : 490+strength*180, delay:i*220, easing:"ease-out",fill:"both"});
    effect.onfinish = () => ring.remove();
  }
}
const sky = document.querySelector(".sky");
function takeFlight(x, y) {
  if (sky.childElementCount >= 9) return;
  const svg = ridges.querySelector("svg");
  const matrix = svg?.getScreenCTM();
  // Project the lake's horizon into the current zoom/pan, then fly towards it.
  const horizon = matrix ? new DOMPoint(800, 205).matrixTransform(matrix) : {x:innerWidth/2,y:innerHeight*.42};
  const towardCenter = clamp((horizon.x-x)*.33,-innerWidth*.19,innerWidth*.19);
  const desiredRise = clamp(y-horizon.y+55,innerHeight*.12,innerHeight*.42);
  const rise = Math.min(desiredRise, Math.max(55,y-12));
  for (let i = 0; i < 3; i++) {
    const bird = document.createElement("i");
    bird.className = "bird";
    bird.style.transformOrigin = "center";
    bird.style.width = (15 + (i===1 ? 4 : 0)) + "px";
    bird.style.left = (x+(i-1)*6) + "px";
    bird.style.top = (y+i*4) + "px";
    sky.append(bird);
    const dx = towardCenter + (i-1)*34 + (i===0 ? -8 : 10);
    const dy = -rise - i*12;
    const flight = bird.animate([
      {transform:"translate(0,0) scale(.6)",opacity:0},
      {transform:`translate(${dx*.06}px,${dy*.15}px) rotate(${(i-1)*8}deg) scale(1)`,opacity:1,offset:.12},
      {transform:`translate(${dx*.36}px,${dy*.64}px) scale(.62)`,opacity:.94,offset:.46},
      {transform:`translate(${dx*.78}px,${dy*.90}px) scale(.28)`,opacity:.65,offset:.79},
      {transform:`translate(${dx}px,${dy}px) scale(.10)`,opacity:0}
    ], {duration:4200+i*260,delay:i*120,easing:"cubic-bezier(.16,.52,.45,1)",fill:"both"});
    flight.onfinish = () => bird.remove();
  }
}

function interactionTarget(target) {
  if (!(target instanceof Element)) return null;
  const boat=target.closest(".lake-boat");
  if(boat)return {kind:"boat",element:boat};
  if(target.closest(".lake-vegetation"))return null;
  const habitat=target.closest(".bird-habitat");
  if(habitat)return {kind:"birds",element:habitat};
  const lake=target.closest(".water");
  return lake ? {kind:"water",element:lake} : null;
}
function reactBoat(boat) {
  if(reduced.matches)return;
  const response=boat.querySelector(".boat-response");
  if(!response)return;
  response.getAnimations().forEach(animation=>animation.cancel());
  boat.dataset.reacting="true";
  const motion=response.animate([
    {transform:"translateY(0) rotate(0)"},
    {transform:"translateY(3px) rotate(-4deg)",offset:.25},
    {transform:"translateY(-2px) rotate(3deg)",offset:.55},
    {transform:"translateY(1px) rotate(-1deg)",offset:.78},
    {transform:"translateY(0) rotate(0)"}
  ],{duration:900,easing:"ease-in-out"});
  motion.onfinish=()=>{delete boat.dataset.reacting;};
}
function birdsFrom(habitat,x,y) {
  if(reduced.matches)return;
  if(habitat.dataset.birdIsland){
    const snags=[...ridges.querySelectorAll('use[href="#snag"].bird-habitat')];
    snags.sort((a,b)=>Math.abs(a.getBoundingClientRect().x+a.getBoundingClientRect().width/2-x)-Math.abs(b.getBoundingClientRect().x+b.getBoundingClientRect().width/2-x));
    if(snags.length)habitat=snags[0];
  }
  const bounds=habitat.getBoundingClientRect();
  const originX=clamp(x,bounds.left+bounds.width*.12,bounds.right-bounds.width*.12);
  const originY=clamp(y,bounds.top+4,bounds.top+Math.max(4,bounds.height*.34));
  takeFlight(originX,originY);
}

function lightingBackgroundTarget(target){
  if(!(target instanceof Element)||target.closest(".scene,.dock,.lake-boat,.lake-vegetation,.bird-habitat"))return false;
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
  drag = {x:e.clientX, y:e.clientY, moved:false, id:e.pointerId, action:interactionTarget(e.target), lightingBackground:lightingBackgroundTarget(e.target)};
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
  wave(e,false);
});
window.addEventListener("pointerup",e => {
  if (!drag || drag.id !== e.pointerId) return;
  const tap = !drag.moved && e.button === 0;
  const origin = drag.action, wasBackground = drag.lightingBackground;
  const target = document.elementFromPoint(e.clientX,e.clientY);
  const action = interactionTarget(target);
  stopDrag();
  if (!tap || credits.open || target?.closest(".dock,.scene")) return;
  // Background clicks change the lighting without hiding the card; water still ripples.
  if(wasBackground&&lightingBackgroundTarget(target)){
    document.dispatchEvent(new CustomEvent("portfolio:cycle-light",{detail:{pointerType:e.pointerType}}));
    if(action?.kind==="water" && origin?.element===action.element) wave({target,clientX:e.clientX,clientY:e.clientY,timeStamp:e.timeStamp},true);
    return;
  }
  if (!scene.inert && origin) explore(true);
  if (origin?.kind==="boat" && origin.element.isConnected) {reactBoat(origin.element);return;}
  if (!action || !origin || action.element !== origin.element) return;
  if (action.kind==="water") wave({target,clientX:e.clientX,clientY:e.clientY,timeStamp:e.timeStamp},true);
  else if (action.kind==="birds") birdsFrom(action.element,e.clientX,e.clientY);
});
reduced.onchange = () => {
  ridges.style.transform = "";
  hideWake();
  sky.replaceChildren();
  document.querySelectorAll(".water ellipse").forEach(r => r.remove());
};
let last;
try { last = sessionStorage.getItem("kp-lake"); } catch {}
const other = views.filter(view => view.dataset.lake !== last);
chooseLake(other[Math.floor(Math.random()*other.length)].dataset.lake);
dock.hidden = false;
