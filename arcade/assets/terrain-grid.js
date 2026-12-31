/* Shared terrain lattice. Coordinates are local metres; elevations retain
   their supplied vertical datum. No network calls, extrapolation or physics. */
(function(root,factory){const kit=factory();if(typeof module==='object'&&module.exports)module.exports=kit;else root.TerrainGrid=kit})(globalThis,function(){
'use strict';
function triangleHeight(a,b,c,e,u,v){
 // Preserve the Road Racer DK63 triangulation and arithmetic exactly.
 if(Number.isFinite(a)&&Number.isFinite(b)&&Number.isFinite(c)&&Number.isFinite(e))return u+v<=1?a*(1-u-v)+b*u+c*v:e*(u+v-1)+b*(1-v)+c*(1-u);
 const pairs=u+v<=1?[[a,1-u-v],[b,u],[c,v]]:[[e,u+v-1],[b,1-v],[c,1-u]];
 let weight=0,height=0;for(const [h,w] of pairs)if(Number.isFinite(h)&&w>0){height+=h*w;weight+=w;}return weight>0?height/weight:null;
}
function signed(p){return p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-a[1]*b[0]},0)/2;}
function split(poly,a,b,sign){const out=[];if(!poly.length)return out;const test=p=>sign*((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]));let q=poly.at(-1),d=test(q);for(const p of poly){const n=test(p),inP=n>=-1e-8,inQ=d>=-1e-8;if(inP!==inQ){const t=d/(d-n);out.push([q[0]+(p[0]-q[0])*t,q[1]+(p[1]-q[1])*t]);}if(inP)out.push(p);q=p;d=n;}return out;}
function clip(poly,convex){const sign=signed(convex)>=0?1:-1;for(let i=0;i<convex.length&&poly.length;i++)poly=split(poly,convex[i],convex[(i+1)%convex.length],sign);return poly;}
function subtract(poly,convex){const sign=signed(convex)>=0?1:-1,out=[];for(let i=0;i<convex.length&&poly.length;i++){const a=convex[i],b=convex[(i+1)%convex.length],part=split(poly,a,b,-sign);if(part.length>=3&&Math.abs(signed(part))>1e-7)out.push(part);poly=split(poly,a,b,sign);}return out;}
function create(data){const {x0,z0,step,nx,nz,values}=data;if(![x0,z0,step,nx,nz].every(Number.isFinite)||step<=0||nx<2||nz<2||values.length!==nx*nz)throw new Error('Invalid terrain grid');
 const value=(i,j)=>values[j*nx+i];
 function sample(x,z){const u=(x-x0)/step,v=(z-z0)/step;if(u<0||v<0||u>nx-1||v>nz-1)return null;const i=Math.min(nx-2,Math.floor(u)),j=Math.min(nz-2,Math.floor(v));return triangleHeight(value(i,j),value(i+1,j),value(i,j+1),value(i+1,j+1),u-i,v-j);}
 function cell(i,j){const x=x0+i*step,z=z0+j*step,a=[x,z],b=[x+step,z],c=[x,z+step],e=[x+step,z+step];return [[a,c,b],[c,e,b]];}
 function drapeTriangle(a,b,c,emit){const poly=[a,b,c],imin=Math.max(0,Math.floor((Math.min(a[0],b[0],c[0])-x0)/step)),imax=Math.min(nx-2,Math.floor((Math.max(a[0],b[0],c[0])-x0)/step)),jmin=Math.max(0,Math.floor((Math.min(a[1],b[1],c[1])-z0)/step)),jmax=Math.min(nz-2,Math.floor((Math.max(a[1],b[1],c[1])-z0)/step));for(let j=jmin;j<=jmax;j++)for(let i=imin;i<=imax;i++)for(const tri of cell(i,j)){const q=clip(poly,tri);if(q.length<3||Math.abs(signed(q))<1e-7)continue;for(let k=1;k+1<q.length;k++){const vertices=[q[0],q[k],q[k+1]].map(([x,z])=>[x,sample(x,z),z]);if(vertices.every(v=>Number.isFinite(v[1]))&&Math.abs(signed([q[0],q[k],q[k+1]]))>1e-7)emit(...vertices);}}}
 function eachTriangle(bounds,emit,holes=[]){const [l,r,t,b]=bounds,rect=[[l,t],[l,b],[r,b],[r,t]];for(let j=0;j<nz-1;j++)for(let i=0;i<nx-1;i++)for(const tri of cell(i,j)){let parts=[clip(tri,rect)];for(const hole of holes)parts=parts.flatMap(p=>subtract(p,hole));for(const p of parts){if(p.length<3||Math.abs(signed(p))<1e-7)continue;for(let k=1;k+1<p.length;k++){const vs=[p[0],p[k],p[k+1]].map(([x,z])=>[x,sample(x,z),z]);if(vs.every(v=>Number.isFinite(v[1]))&&Math.abs(signed([p[0],p[k],p[k+1]]))>1e-7)emit(...vs);}}}}
 return Object.freeze({sample,drapeTriangle,eachTriangle});}
return Object.freeze({triangleHeight,create});
});
