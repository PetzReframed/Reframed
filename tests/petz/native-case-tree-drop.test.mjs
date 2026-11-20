import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseConstruction,NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativeCasePhases} from '../../web/petz/native-case-phases.js';
import {createNativeXmasTree} from '../../web/petz/native-xmas-tree.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../../web/petz/native-family-room-toy-resource-inventory.js';

for(const inside of [true,false])test(`actual Tree drop test rejects Case ${inside?'inside':'outside'} decoration area`,()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const shell={field2f8:inside?200:0,field2fc:inside?160:0};
 const world={...heap.hostServices,nextRandom:()=>0,getShlGlobals:()=>shell,getNativeXmasTreeStackBytes:(_a,n)=>new Uint8Array(n)};
 const actor=createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc));
 const module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Toyz/Xmas Tree.toy');
 const tree=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3d84),module);
 tree.execution.flag3c75=0;actor.execution.field3694=123;actor.execution.field140=100;actor.execution.field144=50;actor.execution.field148=200;actor.execution.field14c=100;
 const registry=world.allocateNativePetConstruction(4);heap.writePointer(registry,0,actor);world.global66a810={field4c:registry,field50:1};
 let physics=0;const stop=Object.assign(Error('selected physics entry'),{nativeCode:9});
 world.getNativeAlpoPhysicsStackBytes=(a,n)=>{assert.equal(a,actor);assert.equal(n,0x1f4);physics++;throw stop;};
 // Even a misleading adjective must not turn the non-Toy Case into a decoration.
 actor.execution.field3acc=43;
 const calls=[],api=createNativeCasePhases(world),dispatch=(a,t,slot,...args)=>{
  calls.push([a===actor?'case':'tree',slot]);
  if(a===actor)return api.root(a,t,slot,...args);
  if(slot===0x28)return{field0:100,field4:20,field8:300,fieldc:300};
  if(slot===0x2f4){assert.deepEqual(args,[123]);return treeApi.dropBelow(a,...args);}
  assert.fail('Unexpected decoration mutation '+slot.toString(16));
 };
 const treeApi=createNativeXmasTree(world,dispatch);
 if(inside)assert.throws(()=>treeApi.dropTest(tree,actor),e=>e===stop);else assert.equal(treeApi.dropTest(tree,actor),0);
 assert.deepEqual(calls.filter(c=>c[0]==='case').map(c=>c[1]),inside?[0x20,0x34,0x280,0x288,0x2c0]:[0x20]);
 assert.equal(physics,inside?1:0);
 if(inside){const b=heap.bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.length);assert.equal(d.getFloat64(0x3bd0,true),30);assert.equal(d.getFloat64(0x3bd8,true),Math.PI/2);}
 assert.equal(calls.filter(c=>c[1]===0x2f4).length,inside?1:0);
 assert.equal(tree.execution.field3c6c,0);assert.equal(heap.stackDiagnostics().frames,0);
 assert.throws(()=>api.root(actor,{...NATIVE_CASE_TABLES.root},0x20),/invokeUnknownNativeCasePhaseVirtual/);
});
