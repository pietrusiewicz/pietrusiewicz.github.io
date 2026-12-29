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
  let activeCareer=null, careerMinute=0, careerOutcome=[], visualTimeline=null;
  let frozenAt=0,dribblePointer=null,dribbleTarget=null,preCharge=null;
  let passIndex=0;
  let layout=M.layoutFor(null),passMode=false,heading=0,opponent=null,ballOrigin=layout.origin,defenderPosition=null,pressureStart=0;
  const introSeconds=10,outroSeconds=5;
  let overviewMinute=0,matchSpeed=1,matchPaused=false,called=false,chances=[],chanceIndex=0;
  const scenarioNames={through:"Through ball",cross:"Cross - first touch",wing:"Wing attack",penalty:"Penalty opportunity"};
  const contactDuration=()=>layout.kind==="open"?M.contactTime:M.runTime;
  function recordOutcome(outcome){if(careerOutcome.length===chanceIndex)careerOutcome.push({minute:careerMinute,outcome});}
  function nextChance(){const c=activeCareer;const item=chances[chanceIndex];c.match={...c.match,...item};layout=M.layoutFor(c.match);screen.dataset.chanceKind=layout.kind;screen.dataset.scenario=layout.scenario||"penalty";called=false;request.textContent="Call for ball";view.resize(layout);ready();}
  const simControls=get("simulation"), speed=get("speed"), pause=get("pause"), request=get("request");
  speed.onchange=()=>{matchSpeed=Number(speed.value);};
  pause.onclick=()=>{matchPaused=!matchPaused;pause.textContent=matchPaused?"Resume":"Pause";};
  request.onclick=()=>{
    if(request.disabled||!activeCareer||phase!=="intro")return;
    const minute=Math.max(Math.floor(overviewMinute)+1,1,careerOutcome.at(-1)?.minute+1||1);
    activeCareer.match={...activeCareer.match,minute:Math.min(activeCareer.match.minute,minute)};
    called=true;request.disabled=true;request.textContent="Pass requested";
  };
  function readCareer(){try{return C.restore(JSON.parse(localStorage.getItem(KEY)));}catch{return C.fresh();}}
  function persistCareer(state){try{localStorage.setItem(KEY,JSON.stringify(state));return true;}catch{return false;}}
  function careerControls(show){
    document.getElementById("pk-controls").style.visibility=show?"":"hidden";
    screen.querySelector(".pk-bottom").style.visibility=show?"":"hidden";simulationVisibility(!show);
  }
  function simulationVisibility(show){if(simControls)simControls.hidden=!show;}
  const startAction=get("start-action");
  function waitForAction(now){
    phase="waiting";frozenAt=now;start=now;
    careerControls(false);simulationVisibility(false);get("movement").hidden=true;
    startAction.hidden=false;startAction.focus({preventScroll:true});
    get("feedback").textContent="";matchClock(careerMinute);
  }
  function resumeAction(){
    if(phase!=="waiting")return;
    startAction.hidden=true;start=last=seconds();
    if(layout.kind==="open"){phase="receive";if(layout.scenario==="cross"){careerControls(true);get("pass").disabled=true;get("guide").textContent="Aim and hold to strike as the cross arrives.";}get("feedback").textContent=layout.scenario==="cross"?"Incoming cross":"Receiving pass";}
    else ready();
    pitch.focus({preventScroll:true});
  }
  startAction.onclick=resumeAction;
  function matchClock(minute){
    careerMinute=minute;
    const c=activeCareer, score=C.scoreAt(c.state,c.match,minute,careerOutcome);
    get("score").textContent=minute+"' · "+score.homeGoals+" - "+score.awayGoals;
    get("dots").replaceChildren();
    get("match-label").textContent=["waiting","receive","ready","charge","run","flight"].includes(phase)? (scenarioNames[c.match.scenario]||"Open-play chance")+" · "+(chanceIndex+1)+"/"+chances.length : C.club(c.match.home).short+" vs "+C.club(c.match.away).short;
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
    activeCareer={state,match:m};chances=C.chancesFor(state,m);chanceIndex=0;visualTimeline=MatchOverview.timeline(minute=>C.scoreAt(state,m,minute,null));const team=C.club(state.club);
    club={name:team.name,primary:team.color,secondary:"#252321",number:state.player.number};
    const rival=C.club(m.home===state.club?m.away:m.home);opponent={primary:rival.color,secondary:"#252321"};
    get("team").textContent=club.name;screen.style.setProperty("--team",club.primary);
    get("leave").textContent="Quit match";get("back").textContent="Save result & return";
    get("again").hidden=true;
    showScreen("penalties");screen.classList.add("active");match.reset();
    nextChance();phase="intro";overviewMinute=0;start=last=seconds();careerControls(false);
    get("feedback").textContent="Kick-off";matchClock(0);tick();
  }
  function setMode(useMouse){
    if(phase!=="ready") return;
    mouseMode=useMouse;
    mouse.setAttribute("aria-pressed",String(mouseMode));
    buttons.setAttribute("aria-pressed",String(!mouseMode));
    ready(true);
    pitch.focus({preventScroll:true});
  }
  mouse.onclick=()=>setMode(true);
  buttons.onclick=()=>setMode(false);

  let accuracy=0, strength=0, shotStyle="normal", approach={x:0,z:0}, walk=0, walkBlend=0;
  const passTargetButton=get("pass-target");
  function selectedPass(){return M.passOptions(layout)[passIndex]||null;}
  function selectLane(index){
    if(!passMode||!["ready","charge"].includes(phase))return;
    const options=M.passOptions(layout);passIndex=(index+options.length)%options.length;
    const selected=selectedPass();passTargetButton.textContent=selected.label+" #"+selected.number+" (Q)";
    screen.dataset.passTarget=selected.id;
    get("guide").textContent=selected.id==="short"?"Short pass to feet. Hold and release to set power.":"Through pass into space. Hold and release to meet the runner.";
  }
  passTargetButton.onclick=()=>selectLane(passIndex+1);
  function selectPass(usePass){
    if(layout.kind!=="open"||phase!=="ready")return;
    passMode=usePass;screen.classList.toggle("passing-mode",passMode);get("pass").setAttribute("aria-pressed",String(passMode));get("pass").textContent=passMode?"Pass selected (E)":"Shoot selected - Pass (E)";passTargetButton.hidden=!passMode;shoot.textContent=passMode?"Pass":"Shoot";if(passMode)selectLane(passIndex);else delete screen.dataset.passTarget;
    get("style").disabled=passMode;
    if(!passMode)get("guide").textContent="Hold right mouse to move. Left mouse: aim and shoot. E: pass.";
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
  const canAim=()=>["ready","charge","run"].includes(phase)||(phase==="receive"&&layout.scenario==="cross");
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
    if(activeCareer){careerControls(true);get("match-label").textContent=(scenarioNames[activeCareer.match.scenario]||"Open-play chance")+" · "+(chanceIndex+1)+"/"+chances.length;}
    shot=null;
    plan={side:0};
    target=M.aim(0,1.25);
    if(!preserve){ballOrigin={...layout.origin};defenderPosition=M.defenderAt(layout,seconds());pressureStart=seconds()+1.3;} passMode=false;screen.classList.remove("passing-mode");passIndex=0;passTargetButton.hidden=true;passTargetButton.disabled=false;shoot.textContent="Shoot";delete screen.dataset.passTarget;delete screen.dataset.passExecuted;heading=Math.atan2(-ballOrigin.x,11-ballOrigin.z);
    screen.classList.toggle("open-play",layout.kind==="open");
    get("movement").hidden=layout.kind!=="open"||!touch.matches;get("pass").hidden=layout.kind!=="open";get("pass").disabled=false;get("pass").textContent="Shoot selected - Pass (E)";get("pass").setAttribute("aria-pressed","false");
    approach={x:0,z:0};walk=walkBlend=0;
    input=aimPointer=dribblePointer=dribbleTarget=null;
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
    if(layout.kind==="open")get("guide").textContent=touch.matches?"Move with arrows. Aim or select Pass, then hold Shoot.":"Hold right mouse to dribble, left to shoot. WASD optional. E: pass.";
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
    if(phase==="receive"&&layout.scenario==="cross"&&!preCharge){preCharge={id,start:seconds(),released:null};get("guide").textContent="Release to strike on arrival";return;}
    if(phase!=="ready") return;
    input=id;
    accuracy=layout.kind==="open"?0:M.timing(seconds()-start);
    phase="charge";
    mouse.disabled=buttons.disabled=true;
    start=seconds();
    get("cue").textContent=layout.kind==="open"?"Contact":Math.abs(accuracy)<=.18?"Perfect":Math.abs(accuracy)<.5?"Good":"Off balance";
    get("pass").disabled=true;
    get("guide").textContent=passMode?"Aim at #10 or #7; release at a suitable power.":touch.matches?"Release at 55–80% power. Keep aiming until contact.":"Release at 55–80% power. Esc cancels this shot.";
  }
  function release(id){
    if(phase==="receive"&&preCharge?.id===id){preCharge.released=seconds();return;}
    if(phase!=="charge" || input!==id) return;
    strength=M.power(seconds()-start);
    plan=M.guess();
    const aimPoint=passMode?selectedPass().target:{x:target.x,z:11};heading=Math.atan2(aimPoint.x-ballOrigin.x,aimPoint.z-ballOrigin.z);
    phase="run";passTargetButton.disabled=true;
    get("style").disabled=true;
    start=seconds();
    shoot.disabled=true;
    get("guide").textContent=layout.kind==="open"?"Strike - keep aiming":"Run-up · keep aiming until contact";
  }
  function renderOverview(minute){
    const c=activeCareer, data=MatchOverview.sample(visualTimeline,minute);
    request.disabled=called||phase!=="intro"||layout.kind!=="open"||minute<10||minute<(careerOutcome.at(-1)?.minute||0)+2||minute>=c.match.minute-1||data.goal!==null||data.team!==(c.state.club===c.match.home?"home":"away");
    request.hidden=phase!=="intro"||layout.kind!=="open";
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
      if(!matchPaused)overviewMinute=Math.min(activeCareer.match.minute,overviewMinute+delta*65/introSeconds*matchSpeed);
      matchClock(Math.floor(overviewMinute));
      if(careerMinute===activeCareer.match.minute){waitForAction(now);elapsed=0;}
    }else if(activeCareer && phase==="receive"){
      if(preCharge)strength=M.power((preCharge.released??now)-preCharge.start);
      if(elapsed>=.85){const pending=preCharge,aim=target;preCharge=null;ready();elapsed=0;if(pending){target=aim;input=pending.id;phase="charge";start=pending.start;mouse.disabled=buttons.disabled=true;get("pass").disabled=true;if(pending.released!==null){start=now-(pending.released-pending.start);release(pending.id);}}}
    }else if(activeCareer && phase==="outro"){
      if(!matchPaused)overviewMinute=Math.min(90,overviewMinute+delta*(90-activeCareer.match.minute)/outroSeconds*matchSpeed);
      matchClock(Math.floor(overviewMinute));
      if(careerMinute===90){phase="final";simulationVisibility(false);get("feedback").textContent="";const final=C.scoreAt(activeCareer.state,activeCareer.match,90,careerOutcome);get("total").textContent=final.homeGoals+" - "+final.awayGoals+" · "+careerOutcome.map(e=>e.outcome).join(" / ");renderOverview(90);get("final").hidden=false;get("back").focus();return;}
    }
    if(canAim()&&!passMode){
      const dir=M.aimDirection(keys);
      target=M.aim(target.x+dir.x*delta*3.3,target.y+dir.z*delta*1.65);
    }
    if(phase==="ready"){
      let move=M.moveDirection(keys);const previous=approach;
      if(layout.kind==="open"&&dribblePointer!==null&&dribbleTarget){const dx=dribbleTarget.x-ballOrigin.x,dz=dribbleTarget.z-ballOrigin.z,dist=Math.hypot(dx,dz);move=dist>.15?{x:dx/Math.max(.35,dist),z:dz/Math.max(.35,dist)}:{x:0,z:0};}
      if(layout.kind==="open"){
        const next=M.dribbleStep(layout,ballOrigin,defenderPosition,move,delta,now>=pressureStart);
        ballOrigin=next.ball;defenderPosition=next.defender;
        if(next.tackled){shot={result:"Tackled",duration:0,defender:defenderPosition,from:ballOrigin,x:ballOrigin.x,y:.11,toZ:ballOrigin.z};recordOutcome("Tackled");score();phase="result";start=now;elapsed=0;get("feedback").textContent="Tackled";get("guide").textContent="Possession lost";}
        approach={x:0,z:0};
        screen.dataset.ballX=ballOrigin.x.toFixed(3);screen.dataset.ballZ=ballOrigin.z.toFixed(3);
      }else approach=M.approachOffset(approach.x+move.x*delta*1.4,approach.z+move.z*delta*1.4,pitch.clientWidth<pitch.clientHeight);
      const moving=layout.kind==="open"?Math.hypot(move.x,move.z)>0:Math.hypot(approach.x-previous.x,approach.z-previous.z)>1e-5;
      if(moving)walk+=delta*12;
      walkBlend=M.clamp(walkBlend+(moving?1:-1)*delta*9,0,1);
    }else walkBlend=0;
    if(phase==="ready"){
      accuracy=layout.kind==="open"?0:M.timing(elapsed);const a=passMode?selectedPass().target:{x:target.x,z:11};heading=Math.atan2(a.x-ballOrigin.x,a.z-ballOrigin.z);
    }
    if(phase==="charge") strength=M.power(elapsed);
    if(phase==="run" && elapsed>=contactDuration()){
      const defender=defenderPosition;
      shot=passMode?M.pass({...layout,origin:ballOrigin,passTarget:selectedPass()},strength,accuracy,plan,defender):layout.kind==="open"?M.openShot(target,strength,ballOrigin,defender,shotStyle):M.shoot(target,strength,accuracy,plan,Math.random,shotStyle,ballOrigin,defender);
      plan=shot.plan;
      if(shot.optionId)screen.dataset.passExecuted=shot.optionId;
      phase="flight";
      start+=contactDuration();
      elapsed=now-start;
      get("guide").textContent="";
    }
    if(phase==="flight" && elapsed>=shot.duration){
      if(activeCareer)recordOutcome(shot.result);else match.record(shot.result);
      score();
      phase="result";
      get("feedback").textContent=shot.result==="Goal"?"GOAL!":shot.result==="Assist"?"ASSIST!":shot.result;
      get("guide").textContent=activeCareer?"Chance complete":"Attempt "+match.attempts.length+" of 5";
    }
    if(phase==="result" && elapsed>=shot.duration+1.24){
      if(activeCareer){overviewMinute=careerMinute;start=now;visualTimeline=MatchOverview.timeline(minute=>C.scoreAt(activeCareer.state,activeCareer.match,minute,careerOutcome));if(++chanceIndex<chances.length){nextChance();phase="intro";}else phase="outro";careerControls(false);get("feedback").textContent="Match resumes";}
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
      const minute=overviewMinute;
      renderOverview(minute);
    }else{
      screen.classList.remove("overview");screen.dataset.matchPhase=phase;
      const receiving=layout.kind==="open"&&(phase==="receive"||phase==="waiting"), t=phase==="receive"?M.clamp(elapsed/.85,0,1):0;
      const incomingBall=receiving?{x:layout.incoming.x+(layout.origin.x-layout.incoming.x)*t,z:layout.incoming.z+(layout.origin.z-layout.incoming.z)*t,y:layout.scenario==="cross"?.11+1.6*Math.sin(t*Math.PI):.11}:null;
      view.render({club,target,plan,shot,now:phase==="waiting"?frozenAt:now,approach,walk,walkBlend,heading,ballOrigin,defender:shot?.defender||defenderPosition,opponent,passMode,passIndex,incomingBall,
        run:shot&&shot.result!=="Tackled"?1:phase==="run"?elapsed/contactDuration():0,flight:shot?elapsed:0});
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
    if(phase==="waiting"){if(e.code==="Enter"&&!e.repeat){e.preventDefault();resumeAction();}return;}
    if(phase==="final"||phase==="intro"||phase==="outro"||phase==="receive") return;
    if(e.code==="KeyE"&&!e.repeat){selectPass(!passMode);return;}
    if(e.code==="KeyQ"&&!e.repeat){selectLane(passIndex+1);return;}
    if(e.code==="KeyP"&&!e.repeat){selectStyle(shotStyle==="panenka"?"normal":"panenka");return;}
    if(e.code==="Space" && ([mouse,buttons,get("leave"),get("style"),get("pass"),passTargetButton,pause,request,speed].includes(e.target))) return;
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
    keys.clear();preCharge=null;
    aimPointer=dribblePointer=dribbleTarget=null;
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
    if(dribblePointer===e.pointerId){dribbleTarget=view.groundAt(e.clientX,e.clientY);return;}
    const hover=e.pointerType==="mouse" && (mouseMode || phase==="ready");
    if(passMode&&["ready","charge"].includes(phase)&&(hover||aimPointer===e.pointerId)){const index=view.passAt(e.clientX,e.clientY,M.passOptions(layout));if(index>=0&&index!==passIndex)selectLane(index);return;}
    if(canAim() && !passMode && (hover || aimPointer===e.pointerId)){
      target=view.targetAt(e.clientX,e.clientY);
    }
  }
  pitch.onpointerdown=e=>{
    if(phase==="waiting"&&e.button===0){e.preventDefault();resumeAction();return;}
    if(phase==="ready"&&layout.kind==="open"&&e.button===2&&aimPointer===null){e.preventDefault();dribblePointer=e.pointerId;dribbleTarget=view.groundAt(e.clientX,e.clientY);pitch.setPointerCapture(e.pointerId);return;}
    if(!canAim() || e.button!==0 || aimPointer!==null || dribblePointer!==null) return;
    e.preventDefault();
    aimPointer=e.pointerId;
    pitch.setPointerCapture(aimPointer);
    aimAt(e);
    if(mouseMode || e.pointerType==="mouse") press(e.pointerId);
  };
  pitch.onpointerup=e=>{
    if(e.pointerId===dribblePointer){dribblePointer=dribbleTarget=null;return;}
    aimAt(e);
    release(e.pointerId);
  };
  pitch.onpointermove=aimAt;
  pitch.oncontextmenu=e=>{if(layout.kind==="open"&&phase!=="off")e.preventDefault();};

  shoot.onpointerdown=e=>{
    if(e.button!==0 || !(phase==="ready"||(phase==="receive"&&layout.scenario==="cross")) || (mouseMode && e.pointerType==="mouse")) return;
    e.preventDefault();
    shoot.setPointerCapture(e.pointerId);
    press(e.pointerId);
  };
  shoot.onpointerup=e=>release(e.pointerId);
  function lostPointer(e){
    if(e.pointerId===dribblePointer)dribblePointer=dribbleTarget=null;
    if(e.pointerId===aimPointer) aimPointer=null;
    if(e.pointerId===input && phase==="charge") cancelInput();
    if(phase==="receive"&&preCharge?.id===e.pointerId&&preCharge.released===null)preCharge=null;
  }
  for(const element of [pitch,shoot]){
    element.onpointercancel=lostPointer;
    element.onlostpointercapture=lostPointer;
  }
  if(careerToken)beginCareer();else if(new URLSearchParams(location.search).get("training")==="penalties") opener.click();
})();
