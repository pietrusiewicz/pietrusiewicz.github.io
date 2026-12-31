// Schematic accelerated match presentation. It depicts the existing score model;
// it does not invent a separate match result or simulate eleven independent players.
(function(root,factory){
  const api=factory();
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.MatchOverview=api;
})(globalThis,function(){
  "use strict";
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), mix=(a,b,t)=>a+(b-a)*t;
  const smooth=t=>t*t*(3-2*t);
  const point=(x,y)=>({x,y});
  function timeline(scoreAt){
    const goals=[];
    let prior=scoreAt(0);
    for(let minute=1;minute<=90;minute++){
      const now=scoreAt(minute);
      if(now.homeGoals>prior.homeGoals)goals.push({minute,team:"home"});
      if(now.awayGoals>prior.awayGoals)goals.push({minute,team:"away"});
      prior=now;
    }
    const ends=[...new Set([0,90,65,...Array.from({length:17},(_,i)=>(i+1)*5),...goals.map(g=>g.minute)])].sort((a,b)=>a-b);
    const segments=[];
    let previous=point(50,32);
    for(let i=1;i<ends.length;i++){
      const start=ends[i-1],end=ends[i],goal=goals.find(g=>g.minute===end);
      const team=goal?.team||(i%2?"home":"away"), direction=team==="home"?1:-1;
      const afterGoal=goals.some(g=>g.minute===start);
      if(afterGoal)previous=point(50,32);
      const nextX=goal?(direction===1?98:2):clamp(previous.x+direction*(13+5*(i%3)),17,83);
      const nextY=goal?32:clamp(32+Math.sin(i*1.72)*19,9,55);
      const target=point(nextX,nextY);
      const mid=point(mix(previous.x,target.x,.48),clamp(mix(previous.y,target.y,.5)+(i%2?7:-7),7,57));
      segments.push({start,end,team,goal:!!goal,from:previous,via:mid,to:target});
      previous=target;
    }
    return {goals,segments};
  }
  const BASE=[[5,32],[17,9],[17,24],[17,40],[17,55],[39,13],[37,32],[39,51],[61,12],[64,32],[61,52]];
  function sample(tl,minute){
    const m=clamp(minute,0,90), seg=tl.segments.find(s=>m<s.end)||tl.segments[tl.segments.length-1];
    const t=clamp((m-seg.start)/(seg.end-seg.start),0,1), first=t<.52;
    const a=first?seg.from:seg.via,b=first?seg.via:seg.to,u=first?t/.52:(t-.52)/.48;
    const p=smooth(u),ball=point(mix(a.x,b.x,p),mix(a.y,b.y,p));
    const build=(team)=>BASE.map(([x,y],i)=>{
      const home=team==="home", givenX=home?x:100-x;
      const sway=team===seg.team?8:5;
      const shift=(ball.x-50)*.24;
      return {x:clamp(givenX+(i?shift:shift*.08)+Math.sin(m*.19+i*1.14)*sway*.25,3,97),
        y:clamp(y+(ball.y-32)*.14+Math.cos(m*.22+i*1.1)*1.8,4,60)};
    });
    const home=build("home"),away=build("away"),attack=seg.team==="home"?home:away;
    // The three pass markers stay in place for this possession, avoiding jumps between passes.
    for(const [index,p] of [[6,seg.from],[9,seg.via],[10,seg.to]])attack[index]=point(clamp(p.x,3,97),clamp(p.y,4,60));
    const scored=tl.goals.find(g=>m>=g.minute&&m<g.minute+1.6);
    return {minute:m,home,away,ball,team:seg.team,event:scored?"Goal":seg.goal&&t>.65?"Shot on goal":t<.12?"Possession":"Pass",goal:scored?.team||null};
  }
  // Play a bounded, real-time off-ball intervention on the same pitch.
  const roles={through:"support",cross:"intercept",wing:"press"};
  const roleLabels={support:"Run into space",intercept:"Intercept the pass",press:"Press the carrier"};
  function tacticalStart(scenario,team){
    const role=roles[scenario]||"support", dir=team==="home"?1:-1;
    const p=(x,y)=>point(dir===1?x:100-x,y);
    const player=role==="support"?p(43,38):role==="press"?p(49,38):p(47,44);
    const from=role==="support"?p(31,35):role==="press"?p(61,32):p(65,14);
    const to=role==="support"?p(63,24):role==="press"?p(50,27):p(34,39);
    return {role,team,player,from,to,ball:{...from},elapsed:0,result:null};
  }
  function tacticalStep(state,move,dt,action=false){
    if(state.result)return state;
    const delta=clamp(dt,0,.06),elapsed=Math.min(8,state.elapsed+delta);
    const length=Math.max(1,Math.hypot(move.x,move.y)),player=point(clamp(state.player.x+move.x/length*18*delta,6,94),clamp(state.player.y+move.y/length*18*delta,5,59));
    const f=clamp(state.role==="support"?0:elapsed/(state.role==="press"?7.5:6),0,1);
    const ball=point(mix(state.from.x,state.to.x,f),mix(state.from.y,state.to.y,f));
    const target=state.role==="support"?state.to:ball;
    const near=Math.hypot(player.x-target.x,player.y-target.y)<=5;
    const success=action&&near;
    return {...state,player,ball:success?{...player}:ball,elapsed,near,result:success?"won":elapsed>=8?"missed":null};
  }
  // Winning possession starts a separate midfield build-up at this exact
  // position. No shooting camera until a controlled ball enters the final third.
  const zoneRadius=5;
  function progressionStart(state){
    const dir=state.team==="home"?1:-1,player={...state.player};
    const to=point(dir===1?83:17,player.y<32?22:42);
    const defender=point(clamp(player.x+dir*14,7,93),clamp(player.y+(player.y<32?1:-1)*(state.role==="intercept"?-4:9),7,57));
    return {...state,stage:"advance",player,ball:{...player},to,defender,runner:null,pass:null,elapsed:0,result:null,near:false};
  }
  function nextRunner(player,dir){
    return point(clamp(player.x+dir*22,dir===1?8:17,dir===1?83:92),player.y<32?42:22);
  }
  function passContact(player,runner,defender){
    const dx=runner.x-player.x,dy=runner.y-player.y,length=Math.hypot(dx,dy);
    const t=clamp(((defender.x-player.x)*dx+(defender.y-player.y)*dy)/(length*length||1),0,1);
    const hit=point(player.x+dx*t,player.y+dy*t);
    return t>.04&&Math.hypot(hit.x-defender.x,hit.y-defender.y)<4?hit:null;
  }
  function progressionStep(state,move,dt,action=false){
    if(state.result)return state;
    const delta=clamp(dt,0,.06),elapsed=Math.min(9,state.elapsed+delta),dir=state.team==="home"?1:-1;
    let {player,ball,defender}=state,pass=state.pass,runner=state.runner||nextRunner(player,dir);
    let aim=state.to;
    if(pass){
      const f=clamp(pass.f+delta*30/pass.length,0,1);
      ball=point(mix(pass.from.x,pass.to.x,f),mix(pass.from.y,pass.to.y,f));
      pass={...pass,f};
      if(f===1){
        if(pass.blocked)return {...state,player,ball,defender,pass,runner,elapsed,result:"intercepted"};
        // Camera stays on the pitch; switch control only when pass has arrived.
        player={...ball};aim={...aim,y:player.y};pass=null;runner=nextRunner(player,dir);
      }
    }else{
      const length=Math.max(1,Math.hypot(move.x,move.y));
      player=point(clamp(player.x+move.x/length*16*delta,6,94),clamp(player.y+move.y/length*16*delta,5,59));
      ball={...player};runner=nextRunner(player,dir);
      if(action&&Math.hypot(runner.x-player.x,runner.y-player.y)>5){
        const hit=passContact(player,runner,defender),blocked=!!hit;
        const to=hit||runner;
        pass={from:{...player},to:{...to},length:Math.max(.1,Math.hypot(to.x-player.x,to.y-player.y)),f:0,blocked};
      }
    }
    const dx=ball.x-defender.x,dy=ball.y-defender.y,gap=Math.hypot(dx,dy),closing=elapsed<1.6?0:Math.min(gap,delta*(pass?6:7));
    defender=point(defender.x+dx/(gap||1)*closing,defender.y+dy/(gap||1)*closing);
    const reached=!pass&&Math.hypot(player.x-aim.x,player.y-aim.y)<=zoneRadius;
    const lost=!pass&&Math.hypot(player.x-defender.x,player.y-defender.y)<2.8;
    const result=lost?"lost":reached?"advanced":elapsed>=9?"timeout":null;
    return {...state,player,ball,defender,runner,pass,to:aim,elapsed,near:!pass&&!lost&&Math.hypot(runner.x-player.x,runner.y-player.y)>5&&!passContact(player,runner,defender),result};
  }
  function tacticalData(state){
    const {role,team,player,ball,from,to}=state;
    const home=BASE.map(([x,y])=>point(x,y)),away=BASE.map(([x,y])=>point(100-x,y));
    const own=team==="home"?home:away,opposition=team==="home"?away:home;
    own[9]=player;
    if(role==="support")own[6]=from;else opposition[6]=role==="press"?ball:from;
    if(role==="intercept")opposition[9]=to;
    if(state.stage==="advance"){own[6]=state.runner||nextRunner(state.player,team==="home"?1:-1);opposition[6]=state.defender;opposition[9]=point(team==="home"?76:24,32);}
    return {home,away,team,ball,event:state.stage==="advance"?"Build the attack":roleLabels[role],goal:null,tactical:state};
  }

  function create(canvas){
    const ctx=canvas.getContext("2d");
    function render(data,clubs){
      const w=canvas.clientWidth,h=canvas.clientHeight,ratio=canvas.width/w;
      ctx.save();ctx.setTransform(ratio,0,0,ratio,0,0);
      const fill=(c,x,y,a,b)=>{ctx.fillStyle=c;ctx.fillRect(x,y,a,b);};
      const circle=(c,x,y,r,stroke,width=1)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}};
      fill("#161513",0,0,w,h);
      const width=Math.min(w*.90,h*1.19,1100),height=width*.64,left=(w-width)/2,top=(h-height)/2+12;
      const X=x=>left+x/100*width,Y=y=>top+y/64*height;
      const rectLine=(x,y,a,b)=>ctx.strokeRect(X(x),Y(y),a*width/100,b*height/64);
      const border=Math.max(2,width*.003);
      fill("#202c27",left-8,top-8,width+16,height+16);
      for(let i=0;i<10;i++)fill(i%2?"#2d6744":"#285e3c",X(i*10),top,width/10+1,height);
      ctx.strokeStyle="#ddedcf";ctx.lineWidth=border;rectLine(0,0,100,64);
      ctx.beginPath();ctx.moveTo(X(50),Y(0));ctx.lineTo(X(50),Y(64));ctx.stroke();
      ctx.beginPath();ctx.arc(X(50),Y(32),width*.093,0,Math.PI*2);ctx.stroke();circle("#ddedcf",X(50),Y(32),2);
      rectLine(0,13,16,38);rectLine(84,13,16,38);rectLine(0,23,6,18);rectLine(94,23,6,18);
      ctx.strokeStyle="#fcf5e3";rectLine(-2,27,2,10);rectLine(100,27,2,10);
      const radius=Math.max(3,Math.min(10,width*.010));
      const draw=(team,club)=>team.forEach((p,i)=>{
        circle(club.color,X(p.x)+1,Y(p.y)+2,radius+1,"#161513",1);
        circle(club.color,X(p.x),Y(p.y),radius,i===0?"#fff0c4":"#161513",2);
        if(width>480){ctx.fillStyle="#161513";ctx.font="bold "+Math.max(7,radius*.95)+"px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(String(i+1),X(p.x),Y(p.y));}
      });
      draw(data.home,clubs.home);draw(data.away,clubs.away);
      if(data.tactical){
        const t=data.tactical,dest=t.stage==="advance"?t.to:t.role==="support"?t.to:t.ball;
        ctx.strokeStyle=t.near?"#e6ff9a":"#f0ca78";ctx.lineWidth=2;ctx.setLineDash([6,4]);
        ctx.beginPath();ctx.arc(X(dest.x),Y(dest.y),width*zoneRadius/100,0,Math.PI*2);ctx.stroke();
        ctx.beginPath();ctx.moveTo(X(t.player.x),Y(t.player.y));ctx.lineTo(X(dest.x),Y(dest.y));ctx.stroke();ctx.setLineDash([]);
        if(t.stage==="advance"&&t.runner){
          ctx.beginPath();ctx.arc(X(t.runner.x),Y(t.runner.y),radius+5,0,Math.PI*2);ctx.strokeStyle="#b9ddff";ctx.stroke();
        }
        ctx.beginPath();ctx.arc(X(t.player.x),Y(t.player.y),radius+5,0,Math.PI*2);ctx.strokeStyle="#fff5b0";ctx.lineWidth=3;ctx.stroke();
        ctx.fillStyle="#fff5b0";ctx.textAlign="center";ctx.font="bold 12px Arial";ctx.fillText("YOU",X(t.player.x),Y(t.player.y)-radius-8);
      }
      circle("#fff7e6",X(data.ball.x),Y(data.ball.y),Math.max(3,radius*.5),"#161513",1.3);
      ctx.font="700 "+Math.max(11,Math.min(16,w*.032))+"px Arial";ctx.textBaseline="middle";
      const labelY=top+height+Math.min(24,(h-top-height)*.4);
      ctx.textAlign="left";ctx.fillStyle="#f7e6d3";circle(clubs.home.color,left+7,labelY,5,"#f7e6d3");ctx.fillText(clubs.home.short,left+17,labelY);
      ctx.textAlign="right";circle(clubs.away.color,left+width-7,labelY,5,"#f7e6d3");ctx.fillStyle="#f7e6d3";ctx.fillText(clubs.away.short,left+width-17,labelY);
      ctx.textAlign="center";ctx.fillStyle="#ffb4a5";ctx.font="600 "+Math.max(10,Math.min(14,w*.025))+"px Arial";ctx.fillText(data.tactical?(data.tactical.stage==="advance"?"Build the attack":roleLabels[data.tactical.role]):"Accelerated match",w/2,labelY);ctx.restore();
    }
    return {render};
  }
  return {timeline,sample,create,tacticalStart,tacticalStep,progressionStart,progressionStep,tacticalData,roleLabels};
});
