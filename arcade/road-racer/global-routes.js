/* Opt-in online pilot. No provider request occurs before a user selects it.
   Route geometry is OSRM/OSM; scenery is absent unless an approved corridor
   data provider is explicitly configured. No claim of elevation or survey. */
(function(){
 'use strict'
 const LIMIT=8000,MIN=350,MAX_POINTS=1800,MAX_BYTES=2500000,TTL=12*60*60*1000
 const defaults={tiles:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',routing:'https://routing.openstreetmap.de/routed-car',context:'https://overpass.private.coffee/api/interpreter'}
 const config={...defaults,...(window.RR_GLOBAL_PROVIDERS||{})}
 const cacheKey='rr-global-pilot-cache-v1'
 let lastRequest=0,lastContext=0
 function distance(a,b){return Math.hypot((b[0]-a[0])*111195*Math.cos((a[1]+b[1])*Math.PI/360),(b[1]-a[1])*111195)}
 const valid=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=180&&Math.abs(p[1])<=82
 const rounded=p=>p.map(x=>+x.toFixed(5))
 function point(p){if(!valid(p))throw Error('Nieprawidłowe współrzędne lub obszar poza 82° szerokości.');return rounded(p)}
 function endpoint(url){const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password||u.hash)throw Error('Dostawca musi mieć adres HTTPS bez danych logowania.');return u.href}
 function routeToken(coords){let h=2166136261;for(const c of JSON.stringify(coords)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
 function readCache(){try{const data=JSON.parse(sessionStorage.getItem(cacheKey)||'[]');return Array.isArray(data)?data.filter(v=>v&&Date.now()-v.time<TTL&&typeof v.token==='string').slice(0,4):[]}catch{return []}}
 function save(data){const items=[data,...readCache().filter(v=>v.token!==data.token)].slice(0,4);for(let n=items.length;n>0;n--){try{sessionStorage.setItem(cacheKey,JSON.stringify(items.slice(0,n)));return data}catch{}}throw Error('Nie można zapisać trasy w pamięci tej karty. Skróć trasę lub usuń pamięć sesji.')}
 async function json(url,options={},signal,timeout=20000){
  const c=new AbortController(),abort=()=>c.abort()
  if(signal?.aborted)throw Error('Anulowano żądanie.')
  signal?.addEventListener('abort',abort,{once:true})
  const timer=setTimeout(abort,timeout)
  try{
   const r=await fetch(endpoint(url),{...options,signal:c.signal,credentials:'omit',referrerPolicy:'strict-origin-when-cross-origin'})
   if(!r.ok)throw Error('Usługa zwróciła HTTP '+r.status+'. Spróbuj później; bez automatycznych ponowień.')
   const n=Number(r.headers.get('content-length'));if(n>MAX_BYTES)throw Error('Odpowiedź przekracza limit danych.')
   if(!r.body?.getReader){const s=await r.text();if(s.length>MAX_BYTES)throw Error('Odpowiedź przekracza limit danych.');return JSON.parse(s)}
   const reader=r.body.getReader(),chunks=[];let total=0
   try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BYTES)throw Error('Odpowiedź przekracza limit danych.');chunks.push(value)}}
   finally{reader.cancel().catch(()=>{})}
   const bytes=new Uint8Array(total);let at=0;for(const a of chunks){bytes.set(a,at);at+=a.length}
   return JSON.parse(new TextDecoder().decode(bytes))
  }catch(e){if(c.signal.aborted)throw Error(signal?.aborted?'Anulowano żądanie.':'Przekroczono czas oczekiwania na usługę.');if(e instanceof TypeError)throw Error('Brak połączenia lub dostawca nie zezwala na CORS.');if(e instanceof SyntaxError)throw Error('Usługa nie zwróciła poprawnej odpowiedzi JSON.');throw e}
  finally{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
 }
 function validateGeometry(raw,T){
  if(!Array.isArray(raw)||raw.length<2||raw.length>MAX_POINTS||raw.some(p=>!valid(p)))throw Error('Usługa zwróciła nieprawidłową lub zbyt dużą geometrię.')
  const coords=[];for(const p of raw){if(!coords.length||distance(coords.at(-1),p)>.12)coords.push(p.map(x=>+x.toFixed(7)))}
  if(coords.length<2||coords.some(p=>Math.abs(p[0]-coords[0][0])>1))throw Error('Ten odcinek przekracza granicę pilota.')
  let actual=0;for(let i=1;i<coords.length;i++)actual+=distance(coords[i-1],coords[i])
  if(actual<MIN||actual>LIMIT)throw Error('Pilot obsługuje od 350 m do 8 km po drogach.')
  const [lon,lat]=coords[0],scale=111195*Math.cos(lat*Math.PI/180)
  const curve=new T.CatmullRomCurve3(coords.map(([x,y])=>new T.Vector3((x-lon)*scale,0,(lat-y)*111195)))
  curve.arcLengthDivisions=12000
  const length=curve.getLength()
  if(length<MIN||length>LIMIT||Math.abs(length-actual)>actual*.12)throw Error('Geometria zbyt krótka, długa lub zbyt złożona dla toru.')
  let previous=curve.getTangentAt(0),last=0
  for(let s=1;s<=length+1;s++){const d=Math.min(length,s),t=curve.getTangentAt(d/length),a=Math.acos(Math.max(-1,Math.min(1,t.dot(previous))));if(d>last&&a/(d-last)>.48)throw Error('Trasa ma zbyt ciasny zakręt dla obecnego toru 3D. Wybierz łagodniejszy odcinek.');previous=t;last=d}
  return {coords,length}
 }
 async function plan(start,finish,T,signal){
  start=point(start);finish=point(finish)
  const gap=distance(start,finish)
  if(gap<200||gap>6500||Math.abs(start[0]-finish[0])>1)throw Error('Wybierz dwa punkty od 200 m do 6,5 km w linii prostej.')
  const source=endpoint(config.routing).replace(/\/$/,'')
  const key=JSON.stringify([source,start,finish]),hit=readCache().find(v=>v.key===key)
  if(hit){validateGeometry(hit.coords,T);return hit}
  const now=Date.now();if(now-lastRequest<1500)throw Error('Odczekaj chwilę przed kolejnym żądaniem.')
  lastRequest=now
  const coords=start.join(',')+';'+finish.join(',')
  const body=await json(source+'/route/v1/driving/'+coords+'?geometries=geojson&overview=full&steps=true&alternatives=false&generate_hints=false&radiuses=100;100',{},signal)
  if(body.code!=='Ok'||!body.routes?.length)throw Error('Brak połączenia drogowego w tym miejscu. Wybierz inne punkty.')
  const r=body.routes[0],wps=body.waypoints
  if(!Array.isArray(wps)||wps.length!==2||wps.some(w=>!valid(w.location)||!Number.isFinite(w.distance)||w.distance>100))throw Error('Punkty są zbyt daleko od dostępnej drogi.')
  if(!Number.isFinite(r.distance)||r.distance<MIN||r.distance>LIMIT)throw Error('Wyznaczona trasa przekracza limit 350 m – 8 km.')
  if(!r.legs?.length||r.legs.some(l=>!Array.isArray(l.steps)||l.steps.some(s=>s.mode==='ferry'||s.mode==='train'||s.mode==='boat')))throw Error('Trasa wymaga transportu innego niż jazda samochodem.')
  if(distance(start,wps[0].location)>120||distance(finish,wps[1].location)>120)throw Error('Dostawca zwrócił inne punkty niż wybrane.')
  const g=validateGeometry(r.geometry?.coordinates,T)
  if(distance(g.coords[0],wps[0].location)>10||distance(g.coords.at(-1),wps[1].location)>10||Math.abs(g.length-r.distance)>r.distance*.15+10)throw Error('Geometria odpowiedzi nie zgadza się z punktami lub długością trasy.')
  const token=routeToken(g.coords)
  return save({key,token,time:Date.now(),coords:g.coords,length:g.length,source,start,finish,snapped:wps.map(w=>w.location),snapM:wps.map(w=>Math.round(w.distance)),context:null})
 }
 function sampleLine(coords){
  const out=[coords[0]];let last=coords[0]
  for(const p of coords.slice(1,-1))if(distance(last,p)>=30){out.push(p);last=p}
  out.push(coords.at(-1));if(out.length>300)throw Error('Za dużo punktów korytarza. Wybierz krótszą trasę.');return out
 }
 function contextFrom(elements,coords){
  if(!Array.isArray(elements)||elements.length>3000)throw Error('Korytarz zawiera za dużo obiektów. Wybierz krótszą trasę.')
  const [lon,lat]=coords[0],kx=111195*Math.cos(lat*Math.PI/180),local=p=>[(p[0]-lon)*kx,(p[1]-lat)*111195]
  const line=coords.map(local),points=sampleLine(coords).map(local),limit=100**2
  function nearSegment(a,b){
   const [x,z]=a,[u,v]=b,dx=u-x,dz=v-z,n=dx*dx+dz*dz
   for(const [p,q] of points){const t=Math.max(0,Math.min(1,((p-x)*dx+(q-z)*dz)/Math.max(n,.000001)));if((p-x-t*dx)**2+(q-z-t*dz)**2<=limit)return true}
   return false
  }
  function nearPoint(a){
   const [x,z]=a
   for(let i=1;i<line.length;i++){const [p,q]=line[i-1],[u,v]=line[i],dx=u-p,dz=v-q,n=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((x-p)*dx+(z-q)*dz)/Math.max(n,.000001)));if((x-p-t*dx)**2+(z-q-t*dz)**2<=limit)return true}
   return false
  }
  const blocks=[],pilot=[],road=[];let vertices=0
  for(const w of elements){
   if(w.type!=='way'||!Number.isSafeInteger(w.id)||!Array.isArray(w.geometry)||w.geometry.length<2)continue
   const c=w.geometry.map(p=>p&&[p.lon,p.lat]);if(c.some(p=>!valid(p)))continue
   if((vertices+=c.length)>18000)throw Error('Korytarz przekracza limit geometrii.')
   const tags=w.tags||{},xy=c.flatMap(p=>p.map(x=>Math.round(x*1e7))),plane=c.map(local)
   if(tags.building&&tags.building!=='no'&&c.length>=4&&distance(c[0],c.at(-1))<.2){
    if(!plane.some(nearPoint)&&!plane.slice(1).some((p,i)=>nearSegment(plane[i],p)))continue
    const parseTag=(x,limit)=>/^\d+(\.\d+)?(?: m)?$/.test(String(x||''))&&Number.parseFloat(x)<=limit?Number.parseFloat(x):0
    const type=String(tags.building).slice(0,40),roof=String(tags['roof:shape']||'').slice(0,30)
    blocks.push([w.id,xy.slice(0,-2)]);pilot.push([w.id,parseTag(tags.height,1000),parseTag(tags['building:levels'],150),type,roof])
   }else if(tags.highway&&!['proposed','construction','raceway'].includes(tags.highway)){
    // Only the mapped segments near the corridor; never bridge over unrelated gaps.
    let segment=[]
    for(let i=1;i<c.length;i++){
     if(nearPoint(plane[i-1])||nearPoint(plane[i])||nearSegment(plane[i-1],plane[i])){
      if(!segment.length)segment.push(...xy.slice((i-1)*2,i*2))
      segment.push(...xy.slice(i*2,(i+1)*2))
     }else if(segment.length){road.push([w.id,segment]);segment=[]}
    }
    if(segment.length)road.push([w.id,segment])
   }
  }
  return {blocks,pilot,road}
 }
 async function context(data,provider,signal){
  const url=endpoint(provider||config.context)
  if(new URL(url).search)throw Error('Podaj adres interpretera bez parametrów i kluczy.')
  if(data.context?.provider===url)return data
  // Private.coffee explicitly permits app use; only a human-triggered bounded POST.
  // Fetch one small envelope, then retain only the actual 100 m corridor.
  if(data.length>4000)throw Error('Budynki i drogi obok trasy są dostępne do 4 km. Skróć odcinek.')
  const now=Date.now();if(now-lastContext<5000)throw Error('Odczekaj co najmniej 5 sekund między zapytaniami o otoczenie.')
  const x=data.coords.map(p=>p[0]),y=data.coords.map(p=>p[1]),lat=(Math.max(...y)+Math.min(...y))/2
  const dx=100/(111195*Math.cos(lat*Math.PI/180)),dy=100/111195
  const bounds=[Math.min(...y)-dy,Math.min(...x)-dx,Math.max(...y)+dy,Math.max(...x)+dx]
  const [south,west,north,east]=bounds,area=(north-south)*111195*(east-west)*111195*Math.cos(lat*Math.PI/180)
  if(area>1800000)throw Error('Obszar otoczenia przekracza limit 1,8 km². Skróć trasę lub wybierz mniej kręty odcinek.')
  const bbox=bounds.map(v=>v.toFixed(6)).join(',')
  const query='[out:json][timeout:10][maxsize:10000000];(way('+bbox+')[building];way('+bbox+')[highway];);out geom;'
  lastContext=now
  const result=await json(url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(query)},signal,24000)
  if(result.remark)throw Error('Dostawca danych przerwał zapytanie. Wybierz krótszy korytarz.')
  const mapped=contextFrom(result.elements,data.coords)
  return save({...data,context:{provider:url,...mapped}})
 }
 function saved(token){return readCache().find(d=>d.token===token)||null}
 function load(token,T){
  const v=saved(token)
  if(!v)throw Error('Trasa online wygasła lub należy do innej karty. Wyznacz ją ponownie w menu.')
  const g=validateGeometry(v.coords,T)
  const data=v.context||{blocks:[],pilot:[],road:[]}
  const layers=[data.blocks,data.road]
  if(layers.some(layer=>!Array.isArray(layer)||layer.length>3000||layer.some(item=>!Number.isSafeInteger(item?.[0])||!Array.isArray(item?.[1])||item[1].length%2!==0||item[1].length<4||item[1].some(v=>!Number.isSafeInteger(v)||Math.abs(v)>1800000000)))||!Array.isArray(data.pilot)||data.pilot.length!==data.blocks.length||data.pilot.some(row=>!Array.isArray(row)||!Number.isSafeInteger(row[0])||!Number.isFinite(row[1])||!Number.isFinite(row[2])||typeof row[3]!=='string'||typeof row[4]!=='string'))throw Error('Uszkodzone dane korytarza.')
  if(layers.flat().reduce((n,item)=>n+item[1].length/2,0)>18000||data.pilot.some(p=>!data.blocks.some(b=>b[0]===p[0])))throw Error('Korytarz przekracza limit lub ma brakujące obrysy.')
  const route={id:'global',online:true,custom:true,city:'Świat online',name:'Odcinek OSRM · płaski tor',source:v.source,recordKey:'rr-global-pilot-'+v.token,points:g.coords.map(([lon,lat],i)=>[i+1,0,lon,lat])}
  // Keep the genuine selected centerline in the minimap even without extra scenery.
  return {route,map:{blocks:data.blocks,pilot:data.pilot,road:[[-1,g.coords.flatMap(p=>p.map(x=>Math.round(x*1e7)))],...data.road]},contextLoaded:!!v.context,token:v.token}
 }
 function sideRoads(T,mesh,map,lon,lat){
  const pos=[],kx=111195*Math.cos(lat*Math.PI/180)
  for(const [id,coords] of map.road){if(id===-1)continue;for(let i=2;i<coords.length;i+=2){
   const x=(coords[i-2]/1e7-lon)*kx,z=(lat-coords[i-1]/1e7)*111195,u=(coords[i]/1e7-lon)*kx,v=(lat-coords[i+1]/1e7)*111195,len=Math.hypot(u-x,v-z)
   if(len<.1)continue
   // Render mapped centerlines as neutral context strips, not claimed lane widths.
   const a=-(v-z)/len*1.6,b=(u-x)/len*1.6,y=-.052
   pos.push(x+a,y,z+b,u+a,y,v+b,u-a,y,v-b,x+a,y,z+b,u-a,y,v-b,x-a,y,z-b)
  }}
  if(pos.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();mesh(g,{color:0x858d87,side:T.DoubleSide})}
 }
 window.GlobalRoutes={config,fetchBounded:json,MIN,LIMIT,plan,context,load,saved,sideRoads,validateGeometry,distance,valid}
})()
