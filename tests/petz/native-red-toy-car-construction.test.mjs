import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/red-toy-car-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind,createNativeFamilyRoomToyConstruction}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const module=inventory.find(r=>r.container==='Toyz/Red Toy Car.toy');
assert.ok(module);
test('original Red Toy Car factory owns its moved head and goal vector, exact constructor tail and selector auxiliaries; native teardown balances owners',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[],draws=[44*4,10*4],world={...heap.hostServices,nextRandom:()=>draws.shift(),global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),getNativeRedToyCarStackBytes:(_a,n)=>{frames.push(n);return new Uint8Array(n).fill(0xa5);}},factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=10112;
 const actor=factory.getSprite(module,info,null),s=actor.execution,t=s.field0,b=heap.bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.length);
 assert.equal(b.length,0x3cbc);assert.equal(nativeFamilyRoomToyKind(t),'redcar');assert.equal(nativeFamilyRoomToyHostKind(s.field3430.field0),'redcar');assert.equal(nativeFamilyRoomToyKind({...t}),null);assert.equal(t.rva,0x54f8);assert.equal(s.field3430.field0.rva,0x54c4);assert.equal(s.field364c.field0.rva,0x54b4);assert.equal(s.field3cb0.field0.rva,0x54a4);assert.equal(s.field130.field4+0x130,0x3cb0);assert.equal(s.field3434.field4+0x3434,0x3cb0);
 for(const n of[0x365c,0x365d,0x365e,0x3660])assert.equal(b[n],1);assert.equal(b[0x3663],0);assert.equal(s.field3c68,1);assert.equal(s.field3c6c,-1);assert.equal(s.field3c70,-1);assert.equal(s.field3c74,44%12);assert.equal(s.flag3cac,1,'10 < 25 selects the always-honking car');assert.equal(s.flag3cad,0);
 assert.equal(d.getFloat64(0x3c88,true),0);assert.equal(s.flag3c84,1);assert.equal(s.field3c90,0);assert.equal(s.field3c98,0);assert.equal(s.field3ca8,0);assert.equal(s.flag3ca6,0);assert.notEqual(s.field3c78,null);assert.equal(s.field3c7c,0);assert.equal(s.field3c80,0);
 assert.equal(factory.castDownload(actor),actor);assert.deepEqual(frames,[8]);assert.equal(heap.stackDiagnostics().frames,0);
 const dispatch=createNativeToyUpdateVirtuals(world);assert.equal(dispatch(actor,t,0x27c),10,'constant module GetSpeed');assert.equal(dispatch(actor,t,0x178),s.flag366a);
 for(let selector=1;selector<=4;selector++){info.field308=selector;const aux=factory.getSprite(module,info,null);assert.equal(heap.bytes(aux).length,8);assert.equal(aux.field0.rva,0x5860);assert.equal(factory.castDownload(aux),null);world.freeNativePetConstruction(aux);}info.field308=5;assert.equal(factory.getSprite(module,info,null),null);
 createNativeActorDeletion(world).invoke(actor,t,0,1);world.freeNativePetConstruction(info);assert.deepEqual(frames,[8,260]);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);
});
test('Red Toy Car construction keeps the exact frame through native base failure, then unwinds its moved head without the unallocated vector',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),error=Object.assign(Error('base construction'),{nativeCode:41});let automatic,seen;
 const world={...heap.hostServices,getNativeRedToyCarStackBytes:(_a,n)=>{assert.equal(n,8);automatic=new Uint8Array(n).fill(0xa5);return automatic;},constructNativeScriptSprite:actor=>{seen=actor;assert.equal(heap.stackDiagnostics().frames,1);assert.equal(heap.readPointer(automatic,4),actor);throw error;}},raw=world.allocateNativePetConstruction(0x3cbc);
 assert.throws(()=>createNativeFamilyRoomToyConstruction(world).construct(raw,module),e=>e===error);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(seen.execution.field3cb0.field4,seen.execution.field3cb0);world.freeNativePetConstruction(raw);assert.equal(heap.diagnostics().heapAllocations,0);
});
