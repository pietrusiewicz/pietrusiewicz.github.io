/* Bounded online OSM sign layer. No routing/collision rules are changed. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.OnlineSigns=api;})(globalThis,()=>{
 const limit=48,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),valid=p=>Array.isArray(p)&&p.length===2&&Number.isFinite(p[0])&&Number.isFinite(p[1]);
 function speed(raw){const m=String(raw||'').trim().match(/^(\d{1,3})(?:\s*(mph|km\/h))?$/i);return m&&+m[1]>=5&&+m[1]<=140?{value:+m[1],unit:m[2]?.toLowerCase()==='mph'?'mph':'km/h'}:null;}
 function type(row){const t=String(row.traffic_sign||'').trim().toLowerCase(),h=row.highway;
  if(h==='stop'||['stop','pl:b-20','de:206','fr:ab4','us:r1-1'].includes(t))return {kind:'stop'};
  if(h==='give_way'||['give_way','yield','pl:a-7','de:205','fr:ab3a','us:r1-2'].includes(t))return {kind:'yield'};
  if(['no_entry','noentry','pl:b-2','de:267','fr:b1','us:r5-1'].includes(t))return {kind:'noentry'};
  if(['one_way','oneway','pl:d-3','de:220'].includes(t))return {kind:'oneway'};
  if(['keep_right','pl:c-9','de:222'].includes(t))return {kind:'keep_right'};
  if(['city_limit','pl:e-17a','pl:e-18a','de:310','de:311'].includes(t)||h==='city_limit')return {kind:'town',label:String(row.name||'').trim().slice(0,70),exit:['pl:e-18a','de:311'].includes(t)?true:['pl:e-17a','de:310'].includes(t)?false:null};
  const code=t.match(/^(?:pl:b-33|de:274|fr:b14|us:r2-1)\[(\d{1,3})\]$/),v=speed(row.maxspeed|| (code?code[1]+(t.startsWith('us:')?' mph':''):''));return v&&(t==='maxspeed'||code)?{kind:'speed',...v}:null;
 }
 function layout(net,metadata,project){
  const roads=[...net.roads],active=new Map([...net.nodes].map(n=>[n.id,n])),out=[],data=Array.isArray(metadata?.signs)?metadata.signs.slice(0,300):[],places=(Array.isArray(metadata?.places)?metadata.places.slice(0,300):[]).filter(r=>r&&Number.isSafeInteger(r.id)&&['city','town','village','hamlet'].includes(r.place)&&r.name&&Number.isFinite(r.lon)&&Number.isFinite(r.lat));
  const cellSize=80,cells=new Map();
  for(const e of roads)for(let i=Math.floor(Math.min(e.u.x,e.v.x)/cellSize);i<=Math.floor(Math.max(e.u.x,e.v.x)/cellSize);i++)for(let j=Math.floor(Math.min(e.u.z,e.v.z)/cellSize);j<=Math.floor(Math.max(e.u.z,e.v.z)/cellSize);j++){const k=i+':'+j;if(!cells.has(k))cells.set(k,new Set());cells.get(k).add(e);}
  const at=(e,t,side=0)=>({x:e.u.x+e.dx*t-e.dz*side,z:e.u.z+e.dz*t+e.dx*side});
  function near(p,r=18,filter=()=>true){let best=null;const seen=new Set();for(let x=Math.floor((p.x-r)/cellSize);x<=Math.floor((p.x+r)/cellSize);x++)for(let z=Math.floor((p.z-r)/cellSize);z<=Math.floor((p.z+r)/cellSize);z++)for(const e of cells.get(x+':'+z)||[]){if(seen.has(e)||!filter(e))continue;seen.add(e);const t=Math.max(0,Math.min(e.len,(p.x-e.u.x)*e.dx+(p.z-e.u.z)*e.dz)),q=at(e,t),gap=dist(p,q);if(gap<=r&&(!best||gap<best.gap))best={e,t,gap,q};}return best;}
  const point=coords=>{if(!valid(coords))return null;const p=project(coords);return valid(p)?{x:p[0],z:p[1]}:null;};
  const named=new Set();
  function mount(e,dir,t,meta,exact=null){
   if(out.length>=limit||!e||Math.abs(dir)!==1||!Number.isFinite(t))return false;
   const dx=e.dx*dir,dz=e.dz*dir,p=exact||at(e,Math.max(0,Math.min(e.len,t)),(net.lane+(meta.label?2.85:1.25))*dir);
   if(near(p,net.lane+.28)||out.some(s=>dist(s,p)<2.8))return false;
   const q={...meta,x:p.x,z:p.z,dx,dz,yaw:Math.atan2(-dx,-dz),edge:[e.u.id,e.v.id],way:meta.way||e.id};out.push(q);if(meta.label)named.add(meta.label);return true;
  }
  function nearCenter(name,p){const matches=places.filter(v=>String(v.name)===name).map(v=>point([v.lon,v.lat])).filter(Boolean).sort((a,b)=>dist(a,p)-dist(b,p));return matches[0]||null;}
  // Actual controls have priority. A point on a road is a control location,
  // not a surveyed pole: place it roadside, with explicit direction only.
  for(const row of data){if(!row||row.kind==='rule'||!Number.isSafeInteger(row.id))continue;const t=type(row),p=point([row.lon,row.lat]);if(!t||!p||t.kind==='town'&&!t.label)continue;
   const n=active.get(row.id),ways=Array.isArray(row.ways)?row.ways.slice(0,4):[],direction=String(row.direction||'').trim().toLowerCase();let e,dir,along,exact=null,placement='mapped-control-roadside';
   if(n){
    const allowed=n.edges.filter(e=>ways.includes(e.id));
    if(direction==='forward'||direction==='backward'){
     dir=direction==='forward'?1:-1;const incoming=allowed.filter(e=>dir===1?e.v.id===n.id:e.u.id===n.id);if(incoming.length===1){e=incoming[0];along=dir===1?e.len:0;}
    }else if(t.kind==='town'&&t.exit!==null){
     // A city-limit name plus a mapped place center can orient an entry/exit
     // label; no direction guessed for safety controls without a clear tag.
     const c=nearCenter(t.label,p);if(c&&n.edges.length===2){let best=null;for(const arm of n.edges){const travel=n===arm.v?1:-1,dx=arm.dx*travel,dz=arm.dz*travel,dot=(c.x-p.x)*dx+(c.z-p.z)*dz;if((t.exit?dot<0:dot>0)&&(!best||Math.abs(dot)>best.score))best={e:arm,dir:travel,score:Math.abs(dot)}}if(best&&best.score>10){e=best.e;dir=best.dir;along=dir===1?e.len:0;}}
    }
   }else if(/^[-+]?\d+(?:\.\d+)?$/.test(direction)){
    const angle=Number(direction)*Math.PI/180,tx=-Math.sin(angle),tz=Math.cos(angle),hit=near(p,15);if(hit&&hit.gap>net.lane+.28){const dot=hit.e.dx*tx+hit.e.dz*tz;if(Math.abs(dot)>.75){e=hit.e;dir=dot>0?1:-1;along=hit.t;exact=p;placement='mapped-pole';}}
   }
   if(!e&&t.kind==='town'){
    // True named city_limit point with uncertain facing: neutral place plaque
    // rather than fabricated entry/exit direction.
    const hit=near(p,22);if(hit){e=hit.e;dir=1;along=hit.t;t.kind='place';t.exit=null;placement='mapped-location-context';}
   }
   if(!e||!dir)continue;
   if(t.kind==='town'&&t.exit===null){const c=nearCenter(t.label,p),dx=e.dx*dir,dz=e.dz*dir;if(c&&Math.abs((c.x-p.x)*dx+(c.z-p.z)*dz)>10)t.exit=(c.x-p.x)*dx+(c.z-p.z)*dz<0;else{t.kind='place';placement='mapped-location-context'}}
   const lead=exact?0:Math.min(2,e.len*.2),pos=along-dir*lead;
   mount(e,dir,pos,{...t,id:'node:'+row.id,ref:row.id,source:'node',placement},exact);
  }
  // Actual one-way continuations are excluded by this Free Drive graph. Only
  // show the corresponding rule at aligned, connected terminal approaches.
  const rules=data.filter(r=>r?.kind==='rule'&&Number.isSafeInteger(r.way));
  for(const row of rules)for(const arm of Array.isArray(row.arms)?row.arms.slice(0,2):[]){if(!['oneway','noentry'].includes(arm.kind))continue;const n=active.get(arm.node),q=point(arm.p);if(!n||n.edges.length!==1||!q||active.has(arm.other))continue;const e=n.edges[0],dir=n===e.v?1:-1,dx=q.x-n.x,dz=q.z-n.z,len=Math.hypot(dx,dz);if(len<.1||(dx*dir*e.dx+dz*dir*e.dz)/len<.5)continue;const lead=Math.min(5,e.len*.4);mount(e,dir,dir===1?e.len-lead:lead,{kind:arm.kind,id:'rule:'+row.way+':'+arm.node,way:row.way,source:'oneway',placement:'rule-context'});}
  // Explicit numeric per-direction limits only. Group adjacent same-name
  // road fragments; no legal limits derived from road class or country.
  const byWay=new Map(rules.map(r=>[r.way,r])),groups=new Map();
  for(const e of roads){const rule=byWay.get(e.id);if(!rule||e.len<8)continue;for(const dir of [-1,1]){const v=speed(dir===1?rule.forward:rule.backward);if(!v)continue;const key=(e.name||e.id)+':'+v.value+':'+v.unit+':'+dir;if(!groups.has(key))groups.set(key,[]);groups.get(key).push({e,dir,v});}}
  for(const rows of groups.values()){if(out.length>=limit-6)break;rows.sort((a,b)=>dist(at(a.e,a.e.len/2),net.start)-dist(at(b.e,b.e.len/2),net.start));for(const {e,dir,v} of rows){let ok=false;for(const advance of [Math.min(11,e.len*.35),e.len*.5,Math.max(3,e.len-11)]){const t=dir===1?advance:e.len-advance,p=at(e,t,(net.lane+1.25)*dir);if(out.some(s=>s.kind==='speed'&&s.value===v.value&&s.unit===v.unit&&s.dx*e.dx*dir+s.dz*e.dz*dir>.8&&dist(p,s)<85))continue;if(mount(e,dir,t,{kind:'speed',...v,id:'speed:'+e.id+':'+dir,source:'maxspeed',placement:'rule-context'})){ok=true;break;}}if(ok)break;}}
  // Named actual places near connected roads, not town boundaries.
  for(const row of places){if(out.length>=limit)break;const label=String(row.name).trim().slice(0,70);if(!label||named.has(label))continue;const p=point([row.lon,row.lat]),hit=p&&near(p,60);if(!hit)continue;const e=hit.e,dir=hit.t>=e.len/2?1:-1,t=hit.t-dir*Math.min(9,e.len*.3);mount(e,dir,t,{kind:'place',label,id:'place:'+row.id,ref:row.id,source:'place',placement:'location-context'});}
  return out;
 }
 function create(T,scene,height,project,doc=document){
  let current=null,serial=0;
  function dispose(record){if(!record)return;scene.remove(record.root);record.geometry.forEach(x=>x.dispose());record.material.forEach(x=>x.dispose());record.texture.forEach(x=>x.dispose());}
  function replace(net,metadata){
   const signs=layout(net,metadata,project);if(!signs.length){dispose(current);current=null;serial++;return;}const root=new T.Group();root.name='OSM online signs';const geometry=new Set(),material=new Set(),texture=new Set(),groups=new Map(),board=new Map(),items=new Map();
   function meshGeo(g){geometry.add(g);return g}const plane=meshGeo(new T.PlaneGeometry(1,1)),pipe=meshGeo(new T.CylinderGeometry(.048,.048,1,7)),steel=new T.MeshLambertMaterial({color:0xb8bec0});material.add(steel);
   function boardFor(s){const key=s.kind+':'+(s.value||s.label||'')+':'+(s.unit||'')+':'+(s.exit||false);if(board.has(key))return board.get(key);const c=doc.createElement('canvas'),g=c.getContext('2d');let width=1.02,height=1.02;c.width=c.height=256;
    function circle(r,color){g.beginPath();g.arc(128,128,r,0,Math.PI*2);g.fillStyle=color;g.fill()}
    function poly(points,color){g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=color;g.fill()}
    function text(value,size,y,color='#fffdf4'){g.fillStyle=color;g.font='bold '+size+'px Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(value,c.width/2,y)}
    if(s.kind==='speed'&&s.unit==='km/h'){circle(121,'#faf4e9');circle(117,'#c71d29');circle(87,'#fffdf4');text(String(s.value),s.value>=100?76:100,131,'#1b2022')}
    else if(s.kind==='speed'){g.fillStyle='#fffdf4';g.fillRect(6,6,244,244);g.strokeStyle='#20262a';g.lineWidth=7;g.strokeRect(10,10,236,236);text('SPEED LIMIT',29,46,'#20262a');text(String(s.value),94,133,'#20262a');text('mph',35,220,'#20262a')}
    else if(s.kind==='stop'){const oct=r=>Array.from({length:8},(_,i)=>[128+r*Math.cos((i+.5)*Math.PI/4),128+r*Math.sin((i+.5)*Math.PI/4)]);poly(oct(126),'#fffdf4');poly(oct(119),'#bd1825');text('STOP',74,132)}
    else if(s.kind==='yield'){poly([[6,25],[250,25],[128,244]],'#fffdf4');poly([[11,30],[245,30],[128,238]],'#c71d29');poly([[51,54],[205,54],[128,198]],'#fffdf4')}
    else if(s.kind==='noentry'){circle(121,'#fffdf4');circle(117,'#c71d29');g.fillStyle='#fffdf4';g.fillRect(30,104,196,48)}
    else if(s.kind==='oneway'||s.kind==='keep_right'){if(s.kind==='oneway'){g.fillStyle='#fffdf4';g.fillRect(6,6,244,244);g.fillStyle='#19488b';g.fillRect(10,10,236,236)}else{circle(121,'#fffdf4');circle(117,'#19488b')}g.save();g.translate(128,128);if(s.kind==='keep_right')g.rotate(3*Math.PI/4);poly([[0,-91],[74,-15],[29,-15],[29,90],[-29,90],[-29,-15],[-74,-15]],'#fffdf4');g.restore()}
    else{g.font='bold 80px Arial';c.width=Math.max(275,Math.min(1000,Math.ceil(g.measureText(s.label).width+100)));c.height=150;width=c.width/150*.75;height=.75;g.fillStyle=s.kind==='place'?'#38564f':'#006747';g.fillRect(2,2,c.width-4,c.height-4);g.strokeStyle='#fffdf4';g.lineWidth=5;g.strokeRect(8,8,c.width-16,c.height-16);g.font='bold 80px Arial';const font=Math.min(75,Math.floor(80*(c.width-30)/Math.max(1,g.measureText(s.label).width)));text(s.label,font,s.kind==='place'?60:77);if(s.kind==='place')text('PUNKT NA MAPIE',26,119);if(s.kind==='town'&&s.exit){g.strokeStyle='#e62532';g.lineWidth=15;g.beginPath();g.moveTo(6,142);g.lineTo(c.width-6,8);g.stroke()}}
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;texture.add(tex);const mat=new T.MeshBasicMaterial({map:tex,alphaTest:.5,side:T.FrontSide});material.add(mat);const b={key,mat,width,height};board.set(key,b);return b;
   }
   function add(key,group,geo,mat,m){const k=group+':'+key;if(!items.has(k))items.set(k,{group,geo,mat,list:[]});items.get(k).list.push(m);}
   try{for(const s of signs){const key=Math.floor(s.x/95)+':'+Math.floor(s.z/95),b=boardFor(s),y=Number(height(s.x,s.z))||0,post=new T.Matrix4().makeScale(1,2.1,1).setPosition(s.x,y+1.05,s.z),m=new T.Matrix4().makeRotationY(s.yaw).scale(new T.Vector3(b.width,b.height,1)).setPosition(s.x-s.dx*.075,y+2.15,s.z-s.dz*.075);add('post',key,pipe,steel,post);add(b.key,key,plane,b.mat,m);}
    for(const {group,geo,mat,list} of items.values()){let g=groups.get(group);if(!g){g=new T.Group();root.add(g);groups.set(group,g);}const batch=new T.InstancedMesh(geo,mat,list.length);list.forEach((m,i)=>batch.setMatrixAt(i,m));batch.computeBoundingSphere();g.add(batch);}
    scene.add(root);const old=current;current={root,geometry,material,texture,signs,groups:[...groups.values()].map(g=>({g,b:new T.Box3().setFromObject(g)})),serial:++serial};dispose(old);
   }catch(e){dispose({root,geometry,material,texture});dispose(current);current=null;console.warn('OSM sign layer omitted',e.message);}
  }
  return {replace(net,metadata){try{replace(net,metadata)}catch(e){dispose(current);current=null;console.warn('OSM sign metadata omitted',e.message);}},update(p){for(const {g,b} of current?.groups||[])g.visible=b.distanceToPoint(p)<280;},snapshot(){return {serial:current?.serial||serial,signs:current?.signs||[],groups:current?.groups.length||0,textures:current?.texture.size||0,geometry:current?.geometry.size||0};},dispose(){dispose(current);current=null;}};
 }
 return {layout,create,type,speed};
});
