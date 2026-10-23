import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativePetGoalDispatch } from '../web/native-pet-goal-dispatch.js';
function fixture() {
 const events=[];
 const reference={fieldc:{}}; reference.field4=reference; reference.field8=reference;
 const owner={kind:'pet',id:1,guidHex:'a'.repeat(32),execution:{field0:{address:0x5b7e28},field3e04:30,field3dc8:reference,field31fc:0,field3200:0,field3d50:{}}};
 const goals={field0:[],field4:107};goals.field0[95]={field0:{address:0x5be948}};
 const plans={field0:[],field4:92};plans.field0[91]={field0:{address:0x5beff8}};
 const rect={left:10,top:20,right:810,bottom:620};
 const world={getNativeGoalRegistry:()=>goals,getNativePlanRegistry:()=>plans,
  getSmartReferenceTarget:()=>null,readActionValue:(_,selector)=>selector,
  getScriptCallbackGlobals:()=>{events.push('shell');return {field2ac:rect};},
  nextRandom:()=>{events.push('random');return 0;},
  resetStack:(_,...args)=>{events.push(['stack',...args]);assert.equal(reference.fieldc,null);},
  petStateMachineNewState:(_,id)=>events.push(['state',id]),
  callNativePetManagerVirtual:(_,...args)=>events.push(['manager',...args]),
  callNativePetGoalOwnerVirtual:(_,...args)=>events.push(['owner',...args])};
 return {events,reference,owner,goals,plans,rect,world,api:createNativePetGoalDispatch(world)};
}
test('goal95 dispatch selects plan91, clears flag and preserves nonterminal statuses',()=>{
 const f=fixture();
 for(const status of [-1,0,1,2,3,4,5]){
  const token={field34:status,field44:-1,flag139:1};f.api.dispatchGoal(f.owner,95,token);
  assert.equal(token.flag139,0);assert.equal(token.field44,status===0?91:-1);
  assert.equal(token.field34,status===3||status===4?5:status);
 }
});
test('native lookup difference: goal has no count guard, plan guards negative and count',()=>{
 const f=fixture();f.goals.field4=0;
 const token={field34:0};f.api.dispatchGoal(f.owner,95,token);assert.equal(token.field44,91);
 assert.throws(()=>f.api.dispatchGoal(f.owner,-1,token),/outside initialized/);
 f.api.dispatchPlan(f.owner,{field4:-1});f.api.dispatchPlan(f.owner,{field4:92});
 f.goals.field0[95]=null;f.api.dispatchGoal(f.owner,95,token);
 f.goals.field0[95]={field0:{address:123}};
 assert.throws(()=>f.api.dispatchGoal(f.owner,95,token),/executeNativeGoalVirtual/);
});
test('phase0 executes locomotion reset, random destination, reference detach, stack and state in order',()=>{
 const f=fixture();const head={};f.reference.field4=head;f.reference.field8=head;head.field4=f.reference;head.field8=f.reference;
 const plan={field4:91,field34:0,field38:0};f.api.dispatchPlan(f.owner,plan);
 assert.equal(plan.field34,1);assert.equal(f.owner.execution.flag3d72,1);
 assert.equal(f.owner.execution.field3d78,10000);
 assert.equal(f.owner.execution.field3cc4,210);assert.equal(f.owner.execution.field3cc8,220);
 assert.equal(head.field4,head);assert.equal(head.field8,head);assert.equal(f.reference.field4,f.reference);
 assert.deepEqual(f.events,['shell','shell','shell','shell','random','random',['stack',0,5],['state',3]]);
});
test('phase0 rectangle reads remain live across RNG, width is captured before it',()=>{
 const f=fixture();let draws=0;
 f.world.nextRandom=()=>{if(++draws===1){f.rect.top=40;f.rect.bottom=640;f.rect.right=50;}else f.rect.left=30;return 0;};
 f.api.executeSSIdlePlan(f.owner,{field4:91,field34:0,field38:0});
 assert.equal(f.owner.execution.field3cc4,230);assert.equal(f.owner.execution.field3cc8,240);
});
test('plan completion, interruption, changed ID and signed negative phase follow native common tail',()=>{
 const f=fixture();const plan={field4:91,field34:1,field38:2};
 f.api.executeSSIdlePlan(f.owner,plan);assert.equal(plan.field34,5);assert.deepEqual(f.events[0],['manager',0x50,plan]);
 f.events.length=0;plan.field38=3;f.api.executeSSIdlePlan(f.owner,plan);assert.deepEqual(f.events,[['manager',0x58]]);
 f.events.length=0;plan.field38=-1;f.api.executeSSIdlePlan(f.owner,plan);assert.deepEqual(f.events,[]);
 plan.field38=4;f.world.callNativePetGoalOwnerVirtual=()=>{plan.field4=7;plan.field38=2;};
 f.api.executeSSIdlePlan(f.owner,plan);assert.deepEqual(f.events,['random']);
});
test('phase4 captures targets before RNG; phase8 reads global current pet and returns after manager54',()=>{
 const f=fixture(), first={},second={},current={};const plan={field4:91,field34:1,field38:4,field14:first,field24:second};
 f.world.nextRandom=()=>{plan.field14=null;return 4;};f.api.executeSSIdlePlan(f.owner,plan);
 assert.deepEqual(f.events,[['owner',0x6e0,0x1df,0,first,second,1]]);
 f.events.length=0;f.world.getNativeCurrentPet=()=>current;
 f.world.callNativePetManagerVirtual=(_,slot)=>{f.events.push(['manager',slot]);return {field14:first};};
 plan.field38=8;f.api.executeSSIdlePlan(f.owner,plan);
 assert.deepEqual(f.events,[['manager',0xc],['owner',0x8a8,first,current,1,0],['manager',0x54]]);
});
test('reached action request rejects absent reference storage without fabricated completion',()=>{
 const f=fixture();delete f.world.callNativePetGoalOwnerVirtual;
 const plan={field4:91,field34:0,field38:4};
 assert.throws(()=>f.api.executeSSIdlePlan(f.owner,plan),/reference link requires record/);
 assert.equal(plan.field34,1);assert.equal(plan.field38,4);
});

import { createNativeRuntimeMemory } from '../web/native-runtime-memory.js';
import { createNativeActorStorage } from '../web/native-actor-storage.js';
import { createNativePetManagers } from '../web/native-pet-managers.js';
import { initializeNativeBehaviorRegistries } from '../web/native-behavior-registry.js';
test('actual heap GoalToken +44 aliases embedded plan ID; phase0 mutates actual actor bytes',()=>{
 const f=fixture(),heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size).fill(0xa5)});
 const allocation=heap.hostServices.allocateNativePetConstruction(0x4be4);
 const owner=createNativeActorStorage(heap,allocation,'pet');
 Object.assign(owner,{kind:'pet',id:1,guidHex:'a'.repeat(32)});
 const state=owner.execution;state.field0=f.owner.execution.field0;state.field3e04=30;
 state.field31fc=0;state.field3200=0;
 for(const ref of [state.field3dc8,state.field3dd8]){ref.fieldc=null;ref.field4=ref;ref.field8=ref;}
 const world={...f.world,...heap.hostServices,nextUnixTime:()=>123,
  resetStack:(_,...args)=>f.events.push(['stack',...args])};
 delete world.getNativeGoalRegistry;delete world.getNativePlanRegistry;
 initializeNativeBehaviorRegistries(world);
 state.field3d50=createNativePetManagers(owner,world).constructGoalManager(world.allocateNativePetConstruction(0x174));
 const token=state.field3d50.field14[0];token.field34=0;
 const api=createNativePetGoalDispatch(world);api.dispatchGoal(owner,95,token);
 assert.equal(token.field40.field4,91);
 const bytes=heap.bytes(token),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 assert.equal(data.getInt32(0x44,true),91);assert.equal(data.getUint8(0x139),0);
 token.field40.field34=0;token.field40.field38=0;
 api.dispatchPlan(owner,token.field40);
 assert.equal(data.getInt32(0x74,true),1);
 const actorBytes=new DataView(allocation.buffer,allocation.byteOffset,allocation.byteLength);
 assert.equal(actorBytes.getInt32(0x3cc4,true),210);assert.equal(actorBytes.getInt32(0x3cc8,true),220);
 assert.equal(actorBytes.getUint8(0x3d72),1);
});

test('phase1 defaults to actual LookForward gaze and Fudger stores on shared actor',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),actor=createNativeActorStorage(heap,heap.hostServices.allocateNativePetConstruction(0x4be4),'pet');
 actor.execution.field0={address:0x5b7e28};actor.execution.field31f8=23;
 const ref=actor.execution.field3378;ref.field4=ref;ref.field8=ref;ref.fieldc=null;
 createNativePetGoalDispatch({}).executeSSIdlePlan(actor,{field4:91,field34:0,field38:1});
 assert.equal(actor.execution.field3240,2);assert.equal(actor.execution.field3230,0);
 assert.equal(actor.fudgers['0x408'].field10,-23);assert.equal(actor.fudgers['0x4c0'].field10,0);assert.equal(actor.fudgers['0x578'].field10,0);
});

test('canonical manager50 default advances actual plan phase counters before dispatching the next phase',()=>{
 const f=fixture(),plan={field4:91,field34:1,field38:2,field44:19,field48:19,field3c:0,field40:0,field4c:-1};delete f.world.callNativePetManagerVirtual;f.owner.execution.field3ce4=0;f.owner.execution.field3d50={field0:{address:0x5bf1ec},field10:f.owner};let seen;
 f.world.dispatchPettingPlan=(owner,live)=>{assert.equal(owner,f.owner);assert.equal(live,plan);seen=[live.field38,live.field34,live.field44,live.field3c,live.field48,live.field40];};
 f.api.executeSSIdlePlan(f.owner,plan);assert.deepEqual(seen,[4,1,20,1,0,0]);assert.equal(plan.field38,5);
});
