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
function fixture(failSecond=false){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const surface=createBrowserSurfacePlatform(heap,{wasm:null}),alloc=heap.hostServices.allocateNativePetConstruction;
 const shell=alloc(8),destination=alloc(0xac),state=alloc(STATE_BYTES),ballz=alloc(0x7b2c);
 const bitmap=surface.hostServices.createCompatibleBitmap(surface.createDisplayContext(),128,128);
 const pixels=surface.bitmapPixels(bitmap);
 heap.writePointer(destination,0x94,pixels);heap.writePointer(destination,0x9c,bitmap);
 const scan=alloc(8),world={global66a820:{},getShell:()=>shell,globalLock:heap.hostServices.globalLock,
  global663488:scan,global66348c:1,global663490:1,global665620:19};
 const actors=Array.from({length:8},()=>({execution:{field0:vtable,field3080:ballz}}));
 const bounds={field0:60,field4:60,field8:68,fieldc:68};
 state[4]=1;
 const frame={field130:1,state:{words:new Uint32Array(state.buffer)},bounds:[0,0,0,0,0],
  bytes:new Uint8Array(FRAME_BYTES),field544:new Uint8Array(POINT_BYTES)};
 Object.assign(ballz,{field150:1,field10c0:0,field10cc:[frame],field184:alloc(32)});
 heap.writePointer(ballz,0x184,ballz.field184);
 const pen=heap.registerStackStorage(new Uint8Array(0x294)).subarray(0x40,0x80);
 const workers=[],jobs=[];
 function spawn(){
  if(failSecond&&workers.length===1)throw Error('worker unavailable');
  const worker={terminated:false,terminate(){this.terminated=true;},postMessage(message){
   if(message.init)this.onmessage({data:true});
   if(message.j)jobs.push(structuredClone(message));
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
 return {workers,jobs,heap,world,shell,scan,pixels,actors,pen,frame,draws,draw,round,start};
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

test('a finished worker draw cannot replace a newly enabled Reframed effect',()=>{
 const f=fixture(),job=f.start();
 publish(job);
 f.world.nativeHexForPet=actor=>actor===f.actors[0]?{reframed:{eyePairs:2}}:{};
 assert.equal(f.draw(),false);
 unchanged(f);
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
