import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativePetState} from '../../web/petz/native-pet-state.js';
import {createNativePetState8} from '../../web/petz/native-pet-state8.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
test('original writable male cat enters native state8 with original pillow target',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap,actor})=>{
 world.getNativeState8StackBytes=n=>new Uint8Array(n).fill(0xa5);assert.equal(world.invokeNativeState8Virtual,undefined);assert.equal(world.invokeNativeState8AreaVirtual,undefined);assert.equal(world.invokeNativeState8ManagerVirtual,undefined);
 const registry=world.global66a810,pillow=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a?.execution&&nativeFamilyRoomToyKind(a.execution.field0)==='pillow');assert.ok(pillow);
 createNativeReferenceLink(world).assign(actor.execution.field3dc8,pillow);const before=heap.stackDiagnostics();createNativePetState(actor,world).newState(8);assert.deepEqual(heap.stackDiagnostics(),before);assert.equal(actor.execution.field4b8c,0);assert.ok([4,8].includes(actor.stateMachine.field4));
 if(actor.stateMachine.field4===8){createNativePetState8(world).execute(actor,0,0);assert.deepEqual(heap.stackDiagnostics(),before);}
 context.diagnostic(JSON.stringify({state:actor.stateMachine.field4,target:actor.execution.field3dd4.execution.field3694,attempts:actor.execution.field4b8c}));
}}));
