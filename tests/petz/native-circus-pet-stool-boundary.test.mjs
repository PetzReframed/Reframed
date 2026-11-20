import test from 'node:test';import assert from 'node:assert/strict';
import {boundaryOccupants} from './native-circus-pet-stool-fixture.mjs';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeSpriteBoundary} from '../../web/petz/native-sprite-boundary.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetStateOnLedge} from '../../web/petz/native-pet-state-on-ledge.js';
import {NATIVE_LEDGE_REFERENCE_TABLE} from '../../web/petz/native-alpo-physics-area.js';
import {constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
test('real boundary null token is numeric zero through real State48 entry/exit occupancy',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},api=createNativeSpriteBoundary(world);
 const boundary=api.construct(world.allocateNativePetConstruction(48),{field0:10,field4:100,field8:200,fieldc:112},0,1);
 assert.equal(boundary.field2c,null);assert.equal(boundaryOccupants(heap,boundary),0);
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet'),s=actor.execution;s.field0={address:0x5b88c0};s.field4968=boundary;s.field3d50={field0:{address:0x5bf1ec}};
 actor.fudgers={'0x1e0':{field0:0}};const ref=s.field4bb0;Object.assign(ref,{field0:NATIVE_LEDGE_REFERENCE_TABLE,field4:ref,field8:ref,fieldc:null});for(const r of[s.field4ba0,s.field4b10])constructNativeSpriteReference(r);
 const goal={field4:5,field38:0};world.global66acf8=null;world.invokeNativeOnLedgeManagerVirtual=()=>goal;world.invokeNativeOnLedgeVirtual=(_a,_t,slot)=>{if(slot===0x374)return 1;if(slot===0x4a0)return 1;if(slot===0x600)return;throw Error('Unexpected slot '+slot);};
 const state=createNativePetStateOnLedge(world);state.execute(actor,1,0);assert.equal(boundary.field2c,1);assert.equal(boundaryOccupants(heap,boundary),1);assert.equal(s.field367c,boundary);
 state.execute(actor,0,1);assert.equal(boundary.field2c,null);assert.equal(boundaryOccupants(heap,boundary),0);assert.equal(s.field367c,null);assert.equal(heap.stackDiagnostics().frames,0);
});
