// Camera owns pan/zoom state and maintains the selected screen point.
export function createCamera({landscape,body,zoomOut,zoomIn,zoomReset,viewport=()=>({width:innerWidth,height:innerHeight})}){
  let scale=1,left=0,topOffset=0;
  const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
  function render(){
    const {width,height}=viewport();
    left=clamp(left,width*(1-scale),0);
    topOffset=clamp(topOffset,height*(1-scale),0);
    landscape.style.transform=`translate(${left}px,${topOffset}px) scale(${scale})`;
    body.classList.toggle("zoomed",scale>1);
    zoomReset.textContent=Math.round(scale*100)+"%";
    zoomOut.disabled=scale===1;
    zoomIn.disabled=scale===3;
  }
  function reset(){
    scale=1;render();
  }
  function zoom(factor,x=viewport().width/2,y=viewport().height*.65){
    const next=clamp(scale*factor,1,3);
    left=x+(left-x)*next/scale;
    topOffset=y+(topOffset-y)*next/scale;
    scale=next;render();
  }
  function pan(dx,dy){left+=dx;topOffset+=dy;render();}
  return Object.freeze({render,reset,zoom,pan,scale:()=>scale});
}
