import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativePlanStalkAttackSprite} from '../../web/petz/native-plan-stalk-attack-sprite.js';
import {createNativePetStateCatStalking} from '../../web/petz/native-pet-state-cat-stalking.js';
test('original male cat stalk wrapper enters State31 and releases look reference through actual exit',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor})=>{
 world.getNativeCatStalkingStateStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 const registry=world.global66a810,peer=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a&&a!==actor&&isNativeBreedVtable(a.execution?.field0));assert.ok(peer);const baseline=heap.stackDiagnostics();
 createNativePlanStalkAttackSprite(world).ownerVirtual(actor,actor.execution.field0,0x66c,peer);assert.equal(actor.execution.field3d04,31);assert.ok(actor.execution.field4b1c===peer);assert.ok(actor.execution.field3378.fieldc===peer);assert.deepEqual(heap.stackDiagnostics(),baseline);
 createNativeReferenceLink(world).assign(actor.execution.field3368,peer);createNativePetStateCatStalking(world).execute(actor,0,1);assert.equal(actor.execution.field3368.fieldc,null);assert.ok(actor.execution.field3378.fieldc===peer);assert.deepEqual(heap.stackDiagnostics(),baseline);context.diagnostic('actual male cat +66c State31 neutral transition/look-at entry and exit reference cleanup completed');
}}));
