/* Opt-in bounded OSM Free Drive. Real shared OSM node ids, no fabricated links.
   Only public, bidirectional roads are included by the existing Free Drive engine. */
(function(){
 'use strict'
 const SIZE=250,MIN=300,MAX_NODES=1800,MAX_WAYS=450,MAX_BUILDINGS=260,MAX_VERTICES=9000,TTL=12*60*60*1000,KEY='rr-online-area-v1',PERSIST_KEY='rr-online-area-cache-v2',CACHE_COUNT=12,CACHE_CHARS=1000000,PREPARED_KEY='rr-prepared-areas-v1',PREPARED_COUNT=12,PREPARED_CHARS=1800000;
 const kinds=new Set(['primary','secondary','tertiary','unclassified','residential','living_street','service'])
 const blocked=new Set(['no','private','destination','customers','delivery','permit','agricultural','forestry'])
 const distance=GlobalRoutes.distance
 let last=0
 function bounds(p){
  if(!GlobalRoutes.valid(p)||Math.abs(p[0])>179.95)throw Error('Nieprawidłowy punkt lub obszar blisko granicy mapy.')
  const [lon,lat]=p,dx=SIZE/(111195*Math.cos(lat*Math.PI/180)),dy=SIZE/111195;
  return [lat-dy,lon-dx,lat+dy,lon+dx]
 }
 function inside(p,b){return GlobalRoutes.valid(p)&&p[0]>=b[1]&&p[0]<=b[3]&&p[1]>=b[0]&&p[1]<=b[2]}
 function accessible(t){return kinds.has(t.highway)&&!['construction','proposed'].includes(t.highway)&&!t.junction&&!t.bridge&&!t.tunnel&&!t['oneway:conditional']&&!t['access:conditional']&&!t['motor_vehicle:conditional']&&!t['motorcar:conditional']&&[undefined,'no','0','false'].includes(t.oneway)&&!['access','vehicle','motor_vehicle','motorcar'].some(k=>blocked.has(t[k]))&&!['parking_aisle','driveway','emergency_access','drive-through'].includes(t.service)}
 function cache(){
  const rows=[];for(const [name,key] of [['localStorage',PERSIST_KEY],['sessionStorage',KEY]]){
   try{const a=JSON.parse(globalThis[name]?.getItem(key)||'[]');if(Array.isArray(a))rows.push(...a.filter(v=>v&&typeof v.token==="string"&&GlobalRoutes.valid(v.center)&&Number.isFinite(v.time)&&Date.now()-v.time<TTL&&v.time<=Date.now()+60000))}catch{}
  }
  return [...new Map(rows.map(v=>[v.token,v])).values()].sort((a,b)=>(b.cachedAt||b.time)-(a.cachedAt||a.time)).slice(0,CACHE_COUNT)
 }
 // Explicitly downloaded areas are distinct from the 12 h rolling cache.
 function preparedRows(){try{const rows=JSON.parse(localStorage.getItem(PREPARED_KEY)||'[]');return Array.isArray(rows)?rows.filter(r=>r&&typeof r.token==='string'&&GlobalRoutes.valid(r.center)&&Number.isFinite(r.preparedAt)).slice(0,PREPARED_COUNT):[]}catch{return []}}
 function storePrepared(data){const rows=[data,...preparedRows().filter(r=>r.token!==data.token)],json=JSON.stringify(rows);if(rows.length>PREPARED_COUNT||json.length>PREPARED_CHARS)throw Error('Limit zapisanych obszarów. Usuń jeden w Ustawieniach > Pobrane mapy.');try{localStorage.setItem(PREPARED_KEY,json);if(!preparedRows().some(r=>r.token===data.token&&r.preparedAt===data.preparedAt))throw Error()}catch{throw Error('Nie można trwale zapisać obszaru. Sprawdź pamięć przeglądarki.')}return data}
 function saveConnected(tiles){const prior=preparedRows(),old=new Map(prior.map(r=>[r.token,r])),now=Date.now(),items=[];for(const t of tiles){validate(t);if(!old.has(t.token))items.push({...t,terrain:t.terrain||'flat',demBytes:t.demBytes||0,preparedAt:now})}const rows=[...items,...prior],json=JSON.stringify(rows);if(rows.length>PREPARED_COUNT||json.length>PREPARED_CHARS)throw Error('Limit zapisanych obszarów. Usuń jeden w Ustawieniach > Pobrane mapy.');try{localStorage.setItem(PREPARED_KEY,json);if(items.some(t=>!preparedRows().some(r=>r.token===t.token&&r.preparedAt===now)))throw Error()}catch{throw Error('Nie można trwale zapisać mapy.')}return items.length}
 function loadPrepared(token){const data=preparedRows().find(r=>r.token===token);if(!data)throw Error('Obszar nie jest już zapisany. Pobierz go ponownie.');return validate(data)}
 function remember(data){
  const rows=[{...data,cachedAt:Date.now()},...cache().filter(x=>x.token!==data.token)].slice(0,CACHE_COUNT);
  while(rows.length>1&&JSON.stringify(rows).length>CACHE_CHARS)rows.pop();
  if(JSON.stringify(rows).length>CACHE_CHARS)throw Error('Obszar przekracza limit cache.');
  try{localStorage.setItem(PERSIST_KEY,JSON.stringify(rows))}catch{}
  // Session fallback remains available if persistent storage is blocked or quota exhausted.
  try{sessionStorage.setItem(KEY,JSON.stringify(rows))}catch{try{sessionStorage.setItem(KEY,JSON.stringify([data]))}catch{if(!cache().some(v=>v.token===data.token))throw Error('Brak miejsca na zapis obszaru w tej karcie.')}}
 }
 function hash(p){let h=2166136261;for(const c of JSON.stringify(p)){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
 function build(elements,center,connect=null){
  if(!Array.isArray(elements)||elements.length>3000)throw Error('Obszar zawiera zbyt wiele obiektów.')
  const deniedNodes=new Set(elements.filter(n=>n.type==='node'&&(n.tags?.barrier||['access','vehicle','motor_vehicle','motorcar'].some(k=>blocked.has(n.tags?.[k])))).map(n=>n.id));
  const b=bounds(center),nodes=new Map(),edges=[],blocks=[],ways=[],byId=new Map(),pilot=[];let vertices=0;
  for(const w of elements){
   if(w.type!=='way'||!Number.isSafeInteger(w.id)||!Array.isArray(w.geometry)||w.geometry.length<2)continue
   const c=w.geometry.map(p=>p&&[p.lon,p.lat]);if(c.some(p=>!GlobalRoutes.valid(p)))continue
   if((vertices+=c.length)>MAX_VERTICES*3)throw Error('Obszar przekracza limit danych.')
   const t=w.tags||{}
   if(t.building&&t.building!=='no'&&c.length>=4&&c.every(p=>inside(p,b))&&distance(c[0],c.at(-1))<.2){
    if(blocks.length>=MAX_BUILDINGS)continue;
    blocks.push([w.id,c.slice(0,-1).flatMap(p=>p.map(x=>Math.round(x*1e7)))]);continue
   }
   if(!accessible(t)||!Array.isArray(w.nodes)||w.nodes.length!==c.length||w.nodes.some(id=>!Number.isSafeInteger(id)))continue
   for(let i=1;i<c.length;i++){
    const a=w.nodes[i-1],z=w.nodes[i],p=c[i-1],q=c[i],len=distance(p,q)
    if(deniedNodes.has(a)||deniedNodes.has(z)||a===z||len<.2||!inside(p,b)||!inside(q,b))continue
    for(const [id,coord] of [[a,p],[z,q]]){if(!nodes.has(id))nodes.set(id,{id,coord,edges:[]});else if(distance(nodes.get(id).coord,coord)>.15)throw Error('Niespójne węzły OSM.')}
    const u=nodes.get(a),v=nodes.get(z),edge={u,v,len,id:w.id,name:String(t.name||'').slice(0,100)}
    u.edges.push(edge);v.edges.push(edge);edges.push(edge)
   }
  }
  if(nodes.size>MAX_NODES||edges.length>MAX_NODES*2)throw Error('Sieć ulic przekracza limit pilota.')
  const seen=new Set(),options=[];
  for(const n of nodes.values()){
   if(seen.has(n))continue;const component=new Set([n]),roads=new Set();
   for(const a of component){seen.add(a);for(const e of a.edges){roads.add(e);component.add(e.u);component.add(e.v)}}
   const total=[...roads].reduce((s,e)=>s+e.len,0);
   if(connect){if(total<25||![...component].some(n=>connect.has(n.id)))continue}else if(total<MIN||![...component].some(n=>n.edges.length>=3))continue;
   for(const e of roads){if(e.len<(connect?3:15))continue;
    const [lon,lat]=center,k=111195*Math.cos(lat*Math.PI/180),a=e.u.coord,z=e.v.coord,ax=(a[0]-lon)*k,ay=(a[1]-lat)*111195,dx=(z[0]-a[0])*k,dy=(z[1]-a[1])*111195,t=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy)));
    const gap=Math.hypot(ax+t*dx,ay+t*dy);if(connect||gap<=150)options.push({component,roads,total,edge:e,gap})
   }
  }
  if(!options.length)throw Error(connect?'Sąsiedni obszar nie zawiera wspólnej przejezdnej sieci.':'Brak połączonej sieci publicznych dróg dwukierunkowych z zakrętem w promieniu 150 m od punktu. Wybierz inne miejsce.')
  const best=options.sort((a,b)=>connect?b.total-a.total||a.gap-b.gap:a.gap-b.gap||b.total-a.total)[0],spawn=best.edge;
  // Actual selected edge, no synthetic node or road.
  const ordered=[spawn.u,spawn.v,...[...best.component].filter(n=>n!==spawn.u&&n!==spawn.v)]
  for(const e of best.roads){let w=byId.get(e.id);if(!w){w={id:e.id,name:e.name,direction:0,segments:[]};byId.set(e.id,w);ways.push(w)}w.segments.push([e.u.id,e.v.id])}
  if(ways.length>MAX_WAYS)throw Error('Za wiele dróg w obszarze.')
  const graph={city:'Świat online · Free Drive',onlineArea:true,spawn:[spawn.u.id,spawn.v.id],nodes:ordered.map(n=>[n.id,0,...n.coord]),ways}
  const map={blocks,pilot,road:[...best.roads].map(e=>[e.id,[...e.u.coord,...e.v.coord].map(x=>Math.round(x*1e7))])}
  return {graph,map,center,metadata:metadata(elements,b),meters:Math.round(best.total),roads:best.roads.size,junctions:[...best.component].filter(n=>n.edges.length>=3).length,snapM:Math.round(best.gap)}
 }
 function metadata(elements,b){
  const roundabouts=[],places=[],signs=[],controls=new Map(),rules=[];
  const short=(x,n)=>String(x||'').slice(0,n);
  for(const w of elements){
   const t=w.tags||{};
   if(w.type==='way'&&['roundabout','circular'].includes(t.junction)&&Array.isArray(w.geometry)&&roundabouts.length<60){
    const geometry=w.geometry.map(p=>[p.lon,p.lat]);if(geometry.length<=250&&geometry.some(p=>inside(p,b))&&geometry.every(GlobalRoutes.valid))roundabouts.push({id:w.id,junction:t.junction,name:short(t.name,100),geometry})
   }
   if(w.type==='node'&&Number.isSafeInteger(w.id)&&inside([w.lon,w.lat],b)){
    if(t.place&&t.name&&places.length<100)places.push({id:w.id,name:short(t.name,100),place:short(t.place,30),lon:w.lon,lat:w.lat});
    if((t.traffic_sign||['stop','give_way','city_limit'].includes(t.highway))&&controls.size<60){
     const row={id:w.id,kind:'node',traffic_sign:short(t.traffic_sign,120),highway:short(t.highway,30),name:short(t.name,100),direction:short(t['traffic_sign:direction']||t.direction,30),maxspeed:short(t.maxspeed,30),lon:w.lon,lat:w.lat,ways:[]};controls.set(w.id,row);signs.push(row)
    }
   }
  }
  // Reuse ways already in the same response. No separate query or invented
  // sign coordinates: associated node/way IDs establish actual direction.
  for(const w of elements){
   const t=w.tags||{};if(w.type!=='way'||!Number.isSafeInteger(w.id)||!kinds.has(t.highway)||!Array.isArray(w.nodes)||!Array.isArray(w.geometry)||w.nodes.length!==w.geometry.length)continue;
   if(w.geometry.some(p=>!p||!GlobalRoutes.valid([p.lon,p.lat])))continue;
   for(const id of w.nodes){const row=controls.get(id);if(row&&row.ways.length<4)row.ways.push(w.id)}
   if(t.bridge||t.tunnel||t['access:conditional']||['access','vehicle','motor_vehicle','motorcar'].some(k=>blocked.has(t[k]))||t.junction)continue;
   const speedAllowed=!Object.keys(t).some(k=>k.startsWith('maxspeed:')&&(k.includes('conditional')||k.includes('lanes')));
   const raw=t.maxspeed,forward=speedAllowed?short(t['maxspeed:forward']??raw,30):'',backward=speedAllowed?short(t['maxspeed:backward']??raw,30):'';
   const oneway=!t['oneway:conditional']&&['yes','1','-1'].includes(t.oneway)?(t.oneway==='-1'?-1:1):0;
   const arms=[];
   if(oneway&&w.nodes.length>1){
    const indices=oneway===1?[0,w.nodes.length-1]:[w.nodes.length-1,0];
    for(const [j,i] of indices.entries()){const other=i===0?1:i-1,a=w.geometry[i],q=w.geometry[other];if(inside([a.lon,a.lat],b)&&Number.isSafeInteger(w.nodes[i])&&Number.isSafeInteger(w.nodes[other]))arms.push({node:w.nodes[i],other:w.nodes[other],p:[q.lon,q.lat],kind:j===0?'oneway':'noentry'})}
   }
   if((forward||backward||arms.length)&&rules.length<100)rules.push({id:'way:'+w.id,kind:'rule',way:w.id,name:short(t.name,100),forward,backward,oneway,arms});
  }
  signs.push(...rules.slice(0,100-signs.length));
  return {roundabouts,places,signs}
 }
 function validate(data){
  const b=bounds(data.center),g=data.graph,m=data.map;
  if(!g||g.onlineArea!==true||!Array.isArray(g.nodes)||g.nodes.length<3||g.nodes.length>MAX_NODES||!Array.isArray(g.ways)||g.ways.length>MAX_WAYS||!Array.isArray(g.spawn)||g.spawn.length!==2)throw Error('Uszkodzona zapisana mapa obszaru.')
  const ids=new Map();for(const n of g.nodes){if(!Array.isArray(n)||n.length!==4||!Number.isSafeInteger(n[0])||ids.has(n[0])||!inside(n.slice(2),b))throw Error('Uszkodzone węzły mapy.');ids.set(n[0],n)}
  let count=0,spawn=false;for(const w of g.ways){if(!Number.isSafeInteger(w.id)||typeof w.name!=='string'||w.direction!==0||!Array.isArray(w.segments))throw Error('Uszkodzone drogi mapy.');for(const s of w.segments){if(!Array.isArray(s)||s.length!==2||!ids.has(s[0])||!ids.has(s[1])||s[0]===s[1]||++count>MAX_NODES*2)throw Error('Uszkodzone połączenia mapy.');if(s[0]===g.spawn[0]&&s[1]===g.spawn[1]||s[1]===g.spawn[0]&&s[0]===g.spawn[1])spawn=true}}
  if(!spawn||g.nodes[0][0]!==g.spawn[0]||g.nodes[1][0]!==g.spawn[1])throw Error('Brak miejsca startowego.')
  if(!m||!Array.isArray(m.blocks)||m.blocks.length>MAX_BUILDINGS||!Array.isArray(m.road)||m.road.length!==count)throw Error('Uszkodzone otoczenie mapy.')
  let vertices=0;for(const layer of [m.blocks,m.road])for(const x of layer){if(!Array.isArray(x)||!Number.isSafeInteger(x[0])||!Array.isArray(x[1])||x[1].length<4||x[1].length%2||x[1].some(v=>!Number.isSafeInteger(v))||(vertices+=x[1].length/2)>MAX_VERTICES)throw Error('Uszkodzona geometria mapy.');for(let i=0;i<x[1].length;i+=2){const p=[x[1][i]/1e7,x[1][i+1]/1e7];if(!inside(p,[b[0]-1e-6,b[1]-1e-6,b[2]+1e-6,b[3]+1e-6]))throw Error('Geometria poza obszarem.')}}
  return data
 }
 async function generate(center,signal,connect=null,force=false){
  center=center.map(x=>+x.toFixed(5));const b=bounds(center),token=hash(center),hit=preparedRows().find(x=>x.token===token)||cache().find(x=>x.token===token);
  if(hit&&!force){const cached=validate(hit);if(!connect||cached.graph.nodes.some(n=>connect.has(n[0]))){remember(cached);return cached}throw Error("Zapisany obszar nie łączy się z obecnymi drogami.")}
  if(typeof navigator!=='undefined'&&navigator.onLine===false)throw Error('Brak sieci i zapisanej mapy tego obszaru.');
  if(Date.now()-last<5000)throw Error('Odczekaj 5 sekund przed następnym zapytaniem.')
  last=Date.now();const bbox=b.map(x=>x.toFixed(6)).join(','),query='[out:json][timeout:10][maxsize:10000000];(way('+bbox+')[highway~"^(primary|secondary|tertiary|unclassified|residential|living_street|service)$"];way('+bbox+')[building];node('+bbox+')[barrier];node('+bbox+')[access];node('+bbox+')[motor_vehicle];node('+bbox+')[motorcar];node('+bbox+')[place][name];node('+bbox+')[traffic_sign];node('+bbox+')[highway~"^(stop|give_way|city_limit)$"];way('+bbox+')[junction~"^(roundabout|circular)$"][highway];);out body geom;'
  const response=await GlobalRoutes.fetchBounded(GlobalRoutes.config.context,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(query)},signal,24000)
  if(response.remark)throw Error('Dostawca przerwał zapytanie. Wybierz inny obszar.')
  const data=validate({...build(response.elements,center,connect),token,time:Date.now()});
  remember(data);
  return data
 }
 async function prepare(center,signal,force=false){const data=await generate(center,signal,null,force);let terrain='flat',demBytes=0;try{await RoadRacerBoot.script('online-terrain.js');demBytes=await OnlineTerrain.prepare(data.graph.nodes[0],signal);if(demBytes>0)terrain='dem'}catch(e){if(signal?.aborted)throw e}const prepared={...data,terrain,demBytes,preparedAt:Date.now()};storePrepared(prepared);remember(prepared);return prepared}

 // Explicit connected coverage: same real-node overlap as rolling driving, bounded opt-in.
 const prepTimes=[];let preparing=false;
 const abortWait=(ms,signal)=>new Promise((resolve,reject)=>{signal?.throwIfAborted();const stop=()=>{clearTimeout(timer);reject(signal.reason||Error('Anulowano.'))},timer=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve()},ms);signal?.addEventListener('abort',stop,{once:true})});
 async function prepRate(signal,delay=0){const now=Date.now();while(prepTimes.length&&now-prepTimes[0]>=60000)prepTimes.shift();const wait=Math.max(delay,10000-(now-Math.max(last,prepTimes.at(-1)||0)),prepTimes.length>=4?60000-(now-prepTimes[0]):0);if(wait>0)await abortWait(wait,signal);while(prepTimes.length&&Date.now()-prepTimes[0]>=60000)prepTimes.shift();prepTimes.push(Date.now())}
 const edgeKey=(id,a,b)=>id+':'+Math.min(a,b)+':'+Math.max(a,b);
 function nextPrepared(tiles,seen,maxDistance){const all=new Map(),edges=new Set();for(const t of tiles){const ids=new Map(t.graph.nodes.map(n=>[n[0],n.slice(2)]));for(const w of t.graph.ways)for(const [a,b] of w.segments){const key=edgeKey(w.id,a,b);if(edges.has(key))continue;edges.add(key);for(const [u,v] of [[a,b],[b,a]]){let x=all.get(u);if(!x)all.set(u,x={p:ids.get(u),neighbors:[]});x.neighbors.push(ids.get(v))}}}
  const out=[];for(const [id,n] of all){if(n.neighbors.length!==1||seen.has(id))continue;const p=n.p,q=n.neighbors[0],k=111195*Math.cos(p[1]*Math.PI/180),dx=(p[0]-q[0])*k,dy=(p[1]-q[1])*111195,len=Math.hypot(dx,dy);if(len<.1)continue;
   for(const t of tiles){const x=(p[0]-t.center[0])*k,y=(p[1]-t.center[1])*111195,edge=Math.max(Math.abs(x),Math.abs(y));if(edge<90||edge>252||x*dx/len+y*dy/len<20)continue;const center=[p[0]+175*dx/len/k,p[1]+175*dy/len/111195].map(v=>+v.toFixed(5));if(distance(center,tiles[0].center)>maxDistance||tiles.some(a=>distance(a.center,center)<200))continue;try{bounds(center)}catch{continue}out.push({id,center,edge,edges});break}}
  return out.sort((a,b)=>b.edge-a.edge||distance(a.center,tiles[0].center)-distance(b.center,tiles[0].center)||a.id-b.id)[0]||null
 }
 async function prepareNeighborhood(center,signal,count=3,progress=()=>{}){
  if(preparing)throw Error('Pobieranie już trwa.');if(![1,3,5].includes(count))throw Error('Niepoprawny zasięg pobierania.');preparing=true;const tiles=[],seen=new Set();let reason='',attempts=0;
  try{progress('Pobieram punkt startowy…');await prepRate(signal);const first=await prepare(center,signal);tiles.push(first);
   while(tiles.length<count&&attempts<count+1){signal?.throwIfAborted();const c=nextPrepared(tiles,seen,count===3?650:1100);if(!c){reason='Brak kolejnej potwierdzonej drogi w wybranym zasięgu.';break}seen.add(c.id);attempts++;progress('Zapisano '+tiles.length+' z '+count+' okien. Sprawdzam połączone drogi (limit zapytań)…');
    let t;try{await prepRate(signal);t=await generate(c.center,signal,new Set([c.id]))}catch(e){if(signal?.aborted)throw e;const transient=/\bHTTP (504|502|503|429)\b|network|fetch/i.test(e.message);if(transient&&attempts<count+1){attempts++;progress('Dostawca: '+e.message+'. Jedno opóźnione ponowienie…');try{await prepRate(signal,/HTTP 429/.test(e.message)?60000:30000);t=await generate(c.center,signal,new Set([c.id]))}catch(err){if(signal?.aborted)throw err;reason=err.message;break}}else{reason=e.message;continue}}
    if(!t?.graph.ways.some(w=>w.segments.some(([a,b])=>(a===c.id||b===c.id)&&!c.edges.has(edgeKey(w.id,a,b))))){reason='Brak nowego, rzeczywistego odcinka przy granicy.';continue}
    // Every successful window persists independently; never evict a user's other map.
    try{const item={...t,terrain:'flat',demBytes:0,preparedAt:Date.now()};storePrepared(item);remember(item);tiles.push(item)}catch(e){reason=e.message;break}
   }
   if(tiles.length<count&&!reason)reason='Osiągnięto limit prób.';return {first:tiles[0],tiles,requested:count,reason:tiles.length===count?'':reason}
  }finally{preparing=false}
 }
 function load(token){const data=preparedRows().find(x=>x.token===token)||cache().find(x=>x.token===token);if(!data)throw Error('Mapa online wygasła lub należy do innej karty. Wygeneruj obszar ponownie.');return validate(data)}
 async function runtime(params){
   await RoadRacerBoot.script('online-signs.js')
  if(params.has('pack')){
   await RoadRacerBoot.script('offline-region-manager.js');const place=(params.get('place')||'').split(',').map(Number);
   if(!GlobalRoutes.valid(place))throw Error('Niepoprawny punkt pobranego regionu.');
   await OfflineRegions.activate(params.get('pack'));const data=validate(await OfflineRegions.buildArea(place));
   // Packages built from OSM PBF have no elevation raster; do not silently invent one.
   window.driveDEM=null;await RoadRacerBoot.script('stream-graph.js');await RoadRacerBoot.script('stream-window.js');await RoadRacerBoot.script('stream-rolling-controller.js');
   if(params.has('gps'))await RoadRacerBoot.script('global-gps.js');return OnlineRollingController.init(data)
  }
  if(params.get('global')==='rolling-demo'){
   await RoadRacerBoot.script('stream-window.js');await RoadRacerBoot.script('rolling-demo-meta.js');await RoadRacerBoot.script('rolling-demo-controller.js');await RoadRacerBoot.script('rolling-demo-a.js');
   const tile=window.RollingDemoTile;delete window.RollingDemoTile;await RoadRacerBoot.script('global-gps.js');await RoadRacerBoot.script('stream-graph.js');return RollingDemoController.init(tile)
  }
  const data=params.get('prepared')==='1'?loadPrepared(params.get('global')):load(params.get('global'));
  if(params.get('dem')==='1'){
   try{
    await Promise.all([RoadRacerBoot.script('../assets/terrain-grid.js'),RoadRacerBoot.script('online-terrain.js')])
    window.driveDEM=await OnlineTerrain.load(data.graph.nodes[0],{cacheOnly:params.get('prepared')==='1'})
   }catch{window.driveDEM=null}
  }else if(params.get('prepared')==='1')window.driveDEM=null
  if(params.has('gps'))await RoadRacerBoot.script('global-gps.js')
  if(params.get('stream')==='1'){await RoadRacerBoot.script('stream-graph.js');await RoadRacerBoot.script('stream-controller.js')}
  if(params.get('stream')==='2'){await RoadRacerBoot.script('stream-graph.js');await RoadRacerBoot.script('stream-window.js');await RoadRacerBoot.script('stream-rolling-controller.js');return OnlineRollingController.init(data)}
  return data
 }
 function cachedAdjacent(center,base,seam){
  if(seam==null||window.OfflineRegions?.active)return null;
  const loaded=new Set(base.active||[]),key=(id,a,b)=>id+':'+Math.min(a,b)+':'+Math.max(a,b),old=new Set(base.graph.ways.flatMap(w=>w.segments.map(([a,b])=>key(w.id,a,b))));
  for(const stored of [...new Map([...cache(),...preparedRows()].map(a=>[a.token,a])).values()].filter(a=>!loaded.has(a.token)&&distance(a.center,center)<400).sort((a,b)=>distance(a.center,center)-distance(b.center,center))){
   try{const tile=validate(stored);if(tile.graph.ways.some(w=>w.segments.some(([a,b])=>(a===seam||b===seam)&&!old.has(key(w.id,a,b))))){remember(tile);return tile}}catch{}
  }
  return null
 }
 async function adjacent(center,base,signal,seam=null){
  if(window.OfflineRegions?.active)return validate(await OfflineRegions.buildArea(center,signal,new Set(seam==null?base.graph.nodes.map(n=>n[0]):[seam])));return cachedAdjacent(center,base,seam)||generate(center,signal,new Set(seam==null?base.graph.nodes.map(n=>n[0]):[seam]))
 }
 function savedAreas(){const saved=preparedRows(),ids=new Set(saved.map(r=>r.token));return [...saved,...cache().filter(r=>!ids.has(r.token))].flatMap(row=>{try{validate(row);return [{token:row.token,center:row.center,meters:row.meters,terrain:row.terrain||'flat',demBytes:Number.isFinite(row.demBytes)?row.demBytes:0,durable:ids.has(row.token),bytes:new TextEncoder().encode(JSON.stringify(row)).length,time:row.time}]}catch{return []}})}
 function removeSaved(token){for(const [name,key] of [['localStorage',PREPARED_KEY],['localStorage',PERSIST_KEY],['sessionStorage',KEY]])try{const store=globalThis[name],rows=JSON.parse(store?.getItem(key)||'[]');if(Array.isArray(rows))store.setItem(key,JSON.stringify(rows.filter(r=>r?.token!==token)))}catch{}if([...preparedRows(),...cache()].some(r=>r.token===token))throw Error('Nie można usunąć zapisanego obszaru.')}
 function refreshSaved(token,signal,force=true){const previous=load(token);return prepare(previous.center,signal,force)}
 window.GlobalAreas={generate,prepare,prepareNeighborhood,saveConnected,load,loadPrepared,build,bounds,runtime,adjacent,cachedAdjacent,validate,savedAreas,removeSaved,refreshSaved}
})();
