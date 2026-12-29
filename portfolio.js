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
let reedEngine=null,birdEngine=null,camera=null,lakeScene=null,sceneFactory=null;
// Keep the existing classic entry point and load only the independent engines.
const enginesReady=Promise.allSettled([
  import("./reed-engine.mjs?v=2").then(({createReedEngine})=>{reedEngine=createReedEngine(reduced);}),
  import("./bird-engine.mjs?v=1").then(({createBirdEngine})=>{birdEngine=createBirdEngine(reduced);}),
  import("./camera-controller.mjs?v=1").then(({createCamera})=>{camera=createCamera({landscape,body:document.body,zoomOut:$('[data-zoom="-1"]'),zoomIn:$('[data-zoom="1"]'),zoomReset:$('[data-zoom="0"]')});}),
  import("./lake-scene.mjs?v=2").then(({createLakeScene})=>{sceneFactory=createLakeScene;})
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



document.addEventListener("click", e => {
  if (!credits.contains(e.target)) credits.open = false;
});

// Camera and scene keep their own state.
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
$(".zoom").onclick = e => {
  const step = e.target.dataset.zoom;
  if (step === "0") camera?.reset();
  else if (step) camera?.zoom(1.25 ** Number(step));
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
  camera?.reset();
}
toggle.onclick = () => explore(!scene.inert);
// A browser can suppress the first synthetic click immediately after a swipe.
toggle.addEventListener("touchend", event => {
  const point = event.changedTouches[0];
  if (!event.cancelable || event.touches.length || document.elementFromPoint(point.clientX, point.clientY) !== toggle) return;
  event.preventDefault();
  toggle.click();
}, {passive:false});
window.addEventListener("resize",()=>camera?.reset());
window.addEventListener("wheel", e => {
  if (!scene.inert || e.ctrlKey || e.metaKey || dock.contains(e.target)) return;
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
  camera?.zoom(Math.exp(-e.deltaY * unit * .0016),e.clientX,e.clientY);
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
    case "+": case "=": camera?.zoom(1.25); break;
    case "-": camera?.zoom(.8); break;
    case "0": camera?.reset(); break;
    case "ArrowLeft": camera?.pan(60,0); break;
    case "ArrowRight": camera?.pan(-60,0); break;
    case "ArrowUp": camera?.pan(0,60); break;
    case "ArrowDown": camera?.pan(0,-60); break;
    default: return;
  }
  e.preventDefault();
});

// Every pointer gesture injects energy into a continuous simulated surface.
let hoverSample=null,lastWaterImpulse=-Infinity;
function hideWake(){hoverSample=null;}
function wave(e,tap){
  const waterSurface=lakeScene?.surface();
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
        drag.mode = camera?.scale() === 1 || Math.abs(dy)>Math.abs(dx)*2 ? "zoom" : "pan";
      if (drag.mode === "zoom") camera?.zoom(Math.exp(-dy*.0032));
      else {
        document.body.classList.add("dragging");
        camera?.pan(dx,dy);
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
  else if(action.kind==="reed")reedEngine?.tap(action.element,lakeScene?.surface());
});
reduced.onchange = () => {
  ridges.style.transform = "";
  hideWake();
  lakeScene?.surface()?.reset();
  reedEngine?.reset();
  birdEngine?.reset(ridges);
};
enginesReady.then(()=>{
  if(!sceneFactory)return;
  lakeScene=sceneFactory({picker,credits,ridges,reedEngine,birdEngine,resetCamera:()=>camera?.reset(),createWaterSurface:water=>new LakeWater.Surface(water),onChange:hideWake});
  lakeScene.initial();
});
setDockVisible(false);
dock.hidden = false;
