import {createNativePetState13} from '../../web/petz/native-pet-state13.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativePlanEnterPetDoor} from '../../web/petz/native-plan-enter-pet-door.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

test('original writable male cat state13 executes actual native children',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap,actor})=>{
 world.getNativeEnterPetDoorPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeDoorSelectionStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeState13StackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 assert.equal(world.invokeNativeEnterPetDoorPlanVirtual,undefined);assert.equal(world.invokeNativeEnterPetDoorPlanManagerVirtual,undefined);
 const raw=world.allocateNativePetConstruction(320),notifications=createNativePetGoalNotification(world),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),links=createNativeReferenceLink(world);
 createNativeGoalTokens(actor,world).constructGoal(goal);goal.field4=25;goal.field38=75;links.assign(goal.field8,world.global66acf8);links.assign(goal.field18,world.global66acf8);
 createNativeGoalInsertion(actor,world).addGoal(actor.execution.field3d50,goal);notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);
 const live=actor.execution.field3d50.field14.find(g=>g.field4===25);assert.ok(live);createNativePetGoalDispatch(world).dispatchGoal(actor,25,live);const plan=live.field40;assert.equal(plan.field4,26);
 const before=heap.stackDiagnostics();createNativePlanEnterPetDoor(world).execute(actor,plan);assert.deepEqual(heap.stackDiagnostics(),before);for(const phase of [0,1,4,5]){plan.field38=phase;createNativePlanEnterPetDoor(world).execute(actor,plan);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic(`actual enter door phase ${phase} completed`);}createNativePetState13(world).execute(actor,1,0);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic(JSON.stringify({goal:live.field4,plan:plan.field4,status:plan.field34,phase:plan.field38,selectedPeer:actor.execution.field4bac?.nativeKind??null}));
}}));
