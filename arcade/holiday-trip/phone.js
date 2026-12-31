"use strict";
// Original in-game phone. Uses only this game's actual route, state and map.
(()=>{
 const phone=document.getElementById("game-phone"),launcher=document.getElementById("phone-open"),exit=document.getElementById("phone-close"),home=document.getElementById("phone-home"),app=document.getElementById("phone-app-title");
 const panels={home:document.getElementById("phone-home-screen"),map:document.getElementById("phone-map-screen"),travel:document.getElementById("phone-travel-screen")};
 let current="home";
 function show(name){current=name;for(const [k,p] of Object.entries(panels))p.hidden=k!==name;app.textContent={home:"Telefon",map:"Mapa",travel:"Podróż"}[name];home.hidden=name==="home";if(name==="map"&&state)refresh();if(name==="travel")refresh();}
 function refresh(){
  if(!state)return;
  const isCity=!state.airport&&!state.ground&&!state.ride;
  const stage=state.ride?"Na pokładzie: "+Math.min(100,Math.floor(state.ride.elapsed/state.ride.duration*100))+"%":state.ground?(state.groundChecked?"Gotowy do wejścia":"Oczekiwanie na odbiór"):state.airport?(state.airport==="departure"?"Terminal odlotów":"Terminal przesiadkowy"):"Zwiedzanie Lipawy";
  document.getElementById("phone-stage").textContent=stage;
  document.getElementById("phone-clock").textContent=isCity?time(state.minutes):"Podróż";
  document.getElementById("phone-transport").textContent=transports[selected].name;
  document.getElementById("phone-route").textContent=selected==="plane"?trip.air:trip.land;
  document.getElementById("phone-wallet").textContent=state.wallet+" €";
  document.getElementById("phone-arrival").textContent=time(transports[selected].arrival)+" (czas gry)";
  document.getElementById("phone-missions").textContent=Object.values(state.done).filter(Boolean).length+" / 3";
  document.getElementById("phone-map-note").textContent=state.ride?"Mapa miasta będzie dostępna po przyjeździe. Jesteś w podróży.":isCity?"OpenStreetMap • śledzenie pozycji i wybór celu":"Schemat fikcyjnego miejsca podróży.";
  document.querySelector(".phone-map-panel").hidden=!!state.ride;
 }
 function closePhone(){if(!phone.open)return;phone.close();if(state)state.paused=false;keys.clear();launcher.setAttribute("aria-expanded","false");launcher.focus({preventScroll:true});}
 function openPhone(){if(mode!=="play"||!state||state.paused||phone.open)return;if(document.pointerLockElement)document.exitPointerLock();clearDrag();keys.clear();state.paused=true;refresh();show("home");phone.showModal();launcher.setAttribute("aria-expanded","true");exit.focus({preventScroll:true});}
 launcher.addEventListener("click",openPhone);exit.addEventListener("click",closePhone);home.addEventListener("click",()=>show("home"));
 phone.querySelectorAll("[data-phone-app]").forEach(b=>b.addEventListener("click",()=>{show(b.dataset.phoneApp);home.focus({preventScroll:true});}));
 phone.addEventListener("keydown",e=>e.stopPropagation());
 phone.addEventListener("cancel",e=>{e.preventDefault();closePhone();});
 phone.addEventListener("click",e=>{if(e.target===phone){const r=phone.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePhone();}});
 // Capture the game's controls while the modal owns focus, but retain normal
 // Tab, Enter/Space activation and native scrolling of phone contents.
 window.addEventListener("keydown",e=>{
  if(phone.open){if(e.key==="Escape"||e.key.toLowerCase()==="p"){e.preventDefault();e.stopImmediatePropagation();closePhone();return;}if(["w","a","s","d","v","e","j","l","i","k"].includes(e.key.toLowerCase())){e.preventDefault();e.stopImmediatePropagation();}return;}
  if(e.key.toLowerCase()==="p"&&!e.repeat&&mode==="play"&&!state?.paused){e.preventDefault();e.stopImmediatePropagation();openPhone();}
 },true);
})();