import {createNativePlanAmbushPet} from '../../web/petz/native-plan-ambush-pet.js';
import {createNativePetState21} from '../../web/petz/native-pet-state21.js';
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
test('original male cat Plan3 docking State21 selected components preserve native defaults and compatible saves',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor,descriptor})=>{
 const registry=world.global66a810,peer=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a&&a!==actor&&isNativeBreedVtable(a.execution?.field0));assert.ok(peer,'original second pet owner');
 const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world),raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),baseline=heap.stackDiagnostics(),dispatch=createNativePetGoalDispatch(world);createNativeGoalTokens(actor,world).constructGoal(goal);
 world.getNativeAmbushPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeState21StackBytes=(a,n)=>{assert.equal(a,actor);assert.equal(n,40);return new Uint8Array(n).fill(0xa5);};
 goal.field4=11;links.assign(goal.field18,peer);goal.field44=3;const plan=goal.field40;links.assign(plan.field18,peer);plan.field28=1;plan.field34=1;assert.equal(plan.field4,3);
 for(const phase of[0,4]){plan.field38=phase;dispatch.dispatchPlan(actor,plan);assert.deepEqual(heap.stackDiagnostics(),baseline);}
 const gateApi=createNativePlanAmbushPet(world),beforeFrame=actor.execution.field302c,requiredFrame=gateApi.ownerVirtual(actor,actor.execution.field0,0x8b4,5);plan.field38=8;dispatch.dispatchPlan(actor,plan);assert.deepEqual(heap.stackDiagnostics(),baseline);
 if(beforeFrame===requiredFrame){assert.equal(actor.execution.field3d04,21);assert.equal(actor.execution.field4b1c,peer);}else{assert.equal(actor.execution.field4b30,41);assert.equal(plan.field38,29);}
 context.diagnostic(`actual Plan3 phase8 gate frame ${beforeFrame}, mapped frame ${requiredFrame}; ${beforeFrame===requiredFrame?'docked into State21':'native phase28 action41 fallback'}`);
 // Select the actual docking wrapper with original mapped balls. No frame,
 // script completion, or action status is fabricated to force phase8's gate.
 const ambush=createNativePlanAmbushPet(world),s=actor.execution;s.field3c78=ambush.ownerVirtual(actor,s.field0,0xe8,20);s.field3c7c=ambush.ownerVirtual(peer,peer.execution.field0,0xe8,16);s.field3c80=-999;
 ambush.ownerVirtual(actor,s.field0,0x650,peer,224);assert.equal(s.field3d04,21);assert.equal(s.field4b1c,peer);assert.ok([1,224].includes(s.field4b30));assert.deepEqual(heap.stackDiagnostics(),baseline);
 const docking=createNativePetState21(world);docking.execute(actor,0,0);assert.deepEqual(heap.stackDiagnostics(),baseline);docking.execute(actor,0,1);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic(`selected Plan3 phases0/4 and actual +650 State21 entry/body/exit; action ${s.field4b30}, original mapped balls ${s.field3c78}/${s.field3c7c}`);
 notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);assert.deepEqual(heap.stackDiagnostics(),baseline);
 createNativePetSaveSynchronization(world).synchronize(actor,1);const info=actor.execution.field4b64,framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const allocations=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const before=createNativePetSaveOutput(),after=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeRelationships(info.field5bb7c,before);writer.writeRelationships(loaded.field5bb7c,after);assert.deepEqual(after.copyBytes(),before.copyBytes());assert.ok(loaded.field5bb7c!==info.field5bb7c);createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),allocations);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic('selected Plan3 phases0/4 and docking wrapper/State21 with actual original Alley references, compatible independent save/reload and owner teardown; no natural ambush completion or numeric peer-change claim');
}}));
