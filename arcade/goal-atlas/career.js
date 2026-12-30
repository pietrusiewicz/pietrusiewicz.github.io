(function () {
  "use strict";
  const M=window.CareerModel, $=id=>document.getElementById(id);
  const KEY="virsliga-career-v1", ARCHIVE="goal-atlas-competition-save:";
  let state=M.fresh(), hasCareer=false;
  const validSave=raw=>raw?.version===1&&typeof raw.club==="string"&&!!M.club(raw.club);
  try {
    const raw=JSON.parse(localStorage.getItem(KEY));
    if(validSave(raw)){state=M.restore(raw);hasCareer=true;}
  } catch { /* No usable active save: start with an explicit club choice. */ }
  let selected=state.day, shown=new Date(state.day+"T00:00:00Z");
  let notice="";
  const dateText=(day,options={day:"numeric",month:"long",year:"numeric"}) => new Intl.DateTimeFormat("en-GB",{...options,timeZone:"UTC"}).format(new Date(day+"T00:00:00Z"));
  const text=(tag,content,cls)=>{let e=document.createElement(tag);e.textContent=content;if(cls)e.className=cls;return e;};
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));return true;}catch{return false;}}
  const league=()=>M.competition(state);
  let setupMode=null, setupArchive=null;
  function readArchive(id){
    const raw=JSON.parse(localStorage.getItem(ARCHIVE+id));
    if(!validSave(raw))return null;
    const restored=M.restore(raw);
    return restored.competition===id?restored:null;
  }
  function commitCareer(next,message){
    try{
      if(hasCareer&&next.competition!==state.competition)localStorage.setItem(ARCHIVE+state.competition,JSON.stringify(state));
      localStorage.setItem(KEY,JSON.stringify(next));
    }catch{
      if(hasCareer){$("setup-error").textContent="Unable to save. Your current career is unchanged.";return false;}
      message="Career started for this session. Browser storage unavailable.";
    }
    state=next;hasCareer=true;
    if($("career-setup").open)$("career-setup").close();
    setupMode=null;
    moveToDate();notice=message;showTab("hub",true);render();return true;
  }
  function fillSetupClubs(){
    const id=$("setup-league").value, select=$("career-club");
    setupArchive=null;
    if(setupMode==="first"){
      try{setupArchive=readArchive(id);}catch{ /* no accessible archive */ }
    }
    select.replaceChildren();
    if(setupArchive){
      const c=M.club(setupArchive.club), opt=text("option",c.name);opt.value=c.id;select.append(opt);
      select.disabled=true;$("start-career").textContent="Resume career";
      $("setup-note").textContent="A saved season already exists for this league.";
    }else{
      const opt=text("option","Choose a club");opt.value="";opt.disabled=true;opt.selected=true;select.append(opt);
      for(const c of M.clubsFor(id)){const item=text("option",c.name);item.value=c.id;select.append(item);}
      select.disabled=false;$("start-career").textContent="Start career";
      $("setup-note").textContent="Your club is locked for the season.";
    }
    $("setup-error").textContent="";
  }
  function openSetup(mode,id){
    setupMode=mode;const l=$("setup-league");l.replaceChildren();
    for(const c of M.competitions){const opt=text("option",c.name+" - "+c.country+" - "+c.season);opt.value=c.id;l.append(opt);}
    l.value=id;l.disabled=mode!=="first";
    $("setup-title").textContent=mode==="reset"?"Start a new season":"New career";
    $("setup-description").textContent=mode==="reset"?"Choose a club to replace this season. Other leagues are unchanged.":"Choose a league and club before starting the season.";
    $("cancel-setup").hidden=mode==="first";
    fillSetupClubs();$("career-setup").showModal();
  }
  function switchCompetition(id){
    if(id===state.competition)return;
    try{
      const saved=readArchive(id);
      if(saved){
        if(!commitCareer(saved,"Season loaded. Previous league progress saved.")){notice="Unable to save. Your current career is unchanged.";renderHero();}
      }else openSetup("switch",id);
    }catch{notice="Unable to switch without saving the current season.";renderHero();}
  }
  $("setup-league").onchange=fillSetupClubs;
  $("career-setup-form").onsubmit=e=>{
    e.preventDefault();
    const id=$("setup-league").value, club=$("career-club").value;
    if(setupArchive){commitCareer(setupArchive,"Saved season loaded.");return;}
    if(!M.clubsFor(id).some(c=>c.id===club))return;
    const next=M.editProfile(M.fresh(club,id),state.player);
    commitCareer(next,setupMode==="reset"?"New season started.":"Career started.");
  };
  $("cancel-setup").onclick=()=>{$("career-setup").close();setupMode=null;};
  $("career-setup").addEventListener("cancel",e=>{if(setupMode==="first")e.preventDefault();else setupMode=null;});
  function moveToDate(){selected=state.day;shown=new Date(state.day+"T00:00:00Z");}
  function changeState(next,message){
    state=next;save();moveToDate();notice=message||"";render();
  }
  function team(id){
    const c=M.club(id), el=text("div","", "team");
    const shield=text("span",c.short,"badge");shield.style.setProperty("--team",c.color);
    el.append(shield,text("strong",c.name));return el;
  }
  function vs(match){
    const target=$("versus");target.replaceChildren();
    if(match){target.append(team(match.home),text("span","VS","vs"),team(match.away));}
  }
  function ownMatch(r){return r&&r.matches.find(m=>m.home===state.club||m.away===state.club);}
  const svg=(tag,attrs,textValue)=>{const e=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(textValue)e.textContent=textValue;return e;};
  let regionZoom=false,mapLeague="";
  function renderTravel(match){
    const l=league(),map=$("travel-overlay"),canvas=$("travel-map"),title=$("travel-title"),type=$("travel-type"),note=$("travel-note"),detail=$("travel-detail");
    const latvia=l.countryCode==="LV",poland=l.countryCode==="PL",regional=poland&&l.id.startsWith("pl-wm-");
    if(mapLeague!==l.id){mapLeague=l.id;regionZoom=regional;}
    const zoom=regional&&regionZoom, box=zoom?POLAND_MAP.regionBox:[0,0,640,390], scale=box[2]/640;
    $("region-view").hidden=!regional;$("region-view").textContent=zoom?"Full Poland":"Regional zoom";
    $("region-view").setAttribute("aria-pressed",String(zoom));
    canvas.setAttribute("viewBox",box.join(" "));canvas.dataset.country=l.countryCode;canvas.dataset.zoom=zoom?"region":"country";
    const p=c=>!c?null:poland?POLAND_MAP.points[c.id]||null:latvia&&c.mapX!==null&&c.mapY!==null?[c.mapX,c.mapY]:null;
    const outline=$("travel-outline");outline.setAttribute("d",poland?POLAND_MAP.outline:latvia?LATVIA_MAP.outline:"");
    outline.style.strokeWidth=(1.5*scale)+"px";map.replaceChildren();
    const textStyle="font-size:"+(19*scale)+"px;stroke-width:"+(4.5*scale)+"px";
    if(zoom)map.append(svg("text",{x:box[0]+5*scale,y:box[1]+13*scale,class:"map-sea",style:"font-size:"+(15*scale)+"px"},"WARMIA-MASURIA"));
    else if(latvia||poland)map.append(svg("text",{x:45,y:35,class:"map-sea"},"BALTIC SEA"));
    for(const c of M.clubsFor(state)){
      const pos=p(c);
      if(pos)map.append(svg("circle",{cx:pos[0],cy:pos[1],r:3*scale,class:"map-town"}));
    }
    if(!match){title.textContent="Season completed";type.textContent="FINISH";detail.textContent="No further trips planned.";note.textContent=l.name;return;}
    const away=match.away===state.club,from=M.club(state.club),to=M.club(match.home),a=p(from),b=p(to);
    const same=a&&b&&Math.hypot(a[0]-b[0],a[1]-b[1])<.001;
    title.textContent=away?"Away fixture":"Home fixture";type.textContent=away?"AWAY":"HOME";
    detail.textContent=away?from.city+" → "+to.city:from.city+" - no away trip";
    const label=(c,point,kind)=>{
      if(!point)return;
      const place=poland?POLAND_MAP.towns[c.id]?.[3]||c.city:c.city;
      const center=box[0]+box[2]/2,right=point[0]<center;
      map.append(svg("circle",{cx:point[0],cy:point[1],r:7*scale,class:"map-"+kind,style:"stroke-width:"+(2*scale)+"px"}));
      map.append(svg("text",{x:point[0]+(right?9:-9)*scale,y:point[1]+(kind==="start"?-13:22)*scale,"text-anchor":right?"start":"end",class:"map-city",style:textStyle},place));
    };
    if(a&&b){
      if(away&&!same){
        const lift=Math.min(22*scale,Math.hypot(a[0]-b[0],a[1]-b[1])*.28);
        map.append(svg("path",{d:"M"+a.join(",")+" Q"+((a[0]+b[0])/2)+","+((a[1]+b[1])/2-lift)+" "+b.join(","),class:"map-route",style:"stroke-width:"+(4*scale)+"px;stroke-dasharray:"+(10*scale)+" "+(6*scale)}));
        label(from,a,"start");
      }
      label(to,b,"end");
      note.textContent=(poland?"Poland":latvia?"Latvia":l.country)+(zoom?" · regional view":"")+" - approximate town centres, not a road route or stadium"+(away&&same?" · same town":"");
    }else{
      // Keep genuine geography visible even if a town is not confirmed.
      if(away)label(from,a,"start");label(to,b,"end");
      note.textContent="Only confirmed town centres shown; route unavailable.";
    }
    $("travel-map-title").textContent=title.textContent+": "+detail.textContent;
  }
  $("region-view").onclick=()=>{regionZoom=!regionZoom;renderTravel(M.nextMatch(state));};
  function renderScene(){
    const club=M.club(state.club),l=league(),bg=document.querySelector(".career-bg"),key=l.id+"|"+club.id;
    if(bg.dataset.scene===key)return;
    const scene=StadiumScenes.forClub(club,l);
    bg.style.backgroundImage='url("data:image/svg+xml,'+encodeURIComponent(scene.svg)+'")';
    bg.dataset.scene=key;bg.dataset.sceneKind=scene.kind;bg.dataset.club=club.id;
    $("scene-name").textContent=club.name;
    $("scene-kind").textContent=scene.label+" · "+club.city;
  }
  function renderHero(){
    const match=M.nextMatch(state), round=M.nextRound(state), today=round&&round.day===state.day;
    renderTravel(match);
    $("career-date").textContent=dateText(state.day,{weekday:"short",day:"numeric",month:"long",year:"numeric"});
    if(match){
      const home=M.club(match.home), away=M.club(match.away);
      $("next-fixture").textContent=home.name+" vs "+away.name;
      $("fixture-date").textContent=dateText(match.day,{weekday:"long",day:"numeric",month:"long"})+" · Round "+match.number+" · "+(match.home===state.club?"Home":"Away");
      vs(match);
    }else{
      $("next-fixture").textContent="Season complete";
      $("fixture-date").textContent="All fixtures for your club are complete.";
      vs(null);
    }
    $("advance-fixture").disabled=!round||today;
    $("advance-fixture").textContent=round&&match&&round.day<match.day?"Advance to next league round →":"Advance to next fixture →";
    $("advance-day").disabled=!!today||state.day===league().end;
    const chance=M.highlight(state);
    $("play-highlight").hidden=!chance;
    $("simulate-round").hidden=!today;
    $("simulate-round").textContent=today&&ownMatch(round)?"Simulate match & league round":"Simulate league round (club bye)";
    $("career-status").textContent=notice || (today?(chance?"Matchday. Play or simulate the round.":"Matchday. Simulate the round to continue."):"Advance time with the calendar, or open training.");
  }
  function renderCalendar(){
    let year=shown.getUTCFullYear(),month=shown.getUTCMonth();
    $("month-label").textContent=dateText(new Date(Date.UTC(year,month,1)).toISOString().slice(0,10),{month:"long",year:"numeric"});
    $("prev-month").disabled=year*12+month<=Number(league().start.slice(0,4))*12+Number(league().start.slice(5,7))-1;
    $("next-month").disabled=year*12+month>=Number(league().end.slice(0,4))*12+Number(league().end.slice(5,7))-1;
    const grid=$("calendar-grid");grid.replaceChildren();
    for(const c of M.monthGrid(year,month)){
      const ev=M.dayEvent(state,c.day);
      const b=text("button",String(c.number));b.type="button";b.dataset.day=c.day;
      const label=dateText(c.day,{weekday:"long",day:"numeric",month:"long"});
      b.setAttribute("aria-label",label+(ev.type==="match"?", match":""));
      b.setAttribute("aria-pressed",String(c.day===selected));
      if(c.day===state.day){b.classList.add("current");b.setAttribute("aria-current","date");}
      if(c.day===selected)b.classList.add("selected");
      if(c.day<state.day)b.classList.add("past");if(!c.inMonth)b.classList.add("faded");
      if(ev.type==="match"){b.append(text("i","","match-dot"));}
      b.onclick=()=>{selected=c.day;renderCalendar();renderTraining();grid.querySelector('[data-day="'+selected+'"]')?.focus();};
      grid.append(b);
    }
    const ev=M.dayEvent(state,selected);$("selected-date").textContent=dateText(selected,{weekday:"long",day:"numeric",month:"long"});
    let desc="No fixture.";

    if(ev.type==="bye")desc="League round "+ev.round.number+" - your club has a bye."+(ev.finished?" Results complete.":"");
    if(ev.type==="match"){
      const m=ev.match,res=state.results[m.id];desc=M.club(m.home).name+" vs "+M.club(m.away).name+" · Round "+ev.round.number+(res?" · "+res.homeGoals+"-"+res.awayGoals+(state.highlights[m.id]?" (highlight played)":" (simulated)"):"");
    }
    if(selected<league().start||selected>league().end)desc="Outside this season.";
    $("selected-event").textContent=desc;
  }
  function renderTable(){
    const body=$("league-table");body.replaceChildren();
    const rows=M.standings(state);
    rows.forEach((c,i)=>{
      const tr=document.createElement("tr");if(c.id===state.club){tr.className="mine";tr.setAttribute("aria-label","Your club "+c.name);}
      [i+1,c.name,c.p,c.w,c.d,c.l,c.gf-c.ga,c.pts].forEach((value,j)=>tr.append(text("td",String(value),j===7?"point":"")));
      body.append(tr);
    });
    const mine=rows.find(c=>c.id===state.club);
    const rounds=M.roundsFor(state),played=rounds.filter(r=>M.complete(state,r)).length;
    $("season-progress").textContent=played+" / "+rounds.length+" league rounds resolved · Your club: "+mine.p+" / "+M.matchesPerClub(state)+" matches";
    if(played===rounds.length){
      const rank=rows.findIndex(c=>c.id===state.club)+1;
      $("path-message").textContent="Season finished in position "+rank+". Your career record is saved. Promotion and further divisions are planned for a later version.";
    }else $("path-message").textContent="Regional league season. Higher divisions are planned.";
  }
  function message(title,description){
    const el=text("div","","message");el.append(text("strong",title),text("p",description));return el;
  }
  function renderTraining(){
    const recorded=state.trainingDays.includes(selected);
    $("training-date").textContent=dateText(selected,{weekday:"short",day:"numeric",month:"short"})+
      (selected<league().start||selected>league().end?" · Outside the season.":selected>state.day?" · Advance to this date first.":recorded?" · Session recorded.":M.dayEvent(state,selected).type==="match"?" · Matchday.":" · Session available.");
    $("record-training").disabled=!M.canTrainOn(state,selected);
    $("record-training").textContent=recorded?"Training recorded":"Record selected day's training";
  }
  function renderClub(){
    const xp=$("arcade-xp");if(xp&&window.ArcadeXP){try{xp.textContent=window.ArcadeXP.readXP(localStorage)+" XP";}catch{xp.textContent="0 XP";}}
    $("profile-name").value=state.player.name;
    $("profile-number").value=state.player.number;
    $("profile-name-preview").textContent=state.player.name;
    $("profile-number-preview").textContent=state.player.number;
    $("profile-club-preview").textContent=M.club(state.club).name+" - Illustrative kit";
    $("profile-shirt").setAttribute("fill",M.club(state.club).color);
    renderTraining();
    $("training-count").textContent=state.trainingDays.length+" TRAINING";
    const p=M.playerStats(state), record=$("player-record");record.replaceChildren();
    for(const [label,value] of [["Appearances",p.appearances],["Goals scored",p.goals],["Assists",p.assists],["Avg. rating",p.rating===null?"-":p.rating.toFixed(1)]]){const e=text("div","");e.append(text("strong",String(value)),text("span",label));record.append(e);}
    const list=$("inbox"), round=M.nextRound(state), match=M.nextMatch(state);
    list.replaceChildren(message("Welcome to "+M.club(state.club).name,league().name+" "+league().season+". Check the calendar for fixtures."));
    if(round&&round.day===state.day)list.append(message("League round "+round.number,"Matchday briefing: "+(ownMatch(round)?"your team is playing.":"your team has a bye.")+" Play the available chance or simulate this round to update the standings."));
    else if(match)list.append(message("Scouting report", "Next fixture on "+dateText(match.day,{day:"numeric",month:"short"})+". Fictional schedule."));
    if(state.trainingDays.length)list.append(message("Training report",state.trainingDays.length+" session"+(state.trainingDays.length===1?"":"s")+" recorded. Open penalty practice separately to improve your controls."));
    if(!M.nextRound(state))list.append(message("End-of-season review","All league rounds resolved. "));
    renderOverview();
  }
  function renderCompetitions(){
    const list=$("competition-list");list.replaceChildren();
    for(const c of M.competitions){
      const row=text("button","","competition-choice");row.type="button";row.dataset.league=c.id;row.setAttribute("aria-pressed",String(c.id===state.competition));
      row.append(text("strong",c.name),text("span",c.country+" - "+c.season+" - "+c.clubs.length+" clubs"));
      row.onclick=()=>switchCompetition(c.id);list.append(row);
    }
    const l=league();$("competition-eyebrow").textContent=l.country.toUpperCase()+" / "+l.name.toUpperCase();
    $("career-heading").textContent=l.id===M.DEFAULT?"Road to Virslīga":l.name+" Career";
    $("season-label").textContent=l.season+" - "+l.clubs.length+" clubs";
    $("table-league").textContent=l.name.toUpperCase();
    $("competition-source").href=l.source;$("competition-source").textContent=l.sourceLabel;
    $("career-path").hidden=l.id!==M.DEFAULT;
    $("career-club-name").textContent=M.club(state.club).name;
  }
  function recordList(target,entries){
    target.replaceChildren();
    for(const [label,value] of entries){const item=text("div","");item.append(text("dt",label),text("dd",String(value)));target.append(item);}
  }
  function renderOverview(){
    const rows=M.standings(state), mine=rows.find(c=>c.id===state.club), rank=rows.indexOf(mine)+1;
    const player=M.playerStats(state), match=M.nextMatch(state);
    const date=match?dateText(match.day,{day:"numeric",month:"short"}):"Season complete";
    const table=rank+" / "+rows.length+" clubs · "+mine.pts+" pts";
    const record=mine.w+"W "+mine.d+"D "+mine.l+"L";
    $("hub-player").textContent=state.player.name+" · #"+state.player.number;
    $("hub-training").textContent=state.trainingDays.length+" sessions recorded";
    $("hub-calendar").textContent=date;
    $("hub-table").textContent=table;
    $("season-calendar").textContent=date;
    $("season-leagues").textContent=M.competitions.length+" competitions";
    $("season-team").textContent=record;
    $("season-table").textContent=table;
    $("season-fixtures").textContent=mine.p+" / "+M.matchesPerClub(state)+" played";
    $("season-player").textContent=player.appearances+" appearances · "+player.goals+" goals";
    $("team-stats-title").textContent=M.club(state.club).name;
    recordList($("team-record"),[["Played",mine.p],["Wins",mine.w],["Draws",mine.d],["Losses",mine.l],["Goals for",mine.gf],["Goals against",mine.ga],["Goal difference",mine.gf-mine.ga],["Points",mine.pts]]);
    recordList($("player-stats-record"),[["Appearances",player.appearances],["Goals",player.goals],["Assists",player.assists],["Average rating",player.rating===null?"-":player.rating.toFixed(1)],["Training sessions",state.trainingDays.length]]);
    const fixtureRows=$("fixture-rows");fixtureRows.replaceChildren();
    for(const round of M.roundsFor(state)){
      const m=round.matches.find(x=>x.home===state.club||x.away===state.club);
      if(!m)continue;
      const home=m.home===state.club, result=state.results[m.id], tr=document.createElement("tr");
      if(match?.id===m.id)tr.classList.add("next-row");
      const score=result?(home?result.homeGoals+"-"+result.awayGoals:result.awayGoals+"-"+result.homeGoals):"Upcoming";
      for(const value of [dateText(round.day,{day:"numeric",month:"short"}),M.club(home?m.away:m.home).name,home?"Home":"Away",score])tr.append(text("td",value));
      fixtureRows.append(tr);
    }
    $("fixture-count").textContent=mine.p+" / "+M.matchesPerClub(state);
  }
  function render(){
    $("career-shell").hidden=!hasCareer;
    if(!hasCareer)return;
    renderScene();renderCompetitions();renderHero();renderCalendar();renderTable();renderClub();
  }
  const tabs=[...document.querySelectorAll("[data-tab]")];
  const seasonSections=["career-calendar","competitions","team-statistics","career-table","fixture-list","player-statistics"];
  let activeSeasonDetail="career-calendar";
  function showTab(id,write=false){
    let top="hub";
    if(["my-player","player-profile","training-section"].includes(id))top="my-player";
    else if(id==="season"||seasonSections.includes(id)){
      top="season";
      if(seasonSections.includes(id))activeSeasonDetail=id;
    }else id="hub";
    for(const t of tabs){
      const on=t.dataset.tab===top;t.setAttribute("aria-selected",String(on));t.tabIndex=on?0:-1;$(t.dataset.tab).hidden=!on;
    }
    for(const detail of seasonSections)$(detail).hidden=detail!==activeSeasonDetail;
    for(const tile of document.querySelectorAll(".season-tiles [data-target]"))tile.setAttribute("aria-pressed",String(tile.dataset.target===activeSeasonDetail));
    if(write)history.replaceState(null,"","#"+id);
  }
  for(const [i,t] of tabs.entries()){
    t.onclick=()=>{setSurroundings(false);showTab(t.dataset.tab,true);};
    t.onkeydown=e=>{
      let n;if(e.key==="ArrowRight")n=(i+1)%tabs.length;else if(e.key==="ArrowLeft")n=(i+tabs.length-1)%tabs.length;else if(e.key==="Home")n=0;else if(e.key==="End")n=tabs.length-1;else return;
      e.preventDefault();setSurroundings(false);showTab(tabs[n].dataset.tab,true);tabs[n].focus();
    };
  }
  for(const tile of document.querySelectorAll("[data-target]")){
    tile.onclick=()=>{
      setSurroundings(false);showTab(tile.dataset.target,true);
      if(window.innerWidth<=780&&$(tile.dataset.target))requestAnimationFrame(()=>$(tile.dataset.target).scrollIntoView({block:"start"}));
    };
  }
  window.addEventListener("hashchange",()=>{setSurroundings(false);showTab(location.hash.slice(1));});
  showTab(location.hash.slice(1));
  let viewingSurroundings=false, savedScroll=0;
  const sceneryToggle=$("surroundings-toggle");
  function resizeScenery(){
    document.body.style.setProperty("--scenery-top",document.querySelector(".topbar").offsetHeight+"px");
  }
  function setSurroundings(on){
    if(on===viewingSurroundings)return;
    if(on)savedScroll=window.scrollY;
    viewingSurroundings=on;
    document.body.classList.toggle("surroundings-mode",on);
    $("scene-caption").hidden=!on;
    sceneryToggle.setAttribute("aria-pressed",String(on));
    sceneryToggle.textContent=on?"Return to career":"View surroundings";
    sceneryToggle.title=on?"Show the career dashboard":"Show the full illustrated stadium surroundings";
    if(on){resizeScenery();window.scrollTo(0,0);}else window.scrollTo(0,savedScroll);
  }
  sceneryToggle.onclick=()=>setSurroundings(!viewingSurroundings);
  window.addEventListener("resize",()=>{if(viewingSurroundings)resizeScenery();});
  window.addEventListener("keydown",e=>{if(e.key==="Escape"&&viewingSurroundings){e.preventDefault();setSurroundings(false);sceneryToggle.focus();}});
  $("prev-month").onclick=()=>{shown=new Date(Date.UTC(shown.getUTCFullYear(),shown.getUTCMonth()-1,1));renderCalendar();};
  $("next-month").onclick=()=>{shown=new Date(Date.UTC(shown.getUTCFullYear(),shown.getUTCMonth()+1,1));renderCalendar();};
  $("today").onclick=()=>{moveToDate();renderCalendar();renderTraining();};
  $("advance-day").onclick=()=>changeState(M.advance(state),"Calendar advanced.");
  $("advance-fixture").onclick=()=>{const r=M.nextRound(state);if(r)changeState(M.advance(state,r.day),"Advanced to league round "+r.number+".");};
  $("play-highlight").onclick=()=>{
    const token=crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,"0")).join("");
    const before=state;state=M.startHighlight(state,token);
    if(state===before)return;
    if(!save()){state=before;notice="Browser storage unavailable. Simulate this match instead.";render();return;}
    location.href="index.html?highlight="+encodeURIComponent(token);
  };
  $("simulate-round").onclick=()=>{const r=M.nextRound(state),match=ownMatch(r);const s=M.simulate(state);const res=match&&s.results[match.id];changeState(s,res?"Simulated result: "+M.club(match.home).name+" "+res.homeGoals+"-"+res.awayGoals+" "+M.club(match.away).name+".":"League round simulated; your club had a bye.");};
  $("profile-form").onsubmit=e=>{
    e.preventDefault();state=M.editProfile(state,{name:$("profile-name").value,number:Number($("profile-number").value)});
    notice=save()?"Player profile saved.":"Browser storage unavailable. Profile only saved for this session.";
    renderHero();renderClub();
  };
  $("record-training").onclick=()=>{
    const next=M.trainOn(state,selected);if(next===state)return;
    state=next;notice=save()?"Training recorded.":"Browser storage unavailable. Training only recorded for this session.";
    renderHero();renderCalendar();renderClub();
  };
  $("reset-career").onclick=()=>{if(window.confirm("Start a new career in this league? Continuing will replace its current season when you choose Start."))openSetup("reset",state.competition);};
  render();
  if(!hasCareer)openSetup("first",M.DEFAULT);
})();
