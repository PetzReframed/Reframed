import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {createNativePlanNaughtyMetascript} from '../../web/petz/native-plan-naughty-metascript.js';
import {createNativePlanNaughtyMakeAMess} from '../../web/petz/native-plan-naughty-make-a-mess.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';

for(const selected of [57,58])test(`original writable male cat naughty Plan${selected} executes actual native children`,context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap,actor})=>{
 world.getNativeNaughtyMessPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);
 for(const n of ['invokeNativeNaughtyMetascriptPlanOwnerVirtual','invokeNativeNaughtyMetascriptPlanManagerVirtual','invokeNativeNaughtyMessPlanOwnerVirtual','invokeNativeNaughtyMessPlanManagerVirtual'])assert.equal(world[n],undefined);
 const raw=world.allocateNativePetConstruction(320),notifications=createNativePetGoalNotification(world),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),links=createNativeReferenceLink(world);
 createNativeGoalTokens(actor,world).constructGoal(goal);goal.field4=61;goal.field38=98;links.assign(goal.field8,world.global66acf8);links.assign(goal.field18,world.global66acf8);
 createNativeGoalInsertion(actor,world).addGoal(actor.execution.field3d50,goal);notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);
 const live=actor.execution.field3d50.field14.find(g=>g.field4===61);assert.ok(live);live.field34=1;live.field44=selected;live.field68=575;const plan=live.field40;assert.equal(plan.field4,selected);plan.field38=0;const api=selected===57?createNativePlanNaughtyMetascript(world):createNativePlanNaughtyMakeAMess(world);
 const before=heap.stackDiagnostics();api.execute(actor,plan);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic(`native initial Plan${selected} phase${plan.field38} target${plan.field14?.execution?.field3694??null} mode${plan.field28} count${plan.field50}`);
 if(selected===58&&(plan.field14===null||plan.field14===0)){assert.equal(plan.field4,58);assert.equal(plan.field28,0);assert.equal(plan.field50,0);assert.equal(plan.field38,73);context.diagnostic("original Case query returned no mess target; native Plan58 phase72 notification/completion advanced to73");return;}
 // These are explicit component entries after original initialization, not a
 // claim that the whole naughty behavior naturally completed.
 for(const phase of selected===57?[4,8]:[4,8,16,20,68,72]){plan.field38=phase;api.execute(actor,plan);assert.deepEqual(heap.stackDiagnostics(),before);context.diagnostic(`actual naughty Plan${selected} phase${phase} completed`);}
}}));
