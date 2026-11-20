import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
import {createNativeSpriteStool} from '../../web/petz/native-sprite-stool.js';
import {createNativeActorDeletion} from '../../web/petz/native-actor-deletion.js';
import {createNativeAlpoDestruction} from '../../web/petz/native-alpo-destruction.js';
for(const name of ['Short Stool','Tall Stool'])test(`${name} actual deleting dispatch retires registered ledges before its base`,()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(165)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1,field2ac:0,field2b0:0,field2b4:1000,field2b8:718}),getNativeStoolStackBytes:(_a,n)=>new Uint8Array(n),getNativeAreaLedgeStackBytes:n=>new Uint8Array(n)};
 const module=inventory.find(x=>x.container===`Toyz/${name}.toy`);assert.ok(module);
 const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c84),module),raw=world.allocateNativePetConstruction(0x680),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0x658);const area=views.record(0,0x680);area.field658=null;area.field65c=area.field660=0;
 world.castNativeStoolHost=()=>area;world.addNativeStoolBase=()=>{};
 createNativeSpriteStool(world).added(actor,area);actor.execution.field3b64=area;
 let baseCalled=0;world.destroyNativeFamilyToyAlpo=()=>{baseCalled++;assert.equal(area.field65c,0);assert.equal(actor.execution.field3c68,null);assert.equal(actor.execution.field3c6c,null);actor.execution.field3b64=null;createNativeAlpoDestruction(world).destroy(actor);};
 createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1);assert.equal(baseCalled,1);
 world.freeNativePetConstruction(area.field658);world.freeNativePetConstruction(raw);assert.deepEqual(heap.diagnostics(),{heapAllocations:0,globalAllocations:0,globalLocks:0,allocatedBytes:0});assert.deepEqual(heap.stackDiagnostics(),{frames:0,bytes:0});
});
