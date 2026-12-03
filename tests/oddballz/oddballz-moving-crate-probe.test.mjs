import assert from 'node:assert/strict';
import test from 'node:test';
import {webcrypto} from 'node:crypto';
import * as api from '../../web/oddballz/playpen.js';
import {loadOddballzHatching,loadOddballzPlaypen} from '../../web/oddballz/bundle.js';
import {authoredPlaypenBundle,openAuthoredBundle} from './oddballz-authored-playpen-bundle.mjs';
import {movingCrate} from './moving-crate-probe.mjs';

test('the browser probe drags the authored crate and publishes the visible pixels through dirty rectangles',async()=>{
 const bundle=await openAuthoredBundle(authoredPlaypenBundle({secondEgg:true})),scene=await loadOddballzPlaypen(bundle);
 Object.assign(scene,await loadOddballzHatching(bundle,scene,1));
 const width=375,height=300,visible=new Uint8ClampedArray(4*width*height);
 let frames=0,reads=0,puts=0;
 const context={
  createImageData:()=>({data:new Uint8ClampedArray(visible.length)}),
  putImageData(image,dx,dy,x=0,y=0,w=width,h=height){
   assert.equal(dx,0);assert.equal(dy,0);puts++;
   for(let row=y;row<y+h;row++){
    const at=4*(row*width+x);visible.set(image.data.subarray(at,at+4*w),at);
   }
  },
  getImageData(){assert.equal(frames,31);reads++;return {data:visible};},
 };
 const result=await movingCrate({api,scene,canvas:{style:{},getContext:()=>context},width,height,
  subtle:webcrypto.subtle,nextFrame:()=>{frames++;}});
 assert.deepEqual([puts,reads,result.frames.length],[31,1,24]);
 assert.equal(new Set(result.frames.map(row=>row.shelf.join(','))).size,24);
 assert.equal(result.frames[0].shelf[0]-result.frames.at(-1).shelf[0],3*23);
 for(const {box:[l,t,r,b]} of result.frames)assert.ok(l>=0&&t>=0&&r>l&&b>t&&r<=width&&b<=height);
});
