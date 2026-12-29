const assert = require("node:assert/strict");
const {slide, canMove, addTile} = require("../assets/js/tech2048.js");
const row = (a,b,c,d) => [a,b,c,d,...Array(12).fill(0)];
assert.deepEqual(slide(row(2,2,2,2),"left").board,row(4,4,0,0));
assert.deepEqual(slide(row(2,2,4,0),"left").board,row(4,4,0,0));
assert.deepEqual(slide(row(2,0,2,4),"right").board,row(0,0,4,4));
assert.equal(slide(row(2,2,4,4),"left").points,12);
assert.equal(slide(row(4,2,0,0),"left").changed,false);
const col = [2,0,0,0,2,0,0,0,4,0,0,0,4,0,0,0];
assert.deepEqual(slide(col,"up").board,[4,0,0,0,8,0,0,0,...Array(8).fill(0)]);
assert.deepEqual(slide(col,"down").board,[...Array(8).fill(0),4,0,0,0,8,0,0,0]);
const dead = [2,4,2,4,4,2,4,2,2,4,2,4,4,2,4,2];
assert.equal(canMove(dead),false);
assert.equal(canMove(row(2,2,4,0)),true);
assert.equal(canMove([...dead.slice(0,15),4]),true);
const initial = Array(16).fill(0);
assert.deepEqual(addTile(initial,()=>0),row(2,0,0,0));
assert.deepEqual(initial,Array(16).fill(0));
let draws=[.999,.95];assert.equal(addTile(initial,()=>draws.shift())[15],4);
for(let sample=0; sample<500; sample++) {
  let b=Array.from({length:16},()=>[0,2,4,8,16][Math.floor(Math.random()*5)]);
  for(const dir of ["left","right","up","down"]){
    const original=b.slice();const r=slide(b,dir);
    assert.deepEqual(b,original);
    assert.equal(r.board.reduce((a,v)=>a+v,0),b.reduce((a,v)=>a+v,0));
    assert.equal(r.board.length,16);
  }
}
console.log("Tech 2048 rules OK");
