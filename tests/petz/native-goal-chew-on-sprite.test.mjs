import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
// GoalChewOnSprite53ab90..53ad2b (table5be31c) with hooked Pet and manager virtuals.
function fixture(results={}){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),current={field34:7},events=[],manager={field0:{address:0x1234}},owner={execution:{field0:{address:0x5b88c0},field3d50:manager,field330c:null}},targets=()=>{const head={};head.field4=head;head.field8=head;return{field130:{field4:0},head};},target=targets(),shell={field30:1};
 const world={...heap.hostServices,global66acf8:targets(),getShell:()=>shell,resolveReferenceLinkHead:t=>t.head,getNativeGoalRegistry:()=>({field0:Array.from({length:16},(_,i)=>i===15?{field0:{address:0x5be31c}}:null),field4:16}),
  callNativePetGoalOwnerVirtual:(o,slot,...args)=>{if(slot===0x454)return args[0];events.push([slot,...args.map(a=>a===target?'T':a)]);return results[slot]??0;},
  callNativePetManagerVirtual:(m,slot)=>{events.push(['m',slot]);return slot===0xc?current:undefined;}};
 const raw=world.allocateNativePetConstruction(320),token=createNativePetGoalNotification(world).projectGoal(createNativeHeapRecordViews(heap,raw),0);createNativeGoalTokens(owner,world).constructGoal(token);createNativeReferenceLink(world).assign(token.field8,target);
 const api=createNativePetGoalDispatch(world);return{world,owner,target,token,events,current,shell,run:()=>api.dispatchGoal(owner,15,token)};}
test('status0 gate and +358 acceptance choose stop or Plan96',()=>{
 const stop=fixture({0x35c:1});stop.run();assert.equal(stop.token.field34,5);assert.deepEqual(stop.events,[[0x35c,'T']]);
 const f=fixture({0x358:1});f.run();assert.deepEqual([f.token.field3c,f.token.field44,f.token.flag139],[0,96,1]);assert.deepEqual(f.events,[[0x35c,'T'],[0x358,'T']]);
});
test('phase1 selects Plan83 only when +39c, +330 and Shell+30 all hold, otherwise Plan64',()=>{
 for(const [r39c,r330,s30,plan] of[[1,1,1,83],[0,1,1,64],[1,0,1,64],[1,1,0,64]]){const f=fixture({0x39c:r39c,0x330:r330});f.shell.field30=s30;f.token.field68=9;f.token.field6c=9;f.run();
  assert.deepEqual([f.token.field3c,f.token.field44,f.token.field68,f.token.field6c],[1,plan,0,0]);assert.deepEqual(f.events.map(e=>e[0]),[0x35c,0x358,0x39c,...(r39c?[0x330]:[])]);}
});
test('a target already held as +330c selects Plan16',()=>{const f=fixture();f.owner.execution.field330c=f.target;f.run();assert.deepEqual([f.token.field3c,f.token.field44],[2,16]);});
test('status3 retries through the manager below phase2, otherwise pauses +3a0(10,666) and finishes',()=>{
 const f=fixture();f.token.field34=3;f.token.field3c=1;f.run();assert.equal(f.current.field34,0);assert.deepEqual(f.events,[['m',0xc],['m',0x14]]);assert.equal(f.token.field34,3);
 const g=fixture();g.token.field34=3;g.token.field3c=2;g.run();assert.deepEqual(g.events,[[0x3a0,10,666]]);assert.equal(g.token.field34,5);
});
test('status4 finishes on +358/+364 or after three retries',()=>{
 for(const slot of[0x358,0x364]){const f=fixture({[slot]:1});f.token.field34=4;f.run();assert.equal(f.token.field34,5);}
 const f=fixture();f.token.field34=4;f.token.field134=2;f.run();assert.deepEqual([f.token.field134,f.token.field34,f.current.field34],[3,4,0]);
 f.run();assert.deepEqual([f.token.field134,f.token.field34],[4,5]);
});
