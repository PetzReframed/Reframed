import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory,nativeRuntimeHeldToken} from '../../web/shared/native-runtime-memory.js';
import {createBrowserSurfacePlatform} from '../../web/petz/browser-surface-platform.js';
import {withNativeTransparentPalette} from '../../web/petz/native-palette-spans.js';
import {createBrowserBallzDraws} from '../../web/petz/browser-ballz-draws.js';
import {BALLZ_POSE_SIZES} from '../../web/petz/browser-ballz-pose-interpolation.js';
import {NATIVE_BREED_STARTUP_EVIDENCE} from '../../web/petz/native-breed-startup-values.js';
import {authoredChildBinding} from './admitted-breed-fixture.mjs';

const {vtable}=await authoredChildBinding(NATIVE_BREED_STARTUP_EVIDENCE[0]);
const {STATE_BYTES,FRAME_BYTES,POINT_BYTES,MARGIN}=BALLZ_POSE_SIZES;

// Only the worker is simulated. Capture, comparison and committing a result
// use the same heap, surface and packet validation as the game.
function fixture(failSecond=false,count=8){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const surface=createBrowserSurfacePlatform(heap,{wasm:null}),alloc=heap.hostServices.allocateNativePetConstruction;
 const shell=alloc(8),destination=alloc(0xac),state=alloc(STATE_BYTES),ballz=alloc(0x7b2c);
 const bitmap=surface.hostServices.createCompatibleBitmap(surface.createDisplayContext(),128,128);
 const pixels=surface.bitmapPixels(bitmap);
 heap.writePointer(destination,0x94,pixels);heap.writePointer(destination,0x9c,bitmap);
 const scan=alloc(8),world={global66a820:{},getShell:()=>shell,globalLock:heap.hostServices.globalLock,
  global663488:scan,global66348c:1,global663490:1,global665620:19};
 const actors=Array.from({length:count},()=>({execution:{field0:vtable,field3080:ballz}}));
 const bounds={field0:60,field4:60,field8:68,fieldc:68};
 state[4]=1;
 const frame={field130:1,state:{words:new Uint32Array(state.buffer)},bounds:[0,0,0,0,0],
  bytes:new Uint8Array(FRAME_BYTES),field544:new Uint8Array(POINT_BYTES)};
 Object.assign(ballz,{field150:1,field10c0:0,field10cc:[frame],field184:alloc(32)});
 heap.writePointer(ballz,0x184,ballz.field184);
 const pen=heap.registerStackStorage(new Uint8Array(0x294)).subarray(0x40,0x80);
 const workers=[],jobs=[],removed=[],learned=[];
 function spawn(){
  if(failSecond&&workers.length===1)throw Error('worker unavailable');
  const worker={terminated:false,submitted:0,terminate(){this.terminated=true;},postMessage(message){
   if(message.init)this.onmessage({data:true});
   if(message.remove)removed.push(message.remove);
   if(message.learn)learned.push(message.pet);
   if(message.j){this.submitted++;jobs.push(structuredClone(message));}
  }};
  workers.push(worker);
  return worker;
 }
 const draws=createBrowserBallzDraws({world,heap,surface,spawn});
 function draw(actor=actors[0],model=ballz){
  try{return draws.draw(actor,model,frame,bounds,state,destination,pen);}
  finally{draws.drawn(actor);}
 }
 function round(){
  draws.begin();
  for(const actor of actors)assert.equal(draw(actor),false);
  draws.end();
 }
 function start(){
  round();round();round();
  assert.equal(workers.length,2);
  draws.begin();
  draws.ahead(actors[0]);draws.ahead(actors[0]);
  assert.equal(jobs.length,1);
  return jobs[0];
 }
 return {workers,jobs,removed,learned,heap,world,shell,scan,pixels,actors,pen,frame,draws,draw,round,start};
}

// One opaque pixel and one initialized scanline. Publish only after all
// payload bytes are in place, as the real worker does.
function publish({slot,seq,j}){
 const words=new Int32Array(slot),bytes=new Uint8Array(slot);
 const left=60-MARGIN,width=8+2*MARGIN,count=width*width,at=48+count*4;
 const scan=j.layout.findIndex((id,i)=>i%4===0&&id===j.globals.global663488.node);
 assert.ok(scan>=0);
 words.set([left,left,width,width,1,1,0,0,1,0,at+20],1);
 bytes[48]=1;bytes.set([9,13,17],48+count);
 words.set([scan,0,8],at/4);bytes.fill(73,at+12,at+20);
 words[(at+20)/4]=0;
 Atomics.store(words,0,seq);
}

function unchanged(f){
 assert.equal(f.world.global665620,19);
 assert.equal(f.scan.some(Boolean),false);
 assert.equal(f.pixels.some(Boolean),false);
 assert.equal(nativeRuntimeHeldToken(f.pen),undefined);
}

test('only the first draw of the submitted pet commits its completed result',()=>{
 const f=fixture(),job=f.start();
 publish(job);
 unchanged(f);
 assert.equal(f.draw(),true);
 const first=60-MARGIN,offset=((127-first)*128+first)*3;
 assert.deepEqual([...f.pixels.slice(offset,offset+3)],[9,13,17]);
 assert.deepEqual([...f.scan],Array(8).fill(73));
 assert.equal(f.world.global665620,1);
 assert.ok(nativeRuntimeHeldToken(f.pen));
 assert.equal(f.draw(),false);
 f.draws.end();f.draws.close();
});

test('a nested draw inherits the transparency key from the enclosing draw',()=>{
 const f=fixture();
 f.world.global662cd8=f.heap.hostServices.allocateNativePetConstruction(1024);
 const job=f.start();
 publish(job);
 assert.equal(withNativeTransparentPalette(f.world.global662cd8,()=>f.draw()),false);
 unchanged(f);
 f.draws.end();f.draws.close();
});

test('a late worker keeps its input until publication and a prior tick cannot commit',()=>{
 const f=fixture(),job=f.start(),input=new Uint8Array(job.j.buffer),saved=input.slice();
 assert.equal(f.draw(),false);
 for(const actor of f.actors.slice(1))assert.equal(f.draw(actor),false);
 f.draws.end();
 f.shell[0]=7;
 f.draws.begin();f.draws.ahead(f.actors[0]);
 assert.equal(f.jobs.length,1);
 assert.deepEqual(input,saved);
 publish(job);
 assert.equal(f.draw(),false);
 unchanged(f);
 f.draws.end();f.draws.close();
});

test('two workers cover 24 pets despite failed captures and only reuse a completed slot',()=>{
 const f=fixture(false,26),unsupported=f.actors.shift();
 for(let i=0;i<17;i++){
  f.draws.begin();
  assert.equal(f.draw(unsupported,{}),false);
  for(const actor of f.actors)assert.equal(f.draw(actor),false);
  f.draws.end();
 }
 f.draws.begin();
 for(const actor of f.actors)f.draws.ahead(actor);
 assert.deepEqual(f.workers.map(w=>w.submitted),[12,12]);
 const pending=f.jobs[0],waiting=f.actors.at(-1);
 f.actors.shift();
 for(const job of f.jobs.slice(1))publish(job);
 assert.equal(f.draw(waiting),false);
 assert.equal(f.draw(f.actors.at(-2)),true);
 for(const actor of f.actors.slice(0,-2))f.draw(actor);
 f.draws.end();
 f.round();assert.deepEqual(f.removed,[]);
 publish(pending);
 f.round();assert.deepEqual(f.removed,[pending.j.pet]);
 f.draws.begin();f.draws.ahead(waiting);
 const next=f.jobs.at(-1);
 assert.equal(f.jobs.length,25);assert.notEqual(next.j.pet,pending.j.pet);
 assert.equal(next.key,pending.key+1);
 assert.equal(f.draw(waiting),false);
 f.draws.end();f.draws.close();
});

test('a retired pet with a stalled draw cannot hold a worker pair indefinitely',()=>{
 const f=fixture(false,10),pending=f.start();
 f.actors.shift();
 for(const actor of f.actors)assert.equal(f.draw(actor),false);
 f.draws.end();
 for(let i=0;i<21;i++)f.round();
 assert.ok(f.workers.slice(0,2).every(w=>w.terminated));
 publish(pending);f.round();f.round();
 assert.equal(f.workers.length,4);unchanged(f);f.draws.close();
});

test('only submitted pets teach workers and unused buffers expire after a crowd leaves',()=>{
 const f=fixture(false,24);
 for(let i=0;i<14;i++)f.round();
 assert.deepEqual(f.learned,[]);
 const retired=f.actors.splice(8);
 f.draws.begin();
 for(const actor of retired.slice(1))f.draws.ahead(actor);
 assert.equal(f.jobs.length,15);
 assert.deepEqual(f.learned,f.jobs.map(job=>job.j.pet));
 for(const job of f.jobs)publish(job);
 for(const actor of f.actors)assert.equal(f.draw(actor),false);
 f.draws.end();
 for(let i=0;i<21;i++)f.round();
 assert.deepEqual(f.removed,f.learned);
 assert.equal(f.workers.length,2);
 f.actors.push(retired.at(-1));f.round();
 f.draws.begin();f.draws.ahead(retired.at(-1));
 assert.equal(f.jobs.length,16);
 assert.equal(f.jobs.at(-1).key,1,'a new slot starts with its first layout');
 f.draws.end();f.draws.close();
});

test('stale poses, changed heap bytes, malformed masks and helper rejection all fall back',()=>{
 for(const change of [
  f=>{f.frame.field544[0]++;},
  f=>{f.shell[0]++;},
  f=>{f.heap.writePointer(f.shell,0,{field4:null,field8:null,fieldc:null});f.shell.fill(0);},
  f=>{f.world.nativeBallzPoseFrames={capturing:true};},
  (f,job)=>{new Uint8Array(job.slot)[48]=2;},
  (f,job)=>{Atomics.store(new Int32Array(job.slot),0,-job.seq);},
 ]){
  const f=fixture(),job=f.start();
  publish(job);change(f,job);
  assert.equal(f.draw(),false);
  unchanged(f);
  f.draws.end();f.draws.close();
 }
});

test('leaving a room discards pending draws and errors from former workers cannot close the new pair',()=>{
 const f=fixture(),job=f.start();
 f.world.global66a820={};
 publish(job);
 assert.equal(f.draw(),false);
 unchanged(f);
 f.draws.end();f.round();
 assert.ok(f.workers.every(w=>w.terminated));
 f.round();
 assert.equal(f.workers.length,4);
 let prevented=false;
 f.workers[0].onerror({preventDefault(){prevented=true;}});
 assert.equal(prevented,true);
 assert.ok(f.workers.slice(2).every(w=>!w.terminated));
 f.workers[2].onmessageerror();
 assert.ok(f.workers.every(w=>w.terminated));
 f.round();f.round();
 assert.equal(f.workers.length,4);
});

test('partial worker startup is cleaned up and drawing stays synchronous',()=>{
 const f=fixture(true);
 f.round();f.round();f.round();
 assert.equal(f.workers.length,1);
 assert.equal(f.workers[0].terminated,true);
 unchanged(f);
});
