import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserBallzPoseLink} from '../../web/petz/browser-ballz-pose-link.js';
import {createBrowserFrameMotionCapture,browserFramePhases} from '../../web/petz/browser-frame-motion.js';
import {browserFramePhaseRate} from '../../web/shared/browser-game-speed.js';
import {createBrowserBallzPoseFrames,ballzPoseStepArea} from '../../web/petz/browser-ballz-pose-frames.js';
import {createBrowserBallzPoseSource} from '../../web/petz/browser-ballz-pose-source.js';

const source=readFileSync(new URL('../../web/petz/browser-frame-producer.js',import.meta.url),'utf8'),start=source.indexOf('export function createBrowserFrameProducer');
assert.ok(start>=0);
// Observe the real private owner slot and its maps; sent() below delegates
// unchanged while counting completions. No GC, native drawing, timers or
// production diagnostics are required.
const body=source.slice(start).replace('export function','function').replace('function createRemote(owners){','function createRemote(owners){observeRemoteOwner({source:()=>source,get held(){return held;},get fruitless(){return fruitless;}});');
const factory=(observeRemoteOwner,makeSource=createBrowserBallzPoseSource)=>new Function('createBrowserFrameMotionCapture','browserFramePhases','browserFramePhaseRate','createBrowserBallzPoseFrames','ballzPoseStepArea','createBrowserBallzPoseSource','observeRemoteOwner',`return (${body});`)(createBrowserFrameMotionCapture,browserFramePhases,browserFramePhaseRate,createBrowserBallzPoseFrames,ballzPoseStepArea,makeSource,observeRemoteOwner);

function port(){
 const listeners=new Map(),posted=[],transfers=[];let failPost=false;
 return {posted,transfers,failPost(){failPost=true;},addEventListener(type,fn){if(!listeners.has(type))listeners.set(type,new Set());listeners.get(type).add(fn);},removeEventListener(type,fn){listeners.get(type)?.delete(fn);},start(){},
  postMessage(message,transfer){if(failPost)throw Error('transport ended');posted.push(message);transfers.push(transfer);},emit(type,data){for(const fn of [...(listeners.get(type)??[])])fn({data});},count:()=>[...listeners.values()].reduce((n,set)=>n+set.size,0)};
}
function fixture({dead=false}={}){
 const owners=[],sent=[],p=port(),link=createBrowserBallzPoseLink(),bytes=n=>new Uint8Array(n),bitmap={},bits=bytes(8*8*3),shell={raw:bytes(8)};
 link.attach(p);p.emit('message',{k:'ready'});if(dead)link.fail();
 const heap={bytes:value=>value.raw??value,owner:value=>value.raw??value,readPointer:()=>null,resolvePointer(){throw Error('not a pointer');}};
 const surface={bitmapForSurface:()=>bitmap,describeBitmap:()=>({bitsPerPixel:24,width:8,height:8,stride:24,topDown:true}),bitmapPixels:()=>bits};
 const runtime={world:{getShell:()=>shell},heap,surface};
 const makeSource=options=>{const value=createBrowserBallzPoseSource(options),finish=value.sent;value.sent=part=>{sent.push(part);finish(part);};return value;};
 const producer=factory(value=>owners.push(value),makeSource)({canvasFor(){throw Error('no canvas');},now:()=>1000,snapshot(){},sendPoses(){},poseWorker:link});
 let poses=producer.poses(runtime);poses.setCapturing(true);
 const pet=()=>({actor:{execution:{field302c:1}},ballz:{raw:bytes(64),field150:1,field10c0:0,field184:{raw:bytes(16)}},frame:{bytes:bytes(0x550),field544:bytes(10)},state:{raw:bytes(0x134)},destination:{raw:bytes(32)}});
 const draw=animal=>{poses.observe(animal.actor,animal.ballz,animal.frame,{field0:1,field4:1,field8:3,fieldc:3},animal.state,animal.destination);poses.drawn(animal.actor);return poses.current(animal.actor).local;};
 const populate=()=>{
  const animal=pet();draw(animal);draw(animal);const job=p.posted.find(message=>message.k==='job');assert.ok(job);
  p.emit('message',{k:'recycle',buffer:job.buffer});p.emit('message',{k:'unsupported',pet:job.pet});p.emit('message',{k:'need',pet:job.pet,tokens:[]});
  assert.equal(owners[0].held.size,1);assert.equal(owners[0].fruitless.size,1);assert.ok(owners[0].source().stats(animal.actor).copies>0);
  return animal;
 };
 return {owners,sent,p,link,producer,pet,draw,populate,replace(){poses=producer.poses(runtime);poses.setCapturing(true);},close(){link.fail();}};
}

for(const end of ['failed message','error','messageerror','explicit close','post failure'])test(`terminal pose link releases source and hold maps on ${end}`,()=>{
 const f=fixture();try{
  const animal=f.populate(),owner=f.owners[0];
  if(end==='failed message')f.p.emit('message',{k:'failed'});else if(end==='explicit close')f.link.fail();else if(end==='post failure'){f.p.failPost();f.link.post({k:'probe'});}else f.p.emit(end);
  assert.equal(owner.source(),null,'terminal remote no longer owns source caches, pool or raw native views');assert.equal(owner.held.size,0);assert.equal(owner.fruitless.size,0);assert.equal(f.p.count(),0,'borrowed transport listeners are detached');
  assert.equal(f.link.live(),false);const before=f.producer.poseWorker().needs;f.p.emit('message',{k:'need',pet:1,tokens:[]});assert.equal(f.producer.poseWorker().needs,before);
  assert.equal(f.draw(animal),true,'the same live actor falls back to capture on this thread');f.link.fail();assert.equal(owner.source(),null);
 }finally{f.close();}
});

test('a synchronous job post failure releases the owner after retaining this call source locally',()=>{
 const f=fixture();try{
  const animal=f.pet();f.draw(animal);f.p.failPost();assert.doesNotThrow(()=>f.draw(animal));
  assert.equal(f.sent.length,1,'the synchronous capture finishes its source bookkeeping');assert.equal(f.owners[0].source(),null);assert.equal(f.link.live(),false);assert.equal(f.draw(animal),true);
 }finally{f.close();}
});

test('replacing a remote releases its registration and source without ending the live link',()=>{
 const f=fixture();try{
  f.populate();const old=f.owners[0];f.replace();assert.equal(old.source(),null);assert.equal(old.held.size,0);assert.equal(old.fruitless.size,0);assert.equal(f.link.live(),true);
  f.p.emit('message',{k:'unsupported',pet:99});assert.equal(old.held.size,0,'retired listener cannot admit another message');assert.equal(f.owners[1].held.get(99),3000);
  const animal=f.pet();f.draw(animal);f.draw(animal);assert.ok(f.owners[1].source().stats(animal.actor));f.close();assert.equal(f.owners[1].source(),null);
 }finally{f.close();}
});

test('registering a remote on an already dead link immediately releases its owner',()=>{
 const f=fixture({dead:true});try{assert.equal(f.owners.length,1);assert.equal(f.owners[0].source(),null);assert.equal(f.draw(f.pet()),true);}finally{f.close();}
});

test('a live link keeps source reuse and message ownership until termination',()=>{
 const f=fixture();try{
  const animal=f.populate(),owner=f.owners[0],liveSource=owner.source();assert.ok(liveSource);assert.equal(f.link.live(),true);assert.equal(f.p.count(),3);
  f.p.emit('message',{k:'verified',pet:1,sequence:1});assert.equal(owner.source(),liveSource);assert.equal(f.producer.poseWorker().verified,1);assert.ok(liveSource.stats(animal.actor));
 }finally{f.close();}
});

test('a mismatch releases the forgotten pet source during local fallback while the link and other pets stay live',()=>{
 const f=fixture();try{
  const animal=f.populate(),liveSource=f.owners[0].source(),first=f.p.posted.find(message=>message.k==='job'),other=f.pet();f.draw(other);f.draw(other);
  const otherId=liveSource.petId(other.actor,other.ballz);assert.ok(otherId);assert.ok(liveSource.stats(animal.actor));
  f.p.emit('message',{k:'mismatch',pet:first.pet});assert.deepEqual(f.p.posted.at(-1),{k:'forget',pet:first.pet});
  assert.equal(liveSource.stats(animal.actor),null,'the fallback actor no longer owns a discarded source record');assert.equal(f.owners[0].source(),liveSource);assert.equal(f.link.live(),true);
  assert.equal(f.draw(animal),true);assert.equal(liveSource.stats(animal.actor),null,'local fallback must not recreate a remote source');assert.equal(f.draw(other),false);assert.equal(liveSource.petId(other.actor,other.ballz),otherId);
  const count=f.p.posted.length;f.p.emit('message',{k:'need',pet:first.pet,tokens:[]});assert.equal(f.p.posted.length,count,'late needs cannot revive the forgotten replica');
 }finally{f.close();}
});

test('pose answers transfer only owned byte buffers and count only useful replies',()=>{
 const f=fixture();
 try{
  f.populate();
  const owner=f.owners[0],source=owner.source(),pet=f.p.posted.find(message=>message.k==='job').pet;
  const first=new Uint8Array(4),second=new Uint8Array(8);
  const replies=[
   {added:[],named:[{retry:true}],globals:{}},
   {added:[{bytes:first},{kind:'bits'},{bytes:second}],named:[],globals:{}},
   {added:[],named:[],globals:{}},
   {added:[],named:[{retry:false}],globals:{}},
   {added:[],named:[],globals:{}},
   {added:[],named:[],globals:{global660002:0}},
  ];
  source.answer=()=>replies.shift();
  for(const misses of [2,0,1,0,1,0]){
   f.p.emit('message',{k:'need',pet});
   const reply=f.p.posted.at(-1);
   assert.equal(reply.k,'answer');
   assert.deepEqual(f.p.transfers.at(-1),reply.added.length?[first.buffer,second.buffer]:[]);
   assert.equal(owner.fruitless.get(pet)??0,misses);
  }
 }finally{f.close();}
});
