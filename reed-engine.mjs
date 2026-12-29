// Reed interaction owns its positions, spatial index, wind and spring state.
// Scene supplies only the SVG, deterministic random source and water surface.
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
export function createReedEngine(reduced){
  // One bounded spring loop, not a series of independent stop/start animations.
  // Retain each stem's exact SVG placement and stack bending after its transform.
  const reedReactions=new Map(),reedPositions=new WeakMap(),reedBins=new Map();
  const REED_CELL=80,REED_BUDGET=matchMedia("(max-width: 670px)").matches?5:10;
  let lastReed=null,lastReedX=null,lastReedY=null,lastReedTime=null,lastBrushTime=-Infinity;
  let reedFrame=0,reedClock=null;
  function indexReed(plant){
    const m=(plant.getAttribute("transform")||"").match(/translate\(\s*(-?[\d.]+)[,\s]+(-?[\d.]+)\s*\)/);
    if(!m)return;
    const x=Number(m[1]),y=Number(m[2]),key=`${Math.floor(x/REED_CELL)},${Math.floor(y/REED_CELL)}`;
    const entry={plant,x,y};reedPositions.set(plant,entry);
    if(!reedBins.has(key))reedBins.set(key,[]);
    reedBins.get(key).push(entry);
  }
  function reedNeighbours(plant,dir){
    const origin=reedPositions.get(plant);
    if(!origin)return [];
    const ix=Math.floor(origin.x/REED_CELL),iy=Math.floor(origin.y/REED_CELL),found=[];
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
      for(const entry of reedBins.get(`${ix+dx},${iy+dy}`)||[]){
        if(entry.plant===plant)continue;
        const vx=entry.x-origin.x,vy=entry.y-origin.y;
        const dist=Math.hypot(vx,vy*1.35);
        if(dist<=72)found.push({plant:entry.plant,dist,sort:dist+(vx*dir<0?13:0)});
      }
    }
    return found.sort((a,b)=>a.sort-b.sort).slice(0,5);
  }
  function restoreReed(plant,state){
    if(state.base===null)plant.removeAttribute("transform");
    else plant.setAttribute("transform",state.base);
    plant.classList.remove("reed-reacting");
  }
  function clearReedReactions(){
    if(reedFrame)cancelAnimationFrame(reedFrame);
    reedFrame=0;reedClock=null;
    for(const [plant,state] of reedReactions)restoreReed(plant,state);
    reedReactions.clear();lastReed=null;lastReedX=null;lastReedY=null;lastReedTime=null;lastBrushTime=-Infinity;
  }
  function springReeds(now){
    reedFrame=0;
    if(reduced.matches){clearReedReactions();return;}
    const dt=reedClock===null?0:Math.min(.064,Math.max(0,(now-reedClock)/1000));
    reedClock=now;
    // Closed-form damped spring: stable at 30, 60 and 120 Hz, with no reset on re-entry.
    const decay=9,frequency=11,z=Math.exp(-decay*dt),c=Math.cos(frequency*dt),s=Math.sin(frequency*dt);
    for(const [plant,state] of reedReactions){
      if(!plant.isConnected){reedReactions.delete(plant);continue;}
      const x=state.angle,v=state.velocity,k=(v+decay*x)/frequency;
      state.angle=clamp(z*(x*c+k*s),-18,18);
      state.velocity=z*(-decay*(x*c+k*s)+frequency*(-x*s+k*c));
      if(state.due<=now){
        state.velocity=clamp(state.velocity+state.impulse,-400,400);
        state.impulse=0;state.due=Infinity;
      }
      if(state.due===Infinity&&Math.abs(state.angle)<.09&&Math.abs(state.velocity)<1){
        restoreReed(plant,state);reedReactions.delete(plant);continue;
      }
      if(state.angle!==0){
        const angle=Math.round(state.angle*100)/100;
        if(angle!==state.drawn){
          plant.setAttribute("transform",`${state.base||""} rotate(${angle})`.trim());
          state.drawn=angle;
        }
      }
    }
    if(reedReactions.size)reedFrame=requestAnimationFrame(springReeds);
    else reedClock=null;
  }
  function bendReed(plant,bend,delay=0,primary=false){
    if(reduced.matches||!plant.isConnected)return;
    let state=reedReactions.get(plant);
    if(!state){
      if(reedReactions.size>=REED_BUDGET){
        if(!primary)return;
        // Make room for a directly brushed stem without interrupting visible motion.
        const waiting=[...reedReactions].find(([,m])=>m.angle===0&&m.velocity===0&&m.due!==Infinity);
        if(!waiting)return;
        restoreReed(...waiting);reedReactions.delete(waiting[0]);
      }
      state={base:plant.getAttribute("transform"),angle:0,velocity:0,impulse:0,due:Infinity,drawn:0};
      reedReactions.set(plant,state);plant.classList.add("reed-reacting");
    }
    const impulse=clamp(bend*28,-320,320);
    if(delay===0){
      state.velocity=clamp(state.velocity+impulse,-400,400);
      state.impulse=0;state.due=Infinity;
    }else{
      state.impulse=clamp(state.impulse+impulse,-280,280);
      state.due=Math.min(state.due,performance.now()+delay);
    }
    if(!reedFrame){reedClock=null;reedFrame=requestAnimationFrame(springReeds);}
  }
  function brushReeds(e){
    const plant=e.target instanceof Element?e.target.closest(".reed-hit"):null;
    const dx=lastReedX===null?0:e.clientX-lastReedX,dy=lastReedY===null?0:e.clientY-lastReedY;
    const dt=lastReedTime===null?16:clamp(e.timeStamp-lastReedTime,1,100);
    lastReedX=e.clientX;lastReedY=e.clientY;lastReedTime=e.timeStamp;
    if(!plant){lastReed=null;return;}
    if(reduced.matches||e.timeStamp-lastBrushTime<32)return;
    const speed=Math.hypot(dx,dy)/dt,same=plant===lastReed;
    if(same&&(speed<.16||Math.hypot(dx,dy)<1.2))return;
    lastReed=plant;lastBrushTime=e.timeStamp;
    const dir=dx<0?-1:1,bend=dir*clamp(7+speed*4,7,14)*(same?.42:1);
    bendReed(plant,bend,0,true);
    reedNeighbours(plant,dir).forEach(({plant:other,dist},i)=>{
      const attenuation=(.76-i*.1)*clamp(1-dist/135,.45,1);
      bendReed(other,bend*attenuation,28+i*18+Math.round(dist*.85));
    });
  }
  function mount(svg,rand,make){
    clearReedReactions();
    // Animate selected stems at their own base. Keep the original SVG placement
    // on a separate group so CSS rotation never replaces the reed's position.
    // The semantic SVG contract is the primary selector. The legacy selector only
    // preserves behaviour for an older cached illustration during deployment.
    const selector=svg.hasAttribute("data-scene-layout")?'[data-terrain-role="reed"],[data-terrain-role="grass"]':'.shore use[href^="#reed"],.shore use[href="#grass"]';
    const reeds=[...svg.querySelectorAll(selector)];
    // Keep the dense artwork but cap independently animated SVG nodes. Large
    // numbers of animated use-elements force costly repaints on modest GPUs.
    reedBins.clear();
    const windBudget=matchMedia("(max-width: 670px)").matches?4:8;
    const stride=Math.max(1,Math.ceil(reeds.length/windBudget));
    reeds.forEach((plant,i)=>{
      plant.classList.add("lake-vegetation","reed-hit");
      indexReed(plant);
      if(i%stride!==0)return;
      const placement=make("g",{class:"lake-vegetation",transform:plant.getAttribute("transform")||""});
      const sway=make("g",{class:"reed-wind","pointer-events":"none"});
      sway.style.setProperty("--reed-period",(3.9+rand()*3.6).toFixed(2)+"s");
      sway.style.setProperty("--reed-delay",(-rand()*6.2).toFixed(2)+"s");
      sway.style.setProperty("--reed-bend",(1.0+rand()*1.7).toFixed(2)+"deg");
      plant.before(placement);
      plant.removeAttribute("transform");
      placement.append(sway);sway.append(plant);
    });
  }
  function tap(plant,waterSurface){
    if(reduced.matches||!waterSurface)return;
    const base=reedPositions.get(plant);
    if(base){
      // Put the stronger wave beside the plant's waterline rather than in the air.
      const delta=base.x<800?22:-22;
      bendReed(plant,delta>0?10:-10,0,true);
      waterSurface.disturb(clamp(base.x+delta,5,1595),clamp(base.y+8,258,594),2.65,7.3);
    }
  }
  return Object.freeze({mount,brush:brushReeds,tap,reset:clearReedReactions});
}
