import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeGoalManagerPlanControl} from '../../web/petz/native-goal-manager-plan-control.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';

test('phase jumps preserve elapsed counters within signed groups and reset them across groups',()=>{
 for(const [old,next,reset] of [[0,3,false],[9,10,false],[-1,0,false],[-3,3,false],[-4,-3,true],[7,8,true],[2147483647,-2147483648,true]]){
  const manager={field0:{address:0x5bf1ec}},plan={field38:old,field48:91,field40:4,field34:1,field4c:17};let called=0;
  const world={callNativePetManagerVirtual(owner,slot,value){
   called++;assert.equal(owner,manager);assert.equal(slot,0x50);assert.equal(value,plan);
   assert.deepEqual(plan,{field38:next,field48:reset?0:91,field40:reset?0:4,field34:2,field4c:-1});
  }};
  createNativeGoalManagerPlanControl(world).jump(manager,plan,next);assert.equal(called,1);
 }
});

test('real manager and embedded plan resume through UpdatePlan with retained elapsed time',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const world={...heap.hostServices,nextUnixTime:()=>123},owner=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');
 const manager=createNativePetManagers(owner,world).constructGoalManager(world.allocateNativePetConstruction(0x174));
 manager.field10=owner;owner.execution.field3d50=manager;
 const plan=manager.field14[0].field40;
 Object.assign(plan,{field38:9,field48:61,field40:3,field44:100,field3c:5,field4c:17,field34:1});
 let called=0;world.dispatchPettingPlan=(actual,token)=>{
  called++;assert.equal(actual,owner);assert.equal(token,plan);
  assert.deepEqual([token.field38,token.field34,token.field48,token.field40,token.field44,token.field3c,token.field4c],[8,1,62,3,101,5,-1]);
 };
 createNativeGoalManagerPlanControl(world).jump(manager,plan,10);
 assert.equal(called,1);assert.equal(plan.field38,9);
});

test('manager50 native failure retains the already committed jump and counter reset',()=>{
 const manager={field0:{address:7}},plan={field38:4,field48:91,field40:4},signal={nativeCode:9};
 assert.throws(()=>createNativeGoalManagerPlanControl({callNativePetManagerVirtual(){throw signal;}}).jump(manager,plan,16),error=>error===signal);
 assert.deepEqual(plan,{field38:16,field48:0,field40:0,field34:2,field4c:-1});
});
