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
let state='menu',s=0,v=0,x=0,angle=0,steer=0,t=0,best=0
try{best=Number(localStorage.getItem('rr-01'))||0}catch{}
function clock(n){return Math.floor(Math.round(n*100)/6000)+':'+((Math.round(n*100)%6000)/100).toFixed(2).padStart(5,'0')}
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
  $('#meter').hidden=!drivingMouse()
  $('aside').hidden=mode==='drive'
  $('header').hidden=$('#touch').hidden=mode!=='drive'
  $('#reset').hidden=mode!=='pause'
  $('#go').textContent=mode==='pause'?'Wznów ▶':mode==='finish'?'Jeszcze raz ▶':'Start ▶'
  $('p').innerHTML=(mode==='finish'?'<b>Meta · '+clock(t)+'</b>':mode==='pause'?'Pauza · '+clock(t):'Stanisława Moniuszki · '+(lengthM/1000).toFixed(2).replace('.',',')+' km')+
    (mouseMode?'<br>Ruszaj myszą w lewo lub prawo. Zatrzymaj, by wyprostować.<br>Gaz · LPM lub W &nbsp; Hamulec · PPM lub S &nbsp; Esc · pauza':
    '<br>W / S &nbsp; gaz i hamulec &nbsp; · &nbsp; A / D &nbsp; skręt<br>Strzałki lub dotyk &nbsp; · &nbsp; Esc &nbsp; pauza')
  $('#record').textContent=best?'Rekord lokalny · '+clock(best):'Przejedź od bramki do bramki'
}
function start(){
  if(state!=='pause')s=v=x=angle=steer=t=0
  last=performance.now();menu('drive')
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
  }else if(e.code==='Enter'&&state!=='drive'&&!e.target.closest?.('nav')){e.preventDefault();start()}
  else if(state==='drive')keys.add(codes[e.code]||e.code)
})
addEventListener('keyup',e=>keys.delete(codes[e.code]||e.code))
addEventListener('blur',()=>{if(state==='drive')menu('pause')})
for(const el of document.querySelectorAll('[data-key]')){
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);keys.add(el.dataset.key)}
  el.onpointerup=el.onlostpointercapture=el.onpointercancel=()=>keys.delete(el.dataset.key)
}
// Heading relative to the centreline. A soft return to parallel helps on touch.
function step(dt){
  const off=Math.abs(x)>3.85
  const accel=braking()?-18:(keys.has('KeyW')||(pedals&1))?9:-1.6
  v=T.MathUtils.clamp(v+(accel-.004*v*v-(off?1.45*v:0))*dt,0,46)
  if(!v&&!s)return
  t+=dt
  steer+=(steering(dt)-steer)*Math.min(1,10*dt)
  const ds=v*Math.cos(angle)*dt
  const turn=frame(s).yaw-frame(s+ds).yaw
  angle=T.MathUtils.clamp(angle+(steer*Math.min(1.3,v*.13)-angle*3.1)*dt-Math.sin(turn)*.8,-.65,.65)
  x+=v*Math.sin(angle)*dt
  if(Math.abs(x)>4.32){x=Math.sign(x)*4.32;angle=0}
  s+=ds
  if(s>=lengthM){
    s=lengthM
    if(!best||t<best){best=t;try{localStorage.setItem('rr-01',best)}catch{}}
    menu('finish')
  }
}
function draw(){
  const {at,f,yaw}=frame(s)
  car.position.copy(at(x))
  car.rotation.set(0,yaw-angle,-steer*v*.001,'YXZ')
  for(const wheel of tires)wheel.rotation.x=-s/.375
  for(const lamp of lamps)lamp.material.emissive.setHex(braking()?0xff4924:0x9a0800)
  if(drivingMouse())$('#meter i').style.left=(50+steer*48)+'%'
  const intro=state==='menu'
  camera.position.copy(at(intro?-3.8:x*.85,intro?2.45:3.38)).addScaledVector(f,intro?-7.25:-7.9)
  camera.lookAt(intro?at(-2.2,1.08):frame(s+9).at(x*.65,.75))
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
  previous=state
  requestAnimationFrame(tick)
}
addEventListener('resize',()=>{previous=''})
menu('menu');requestAnimationFrame(tick)
