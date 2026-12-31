/* Lazy static map-pack reader. No Overpass, geocoding, or network fallback. */
(function(host){
 'use strict'
 const SCHEMA='rr-map-pack-v1',MAX_RAW=2000000,MAX_GZIP=600000,MAX_CHUNKS=256
 const layers=['segments','polygons','roundabouts','nodes']
 const fail=msg=>{throw Error(msg)}
 const validHash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)
 const int=Number.isSafeInteger
 const tile=(lon,lat,z)=>{
  const n=2**z,clamp=x=>Math.max(0,Math.min(n-1,x))
  return [clamp(Math.floor((lon+180)/360*n)),clamp(Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*n))]
 }
 const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
 const hash=async b=>hex(await host.crypto.subtle.digest('SHA-256',b))
 async function bounded(stream,cap){
  if(!stream)fail('Brak strumienia pliku mapy.')
  const read=stream.getReader(),pieces=[];let total=0
  try{
   for(;;){const {done,value}=await read.read();if(done)break
    total+=value.byteLength;if(total>cap){await read.cancel();fail('Plik mapy przekracza limit rozmiaru.')}
    pieces.push(value)
   }
  }finally{read.releaseLock()}
  const data=new Uint8Array(total);let offset=0
  for(const p of pieces){data.set(p,offset);offset+=p.byteLength}
  return data
 }
 function decode(bytes){return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}
 function coord(x,y){return int(x)&&int(y)&&Math.abs(x)<=180e7&&Math.abs(y)<=85.05112878e7}
 function tag(t){return t&&typeof t==='object'&&!Array.isArray(t)&&Object.keys(t).length<=64&&Object.values(t).every(v=>typeof v==='string'&&v.length<=512)}
 function validateManifest(m){
  if(!m||m.schema!==SCHEMA||!int(m.zoom)||m.zoom<10||m.zoom>18||!Array.isArray(m.coverage)||m.coverage.length!==4||!m.coverage.every(Number.isFinite)||m.coverage[0]>=m.coverage[2]||m.coverage[1]>=m.coverage[3]||!m.dataset||m.dataset.license!=='ODbL-1.0'||!validHash(m.dataset.sha256)||typeof m.dataset.timestamp!=='string'||!m.chunks||typeof m.chunks!=='object')fail('Niepoprawny manifest lokalnej mapy.')
  const entries=Object.entries(m.chunks)
  if(!entries.length||entries.length>MAX_CHUNKS)fail('Niepoprawna liczba kafli.')
  for(const [key,c] of entries){
   if(!new RegExp('^'+m.zoom+'/\\d+/\\d+$').test(key)||!c||c.path!=='tiles/'+key+'.json.gz'||!int(c.bytes)||c.bytes<1||c.bytes>MAX_GZIP||!int(c.rawBytes)||c.rawBytes<1||c.rawBytes>MAX_RAW||!validHash(c.sha256)||!validHash(c.rawSha256)||!c.counts||!layers.every(k=>int(c.counts[k])&&c.counts[k]>=0))fail('Niepoprawny opis kafla.')
  }
  return m
 }
 function validateChunk(c,key,info){
  if(c?.schema!==SCHEMA||c.tile!==key||!layers.every(k=>Array.isArray(c[k])&&c[k].length===info.counts[k]))fail('Uszkodzony kafel.')
  for(const s of c.segments)if(!Array.isArray(s)||s.length!==9||!s.slice(0,4).every(int)||s[1]<0||s[2]===s[3]||!coord(s[4],s[5])||!coord(s[6],s[7])||!tag(s[8]))fail('Uszkodzony odcinek OSM.')
  for(const p of [...c.polygons,...c.roundabouts]){
   if(!Array.isArray(p)||p.length!==4||!int(p[0])||!Array.isArray(p[1])||!p[1].every(int)||!Array.isArray(p[2])||p[1].length*2!==p[2].length||p[1].length<2||p[1].length>10000||!tag(p[3]))fail('Uszkodzony obrys OSM.')
   for(let i=0;i<p[2].length;i+=2)if(!coord(p[2][i],p[2][i+1]))fail('Uszkodzona geometria OSM.')
  }
  for(const n of c.nodes)if(!Array.isArray(n)||n.length!==4||!int(n[0])||!coord(n[1],n[2])||!tag(n[3]))fail('Uszkodzony węzeł OSM.')
  return c
 }
 const objectPoint=(x,y)=>({lon:x/1e7,lat:y/1e7})
 const asWay=p=>({type:'way',id:p[0],nodes:p[1],geometry:p[1].map((_,i)=>objectPoint(p[2][2*i],p[2][2*i+1])),tags:p[3]})
 function merge(chunks,bounds){
  const [south,west,north,east]=bounds
  const contains=(x,y)=>x/1e7>=west&&x/1e7<=east&&y/1e7>=south&&y/1e7<=north
  const seen=new Map(),segments=[],polygons=[],roundabouts=[],nodes=[]
  function unique(key,record,arr){
   const signature=JSON.stringify(record),old=seen.get(key)
   if(old!==undefined){if(old!==signature)fail('Niespójne dane na styku kafli.');return}
   seen.set(key,signature);arr.push(record)
  }
  for(const c of chunks){
   for(const s of c.segments)if(contains(s[4],s[5])&&contains(s[6],s[7]))unique('s:'+s[0]+':'+s[1],s,segments)
   for(const p of c.polygons)if(p[1].every((_,i)=>contains(p[2][2*i],p[2][2*i+1])))unique('p:'+p[0],p,polygons)
   for(const p of c.roundabouts)if(p[1].some((_,i)=>contains(p[2][2*i],p[2][2*i+1])))unique('r:'+p[0],p,roundabouts)
   for(const n of c.nodes)if(contains(n[1],n[2]))unique('n:'+n[0],n,nodes)
  }
  segments.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const elements=[];let last=null,way=null
  for(const s of segments){
   // Concatenate only original contiguous OSM ordinals and exact endpoints.
   if(last&&s[0]===last[0]&&s[1]===last[1]+1&&s[2]===last[3]&&s[4]===last[6]&&s[5]===last[7]&&JSON.stringify(s[8])===JSON.stringify(last[8])){
    way.nodes.push(s[3]);way.geometry.push(objectPoint(s[6],s[7]))
   }else{
    way={type:'way',id:s[0],nodes:[s[2],s[3]],geometry:[objectPoint(s[4],s[5]),objectPoint(s[6],s[7])],tags:s[8]};elements.push(way)
   }
   last=s
  }
  for(const p of [...polygons,...roundabouts])elements.push(asWay(p))
  for(const n of nodes)elements.push({type:'node',id:n[0],lon:n[1]/1e7,lat:n[2]/1e7,tags:n[3]})
  if(elements.length>3000)fail('Zbyt wiele danych dla obecnego dekodera Free Drive; wybierz mniejszy obszar.')
  return elements
 }
 async function open(manifestUrl,options={}){
  const url=new URL(manifestUrl,host.location?.href)
  if(!['http:','https:'].includes(url.protocol)||host.location&&url.origin!==host.location.origin||url.username||url.password)fail('Paczka mapy musi pochodzić z tej samej strony.')
  const request=options.fetchImpl||host.fetch.bind(host),stats={requests:0,bytes:0,cacheHits:0}
  async function get(target,cap,signal){
   stats.requests++
   const response=await request(target,{signal,credentials:'omit',mode:'same-origin',redirect:'error'})
   if(!response.ok)fail('Brak pliku lokalnej paczki mapy (HTTP '+response.status+').')
   const data=await bounded(response.body,cap);stats.bytes+=data.byteLength;return data
  }
  const manifest=validateManifest(decode(await get(url,500000,options.signal))),cache=new Map()
  async function chunk(key,signal){
   if(cache.has(key)){stats.cacheHits++;const v=cache.get(key);cache.delete(key);cache.set(key,v);return v}
   const info=manifest.chunks[key];if(!info)fail('Brak pobranego kafla: '+key)
   const result=(async()=>{
    let bytes=await get(new URL(info.path,url),MAX_RAW,signal)
    if(bytes[0]===0x1f&&bytes[1]===0x8b){
     if(bytes.byteLength!==info.bytes||await hash(bytes)!==info.sha256)fail('Suma kontrolna kafla jest niezgodna.')
     bytes=await bounded(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),MAX_RAW)
    }
    // Static hosts may transparently apply Content-Encoding. Verify raw data
    // either way before exposing any geometry to the game.
    if(bytes.byteLength!==info.rawBytes||await hash(bytes)!==info.rawSha256)fail('Suma kontrolna danych mapy jest niezgodna.')
    return validateChunk(decode(bytes),key,info)
   })()
   cache.set(key,result);while(cache.size>8)cache.delete(cache.keys().next().value)
   try{return await result}catch(e){cache.delete(key);throw e}
  }
  function keysFor(b){
   if(!Array.isArray(b)||b.length!==4||!b.every(Number.isFinite))fail('Niepoprawne granice.')
   const [south,west,north,east]=b,[w,s,e,n]=manifest.coverage
   if(south>=north||west>=east||south<s-1e-9||west<w-1e-9||north>n+1e-9||east>e+1e-9)fail('Poza pobraną paczką mapy; brak zapytania do Overpass.')
   const [x0,y0]=tile(Math.max(w,west)+1e-10,Math.min(n,north)-1e-10,manifest.zoom)
   // Include the canonical tile of a node exactly on an interior
   // south/east edge; only nudge at the outer prepared coverage edge.
   const [x1,y1]=tile(east>=e-1e-9?e-1e-10:east,south<=s+1e-9?s+1e-10:south,manifest.zoom)
   const keys=[]
   for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
    const key=manifest.zoom+'/'+x+'/'+y
    if(!manifest.chunks[key])fail('Brak pobranego kafla: '+key)
    keys.push(key)
   }
   if(!keys.length||keys.length>16)fail('Obszar przekracza limit jednego odczytu (16 kafli).')
   return keys
  }
  async function elements(b,signal){
   // Sequential bounded reads; no prefetch outside selected visible region.
   const chunks=[];for(const key of keysFor(b))chunks.push(await chunk(key,signal))
   return merge(chunks,b)
  }
  async function buildArea(center,signal,connect=null,decoder=host.GlobalAreas){
   if(!decoder?.bounds||!decoder?.build)fail('Brak dekodera Free Drive.')
   return decoder.build(await elements(decoder.bounds(center),signal),center,connect)
  }
  return {manifest,keysFor,elements,buildArea,stats:()=>({...stats,cached:cache.size})}
 }
 const api={open,merge,tile}
 if(typeof module==='object')module.exports=api
 else host.LocalMapPacks=api
})(globalThis);
