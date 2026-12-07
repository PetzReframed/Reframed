import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameProducer} from '../../web/petz/browser-frame-producer.js';
import {createBrowserBallzPoseLink} from '../../web/petz/browser-ballz-pose-link.js';
import {ballzPoseStepArea} from '../../web/petz/browser-ballz-pose-frames.js';

test('pausing a bound game stops idle sampling and resume starts one fresh budget clock',()=>{
 const timers=new Map(),originalSet=globalThis.setTimeout,originalClear=globalThis.clearTimeout;
 let serial=0,time=0;const samples=[];
 const producer=createBrowserFrameProducer({publishOnBind:false,now:()=>{samples.push(time);return time;}});
 const a={},b={};
 try{
  globalThis.setTimeout=(run,delay)=>{assert.equal(delay,2);timers.set(++serial,run);return serial;};
  globalThis.clearTimeout=id=>timers.delete(id);
  const poses=producer.poses({});producer.bind(a,{});assert.equal(timers.size,1);
  assert.equal(poses.stats().idleSampling,true);
  producer.setPaused?.(true);assert.equal(timers.size,0);assert.equal(poses.stats().idleSampling,false);
  time=10000;
  producer.bind(b,{});producer.setFrameRate(40);producer.setGameSpeed(1);producer.poses({});
  assert.equal(timers.size,0);
  producer.setPaused(false);producer.setPaused(false);
  assert.equal(timers.size,1);assert.equal(samples.at(-1),time);
  producer.setPageHidden(true);assert.equal(timers.size,0);
  producer.setPaused(true);producer.setPageHidden(false);assert.equal(timers.size,0);
  producer.setPageHidden(true);producer.setPaused(false);assert.equal(timers.size,0);
  time+=30000;producer.setPageHidden(false);producer.setPageHidden(false);
  assert.equal(timers.size,1);assert.equal(samples.at(-1),time);
  const [id,tick]=timers.entries().next().value;timers.delete(id);
  time+=2;tick();assert.equal(timers.size,1);assert.equal(samples.at(-1),time);
  producer.setFrameRate(20);producer.setPaused(true);producer.setPaused(false);assert.equal(timers.size,0);
  producer.setFrameRate(60);assert.equal(timers.size,1);
  producer.unbind(a);producer.unbind(b);assert.equal(timers.size,0);
 }finally{globalThis.setTimeout=originalSet;globalThis.clearTimeout=originalClear;}
});

test('pose step bounds include reversed endpoints and retain zero-size geometry',()=>{
 const bounds=(field0,field4,field8,fieldc)=>({field0,field4,field8,fieldc});
 const reversed=bounds(7,3,-5,-8),point=bounds(-10,6,-10,6);
 for(const [a,b,expected] of [
  [reversed,point,{left:-10,top:-8,width:17,height:14}],
  [bounds(5,-2,5,4),bounds(5,9,5,4),{left:5,top:-2,width:0,height:11}],
  [point,point,{left:-10,top:6,width:0,height:0}],
 ]){
  assert.deepEqual(ballzPoseStepArea(a,b),expected);
  assert.deepEqual(ballzPoseStepArea(b,a),expected);
 }
});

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
function fixture({live=true,drawCost=1,now=()=>0}={}){
 const sent=[],headers=[],single=[],calls=[],posted=[],listeners=[],actor={},source={};let wanted=0;
 const canvas={width:8,height:8,getContext:()=>({getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})})};
 const link={live:()=>live,listen:fn=>listeners.push(fn),post:message=>posted.push(message),want(){wanted++;},fail(){}};
 const producer=createBrowserFrameProducer({canvasFor:()=>canvas,now,snapshot:(...args)=>sent.push(args),sendPoses:(...args)=>headers.push(args),sendPose:(...args)=>single.push(args),poseWorker:link});
 const capture=producer.motion({}),poses=producer.poses({world:{},heap:{},surface:{}});
 Object.assign(poses,{drawCost:()=>drawCost,drawnActors:()=>[actor],continuous:()=>true,sameBitmap:()=>true,captureSpent:()=>0,
  stepArea:()=>({left:0,top:0,width:3,height:3}),
  current:()=>({native:new Uint8Array(3),under:new Uint8Array(3),left:1,top:1,width:1,height:1,ox:0,oy:0,destination:source,local:true}),
  render:(a,t)=>{calls.push([a,t]);return{left:1,top:1,width:1,height:1,pixels:new Uint8Array(3),mask:new Uint8Array([1])};}});
 const backing={},visible={},publish=()=>producer.invalidate(backing,{source,x:0,y:0,sourceX:0,sourceY:0});producer.bind(backing,visible);publish();
 return{canvas,producer,capture,poses,backing,visible,publish,sent,headers,single,calls,posted,listeners,actor,wanted:()=>wanted};
}
test('retiring a window during pose readback suppresses its header on both drawing paths',async()=>{
 for(const live of [true,false]){
  const f=fixture({live});
  let reads=0;
  f.canvas.getContext=()=>({getImageData(_x,_y,width,height){
   reads++;
   f.producer.unbind(f.backing);
   return {data:new Uint8ClampedArray(width*height*4)};
  }});
  try{
   await turn();
   assert.equal(reads,1);
   assert.equal(f.headers.length,0);
   assert.equal(f.single.length,0);
  }finally{if(!reads)f.producer.unbind(f.backing);}
 }
});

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
test('empty actor publications skip pose planning arrays with and without the pose worker and resume with the next drawn actor',async()=>{
 for(const live of [false,true]){
  const f=fixture({live});let allocations=0,drains=0,offsetReads=0;
  const offset=f.capture.offset;
  f.capture.offset=canvas=>{offsetReads++;return offset(canvas);};
  class Actors extends Array{
   static get [Symbol.species](){allocations++;return Actors;}
  }
  f.poses.drawnActors=()=>++drains===1?new Actors():[f.actor];
  try{
   await turn();
   assert.equal(drains,1);assert.equal(allocations,0);assert.equal(offsetReads,0);
   assert.equal(f.poses.capturing,true);assert.equal(f.sent.length,1);
   assert.deepEqual(f.headers,[]);assert.deepEqual(f.calls,[]);
   f.publish();await turn();
   assert.equal(drains,2);assert.equal(offsetReads,2,'pose planning and background capture each read the offset');assert.equal(f.sent.length,2);assert.equal(f.headers.length,1);
   assert.deepEqual(f.calls,[[f.actor,1/3],[f.actor,2/3]]);
  }finally{f.producer.unbind(f.backing);}
 }
});
test('the first visible publication can capture again on the same live pose worker',async()=>{
 let time=0;
 const f=fixture({now:()=>time});
 try{
  await turn();assert.ok(f.poses.capturing);
  f.producer.setPageHidden(true);time=30000;
  f.publish();await turn();assert.equal(f.poses.capturing,false);assert.equal(f.sent.length,2);
  f.producer.setPageHidden(false);f.publish();await turn();
  assert.ok(f.poses.capturing);assert.ok(f.producer.poseWorker().live);
  assert.equal(f.sent.length,3);assert.equal(f.headers.at(-1)[1].frame,f.sent.at(-1)[3]);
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
function capture(copyJobs=false,onJob,endpointReuse=false,externalLink,clock=1000){
 const posted=[],headers=[],listeners=[],bytes=n=>new Uint8Array(n),bitmap={},bits=bytes(8*8*3),shell={raw:bytes(8)};
 const link={live:()=>true,reportsCopies:copyJobs,endpointReuse,listen:fn=>listeners.push(fn),post(message,transfer){
  if(message.k==='job')onJob?.(message,transfer);
  if(copyJobs&&message.k==='job'){posted.push(structuredClone(message,{transfer}));return true;}
  posted.push(message);
 },want(){},fail(){}};
 const heap={bytes:value=>value.raw??value,owner:value=>value.raw??value,readPointer:()=>null,resolvePointer(){throw Error('not a pointer');}};
 const surface={bitmapForSurface:()=>bitmap,describeBitmap:()=>({bitsPerPixel:24,width:8,height:8,stride:24,topDown:true}),bitmapPixels:()=>bits};
 const canvas={width:8,height:8,getContext:()=>({getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})})};
 const producer=createBrowserFrameProducer({canvasFor:()=>canvas,now:()=>clock,snapshot(){},sendPoses:(_visible,header)=>headers.push(header),poseWorker:externalLink??link,publishOnBind:false});
 producer.motion({});
 const world={getShell:()=>shell};
 const poses=producer.poses({world,heap,surface});poses.setCapturing(true);
 const pet=()=>({actor:{execution:{field302c:1}},ballz:{raw:bytes(64),field150:1,field10c0:0,field184:{raw:bytes(16)}},frame:{bytes:bytes(0x550),field544:bytes(10)},state:{raw:bytes(0x134)},destination:{raw:bytes(32)}});
 const jobs=()=>posted.filter(message=>message.k==='job');
 // A job's buffer comes back at once, as from a worker that is at work.
 const observe=p=>poses.observe(p.actor,p.ballz,p.frame,{field0:1,field4:1,field8:3,fieldc:3},p.state,p.destination);
 const draw=(p,paint)=>{observe(p);paint?.(bits);poses.drawn(p.actor);for(const job of jobs())if(job.buffer){listeners[0]({k:'recycle',buffer:job.buffer});job.buffer=null;}return poses.current(p.actor).local;};
 return{producer,link,poses,world,heap,bitmap,headers,pet,observe,draw,jobs,posted,hear:message=>listeners[0](message),wait:ms=>{clock+=ms;}};
}

test('the first unanswered pose job can time out when sent at clock zero',()=>{
 const f=capture(false,undefined,false,undefined,0),pet=f.pet();
 let failures=0;
 f.link.fail=()=>{failures++;};
 function draw(){f.observe(pet);f.poses.drawn(pet.actor);}
 draw();draw();
 assert.ok(f.jobs().length>0);
 f.wait(2000);draw();
 assert.equal(failures,0);
 f.wait(1);draw();
 assert.equal(failures,1);
});

test('a returned first pose buffer clears the silence deadline even when the clock is zero',()=>{
 const f=capture(false,undefined,false,undefined,0),pet=f.pet();
 f.link.fail=()=>assert.fail('a worker with no outstanding job cannot time out');
 f.draw(pet);f.draw(pet);
 assert.ok(f.jobs().length>0);
 f.wait(2500);
 f.draw(pet);
});

test('worker pose jobs build only the outgoing transfer list and retain their borrowed coordinates',()=>{
 const observed=[],filtered=new WeakMap(),mapped=new WeakSet();
 const f=capture(false,(job,transfer)=>{
  const learned=job.learned.added,expected=[job.buffer];
  for(const item of learned)if(item.bytes)expected.push(item.bytes.buffer);
  assert.equal(transfer.length,expected.length);
  for(let i=0;i<expected.length;i++)assert.equal(transfer[i],expected[i]);
  assert.ok(!transfer.includes(job.a.points.buffer)&&!transfer.includes(job.b.points.buffer));
  observed.push({copies:expected.length-1,filtered:filtered.has(learned),mapped:mapped.has(filtered.get(learned))});
 });
 const filter=Array.prototype.filter,map=Array.prototype.map;
 const a=f.pet(),b=f.pet();
 const handles=[{},{}],blocks=[Uint8Array.of(71),Uint8Array.of(82)],owner=f.heap.owner;
 f.heap.owner=value=>handles.includes(value)?null:owner(value);
 f.heap.resolvePointer=token=>handles[token-0x80000000];
 f.world.globalLock=handle=>blocks[handles.indexOf(handle)];
 for(const pet of [a,b]){
  const destination=new DataView(pet.destination.raw.buffer);
  destination.setUint32(0,0x80000000,true);destination.setUint32(4,0x80000001,true);
 }
 const lockBlocks=()=>{for(const handle of handles)f.world.globalLock(handle);};
 try{
  Array.prototype.filter=function(...args){const result=filter.apply(this,args);filtered.set(this,result);return result;};
  Array.prototype.map=function(...args){mapped.add(this);return map.apply(this,args);};
  for(let frame=0;frame<3;frame++){f.draw(a,lockBlocks);f.draw(b,lockBlocks);}
 }finally{Array.prototype.filter=filter;Array.prototype.map=map;}
 assert.equal(observed.length,4);
 assert.deepEqual(observed.slice(0,2).map(job=>job.copies),[2,2]);
 assert.deepEqual(observed.slice(2).map(job=>job.copies),[0,0]);
 assert.deepEqual(observed.map(job=>Number(job.filtered)+Number(job.mapped)),[0,0,0,0]);
});
test('a real pose port sends stable private layout bytes once and resends verified or inspected layouts',{timeout:10000},async()=>{
 for(const negotiated of [true,false]){
  const {port1,port2}=new MessageChannel(),link=createBrowserBallzPoseLink();
  const next=port=>new Promise(resolve=>port.addEventListener('message',event=>resolve(event.data),{once:true}));
  const control=async message=>{const heard=next(port1);port2.postMessage(message);await heard;};
  try{
   link.attach(port1);port2.start();
   await control({k:'ready',endpointReuse:true,layoutReuse:negotiated});
   const f=capture(false,undefined,false,link),p=f.pet();
   const draw=async paint=>{const received=next(port2);f.draw(p,paint);return received;};
   f.draw(p);
   const first=await draw(),size=first.layout.byteLength;assert.ok(size>=16);
   const acknowledge=job=>control({k:'verified',pet:job.pet,sequence:job.sequence});
   await acknowledge(first);
   const second=await draw(),third=await draw();
   assert.deepEqual([first,second,third].map(job=>job.layout?.byteLength??0),negotiated?[size,0,0]:[size,size,size]);
   assert.deepEqual([second.layoutFrom,third.layoutFrom],negotiated?[first.sequence,second.sequence]:[undefined,undefined]);
   assert.ok(second.buffer.byteLength&&third.buffer.byteLength,'each distinct captured heap packet is still transferred');
   if(negotiated){
    await control({k:'layoutMissing',pet:first.pet});
    const recovery=await draw();assert.deepEqual(recovery.layout,first.layout);assert.ok(recovery.verify);
    await acknowledge(recovery);
    // A newly present runtime global adds an ordinary heap node and grows the layout.
    f.world.global663328=Uint8Array.of(35,36,37);
    const expanded=await draw();
    assert.deepEqual(expanded.layout.slice(0,first.layout.length),first.layout);
    assert.equal(expanded.layout.byteLength,size+16);
    const row=expanded.layout.slice(-4);
    assert.deepEqual([...row],[expanded.globals.global663328.node,row[1],0,3]);
    assert.deepEqual([...new Uint8Array(expanded.buffer,row[1],3)],[35,36,37]);
    assert.ok(expanded.verify);await acknowledge(expanded);
    const resumed=await draw();assert.equal(resumed.layoutFrom,expanded.sequence);
    let retained;
    const inspected=await draw(()=>{retained=f.poses.snapshots(p.actor).current.replica.layout;});
    assert.deepEqual(inspected.layout,expanded.layout);retained[0]+=7;
    await draw();
    const later=await draw();assert.deepEqual(later.layout,retained);assert.notEqual(later.layout[0],first.layout[0]);
   }
  }finally{link.fail();port1.close();port2.close();}
 }
});

test('losing or exposing one worker layout leaves the other pet at the same sequence reusable',()=>{
 const f=capture(true,undefined,true),a=f.pet(),b=f.pet();
 f.link.layoutReuse=true;
 b.ballz.raw=new Uint8Array(96);
 const draw=pet=>{f.draw(pet);return f.jobs().at(-1);};
 const acknowledge=job=>f.hear({k:'verified',pet:job.pet,sequence:job.sequence});
 f.draw(a);f.draw(b);
 const firstA=draw(a),firstB=draw(b);
 assert.notEqual(firstA.pet,firstB.pet);assert.equal(firstA.sequence,firstB.sequence);
 assert.notDeepEqual(firstA.layout,firstB.layout);
 acknowledge(firstA);acknowledge(firstB);
 const nextA=draw(a),nextB=draw(b);
 assert.deepEqual([nextA.layoutFrom,nextB.layoutFrom],[firstA.sequence,firstB.sequence]);
 f.hear({k:'layoutMissing',pet:firstA.pet});
 const recovering=draw(a),unaffected=draw(b);
 assert.deepEqual(recovering.layout,firstA.layout);assert.ok(recovering.verify);acknowledge(recovering);
 assert.equal(unaffected.layoutFrom,nextB.sequence);assert.equal(unaffected.layout,undefined);
 let escaped;
 f.draw(a,()=>{escaped=f.poses.snapshots(a.actor).current.replica.layout;});
 const inspected=f.jobs().at(-1);assert.deepEqual(inspected.layout,firstA.layout);
 escaped[0]++;
 const againB=draw(b),againA=draw(a);
 assert.equal(againB.layoutFrom,unaffected.sequence);assert.equal(againB.layout,undefined);
 assert.deepEqual(againA.layout,escaped);assert.notEqual(againA.layout[0],firstA.layout[0]);
});

test('consecutive worker jobs omit a copied private prior endpoint and resend an exposed or interrupted endpoint',()=>{
 const f=capture(true,undefined,true),p=f.pet(),draw=x=>{p.frame.field544[0]=x;f.draw(p);};
 draw(1);draw(2);draw(3);
 const old=f.poses.snapshots(p.actor).current;old.points[0]=4;
 draw(5);
 f.poses.setCapturing(false);f.poses.setCapturing(true);
 draw(6);draw(7);draw(8);
 const jobs=f.jobs(),lengths=jobs.map(job=>(job.a.frame?.byteLength??0)+(job.a.points?.byteLength??0));
 assert.deepEqual(lengths,[0x550+10,0,0x550+10,0x550+10,0]);
 assert.deepEqual(jobs.map(job=>job.a.points?.[0]??null),[1,null,4,6,null]);
 assert.deepEqual(jobs.map(job=>job.b.points[0]),[2,3,5,7,8]);
});
test('a transferred diagnostic point plane and a changed scene each start a fresh worker step',()=>{
 const f=capture(true,undefined,true),p=f.pet(),draw=x=>{p.frame.field544[0]=x;f.draw(p);};
 draw(1);draw(2);
 const points=f.poses.snapshots(p.actor).current.points;
 const transferred=structuredClone(points,{transfer:[points.buffer]});
 assert.equal(transferred[0],2);
 draw(3);draw(4);
 p.destination={raw:new Uint8Array(32)};
 draw(5);draw(6);
 assert.deepEqual(f.jobs().map(job=>[job.a.points[0],job.b.points[0]]),[[1,2],[3,4],[5,6]]);
});
test('transferring the prior point plane during native draw skips only that worker job',()=>{
 const f=capture(true,undefined,true),p=f.pet();
 for(const x of [1,2,3,4]){
  p.frame.field544[0]=x;
  f.draw(p,x===3?()=>{
   const points=f.poses.snapshots(p.actor).previous.points;
   structuredClone(points,{transfer:[points.buffer]});
  }:undefined);
 }
 assert.deepEqual(f.jobs().map(job=>[job.a.points[0],job.b.points[0]]),[[1,2],[3,4]]);
});

test('worker jobs resend coordinates retained by a custom point slice',()=>{
 const f=capture(true,undefined,true),p=f.pet(),saved=[];
 p.frame.field544.slice=function(start,end){
  const copy=Uint8Array.prototype.slice.call(this,start,end);saved.push(copy);return copy;
 };
 f.draw(p);f.draw(p);saved[1][0]=7;f.draw(p);
 assert.deepEqual(f.jobs().map(job=>[job.a.points[0],job.b.points[0]]),[[0,0],[7,0]]);
});

test('worker jobs transfer recorded random values and retain the native capture for later draws',()=>{
 const outgoing=[];
 const f=capture(true,job=>outgoing.push(job.b.draws));
 const pet=f.pet(),values=[0,17,32767,9];let read=0;
 f.world.nextRandom=()=>values[read++];
 const record=()=>{f.world.nextRandom();f.world.nextRandom();};
 f.draw(pet);f.draw(pet,record);
 const first=f.poses.snapshots(pet.actor).current;
 f.draw(pet,record);f.draw(pet);
 assert.deepEqual(outgoing.map(draws=>draws.byteLength),[0,0,0]);
 assert.deepEqual(f.jobs().map(job=>Array.from(job.b.draws)),[[0,17],[32767,9],[]]);
 assert.deepEqual(f.jobs().map(job=>job.b.draws.byteLength),[4,16,0]);
 assert.deepEqual(first.draws,[0,17]);
 assert.equal(read,4);
});
test('private worker replay packs native RNG words and preserves non-native values exactly',()=>{
 const f=capture(true),pet=f.pet();let tape,index;
 f.world.nextRandom=()=>tape[index++];
 f.draw(pet);
 const ordinary=Array.from({length:64},(_,i)=>i===63?32767:i);
 const unusual=[-0,1.25,NaN,Infinity,-3,32768];
 for(tape of [ordinary,unusual]){
  index=0;f.draw(pet,()=>{for(let i=0;i<tape.length;i++)f.world.nextRandom();});
  const received=f.jobs().at(-1).b.draws;
  assert.deepEqual(Array.from(received),tape);
  assert.equal(received.byteLength,tape===ordinary?128:48);
 }
});
test('a posted worker pose publishes its original pixels without a second continuity scan and suppresses invalidated pairs',async()=>{
 const f=capture(true),pet=f.pet(),carrier=f.pet(),backing={};
 pet.ballz.field150=3;pet.frame.field544=new Uint8Array(30);
 f.producer.bind(backing,{});
 const publish=async()=>{f.producer.invalidate(backing,{source:f.bitmap,x:0,y:0,sourceX:0,sourceY:0});await turn();};
 try{
  f.draw(pet);f.draw(pet,bits=>bits[27]=93);
  const [job]=f.jobs();assert.ok(job);
  const original=DataView.prototype.getInt16;let reads=0;
  DataView.prototype.getInt16=function(...args){if(this.byteLength===30)reads++;return original.apply(this,args);};
  try{await publish();}finally{DataView.prototype.getInt16=original;}
  assert.equal(f.headers.length,1);
  const [entry]=f.headers[0].pets;
  assert.equal(entry.key,job.pet+':'+job.sequence);
  assert.deepEqual([entry.erase.under[0],entry.erase.native[0]],[0,93]);

  f.draw(pet);assert.equal(f.jobs().length,2);
  // Another actor carries this pet in a nested draw before publication. The
  // old worker job remains posted but its two observations have been removed.
  f.observe(carrier);f.observe(pet);f.poses.drawn(pet.actor);f.poses.drawn(carrier.actor);
  await publish();assert.equal(f.headers.length,1);
  // A diagnostic consumer may retain a writable snapshot before it becomes
  // the previous half of a later job. Its subsequent move must still be seen.
  f.draw(pet);
  const exposed=f.poses.snapshots(pet.actor).current;
  f.draw(pet);assert.equal(f.jobs().length,3);
  new DataView(exposed.points.buffer).setInt16(0,25,true);
  await publish();assert.equal(f.headers.length,1);
  assert.equal(reads,0,'publication must not reread the coordinates already validated for its posted job');
 }finally{f.producer.unbind(backing);}
});
test('a local fallback header preserves private pose coordinates for the first resumed worker job',async()=>{
 const f=capture(true),pet=f.pet(),backing={};
 pet.ballz.field150=3;pet.frame.field544=new Uint8Array(30);
 f.poses.drawCost=()=>1;f.poses.render=()=>null;
 f.producer.bind(backing,{});
 const publish=async()=>{f.producer.invalidate(backing,{source:f.bitmap,x:0,y:0,sourceX:0,sourceY:0});await turn();};
 try{
  f.draw(pet);f.draw(pet);
  f.hear({k:'unsupported',pet:f.jobs()[0].pet});
  assert.equal(f.draw(pet,bits=>bits[27]=41),true);
  await publish();
  assert.match(f.headers[0].pets[0].key,/^here:/);
  assert.deepEqual([f.headers[0].x,f.headers[0].y,f.headers[0].width,f.headers[0].height],[1,1,2,2]);
  f.wait(2001);
  assert.equal(f.draw(pet,bits=>bits[27]=84),false);
  const original=DataView.prototype.getInt16;let reads=0;
  DataView.prototype.getInt16=function(...args){if(this.byteLength===30)reads++;return original.apply(this,args);};
  try{await publish();}finally{DataView.prototype.getInt16=original;}
  const [resumed]=f.headers[1].pets,job=f.jobs().at(-1);
  assert.equal(resumed.key,job.pet+':'+job.sequence);
  assert.deepEqual([resumed.erase.under[0],resumed.erase.native[0]],[41,84]);
  assert.equal(reads,0,'fallback header geometry must not expose the previous worker pose');
 }finally{f.producer.unbind(backing);}
});
test('a worker adapter retaining the original job cannot reuse a changed pose pair',async()=>{
 const f=capture(),pet=f.pet(),backing={};
 f.producer.bind(backing,{});
 try{
  f.draw(pet);f.draw(pet);
  new DataView(f.jobs()[0].b.points.buffer).setInt16(0,25,true);
  f.producer.invalidate(backing,{source:f.bitmap,x:0,y:0,sourceX:0,sourceY:0});
  await turn();assert.deepEqual(f.headers,[]);
 }finally{f.producer.unbind(backing);}
});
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
