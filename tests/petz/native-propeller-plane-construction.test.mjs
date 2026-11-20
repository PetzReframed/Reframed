import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/propeller-plane-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {nativeFamilyRoomToyKind}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const module=inventory.find(r=>r.container==='Toyz/Propeller Plane.toy');
assert.ok(module);
test('original Plane factory owns its moved head, exact flags and selector auxiliaries; native teardown balances owners',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),frames=[],world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),getNativePropellerPlaneStackBytes:(_a,n)=>{frames.push(n);return new Uint8Array(n).fill(0xa5);}},factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=10112;
 const actor=factory.getSprite(module,info,null),s=actor.execution,t=s.field0;
 assert.equal(heap.bytes(actor).length,0x3c9c);assert.equal(nativeFamilyRoomToyKind(t),'plane');assert.equal(nativeFamilyRoomToyKind({...t}),null);assert.equal(t.rva,0x4540);assert.equal(s.field3430.field0.rva,0x450c);assert.equal(s.field3c90.field0.rva,0x44ec);assert.equal(s.field130.field4+0x130,0x3c90);assert.equal(s.field3434.field4+0x3434,0x3c90);
 for(const n of[0x365c,0x365d,0x365e,0x3660])assert.equal(heap.bytes(actor)[n],1);assert.equal(s.field3c68,-1);assert.equal(s.field3c78,null);assert.equal(factory.castDownload(actor),actor);const pointer=heap.registerStackStorage(new Uint8Array(4));heap.writePointer(pointer,0,actor);assert.equal(heap.readPointer(pointer,0).execution,s,'constructor automatic actor pointer roundtrip retains canonical execution');heap.releaseStackStorage(pointer);assert.deepEqual(frames,[8]);assert.equal(heap.stackDiagnostics().frames,0);
 const dispatch=createNativeToyUpdateVirtuals(world);dispatch(actor,t,0x164,0);assert.equal(s.flag3665,0);dispatch(actor,t,0x164,1);assert.equal(s.flag3665,1);
 for(let selector=1;selector<=4;selector++){info.field308=selector;const aux=factory.getSprite(module,info,null);assert.equal(heap.bytes(aux).length,8);assert.equal(aux.field0.rva,0x4884);assert.equal(factory.castDownload(aux),null);world.freeNativePetConstruction(aux);}info.field308=5;assert.equal(factory.getSprite(module,info,null),null);
 createNativeActorDeletion(world).invoke(actor,t,0,1);world.freeNativePetConstruction(info);assert.deepEqual(frames,[8,4]);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);
});
const {createNativeFamilyRoomToyConstruction}=await import('../../web/petz/native-family-room-toy-construction.js');
test('Plane construction keeps the exact actor slot and mask through native base failure then unwinds its moved head',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),error=Object.assign(Error('base construction'),{nativeCode:41});let automatic,seen;
 const world={...heap.hostServices,getNativePropellerPlaneStackBytes:(_a,n)=>{assert.equal(n,8);automatic=new Uint8Array(n).fill(0xa5);return automatic;},constructNativeScriptSprite:actor=>{seen=actor;assert.equal(heap.stackDiagnostics().frames,1);assert.equal(new DataView(automatic.buffer).getUint32(0,true),1);assert.equal(new DataView(automatic.buffer).getUint32(4,true),heap.token(actor));assert.equal(heap.readPointer(automatic,4),actor,'saved this resolves to canonical actor during base construction, before Plane tail');throw error;}},raw=world.allocateNativePetConstruction(0x3c9c);
 assert.throws(()=>createNativeFamilyRoomToyConstruction(world).construct(raw,module),e=>e===error);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(seen.execution.field3c90.field4,seen.execution.field3c90);assert.equal(seen.execution.field3c90.field8,seen.execution.field3c90);world.freeNativePetConstruction(raw);assert.equal(heap.diagnostics().heapAllocations,0);
});
