import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativeActorStorage} from '../web/native-actor-storage.js';
import {createNativeAlpoPhysics} from '../web/native-alpo-physics.js';
import {nativeFamilyRoomToyTables} from '../web/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from '../web/native-family-room-toy-resource-inventory.js';
test('canonical pillow collision order uses signed scene indices and preserves unknown RTTI boundary',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},module=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/White Pillow.toy'),table=nativeFamilyRoomToyTables(module).root;
 const actor=()=>{const a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c74),'alpo');a.execution.field0=table;return a;},a=actor(),b=actor(),api=createNativeAlpoPhysics(world);
 a.execution.field3b94=-1;b.execution.field3b94=2;assert.equal(api.invoke(a,table,0x1b4,b,0),0);a.execution.field3b94=3;assert.equal(api.invoke(a,table,0x1b4,b,0),1);b.execution.field3b94=3;assert.equal(api.invoke(a,table,0x1b4,b,0),0);
 b.execution.field0={address:123};assert.throws(()=>api.invoke(a,table,0x1b4,b,0),/castNativeAlpoPhysicsOrderTarget/);
});

test('native allocation failure unwinds both physics and scene-order automatic frames',()=>{for(const ordering of[false,true]){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},table=nativeFamilyRoomToyTables(NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(r=>r.container==='Toyz/White Pillow.toy')).root,a=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x3c74),'alpo'),state={};a.execution.field0=table;world.getNativeAlpoPhysicsStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeAlpoPhysicsOrderStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.allocateNativePetConstruction=()=>null;world.getRawMemoryErrorState=()=>state;world.reportRawMemoryDiagnostic=()=>{};const api=createNativeAlpoPhysics(world);assert.throws(()=>ordering?api.invoke(a,table,0x1b4,a,1):api.run(a,0),e=>e.nativeCode===1);assert.equal(heap.stackDiagnostics().frames,0);assert.deepEqual(state,{parameter:'0',code:1});}});
