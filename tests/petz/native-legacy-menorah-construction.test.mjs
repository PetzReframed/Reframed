import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/legacy-menorah-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {nativeFamilyRoomToyKind}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const module=inventory.find(r=>r.container==='Toyz/Menorah.toy');
assert.ok(module,'tracked candidate metadata must be loaded');
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),getNativeMenorahStackBytes:(_a,n)=>new Uint8Array(n)},factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=11002;return{heap,world,factory,info};}
test('reviewed legacy factory owns a compatible P5 actor and all original auxiliary selectors',()=>{const f=fixture(),actor=f.factory.getSprite(module,f.info,null),s=actor.execution,t=s.field0;assert.equal(f.heap.bytes(actor).length,0x3c74);assert.equal(nativeFamilyRoomToyKind(t),'menorah');assert.equal(nativeFamilyRoomToyKind({...t}),null);assert.equal(t.rva,0x242c);assert.equal(s.field3430.field0.rva,0x23f4);assert.equal(s.field3c68.field0.rva,0x23d4);assert.equal(s.field130.field4+0x130,0x3c68);assert.equal(s.field3434.field4+0x3434,0x3c68);for(const n of[0x365c,0x365d,0x365e,0x3660])assert.equal(f.heap.bytes(actor)[n],1);assert.equal(s.field366c,5);assert.equal(f.factory.castDownload(actor),actor);for(let selector=1;selector<=4;selector++){f.info.field308=selector;const aux=f.factory.getSprite(module,f.info,null);assert.equal(f.heap.bytes(aux).length,8);assert.equal(aux.field0.rva,0x2724);assert.equal(f.factory.castDownload(aux),null);f.world.freeNativePetConstruction(aux);}f.info.field308=5;assert.equal(f.factory.getSprite(module,f.info,null),null);createNativeActorDeletion(f.world).invoke(actor,t,0,1);f.world.freeNativePetConstruction(f.info);assert.equal(f.heap.diagnostics().heapAllocations,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
