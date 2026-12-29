// Cormorant movement uses world coordinates, independent of camera and UI.
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
export function createBirdEngine(reduced){
  // Only an actual perched cormorant can take off. The flight is SVG world-space:
  // the same pan/zoom matrix used by the shore applies to the flying bird.
  function cormorantFlight(perch){
    if(reduced.matches||perch.dataset.departed==="true")return;
    const svg=perch.closest("svg");
    const matrix=perch.getScreenCTM(), world=svg?.getScreenCTM();
    if(!matrix||!world)return;
    const origin=new DOMPoint(0,-6).matrixTransform(matrix).matrixTransform(world.inverse());
    const dir=origin.x<800?1:-1;
    const ns=svg.namespaceURI;
    const make=(tag,attrs={})=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
    let layer=svg.querySelector(".cormorant-flights");
    if(!layer){layer=make("g",{class:"cormorant-flights","pointer-events":"none"});svg.append(layer);}
    if(layer.childElementCount>=12)return;
    perch.dataset.departed="true";perch.style.visibility="hidden";
    const bird=make("g",{class:"flying-cormorant",fill:"#201614","pointer-events":"none"});
    const far=make("path",{fill:"#39271f"}),near=make("path",{fill:"#201614"});
    const body=make("path",{d:"M-19 1L-7-3Q0-8 9-4L16-8Q19-12 25-8L30-6L23-4L12 0Q5 7-5 5L-19 7L-12 3Z"});
    bird.append(far,body,near);layer.append(bird);
    const started=performance.now(), duration=6500+Math.abs(origin.x-800)*.48;
    const destinationX=clamp(origin.x+dir*(270+Math.abs(800-origin.x)*.18),40,1560);
    const destinationY=clamp(176+Math.sin(origin.x*.02)*15,100,200);
    const initialScale=.86, rise=Math.min(62,Math.max(14,origin.y*.58));
    function frame(now){
      if(!bird.isConnected||reduced.matches){bird.remove();perch.style.visibility="";delete perch.dataset.departed;return;}
      const p=clamp((now-started)/duration,0,1);
      const x=origin.x+(destinationX-origin.x)*p;
      const y=origin.y+(destinationY-origin.y)*p-Math.sin(p*Math.PI)*rise;
      const size=initialScale*(1-p*.77),flap=Math.sin(p*duration*.013);
      bird.setAttribute("transform",`translate(${x} ${y}) scale(${size*dir} ${size}) rotate(${-8*Math.sin(p*Math.PI)} )`);
      bird.setAttribute("opacity",String(p>.82?1-(p-.82)/.18:1));
      far.setAttribute("d",`M-8 0Q-16 ${-9-flap*19} -21 ${-19-flap*15}Q-5 ${-9-flap*18} 8 -2Z`);
      near.setAttribute("d",`M-5 2Q-8 ${9+flap*17} -21 ${16+flap*20}Q-3 ${13+flap*15} 11 1Z`);
      if(p<1)requestAnimationFrame(frame);else bird.remove();
    }
    requestAnimationFrame(frame);
  }
  function reset(root){
    root.querySelectorAll(".cormorant-flights").forEach(layer=>layer.remove());
    root.querySelectorAll(".perched-cormorant[data-departed]").forEach(perch=>{
      perch.style.visibility="";delete perch.dataset.departed;
    });
  }
  return Object.freeze({fly:cormorantFlight,reset});
}
