/* Optional original 5-a-side exhibition. Coordinates and velocities in metres/seconds.
   No career state, predetermined results or outside game assets. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FullMatchModel=api})(globalThis,function(){
'use strict';
const W=64,H=42,GOAL=3.66,HEIGHT=2.44,R=.11,PLAYER=5.65,BOX=9,PENALTY=7,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const defs=[{number:1,role:'keeper',x:3,y:21},{number:4,role:'back',x:15,y:21},{number:7,role:'wing',x:24,y:9},{number:10,role:'wing',x:24,y:33},{number:9,role:'forward',x:26,y:21}];
const other=t=>t==='home'?'away':'home',sign=(s,t)=>((t==='home')!==s.secondHalf)?1:-1;
function makePlayer(team,d,i){return {id:team+d.number,team,number:d.number,role:d.role,baseX:d.x,baseY:d.y,x:team==='home'?d.x:W-d.x,y:d.y,dirX:team==='home'?1:-1,dirY:0,vx:0,vy:0,cool:0,index:i};}
function create(duration=360){const players=[];for(const team of ['home','away'])for(const d of defs)players.push(makePlayer(team,d,players.length));const s={duration:clamp(Number(duration)||360,30,360),elapsed:0,secondHalf:false,score:{home:0,away:0},players,you:4,phase:'restart',restart:null,event:'Kick-off',ball:{x:W/2,y:H/2,z:R,vx:0,vy:0,vz:0,owner:null,lastTouch:'home',lock:0},stats:{passes:0,shots:0,tackles:0,requests:0,goals:0,crosses:0,headers:0,volleys:0,freeKicks:0,penalties:0,fouls:0},teamShots:{home:0,away:0},rng:417,attackTime:0,foulCooldown:0,setPiece:null,pendingShot:null,lastContact:'none',contactPlayer:-1,contactRemaining:0,rules:{home:{freeKicks:0,penalties:0,fouls:0},away:{freeKicks:0,penalties:0,fouls:0}}};resetPositions(s);restart(s,'home',W/2,H/2,'Kick-off',1.2,s.you);return s;}
function resetPositions(s){for(const p of s.players){p.x=sign(s,p.team)>0?p.baseX:W-p.baseX;p.y=p.baseY;p.dirX=sign(s,p.team);p.dirY=0;p.vx=p.vy=p.cool=0;}s.attackTime=0;}
function nearest(s,team,x,y,allowKeeper=true){let id=-1,best=Infinity;for(const p of s.players){if(p.team!==team||(!allowKeeper&&p.role==='keeper'))continue;const d=(p.x-x)**2+(p.y-y)**2;if(d<best){best=d;id=p.index;}}return id;}
function restart(s,team,x,y,label,delay=.8,taker=null){x=clamp(x,.9,W-.9);y=clamp(y,.9,H-.9);s.phase='restart';s.setPiece=null;s.pendingShot=null;s.event=label+' · '+(team==='home'?'HOME':'AWAY');const id=taker??nearest(s,team,x,y);s.restart={team,x,y,remaining:delay,taker:id,label};const b=s.ball;b.x=x;b.y=y;b.z=R;b.vx=b.vy=b.vz=0;b.owner=null;b.lock=0;b.lastTouch=team;const p=s.players[id],d=sign(s,team);p.x=clamp(x-d*.8,.7,W-.7);p.y=y;p.dirX=d;p.dirY=0;p.vx=p.vy=0;}
function take(s,id){const b=s.ball,p=s.players[id];if(b.owner!==null&&b.owner!==id)s.players[b.owner].cool=1.2;b.owner=id;b.lastTouch=p.team;b.lock=p.index===s.you?.8:1.15;b.vx=b.vy=b.vz=0;b.z=R;s.attackTime=0;}
function attach(s){const b=s.ball,p=s.players[b.owner];b.x=clamp(p.x+p.dirX*.72,.12,W-.12);b.y=clamp(p.y+p.dirY*.72,.12,H-.12);b.z=R;}
function launch(s,id,kind,ax,ay,power,contact){
 const b=s.ball,p=s.players[id],dx=ax-b.x,dy=ay-b.y,n=Math.hypot(dx,dy);if(n<.15)return false;
 const charge=clamp(power,0,1),aerial=contact==='header'||contact==='volley',speed=contact==='header'?7+15*charge:kind==='cross'?7+12*charge:kind==='shot'?9+20*charge:4.5+14*charge;
 b.owner=null;b.vx=dx/n*speed;b.vy=dy/n*speed;if(!aerial)b.z=R;b.vz=contact==='header'?.35+1.6*charge:contact==='volley'?1+2.7*charge:kind==='cross'?4+4.2*charge:kind==='shot'?1.25+3.1*charge:0;b.lastTouch=p.team;b.lock=.12;p.cool=.36;s.attackTime=0;s.lastContact=contact;s.contactPlayer=id;s.contactRemaining=.28;
 if(kind==='shot')s.teamShots[p.team]++;if(id===s.you){if(kind==='shot'){s.stats.shots++;if(contact==='header')s.stats.headers++;if(contact==='volley')s.stats.volleys++;}else if(kind==='cross')s.stats.crosses++;else s.stats.passes++;}
 const label=contact==='header'?'Header':contact==='volley'?'Volley':kind==='cross'?'Cross':kind==='shot'?'Foot shot':'Pass';s.event=label+' / '+Math.round(charge*100)+'%';return true
}
function kick(s,id,kind,ax,ay,power){
 const b=s.ball,set=s.phase==='setpiece'?s.setPiece:null;if((s.phase!=='play'&&!set)||b.owner!==id||!['shot','pass','cross'].includes(kind))return false;
 if(set&&(id!==set.taker||set.kind==='Penalty'&&kind!=='shot'))return false;
 if(!launch(s,id,kind,ax,ay,power,kind==='cross'?'cross':kind==='shot'?'foot':'pass'))return false;
 if(set){s.phase='play';s.setPiece=null;s.foulCooldown=3;s.event=set.kind+' / '+s.event;}return true
}
function strikeAir(s,id,a){
 const b=s.ball,p=s.players[id];if(s.phase!=='play'||b.owner!==null||b.lock>0||p.cool>0)return false;
 const d=Math.hypot(p.x-b.x,p.y-b.y);if(d>1.16||b.z>2.23||b.z<.30)return false;
 const contact=b.z>=1.15?'header':'volley';return launch(s,id,'shot',a.x,a.y,a.power,contact)
}
function awardFoul(s,offender,carrier){
 const b=s.ball,team=carrier.team,d=sign(s,team),inBox=(d>0?carrier.x>W-BOX:carrier.x<BOX)&&Math.abs(carrier.y-H/2)<9;
 const kind=inBox?'Penalty':'Free kick',x=inBox?(d>0?W-PENALTY:PENALTY):clamp(carrier.x,.9,W-.9),y=inBox?H/2:clamp(carrier.y,.9,H-.9),id=team==='home'?s.you:nearest(s,team,x,y,false);
 s.rules[offender.team].fouls++;s.rules[team][inBox?'penalties':'freeKicks']++;if(offender.index===s.you)s.stats.fouls++;if(team==='home')s.stats[inBox?'penalties':'freeKicks']++;
 s.foulCooldown=3;s.pendingShot=null;restart(s,team,x,y,kind,0,id);s.phase='setpiece';s.setPiece={team,kind,taker:id,x,y,remaining:team==='away'?1.5:15};
 const taker=s.players[id];take(s,id);taker.x=x-d*.72;taker.y=y;taker.dirX=d;taker.dirY=0;b.x=x;b.y=y;
 for(const q of s.players){if(q===taker)continue;q.vx=q.vy=0;if(inBox){if(q.team!==team&&q.role==='keeper'){q.x=d>0?W-.7:.7;q.y=H/2;}else if(q.role!=='keeper'){q.x=clamp(x-d*(4+(q.index%3)*1.25),.7,W-.7);q.y=clamp(H/2+((q.index%5)-2)*3.1,.7,H-.7);}}else if(q.team!==team&&q.role!=='keeper'){const dx=q.x-x,dy=q.y-y,dist=Math.hypot(dx,dy);if(dist<5){const angle=dist>.01?Math.atan2(dy,dx):q.index; q.x=clamp(x+5.1*Math.cos(angle),.7,W-.7);q.y=clamp(y+5.1*Math.sin(angle),.7,H-.7);}}}
 s.event=kind+' / '+(team==='home'?'YOU':'AWAY')+' / foul';
}
function challenge(s,actor,carrier,power,automatic=false){
 if(actor.team===carrier.team||actor.cool>0)return false;const dx=actor.x-carrier.x,dy=actor.y-carrier.y,dist=Math.hypot(dx,dy);if(dist>(automatic?1.65:1.9))return false;
 const behind=dx*carrier.dirX+dy*carrier.dirY<-.40,closing=-(actor.vx*dx+actor.vy*dy)/Math.max(.1,dist),reckless=behind&&(automatic?actor.index!==s.you&&dist<=1.08&&closing>2.6:power>.64);
 if(reckless&&s.foulCooldown<=0){awardFoul(s,actor,carrier);return true;}
 if(automatic&&Math.hypot(actor.x-s.ball.x,actor.y-s.ball.y)>=.70)return false;
 take(s,actor.index);s.event=actor.index===s.you?'Ball won!':'Interception';if(actor.index===s.you)s.stats.tackles++;return true
}
function random(s){s.rng=(s.rng*1664525+1013904223)>>>0;return s.rng/4294967296;}
function teammate(s,p){let best=-1,value=-Infinity;const d=sign(s,p.team);for(const q of s.players){if(q===p||q.team!==p.team||q.role==='keeper')continue;const dx=q.x-p.x,dy=q.y-p.y,dist=Math.hypot(dx,dy);if(dist<3||dist>27)continue;let lane=5;for(const o of s.players){if(o.team===p.team)continue;const t=clamp(((o.x-p.x)*dx+(o.y-p.y)*dy)/(dist*dist),.10,.95);lane=Math.min(lane,Math.hypot(o.x-p.x-dx*t,o.y-p.y-dy*t));}const score=dx*d*.55-dist*.10+Math.abs(dy)*.20+lane*2.7;if(lane>.65&&score>value){best=q.index;value=score;}}return best;}
function action(s,a){if(!a||!['play','setpiece'].includes(s.phase))return;const p=s.players[s.you],b=s.ball;if(b.owner===s.you){kick(s,s.you,a.kind,a.x,a.y,a.power);return;}if(s.phase!=='play')return;
 if((a.kind==='pass'||a.kind==='cross')&&b.owner!==null&&s.players[b.owner].team===p.team){const q=s.players[b.owner];if(Math.hypot(q.x-p.x,q.y-p.y)<30){s.stats.requests++;kick(s,q.index,a.kind,p.x+p.vx*.34,p.y+p.vy*.34,a.kind==='cross'?.55:.45);s.event=a.kind==='cross'?'Cross called':'Pass called';}return;}
 if(a.kind==='shot'&&b.owner===null){if(!strikeAir(s,p.index,a))s.pendingShot={...a,remaining:.32};return;}
 if(a.kind==='shot'&&b.owner!==null&&s.players[b.owner].team!==p.team&&b.z<1.1)challenge(s,p,s.players[b.owner],a.power);
}
function out(s){const b=s.ball;if(b.x<0||b.x>W){const end=b.x>W?1:-1,attack=sign(s,'home')===end?'home':'away',defend=other(attack);if(Math.abs(b.y-H/2)<GOAL&&b.z<HEIGHT){s.score[attack]++;if(attack==='home')s.stats.goals++;resetPositions(s);restart(s,defend,W/2,H/2,'GOAL! '+(attack==='home'?'HOME':'AWAY'),2.1,defend==='home'?s.you:9);return true;}const corner=b.lastTouch===defend,team=corner?attack:defend;restart(s,team,end>0?(corner?W-.9:W-5.5):(corner?.9:5.5),corner?(b.y<H/2?.9:H-.9):H/2,corner?'Corner':'Goal kick',1.1);return true;}
 if(b.y<0||b.y>H){restart(s,other(b.lastTouch),b.x,b.y<0?.9:H-.9,'Throw-in',.8);return true;}return false;}
function move(p,tx,ty,speed,dt){let dx=tx-p.x,dy=ty-p.y,n=Math.hypot(dx,dy);if(n<.08){p.vx=p.vy=0;return;}const v=Math.min(speed,n/dt);p.vx=dx/n*v;p.vy=dy/n*v;p.x=clamp(p.x+p.vx*dt,.7,W-.7);p.y=clamp(p.y+p.vy*dt,.7,H-.7);if(v>.2){p.dirX=dx/n;p.dirY=dy/n;}}
function physics(s,input,dt){const b=s.ball,p=s.players[s.you],homeChase=nearest(s,'home',b.x,b.y,false),awayChase=nearest(s,'away',b.x,b.y,false);s.attackTime+=dt;s.contactRemaining=Math.max(0,s.contactRemaining-dt);s.foulCooldown=Math.max(0,s.foulCooldown-dt);b.lock=Math.max(0,b.lock-dt);if(s.pendingShot){s.pendingShot.remaining-=dt;if(s.pendingShot.remaining<=0)s.pendingShot=null;}
 for(const q of s.players){q.cool=Math.max(0,q.cool-dt);const d=sign(s,q.team),owner=b.owner===q.index,ownBall=b.owner!==null&&s.players[b.owner].team===q.team;
  if(q.index===s.you){let dx=Number(input.dx)||0,dy=Number(input.dy)||0,n=Math.max(1,Math.hypot(dx,dy));move(q,q.x+dx/n*PLAYER*dt,q.y+dy/n*PLAYER*dt,owner?PLAYER*.91:PLAYER,dt);continue;}
  let tx,ty,sp=4.7;
  if(q.role==='keeper'){tx=d>0?2.7:W-2.7;ty=clamp(b.y,H/2-5,H/2+5);sp=4.9;if(owner&&s.attackTime>.55){const mate=teammate(s,q);if(mate>=0){const r=s.players[mate];kick(s,q.index,'pass',r.x,r.y,.52);}}}
  else if(owner){tx=d>0?W-9:9;ty=clamp(q.y+(H/2-q.y)*.12,5,H-5);sp=4.0;const dist=d>0?W-q.x:q.x;if(s.attackTime>.32&&dist<24&&random(s)<dt*3.8){kick(s,q.index,'shot',d>0?W+1:-1,H/2+(random(s)-.5)*5,.57+random(s)*.3);}else if(s.attackTime>.35&&(s.players.some(o=>o.team!==q.team&&Math.hypot(o.x-q.x,o.y-q.y)<2.5)||s.attackTime>1.3&&random(s)<dt*1.9)){const mate=teammate(s,q);if(mate>=0){const r=s.players[mate];kick(s,q.index,'pass',r.x+r.vx*.2,r.y+r.vy*.2,.35+random(s)*.32);}}}
  else if(!ownBall&&q.index===(q.team==='home'?homeChase:awayChase)){tx=b.x+b.vx*.09;ty=b.y+b.vy*.09;sp=5.15;}
  else{const bx=d>0?q.baseX:W-q.baseX,shift=(b.x-W/2)*.34;tx=clamp(bx+shift+(ownBall?3*d:-2*d),5,W-5);ty=clamp(q.baseY+(b.y-H/2)*.23,3,H-3);}
  move(q,tx,ty,sp,dt);
 }
 // Soft body separation keeps two players readable and prevents stacked avatars.
 for(let i=0;i<s.players.length;i++)for(let j=i+1;j<s.players.length;j++){const a=s.players[i],q=s.players[j],dx=q.x-a.x,dy=q.y-a.y,n=Math.hypot(dx,dy);if(n<.78){const nx=n>.001?dx/n:0,ny=n>.001?dy/n:1,push=(.78-n)*.34;a.x=clamp(a.x-nx*push,.7,W-.7);a.y=clamp(a.y-ny*push,.7,H-.7);q.x=clamp(q.x+nx*push,.7,W-.7);q.y=clamp(q.y+ny*push,.7,H-.7);}}
 if(b.owner!==null){attach(s);if(b.lock===0){const carrier=s.players[b.owner];for(const q of s.players){if(challenge(s,q,carrier,0,true))break;}}return;}
 b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;b.vz-=9.81*dt;
 if(b.z<=R){b.z=R;if(b.vz<-.7)b.vz=-b.vz*.31;else b.vz=0;const v=Math.hypot(b.vx,b.vy),slow=Math.max(0,v-2.05*dt);if(v){b.vx*=slow/v;b.vy*=slow/v;}}
 if(out(s))return;
 if(s.pendingShot&&strikeAir(s,s.you,s.pendingShot)){s.pendingShot=null;return;}
 if(b.lock<=0&&b.z>=1.15&&b.z<=2.23&&b.vz<0){for(const q of s.players){if(q.index===s.you||q.role==='keeper'||q.team!==b.lastTouch||q.cool>0||Math.hypot(q.x-b.x,q.y-b.y)>1.05)continue;const d=sign(s,q.team),dist=d>0?W-q.x:q.x;if(dist<20&&strikeAir(s,q.index,{x:d>0?W+1:-1,y:H/2+(random(s)-.5)*4,power:.45+random(s)*.3}))return;}}
 if(b.lock<=0){let best=-1,dist=Infinity;for(const q of s.players){if(q.cool>0||b.z>=(q.role==='keeper'?2.17:.86))continue;const d=Math.hypot(q.x-b.x,q.y-b.y),reach=q.role==='keeper'?1.20:.91;if(d<reach&&d<dist){dist=d;best=q.index;}}if(best>=0){const q=s.players[best];if(q.team!==b.lastTouch){s.event=q.role==='keeper'?'Save':best===s.you?'Ball won!':'Interception';if(best===s.you)s.stats.tackles++;}take(s,best);}}
}
function step(s,input={},dt=1/60){if(s.phase==='finished')return s;dt=clamp(Number(dt)||0,0,.1);if(input.action)action(s,input.action);while(dt>1e-8){const t=Math.min(dt,1/60);dt-=t;
 if(s.phase==='halftime'){s.restart.remaining-=t;if(s.restart.remaining<=0){resetPositions(s);restart(s,'away',W/2,H/2,'Second-half kick-off',1.1,9);}continue;}
 s.elapsed=Math.min(s.duration,s.elapsed+t);if(s.elapsed>=s.duration){s.phase='finished';s.event='Full time';s.ball.vx=s.ball.vy=s.ball.vz=0;break;}
 if(!s.secondHalf&&s.elapsed>=s.duration/2){s.secondHalf=true;s.phase='halftime';s.event='Half time';s.restart={remaining:2.5};s.ball.owner=null;s.ball.vx=s.ball.vy=s.ball.vz=0;continue;}
 if(s.phase==='restart'){s.restart.remaining-=t;if(s.restart.remaining<=0){const id=s.restart.taker;s.phase='play';take(s,id);attach(s);s.event='Play on';}continue;}
 if(s.phase==='setpiece'){const set=s.setPiece;set.remaining-=t;if(set.team==='away'&&set.remaining<=0){const d=sign(s,set.team);kick(s,set.taker,'shot',d>0?W+1:-1,H/2+(random(s)-.5)*5,.48+random(s)*.40);}else if(set.team==='home'&&set.kind==='Free kick'&&set.remaining<=0){const mate=s.players.filter(q=>q.team==='home'&&q.index!==s.you&&q.role!=='keeper').sort((u,v)=>Math.hypot(u.x-set.x,u.y-set.y)-Math.hypot(v.x-set.x,v.y-set.y))[0];if(mate){const passes=s.stats.passes;if(kick(s,s.you,'pass',mate.x,mate.y,.28)){s.stats.passes=passes;s.event='Free kick / assisted short restart';}}}continue;}
 physics(s,input,t);
 }return s;}
return Object.freeze({W,H,GOAL,HEIGHT,R,BOX,PENALTY,create,step,kick,sign,nearest});
});