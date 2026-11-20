import {createNativeShellStorage} from '../../web/petz/native-shell-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetState65} from '../../web/petz/native-pet-state65.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {map0To100ToRange} from '../../web/petz/goal-selection.js';

// State65 576070..576b28 with hooked Pet virtuals: order, throw, reflection,
// decay, hit event, drift sway and the uninitialized ground-path floor point.
function fixture({rect={left:100,top:100,right:140,bottom:150},own={x:120,y:120},floorY=300,holder=null,flying=1,shell={}}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
 s.field0={address:0x5b88c0};s.field3d50={field0:{address:0x5bf123}};s.field4b30=77;s.field3c38=holder;s.flag4b88=flying;s.field3e1c=1;s.field4b8c=0;s.field4b90=0;
 const cursor={execution:{field0:{address:0x5bb7e0}}},events=[],floors=[],draws=[];let randoms=[];
 const sh=createNativeShellStorage(heap.registerStaticStorage(new Uint8Array(0x764)));Object.assign(sh.field2ac,{left:0,top:0,right:640,bottom:480});Object.assign(sh,shell);
 const world={...heap.hostServices,global66a338:cursor,global66acf8:{empty:true},global66a820:{field0:{address:0x5b590c}},getShell:()=>sh,
  getNativeState65StackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5),nextRandom:()=>randoms.length?randoms.shift():0,
  invokeNativeState65AreaVirtual:(_area,_t,slot,point)=>{floors.push([point.field0,point.field4]);return floorY;},
  callNativePetManagerVirtual:(_m,slot,phase)=>events.push(['manager',slot,phase]),
  invokeNativeState65Virtual:(a,t,slot,...args)=>{
   const who=a===actor?'own':'other';
   if(slot===0x28)return{...(a===actor?rect:f.otherRect)};
   if(slot===0x318){args[0].field0=args[1]===cursor?f.cursorPoint.x:own.x;args[0].field4=args[1]===cursor?f.cursorPoint.y:own.y;return args[0];}
   if(slot===0x38){draws.push([args[1],args[2]]);return;}
   if(slot===0x21c)return s.field3c38;
   if(slot===0x4a0){args[0].field0=f.mask;return 0;}
   if(slot===0x37c){events.push([who,slot,args[0].field0,args[0].field4,args[1].field0,args[1].field4]);return f.angle;}
   if(slot===0x424){if(f.other){args[0].fieldc=f.other;return 1;}return 0;}
   if(slot===0xe8)return 15;
   if(slot===0xf8){args[0].field0=f.ball.x;args[0].field4=f.ball.y;return args[0];}
   if(slot===0x374)return 33;
   events.push([who,slot,...args.map(x=>x===cursor?'cursor':x===actor?'actor':f.other&&x===f.other?'other':x)]);
   return slot===0x94?f.frames:slot===0x924?0:slot===0x340?0:undefined;
  }};
 const f={heap,actor,s,cursor,sh,events,floors,draws,world,mask:0,angle:20,frames:0,other:null,otherRect:null,ball:{x:0,y:0},cursorPoint:{x:0,y:0},setRandoms:r=>{randoms=[...r];},api:createNativePetState65(world)};
 return f;
}
const slots=(f,who='own')=>f.events.filter(e=>e[0]===who).map(e=>e[1]);
test('entry stores the heading, clears latches and requests +4b30; exit zeroes the drift and releases the holder',()=>{
 const f=fixture();Object.assign(f.s,{flag4b88:1,flag4b89:1,flag4b8a:1,flag214:1,flag384:1});f.api.execute(f.actor,1,1);
 assert.equal(f.s.field4b90,33);assert.deepEqual([f.s.flag4b88,f.s.flag4b89,f.s.flag4b8a,f.s.flag384,f.s.flag214],[0,0,0,0,1]);
 assert.deepEqual(f.events.filter(e=>e[0]==='own').map(e=>e.slice(1)),[[0x3bc],[0x8cc,0x5b1,1,0],[0x8b8,77],[0x41c,'actor',3,0x3c],[0x220,null,0]]);
 assert.deepEqual([f.actor.fudgers['0x1e0'].field74,f.actor.fudgers['0x350'].field74,f.actor.fudgers['0x350'].field10,f.actor.fudgers['0x350'].field8],[0,0,0,2]);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('ground path clamps into the view and floors against the unwritten frame point',()=>{
 const f=fixture({flying:0,rect:{left:-30,top:100,right:10,bottom:150},floorY:120});f.s.field4b8c=9;f.api.execute(f.actor,0,0);
 const poison=0xa5a5a5a5|0;assert.deepEqual(f.floors,[[poison,poison],[poison,poison]]);
 assert.deepEqual(f.events.filter(e=>e[1]===0x2c).map(e=>e[2]),[{field0:0,field4:120,field8:40,fieldc:170}]);assert.equal(f.s.field4b8c,0);
});
test('release while held throws along the drag: half the rounded distance, angle remapped when airborne',()=>{
 const f=fixture({holder:null,shell:{field2f8:130,field2fc:140,field300:100,field304:100}});f.s.field3c38=f.cursor;f.angle=-120;
 f.api.execute(f.actor,0,0);
 assert.deepEqual(f.events.find(e=>e[1]===0x220).slice(2),[null,0]);
 assert.deepEqual(f.events.find(e=>e[1]===0x37c).slice(2),[100,100,130,140]);
 assert.equal(f.s.flag4b8a,1);assert.equal(f.s.field4b90,-map0To100ToRange(20,0,30));
 assert.deepEqual(slots(f).filter(s=>[0x84,0xbc,0x8cc,0x8b8].includes(s)),[0x84,0xbc,0x8cc,0x8cc,0x8b8]);
 assert.equal(f.s.field4b8c,49);
});
test('a fresh press on the pet makes the cursor its holder',()=>{
 const f=fixture({shell:{flag2da:1,flag2db:0}});f.cursorPoint={x:110,y:120};f.s.field4b8c=7;f.api.execute(f.actor,0,0);
 assert.deepEqual(f.events.filter(e=>[0x220,0x84,0x8b8,0x8cc].includes(e[1])).slice(0,5).map(e=>e.slice(1)),[[0x220,'cursor',0],[0x84,2,5],[0x8b8,0x1e4],[0x8cc,0x583,1,2],[0x8cc,0x414,1,0]]);
 assert.equal(f.s.field4b8c,0);
});
test('left wall reflects positive headings, doubles the overshoot and decays speed with sound 0x5b9',()=>{
 const f=fixture({rect:{left:-10,top:100,right:30,bottom:150},own:{x:20,y:120},floorY:50});f.s.field4b90=16;f.s.field4b8c=20;f.frames=0;f.setRandoms([0]);
 f.api.execute(f.actor,0,0);
 assert.equal(f.s.field4b90,-16);const decayed=(20-Math.abs(Math.trunc((50-20)/3)))-3-1;assert.equal(f.s.field4b8c,decayed);
 assert.deepEqual(f.events.filter(e=>e[1]===0x8cc).map(e=>e.slice(2)),[[0x5b9,1,2],[0x5b0,1,0]]);
 assert.equal(f.draws[1][0]-f.draws[0][0],20);
});
test('every third frame a pet hit by model ball15 receives event0x26, and the temporary reference is retired',()=>{
 const f=fixture({floorY:50}),other={execution:{field0:{address:0x5b92d8}}};f.s.field3e1c=3;f.s.field4b8c=5;f.other=other;f.otherRect={left:0,top:0,right:50,bottom:50};f.ball={x:10,y:10};
 f.api.execute(f.actor,0,0);
 assert.deepEqual(f.events.find(e=>e[0]==='other'&&e[1]===0x790).slice(2),[0x26,f.world.global66acf8,'actor']);assert.ok(slots(f).includes(0x54c));
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('drift sways by sin/cos of the heading with magnitude 75 between 20 and 75',()=>{
 const f=fixture({floorY:50});f.s.field4b90=32;f.s.field4b8c=41;f.api.execute(f.actor,0,0);
 const a=Math.PI*0.0078125*32+Math.PI/2,m=75;
 assert.deepEqual([f.actor.fudgers['0x1e0'].field74,f.actor.fudgers['0x350'].field74],[Math.trunc(m*-Math.cos(a)*0.5),Math.trunc(m*Math.sin(a)*0.5)]);
});
test('completed scripts end the goal on a 3% roll, otherwise start flying with 0x1e4 or settle with 0x1e3',()=>{
 const end=fixture({flying:0});end.mask=1;end.setRandoms([8]);end.api.execute(end.actor,0,0);assert.deepEqual(end.events.at(-1),['manager',0x5c,3]);
 const fly=fixture({flying:0});fly.mask=1;fly.setRandoms([40]);fly.s.field4b8c=0;fly.api.execute(fly.actor,0,0);assert.equal(fly.s.flag4b88,1);assert.deepEqual(fly.events.filter(e=>e[1]===0x8b8).map(e=>e[2]),[0x1e3]);
});
test('Pet+8cc (57d620) is a cat no-op without the layered push',()=>{
 const f=fixture();delete f.world.invokeNativeState65Virtual;f.s.field3ac8=1;const api=createNativePetState65(f.world);
 assert.equal(api.invoke(f.actor,f.s.field0,0x8cc,0x583,1,2),undefined);
});

for(const left of[-120,150])test(`State65 ground clamp and flight reflection use canonical viewport left ${left}`,()=>{
 for(const offset of[-10,0,10]){
  const g=fixture({flying:0,rect:{left:left+offset,top:100,right:left+offset+40,bottom:150},floorY:50});
  Object.assign(g.sh.field2ac,{left,right:left+640});g.s.field4b8c=9;g.api.execute(g.actor,0,0);
  assert.deepEqual(g.events.filter(e=>e[1]===0x2c).map(e=>e[2]),[{field0:left+Math.max(offset,0),field4:100,field8:left+Math.max(offset,0)+40,fieldc:150}]);
  assert.equal(g.s.field4b8c,offset<0?0:9);assert.equal(g.heap.stackDiagnostics().frames,0);
  const f=fixture({rect:{left:left+offset,top:100,right:left+offset+40,bottom:150},own:{x:left+offset+20,y:120},floorY:50});
  Object.assign(f.sh.field2ac,{left,right:left+640});f.s.field4b90=16;f.s.field4b8c=20;f.frames=0;f.setRandoms([0]);f.api.execute(f.actor,0,0);
  assert.equal(f.s.field4b90,offset<0?-16:16);
  assert.equal(f.events.filter(e=>e[1]===0x8cc&&e[2]===0x5b9).length,offset<0?1:0);
  if(offset<0)assert.equal(f.draws[1][0]-f.draws[0][0],-2*offset);
  assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
 }
});
