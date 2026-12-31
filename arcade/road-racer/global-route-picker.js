/* Human-operated viewport only: no tile preload or offline tile export. */
(function(){
 'use strict'
 const NS='http://www.w3.org/2000/svg',clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
 const maxLat=82
 const toWorld=([lon,lat])=>[(lon+180)/360,(1-Math.asinh(Math.tan(clamp(lat,-maxLat,maxLat)*Math.PI/180))/Math.PI)/2]
 const toPoint=([x,y])=>[clamp(x*360-180,-180,180),clamp(Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI,-maxLat,maxLat)]
 const places=[['Berlin',13.4,52.52],['Lizbona',-9.14,38.72],['Oslo',10.75,59.91],['Tokio',139.76,35.68],['Sydney',151.21,-33.87],['Vancouver',-123.12,49.28],['Kapsztad',18.42,-33.92],['Santiago',-70.65,-33.45]]
 let instance=null
 function mount(panel,dialog,storage=false){
  if(instance)return storage?instance.hide():instance.show()
  panel.innerHTML='<div class="rr-global-layout"><div><div class="rr-global-tools"><button id="rr-global-out" type="button" aria-label="Oddal mapę świata">−</button><button id="rr-global-in" type="button" aria-label="Przybliż mapę świata">+</button><button id="rr-global-random" type="button">Losuj rejon</button><span id="rr-global-level"></span></div><div id="rr-global-map" tabindex="0" role="application" aria-label="Mapa świata OSM, przeciągnij, przybliż, kliknij start i metę"><div id="rr-global-tiles"></div><svg id="rr-global-overlay" aria-hidden="true"></svg><div class="rr-global-attribution"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noopener">Zgłoś błąd mapy</a></div></div><p class="rr-global-note" id="rr-global-tile-status" role="status">Przeciągnij i przybliż mapę do ulic. Kliknij start, potem metę.</p><div class="rr-global-jump"><label for="rr-global-center">Przejdź do współrzędnych (szer., dł.)</label><input id="rr-global-center" value="52.52, 13.40" aria-label="Szerokość i długość mapy"><button id="rr-global-jump" type="button">Pokaż</button></div></div><div class="rr-global-controls"><small>ŚWIAT ONLINE · PILOT</small><div class="rr-global-phases"><button id="rr-global-area-mode" hidden type="button" aria-pressed="false">Generuj obszar Free Drive</button></div><div id="rr-global-area-info" hidden><label for="rr-prepared-coverage">Zasięg pobrania</label><select id="rr-prepared-coverage"><option value="1">Start: 1 okno (500 × 500 m)</option><option value="3" selected>Okolica: do 3 połączonych okien</option><option value="5">Więcej dróg: do 5 połączonych okien</option></select><button id="rr-prep-cancel" type="button" hidden>Anuluj pobieranie</button><button id="rr-global-area-generate" type="button" disabled>Pobierz obszar</button><button id="rr-world-play" type="button" disabled>Graj</button><div id="rr-offline-host"></div><details id="rr-area-advanced"><summary>Opcje i GPS</summary><button id="rr-offline-open" type="button">Pobrane regiony / offline</button><p class="rr-global-note">Obszar 500 × 500 m; publiczne drogi dwukierunkowe. Zapytania co najmniej 10 s, maks. 4 na minutę; po błędzie jedna opóźniona próba na daną granicę. Nie ma gwarancji połączenia. Dane OSM przez Private.coffee, DEM Mapzen/AWS, bez prywatnych adresów. Udane obszary i kafle DEM zapisują się w pamięci przeglądarki. <a href="https://overpass.private.coffee/" target="_blank" rel="noopener">Warunki i prywatność</a>.</p><label><input id="rr-global-rolling-opt" type="checkbox" checked> Automatyczne doładowanie świata</label><label><input id="rr-global-stream-opt" type="checkbox"> Tylko jeden sąsiedni obszar (tryb zgodności)</label><button id="rr-rolling-demo" type="button">Demo offline: DK63</button><button id="rr-global-gps-goal" type="button" disabled>Wybierz cel GPS</button><button id="rr-global-gps-clear" type="button" hidden>Usuń cel GPS</button><button id="rr-global-area-drive" type="button" disabled>Rozpocznij jazdę</button></details></div><p class="rr-global-note rr-route-only">Prawdziwy przebieg drogi z OSRM. Zasięg 350 m–8 km. Za ciasne zakręty, promy i brak połączenia są odrzucane. Tor ma ilustracyjną szerokość i płaski teren; drogi obok są tylko tłem. To nie jest nawigacja drogowa.</p><div class="rr-global-phases"><button id="rr-global-start-phase" type="button" aria-pressed="true">● Start</button><button id="rr-global-finish-phase" type="button" aria-pressed="false">◆ Meta</button></div><label for="rr-global-start">Start (szer., dł.)</label><input id="rr-global-start" placeholder="Kliknij ulicę albo wpisz współrzędne"><label for="rr-global-finish">Meta (szer., dł.)</label><input id="rr-global-finish" placeholder="Kliknij ulicę albo wpisz współrzędne"><button id="rr-global-plan" type="button">Wyznacz trasę</button><button id="rr-global-clear" type="button">Wyczyść punkty</button><div id="rr-global-status" role="status" aria-live="polite">Wybierz dwa punkty.</div><button id="rr-global-show-map" type="button" disabled>Pokaż przebieg na mapie</button><details id="rr-route-details"><summary>Opcjonalne budynki i drogi obok trasy</summary><p class="rr-global-note">Domyślnie Private.coffee Overpass, który zezwala na użycie w aplikacjach. Jedno ręczne zapytanie o obszar do 1,8 km² przy trasie do 4 km, z którego zachowujemy tylko korytarz 100 m. Bez automatycznych pobrań. <a href="https://overpass.private.coffee/" target="_blank" rel="noopener">Warunki i prywatność</a>. Nie wysyłaj prywatnych adresów ani danych osobowych. Wysokości z tagów, brakujące parametry są szacowane.</p><label for="rr-global-context-url">Opcjonalna zmiana dostawcy (HTTPS, bez kluczy)</label><input id="rr-global-context-url" type="url" placeholder="https://…/api/interpreter"></details><button id="rr-global-context" type="button" disabled>Pobierz budynki i drogi OSM</button><button id="rr-global-drive" type="button" disabled>Jedź tą trasą</button><p class="rr-global-note rr-route-only">Nie wybieraj lokalizacji prywatnych. Po kliknięciu „Wyznacz trasę” współrzędne trafiają do usługi FOSSGIS/OSRM i są zapisywane w jej dziennikach. <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noopener">Zasady i prywatność</a> · <a href="https://project-osrm.org/" target="_blank" rel="noopener">OSRM</a>. Dostęp bez gwarancji; trasa jest zapisana tylko w pamięci tej karty.</p></div></div>'
  const $=id=>panel.querySelector('#'+id),map=$('rr-global-map'),tiles=$('rr-global-tiles'),overlay=$('rr-global-overlay')
  $('rr-global-context-url').value=GlobalRoutes.config.context||''
  const statusSlot=document.createComment('status');$('rr-global-status').before(statusSlot)
  let z=3,center=toWorld([18,30]),start=null,finish=null,phase='start',planned=null,active=false,busy=false,controller=null,gen=0,lastPaint=0
  let areaMode=false,generated=null,goal=null,goalPhase=false,routePoints=null,worldPoint=null;
  let pointers=new Map(),gesture=null,drawTimer,resizeTimer,tileErrors=0
  const tileNodes=new Map()
  function status(s){$('rr-global-status').textContent=s}
  function syncPlay(){if(!areaMode)return;let valid=false;$('rr-prepared-coverage').disabled=busy;$('rr-prep-cancel').hidden=!busy;try{parse($('rr-global-start').value);valid=true}catch{}$('rr-global-area-generate').disabled=busy||!valid||!!generated;$('rr-global-area-generate').textContent=generated?'Obszar gotowy':'Pobierz obszar';$('rr-world-play').disabled=busy||!generated}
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
   if(generated&&areaMode)for(const tile of generated.downloadedTiles||[generated]){const [s,w,n,e]=GlobalAreas.bounds(tile.center),a=project([w,n]),b=project([e,s]);shape('rect',{x:a[0],y:a[1],width:b[0]-a[0],height:b[1]-a[1],fill:'#81b66b','fill-opacity':.12,stroke:'#c5efa1','stroke-width':2,'stroke-dasharray':'5 3'});for(const [,xy] of tile.map.road){const pts=[];for(let i=0;i<xy.length;i+=2)pts.push(project([xy[i]/1e7,xy[i+1]/1e7]));shape('path',{d:pts.map((p,i)=>(i?'L':'M')+p.join(' ')).join(' '),fill:'none',stroke:'#9edb83','stroke-width':3,'stroke-linecap':'round'})}}
   if(goal&&areaMode){shape('path',{d:goal.coords.map((p,i)=>(i?'L':'M')+project(p).join(' ')).join(' '),fill:'none',stroke:'#76e5ff','stroke-width':5,'stroke-linecap':'round','stroke-linejoin':'round'});const [x,y]=project(goal.coords.at(-1));shape('circle',{cx:x,cy:y,r:7,fill:'#76e5ff',stroke:'#142b37','stroke-width':2});shape('text',{x:x+9,y:y-8,fill:'#fff8eb',stroke:'#142b37','stroke-width':3,'paint-order':'stroke','font-size':12},'GPS CEL')}
   if(planned&&!areaMode){
    shape('path',{d:planned.coords.map((p,i)=>(i?'L':'M')+project(p).map(x=>x.toFixed(1)).join(' ')).join(' '),fill:'none',stroke:'#17485a','stroke-width':7,'stroke-linecap':'round','stroke-linejoin':'round'})
    shape('path',{d:planned.coords.map((p,i)=>(i?'L':'M')+project(p).map(x=>x.toFixed(1)).join(' ')).join(' '),fill:'none',stroke:'#ffcb68','stroke-width':4,'stroke-linecap':'round','stroke-linejoin':'round'})
   }
   for(const [p,label,color] of [[planned?.snapped?.[0]||start,areaMode?'OBSZAR':'START','#b6d59f'],[areaMode?null:planned?.snapped?.[1]||finish,'META','#ffc36f']]){
    if(!p)continue;const [x,y]=project(p)
    shape('circle',{cx:x,cy:y,r:7,fill:color,stroke:'#142b37','stroke-width':2})
    shape('text',{x:x+10,y:y-9,fill:'#fff8eb',stroke:'#142b37','stroke-width':3,'paint-order':'stroke','font-size':12,'font-weight':800},label)
   }
  }
  function paint(){
   if(!active)return
   if(navigator.onLine===false){for(const img of tileNodes.values())img.remove();tileNodes.clear();$('rr-global-tile-status').textContent='Bez sieci – wybierz zapisany region offline.';paintOverlay();return}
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
  function resetResult(){planned=null;generated=null;goal=null;goalPhase=false;$('rr-global-gps-goal').disabled=true;$('rr-global-gps-clear').hidden=true;$('rr-global-area-drive').disabled=true;$('rr-global-drive').disabled=true;$('rr-global-context').disabled=true;$('rr-global-show-map').disabled=true;paintOverlay()}
  function setPoint(p){if(areaMode&&busy){status('Pobieranie w toku. Poczekaj lub zamknij mapę.');return}
   if(z<12){if(areaMode)jump(p,14);else{status('Przybliż mapę do ulic (zoom co najmniej 12).');return}}
   if(areaMode&&goalPhase&&generated){
    try{goal=GlobalGPS.choose(generated.graph,p);goalPhase=false;$('rr-global-gps-clear').hidden=false;status('GPS: '+Math.round(goal.meters)+' m · '+goal.name+'. Możesz skręcać w inne przejezdne ulice.');paintOverlay()}catch(e){status(e.message)}return
   }
   if(areaMode){start=p;finish=null;generated=null;$('rr-global-area-drive').disabled=true;phaseSet('start')}else if(phase==='start'){start=p;finish=null;phaseSet('finish')}else finish=p
   $('rr-global-start').value=fmt(start);$('rr-global-finish').value=fmt(finish);resetResult()
   syncPlay();status(areaMode?'Miejsce wybrane. Pobierz obszar.':start&&finish?'Punkty wybrane. Kliknij „Wyznacz trasę”.':'Kliknij punkt mety.')
  }
  function setAreaMode(value,autoOffline=true){if(areaMode===value)return;
   if(value){routePoints={start,finish};start=worldPoint;finish=null;$('rr-world-play').before($('rr-global-status'));if(z<5)jump([19.2,52.1],5)}else{worldPoint=start;({start,finish}=routePoints||{start:null,finish:null});statusSlot.after($('rr-global-status'))}
   areaMode=value;gen++;controller?.abort();resetResult();phaseSet('start');$('rr-global-start').value=fmt(start);$('rr-global-finish').value=fmt(finish);syncPlay();
   $('rr-global-area-mode').setAttribute('aria-pressed',String(value));$('rr-global-area-mode').textContent=value?'Wróć do trasy A → B':'Generuj obszar Free Drive';$('rr-global-area-info').hidden=!value;
   for(const id of ['rr-global-start-phase','rr-global-finish-phase','rr-global-finish','rr-global-plan','rr-global-show-map','rr-global-context','rr-global-drive'])$(id).hidden=value;
   panel.querySelectorAll('.rr-route-only').forEach(e=>e.hidden=value);panel.querySelector('label[for="rr-global-finish"]').hidden=value;$('rr-route-details').hidden=value;
   panel.querySelector('label[for="rr-global-start"]').textContent=value?'Środek obszaru (szer., dł.)':'Start (szer., dł.)';
   $('rr-global-start').placeholder=value?'Kliknij ulicę albo wpisz współrzędne':'Kliknij ulicę albo wpisz współrzędne';
   map.setAttribute('aria-label',value?'Mapa świata OSM, kliknij środek obszaru':'Mapa świata OSM, kliknij start i metę');
   $('rr-global-tile-status').textContent=value?'Kliknij miejsce na mapie. Możesz je zmienić przed startem.':'Przeciągnij i przybliż mapę do ulic. Kliknij start, potem metę.';status(value?(start?'Miejsce wybrane. Pobierz obszar.':'Wybierz miejsce na mapie, następnie pobierz obszar.'):'Wybierz dwa punkty.');paintOverlay();if(value&&autoOffline&&navigator.onLine===false)document.getElementById('rr-offline-open').click()
  }
  $('rr-global-area-mode').onclick=()=>setAreaMode(!areaMode)
  async function generateArea(){
   if(busy||!areaMode)return;
   try{start=parse($('rr-global-start').value);resetResult();busy=true;const id=++gen;controller=new AbortController();syncPlay();$('rr-global-area-generate').disabled=true;$('rr-world-play').disabled=true;status('Pobieram wybrany obszar OSM…');
    await RoadRacerBoot.script('global-areas.js');const prepared=await GlobalAreas.prepareNeighborhood(start,controller.signal,Number($('rr-prepared-coverage').value),status),result=prepared.first;if(id!==gen||!active||!areaMode)return;
    let appReady=false;try{status('Zapisuję aplikację offline…');await RoadRacerBoot.script('offline-region-manager.js');appReady=await OfflineRegions.preparedApp(controller.signal)}catch(e){if(controller.signal.aborted)throw e}if(id!==gen||!active||!areaMode)return;generated={...result,downloadedTiles:prepared.tiles};const [w,h]=dim();const level=Math.floor(Math.log2(Math.max(1,Math.min(w,h)-45)*40075017*Math.cos(start[1]*Math.PI/180)/(256*500)));jump(start,clamp(level,12,16));status('Zapisano '+prepared.tiles.length+' z '+prepared.requested+' połączonych okien. '+(prepared.reason?'Niepełny zasięg: '+prepared.reason+' ':'')+(appReady?'Aplikacja offline gotowa. ':'Aplikacja offline nie zapisała się; start wymaga dostępu do plików gry. ')+'Obszar startowy zapisany · '+(result.meters/1000).toFixed(2)+' km dróg · '+Math.ceil(new TextEncoder().encode(JSON.stringify(result)).length/1024)+' kB dróg i budynków · '+(result.terrain==='dem'?'DEM '+Math.ceil(result.demBytes/1024)+' kB zapisany':'teren płaski (brak DEM)')+'. Kliknij Graj.');$('rr-global-area-drive').disabled=false;$('rr-global-gps-goal').disabled=false
   }catch(e){status(e.message)}finally{busy=false;controller=null;$('rr-global-area-generate').disabled=false;syncPlay()}
  }
  $('rr-world-play').onclick=()=>{if(generated&&!busy)launchArea(true)}
  $('rr-offline-open').onclick=async()=>{try{await RoadRacerBoot.script('offline-region-manager.js');await OfflineRegions.show($('rr-offline-host'))}catch(e){status(e.message)}}
  $('rr-prep-cancel').onclick=()=>controller?.abort();$('rr-global-area-generate').onclick=generateArea
  $('rr-global-gps-goal').onclick=async()=>{
   if(!generated||busy)return;try{await RoadRacerBoot.script('global-gps.js');goalPhase=true;status('Kliknij cel GPS na zielonej, przejezdnej drodze.')}catch(e){status(e.message)}
  }
  $('rr-global-gps-clear').onclick=()=>{goal=null;goalPhase=false;$('rr-global-gps-clear').hidden=true;status('Jazda swobodna bez celu GPS.');paintOverlay()}
  $('rr-global-rolling-opt').onchange=()=>{if($('rr-global-rolling-opt').checked)$('rr-global-stream-opt').checked=false}
  $('rr-global-stream-opt').onchange=()=>{if($('rr-global-stream-opt').checked)$('rr-global-rolling-opt').checked=false}
  $('rr-rolling-demo').onclick=()=>{const url=new URL(location.href);for(const key of ['route','free','area','start','finish','global','stream','gps','pack','place','play'])url.searchParams.delete(key);url.searchParams.set('free','online');url.searchParams.set('dem','1');url.searchParams.set('global','rolling-demo');location.assign(url.href)}
  function launchArea(auto=false){
   if(!generated)return;try{GlobalAreas.loadPrepared(generated.token)}catch(e){generated=null;syncPlay();status('Przygotuj obszar ponownie. '+e.message);return}const url=new URL(location.href);for(const key of ['route','free','area','start','finish','global','pack','place','play','prepared'])url.searchParams.delete(key);url.searchParams.set('free','online');if(auto)url.searchParams.set('play','1');url.searchParams.set('prepared','1');url.searchParams.set('dem',generated.terrain==='dem'?'1':'0');url.searchParams.set('global',generated.token);if(goal)url.searchParams.set('gps',goal.id);else url.searchParams.delete('gps');if($('rr-global-rolling-opt').checked)url.searchParams.set('stream','2');else if($('rr-global-stream-opt').checked)url.searchParams.set('stream','1');else url.searchParams.delete('stream');location.assign(url.href)
  }
  $('rr-global-area-drive').onclick=()=>{if(!busy)launchArea()}
  $('rr-global-start-phase').onclick=()=>phaseSet('start')
  $('rr-global-finish-phase').onclick=()=>phaseSet('finish')
  $('rr-global-out').onclick=()=>setZoom(z-1)
  $('rr-global-in').onclick=()=>setZoom(z+1)
  $('rr-global-random').onclick=()=>{const p=places[Math.floor(Math.random()*places.length)];jump(p.slice(1));status('Rejon: '+p[0]+(areaMode?'. Wybierz jeden punkt.':'. Wybierz dwie ulice.')) }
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
  $('rr-global-start').oninput=$('rr-global-finish').oninput=()=>{if(controller)controller.abort();if(areaMode){try{start=parse($('rr-global-start').value)}catch{start=null}}resetResult();syncPlay()}
  $('rr-global-clear').onclick=()=>{if(controller)controller.abort();start=finish=null;phaseSet('start');$('rr-global-start').value=$('rr-global-finish').value='';resetResult();syncPlay();status(areaMode?'Wybierz jedno miejsce.':'Wybierz dwa punkty.')}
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
   pointers.delete(e.pointerId);if(map.hasPointerCapture(e.pointerId))map.releasePointerCapture(e.pointerId);if(pointers.size)return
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
  instance={show(){active=true;requestAnimationFrame(paint)},area:(value=true,auto=true)=>setAreaMode(value,auto),hide(){active=false;gen++;controller?.abort();clearTimeout(drawTimer);clearTimeout(resizeTimer)},async storage(){try{await RoadRacerBoot.script('offline-region-manager.js');await OfflineRegions.show($('rr-offline-host'),true)}catch(e){status(e.message)}}}
  dialog.addEventListener('close',()=>instance.hide())
  if(!storage)instance.show()
  const params=new URLSearchParams(location.search),existing=params.get('route')==='global'&&!params.get('free')?GlobalRoutes.saved(params.get('global')):null
  if(existing){start=existing.start;finish=existing.finish;$('rr-global-start').value=fmt(start);$('rr-global-finish').value=fmt(finish);ready(existing)}
 }
 window.GlobalRoutePicker={mount,area:(value=true,auto=true)=>instance?.area(value,auto),hide:()=>instance?.hide(),storage:()=>instance?.storage()}
})()
