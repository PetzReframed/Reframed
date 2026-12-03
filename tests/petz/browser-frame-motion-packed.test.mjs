import test from 'node:test';
import assert from 'node:assert/strict';
import {composeBrowserFrameMotion} from '../../web/petz/browser-frame-motion.js';
import {gpuFixtureFrames} from './browser-frame-gpu-fixture.js';

test('packed CPU motion matches the byte raster for clipped, occluded and transparent pixels',()=>{
 let checked=0;
 for(const {motion} of gpuFixtureFrames(741,28,300,200)){
  if(!motion||motion.base.length<4096||!motion.patch.layers.some(l=>l.moving))continue;
  for(const layer of motion.patch.layers){
   for(let i=0;i<layer.mask.length;i+=13){
    layer.color.set([3,254,1],3*i);
    layer.under.set([3,254,1],3*i);
   }
  }
  for(const phase of [0,1/3,2/3,1])for(const desktop of [false,true]){
   const {patch,base}=motion;
   const storage=new Uint8ClampedArray(base.length+2).fill(121),unaligned=storage.subarray(1,-1);
   const expected=composeBrowserFrameMotion(patch,base,phase,unaligned,desktop);
   const actual=composeBrowserFrameMotion(patch,base,phase,null,desktop);
   assert.deepEqual(actual,expected);
   assert.equal(storage[0],121);assert.equal(storage.at(-1),121);
  }
  checked++;
 }
 assert.ok(checked>=5);
});
