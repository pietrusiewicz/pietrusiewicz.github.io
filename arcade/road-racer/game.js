// Original low-poly road coupe. Forward is -Z; +Z is the rear.
const car=new T.Group()
scene.add(car)
const bodyColor=0x9c4332,black=0x222522,glass=0x263e46,trim=0x343936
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
loft([bodyRing(1.92,.94,.55,.28,.09),bodyRing(2.15,.85,.58,.32,.09)],trim)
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
const tires=[],lamps=[]
for(const side of [-1,1]){
  // Rear lamp housing with a warm red running light and brighter brake.
  part(side*.64,.759,2.151,.41,.186,.035,0x431d19)
  lamps.push(part(side*.68,.786,2.175,.32,.10,.026,0xd12e21))
  part(side*.51,.715,2.175,.071,.061,.026,0xd4a374)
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
const $=s=>document.querySelector(s), keys=new Set()
let state='menu',s=0,v=0,x=0,angle=0,steer=0,t=0,best=0,gear=1,rpm=900
// Keep the original Giżycko record key for lossless compatibility.
try{const saved=Number(localStorage.getItem(route.recordKey));best=Number.isFinite(saved)&&saved>0?saved:0}catch{}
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
selector.value=route.id
selector.onchange=()=>{
 if(state==='pause'&&!window.confirm('Zmiana trasy zakończy obecną próbę. Wybrać nową trasę?')){selector.value=route.id;return}
 const url=new URL(location.href);url.searchParams.set('route',selector.value);location.assign(url.href)
}
$('#route-city').textContent='Mazury · '+route.city
$('#mini-title').textContent='Trasa przejazdu ul. '+route.name
syncSound()
function clock(n){return Math.floor(Math.round(n*100)/6000)+':'+((Math.round(n*100)%6000)/100).toFixed(2).padStart(5,'0')}
// North-up navigation from the exact same smoothed centreline as the road.
const mapSamples=Array.from({length:Math.ceil(lengthM/8)+1},(_,i)=>frame(Math.min(i*8,lengthM)).p)
const minX=Math.min(...mapSamples.map(p=>p.x)),maxX=Math.max(...mapSamples.map(p=>p.x))
const minZ=Math.min(...mapSamples.map(p=>p.z)),maxZ=Math.max(...mapSamples.map(p=>p.z))
const mapScale=Math.min(116/Math.max(1,maxX-minX),160/Math.max(1,maxZ-minZ))
const mapPoint=p=>[72+(p.x-(minX+maxX)/2)*mapScale,96+(p.z-(minZ+maxZ)/2)*mapScale]
const mapPath=mapSamples.map((p,i)=>(i?'L':'M')+mapPoint(p).map(n=>n.toFixed(2)).join(' ')).join(' ')
$('#mini-track').setAttribute('d',mapPath)
$('#mini-progress').setAttribute('d',mapPath)
for(const [id,p] of [['#mini-start',mapSamples[0]],['#mini-finish',mapSamples.at(-1)]]){
 const [mx,my]=mapPoint(p);$(id).setAttribute('transform','translate('+mx+' '+my+')')
}
function drawMap(at){
  const [mx,my]=mapPoint(at)
  const heading=(angle-frame(s).yaw)*180/Math.PI
  $('#mini-player').setAttribute('transform','translate('+mx.toFixed(2)+' '+my.toFixed(2)+') rotate('+heading.toFixed(2)+')')
  $('#mini-progress').setAttribute('stroke-dasharray',(s/lengthM).toFixed(4)+' 1')
}
// Automatic transmission display: speed-based ratios and hysteretic shifts.
// This does not alter the arcade acceleration or braking characteristics.
const upshift=[11.5,20,29,38],rpmRatio=[490,300,218,164,128]
function transmission(dt){
  while(gear<5&&v>=upshift[gear-1])gear++
  while(gear>1&&v<upshift[gear-2]*.74)gear--
  const target=T.MathUtils.clamp(900+v*rpmRatio[gear-1],900,7400)
  rpm+=(target-rpm)*Math.min(1,13*dt)
}
const canvas=renderer.domElement
let mouseMode=false, lastX=null, wheel=0, pedals=0, idle=0
function releaseMouse(){
  lastX=null;wheel=pedals=idle=0
}
function chooseMouse(enabled){
  mouseMode=enabled
  $('#mouse').setAttribute('aria-pressed',String(enabled))
  $('#keyboard').setAttribute('aria-pressed',String(!enabled))
  menu(state)
}
$('#mouse').onclick=()=>chooseMouse(true)
$('#keyboard').onclick=()=>chooseMouse(false)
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
  $('#meter').hidden=!drivingMouse()
  $('#minimap').hidden=mode!=='drive'
  $('aside').hidden=mode==='drive'
  $('#race-hud').hidden=$('#touch').hidden=mode!=='drive'
  $('#arcade-header').hidden=mode==='drive'
  window.ArcadeXP?.refresh?.()
  $('#reset').hidden=mode!=='pause'
  $('#go').textContent=mode==='pause'?'Wznów ▶':mode==='finish'?'Jeszcze raz ▶':'Start ▶'
  $('p').innerHTML=(mode==='finish'?'<b>Meta · '+clock(t)+'</b>':mode==='pause'?'Pauza · '+clock(t):route.name+' · '+(lengthM/1000).toFixed(2).replace('.',',')+' km')+
    (mouseMode?'<br>Ruszaj myszą w lewo lub prawo. Zatrzymaj, by wyprostować.<br>Gaz · LPM lub W &nbsp; Hamulec · PPM lub S &nbsp; Esc · pauza':
    '<br>W / S &nbsp; gaz i hamulec &nbsp; · &nbsp; A / D &nbsp; skręt<br>Strzałki lub dotyk &nbsp; · &nbsp; Esc &nbsp; pauza')
  $('#record').textContent=best?'Rekord lokalny · '+clock(best):'Przejedź od bramki do bramki'
  const goal={gizycko:50,goldap:42,olecko:28}[route.id]
  $('#xp-goal').textContent=(best?best<=goal?'Trasa: 10/10 XP':'Trasa: 5/10 XP':'Trasa: 0/10 XP')+' · cel czasu: '+clock(goal)
}
function start(){
  if(state!=='pause'){s=v=x=angle=steer=t=0;gear=1;rpm=900}
  last=performance.now();menu('drive');engine.unlock().then(syncSound)
}
$('#go').onclick=start
$('#reset').onclick=()=>{state='menu';start()}
$('#pause').onclick=()=>menu('pause')
const codes={ArrowUp:'KeyW',ArrowDown:'KeyS',ArrowLeft:'KeyA',ArrowRight:'KeyD'}
addEventListener('keydown',e=>{
  if(e.repeat)return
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
// Neutral steering relaxes relative heading without changing the chosen lane.
// Longitudinal metric accounts for the longer/shorter arc of an offset line.
function step(dt){
  const off=Math.abs(x)>3.85
  const accel=braking()?-18:(keys.has('KeyW')||(pedals&1))?9:-1.6
  v=T.MathUtils.clamp(v+(accel-.004*v*v-(off?1.45*v:0))*dt,0,46)
  transmission(dt)
  if(!v&&!s)return
  t+=dt
  const input=steering(dt)
  steer+=(input-steer)*Math.min(1,10*dt)
  if(!input&&Math.abs(steer)<1e-5)steer=0
  angle=T.MathUtils.clamp(angle+(steer*Math.min(1.3,v*.13)-angle*3.1)*dt,-.65,.65)
  if(!steer&&Math.abs(angle)<1e-5)angle=0
  const before=frame(s-2).yaw,after=frame(s+2).yaw
  const curvature=Math.atan2(Math.sin(after-before),Math.cos(after-before))/4
  const metric=T.MathUtils.clamp(1+x*curvature,.7,1.3)
  const ds=v*Math.cos(angle)*dt/metric
  x+=v*Math.sin(angle)*dt
  if(Math.abs(x)>4.32){x=Math.sign(x)*4.32;angle=0}
  s+=ds
  if(s>=lengthM){
    s=lengthM
    if(!best||t<best){best=t;try{localStorage.setItem(route.recordKey,best)}catch{}}
    menu('finish')
  }
}
let chaseOffset=null,chaseDistance=-1,chaseStamp=0
function draw(){
  const {at,f,yaw}=frame(s)
  car.position.copy(at(x))
  car.rotation.set(0,yaw-angle,-steer*v*.001,'YXZ')
  for(const wheel of tires)wheel.rotation.x=-s/.36
  for(const lamp of lamps)lamp.material.emissive.setHex(braking()?0xff4924:0x460d08)
  if(drivingMouse())$('#meter i').style.left=(50+steer*48)+'%'
  const intro=state==='menu'
  if(intro){
    chaseOffset=null
    camera.position.copy(at(-3.8,2.45)).addScaledVector(f,-7.25)
    camera.lookAt(at(-2.2,1.08))
  }else{
    // Third-person chase: follow the road's curved frame, damping only lateral
    // motion so the camera never lags far behind the car at high speed.
    const now=performance.now(),dt=Math.min(.12,Math.max(0,(now-chaseStamp)/1000))
    if(chaseOffset===null||s<chaseDistance||s-chaseDistance>12)chaseOffset=x*.85
    else chaseOffset+=(x*.85-chaseOffset)*(1-Math.exp(-12*dt))
    chaseDistance=s;chaseStamp=now
    camera.position.copy(frame(s-7.9).at(chaseOffset,3.38))
    camera.lookAt(frame(s+9).at(chaseOffset,.75))
  }
  drawMap(car.position)
  $('#gear').textContent=gear
  $('#rpm').textContent=Math.round(rpm/50)*50
  $('#rpm-needle').setAttribute('transform','rotate('+(-135+270*T.MathUtils.clamp(rpm,0,8000)/8000).toFixed(2)+' 60 54)')
  $('#tachometer').setAttribute('aria-valuenow',Math.round(rpm))
  $('#speed').textContent=Math.round(v*3.6)
  $('#time').textContent=clock(t)
  $('progress').value=s/lengthM
  $('#distance').textContent=Math.abs(x)>3.85?'Pobocze':Math.ceil(lengthM-s)+' m do mety'
  renderer.render(scene,camera)
}
let last=performance.now(), previous=''
function tick(now){
  let dt=Math.min(.12,(now-last)/1000);last=now
  while(dt>0&&state==='drive'){step(Math.min(dt,1/100));dt-=.01}
  if(state==='drive'||previous!==state)draw()
  if(state==='drive')engine.update(rpm,gear,keys.has('KeyW')||(pedals&1),braking())
  previous=state
  requestAnimationFrame(tick)
}
addEventListener('resize',()=>{previous=''})
menu('menu');requestAnimationFrame(tick)
