/* Offline route chooser. Coordinates and polylines come exclusively from route.js. */
(function(){
  'use strict'
  const selector=document.getElementById('route-select')
  if(!selector||typeof routes==='undefined'||typeof HTMLDialogElement==='undefined')return
  const article=document.createElement('dialog')
  if(typeof article.showModal!=='function')return // keep native select as fallback
  article.id='route-map-picker'
  article.setAttribute('aria-labelledby','route-map-title')
  article.innerHTML=`
    <div class="rr-map-heading"><div><small>ROAD RACER / MAZURY</small><h2 id="route-map-title">Wybierz trasę na mapie</h2></div><button id="route-map-close" type="button" aria-label="Zamknij mapę">✕</button></div>
    <div class="rr-map-grid">
      <div class="rr-map-region">
        <div class="rr-map-caption"><span>PUNKTY STARTOWE TRAS</span><span>N ↑</span></div>
        <div id="route-city-map" aria-label="Położenie geograficzne startów tras">
          <svg viewBox="0 0 360 260" role="img" aria-label="Schemat geograficzny czterech startów, bez podkładu drogowego">
            <defs><pattern id="route-grid-pattern" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke="#435749" stroke-width=".7"/></pattern></defs>
            <rect width="360" height="260" fill="url(#route-grid-pattern)"/>
            <g id="route-map-scale" aria-hidden="true"/>
          </svg>
        </div>
        <p>Wzajemne położenie startów z OSM. Bez podkładu terenu i sieci dróg.</p>
      </div>
      <div class="rr-map-details">
        <small>WYBRANY ODCINEK</small>
        <h3 id="route-map-name"></h3>
        <p id="route-map-stats" aria-live="polite"></p>
        <svg id="route-map-preview" viewBox="0 0 190 190" role="img" aria-labelledby="route-map-preview-title">
          <title id="route-map-preview-title">Rzeczywista geometria odcinka</title>
          <path id="route-map-line" fill="none" stroke="#d9bd87" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
          <circle id="route-map-start" r="4" fill="#e1dcce" stroke="#17221d" stroke-width="1.5"/>
          <rect id="route-map-finish" width="7" height="7" fill="#e1dcce" stroke="#17221d" stroke-width="1.5"/>
          <text x="12" y="12" fill="#aab8a7" font-size="9">N ↑</text>
        </svg>
        <p class="rr-map-legend">● start &nbsp; ■ meta &nbsp; · &nbsp; oś drogi OSM</p>
        <button id="route-map-apply" type="button">Wybierz trasę</button>
      </div>
    </div>
    <div class="rr-map-foot"><span>Wirtualne przejazdy · nie służy do nawigacji</span><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · ODbL 1.0</a></div>
  `
  document.body.append(article)
  const open=document.createElement('button')
  open.id='route-map-open';open.type='button';open.textContent='Otwórz mapę →';open.setAttribute('aria-haspopup','dialog')
  document.getElementById('planner').append(open)
  const cityMap=article.querySelector('#route-city-map'), preview=article.querySelector('#route-map-preview')
  const lookup=id=>article.querySelector('#'+id)
  const markers=new Map()
  // Equirectangular projection at mean latitude; for these bounded regional points
  // longitude is scaled to local ground metres; north is up, no invented roads.
  const starts=routes.map(item=>({item,lon:item.points[0][2],lat:item.points[0][3]}))
  const lon0=starts.reduce((a,b)=>a+b.lon,0)/starts.length
  const lat0=starts.reduce((a,b)=>a+b.lat,0)/starts.length
  const mx=(lon,lat,refLon=lon0,refLat=lat0)=>(lon-refLon)*111195*Math.cos(refLat*Math.PI/180)
  const my=(lon,lat,refLat=lat0)=>(refLat-lat)*111195
  const points=starts.map(s=>({...s,x:mx(s.lon,s.lat),y:my(s.lon,s.lat)}))
  const bounds=list=>({x0:Math.min(...list.map(p=>p.x)),x1:Math.max(...list.map(p=>p.x)),y0:Math.min(...list.map(p=>p.y)),y1:Math.max(...list.map(p=>p.y))})
  const b=bounds(points),scale=Math.min(236/Math.max(1,b.x1-b.x0),170/Math.max(1,b.y1-b.y0))
  const locate=p=>[180+(p.x-(b.x0+b.x1)/2)*scale,121+(p.y-(b.y0+b.y1)/2)*scale]
  for(const p of points){
    const [x,y]=locate(p),marker=document.createElement('button')
    marker.type='button';marker.className='rr-city-marker';marker.dataset.route=p.item.id
    marker.style.left=(x/360*100)+'%';marker.style.top=(y/260*100)+'%'
    marker.textContent=p.item.city;marker.setAttribute('aria-pressed','false')
    marker.addEventListener('click',()=>show(p.item))
    cityMap.append(marker);markers.set(p.item.id,marker)
  }
  const ns='http://www.w3.org/2000/svg',scaleGroup=lookup('route-map-scale')
  const scaleBar=document.createElementNS(ns,'path');scaleBar.setAttribute('d','M16 238v-4h'+(10000*scale).toFixed(1)+'v4');scaleBar.setAttribute('stroke','#aab8a7');scaleBar.setAttribute('fill','none')
  scaleGroup.append(scaleBar)
  const scaleText=document.createElementNS(ns,'text');scaleText.setAttribute('x','16');scaleText.setAttribute('y','250');scaleText.setAttribute('font-size','9');scaleText.setAttribute('fill','#aab8a7');scaleText.textContent='10 km';scaleGroup.append(scaleText)
  let selected=route
  function show(item){
    selected=item
    for(const [id,marker] of markers)marker.setAttribute('aria-pressed',String(id===item.id))
    lookup('route-map-name').textContent=item.city+' · '+item.name
    const [,,lon,lat]=item.points[0]
    const pts=item.points.map(([,,x,y])=>({x:mx(x,y,lon,lat),y:my(x,y,lat)}))
    const b=bounds(pts),s=Math.min(152/Math.max(1,b.x1-b.x0),152/Math.max(1,b.y1-b.y0))
    const projected=pts.map(p=>[95+(p.x-(b.x0+b.x1)/2)*s,95+(p.y-(b.y0+b.y1)/2)*s])
    lookup('route-map-line').setAttribute('d',projected.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' '))
    const start=projected[0],finish=projected.at(-1)
    lookup('route-map-start').setAttribute('cx',start[0]);lookup('route-map-start').setAttribute('cy',start[1])
    lookup('route-map-finish').setAttribute('x',finish[0]-3.5);lookup('route-map-finish').setAttribute('y',finish[1]-3.5)
    lookup('route-map-preview-title').textContent='Oś drogi z OSM: '+item.city+', '+item.name
    // Same distance projection and smoothing as world.js, no fake length.
    let distance=item.distanceM
    if(!Number.isFinite(distance)){const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(p.x,0,p.y)));curve.arcLengthDivisions=item===northRoute?60000:4000;distance=curve.getLength()}
    const km=(distance/1000).toFixed(2).replace('.',',')
    let time=0;try{const n=modeTime(item.recordKey);if(Number.isFinite(n)&&n>0)time=n}catch{}
    lookup('route-map-stats').textContent=km+' km · '+(time?'rekord '+clock(time):'brak rekordu')
    lookup('route-map-apply').textContent=!RoadRacerBoot.menuOnly&&item.id===route.id?'Wróć do bieżącej trasy':'Wybierz trasę'
  }
  open.addEventListener('click',()=>{show(route);article.showModal();markers.get(route.id)?.focus()})
  lookup('route-map-close').addEventListener('click',()=>article.close())
  article.addEventListener('close',()=>open.focus())
  // The dialog owns Escape/Enter, never let the game resume from dialog input.
  article.addEventListener('keydown',e=>{if(e.code==='Escape'||e.code==='Enter')e.stopPropagation()})
  lookup('route-map-apply').addEventListener('click',()=>{
    if(!RoadRacerBoot.menuOnly&&selected.id===route.id){article.close();return}
    selector.value=selected.id
    // Reuse the game's single route-change guard (including pause confirmation).
    selector.dispatchEvent(new Event('change',{bubbles:true}))
    // Cancellation resets the select to current route; keep picker open.
    if(selector.value!==route.id)article.close()
  })
})()
