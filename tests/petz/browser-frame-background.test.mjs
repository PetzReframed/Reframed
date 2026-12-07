import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameMotionCapture,composeBrowserFrameMotion,composeBrowserFramePoses} from '../../web/petz/browser-frame-motion.js';
import {browserFrameTransfers} from '../../web/petz/browser-worker-bridge.js';

const bgr=values=>Uint8Array.from(values.flatMap(value=>[value,value,value]));
const rgba=values=>Uint8ClampedArray.from(values.flatMap(value=>[value,value,value,255]));
const rect=(left,top,right,bottom)=>({field0:left,field4:top,field8:right,fieldc:bottom});
function fixture({width=8,height=1,origin={x:0,y:0},display={x:0,y:0},viewport=null}={}){
 const bitmap={},canvas={},pixels=new Uint8Array(width*height*3);
 const capture=createBrowserFrameMotionCapture({wasm:null,viewportFor:viewport?()=>viewport:null,surface:{
  bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>origin,bitmapPixels:()=>pixels,
  describeBitmap:()=>({width,height,stride:width*3,bitsPerPixel:24,topDown:true})}});
 capture.display(canvas,{source:bitmap,x:display.x,y:display.y,sourceX:0,sourceY:0});
 const paint=(actor,x,shade)=>{
  const r=rect(x-origin.x,-origin.y,x+1-origin.x,1-origin.y);
  capture.before(actor,bitmap,r);pixels.set([shade,shade,shade],x*3);capture.after(actor,bitmap,r,r);
 };
 return{capture,bitmap,canvas,pixels,paint};
}

test('background-only frames publish intermediate water without actor layers and retire after one publication',()=>{
 const f=fixture({origin:{x:2,y:1},display:{x:12,y:7}}),before=bgr(Array(8).fill(10)),after=bgr(Array(8).fill(30));
 f.capture.background(f.bitmap,rect(-2,-1,6,0),before,after);
 const patch=f.capture.take(f.canvas),base=rgba(Array(8).fill(30));
 assert.deepEqual([patch.x,patch.y,patch.width,patch.height],[12,7,8,1]);
 assert.deepEqual(patch.layers,[]);assert.ok(patch.owner.every(value=>value===0));
 assert.deepEqual(composeBrowserFrameMotion(patch,base,0.5),rgba(Array(8).fill(20)));
 assert.deepEqual(composeBrowserFrameMotion(patch,base,1),base);
 assert.deepEqual(base,rgba(Array(8).fill(30)));
 assert.equal(f.capture.take(f.canvas),null);
 f.capture.background(f.bitmap,rect(-2,-1,6,0),before,after);
 f.capture.setActive(false);assert.equal(f.capture.background,null);assert.equal(f.capture.take(f.canvas),null);
 f.capture.setActive(true);assert.equal(typeof f.capture.background,'function');
});

test('background interpolation respects static ink, cached props and the underlay of a moving actor',()=>{
 const f=fixture(),moving={},fixed={};
 f.paint(moving,0,80);f.capture.take(f.canvas);
 f.pixels.fill(30);
 f.capture.background(f.bitmap,rect(0,0,8,1),bgr(Array(8).fill(10)),bgr(Array(8).fill(30)));
 f.paint(moving,2,80);f.paint(fixed,4,90);
 f.pixels.set([70,70,70],6*3); // A cached room prop was copied before actor observation.
 const under=f.capture.backgroundUnder(moving,f.bitmap);
 assert.deepEqual([...under.mask],[1]);
 const patch=f.capture.take(f.canvas),base=rgba([30,30,80,30,90,30,70,30]);
 assert.deepEqual(composeBrowserFrameMotion(patch,base,0.5),rgba([20,80,20,20,90,20,70,20]));
 assert.equal(f.capture.backgroundUnder(moving,f.bitmap),null);
 assert.deepEqual(composeBrowserFrameMotion(patch,base,1),base);
});

test('background endpoint coordinates survive viewport clipping and packed worker transfer',()=>{
 const f=fixture({display:{x:-2,y:0},viewport:{width:4,height:1}});
 f.capture.background(f.bitmap,rect(0,0,8,1),bgr([0,2,4,6,8,10,12,14]),bgr([20,22,24,26,28,30,32,34]));
 const patch=f.capture.take(f.canvas),base=rgba([24,26,28,30]),motion={patch,base};
 assert.deepEqual([patch.x,patch.width,patch.background.left],[0,4,-2]);
 const transfers=browserFrameTransfers({},motion).slice(1),cloned=structuredClone(motion,{transfer:transfers});
 assert.equal(base.byteLength,0);assert.equal(patch.background.previous.byteLength,0);assert.equal(patch.background.current.byteLength,0);
 assert.deepEqual(composeBrowserFrameMotion(cloned.patch,cloned.base,0.5),rgba([14,16,18,20]));
});

test('interpolated pet erasure reveals the same water phase and leaves foreground objects intact',()=>{
 const base=rgba([30,80,30,70]),patch={x:10,y:5,width:4,height:1,owner:Uint16Array.of(0,1,0,2),layers:[],
  background:{left:0,top:0,width:4,height:1,previous:bgr([10,10,10,10]),current:bgr([30,30,30,30])}};
 const pet={erase:{x:11,y:5,width:1,height:1,native:bgr([80]),under:bgr([30]),
  underBackground:{x:11,y:5,width:1,height:1,mask:Uint8Array.of(1)}},
  poses:[{t:0.5,x:12,y:5,width:1,height:1,pixels:bgr([60]),mask:Uint8Array.of(1)}]};
 const data={x:10,y:5,width:4,height:1,base,pets:[pet]};
 assert.deepEqual(composeBrowserFramePoses(data,0.5,null,false,patch),rgba([20,20,60,70]));
 assert.deepEqual(composeBrowserFramePoses({...data,pets:[{...pet,poses:[]}]},0.5,null,false,patch),rgba([20,80,20,70]),'a waiting pose header cannot restore the current-tick water');
 assert.deepEqual(composeBrowserFramePoses(data,1,null,false,patch),base);
});

test('moving layers transfer their background underlay mask with the original motion planes',()=>{
 const mask=Uint8Array.of(1),motion={base:rgba([90]),patch:{owner:Uint16Array.of(1),layers:[{mask:Uint8Array.of(1),color:bgr([90]),under:bgr([30]),underBackground:mask}]}};
 const transfers=browserFrameTransfers({},motion).slice(1);
 assert.ok(transfers.includes(mask.buffer));assert.equal(new Set(transfers).size,transfers.length);
 const copy=structuredClone(motion,{transfer:transfers});
 assert.equal(mask.byteLength,0);assert.deepEqual([...copy.patch.layers[0].underBackground],[1]);
});
