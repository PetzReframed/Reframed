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
import {createNativePetEventInsertion,nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {createNativePlanPeerCombat} from '../../web/petz/native-plan-peer-combat.js';
import {createNativePetState} from '../../web/petz/native-pet-state.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
import {castNativeStartupArea} from '../../web/petz/native-pet-startup-world-references.js';
test('original male cat combat selected phases retain real peer events and wrestling state references',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor,descriptor})=>{
 world.getNativeWrestlingStateStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 world.getNativeCursorAffectionPlanStackBytes=n=>new Uint8Array(n).fill(0xa5);
 world.getNativeWrestleTransitionStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);
 const readinessUpdate=createNativeWorldUpdate(world.getShlGlobals(),world);let readinessFrames=0;while(readinessFrames<100&&!castNativeStartupArea(actor.execution.field3b64,world)){readinessUpdate.update();readinessFrames++;}assert.ok(castNativeStartupArea(actor.execution.field3b64,world),'responder enters actual room before event insertion');context.diagnostic(`room event eligibility after ${readinessFrames} ordinary world updates`);
 const registry=world.global66a810,peer=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a&&a!==actor&&isNativeBreedVtable(a.execution?.field0));assert.ok(peer,'original second pet owner');
 const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world),raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),baseline=heap.stackDiagnostics(),dispatch=createNativePetGoalDispatch(world);createNativeGoalTokens(actor,world).constructGoal(goal);
 links.assign(goal.field8,peer);links.assign(goal.field18,peer);
 for(const [id,planID]of [[11,11],[106,109]]){goal.field4=id;goal.field34=0;goal.field3c=1;goal.field28=1;dispatch.dispatchGoal(actor,id,goal);assert.equal(goal.field44,planID);assert.equal(goal.flag138,1);assert.equal(goal.field68,1);}
 // Explicit event insertion and selected responder phase use actual production
 // handlers. They do not assert naturally selected combat or numeric changes.
 createNativePetEventInsertion(world).insert(actor,40,world.global66acf8,peer);
 const events=actor.execution.field4b48;assert.ok(Array.from({length:events.field4},(_,i)=>nativePetEventRow(events.field0,i)).some(e=>e.field4===40&&e.field18.fieldc===peer),'actual responder event owns initiator');
 const plan=goal.field40;plan.field4=109;plan.field34=0;plan.field38=40;plan.field28=1;links.assign(plan.field18,peer);dispatch.dispatchPlan(actor,plan);
 assert.equal(actor.execution.field3d04,74);assert.equal(actor.execution.field4b1c,peer);assert.equal(plan.field4c,40);assert.deepEqual(heap.stackDiagnostics(),baseline);
 createNativePlanPeerCombat(world).ownerVirtual(peer,peer.execution.field0,0x724,actor,1);
 assert.equal(peer.execution.field3d04,73);createNativePetState(peer,world).updateState();
 const carrier=peer.execution,attached=actor.execution,retained=carrier.field329c,ball=carrier.field3310;
 assert.equal(attached.field3b64,carrier.field3430,'the responder moves into the initiator Host');
 assert.equal(carrier.field330c,actor,'the initiator positions the responder at its attachment ball');
 assert.equal(attached.field3320,peer,'the responder points back to the initiator');
 assert.ok(ball>=0&&ball<retained.field4,'the attachment ball has a retained draw row');
 assert.equal(heap.readPointer(heap.owner(retained.field0),ball*16+12),actor,'the retained draw row contains the responder');
 createNativePetState(actor,world).updateState();
 assert.equal(peer.execution.field4b30,228);assert.equal(actor.execution.field4b30,229);assert.equal(peer.execution.flag4b6c,1);assert.equal(actor.execution.flag4b6c,1);assert.deepEqual(heap.stackDiagnostics(),baseline);
 notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);assert.equal(actor.execution.field4b1c,peer,'state reference outlives component goal');
 const update=createNativeWorldUpdate(world.getShlGlobals(),world),startTicks=[actor.execution.field3e1c,peer.execution.field3e1c],journal=[],snapshot=a=>({state:a.execution.field3d04,action:a.execution.field4b30,frame:a.execution.field302c,event:a.execution.field3068,tick:a.execution.field3e1c});
 let frames=0;for(;frames<60;frames++){try{update.update();}catch(error){context.diagnostic(`combat progression failed after ${frames} complete world updates: ${JSON.stringify(journal)}`);throw error;}journal.push({world:frames+1,actor:snapshot(actor),peer:snapshot(peer)});assert.deepEqual(heap.stackDiagnostics(),baseline);}
 const advanced=[actor.execution.field3e1c-startTicks[0],peer.execution.field3e1c-startTicks[1]];assert.ok(advanced.every(n=>n>0),'both real pets receive ordinary world updates');assert.ok(new Set(journal.map(x=>JSON.stringify([x.actor.state,x.actor.frame,x.actor.event,x.peer.state,x.peer.frame,x.peer.event]))).size>1,'native animation/state progression occurs');context.diagnostic(`combat progression ${frames} world updates, pet updates ${JSON.stringify(advanced)}: ${JSON.stringify(journal)}`);
 createNativePetSaveSynchronization(world).synchronize(actor,1);const info=actor.execution.field4b64,framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const allocations=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const before=createNativePetSaveOutput(),after=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeRelationships(info.field5bb7c,before);writer.writeRelationships(loaded.field5bb7c,after);assert.deepEqual(after.copyBytes(),before.copyBytes());assert.ok(loaded.field5bb7c!==info.field5bb7c);createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),allocations);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic('selected Goal11/106 plan selection, real peer event40, Plan109 responder and actual paired State73/74 entry bodies, independent relationship save/reload and outer teardown; no natural combat or numeric-change claim');
}}));
