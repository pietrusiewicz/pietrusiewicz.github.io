/* Regional geographic map from existing OSM route previews and extracts.
 * Overview is independent of 3D and only loads when the route map is opened. */
function regionalOverview(container, items, onSelect, custom=false) {
 const W=360,H=260,ns='http://www.w3.org/2000/svg',scale=.0048,lon=22.12,lat=54.16
 const project=(x,y)=>[180+(x-lon)*111195*Math.cos(lat*Math.PI/180)*scale,130+(lat-y)*111195*scale]
 const e=(name,attrs,text)=>{const a=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))a.setAttribute(k,v);if(text)a.textContent=text;return a}
 const svg=container.querySelector('svg'),bounds={x:0,y:0,z:1}
 const ground=e('g',{}),roads=e('g',{class:'rr-regional-road'}),traces=e('g',{}),areas=e('g',{}),scaleGroup=e('g',{'pointer-events':'none'})
 svg.replaceChildren(ground,roads,traces,areas,scaleGroup)
 svg.setAttribute('tabindex','0');svg.setAttribute('aria-label','Mapa Mazur i rzeczywiste przebiegi gotowych tras')
 const pathOf=pts=>pts.map(([x,y],i)=>(i?'L':'M')+project(x,y).map(v=>v.toFixed(2)).join(' ')).join(' ')
 let dataLoaded=false;async function loadData(){
  if(dataLoaded)return
  try{
   await RoadRacerBoot.script('regional-map-data.js')
   if(dataLoaded)return;dataLoaded=true
   ground.append(e('path',{d:RR_REGIONAL_DATA.shore.map(pathOf).join(' '),fill:'#395e72',stroke:'#659ea9','stroke-width':.7,'vector-effect':'non-scaling-stroke'}))
   roads.append(e('path',{d:RR_REGIONAL_DATA.road.map(pathOf).join(' '),fill:'none',stroke:'#6f8075','stroke-width':.75,'vector-effect':'non-scaling-stroke'}))
  }catch{container.parentElement.querySelector('.rr-map-data-note')?.replaceChildren('Podgląd tras bez dodatkowej warstwy OSM.')}
 }
 const sources={goldap:[22.280,54.287,22.300,54.303],wegorzewo:[21.743,54.195,21.765,54.211],gizycko:[21.757,54.028,21.779,54.044]}
 for(const [id,b] of Object.entries(sources)){
  const [x,y]=project(b[0],b[3]),[a,c]=project(b[2],b[1])
  areas.append(e('rect',{x,y,width:a-x,height:c-y,fill:'#98c37e','fill-opacity':.25,stroke:'#b6d59f','stroke-width':1.5,'vector-effect':'non-scaling-stroke','data-area':id}))
 }
 if(custom){
  const dk=items.find(r=>r.id==='wegorzewo'),pts=dk.points.map(p=>[p[2],p[3]])
  const link=e('path',{d:pathOf(pts),fill:'none',stroke:'#9ccb83','stroke-width':6,'stroke-linecap':'round','vector-effect':'non-scaling-stroke','data-corridor':'dk63'})
  areas.append(link)
  const mid=pts[Math.floor(pts.length/2)]
  // Register marker via the ordinary loop below (without adding synthetic geographic coordinates).
  items=[...items,{...dk,id:'dk63',city:'DK63 ↕',points:[[0,0,...mid]],corridor:true}]
 }
 const markers=new Map(), locations=new Map(), lines=new Map()
 for(const item of items){
  const pts=item.points.map(p=>[p[2],p[3]])
  const line=e('path',{d:pathOf(pts),fill:'none',stroke:'#d9bd87','stroke-width':2.5,'stroke-linecap':'round','stroke-linejoin':'round','vector-effect':'non-scaling-stroke','data-regional-route':item.id})
  traces.append(line);lines.set(item.id,line)
  // Place the city button by the actual starting point, or centre of the playable custom extract.
  const box=sources[item.id],coord=custom&&box?[(box[0]+box[2])/2,(box[1]+box[3])/2]:pts[0]
  locations.set(item.id,project(...coord))
  const marker=document.createElement('button')
  marker.type='button';marker.className=custom?'rr-regional-area':'rr-city-marker';marker.dataset.route=item.id
  marker.textContent=item.city;marker.setAttribute('aria-pressed','false')
  if(custom&&!box&&!item.corridor){marker.dataset.unavailable='true';marker.title='Brak własnych tras w tym obszarze; dostępna gotowa trasa.'}
  marker.onclick=()=>onSelect(item);container.append(marker);markers.set(item.id,marker)
 }
 const toolbar=container.parentElement.querySelector('.rr-regional-zoom')
 function draw(){
  const v=bounds;v.x=Math.max(0,Math.min(W-W/v.z,v.x));v.y=Math.max(0,Math.min(H-H/v.z,v.y))
  svg.setAttribute('viewBox',[v.x,v.y,W/v.z,H/v.z].join(' '))
  for(const [id,marker] of markers){
   const [x,y]=locations.get(id),left=(x-v.x)*v.z/W*100,top=(y-v.y)*v.z/H*100
   marker.style.left=left+'%';marker.style.top=top+'%';marker.hidden=left<0||left>100||top<0||top>100
  }
  const km=v.z<2?10:v.z<5?5:1,len=km*1000*scale
  scaleGroup.replaceChildren(e('path',{d:'M'+(v.x+9/v.z)+' '+(v.y+(H-16)/v.z)+'h'+len,stroke:'#e9e9d8','stroke-width':2,'vector-effect':'non-scaling-stroke'}),e('text',{x:v.x+9/v.z,y:v.y+(H-4)/v.z,fill:'#e9e9d8','font-size':9/v.z},km+' km'))
  toolbar.querySelector('[data-zoom="reset"]').textContent=Math.round(v.z*100)+'%'
 }
 const screen=(x,y)=>new DOMPoint(x,y).matrixTransform(svg.getScreenCTM().inverse())
 function zoom(f,p={x:bounds.x+W/2/bounds.z,y:bounds.y+H/2/bounds.z}){
  const old=bounds.z;bounds.z=Math.min(12,Math.max(1,old*f));bounds.x=p.x+(bounds.x-p.x)*old/bounds.z;bounds.y=p.y+(bounds.y-p.y)*old/bounds.z;draw()
 }
 toolbar.onclick=ev=>{const action=ev.target.dataset.zoom;if(action==='in')zoom(1.5);if(action==='out')zoom(1/1.5);if(action==='reset'){Object.assign(bounds,{x:0,y:0,z:1});draw()}}
 svg.addEventListener('wheel',ev=>{ev.preventDefault();zoom(Math.exp(-Math.max(-1,Math.min(1,ev.deltaY/300))),screen(ev.clientX,ev.clientY))},{passive:false})
 const touches=new Map();let moved=false
 const pair=()=>{const [a,b=a]=touches.values();return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,gap:Math.hypot(a.x-b.x,a.y-b.y)}}
 svg.onpointerdown=ev=>{if(ev.button!==0||touches.size>=2)return;svg.setPointerCapture(ev.pointerId);moved=touches.size>0;touches.set(ev.pointerId,{x:ev.clientX,y:ev.clientY})}
 svg.onpointermove=ev=>{
  const p=touches.get(ev.pointerId);if(!p||!moved&&Math.hypot(ev.clientX-p.x,ev.clientY-p.y)<6)return
  moved=true;const a=pair();p.x=ev.clientX;p.y=ev.clientY;const b=pair(),s=screen(a.x,a.y),t=screen(b.x,b.y);bounds.x+=s.x-t.x;bounds.y+=s.y-t.y
  if(a.gap>3&&b.gap>3)zoom(b.gap/a.gap,s);else draw()
 }
 svg.onpointerup=ev=>{touches.delete(ev.pointerId);if(!moved&&custom){const p=screen(ev.clientX,ev.clientY);let best=null;for(const [id,box] of Object.entries(sources)){const [x,y]=project(box[0],box[3]),[a,b]=project(box[2],box[1]);if(p.x>=x&&p.x<=a&&p.y>=y&&p.y<=b)best=items.find(r=>r.id===id)}onSelect(best)}}
 svg.onpointercancel=svg.onlostpointercapture=ev=>touches.delete(ev.pointerId)
 svg.onkeydown=ev=>{const d=30/bounds.z;switch(ev.key){case '+':case '=':zoom(1.5);break;case '-':zoom(1/1.5);break;case '0':case 'Home':Object.assign(bounds,{x:0,y:0,z:1});break;case 'ArrowLeft':bounds.x-=d;break;case 'ArrowRight':bounds.x+=d;break;case 'ArrowUp':bounds.y-=d;break;case 'ArrowDown':bounds.y+=d;break;default:return}ev.preventDefault();ev.stopPropagation();draw()}
 function select(id){for(const [k,b] of markers)b.setAttribute('aria-pressed',String(k===id));for(const [k,path] of lines){path.setAttribute('stroke',k===id?'#ffd593':'#b99b6f');path.setAttribute('stroke-width',k===id?4:2.5)}}
 draw();return {select,loadData,markers}
}
