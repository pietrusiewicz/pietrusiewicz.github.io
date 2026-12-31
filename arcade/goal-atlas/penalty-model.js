// Metres, seconds. X runs across the goal, Y up, Z from the spot to the line.
(function (root) {
  "use strict";
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const runTime = 1.08, contactTime=.32, chargeTime = 1.15;
  const timing = t => Math.sin(t * Math.PI / .94);
  const power = seconds => clamp(seconds / chargeTime, 0, 1);

  // The same axis can later drive a runner or a pass direction.
  function direction(keys) {
    const x = Number(keys.has("ArrowRight") || keys.has("KeyD")) -
              Number(keys.has("ArrowLeft") || keys.has("KeyA"));
    const y = Number(keys.has("ArrowUp") || keys.has("KeyW")) -
              Number(keys.has("ArrowDown") || keys.has("KeyS"));
    const length = Math.hypot(x, y) || 1;
    return {x:x/length, y:y/length};
  }
  function keyVector(keys,right,left,forward,back) {
    const x=Number(keys.has(right))-Number(keys.has(left)), z=Number(keys.has(forward))-Number(keys.has(back));
    const n=Math.hypot(x,z)||1;return {x:x/n,z:z/n};
  }
  const moveDirection=keys=>keyVector(keys,"KeyD","KeyA","KeyW","KeyS");
  const aimDirection=keys=>keyVector(keys,"ArrowRight","ArrowLeft","ArrowUp","ArrowDown");
  function approachOffset(x,z,narrow=false){
    return {x:clamp(x,narrow?-.25:-.55,narrow?.48:.78),z:clamp(z,narrow?-.25:-.48,narrow?.25:.35)};
  }
  function aim(x, y) {
    return {x:clamp(x,-4,4), y:clamp(y,.12,2.7)};
  }

  // Commit before the strike. No access to aim, club or accuracy.
  function guess(random = Math.random) {
    const r = random();
    return {side:r < .4 ? -1 : r < .6 ? 0 : 1, high:random() > .5};
  }
  function keeper(plan, seconds) {
    const t = clamp((seconds + .09 - (plan.react||0)) / .64, 0, 1);
    const dive = plan.side * t;
    const lift = Math.sin(t * Math.PI);
    const x = dive * 2.45;
    const y = plan.side ? .9 + .32*lift + (plan.high ? .18 : -.57)*t : .85;
    const reach = 1.02 * dive;
    // A fully extended keeper lands on their side after the dive.
    const land = plan.side ? clamp((seconds-.55)/.43,0,1)**2 : 0;
    const handsY = y+(plan.side ? .52*(1-t)+(plan.high ? .81 : -.12)*t : .55);
    return {x, y:y+(.19-y)*land, dive, land, handsX:x+reach,
      handsY:handsY+(.14-handsY)*land};
  }
  const SPOT=Object.freeze({x:0,z:0});
  // Face the attacking goal. Switching flanks with a pass mirrors the
  // receiver, incoming ball and marker together, even for the away side.
  function attackingLayout(layout,state){
    if(layout.kind!=="open"||state?.result!=="advanced")return layout;
    const side=Math.sign(state.player.y-32)*(state.team==="home"?1:-1);
    if(!side||side===Math.sign(layout.origin.x))return layout;
    const mirrored={...layout};
    for(const key of ["origin","incoming","receiver","defenderStart"]){
      if(layout[key])mirrored[key]={...layout[key],x:-layout[key].x};
    }
    return mirrored;
  }
  function layoutFor(match){
    if(!match||match.kind==="penalty")return {kind:"penalty",origin:SPOT};
    const round=Number(match.id.match(/r(\d+)/)?.[1])||1;
    const offsets=[[-2.25,-3.3],[2.5,-4.4],[-1.45,-5.1],[2.9,-2.8]];
    const [x,z]=offsets[(round-1)%offsets.length], side=Math.sign(x), scenario=match.scenario;
    if(!scenario)return {kind:"open",origin:{x,z},receiver:{x:-side*2.7,z:3.1},incoming:{x:-side*3.1,z:z-1.6},round};
    if(scenario==="through")return {kind:"open",scenario,origin:{x:side*.8,z:-2.2},receiver:{x:-side*3.3,z:2.6},incoming:{x:-side*2.8,z:-7.1},defenderStart:{x:side*2.8,z:-3.7},round};
    if(scenario==="cross")return {kind:"open",scenario,origin:{x:side*.95,z:4.3},receiver:{x:-side*3.2,z:5.8},incoming:{x:side*7.5,z:7.6},defenderStart:{x:side*2.7,z:5.8},round};
    return {kind:"open",scenario,origin:{x:side*4.1,z:0.1},receiver:{x:-side*1.6,z:5.2},incoming:{x:side*4.4,z:-1.9},defenderStart:{x:side*2.3,z:4.1},round};
  }
  function defenderAt(layout,time){
    if(layout.kind!=="open")return null;
    if(layout.defenderStart)return {...layout.defenderStart};
    const {origin,receiver}=layout,z=origin.z+(receiver.z-origin.z)*.46;
    const pathX=origin.x+(receiver.x-origin.x)*.46;
    return {x:pathX+1.6*Math.sin(time*1.9+layout.round),z};
  }
  // Open-play control in world metres. Keep the ball within kicking distance,
  // and let a closing defender win possession on contact.
  function dribbleStep(layout,ball,defender,move,dt,pressing=true){
    const t=clamp(dt,0,.06), x=clamp(ball.x+move.x*t*3.1,-4.8,4.8), z=clamp(ball.z+move.z*t*3.1,layout.origin.z-1.6,8);
    const dx=x-defender.x,dz=z-defender.z, distance=Math.hypot(dx,dz);
    const step=pressing?Math.min(distance,t*1.35):0;
    const next={x:defender.x+dx/(distance||1)*step,z:defender.z+dz/(distance||1)*step};
    return {ball:{x,z},defender:next,tackled:pressing&&Math.hypot(x-next.x,z-next.z)<.65};
  }
  function collisionFraction(from,to,defender){
    if(!defender||Math.abs(to.z-from.z)<1e-8)return null;
    const t=(defender.z-from.z)/(to.z-from.z);
    if(t<=0||t>=1)return null;
    const x=from.x+(to.x-from.x)*t;
    return Math.abs(x-defender.x)<.48?t:null;
  }
  // The actual ball centre stays one radius above the turf. Flight and
  // loose-ball motion are sampled analytically, independent of frame rate.
  const R=.11,G=9.81,ROLL=3.0;
  function launch(from,x,y,z,duration){
    return {vx:(x-from.x)/duration,vy:(y-R)/duration+G*duration/2,vz:(z-from.z)/duration};
  }
  function flightAt(from,velocity,t){
    const {vx,vy,vz}=velocity;
    return {x:from.x+vx*t,y:Math.max(R,R+vy*t-G*t*t/2),z:from.z+vz*t};
  }
  function rolling(from,to,speed,stop=false){
    const distance=Math.hypot(to.x-from.x,to.z-from.z),initial=stop?Math.sqrt(2*ROLL*distance):Math.max(speed,Math.sqrt(2*ROLL*distance)+.3);
    return {initial,distance,ax:(to.x-from.x)/(distance||1),az:(to.z-from.z)/(distance||1),duration:distance?2*distance/(initial+Math.sqrt(Math.max(0,initial*initial-2*ROLL*distance))):0};
  }
  function rollTime(path,distance){
    return distance?2*distance/(path.initial+Math.sqrt(Math.max(0,path.initial**2-2*ROLL*distance))):0;
  }
  function rollAt(from,path,seconds){
    const t=clamp(seconds,0,path.duration);
    const d=clamp(path.initial*t-ROLL*t*t/2,0,path.distance);
    return {x:from.x+path.ax*d,y:R,z:from.z+path.az*d};
  }
  function looseAt(position,velocity,seconds){
    let {x,y,z}=position,{vx,vy,vz}=velocity,t=Math.max(0,seconds);
    // Air drag is modest; each turf contact dissipates energy. Once the
    // rebound is below ankle height, the ball rolls to a genuine stop.
    for(let i=0;i<6&&t>0;i++){
      if(y<=R+1e-8&&vy<.55){
        const speed=Math.hypot(vx,vz),a=Math.min(t,speed/ROLL),d=speed*a-ROLL*a*a/2;
        return {x:x+vx/(speed||1)*d,y:R,z:z+vz/(speed||1)*d};
      }
      const hit=(vy+Math.sqrt(Math.max(0,vy*vy+2*G*(y-R))))/G;
      const dt=Math.min(t,hit),travel=-Math.expm1(-.16*dt)/.16;
      x+=vx*travel;z+=vz*travel;y=Math.max(R,y+vy*dt-G*dt*dt/2);
      if(t<=hit)return {x,y,z};
      t-=hit;y=R;
      vx*=Math.exp(-.16*hit)*.78;vz*=Math.exp(-.16*hit)*.78;
      vy=Math.max(0,G*hit-vy)*.38;
    }
    return {x,y,z};
  }
  function finishShot(shot){
    shot.velocity=launch(shot.from,shot.x,shot.y,shot.toZ,shot.duration);
    // Keep the existing success thresholds but resolve actual frame contact.
    if(shot.result==="Miss"&&((Math.abs(Math.abs(shot.x)-3.66)<=R&&shot.y<=2.44+R)||
      (Math.abs(shot.y-2.44)<=R&&Math.abs(shot.x)<=3.66+R)))shot.frame=true;
    return shot;
  }
  function afterImpact(shot,seconds){
    const pos={x:shot.x,y:shot.y,z:shot.toZ??11},vel={...shot.velocity};
    vel.vy-=G*shot.duration;
    if(shot.result==="Saved"||shot.result==="Blocked"||shot.frame){
      // Contact with player: reflect normal velocity, retain some lateral
      // momentum, and let the loose ball bounce or roll back into play.
      vel.vx*=.32;vel.vz=-Math.abs(vel.vz)*(shot.frame?.35:.24);vel.vy=Math.max(.65,Math.abs(vel.vy)*.23);
      return looseAt(pos,vel,seconds);
    }
    if(shot.result==="Goal"){
      // Behind the line, the side/back net and turf absorb the remaining
      // energy. The ball cannot travel through the back of the net.
      const rear=12.4-R,side=3.66-R,top=2.44-R;
      const up=vel.vy>0&&vel.vy**2>=2*G*(top-pos.y)?(vel.vy-Math.sqrt(Math.max(0,vel.vy**2-2*G*(top-pos.y))))/G:Infinity;
      const hit=Math.max(0,Math.min((rear-pos.z)/Math.max(.01,vel.vz),vel.vx>0?(side-pos.x)/vel.vx:vel.vx<0?(-side-pos.x)/vel.vx:Infinity,up));
      const first=looseAt(pos,vel,Math.min(seconds,hit));
      if(seconds<=hit)return first;
      const trapped={x:clamp(first.x,-side,side),y:Math.min(top,first.y),z:Math.min(rear,first.z)};
      const net=looseAt(trapped,{vx:vel.vx*.035,vy:(up===hit?-Math.abs(vel.vy-G*hit):vel.vy-G*hit)*.32,vz:vel.vz*.035},seconds-hit);
      return {x:clamp(net.x,-side,side),y:Math.min(top,net.y),z:clamp(net.z,11,rear)};
    }
    return looseAt(pos,vel,seconds);
  }
  function shoot(target, strength, offset, plan, random = Math.random, style = "normal", from=SPOT, defender=null) {
    const p = clamp(strength,0,1);
    const error = Math.max(0, Math.abs(offset)-.18) / .82;
    const spread = .055 + error * (1.1 + p);
    const x = target.x + spread*(random()*2-1) + offset*error*.62;
    const y = Math.max(.11, target.y + spread*(random()*2-1)*.7 +
      1.25*Math.max(0,(p-.78)/.22)**2 - Math.max(0,.35-p)*2);
    const chip=style==="panenka";
    const travel=Math.hypot(11-from.z,x-from.x), duration=chip?travel/(8+9*p):travel/(11+21*p);
    const k = keeper(plan,duration);
    // Capsule between the keeper's hips and gloves, including ball radius.
    const dx = k.handsX-k.x, dy = k.handsY-k.y;
    const along = clamp(((x-k.x)*dx+(y-k.y)*dy)/(dx*dx+dy*dy),-.67,1);
    const distance = Math.hypot(x-k.x-along*dx,y-k.y-along*dy);
    const saved = distance <= .42 || (!plan.side && Math.abs(x)<.46 && y<1.78);
    const result = Math.abs(x)>3.55 || y>2.33 ? "Miss" : saved ? "Saved" : "Goal";
    const shot=finishShot({x,y,duration,result,plan,style:chip?"panenka":"normal",from:{...from},toZ:11,defender});
    const t=collisionFraction(from,{x,z:11},defender);
    if(t!==null){
      const impact=ball(shot,t*duration);
      if(impact.y<1.6)return {...shot,x:impact.x,y:impact.y,toZ:impact.z,duration:duration*t,result:"Blocked",frame:false};
    }
    return shot;
  }
  // A contact-driven open-play shot: the same inputs always give the same path.
  function openShot(target,strength,from,defender=null,style="normal"){
    const p=clamp(strength,0,1),chip=style==="panenka",x=target.x;
    const y=Math.max(.11,target.y+Math.max(0,(p-.88)/.12)*.48-(p<.22?(.22-p)*2:0));
    const travel=Math.hypot(11-from.z,x-from.x),duration=travel/(chip?7+10*p:10+23*p);
    const reach=2+54*p;
    if(p<.25&&reach<travel){const t=reach/travel,to={x:from.x+(x-from.x)*t,z:from.z+(11-from.z)*t},roll=rolling(from,to,0,true);return {x:to.x,y:R,duration:roll.duration,result:"Miss",plan:{side:0,high:false,react:.18},style:"normal",from:{...from},toZ:to.z,defender,short:true,roll};}
    const plan={side:Math.abs(x)<.55?0:Math.sign(x),high:y>1.3,react:.18};
    const k=keeper(plan,duration),dx=k.handsX-k.x,dy=k.handsY-k.y;
    const along=clamp(((x-k.x)*dx+(y-k.y)*dy)/(dx*dx+dy*dy),-.67,1);
    const saved=Math.hypot(x-k.x-along*dx,y-k.y-along*dy)<=.37||(!plan.side&&Math.abs(x)<.46&&y<1.78);
    const result=Math.abs(x)>3.55||y>2.33?"Miss":saved?"Saved":"Goal";
    let shot=finishShot({x,y,duration,result,plan,style:chip?"panenka":"normal",from:{...from},toZ:11,defender});
    const t=collisionFraction(from,{x,z:11},defender);
    if(t!==null){const impact=ball(shot,t*duration);if(impact.y<1.6)shot={...shot,x:impact.x,y:impact.y,toZ:impact.z,duration:duration*t,result:"Blocked",frame:false};}
    return shot;
  }
  function passOptions(layout){
    if(layout.kind!=="open")return [];
    const side=Math.sign(layout.origin.x)||1, first=layout.receiver;
    const second={x:side*(layout.scenario==="wing"?.5:2.6),z:Math.min(7.2,Math.max(first.z+1.3,layout.origin.z+2.5))};
    return [{id:"short",number:10,label:"Short pass",position:first,target:first},
      {id:"through",number:7,label:"Through pass",position:second,target:{x:second.x*.88,z:Math.min(9.2,second.z+1.65)}}];
  }
  function passPower(from,to){
    return clamp(Math.hypot(to.x-from.x,to.z-from.z)/18+.22,.35,.77);
  }
  function outcomeHint(shot){
    switch(shot.result){
      case "Blocked": return "A defender blocked the shot. Move sideways to open a lane.";
      case "Intercepted": return "Defender in the passing lane. Try the other runner.";
      case "Missed pass": return Math.hypot(shot.to.x-shot.from.x,shot.to.z-shot.from.z) <
        Math.hypot(shot.receiver.x-shot.from.x,shot.receiver.z-shot.from.z)
        ? "Pass fell short. Tap for assisted power." : "Pass too strong. Release earlier.";
      case "Saved": return "Keeper reached it. Aim closer to a post.";
      case "Miss": return shot.short ? "Not enough power. Hold longer." :
        shot.y>2.33 ? "Over the bar. Aim lower or ease off." : "Wide of the post. Aim inside the frame.";
      case "Assist": return "Your pass set up a goal!";
      case "Pass completed": return "Teammate reached the pass.";
      default: return "Chance complete";
    }
  }
  function turn(current,wanted,dt,contact){
    const delta=Math.atan2(Math.sin(wanted-current),Math.cos(wanted-current));
    return current+delta*Math.max(1-Math.exp(-dt*11),contact*contact);
  }
  function passLane(layout,strength,option,defender){
    const from=layout.origin,to=option.target,p=clamp(strength,0,1),dx=to.x-from.x,dz=to.z-from.z,length=Math.max(.15,Math.hypot(dx,dz));
    const ideal=passPower(from,to), low=ideal-.24, high=ideal+.23;
    const reach=p<low?clamp(p/Math.max(.15,low)*.78,.05,.78):p>high?1.18:1;
    const end={x:from.x+dx*reach,z:from.z+dz*reach},speed=5+16*p,roll=rolling(from,end,speed,reach!==1),full=roll.duration;
    const vx=end.x-from.x,vz=end.z-from.z;
    const t=defender?((defender.x-from.x)*vx+(defender.z-from.z)*vz)/(vx*vx+vz*vz):0;
    const hit=defender&&t>0&&t<1&&Math.hypot(from.x+vx*t-defender.x,from.z+vz*t-defender.z)<.55;
    const plan={side:0,high:false,react:.18};
    const base={kind:"pass",from,receiver:to,optionId:option.id,runner:option.position,runnerDuration:length/speed,plan,defender,roll};
    if(hit)return {...base,to:{x:from.x+vx*t,z:from.z+vz*t},passDuration:rollTime(roll,roll.distance*t),duration:rollTime(roll,roll.distance*t),result:"Intercepted"};
    if(reach!==1)return {...base,to:end,passDuration:full,duration:full,result:"Missed pass"};
    // The receiver shoots from the position at which the ball actually arrives.
    const follow=openShot(aim(to.x>0?-2.65:2.65,1.35),.67,to,defender),settle=.22;
    return {...base,to,passDuration:full,duration:full+settle+follow.duration,settle,follow,result:follow.result==="Goal"?"Assist":"Pass completed",plan:follow.plan};
  }
  function pass(layout,strength,offset,plan,defender,random=Math.random){
    if(layout.passTarget)return passLane(layout,strength,layout.passTarget,defender);
    const from=layout.origin,to=layout.receiver,p=clamp(strength,0,1);
    const speed=6+14*p,roll=rolling(from,to,speed),full=roll.duration;
    const intercepted=collisionFraction(from,to,defender);
    if(intercepted!==null){
      const end={x:from.x+(to.x-from.x)*intercepted,z:from.z+(to.z-from.z)*intercepted};
      return {kind:"pass",from,to:end,receiver:to,passDuration:rollTime(roll,roll.distance*intercepted),duration:rollTime(roll,roll.distance*intercepted),result:"Intercepted",plan,defender,roll};
    }
    if(p<.30||p>.93||Math.abs(offset)>.92){
      const reach=p<.30?.5:1.13;
      const end={x:from.x+(to.x-from.x)*reach,z:from.z+(to.z-from.z)*reach};
      const missed=rolling(from,end,speed,true);return {kind:"pass",from,to:end,receiver:to,passDuration:missed.duration,duration:missed.duration,result:"Missed pass",plan,defender,roll:missed};
    }
    const follow=layout.scenario?openShot(aim(to.x>0?-2.65:2.65,1.35),.67,to,null):shoot(aim(to.x>0?-2.65:2.65,1.35),.67,Math.min(.4,Math.abs(offset)*.35),plan,random,"normal",to);
    const settle=.22;
    return {kind:"pass",from,to,receiver:to,passDuration:full,duration:full+settle+follow.duration,settle,follow,result:follow.result==="Goal"?"Assist":"Pass completed",plan:follow.plan,defender,roll};
  }
  function ball(shot, seconds) {
    if(shot.short)return rollAt(shot.from,shot.roll,seconds);
    if(shot.result==="Tackled")return {x:shot.defender.x,z:shot.defender.z,y:R};
    if(shot.kind==="pass"){
      if(shot.follow&&seconds>=shot.passDuration+shot.settle)return ball(shot.follow,seconds-shot.passDuration-shot.settle);
      if(seconds>=shot.passDuration)return {x:shot.to.x,y:R,z:shot.to.z};
      return rollAt(shot.from,shot.roll,seconds);
    }
    if(seconds<=shot.duration){
      if(seconds===shot.duration)return {x:shot.x,y:shot.y,z:shot.toZ??11};
      return flightAt(shot.from||SPOT,shot.velocity,Math.max(0,seconds));
    }
    return afterImpact(shot,seconds-shot.duration);
  }
  // Pattern rotation follows displacement rather than wall clock, including
  // the pass reception pause and the moment a loose ball comes to rest.
  function ballSpin(shot,seconds,position=ball(shot,seconds)){
    if(shot.result==="Tackled")return 0;
    if(shot.kind==="pass"&&shot.follow&&seconds>=shot.passDuration+shot.settle){
      return Math.hypot(shot.to.x-shot.from.x,shot.to.z-shot.from.z)*6+
        ballSpin(shot.follow,seconds-shot.passDuration-shot.settle,position);
    }
    const p=position,from=shot.from||SPOT;
    return Math.hypot(p.x-from.x,p.z-from.z)*6;
  }
  // Articulated run-up in metres. Feet are world-space anchors during stance,
  // and a planted left foot remains fixed until the follow-through finishes.
  const smooth = t => t*t*(3-2*t);
  const mix = (a,b,t) => a+(b-a)*t;
  function sample(keys, t) {
    for(let i=1;i<keys.length;i++) {
      if(t<=keys[i][0]) {
        const [start,...a]=keys[i-1], [end,...b]=keys[i];
        if(t===end) return b;
        return a.map((v,j)=>mix(v,b[j],smooth(clamp((t-start)/(end-start),0,1))));
      }
    }
    return keys[keys.length-1].slice(1);
  }
  function kickPose(progress, flight=0, narrow=false, approach={x:0,z:0}, walk=0, blend=0, origin=SPOT, heading=0,dribbling=false,trap=0,passing=false,gaitSample=null) {
    const t=clamp(progress,0,1), f=clamp(flight/.42,0,1);
    // Shorten the approach on portrait screens without moving the ball or plant.
    const offset=approachOffset(approach.x,approach.z,narrow);
    const startX=dribbling?-.34:(narrow?-.94:-1.38)+offset.x, startZ=dribbling?-.48:(narrow?-.95:-1.65)+offset.z;
    const at=(x,z)=>[mix(startX,-.34,x),mix(startZ,-.25,z)];
    const mark=(dx,y,dz,x,z)=>{const a=at(x,z);return [a[0]+dx,y,a[1]+dz];};
    const leftStart=mark(-.14,.075,.09,0,0);
    const rightStart=mark(.14,.075,-.12,0,0);
    // Three alternating, ground-anchored approach steps plus the final plant.
    const leftMid=mark(-.14,.075,.10,.43,.43);
    const rightFirst=mark(.14,.075,.12,.20,.20);
    const rightMid=mark(.16,.075,.15,.68,.68);
    const plant=[-.39,.075,.045], strike=[-.07,.155,-.12];
    const apex=(a,b,h)=>[mix(a[0],b[0],.5),h,mix(a[2],b[2],.5)];
    let left=sample([[0,...leftStart],[.20,...leftStart],[.30,...apex(leftStart,leftMid,.25)],
      [.42,...leftMid],[.62,...leftMid],[.72,...apex(leftMid,plant,.24)],[.82,...plant],[1,...plant]],t);
    let right=sample([[0,...rightStart],[.055,...rightStart],[.125,...apex(rightStart,rightFirst,.22)],[.22,...rightFirst],
      [.42,...rightFirst],[.53,...apex(rightFirst,rightMid,.25)],[.64,...rightMid],[.81,...rightMid],
      [.89,-.04,.26,-.67],[1,...strike]],t);
    if(dribbling){
      left=sample([[0,...leftStart],[.22,-.44,.15,-.17],[.48,...plant],[1,...plant]],t);
      right=sample([[0,...rightStart],[.48,passing ? .065:-.04,passing ? .19:.29,passing?-.42:-.65],[1,...strike]],t);
    }
    const travel=t*(.68+.32*t), [x,z]=at(travel,travel);
    const swing=dribbling?-.72*smooth(t):sample([[0,0],[.22,-.92],[.42,.88],[.64,-.83],[.82,.38],[1,-.72]],t)[0];
    const sway=.04*swing*(1-smooth(clamp((t-.72)/.28,0,1)));
    const balance=smooth(clamp((t-.65)/.35,0,1));
    const bob=dribbling ? .025*Math.sin(t*Math.PI):Math.pow(Math.sin(t*Math.PI*4),2)*.045;
    let hip=[x+sway,.9+bob-.045*Math.sin(balance*Math.PI),z];
    let lean=[.035*swing,.055+.20*balance], arm=swing;
    let yaw=dribbling?mix(.15,-.28,smooth(t)):sample([[0,.32],[.22,.22],[.42,.35],[.64,.15],[.82,.44],[1,-.28]],t)[0];
    if(t===1 && flight>0){
      const cross=passing?[-.03,.25,.23]:[-.15,.42,.31], recovery=[-.02,.075,.50];
      right=sample([[0,...strike],[.38,...cross],[1,...recovery]],f);
      hip=[mix(-.34,-.23,smooth(f)),mix(.9,.91,smooth(f)),mix(-.25,.04,smooth(f))];
      lean=[mix(.035*swing,-.07,smooth(f)),mix(.255,.13,smooth(f))];
      arm=mix(swing, -.17,smooth(f));yaw=mix(-.28,-.48,smooth(f));
    }
    if(t<.48&&blend>0){
      const fade=1-smooth(t/.48);blend*=fade;
      const step=gaitSample?gaitSample.stepLeft:Math.sin(walk), opposite=-step;
      const direction=gaitSample?gaitSample.direction-heading:0, forward=Math.cos(direction), lateral=Math.sin(direction);
      const liftL=gaitSample?gaitSample.liftLeft:Math.max(0,step),liftR=gaitSample?gaitSample.liftRight:Math.max(0,opposite),length=gaitSample?.15:.11,lift=gaitSample?.15:.12;
      left=[left[0]+step*length*blend*lateral,left[1]+liftL*lift*blend,left[2]+step*length*blend*forward];
      right=[right[0]+opposite*length*blend*lateral,right[1]+liftR*lift*blend,right[2]+opposite*length*blend*forward];
      hip[1]+=gaitSample?gaitSample.bob*fade:Math.abs(step)*.025*blend;
      if(gaitSample){lean[0]+=gaitSample.torsoRoll*.3*fade;lean[1]+=gaitSample.lean*.18*fade;}
      arm=mix(arm,(gaitSample?-step:step)*.65,blend);
      if(dribbling){
        const touch=Math.max(0,-step)**2*blend;
        right=right.map((n,i)=>mix(n,strike[i],touch));
      }
    }
    // Cushion the incoming ball with the instep. Fade out before the backswing.
    if(dribbling && trap>0){
      const weight=trap*(1-smooth(clamp(t/.42,0,1)));
      right=right.map((v,i)=>mix(v,strike[i],weight));
      hip[1]-=.065*weight;
      lean[1]+=.09*weight;
      arm-=.38*weight;
    }
    const cs=Math.cos(heading),sn=Math.sin(heading);
    const rotate=([x,y,z])=>[origin.x+x*cs+z*sn,y,origin.z-x*sn+z*cs];
    const shiftedLean=[lean[0]*cs+lean[1]*sn,-lean[0]*sn+lean[1]*cs];
    return {hip:rotate(hip),left:rotate(left),right:rotate(right),lean,arm,balance,yaw:yaw+heading,heading};
  }
  function series() {
    const results = [];
    return {
      record(result) {
        if (results.length===5 || !["Goal","Miss","Saved"].includes(result)) return false;
        results.push(result);
        return true;
      },
      reset() { results.length=0; },
      get attempts() { return results.slice(); },
      get score() { return results.filter(r=>r==="Goal").length; },
      get finished() { return results.length===5; }
    };
  }
  const api = {turn,outcomeHint,passPower,clamp,runTime,contactTime,timing,power,direction,moveDirection,aimDirection,approachOffset,aim,guess,keeper,layoutFor,attackingLayout,defenderAt,dribbleStep,shoot,openShot,passOptions,passLane,pass,ball,ballSpin,kickPose,series};
  if (typeof module==="object") module.exports=api;
  else root.PenaltyModel=api;
})(globalThis);
