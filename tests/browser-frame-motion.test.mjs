import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameMotionCapture,composeBrowserFrameMotion,composeBrowserFramePoses,browserFramePhase,browserFramePhases} from '../web/browser-frame-motion.js';

// One 24-bit top-down back surface and its display (offset 100,50).
function fixture(width=20,height=8){
 const handle={},pixels=new Uint8Array(width*height*3),info={width,height,bitsPerPixel:24,stride:width*3,topDown:true};
 const surface={bitmapForSurface:()=>handle,bitmapOriginForSurface:()=>({x:0,y:0}),describeBitmap:()=>info,bitmapPixels:()=>pixels};
 const capture=createBrowserFrameMotionCapture({surface}),canvas={},destination={};
 const fill=(x,y,w,h,v)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)pixels.set([v,v,v],(j*width+i)*3);};
 const rect=(l,t,r,b)=>({field0:l,field4:t,field8:r,fieldc:b});
 function actor(key,bounds,paint){capture.before(key,destination,bounds);paint();capture.after(key,destination,bounds,bounds);}
 function frame(paints){for(const p of paints)actor(...p);capture.display(canvas,{source:handle,x:100,y:50,sourceX:0,sourceY:0,width,height});return capture.take(canvas);}
 return {pixels,fill,rect,frame,width,capture};
}
const at=(rgba,width,x,y)=>rgba[(y*width+x)*4];

test('a moving actor slides from its previous anchor and ends exactly on frame N',()=>{
 const {fill,rect,frame}=fixture(),background={},pet={};
 const scene=x=>[[background,rect(0,0,20,8),()=>fill(0,0,20,8,10)],[pet,rect(x,2,x+3,5),()=>fill(x,2,3,3,200)]];
 assert.equal(frame(scene(5)),null,'no previous anchor: snap');
 const patch=frame(scene(8));
 assert.deepEqual([patch.x,patch.y,patch.width,patch.height],[105,52,6,3],'patch covers both positions, display coordinates');
 const moving=patch.layers.filter(l=>l.moving);assert.equal(moving.length,1);assert.equal(moving[0].dx,-3);
 // Frame-N pixels of the patch: background, with the pet at x=8..10.
 const base=new Uint8ClampedArray(6*3*4);for(let y=0;y<3;y++)for(let x=0;x<6;x++){const v=x>=3?200:10;base.set([v,v,v,255],(y*6+x)*4);}
 const start=composeBrowserFrameMotion(patch,base,0);
 assert.equal(at(start,6,0,0),200,'at t=0 the pet is at its previous position');assert.equal(at(start,6,4,1),10,'and its current position shows the underlay');
 const middle=composeBrowserFrameMotion(patch,base,0.5);assert.equal(at(middle,6,2,1),200,'Math.round(-1.5) leaves the pet one pixel from its target');assert.equal(at(middle,6,1,1),10);
 assert.deepEqual(composeBrowserFrameMotion(patch,base,1),base,'the interval ends on the published frame');
});

test('static foreground stays in front of a sliding actor; jumps and still frames snap',()=>{
 const {fill,rect,frame}=fixture(80),background={},pet={},post={};
 const scene=x=>[[background,rect(0,0,80,8),()=>fill(0,0,80,8,10)],[pet,rect(x,2,x+3,5),()=>fill(x,2,3,3,200)],[post,rect(5,0,6,8),()=>fill(5,0,1,8,90)]];
 frame(scene(4));const patch=frame(scene(7)),base=new Uint8ClampedArray(patch.width*patch.height*4).fill(77);
 const start=composeBrowserFrameMotion(patch,base,0),postX=5+100-patch.x;
 assert.equal(at(start,patch.width,postX,1),77,'the static post keeps its frame-N pixel');
 assert.equal(frame(scene(7)),null,'no motion when nothing moved');
 assert.equal(frame(scene(70)),null,'a jump beyond the step limit snaps');
});

test('pose phases show 1/3, 2/3, then the published frame; later actors stay in front',()=>{
 // A 4x1 region: the pet (value 200) is at x=1, a later actor (90) covers x=3.
 const rgba=values=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255])),bgr=values=>Uint8Array.from(values.flatMap(v=>[v,v,v]));
 const data={frame:1,x:0,y:0,width:4,height:1,base:rgba([10,200,10,90]),pets:[{
  erase:{x:1,y:0,width:1,height:1,under:bgr([10]),native:bgr([200])},
  poses:[{t:1/3,x:2,y:0,width:2,height:1,pixels:bgr([150,150]),mask:Uint8Array.of(1,1)},{t:2/3,x:1,y:0,width:3,height:1,pixels:bgr([170,170,170]),mask:Uint8Array.of(0,1,1)}]}]};
 const row=out=>[...out].filter((_,i)=>i%4===0);
 assert.deepEqual(row(composeBrowserFramePoses(data,1/3)),[10,10,150,150],'phase 1/3: pet erased, pose drawn');
 assert.deepEqual(row(composeBrowserFramePoses(data,2/3)),[10,10,170,170],'phase 2/3');
 assert.deepEqual(row(composeBrowserFramePoses(data,1)),[10,200,10,90],'the update ends on the published frame');
 data.pets[0].erase={x:1,y:0,width:3,height:1,under:bgr([10,10,10]),native:bgr([200,10,10])};
 assert.deepEqual(row(composeBrowserFramePoses(data,1/3)),[10,10,150,90],'a later actor over the pet area stays in front');
});

test('frame rates select their phases by elapsed time',()=>{
 assert.deepEqual(browserFramePhases(20),[]);assert.deepEqual(browserFramePhases(40),[1/2]);assert.deepEqual(browserFramePhases(60),[1/3,2/3]);
 assert.throws(()=>browserFramePhases(30),/20, 40 or 60/);
 const at=(fps,times)=>times.map(t=>browserFramePhase(t,fps));
 assert.deepEqual(at(20,[0,0.4,0.99,1.2]),[1,1,1,1],'20 shows each published frame as is');
 assert.deepEqual(at(40,[0,0.49,0.5,0.99,1]),[1/2,1/2,1,1,1],'40: one in-between frame, then the published frame');
 assert.deepEqual(at(60,[0,0.3,1/3,0.6,2/3,0.99,1.5]),[1/3,1/3,2/3,2/3,1,1,1],'60: two in-between frames');
 // At any display rate the shown phases depend only on time: 144 Hz samples of one 50 ms update.
 const samples=Array.from({length:8},(_,i)=>browserFramePhase(i*(1000/144)/50,60));
 assert.deepEqual([...new Set(samples)],[1/3,2/3,1]);
});

// Overlays (the Case search) slide with their actor: slide() is the actor's layer offset in the motion just taken.
test('slide gives an actor layer offset only while that layer slides in the motion just taken',()=>{
 const {fill,rect,frame,capture}=fixture(80),background={},pet={};
 const scene=x=>[[background,rect(0,0,80,8),()=>fill(0,0,80,8,10)],[pet,rect(x,2,x+3,5),()=>fill(x,2,3,3,200)]];
 assert.equal(frame(scene(5)),null);assert.equal(capture.slide(pet),null,'first anchor: no slide');
 assert.ok(frame(scene(8)));assert.deepEqual(capture.slide(pet),{dx:-3,dy:0});assert.equal(capture.slide(background),null,'a still layer does not slide');
 assert.equal(frame(scene(8)),null);assert.equal(capture.slide(pet),null,'no motion: no slide');
 assert.equal(frame(scene(70)),null);assert.equal(capture.slide(pet),null,'a jump snaps');
 assert.equal(capture.slide({}),null,'an actor never drawn');
});
