/* Human-operated viewport only: no tile preload or offline tile export. */
(function(){
 'use strict'
 const NS='http://www.w3.org/2000/svg',clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
 const maxLat=82
 const toWorld=([lon,lat])=>[(lon+180)/360,(1-Math.asinh(Math.tan(clamp(lat,-maxLat,maxLat)*Math.PI/180))/Math.PI)/2]
 const toPoint=([x,y])=>[clamp(x*360-180,-180,180),clamp(Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI,-maxLat,maxLat)]
 const places=[['Berlin',13.4,52.52],['Lizbona',-9.14,38.72],['Oslo',10.75,59.91],['Tokio',139.76,35.68],['Sydney',151.21,-33.87],['Vancouver',-123.12,49.28],['Kapsztad',18.42,-33.92],['Santiago',-70.65,-33.45]]
 let instance=null
 function mount(panel,dialog){
  if(instance)return instance.show()
  panel.innerHTML='<div class="rr-global-layout"><div><div class="rr-global-tools"><button id="rr-global-out" type="button" aria-label="Oddal mapę świata">−</button><button id="rr-global-in" type="button" aria-label="Przybliż mapę świata">+</button><button id="rr-global-random" type="button">Losuj rejon</button><span id="rr-global-level"></span></div><div id="rr-global-map" tabindex="0" role="application" aria-label="Mapa świata OSM, przeciągnij, przybliż, kliknij start i metę"><div id="rr-global-tiles"></div><svg id="rr-global-overlay" aria-hidden="true"></svg><div class="rr-global-attribution"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Zgłoś błąd mapy</a></div></div><p class="rr-global-note" id="rr-global-tile-status" role="status">Przeciągnij i przybliż mapę do ulic. Kliknij start, potem metę.</p><div class="rr-global-jump"><label for="rr-global-center">Przejdź do współrzędnych (szer., dł.)</label><input id="rr-global-center" value="52.52, 13.40" aria-label="Szerokość i długość mapy"><button id="rr-global-jump" type="button">Pokaż</button></div></div><div class="rr-global-controls"><small>ŚWIAT ONLINE · PILOT</small><p class="rr-global-note">Prawdziwy przebieg drogi z OSRM. Zasięg 350 m–8 km. Za ciasne zakręty, promy i brak połączenia są odrzucane. Tor ma ilustracyjną szerokość i płaski teren; drogi obok są tylko tłem. To nie jest nawigacja drogowa.</p><div class="rr-global-phases"><button id="rr-global-start-phase" type="button" aria-pressed="true">● Start</button><button id="rr-global-finish-phase" type="button" aria-pressed="false">◆ Meta</button></div><label for="rr-global-start">Start (szer., dł.)</label><input id="rr-global-start" placeholder="Kliknij ulicę albo wpisz współrzędne"><label for="rr-global-finish">Meta (szer., dł.)</label><input id="rr-global-finish" placeholder="Kliknij ulicę albo wpisz współrzędne"><button id="rr-global-plan" type="button">Wyznacz trasę</button><button id="rr-global-clear" type="button">Wyczyść punkty</button><div id="rr-global-status" role="status" aria-live="polite">Wybierz dwa punkty.</div><button id="rr-global-show-map" type="button" disabled>Pokaż przebieg na mapie</button><details><summary>Opcjonalne budynki i drogi obok trasy</summary><p class="rr-global-note">Domyślnie Private.coffee Overpass, który zezwala na użycie w aplikacjach. Jedno ręczne zapytanie o obszar do 1,8 km² przy trasie do 4 km, z którego zachowujemy tylko korytarz 100 m. Bez automatycznych pobrań. <a href="https://overpass.private.coffee/" target="_blank" rel="noopener">Warunki i prywatność</a>. Nie wysyłaj prywatnych adresów ani danych osobowych. Wysokości z tagów, brakujące parametry są szacowane.</p><label for="rr-global-context-url">Opcjonalna zmiana dostawcy (HTTPS, bez kluczy)</label><input id="rr-global-context-url" type="url" placeholder="https://…/api/interpreter"></details><button id="rr-global-context" type="button" disabled>Pobierz budynki i drogi OSM</button><button id="rr-global-drive" type="button" disabled>Jedź tą trasą</button><p class="rr-global-note">Nie wybieraj lokalizacji prywatnych. Po kliknięciu „Wyznacz trasę” współrzędne trafiają do usługi FOSSGIS/OSRM i są zapisywane w jej dziennikach. <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noopener">Zasady i prywatność</a> · <a href="https://project-osrm.org/" target="_blank" rel="noopener">OSRM</a>. Dostęp bez gwarancji; trasa jest zapisana tylko w pamięci tej karty.</p></div></div>'
  const $=id=>panel.querySelector('#'+id),map=$('rr-global-map'),tiles=$('rr-global-tiles'),overlay=$('rr-global-overlay')
  $('rr-global-context-url').value=GlobalRoutes.config.context||''
  let z=3,center=toWorld([18,30]),start=null,finish=null,phase='start',planned=null,active=false,busy=false,controller=null,gen=0,lastPaint=0
  let pointers=new Map(),gesture=null,drawTimer,resizeTimer,tileErrors=0
  const tileNodes=new Map()
  function status(s){$('rr-global-status').textContent=s}
  function phaseSet(p){phase=p;$('rr-global-start-phase').setAttribute('aria-pressed',String(p==='start'));$('rr-global-finish-phase').setAttribute('aria-pressed',String(p==='finish'))}
  function parse(str){const a=str.trim().split(/\s*[,;]\s*/).map(Number);if(a.length!==2||a.some(n=>!Number.isFinite(n))||!GlobalRoutes.valid([a[1],a[0]]))throw Error('Podaj szerokość, długość (np. 52.52, 13.40).');return [a[1],a[0]]}
  const fmt=p=>p?p[1].toFixed(5)+', '+p[0].toFixed(5):''
  const dim=()=>[map.clientWidth,map.clientHeight],size=()=>256*2**z
  const project=p=>{const [w,h]=dim(),q=toWorld(p),s=size();return [(q[0]-center[0])*s+w/2,(q[1]-center[1])*s+h/2]}
  const unproject=(x,y)=>{const [w,h]=dim(),s=size();return toPoint([center[0]+(x-w/2)/s,center[1]+(y-h/2)/s])}
  function shape(tag,a,text){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(a))e.setAttribute(k,v);if(text)e.textContent=text;overlay.append(e)}
  function paintOverlay(){
   overlay.replaceChildren();const [w,h]=dim();if(!w||!h)return
   overlay.setAttribute('viewBox','0 0 '+w+' '+h)
   if(planned){
    shape('path',{d:planned.coords.map((p,i)=>(i?'L':'M')+project(p).map(x=>x.toFixed(1)).join(' ')).join(' '),fill:'none',stroke:'#17485a','stroke-width':7,'stroke-linecap':'round','stroke-linejoin':'round'})
    shape('path',{d:planned.coords.map((p,i)=>(i?'L':'M')+project(p).map(x=>x.toFixed(1)).join(' ')).join(' '),fill:'none',stroke:'#ffcb68','stroke-width':4,'stroke-linecap':'round','stroke-linejoin':'round'})
   }
   for(const [p,label,color] of [[planned?.snapped?.[0]||start,'START','#b6d59f'],[planned?.snapped?.[1]||finish,'META','#ffc36f']]){
    if(!p)continue;const [x,y]=project(p)
    shape('circle',{cx:x,cy:y,r:7,fill:color,stroke:'#142b37','stroke-width':2})
    shape('text',{x:x+10,y:y-9,fill:'#fff8eb',stroke:'#142b37','stroke-width':3,'paint-order':'stroke','font-size':12,'font-weight':800},label)
   }
  }
  function paint(){
   if(!active)return
   const [w,h]=dim();if(!w||!h)return
   const s=size(),n=2**z,origin=[center[0]*s-w/2,center[1]*s-h/2]
   const wanted=new Set();tileErrors=0
   // Only visible viewport tiles; zero lookahead or prefetch.
   for(let ty=Math.max(0,Math.floor(origin[1]/256));ty<=Math.min(n-1,Math.floor((origin[1]+h-1)/256));ty++)for(let tx=Math.max(0,Math.floor(origin[0]/256));tx<=Math.min(n-1,Math.floor((origin[0]+w-1)/256));tx++){
    const key=z+'/'+tx+'/'+ty;wanted.add(key)
    let img=tileNodes.get(key)
    if(!img){
     img=new Image();img.alt='';img.draggable=false;img.width=img.height=256;img.referrerPolicy='strict-origin-when-cross-origin'
     img.src=GlobalRoutes.config.tiles.replace('{z}',z).replace('{x}',tx).replace('{y}',ty)
     img.onload=()=>{img.dataset.loaded='1'}
     img.onerror=()=>{tileErrors++;$('rr-global-tile-status').textContent='Nie można wczytać części mapy. Sprawdź połączenie lub wybierz współrzędne.'}
     tileNodes.set(key,img);tiles.append(img)
    }
    img.style.left=(tx*256-origin[0])+'px';img.style.top=(ty*256-origin[1])+'px'
   }
   for(const [key,img] of tileNodes)if(!wanted.has(key)){img.remove();tileNodes.delete(key)}
   tiles.style.transform='';overlay.style.transform=''
   $('rr-global-level').textContent='Zoom '+z+' / 16'
   paintOverlay();lastPaint=performance.now()
  }
  function queuePaint(){clearTimeout(drawTimer);drawTimer=setTimeout(paint,140)}
  function setZoom(v,px,py){
   const next=clamp(v,2,16);if(next===z)return
   const [w,h]=dim(),anchor=toWorld(unproject(px??w/2,py??h/2))
   z=next;const s=size()
   center=[clamp(anchor[0]-((px??w/2)-w/2)/s,0,1),clamp(anchor[1]-((py??h/2)-h/2)/s,0,1)]
   queuePaint()
  }
  function jump(p,level=14){center=toWorld(p);z=level;paint()}
  function resetResult(){planned=null;$('rr-global-drive').disabled=true;$('rr-global-context').disabled=true;$('rr-global-show-map').disabled=true;paintOverlay()}
  function setPoint(p){
   if(z<12){status('Przybliż mapę do ulic (zoom co najmniej 12).');return}
   if(phase==='start'){start=p;finish=null;phaseSet('finish')}else finish=p
   $('rr-global-start').value=fmt(start);$('rr-global-finish').value=fmt(finish);resetResult()
   status(start&&finish?'Punkty wybrane. Kliknij „Wyznacz trasę”.':'Kliknij punkt mety.')
  }
  $('rr-global-start-phase').onclick=()=>phaseSet('start')
  $('rr-global-finish-phase').onclick=()=>phaseSet('finish')
  $('rr-global-out').onclick=()=>setZoom(z-1)
  $('rr-global-in').onclick=()=>setZoom(z+1)
  $('rr-global-random').onclick=()=>{const p=places[Math.floor(Math.random()*places.length)];jump(p.slice(1));status('Rejon: '+p[0]+'. Wybierz dwie ulice.') }
  $('rr-global-jump').onclick=()=>{try{jump(parse($('rr-global-center').value))}catch(e){status(e.message)}}
 function fitPlanned(){
  if(!planned)return
  const pts=planned.coords.map(toWorld),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),a=[Math.min(...xs),Math.min(...ys)],b=[Math.max(...xs),Math.max(...ys)],[w,h]=dim(),extent=Math.max(Math.abs(a[0]-b[0])/Math.max(1,w-80),Math.abs(a[1]-b[1])/Math.max(1,h-80))
  center=[(a[0]+b[0])/2,(a[1]+b[1])/2];z=clamp(Math.floor(Math.log2(1/Math.max(1e-10,extent)/256)),12,16);paint()
 }
 function ready(result){
  planned=result
  status((result.length/1000).toFixed(2).replace('.',',')+' km · OSRM · dopasowanie startu/mety '+result.snapM.join('/')+' m. '+(result.context?'Korytarz dostępny.':'Płaski tor bez budynków; możesz pobrać korytarz jednym kliknięciem.'))
  $('rr-global-drive').disabled=false;$('rr-global-context').disabled=false;$('rr-global-show-map').disabled=false
  fitPlanned()
 }
 $('rr-global-show-map').onclick=()=>{fitPlanned();map.scrollIntoView({block:'start'})}
  $('rr-global-start').oninput=$('rr-global-finish').oninput=()=>{if(controller)controller.abort();resetResult()}
  $('rr-global-clear').onclick=()=>{if(controller)controller.abort();start=finish=null;phaseSet('start');$('rr-global-start').value=$('rr-global-finish').value='';resetResult();status('Wybierz dwa punkty.')}
  $('rr-global-plan').onclick=async()=>{
   if(busy)return
   try{
    start=parse($('rr-global-start').value);finish=parse($('rr-global-finish').value)
    resetResult();busy=true;const id=++gen;controller=new AbortController();$('rr-global-plan').disabled=true
    status('Wyznaczam rzeczywistą trasę samochodową…');await RoadRacerBoot.planner()
    const result=await GlobalRoutes.plan(start,finish,THREE,controller.signal)
    if(id!==gen||!active)return
    ready(result)
   }catch(e){status(e.message)}
   finally{busy=false;controller=null;$('rr-global-plan').disabled=false}
  }
  $('rr-global-context').onclick=async()=>{
   if(busy||!planned)return
   const provider=$('rr-global-context-url').value.trim()||GlobalRoutes.config.context;if(!provider){status('Podaj zatwierdzony adres HTTPS instancji Overpass.');return}
   busy=true;const id=++gen;controller=new AbortController();$('rr-global-context').disabled=true;$('rr-global-drive').disabled=true
   try{status('Pobieram ograniczony obszar i zachowuję tylko korytarz 100 m…');const result=await GlobalRoutes.context(planned,provider,controller.signal);if(id!==gen||!active)return
    planned=result;status((result.length/1000).toFixed(2).replace('.',',')+' km · '+result.context.blocks.length+' obrysów budynków · '+result.context.road.length+' odcinków OSM. Płaski teren.')
   }catch(e){status(e.message+' Nadal możesz jechać samą trasą.')}
   finally{busy=false;controller=null;$('rr-global-context').disabled=!planned;$('rr-global-drive').disabled=!planned}
  }
  $('rr-global-drive').onclick=()=>{if(planned&&!busy&&requestRouteChange('global',planned.token))dialog.close()}
  map.addEventListener('pointerdown',e=>{
   if(e.target.closest('.rr-global-attribution'))return
   if(e.pointerType==='mouse'&&e.button!==0)return
   map.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
   if(pointers.size===1)gesture={x:e.clientX,y:e.clientY,center:[...center],moved:false,pinch:false}
   else if(pointers.size===2){const [a,b]=[...pointers.values()];gesture={...gesture,pinch:true,d0:Math.hypot(a.x-b.x,a.y-b.y),d1:0}}
  })
  map.addEventListener('pointermove',e=>{
   if(!pointers.has(e.pointerId)||!gesture)return
   pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
   if(gesture.pinch&&pointers.size===2){const [a,b]=[...pointers.values()];gesture.d1=Math.hypot(a.x-b.x,a.y-b.y);return}
   if(gesture.pinch)return
   const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
   if(Math.hypot(dx,dy)>6)gesture.moved=true
   if(gesture.moved){const t='translate('+dx+'px,'+dy+'px)';tiles.style.transform=t;overlay.style.transform=t}
  })
  function end(e){
   if(!pointers.has(e.pointerId)||!gesture)return
   pointers.delete(e.pointerId);if(pointers.size)return
   const g=gesture;gesture=null
   if(e.type==='pointercancel'){paint();return}
   if(g.pinch){if(g.d1&&g.d0>0){const delta=Math.round(Math.log2(g.d1/g.d0));setZoom(z+delta)}paint();return}
   const dx=e.clientX-g.x,dy=e.clientY-g.y
   if(g.moved){center=[clamp(g.center[0]-dx/size(),0,1),clamp(g.center[1]-dy/size(),0,1)];paint();return}
   const r=map.getBoundingClientRect();setPoint(unproject(e.clientX-r.left,e.clientY-r.top))
  }
  map.addEventListener('pointerup',end);map.addEventListener('pointercancel',end)
  map.addEventListener('wheel',e=>{e.preventDefault();const r=map.getBoundingClientRect();setZoom(z+(e.deltaY<0?1:-1),e.clientX-r.left,e.clientY-r.top)}, {passive:false})
  map.addEventListener('keydown',e=>{
   if(['+','=','-','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter'].includes(e.key)){e.preventDefault();e.stopPropagation()}
   const [dx,dy]=({ArrowLeft:[-80,0],ArrowRight:[80,0],ArrowUp:[0,-80],ArrowDown:[0,80]})[e.key]||[0,0]
   if(dx||dy){center=[clamp(center[0]+dx/size(),0,1),clamp(center[1]+dy/size(),0,1)];paint()}
   else if(e.key==='+'||e.key==='=')setZoom(z+1)
   else if(e.key==='-')setZoom(z-1)
   else if(e.key==='Enter')setPoint(toPoint(center))
  })
  const observer=new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(paint,100)});observer.observe(map)
  instance={show(){active=true;requestAnimationFrame(paint)},hide(){active=false;gen++;controller?.abort();clearTimeout(drawTimer);clearTimeout(resizeTimer)}}
  dialog.addEventListener('close',()=>instance.hide())
  instance.show()
  const params=new URLSearchParams(location.search),existing=params.get('route')==='global'&&!params.get('free')?GlobalRoutes.saved(params.get('global')):null
  if(existing){start=existing.start;finish=existing.finish;$('rr-global-start').value=fmt(start);$('rr-global-finish').value=fmt(finish);ready(existing)}
 }
 window.GlobalRoutePicker={mount,hide:()=>instance?.hide()}
})()
