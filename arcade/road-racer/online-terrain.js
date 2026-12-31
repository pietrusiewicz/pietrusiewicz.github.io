// Mapzen Terrarium tiles. Datum and projected world origin remain fixed across moving mosaics.
(function(){
 'use strict';
 const rad=Math.PI/180,size=256,step=40,near=2400,extent=6600,CACHE_TILES=8;
 const DEM_KEY='rr-dem-terrarium-v1',DEM_TTL=30*24*60*60*1000,DEM_MAX=12;
 async function persistent(url){
  try{const store=await caches.open(DEM_KEY),hit=await store.match(url);if(!hit)return null;const time=Number(hit.headers.get('x-rr-cached-at'));if(!time||Date.now()-time>DEM_TTL){await store.delete(url);return null}if(hit.headers.get('Content-Type')!=='image/png')return null;const blob=await hit.blob();if(blob.size>524288)return null;
   // Reinsert to update bounded LRU order without changing data expiry.
   try{await store.delete(url);await store.put(url,new Response(blob,{headers:{'Content-Type':'image/png','x-rr-cached-at':String(time)}}))}catch{}return blob
  }catch{return null}
 }
 async function retain(url,blob){
  try{const store=await caches.open(DEM_KEY);await store.delete(url);await store.put(url,new Response(blob,{headers:{'Content-Type':'image/png','x-rr-cached-at':String(Date.now())}}));const keys=await store.keys();for(const key of keys.slice(0,Math.max(0,keys.length-DEM_MAX)))await store.delete(key)}catch{/* Cache quota is not a map failure. */}
 }
 const tileURL=(z,x,y)=>{const n=2**z;return 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/'+z+'/'+((x+n)%n)+'/'+y+'.png'};
 async function read(z,x,y,signal,cacheOnly=false){
  const url=tileURL(z,x,y);
  let blob=await persistent(url),fresh=false;
  if(!blob){if(cacheOnly)throw Error('Brak przygotowanego kafla DEM.');if(typeof navigator!=='undefined'&&navigator.onLine===false)throw Error('Brak sieci i zapisanego kafla DEM.');const response=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'force-cache'});if(!response.ok||response.headers.get('Content-Type')!=='image/png')throw Error('DEM HTTP '+response.status);blob=await response.blob();fresh=true}
  if(blob.size>524288)throw Error('DEM size');const image=await createImageBitmap(blob,{colorSpaceConversion:'none'});
  try{if(image.width!==size||image.height!==size)throw Error('DEM dimensions');const c=document.createElement('canvas');c.width=c.height=size;const ctx=c.getContext('2d');ctx.drawImage(image,0,0);const rgba=ctx.getImageData(0,0,size,size).data;if(fresh)await retain(url,blob);return rgba}finally{image.close()}
 }
 async function prepare([,,lon,lat],signal){
  if(Math.abs(lat)>84.8)throw Error('Outside DEM coverage');const cos=Math.cos(lat*rad),zoom=Math.floor(Math.log2(40075017*cos/14500)),n=2**zoom,left=Math.round((lon/360+.5)*n)-1,top=Math.round((1-Math.asinh(Math.tan(lat*rad))/Math.PI)*n/2)-1;if(top<0||top+1>=n)throw Error('Outside DEM coverage');
  const abort=new AbortController(),cancel=()=>abort.abort(),timer=setTimeout(cancel,6000);signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();let bytes=0;try{for(let i=0;i<4;i++){abort.signal.throwIfAborted();const x=left+i%2,y=top+(i>>1);await read(zoom,x,y,abort.signal);const stored=await persistent(tileURL(zoom,x,y));if(!stored)throw Error('Kafel DEM nie został zapisany.');bytes+=stored.size}return bytes}finally{clearTimeout(timer);signal?.removeEventListener('abort',cancel);cancel()}
 }
 async function load([,,lon,lat],{cacheOnly=false}={}){
  if(Math.abs(lat)>84.8)throw Error('Outside DEM coverage');
  const cos=Math.cos(lat*rad),zoom=Math.floor(Math.log2(40075017*cos/14500)),n=2**zoom,k=111195*cos,cache=new Map();let datum=null,current=null,sceneMesh=null;
  const u=x=>((lon+x/k)/360+.5)*n,v=z=>(1-Math.asinh(Math.tan((lat-z/111195)*rad))/Math.PI)*n/2;
  async function mosaic(cx,cz,only=false){
   const left=Math.round(u(cx))-1,top=Math.round(v(cz))-1;if(top<0||top+1>=n)throw Error('Outside DEM coverage');
   const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),6000);
   try{
    const tiles=[];for(let i=0;i<4;i++){const x=left+i%2,y=top+(i>>1),key=x+':'+y;let rgba=cache.get(key);if(!rgba)rgba=await read(zoom,x,y,abort.signal,only);cache.delete(key);cache.set(key,rgba);while(cache.size>CACHE_TILES)cache.delete(cache.keys().next().value);tiles.push(rgba)}
    function pixel(i,j){const rgba=tiles[(i>>8)+2*(j>>8)],q=4*((i&255)+256*(j&255));if(rgba[q+3]!==255)throw Error('Missing DEM');return rgba[q]*256+rgba[q+1]+rgba[q+2]/256-32768}
    function elevation(x,z){const px=(u(x)-left)*size-.5,py=(v(z)-top)*size-.5;if(px<0||py<0||px>=511||py>=511)throw Error('Outside mosaic');const i=Math.floor(px),j=Math.floor(py),a=px-i,b=py-j;return (pixel(i,j)*(1-a)+pixel(i+1,j)*a)*(1-b)+(pixel(i,j+1)*(1-a)+pixel(i+1,j+1)*a)*b}
    if(datum===null)datum=elevation(0,0);
    const axis=[];for(let x=-extent;x<=extent;x+=x< -near||x>=near?100:step)axis.push(x);
    const values=[],positions=[],indices=[],uv=[],colors=[],width=axis.length;let min=Infinity,max=-Infinity;
    for(let j=0;j<width;j++)for(let i=0;i<width;i++){
     const x=cx+axis[i],z=cz+axis[j],h=elevation(x,z),q=j*width+i;min=Math.min(min,h);max=Math.max(max,h);
     if(Math.abs(axis[i])<=near&&Math.abs(axis[j])<=near)values.push(h-datum);
     positions.push(x,h-datum-.065,z);uv.push(x/9,z/9);if(i&&j)indices.push(q-width-1,q-1,q-width,q-1,q,q-width)
    }
    const count=near*2/step+1,grid=TerrainGrid.create({x0:cx-near,z0:cz-near,nx:count,nz:count,step,values});
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
    const normals=geometry.attributes.normal;for(let i=0;i<normals.count;i++){const h=positions[i*3+1]+datum,slope=1-normals.getY(i),rock=THREE.MathUtils.smoothstep(slope,.045,.25),shade=.78+.38*normals.getX(i)+.21*normals.getZ(i),tint=new THREE.Color(0x60834a).lerp(new THREE.Color(0x948b80),rock);tint.lerp(new THREE.Color(0x395d49),.46*THREE.MathUtils.smoothstep(h-datum,30,450)*(1-rock));tint.multiplyScalar(shade);colors.push(tint.r,tint.g,tint.b)}
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));return {grid,geometry,min,max,cx,cz};
   }finally{clearTimeout(timer);abort.abort()}
  }
  current=await mosaic(0,0,cacheOnly);
  function mount(scene,camera){camera.far=12500;camera.near=.32;camera.updateProjectionMatrix();scene.background.setHex(0xb5d8ed);scene.fog.color.copy(scene.background);const material=new THREE.MeshBasicMaterial({vertexColors:true,fog:false});material.onBeforeCompile=shader=>{shader.vertexShader='varying float rangeM;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nrangeM=length(mvPosition.xyz);');shader.fragmentShader='varying float rangeM;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight=mix(outgoingLight,vec3(.39,.58,.76),.67*smoothstep(220.,6900.,rangeM));
#include <opaque_fragment>`)};sceneMesh=new THREE.Mesh(current.geometry,material);scene.add(sceneMesh)}
  async function ensure(nodes,pose=null){
   // Current plus proposed roads, with margin for scenery. New anchor is aligned to the same global 40 m lattice.
   const xs=nodes.map(q=>(q[2]-lon)*k),zs=nodes.map(q=>(lat-q[3])*111195),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs),pad=320;
   if(minX>=current.cx-near+pad&&maxX<=current.cx+near-pad&&minZ>=current.cz-near+pad&&maxZ<=current.cz+near-pad)return false;
   if(maxX-minX>2*(near-pad)||maxZ-minZ>2*(near-pad))throw Error('Aktywne drogi poza wspólnym zakresem DEM.');
   const cx=Math.round((minX+maxX)/(2*step))*step,cz=Math.round((minZ+maxZ)/(2*step))*step;
   const next=await mosaic(cx,cz);const shared=nodes.find(q=>{const x=(q[2]-lon)*k,z=(lat-q[3])*111195;return Number.isFinite(current.grid.sample(x,z))&&Number.isFinite(next.grid.sample(x,z))});
   if(!shared){next.geometry.dispose();throw Error('Brak wspólnej wysokości DEM.');}const x=(shared[2]-lon)*k,z=(lat-shared[3])*111195;if(Math.abs(current.grid.sample(x,z)-next.grid.sample(x,z))>.002){next.geometry.dispose();throw Error('Niespójna wysokość DEM na łączeniu.');}
   if(pose){const a=current.grid.sample(pose.x,pose.z),b=next.grid.sample(pose.x,pose.z);if(!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a-b)>.002){next.geometry.dispose();throw Error('Brak ciągłej wysokości DEM pod samochodem.')}}
   const previous=current;current=next;if(sceneMesh)sceneMesh.geometry=next.geometry;previous.geometry.dispose();return true;
  }
  return {get grid(){return current.grid},get min(){return current.min},get max(){return current.max},get anchor(){return [current.cx,current.cz]},get cacheTiles(){return cache.size},datum,zoom,metresPerPixel:40075017*cos/(n*size),mount,ensure};
 }
 window.OnlineTerrain={load,prepare};
})();
