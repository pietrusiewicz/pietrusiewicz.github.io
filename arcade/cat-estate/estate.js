/* Standalone cat entry, sharing only the existing verified scene/model scripts. */
(function(){
 const entry=document.currentScript,assets=new URL(entry.dataset.assets,location.href),road=new URL('../road-racer/',location.href),$=s=>document.querySelector(s);
 if(new URLSearchParams(location.search).get('play')!=='1')return;
 const loading=$('#estate-loading'),title=$('#estate-loading-title'),message=$('#estate-loading-text'),retry=$('#estate-retry'),arcade=$('#arcade-header .arcade-back').href;
 loading.hidden=false;$('#cat-menu').hidden=true;
 function script(base,name,version){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=new URL(name+'?v='+version,base).href;s.async=false;s.onload=resolve;s.onerror=()=>reject(Error('Nie udało się wczytać '+name));document.head.append(s);});}
 async function start(){
  await script(road,'vendor/three.min.js','lazy1');await script(road,'weg-graph.js','lazy1');
  // The shared renderer only needs a free graph and scene-mode flags. There
  // is deliberately no Road Racer route selection, car simulation, audio or XP.
  window.freeGraph=WEG_GRAPH;window.route=Object.freeze({id:'cat-estate',city:'Węgorzewo',custom:false,corridor:false,online:false,regional:false});
  await script(road,'context-wegorzewo.js','lazy1');await script(road,'scenery.js','lazy1');await script(assets,'osm-scene-kit.js','windows1');await script(road,'houses.js','windows1');
  message.textContent='Budowanie osiedla…';await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  await script(road,'world.js','global-window2');await script(road,'free-city.js','online-gps1');await script(road,'free-drive.js','online-gps1');await script(road,'cat-drive.js','cat-estate1');
  if(!window.CatDrive)throw Error('Nie działa scena 3D. Sprawdź obsługę WebGL.');
  // Keep runtime geometry/motion untouched; adapt the shared HUD to this
  // game's own direct URL, title and actions instead of the racing garage.
  $('.cat-bar strong').textContent='🐈 Kocie osiedle';
  const menu=$('#cat-return'),actions=document.createElement('nav');actions.className='estate-actions';actions.setAttribute('aria-label','Menu gry');menu.before(actions);menu.textContent='Menu';menu.href=location.pathname;actions.append(menu);
  for(const [id,label,href] of [['cat-restart','Od nowa','?play=1'],['cat-arcade','Arcade',arcade]]){const a=document.createElement('a');a.id=id;a.textContent=label;a.href=href;actions.append(a);}
  loading.hidden=true;
 }
 start().catch(error=>{title.textContent='Nie udało się uruchomić';message.textContent=error.message||'Wystąpił błąd.';retry.hidden=false;});
})();
