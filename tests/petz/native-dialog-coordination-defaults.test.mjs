import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeDialogCoordination} from '../../web/petz/native-dialog-coordination.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';

// Primary doneTalking 482dfc/482e25 on a shared-heap actor without projected
// callbacks: Pet+118(3) selects the peer, +1d8 clears, then the peer's +a0.
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),make=()=>{const a=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');a.execution.field0={address:0x1234};return a;};
 const actor=make(),peer=make(),events=[];actor.execution.field1d8=3;
 const world={invokeNativeScriptSelectionVirtual:(a,t,slot,...args)=>{events.push([a===actor?'actor':'peer',slot,...args.map(x=>x===actor?'actor':x),a.execution.field1d8]);return slot===0x118?peer:undefined;}};
 return{actor,peer,events,api:createNativeDialogCoordination(actor,world)};
}
test('doneTalking 0d resolves selector3 and notifies the peer after clearing +1d8',()=>{
 const f=fixture();assert.equal(f.api.execute(0x4000000d,()=>assert.fail('0d has no operand')),true);
 assert.deepEqual(f.events,[['actor',0x118,3,3],['peer',0xa0,'actor',0]]);assert.equal(f.actor.execution.field1d8,0);
});
test('doneTalking 0e consumes exactly one operand before the shared body',()=>{
 const f=fixture();let reads=0;assert.equal(f.api.execute(0x4000000e,()=>{reads++;return 9;}),true);
 assert.equal(reads,1);assert.deepEqual(f.events.map(e=>e[1]),[0x118,0xa0]);
});
