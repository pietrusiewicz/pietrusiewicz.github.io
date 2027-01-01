// Original compact three-door hatchback. Forward is -Z; +Z is the rear.
const roam=freeGraph?createFreeDrive(freeGraph):null
const car=new T.Group();scene.add(car)
const bodyColor=0xb9242d,black=0x202426,trim=0x313638,glass=0x253b4c
const glossy=[]
const paint=new T.MeshPhongMaterial({color:bodyColor,shininess:64,specular:0x5c4c50,side:T.DoubleSide})
const windowGlass=new T.MeshPhongMaterial({color:glass,shininess:85,specular:0x72838a,side:T.DoubleSide})
function part(x,y,z,w,h,d,color,geo=shapes.box,parent=car){const m=mesh(geo,{color},parent);m.position.set(x,y,z);m.scale.set(w,h,d);return m}
function surface(geo,material,parent=car){const m=new T.Mesh(geo,material);parent.add(m);glossy.push(m);return m}
const optics=(color,shine=75)=>new T.MeshPhongMaterial({color,shininess:shine,specular:0xb5bfc2,side:T.DoubleSide})
// Closed loft: smooth normals shared across a curved perimeter and longitudinal
// sections, rather than a stack of flat panels. Paint and glass split only their
// indices so identical normals make the roof and windscreen meet flush.
function smoothShell(rings,around=32,sub=2,rearCap=false){
  const sections=rings.map(r=>{const c=new T.CatmullRomCurve3(r.map(p=>new V(...p)),true,'centripetal');return Array.from({length:around},(_,j)=>c.getPoint(j/around))})
  const tracks=Array.from({length:around},(_,j)=>new T.CatmullRomCurve3(sections.map(r=>r[j]),false,'centripetal'))
  const steps=(rings.length-1)*sub,pos=[],idx=[]
  for(let i=0;i<=steps;i++)for(const c of tracks)pos.push(...c.getPoint(i/steps).toArray())
  for(let i=1;i<=steps;i++)for(let j=0;j<around;j++){const a=(i-1)*around+j,b=(i-1)*around+(j+1)%around;idx.push(a,b+around,a+around,a,b,b+around)}
  // Rounded cap fan meets the end perimeter, including tapered wrap-around nose.
  for(const end of [false,true]){const first=end?steps*around:0,center=new V();for(let j=0;j<around;j++)center.add(new V().fromArray(pos,(first+j)*3));center.multiplyScalar(1/around);let ring=first;if(end&&rearCap){center.z=2.13;for(let layer=1;layer<=5;layer++){const next=pos.length/3,ratio=layer/6;for(let j=0;j<around;j++){const outer=new V().fromArray(pos,(first+j)*3),p=outer.clone().lerp(center,ratio);p.z=Math.min(2.13,p.z+.022*Math.sin(Math.PI*ratio));pos.push(...p.toArray())}for(let j=0;j<around;j++){const a=ring+j,b=ring+(j+1)%around,c=next+j,d=next+(j+1)%around;idx.push(a,b,d,a,d,c)}ring=next}}const k=pos.length/3;pos.push(...center.toArray());for(let j=0;j<around;j++){const a=ring+j,b=ring+(j+1)%around;idx.push(k,end?a:b,end?b:a)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g
}
function bodyRing(z,w,h,b,arch=true){
  const dz=Math.min(Math.abs(z+1.34),Math.abs(z-1.37)),cut=arch&&dz<.395?.36+Math.sqrt(.395**2-dz*dz):b;
  const side=[[0,b],[w*.66,b],[w*.82,Math.max(b+.018,cut-.16)],[w*.94,Math.max(b+.082,cut-.04)],[w,Math.max(b+.155,cut)],
   [w*.995,Math.max(b+.30,cut+.015)],[w*.975,Math.max(h-.19,cut+.028)],[w*.93,h-.104],[w*.84,h-.045],[w*.69,h-.005],[w*.43,h+.027],[0,h+.047]];
  const front=z<-1.72?.17*T.MathUtils.smoothstep(-z,1.72,2.13):0,rear=z>1.78?.16*T.MathUtils.smoothstep(z,1.78,2.13):0;
  return side.concat(side.slice(1,-1).reverse().map(([x,y])=>[-x,y])).map(([x,y])=>[x,y,z+(front-rear)*(Math.abs(x)/w)**2])
}
const shellSections=[[-2.13,.77,.744,.262],[-2.08,.82,.778,.253],[-1.99,.89,.825,.29],[-1.87,.95,.884,.28],[-1.74,.976,.925,.28],[-1.62,.994,.945,.28],[-1.48,1.006,.967,.28],[-1.34,1.008,.985,.28],[-1.20,1.000,.999,.28],[-1.06,.986,1.009,.28],[-.945,.975,1.016,.28],[-.55,.968,1.025,.28],[.35,.965,1.031,.28],[.975,.986,1.034,.28],[1.105,1.000,1.035,.28],[1.24,1.007,1.031,.28],[1.37,1.010,1.024,.28],[1.51,1.005,1.011,.28],[1.65,.993,.999,.28],[1.78,.975,1.008,.285],[1.93,.949,1.012,.285],[2.075,.902,.995,.30],[2.13,.835,.965,.325]];
const bodyGeometry=smoothShell(shellSections.map(r=>bodyRing(...r)),40,3,true)
// The painted rear bumper is a subset of the continuous body surface, not a
// second intersecting shell. Keep a separate vertex buffer for deformation.
const bodyIndices=[],bumperIndices=[],valanceIndices=[],pos=[...bodyGeometry.attributes.position.array],norm=[...bodyGeometry.attributes.normal.array];
function clipRear(poly,axis,limit,greater){
 const pass=i=>greater?pos[i*3+axis]>=limit:pos[i*3+axis]<=limit,out=[];
 for(let j=0;j<poly.length;j++){const a=poly[j],b=poly[(j+1)%poly.length],pa=pass(a),pb=pass(b);if(pa)out.push(a);if(pa!==pb){const r=(limit-pos[a*3+axis])/(pos[b*3+axis]-pos[a*3+axis]),k=pos.length/3;for(let d=0;d<3;d++){pos.push(T.MathUtils.lerp(pos[a*3+d],pos[b*3+d],r));norm.push(T.MathUtils.lerp(norm[a*3+d],norm[b*3+d],r))}out.push(k)}}return out
}
function triangleFan(poly,indices){for(let j=1;j<poly.length-1;j++)indices.push(poly[0],poly[j],poly[j+1])}
for(let i=0;i<bodyGeometry.index.count;i+=3){const ids=[bodyGeometry.index.getX(i),bodyGeometry.index.getX(i+1),bodyGeometry.index.getX(i+2)],z=ids.reduce((v,j)=>v+pos[j*3+2],0)/3,y=ids.reduce((v,j)=>v+pos[j*3+1],0)/3;
 if(z<=1.77||y>=.56){bodyIndices.push(...ids);continue}
 const ahead=clipRear(ids,2,1.90,false),back=clipRear(ids,2,1.90,true);triangleFan(ahead,bumperIndices);triangleFan(clipRear(back,1,.387,true),bumperIndices);triangleFan(clipRear(back,1,.387,false),valanceIndices)
}
const bp=new T.Float32BufferAttribute(pos,3);bodyGeometry.setAttribute('position',bp);bodyGeometry.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
function bodySubset(indices,material,independent=false){const g=new T.BufferGeometry();g.setAttribute('position',independent?bp.clone():bp);g.setAttribute('normal',independent?bodyGeometry.attributes.normal.clone():bodyGeometry.attributes.normal);g.setIndex(indices);return surface(g,material)}
const shell=bodySubset(bodyIndices,paint),bumper=bodySubset([...bumperIndices,...valanceIndices],[paint.clone(),new T.MeshPhongMaterial({color:0x25282b,shininess:22,side:T.DoubleSide})],true);bumper.geometry.addGroup(0,bumperIndices.length,0);bumper.geometry.addGroup(bumperIndices.length,valanceIndices.length,1);bodyGeometry.dispose()
// One smoothly curved greenhouse. Its roof and A/C pillars share the glass
// vertices and normals; these aren't extra box beams over a glass trapezoid.
function cabinRing(z,w,h){const b=1.006,q=h-b;const s=[[0,b],[w*.73,b],[w,b],[w*.994,b+q*.17],[w*.955,b+q*.40],[w*.895,b+q*.66],[w*.805,b+q*.84],[w*.665,h+.001],[w*.43,h+.019],[0,h+.025]];return s.concat(s.slice(1,-1).reverse().map(([x,y])=>[-x,y])).map(([x,y])=>[x,y,z])}
const canopy=smoothShell([cabinRing(-1.18,.79,1.026),cabinRing(-1.00,.79,1.185),cabinRing(-.77,.781,1.414),cabinRing(-.54,.772,1.599),cabinRing(-.34,.765,1.696),cabinRing(-.07,.763,1.735),cabinRing(.28,.764,1.735),cabinRing(.61,.773,1.704),cabinRing(.86,.786,1.700),cabinRing(1.075,.795,1.682),cabinRing(1.30,.805,1.625),cabinRing(1.65,.805,1.474),cabinRing(1.96,.745,1.025)],36,3)
const painted=[],glazed=[],pillars=[],roofPos=canopy.attributes.position;
// Classify full parametric quads, never individual triangles: clean window
// borders follow the longitudinal/perimeter grid instead of serrated masks.
const around=36,steps=36,main=steps*around*6;
for(let i=0;i<canopy.index.count;i+=6){const n=Math.min(6,canopy.index.count-i),ids=Array.from({length:n},(_,k)=>canopy.index.getX(i+k));let kind=painted;
 if(i<main){const cell=i/6,row=Math.floor(cell/around),j=cell%around,side=j>=4&&j<=13||j>=22&&j<=31,top=j>=13&&j<=22;
  const roofTop=row>=9&&row<29&&top;
  const aPillar=row<9&&((j>=11&&j<=13)||(j>=22&&j<=24)||row<2&&side);
  const cPillar=row>=30&&side;const rearSeal=row>=30&&((j===14||j===21)||(row===30&&top));
  const lower=j<4||j>31;
  const bPillar=row===19&&side;
  kind=bPillar||rearSeal?pillars:roofTop||aPillar||cPillar||lower?painted:glazed;
 }
 kind.push(...ids)
}
function shareSurface(indices,material){const g=new T.BufferGeometry();g.setAttribute('position',canopy.attributes.position);g.setAttribute('normal',canopy.attributes.normal);g.setIndex(indices);return surface(g,material)}
const roof=shareSurface(painted,paint),windows=shareSurface(glazed,windowGlass),windowPillars=shareSurface(pillars,new T.MeshPhongMaterial({color:0x1b252a,shininess:35,specular:0x464e52,side:T.DoubleSide}));canopy.dispose()
const oval=new T.SphereGeometry(.5,16,8),shade=part(0,.034,0,2.44,.006,4.52,0x151b18,new T.CylinderGeometry(.5,.5,1,36));shade.material.transparent=true;shade.material.opacity=.35;
car.updateMatrixWorld(true)
// Sample real curved skin by ray, so headlamps, grille, side strips and hatch
// seams follow the shell exactly. No separate protruding white spheres.
const ray=new T.Raycaster(),front=[shell],rear=[shell,bumper],cabin=[roof,windows,windowPillars];
function skinPoint(a,b,mode,targets,offset=.003){
 let origin,dir;if(mode==='front'){origin=new V(a,b,-4);dir=new V(0,0,1)}else if(mode==='rear'){origin=new V(a,b,4);dir=new V(0,0,-1)}else if(mode==='top'){origin=new V(a,3,b);dir=new V(0,-1,0)}else{const s=mode==='left'?-1:1;origin=new V(s*3,b,a);dir=new V(-s,0,0)}
 ray.set(origin,dir);const hit=ray.intersectObjects(targets,false)[0];if(!hit)return null;const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);if(normal.dot(dir)>0)normal.negate();return hit.point.clone().addScaledVector(normal,offset+.015).addScaledVector(dir,-.006)
}
function patch(points,mode,targets,material,offset=.007,segments=20){
 const contour=new T.CatmullRomCurve3(points.map(([a,b])=>new V(a,b,0)),true,'centripetal'),center=points.reduce((p,[a,b])=>p.add(new V(a,b,0)),new V()).multiplyScalar(1/points.length),q=skinPoint(center.x,center.y,mode,targets,offset);if(!q)return null;
 const layers=mode==='rear'||mode==='front'?6:segments>=18?4:2,pos=q.toArray(),idx=[],xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),minX=Math.min(...xs),minY=Math.min(...ys),width=Math.max(...xs)-minX,height=Math.max(...ys)-minY,uv=[(center.x-minX)/width,(center.y-minY)/height];for(let i=1;i<=layers;i++)for(let j=0;j<segments;j++){let v=center.clone().lerp(contour.getPoint(j/segments),i/layers),p=skinPoint(v.x,v.y,mode,targets,offset);if(!p){v.lerp(center,.12);p=skinPoint(v.x,v.y,mode,targets,offset)}pos.push(...(p||q).toArray());uv.push((v.x-minX)/width,(v.y-minY)/height)}
 for(let j=0;j<segments;j++)idx.push(0,1+j,1+(j+1)%segments);
 for(let i=1;i<layers;i++)for(let j=0;j<segments;j++){const a=1+(i-1)*segments+j,b=1+(i-1)*segments+(j+1)%segments;idx.push(a,b,b+segments,a,b+segments,a+segments)}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();return surface(geo,material)
}
// Original procedural lens artwork, UV-mapped onto a single continuous curved
// patch. Round optical elements are part of the lens, never raised objects.
function panelMaterial(points,kind,circles=[]){
 if(typeof document==='undefined')return optics(kind==='grille'?0x202426:0x727d80,65)
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),minX=Math.min(...xs),minY=Math.min(...ys),w=Math.max(...xs)-minX,h=Math.max(...ys)-minY;
 const W=256,H=128,make=()=>{const c=document.createElement('canvas');c.width=W;c.height=H;return c};
 const c=make(),g=c.getContext('2d'),coord=(x,y)=>[(x-minX)/w*W,(1-(y-minY)/h)*H];
 if(kind==='grille'||kind==='lower'){
  const grad=g.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#1c2529');grad.addColorStop(.55,'#11191c');grad.addColorStop(1,'#2c3638');g.fillStyle=grad;g.fillRect(0,0,W,H);
  g.strokeStyle='#5e686b';g.lineWidth=3;if(kind==='grille')for(let x=22;x<W-20;x+=26){g.beginPath();g.moveTo(x,18);g.lineTo(x,H-17);g.stroke()}else for(let y=30;y<H-15;y+=29){g.beginPath();g.moveTo(18,y);g.lineTo(W-18,y);g.stroke()}
  if(kind==='grille'){g.fillStyle='#a9232a';g.fillRect(W/2-3,9,6,H-18)}
 }else{
  const grad=g.createLinearGradient(0,0,0,H);grad.addColorStop(0,'#b3c0c6');grad.addColorStop(.22,'#85969d');grad.addColorStop(.58,'#414f57');grad.addColorStop(1,'#7c898c');g.fillStyle=grad;g.fillRect(0,0,W,H);
  g.fillStyle='#c8d3d5';g.fillRect(0,9,W,3);
  for(const [x,y,r,color] of circles){const [u,v]=coord(x,y),rx=r/w*W,ry=r/h*H;g.save();g.translate(u,v);g.scale(rx,ry);g.beginPath();g.arc(0,0,1.08,0,Math.PI*2);g.fillStyle='#20272d';g.fill();g.beginPath();g.arc(0,0,.92,0,Math.PI*2);const rg=g.createRadialGradient(-.2,-.25,.04,0,0,.98);rg.addColorStop(0,'#f1f3ea');rg.addColorStop(.3,color);rg.addColorStop(.79,color);rg.addColorStop(1,'#465259');g.fillStyle=rg;g.fill();g.strokeStyle='#afb9bc';g.lineWidth=.07;g.stroke();g.beginPath();g.arc(-.20,-.26,.24,0,Math.PI*2);g.fillStyle='#d9e3e5';g.globalAlpha=.6;g.fill();g.restore()}
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;const m=new T.MeshPhongMaterial({map,color:0xffffff,shininess:85,specular:0x69767b,side:T.DoubleSide});
 if(kind==='rear'){
  const em=make(),e=em.getContext('2d');e.fillStyle='#000';e.fillRect(0,0,W,H);for(const [x,y,r,color,red] of circles)if(red){const [u,v]=coord(x,y);e.save();e.translate(u,v);e.scale(r/w*W,r/h*H);e.beginPath();e.arc(0,0,.82,0,Math.PI*2);e.fillStyle='#fff';e.fill();e.restore()};m.emissiveMap=new T.CanvasTexture(em);m.emissive.setHex(0x460d08)
 }return m
}
function ellipse(a,b,rx,ry){return Array.from({length:12},(_,i)=>[a+rx*Math.cos(i*Math.PI/6),b+ry*Math.sin(i*Math.PI/6)])}
function stroke(points,mode,targets,color,r=.006,offset=.006){const pos=[];for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],n=Math.max(2,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.10));for(let j=i===1?0:1;j<=n;j++){const v=skinPoint(T.MathUtils.lerp(a[0],b[0],j/n),T.MathUtils.lerp(a[1],b[1],j/n),mode,targets,offset);if(v)pos.push(v)}}if(pos.length<2)return;const c=new T.CatmullRomCurve3(pos);return surface(new T.TubeGeometry(c,Math.max(4,pos.length),r,5,false),optics(color,35))}
const darkOptic=optics(0x18232a),lens=optics(0x727d80,125),rimLight=optics(0xa6b2b4,105),reflector=optics(0x535f65,115),amber=optics(0xb17a3b,90),rubber=optics(trim,16),seam=0x701f25;
for(const side of [-1,1]){
 const mirror=p=>p.map(([x,y])=>[x*side,y]);
 // Swept sculpted front optics: a single lens in the fender with inset discs.
 const frontOuter=mirror([[.30,.675],[.38,.814],[.66,.865],[.86,.839],[.90,.770],[.78,.697],[.53,.674]]),frontLens=mirror([[.316,.687],[.398,.801],[.66,.850],[.847,.827],[.885,.772],[.774,.709],[.53,.687]]);
 patch(frontOuter,'front',front,darkOptic,.006,30)
 patch(frontLens,'front',front,panelMaterial(frontLens,'front',[[side*.49,.737,.061,'#9babb0'],[side*.67,.761,.063,'#b1bfc3'],[side*.805,.778,.030,'#b27836'] ]),.012,30)
 const mode=side<0?'left':'right';
 // Single long front door, fixed rear quarter glass, slim trim and a silver handle.
 stroke([[-.95,.95],[-.91,.73],[-.82,.39]],mode,[shell],seam,.004,.004);stroke([[.39,.99],[.44,.72],[.48,.37]],mode,[shell],seam,.004,.004);
 stroke([[-.88,.548],[-.40,.552],[.1,.555],[.6,.557],[1.05,.555]],mode,[shell],trim,.022,.015)
 patch(ellipse(.23,.82,.11,.026),mode,[shell],optics(0xbec5c8,75),.012,16);if(side===1){const filler=ellipse(1.05,.86,.084,.085);stroke([...filler,filler[0]],mode,[shell],0x72252a,.003,.003)}

 // Practical painted mirror, not a sharp block.
 part(side*.927,1.095,-.83,.23,.062,.10,black)
 const mirrorBody=part(side*1.013,1.131,-.815,.26,.131,.21,bodyColor,oval);mirrorBody.material=paint;glossy.push(mirrorBody)
 const mirrorGlass=part(side*1.013,1.131,-.747,.211,.098,.076,glass,oval);mirrorGlass.material=windowGlass;glossy.push(mirrorGlass)
}
// Narrow original divided grille, body-painted bumper, and subtle hood depression.
const grille=[[-.29,.643],[-.28,.815],[-.13,.846],[.13,.846],[.28,.815],[.29,.643],[.14,.616],[-.14,.616]],lower=[[-.54,.345],[-.51,.435],[-.26,.453],[.26,.453],[.51,.435],[.54,.345],[.30,.330],[-.30,.330]];
patch(grille,'front',front,panelMaterial(grille,'grille'),.017,30);patch(lower,'front',front,panelMaterial(lower,'lower'),.014,28)
// Hood crown is built into the curved shell; an understated panel join marks its back edge.
// The smooth hood is continuous without projecting seam overlays.
// Small low black surround, hatch seam and inset registration panel, no plate numbers.
// The dark lower valance shares the painted bumper's real mesh.
// No registration plate or disconnected decorative panel.
for(const side of [-1,1]){stroke([[side*.70,1.005],[side*.72,.96],[side*.70,.83],[side*.65,.69],[side*.54,.595]],'rear',rear,0x561b22,.006,.003);stroke([[side*.38,.465],[side*.44,.486],[side*.64,.486],[side*.79,.462],[side*.70,.447],[side*.43,.447],[side*.38,.465]],'rear',rear,0x8c1f26,.004,.004);stroke([[side*.47,.40],[side*.60,.40]],'rear',rear,0xbb2027,.008,.004)}
stroke([[-.54,.595],[-.30,.585],[0,.581],[.30,.585],[.54,.595]],'rear',rear,0x561b22,.006,.003)
// Wipers on the actual curved glazing and heat lines close to its surface.
for(const side of [-1,1])stroke([[side*.06,1.074],[side*.30,1.091],[side*.48,1.104]],'front',cabin,black,.008,.013)
for(let i=0;i<5;i++){const y=1.155+i*.087;stroke([[-.56+i*.025,y],[0,y],[.56-i*.025,y]],'rear',cabin,0x52636d,.002,.003)}
stroke([[-.10,1.11],[.12,1.128],[.40,1.16]],'rear',cabin,black,.008,.006)
const spoiler=part(0,1.602,1.50,1.34,.039,.15,bodyColor,oval);spoiler.material=paint;glossy.push(spoiler)
const spoilerTrim=part(0,1.582,1.53,1.24,.018,.11,black,oval)
const stopLight=part(0,1.585,1.572,.52,.016,.024,0x8e1816,oval)
const tires=[],lamps=[],corners=new Map()
for(const side of [-1,1]){
 const first=car.children.length,mirror=p=>p.map(([x,y])=>[x*side,y]);
 const tailOuter=mirror([[.28,.804],[.30,.882],[.38,.918],[.65,.923],[.86,.906],[.93,.853],[.89,.798],[.62,.782],[.35,.789]]),tailLens=mirror([[.296,.812],[.32,.877],[.39,.904],[.65,.908],[.85,.891],[.909,.850],[.879,.810],[.62,.795],[.36,.802]]);
 patch(tailOuter,'rear',rear,darkOptic,.009,30)
 const lamp=patch(tailLens,'rear',rear,panelMaterial(tailLens,'rear',[[side*.795,.850,.043,'#ac1622',true],[side*.66,.85,.047,'#b51c26',true],[side*.51,.85,.043,'#bb3430',true],[side*.385,.85,.036,'#c9cfcb',false]]),.016,30);if(lamp)lamps.push(lamp)
 const lightGroup=new T.Group();lightGroup.position.set(side*.64,.75,2.15);car.add(lightGroup);for(const light of car.children.slice(first,-1)){light.position.sub(lightGroup.position);lightGroup.add(light)}
 const scuffs=new T.Group();car.add(scuffs);for(let i=0;i<6;i++){const scratch=part(side*(.64+.047*Math.sin(i*4)),.48+i*.078,2.202,.21+.20*Math.abs(Math.cos(i*3.6)),.017+i%3*.008,.009,i%2?0xa9a498:0x372f2a,shapes.box,scuffs);scratch.rotation.z=side*(.14+i*.047)}
 const fractured=part(.015*side,.025,.052,.25,.135,.014,0x231e21,shapes.box,lightGroup),crack=part(.014*side,.02,.062,.032,.17,.008,0xb7b9b4,shapes.box,lightGroup);crack.rotation.z=side*.57
 const flap=part(side*.68,.48,2.19,.47,.19,.09,0x464846);corners.set(side,{lightGroup,scuffs,fractured,crack,flap,wear:0})
 if(side===-1)for(const x of [-.68,-.49]){const exhaust=part(x,.35,2.11,1,1,1,0x747c79,new T.CylinderGeometry(.043,.043,.095,16));exhaust.rotation.x=Math.PI/2;const bore=part(x,.35,2.158,1,1,1,black,new T.CylinderGeometry(.033,.033,.011,16));bore.rotation.x=Math.PI/2}
 for(const z of [-1.34,1.37]){
  const wheel=new T.Group();wheel.position.set(side*.96,.36,z);car.add(wheel);tires.push(wheel)
  const profile=[[.22,-.14],[.294,-.14],[.337,-.127],[.355,-.098],[.36,-.066],[.36,.066],[.355,.098],[.337,.127],[.294,.14],[.22,.14],[.22,-.14]].map(p=>new T.Vector2(...p));
  const tire=part(0,0,0,1,1,1,0x1d201e,new T.LatheGeometry(profile,32),wheel);tire.rotation.z=Math.PI/2;
  const rim=part(side*.145,0,0,1,1,1,0xaab3b5,new T.CylinderGeometry(.251,.251,.023,28),wheel);rim.rotation.z=Math.PI/2;
  const recess=part(side*.158,0,0,1,1,1,0x2d332f,new T.CylinderGeometry(.228,.228,.016,24),wheel);recess.rotation.z=Math.PI/2;
  for(let i=0;i<10;i++){const a=i*Math.PI*2/10,spoke=part(side*.17,Math.cos(a)*.137,Math.sin(a)*.137,.020,.20,.030,0xc0c7ca,shapes.box,wheel);spoke.rotation.x=a}
  const hub=part(side*.183,0,0,1,1,1,0x8a928e,new T.CylinderGeometry(.062,.062,.026,12),wheel);hub.rotation.z=Math.PI/2;const bead=part(side*.159,0,0,1,1,1,0xc0c7ca,new T.TorusGeometry(.244,.009,6,40),wheel);bead.rotation.y=Math.PI/2
 }
}
// Preserve animated lights and damage assemblies, batch static chassis/decor.
function bakeParts(group,keep=[]){const pos=[],norm=[],colors=[];for(const piece of [...group.children]){if(!piece.isMesh||keep.includes(piece))continue;piece.updateMatrix();const g=piece.geometry.index?piece.geometry.toNonIndexed():piece.geometry.clone();g.applyMatrix4(piece.matrix);const a=g.attributes,c=piece.material.color;for(let i=0;i<a.position.count;i++){pos.push(a.position.getX(i),a.position.getY(i),a.position.getZ(i));norm.push(a.normal.getX(i),a.normal.getY(i),a.normal.getZ(i));colors.push(c.r,c.g,c.b)}group.remove(piece);g.dispose();piece.material.dispose()}
 if(pos.length){const geo=new T.BufferGeometry();for(const [key,data] of Object.entries({position:pos,normal:norm,color:colors}))geo.setAttribute(key,new T.Float32BufferAttribute(data,3));mesh(geo,{vertexColors:true},group)}}
// Static reflective trim shares one vertex-coloured gloss draw per rigid group.
// Keep body/roof/window shells and independently moving brake/damage meshes.
function batchGloss(group,keep=[]){const pos=[],normal=[],colors=[];
 for(const piece of [...group.children]){if(!piece.isMesh||!glossy.includes(piece)||keep.includes(piece)||piece.material.map)continue;piece.updateMatrix();const g=piece.geometry.index?piece.geometry.toNonIndexed():piece.geometry.clone();g.applyMatrix4(piece.matrix);const p=g.attributes.position,n=g.attributes.normal,c=piece.material.color;for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));normal.push(n.getX(i),n.getY(i),n.getZ(i));colors.push(c.r,c.g,c.b)}g.dispose();group.remove(piece)}
 if(pos.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));surface(g,new T.MeshPhongMaterial({vertexColors:true,shininess:75,specular:0x59666e,side:T.DoubleSide}),group)}
}
for(const c of corners.values())batchGloss(c.lightGroup,[...lamps,c.fractured,c.crack])
batchGloss(car,[shell,bumper,roof,windows,windowPillars,stopLight])
for(const wheel of tires)bakeParts(wheel)
bakeParts(car,[shade,bumper,stopLight,...glossy,...Array.from(corners.values(),c=>c.flap)])
const bumperOriginal=bumper.geometry.attributes.position.array.slice()
function updateBody(){
  const pos=bumper.geometry.attributes.position
  for(let i=0;i<pos.count;i++){
    const [x,y,z]=bumperOriginal.subarray(i*3,i*3+3)
    const deformation=x===0?0:corners.get(Math.sign(x)).wear*Math.abs(x)
    pos.setXYZ(i,x*(1-.09*deformation),y-.17*deformation,z-.16*deformation)
  }
  pos.needsUpdate=true
  bumper.geometry.computeVertexNormals()
  for(const [side,c] of corners){
    const w=c.wear
    c.lightGroup.rotation.z=-side*w*.29
    c.lightGroup.position.y=.75-w*.064
    c.scuffs.visible=w>0
    c.scuffs.scale.x=.32+.68*w
    c.scuffs.children.forEach((scratch,i)=>scratch.visible=i<Math.ceil(w*7))
    c.scuffs.position.x=side*.64*(1-c.scuffs.scale.x)
    c.fractured.visible=w>.46
    c.crack.visible=w>.21
    c.flap.visible=w>.25
    c.flap.position.y=.48-.115*w
    c.flap.rotation.z=-side*w*.38
    c.flap.rotation.x=w*.3
  }
}
updateBody()
const $=s=>document.querySelector(s), keys=new Set()
let state='menu',s=0,v=0,x=0,angle=0,steer=0,t=0,best=0,gear=1,rpm=900
// Legacy best times still feed shared Arcade XP. Keep independent leaderboards.
let assisted=false
try{assisted=localStorage.getItem('rr-assist')==='1'}catch{}
function storedTime(key){
  try{const n=Number(localStorage.getItem(key));return Number.isFinite(n)&&n>0?n:0}catch{return 0}
}
function modeTime(key){
  if(!assisted)return storedTime(key+'-manual')
  return storedTime(key+'-assisted')||(!storedTime(key+'-manual')?storedTime(key):0)
}
function saveTime(key,time){
  try{
    const old=storedTime(key)
    if(!assisted&&old&&!storedTime(key+'-manual')&&!storedTime(key+'-assisted'))localStorage.setItem(key+'-assisted',old)
    localStorage.setItem(key+(assisted?'-assisted':'-manual'),time)
    if(!old||time<old)localStorage.setItem(key,time)
  }catch{}
}
function updateAssist(){
  best=modeTime(route.recordKey)
  $('#assist').textContent='Asysta zakrętów · '+(assisted?'włączona':'wyłączona')
  $('#assist').setAttribute('aria-pressed',String(assisted))
}
$('#assist').onclick=()=>{
  if(state==='pause'||state==='drive')return
  assisted=!assisted
  try{localStorage.setItem('rr-assist',assisted?'1':'0')}catch{}
  updateAssist()
  menu(state)
  showPanel('settings')
}
updateAssist()
const engine=new EngineAudio()
function syncSound(){
  $('#sound-mute').textContent=engine.available?(engine.muted?'Włącz dźwięk':'Wycisz silnik'):'Dźwięk niedostępny'
  $('#sound-mute').disabled=!engine.available
  $('#sound-mute').setAttribute('aria-pressed',String(engine.muted))
  $('#sound-volume').value=Math.round(engine.volume*100)
  $('#sound-volume').disabled=!engine.available
  $('#sound-indicator').textContent=engine.muted?'🔇':'♪'
  $('#sound-indicator').setAttribute('aria-label',engine.muted?'Włącz dźwięk':'Wycisz silnik')
  $('#sound-indicator').disabled=!engine.available
}
async function toggleSound(){engine.setMuted(!engine.muted);if(state==='drive'&&!engine.muted)await engine.unlock();syncSound()}
$('#sound-mute').onclick=toggleSound
$('#sound-indicator').onclick=toggleSound
$('#sound-volume').oninput=e=>{engine.setVolume(Number(e.target.value)/100)}
if(freeGraph?.onlineArea&&new URLSearchParams(location.search).get('play')==='1')for(const type of ['pointerdown','keydown'])addEventListener(type,()=>{if(state==='drive')engine.unlock().then(syncSound)},{once:true})
const selector=$('#route-select')
for(const item of routes){const option=document.createElement('option');option.value=item.id;option.textContent=item.city+' · '+item.name;selector.append(option)}
if(route.custom){const option=document.createElement("option");option.value=route.id;option.textContent=route.city+" · "+route.name;selector.append(option)}
selector.value=route.id
function switchDrive(area){
  if(state==='pause'&&!confirm('Zakończyć bieżącą jazdę i zmienić tryb?'))return
  const url=new URL(location.href)
  if(area)url.searchParams.set('free',area)
  else if(url.searchParams.has('pack')){for(const key of ['pack','place','free','global','route','stream','dem','gps'])url.searchParams.delete(key)}
  else {url.searchParams.delete('free');if(!url.searchParams.has('route'))url.searchParams.set('route','gizycko')}
  location.assign(url.href)
}
document.querySelectorAll('[data-free]').forEach(button=>button.onclick=()=>switchDrive(button.dataset.free))
$('#leave-free').onclick=()=>switchDrive(null)
function requestRouteChange(id,from,to,area){
 if(id==='global'&&!from)return false
 if(id===route.id&&id!=='global'&&(id!=='custom'||from===route.start&&to===route.finish))return false
 if(state==='drive')return false
 if(state==='pause'&&!window.confirm('Zmiana trasy zakończy obecną próbę. Wybrać nową trasę?'))return false
 const url=new URL(location.href);url.searchParams.set('route',id)
 for(const k of ['area','global','pack','place'])url.searchParams.delete(k)
 if(id==='global'){url.searchParams.delete('free');url.searchParams.set('global',from)}
 if(['wegorzewo','gizycko','dk63','mazury'].includes(area))url.searchParams.set('area',area)
 if(id==='custom'){url.searchParams.set('start',from);url.searchParams.set('finish',to)}
 else{url.searchParams.delete('start');url.searchParams.delete('finish')}
 location.assign(url.href);return true
}
selector.onchange=()=>{if(!requestRouteChange(selector.value))selector.value=route.id}
$('#mini-title').textContent=route.city+' · '+route.name
if(route.online){const span=document.querySelector('footer span'),a=document.createElement('a');span.textContent='BEGINNER3D / płaski tor · ';a.href='https://routing.openstreetmap.de/about.html';a.target='_blank';a.rel='noopener';a.textContent='OSRM/FOSSGIS';span.append(a)}
syncSound()
function clock(n){return Math.floor(Math.round(n*100)/6000)+':'+((Math.round(n*100)%6000)/100).toFixed(2).padStart(5,'0')}
// A 440 m diameter, heading-up view. Only rebuild a short path every 80 m.
const mapScale=72/220
// Index local OSM geometry by 100 m cells once. Limit SVG work to route chunks.
function mapContext(){
  const cells=new Map(),scaleX=111195*Math.cos(lat*Math.PI/180)
  function register(path,layer,x,z){
    const key=Math.floor(x/100)+':'+Math.floor(z/100)
    if(!cells.has(key))cells.set(key,[new Set(),new Set()])
    cells.get(key)[layer].add(path)
  }
  for(const [layer,items] of [mapOSM.blocks,mapOSM.road].entries()){
    for(const [,coords] of items){
      let d='',prev
      const points=[]
      for(let i=0;i<coords.length;i+=2){
        const x=(coords[i]/1e7-lon)*scaleX,z=(lat-coords[i+1]/1e7)*111195
        d+=(i?'L':'M')+(x*mapScale).toFixed(2)+' '+(z*mapScale).toFixed(2)
        points.push([x,z])
        if(layer&&prev){
          const n=Math.ceil(Math.hypot(x-prev[0],z-prev[1])/75)
          for(let j=1;j<n;j++)points.push([x+(prev[0]-x)*j/n,z+(prev[1]-z)*j/n])
        }
        prev=[x,z]
      }
      if(!layer)d+='Z'
      for(const [x,z] of points)register(d,layer,x,z)
    }
  }
  return p=>{
    const paths=[new Set(),new Set()]
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
      const box=cells.get((Math.floor(p.x/100)+i)+':'+(Math.floor(p.z/100)+j))
      if(box)box.forEach((items,k)=>items.forEach(d=>paths[k].add(d)))
    }
    $('#mini-blocks').setAttribute('d',[...paths[0]].join(''))
    $('#mini-streets').setAttribute('d',[...paths[1]].join(''))
  }
}
let refreshContext=mapContext()
let mapChunk=-1
function mapPoint(p){
  const m=$('#mini-world').transform.baseVal.consolidate().matrix
  const projected=new DOMPoint(p.x*mapScale,p.z*mapScale).matrixTransform(m)
  return [projected.x,projected.y]
}
function drawMap(at){
  const bucket=Math.floor(s/80),start=Math.max(0,bucket*80-300),end=Math.min(lengthM,bucket*80+380)
  const past=$('#mini-progress')
  if(bucket!==mapChunk){
    mapChunk=bucket
    refreshContext(frame(bucket*80+40).p)
    let d=''
    for(let i=start;i<end;i+=3){
      const p=samples[i+40].p
      d+=(d?'L':'M')+(p.x*mapScale).toFixed(3)+' '+(p.z*mapScale).toFixed(3)
    }
    const last=frame(end).p
    d+='L'+last.x*mapScale+' '+last.z*mapScale
    $('#mini-track').setAttribute('d',d)
    past.setAttribute('d',d)
    past.setAttribute('pathLength',(end-start)/lengthM)
    past.setAttribute('stroke-dashoffset',start/lengthM)
    for(const [id,p] of [['#mini-start',points[0]],['#mini-finish',points.at(-1)]]){
      $(id).setAttribute('transform','translate('+p.x*mapScale+' '+p.z*mapScale+')')
    }
  }
  const rotation=frame(s).yaw*180/Math.PI
  $('#mini-world').setAttribute('transform','translate(72 72) rotate('+rotation+') translate('+(-at.x*mapScale)+' '+(-at.z*mapScale)+')')
  $('#mini-player').setAttribute('transform','translate(72 72) rotate('+angle*180/Math.PI+')')
  $('#mini-north').setAttribute('transform','rotate('+rotation+' 72 72) translate(72 13) rotate('+(-rotation)+')')
  past.setAttribute('stroke-dasharray',(s/lengthM).toFixed(6)+' 1')
}
// Gear-specific wheel thrust, closed-throttle drag and clutch engagement.
const upshift=[12.2,21,32,43],rpmRatio=[544,319,214,158,126]
const thrust=[11.2,9.5,8.2,7.15,6.1]
let gas=0,brake=0,load=0,shiftTime=0,blip=0
function approach(value,target,rate,dt){
  return value+(target-value)*(1-Math.exp(-rate*dt))
}
function transmission(dt){
  const stop=braking(),power=!stop&&(keys.has('KeyW')||(pedals&1))
  gas=approach(gas,power?1:0,power?9:17,dt)
  brake=approach(brake,stop?1:0,stop?13:19,dt)
  shiftTime=Math.max(0,shiftTime-dt)
  blip=Math.max(0,blip-dt*6)
  if(!shiftTime){
    if(gear<5&&v>=upshift[gear-1]){gear++;shiftTime=.17}
    else if(gear>1&&v<upshift[gear-2]*.74){gear--;shiftTime=.15;blip=1}
  }
  const clutch=1-T.MathUtils.smoothstep(shiftTime,0,.14)
  load=gas*clutch*(1-brake)
  const target=Math.max(900+load*1100,v*rpmRatio[gear-1])+blip*480
  rpm=approach(rpm,Math.min(7400,target),shiftTime?21:13,dt)
  const torque=1-.23*((rpm-4350)/3700)**2
  const drag=.32+.00185*v*v+(1-gas)*(.4+rpm/5100)
  const powerFactor=1-.4*Math.max(0,90-condition)/90
  return load*thrust[gear-1]*torque*powerFactor-drag-brake*14.8
}
const canvas=renderer.domElement
let mouseMode=false, lastX=null, wheel=0, pedals=0, idle=0
function releaseMouse(){
  lastX=null;wheel=pedals=idle=0
}
function showPanel(id){
  document.querySelectorAll('.panel').forEach(p=>p.hidden=p.id!==id)
  document.querySelectorAll('.pages button').forEach(b=>b.setAttribute('aria-pressed',String(b.id==='tab-'+id)))
  $(id==='settings'?'#settings-controls':'#quick-controls').append($('#controls'))
  $('.strip').hidden=id==='free-panel'
  $('aside').scrollTop=0
  previous=''
}
document.querySelectorAll('.pages button,[data-show]').forEach(b=>{
  b.onclick=()=>showPanel(b.dataset.show||b.getAttribute('aria-controls'))
})
const modes={
  keyboard:['Klawiatura','W i S sterują gazem i hamulcem. Skręcaj A i D lub użyj strzałek. Esc włącza pauzę.'],
  mouse:['Mysz','Przesuwaj mysz w lewo i prawo. Zatrzymaj ruch, by wyprostować koła. LPM lub W dodaje gazu, PPM lub S hamuje. Esc włącza pauzę.'],
  'touch-mode':['Dotyk','Przytrzymaj ▲, aby dodać gazu, lub ▼, aby hamować. Skręcaj strzałkami po lewej. Przycisk Ⅱ włącza pauzę.']
}
function setControls(id){
  mouseMode=id==='mouse'
  document.body.classList.toggle('touch-enabled',id==='touch-mode')
  for(const key in modes)$('#'+key).setAttribute('aria-pressed',String(key===id))
  $('#input-label').textContent=modes[id][0]+' →'
  $('#help').textContent=modes[id][1]
}
for(const id in modes)$('#'+id).onclick=()=>{
  setControls(id)
  try{localStorage.setItem('rr-controls',id)}catch{}
}
let controls=matchMedia('(pointer:coarse)').matches?'touch-mode':'keyboard'
try{
  const saved=localStorage.getItem('rr-controls')
  if(Object.hasOwn(modes,saved))controls=saved
}catch{}
setControls(controls)
const drivingMouse=()=>mouseMode&&state==='drive'&&!driveMapOpen
canvas.addEventListener('pointermove',e=>{
  if(!drivingMouse()||e.pointerType!=='mouse')return
  // Anchor on the first sample, even when the start button was near an edge.
  if(lastX!==null&&lastX!==e.clientX){
    const range=T.MathUtils.clamp(canvas.clientWidth*.14,65,190)
    wheel=T.MathUtils.clamp(wheel+(e.clientX-lastX)/range,-1,1)
    idle=0
  }
  lastX=e.clientX
})
canvas.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')releaseMouse()})
canvas.addEventListener('pointercancel',releaseMouse)
addEventListener('resize',releaseMouse)
canvas.addEventListener('mousedown',e=>{
  if(!drivingMouse()||![0,2].includes(e.button))return
  if(lastX===null)lastX=e.clientX
  pedals|=e.button===0?1:2
})
addEventListener('mouseup',e=>{pedals&=e.buttons})
canvas.addEventListener('contextmenu',e=>{if(drivingMouse()||pedals)e.preventDefault()})
const braking=()=>keys.has('KeyS')||(pedals&2)
function steering(dt){
  idle+=dt
  if(idle>.16)wheel*=Math.exp(-5*dt)
  if(keys.has('KeyD')||keys.has('KeyA'))return Number(keys.has('KeyD'))-Number(keys.has('KeyA'))
  return Math.sign(wheel)*Math.max(0,(Math.abs(wheel)-.08)/.92)
}
// Local, north-up World preview. No map tiles, provider requests or extra runtime assets.
let driveMapOpen=false,driveMap=null;
const driveMapButton=$('#rr-drive-map-open');
if(roam&&freeGraph.onlineArea){driveMapButton.hidden=false;driveMapButton.onclick=()=>openDriveMap()}
function createDriveMap(){
 const d=document.createElement('dialog');d.id='rr-drive-map';d.setAttribute('aria-labelledby','rr-drive-map-title');
 d.innerHTML=`<header><div><h2 id="rr-drive-map-title">Mapa świata</h2><small>Podgląd wczytanych dróg • jazda wstrzymana</small></div><button id="rr-drive-map-close" type="button" aria-label="Zamknij mapę (M lub Escape)">Zamknij ×</button></header>
 <svg id="rr-drive-map-svg" role="img" tabindex="0" aria-label="Mapa przejezdnych dróg, północ u góry; przeciągnij, użyj strzałek lub przybliż"><path id="rr-drive-map-buildings" fill="#536a70" fill-opacity=".54"/><path id="rr-drive-map-roads" fill="none" stroke="#fff4d8" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><path id="rr-drive-map-line" fill="none" stroke="#79e5ff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><path id="rr-drive-map-ends" fill="#ff905f"/><g id="rr-drive-map-goal" visibility="hidden"><circle r="8" fill="#79e5ff" stroke="#102229" stroke-width="2"/><circle r="2" fill="#102229"/></g><g id="rr-drive-map-player"><circle r="13" fill="#102229" stroke="#d2ff48" stroke-width="2"/><path d="M0 -10 L7 7 0 3 -7 7Z" fill="#d2ff48"/></g></svg>
 <div><div class="map-tools"><button id="rr-drive-map-minus" aria-label="Oddal mapę" type="button">−</button><button id="rr-drive-map-plus" aria-label="Przybliż mapę" type="button">+</button><button id="rr-drive-map-center" type="button">Wyśrodkuj auto</button><button id="rr-drive-map-all" type="button">Cały obszar</button><small id="rr-drive-map-scale"></small></div><div class="map-info"><span id="rr-drive-map-status"></span><span id="rr-drive-map-gps"></span></div><div class="map-legend">N ↑ • <b>Drogi</b> • obrysy budynków • <i>granice sieci</i> • <em>GPS</em> • brak dróg poza wczytanym obszarem</div></div>`;
 document.body.append(d);
 const by=id=>d.querySelector('#rr-drive-map-'+id),svg=by('svg'),roads=by('roads'),ends=by('ends'),line=by('line'),goal=by('goal'),player=by('player'),points=new Map();
 let centerX=0,centerZ=0,mpp=1,box=null,netSeen=null,stamp=-Infinity,terminals=[];
 const clampNum=(n,a,b)=>Math.max(a,Math.min(b,n)),width=()=>Math.max(1,svg.clientWidth),height=()=>Math.max(1,svg.clientHeight);
 function fit(){if(!box)return;centerX=(box.minX+box.maxX)/2;centerZ=(box.minZ+box.maxZ)/2;mpp=clampNum(Math.max((box.maxX-box.minX+80)/width(),(box.maxZ-box.minZ+80)/height()),.2,12);paint()}
 function paint(){if(!box)return;const w=width()*mpp,h=height()*mpp;
  centerX=clampNum(centerX,box.minX-w*.35,box.maxX+w*.35);centerZ=clampNum(centerZ,box.minZ-h*.35,box.maxZ+h*.35);
  svg.setAttribute('viewBox',[centerX-w/2,centerZ-h/2,w,h].join(' '));const r=mpp*4;
  ends.setAttribute('d',terminals.map(n=>`M${n.x} ${n.z-r}l${r} ${r} ${-r} ${r} ${-r} ${-r}Z`).join(''));
  const p=roam.pose;player.setAttribute('transform',`translate(${p.x} ${p.z}) rotate(${-p.yaw*180/Math.PI}) scale(${mpp})`);
  const pin=$('#free-gps-goal'),path=$('#free-gps-path');line.setAttribute('d',path?.getAttribute('d')||'');line.setAttribute('transform',`scale(${1/mapScale})`);
  if(pin&&pin.getAttribute('display')!=='none'&&pin.hasAttribute('cx')&&pin.hasAttribute('cy')){goal.setAttribute('visibility','visible');goal.setAttribute('transform',`translate(${Number(pin.getAttribute('cx'))/mapScale} ${Number(pin.getAttribute('cy'))/mapScale}) scale(${mpp})`)}else goal.setAttribute('visibility','hidden');
  by('scale').textContent=Math.round(mpp*100)+' m / 100 px';by('minus').disabled=mpp>=12;by('plus').disabled=mpp<=.2;
 }
 function refresh(force=false,resetView=false){if(!d.open)return;const now=performance.now();if(!force&&now-stamp<220)return;stamp=now;const net=roam.net;
  if(net!==netSeen){netSeen=net;const ns=[...net.nodes];box={minX:Math.min(...ns.map(n=>n.x)),maxX:Math.max(...ns.map(n=>n.x)),minZ:Math.min(...ns.map(n=>n.z)),maxZ:Math.max(...ns.map(n=>n.z))};terminals=ns.filter(n=>n.edges.length===1);roads.setAttribute('d',[...net.roads].map(({u,v})=>`M${u.x} ${u.z}L${v.x} ${v.z}`).join(''));const sx=111195*Math.cos(lat*Math.PI/180);by('buildings').setAttribute('d',(mapOSM.blocks||[]).map(([,coords])=>{let path='';for(let i=0;i<coords.length;i+=2)path+=(i?'L':'M')+((coords[i]/1e7-lon)*sx).toFixed(2)+' '+((lat-coords[i+1]/1e7)*111195).toFixed(2);return path+'Z'}).join(''))}
  if(resetView)fit();else paint();const status=$('#rr-stream-status')?.textContent||'Wczytane drogi. Granice sieci oznaczono na pomarańczowo.';by('status').textContent=(navigator.onLine===false?'Offline · ':'')+status;by('gps').textContent=$('#free-gps-status')?.textContent||'GPS: bez celu';
 }
 function zoom(factor,x=width()/2,y=height()/2){const next=clampNum(mpp*factor,.2,12);centerX+=(x-width()/2)*(mpp-next);centerZ+=(y-height()/2)*(mpp-next);mpp=next;paint()}
 function pan(dx,dy){centerX-=dx*mpp;centerZ-=dy*mpp;paint()}
 // A touch drag may suppress the browser's subsequent compatibility click.
 // Handle a genuine button tap on pointer-up; keyboard and mouse keep click.
 function action(id,fn){const b=by(id);let touched=-Infinity,down=null;b.onpointerdown=e=>{if(e.pointerType==='touch'){down=[e.pointerId,e.clientX,e.clientY];b.setPointerCapture(e.pointerId)}};b.onpointercancel=()=>{down=null};b.onpointerup=e=>{if(e.pointerType!=='touch'||!down||down[0]!==e.pointerId)return;const close=Math.hypot(e.clientX-down[1],e.clientY-down[2])<12;down=null;if(b.hasPointerCapture(e.pointerId))b.releasePointerCapture(e.pointerId);if(close){touched=performance.now();e.preventDefault();fn()}};b.onclick=e=>{if((e.pointerType==='touch'||e.detail!==0)&&performance.now()-touched<600)return;fn()}}
 action('plus',()=>zoom(.72));action('minus',()=>zoom(1/.72));action('center',()=>{centerX=roam.pose.x;centerZ=roam.pose.z;paint()});action('all',fit);
 action('close',()=>closeDriveMap());d.oncancel=e=>{e.preventDefault();closeDriveMap()};d.onclose=()=>{if(driveMapOpen&&!d.open)closeDriveMap()};
 svg.addEventListener('wheel',e=>{e.preventDefault();const r=svg.getBoundingClientRect();zoom(Math.exp(clampNum(e.deltaY,-180,180)*.003),e.clientX-r.left,e.clientY-r.top)},{passive:false});
 svg.onpointerdown=e=>{if(points.size>=2)return;svg.setPointerCapture(e.pointerId);points.set(e.pointerId,[e.clientX,e.clientY]);e.preventDefault()};
 svg.onpointermove=e=>{if(!points.has(e.pointerId))return;const old=[...points.values()];points.set(e.pointerId,[e.clientX,e.clientY]);const next=[...points.values()];
  if(next.length===1)pan(next[0][0]-old[0][0],next[0][1]-old[0][1]);else{const a=Math.hypot(old[0][0]-old[1][0],old[0][1]-old[1][1]),b=Math.hypot(next[0][0]-next[1][0],next[0][1]-next[1][1]),cx=(old[0][0]+old[1][0])/2,cy=(old[0][1]+old[1][1])/2,r=svg.getBoundingClientRect();if(a>5&&b>5)zoom(a/b,cx-r.left,cy-r.top);pan((next[0][0]+next[1][0])/2-cx,(next[0][1]+next[1][1])/2-cy)}
 };
 svg.onpointerup=svg.onpointercancel=e=>{points.delete(e.pointerId);if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId)};svg.onlostpointercapture=e=>points.delete(e.pointerId);
 svg.onkeydown=e=>{const delta=42;switch(e.key){case '+':case '=':zoom(.72);break;case '-':zoom(1/.72);break;case 'ArrowLeft':pan(delta,0);break;case 'ArrowRight':pan(-delta,0);break;case 'ArrowUp':pan(0,delta);break;case 'ArrowDown':pan(0,-delta);break;case 'Home':fit();break;default:return}e.preventDefault();e.stopPropagation()};
 return {show(){d.showModal();points.clear();refresh(true,true)},hide(){points.clear();if(d.open)d.close()},refresh};
}
function openDriveMap(){if(driveMapOpen||state!=='drive'||!roam||!freeGraph.onlineArea)return;driveMapOpen=true;keys.clear();releaseMouse();engine.setActive(false);try{(driveMap??=createDriveMap()).show()}catch(e){closeDriveMap();console.error('Mapa:',e)}}
function closeDriveMap(restore=true){if(!driveMapOpen)return;driveMapOpen=false;driveMap?.hide();keys.clear();releaseMouse();last=performance.now();if(restore&&state==='drive'){engine.setActive(true);driveMapButton.focus({preventScroll:true})}}

function menu(mode){
  if(mode!=='drive')closeDriveMap(false)
  state=mode;keys.clear();releaseMouse()
  engine.setActive(mode==='drive')
  $('#minimap').hidden=mode!=='drive'
  $('aside').hidden=mode==='drive'
  $('#race-hud').hidden=$('#touch').hidden=mode!=='drive'
  $('#arcade-header').hidden=mode==='drive'
  window.ArcadeXP?.refresh?.()
  $('#reset').hidden=mode!=='pause'
  $('#go').textContent=mode==='pause'?'Wznów ▶':mode==='finish'?'Jeszcze raz ▶':'Start ▶'
  if(mode==='drive')document.body.append(canvas)
  else{
    $('#preview').append(canvas)
    showPanel('garage')
  }
  $('#heading').textContent=mode==='finish'?'Meta · '+clock(t):mode==='pause'?'Pauza · '+clock(t):route.city
  $('#route-city').textContent=route.online?'Świat online · Płaski tor':route.custom?'Mazury · Własny odcinek':mode==='menu'?'Mazury · Odcinek '+String(routes.indexOf(route)+1).padStart(2,'0'):'Mazury · '+route.city
  $('#road').textContent=route.name
  $('#km').textContent=(lengthM/1000).toFixed(2).replace('.',',')+' km'
  $('#service').textContent='Stan '+condition+'%'
  $('#assist').disabled=mode==='pause'
  $('#record').textContent=(assisted?'Asysta · ':'Ręcznie · ')+(best?'Rekord '+clock(best):'Pierwsza próba')
  const overall=storedTime(route.recordKey)
  if(roam){
    $('#heading').textContent=mode==='pause'?'Pauza':freeGraph.city
    $('#route-city').textContent='Free Drive · '+freeGraph.city
    $('#road').textContent='Jazda swobodna'
    $('#km').textContent=freeGraph.city
    $('.overview small').textContent='Free Drive'
    $('#record').textContent=freeGraph.directed?'Profil przybliżony · bez DEM':'Odkrywaj miasto'
    $('#xp-goal').textContent=freeGraph.directed&&!freeGraph.directed.guidance?'Skręcaj ręcznie A/D lub strzałkami. Bez cofania i zawracania.':freeGraph.directed?'A/D zmieniają tor. U lub ↔ wybiera odnogę. Bez cofania i zawracania.':'Ręczne sterowanie · bez mety i XP. Przytrzymaj hamulec, aby cofać. U lub ↶ zawraca.'
    return
  }
  const goal={gizycko:50,goldap:42,olecko:28}[route.id]
  $('#xp-goal').textContent=route===northRoute?'Długi odcinek · rekord lokalny, bez XP':route.custom?'Trasa własna · rekord lokalny, bez XP':(overall?overall<=goal?'Trasa: 10/10 XP':'Trasa: 5/10 XP':'Trasa: 0/10 XP')+' · cel czasu: '+clock(goal)
}
// A latched contact is cleared only once the car has left the rail.
let condition=100,contact=0
function hitRail(side){
  const lateral=Math.abs(v*Math.sin(angle))
  if(contact!==side&&v>10&&lateral>2.5){
    const severity=(lateral-2.5)*v/10
    const loss=Math.round(severity*1.35)
    condition=Math.max(0,condition-loss)
    const corner=corners.get(side)
    corner.wear=Math.min(1,corner.wear+loss/25)
    updateBody()
    v*=1-Math.min(.45,severity*.018)
  }
  contact=side
  x=side*railLimit
  angle=assisted?0:-side*.085
}
let countdown=0
function start(){
  if(state!=='pause'){
    for(const c of corners.values())c.wear=0
    updateBody()
    condition=100;contact=0;countdown=3;s=v=x=angle=steer=t=0;gear=1;rpm=900;gas=brake=load=shiftTime=blip=0
  }
  if(roam&&state!=='pause'){roam.reset();countdown=0}
  $('#race-best').textContent='Rekord '+(best?clock(best):'brak')
  last=performance.now();menu('drive');engine.unlock().then(syncSound)
}
$('#go').onclick=start
$('#reset').onclick=()=>{state='menu';start()}
$('#pause').onclick=()=>menu('pause')
const codes={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'}
addEventListener('keydown',e=>{
  if(e.repeat)return
  if(driveMapOpen){if(e.code==='Escape'||e.code==='KeyM'){e.preventDefault();closeDriveMap()}return}
  if(e.code==='KeyM'&&state==='drive'&&roam&&freeGraph.onlineArea){e.preventDefault();openDriveMap();return}
  if(state==='drive'&&roam&&e.code==='KeyU'){roam.turnBack();return}
  if(state==='drive'&&roam&&e.code==='Space')e.preventDefault()
  if(e.code==='Escape'){
    if(state==='drive')menu('pause')
    else if(state==='pause')start()
  }else if(e.code==='Enter'&&state!=='drive'&&!e.target.closest?.('nav,select,input,button')){e.preventDefault();start()}
  else if(state==='drive')keys.add(codes[e.code]||e.code)
})
addEventListener('keyup',e=>keys.delete(codes[e.code]||e.code))
addEventListener('blur',()=>{if(state==='drive')menu('pause')})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='drive')menu('pause')})
for(const el of document.querySelectorAll('[data-key]')){
  el.onpointerdown=e=>{if(driveMapOpen)return;el.setPointerCapture(e.pointerId);keys.add(el.dataset.key)}
  el.onpointerup=el.onlostpointercapture=el.onpointercancel=()=>keys.delete(el.dataset.key)
}
// Arcade lane-relative dynamics: the road frame carries the car through bends.
// Assisted steering relaxes relative heading without changing the chosen lane.
// Longitudinal metric accounts for the longer/shorter arc of an offset line.
function step(dt){
  if(roam)return roam.drive(dt)
  // Consume only the pre-start portion of this step. Pausing freezes both clocks.
  if(countdown>0){
    const wait=Math.min(dt,countdown)
    countdown-=wait
    dt-=wait
    if(dt<=0)return
  }
  t+=dt
  const accel=transmission(dt)
  v=T.MathUtils.clamp(v+accel*dt,0,54)
  if(!v&&!s)return
  const input=steering(dt)
  const reversing=input*steer<0
  steer=approach(steer,input,reversing?21:input?12:18,dt)
  if(!input&&Math.abs(steer)<1e-5)steer=0
  // Limit lateral speed at high road speeds and settle promptly on release.
  const lock=Math.min(.43,7.6/Math.max(1,v))
  if(assisted){
    angle=approach(angle,steer*lock,input?7:13,dt)
    if(!steer&&Math.abs(angle)<1e-5)angle=0
  }else{
    // Vehicle yaw is road yaw minus angle. Steering controls yaw rate,
    // straight wheels preserve the world heading through a bend.
    angle+=steer*Math.min(v*.115,1.35,15/Math.max(1,v))*dt
  }
  const before=frame(s-2).yaw,after=frame(s+2).yaw
  const curvature=Math.atan2(Math.sin(after-before),Math.cos(after-before))/4
  const metric=T.MathUtils.clamp(1+x*curvature,.7,1.3)
  const ds=v*Math.cos(angle)*dt/metric
  x+=v*Math.sin(angle)*dt
  if(Math.abs(x)>railLimit)hitRail(Math.sign(x))
  else if(Math.abs(x)<railLimit-.35)contact=0
  if(!assisted){
    const delta=frame(s+ds).yaw-frame(s).yaw
    angle=T.MathUtils.clamp(angle+Math.atan2(Math.sin(delta),Math.cos(delta)),-1.23,1.23)
  }
  s+=ds
  if(s>=lengthM){
    s=lengthM
    if(!best||t<best){best=t;saveTime(route.recordKey,best)}
    menu('finish')
  }
}
let chaseOffset=null,chaseDistance=-1,chaseStamp=0
// Keep the low-speed framing. As speed builds, lower the eye toward
// the moving verge and widen the view without changing world coordinates.
function speedView(intro){
  const fast=intro?0:T.MathUtils.smoothstep(v,8,roam?30:53)
  const fov=camera.aspect<1?75+4*fast:61+(roam?8:5)*fast
  if(Math.abs(camera.fov-fov)>.01){
    camera.fov=fov
    camera.updateProjectionMatrix()
  }
  return fast
}
function draw(){
  if(!roam){
    updateScenery(s)
    const {at,f,yaw}=frame(s)
    car.position.copy(at(x))
    const pitch=Math.atan2(elevation(s+1.35)-elevation(s-1.35),2.7)
    car.rotation.set(pitch*Math.cos(angle),yaw-angle,-steer*v*.001,'YXZ')
  }
  for(const wheel of tires){
    wheel.rotation.set(-s/.36,wheel.position.z<0?-steer*.32:0,0,'YXZ')
  }
  stopLight.material.emissive.setHex(braking()?0xff3820:0)
  for(const lamp of lamps)lamp.material.emissive.setHex(braking()?0xff4924:0x460d08)
  const intro=state==='menu',fast=speedView(intro)
  if(!roam){
    const {at,f}=frame(s)
    if(intro){
      chaseOffset=null
      camera.position.copy(at(-3.65,2.25)).addScaledVector(f,-7.25)
      camera.lookAt(at(-.5,1.10))
    }else{
      // Third-person chase: follow the road's curved frame, damping only lateral
      // motion so the camera never lags far behind the car at high speed.
      const now=performance.now(),dt=Math.min(.12,Math.max(0,(now-chaseStamp)/1000))
      // Leave room for both rear corners between the portrait HUD instruments.
      const portrait=1-T.MathUtils.smoothstep(camera.aspect,.5,.9)
      const follow=x*(.85+.15*portrait)
      if(chaseOffset===null||s<chaseDistance||s-chaseDistance>12)chaseOffset=follow
      else chaseOffset+=(follow-chaseOffset)*(1-Math.exp(-(12+14*portrait)*dt))
      chaseDistance=s;chaseStamp=now
      // Move down and forward together. Leave extra room for the portrait HUD.
      const close=T.MathUtils.smoothstep(v,0,17)*(1-.83*portrait)
      camera.position.copy(frame(s-7.12+(.32-.85*portrait)*fast+.65*close).at(chaseOffset,3.22-.38*fast-.51*close))
      // On tight bends blend towards the camera-to-car chord. This keeps the
      // coupe in view even where the OSM centreline traverses the roundabout.
      const ahead=frame(s+10)
      const target=ahead.at(chaseOffset,.94-.35*close)
      if(crossCountry){
        const line=target.clone().sub(camera.position).setY(0).normalize()
        const chord=at(chaseOffset).sub(camera.position).setY(0).normalize()
        const blend=T.MathUtils.smoothstep(1-line.dot(chord),.001,.018)
        target.lerp(camera.position.clone().addScaledVector(chord,17).setY(target.y),blend)
      }
      target.y-=(1.75+.48*fast)*portrait
      camera.lookAt(target)
    }
    if(relief)$('#altitude').textContent=Math.round(relief.height(s))+' m n.p.m.'
    drawMap(car.position)
  }
  $('#gear').textContent=gear
  if(roam)roam.render(intro,fast)
  $('#rpm').textContent=Math.round(rpm/50)*50
  $('#rpm-needle').setAttribute('transform','rotate('+(-135+270*T.MathUtils.clamp(rpm,0,8000)/8000).toFixed(2)+' 60 54)')
  $('#tachometer').setAttribute('aria-valuenow',Math.round(rpm))
  $('#health').textContent='Auto '+condition+'%'
  $('#health').classList.toggle('damaged',condition<90)
  $('#speed').textContent=Math.round(v*3.6)
  if(!roam){
    const signal=countdown>0?String(Math.ceil(countdown)):t<.75?'START':''
    const banner=$('#countdown')
    if(banner.textContent!==signal){
      banner.textContent=signal
      banner.classList.toggle('go',signal==='START')
    }
    $('#time').textContent=clock(t)
    $('progress').value=s/lengthM
    $('#distance').textContent=Math.abs(x)>3.85?'Pobocze':Math.ceil(lengthM-s)+' m do mety'
  }
  if(state==='drive'){
    // The grid is static during countdown. Keep the DOM clock and audio live.
    if(countdown<=0||previous!=='drive')renderer.render(scene,camera)
  }
  else{
    // Compose for the garage card, independent of the device orientation.
    const view=camera.clone()
    view.aspect=1.75;view.fov=55;view.updateProjectionMatrix()
    renderer.render(scene,view)
  }
}
let last=performance.now(), previous=''
function tick(now){
  let dt=Math.min(.12,(now-last)/1000);last=now
  if(driveMapOpen){driveMap?.refresh();requestAnimationFrame(tick);return}
  while(dt>0&&state==='drive'){step(Math.min(dt,1/100));dt-=.01}
  if(state==='drive'||previous!==state)draw()
  if(state==='drive')engine.update(rpm,gear,load,brake,blip,v)
  previous=state
  requestAnimationFrame(tick)
}
addEventListener('resize',()=>{previous=''})
if(roam)roam.mount()
menu('menu');requestAnimationFrame(tick)
