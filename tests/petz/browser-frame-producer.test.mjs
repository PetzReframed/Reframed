import test from 'node:test';
import assert from 'node:assert/strict';
import {createBrowserFrameProducer} from '../../web/petz/browser-frame-producer.js';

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
