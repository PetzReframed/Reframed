import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameProducer} from '../../web/petz/browser-frame-producer.js';
import {composeBrowserFrameMotion,createBrowserFrameMotionCapture} from '../../web/petz/browser-frame-motion.js';

// One turn of the producer: a publication runs as a microtask and sets a 0 ms timer for the poses it draws afterwards.
// Timers of one delay run in the order they were set, so a 0 ms timer set after the publication's microtask ends after
// that work whatever the machine's load. (A longer timer set before the publication can end first: a timer's time is
// read when it is set, and a slow publication sets its own some milliseconds late.)
const turn=async()=>{await null;await new Promise(resolve=>setTimeout(resolve,0));};
function fixture({now=()=>0,onSnapshot=()=>{}}={}){
 const sent=[],packets=[],calls=[],actor={},source={};
 const canvas={width:8,height:8,getContext:()=>({getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})})};
 const producer=createBrowserFrameProducer({canvasFor:()=>canvas,now,snapshot:(...args)=>{onSnapshot();sent.push(args);},sendPoses:(...args)=>packets.push(args)});
 producer.motion({});const poses=producer.poses({world:{},heap:{},surface:{}});
 Object.assign(poses,{drawCost:()=>1,drawnActors:()=>[actor],continuous:()=>true,sameBitmap:()=>true,
  current:()=>({native:new Uint8Array(3),under:new Uint8Array(3),left:1,top:1,width:1,height:1,ox:0,oy:0,destination:source}),
  render:(a,t)=>{calls.push([a,t]);return{left:1,top:1,width:1,height:1,pixels:new Uint8Array(3),mask:new Uint8Array([1])};}});
 const backing={},visible={};producer.bind(backing,visible);producer.invalidate(backing,{source,x:0,y:0,sourceX:0,sourceY:0});
 return{producer,poses,backing,visible,sent,packets,calls,actor};
}
test('invalidating the same canvas during its snapshot publishes the newer frame once',async()=>{
 let snapshots=0;
 const f=fixture({onSnapshot(){
  if(++snapshots===1){f.producer.invalidate(f.backing);f.producer.invalidate(f.backing);}
 }});
 try{
  f.producer.setFrameRate(20);await turn();
  assert.deepEqual(f.sent.map(args=>args[3]),[1,2]);
  assert.equal(f.producer.pending(),0);
 }finally{f.producer.unbind(f.backing);}
});
test('a snapshot can retire a queued canvas and publish its replacement binding',async()=>{
 const next={},firstDisplay={},secondDisplay={};
 let first=true;
 const f=fixture({onSnapshot(){
  if(!first)return;
  first=false;
  f.producer.unbind(next);
  f.producer.bind(next,secondDisplay);
 }});
 try{
  f.producer.setFrameRate(20);f.producer.bind(next,firstDisplay);await turn();
  assert.deepEqual(f.sent.map(args=>args[1]),[f.visible,secondDisplay]);
  assert.equal(f.producer.pending(),0);
 }finally{f.producer.unbind(next);f.producer.unbind(f.backing);}
});
test('rebinding a display requires a fresh blit before presenting poses',async()=>{
 const f=fixture();
 try{
  await turn();assert.equal(f.packets.length,1);
  f.producer.unbind(f.backing);f.producer.bind(f.backing,{});
  await turn();assert.equal(f.packets.length,1);
  f.producer.invalidate(f.backing,{source:{},x:0,y:0,sourceX:0,sourceY:0});
  await turn();assert.equal(f.packets.length,2);
 }finally{f.producer.unbind(f.backing);}
});
test('rebinding during motion readback keeps the next overlay with its new window',async()=>{
 const backing={},oldWindow={},newWindow={},overlay={seq:1},frames=[];
 const producer=createBrowserFrameProducer({now:()=>0,
  canvasFor:()=>({getContext:()=>({getImageData(){
   producer.unbind(backing);
   producer.bind(backing,newWindow);
   producer.overlay(backing,overlay);
   return {data:new Uint8ClampedArray(4)};
  }})}),
  snapshot:(_backing,visible,_motion,_id,overlays)=>frames.push([visible,overlays]),
 });
 const capture=producer.motion({});
 let draws=0;
 capture.take=()=>draws++===0?{x:0,y:0,width:1,height:1}:null;
 producer.bind(backing,oldWindow);
 try{
  await turn();
  assert.equal(frames.length,1);
  assert.equal(frames[0][0],newWindow);
  assert.deepEqual(frames[0][1],[overlay]);
 }finally{producer.unbind(backing);}
});

test('reapplying the active frame rate and game speed preserves the in-flight pose draw',async()=>{
 const f=fixture({onSnapshot(){
  f.producer.setFrameRate(60);
  f.producer.setGameSpeed(1);
 }});
 try{
  await turn();
  assert.deepEqual(f.calls,[[f.actor,1/3],[f.actor,2/3]]);
  assert.equal(f.packets.length,1);
  assert.equal(f.packets[0][1].frame,f.sent[0][3]);
 }finally{f.producer.unbind(f.backing);}
});
test('a rate change in the snapshot does not draw the prior plan at the new rate',async()=>{
 const f=fixture({onSnapshot:()=>f.producer.setFrameRate(40)});
 try{
  await turn();
  assert.equal(f.sent.length,1);
  assert.deepEqual(f.calls,[]);
  assert.deepEqual(f.packets,[]);
 }finally{f.producer.unbind(f.backing);}
});
test('shared producer renders both budgeted phases and delivers the native frame identity',async()=>{
 const f=fixture();try{await turn();assert.deepEqual(f.calls,[[f.actor,1/3],[f.actor,2/3]]);assert.equal(f.sent.length,1);assert.equal(f.packets.length,1);assert.equal(f.packets[0][1].frame,f.sent[0][3]);assert.equal(f.sent[0][5](),true);}finally{f.producer.unbind(f.backing);}
 assert.equal(f.sent[0][5](),false,'an asynchronous snapshot cannot outlive its binding');
});
test('20 FPS disables capture and scheduled pose work; unbind/rebind invalidates old snapshots',async()=>{
 const f=fixture();try{f.producer.setFrameRate(20);await turn();assert.equal(f.poses.capturing,false);assert.deepEqual(f.calls,[]);assert.deepEqual(f.packets,[]);const current=f.sent[0][5];f.producer.unbind(f.backing);f.producer.bind(f.backing,f.visible);assert.equal(current(),false);}finally{f.producer.unbind(f.backing);}
});
test('snapshot reports whether this backing has a planned pose header',async()=>{
 const f=fixture();
 try{
  await turn();assert.equal(f.packets.length,1);assert.equal(f.sent[0][6],true);
  f.producer.setFrameRate(20);f.producer.invalidate(f.backing);await turn();
  assert.equal(f.sent.length,2);assert.equal(f.packets.length,1);assert.equal(f.sent[1][6],false);
 }finally{f.producer.unbind(f.backing);}
});

test('native frames reuse their binding check and resolve canvas pixels only for motion',async()=>{
 const frames=[];
 let lookups=0;
 const producer=createBrowserFrameProducer({canvasFor(){lookups++;},now:()=>0,
  snapshot:(_backing,_visible,motion,id,_overlays,current)=>frames.push({id,current,motion})});
 const backing={},visible={};
 producer.setFrameRate(20);
 producer.bind(backing,visible);
 try{
  for(let i=0;i<4;i++){producer.invalidate(backing);await Promise.resolve();}
  assert.deepEqual(frames.map(f=>[f.id,f.motion]),[[1,null],[2,null],[3,null],[4,null]]);
  assert.equal(lookups,0);
  assert.equal(new Set(frames.map(f=>f.current)).size,1);
  const previous=frames[0].current;assert.equal(previous(),true);
  producer.unbind(backing);producer.bind(backing,visible);await Promise.resolve();
  assert.equal(previous(),false);assert.equal(frames[4].current(),true);
 }finally{producer.unbind(backing);}
});

for(const bounded of [true,false])test('translated sprite sweeps retain overlay and native publication at the bitmap edge: '+(bounded?'stock viewport':'full snapshot'),async()=>{
 const reads=[],publications=[],actor={},source={},visible={},origin=128;
 const info={width:160,height:4,stride:480,bitsPerPixel:24,topDown:true},pixels=new Uint8Array(info.stride*info.height);
 const backing={width:18,height:4,getContext:()=>({getImageData(x,y,w,h){
  reads.push([x,y,w,h]);return {data:new Uint8ClampedArray(w*h*4)};
 }})};
 const options={canvasFor:c=>c,now:()=>0,snapshot:(_back,target,motion,id,overlays)=>{
  assert.equal(target,visible);publications.push({motion,id,slide:overlays[0].dx});
 }};
 if(bounded)options.clipMotionToBitmap=true;
 const producer=createBrowserFrameProducer(options);
 const capture=producer.motion({bitmapForSurface:()=>source,bitmapOriginForSurface:()=>({x:origin,y:0}),
  describeBitmap:()=>info,bitmapPixels:()=>pixels});
 producer.bind(backing,visible);
 try{
  for(const x of [-10,-8,-4,-3,0,-5]){
   const r={field0:x,field4:1,field8:x+4,fieldc:2};pixels.fill(0);
   capture.before(actor,source,r);
   const start=info.stride+(origin+x)*3;pixels.fill(40,start,start+12);
   capture.after(actor,source,r,r);
   producer.overlay(backing,{actor});
   producer.invalidate(backing,{source,x:0,y:0,sourceX:origin,sourceY:0});await Promise.resolve();
  }
  const all=[[-10,1,6,1],[-8,1,8,1],[-4,1,5,1],[-3,1,7,1],[-5,1,9,1]];
  assert.deepEqual(reads,bounded?[[0,1,1,1],[0,1,4,1],[0,1,4,1]]:all);
  assert.deepEqual(publications.map(p=>[p.id,p.slide,Boolean(p.motion)]),[
   [1,0,false],[2,-2,!bounded],[3,-4,!bounded],[4,-1,true],[5,-3,true],[6,5,true],
  ]);
  const {patch,base}=publications[3].motion;
  assert.deepEqual([patch.x,patch.y,patch.width,patch.height],bounded?[0,1,1,1]:all[2]);
  assert.deepEqual(patch.owner,bounded?Uint16Array.of(1):Uint16Array.of(0,1,1,1,1));
  assert.deepEqual(patch.layers[0].color,new Uint8Array(12).fill(40));assert.equal(base.length,bounded?4:20);
  const crossing=publications[5].motion,offset=-crossing.patch.x*4;
  const intermediate=composeBrowserFrameMotion(crossing.patch,crossing.base,1/3);
  assert.deepEqual([...intermediate.slice(offset,offset+12)],[40,40,40,255,40,40,40,255,0,0,0,0],
   'the native layer is outside the viewport but its moving ink enters columns zero and one');
 }finally{producer.unbind(backing);}
});

test('translated sprite sweeps clip both axes and retain the bitmap row pitch',()=>{
 const bitmap={},actor={},canvas={width:2,height:2};
 const info={width:8,height:6,stride:24,bitsPerPixel:24,topDown:true};
 const pixels=new Uint8Array(info.height*info.stride);
 const capture=createBrowserFrameMotionCapture({wasm:null,viewportFor:()=>canvas,surface:{
  bitmapForSurface:()=>bitmap,bitmapOriginForSurface:()=>({x:0,y:0}),
  describeBitmap:()=>info,bitmapPixels:()=>pixels,
 }});
 const r={field0:1,field4:1,field8:6,fieldc:5};
 capture.display(canvas,{source:bitmap,x:0,y:0,sourceX:3,sourceY:2});
 capture.before(actor,bitmap,r);capture.after(actor,bitmap,r,r);capture.take(canvas);
 capture.before(actor,bitmap,r);
 for(const [x,y] of [[3,2],[4,3],[5,3]])pixels[(y*info.width+x)*3]=99;
 capture.after(actor,bitmap,r,{...r,field0:2,field8:7});
 const patch=capture.take(canvas);
 assert.deepEqual([patch.x,patch.y,patch.width,patch.height],[0,0,2,2]);
 assert.deepEqual([...patch.owner],[1,0,0,1]);
 const [layer]=patch.layers;
 assert.deepEqual([layer.left,layer.top,layer.width,layer.height],[-2,-1,5,4]);
});

test('native-rate publications share an empty pose plan and skip the interpolation cost lookup',async()=>{
 const f=fixture(),plans=[];
 const capture=f.producer.motion({}),take=capture.take;
 capture.take=(backing,planned,areaOf)=>{plans.push(planned);return take(backing,planned,areaOf);};
 let costReads=0;
 f.poses.drawCost=()=>{costReads++;return 1;};
 try{
  f.producer.setFrameRate(20);
  for(let i=0;i<3;i++){f.producer.invalidate(f.backing);await Promise.resolve();}
  assert.deepEqual(f.sent.map(frame=>frame[3]),[1,2,3]);
  assert.ok(plans.every(plan=>plan.length===0));
  assert.equal(new Set(plans).size,1);
  assert.equal(costReads,0);
  f.producer.setFrameRate(60);f.producer.invalidate(f.backing);await Promise.resolve();
  assert.ok(costReads>0);
 }finally{f.producer.unbind(f.backing);}
});

test('a missed idle budget suppresses capture and poses without suppressing the native frame',async()=>{
 const f=fixture();try{f.poses.drawCost=()=>30;await turn();assert.equal(f.poses.capturing,false);assert.deepEqual(f.calls,[]);assert.equal(f.sent.length,1);}finally{f.producer.unbind(f.backing);}
});

test('native frame publication consumes the remaining pose budget',async()=>{
 let clock=0;
 const f=fixture({now:()=>clock,onSnapshot:()=>{clock+=45;}});
 try{await turn();assert.equal(f.sent.length,1);assert.deepEqual(f.calls,[],'publication must not extend the original idle deadline');assert.deepEqual(f.packets,[]);}
 finally{f.producer.unbind(f.backing);}
});

test('local pose readback covers erase and both displaced phases without copying the phase list',async()=>{
 const f=fixture(),pixels=[new Uint8Array([6,5,4]),new Uint8Array([3,2,1])],mask=new Uint8Array([1]);
 const iterator=Array.prototype[Symbol.iterator];
 let copies=0;
 f.poses.render=(_actor,t)=>t<0.5
  ?{left:-1,top:4,width:2,height:1,pixels:pixels[0],mask}
  :{left:5,top:7,width:1,height:1,pixels:pixels[1],mask};
 try{
  Array.prototype[Symbol.iterator]=function(){
   if(this.length===2&&this[0]?.pixels===pixels[0]&&this[1]?.pixels===pixels[1])copies++;
   return iterator.call(this);
  };
  await turn();
 }finally{Array.prototype[Symbol.iterator]=iterator;f.producer.unbind(f.backing);}
 const packet=f.packets[0][1],pet=packet.pets[0];
 assert.deepEqual([packet.x,packet.y,packet.width,packet.height],[0,1,6,7]);
 assert.deepEqual(pet.poses.map(p=>[p.t,p.x,p.y]),[[1/3,-1,4],[2/3,5,7]]);
 assert.equal(pet.poses[0].pixels,pixels[0]);assert.equal(pet.poses[1].pixels,pixels[1]);
 assert.equal(copies,0);
});
