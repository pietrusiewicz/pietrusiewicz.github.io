/* Local, schematic lake selector. The daylight module supplies official reference
 * coordinates; projection and label geometry never depend on artwork colours. */
const NS="http://www.w3.org/2000/svg";
export const lakeNames=Object.freeze({
  mamry:"Mamry",sniardwy:"Śniardwy",swiecajty:"Święcajty",dobskie:"Dobskie",
  goldap:"Gołdap",niegocin:"Niegocin",kisajno:"Kisajno",talty:"Tałty",
  mikolajskie:"Mikołajskie",beldany:"Bełdany",ros:"Roś",nidzkie:"Nidzkie"
});
// Match the OpenStreetMap raster tile projection exactly (EPSG:3857).
export const mapView=Object.freeze({width:380,height:402,zoom:9,tileSize:256});
const worldSize=mapView.tileSize*2**mapView.zoom;
const rad=Math.PI/180;
const scale=435*360*Math.cos(54*rad)/worldSize;
export function worldPixel([lat,lon]){
  const phi=Math.max(-85.05112878,Math.min(85.05112878,lat))*rad;
  return [(lon+180)/360*worldSize,
    (1-Math.log(Math.tan(Math.PI/4+phi/2))/Math.PI)/2*worldSize];
}
const [centerX,northY]=worldPixel([54.36,21.8]);
// Align the western edge to a tile boundary (a shift of roughly 4 map pixels)
// so thin slivers do not trigger extra tile requests.
const origin=[Math.ceil((centerX-185/scale)/mapView.tileSize)*mapView.tileSize,northY-20/scale];
export function projectLake(point){
  const [x,y]=worldPixel(point);
  return [(x-origin[0])*scale,(y-origin[1])*scale];
}
export function visibleTiles(){
  const {width,height,zoom,tileSize}=mapView, side=tileSize*scale;
  const tiles=[];
  const maxX=Math.ceil((origin[0]+width/scale)/tileSize)-1;
  const maxY=Math.ceil((origin[1]+height/scale)/tileSize)-1;
  for(let ty=Math.floor(origin[1]/tileSize);ty<=maxY;ty++)
    for(let tx=Math.floor(origin[0]/tileSize);tx<=maxX;tx++)
      tiles.push({z:zoom,tx,ty,x:(tx*tileSize-origin[0])*scale,y:(ty*tileSize-origin[1])*scale,size:side});
  return tiles;
}
const labels={
  mamry:[15,92,"left"],swiecajty:[221,92,"right"],dobskie:[15,131,"left"],
  kisajno:[221,139,"right"],niegocin:[221,177,"right"],goldap:[245,27,"left"],
  talty:[15,238,"left"],mikolajskie:[15,270,"left"],sniardwy:[221,269,"right"],
  beldany:[15,305,"left"],ros:[264,316,"right"],nidzkie:[15,360,"left"]
};
function el(tag,attributes={},content){
  const node=document.createElementNS(NS,tag);
  Object.entries(attributes).forEach(([key,value])=>node.setAttribute(key,String(value)));
  if(content!==undefined)node.textContent=content;
  return node;
}
export function createLakeMap({indicator,scene,coords}){
  const picker=document.querySelector(".dock select");
  if(!picker||!scene)return {setVisible(){},setLake(){}};
  const trigger=document.createElement("button");
  trigger.className="lake-map-trigger";
  trigger.type="button";
  trigger.setAttribute("aria-expanded","false");
  trigger.setAttribute("aria-controls","lake-map-panel");
  trigger.setAttribute("aria-label","Pora dnia — mapa jezior Mazur i Gołdapi");
  while(indicator.firstChild)trigger.append(indicator.firstChild);
  indicator.append(trigger);
  const panel=document.createElement("section");
  panel.className="lake-map-panel";
  panel.id="lake-map-panel";
  panel.setAttribute("aria-label","Wybór jeziora na mapie");
  panel.hidden=true;
  const heading=document.createElement("div");
  heading.className="lake-map-heading";
  const title=document.createElement("strong");
  title.textContent="Jeziora Mazur";
  const current=document.createElement("span");
  current.className="lake-map-current";
  current.setAttribute("aria-live","polite");
  heading.append(title,current);
  const svg=el("svg",{viewBox:"0 0 380 402",class:"lake-map-svg",role:"group","aria-label":"Mapa poglądowa położenia 12 jezior"});
  svg.append(el("rect",{x:1,y:1,width:378,height:400,rx:11,class:"lake-map-ground"}));
  const defs=el("defs");
  const clip=el("clipPath",{id:"lake-map-tile-clip"});
  clip.append(el("rect",{x:1,y:1,width:378,height:400,rx:11}));
  defs.append(clip);
  const basemap=el("g",{class:"lake-map-basemap","clip-path":"url(#lake-map-tile-clip)","aria-hidden":"true","data-ready":"false"});
  svg.append(defs,basemap);
  let requested=false;
  const tileNotice=document.createElement("span");
  tileNotice.className="lake-map-tile-notice";
  tileNotice.textContent="Podkład kartograficzny";
  function loadBasemap(){
    if(requested)return;
    requested=true;
    const tiles=visibleTiles();
    let loaded=0,failed=0;
    tileNotice.textContent="Ładowanie mapy…";
    function settled(ok){
      if(ok)loaded++; else failed++;
      if(loaded+failed!==tiles.length)return;
      if(failed){
        tileNotice.textContent="Podkład niedostępny · aktywny schemat";
        return;
      }
      basemap.dataset.ready="true";
      svg.classList.add("has-basemap");
      tileNotice.textContent="Podkład kartograficzny";
    }
    // Only the tiles visible in the opened panel are loaded. The browser
    // honors the provider's cache headers and sends its regular Referer.
    for(const tile of tiles){
      const image=el("image",{x:tile.x,y:tile.y,width:tile.size,height:tile.size,preserveAspectRatio:"none"});
      image.addEventListener("load",()=>settled(true),{once:true});
      image.addEventListener("error",()=>settled(false),{once:true});
      image.setAttribute("href",`https://tile.openstreetmap.org/${tile.z}/${tile.tx}/${tile.ty}.png`);
      basemap.append(image);
    }
  }
  const grid=el("g",{class:"lake-map-grid","aria-hidden":"true"});
  for(const lat of [53.6,53.8,54,54.2]){
    const [,y]=projectLake([lat,21.8]);
    grid.append(el("path",{d:`M4 ${y}H376`}),el("text",{x:367,y:y-3,"text-anchor":"end"},lat.toFixed(1)+"°N"));
  }
  for(const lon of [21.5,21.75,22,22.25,22.5]){
    const [x]=projectLake([54,lon]);
    grid.append(el("path",{d:`M${x} 4V398`}));
  }
  svg.append(grid);
  const compass=el("g",{class:"lake-map-compass","aria-hidden":"true"});
  compass.append(el("path",{d:"M23 45V16m-6 10 6-10 6 10"}),el("text",{x:23,y:12,"text-anchor":"middle"},"N"));
  svg.append(compass);
  const markers=new Map();
  let pinned=false,visible=false;
  function show(open){
    if(!visible)open=false;
    panel.hidden=!open;
    if(open)loadBasemap();
    trigger.setAttribute("aria-expanded",String(open));
  }
  function close(){
    pinned=false;
    show(false);
  }
  function setLake(key){
    if(!Object.hasOwn(lakeNames,key))return;
    current.textContent=lakeNames[key];
    for(const [id,marker] of markers){
      marker.setAttribute("aria-pressed",String(key===id));
      marker.classList.toggle("is-selected",id===key);
    }
  }
  function selectLake(key){
    if(!visible||!Object.hasOwn(coords,key)||![...picker.options].some(o=>o.value===key))return;
    if(picker.value!==key){
      picker.value=key;
      picker.dispatchEvent(new Event("change",{bubbles:true}));
    }
    setLake(key);
    close();
    if(panel.contains(document.activeElement))trigger.focus();
  }
  for(const [key,point] of Object.entries(coords)){
    const name=lakeNames[key],label=labels[key];
    if(!name||!label)continue;
    const [x,y]=projectLake(point);
    const [lx,ly,side]=label;
    const w= Math.max(50,Array.from(name).length*6.8+20);
    const lx2=side==="left"?lx+w:lx;
    const marker=el("g",{class:"lake-map-marker",tabindex:0,role:"button","aria-label":name,"aria-pressed":"false","data-map-lake":key});
    marker.append(
      el("path",{d:`M${x} ${y} L${lx2} ${ly}`,class:"lake-map-leader"}),
      el("circle",{cx:x,cy:y,r:9,class:"lake-map-hit"}),
      el("circle",{cx:x,cy:y,r:5.5,class:"lake-map-point"}),
      el("rect",{x:lx,y:ly-10,width:w,height:20,rx:5,class:"lake-map-label-bg"}),
      el("text",{x:lx+9,y:ly+4.4,class:"lake-map-label"},name)
    );
    marker.addEventListener("click",()=>selectLake(key));
    marker.addEventListener("keydown",event=>{
      if(event.key==="Enter"||event.key===" "){
        event.preventDefault();
        event.stopPropagation();
        selectLake(key);
      }
    });
    markers.set(key,marker);
    svg.append(marker);
  }
  const footer=document.createElement("small");
  footer.className="lake-map-source";
  footer.append(tileNotice,document.createElement("br"));
  const osm=document.createElement("a");
  osm.href="https://www.openstreetmap.org/copyright";
  osm.target="_blank";
  osm.rel="noopener noreferrer";
  osm.textContent="© OpenStreetMap contributors";
  footer.append(osm,document.createTextNode(" · "));
  const source=document.createElement("a");
  source.href="https://www.gov.pl/attachment/03c0741c-d2e0-4fe2-826f-bbda39cf94bf";
  source.target="_blank";
  source.rel="noopener noreferrer";
  source.textContent="rejestr nazw wód";
  footer.append(source);
  const full=document.createElement("a");
  full.href="https://www.openstreetmap.org/#map=9/53.95/21.88";
  full.target="_blank";
  full.rel="noopener noreferrer";
  full.textContent="Otwórz mapę";
  footer.append(document.createTextNode(" · "),full);
  panel.append(heading,svg,footer);
  indicator.append(panel);
  indicator.addEventListener("pointerenter",event=>{if(event.pointerType==="mouse")show(true);});
  indicator.addEventListener("pointerleave",event=>{
    if(event.pointerType==="mouse"&&!pinned&&!panel.contains(document.activeElement))show(false);
  });
  trigger.addEventListener("click",()=>{
    if(pinned){close();return;}
    pinned=true;
    show(true);
  });
  indicator.addEventListener("focusout",event=>{
    if(!pinned&&!indicator.contains(event.relatedTarget)&&!indicator.matches(":hover"))show(false);
  });
  indicator.addEventListener("wheel",event=>event.stopPropagation(),{passive:true});
  indicator.addEventListener("keydown",event=>{
    // Keep global lake-zoom keyboard handlers out of the map.
    if(event.key==="Escape"&&!panel.hidden){event.preventDefault();event.stopPropagation();close();trigger.focus();}
    else if(!panel.hidden&&["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","+","-","=","0"].includes(event.key))event.stopPropagation();
  });
  document.addEventListener("pointerdown",event=>{
    if(!indicator.contains(event.target)&&!panel.hidden)close();
  });
  picker.addEventListener("change",()=>setLake(picker.value));
  setLake(picker.value);
  return {
    setVisible(value){
      visible=Boolean(value);
      if(!visible)close();
    },
    setLake
  };
}
