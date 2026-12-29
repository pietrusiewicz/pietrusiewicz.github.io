/* Water surface: damped height-field solver + light-only normal shading.
   The same raster is reused for every pointer event. No moving SVG objects. */
(function(root){
  "use strict";
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  class HeightField{
    constructor(w=400,h=96){
      this.w=w;this.h=h;this.curr=new Float32Array(w*h);
      this.prev=new Float32Array(w*h);this.next=new Float32Array(w*h);
    }
    clear(){this.curr.fill(0);this.prev.fill(0);this.next.fill(0);}
    impulse(x,y,amplitude=1,spread=3){
      const w=this.w,h=this.h,rx=Math.max(2,spread*1.35),ry=Math.max(1.35,spread*.64);
      const xmin=Math.max(1,Math.floor(x-rx-1)),xmax=Math.min(w-2,Math.ceil(x+rx+1));
      const ymin=Math.max(1,Math.floor(y-ry-1)),ymax=Math.min(h-2,Math.ceil(y+ry+1));
      for(let j=ymin;j<=ymax;j++)for(let i=xmin;i<=xmax;i++){
        const d=((i-x)/rx)**2+((j-y)/ry)**2;
        if(d>1)continue;
        // A compact smooth impulse adds velocity rather than a painted circle.
        const q=amplitude*(1-d)**2, k=j*w+i;
        this.prev[k]=clamp(this.prev[k]-q,-4,4);
      }
    }
    step(){
      const w=this.w,h=this.h,a=this.curr,b=this.prev,c=this.next;
      c.fill(0);
      // Semi-implicit velocity damping and anisotropic wave propagation.
      // Coefficients sum to <1 for the discrete 2D CFL stability condition.
      for(let y=1;y<h-1;y++){
        const edgeY=Math.min(y,h-1-y);
        for(let x=1;x<w-1;x++){
          const i=y*w+x,v=a[i],edge=Math.min(x,w-1-x,edgeY);
          const lap=.32*(a[i-1]+a[i+1]-2*v)+.075*(a[i-w]+a[i+w]-2*v);
          const damp=edge<5?.84+edge*.026:.982;
          c[i]=clamp(v+damp*(v-b[i])+lap,-5,5)*(edge<5?.94:.998);
        }
      }
      this.prev=a;this.curr=c;this.next=b;
    }
  }
  function parseLight(){
    const raw=getComputedStyle(document.documentElement).getPropertyValue("--lake-wave-light").trim();
    let m=raw.match(/^#([0-9a-f]{6})$/i);
    if(m){const v=parseInt(m[1],16);return [v>>16,(v>>8)&255,v&255];}
    m=raw.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i);
    return m?m.slice(1).map(Number):[231,242,239];
  }
  class Surface{
    constructor(water){
      this.water=water;
      this.field=new HeightField();
      const svgNS=water.namespaceURI;
      this.layer=document.createElementNS(svgNS,"foreignObject");
      for(const [k,v] of Object.entries({x:"0",y:"252",width:"1600",height:"348",class:"physical-water","pointer-events":"none","aria-hidden":"true"}))this.layer.setAttribute(k,v);
      this.canvas=document.createElementNS("http://www.w3.org/1999/xhtml","canvas");
      this.canvas.width=this.field.w;this.canvas.height=this.field.h;
      this.canvas.style.cssText="display:block;width:100%;height:100%;pointer-events:none;image-rendering:auto;mix-blend-mode:screen";
      this.layer.append(this.canvas);water.append(this.layer);
      this.ctx=this.canvas.getContext("2d",{alpha:true,desynchronized:true});
      if(!this.ctx){this.layer.remove();throw Error("Canvas unavailable");}
      this.img=this.ctx.createImageData(this.field.w,this.field.h);
      this.raf=0;this.lastFrame=0;this.until=0;
      this.color=[231,242,239];this.impulses=0;
      this.frame=this.frame.bind(this);
    }
    disturb(x,y,power=1,size=3){
      if(!this.water.isConnected||document.hidden)return;
      const depth=clamp((y-252)/348,.045,.995);
      const sx=clamp(x/1600,.006,.994)*(this.field.w-1);
      const sy=depth*(this.field.h-1);
      const perspective=.48+depth*.88;
      this.field.impulse(sx,sy,power*perspective,size*perspective);
      this.impulses++;
      this.layer.dataset.impulses=String(this.impulses);
      this.layer.dataset.lastPower=String(power);
      this.until=performance.now()+Math.min(3800,2000+power*420);
      if(!this.raf){this.color=parseLight();this.lastFrame=0;this.raf=requestAnimationFrame(this.frame);}
    }
    shade(fade){
      const {curr:a,w,h}=this.field,pix=this.img.data;
      // Surface normals illuminate the crest and leave the trough transparent:
      // a disturbance is never an opaque black disk.
      const color=this.color;
      for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
        const i=y*w+x,k=i*4;
        const gx=(a[i+1]-a[i-1])*.5,gy=(a[i+w]-a[i-w])*.5;
        const slope=-(gx*.36+gy*.91);
        const sheen=Math.max(0,slope)*1.0+Math.abs(gx)*.11+Math.abs(gy)*.08;
        pix[k]=color[0];pix[k+1]=color[1];pix[k+2]=color[2];
        pix[k+3]=clamp(Math.round(sheen*218*fade),0,154);
      }
      this.ctx.putImageData(this.img,0,0);
    }
    frame(now){
      this.raf=0;
      if(!this.water.isConnected||document.hidden||now>this.until){this.reset();return;}
      if(!this.lastFrame||now-this.lastFrame>=30){
        this.lastFrame=now;this.field.step();
        const fade=clamp((this.until-now)/500,0,1);
        this.shade(fade);
      }
      this.raf=requestAnimationFrame(this.frame);
    }
    reset(){
      if(this.raf)cancelAnimationFrame(this.raf);
      this.raf=0;this.lastFrame=0;this.until=0;
      this.field.clear();this.ctx.clearRect(0,0,this.field.w,this.field.h);
    }
    dispose(){this.reset();this.layer.remove();}
  }
  const api={HeightField,Surface};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.LakeWater=api;
})(typeof window!=="undefined"?window:globalThis);
