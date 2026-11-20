import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/yellow-cat-dancer-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeFamilyRoomToyFactory}=await import('../../web/petz/native-family-room-toy-factory.js');
const {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {nativeLoadInfoStorage}=await import('../../web/petz/native-breed-load-info.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
const module=inventory.find(r=>r.container==='Toyz/Yellow Cat Dancer.toy');
assert.ok(module);
const f64=(heap,a,o)=>{const b=heap.bytes(a);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(o,true);};
function fixture(draws=[40]){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),nextRandom:()=>draws.shift()},factory=createNativeFamilyRoomToyFactory(world,heap),info=nativeLoadInfoStorage(world.allocateNativePetConstruction(0x430));heap.bytes(info).fill(0);info.field0=10028;return{heap,world,factory,info};}
test('original Dancer factory: Sprite_Danc wand with moved head, constructor tail and its one rand draw',()=>{
 const {heap,world,factory,info}=fixture([4*13]),actor=factory.getSprite(module,info,null),s=actor.execution,t=s.field0;
 assert.equal(heap.bytes(actor).length,0x3cc4);assert.equal(nativeFamilyRoomToyKind(t),'danc');assert.equal(t.rva,0x38a8);assert.equal(s.field3430.field0.rva,0x3874);assert.equal(nativeFamilyRoomToyHostKind(s.field3430.field0),'danc');assert.equal(s.field364c.field0.rva,0x3864);assert.equal(s.field3cb8.field0.rva,0x3854);
 assert.equal(s.field130.field4+0x130,0x3cb8);assert.equal(s.field3434.field4+0x3434,0x3cb8);assert.equal(s.field3cb8.field4,s.field3cb8);
 for(const n of[0x365c,0x365d,0x365e,0x3660])assert.equal(heap.bytes(actor)[n],1);assert.equal(s.field366c,5);assert.equal(s.field3c68,null);
 assert.equal(f64(heap,actor,0x3c80),-Math.PI/2);assert.equal(f64(heap,actor,0x3c90),0.9);assert.equal(f64(heap,actor,0x3ca8),13);for(const o of[0x3c70,0x3c78,0x3c88,0x3c98,0x3ca0])assert.equal(f64(heap,actor,o),0);assert.equal(s.field3cb0,0);assert.equal(s.field3cb4,0);
 assert.equal(factory.castDownload(actor),actor);createNativeActorDeletion(world).invoke(actor,t,0,1);world.freeNativePetConstruction(info);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);
});
test('selector 1 is the Pom-Pom (Sprite_PPom, used byte set, 3665 cleared, no 365d); selectors 2..4 the module XDownload',()=>{
 const {heap,world,factory,info}=fixture([]);info.field308=1;const pom=factory.getSprite(module,info,null),s=pom.execution,t=s.field0;
 assert.equal(heap.bytes(pom).length,0x3c7c);assert.equal(nativeFamilyRoomToyKind(t),'ppom');assert.equal(t.rva,0x354c);assert.equal(s.field3430.field0.rva,0x3518);assert.equal(s.field364c.field0.rva,0x3508);assert.equal(s.field3c70.field0.rva,0x34f8);assert.equal(s.field130.field4+0x130,0x3c70);
 assert.equal(heap.bytes(pom)[0x3c68],1);assert.equal(heap.bytes(pom)[0x3665],0);assert.equal(heap.bytes(pom)[0x365d],0);assert.equal(factory.castDownload(pom),pom);createNativeActorDeletion(world).invoke(pom,t,0,1);
 for(let selector=2;selector<=4;selector++){info.field308=selector;const aux=factory.getSprite(module,info,null);assert.equal(heap.bytes(aux).length,8);assert.equal(aux.field0.rva,0x34ec);assert.equal(factory.castDownload(aux),null);world.freeNativePetConstruction(aux);}
 info.field308=5;assert.equal(factory.getSprite(module,info,null),null);world.freeNativePetConstruction(info);assert.equal(heap.diagnostics().heapAllocations,0);
});
