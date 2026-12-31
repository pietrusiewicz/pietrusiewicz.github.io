/* Shared procedural human gait, in metres and seconds. Visual-only: callers provide
   actual world displacement after collision/physics; no input or game state is changed. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.ArcadeGait=api})(globalThis,function(){
'use strict';
const TAU=Math.PI*2,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function create(){return {phase:0,speed:0,weight:0,direction:0,stepLeft:0,stepRight:0,liftLeft:0,liftRight:0,legLeft:0,legRight:0,kneeLeft:0,kneeRight:0,armLeft:0,armRight:0,bob:0,torsoRoll:0,torsoYaw:0,lean:0};}
// One state object is reused throughout a character's life; sample writes in place.
function sample(s){
 const a=s.weight;
 if(!a){s.stepLeft=s.stepRight=s.liftLeft=s.liftRight=s.legLeft=s.legRight=s.kneeLeft=s.kneeRight=s.armLeft=s.armRight=s.bob=s.torsoRoll=s.torsoYaw=s.lean=0;return s;}
 const stride=Math.sin(s.phase),run=clamp(s.speed/7,0,1),amplitude=(.43+.32*run)*a;
 s.stepLeft=stride;s.stepRight=-stride;s.liftLeft=Math.max(0,stride)**1.4;s.liftRight=Math.max(0,-stride)**1.4;
 s.legLeft=stride*amplitude;s.legRight=-s.legLeft;
 s.kneeLeft=-s.liftLeft*(.50+.32*run)*a;s.kneeRight=-s.liftRight*(.50+.32*run)*a;
 s.armLeft=-stride*amplitude*.83;s.armRight=-s.armLeft;
 s.bob=(.018+.032*run)*a*(.5-.5*Math.cos(s.phase*2));
 s.torsoRoll=.055*stride*a;s.torsoYaw=-.075*stride*a;s.lean=(.035+.08*run)*a;
 return s;
}
function reset(s){s.phase=s.speed=s.weight=0;return sample(s);}
// Phase comes from distance, not time or key state. Thus two equal-length paths
// give equal gait phase at equal speed, independent of display refresh rate.
function advance(s,dx,dz,dt){
 if(!Number.isFinite(dx)||!Number.isFinite(dz)||!Number.isFinite(dt)||dt<0)return reset(s);
 if(dt===0)return s;
 const distance=Math.hypot(dx,dz);
 if(dt>.25||distance>Math.max(.5,dt*15))return reset(s);
 s.speed=distance/dt;
 const moving=distance>1e-5&&s.speed>.03;
 if(moving){const strideLength=clamp(1.20+s.speed*.30,1.20,3.8);s.phase=(s.phase+distance*TAU/strideLength)%TAU;s.direction=Math.atan2(dx,dz);}
 const target=moving?clamp(s.speed/.9,.12,1):0;
 s.weight=clamp(s.weight+clamp(target-s.weight,-dt*9,dt*7),0,1);
 return sample(s);
}
// Visual dimensions in metres. Neither renderer uses these for motion or contact.
const figure=Object.freeze({
 body:Object.freeze({head:.106,eye:.041,neck:.059,waist:.162,chest:.213,hand:.044}),
 palette:Object.freeze({skin:"#c88359",hair:"#251e29",trim:"#20313d",denim:"#384d61",shoe:"#d5c5a9",pack:"#cf7838"})
});
return Object.freeze({create,advance,reset,sample,figure});
});