(function(){
 'use strict'
 const dialog=document.getElementById('route-map-picker')
 if(!dialog)return
 const preset=dialog.querySelector('.rr-map-grid'),head=dialog.querySelector('.rr-map-heading'),open=document.getElementById('route-map-open')
 const headerLabel=head.querySelector('small'),headerText=headerLabel?.textContent,title=head.querySelector('h2'),titleText=title?.textContent
 const tabs=document.createElement('div')
 tabs.className='rr-map-tabs';tabs.innerHTML='<button id="rr-custom-tab" type="button" aria-pressed="true">Własna trasa</button><button id="rr-preset-tab" type="button" aria-pressed="false">Gotowe trasy</button><button id="rr-global-tab" type="button" aria-pressed="false">Świat online</button>'
 head.after(tabs)
 const panel=document.createElement('div');panel.id='rr-custom-panel'
 panel.innerHTML=`
 <div class="rr-custom-map-wrap">
   <div class="rr-custom-caption"><button id="rr-region-open" type="button">← Cały region</button><div class="rr-zoom"><button id="rr-zoom-out" type="button" aria-label="Oddal">−</button><button id="rr-zoom-reset" type="button" aria-label="Przywróć cały obszar">100%</button><button id="rr-zoom-in" type="button" aria-label="Przybliż">+</button></div><span>N ↑</span></div>
   <div id="rr-custom-region" hidden><div class="rr-map-caption"><span>WYBIERZ OBSZAR</span><div class="rr-regional-zoom rr-zoom"><button data-zoom="out" type="button">−</button><button data-zoom="reset" type="button">100%</button><button data-zoom="in" type="button">+</button></div><span>N ↑</span></div><div class="rr-regional-map"><svg viewBox="0 0 360 260"></svg></div><p class="rr-map-data-note">Zielone pola oraz zielony przebieg DK63 to dostępne własne trasy. Aby połączyć miejscowości, wybierz „Mazury” z listy obszarów.</p></div>
   <div class="rr-map-surface">
   <svg id="rr-custom-map" tabindex="0" aria-describedby="rr-pan-help" viewBox="0 0 360 420" role="img" aria-labelledby="rr-custom-map-title">
     <title id="rr-custom-map-title">Rzeczywista sieć dróg OSM. Kliknij punkt startu i mety, albo wybierz z list.</title>
     <g id="rr-custom-roads"></g><g id="rr-custom-nodes"></g>
     <path id="rr-custom-line" fill="none" stroke="#d9bd87" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
     <g id="rr-custom-places"></g><g id="rr-custom-markers"></g><g id="rr-custom-scale"></g>
   </svg>
   <div id="rr-map-notice" hidden><span role="status"></span><button type="button" id="rr-map-retry" hidden>Spróbuj ponownie</button></div>
   </div>
   <p id="rr-pan-help">Powiększ kółkiem, gestem lub +/−. Przeciągnij mapę lub użyj strzałek. 0 przywraca widok. Kliknij start, potem metę.</p><p id="rr-custom-available" aria-live="polite"></p>
 </div>
 <div class="rr-custom-controls">
   <label for="rr-area">Obszar dostępny do jazdy</label><select id="rr-area"><option value="mazury">Mazury · sieć dróg do 60 km</option><option value="dk63">Między miastami · Węgorzewo ↔ Giżycko</option><option value="gizycko">Giżycko · 1,4 × 1,8 km</option><option value="goldap">Gołdap · 1,3 × 1,8 km</option><option value="wegorzewo" selected>Węgorzewo · 1,4 × 1,8 km</option></select>
   <button id="rr-intercity" type="button">Węgorzewo ↔ Giżycko · DK63 (22 km)</button><div class="rr-custom-phases"><button id="rr-set-start" type="button" aria-pressed="true">● Start</button><button id="rr-set-finish" type="button" aria-pressed="false">■ Meta</button></div>
   <label for="rr-custom-start">Start</label><select id="rr-custom-start"><option value="">Wybierz na mapie lub z listy</option></select>
   <label for="rr-custom-finish">Meta</label><select id="rr-custom-finish"><option value="">Wybierz na mapie lub z listy</option></select>
   <small>2 / PRZEBIEG I DŁUGOŚĆ</small>
   <div id="rr-custom-status" role="status" aria-live="polite">Kliknij drogę, aby wyznaczyć start.</div>
   <p id="rr-custom-limits">Pilot: od 350 m do 2,4 km, tylko połączone, łagodne odcinki w wycinku. Kierunki jednokierunkowe z OSM. Nie jest to nawigacja drogowa.</p>
   <button id="rr-custom-clear" type="button">Wyczyść punkty</button>
   <button id="rr-custom-drive" type="button" disabled>Jedź tą trasą</button>
 </div>`
 preset.before(panel)
 const globalPanel=document.createElement('div');globalPanel.id='rr-global-panel';globalPanel.hidden=true;panel.after(globalPanel)
 const $=id=>dialog.querySelector('#'+id),ns='http://www.w3.org/2000/svg'
 const roadGroup=$('rr-custom-roads'),nodeGroup=$('rr-custom-nodes'),markerGroup=$('rr-custom-markers')
 const startSelect=$('rr-custom-start'),finishSelect=$('rr-custom-finish')
 let graph,nodes,scale,pts
 function elem(tag,attrs={},text){
  const n=document.createElementNS(ns,tag)
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v)
  if(text)n.textContent=text;return n
 }
 function renderArea(data){
 graph=data
 roadGroup.replaceChildren();nodeGroup.replaceChildren();$('rr-custom-scale').replaceChildren()
 startSelect.length=finishSelect.length=1
 let names
 ;({nodes,names}=CustomRoutes.index(graph))
 const [west,south,east,north]=graph.bbox,lat0=(south+north)/2,lon0=(west+east)/2
 const metresX=(east-west)*111195*Math.cos(lat0*Math.PI/180),metresY=(north-south)*111195
 scale=Math.min(326/metresX,372/metresY)
 const project=n=>[180+(n[2]-lon0)*111195*Math.cos(lat0*Math.PI/180)*scale,202+(lat0-n[3])*111195*scale]
 pts=new Map([...nodes].map(([id,n])=>[id,project(n)]))
 for(const w of graph.ways){
  const d=w.segments.map(([a,b])=>'M'+pts.get(a).map(x=>x.toFixed(2)).join(' ')+'L'+pts.get(b).map(x=>x.toFixed(2)).join(' ')).join(' ')
  roadGroup.append(elem('path',{d,fill:'none',stroke:'#81917e','stroke-width':graph.regional?1.6:w.name?2:1.4,'stroke-linecap':'round'}))
 }
 if(graph.regional)nodes=new Map(graph.stops.map(id=>[id,nodes.get(id)]))
 for(const [id,p] of pts)if(nodes.has(id))nodeGroup.append(elem('circle',{cx:p[0],cy:p[1],r:1.35,fill:'#aab8a7','data-node':id}))
 const places=$('rr-custom-places');places.replaceChildren()
 for(const [id,label] of Object.entries(graph.places||{})){
  const [x,y]=pts.get(+id)
  if(graph.regional&&label.includes('południe'))continue
  places.append(elem('text',{x:x+7,y:y+(label.includes('wjazd')?14:-8),fill:'#f4ecda','font-size':9,'font-weight':700,'data-place':id},label.split(' · ')[0]+(label.includes('wyjazd')?' (wyjazd)':label.includes('wjazd')?' (wjazd)':'')))
 }
 $('rr-custom-map').dataset.regional=graph.regional?'yes':'no'
 $('rr-custom-map').dataset.corridor=graph.corridor?'yes':'no'
 const sb=$('rr-custom-scale');sb.append(elem('path',{d:'M14 400v-5h'+(250*scale).toFixed(2)+'v5',stroke:'#aab8a7',fill:'none'}),elem('text',{x:14,y:412,fill:'#aab8a7','font-size':9},'250 m'))
 $('rr-custom-map').dataset.scale=scale
 resetView()
 const candidates=[...nodes.values()].sort((a,b)=>Number(!!graph.places?.[b[0]])-Number(!!graph.places?.[a[0]])||(names.get(a[0])||'').localeCompare(names.get(b[0])||'','pl')||a[3]-b[3]||a[2]-b[2])
 for(const n of candidates){
  const option=document.createElement('option');option.value=String(n[0])
  option.textContent=(graph.places?.[n[0]]||names.get(n[0])||'Droga bez nazwy')+' · '+n[3].toFixed(4)+', '+n[2].toFixed(4)
  startSelect.append(option);finishSelect.append(option.cloneNode(true))
 }
 }
 let areaGeneration=0
 const areaSelect=$('rr-area'),notice=$('rr-map-notice'),retry=$('rr-map-retry')
 const regionPanel=$('rr-custom-region'),surface=panel.querySelector('.rr-map-surface')
 const region=deferredRegionalOverview(regionPanel.querySelector('.rr-regional-map'),routes,item=>{
  if(!item||!['gizycko','goldap','wegorzewo','dk63'].includes(item.id)){status('Brak dostępnej sieci własnych tras w tym miejscu. Wybierz zielony obszar.');return}
  loadArea(item.id)
 },true)
 function localView(){regionPanel.hidden=true;surface.hidden=false;$('rr-region-open').textContent='← Cały region'}
 $('rr-region-open').onclick=()=>{
  if(!regionPanel.hidden){localView();return}
  regionPanel.hidden=false;surface.hidden=true;region.loadData();region.select(areaSelect.value)
  $('rr-region-open').textContent='← Wróć do wycinka'
 }

 function mapNotice(message='',canRetry=false){
  notice.hidden=!message
  notice.querySelector('span').textContent=message
  retry.hidden=!canRetry
  $('rr-custom-map').inert=!!message
  if(message)status(message)
 }
 function setReady(ready){
  for(const id of ['rr-set-start','rr-set-finish','rr-custom-start','rr-custom-finish','rr-custom-clear','rr-zoom-in','rr-zoom-out','rr-zoom-reset'])$(id).disabled=!ready
  if(!ready)$('rr-custom-drive').disabled=true
 }
 async function loadArea(area,initialStart=null,initialFinish=null){
   const generation=++areaGeneration
   localView();areaSelect.value=area;region.select(area)
   retry.onclick=()=>loadArea(area,initialStart,initialFinish)
   graph=null;pts=null;nodes=null;$('rr-custom-places').replaceChildren();$('rr-custom-limits').textContent=area==='mazury'?'Wybrane drogi OSM · 350 m do 60 km. Przybliż mapę lub wybierz miejscowość z listy. Kierunki i ciasne skręty ograniczają wybór. Teren płaski, otoczenie ilustracyjne. To nie nawigacja.':area==='dk63'?'Własne punkty na DK63: 350 m – 24 km, w obie strony; w Giżycku osobne bezpieczne punkty wjazdu/wyjazdu przy rondzie. Nie obejmuje innych dróg ani miasta poza tym korytarzem.':'Pilot: od 350 m do 2,4 km, tylko połączone, łagodne odcinki w wycinku. Kierunki jednokierunkowe z OSM. Nie jest to nawigacja drogowa.'
   start=finish=scannedStart=null;scanGeneration++;planned=null
   roadGroup.replaceChildren();nodeGroup.replaceChildren();markerGroup.replaceChildren();$('rr-custom-scale').replaceChildren()
   startSelect.length=finishSelect.length=1
   $('rr-custom-line').setAttribute('d','');$('rr-custom-available').textContent=''
   setPhase('start');setReady(false)
   mapNotice('Wczytywanie mapy · '+areaSelect.selectedOptions[0].textContent.split(' · ')[0]+'…')
   try{
    await RoadRacerBoot.planner()
    if(generation!==areaGeneration)return
    const data=await RoadRacerBoot.graph(area)
    if(generation!==areaGeneration)return
    if(!data?.nodes?.length||!data.ways?.some(w=>w.segments.length)){
     mapNotice('Brak dróg w tym obszarze. Wybierz inny obszar.')
     return
    }
    renderArea(data);setReady(true)
    start=initialStart;finish=initialFinish
    setPhase(start?'finish':'start');refresh();mapNotice()
   }catch(error){
    if(generation!==areaGeneration)return
    graph=pts=null;setReady(false)
    mapNotice('Nie udało się wczytać mapy. Spróbuj ponownie lub zmień obszar.',true)
   }
 }
 areaSelect.onchange=()=>loadArea(areaSelect.value)
 $('rr-intercity').onclick=()=>loadArea('dk63')
 let start=null,finish=null,phase='start',planned=null,scanGeneration=0,scannedStart=null
 function setPhase(value){phase=value;$('rr-set-start').setAttribute('aria-pressed',String(value==='start'));$('rr-set-finish').setAttribute('aria-pressed',String(value==='finish'))}
 function status(text){$('rr-custom-status').textContent=text}
 function showPoint(id,label,color){
  if(!id)return
  const [x,y]=pts.get(id)
  markerGroup.append(elem('circle',{cx:x,cy:y,r:6,fill:color,stroke:'#16221d','stroke-width':2}),elem('text',{x:x+9,y:y-8,fill:color,'font-size':10,'font-weight':700,'paint-order':'stroke',stroke:'#16221d','stroke-width':3},label))
 }
 function scanEnds(){
  if(graph.regional){
   $('rr-custom-available').textContent=start&&!finish?'Sprawdzimy przejazd po wyborze mety.':''
   return
  }
  if(scannedStart===start)return
  scannedStart=start;const gen=++scanGeneration
  for(const circle of nodeGroup.children){circle.setAttribute('fill','#aab8a7');circle.setAttribute('r','1.35')}
  if(!start){$('rr-custom-available').textContent='';return}
  $('rr-custom-available').textContent='Sprawdzam dostępne mety…'
  const ids=[...nodes.keys()],from=start
  let i=0,count=0
  function batch(){
   if(gen!==scanGeneration)return
   for(let end=Math.min(ids.length,i+12);i<end;i++){
    const id=ids[i];if(!(graph.corridor?CustomRoutes.route(graph,from,id):CustomRoutes.build(graph,from,id,THREE)).ok)continue
    count++;const circle=nodeGroup.querySelector('[data-node="'+id+'"]')
    circle.setAttribute('fill','#b6d59f');circle.setAttribute('r','2.1')
   }
   if(i<ids.length)setTimeout(batch,0)
   else $('rr-custom-available').textContent=count?count+(graph.corridor?' połączonych punktów; ostry zakręt może zostać odrzucony.':' dostępnych met z tego startu.'):'Brak przejezdnych met z tego startu. Zmień start.'
  }
  setTimeout(batch,0)
 }
 function refresh(){
  if(!graph)return
  scanEnds()
  startSelect.value=start||'';finishSelect.value=finish||''
  markerGroup.replaceChildren();showPoint(start,'START','#b6d59f');showPoint(finish,'META','#d9bd87')
  layoutMarkers($('rr-custom-map'))
  $('rr-custom-line').setAttribute('d','');$('rr-custom-drive').disabled=true;planned=null
  if(!start){status('Kliknij drogę, aby wyznaczyć start.');return}
  if(!finish){status('Start wybrany. Kliknij inny punkt drogi, aby wyznaczyć metę.');return}
  planned=CustomRoutes.build(graph,start,finish,THREE)
  if(!planned.ok){status(planned.reason);return}
  $('rr-custom-line').setAttribute('d',planned.ids.map((id,i)=>(i?'L':'M')+pts.get(id).map(v=>v.toFixed(2)).join(' ')).join(' '))
  let best=0;try{const n=modeTime(planned.route.recordKey);if(Number.isFinite(n)&&n>0)best=n}catch{}
  if(graph.regional)$('rr-custom-available').textContent=(planned.length/1000).toFixed(2).replace('.',',')+' km · trasa gotowa'
  status((planned.length/1000).toFixed(2).replace('.',',')+' km · '+planned.ways.length+' odc. OSM · '+(best?'rekord '+clock(best):'bez rekordu'))
  $('rr-custom-drive').disabled=false
 }
 function choose(id,which=phase){
  if(!graph)return
  if(which==='start'){start=id;finish=null;setPhase('finish')}else{finish=id}
  refresh()
 }
 $('rr-set-start').onclick=()=>setPhase('start');$('rr-set-finish').onclick=()=>setPhase('finish')
 startSelect.onchange=()=>{if(startSelect.value)choose(Number(startSelect.value),'start');else{start=finish=null;setPhase('start');refresh()}}
 finishSelect.onchange=()=>{if(finishSelect.value)choose(Number(finishSelect.value),'finish');else{finish=null;refresh()}}
 const resetView=mapViewport($('rr-custom-map'),c=>{
  if(!pts)return
  let nearest=null,d=Infinity
  for(const id of nodes.keys()){const [x,y]=pts.get(id);const ds=Math.hypot(c.x-x,c.y-y);if(ds<d){nearest=id;d=ds}}
  if(graph.regional){
   const radius=6*$('rr-custom-map').viewBox.baseVal.width/360
   let best=radius
   for(const id of Object.keys(graph.places)){
    const [x,y]=pts.get(+id),ds=Math.hypot(c.x-x,c.y-y)
    if(ds<best){nearest=+id;d=ds;best=ds}
   }
  }
  if(nearest===null||d/scale>(graph.regional?1300:graph.corridor?300:100)){status('Kliknij bliżej widocznej drogi lub przybliż mapę.');return}
  choose(nearest)
 })
 $('rr-custom-clear').onclick=()=>{start=finish=null;setPhase('start');refresh()}
 $('rr-custom-drive').onclick=()=>{
  if(planned?.ok&&requestRouteChange('custom',start,finish,$('rr-area').value))dialog.close()
 }
 function mode(custom){tabs.hidden=false;dialog.classList.remove('rr-world-only');if(title)title.textContent=titleText;
  globalPanel.hidden=true;window.GlobalRoutePicker?.hide();$('rr-global-tab').setAttribute('aria-pressed','false');if(headerLabel)headerLabel.textContent=headerText
  panel.hidden=!custom;preset.hidden=custom
  $('rr-custom-tab').setAttribute('aria-pressed',String(custom));$('rr-preset-tab').setAttribute('aria-pressed',String(!custom))
 }
 $('rr-custom-tab').onclick=()=>{
  mode(true)
  if(!graph)loadArea(areaSelect.value)
  else refresh()
 }
 $('rr-preset-tab').onclick=()=>mode(false)
 async function globalMode(world=false,storage=false){world=world===true;tabs.hidden=world;dialog.classList.toggle('rr-world-only',world);if(title)title.textContent=world?'Wybierz miejsce na świecie':titleText;
  panel.hidden=preset.hidden=true;globalPanel.hidden=false;if(headerLabel)headerLabel.textContent='ROAD RACER / ŚWIAT ONLINE'
  $('rr-custom-tab').setAttribute('aria-pressed','false');$('rr-preset-tab').setAttribute('aria-pressed','false');$('rr-global-tab').setAttribute('aria-pressed','true')
  try{await RoadRacerBoot.script('global-routes.js');await RoadRacerBoot.script('global-route-picker.js');if(dialog.open&&!globalPanel.hidden){GlobalRoutePicker.mount(globalPanel,dialog,storage);GlobalRoutePicker.area(world,!storage);if(storage)GlobalRoutePicker.storage()}}catch(e){globalPanel.textContent='Nie można uruchomić mapy online. '+e.message}
 }
 $('rr-global-tab').onclick=globalMode
 document.getElementById('rr-open-online-area').onclick=document.getElementById('rr-map-storage').onclick=e=>{dialog.showModal();globalMode(true,e.currentTarget.id==='rr-map-storage')}
 open.addEventListener('click',()=>{
  if(RoadRacerBoot.menuOnly){mode(false);return}
  if(route.online){globalMode();return}
  mode(true)
  if(route.custom)loadArea(route.regional?'mazury':route.corridor?'dk63':route.city==='Giżycko'?'gizycko':route.city==='Węgorzewo'?'wegorzewo':'goldap',route.start,route.finish)
  else loadArea(areaSelect.value)
  areaSelect.focus({preventScroll:true})
 })
 dialog.addEventListener('close',()=>{if(dialog.open)return;scanGeneration++;scannedStart=null;areaGeneration++})
 mode(!RoadRacerBoot.menuOnly);setReady(false)
})()
