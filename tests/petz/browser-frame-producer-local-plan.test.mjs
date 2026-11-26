// Real producer/source publication over tiny byte arrays. Timers and microtasks
// are explicitly driven; only native drawing is replaced with tiny pose outputs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameProducer} from '../../web/petz/browser-frame-producer.js';
import {composeBrowserFramePoses} from '../../web/petz/browser-frame-motion.js';

function controlled(run){
 const original={setTimeout:globalThis.setTimeout,clearTimeout:globalThis.clearTimeout,queueMicrotask:globalThis.queueMicrotask},timers=new Map(),micro=[];let id=0;
 globalThis.setTimeout=(fn,delay)=>{timers.set(++id,{fn,delay});return id;};globalThis.clearTimeout=id=>timers.delete(id);globalThis.queueMicrotask=fn=>micro.push(fn);
 const clock={publish(){assert.equal(micro.length,1);micro.shift()();},local(){const ready=[...timers].filter(([,t])=>t.delay===0);for(const [id,t] of ready){timers.delete(id);t.fn();}},localCount:()=>[...timers.values()].filter(t=>t.delay===0).length};
 try{run(clock,timers);}finally{Object.assign(globalThis,original);}
}
test('replacing bound pose owners keeps one idle sample through unbind and rebind',{concurrency:false},()=>controlled((_clock,timers)=>{
 const producer=createBrowserFrameProducer({publishOnBind:false,now:()=>1000}),backing={},visible={};
 const owners=()=>({world:{},heap:{},surface:{}});
 const pending=()=>[...timers].filter(([,timer])=>timer.delay===2);
 producer.bind(backing,visible);
 try{
  producer.poses(owners());
  assert.equal(pending().length,1);
  const [[original]]=pending();
  producer.poses(owners());
  assert.deepEqual(pending().map(([id])=>id),[original]);
  producer.unbind(backing);assert.equal(pending().length,0);
  producer.bind(backing,visible);assert.equal(pending().length,1);
  const [[id,timer]]=pending();assert.notEqual(id,original);
  timers.delete(id);timer.fn();assert.equal(pending().length,1);
  producer.setFrameRate(20);assert.equal(pending().length,0);
  producer.poses(owners());assert.equal(pending().length,0);
 }finally{producer.unbind(backing);}
}));
function fixture(kinds,readbackContext,withWorker=true,fps=60,transferLocalPoses=false,publishHeader){
 const bytes=n=>new Uint8Array(n),bitmap={},bits=bytes(8*8*3),shell={raw:bytes(8)},posts=[],headers=[],single=[],calls=[],snapshots=[],listeners=[];
 const heap={bytes:v=>v.raw??v,owner:v=>v.raw??v,readPointer:()=>null,resolvePointer(){throw Error('not a pointer');}};
 const surface={bitmapForSurface:()=>bitmap,describeBitmap:()=>({bitsPerPixel:24,width:8,height:8,stride:24,topDown:true}),bitmapPixels:()=>bits};
 const link={live:()=>true,listen:fn=>{listeners.push(fn);return()=>{};},post:m=>posts.push(m),want(){},fail(){throw Error('unexpected failure');}};
 const canvas={width:8,height:8,getContext:()=>readbackContext??{getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})}},markers=[];
 const headerPlanes=[],singlePlanes=[];
 const producer=createBrowserFrameProducer({canvasFor:()=>canvas,now:()=>1000,snapshot:(...a)=>snapshots.push(a),sendPoses:(_v,h,owner,planes)=>{headers.push(h);markers.push(owner);headerPlanes.push(planes);publishHeader?.(h,planes);},sendPose:(_v,p,planes)=>{single.push(p);singlePlanes.push(planes);},transferLocalPoses,poseWorker:withWorker?link:null,publishOnBind:false});
 producer.setFrameRate(fps);
 const capture=producer.motion({});const poses=producer.poses({world:{getShell:()=>shell},heap,surface});poses.setCapturing(true);
 const animals=kinds.map((kind,i)=>({kind,actor:{execution:{field302c:1}},ballz:{raw:bytes(64),field150:1,field10c0:0,field184:{raw:bytes(16)}},frame:{bytes:bytes(0x550),field544:bytes(10)},state:{raw:bytes(0x134)},destination:{raw:bytes(32)},i}));
 // Populate the real private remote.posted map by sending genuine source jobs.
 for(const p of animals)if(p.kind==='remote')for(let i=0;i<2;i++){poses.observe(p.actor,p.ballz,p.frame,{field0:1,field4:1,field8:3,fieldc:3},p.state,p.destination);poses.drawn(p.actor);}
 const capturedActors=poses.drawnActors;
 const currents=new Map(animals.map(p=>[p.actor,{native:Uint8Array.of(3,2,1),under:bytes(3),left:1,top:1,width:1,height:1,ox:0,oy:0,destination:bitmap,local:p.kind==='local'}]));
 Object.assign(poses,{drawCost:()=>1,drawnActors:()=>animals.map(p=>p.actor),continuous:()=>true,sameBitmap:()=>true,captureSpent:()=>0,current:a=>currents.get(a),
  stepArea:()=>({left:1,top:1,width:2,height:2}),
  render:(a,t)=>{calls.push([a,t]);return{left:1,top:1,width:1,height:1,pixels:Uint8Array.of(6,5,4),mask:Uint8Array.of(1)};}});
 const backing={},visible={};producer.bind(backing,visible);producer.invalidate(backing,{source:bitmap,x:0,y:0,sourceX:0,sourceY:0});
 return{producer,capture,backing,visible,canvas,bitmap,animals,headers,single,calls,snapshots,posts,markers,poses,currents,headerPlanes,singlePlanes,capturedActors};
}

test('a display with no matching pet reuses the empty pose plan after checking its drawn actors',{concurrency:false},()=>controlled(clock=>{
 for(const worker of [false,true]){
  const f=fixture(Array(2).fill(worker?'remote':'local'),undefined,worker),plans=[];
  const capture=f.producer.motion({}),take=capture.take,blit={source:f.bitmap,x:0,y:0,sourceX:0,sourceY:0};
  capture.take=(backing,plan,areaOf)=>{plans.push(plan);return take(backing,plan,areaOf);};
  let matches=false,comparisons=0;
  f.poses.sameBitmap=()=>{comparisons++;return matches;};
  try{
   for(let i=0;i<3;i++){f.producer.invalidate(f.backing,blit);clock.publish();}
   assert.equal(comparisons,6);assert.equal(f.snapshots.length,3);assert.deepEqual(f.headers,[]);assert.equal(clock.localCount(),0);
   matches=true;
   for(let i=0;i<2;i++){f.producer.invalidate(f.backing,blit);clock.publish();clock.local();}
   assert.deepEqual(plans.map(p=>p.length),[0,0,0,2,2]);assert.notEqual(plans[3],plans[4]);
   assert.equal(f.headers.length,2);assert.deepEqual(f.headers.map(h=>h.pets.length),[2,2]);
   assert.equal(new Set(plans.slice(0,3)).size,1);assert.ok(Object.isFrozen(plans[0]));
  }finally{f.producer.unbind(f.backing);}
 }
}));

test('ineligible frame publication drains captured pets without copying their draw order',{concurrency:false},()=>controlled(clock=>{
 for(const [withWorker,overBudget] of [[false,false],[true,false],[false,true]]){
  const f=fixture(Array(4).fill(withWorker?'remote':'local'),undefined,withWorker);
  try{
   f.poses.drawnActors=f.capturedActors;
   if(!withWorker)for(const p of f.animals){
    f.poses.observe(p.actor,p.ballz,p.frame,{field0:1,field4:1,field8:3,fieldc:3},p.state,p.destination);
    f.poses.drawn(p.actor);
   }
   if(overBudget)f.poses.drawCost=()=>100;
   else f.producer.setFrameRate(20);
   const first=f.animals[0].actor,iterate=Set.prototype[Symbol.iterator];
   let copied=0;
   Set.prototype[Symbol.iterator]=function(){
    if(this.has(first))copied+=this.size;
    return iterate.call(this);
   };
   try{clock.publish();}finally{Set.prototype[Symbol.iterator]=iterate;}
   assert.equal(f.snapshots.length,1);assert.deepEqual(f.headers,[]);assert.equal(clock.localCount(),0);
   assert.equal(copied,0,'four captured actors can be cleared without constructing a draw-order array');
   f.poses.drawCost=()=>1;f.producer.setFrameRate(60);f.producer.invalidate(f.backing);clock.publish();clock.local();
   assert.equal(f.snapshots.length,2);assert.deepEqual(f.headers,[],'the resumed publication cannot join stale jobs');
   assert.deepEqual(f.poses.drawnActors(),[]);
  }finally{f.producer.unbind(f.backing);}
 }
}));

for(const worker of [false,true])for(const fps of [40,60])
test('a second display receives the pets drawn on its own bitmap: '+(worker?'worker':'local')+' at '+fps+' FPS',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(Array(2).fill(worker?'remote':'local'),undefined,worker,fps),second={},secondBitmap={};
 try{
  f.poses.drawnActors=f.capturedActors;
  if(!worker)for(const p of f.animals){
   f.poses.observe(p.actor,p.ballz,p.frame,{field0:1,field4:1,field8:3,fieldc:3},p.state,p.destination);
   f.poses.drawn(p.actor);
  }
  f.poses.sameBitmap=(destination,source)=>destination===source;
  const secondPet=f.currents.get(f.animals[1].actor);
  secondPet.destination=secondBitmap;
  f.producer.bind(second,{});
  f.producer.invalidate(second,{source:secondBitmap,x:0,y:0,sourceX:0,sourceY:0});
  clock.publish();clock.local();
  assert.equal(f.snapshots.length,2);
  const native=f.animals.map(p=>f.currents.get(p.actor).native);
  assert.equal(f.headers.length,2);
  for(let i=0;i<2;i++){
   assert.equal(f.headers[i].pets.length,1);
   assert.equal(f.headers[i].pets[0].erase.native,native[i]);
  }
  f.producer.invalidate(second);clock.publish();clock.local();
  assert.equal(f.headers.length,2,'neither display replays captures from the preceding update');
 }finally{f.producer.unbind(second);f.producer.unbind(f.backing);}
}));

for(const worker of [false,true])
test('multiple displays share one local pose budget: '+(worker?'worker':'local'),{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local','local'],undefined,worker),second={},secondBitmap={};
 try{
  f.poses.drawCost=()=>20; // Two 60 FPS phases fit for a single pet.
  f.poses.sameBitmap=(destination,source)=>destination===source;
  f.currents.get(f.animals[1].actor).destination=secondBitmap;
  f.producer.bind(second,{});
  f.producer.invalidate(second,{source:secondBitmap,x:0,y:0,sourceX:0,sourceY:0});
  clock.publish();clock.local();
  assert.equal(f.snapshots.length,2);
  assert.equal(f.headers.length,1);
  assert.deepEqual(f.calls.map(([actor])=>actor),[f.animals[0].actor,f.animals[0].actor]);
 }finally{f.producer.unbind(second);f.producer.unbind(f.backing);}
}));

for(const worker of [false,true])test('a superseded local pose timer never labels the next capture as the previous frame '+(worker?'with worker fallback':'on the main path'),{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local'],undefined,worker,40),actor=f.animals[0].actor;
 try{
  f.poses.render=()=>({left:1,top:1,width:1,height:1,pixels:f.currents.get(actor).native.slice(),mask:Uint8Array.of(1)});
  clock.publish();
  const previous=f.snapshots[0][3],old=f.currents.get(actor);
  f.currents.set(actor,{...old,native:Uint8Array.of(9,8,7)});
  f.producer.invalidate(f.backing,{source:f.bitmap,x:0,y:0,sourceX:0,sourceY:0});
  clock.publish();assert.equal(clock.localCount(),2);clock.local();
  const next=f.snapshots[1][3];assert.notEqual(next,previous);
  const pictures=worker?f.single:f.headers.flatMap(h=>h.pets.flatMap(p=>p.poses.map(o=>({...o,frame:h.frame}))));
  assert.deepEqual(pictures.map(p=>[p.frame,...p.pixels]),[[next,9,8,7]]);
 }finally{f.producer.unbind(f.backing);}
}));

test('invalidating one backing preserves another backing’s pending local pose',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local','local'],undefined,false,40),second={},secondBitmap={};
 try{
  f.poses.sameBitmap=(destination,source)=>destination===source;
  f.currents.get(f.animals[1].actor).destination=secondBitmap;
  f.producer.bind(second,{});f.producer.invalidate(second,{source:secondBitmap,x:0,y:0,sourceX:0,sourceY:0});
  clock.publish();
  f.producer.invalidate(f.backing,{source:f.bitmap,x:0,y:0,sourceX:0,sourceY:0});
  clock.local();
  assert.deepEqual(f.calls.map(([actor])=>actor),[f.animals[1].actor]);
  assert.deepEqual(f.headers.map(h=>h.frame),[f.snapshots.find(([backing])=>backing===second)[3]]);
 }finally{f.producer.unbind(second);f.producer.unbind(f.backing);}
}));

test('two displays of the same bitmap claim a remote pose job once',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['remote']),second={};
 try{
  f.producer.bind(second,{});
  f.producer.invalidate(second,{source:f.bitmap,x:0,y:0,sourceX:0,sourceY:0});
  clock.publish();clock.local();
  assert.equal(f.snapshots.length,2);
  assert.equal(f.headers.length,1);
  const job=f.posts.find(m=>m.k==='job');
  assert.equal(f.headers[0].pets[0].key,job.pet+':'+job.sequence);
 }finally{f.producer.unbind(second);f.producer.unbind(f.backing);}
}));

test('mixed moving pet headers bound native and displaced poses without per-pet rectangle pairs',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local','remote','local','remote']);
 try{
  f.currents.get(f.animals[2].actor).left=7;
  f.poses.stepArea=actor=>actor===f.animals[0].actor?{left:-2,top:3,width:5,height:8}:null;
  const native=new Set([...f.currents.values()].map(current=>current.native));
  const iterate=Array.prototype[Symbol.iterator];let pairs=0;
  Array.prototype[Symbol.iterator]=function(){
   if(this.length===2&&native.has(this[0]?.native)&&this[1]?.width!==undefined)pairs++;
   return iterate.call(this);
  };
  try{clock.publish();}finally{Array.prototype[Symbol.iterator]=iterate;}
  const [header]=f.headers;
  assert.deepEqual([header.x,header.y,header.width,header.height],[0,1,8,7]);
  assert.deepEqual(header.pets.map(p=>p.erase.native),f.animals.map(p=>f.currents.get(p.actor).native));
  assert.equal(pairs,0);
 }finally{f.producer.unbind(f.backing);}
}));

for(const worker of [true,false])for(const visible of [true,false])
test(`opposite offscreen pets bound readback to visible pixels: ${worker?'worker':'local'}, ${visible?'with':'without'} visible pet`,{concurrency:false},()=>controlled(clock=>{
 const reads=[],context={getImageData(x,y,w,h){
  reads.push([x,y,w,h]);const data=new Uint8ClampedArray(w*h*4);
  for(let i=0;i<data.length;i+=4)data.set([1,2,3,255],i);
  return {data};
 }};
 const outside=worker?'remote':'local',f=fixture(visible?[outside,'local',outside]:[outside,outside],context,worker);
 try{
  for(const [animal,offset] of [[f.animals[0],-12],[f.animals.at(-1),12]]){
   Object.assign(f.currents.get(animal.actor),{ox:offset,oy:offset});
  }
  let underlayReads=0;
  if(worker&&!visible)for(const current of f.currents.values()){
   const under=current.under;
   Object.defineProperty(current,'under',{get(){underlayReads++;return under;}});
  }
  const jobs=f.posts.filter(m=>m.k==='job');
  if(worker)assert.equal(jobs.length,2);
  clock.publish();clock.local();
  assert.equal(f.snapshots.length,1);
  assert.deepEqual(reads,visible?[[1,1,worker?2:1,worker?2:1]]:[]);
  assert.equal(f.headers.length,Number(visible));
  if(!worker&&!visible)assert.equal(f.calls.length,0,'wholly offscreen start and end poses need no local draws');
  assert.equal(underlayReads,0,'an empty worker header needs no pet underlays');
  if(visible){
   assert.deepEqual(f.headers[0].pets.map(p=>[p.erase.x,p.erase.y]),[[-11,-11],[1,1],[13,13]]);
   if(worker){
    assert.equal(f.headers[0].pets[0].key,jobs[0].pet+':'+jobs[0].sequence);
    assert.equal(f.headers[0].pets[2].key,jobs[1].pet+':'+jobs[1].sequence);
   }else{
    const header=f.headers[0];
    for(const phase of [1/3,2/3])assert.deepEqual([...composeBrowserFramePoses(header,phase)],[4,5,6,255]);
    assert.deepEqual(f.calls.map(([actor,t])=>[f.animals.findIndex(p=>p.actor===actor),t]),[[1,1/3],[1,2/3]]);
    assert.deepEqual(header.pets.map(p=>p.poses.length),[0,2,0]);
   }
  }
 }finally{f.producer.unbind(f.backing);}
}));

test('a visible worker pose skips local fallback draws for wholly offscreen pets',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local','remote','local']);
 try{
  const [left,,right]=f.animals.map(p=>p.actor);
  f.currents.get(left).ox=-12;f.currents.get(right).ox=12;
  const jobs=f.posts.filter(m=>m.k==='job');assert.equal(jobs.length,1);
  clock.publish();
  const timerCount=clock.localCount();clock.local();
  const header=f.headers[0];
  assert.deepEqual(header.pets.map(p=>p.erase.x),[-11,1,13]);
  assert.equal(header.pets[1].key,jobs[0].pet+':'+jobs[0].sequence);
  assert.equal(f.calls.length,0);
  assert.equal(timerCount,0);assert.deepEqual(f.single,[]);
  // Both offscreen native rectangles remain in place. The left pet's
  // movement crosses the view; the right one's extent cannot be proven.
  f.poses.stepArea=actor=>actor===left?{left:1,top:1,width:16,height:1}:null;
  f.producer.invalidate(f.backing);clock.publish();clock.local();
  assert.deepEqual(f.calls,[[left,1/3],[left,2/3],[right,1/3],[right,2/3]]);
  assert.equal(f.single.length,4);
 }finally{f.producer.unbind(f.backing);}
}));

test('a local pet can cross the visible canvas while its native rectangle is offscreen',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local'],undefined,false);
 try{
  f.currents.get(f.animals[0].actor).left=-3;
  f.poses.stepArea=()=>({left:-3,top:1,width:14,height:1});
  clock.publish();clock.local();
  assert.equal(f.calls.length,2);
  assert.deepEqual(f.headers.map(h=>[h.x,h.y,h.width,h.height]),[[1,1,1,1]]);
 }finally{f.producer.unbind(f.backing);}
}));

test('a mixed local pose frame still draws an offscreen pet with an unknown movement envelope',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local','local'],undefined,false);
 try{
  const second=f.animals[1].actor;
  f.currents.get(second).left=10;f.poses.stepArea=()=>null;
  clock.publish();clock.local();
  assert.deepEqual(f.calls.map(([actor])=>actor),[f.animals[0].actor,f.animals[0].actor,second,second]);
  assert.deepEqual(f.headers[0].pets.map(p=>p.poses.length),[2,2]);
 }finally{f.producer.unbind(f.backing);}
}));

test('opposite offscreen step endpoints preserve their crossing worker envelope',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local','remote']);
 try{
  f.currents.get(f.animals[0].actor).left=-3;
  f.poses.stepArea=()=>({left:-3,top:4,width:14,height:1});
  Object.assign(f.currents.get(f.animals[1].actor),{ox:12,oy:12});
  clock.publish();
  const [h]=f.headers;
  assert.deepEqual([h.x,h.y,h.width,h.height],[0,4,8,1]);
  assert.equal(h.pets.length,2);
 }finally{f.producer.unbind(f.backing);}
}));

test('a posted pose still publishes when local rendering has no budget',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local','remote']);
 try{
  f.poses.drawCost=()=>100;
  clock.publish();clock.local();
  const job=f.posts.find(message=>message.k==='job');
  assert.deepEqual(f.headers[0].pets.map(pet=>pet.key),[job.pet+':'+job.sequence]);
  assert.deepEqual(f.calls,[]);assert.deepEqual(f.single,[]);
 }finally{f.producer.unbind(f.backing);}
}));

test('local publication stops drawing a pet after its first missing phase',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local','local'],undefined,false,60,true);
 try{
  const actors=f.animals.map(p=>p.actor),attempts=[],render=f.poses.render;
  f.poses.render=(actor,t,owned)=>{
   const index=actors.indexOf(actor);attempts.push([index,t]);
   if(index===0&&t===1/3)return null;
   const output=render(actor,t);owned.push(output.pixels.buffer,output.mask.buffer);return output;
  };
  clock.publish();clock.local();
  assert.deepEqual(attempts,[[0,1/3],[1,1/3],[1,2/3]]);
  assert.equal(f.snapshots.length,1);
  assert.deepEqual(f.headers[0].pets.map(p=>p.erase.native),[f.currents.get(actors[1]).native]);
  assert.deepEqual(f.headerPlanes[0],f.headers[0].pets[0].poses.flatMap(p=>[p.pixels.buffer,p.mask.buffer]));
 }finally{f.producer.unbind(f.backing);}
}));

test('game worker offers only completed local pose planes in either delivery order',{concurrency:false},()=>controlled(clock=>{
 for(const mixed of [false,true]){
  const f=fixture(mixed?['local','remote']:['local','local'],undefined,mixed,60,true);
  try{
   const render=f.poses.render;
   f.poses.render=(actor,t,owned)=>{
    if(!mixed&&actor===f.animals[1].actor&&t===2/3)return null;
    const output=render(actor,t);owned.push(output.pixels.buffer,output.mask.buffer);return output;
   };
   clock.publish();clock.local();
   const header=f.headers[0],phases=mixed?f.single:header.pets[0].poses;
   assert.equal(phases.length,2);
   const planes=mixed?f.singlePlanes.flat():f.headerPlanes[0];
   assert.equal(planes.length,4);
   for(let i=0;i<phases.length;i++){
    assert.equal(planes[i*2]===phases[i].pixels.buffer,true);
    assert.equal(planes[i*2+1]===phases[i].mask.buffer,true);
   }
   if(!mixed){assert.equal(header.pets.length,1);assert.equal(f.calls.length,3,'the incomplete second pet rendered only one phase');}
  }finally{f.producer.unbind(f.backing);}
 }
}));

test('local readback bounds include completed pets without revisiting the published list',{concurrency:false},()=>controlled(clock=>{
 const reads=[],context={getImageData(x,y,w,h){reads.push([x,y,w,h]);return{data:new Uint8ClampedArray(w*h*4)};}};
 const f=fixture(['local','local','local'],context,false,60,true);
 const iterate=Array.prototype[Symbol.iterator];
 let visits=0;
 try{
  const [first,partial,last]=f.animals.map(p=>p.actor);
  Object.assign(f.currents.get(first),{left:-3,top:2,width:4});
  Object.assign(f.currents.get(partial),{left:7,top:7});
  Object.assign(f.currents.get(last),{left:15,top:4});
  f.poses.stepArea=()=>({left:15,top:4,width:1,height:1});
  const render=f.poses.render;
  f.poses.render=(actor,t,owned)=>{
   if(actor===partial&&t===2/3)return null;
   const out=render(actor,t);owned.push(out.pixels.buffer,out.mask.buffer);
   return {...out,left:actor===partial?7:t===1/3?1:2,top:actor===partial?7:3};
  };
  clock.publish();
  const firstErase=f.currents.get(first).native;
  Array.prototype[Symbol.iterator]=function(){if(this[0]?.erase?.native===firstErase)visits+=this.length;return iterate.call(this);};
  try{clock.local();}finally{Array.prototype[Symbol.iterator]=iterate;}
  assert.deepEqual(reads,[[0,2,3,2]]);
  const header=f.headers[0];assert.deepEqual(header.pets.map(p=>p.erase.native),[f.currents.get(first).native,f.currents.get(last).native]);
  assert.deepEqual(header.pets.map(p=>p.poses.length),[2,0]);assert.equal(f.headerPlanes[0].length,4);
  assert.equal(visits,0,'completed pet records are already bounded at acceptance');
 }finally{f.producer.unbind(f.backing);}
}));

test('local readback bounds use the final backing size after a drawing callback resizes it',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local'],undefined,false,60),render=f.poses.render;
 try{
  f.poses.render=(actor,t)=>{
   if(t===2/3)f.canvas.width=12;
   return {...render(actor,t),left:t===1/3?10:3};
  };
  clock.publish();clock.local();
  assert.deepEqual(f.headers.map(({x,y,width,height})=>[x,y,width,height]),[[1,1,10,1]]);
 }finally{f.producer.unbind(f.backing);}
}));

test('a failed worker header publication leaves both pets available for the next update',{concurrency:false},()=>controlled(clock=>{
 let fail=true,received;
 const f=fixture(['local','local'],undefined,false,60,true,(header,planes)=>{
  received=structuredClone(fail?{...header,bad:()=>{}}:header,{transfer:planes});
 });
 try{
  const render=f.poses.render;
  f.poses.render=(actor,t,owned)=>{
   const output=render(actor,t);owned.push(output.pixels.buffer,output.mask.buffer);return output;
  };
  clock.publish();assert.throws(()=>clock.local(),{name:'DataCloneError'});
  assert.deepEqual(f.headerPlanes[0].map(b=>b.byteLength),[3,1,3,1,3,1,3,1]);
  fail=false;
  f.producer.invalidate(f.backing,{source:f.bitmap,x:0,y:0,sourceX:0,sourceY:0});
  clock.publish();clock.local();
  assert.ok(received.frame>f.headers[0].frame);assert.equal(received.pets.length,2);
  assert.deepEqual(f.headerPlanes[1].map(b=>b.byteLength),Array(8).fill(0));
  assert.deepEqual(f.headerPlanes[0].map(b=>b.byteLength),[3,1,3,1,3,1,3,1]);
  for(let i=0;i<2;i++){
   const current=f.currents.get(f.animals[i].actor);
   assert.equal(f.headers[0].pets[i].erase.native===current.native,true);
   assert.equal(f.headers[1].pets[i].erase.under===current.under,true);
   assert.deepEqual([...current.native],[3,2,1]);assert.deepEqual([...current.under],[0,0,0]);
   for(const phase of received.pets[i].poses){assert.deepEqual([...phase.pixels],[6,5,4]);assert.deepEqual([...phase.mask],[1]);}
  }
 }finally{f.producer.unbind(f.backing);}
}));

for(const worker of [false,true]){
 const mode=worker?'worker':'local';
 for(const fps of [40,60])test('visible pets keep their local draw budget after an offscreen pet: '+mode+' '+fps+' FPS',{concurrency:false},()=>controlled(clock=>{
  for(const envelope of ['outside','crossing','unknown']){
   const f=fixture(worker?['local','local','remote']:['local','local'],undefined,worker,fps);
   try{
    const [first,second]=f.animals.map(p=>p.actor);
    f.currents.get(first).left=-12;
    f.poses.stepArea=()=>envelope==='unknown'?null:{left:-12,top:1,width:envelope==='outside'?2:16,height:1};
    f.poses.drawCost=()=>fps===40?40:20;clock.publish();clock.local();
    const chosen=envelope==='outside'?second:first;
    assert.deepEqual(f.calls,fps===40?[[chosen,1/2]]:[[chosen,1/3],[chosen,2/3]],envelope);
    if(worker){
     const job=f.posts.find(m=>m.k==='job');
     assert.equal(f.headers[0].pets.at(-1).key,job.pet+':'+job.sequence);
    }
   }finally{f.producer.unbind(f.backing);}
  }
 }));
 test('two crops of one bitmap keep local poses for their visible displays: '+mode,{concurrency:false},()=>controlled(clock=>{
  const f=fixture(['local','local'],undefined,worker),secondBacking={};
  try{
   const [right,left]=f.animals.map(p=>p.actor);
   f.currents.get(right).ox=12;
   f.poses.drawCost=()=>10;
   f.producer.bind(secondBacking,{});
   f.producer.invalidate(secondBacking,{source:f.bitmap,x:-12,y:0,sourceX:0,sourceY:0});
   clock.publish();clock.local();
   assert.deepEqual(f.calls,[[left,1/3],[left,2/3],[right,1/3],[right,2/3]]);
   assert.equal(f.headers.length,2);
   for(const [i,actor] of [left,right].entries()){
    const visible=f.headers[i].pets.find(p=>p.erase.native===f.currents.get(actor).native);
    assert.equal(visible.erase.x,1);
    if(worker)assert.deepEqual(f.single.filter(p=>p.frame===f.headers[i].frame).map(p=>p.key),[visible.key,visible.key]);
    else assert.deepEqual(visible.poses.map(p=>p.t),[1/3,2/3]);
   }
  }finally{f.producer.unbind(secondBacking);f.producer.unbind(f.backing);}
 }));
}

test('two crops of one bitmap reserve a remote reply key for the visible display',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['remote','local']),other={};
 try{
  f.currents.get(f.animals[0].actor).ox=12;
  f.producer.bind(other,{});
  f.producer.invalidate(other,{source:f.bitmap,x:-12,y:0,sourceX:0,sourceY:0});
  clock.publish();clock.local();
  const jobs=f.posts.filter(p=>p.k==='job');assert.equal(jobs.length,1);
  const key=jobs[0].pet+':'+jobs[0].sequence;
  assert.deepEqual(f.headers.map(h=>h.pets.map(p=>p.erase.x)),[[13,1],[1]]);
  assert.equal(f.headers[0].pets[0].key,undefined);
  assert.equal(f.headers[1].pets[0].key,key);
 }finally{f.producer.unbind(other);f.producer.unbind(f.backing);}
}));

test('local pose planning stops actor lookups when the draw budget is full',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local','local','local','local'],undefined,false);
 try{
  const actors=f.animals.map(p=>p.actor),lookups=[],checked=[];
  f.poses.drawCost=()=>20; // 44 ms available, two phases at 20 ms each.
  f.poses.continuous=actor=>{checked.push(actors.indexOf(actor));return true;};
  f.poses.current=actor=>{lookups.push(actors.indexOf(actor));return f.currents.get(actor);};
  f.currents.get(actors[0]).native=null;
  clock.publish();clock.local();
  assert.equal(f.headers[0].pets.length,1);
  assert.deepEqual(f.calls.map(([actor,t])=>[actors.indexOf(actor),t]),[[1,1/3],[1,2/3]]);
  assert.deepEqual(lookups,[0,1]);
  assert.deepEqual(checked,[0,1]);
 }finally{f.producer.unbind(f.backing);}
}));

test('the producer offers transfer only for fresh offscreen pose readbacks', {concurrency:false},()=>controlled(clock=>{
 const original=Object.getOwnPropertyDescriptor(globalThis,'OffscreenCanvasRenderingContext2D');
 class Offscreen2D{getImageData(_x,_y,w,h){return {data:new Uint8ClampedArray(w*h*4)};}}
 Object.defineProperty(globalThis,'OffscreenCanvasRenderingContext2D',{configurable:true,value:Offscreen2D});
 try{
  const native=new Offscreen2D(),retained=new Uint8ClampedArray(256);
  const adapter={getImageData:()=>({data:retained})},overridden=Object.assign(new Offscreen2D(),adapter);
  for(const context of [native,adapter,overridden]){
   const f=fixture(['remote'],context);
   try{clock.publish();assert.equal(f.headers.length,1);
    assert.equal(f.markers[0],context===native?f.headers[0].base.buffer:undefined);
   }finally{f.producer.unbind(f.backing);}
  }
 }finally{if(original)Object.defineProperty(globalThis,'OffscreenCanvasRenderingContext2D',original);else delete globalThis.OffscreenCanvasRenderingContext2D;}
}));

test('40 and 60 target rates share one mixed-actor frame budget across their local pose phases',{concurrency:false},()=>controlled(clock=>{
 for(const [fps,phases,localActors] of [[40,[1/2],[0,2]],[60,[1/3,2/3],[0]]]){
  let reads=0;
  const context={getImageData(_x,_y,w,h){reads++;return {data:new Uint8ClampedArray(w*h*4)};}};
  const f=fixture(['local','remote','local'],context,true,fps);
  try{
   f.poses.drawCost=()=>20;
   clock.publish();clock.local();
   assert.equal(f.snapshots.length,1);
   assert.equal(f.headers.length,1);
   assert.equal(reads,1);
   const jobs=f.posts.filter(message=>message.k==='job');
   assert.equal(jobs.length,1);assert.deepEqual(jobs[0].phases,phases);
   const header=f.headers[0],keys=header.pets.map(p=>p.key);
   assert.equal(keys.length,1+localActors.length);
   assert.equal(keys[1],jobs[0].pet+':'+jobs[0].sequence);
   const draws=f.calls.map(([actor,t])=>[f.animals.findIndex(p=>p.actor===actor),t]);
   assert.deepEqual(draws,localActors.flatMap(i=>phases.map(t=>[i,t])));
   assert.deepEqual(f.single.map(p=>[p.frame,p.key,p.t]),keys.filter(key=>key.startsWith('here:')).flatMap(key=>phases.map(t=>[header.frame,key,t])));
  }finally{f.producer.unbind(f.backing);}
 }
}));
test('mixed planning checks later worker jobs after the local draw budget fills',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local','local','remote','local','remote']);
 try{
  const read=[],actors=f.animals.map(p=>p.actor);
  f.poses.drawCost=()=>20;
  f.poses.current=actor=>{read.push(actors.indexOf(actor));return f.currents.get(actor);};
  clock.publish();clock.local();
  const jobs=f.posts.filter(p=>p.k==='job');
  assert.equal(jobs.length,2);
  assert.deepEqual(f.headers[0].pets.slice(1).map(p=>p.key),jobs.map(p=>p.pet+':'+p.sequence));
  assert.equal(f.headers[0].pets.length,3);
  assert.deepEqual(f.calls.map(([actor,t])=>[actors.indexOf(actor),t]),[[0,1/3],[0,2/3]]);
  assert.deepEqual(read,[0,2,4]);
 }finally{f.producer.unbind(f.backing);}
}));

test('mixed pose publication keeps the native front pet visible where both phases paint',{concurrency:false},()=>controlled(clock=>{
 const bgr=values=>Uint8Array.from(values.flatMap(v=>[v,v,v]));
 const rgba=values=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255]));
 const context={getImageData(x,y,w,h){
  const values=Array.from({length:w*h},(_,i)=>{
   const px=x+i%w,py=y+Math.floor(i/w);
   return py===1&&px===1?40:py===1&&px===3?80:10;
  });
  return {data:rgba(values)};
 }};
 const f=fixture(['local','remote'],context,true,40);
 try{
  const [rear,front]=f.animals;
  Object.assign(f.currents.get(rear.actor),{left:1,width:2,under:bgr([10,10]),native:bgr([40,10])});
  Object.assign(f.currents.get(front.actor),{left:2,width:2,under:bgr([10,10]),native:bgr([10,80])});
  const pose=value=>({left:2,top:1,width:1,height:1,pixels:bgr([value]),mask:Uint8Array.of(1)});
  f.poses.render=actor=>{assert.equal(actor,rear.actor);return pose(40);};
  clock.publish();clock.local();
  const header=f.headers[0],job=f.posts.find(m=>m.k==='job');
  assert.equal(header.pets.length,2);assert.equal(f.single.length,1);
  const remoteKey=job.pet+':'+job.sequence;
  const replies=new Map([[remoteKey,{...pose(80),t:1/2}],[f.single[0].key,f.single[0]]]);
  for(const pet of header.pets){
   const reply=replies.get(pet.key);
   pet.poses.push({...reply,x:reply.left+pet.dx,y:reply.top+pet.dy});
  }
  assert.deepEqual([...header.base.slice(0,12)],[...rgba([40,10,80])]);
  const pixels=composeBrowserFramePoses(header,1/2);
  assert.deepEqual([...pixels.slice(0,12)],[...rgba([10,80,10])],'the second native pet is in front at the shared pixel');
 }finally{f.producer.unbind(f.backing);}
}));

function observePlan(clock){
 const map=Array.prototype.map;let discarded=0,plan;
 Array.prototype.map=function(...args){
  const result=Reflect.apply(map,this,args);
  if(this.length&&this.every(p=>p&&Object.hasOwn(p,'actor')&&Object.hasOwn(p,'job')&&Object.hasOwn(p,'width'))){
   plan=this;
   for(const p of result)if(p&&Object.hasOwn(p,'actor')&&Object.hasOwn(p,'key')&&p.job)discarded++;
  }
  return result;
 };
 try{clock.publish();}finally{Array.prototype.map=map;}
 return{discarded,plan};
}

test('pose plans directly provide the padded motion exclusion for every pet',{concurrency:false},()=>controlled(clock=>{
 for(const withWorker of [false,true]){
  const f=fixture(withWorker?['remote','local']:['local','local'],undefined,withWorker);
  const capture=f.capture,take=capture.take;
  let exclusions=0;
  capture.take=(backing,plans,project)=>{
   for(const plan of plans){
    const {current,dx,dy,x,y,width,height}=plan;
    assert.equal(project,undefined);
    assert.equal(Object.hasOwn(plan,'area'),false);
    assert.deepEqual([x,y,width,height],[current.left+dx-24,current.top+dy-24,current.width+48,current.height+48]);
    exclusions++;
   }
   return take(backing,plans,project);
  };
  try{
   clock.publish();clock.local();assert.equal(exclusions,2);
   assert.equal(f.snapshots[0][2],null);
   const {pets}=f.headers[0];assert.equal(pets.length,2);
   for(let i=0;i<pets.length;i++)assert.equal(pets[i].erase.native,f.currents.get(f.animals[i].actor).native);
  }finally{f.producer.unbind(f.backing);}
 }
}));

test('all-remote headers do not create discarded local-plan copies or local timers',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['remote','remote']);try{
  const observed=observePlan(clock);assert.equal(f.headers.length,1);assert.equal(f.snapshots.length,1);assert.equal(f.posts.filter(p=>p.k==='job').length,2);
  assert.equal(clock.localCount(),0);assert.deepEqual(f.calls,[]);assert.equal(f.headers[0].pets.length,2);
  assert.equal(observed.discarded,0,'remote plans never need temporary keyed local copies');
 }finally{f.producer.unbind(f.backing);}
}));

test('mixed headers copy only local plans and retain their order, actor and key snapshots',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local','remote','local']);try{
  const observed=observePlan(clock),header=f.headers[0],localPets=header.pets.filter(p=>p.key.startsWith('here:')),keys=localPets.map(p=>p.key),actors=[f.animals[0].actor,f.animals[2].actor];
  assert.equal(clock.localCount(),1);assert.equal(header.pets.length,3);assert.equal(localPets.length,2);
  // The deferred local records must not borrow mutable planning/header rows.
  for(const p of observed.plan){p.actor={replacement:true};p.key='changed';}for(const p of header.pets)p.key='changed';
  clock.local();assert.deepEqual(f.calls,actors.flatMap(a=>[[a,1/3],[a,2/3]]));
  assert.deepEqual(f.single.map(p=>p.key),[keys[0],keys[0],keys[1],keys[1]]);assert.deepEqual(f.single.map(p=>[...p.pixels]),Array(4).fill([6,5,4]));
  assert.equal(observed.discarded,0,'only the remote entry is omitted from local copies');
 }finally{f.producer.unbind(f.backing);}
}));

for(const change of ['unbind','phase'])test(`a header callback changing ${change} retires local poses before scheduling`,{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['remote','local'],undefined,true,60,false,()=>{
  if(change==='phase')f.producer.setFrameRate(40);
  else f.producer.unbind(f.backing);
 });
 try{
  clock.publish();
  assert.equal(f.headers.length,1);
  assert.equal(clock.localCount(),0);
  clock.local();
  assert.deepEqual(f.calls,[]);
  assert.deepEqual(f.single,[]);
 }finally{f.producer.unbind(f.backing);}
}));

test('a rate change during main-thread interpolation discards the unfinished pose',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['local'],undefined,false),render=f.poses.render;
 f.poses.render=(...args)=>{
  const pixels=render(...args);
  f.producer.setFrameRate(40);
  return pixels;
 };
 try{
  clock.publish();clock.local();
  assert.deepEqual(f.calls,[[f.animals[0].actor,1/3]]);
  assert.equal(f.headers.length,0);
 }finally{f.producer.unbind(f.backing);}
}));

test('changing presentation rate inside a deferred pose draw suppresses the old reply',{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['remote','local']);
 const render=f.poses.render;
 f.poses.render=(...args)=>{
  const pixels=render(...args);
  f.producer.setFrameRate(40);
  return pixels;
 };
 try{
  clock.publish();clock.local();
  assert.deepEqual(f.calls,[[f.animals[1].actor,1/3]]);
  assert.deepEqual(f.single,[]);
 }finally{f.producer.unbind(f.backing);}
}));

for(const change of ['unbind','phase'])test(`deferred local plans remain cancelled after ${change}`,{concurrency:false},()=>controlled(clock=>{
 const f=fixture(['remote','local']);try{
  clock.publish();assert.equal(clock.localCount(),1);
  if(change==='unbind'){f.producer.unbind(f.backing);f.producer.bind(f.backing,f.visible);}else f.producer.setFrameRate(40);
  clock.local();assert.deepEqual(f.calls,[]);assert.deepEqual(f.single,[]);assert.equal(f.headers.length,1);
 }finally{f.producer.unbind(f.backing);}
}));
