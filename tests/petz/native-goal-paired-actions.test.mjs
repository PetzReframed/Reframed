import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeGoalPairedActions} from '../../web/petz/native-goal-paired-actions.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
const cases=[[6,362,363,20],[49,309,310,0],[53,329,330,20],[84,333,334,20],[89,331,332,0]];
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,nextRandom(){assert.fail('fixed wrapper sampled RNG');}},actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');actor.execution.field0={address:0x5b7e28};return{heap,world,actor,api:createNativeGoalPairedActions(world)};}
test('five wrappers use exact pairs and chance on every status; Showoff preserves continuing',()=>{
 for(const[id,first,second,chance]of cases)for(const status of[0,1,3,4,5]){
  const f=fixture(),token={field34:status,flag139:7,flag138:9,field68:88};let calls=0;
  f.world.invokeNativePairedGoalVirtual=(a,t,slot,...args)=>{calls++;assert.equal(a,f.actor);assert.equal(t,f.actor.execution.field0);assert.equal(slot,0x804);assert.deepEqual(args,[token,first,second,chance]);assert.equal(token.flag139,id===84?7:1);};
  f.api.execute(f.actor,token,id);assert.equal(calls,1);assert.equal(token.field34,status);assert.equal(token.flag138,9);assert.equal(token.field68,88);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('flag publication precedes table capture and Showoff performs no flag store',()=>{
 for(const[id]of cases){const f=fixture(),table={address:0x5b88c0};let stores=0;const token={set flag139(value){assert.equal(value,1);stores++;f.actor.execution.field0=table;}};const prior=f.actor.execution.field0;
  f.world.invokeNativePairedGoalVirtual=(_a,t)=>assert.equal(t,id===84?prior:table);f.api.execute(f.actor,token,id);assert.equal(stores,id===84?0:1);
 }
});
test('actual804 finishes and actual80c publishes all five initiating pairs without scratch leaks',()=>{
 for(const[id,first,second]of cases){const f=fixture(),token={field34:4,field3c:0,flag139:7};f.api.execute(f.actor,token,id);assert.equal(token.field34,5);
  token.field34=0;token.field3c=1;token.field28=1;token.field24=f.actor;token.field18={};
  f.world.getNativeGroomOtherStackBytes=(_a,n)=>new Uint8Array(n);
  f.world.invokeNativeGroomOtherVirtual=(_a,_t,slot)=>{assert.equal(slot,0x2ec);return{};};f.world.knowsNativeGroomOtherTarget=()=>1;f.world.queryNativeGroomOtherPair=()=>1;
  f.api.execute(f.actor,token,id);assert.deepEqual([token.field44,token.field68,token.field6c,token.field70,token.flag138],[50,first,second,0,1]);assert.equal(f.heap.stackDiagnostics().frames,0);
 }
});
test('RTTI precedes flag store, native child failure leaves publication intact',()=>{
 const f=fixture(),input={execution:{field0:{address:1}}},token={flag139:8},error={nativeCode:17};
 f.world.castNativeGoalCandidateOwnerToPet=(...args)=>{assert.deepEqual(args,[input,0,0x649510,0x6477a0,1]);assert.equal(token.flag139,8);return f.actor;};f.world.invokeNativePairedGoalVirtual=()=>{throw error;};assert.throws(()=>f.api.execute(input,token,6),e=>e===error);assert.equal(token.flag139,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});
