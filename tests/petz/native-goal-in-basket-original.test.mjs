import {isNativeLairTable} from '../../web/petz/native-family-room-lair.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens,createNativePettingCleanup} from '../../web/petz/native-petting-cleanup.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {createNativePetState} from '../../web/petz/native-pet-state.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

for(const accepted of [false,true])test(`original writable male cat Basket ${accepted?'accepts original Case':'rejects original Lair'} through native target gates`,context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor,area})=>{
 for(const name of ['EnterBasketState','InBasketState','PetBasketHelpers'])world['getNative'+name+'StackBytes']=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeBasketPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);
 const registry=world.global66a810,lair=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a?.execution&&isNativeLairTable(a.execution.field0)&&a.execution.field3b64===area),target=world.global66ab54;assert.ok(lair);assert.ok(target);
 assert.equal(world.callNativePetGoalOwnerVirtual,undefined);assert.equal(world.callNativePetManagerVirtual,undefined);
 const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world),manager=actor.execution.field3d50,before=heap.stackDiagnostics();
 function add(target){const raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0);createNativeGoalTokens(actor,world).constructGoal(goal);goal.field4=45;goal.field38=98;goal.field28=0;links.assign(goal.field8,target);links.assign(goal.field18,world.global66acf8);createNativeGoalInsertion(actor,world).addGoal(manager,goal);notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);return manager.field14.find(g=>g.field4===45);}
 // Separate native owners prevent the rejection's priority99 Pause goal from
 // preempting the accepted Case scenario. Neither target flag is changed.
 const selected=accepted?target:lair;assert.equal(lair.execution.flag3667,0);const live=add(selected);assert.ok(live);assert.equal(manager.field14[0],live);manager.flag20=1;createNativePettingCleanup(actor,world).updateGoals(manager);assert.equal(lair.execution.flag3667,0);assert.deepEqual(heap.stackDiagnostics(),before);
 if(!accepted){assert.ok(!manager.field14.some(g=>g.field4===45));assert.equal(manager.field14[0].field4,68);context.diagnostic('original Lair rejected and retired; actual manager selected Pause68');return;}
 assert.equal(live.field4,45);assert.equal(live.field34,1);context.diagnostic(JSON.stringify({goal:live.field4,status:live.field34,plan:live.field44,phase:live.field40.field38,target:target.execution.field3694}));
 assert.equal(live.field44,40);const plan=live.field40;assert.equal(plan.field14,target);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic('actual Basket Plan40 initial approach completed');
 assert.equal(plan.field38,9);assert.equal(actor.execution.field4b1c,target);assert.deepEqual(heap.stackDiagnostics(),before);assert.equal(live.field38,100);context.diagnostic(JSON.stringify({basketState:actor.execution.field3d04,basketType:actor.execution.field3e84}));
 // Explicit state-entry coverage follows the manager's real Plan40 entry.
 for(const state of [40,41,42]){createNativePetState(actor,world).newState(state);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic(`actual basket state ${state} entry completed`);}
}}));
