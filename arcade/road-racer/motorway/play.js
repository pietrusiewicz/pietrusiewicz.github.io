'use strict'
const $=id=>document.getElementById(id),canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d')
let net,car,speed=0,gas=false,brake=false,last=0,roads=[],cell=''
function reset(){
 car=drive(net,net.starts[+$('start').value]);speed=0;cell='';gas=brake=false
}
async function load(mode){
 const file='/road-racer-maps/packs/osm-20261231-v2/motor-'+$('region').value+'/roads.json'
 speed=0;car=null;net=null
 $('start').hidden=true
 for(const id of ['region','save','removePack'])$(id).disabled=true
 $('info').textContent='Sprawdzam dane…'
 $('hud').textContent=$('fork').textContent=''
 try{
  const c=await caches.open('rr-motorway-data-1')
  if(mode==='remove')await c.delete(file)
  const r=mode==='save'?await fetch(file,{cache:'no-store',signal:AbortSignal.timeout(20000)}):await c.match(file)
  if(!r){$('info').textContent='Brak danych offline dla tego wycinka.';return}
  if(!r.ok)throw Error()
  const data=await r.clone().json()
  net=network(data)
  if(!net.starts.length)throw Error()
  if(mode==='save')await c.put(file,r)
  $('start').replaceChildren(...net.starts.map((e,i)=>{
   const compass=['E','SE','S','SW','W','NW','N','NE'][Math.round(e.angle*4/Math.PI+8)%8]
   return new Option((e.w.ref||'Wjazd')+' → '+compass+' · start '+(i+1),i)
  }))
  $('start').hidden=false
  $('info').textContent='Zapisano lokalnie · wybierz start'
  reset()
 }catch{$('info').textContent='Błąd odczytu lub pobrania. Sprawdź połączenie i pamięć.'}
 finally{for(const id of ['region','save','removePack'])$(id).disabled=false}
}
$('save').onclick=()=>load('save')
$('removePack').onclick=()=>load('remove')
$('region').onchange=()=>load()
$('start').onchange=()=>{reset();$('start').blur()}
function turn(){
 const f=car?.fork()
 if(f?.options.length)car.choice=(car.choice+1)%f.options.length
}
$('turn').onclick=turn
for(const id of ['gas','brake']){
 const b=$(id)
 b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);if(id==='gas')gas=true;else brake=true}
 b.onlostpointercapture=()=>{if(id==='gas')gas=false;else brake=false}
}
onkeydown=e=>{
 if(e.target.tagName==='SELECT'&&e.target===document.activeElement)return
 if(e.key==='ArrowUp')gas=true
 if(e.key==='ArrowDown')brake=true
 if(['ArrowRight','ArrowLeft'].includes(e.key)&&!e.repeat)turn()
}
onkeyup=e=>{if(e.key==='ArrowUp')gas=false;if(e.key==='ArrowDown')brake=false}
onblur=()=>{gas=brake=false;speed=0}
function frame(t){
 const dt=Math.min(.1,(t-last)/1000);last=t
 requestAnimationFrame(frame)
 if(canvas.width!==innerWidth||canvas.height!==innerHeight){canvas.width=innerWidth;canvas.height=innerHeight}
 ctx.fillStyle='#193c40';ctx.fillRect(0,0,innerWidth,innerHeight)
 if(!car)return
 speed=Math.min(36,Math.max(0,speed+dt*(brake?-16:gas?8:-2)))
 car.move(dt*speed)
 if(car.end)speed=0
 const e=car.edge,x=e.x+(e.u-e.x)*car.offset/e.len,y=e.y+(e.v-e.y)*car.offset/e.len
 const key=Math.floor(x/500)+','+Math.floor(y/500)
 if(key!==cell){roads=net.view(x,y);cell=key}
 ctx.save();ctx.translate(innerWidth/2,innerHeight*.55);ctx.scale(2,2);ctx.translate(-x,-y)
 ctx.lineCap='round'
 const levels=new Map()
 for(const r of roads){
  if(Math.abs(r.x-x)>innerWidth/4+r.len||Math.abs(r.y-y)>innerHeight/3+r.len)continue
  if(!levels.has(r.w.layer))levels.set(r.w.layer,[])
  levels.get(r.w.layer).push(r)
 }
 for(const level of levels.values())for(let pass=0;pass<3;pass++)for(const r of level){
  ctx.beginPath();ctx.moveTo(r.x,r.y);ctx.lineTo(r.u,r.v)
  if(pass===0){ctx.strokeStyle=r.w.bridge?'#ffe099':'#0a1c24';ctx.lineWidth=10;ctx.stroke();continue}
  if(pass===1){ctx.strokeStyle=r.w.tunnel?'#273338':r.w.bridge?'#8698aa':'#596c7a';ctx.lineWidth=8;ctx.stroke();continue}
  ctx.strokeStyle='#c9d6d9';ctx.lineWidth=.6;ctx.setLineDash([4,5]);ctx.stroke();ctx.setLineDash([])
 }
 const selected=car.fork()?.options[car.choice]
 if(selected){
  ctx.beginPath();ctx.moveTo(selected.x,selected.y)
  let r=selected
  for(let m=0;r&&m<90;m+=r.len){
   ctx.lineTo(r.u,r.v)
   const opts=net.next(r)
   if(opts.length!==1)break
   r=opts[0]
  }
  ctx.strokeStyle='#96efce';ctx.lineWidth=2;ctx.stroke()
 }
 ctx.translate(x,y);ctx.rotate(e.angle);ctx.fillStyle='#ff8055';ctx.fillRect(-6,-3,12,6)
 ctx.fillStyle='#fff';ctx.fillRect(1,-2,2,4);ctx.restore()
 $('hud').textContent=(e.w.ref||e.w.kind)+' · '+Math.round(speed*3.6)+' km/h · '+(car.metres/1000).toFixed(2)+' km'+(e.w.bridge?' · wiadukt / most':e.w.tunnel?' · tunel':'')
 const f=car.fork(),o=f?.options[car.choice]
 $('fork').textContent=car.end?'Koniec dostępnej sieci':!f?'Kontynuuj jazdę':Math.ceil(f.m)+' m · '+(!o?'koniec danych':(o.w.kind.endsWith('_link')?'łącznica ':'')+(o.w.ref||o.w.kind)+' '+(car.choice+1)+'/'+f.options.length)
}
navigator.serviceWorker?.register('sw.js').catch(()=>$('info').textContent='Nie zapisano aplikacji offline')
load();requestAnimationFrame(frame)
