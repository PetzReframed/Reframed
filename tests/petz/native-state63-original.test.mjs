import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativePetState63} from '../../web/petz/native-pet-state63.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
test('original writable male cat MayEndSwatting entry uses original pillow and native distance/script children',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap,actor})=>{
 world.getNativeState63StackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativePetSwattingSelectionStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 assert.equal(world.invokeNativeState63Virtual,undefined);assert.equal(world.invokeNativeState63ManagerVirtual,undefined);assert.equal(world.newNativeState63,undefined);
 const registry=world.global66a810,pillow=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a?.execution&&nativeFamilyRoomToyKind(a.execution.field0)==='pillow');assert.ok(pillow);
 createNativeReferenceLink(world).assign(actor.execution.field4b10,pillow);const before=heap.stackDiagnostics(),api=createNativePetState63(world),distance=api.invoke(actor,actor.execution.field0,0x614);api.execute(actor,1,0);assert.deepEqual(heap.stackDiagnostics(),before);assert.equal(actor.execution.flag4b6c,Number(distance<50));assert.equal(actor.execution.field4b68,0);
 context.diagnostic(JSON.stringify({target:pillow.execution.field3694,distance,near:actor.execution.flag4b6c,attempts:actor.execution.field4b68}));
}}));
