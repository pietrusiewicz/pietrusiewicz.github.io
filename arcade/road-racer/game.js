const car=new T.Group()
scene.add(car)
const red=0xef341c, black=0x141928, white=0xfff4dd
function part(x,y,z,w,h,d,color,geo=shapes.box){
  const m=mesh(geo,{color},car)
  m.position.set(x,y,z);m.scale.set(w,h,d)
  return m
}
const shade=part(.12,.038,-.05,2.54,.01,4.43,0x111524)
shade.material.transparent=true
shade.material.opacity=.55
part(0,.39,0,2,.29,4.2,black)
part(0,.73,0,2.04,.55,4.15,red)
part(0,1.23,.15,1.74,.61,2.18,black)
part(0,1.27,1.26,1.66,.68,.09,0x294965).rotation.x=-.58
part(0,1.56,.14,1.85,.115,1.94,red)
part(0,.48,2.1,1.95,.11,.08,0x404552)
part(0,.79,2.095,1.94,.26,.08,black)
part(0,.78,2.15,.54,.15,.035,white)
part(0,1.28,1.94,2.18,.09,.38,black)
const tires=[],lamps=[]
for(const side of [-1,1]){
  const x=side*.79
  part(x,1.11,1.94,.09,.26,.2,black)
  part(side*.145,1.624,.14,.19,.014,1.94,white)
  part(side*.145,1.012,1.8,.19,.012,.55,white)
  part(side*1.1,1.14,-.74,.29,.15,.21,red)
  part(x,.33,2.1,.24,.14,.15,0x696b75)
  for(let i=0;i<3;i++)lamps.push(part(side*(.48+i*.16),.8,2.15,.11,.18,.04,0xff2211))
  for(const z of [-1.34,1.37]){
    const tire=part(side*.95,.385,z,1,1,1,0x11151c,new T.CylinderGeometry(.375,.375,.34,16))
    tire.rotation.z=Math.PI/2;tires.push(tire)
    part(side*1.13,.385,z,1,1,1,0xdedacc,new T.CylinderGeometry(.22,.22,.025,8)).rotation.z=Math.PI/2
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
  for(const wheel of tires)wheel.rotation.x=-s/.375
  for(const lamp of lamps)lamp.material.emissive.setHex(braking()?0xff4924:0x9a0800)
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
  $('#rpm-fill').style.width=(rpm/7400*100).toFixed(1)+'%'
  $('#rpm-fill').classList.toggle('redline',rpm>6500)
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
