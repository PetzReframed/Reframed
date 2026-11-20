import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetGoalReadiness} from '../../web/petz/native-pet-goal-readiness.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
function fixture(values=[20,20,50]){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet'),raw=heap.hostServices.allocateNativePetConstruction(9*44),traits=nativePetzInfoTraits(raw);
 actor.execution.field0={address:0x5b88c0};actor.execution.field4b64={field9b0:{field0:raw}};[0,1,3].forEach((index,i)=>{traits[index].field0={address:0x5a95bc};traits[index].field4=values[i];});
 const draws=[],world={nextRandom:()=>{draws.push(0);return 0;}};return{actor,traits,draws,world,api:createNativePetGoalReadiness(world)};
}
test('actual physiology boundary values consume the original shared RNG draws',()=>{
 for(const [values,expectedDraws,result]of[[[21,21,49],0,1],[[20,20,50],3,1],[[0,0,100],3,0],[[-1,21,49],1,0]]){
  const f=fixture(values);assert.equal(f.api.invoke(f.actor,f.actor.execution.field0,0x7e8),result);assert.equal(f.draws.length,expectedDraws);
 }
});
test('all physiology values are captured before RNG callbacks can mutate the actor',()=>{
 const f=fixture([20,20,50]);let draws=0;f.world.nextRandom=()=>{draws++;for(const i of[0,1,3])f.traits[i].field4=1000;return 0;};assert.equal(f.api.ready(f.actor),1);assert.equal(draws,3);
});
test('failed first chance still executes later chances with live owner tables',()=>{
 const f=fixture(),events=[],changed={address:0x1234};
 f.world.invokeNativeGoalCandidateOwnerVirtual=(actor,table,slot,...args)=>{events.push([table,slot,...args]);if(slot===0x72c)return args[1]===3?60:10;actor.execution.field0=changed;return 0;};
 assert.equal(f.api.ready(f.actor),0);assert.deepEqual(events.map(e=>e[1]),[0x72c,0x72c,0x72c,0x2b8,0x2b8,0x2b8]);assert.deepEqual(events.slice(3).map(e=>e[2]),[10,10,40]);assert.equal(events[4][0],changed);assert.equal(events[5][0],changed);
});
test('elapsed chance tiers use signed field3e1c at both exact boundaries without RNG',()=>{
 const f=fixture();for(const [elapsed,expected]of[[-1,90],[599,90],[600,70],[1199,70],[1200,40],[0x7fffffff,40]]){f.actor.execution.field3e1c=elapsed;assert.equal(f.api.invoke(f.actor,f.actor.execution.field0,0x7f8),expected);}assert.equal(f.draws.length,0);
});
