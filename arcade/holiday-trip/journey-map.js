/* The same authored itinerary shown on the test-trip selection map.
   These are schematic display coordinates, never GPS or surveyed road data. */
(function(root,factory){const map=factory();if(typeof module==='object'&&module.exports)module.exports=map;else root.HolidayJourneyMap=map})(globalThis,function(){
 'use strict';
 const stops=[{name:'Elbląg',x:48,y:154},{name:'Suwałki',x:168,y:144},{name:'Kowno',x:262,y:100},{name:'Kłajpeda',x:199,y:65},{name:'Lipawa',x:211,y:18}];
 const lengths=stops.slice(1).map((b,i)=>Math.hypot(b.x-stops[i].x,b.y-stops[i].y)),total=lengths.reduce((a,b)=>a+b,0);
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 function snapshot(ride){if(!ride||!['car','coach'].includes(ride.kind)||!Number.isFinite(ride.elapsed)||!(ride.duration>0))return null;
  const progress=clamp(ride.elapsed/ride.duration,0,1);let distance=progress*total,i=0;
  while(i<lengths.length-1&&distance>=lengths[i]){distance-=lengths[i];i++;}
  const a=stops[i],b=stops[i+1],f=clamp(distance/lengths[i],0,1);
  return {progress,pct:Math.floor(progress*100),leg:i+1,legs:lengths.length,from:a.name,to:b.name,x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,remaining:Math.max(0,Math.ceil(ride.duration-ride.elapsed)),trail:[...stops.slice(0,i+1).map(s=>[s.x,s.y]),[a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f]],arrived:progress===1};
 }
 return Object.freeze({stops:Object.freeze(stops.map(Object.freeze)),snapshot});
});
