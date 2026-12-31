"use strict";
// Original in-game phone. Uses only this game's actual route, state and map.
(()=>{
 const phone=document.getElementById("game-phone"),launcher=document.getElementById("phone-open"),exit=document.getElementById("phone-close"),home=document.getElementById("phone-home"),app=document.getElementById("phone-app-title");
 const panels={home:document.getElementById("phone-home-screen"),map:document.getElementById("phone-map-screen"),travel:document.getElementById("phone-travel-screen")};
 let current="home",liveJourney=false,lastRefresh=-Infinity;
 const journeyPanel=document.getElementById("phone-journey-map"),liveButton=document.getElementById("journey-map-live");
 const rideMap=()=>state&&HolidayJourneyMap.snapshot(state.ride);
 function setJourneyLive(on){liveJourney=!!on;if(state&&phone.open)state.paused=!liveJourney;liveButton.setAttribute("aria-pressed",String(liveJourney));liveButton.textContent=liveJourney?"Wstrzymaj podróż":"Kontynuuj podróż z mapą";}
 function updateJourney(){const data=rideMap();journeyPanel.hidden=!data;if(!data)return;const marker=document.getElementById("journey-map-marker");marker.setAttribute("transform",`translate(${data.x.toFixed(2)} ${data.y.toFixed(2)})`);marker.dataset.progress=data.progress.toFixed(4);marker.dataset.leg=String(data.leg);document.getElementById("journey-map-trail").setAttribute("points",data.trail.map(p=>p.join(",")).join(" "));document.getElementById("journey-map-leg").textContent=data.arrived?"Lipawa · przyjazd":`${data.from} → ${data.to}`;document.getElementById("journey-map-progress").value=data.pct;document.getElementById("journey-map-percent").textContent=data.pct+"%";document.getElementById("journey-map-remaining").textContent=`Etap ${data.leg}/${data.legs} · pozostało ${data.remaining} s symulacji`;}
 function show(name){if(name!=="map"&&liveJourney)setJourneyLive(false);current=name;for(const [k,p] of Object.entries(panels))p.hidden=k!==name;app.textContent={home:"Telefon",map:"Mapa",travel:"Podróż"}[name];home.hidden=name==="home";if(name==="map"&&state)refresh();if(name==="travel")refresh();}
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
  document.getElementById("phone-map-note").textContent=state.ride?(rideMap()?"Schemat trasy i symulowana pozycja, nie GPS. Otwarty telefon domyślnie zatrzymuje podróż; możesz włączyć śledzenie na żywo.":"Mapa miasta będzie dostępna po przyjeździe. Jesteś w podróży."):isCity?"OpenStreetMap • śledzenie pozycji i wybór celu":"Schemat fikcyjnego miejsca podróży.";
  document.querySelector(".phone-map-panel").hidden=!!state.ride;updateJourney();
 }
 function closePhone(){if(!phone.open)return;setJourneyLive(false);phone.close();if(state)state.paused=false;keys.clear();launcher.setAttribute("aria-expanded","false");launcher.focus({preventScroll:true});}
 function openPhone(){if(mode!=="play"||!state||state.paused||phone.open)return;if(document.pointerLockElement)document.exitPointerLock();clearDrag();keys.clear();state.paused=true;setJourneyLive(false);refresh();show("home");phone.showModal();launcher.setAttribute("aria-expanded","true");exit.focus({preventScroll:true});}
 liveButton.addEventListener("click",()=>{if(current==="map"&&rideMap()&&phone.open){setJourneyLive(!liveJourney);refresh();}});
 window.HolidayPhone=Object.freeze({refreshJourney(){if(phone.open&&current==="map"&&liveJourney&&performance.now()-lastRefresh>100){lastRefresh=performance.now();refresh();}},closeForStage(){if(phone.open)closePhone();}});
 launcher.addEventListener("click",openPhone);exit.addEventListener("click",closePhone);home.addEventListener("click",()=>show("home"));
 phone.querySelectorAll("[data-phone-app]").forEach(b=>b.addEventListener("click",()=>{show(b.dataset.phoneApp);home.focus({preventScroll:true});}));
 phone.addEventListener("keydown",e=>e.stopPropagation());
 phone.addEventListener("cancel",e=>{e.preventDefault();closePhone();});
 phone.addEventListener("click",e=>{if(e.target===phone){const r=phone.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePhone();}});
 // Capture the game's controls while the modal owns focus, but retain normal
 // Tab, Enter/Space activation and native scrolling of phone contents.
 window.addEventListener("keydown",e=>{
  if(phone.open){if(e.key==="Escape"||["p","m"].includes(e.key.toLowerCase())){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)closePhone();return;}if(["w","a","s","d","v","e","j","l","i","k"].includes(e.key.toLowerCase())){e.preventDefault();e.stopImmediatePropagation();}return;}
  if(["p","m"].includes(e.key.toLowerCase())&&!e.repeat&&mode==="play"&&!state?.paused&&!e.target?.isContentEditable&&!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName||"")){e.preventDefault();e.stopImmediatePropagation();openPhone();}
 },true);
})();