import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativePlanSwatSprite} from '../../web/petz/native-plan-swat-sprite.js';
import {createNativePetState62} from '../../web/petz/native-pet-state62.js';

test('original writable male cat enters StateSwatting against an original room pillow using native children',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap,actor})=>{
 world.getNativeState62StackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativePetSwattingSelectionStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeCursorMoveStackBytes=n=>new Uint8Array(n).fill(0xa5);
 assert.equal(world.invokeNativeState62Virtual,undefined);assert.equal(world.invokeNativeState62ManagerVirtual,undefined);assert.equal(world.invokeNativePetSwattingSelectionVirtual,undefined);
 const registry=world.global66a810,pillow=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a?.execution&&nativeFamilyRoomToyKind(a.execution.field0)==='pillow');assert.ok(pillow);
 const before=heap.stackDiagnostics();createNativePlanSwatSprite(world).ownerVirtual(actor,actor.execution.field0,0x70c,pillow);assert.equal(actor.execution.field4b1c,pillow);assert.equal(actor.stateMachine.field4,62);assert.deepEqual(heap.stackDiagnostics(),before);
 const api=createNativePetState62(world);api.execute(actor,0,0);assert.deepEqual(heap.stackDiagnostics(),before);
 const distance=api.invoke(actor,actor.execution.field0,0x614),ball=api.invoke(actor,actor.execution.field0,0xe8,4),selection=api.invoke(actor,actor.execution.field0,0x618,pillow,ball);assert.ok(Number.isInteger(distance)&&distance>=0);assert.ok(selection>=1&&selection<=8);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic(JSON.stringify({distance,selection}));
 context.diagnostic(JSON.stringify({state:actor.stateMachine.field4,target:pillow.execution.field3694,side:actor.execution.field4940,category:actor.execution.field4948,swats:actor.execution.field4b68}));
}}));
