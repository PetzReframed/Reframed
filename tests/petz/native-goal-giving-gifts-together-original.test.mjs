import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {isNativeBreedVtable} from '../../web/native-breed-startup-values.js';
import {createNativeHeapRecordViews} from '../../web/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/native-reference-link.js';
import {createNativePetGoalDispatch} from '../../web/native-pet-goal-dispatch.js';
import {createNativePetSaveSynchronization} from '../../web/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/native-pet-save-framing.js';
import {createNativePetSaveDeserialization} from '../../web/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/native-pet-save-input.js';
import {createNativePetSaveWriting} from '../../web/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/native-pet-save-output.js';
import {constructNativePetzInfo} from '../../web/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/native-petz-info-destruction.js';
// Explicit component phases exercise real decisions/handlers. This is not a
// natural interaction or numeric relationship-change acceptance test.
test('original Pouncer giving-gifts-together selected goal phases preserve references and save compatible relationships',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor,descriptor})=>{
 const registry=world.global66a810,peer=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a&&a!==actor&&isNativeBreedVtable(a.execution?.field0));assert.ok(peer,'original second pet owner');
 const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world),raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),baseline=heap.stackDiagnostics(),dispatch=createNativePetGoalDispatch(world);createNativeGoalTokens(actor,world).constructGoal(goal);
 goal.field4=30;goal.field34=0;goal.field3c=0;goal.field28=1;links.assign(goal.field8,peer);links.assign(goal.field18,peer);
 dispatch.dispatchGoal(actor,30,goal);assert.deepEqual([goal.field44,goal.field68,goal.field6c,goal.field70,goal.flag139],[30,1,31,20,1]);assert.deepEqual(heap.stackDiagnostics(),baseline);
 // Select phase1 directly: the original chooses Plan31 givingGifts,
 // whose executor is a separate boundary, not Plan50/State2 pair coordination.
 goal.field3c=1;dispatch.dispatchGoal(actor,30,goal);assert.deepEqual([goal.field44,goal.field68,goal.flag139],[31,1,1]);assert.ok(goal.field14===peer&&goal.field24===peer);assert.deepEqual(heap.stackDiagnostics(),baseline);
 // The selected component owns two real intrusive references until destroyed.
 assert.ok(goal.field8.fieldc===peer&&goal.field18.fieldc===peer);notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);assert.deepEqual(heap.stackDiagnostics(),baseline);
 createNativePetSaveSynchronization(world).synchronize(actor,1);const info=actor.execution.field4b64,framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const allocations=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const before=createNativePetSaveOutput(),after=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeRelationships(info.field5bb7c,before);writer.writeRelationships(loaded.field5bb7c,after);assert.deepEqual(after.copyBytes(),before.copyBytes());assert.ok(loaded.field5bb7c!==info.field5bb7c);createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),allocations);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic('selected Goal30 approach/Plan31-selection phases, independent relationship save/reload and outer actor teardown; Plan31 executor and natural numeric change not claimed');
}}));
