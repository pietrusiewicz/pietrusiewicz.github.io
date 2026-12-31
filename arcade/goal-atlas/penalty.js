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
  let receivedAt=-Infinity, frozenAt=0,dribblePointer=null,dribbleTarget=null,preCharge=null;
  let passIndex=0, tactical=null,tacticalAction=false,tacticalResult=null,tacticalFinished=0;
  let layout=M.layoutFor(null),passMode=false,heading=0,opponent=null,ballOrigin=layout.origin,defenderPosition=null,pressureStart=0;
  const introSeconds=10,outroSeconds=5;
  let overviewMinute=0,matchSpeed=1,matchPaused=false,called=false,chances=[],chanceIndex=0;
  const scenarioNames={through:"Through ball",cross:"Cross - first touch",wing:"Wing attack",penalty:"Penalty opportunity"};
  const contactDuration=()=>layout.kind==="open"?M.contactTime:M.runTime;
  function recordOutcome(outcome){if(careerOutcome.length===chanceIndex)careerOutcome.push({minute:careerMinute,outcome,...(tacticalResult?{offBall:tacticalResult}:{})});}
  function nextChance(){const c=activeCareer;const item=chances[chanceIndex];tacticalResult=null;delete screen.dataset.offballResult;delete screen.dataset.offballStage;delete screen.dataset.progressResult;c.match={...c.match,...item};layout=M.layoutFor(c.match);screen.dataset.chanceKind=layout.kind;screen.dataset.scenario=layout.scenario||"penalty";called=false;request.textContent="Call for ball";view.resize(layout);ready();}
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
  const brief=get("brief"), pressure=get("pressure");
  const decisionTime=5;
  function waitForAction(now){
    const open=layout.kind==="open";
    const aim=touch.matches?"Tap the goal to aim. Hold Shoot, then release at 55–80%."
      :"Aim at the goal. Hold left click or Space, then release at 55–80%.";
    get("chance").textContent=(scenarioNames[layout.scenario]||scenarioNames.penalty)+" · "+(chanceIndex+1)+"/"+chances.length;
    get("instructions").textContent=open ? aim+" "+(touch.matches
      ?"Tap Pass #10 or Through #7.":"Tap E to pass to #10 or Q to lead #7.")+" First, win space or possession and build an attack to reach the final third. Then you have "+decisionTime+" seconds before pressure."
      :"Press in green. "+aim;
    startPointer=null;
    brief.hidden=false;
    preCharge=null;
    keys.clear();
    receivedAt=-Infinity;
    phase="waiting";frozenAt=now;start=now;
    careerControls(false);simulationVisibility(false);get("movement").hidden=true;
    startAction.hidden=false;startAction.focus({preventScroll:true});
    get("feedback").textContent="";matchClock(careerMinute);
  }
  const tacticalControls=get("tactical"),tacticalButton=get("tactical-action"),tacticalHint=get("tactical-hint");
  function beginReceive(){
    start=last=seconds();keys.clear();tacticalControls.hidden=true;get("movement").hidden=true;
    screen.classList.remove("tactical");
    if(layout.kind==="open"){
      layout=M.attackingLayout(layout,tactical);
      view.resize(layout);
      ballOrigin=layout.origin;
      defenderPosition=M.defenderAt(layout,seconds());
      if(tactical?.stage==="advance"&&tactical.result==="advanced"&&layout.scenario!=="cross"){ready();return;}
      phase="receive";if(layout.scenario==="cross"){careerControls(true);get("pass").disabled=passTargetButton.disabled=true;get("guide").textContent="Aim now · Hold Shoot or Space for a first-time shot";}
      get("feedback").textContent=tactical?.stage==="advance"?"Final third reached - incoming cross":tacticalResult==="won"?"In space - pass incoming":layout.scenario==="cross"?"Incoming cross":"Receiving pass";
    }else ready();
  }
  function beginTactical(){
    const c=activeCareer,team=c.state.club===c.match.home?"home":"away";
    tactical=MatchOverview.tacticalStart(layout.scenario,team);phase="tactical";tacticalAction=false;tacticalFinished=0;
    keys.clear();careerControls(false);simulationVisibility(false);get("movement").hidden=!touch.matches;
    tacticalControls.hidden=false;screen.classList.add("overview","tactical");
    tacticalButton.textContent=tactical.role==="support"?"Call for pass":tactical.role==="press"?"Tackle":"Intercept";
    pitch.focus({preventScroll:true});
  }
  tacticalButton.onclick=()=>{if(phase==="tactical")tacticalAction=true;};
  function renderTactical(){
    const c=activeCareer, advancing=tactical.stage==="advance",label=advancing?"Build the attack":MatchOverview.roleLabels[tactical.role],teams={home:C.club(c.match.home),away:C.club(c.match.away)};
    const msg=advancing?(tactical.result==="advanced"?"Final third reached!":tactical.result==="lost"?"Possession lost":tactical.result==="intercepted"?"Pass intercepted":tactical.result==="timeout"?"Attack ended":tactical.pass?"Pass travelling":label+" · "+Math.ceil(9-tactical.elapsed)+"s"):
      tactical.result==="won"?(tactical.role==="support"?"Space created!":"Possession won!"):tactical.result==="missed"?"Opportunity missed - play continues":label+" · "+Math.ceil(8-tactical.elapsed)+"s";
    if(get("feedback").textContent!==msg)get("feedback").textContent=msg;
    const guide=advancing?(tactical.result?(tactical.result==="advanced"?"Next: attack":"Match resumes"):tactical.pass?"Wait for the pass to arrive":tactical.near?"Pass to switch sides or dribble into the ring":"Lane blocked · Dribble into the ring"):
      tactical.result?(tactical.result==="won"?"Next: build the attack":"Match resumes"):tactical.near?"NOW! Use "+tacticalButton.textContent:"Move toward the highlighted ring · "+(touch.matches?"Use arrows":"WASD / arrows · Space or E");
    if(tacticalHint.textContent!==guide)tacticalHint.textContent=guide;
    tacticalButton.disabled=!!tactical.result||!!tactical.pass;tacticalButton.classList.toggle("ready",tactical.near);
    screen.dataset.matchPhase=phase;screen.dataset.offballStage=advancing?"advance":"acquire";screen.dataset.offballRole=tactical.role;screen.dataset.offballX=tactical.player.x.toFixed(2);screen.dataset.offballY=tactical.player.y.toFixed(2);screen.dataset.offballNear=String(!!tactical.near);
    const destination=advancing?tactical.to:tactical.role==="support"?tactical.to:tactical.ball;screen.dataset.offballTargetX=destination.x.toFixed(2);screen.dataset.offballTargetY=destination.y.toFixed(2);
    overview.render(MatchOverview.tacticalData(tactical),teams);
  }
  function resumeMatchAfterChance(){
    overviewMinute=careerMinute;start=last=seconds();keys.clear();tacticalControls.hidden=true;get("movement").hidden=true;screen.classList.remove("tactical");
    visualTimeline=MatchOverview.timeline(minute=>C.scoreAt(activeCareer.state,activeCareer.match,minute,careerOutcome));
    if(++chanceIndex<chances.length){nextChance();phase="intro";}else phase="outro";
    careerControls(false);get("feedback").textContent="Match resumes";pressure.hidden=true;
  }
  function resumeAction(){
    if(phase!=="waiting")return;
    brief.hidden=startAction.hidden=true;start=last=seconds();
    if(layout.kind==="open")beginTactical();else beginReceive();
    pitch.focus({preventScroll:true});
  }
  // A held pointer from the previous play must never start the next one.
  let startPointer=null;
  startAction.onpointerdown=e=>{
    if(phase==="waiting"&&e.button===0)startPointer=e.pointerId;
  };
  startAction.onpointercancel=()=>{startPointer=null;};
  startAction.onclick=e=>{
    if(!e.detail || startPointer!==null)resumeAction();
    startPointer=null;
  };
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
  function profileKit(state){
    const team=C.club(state.club);
    return {name:team.name,primary:team.color,secondary:"#252321",number:state.player.number};
  }
  function beginCareer(){
    const state=readCareer(), m=C.highlight(state);
    if(!m||state.pending?.matchId!==m.id||state.pending.token!==careerToken){location.replace("career.html#career-calendar");return;}
    activeCareer={state,match:m};chances=C.chancesFor(state,m);chanceIndex=0;visualTimeline=MatchOverview.timeline(minute=>C.scoreAt(state,m,minute,null));
    club=profileKit(state);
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
  const lanes=[get("pass"),passTargetButton];
  function beginPass(index,id){
    if(phase!=="ready" || layout.kind!=="open")return;
    passIndex=index;
    passMode=true;
    screen.classList.add("passing-mode");
    screen.dataset.passTarget=selectedPass().id;
    press(id);
  }
  lanes.forEach((button,index)=>{
    button.onpointerdown=e=>{
      if(e.button!==0||phase!=="ready")return;
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      beginPass(index,e.pointerId);
    };
    button.onpointerup=e=>release(e.pointerId);
    button.onclick=e=>{
      if(e.detail===0 && phase==="ready"){
        beginPass(index,"assist");
        release("assist");
      }
    };
  });
  function selectStyle(style){
    if(passMode||!["ready","charge"].includes(phase))return;
    shotStyle=style;
    if(layout.kind==="open")shoot.textContent=style==="panenka"?"Chip":"Shoot";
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
    if(!preserve){ballOrigin={...layout.origin};defenderPosition=M.defenderAt(layout,seconds());pressureStart=seconds()+decisionTime+(tacticalResult==="won"?2.5:0);}
    passMode=false;screen.classList.remove("passing-mode");passIndex=0;passTargetButton.hidden=layout.kind!=="open";passTargetButton.disabled=false;shoot.textContent="Shoot";delete screen.dataset.passTarget;delete screen.dataset.passExecuted;heading=Math.atan2(-ballOrigin.x,11-ballOrigin.z);
    screen.classList.toggle("open-play",layout.kind==="open");
    get("movement").hidden=layout.kind!=="open"||!touch.matches;get("pass").hidden=layout.kind!=="open";get("pass").disabled=false;get("pass").textContent=touch.matches?"Pass #10":"E · Pass #10";
    passTargetButton.textContent=touch.matches?"Through #7":"Q · Through #7";
    approach={x:0,z:0};walk=walkBlend=0;
    input=aimPointer=dribblePointer=dribbleTarget=null;
    accuracy=strength=0;
    keys.clear();
    start=last=seconds();
    mouse.disabled=buttons.disabled=get("style").disabled=false;
    selectStyle(shotStyle);
    mouse.setAttribute("aria-pressed",String(mouseMode));
    buttons.setAttribute("aria-pressed",String(!mouseMode));
    shoot.hidden=layout.kind!=="open" && mouseMode && !touch.matches;
    shoot.disabled=false;
    get("cue").textContent="Press in green";
    get("feedback").textContent="";
    get("guide").textContent=mouseMode
      ? (touch.matches ? "Hold on goal in green, drag to aim, release to kick. Or use Shoot."
                       : "WASD: move. Aim at goal, hold left click and release. Wheel ↑ Panenka; ↓ normal.")
      : (touch.matches ? "Drag on goal to aim. Hold Shoot in green, release to kick."
                       : "WASD: move. Arrows or mouse: aim. Hold click, Space or Shoot. P toggles Panenka.");
    if(layout.kind==="open")get("guide").textContent=touch.matches?"Aim on goal · Hold Shoot or tap a pass":"WASD / right drag to move · Hold left click to shoot · E or Q to pass";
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
    for(const lane of lanes)lane.disabled=!passMode || lane!==lanes[passIndex];
    get("guide").textContent=passMode?"Pass to #"+selectedPass().number+" · Tap for assisted power or release in green":touch.matches?"Release at 55–80% power. Keep aiming until contact.":"Release at 55–80% power. Esc cancels this shot.";
  }
  function release(id){
    if(phase==="receive"&&preCharge?.id===id){preCharge.released=seconds();return;}
    if(phase!=="charge" || input!==id) return;
    const held=seconds()-start;
    strength=passMode && held<.26 ? M.passPower(ballOrigin,selectedPass().target) : M.power(held);
    plan=M.guess();
    phase="run";for(const lane of lanes)lane.disabled=true;
    get("style").disabled=true;
    start=seconds();
    shoot.disabled=true;
    get("guide").textContent=passMode?"Passing to #"+selectedPass().number:"Run-up · keep aiming until contact";
  }
  function renderOverview(minute){
    const c=activeCareer, data=MatchOverview.sample(visualTimeline,minute);
    request.disabled=called||phase!=="intro"||layout.kind!=="open"||minute<10||minute<(careerOutcome.at(-1)?.minute||0)+2||minute>=c.match.minute-1||data.goal!==null||data.team!==(c.state.club===c.match.home?"home":"away");
    request.hidden=phase!=="intro"||layout.kind!=="open";
    if(screen.dataset.matchPhase!==phase)screen.dataset.matchPhase=phase;
    screen.classList.add("overview");
    const teams={home:C.club(c.match.home),away:C.club(c.match.away)};
    if(phase!=="final"){const label=teams[data.goal||data.team].short+" - "+data.event;if(get("feedback").textContent!==label)get("feedback").textContent=label;}
    overview.render(data,teams);
  }
  // Shot HUD values normally stay fixed throughout the run-up and flight.
  // Avoid invalidating styles and replacing text nodes on every animation frame.
  const needle=get("needle"), fill=get("fill"), track=fill.parentElement, percent=get("percent");
  const hud={};
  function updateHud(key,value,apply){if(hud[key]!==value){hud[key]=value;apply(value);}}
  let frameInterval=1/60,reducedActors=false;
  function tick(){
    const now=seconds(), rawDelta=Math.max(0,now-last),delta=Math.min(.06,rawDelta);
    // Under sustained frame pressure only remove ornamental actor detail. Keep
    // the same pose, contact/flight timings, kit, numbers and ball physics.
    if(phase!=="waiting"){
      if(rawDelta>0 && rawDelta<1)frameInterval=frameInterval*.9+Math.min(rawDelta,.1)*.1;
      if(frameInterval>.025)reducedActors=true;
      else if(phase==="ready"&&frameInterval<.019)reducedActors=false;
    }
    last=now;
    let elapsed=now-start;
    if(activeCareer && phase==="intro"){
      if(!matchPaused)overviewMinute=Math.min(activeCareer.match.minute,overviewMinute+delta*65/introSeconds*matchSpeed);
      matchClock(Math.floor(overviewMinute));
      if(careerMinute===activeCareer.match.minute){waitForAction(now);elapsed=0;}
    }else if(activeCareer && phase==="tactical"){
      const move=M.moveDirection(keys), x=Number(keys.has("ArrowRight"))-Number(keys.has("ArrowLeft")), y=Number(keys.has("ArrowDown"))-Number(keys.has("ArrowUp"));
      const advancing=tactical.stage==="advance",step=advancing?MatchOverview.progressionStep:MatchOverview.tacticalStep;
      tactical=step(tactical,{x:move.x+x,y:-move.z+y},delta,tacticalAction);tacticalAction=false;
      if(tactical.result){
        if(!tacticalFinished){tacticalFinished=now;if(advancing)screen.dataset.progressResult=tactical.result;else{tacticalResult=tactical.result;screen.dataset.offballResult=tacticalResult;}}
        else if(now-tacticalFinished>.7){
          if(!advancing&&tactical.result==="won"){tactical=MatchOverview.progressionStart(tactical);tacticalFinished=0;keys.clear();tacticalButton.textContent="Pass forward";}
          else if(advancing&&tactical.result==="advanced"){beginReceive();elapsed=0;}
          else{recordOutcome(tactical.result==="intercepted"?"Intercepted":tactical.result==="lost"?"Tackled":"Missed pass");resumeMatchAfterChance();elapsed=0;}
        }
      }
    }else if(activeCareer && phase==="receive"){
      if(preCharge)strength=M.power((preCharge.released??now)-preCharge.start);
      if(elapsed>=.85){
        const pending=preCharge,aim=target,pointer=aimPointer;
        const arrows=[...keys].filter(key=>key.startsWith("Arrow"));
        preCharge=null;
        ready();
        receivedAt=now;
        elapsed=0;
        target=aim;
        aimPointer=pointer;
        for(const key of arrows)keys.add(key);
        if(pending){
          press(pending.id);
          // Keep the original duration even for a release before the ball arrives.
          start=now-((pending.released??now)-pending.start);
          if(pending.released!==null)release(pending.id);
          else elapsed=now-start;
        }
      }
    }else if(activeCareer && phase==="outro"){
      if(!matchPaused)overviewMinute=Math.min(90,overviewMinute+delta*(90-activeCareer.match.minute)/outroSeconds*matchSpeed);
      matchClock(Math.floor(overviewMinute));
      if(careerMinute===90){phase="final";simulationVisibility(false);get("feedback").textContent="";const final=C.scoreAt(activeCareer.state,activeCareer.match,90,careerOutcome);get("total").textContent=final.homeGoals+" - "+final.awayGoals+" · "+careerOutcome.map(e=>e.outcome).join(" / ")+(careerOutcome.some(e=>e.offBall)?" · Off-ball: "+careerOutcome.filter(e=>e.offBall==="won").length+"/"+careerOutcome.filter(e=>e.offBall).length+" won":"");renderOverview(90);get("final").hidden=false;get("back").focus();return;}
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
        if(next.tackled){shot={result:"Tackled",duration:0,defender:defenderPosition,from:ballOrigin,x:ballOrigin.x,y:.11,toZ:ballOrigin.z};recordOutcome("Tackled");score();phase="result";start=now;elapsed=0;get("feedback").textContent="Tackled";get("guide").textContent="Defender reached you. Pass earlier or move away.";}
        approach={x:0,z:0};
        screen.dataset.ballX=ballOrigin.x.toFixed(3);screen.dataset.ballZ=ballOrigin.z.toFixed(3);
      }else approach=M.approachOffset(approach.x+move.x*delta*1.4,approach.z+move.z*delta*1.4,pitch.clientWidth<pitch.clientHeight);
      const moving=layout.kind==="open"?Math.hypot(move.x,move.z)>0:Math.hypot(approach.x-previous.x,approach.z-previous.z)>1e-5;
      if(moving)walk+=delta*12;
      walkBlend=M.clamp(walkBlend+(moving?1:-1)*delta*9,0,1);
    }else walkBlend=Math.max(0,walkBlend-delta*8);
    if(phase==="ready")accuracy=layout.kind==="open"?0:M.timing(elapsed);
    if(["ready","charge","run"].includes(phase)){
      const a=passMode?selectedPass().target:{x:target.x,z:11};
      const wanted=Math.atan2(a.x-ballOrigin.x,a.z-ballOrigin.z);
      heading=M.turn(heading,wanted,delta,phase==="run"?M.clamp(elapsed/contactDuration(),0,1):0);
    }
    if(phase==="charge") strength=M.power(elapsed);
    const hidePressure=layout.kind!=="open"||phase!=="ready";
    if(pressure.hidden!==hidePressure)pressure.hidden=hidePressure;
    if(!hidePressure){
      const remaining=Math.max(0,pressureStart-now),label=remaining>0?"Time to decide · "+Math.ceil(remaining)+"s":"Defender closing!";
      if(pressure.textContent!==label)pressure.textContent=label;
      if(pressure.classList.contains("urgent")!==(remaining<1))pressure.classList.toggle("urgent",remaining<1);
    }
    if(phase==="run" && elapsed>=contactDuration()){
      const defender=defenderPosition;
      shot=passMode?M.pass({...layout,origin:ballOrigin,passTarget:selectedPass()},strength,accuracy,plan,defender):layout.kind==="open"?M.openShot(target,strength,ballOrigin,defender,shotStyle):M.shoot(target,strength,accuracy,plan,Math.random,shotStyle,ballOrigin,defender);
      plan=shot.plan;
      if(shot.optionId)screen.dataset.passExecuted=shot.optionId;
      phase="flight";
      // Present the contact frame once, even on a slow display.
      start=now;
      elapsed=0;
      get("guide").textContent=passMode?"Pass to #"+selectedPass().number:"";
    }
    if(phase==="flight" && elapsed>=shot.duration){
      if(activeCareer)recordOutcome(shot.result);else match.record(shot.result);
      score();
      phase="result";
      get("feedback").textContent=shot.result==="Goal"?"GOAL!":shot.result==="Assist"?"ASSIST!":shot.result;
      get("guide").textContent=activeCareer?M.outcomeHint(shot):"Attempt "+match.attempts.length+" of 5";
    }
    if(phase==="result" && elapsed>=shot.duration+(activeCareer?2:1.24)){
      if(activeCareer){resumeMatchAfterChance();}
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
    updateHud("needle",50+accuracy*49,value=>{needle.style.left=value+"%";});
    updateHud("power",Math.round(strength*100),value=>{fill.style.width=value+"%";percent.textContent=value+"%";});
    const ideal=passMode?M.passPower(ballOrigin,selectedPass().target):.675;
    const low=passMode?ideal-.24:.55,high=passMode?ideal+.23:.8;
    updateHud("low",low,value=>track.style.setProperty("--low",value*100+"%"));
    updateHud("range",high-low,value=>track.style.setProperty("--range",value*100+"%"));
    updateHud("color",strength<low?"#d9bd87":strength>high?"#ff7651":"#a1ee6a",value=>{fill.style.background=value;});
    if(activeCareer&&phase==="tactical"){renderTactical();}else if(activeCareer&&["intro","outro"].includes(phase)){
      const minute=overviewMinute;
      renderOverview(minute);
    }else{
      if(screen.classList.contains("overview"))screen.classList.remove("overview");
      if(screen.dataset.matchPhase!==phase)screen.dataset.matchPhase=phase;
      const receiving=layout.kind==="open"&&(phase==="receive"||phase==="waiting"), t=phase==="receive"?M.clamp(elapsed/.85,0,1):0;
      const incomingBall=receiving?{x:layout.incoming.x+(layout.origin.x-layout.incoming.x)*t,z:layout.incoming.z+(layout.origin.z-layout.incoming.z)*t,y:layout.scenario==="cross"?.11+1.6*Math.sin(t*Math.PI):.11}:null;
      view.render({club,target,aimingCross:phase==="receive"&&canAim(),plan,shot,reducedActors,adjustResolution:phase==="ready"||phase==="charge",now:phase==="waiting"?frozenAt:now,approach,walk,walkBlend,heading,ballOrigin,defender:shot?.defender||defenderPosition,opponent,passMode,passIndex,incomingBall,
        trap:receiving?M.clamp((t-.58)/.42,0,1):M.clamp(1-(now-receivedAt)/.38,0,1),
        run:shot&&shot.result!=="Tackled"?1:phase==="run"?elapsed/contactDuration():0,flight:shot?elapsed:0});
    }
    frame=requestAnimationFrame(tick);
  }
  opener.onclick=()=>{
    layout=M.layoutFor(null);screen.dataset.chanceKind=layout.kind;opponent=null;
    club=CLUBS.find(c=>c.name===clubSelect.value);
    const query=new URLSearchParams(location.search);
    if(query.get("training")==="penalties" && query.get("from")==="career"){
      const profile=readCareer();
      if(profile && C.club(profile.club))club=profileKit(profile);
    }
    get("team").textContent=club.name+(club.number?" #"+club.number:"");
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
      if(!e.repeat) (phase==="charge"||preCharge) ? cancelInput() : exit();
      return;
    }
    if(phase==="waiting"){
      if(e.code==="Enter"||e.code==="Space"){
        e.preventDefault();
        if(e.code==="Enter"&&!e.repeat)resumeAction();
      }
      return;
    }
    if(phase==="tactical"){if(/^(Arrow(Left|Right|Up|Down)|Key[WASD])$/.test(e.code)){e.preventDefault();keys.add(e.code);}else if(e.code==="Space"||e.code==="KeyE"){e.preventDefault();if(!e.repeat)tacticalAction=true;}return;}
    if(phase==="receive"){
      if(canAim() && (e.code==="Space"||e.code.startsWith("Arrow"))){
        e.preventDefault();
        if(e.code!=="Space")keys.add(e.code);
        else if(!e.repeat)press("space");
      }
      return;
    }
    if(phase==="final"||phase==="intro"||phase==="outro") return;
    if(e.code==="KeyE"||e.code==="KeyQ"){
      if(!e.repeat)beginPass(e.code==="KeyE"?0:1,e.code);
      return;
    }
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
    if(e.code==="KeyE"||e.code==="KeyQ")release(e.code);
  });
  function cancelInput(){
    keys.clear();preCharge=null;
    if(phase==="receive"){strength=0;get("guide").textContent="Aim now · Hold Shoot or Space for a first-time shot";}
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
    if(canAim() && !passMode && (hover || aimPointer===e.pointerId)){
      target=view.targetAt(e.clientX,e.clientY);
    }
  }
  pitch.onpointerdown=e=>{
    if(phase==="waiting"||phase==="tactical")return;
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
    if(e.button!==0 || !(phase==="ready"||(phase==="receive"&&layout.scenario==="cross"))) return;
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
  for(const element of [pitch,shoot,...lanes]){
    element.onpointercancel=lostPointer;
    element.onlostpointercapture=lostPointer;
  }
  if(careerToken)beginCareer();else if(new URLSearchParams(location.search).get("training")==="penalties") opener.click();
})();
