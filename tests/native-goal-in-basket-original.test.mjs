import {isNativeLairTable} from '../web/native-family-room-lair.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-original.test.mjs';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {createNativePetGoalNotification} from '../web/native-pet-goal-notification.js';
import {createNativeGoalTokens,createNativePettingCleanup} from '../web/native-petting-cleanup.js';
import {createNativeGoalInsertion} from '../web/native-goal-insertion.js';
import {createNativePetGoalDispatch} from '../web/native-pet-goal-dispatch.js';
import {createNativePetState} from '../web/native-pet-state.js';
import {createNativeReferenceLink} from '../web/native-reference-link.js';

test('original writable Pouncer Basket goal uses original Family Room Lair and native target gates',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor})=>{
 for(const name of ['EnterBasketState','InBasketState','PetBasketHelpers'])world['getNative'+name+'StackBytes']=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeBasketPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);
 const registry=world.global66a810,target=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a?.execution&&isNativeLairTable(a.execution.field0));assert.ok(target);
 assert.equal(world.callNativePetGoalOwnerVirtual,undefined);assert.equal(world.callNativePetManagerVirtual,undefined);
 const raw=world.allocateNativePetConstruction(320),notifications=createNativePetGoalNotification(world),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),links=createNativeReferenceLink(world);
 createNativeGoalTokens(actor,world).constructGoal(goal);goal.field4=45;goal.field38=98;goal.field28=0;links.assign(goal.field8,target);links.assign(goal.field18,world.global66acf8);
 createNativeGoalInsertion(actor,world).addGoal(actor.execution.field3d50,goal);notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);
 const live=actor.execution.field3d50.field14.find(g=>g.field4===45);assert.ok(live);const before=heap.stackDiagnostics(),manager=actor.execution.field3d50;assert.equal(manager.field14[0],live);manager.flag20=1;createNativePettingCleanup(actor,world).updateGoals(manager);assert.deepEqual(heap.stackDiagnostics(),before);
 assert.equal(live.field38,100);assert.ok(live.field34===5||[40,96].includes(live.field44));context.diagnostic(JSON.stringify({goal:live.field4,status:live.field34,plan:live.field44,target:target.execution.field3694}));
 assert.equal(live.field44,40);const plan=live.field40;assert.equal(plan.field14,target);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic('actual Basket Plan40 initial approach completed');
 plan.field38=8;createNativePetGoalDispatch(world).dispatchPlan(actor,plan);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic(JSON.stringify({basketState:actor.execution.field3d04,basketType:actor.execution.field3e84}));
 for(const state of [40,41,42]){createNativePetState(actor,world).newState(state);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic(`actual basket state ${state} entry completed`);}
}}));
