import { createNativePetStateDispatch } from '../web/native-pet-state-dispatch.js';
import { createNativeRuntimeMemory } from '../web/native-runtime-memory.js';
import { initializeNativeBehaviorRegistries } from '../web/native-behavior-registry.js';
import { NATIVE_UTILITY_SPRITE_VTABLES } from '../web/native-pet-utility-sprites.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativePetStateVirtuals } from '../web/native-pet-state-virtuals.js';
const table = { address: 0x5b7e28 };

test('native petting descriptor dispatch reaches all four actual state exit bodies',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),events=[],world={...heap.hostServices,nextRandom:()=>0,setPurring:(a,n)=>events.push(['purr',n]),lookForward:()=>events.push(['forward']),resetEyelids:()=>events.push(['reset'])};initializeNativeBehaviorRegistries(world);
 const actor={execution:{field0:table},stateMachine:{field8:0}},api=createNativePetStateDispatch(world);
 for(const state of [52,53,54,55])api.dispatch(actor,{field4:state},0,1);
 assert.deepEqual(events,[['purr',0],['forward'],['reset'],['reset']]);
});

test('native eyelid virtuals preserve original ordered aims and leave slant unchanged for open/closed eyes',()=>{
 for(const [slot,eye,slant]of [[0x3b8,20,10],[0x3bc,100,null],[0x3c0,0,null],[0x3cc,65,20]]){
  const f=fixture();f.api.invoke(f.actor,table,slot);
  assert.deepEqual(f.events.filter(e=>e[1]==='field10'),[[0x6e8,'field10',eye],[0x630,'field10',eye],...(slant===null?[]:[[0x858,'field10',slant],[0x7a0,'field10',slant]])]);
  if(slant===null)assert.equal(f.actor.fudgers['0x858'].field10,-5);
 }
});
test('state trait virtuals read actual personality owner and keep original empty increment body',()=>{
 const f=fixture(),source={field4:43,field8:0,fieldc:100,flag10:1,flag11:0,flag12:1,field14:7,field18:60,field1c:0};
 f.actor.execution.field4b64={field5bb84:{field4:[source]}};f.actor.execution.field3d44={field14:f.actor};
 assert.equal(f.api.invoke(f.actor,table,0x414,f.actor,0),50);assert.equal(f.api.invoke(f.actor,table,0x410,0,10,20),15);
 const before={...source};f.api.invoke(f.actor,table,0x41c,f.actor,0,1);assert.deepEqual(source,before);
});
function fixture() {
  const events = [], actor = { execution: { field0: table }, fudgers: {} };
  for (const offset of [0x630,0x6e8,0x7a0,0x858]) actor.fudgers[`0x${offset.toString(16)}`] = new Proxy({
    field0: 0, field8: 99, field10: -5, field30: 0x7fffffff,
    field40: 1, field44: 2, field50: 3, field54: 4, field60: 5, field64: 6,
  }, { set(object, key, value) { events.push([offset,key,value]); object[key] = value; return true; } });
  const world = {}, api = createNativePetStateVirtuals(world);
  return { actor, events, world, api };
}
test('state eyebrow entry resets four Fudgers before ordered target stores, preserving default bits', () => {
  const f = fixture(); f.api.invoke(f.actor, table, 0x3b4);
  assert.deepEqual(f.events.filter(x=>x[1]==='field10'), [[0x6e8,'field10',20],[0x630,'field10',20],[0x858,'field10',0],[0x7a0,'field10',0]]);
  const firstTarget = f.events.findIndex(x=>x[1]==='field10');
  assert.equal(f.events.slice(0,firstTarget).filter(x=>x[1]==='field8').length,4);
  for (const state of Object.values(f.actor.fudgers)) {
    assert.equal(state.field8,2); assert.deepEqual([state.field38,state.field3c,state.field48,state.field4c,state.field58,state.field5c],[1,2,3,4,5,6]);
  }
});
test('emotion eyebrow targets do not reset current speed or alter stored rates', () => {
  const f=fixture(); f.api.invoke(f.actor,table,0x3c4);
  assert.deepEqual(f.events.filter(x=>x[1]==='field10'),[[0x6e8,'field10',30],[0x630,'field10',30],[0x858,'field10',40],[0x7a0,'field10',40]]);
  assert.equal(f.events.some(x=>x[1]==='field48'),false);
});
test('captured table dispatch survives receiver mutation and unknown tables remain explicit', () => {
  const f=fixture(); f.actor.execution.field0={}; f.actor.execution.field32fc=123;
  assert.equal(f.api.invoke(f.actor,table,0x100),123);
  assert.throws(()=>f.api.invoke(f.actor,{},0x100),/invokeUnknownNativePetStateVirtual/);
});
test('blocking goal predicate reloads actual manager virtual receiver on the second read', () => {
  const f=fixture(), replacement={field0:table};
  f.actor.execution.field3d50={field0:{}};
  const calls=[];
  f.world.callNativePetManagerVirtual=(manager,slot)=>{
    calls.push([manager,slot]); f.actor.execution.field3d50=replacement;
    return calls.length===1 ? {field4:86} : {field28:1};
  };
  assert.equal(f.api.invoke(f.actor,table,0x310),true);
  assert.equal(calls.length,2); assert.equal(calls[1][0],replacement);
});
test('frame tick skip retains untouched output cell and uses actual PopPetScript guard', () => {
  const f=fixture(), output={field0:0x12345678};
  f.actor.execution.field3e18=77; f.world.getPetFrameUpdateTick=()=>77;
  assert.equal(f.api.invoke(f.actor,table,0x4a0,output),true);
  assert.equal(output.field0,0x12345678);
});

test('state3 null held pointer skips release branch while preserving actual ordered entry writes', () => {
  const heap=createNativeRuntimeMemory({allocateBytes:size=>new Uint8Array(size).fill(0xa5)});
  const world={...heap.hostServices,nextRandom:()=>0};
  initializeNativeBehaviorRegistries(world);
  const owner={execution:{field0:table,field322c:0,field3228:0,field3dd4:{},flag3d71:1,field3ef4:null,field3d84:4}}, calls=[];
  world.invokeNativePetStateVirtual=(actor,captured,slot)=>{
    assert.equal(actor,owner); assert.equal(captured,table); calls.push(slot);
    if(slot===0x310)return false;
    if(slot===0x100)return null;
    if(slot===0x2e8)return 0;
    if(slot===0x4a0)return true;
    assert.fail(`unexpected native virtual ${slot.toString(16)}`);
  };
  createNativePetStateDispatch(world).dispatch(owner,{field4:3},1,0);
  assert.deepEqual(calls,[0x310,0x100,0x2e8,0x4a0]);
  assert.equal(owner.execution.flag3ea0,1); assert.equal(owner.execution.flag4b88,1);
  assert.equal(owner.execution.flag3d70,0);
});
test('shelf predicate handles real absent Case without fabricating target classifications', () => {
  const f=fixture(); f.world.global66ab54=null;
  assert.equal(f.api.invoke(f.actor,table,0x348,{execution:{field0:NATIVE_UTILITY_SPRITE_VTABLES.root}}),false);
  const target={execution:{field0:table},stateMachine:{field0:{address:0x5b7dc0},field4:1}};
  assert.equal(f.api.invoke(f.actor,table,0x348,target),false);
  target.stateMachine.field4=3;
  assert.equal(f.api.invoke(f.actor,table,0x348,target),false);
});

test('shelf state-machine branch depends on actual target1c result rather than IsPet classification',()=>{
 const f=fixture(),target={execution:{field0:{address:7}},stateMachine:{field0:{address:0x5b7dc0},field4:1}};
 f.world.invokeUnknownNativeStateTargetVirtual=(receiver,slot)=>{assert.equal(receiver,target);assert.equal(slot,0x1c);return 0x101;};
 assert.equal(f.api.invoke(f.actor,table,0x348,target),true);target.stateMachine.field4=3;assert.equal(f.api.invoke(f.actor,table,0x348,target),false);
});
