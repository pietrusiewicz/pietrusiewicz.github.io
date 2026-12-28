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

card.addEventListener("click", e => {
  if (e.target.closest("a, .tech-section")) return;
  const flipped = card.classList.toggle("is-flipped");
  $(".front").inert = flipped;
  $(".back").inert = !flipped;
  if (e.target.closest(".flip")) $(".face:not([inert]) .flip").focus({preventScroll:true});
});

const technologies = $(".tech-section");
let chosen;
function showTechnology(button = chosen) {
  $("output").textContent = button?.textContent.trim() || "";
}
technologies.querySelectorAll("button").forEach(button => {
  button.setAttribute("aria-pressed", "false");
  button.onfocus = button.onpointerenter = () => showTechnology(button);
  button.onblur = button.onpointerleave = () => showTechnology();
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
  const url = lake + ".svg";
  try {
    const response = await fetch(url);
    if (!response.ok) throw Error(response.status);
    const svg = new DOMParser().parseFromString(await response.text(),"image/svg+xml").documentElement;
    if (picker.value !== lake) return;
    if (svg.localName !== "svg") throw Error("SVG");
    ridges.style.background = "";
    svg.dataset.lake = lake;
    ridges.replaceChildren(svg);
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
let lastWave = -Infinity;
function wave(e, tap) {
  const lake = e.target.closest(".water");
  if (!lake || reduced.matches || (!tap && e.timeStamp-lastWave < 115)) return;
  lastWave = e.timeStamp;
  const point = new DOMPoint(e.clientX,e.clientY).matrixTransform(lake.getScreenCTM().inverse());
  for (let i=0; i<(tap ? 2 : 1); i++) {
    const ring = document.createElementNS(lake.namespaceURI,"ellipse");
    ring.setAttribute("cx",point.x);
    ring.setAttribute("cy",point.y);
    ring.setAttribute("rx",tap ? 84 : 43);
    ring.setAttribute("ry",tap ? 17 : 9);
    ring.setAttribute("fill","none");
    ring.setAttribute("stroke","#ffdfb6");
    ring.setAttribute("vector-effect","non-scaling-stroke");
    ring.style.cssText = "transform-box:fill-box;transform-origin:center;pointer-events:none";
    lake.append(ring);
    const effect = ring.animate([
      {transform:"scale(.1)",opacity:tap ? .92 : .56},
      {transform:"scale(1)",opacity:0}
    ],{duration:tap ? 1450 : 930, delay:i*220, easing:"ease-out",fill:"both"});
    effect.onfinish = () => ring.remove();
  }
}
const sky = document.querySelector(".sky");
function takeFlight(x, y) {
  if (sky.childElementCount >= 9) return;
  const dx = x < innerWidth / 2 ? innerWidth - x + 120 : -x - 120;
  for (let i = 0; i < 3; i++) {
    const bird = document.createElement("i");
    bird.className = "bird";
    bird.style.transformOrigin = "center";
    bird.style.width = (15 + i * 4) + "px";
    bird.style.left = x + "px";
    bird.style.top = y + "px";
    sky.append(bird);
    const rise = Math.min(y - 35, innerHeight * (.22 + .06 * i));
    const flight = bird.animate([
      { transform: "scale(.3)", opacity: 0 },
      { transform: `translate(${dx * .18}px, ${-rise * .7 + i * 14}px) scale(.9)`, opacity: 1, offset: .24 },
      { transform: `translate(${dx}px, ${-rise + i * 18}px) scale(.5)`, opacity: .8 }
    ], { duration: 3600 + i * 270, delay: i * 110, fill: "both" });
    flight.onfinish = () => bird.remove();
  }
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
  if (!e.isPrimary || e.button !== 0 || e.target.closest(".scene,.dock")) return stopDrag();
  drag = {x:e.clientX, y:e.clientY, moved:false, id:e.pointerId};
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
  if (!scene.inert) {
    ridges.style.transform = `translate(${(.5-e.clientX/innerWidth)*32}px,${(.5-e.clientY/innerHeight)*16}px)`;
  }
  wave(e,false);
});
window.addEventListener("pointerup",e => {
  if (!drag || drag.id !== e.pointerId) return;
  const tap = !drag.moved && e.button === 0;
  stopDrag();
  if (!tap || credits.open) return;
  if (!scene.inert) explore(true);
  if (e.target.closest(".water")) wave(e,true);
  else if (!reduced.matches && e.target.closest(".shore")) takeFlight(e.clientX,e.clientY);
});
reduced.onchange = () => {
  ridges.style.transform = "";
  sky.replaceChildren();
  document.querySelectorAll(".water ellipse").forEach(r => r.remove());
};
let last;
try { last = sessionStorage.getItem("kp-lake"); } catch {}
const other = views.filter(view => view.dataset.lake !== last);
chooseLake(other[Math.floor(Math.random()*other.length)].dataset.lake);
dock.hidden = false;
