import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameProducer} from '../web/browser-frame-producer.js';

// The frame producer beside a pose drawing worker (browser-ballz-pose-link.js), with a pet the worker does not
// draw: it refused the pet, so the pet was captured for this thread (current().local) and has no job. While the
// link is live that pet's header goes with the frame, with a key and no poses, and its poses are drawn here under
// the earlier budget rule and follow one by one with that key (sendPose); without budget for them the pet has no
// header and snaps. The worker's reports are counted, a mismatch makes the worker forget the pet, and a link that
// is not live yet is asked for once publications with room outnumber the others by twenty.
// One turn of the producer: a publication runs as a microtask and sets a 0 ms timer for the poses it draws afterwards.
// Timers of one delay run in the order they were set, so a 0 ms timer set after the publication's microtask ends after
// that work whatever the machine's load. (A longer timer set before the publication can end first: a timer's time is
// read when it is set, and a slow publication sets its own some milliseconds late.)
const turn=async()=>{await null;await new Promise(resolve=>setTimeout(resolve,0));};
function fixture({live=true,drawCost=1}={}){
 const sent=[],headers=[],single=[],calls=[],posted=[],listeners=[],actor={},source={};let wanted=0;
 const canvas={width:8,height:8,getContext:()=>({getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})})};
 const link={live:()=>live,listen:fn=>listeners.push(fn),post:message=>posted.push(message),want(){wanted++;},fail(){}};
 const producer=createBrowserFrameProducer({canvasFor:()=>canvas,now:()=>0,snapshot:(...args)=>sent.push(args),sendPoses:(...args)=>headers.push(args),sendPose:(...args)=>single.push(args),poseWorker:link});
 producer.motion({});const poses=producer.poses({world:{},heap:{},surface:{}});
 Object.assign(poses,{drawCost:()=>drawCost,drawnActors:()=>[actor],continuous:()=>true,sameBitmap:()=>true,captureSpent:()=>0,
  snapshots:()=>({previous:{bounds:{field0:0,field4:0,field8:2,fieldc:2}},current:{bounds:{field0:1,field4:1,field8:3,fieldc:3}}}),
  current:()=>({native:new Uint8Array(3),under:new Uint8Array(3),left:1,top:1,width:1,height:1,ox:0,oy:0,destination:source,local:true}),
  render:(a,t)=>{calls.push([a,t]);return{left:1,top:1,width:1,height:1,pixels:new Uint8Array(3),mask:new Uint8Array([1])};}});
 const backing={},visible={},publish=()=>producer.invalidate(backing,{source,x:0,y:0,sourceX:0,sourceY:0});producer.bind(backing,visible);publish();
 return{producer,poses,backing,visible,publish,sent,headers,single,calls,posted,listeners,actor,wanted:()=>wanted};
}
test('a pet the live worker does not draw gets its header with the frame and its poses from this thread, one by one',async()=>{
 const f=fixture();
 try{
  await turn();
  assert.equal(f.sent.length,1);assert.equal(f.headers.length,1);
  const [visible,header]=f.headers[0];assert.equal(visible,f.visible);assert.equal(header.frame,f.sent[0][3]);
  assert.equal(header.pets.length,1);assert.deepEqual(header.pets[0].poses,[]);assert.match(header.pets[0].key,/^here:/);
  assert.deepEqual(f.calls,[[f.actor,1/3],[f.actor,2/3]]);
  assert.deepEqual(f.single.map(([v,pose])=>[v===f.visible,pose.frame,pose.key,pose.t]),[[true,header.frame,header.pets[0].key,1/3],[true,header.frame,header.pets[0].key,2/3]]);
  assert.equal(f.poses.capturing,true);assert.equal(f.producer.poseWorker().captureOn,1);assert.equal(f.wanted(),0);assert.deepEqual(f.posted,[]);
 }finally{f.producer.unbind(f.backing);}
});
test('without budget for its two draws that pet has no header and no poses, and the frame is published',async()=>{
 const f=fixture({drawCost:30});
 try{await turn();assert.equal(f.sent.length,1);assert.deepEqual(f.headers,[]);assert.deepEqual(f.single,[]);assert.deepEqual(f.calls,[]);assert.equal(f.poses.capturing,true,'the capture rule with the worker does not count draws');}
 finally{f.producer.unbind(f.backing);}
});
test('the worker\'s reports are counted and a mismatch makes it forget the pet',async()=>{
 const f=fixture();
 try{
  await turn();const [receive]=f.listeners;
  receive({k:'unsupported',pet:7,reason:'a sprite or surface virtual'});receive({k:'verified',pet:7});receive({k:'mismatch',pet:7});receive({k:'need',pet:7,tokens:[1]});
  const stats=f.producer.poseWorker();
  assert.deepEqual([stats.live,stats.jobs,stats.needs,stats.unsupported,stats.verified,stats.mismatches],[true,0,1,1,1,1]);
  assert.deepEqual(f.posted,[{k:'forget',pet:7}],'no answer for a pet the game\'s side does not know');
 }finally{f.producer.unbind(f.backing);}
});
test('a link that is not live is asked for after twenty publications with room, and until then poses follow the earlier rule',async()=>{
 const f=fixture({live:false});
 try{
  await turn();assert.equal(f.wanted(),0);
  assert.equal(f.headers.length,1);assert.equal(f.headers[0][1].pets[0].poses.length,2,'the earlier rule sends a frame\'s poses together');assert.deepEqual(f.single,[]);
  for(let i=1;i<19;i++){f.publish();await turn();}
  assert.equal(f.wanted(),0,'nineteen publications');
  f.publish();await turn();assert.equal(f.wanted(),1,'the twentieth');
 }finally{f.producer.unbind(f.backing);}
});

// The capture itself (browser-ballz-pose-frames.js observe and drawn, browser-ballz-pose-source.js) over a heap of
// plain byte arrays: draw(pet) is one native draw of a pet and returns whether the pet was captured for this thread
// (true) or for the worker (false); from a pet's second draw in a row, a draw for the worker posts its job.
function capture(){
 const posted=[],listeners=[],bytes=n=>new Uint8Array(n),bitmap={},bits=bytes(8*8*3),shell={raw:bytes(8)};let clock=1000;
 const link={live:()=>true,listen:fn=>listeners.push(fn),post:message=>posted.push(message),want(){},fail(){}};
 const heap={bytes:value=>value.raw??value,owner:value=>value.raw??value,readPointer:()=>null,resolvePointer(){throw Error('not a pointer');}};
 const surface={bitmapForSurface:()=>bitmap,describeBitmap:()=>({bitsPerPixel:24,width:8,height:8,stride:24,topDown:true}),bitmapPixels:()=>bits};
 const producer=createBrowserFrameProducer({canvasFor(){throw Error('no canvas');},now:()=>clock,snapshot(){},sendPoses(){},poseWorker:link});
 const poses=producer.poses({world:{getShell:()=>shell},heap,surface});poses.setCapturing(true);
 const pet=()=>({actor:{execution:{field302c:1}},ballz:{raw:bytes(64),field150:1,field10c0:0,field184:{raw:bytes(16)}},frame:{bytes:bytes(0x550),field544:bytes(10)},state:{raw:bytes(0x134)},destination:{raw:bytes(32)}});
 const jobs=()=>posted.filter(message=>message.k==='job');
 // A job's buffer comes back at once, as from a worker that is at work.
 const draw=p=>{poses.observe(p.actor,p.ballz,p.frame,{field0:1,field4:1,field8:3,fieldc:3},p.state,p.destination);poses.drawn(p.actor);for(const job of jobs())if(job.buffer){listeners[0]({k:'recycle',buffer:job.buffer});job.buffer=null;}return poses.current(p.actor).local;};
 return{producer,pet,draw,jobs,posted,hear:message=>listeners[0](message),wait:ms=>{clock+=ms;}};
}
test('a pet whose published pose differed is drawn on this thread for a minute, and after a second difference for as long as it is out',()=>{
 const f=capture(),pet=f.pet(),other=f.pet();
 assert.equal(f.draw(pet),false,'captured for the worker');f.draw(pet);f.draw(other);f.draw(other);
 const [first,second]=f.jobs();assert.deepEqual([first.sequence,Boolean(first.verify),second.sequence],[1,true,1]);assert.notEqual(first.pet,second.pet);
 f.hear({k:'mismatch',pet:first.pet});assert.deepEqual(f.posted.at(-1),{k:'forget',pet:first.pet});
 assert.equal(f.draw(pet),true,'captured for this thread at once');assert.equal(f.draw(other),false,'another pet stays with the worker');
 f.wait(59999);assert.equal(f.draw(pet),true,'and for the whole minute');assert.equal(f.jobs().filter(job=>job.pet!==second.pet).length,1,'no job of that pet meanwhile');
 f.wait(1);assert.equal(f.draw(pet),false,'then the worker is tried again');
 const again=f.jobs().at(-1);assert.ok(again.pet!==first.pet&&again.pet!==second.pet,'under a new number');assert.deepEqual([again.sequence,Boolean(again.verify)],[1,true],'learned from nothing and compared first');
 f.hear({k:'verified',pet:again.pet,sequence:1});f.wait(600000);assert.equal(f.draw(pet),false,'a pose that matched does not end the trial');
 f.hear({k:'mismatch',pet:again.pet});assert.equal(f.draw(pet),true);
 f.wait(24*3600000);assert.equal(f.draw(pet),true,'after the second difference the worker is not tried again');assert.equal(f.draw(other),false);
 assert.equal(f.producer.poseWorker().mismatches,2);
});
test('the comparison is asked for with every job until the worker reports one compared',()=>{
 const f=capture(),pet=f.pet();
 f.draw(pet);f.draw(pet);f.draw(pet);f.draw(pet);
 assert.deepEqual(f.jobs().map(job=>[job.sequence,Boolean(job.verify)]),[[1,true],[2,true],[3,true]],'a job can be replaced before it is drawn: the next one asks again');
 f.hear({k:'verified',pet:f.jobs()[0].pet,sequence:2});f.draw(pet);f.draw(pet);
 assert.deepEqual(f.jobs().slice(3).map(job=>[job.sequence,Boolean(job.verify)]),[[4,false],[5,false]],'until one was compared');
});
