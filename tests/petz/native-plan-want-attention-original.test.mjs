import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {getNativePlanRegistry} from '../../web/petz/native-behavior-registry.js';
// GoalAffectionToCursor536e40 gives a dog (adjective1=1) plan107 on a trait-9 roll;
// the plan dispatch must route the registered PlanWantAttention table 5bec38.
test('original saved dog plan 107 wantAttention dispatches every phase through the plan registry',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,primaryName:'Chip',primaryBreed:'Scottie',primaryDefinitionPath:String.raw`\Resource\Dogz\Scottie.dog`,afterLiveTicks:async({world,heap,actor})=>{
 assert.equal(getNativePlanRegistry(world).field0[107].field0.address,0x5bec38);assert.equal(actor.execution.field3ac8,1);
 const raw=world.allocateNativePetConstruction(320),notifications=createNativePetGoalNotification(world),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),links=createNativeReferenceLink(world);
 createNativeGoalTokens(actor,world).constructGoal(goal);goal.field4=3;links.assign(goal.field8,world.global66a338);
 const plan=goal.field40,dispatch=createNativePetGoalDispatch(world),before=heap.stackDiagnostics();plan.field4=107;plan.field34=0;plan.field38=0;
 dispatch.dispatchPlan(actor,plan);assert.equal(plan.field34,1);assert.equal(plan.field14,world.global66a338);assert.equal(actor.execution.field3d68,64);
 for(const phase of [4,8,9,10,7]){plan.field38=phase;dispatch.dispatchPlan(actor,plan);assert.deepEqual(heap.stackDiagnostics(),before);}
 context.diagnostic(`plan107 phases 0,4,8,9,10,7 ran; phase now ${plan.field38}`);
 links.assign(plan.field8,world.global66acf8);links.assign(goal.field8,world.global66acf8);notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);
}}));
