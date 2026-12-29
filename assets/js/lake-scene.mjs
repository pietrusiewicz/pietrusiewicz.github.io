// The scene owns lake selection, SVG loading, source credits and water lifecycle.
import {addShoreReflections} from "./reflection-engine.mjs?v=1";
export function createLakeScene({picker,credits,ridges,reedEngine,birdEngine,resetCamera,createWaterSurface,onChange=()=>{}}){
  let waterSurface=null,sequence=0;
  const views=[...credits.querySelectorAll("[data-lake]")];
  for(const {dataset} of views)picker.add(new Option(dataset.name,dataset.lake));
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
    water.querySelectorAll('[data-water-role="legacy-decoration"]').forEach(el=>el.remove());
    let randomSeed = [...lakeName].reduce((a,ch)=>Math.imul(a,31)+ch.charCodeAt(0),1729)>>>0;
    const rand = () => { randomSeed=(Math.imul(randomSeed,1664525)+1013904223)>>>0; return randomSeed/4294967296; };
    addShoreReflections(svg,water,make);
    // Soft sunset reflection without lines or sharp edges. Its tint follows daylight.
    const reflection=make("g",{class:"lake-reflection","pointer-events":"none"});
    const gradient=make("radialGradient",{id:"water-soft-reflection",cx:"50%",cy:"4%",r:"58%"});
    for(const [offset,color,opacity] of [["0%","#d6b69b",".25"],["23%","#d0aa89",".11"],["57%","#b17c5e",".025"],["100%","#b17c5e","0"]]){
      gradient.append(make("stop",{offset,"stop-color":color,"stop-opacity":opacity}));
    }
    reflection.append(gradient,make("rect",{x:"1290",y:"252",width:"340",height:"348",fill:"url(#water-soft-reflection)"}));
    water.append(reflection);
    // One canvas-backed physical surface belongs to this lake and its zoom.
    try { waterSurface=createWaterSurface(water); } catch { waterSurface=null; }
  
    // Vegetation is inert; the cormorants stay perched in the Dobskie artwork.
    for(const node of svg.querySelectorAll('[data-terrain-role="vegetation"]')){
      node.classList.add("lake-vegetation");node.setAttribute("pointer-events","visiblePainted");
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
    img.src=new URL("../lakes/"+picker.value+".jpg",import.meta.url).href;img.hidden=false;
  }
  credits.ontoggle = () => { if (credits.open) loadPhoto(); };
  async function chooseLake(lake) {
    if(!views.some(view=>view.dataset.lake===lake))return;
    const request=++sequence;
    picker.value = lake;
    try { sessionStorage.setItem("kp-lake",lake); } catch {}
    for (const view of views) view.hidden = view.dataset.lake !== lake;
    if (credits.open) loadPhoto();
    reedEngine?.reset();
    birdEngine?.reset(ridges);
    waterSurface?.dispose();waterSurface=null;onChange();
    ridges.replaceChildren();
    resetCamera();
    const url = new URL("../lakes/"+lake+".svg?v=semantic-2",import.meta.url);
    try {
      const response = await fetch(url);
      if (!response.ok) throw Error(response.status);
      const svg = new DOMParser().parseFromString(await response.text(),"image/svg+xml").documentElement;
      if (request!==sequence||picker.value !== lake) return;
      if (svg.localName !== "svg") throw Error("SVG");
      ridges.style.background = "";
      svg.dataset.lake = lake;
      // Preserve source SVG metadata without showing native hover tooltips in the landscape.
      const title = svg.querySelector(":scope > title");
      if (title) svg.setAttribute("aria-label", title.textContent.trim());
      svg.querySelectorAll("title").forEach(node => node.remove());
      svg.querySelectorAll("[title]").forEach(node => node.removeAttribute("title"));
      svg.removeAttribute("title");
      ridges.replaceChildren(svg);
      animateLake(svg, lake);
    } catch {
      if (request===sequence&&picker.value === lake) ridges.style.background = 'url("' + url + '") center / 100% 100% no-repeat';
    }
  }
  picker.onchange=()=>chooseLake(picker.value);
  function initial(){
    let last;
    try{last=sessionStorage.getItem("kp-lake");}catch{}
    const other=views.filter(view=>view.dataset.lake!==last);
    const choices=other.length?other:views;
    if(choices.length)return chooseLake(choices[Math.floor(Math.random()*choices.length)].dataset.lake);
  }
  return Object.freeze({select:chooseLake,initial,surface:()=>waterSurface});
}
