import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativePetState} from '../../web/petz/native-pet-state.js';
import {createNativePetStateTripAndSkid} from '../../web/petz/native-pet-state-trip-and-skid.js';
test('original writable male cat enters TripAndSkid action and retires drift through actual state body',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor})=>{
 world.getNativeTripAndSkidStateStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 const baseline=heap.stackDiagnostics();createNativePetState(actor,world).newState(7);assert.equal(actor.execution.field3d04,7);assert.deepEqual(heap.stackDiagnostics(),baseline);
 createNativePetStateTripAndSkid(world).execute(actor,0,1);assert.equal(actor.execution.flag214,1);assert.equal(actor.fudgers['0x1e0'].field74,0);assert.deepEqual(heap.stackDiagnostics(),baseline);context.diagnostic('actual male cat State7/action22 entry and exit cleanup completed');
}}));
