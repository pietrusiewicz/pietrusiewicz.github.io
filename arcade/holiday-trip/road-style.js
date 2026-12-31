"use strict";
/* Holiday Trip surface renderer: original Road Racer-inspired procedural materials.
   Surface/sidewalk/lane tags: © OpenStreetMap contributors, ODbL 1.0; source:
   https://api.openstreetmap.org/api/0.6/map?bbox=20.9955,56.5085,21.0105,56.5165
   Downloaded 2026-12-31; only tags for the existing 134 mapped road IDs. */
window.HolidayRoadStyle=(()=>{
 const surfaceMeta={"41244163":{"surface":"sett","sidewalk":"both"},"41244178":{"surface":"asphalt","lanes":"2","oneway":"no","sidewalk:left":"no","sidewalk:right":"separate"},"41244183":{"surface":"asphalt","sidewalk:both":"separate"},"41244192":{"surface":"asphalt","sidewalk:left":"yes","sidewalk:right":"separate"},"42766397":{"surface":"asphalt","sidewalk":"both"},"70535648":{"surface":"sett","lanes":"2","sidewalk:both":"separate","lit":"yes"},"75120395":{"surface":"sett","sidewalk":"left"},"75120397":{"surface":"asphalt","lanes":"1","oneway":"yes","sidewalk:left":"no","sidewalk:right":"separate"},"75120398":{"surface":"paving_stones"},"75127365":{"surface":"unhewn_cobblestone","sidewalk":"both"},"75127378":{"surface":"asphalt","lit":"yes"},"75229698":{"surface":"asphalt","oneway":"yes","sidewalk":"both"},"76345134":{"surface":"paving_stones"},"76345138":{"surface":"unhewn_cobblestone","oneway":"yes"},"130104579":{"surface":"asphalt","lanes":"2","sidewalk:both":"separate"},"177032994":{"surface":"asphalt","lanes":"2","oneway":"no","sidewalk:both":"separate"},"229925198":{"surface":"asphalt","oneway":"yes","sidewalk:both":"separate"},"229926874":{"surface":"asphalt","sidewalk:both":"separate"},"229928040":{"surface":"sett","sidewalk":"both"},"229928041":{"surface":"sett","sidewalk":"both"},"229928042":{"surface":"sett","sidewalk":"both"},"229928043":{"surface":"sett","sidewalk":"both"},"229928044":{"surface":"asphalt","sidewalk":"both"},"229928045":{"surface":"sett","sidewalk":"both"},"229937238":{"surface":"asphalt"},"289724027":{"surface":"compacted"},"360045995":{"surface":"asphalt","lanes":"2","sidewalk:left":"yes","sidewalk:right":"separate"},"360045997":{"surface":"unhewn_cobblestone","lanes":"1","oneway":"yes","sidewalk:left":"no","sidewalk:right":"separate"},"361154523":{"surface":"asphalt"},"361155758":{"surface":"asphalt"},"361440809":{"surface":"sett","sidewalk":"right"},"361440812":{"surface":"sett"},"361440815":{"surface":"sett","sidewalk":"both"},"362352159":{"surface":"asphalt"},"362431612":{"surface":"paving_stones"},"437451816":{"surface":"asphalt","lanes":"2","sidewalk:both":"separate"},"629068874":{"surface":"paving_stones"},"675264309":{"surface":"paving_stones","lit":"yes"},"675264311":{"surface":"paving_stones","lit":"yes"},"771030393":{"surface":"paving_stones"},"1116255652":{"surface":"asphalt","sidewalk":"both"},"1180201174":{"surface":"sett","sidewalk":"right"},"1180430860":{"surface":"asphalt","sidewalk":"right"},"1180583687":{"surface":"sett","sidewalk":"both"},"1181748939":{"surface":"paving_stones"},"1181770275":{"surface":"paving_stones"},"1181975669":{"surface":"paving_stones"},"1181975831":{"surface":"unhewn_cobblestone"},"1181975943":{"surface":"paving_stones"},"1181997274":{"surface":"asphalt"},"1182423488":{"surface":"asphalt","lanes":"2","sidewalk:both":"separate"},"1184048142":{"surface":"paving_stones"},"1185115923":{"surface":"paving_stones"},"1185191564":{"surface":"asphalt","lanes":"2","sidewalk":"both","lit":"yes"},"1185191685":{"surface":"asphalt","lanes":"2","sidewalk:left":"yes","sidewalk:right":"separate"},"1185191804":{"surface":"asphalt","lanes":"2"},"1185931716":{"surface":"paving_stones"},"1186703493":{"surface":"asphalt"},"1186703499":{"surface":"paving_stones"},"1189230945":{"surface":"paving_stones"},"1189363856":{"surface":"paving_stones"},"1189363857":{"surface":"paving_stones"},"1189363858":{"surface":"asphalt"},"1189363859":{"surface":"paving_stones"},"1190027235":{"surface":"paving_stones"},"1190179256":{"surface":"paving_stones"},"1207183210":{"surface":"asphalt","lanes":"1","oneway":"yes"},"1291802004":{"surface":"paving_stones"},"1291998319":{"surface":"asphalt"},"1302462282":{"surface":"asphalt","lanes":"2","sidewalk:left":"separate","sidewalk:right":"yes"},"1327197208":{"surface":"paving_stones"},"1327199041":{"surface":"paving_stones"},"1327199042":{"surface":"paving_stones"},"1327200295":{"surface":"paving_stones"},"1395719875":{"surface":"paving_stones","lit":"yes"},"1395719876":{"surface":"paving_stones","lit":"yes"},"1395719882":{"surface":"paving_stones","lit":"yes"},"1395719883":{"surface":"asphalt","oneway":"yes","sidewalk":"no"},"1395764349":{"surface":"paving_stones"},"1395764389":{"surface":"paving_stones"},"1395764400":{"surface":"paving_stones"},"1395938951":{"surface":"paving_stones"},"1402480971":{"surface":"paving_stones"},"1402480972":{"surface":"asphalt","lanes":"2","sidewalk:both":"separate"},"1402480973":{"surface":"paving_stones"},"1402480974":{"surface":"paving_stones"},"1408201414":{"surface":"asphalt","lanes":"2","sidewalk:both":"separate"},"1429905399":{"surface":"asphalt","lanes":"1","oneway":"yes","sidewalk:left":"no","sidewalk:right":"separate"},"1429905401":{"surface":"asphalt","lanes":"3","sidewalk:both":"separate"},"1429905402":{"surface":"asphalt","lanes":"1","oneway":"yes","sidewalk:both":"no"},"1429905407":{"surface":"asphalt","lanes":"2","oneway":"yes","sidewalk:left":"no","sidewalk:right":"separate"},"1429905408":{"surface":"asphalt","lanes":"1","oneway":"yes","sidewalk:left":"no","sidewalk:right":"separate","sidewalk:both":"no"},"1500160288":{"surface":"paving_stones"},"1536953958":{"surface":"paving_stones","lit":"yes"},"1536953959":{"surface":"paving_stones","lit":"yes"},"1539446713":{"surface":"sett","sidewalk":"both"},"1550171594":{"surface":"asphalt","lanes":"1","oneway":"yes"},"1550171595":{"surface":"asphalt","lanes":"1","oneway":"yes"},"1550171596":{"surface":"asphalt","lanes":"1","oneway":"yes"}};
 const major=new Set(["primary","secondary","tertiary"]);
 const foot=new Set(["footway","cycleway","path","pedestrian","steps","track"]);
 const palette={asphalt:[73,77,79],paving:[164,158,143],cobble:[111,110,105],gravel:[141,130,110],cycle:[149,120,106]};
 const textures=new Map();
 function metadata(road){return {...surfaceMeta[road.id],...(road.surface?{surface:road.surface}:{})};}
 function style(road){
  const tags=metadata(road),surface=tags.surface||"";
  let kind;
  if(surface==="asphalt"||surface==="concrete"||surface==="paved")kind="asphalt";
  else if(["sett","unhewn_cobblestone","cobblestone"].includes(surface))kind="cobble";
  else if(["paving_stones","concrete:plates","bricks"].includes(surface))kind="paving";
  else if(["compacted","fine_gravel","gravel","dirt","earth","ground","unpaved","sand"].includes(surface))kind="gravel";
  else kind=road.kind==="cycleway"?"cycle":road.kind==="path"||road.kind==="track"?"gravel":foot.has(road.kind)?"paving":"asphalt";
  const pedestrian=foot.has(road.kind),sidewalk=[];
  if(!pedestrian){
   const explicit=tags.sidewalk, both=tags["sidewalk:both"];
   for(const side of ["left","right"]){
    const value=tags["sidewalk:"+side]??both??explicit;
    if(value==="separate"||value==="no"||value==="none"||value==="opposite"||value==="left"&&side==="right"||value==="right"&&side==="left")continue;
    if(["yes","both",side].includes(value)||value===undefined&&(major.has(road.kind)||road.kind==="residential"))sidewalk.push(side);
   }
  }
  const lanes=Number(tags.lanes),oneway=["yes","1","-1"].includes(tags.oneway);
  return {kind,sidewalk,pedestrian,tagged:!!surface,paint:!pedestrian&&major.has(road.kind)&&kind==="asphalt"&&road.w>=5.8&&(!oneway||lanes>=2)&&!(Number.isFinite(lanes)&&lanes===1),lanes:Number.isFinite(lanes)&&lanes>=2&&lanes<=4?lanes:2};
 }
 function texture(kind){
  if(textures.has(kind))return textures.get(kind);
  const c=document.createElement("canvas"),n=512;c.width=c.height=n;const g=c.getContext("2d"),im=g.createImageData(n,n);
  let seed=8721;const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
  const coarse=Array.from({length:64},rand),fine=Array.from({length:1024},rand),base=palette[kind];
  function noise(x,z,grid,k){const u=x*k/n,v=z*k/n,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,blend=(a,b,t)=>a+(b-a)*t*t*(3-2*t),at=(x,z)=>grid[((z+k)%k)*k+(x+k)%k];return blend(blend(at(i,j),at(i+1,j),a),blend(at(i,j+1),at(i+1,j+1),a),b)-.5;}
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const patch=noise(x,y,coarse,8),grain=noise(x,y,fine,32),speck=rand()-.5;let d;
   if(kind==="asphalt"){d=patch*10+grain*14+speck*30;if(speck>.435)d+=18;}
   else if(kind==="paving"){d=patch*11+grain*8+speck*10;const row=Math.floor(y/32),sx=(x+16*(row%2))%32;if(y%32<2||sx<2)d-=32;}
   else if(kind==="cobble"){d=patch*20+grain*15+speck*15;const row=Math.floor(y/18),sx=(x+12*(row%2))%24;d+=((row*11+Math.floor((x+12*(row%2))/24)*7)%11-5)*1.6;if(y%18<2||sx<2)d-=35;}
   else if(kind==="gravel"){d=patch*23+grain*30+speck*38;if(speck>.39)d+=22;}
   else d=patch*12+grain*12+speck*22;
   const i=4*(y*n+x);for(let k=0;k<3;k++)im.data[i+k]=base[k]+d;im.data[i+3]=255;
  }
  g.putImageData(im,0,0);const map=new THREE.CanvasTexture(c);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;textures.set(kind,map);return map;
 }
 const key=p=>p[0]+","+p[1];
 function topology(roads){
  const junctions=new Map();
  for(const road of roads)if(!style(road).pedestrian)for(const [a,b] of road.s){for(const [p,q] of [[a,b],[b,a]]){let set=junctions.get(key(p));if(!set)junctions.set(key(p),set=new Set());set.add(key(q));}}
  return junctions;
 }
 function prepare(roads){
  const kinds=new Set();
  for(const road of roads){const s=style(road);kinds.add(s.kind);if(s.sidewalk.length)kinds.add("paving");}
  kinds.forEach(texture);
 }
 function render(scene,roads,junctions=topology(roads),terrain=null){
  const batches=new Map(),styles=roads.map(r=>[r,style(r)]);
  const degree=p=>junctions.get(key(p))?.size||0;
  function tri(kind,a,b,c,y){let batch=batches.get(kind);if(!batch)batches.set(kind,batch={pos:[],uv:[]});if(terrain){terrain.drapeTriangle(a,b,c,(...vs)=>{for(const [x,h,z] of vs){batch.pos.push(x,h+y,z);batch.uv.push(x/9,z/9);}});}else for(const [x,z] of [a,b,c]){batch.pos.push(x,y,z);batch.uv.push(x/9,z/9);}}
  function quad(kind,a,b,c,d,y){tri(kind,a,b,c,y);tri(kind,a,c,d,y);}
  function disk(kind,p,r,y){for(let i=0;i<16;i++){const a=i*Math.PI/8,b=(i+1)*Math.PI/8;tri(kind,p,[p[0]+Math.cos(b)*r,p[1]+Math.sin(b)*r],[p[0]+Math.cos(a)*r,p[1]+Math.sin(a)*r],y);}}
  const surfaceY={asphalt:.048,cobble:.052,paving:.056,gravel:.055,cycle:.057};
  let markedSegments=0,paintedPedestrianSegments=0,sidewalkSegments=0;
  for(const [road,s] of styles){
   const radius=road.w/2,y=surfaceY[s.kind];
   for(const [a,b] of road.s){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.02)continue;
    const fx=dx/len,fz=dz/len,nx=-fz,nz=fx;
    const p=(t,k)=>[a[0]+fx*t+nx*k,a[1]+fz*t+nz*k];
    function strip(kind,start,end,l,r,h){if(end-start>.02)quad(kind,p(start,l),p(start,r),p(end,r),p(end,l),h);}
    strip(s.kind,0,len,-radius,radius,y);disk(s.kind,a,radius,y);disk(s.kind,b,radius,y);
    // Mapped separate sidewalks are already individual OSM footway geometries.
    // Widths for inline sidewalks and the curb bands are explicitly illustrative.
    for(const side of s.sidewalk){
     const sign=side==="left"?-1:1,width=major.has(road.kind)?1.65:1.25,curb=.22;
     const start=degree(a)>2?Math.min(radius+width,len*.42):0,end=degree(b)>2?Math.max(len-radius-width,len*.58):len;
     const l=sign*radius,r=sign*(radius+curb),w=sign*(radius+curb+width);
     strip("curb",start,end,Math.min(l,r),Math.max(l,r),.071);
     strip("paving",start,end,Math.min(r,w),Math.max(r,w),.068);sidewalkSegments++;
    }
    // Draw visual lane marks only on sufficiently wide, major asphalt streets.
    // Stop before real graph junctions, dead ends, and narrow one-way streets.
    if(s.paint){
     const start=degree(a)!==2?radius+2:0,end=degree(b)!==2?len-radius-2:len;if(end-start<2.2)continue;
     markedSegments++;if(s.pedestrian)paintedPedestrianSegments++;
     const laneWidth=road.w/s.lanes;
     for(let k=1;k<s.lanes;k++){const off=-radius+laneWidth*k;for(let t=start;t<end-1;t+=8)strip("paint",t,Math.min(end,t+2.6),off-.065,off+.065,.085);}
     if(road.w>=7.0)for(const sign of [-1,1]){const off=sign*(radius-.25);strip("paint",start,end,off-.05,off+.05,.084);}
    }
   }
  }
  for(const [kind,batch] of batches){if(!batch.pos.length)continue;
   const g=new THREE.BufferGeometry();g.setAttribute("position",new THREE.Float32BufferAttribute(batch.pos,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(batch.uv,2));g.computeVertexNormals();g.computeBoundingSphere();
   const material=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,roughness:.96,color:kind==="curb"?0xaaa99e:kind==="paint"?0xf7edd0:0xffffff,map:palette[kind]?texture(kind):null});
   const mesh=new THREE.Mesh(g,material);mesh.name="Holiday Road Surface "+kind;scene.add(mesh);
  }
  const info={roads:roads.length,tagged:styles.filter(([,s])=>s.tagged).length,batches:batches.size,markedSegments,paintedPedestrianSegments,sidewalkSegments};
  scene.userData.holidayRoadStyle=info;return info;
 }
 return {metadata,style,topology,prepare,render};
})();
