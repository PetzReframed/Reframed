import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetEventInsertion,nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {createNativePetEventDispatch} from '../../web/petz/native-pet-event-dispatch.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
test('dispatch destruction captures count and backing despite destructor callbacks replacing the live vector',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getNativePetEventDispatchStackBytes:n=>new Uint8Array(n).fill(0xa5)},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;
 s.field0={address:0x5b88c0};s.field3b64={field0:NATIVE_AREA_TABLES.root};s.field3ee4={};const vector=s.field4b48;vector.field0=world.allocateNativePetConstruction(1);vector.field4=vector.field8=0;
 const head=constructNativeSpriteReference({}),target={field130:{field4:0},execution:{field0:{address:9}}};world.resolveReferenceLinkHead=()=>head;const insertion=createNativePetEventInsertion(world);insertion.insert(actor,21,target,target);insertion.insert(actor,22,target,target);
 const original=vector.field0,replacement=world.allocateNativePetConstruction(1),seen=[];world.invokeNativePetEventDispatchVirtual=(a,t,slot)=>{assert.equal(slot,0x18c);return 6;};
 world.destroyNativePetEvent=(a,storage,index,flags)=>{assert.equal(a,actor);assert.equal(storage,original);assert.equal(flags,0);seen.push(index);insertion.destroy(nativePetEventRow(storage,index));if(index===0){vector.field0=replacement;vector.field4=99;s.flag4b54=1;}};
 createNativePetEventDispatch(world).handle(actor);assert.deepEqual(seen,[0,1]);assert.equal(vector.field0,replacement);assert.equal(vector.field4,0);assert.equal(s.flag4b54,0);assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(heap.stackDiagnostics().frames,0);
});
