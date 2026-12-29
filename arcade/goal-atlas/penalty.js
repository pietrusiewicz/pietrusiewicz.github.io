(() => {
  "use strict";
  const M=PenaltyModel, get=id=>document.getElementById("pk-"+id);
  const screen=document.getElementById("penalties"), opener=document.getElementById("open-penalties");
  const pitch=get("pitch"), view=penaltyView(pitch), overview=MatchOverview.create(pitch), shoot=get("shoot");
  const match=M.series(), keys=new Set();
  const touch=matchMedia("(pointer:coarse)");
  let club, phase="off", start, last, frame, target, shot, plan, input, aimPointer;
  const mouse=get("mouse"), buttons=get("buttons");
  let mouseMode=!touch.matches;
  const C=window.CareerModel, careerToken=new URLSearchParams(location.search).get("highlight"), KEY="virsliga-career-v1";
  let activeCareer=null, careerMinute=0, careerOutcome=null, visualTimeline=null;
  let layout=M.layoutFor(null),passMode=false,heading=0,opponent=null,ballOrigin=layout.origin,defenderPosition=null;
  const introSeconds=10,outroSeconds=5;
  function readCareer(){try{return C.restore(JSON.parse(localStorage.getItem(KEY)));}catch{return C.fresh();}}
  function persistCareer(state){try{localStorage.setItem(KEY,JSON.stringify(state));return true;}catch{return false;}}
  function careerControls(show){
    document.getElementById("pk-controls").style.visibility=show?"":"hidden";
    screen.querySelector(".pk-bottom").style.visibility=show?"":"hidden";
  }
  function matchClock(minute){
    careerMinute=minute;
    const c=activeCareer, score=C.scoreAt(c.state,c.match,minute,careerOutcome);
    get("score").textContent=minute+"' · "+score.homeGoals+" - "+score.awayGoals;
    get("dots").replaceChildren();
    get("match-label").textContent=phase==="ready"||phase==="charge"||phase==="run"||phase==="flight"? (c.match.kind==="penalty"?"Penalty opportunity":"Open-play chance") : C.club(c.match.home).short+" vs "+C.club(c.match.away).short;
  }
  function finishCareer(){
    const latest=readCareer();
    const next=C.finishHighlight(latest,careerToken,careerOutcome);
    if(next===latest){location.replace("career.html#career-calendar");return;}
    if(persistCareer(next))location.replace("career.html#career-calendar");
    else get("total").textContent="Unable to save. Please try again.";
  }
  function beginCareer(){
    const state=readCareer(), m=C.highlight(state);
    if(!m||state.pending?.matchId!==m.id||state.pending.token!==careerToken){location.replace("career.html#career-calendar");return;}
    activeCareer={state,match:m};layout=M.layoutFor(m);screen.dataset.chanceKind=layout.kind;visualTimeline=MatchOverview.timeline(minute=>C.scoreAt(state,m,minute,null));const team=C.club(state.club);
    club={name:team.name,primary:team.color,secondary:"#252321",number:state.player.number};
    const rival=C.club(m.home===state.club?m.away:m.home);opponent={primary:rival.color,secondary:"#252321"};
    get("team").textContent=club.name;screen.style.setProperty("--team",club.primary);
    get("leave").textContent="Quit match";get("back").textContent="Save result & return";
    get("again").hidden=true;
    showScreen("penalties");screen.classList.add("active");view.resize(layout);match.reset();
    ready();phase="intro";start=last=seconds();careerControls(false);
    get("feedback").textContent="Kick-off";matchClock(0);tick();
  }
  function setMode(useMouse){
    if(phase!=="ready") return;
    mouseMode=useMouse;
    mouse.setAttribute("aria-pressed",String(mouseMode));
    buttons.setAttribute("aria-pressed",String(!mouseMode));
    ready();
    pitch.focus({preventScroll:true});
  }
  mouse.onclick=()=>setMode(true);
  buttons.onclick=()=>setMode(false);

  let accuracy=0, strength=0, shotStyle="normal", approach={x:0,z:0}, walk=0, walkBlend=0;
  function selectPass(usePass){
    if(layout.kind!=="open"||phase!=="ready")return;
    passMode=usePass;get("pass").setAttribute("aria-pressed",String(passMode));get("pass").textContent=passMode?"Pass to teammate":"Shoot / Pass";
    get("style").disabled=passMode;
    get("guide").textContent=passMode?"Pass to the marked teammate. Hold and release to set power.":"Mouse: aim. WASD: move. Hold and release to shoot. E: pass.";
  }
  get("pass").onclick=()=>selectPass(!passMode);
  function selectStyle(style){
    if(passMode||!["ready","charge"].includes(phase))return;
    shotStyle=style;
    const button=get("style");button.textContent=style==="panenka"?"Panenka":"Normal shot";
    button.setAttribute("aria-pressed",String(style==="panenka"));
  }
  get("style").onclick=()=>selectStyle(shotStyle==="panenka"?"normal":"panenka");
  pitch.addEventListener("wheel",e=>{if(phase==="off")return;e.preventDefault();if(e.deltaY)selectStyle(e.deltaY<0?"panenka":"normal");},{passive:false});
  const seconds=()=>performance.now()/1000;
  const canAim=()=>["ready","charge","run"].includes(phase);
  function score() {
    if(activeCareer){matchClock(careerMinute);return;}
    get("score").textContent=match.score+" / 5";
    const dots=get("dots");
    dots.replaceChildren();
    for(let i=0;i<5;i++){
      const dot=document.createElement("i");
      dot.className=match.attempts[i] || (i===match.attempts.length?"current":"");
      dot.title=match.attempts[i] || "Attempt "+(i+1);
      dots.append(dot);
    }
  }
  function ready(preserve=false) {
    phase="ready";
    if(activeCareer){careerControls(true);get("match-label").textContent=activeCareer.match.kind==="penalty"?"Penalty opportunity":"Open-play chance";}
    shot=null;
    plan={side:0};
    target=M.aim(0,1.25);
    if(!preserve){ballOrigin={...layout.origin};defenderPosition=M.defenderAt(layout,seconds());} passMode=false;heading=Math.atan2(-ballOrigin.x,11-ballOrigin.z);
    get("movement").hidden=layout.kind!=="open"||!touch.matches;get("pass").hidden=layout.kind!=="open";get("pass").disabled=false;get("pass").textContent="Shoot / Pass";get("pass").setAttribute("aria-pressed","false");
    approach={x:0,z:0};walk=walkBlend=0;
    input=aimPointer=null;
    accuracy=strength=0;
    keys.clear();
    start=last=seconds();
    mouse.disabled=buttons.disabled=get("style").disabled=false;
    selectStyle(shotStyle);
    mouse.setAttribute("aria-pressed",String(mouseMode));
    buttons.setAttribute("aria-pressed",String(!mouseMode));
    shoot.hidden=mouseMode && !touch.matches;
    shoot.disabled=false;
    get("cue").textContent="Press in green";
    get("feedback").textContent="";
    get("guide").textContent=mouseMode
      ? (touch.matches ? "Hold on goal in green, drag to aim, release to kick. Or use Shoot."
                       : "WASD: move. Aim at goal, hold left click and release. Wheel ↑ Panenka; ↓ normal.")
      : (touch.matches ? "Drag on goal to aim. Hold Shoot in green, release to kick."
                       : "WASD: move. Arrows or mouse: aim. Hold click, Space or Shoot. P toggles Panenka.");
    if(layout.kind==="open")get("guide").textContent=touch.matches?"Move with arrows. Aim or select Pass, then hold Shoot.":"WASD: dribble. Mouse: aim, hold and release. E: pass.";
    score();
  }
  function restart(){
    match.reset();
    get("final").hidden=true;
    ready();
    view.resize(layout);
    tick();
  }
  function exit(){
    cancelAnimationFrame(frame);
    if(activeCareer){const latest=readCareer();const next=C.cancelHighlight(latest,careerToken);if(next!==latest)persistCareer(next);location.replace("career.html#career-calendar");return;}
    if(new URLSearchParams(location.search).get("training")==="penalties"){location.replace("career.html#training-section");return;}
    phase="off";
    keys.clear();
    screen.classList.remove("active");
    showScreen("main");
    opener.focus();
  }
  function press(id){
    if(phase!=="ready") return;
    input=id;
    accuracy=M.timing(seconds()-start);
    phase="charge";
    mouse.disabled=buttons.disabled=true;
    start=seconds();
    get("cue").textContent=Math.abs(accuracy)<=.18?"Perfect":Math.abs(accuracy)<.5?"Good":"Off balance";
    get("pass").disabled=true;
    get("guide").textContent=passMode?"Release at medium power; avoid the moving defender.":touch.matches?"Release at 55–80% power. Keep aiming until contact.":"Release at 55–80% power. Esc cancels this shot.";
  }
  function release(id){
    if(phase!=="charge" || input!==id) return;
    strength=M.power(seconds()-start);
    plan=M.guess();
    const aimPoint=passMode?layout.receiver:{x:target.x,z:11};heading=Math.atan2(aimPoint.x-ballOrigin.x,aimPoint.z-ballOrigin.z);
    phase="run";
    get("style").disabled=true;
    start=seconds();
    shoot.disabled=true;
    get("guide").textContent="Run-up · keep aiming until contact";
  }
  function renderOverview(minute){
    const c=activeCareer, data=MatchOverview.sample(visualTimeline,minute);
    screen.dataset.matchPhase=phase;
    screen.classList.add("overview");
    const teams={home:C.club(c.match.home),away:C.club(c.match.away)};
    if(phase!=="final"){const label=teams[data.goal||data.team].short+" - "+data.event;if(get("feedback").textContent!==label)get("feedback").textContent=label;}
    overview.render(data,teams);
  }
  function tick(){
    const now=seconds(), delta=Math.min(.06,now-last);
    last=now;
    let elapsed=now-start;
    if(activeCareer && phase==="intro"){
      matchClock(Math.min(activeCareer.match.minute,Math.floor(elapsed/introSeconds*activeCareer.match.minute)));
      if(careerMinute===activeCareer.match.minute){
        if(layout.kind==="open"){phase="receive";start=now;elapsed=0;get("feedback").textContent="Receiving pass";}
        else{ready();elapsed=0;}
      }
    }else if(activeCareer && phase==="receive"){
      if(elapsed>=.85){ready();elapsed=0;}
    }else if(activeCareer && phase==="outro"){
      matchClock(Math.min(90,activeCareer.match.minute+Math.floor(elapsed/outroSeconds*(90-activeCareer.match.minute))));
      if(careerMinute===90){phase="final";get("feedback").textContent="";const final=C.scoreAt(activeCareer.state,activeCareer.match,90,careerOutcome);get("total").textContent=final.homeGoals+" - "+final.awayGoals+" · "+careerOutcome;renderOverview(90);get("final").hidden=false;get("back").focus();return;}
    }
    if(canAim()&&!passMode){
      const dir=M.aimDirection(keys);
      target=M.aim(target.x+dir.x*delta*3.3,target.y+dir.z*delta*1.65);
    }
    if(phase==="ready"){
      const move=M.moveDirection(keys), previous=approach;
      if(layout.kind==="open"){
        const next=M.dribbleStep(layout,ballOrigin,defenderPosition,move,delta);
        ballOrigin=next.ball;defenderPosition=next.defender;
        if(next.tackled){shot={result:"Tackled",duration:0,defender:defenderPosition,from:ballOrigin,x:ballOrigin.x,y:.11,toZ:ballOrigin.z};careerOutcome="Tackled";phase="result";start=now;elapsed=0;get("feedback").textContent="Tackled";get("guide").textContent="Possession lost";}
        approach={x:0,z:0};
        screen.dataset.ballX=ballOrigin.x.toFixed(3);screen.dataset.ballZ=ballOrigin.z.toFixed(3);
      }else approach=M.approachOffset(approach.x+move.x*delta*1.4,approach.z+move.z*delta*1.4,pitch.clientWidth<pitch.clientHeight);
      const moving=layout.kind==="open"?Math.hypot(move.x,move.z)>0:Math.hypot(approach.x-previous.x,approach.z-previous.z)>1e-5;
      if(moving)walk+=delta*12;
      walkBlend=M.clamp(walkBlend+(moving?1:-1)*delta*9,0,1);
    }else walkBlend=0;
    if(phase==="ready"){
      accuracy=M.timing(elapsed);const a=passMode?layout.receiver:{x:target.x,z:11};heading=Math.atan2(a.x-ballOrigin.x,a.z-ballOrigin.z);
    }
    if(phase==="charge") strength=M.power(elapsed);
    if(phase==="run" && elapsed>=M.runTime){
      const defender=defenderPosition;
      shot=passMode?M.pass({...layout,origin:ballOrigin},strength,accuracy,plan,defender):M.shoot(target,strength,accuracy,plan,Math.random,shotStyle,ballOrigin,defender);
      phase="flight";
      start+=M.runTime;
      elapsed=now-start;
      get("guide").textContent="";
    }
    if(phase==="flight" && elapsed>=shot.duration){
      if(activeCareer)careerOutcome=shot.result;else match.record(shot.result);
      score();
      phase="result";
      get("feedback").textContent=shot.result==="Goal"?"GOAL!":shot.result==="Assist"?"ASSIST!":shot.result;
      get("guide").textContent=activeCareer?"Chance complete":"Attempt "+match.attempts.length+" of 5";
    }
    if(phase==="result" && elapsed>=shot.duration+1.24){
      if(activeCareer){phase="outro";start=now;careerControls(false);visualTimeline=MatchOverview.timeline(minute=>C.scoreAt(activeCareer.state,activeCareer.match,minute,careerOutcome));get("feedback").textContent="Finishing match…";}
      else if(match.finished){
        phase="final";
        get("feedback").textContent="";
        get("total").textContent=match.score+" / 5 goals";
        get("final").hidden=false;
        get("again").focus();
        return;
      }
      else ready();
    }
    get("needle").style.left=(50+accuracy*49)+"%";
    get("fill").style.width=Math.round(strength*100)+"%";
    get("fill").style.background=strength>.85?"#ff7651":strength>.78?"#ffd465":"#a1ee6a";
    get("percent").textContent=Math.round(strength*100)+"%";
    if(activeCareer&&["intro","outro"].includes(phase)){
      const minute=phase==="intro"?Math.min(activeCareer.match.minute,elapsed/introSeconds*activeCareer.match.minute):
        Math.min(90,activeCareer.match.minute+elapsed/outroSeconds*(90-activeCareer.match.minute));
      renderOverview(minute);
    }else{
      screen.classList.remove("overview");screen.dataset.matchPhase=phase;
      const receiving=phase==="receive", t=receiving?M.clamp(elapsed/.85,0,1):0;
      const incomingBall=receiving?{x:layout.incoming.x+(layout.origin.x-layout.incoming.x)*t,z:layout.incoming.z+(layout.origin.z-layout.incoming.z)*t,y:.11}:null;
      view.render({club,target,plan,shot,now,approach,walk,walkBlend,heading,ballOrigin,defender:shot?.defender||defenderPosition,opponent,passMode,incomingBall,
        run:shot&&shot.result!=="Tackled"?1:phase==="run"?elapsed/M.runTime:0,flight:shot?elapsed:0});
    }
    frame=requestAnimationFrame(tick);
  }
  opener.onclick=()=>{
    layout=M.layoutFor(null);screen.dataset.chanceKind=layout.kind;opponent=null;
    club=CLUBS.find(c=>c.name===clubSelect.value);
    get("team").textContent=club.name;
    screen.style.setProperty("--team",club.primary);
    showScreen("penalties");
    screen.classList.add("active");
    restart();
  };
  get("leave").onclick=exit;
  get("back").onclick=()=>activeCareer&&phase==="final"?finishCareer():exit();
  get("again").onclick=restart;
  window.addEventListener("keydown",e=>{
    if(phase==="off") return;
    if(e.code==="Escape"){
      if(!e.repeat) phase==="charge" ? cancelInput() : exit();
      return;
    }
    if(phase==="final") return;
    if(e.code==="KeyE"&&!e.repeat){selectPass(!passMode);return;}
    if(e.code==="KeyP"&&!e.repeat){selectStyle(shotStyle==="panenka"?"normal":"panenka");return;}
    if(e.code==="Space" && [mouse,buttons,get("leave"),get("style"),get("pass")].includes(e.target)) return;
    if(e.code==="Space"){
      e.preventDefault();
      if(!e.repeat) press("space");
    } else if(/^(Arrow(Left|Right|Up|Down)|Key[WASD])$/.test(e.code)){
      e.preventDefault();
      keys.add(e.code);
    }
  });
  window.addEventListener("keyup",e=>{
    keys.delete(e.code);
    if(e.code==="Space") release("space");
  });
  function cancelInput(){
    keys.clear();
    aimPointer=null;
    if(phase==="charge") ready(true);
  }
  for(const button of get("movement").querySelectorAll("button")){
    const key=button.dataset.move;
    button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(key);};
    for(const event of ["pointerup","pointercancel","lostpointercapture"])button.addEventListener(event,()=>keys.delete(key));
  }
  window.addEventListener("blur",cancelInput);
  window.addEventListener("resize",()=>{ if(phase!=="off") view.resize(layout); });
  function aimAt(e){
    const hover=e.pointerType==="mouse" && (mouseMode || phase==="ready");
    if(canAim() && !passMode && (hover || aimPointer===e.pointerId)){
      target=view.targetAt(e.clientX,e.clientY);
    }
  }
  pitch.onpointerdown=e=>{
    if(!canAim() || e.button!==0 || aimPointer!==null) return;
    e.preventDefault();
    aimPointer=e.pointerId;
    pitch.setPointerCapture(aimPointer);
    aimAt(e);
    if(mouseMode || e.pointerType==="mouse") press(e.pointerId);
  };
  pitch.onpointerup=e=>{
    aimAt(e);
    release(e.pointerId);
  };
  pitch.onpointermove=aimAt;

  shoot.onpointerdown=e=>{
    if(e.button!==0 || phase!=="ready" || (mouseMode && e.pointerType==="mouse")) return;
    e.preventDefault();
    shoot.setPointerCapture(e.pointerId);
    press(e.pointerId);
  };
  shoot.onpointerup=e=>release(e.pointerId);
  function lostPointer(e){
    if(e.pointerId===aimPointer) aimPointer=null;
    if(e.pointerId===input && phase==="charge") cancelInput();
  }
  for(const element of [pitch,shoot]){
    element.onpointercancel=lostPointer;
    element.onlostpointercapture=lostPointer;
  }
  if(careerToken)beginCareer();else if(new URLSearchParams(location.search).get("training")==="penalties") opener.click();
})();
