// Original low-poly road coupe. Forward is -Z; +Z is the rear.
const roam=freeGraph?createFreeDrive(freeGraph):null
const car=new T.Group()
scene.add(car)
const bodyColor=0xd44423,black=0x222522,glass=0x233d52,trim=0x343936
function part(x,y,z,w,h,d,color,geo=shapes.box,parent=car){
  const m=mesh(geo,{color},parent)
  m.position.set(x,y,z);m.scale.set(w,h,d)
  return m
}
// Convex cross-sections with chamfered shoulders; individual faces keep
// the low-poly body readable without glossy textures or licensed designs.
function loft(rings,color){
  const pos=[]
  const tri=(a,b,c)=>pos.push(...a,...c,...b)
  const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d)}
  const n=rings[0].length
  for(let i=1;i<rings.length;i++)for(let j=0;j<n;j++){
    const k=(j+1)%n;quad(rings[i-1][j],rings[i][j],rings[i][k],rings[i-1][k])
  }
  for(let j=1;j<n-1;j++){
    tri(rings[0][0],rings[0][j],rings[0][j+1])
    tri(rings.at(-1)[0],rings.at(-1)[j+1],rings.at(-1)[j])
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.computeVertexNormals()
  return mesh(geo,{color},car)
}
function bodyRing(z,width,top,bottom,bevel=.13){
  return [[-width+bevel,bottom,z],[width-bevel,bottom,z],[width,bottom+.13,z],[width,top-.12,z],[width-bevel,top,z],[-width+bevel,top,z],[-width,top-.12,z],[-width,bottom+.13,z]]
}
const shade=part(0,.034,0,2.44,.01,4.35,0x151b18)
shade.material.transparent=true;shade.material.opacity=.45
loft([
 bodyRing(-2.10,.83,.76,.32),bodyRing(-1.75,.96,.91,.29),
 bodyRing(-.88,.96,1.00,.28),bodyRing(.86,.96,1.02,.28),
 bodyRing(1.67,.96,.98,.30),bodyRing(2.12,.87,.91,.35)
],bodyColor)
// Side sills and bumpers are distinct pieces rather than a cuboid stack.
loft([bodyRing(-2.13,.81,.55,.31,.09),bodyRing(-1.94,.92,.59,.30,.09)],trim)
const bumper=loft([bodyRing(1.92,.94,.55,.28,.09),bodyRing(2.15,.85,.58,.32,.09)],trim)
for(const side of [-1,1])part(side*.93,.36,0,.10,.12,2.02,trim)
// Glass cabin with the roof and pillars defined independently.
const cabin=(z,width,bottom,top)=>[[-width,bottom,z],[width,bottom,z],[width*.91,top,z],[-width*.91,top,z]]
loft([cabin(-1.13,.74,.98,1.01),cabin(-.49,.72,1.00,1.52),
 cabin(.62,.70,1.00,1.50),cabin(1.41,.76,1.00,1.04)],glass)
loft([cabin(-.53,.66,1.48,1.56),cabin(.64,.65,1.47,1.54)],bodyColor)
for(const side of [-1,1]){
  const pillar=part(side*.69,1.25,-.79,.075,.68,.095,bodyColor)
  pillar.rotation.x=.85
  part(side*.70,1.26,.39,.07,.50,.08,bodyColor)
  const back=part(side*.71,1.25,1.01,.07,.59,.11,bodyColor);back.rotation.x=-.96
  part(side*.99,1.05,-.86,.24,.14,.23,bodyColor)
  part(side*.948,.79,.05,.024,.065,.24,trim)
}
// Modest trunk lip, recessed plate and bumper grille.
part(0,.98,1.89,1.64,.075,.26,bodyColor)
part(0,.755,2.132,1.67,.22,.025,trim)
part(0,.748,2.149,.49,.155,.018,0xd4d0b8)
part(0,.414,2.161,.94,.10,.018,black)
for(let i=-3;i<=3;i++)part(i*.115,.415,2.173,.021,.082,.011,0x56594f)
// Integrated ducktail, vent fins, glass heater lines and a centre stop light.
part(0,1.022,1.99,1.65,.035,.16,0x262b30).rotation.x=-.14
for(let i=-2;i<=2;i++)part(i*.19,.321,2.13,.027,.115,.22,0x181e23)
for(let i=1;i<=5;i++)part(0,1.50-.46*i/6,.635+.79*i/6,1.28,.009,.012,0x465b63)
const stopLight=part(0,1.492,.671,.56,.035,.026,0x8e1816)
const tires=[],lamps=[],corners=new Map()
for(const side of [-1,1]){
  const firstLight=car.children.length
  // Rear lamp housing with a warm red running light and brighter brake.
  part(side*.64,.759,2.151,.41,.186,.035,0x431d19)
  lamps.push(part(side*.64,.793,2.175,.37,.056,.026,0xee291b))
  part(side*.68,.718,2.175,.282,.027,.026,0xff4821)
  part(side*.494,.718,2.175,.073,.028,.026,0xf3dec8)
  part(side*.834,.75,2.175,.027,.133,.026,0xf53518)
  const lightGroup=new T.Group()
  lightGroup.position.set(side*.64,.75,2.15)
  car.add(lightGroup)
  for(const light of car.children.slice(firstLight,-1)){
    light.position.sub(lightGroup.position)
    lightGroup.add(light)
  }
  const scuffs=new T.Group()
  car.add(scuffs)
  // Jagged exposed metal and diagonal scores along the rear fascia.
  for(let i=0;i<6;i++){
    const scratch=part(side*(.64+.047*Math.sin(i*4)),.48+i*.078,2.202,
      .21+.20*Math.abs(Math.cos(i*3.6)),.017+i%3*.008,.009,i%2?0xa9a498:0x372f2a,shapes.box,scuffs)
    scratch.rotation.z=side*(.14+i*.047)
  }
  const fractured=part(.015*side,.025,.052,.25,.135,.014,0x231e21,shapes.box,lightGroup)
  const crack=part(.014*side,.02,.062,.032,.17,.008,0xb7b9b4,shapes.box,lightGroup)
  crack.rotation.z=side*.57
  const flap=part(side*.68,.48,2.19,.47,.19,.09,0x464846)
  corners.set(side,{lightGroup,scuffs,fractured,crack,flap,wear:0})
  part(side*.62,.70,-2.131,.39,.125,.029,0xd3c7a6)
  const exhaust=part(side*.61,.37,2.16,1,1,1,0x666a63,new T.CylinderGeometry(.075,.075,.18,12))
  exhaust.rotation.x=Math.PI/2
  const bore=part(side*.61,.37,2.257,1,1,1,0x202522,new T.CylinderGeometry(.052,.052,.018,12))
  bore.rotation.x=Math.PI/2
  for(const z of [-1.34,1.37]){
    const wheel=new T.Group();wheel.position.set(side*.96,.36,z);car.add(wheel)
    tires.push(wheel)
    const tire=part(0,0,0,1,1,1,0x1d201e,new T.CylinderGeometry(.36,.36,.28,20),wheel)
    tire.rotation.z=Math.PI/2
    const rim=part(side*.145,0,0,1,1,1,0x727870,new T.CylinderGeometry(.235,.235,.018,12),wheel)
    rim.rotation.z=Math.PI/2
    const recess=part(side*.158,0,0,1,1,1,0x2d332f,new T.CylinderGeometry(.197,.197,.016,12),wheel)
    recess.rotation.z=Math.PI/2
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5
      const spoke=part(side*.17,Math.cos(a)*.10,Math.sin(a)*.10,.018,.20,.042,0xaaa99b,shapes.box,wheel)
      spoke.rotation.x=a
    }
    const hub=part(side*.183,0,0,1,1,1,0x777d74,new T.CylinderGeometry(.065,.065,.028,10),wheel)
    hub.rotation.z=Math.PI/2
  }
}
const bumperOriginal=bumper.geometry.attributes.position.array.slice()
function updateBody(){
  const pos=bumper.geometry.attributes.position
  for(let i=0;i<pos.count;i++){
    const [x,y,z]=bumperOriginal.subarray(i*3,i*3+3)
    const deformation=corners.get(Math.sign(x)).wear*Math.abs(x)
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
const selector=$('#route-select')
for(const item of routes){const option=document.createElement('option');option.value=item.id;option.textContent=item.city+' · '+item.name;selector.append(option)}
if(route.custom){const option=document.createElement("option");option.value=route.id;option.textContent=route.city+" · "+route.name;selector.append(option)}
selector.value=route.id
function switchDrive(area){
  if(state==='pause'&&!confirm('Zakończyć bieżącą jazdę i zmienić tryb?'))return
  const url=new URL(location.href)
  if(area)url.searchParams.set('free',area)
  else {url.searchParams.delete('free');if(!url.searchParams.has('route'))url.searchParams.set('route','gizycko')}
  location.assign(url.href)
}
document.querySelectorAll('[data-free]').forEach(button=>button.onclick=()=>switchDrive(button.dataset.free))
$('#leave-free').onclick=()=>switchDrive(null)
function requestRouteChange(id,from,to,area){
 if(id==='global'&&!from)return false
 if(id===route.id&&(id==='global'?from===new URLSearchParams(location.search).get('global'):id!=='custom'||from===route.start&&to===route.finish))return false
 if(state==='drive')return false
 if(state==='pause'&&!window.confirm('Zmiana trasy zakończy obecną próbę. Wybrać nową trasę?'))return false
 const url=new URL(location.href);url.searchParams.set('route',id)
 url.searchParams.delete('area');url.searchParams.delete('global')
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
const refreshContext=mapContext()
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
const drivingMouse=()=>mouseMode&&state==='drive'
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
function menu(mode){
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
    $('#record').textContent='Odkrywaj miasto'
    $('#xp-goal').textContent='Ręczne sterowanie · bez mety i XP. Przytrzymaj hamulec, aby cofać. U lub ↶ zawraca.'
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
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keys.add(el.dataset.key)}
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
  while(dt>0&&state==='drive'){step(Math.min(dt,1/100));dt-=.01}
  if(state==='drive'||previous!==state)draw()
  if(state==='drive')engine.update(rpm,gear,load,brake,blip,v)
  previous=state
  requestAnimationFrame(tick)
}
addEventListener('resize',()=>{previous=''})
if(roam)roam.mount()
menu('menu');requestAnimationFrame(tick)
