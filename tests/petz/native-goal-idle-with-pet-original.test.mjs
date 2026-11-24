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
test('original male cat idle-with-pet selected component phases enter paired state and save compatible relationships',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor,descriptor})=>{
 world.getNativeGroomOtherStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativePetSocialPairStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativePersonalityPairWriteStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeMaltoScriptStateStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 const registry=world.global66a810,peer=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a&&a!==actor&&isNativeBreedVtable(a.execution?.field0));assert.ok(peer,'original second pet owner');
 const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world),raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),baseline=heap.stackDiagnostics(),dispatch=createNativePetGoalDispatch(world);createNativeGoalTokens(actor,world).constructGoal(goal);
 goal.field4=44;goal.field34=0;goal.field3c=0;goal.field28=1;links.assign(goal.field8,peer);links.assign(goal.field18,peer);
 dispatch.dispatchGoal(actor,44,goal);assert.deepEqual([goal.field44,goal.field68,goal.field6c,goal.field70,goal.flag139],[30,1,50,20,1]);assert.deepEqual(heap.stackDiagnostics(),baseline);
 // Select the coordinator's paired phase directly, without pretending the
 // natural approach completed or replacing RNG/virtual dispatch results.
 goal.field3c=1;dispatch.dispatchGoal(actor,44,goal);const pair=[goal.field68,goal.field6c];assert.ok([[311,312],[313,314],[321,322],[323,324],[339,340]].some(p=>p.every((v,i)=>v===pair[i])));assert.deepEqual([goal.field44,goal.field70,goal.flag138],[50,0,1]);assert.ok(goal.field14===peer&&goal.field24===peer);assert.deepEqual(heap.stackDiagnostics(),baseline);
 const plan=goal.field40;plan.field4=50;plan.field34=0;plan.field38=0;plan.field28=pair[0];plan.field2c=pair[1];plan.field30=0;links.assign(plan.field18,peer);dispatch.dispatchPlan(actor,plan);
 assert.equal(actor.execution.field3d04,2);assert.deepEqual([actor.execution.field3e78,actor.execution.field3e7c],pair);assert.ok(actor.execution.field4b2c===peer&&actor.execution.field3cdc===peer);assert.deepEqual(heap.stackDiagnostics(),baseline);
 notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);assert.ok(actor.execution.field4b2c===peer,'state reference remains owned independently of selected goal');
 createNativePetSaveSynchronization(world).synchronize(actor,1);const info=actor.execution.field4b64,framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const allocations=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const before=createNativePetSaveOutput(),after=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeRelationships(info.field5bb7c,before);writer.writeRelationships(loaded.field5bb7c,after);assert.deepEqual(after.copyBytes(),before.copyBytes());assert.ok(loaded.field5bb7c!==info.field5bb7c);createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),allocations);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic('selected Goal44 approach/paired phases, actual Plan50 State2 entry, independent relationship save/reload and outer actor teardown; no natural numeric-change claim');
}}));
