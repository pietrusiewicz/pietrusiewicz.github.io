"use strict";
const assert=require("node:assert/strict");
const {HeightField}=require("../assets/js/water-engine.js");
function sample(power,spread){
  const f=new HeightField(160,50);
  f.impulse(80,25,power,spread);
  let distantEnergy=0;
  for(let i=0;i<100;i++){
    f.step();
    assert(f.curr.every(Number.isFinite));
    if(i===30)for(let y=1;y<f.h-1;y++)for(let x=1;x<f.w-1;x++)if(Math.abs(x-80)>8||Math.abs(y-25)>4)distantEnergy+=f.curr[y*f.w+x]**2;
  }
  assert(distantEnergy>0);
  f.clear();assert(f.curr.every(x=>x===0));
  return distantEnergy;
}
const tap=sample(1.35,4.2),reed=sample(2.65,7.3);
assert(reed>tap*2);
console.log("Water solver OK: stable propagation, stronger reed wave, reset.");
