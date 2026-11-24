import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
// Explicit component phases exercise real decisions/handlers. This is not a
// natural interaction or numeric relationship-change acceptance test.
test('original male cat AdoptionKitFaceoff Goal1 and Plan1 selected phases preserve native ownership and saves',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor,descriptor})=>{
 const registry=world.global66a810,peer=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a&&a!==actor&&isNativeBreedVtable(a.execution?.field0));assert.ok(peer,'original second pet owner');
 const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world),raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),baseline=heap.stackDiagnostics(),dispatch=createNativePetGoalDispatch(world);createNativeGoalTokens(actor,world).constructGoal(goal);
 world.getNativeAdoptionKitFaceoffPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);
 goal.field4=1;goal.field34=0;goal.flag139=1;links.assign(goal.field8,peer);links.assign(goal.field18,peer);
 dispatch.dispatchGoal(actor,1,goal);assert.equal(goal.field44,1);assert.equal(goal.flag139,0);assert.deepEqual(heap.stackDiagnostics(),baseline);
 const plan=goal.field40;links.assign(plan.field8,peer);links.assign(plan.field18,peer);
 plan.field34=0;plan.field38=0;dispatch.dispatchPlan(actor,plan);assert.equal(plan.field34,1);assert.equal(plan.field58,0);assert.equal(actor.execution.field3d68,128);assert.equal(actor.execution.field3dd8.fieldc,peer);assert.deepEqual(heap.stackDiagnostics(),baseline);
 plan.field38=4;dispatch.dispatchPlan(actor,plan);assert.equal(actor.execution.field3d68,64);assert.deepEqual(heap.stackDiagnostics(),baseline);
 plan.field38=8;dispatch.dispatchPlan(actor,plan);assert.equal(actor.execution.field4b30,609);assert.equal(actor.execution.field4b1c,peer);assert.equal(actor.execution.field4b2c,peer);assert.deepEqual(heap.stackDiagnostics(),baseline);
 notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);assert.deepEqual(heap.stackDiagnostics(),baseline);
 createNativePetSaveSynchronization(world).synchronize(actor,1);const info=actor.execution.field4b64,framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const allocations=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const before=createNativePetSaveOutput(),after=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeRelationships(info.field5bb7c,before);writer.writeRelationships(loaded.field5bb7c,after);assert.deepEqual(after.copyBytes(),before.copyBytes());assert.ok(loaded.field5bb7c!==info.field5bb7c);createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),allocations);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic('actual Goal1→Plan1 dispatch, selected native phases0/4 locomotion with persistent target reference and phase8 action609, independent compatible save/reload and outer owner teardown; no completed faceoff or natural numeric relationship change claimed');
}}));
