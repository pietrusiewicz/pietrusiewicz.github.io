import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCamera} from '../assets/js/camera-controller.mjs';
import {createReedEngine} from '../assets/js/reed-engine.mjs';
import {createBirdEngine} from '../assets/js/bird-engine.mjs';
import {createLakeScene} from '../assets/js/lake-scene.mjs';

const lakes={mamry:7,sniardwy:695,swiecajty:0,dobskie:0,goldap:72,niegocin:59,kisajno:61,talty:50,mikolajskie:38,beldany:67,ros:97,nidzkie:53};
test('all twelve SVGs carry semantic scene and reed roles',()=>{
  for(const [lake,expected] of Object.entries(lakes)){
    const svg=readFileSync(new URL('../assets/lakes/'+lake+'.svg',import.meta.url),'utf8');
    assert.match(svg,/data-scene-layout="(?:segmented|panorama|island|wooded)"/);
    assert.equal((svg.match(/data-terrain-role="(?:reed|grass)"/g)||[]).length,expected,lake);
    assert.match(svg,/data-reflection-role=/);
  }
});
test('camera keeps zoom focal point and clamps the pan',()=>{
  const landscape={style:{}},body={classList:{toggle(){}}},zoomOut={},zoomIn={},zoomReset={};
  const camera=createCamera({landscape,body,zoomOut,zoomIn,zoomReset,viewport:()=>({width:1000,height:600})});
  camera.reset();assert.equal(landscape.style.transform,'translate(0px,0px) scale(1)');
  camera.zoom(1.5,400,300);assert.equal(landscape.style.transform,'translate(-200px,-150px) scale(1.5)');
  camera.pan(1000,-1000);assert.equal(landscape.style.transform,'translate(0px,-300px) scale(1.5)');
  camera.zoom(100);assert.equal(camera.scale(),3);assert.equal(zoomIn.disabled,true);
  camera.reset();assert.equal(zoomOut.disabled,true);assert.equal(zoomReset.textContent,'100%');
});
test('engine interfaces expose only scene commands',()=>{
  globalThis.matchMedia=()=>({matches:false});
  assert.deepEqual(Object.keys(createReedEngine({matches:false})).sort(),['brush','mount','reset','tap']);
  assert.deepEqual(Object.keys(createBirdEngine({matches:false})).sort(),['fly','reset']);
  assert.equal(typeof createLakeScene,'function');
});
