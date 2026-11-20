import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./fixtures/legacy-dogbed-candidate/loader.mjs',import.meta.url);
const {createNativeRuntimeMemory}=await import('../../web/shared/native-runtime-memory.js');
const {createNativeFamilyRoomToyConstruction}=await import('../../web/petz/native-family-room-toy-construction.js');
const {createNativeActorDeletion}=await import('../../web/petz/native-actor-deletion.js');
const {createNativeDogbedBehaviorRegistration}=await import('../../web/petz/native-legacy-dogbed-registration.js');
const {createNativeLegacyDogbedBehavior}=await import('../../web/petz/native-legacy-dogbed-behavior.js');
const {createNativeToyUpdateVirtuals}=await import('../../web/petz/native-toy-update-virtuals.js');
const {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY:inventory}=await import('../../web/petz/native-family-room-toy-resource-inventory.js');
test('Dogbed goal uses default canonical actor adjective callback and returned custom plan ID',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global66a094:null,global66a810:{field4c:null,field50:0},getShlGlobals:()=>({flag2d:1}),getNativeDogbedStackBytes:(_a,n)=>new Uint8Array(n)},module=inventory.find(x=>x.container==='Toyz/Dogbed.toy');assert.ok(module);
 const actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3ca4),module),d=createNativeDogbedBehaviorRegistration(world).construct(world.allocateNativePetConstruction(44),'goal',module),owner={execution:{field0:{address:0x5b7e28}}},token={field34:0,field134:0,field14:actor};
 createNativeToyUpdateVirtuals(world)(actor,actor.execution.field0,0x190,2,83);actor.execution.field3c68=123;
 createNativeLegacyDogbedBehavior(world).executeGoal(d,owner,token);assert.equal(token.field44,123);
 token.field134=2;createNativeLegacyDogbedBehavior(world).executeGoal(d,owner,token);assert.equal(token.field44,96);
 createNativeActorDeletion(world).invoke(actor,actor.execution.field0,0,1);world.freeNativePetConstruction(d);assert.equal(heap.diagnostics().heapAllocations,0);assert.equal(heap.stackDiagnostics().frames,0);
});
