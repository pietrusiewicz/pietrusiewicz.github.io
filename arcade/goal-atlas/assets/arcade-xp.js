/* Local Arcade XP derived from confirmed Goal Atlas saves and Road Racer records. */
(function(root,factory){
  const api=factory();
  if (typeof module==="object" && module.exports) module.exports=api;
  else {
    root.ArcadeXP=api;
    function update(){
      const node=document.getElementById("arcade-xp");
      if(node){let value=0;try{value=api.readXP(root.localStorage);}catch{}node.textContent=value+" XP";}
    }
    api.refresh=update;
    if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",update);
    else update();
    root.addEventListener("storage",update);
    root.addEventListener("pageshow",update);
  }
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const KEY="virsliga-career-v1", PREFIX="goal-atlas-competition-save:", DEFAULT="lv-3-west-2026";
  const OUTCOMES=new Set(["Goal","Assist","Miss","Saved","Pass completed","Intercepted","Missed pass","Blocked","Tackled"]);
  function parse(raw){try{const data=JSON.parse(raw);return data&&typeof data==="object"&&data.version===1?data:null;}catch{return null;}}
  function points(save){
    if(!save)return 0;
    let value=0;
    const highlights=save.highlights&&typeof save.highlights==="object"?save.highlights:{};
    const results=save.results&&typeof save.results==="object"?save.results:{};
    for(const [id,outcome] of Object.entries(highlights)){
      if(!Object.prototype.hasOwnProperty.call(results,id))continue;
      const events=Array.isArray(outcome)?outcome.slice(0,3).map(e=>e?.outcome):[outcome];
      if(!events.length||!events.every(e=>OUTCOMES.has(e)))continue;
      value+=10;
      value+=5*events.filter(e=>e==="Goal"||e==="Assist").length;
    }
    if(Array.isArray(save.trainingDays)){
      const dates=new Set(save.trainingDays.filter(x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)));
      value+=dates.size*2;
    }
    return value;
  }
  // Derived from persisted best times: one award and one mastery bonus per route,
  // never per attempt. Reject malformed or implausibly short values.
  const RACE_GOALS=[["rr-01",25,50],["rr-02-goldap",20,42],["rr-02-olecko",13,28]];
  function roadXP(storage){
    let value=0;
    for(const [key,min,goal] of RACE_GOALS){
      const seconds=Number(storage.getItem(key));
      if(!Number.isFinite(seconds)||seconds<min)continue;
      value+=5;if(seconds<=goal)value+=5;
    }
    return value;
  }
  function readXP(storage){
    try{
      const byLeague=new Map();
      for(let i=0;i<storage.length;i++){
        const key=storage.key(i);if(typeof key!=="string"||!key.startsWith(PREFIX))continue;
        const data=parse(storage.getItem(key));if(data)byLeague.set(data.competition||key.slice(PREFIX.length),data);
      }
      const active=parse(storage.getItem(KEY));
      if(active)byLeague.set(active.competition||DEFAULT,active);
      return [...byLeague.values()].reduce((sum,save)=>sum+points(save),0)+roadXP(storage);
    }catch{return 0;}
  }
  return {readXP,points,roadXP};
});
