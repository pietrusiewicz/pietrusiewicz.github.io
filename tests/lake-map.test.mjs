import assert from "node:assert/strict";
import {projectLake,lakeNames} from "../lake-map.mjs";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {coords}=require("../daylight.js");
assert.deepEqual(Object.keys(lakeNames).sort(),Object.keys(coords).sort());
for(const [key,point] of Object.entries(coords)){
  const [x,y]=projectLake(point);
  assert(x>4&&x<376&&y>4&&y<398,key);
}
const [gx,gy]=projectLake(coords.goldap);
const [mx,my]=projectLake(coords.mamry);
assert(gx>mx&&gy<my);
assert(projectLake(coords.nidzkie)[1]>projectLake(coords.ros)[1]);
assert(projectLake([54,22])[0]>projectLake([54,21.5])[0]);
assert(projectLake([54,22])[1]<projectLake([53.7,22])[1]);
console.log("12 geographic markers projected north-up");
