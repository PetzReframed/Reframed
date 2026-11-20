import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetManagers} from '../../web/petz/native-pet-managers.js';
import {initializeNativeBehaviorRegistries} from '../../web/petz/native-behavior-registry.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
 const world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>0,resolveReferenceLinkHead:target=>target.head};
 const owner=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');
 owner.execution.field0={address:0x5b7e28};owner.execution.field330c=null;
 initializeNativeBehaviorRegistries(world);
 const manager=createNativePetManagers(owner,world).constructGoalManager(world.allocateNativePetConstruction(0x174));
 owner.execution.field3d50=manager;manager.field10=owner;
 const token=manager.field14[0];token.field34=0;token.field28=0;
 const target=()=>{const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;return{field130:{field4:0},head};};
 return{heap,world,owner,manager,token,target,api:createNativePetGoalDispatch(world)};
}

test('canonical goal94 uses the embedded plan90 and retains flags/targets outside its writes',()=>{
 const f=fixture(),t=f.token,first=f.target();createNativeReferenceLink(f.world).assign(t.field8,first);
 t.field28=-7;t.flag138=23;t.flag139=9;t.field6c=81;
 f.api.dispatchGoal(f.owner,94,t);
 assert.equal(t.flag139,0);assert.equal(t.flag138,23);assert.equal(t.field3c,1);
 assert.equal(t.field40.field4,90);assert.equal(t.field40.field28,-7);
 assert.equal(t.field6c,81);assert.equal(t.field14,first);assert.equal(t.field40.field14,null);
 const bytes=f.heap.bytes(t),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 assert.equal(data.getInt32(0x44,true),90);assert.equal(data.getInt32(0x68,true),-7);
});

test('candidate is retained through plan-first then goal-first linkage and fresh owner comparison',()=>{
 const f=fixture(),t=f.token,picked=f.target(),previous=f.target(),events=[];
 createNativeReferenceLink(f.world).assign(t.field8,previous);
 createNativeReferenceLink(f.world).assign(t.field40.field8,previous);
 f.world.callNativePetGoalOwnerVirtual=(owner,slot,...args)=>{assert.equal(owner,f.owner);assert.equal(slot,0x380);assert.deepEqual(args,[f.owner,0,0,0,0,6,-1]);return picked;};
 f.world.resolveReferenceLinkHead=target=>{
  assert.equal(target,picked);events.push(t.field14===picked?'goal':'plan');
  if(events.length===1){assert.equal(t.field40.field14,picked);assert.equal(t.field14,previous);}
  else{f.owner.execution.field330c=picked;t.field28=17;}
  return target.head;
 };
 f.api.dispatchGoal(f.owner,94,t);
 assert.deepEqual(events,['plan','goal']);assert.equal(previous.head.field4,previous.head);
 assert.equal(t.field40.field14,picked);assert.equal(t.field14,picked);
 assert.equal(picked.head.field4,t.field8);assert.equal(t.field8.field4,t.field40.field8);
 assert.equal(t.field3c,1);assert.equal(t.field40.field4,90);assert.equal(t.field40.field28,17);
});

test('uncarried candidate selects pickup plan64 with both argument stores',()=>{
 const f=fixture(),target=f.target();f.world.callNativePetGoalOwnerVirtual=()=>target;
 f.token.field6c=12;f.api.executeSSBringPropGoal(f.owner,f.token);
 assert.equal(f.token.field3c,0);assert.equal(f.token.field40.field4,64);
 assert.equal(f.token.field40.field28,0);assert.equal(f.token.field40.field2c,0);
});

test('actual empty scene query clears both retained targets and terminates without a random draw',()=>{
 const f=fixture(),t=f.token,old=f.target(),links=createNativeReferenceLink(f.world);
 links.assign(t.field40.field8,old);links.assign(t.field8,old);
 f.world.global66a820={field110:[],field114:0,flag109:0};
 f.world.getNativePetCandidateSelectionStackBytes=n=>new Uint8Array(n).fill(0xa5);
 f.world.nextRandom=()=>{throw Error('empty query must not draw');};
 t.field44=41;const allocations=f.heap.diagnostics().heapAllocations;
 f.api.executeSSBringPropGoal(f.owner,t);
 assert.equal(t.field34,5);assert.equal(t.field40.field14,null);assert.equal(t.field14,null);
 assert.equal(t.field40.field4,41);assert.equal(old.head.field4,old.head);
 assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.heap.diagnostics().heapAllocations,allocations);
});

test('phase3 resets the manager current goal and reloads a replaced manager before updating',()=>{
 const f=fixture(),current={field34:8},replacement={field0:{address:123}},events=[];
 f.token.field34=3;f.token.field3c=0;
 f.world.callNativePetManagerVirtual=(manager,slot)=>{
  events.push(slot);
  if(slot===0xc){assert.equal(manager,f.manager);f.owner.execution.field3d50=replacement;return current;}
  assert.equal(slot,0x14);assert.equal(manager,replacement);assert.equal(current.field34,0);
 };
 f.api.executeSSBringPropGoal(f.owner,f.token);
 assert.deepEqual(events,[0xc,0x14]);assert.equal(f.token.field34,3);
});

test('terminal and untouched phases preserve native phase and flag behavior',()=>{
 for(const [phase,step,result] of [[3,1,5],[3,-1,5],[4,0,5],[-1,0,-1],[1,0,1],[2,0,2],[5,0,5]]){
  const f=fixture();f.token.field34=phase;f.token.field3c=step;f.token.flag138=19;
  f.api.executeSSBringPropGoal(f.owner,f.token);
  assert.equal(f.token.field34,result);assert.equal(f.token.flag139,0);assert.equal(f.token.flag138,19);
 }
});

test('failed native second-target link preserves first publication and does not select a plan',()=>{
 const f=fixture(),picked=f.target(),signal={nativeCode:7};let links=0;
 f.world.callNativePetGoalOwnerVirtual=()=>picked;
 f.world.resolveReferenceLinkHead=()=>{if(++links===2)throw signal;return picked.head;};
 f.token.field44=41;
 assert.throws(()=>f.api.executeSSBringPropGoal(f.owner,f.token),error=>error===signal);
 assert.equal(f.token.field40.field14,picked);assert.equal(picked.head.field4,f.token.field40.field8);
 assert.equal(f.token.field14,picked);assert.equal(f.token.field8.field4,f.token.field8);
 assert.equal(f.token.field44,41);assert.equal(f.token.field34,0);assert.equal(f.token.flag139,0);
});
