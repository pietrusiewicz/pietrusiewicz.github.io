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
    const shot={x,y,duration,result,plan,style:chip?"panenka":"normal",from:{...from},toZ:11,defender};
    const t=collisionFraction(from,{x,z:11},defender);
    if(t!==null){
      const impact=ball(shot,t*duration);
      if(impact.y<1.6)return {...shot,x:impact.x,y:impact.y,toZ:impact.z,duration:duration*t,result:"Blocked"};
    }
    return shot;
  }
  // A contact-driven open-play shot: the same inputs always give the same path.
  function openShot(target,strength,from,defender=null,style="normal"){
    const p=clamp(strength,0,1),chip=style==="panenka",x=target.x;
    const y=Math.max(.11,target.y+Math.max(0,(p-.88)/.12)*.48-(p<.22?(.22-p)*2:0));
    const travel=Math.hypot(11-from.z,x-from.x),duration=travel/(chip?7+10*p:10+23*p);
    const reach=2+54*p;
    if(p<.25&&reach<travel){const t=reach/travel;return {x:from.x+(x-from.x)*t,y:.11,duration:Math.max(.15,reach/(6+12*p)),result:"Miss",plan:{side:0,high:false,react:.18},style:"normal",from:{...from},toZ:from.z+(11-from.z)*t,defender,short:true};}
    const plan={side:Math.abs(x)<.55?0:Math.sign(x),high:y>1.3,react:.18};
    const k=keeper(plan,duration),dx=k.handsX-k.x,dy=k.handsY-k.y;
    const along=clamp(((x-k.x)*dx+(y-k.y)*dy)/(dx*dx+dy*dy),-.67,1);
    const saved=Math.hypot(x-k.x-along*dx,y-k.y-along*dy)<=.37||(!plan.side&&Math.abs(x)<.46&&y<1.78);
    const result=Math.abs(x)>3.55||y>2.33?"Miss":saved?"Saved":"Goal";
    let shot={x,y,duration,result,plan,style:chip?"panenka":"normal",from:{...from},toZ:11,defender};
    const t=collisionFraction(from,{x,z:11},defender);
    if(t!==null){const impact=ball(shot,t*duration);if(impact.y<1.6)shot={...shot,x:impact.x,y:impact.y,toZ:impact.z,duration:duration*t,result:"Blocked"};}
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
    const end={x:from.x+dx*reach,z:from.z+dz*reach},speed=5+16*p,full=Math.max(.15,length*reach/speed);
    const vx=end.x-from.x,vz=end.z-from.z;
    const t=defender?((defender.x-from.x)*vx+(defender.z-from.z)*vz)/(vx*vx+vz*vz):0;
    const hit=defender&&t>0&&t<1&&Math.hypot(from.x+vx*t-defender.x,from.z+vz*t-defender.z)<.55;
    const plan={side:0,high:false,react:.18};
    const base={kind:"pass",from,receiver:to,optionId:option.id,runner:option.position,runnerDuration:length/speed,plan,defender};
    if(hit)return {...base,to:{x:from.x+vx*t,z:from.z+vz*t},passDuration:full*t,duration:full*t,result:"Intercepted"};
    if(reach!==1)return {...base,to:end,passDuration:full,duration:full,result:"Missed pass"};
    // The receiver shoots from the position at which the ball actually arrives.
    const follow=openShot(aim(to.x>0?-2.65:2.65,1.35),.67,to,defender),settle=.22;
    return {...base,to,passDuration:full,duration:full+settle+follow.duration,settle,follow,result:follow.result==="Goal"?"Assist":"Pass completed",plan:follow.plan};
  }
  function pass(layout,strength,offset,plan,defender,random=Math.random){
    if(layout.passTarget)return passLane(layout,strength,layout.passTarget,defender);
    const from=layout.origin,to=layout.receiver,p=clamp(strength,0,1);
    const length=Math.hypot(to.x-from.x,to.z-from.z), full=length/(6+14*p);
    const intercepted=collisionFraction(from,to,defender);
    if(intercepted!==null){
      const end={x:from.x+(to.x-from.x)*intercepted,z:from.z+(to.z-from.z)*intercepted};
      return {kind:"pass",from,to:end,receiver:to,passDuration:full*intercepted,duration:full*intercepted,result:"Intercepted",plan,defender};
    }
    if(p<.30||p>.93||Math.abs(offset)>.92){
      const reach=p<.30?.5:1.13;
      const end={x:from.x+(to.x-from.x)*reach,z:from.z+(to.z-from.z)*reach};
      return {kind:"pass",from,to:end,receiver:to,passDuration:full*reach,duration:full*reach,result:"Missed pass",plan,defender};
    }
    const follow=layout.scenario?openShot(aim(to.x>0?-2.65:2.65,1.35),.67,to,null):shoot(aim(to.x>0?-2.65:2.65,1.35),.67,Math.min(.4,Math.abs(offset)*.35),plan,random,"normal",to);
    const settle=.22;
    return {kind:"pass",from,to,receiver:to,passDuration:full,duration:full+settle+follow.duration,settle,follow,result:follow.result==="Goal"?"Assist":"Pass completed",plan:follow.plan,defender};
  }
  function ball(shot, seconds) {
    if(shot.short){const u=clamp(seconds/shot.duration,0,1),t=1-(1-u)*(1-u);return {x:shot.from.x+(shot.x-shot.from.x)*t,z:shot.from.z+(shot.toZ-shot.from.z)*t,y:.11+.08*Math.sin(u*Math.PI)};}
    if(shot.result==="Tackled")return {x:shot.defender.x,z:shot.defender.z,y:.11};
    if(shot.kind==="pass"){
      if(shot.follow&&seconds>=shot.passDuration+shot.settle)return ball(shot.follow,seconds-shot.passDuration-shot.settle);
      const t=clamp(seconds/shot.passDuration,0,1);
      return {x:shot.from.x+(shot.to.x-shot.from.x)*t,z:shot.from.z+(shot.to.z-shot.from.z)*t,y:.11+.06*Math.sin(t*Math.PI)};
    }
    const t = clamp(seconds/shot.duration,0,1);
    const after = Math.max(0,seconds-shot.duration);
    const from=shot.from||SPOT, endZ=shot.toZ??11;
    const bounce = shot.result==="Saved"||shot.result==="Blocked" ? -1 : 1;
    return {x:from.x+(shot.x-from.x)*t, z:from.z+(endZ-from.z)*t+bounce*Math.min(shot.result==="Goal"?1.25:shot.result==="Blocked"?1.0:5,after*10),
      y:Math.max(.11,.11+(shot.y-.11)*t+(4.905*shot.duration**2+(shot.style==="panenka"?.85:0))*t*(1-t)-4.905*after**2)};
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
  function kickPose(progress, flight=0, narrow=false, approach={x:0,z:0}, walk=0, blend=0, origin=SPOT, heading=0,dribbling=false,trap=0,passing=false) {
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
      blend*=1-smooth(t/.48);
      const step=Math.sin(walk), opposite=-step;
      left=[left[0],left[1]+Math.max(0,step)*.12*blend,left[2]+step*.11*blend];
      right=[right[0],right[1]+Math.max(0,opposite)*.12*blend,right[2]+opposite*.11*blend];
      hip[1]+=Math.abs(step)*.025*blend;arm=mix(arm,step*.65,blend);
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
  const api = {turn,outcomeHint,passPower,clamp,runTime,contactTime,timing,power,direction,moveDirection,aimDirection,approachOffset,aim,guess,keeper,layoutFor,defenderAt,dribbleStep,shoot,openShot,passOptions,passLane,pass,ball,kickPose,series};
  if (typeof module==="object") module.exports=api;
  else root.PenaltyModel=api;
})(globalThis);
