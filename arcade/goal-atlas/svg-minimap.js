(function(root){
  "use strict";
  const ns="http://www.w3.org/2000/svg";
  function create(svg) {
    const make=(tag,attrs={})=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
    const grid=make("g"),dynamic=make("g");
    svg.replaceChildren(grid,dynamic);
    let map=null,gate=null,coinElements=[],ghostElements=[],playerMarker=null,coinSignature="";
    function mount(nextMap,wall,exit,coins,ghosts){
      map=nextMap;svg.setAttribute("viewBox","0 0 "+map[0].length+" "+map.length);
      grid.replaceChildren();dynamic.replaceChildren();coinElements=[];ghostElements=[];coinSignature="";
      for(let y=0;y<map.length;y++)for(let x=0;x<map[y].length;x++){
        const c=map[y][x];
        if(c==="#"||c==="P")grid.append(make("rect",{x,y,width:1,height:1,fill:c==="#"?wall:"#f0c24d"}));
      }
      gate=make("rect",{x:exit.col,y:exit.row,width:1,height:1});grid.append(gate);
      ghostElements=ghosts.map(()=>make("circle",{r:.29,fill:"#e25657"}));dynamic.append(...ghostElements);
      playerMarker=make("path",{d:"M0 -.39 L.27 .32 L0 .18 L-.27 .32 Z",fill:"white",stroke:"#16271f","stroke-width":.07});dynamic.append(playerMarker);
      return update(coins,ghosts,{x:0,z:0,angle:0},false);
    }
    function update(coins,ghosts,player,open){
      if(!map)return;
      gate.setAttribute("fill",open?"#6be68e":"#ef735e");
      const signature=coins.map(c=>c.x+","+c.z).join(";");
      if(signature!==coinSignature){
        coinElements.forEach(e=>e.remove());coinElements=coins.map(c=>make("circle",{cx:c.x,cy:c.z,r:.23,fill:"#f9e89c"}));
        dynamic.prepend(...coinElements);coinSignature=signature;
      }
      ghosts.forEach((g,i)=>{ghostElements[i]?.setAttribute("cx",g.x);ghostElements[i]?.setAttribute("cy",g.z);});
      playerMarker.setAttribute("transform","translate("+player.x+" "+player.z+") rotate("+(player.angle*180/Math.PI)+")");
    }
    return Object.freeze({mount,update});
  }
  root.VirsligaMinimap=Object.freeze({create});
})(globalThis);
