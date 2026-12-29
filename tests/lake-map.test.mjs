import assert from "node:assert/strict";
import {projectLake,lakeNames,visibleTiles,worldPixel,mapView} from "../assets/js/lake-map.mjs";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const {coords}=require("../assets/js/daylight.js");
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

const tiles=visibleTiles();
assert(tiles.length>0&&tiles.length<=9);
assert(tiles.every(t=>t.z===9&&t.x<mapView.width&&t.y<mapView.height&&t.x+t.size>0&&t.y+t.size>0));
for(const [id,coord] of Object.entries(coords)){
 const [x,y]=projectLake(coord);
 assert(tiles.some(t=>x>=t.x&&y>=t.y&&x<=t.x+t.size&&y<=t.y+t.size),id);
}
assert(worldPixel(coords.goldap)[0]>worldPixel(coords.nidzkie)[0]);
console.log("Visible tiles cover all lake markers");
