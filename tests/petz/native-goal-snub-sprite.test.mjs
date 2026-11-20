import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
// GoalSnubSprite54ca50..54cb2a (table5be8f8): Plan86 and both target references.
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),owner={execution:{field0:{address:0x5b88c0}}},targets=()=>{const head={};head.field4=head;head.field8=head;return{field130:{field4:0},head};},target=targets(),empty=targets(),world={...heap.hostServices,global66acf8:empty,resolveReferenceLinkHead:t=>t.head,getNativeGoalRegistry:()=>({field0:Array.from({length:92},(_,i)=>i===91?{field0:{address:0x5be8f8}}:null),field4:92})},raw=world.allocateNativePetConstruction(320),token=createNativePetGoalNotification(world).projectGoal(createNativeHeapRecordViews(heap,raw),0),links=createNativeReferenceLink(world);createNativeGoalTokens(owner,world).constructGoal(token);links.assign(token.field18,target);const api=createNativePetGoalDispatch(world);return{heap,world,owner,target,empty,token,links,run:()=>api.dispatchGoal(owner,91,token)};}
test('status0 publishes Plan86 with flag138 and copies the goal target into plan and goal references',()=>{
 const f=fixture();f.run();assert.equal(f.token.field44,86);assert.deepEqual([f.token.flag138,f.token.flag139],[1,1]);assert.equal(f.token.field40.field14,f.target);assert.equal(f.token.field14,f.target);
 createNativePetGoalNotification(f.world).destroyGoal(f.token);assert.equal(f.target.head.field4,f.target.head);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('an Empty goal target leaves both references untouched',()=>{
 const f=fixture();f.links.assign(f.token.field18,f.empty);f.run();assert.equal(f.token.field44,86);assert.notEqual(f.token.field14,f.empty);assert.notEqual(f.token.field40.field14,f.empty);
});
test('only signed statuses3/4 finish with5; other statuses keep the plan',()=>{
 for(const status of[-1,1,2,3,4,5]){const f=fixture();f.token.field34=status;f.token.field44=99;f.run();assert.equal(f.token.field34,status===3||status===4?5:status);assert.equal(f.token.field44,99);assert.equal(f.token.flag139,1);}
});
