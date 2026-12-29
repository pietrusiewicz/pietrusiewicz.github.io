(function(root){
  "use strict";
  function createJourney(total){
    let completed=0, arrived=false;
    const clamp=()=>Math.min(completed,total);
    return Object.freeze({
      progress:()=>clamp(), points:()=>clamp()*3,
      hasArrived:()=>arrived, finished:()=>completed>=total,
      arrive(index){if(index!==completed||completed>=total)return false;arrived=true;return true;},
      complete(index){if(index!==completed||!arrived||completed>=total)return false;completed++;arrived=false;return true;},
      reset(){completed=0;arrived=false;},
      status(index){return index<completed?"completed":index===completed?"available":"locked";}
    });
  }
  function directKm(a,b){
    const radians=x=>x*Math.PI/180;
    const dLat=radians(b.lat-a.lat),dLon=radians(b.lon-a.lon);
    const h=Math.sin(dLat/2)**2+Math.cos(radians(a.lat))*Math.cos(radians(b.lat))*Math.sin(dLon/2)**2;
    return Math.round(6371*2*Math.asin(Math.sqrt(h)));
  }
  function createMap({svg,routeInfo,stopList,travelButton,summary,data,onEnter}){
    const ns="http://www.w3.org/2000/svg";
    const make=(tag,attrs={},text)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text)n.textContent=text;return n;};
    const journey=createJourney(data.stops.length);
    let selected=0,frame=null,traveling=false;
    const land=make("path",{d:data.outline,class:"latvia-outline"});
    const routeLayer=make("g",{"aria-hidden":"true"});
    const cities=make("g");
    const bus=make("g",{class:"coach-marker","aria-hidden":"true"});
    bus.append(make("rect",{x:-12,y:-7,width:24,height:14,rx:3}),make("path",{d:"M-7 -4h13v6H-7Z",class:"coach-window"}),make("circle",{cx:-7,cy:7,r:2.5}),make("circle",{cx:7,cy:7,r:2.5}));
    const labels=[[0,48],[0,48],[25,-12],[0,48]];
    svg.replaceChildren(make("title",{},"Away Days — Latvia"),land,routeLayer,cities,bus);
    const paths=[],markers=[],buttons=[];
    for(let i=1;i<data.stops.length;i++){
      const a=data.stops[i-1],b=data.stops[i];
      const p=make("path",{d:"M"+a.x+" "+a.y+" L"+b.x+" "+b.y,class:"journey-segment"});
      routeLayer.append(p);paths.push(p);
    }
    function select(index){if(traveling)return;selected=index;update();}
    data.stops.forEach((s,i)=>{
      const g=make("g",{transform:"translate("+s.x+" "+s.y+")",class:"stadium-marker",role:"button",tabindex:0,"aria-label":s.city+", "+s.club,"data-stop":i});
      g.append(make("circle",{r:21,class:"marker-ring"}),make("circle",{r:16,class:"marker-core"}),make("text",{class:"marker-number","text-anchor":"middle",dy:"0.35em"},String(i+1)));
      const [dx,dy]=labels[i];
      g.append(make("text",{x:dx,y:dy,class:"city-label","text-anchor":i===2?"start":"middle"},s.city));
      g.addEventListener("click",()=>select(i));g.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select(i);}});
      cities.append(g);markers.push(g);
      const button=document.createElement("button");button.type="button";button.className="route-stop";button.innerHTML="<span></span><b></b><small></small>";
      button.children[0].textContent=String(i+1);button.children[1].textContent=s.city+" · "+s.club;button.addEventListener("click",()=>select(i));stopList.append(button);buttons.push(button);
    });
    function setBus(x,y){bus.setAttribute("transform","translate("+x+" "+(y-37)+") scale(1.25)");}
    function update(){
      const completed=journey.progress();
      markers.forEach((m,i)=>{
        const status=journey.status(i);
        m.setAttribute("class","stadium-marker "+status+(selected===i?" selected":""));
        m.querySelector(".marker-number").textContent=status==="completed"?"✓":String(i+1);
        m.setAttribute("aria-label",data.stops[i].city+", "+data.stops[i].club+", "+status);
        m.setAttribute("aria-pressed",String(selected===i));
        buttons[i].className="route-stop "+status+(selected===i?" selected":"");
        buttons[i].setAttribute("aria-pressed",String(selected===i));
        buttons[i].children[2].textContent=status==="completed"?"Won":status==="available"?"Ready":"Locked";
      });
      paths.forEach((path,i)=>{
        const reached=i+1<completed || (i+1===completed && journey.hasArrived());
        const state=reached ? " traveled" : i+1===completed ? " next" : "";
        path.setAttribute("class","journey-segment"+state);
      });
      const s=data.stops[selected];
      const status=journey.status(selected);
      summary.textContent=completed+" / "+data.stops.length+" stadiums · "+journey.points()+" pts";
      if(journey.finished())routeInfo.textContent="Season completed. All stadium challenges won!";
      else if(status==="completed")routeInfo.textContent=s.city+" — challenge completed.";
      else if(status==="locked")routeInfo.textContent=s.city+" — win the earlier fixture to unlock.";
      else if(selected===0||journey.hasArrived())routeInfo.textContent=s.city+" — ready for the stadium challenge.";
      else routeInfo.textContent=data.stops[selected-1].city+" → "+s.city+" · ~"+directKm(data.stops[selected-1],s)+" km straight-line distance";
      travelButton.disabled=traveling||status!=="available"||journey.finished();
      if(journey.finished()) travelButton.textContent="Season complete";
      else if(status!=="available") travelButton.textContent=status==="locked"?"Locked":"Won";
      else if(traveling) travelButton.textContent="Travelling…";
      else travelButton.textContent=selected===0||journey.hasArrived()?"Enter stadium":"Travel by coach";
      if(!traveling){const p=data.stops[Math.min(completed-(journey.hasArrived()?0:1),data.stops.length-1)]||data.stops[0];setBus(p.x,p.y);}
    }
    function cancel(){if(frame!==null)cancelAnimationFrame(frame);frame=null;traveling=false;update();}
    function travel(){
      if(traveling||journey.status(selected)!=="available")return;
      if(journey.hasArrived()||selected===0){journey.arrive(selected);onEnter(selected);return;}
      traveling=true;update();const a=data.stops[selected-1],b=data.stops[selected],start=performance.now();
      routeInfo.textContent="On the road to "+b.city+"…";
      const duration=matchMedia("(prefers-reduced-motion: reduce)").matches?0:2100;
      function tick(now){
        if(!traveling)return;
        const t=duration===0?1:Math.min(1,(now-start)/duration);
        const eased=t*t*(3-2*t);
        setBus(a.x+(b.x-a.x)*eased,a.y+(b.y-a.y)*eased);
        if(t<1){frame=requestAnimationFrame(tick);return;}
        traveling=false;frame=null;journey.arrive(selected);update();
      }
      frame=requestAnimationFrame(tick);
    }
    travelButton.addEventListener("click",travel);
    update();
    return Object.freeze({
      show(){selected=Math.min(journey.progress(),data.stops.length-1);update();},
      complete(index){journey.complete(index);selected=Math.min(journey.progress(),data.stops.length-1);update();},
      cancel, reset(){cancel();journey.reset();selected=0;update();},
      progress:journey.progress, points:journey.points, finished:journey.finished
    });
  }
  const api=Object.freeze({createJourney,directKm,createMap});
  if(typeof module==="object"&&module.exports)module.exports=api;else root.VirsligaSeason=api;
})(globalThis);
