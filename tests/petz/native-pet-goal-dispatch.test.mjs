import {NATIVE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativePetGoalDispatch } from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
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

test('ordinary pet goal dispatch builds late handlers only on demand',()=>{
 const f=fixture(),OriginalMap=Map,counts=[0,0];
 f.goals.field0[83]={field0:{address:0x5be858}};
 globalThis.Map=class extends OriginalMap{
  constructor(entries){super(entries);if(this.has(0x5be2cc))counts[0]++;if(this.has(0x5be614))counts[1]++;}
 };
 try{
  // The stock breed adapter creates a fresh dispatcher for each call.
  for(let i=0;i<4;i++){
   const token={field34:0};
   createNativePetGoalDispatch(f.world).dispatchGoal(f.owner,83,token);
   assert.deepEqual([token.flag139,token.flag138,token.field44],[1,1,78]);
  }
  assert.deepEqual(counts,[0,0]);
  const api=createNativePetGoalDispatch(f.world);
  // A new registry entry on the same dispatcher still selects the live goal.
  for(const [table,flag] of [[0x5be664,0],[0x5be2e0,1],[0x5be664,0]]){
   f.goals.field0[83]={field0:{address:table}};
   const token={field34:1};api.dispatchGoal(f.owner,83,token);
   assert.deepEqual(token,{field34:1,flag139:flag});
  }
  assert.deepEqual(counts,[1,0]);
 }finally{globalThis.Map=OriginalMap;}
});

test('Goal37 drops before publishing action404 and preserves the failure prefix',()=>{const f=fixture();f.goals.field0[37]={field0:{address:0x5be4c0}};for(const state of[-1,0,1,2,3,4,5]){f.events.length=0;const token={field34:state};f.api.dispatchGoal(f.owner,37,token);assert.equal(token.flag139,1);assert.equal(token.field34,state===3||state===4?5:state);assert.deepEqual(f.events,state===0?[['owner',0x3a0,-1,666]]:[]);if(state===0)assert.deepEqual([token.flag138,token.field44,token.field68,token.field6c,token.field70],[1,53,404,0,0]);}const token={field34:0,field44:91};f.world.callNativePetGoalOwnerVirtual=()=>{assert.equal(token.flag139,1);assert.equal(token.field44,91);throw Error('drop');};assert.throws(()=>f.api.dispatchGoal(f.owner,37,token),/drop/);assert.equal(token.field44,91);assert.equal(token.flag138,undefined);});

test('Goal5 selects retained ledge Plan5 and retries at most three times with live manager reloads',()=>{const f=fixture();f.goals.field0[5]={field0:{address:0x5be3e4}};const ref={fieldc:null};ref.field4=ref;ref.field8=ref;const token={field34:0,field14:null,field28:19,field40:{field18:ref}};f.api.dispatchGoal(f.owner,5,token);assert.deepEqual([token.flag139,token.flag138,token.field44,token.field68,token.field6c],[0,1,5,19,1]);for(const [phase,iteration,done]of[[3,0,true],[2,2,false],[2,3,true]]){const current={field78:phase,field34:4},t={field34:4,field134:iteration};let reads=0,updates=0;f.world.callNativePetManagerVirtual=(_m,slot)=>{if(slot===0xc){reads++;return current;}assert.equal(slot,0x14);assert.equal(current.field34,0);updates++;};f.api.dispatchGoal(f.owner,5,t);assert.equal(t.field34,done?5:4);assert.equal(t.field134,phase===3?iteration:iteration+1);assert.equal(reads,done?1:2);assert.equal(updates,done?0:1);}});
test('Goal83 captures status before publishing SharpenClaws Plan78 and terminal statuses',()=>{const f=fixture();f.goals.field0[83]={field0:{address:0x5be858}};for(const status of[-1,0,1,2,3,4,5]){const token={field34:status};f.api.dispatchGoal(f.owner,83,token);assert.equal(token.flag139,1);assert.equal(token.field34,status===3||status===4?5:status);assert.equal(token.field44,status===0?78:undefined);assert.equal(token.flag138,status===0?1:undefined);}const token={field34:0,set flag139(v){assert.equal(v,1);this.field34=4;}};f.api.dispatchGoal(f.owner,83,token);assert.equal(token.field44,78);});
test('goal95 dispatch selects plan91, clears flag and preserves nonterminal statuses',()=>{
 const f=fixture();
 for(const status of [-1,0,1,2,3,4,5]){
  const token={field34:status,field44:-1,flag139:1};f.api.dispatchGoal(f.owner,95,token);
  assert.equal(token.flag139,0);assert.equal(token.field44,status===0?91:-1);
  assert.equal(token.field34,status===3||status===4?5:status);
 }
});

test('stalk goal96 selects plan92 and preserves every unrelated token byte',()=>{
 const f=fixture(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});f.goals.field0[96]={field0:{address:0x5be95c}};
 for(const status of[-2147483648,-1,0,1,2,3,4,5,2147483647]){const raw=heap.hostServices.allocateNativePetConstruction(0x140),token=createNativeHeapRecordViews(heap,raw).record(0,0x140);token.field34=status;const expected=raw.slice(),d=new DataView(expected.buffer);expected[0x139]=1;if(status===0)d.setInt32(0x44,92,true);else if(status>2&&status<=4)d.setInt32(0x34,5,true);f.api.dispatchGoal(f.owner,96,token);assert.deepEqual(raw,expected);assert.deepEqual(f.events,[]);heap.hostServices.freeNativePetConstruction(raw);}
});

test('mark-territory goal selects plan51 and changes only its original shared token fields',()=>{
 const f=fixture(),heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});f.goals.field0[55]={field0:{address:0x5be628}};
 for(const status of [-2147483648,-1,0,1,2,3,4,5,2147483647]){
  const raw=heap.hostServices.allocateNativePetConstruction(0x13c),token=createNativeHeapRecordViews(heap,raw).record(0,0x13c);token.field34=status;token.field44=-1;
  const expected=raw.slice(),d=new DataView(expected.buffer);expected[0x139]=1;if(status===0)d.setInt32(0x44,51,true);else if(status>2&&status<=4)d.setInt32(0x34,5,true);
  f.api.dispatchGoal(f.owner,55,token);assert.deepEqual(raw,expected);assert.deepEqual(f.events,[]);heap.hostServices.freeNativePetConstruction(raw);
 }
 const token={field34:0,field44:-1,set flag139(value){assert.equal(value,1);this.field34=4;}};f.api.dispatchGoal(f.owner,55,token);assert.equal(token.field44,51);assert.equal(token.field34,4);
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

import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeActorStorage } from '../../web/petz/native-actor-storage.js';
import { createNativePetManagers } from '../../web/petz/native-pet-managers.js';
import { initializeNativeBehaviorRegistries } from '../../web/petz/native-behavior-registry.js';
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

test('SSIdle phase8 defaults to live null-sprite accessor after capturing owner table',()=>{
 const f=fixture(),current={},first={},table=f.owner.execution.field0;
 f.world.callNativePetManagerVirtual=(_manager,slot)=>{if(slot===0xc)return{field14:first};f.events.push(['manager',slot]);};
 Object.defineProperty(f.world,'global66acf8',{get(){f.owner.execution.field0={address:987};return current;}});
 f.world.callNativePetGoalOwnerVirtual=(owner,slot,...args)=>{assert.equal(owner,f.owner);assert.equal(slot,0x8a8);assert.deepEqual(args,[first,current,1,0]);f.events.push('owner');};
 f.api.executeSSIdlePlan(f.owner,{field4:91,field38:8});
 assert.deepEqual(f.events,['owner',['manager',0x54]]);
});

test('canonical manager54 interrupts owner references then marks the live goal complete',()=>{
 const f=fixture();delete f.world.callNativePetManagerVirtual;delete f.world.callNativePetGoalOwnerVirtual;
 const ref=()=>{const r={fieldc:null,field0:{address:0x5b57ec}};r.field4=r;r.field8=r;return r;};
 Object.assign(f.owner.execution,{field3b7c:ref(),field3ef8:ref(),field3ef4:0,field3b8c:17});
 const goal={field14:null,field34:1};f.world.global66acf8=null;
 f.owner.execution.field3d50={field0:{address:0x5bf1ec},field10:f.owner,field14:[goal],flag20:0};
 f.api.executeSSIdlePlan(f.owner,{field4:91,field34:1,field38:8});
 assert.equal(goal.field34,3);assert.equal(f.owner.execution.field3b8c,-1);
 assert.equal(f.owner.execution.field3b7c.fieldc,null);assert.equal(f.owner.execution.field3ef8.fieldc,null);
});

test('GoalPause uses ordered short-circuit emotions and native plan parameter stores',()=>{
 for(const [levels,expected,reads] of [[[51],490,[6]],[[50,51],490,[6,2]],[[0,0,0,51],491,[6,2,10,4]],[[0,0,0,0,50],489,[6,2,10,4,8]]]){
  const f=fixture(),seen=[];f.goals.field0[68]={field0:{address:0x5be72c}};
  f.world.resetStack=(_,a,b)=>{seen.push(['reset',a,b]);};
  f.world.callNativePetGoalOwnerVirtual=(_,slot,id)=>{assert.equal(slot,0x2e8);seen.push(id);return levels.shift();};
  const token={field34:0};f.api.dispatchGoal(f.owner,68,token);
  assert.deepEqual(seen,[['reset',1,5],...reads]);assert.equal(token.flag138,1);assert.equal(token.flag139,1);
  assert.deepEqual([token.field44,token.field68,token.field6c,token.field70],[53,expected,1,0]);
 }
});
test('GoalPause terminal and repeat phases preserve native signed counter and callback order',()=>{
 const f=fixture();
 for(const state of [-1,1,2,4,5]){const t={field34:state};f.api.executePauseGoal(f.owner,t);assert.equal(t.field34,state===4?5:state);assert.equal(t.flag139,1);}
 for(const [limit,count] of [[0,0],[2,2],[-1,0]]){const t={field34:3,field28:limit,field134:count};f.api.executePauseGoal(f.owner,t);assert.equal(t.field34,5);}
 const t={field34:3,field28:3,field134:1};f.world.callNativePetManagerVirtual=(m,slot)=>{assert.equal(slot,0x14);assert.equal(t.field34,0);assert.equal(t.field134,2);};f.api.executePauseGoal(f.owner,t);
});

test('Metascript plan phase0 preserves argument capture and low-byte SETNE padding',()=>{
 const f=fixture(),plan={field4:53,field34:0,field30:0,field38:0,field28:489,field2c:0x123400,field14:{a:1},field24:{b:2}};
 f.world.callNativePetGoalOwnerVirtual=(owner,slot,...args)=>{assert.equal(slot,0x6e0);assert.deepEqual(args,[489,0x123401,plan.field14,plan.field24,1]);plan.field4=91;};
 f.api.executeMetascriptPlan(f.owner,plan);assert.equal(plan.field34,1);assert.deepEqual(f.events,[]);
});
test('Metascript plan early phase redirects and signed common tail call actual manager slots',()=>{
 const f=fixture();
 for(const [state,mode,phase,slot,args] of [[0,1,0,0x68,[8]],[1,0,10,0x68,[0]],[1,0,2,0x50,[]],[1,0,3,0x58,[]]]){
  const p={field4:53,field34:state,field30:mode,field38:phase};let called=false;
  f.world.callNativePetManagerVirtual=(manager,s,...rest)=>{called=true;assert.equal(s,slot);assert.deepEqual(rest,slot===0x58?[]:[p,...args]);};f.api.executeMetascriptPlan(f.owner,p);assert.equal(called,true);
 }
 const p={field4:53,field34:1,field38:-2};f.world.callNativePetManagerVirtual=()=>assert.fail('negative remainder');f.api.executeMetascriptPlan(f.owner,p);
});

test('Pause and Metascript retain native read ordering around skipped counters and initial state',()=>{
 const f=fixture(),goal={field34:3,field28:0,get field134(){assert.fail('zero limit skips iteration read');}};
 f.api.executePauseGoal(f.owner,goal);assert.equal(goal.field34,5);
 const order=[],plan={get field34(){order.push('state');return 1;},get field4(){order.push('id');return 53;},field38:-1};
 f.api.executeMetascriptPlan(f.owner,plan);assert.deepEqual(order,['state','id','id']);
});

test('GoalIdle selects catMoment only below shifted50 boundary and preserves its other plan parameters',()=>{
 for(const [sample,plan]of[[199,12],[200,53]]){const f=fixture();f.world.nextRandom=()=>sample;f.world.callNativePetGoalOwnerVirtual=(_o,s,index)=>{assert.equal(s,0x18c);assert.equal(index,1);return 0;};f.world.getShell=()=>({field30:{}});f.goals.field0[43]={field0:{address:0x5be538}};const t={field34:0,field28:0,field68:7,field6c:8,field70:9};f.api.dispatchGoal(f.owner,43,t);assert.equal(t.field44,plan);assert.equal(t.flag138,1);assert.equal(t.flag139,1);assert.deepEqual([t.field68,t.field6c,t.field70],plan===12?[7,8,9]:[389,1,0]);}
});
test('GoalIdle ordinary actions distinguish missing area and repeat count without a dog RNG draw',()=>{for(const[area,limit,action,flag]of[[null,0,601,1],[{},0,389,1],[{},2,390,0],[{},-1,390,0]]){const f=fixture();f.world.callNativePetGoalOwnerVirtual=()=>1;f.world.nextRandom=()=>assert.fail('dog draw');f.world.getShell=()=>({field30:area});const t={field34:0,field28:limit};f.api.executeIdleGoal(f.owner,t);assert.deepEqual([t.field44,t.field68,t.field6c,t.field70],[53,action,flag,0]);}});
test('GoalIdle reloads selected plan after subtype callback and repeat parameter after shell',()=>{const f=fixture(),t={field34:0,field28:0};f.world.callNativePetGoalOwnerVirtual=()=>{t.field44=77;return 1;};f.world.getShell=()=>assert.fail('already selected');f.api.executeIdleGoal(f.owner,t);assert.equal(t.field44,77);f.world.callNativePetGoalOwnerVirtual=()=>1;f.world.getShell=()=>{t.field28=2;return{field30:{}};};f.api.executeIdleGoal(f.owner,t);assert.equal(t.field68,390);assert.equal(t.field6c,0);});
test('GoalIdle repeat commits phase5 after manager callback, including callback modifications',()=>{const f=fixture(),t={field34:3,field28:3,field134:1};f.world.callNativePetManagerVirtual=(_m,s)=>{assert.equal(s,0x14);assert.equal(t.field34,0);assert.equal(t.field134,2);t.field34=91;};f.api.executeIdleGoal(f.owner,t);assert.equal(t.field34,5);for(const state of[-1,1,2,4,5]){const g={field34:state};f.api.executeIdleGoal(f.owner,g);assert.equal(g.field34,state===4?5:state);assert.equal(g.flag139,1);}const zero={field34:3,field28:0,get field134(){assert.fail('zero limit skips counter');}};f.api.executeIdleGoal(f.owner,zero);assert.equal(zero.field34,5);});

test('GoalIdle writes the actual shared GoalToken plan fields through canonical adjective reads',()=>{const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,actor=createNativeActorStorage(heap,alloc(0x4be4),'pet');actor.execution.field0={address:0x5b88c0};actor.execution.field3ce4=0;actor.execution.field3ac8=1;const world={...heap.hostServices,nextUnixTime:()=>100,getShell:()=>({field30:{}}),nextRandom:()=>assert.fail('dog draw')},manager=alloc(0x174),construct=createNativePetManagers(actor,world);construct.constructGoalManager(manager);construct.initGoalManager(manager);actor.execution.field3d50=manager;const token=manager.field14[0];token.field28=2;token.field34=0;createNativePetGoalDispatch(world).executeIdleGoal(actor,token);assert.equal(token.field40.field4,53);assert.deepEqual([token.field40.field28,token.field40.field2c,token.field40.field30],[390,0,0]);assert.equal(token.flag138,1);assert.equal(token.flag139,1);assert.equal(heap.stackDiagnostics().frames,0);});

test('Metascript phase3 reaches canonical manager58 interruption and goal phase4',()=>{const f=fixture(),goal={field34:1},manager={field0:{address:0x5bf1ec},field10:f.owner,field14:[goal],flag20:0};f.owner.execution.field3ce4=0;f.owner.execution.field3d50=manager;delete f.world.callNativePetManagerVirtual;const calls=[];f.world.callNativePetGoalOwnerVirtual=(_a,s)=>{assert.equal(s,0x2e0);assert.equal(goal.field34,1);calls.push(s);};f.api.executeMetascriptPlan(f.owner,{field4:53,field34:1,field38:3});assert.equal(goal.field34,4);assert.deepEqual(calls,[0x2e0]);});

test('Goal51 captures status before flag publication and selects original Plan47 with both token bytes',()=>{const f=fixture();f.goals.field0[51]={field0:{address:0x5be5d8}};for(const state of[-1,0,1,2,3,4,5]){const token={field34:state,field44:-1,flag138:0};f.api.dispatchGoal(f.owner,51,token);assert.equal(token.flag139,1);assert.equal(token.flag138,state===0?1:0);assert.equal(token.field44,state===0?47:-1);assert.equal(token.field34,state===3||state===4?5:state);}const token={field34:0,set flag139(v){this.field34=4;}};f.api.dispatchGoal(f.owner,51,token);assert.equal(token.field44,47);assert.equal(token.field34,4);});
test('Plan47 enters real look-around state35 after writing request and resetting stack',()=>{const f=fixture();f.plans.field0[47]={field0:{address:0x5bed38}};f.world.resetStack=(owner,...args)=>{assert.equal(owner.execution.field4b30,1);f.events.push(['reset',...args]);};const plan={field4:47,field34:0,field38:0};f.api.dispatchPlan(f.owner,plan);assert.equal(plan.field34,1);assert.deepEqual(f.events,[['reset',0,5],['state',35]]);});
test('Plan47 completion observes callback plan replacement and retains signed remainder phases',()=>{const f=fixture();f.plans.field0[47]={field0:{address:0x5bed38}};for(const phase of[2,3,-1,-2]){f.events.length=0;const plan={field4:47,field34:1,field38:phase};f.api.dispatchPlan(f.owner,plan);assert.deepEqual(f.events,phase===2?[['manager',0x50,plan]]:phase===3?[['manager',0x58]]:[]);assert.equal(plan.field34,phase===2?5:1);}});


test('greetUser goal selects cursor Plan34, then mode-specific Metascript once',()=>{for(const [mode,action]of[[null,600],[0,600],[{},398],[-1,398]]){const f=fixture();f.goals.field0[36]={field0:{address:0x5be4ac}};f.world.global66a338=null;const ref={fieldc:null};ref.field4=ref;ref.field8=ref;const t={field34:0,field3c:0,field40:{field8:ref}};f.api.dispatchGoal(f.owner,36,t);assert.deepEqual([t.flag139,t.flag138,t.field44,t.field68,t.field6c,t.field70],[1,1,34,0,30,1]);f.world.getShlGlobals=()=>({field30:mode});t.field3c=1;f.api.dispatchGoal(f.owner,36,t);assert.deepEqual([t.field44,t.field68,t.field6c,t.field70],[53,action,1,1]);}});
test('greetUser completion reloads manager after active-goal query and retries only once',()=>{const f=fixture();f.goals.field0[36]={field0:{address:0x5be4ac}};const first=f.owner.execution.field3d50,second={},active={field34:4},calls=[];f.world.callNativePetManagerVirtual=(manager,slot)=>{calls.push(slot);if(slot===0xc){assert.equal(manager,first);f.owner.execution.field3d50=second;return active;}assert.equal(manager,second);assert.equal(active.field34,0);};const t={field34:3,field3c:0};f.api.dispatchGoal(f.owner,36,t);assert.equal(t.field3c,1);assert.deepEqual(calls,[0xc,0x14]);t.field34=4;f.api.dispatchGoal(f.owner,36,t);assert.equal(t.field34,5);assert.deepEqual(calls,[0xc,0x14]);});
test('greetUser captures status and iteration before their flag writes',()=>{const f=fixture();f.goals.field0[36]={field0:{address:0x5be4ac}};f.world.global66a338=null;const ref={fieldc:null};ref.field4=ref;ref.field8=ref;const t={field34:0,field3c:0,field40:{field8:ref},set flag139(v){assert.equal(v,1);this.field34=5;},set flag138(v){assert.equal(v,1);this.field3c=1;}};f.api.dispatchGoal(f.owner,36,t);assert.equal(t.field44,34);for(const state of[-2147483648,-1,1,2,5,2147483647]){const token={field34:state,field3c:0};f.api.dispatchGoal(f.owner,36,token);assert.deepEqual(token,{field34:state,field3c:0,flag139:1});}});


test('greetUser replaces the real cursor reference before reading live plan arguments and preserves failure prefixes',()=>{
 for(const failure of[null,Error('cursor link'),{nativeCode:7}]){
  const f=fixture(),oldResource={},oldHead={},newHead={},cursor={field130:{field4:-0x100}},ref={field0:NATIVE_REFERENCE_LINK_VTABLE,fieldc:oldResource};
  ref.field4=oldHead;ref.field8=oldHead;oldHead.field4=ref;oldHead.field8=ref;newHead.field4=newHead;newHead.field8=newHead;
  const token={field34:0,field3c:0,field40:{field8:ref},field68:91,field6c:92,field70:93};
  f.goals.field0[36]={field0:{address:0x5be4ac}};f.world.global66a338=cursor;let calls=0;
  f.world.resolveReferenceLinkHead=(target,adjusted)=>{
   calls++;assert.equal(target,cursor);assert.equal(adjusted,0x30);
   assert.deepEqual([token.flag139,token.flag138,token.field44,token.field68,token.field6c,token.field70],[1,1,34,91,92,93]);
   assert.equal(oldHead.field4,oldHead);assert.equal(oldHead.field8,oldHead);assert.equal(ref.fieldc,cursor);
   assert.equal(ref.field4,ref);assert.equal(ref.field8,ref);
   f.world.global66a338={};f.owner.execution.field3e04=73;
   if(failure)throw failure;return newHead;
  };
  if(failure){assert.throws(()=>f.api.dispatchGoal(f.owner,36,token),e=>e===failure);assert.deepEqual([token.field68,token.field6c,token.field70],[91,92,93]);assert.equal(ref.field4,ref);}
  else{f.api.dispatchGoal(f.owner,36,token);assert.deepEqual([token.field68,token.field6c,token.field70],[0,73,1]);assert.equal(newHead.field4,ref);assert.equal(newHead.field8,ref);assert.equal(ref.field4,newHead);assert.equal(ref.field8,newHead);}
  assert.equal(calls,1);assert.equal(ref.fieldc,cursor);
 }
});


test('Metascript phase8 resets the actual stack before requesting native state11',()=>{
 const f=fixture(),events=[];delete f.world.callNativePetGoalOwnerVirtual;f.world.resetStack=(actor,...args)=>{assert.equal(actor,f.owner);events.push(['reset',...args]);};f.world.petStateMachineNewState=(actor,id)=>{assert.equal(actor,f.owner);events.push(['state',id]);};
 f.api.executeMetascriptPlan(f.owner,{field4:53,field34:1,field38:8});assert.deepEqual(events,[['reset',0,5],['state',11]]);
 f.world.resetStack=()=>{throw Error('reset failed');};events.length=0;assert.throws(()=>f.api.executeMetascriptPlan(f.owner,{field4:53,field34:1,field38:8}),/reset failed/);assert.deepEqual(events,[]);
});


test('Goal47 investigates accessible targets with original plan42/96 and preserves unrelated token fields',()=>{
 for(const [blocked,special,restricted,expected]of [[0,0,0,42],[0,0,1,96],[1,0,0,null],[257,256,0,null],[1,1,1,42],[0,1,1,42]]){
  const f=fixture();f.goals.field0[47]={field0:{address:0x5be588}};const target={execution:{field0:{address:1}}},token={field34:0,field14:target,field44:91,flag138:7,field68:123};
  f.world.callNativePetGoalOwnerVirtual=(actor,slot,...args)=>{if(slot===0x35c){assert.equal(actor,f.owner);assert.deepEqual(args,[target]);return blocked;}if(slot===0x358)return restricted;assert.equal(slot,0x260);assert.equal(actor,target);return special;};
  f.api.dispatchGoal(f.owner,47,token);assert.equal(token.flag139,1);assert.equal(token.flag138,7);assert.equal(token.field68,123);
  if(expected===null){assert.equal(token.field34,5);assert.equal(token.field44,91);}else{assert.equal(token.field34,0);assert.equal(token.field44,expected);assert.equal(token.field3c,expected===42?1:0);}
 }
});

test('Goal47 status capture and retry use the current manager after first-goal publication',()=>{
 for(const [state,phase,finished]of [[-1,0,false],[1,0,false],[2,0,false],[3,1,true],[3,2,true],[4,-1,true],[5,0,false]]){
  const f=fixture();f.goals.field0[47]={field0:{address:0x5be588}};const token={field34:state,field3c:phase,field44:91};f.api.dispatchGoal(f.owner,47,token);assert.equal(token.field34,finished?5:state);assert.equal(token.field44,91);assert.equal(token.flag139,1);
 }
 const f=fixture();f.goals.field0[47]={field0:{address:0x5be588}};const first=f.owner.execution.field3d50,second={},current={set field34(v){assert.equal(v,0);f.owner.execution.field3d50=second;}},token={field34:3,field3c:-1};
 f.world.callNativePetManagerVirtual=(manager,slot)=>{if(slot===0xc){assert.equal(manager,first);return current;}assert.equal(slot,0x14);assert.equal(manager,second);};
 Object.defineProperty(token,'flag139',{set(v){assert.equal(v,1);token.field34=4;}});f.api.dispatchGoal(f.owner,47,token);assert.equal(token.field34,4);assert.equal(token.field3c,-1);
});

test('Goal47 reloads target and owner table across gates and leaves exact failure prefix',()=>{
 const f=fixture();f.goals.field0[47]={field0:{address:0x5be588}};const a={execution:{field0:{address:1}}},b={execution:{field0:{address:2}}},token={field34:0,field14:a,field44:91,field3c:8},error=Object.assign(Error('gate'),{nativeCode:5});
 f.world.callNativePetGoalOwnerVirtual=(actor,slot,target)=>{if(slot===0x35c){assert.equal(target,a);token.field14=b;return 1;}assert.equal(slot,0x260);assert.equal(actor,b);throw error;};
 assert.throws(()=>f.api.dispatchGoal(f.owner,47,token),e=>e===error);assert.deepEqual([token.field34,token.flag139,token.field44,token.field3c],[0,1,91,8]);
});


test('GoalLonely selects its two original plans and preserves unrelated parameters',()=>{
 for(const phase of [-1,0,1,2]){const f=fixture();f.goals.field0[50]={field0:{address:0x5be5c4}};const token={field34:0,field3c:phase,field44:91,field68:8,field6c:9,field70:10};f.api.dispatchGoal(f.owner,50,token);assert.equal(token.flag138,1);assert.equal(token.flag139,1);assert.deepEqual([token.field44,token.field68,token.field6c,token.field70],phase===0?[46,8,9,10]:phase===1?[29,30,505,0]:[91,8,9,10]);}
});

test('GoalLonely retry advances signed iteration and reloads manager after current goal mutation',()=>{
 const f=fixture();f.goals.field0[50]={field0:{address:0x5be5c4}};const before=f.owner.execution.field3d50,after={},token={field34:3,field3c:-1},calls=[];
 f.world.callNativePetManagerVirtual=(manager,slot)=>{calls.push(slot);assert.equal(token.field3c,0);if(slot===0xc){assert.equal(manager,before);return{set field34(v){assert.equal(v,0);f.owner.execution.field3d50=after;}};}assert.equal(manager,after);};
 f.api.dispatchGoal(f.owner,50,token);assert.deepEqual(calls,[0xc,0x14]);assert.equal(token.field34,3);
 for(const [status,phase,expected]of [[3,1,5],[3,2,5],[4,-1,5],[-1,0,-1],[1,0,1],[2,0,2],[5,0,5]]){const t={field34:status,field3c:phase};f.api.dispatchGoal(f.owner,50,t);assert.equal(t.field34,expected);assert.equal(t.flag139,1);assert.equal(t.flag138,undefined);}
});

test('GoalLonely captures status and phase before flag callbacks and preserves native failure prefix',()=>{
 const f=fixture();f.goals.field0[50]={field0:{address:0x5be5c4}};const token={field34:0,field3c:1,set flag139(v){assert.equal(v,1);this.field34=4;},set flag138(v){assert.equal(v,1);this.field3c=0;}};
 f.api.dispatchGoal(f.owner,50,token);assert.deepEqual([token.field34,token.field3c,token.field44,token.field68,token.field6c,token.field70],[4,0,29,30,505,0]);
 const retry={field34:3,field3c:0},error=Object.assign(Error('current goal'),{nativeCode:6});f.world.callNativePetManagerVirtual=()=>{throw error;};assert.throws(()=>f.api.dispatchGoal(f.owner,50,retry),e=>e===error);assert.deepEqual(retry,{field34:3,field3c:1,flag139:1});
});


test('plan task fallback retains selected descriptor through explicit suspension',()=>{
 const f=fixture(),descriptor={field0:{address:0x123456}},plan={field4:7};f.plans.field0[7]=descriptor;let calls=0;
 f.world.executeNativePlanVirtualTask=function*(selected,owner,p){assert.equal(selected,descriptor);assert.equal(owner,f.owner);assert.equal(p,plan);calls++;yield 'save';return 9;};
 const task=f.api.dispatchPlanTask(f.owner,plan);assert.equal(task.next().value,'save');f.plans.field0[7]=null;plan.field4=8;
 assert.deepEqual(task.next(),{done:true,value:9});assert.equal(calls,1);
});
