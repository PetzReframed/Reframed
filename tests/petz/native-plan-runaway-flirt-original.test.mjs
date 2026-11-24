import {createNativeGoalInsertion} from '../../web/petz/native-goal-insertion.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {castNativeStartupArea} from '../../web/petz/native-pet-startup-world-references.js';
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
test('original male cat Goal80 Plan75 selected components retain real chase goal and compatible saves',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor,descriptor})=>{
 const registry=world.global66a810,peer=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a&&a!==actor&&isNativeBreedVtable(a.execution?.field0));assert.ok(peer,'original second pet owner');
 const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world),raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),baseline=heap.stackDiagnostics(),dispatch=createNativePetGoalDispatch(world);createNativeGoalTokens(actor,world).constructGoal(goal);
 world.getNativePetOppositeCornerStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeChaseFlirtPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativeRunawayFlirtPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);world.getNativePetViewportReturnStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 world.getNativeCursorAffectionPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);
 const update=createNativeWorldUpdate(world.getShlGlobals(),world);let readyFrames=0;while(readyFrames<100&&(!castNativeStartupArea(actor.execution.field3b64,world)||!castNativeStartupArea(peer.execution.field3b64,world)||actor.execution.field3d50.field14[0].field38===0)){update.update();readyFrames++;}context.diagnostic(`native readiness ${readyFrames} updates; own priority ${actor.execution.field3d50.field14[0].field38}, peer current ${peer.execution.field3d50.field14[0].field4}`);
 // Submit a selected goal at the owner's actual current native priority. This
 // establishes the real reciprocal-manager condition used by Goal13/Plan14.
 goal.field4=80;goal.field34=0;goal.field28=1;goal.field38=actor.execution.field3d50.field14[0].field38;links.assign(goal.field18,peer);createNativeGoalInsertion(actor,world).addGoal(actor.execution.field3d50,goal);
 let activationFrames=0;while(activationFrames<30&&actor.execution.field3d50.field14[0].field44!==75){update.update();activationFrames++;}context.diagnostic(`native activation ${activationFrames} updates; own goal ${actor.execution.field3d50.field14[0].field4}, plan ${actor.execution.field3d50.field14[0].field44}`);
 const selected=actor.execution.field3d50.field14[0];assert.equal(selected.field4,80);assert.equal(selected.field44,75);assert.equal(selected.flag138,1);assert.equal(selected.flag139,1);
 const plan=selected.field40;assert.equal(plan.field4,75);assert.equal(plan.field28,1);assert.equal(actor.execution.field4b30,470);assert.equal(plan.field34,1);assert.deepEqual(heap.stackDiagnostics(),baseline);
 const peerGoals=peer.execution.field3d50.field14,chase=Array.from({length:10},(_,i)=>peerGoals[i]).find(g=>g.field4===13);assert.ok(chase,'actual Plan75 insertion adds Goal13 to real peer manager');assert.equal(chase.field44,14);assert.equal(chase.field14,actor);assert.equal(chase.field24,actor);assert.deepEqual([chase.field28,chase.field2c,chase.field30],[0,0,0]);
 plan.field38=16;dispatch.dispatchPlan(actor,plan);assert.equal(actor.execution.field3de4,peer);assert.equal(actor.execution.flag3d74,1);assert.equal(actor.execution.field3d80,31);assert.deepEqual(heap.stackDiagnostics(),baseline);
 plan.field38=24;dispatch.dispatchPlan(actor,plan);assert.equal(plan.field38,29,'actual viewport query rejects return point and uses phase28 action');assert.equal(actor.execution.field4b30,470);assert.deepEqual(heap.stackDiagnostics(),baseline);context.diagnostic(`actual Goal13 priority ${chase.field38}, selectedPlan ${chase.field44}; selected Plan75 viewportphase result ${plan.field38}, current action ${actor.execution.field4b30}, state ${actor.execution.field3d04}`);
 notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);assert.deepEqual(heap.stackDiagnostics(),baseline);
 createNativePetSaveSynchronization(world).synchronize(actor,1);const info=actor.execution.field4b64,framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const allocations=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const before=createNativePetSaveOutput(),after=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeRelationships(info.field5bb7c,before);writer.writeRelationships(loaded.field5bb7c,after);assert.deepEqual(after.copyBytes(),before.copyBytes());assert.ok(loaded.field5bb7c!==info.field5bb7c);createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),allocations);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic('selected Goal80/Plan75 initialization, fleeing and viewport phases with actual original Alley references and real Goal13 insertion, compatible independent save/reload and owner teardown; no natural flirt completion or numeric peer-change claim');
}}));
