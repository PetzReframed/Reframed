import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeToyModuleEventSound,isNativeToyModuleEventSoundTable} from '../../web/petz/native-toy-module-event-sound.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';

// Stub receivers record each virtual; +2a4 records [frame offset, id, loop, volume, pan, frequency].
function fixture(container,{rolls=[],type=0,speed=0}={}){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],frames=[];
 const actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x3cb4),'alpo'),table=Object.freeze({module:{container},rva:0x24e4});actor.execution.field0=table;
 const area={field0:{address:0x7100}},queue=[...rolls];
 const world={...heap.hostServices,global66a820:area,
  getNativeAlpoEventSoundStackBytes:(_a,size)=>{const bytes=new Uint8Array(size);frames.push(bytes);events.push(['frame',size]);return bytes;},
  nextRandom:()=>{events.push(['rand']);return queue.shift()??0;},
  invokeNativeAlpoEventSoundAreaVirtual:(a,t,slot,point)=>{assert.equal(a,area);assert.equal(t,area.field0);events.push(['area',slot,point.field0,point.field4]);return type;}};
 const invoke=(a,t,slot,...args)=>{assert.equal(a,actor);assert.equal(t,table);
  if(slot===0x2a4){const [out,...rest]=args,offset=heap.bytes(out).byteOffset-frames.at(-1).byteOffset;events.push(['sound',offset,...rest]);return out;}
  if(slot===0x34){args[0].field0=11;args[0].field4=22;events.push(['point']);return args[0];}
  if(slot===0x27c){events.push(['speed']);return speed;}
  events.push(['virtual',slot]);
 };
 return{heap,world,actor,table,events,api:createNativeToyModuleEventSound(world,invoke)};
}
test('module +2a8 bodies select by container; Fish Bone and Yarn Ball publish the 4a8ce0 thunk',()=>{
 for(const name of ['Milk Bottle','Bone','Rubber Star Ball','Hair Ball','Stick','Driftwood','Fish Bone','Yarn Ball'])assert.equal(isNativeToyModuleEventSoundTable({module:{container:`Toyz/${name}.toy`}}),true);
 assert.equal(isNativeToyModuleEventSoundTable({module:{container:'Toyz/Catz Plush.toy'}}),false);
 assert.equal(isNativeToyModuleEventSoundTable({address:0x5b3c18}),false);
});
test('Stick event0 pick-up plays rand%4+4 from its own list at frame 0x1c',()=>{
 for(const container of ['Toyz/Stick.toy','Toyz/Driftwood.toy']){
  const f=fixture(container,{rolls:[4*7]});f.api.handle(f.actor,f.table,0,-1);
  assert.deepEqual(f.events,[['frame',0x30],['rand'],['sound',0x1c,7,0,100,0,0]]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('Stick events1/4 surface first, then play rand%4 on area type3 or speed above 10 only',()=>{
 const water=fixture('Toyz/Stick.toy',{type:3,rolls:[4*6]});water.api.handle(water.actor,water.table,1,-1);
 assert.deepEqual(water.events,[['frame',0x30],['virtual',0x2ac],['point'],['area',0xb8,11,22],['rand'],['sound',8,2,0,100,0,0]]);
 const fast=fixture('Toyz/Stick.toy',{type:0,speed:10.5,rolls:[4*3]});fast.api.handle(fast.actor,fast.table,4,-1);
 assert.deepEqual(fast.events.slice(1),[['virtual',0x2ac],['point'],['area',0xb8,11,22],['speed'],['rand'],['sound',8,3,0,100,0,0]]);
 for(const speed of [10,9,Number.NaN]){const slow=fixture('Toyz/Stick.toy',{type:1,speed});slow.api.handle(slow.actor,slow.table,1,-1);
  assert.deepEqual(slow.events.slice(1),[['virtual',0x2ac],['point'],['area',0xb8,11,22],['speed']]);assert.equal(slow.heap.stackDiagnostics().frames,0);}
});
test('Milk, Bone, Rubber Star and Hair Ball module sounds keep their original ids and frame offsets',()=>{
 const run=(container,event,rolls)=>{const f=fixture(container,{rolls});f.api.handle(f.actor,f.table,event,-1);return f.events;};
 assert.deepEqual(run('Toyz/Milk Bottle.toy',0,[4*5]),[['frame',0x3c],['rand'],['sound',0x14,2,0,100,0,0]]);
 assert.deepEqual(run('Toyz/Milk Bottle.toy',4,[4*5]),[['frame',0x3c],['virtual',0x2ac],['rand'],['sound',0,5,0,100,0,0]]);
 assert.deepEqual(run('Toyz/Milk Bottle.toy',5,[]),[['frame',0x3c],['sound',0x28,6,0,100,0,0]]);
 assert.deepEqual(run('Toyz/Bone.toy',2,[4*14]),[['frame',0x14],['rand'],['sound',0,1,0,100,0,0]]);
 assert.deepEqual(run('Toyz/Rubber Star Ball.toy',1,[]),[['frame',0x14],['virtual',0x2ac],['sound',0,0,0,100,0,0]]);
 assert.deepEqual(run('Toyz/Hair Ball.toy',0,[4*3]),[['frame',0x28],['rand'],['sound',0x14,3,0,100,0,0]]);
 assert.deepEqual(run('Toyz/Hair Ball.toy',4,[4*3]),[['frame',0x28],['virtual',0x2ac],['rand'],['sound',0,1,0,100,0,0]]);
});
test('other events forward to the shared 4a8ce0 body inside the module frame',()=>{
 for(const [container,event] of [['Toyz/Milk Bottle.toy',2],['Toyz/Milk Bottle.toy',-1],['Toyz/Bone.toy',0],['Toyz/Rubber Star Ball.toy',0],['Toyz/Hair Ball.toy',2],['Toyz/Stick.toy',5],['Toyz/Fish Bone.toy',2],['Toyz/Chewy Sneaker.toy',2],['Toyz/Leprechaun.toy',1],['Toyz/Green Flying Disk.toy',5],['Toyz/Beach Ball.toy',3]]){
  const f=fixture(container);assert.throws(()=>f.api.handle(f.actor,f.table,event,-1),/loader byte66a0c0/);
 }
 const f=fixture('Toyz/Catz Plush.toy');assert.throws(()=>f.api.handle(f.actor,f.table,1,-1),/verified module table/);
});
test('standard ball bodies: Tennis/Duo reuse Star, Jingle and Soccer play their own rolls, Circus forwards',()=>{
 const run=(container,event,rolls)=>{const f=fixture(container,{rolls});f.api.handle(f.actor,f.table,event,-1);return f.events;};
 for(const name of ['Tennis Ball','Rubber Duo Ball'])assert.deepEqual(run(`Toyz/${name}.toy`,4,[]),[['frame',0x14],['virtual',0x2ac],['sound',0,0,0,100,0,0]]);
 assert.deepEqual(run('Toyz/Jingle Ball.toy',1,[4*7]),[['frame',0x28],['virtual',0x2ac],['rand'],['sound',0x14,5,0,100,0,0]]);
 assert.deepEqual(run('Toyz/Jingle Ball.toy',5,[4*7]),[['frame',0x28],['rand'],['sound',0x14,5,0,100,0,0]]);
 assert.deepEqual(run('Toyz/Jingle Ball.toy',4,[4*7]),[['frame',0x28],['rand'],['sound',0,1,0,100,0,0]]);
 assert.deepEqual(run('Toyz/Soccer Ball.toy',2,[4*3]),[['frame',0x28],['rand'],['sound',0x14,1,0,100,0,0]]);
 assert.deepEqual(run('Toyz/Soccer Ball.toy',1,[4*3]),[['frame',0x28],['virtual',0x2ac],['rand'],['sound',0,3,0,100,0,0]]);
 for(const [container,event] of [['Toyz/Jingle Ball.toy',0],['Toyz/Soccer Ball.toy',3],['Toyz/Red And Yellow Circus Ball.toy',1],['Toyz/Striped Circus Ball.toy',4]]){
  const f=fixture(container);assert.throws(()=>f.api.handle(f.actor,f.table,event,-1),/loader byte66a0c0/);
 }
});
test('Tug Toy event1 surfaces then plays sound0; other events forward',()=>{
 const f=fixture('Toyz/Tug Toy.toy');f.api.handle(f.actor,f.table,1,-1);
 assert.deepEqual(f.events,[['frame',0x14],['virtual',0x2ac],['sound',0,0,0,100,0,0]]);
 const g=fixture('Toyz/Tug Toy.toy');assert.throws(()=>g.api.handle(g.actor,g.table,4,-1),/loader byte66a0c0/);
});
