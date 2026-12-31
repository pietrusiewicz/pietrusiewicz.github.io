// Lightweight garage: no WebGL, road graph, terrain or building extract.
document.body.classList.add('rr-menu-stage')
const $=s=>document.querySelector(s)
const getSetting=key=>{try{return localStorage.getItem(key)}catch{return null}}
const putSetting=(key,value)=>{try{localStorage.setItem(key,value)}catch{}}
let assisted=getSetting('rr-assist')==='1'
function storedTime(key){const n=Number(getSetting(key));return Number.isFinite(n)&&n>0?n:0}
function modeTime(key){return assisted?storedTime(key+'-assisted')||(!storedTime(key+'-manual')?storedTime(key):0):storedTime(key+'-manual')}
function clock(n){return Math.floor(Math.round(n*100)/6000)+':'+((Math.round(n*100)%6000)/100).toFixed(2).padStart(5,'0')}
function requestRouteChange(id,from,to,area){
 const url=new URL(location.href);url.searchParams.set('route',id);url.searchParams.delete('free');url.searchParams.delete('global')
 if(id==='global'){if(!from)return false;url.searchParams.set('global',from)}
 if(id==='custom'){
  url.searchParams.set('start',from);url.searchParams.set('finish',to);url.searchParams.set('area',area||'goldap')
 }else{for(const key of ['start','finish','area'])url.searchParams.delete(key)}
 location.assign(url.href);return true
}
function showPanel(id){
 document.querySelectorAll('.panel').forEach(p=>p.hidden=p.id!==id)
 document.querySelectorAll('.pages button[aria-controls]').forEach(b=>b.setAttribute('aria-pressed',String(b.id==='tab-'+id)))
 $(id==='settings'?'#settings-controls':'#quick-controls').append($('#controls'))
 $('.strip').hidden=false;$('#go').hidden=id==='free-panel';$('aside').scrollTop=0
}
document.querySelectorAll('.pages button,[data-show]').forEach(b=>b.onclick=()=>showPanel(b.dataset.show||b.getAttribute('aria-controls')))
const modes={keyboard:['Klawiatura','W/S gaz i hamulec, A/D skręt.'],mouse:['Mysz','Przesuwaj mysz, aby skręcić. LPM gaz, PPM hamulec.'],'touch-mode':['Dotyk','Przyciski na ekranie.']}
function setControls(id){
 for(const key of Object.keys(modes))$('#'+key).setAttribute('aria-pressed',String(key===id))
 $('#input-label').textContent=modes[id][0]+' →';$('#help').textContent=modes[id][1]
}
for(const id of Object.keys(modes))$('#'+id).onclick=()=>{setControls(id);putSetting('rr-controls',id)}
const saved=getSetting('rr-controls')
setControls(Object.hasOwn(modes,saved)?saved:matchMedia('(pointer:coarse)').matches?'touch-mode':'keyboard')
const selector=$('#route-select')
for(const item of routes){const option=document.createElement('option');option.value=item.id;option.textContent=item.city+' · '+item.name;selector.append(option)}
selector.onchange=()=>requestRouteChange(selector.value)
document.querySelectorAll('[data-free]').forEach(b=>b.onclick=()=>{
 const url=new URL(location.href);url.searchParams.set('free',b.dataset.free);location.assign(url.href)
})
$('#go').textContent='Start ▶'
$('#go').onclick=()=>requestRouteChange(selector.value)
const routeBest=()=>{$('#record').textContent=(assisted?'Asysta · ':'Ręcznie · ')+(modeTime(route.recordKey)?'Rekord '+clock(modeTime(route.recordKey)):'Pierwsza próba')}
function showAssist(){$('#assist').textContent='Asysta zakrętów · '+(assisted?'włączona':'wyłączona');$('#assist').setAttribute('aria-pressed',String(assisted));routeBest()}
$('#assist').onclick=()=>{assisted=!assisted;putSetting('rr-assist',assisted?'1':'0');showAssist()}
showAssist()
let audio={muted:false,volume:.55}
try{const data=JSON.parse(getSetting('rr-audio-v1')||'{}');audio={muted:data.muted===true,volume:Number.isFinite(data.volume)?Math.max(0,Math.min(1,data.volume)):.55}}catch{}
function soundSettings(){$('#sound-volume').value=Math.round(audio.volume*100);$('#sound-mute').textContent=audio.muted?'Włącz dźwięk':'Wycisz silnik';$('#sound-mute').setAttribute('aria-pressed',String(audio.muted))}
$('#sound-volume').oninput=e=>{audio.volume=Number(e.target.value)/100;putSetting('rr-audio-v1',JSON.stringify(audio))}
$('#sound-mute').onclick=()=>{audio.muted=!audio.muted;putSetting('rr-audio-v1',JSON.stringify(audio));soundSettings()}
soundSettings()
$('#route-city').textContent='Mazury · Wybierz obszar'
$('#heading').textContent='Road Racer'
$('#road').textContent=route.city+' · '+route.name
$('#km').textContent=(route.distanceM/1000).toFixed(2).replace('.',',')+' km'
$('#service').textContent='Gotowy'
$('#xp-goal').textContent='Wczytamy tylko wybraną trasę lub obszar Free Drive.'
const preview=$('#preview')
preview.classList.add('rr-menu-preview')
preview.innerHTML='<div class="rr-stage-copy"><small>MAZURY / WIRTUALNE DROGI</small><strong>Ruszaj w drogę.</strong><span>4 gotowe trasy · 2 lokalne obszary Free Drive</span><button type="button" class="rr-preview-map">Własna trasa →</button></div>'
function openCustomMap(){
 showPanel('routes')
 $('#route-map-open')?.click()
 $('#rr-custom-tab')?.click()
}
preview.querySelector('button').onclick=openCustomMap
const direct=document.createElement('button')
direct.type='button';direct.id='rr-direct-custom';direct.textContent='Własna trasa';direct.setAttribute('aria-haspopup','dialog')
$('#tab-routes').after(direct)
direct.onclick=openCustomMap

showPanel('garage')
window.ArcadeXP?.refresh?.()
