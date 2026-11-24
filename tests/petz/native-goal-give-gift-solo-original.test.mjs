import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativePetGoalNotification} from '../../web/petz/native-pet-goal-notification.js';
import {createNativeGoalTokens} from '../../web/petz/native-petting-cleanup.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {createNativePetGoalDispatch} from '../../web/petz/native-pet-goal-dispatch.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativePetSaveOutput} from '../../web/petz/native-pet-save-output.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativePetPickupAttachment} from '../../web/petz/native-pet-pickup-attachment.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
// Explicit component entry uses original handlers and real world frames;
// no held-reference field, script event, or production result is fabricated.
test('original male cat Goal29 selected phases use actual held brush and intrusive plan references',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor,descriptor})=>{
 world.getNativeDropSpriteStateStackBytes=n=>new Uint8Array(n).fill(0xa5);
 const registry=world.global66a810,gift=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a?.execution&&nativeFamilyRoomToyKind(a.execution.field0)==='pillow');assert.ok(gift,'original room pillow');const baseline=heap.stackDiagnostics(),attachment=createNativePetPickupAttachment(world),ball=attachment.invoke(actor,actor.execution.field0,0xe8,20);
 assert.equal(attachment.invoke(gift,gift.execution.field0,0x18c,8),100,'original pillow is unpickable');const heldBefore=actor.execution.field32fc,hostBefore=gift.execution.field3b64;
 attachment.invoke(actor,actor.execution.field0,0x394,gift,ball,0,-1,0,1,0);assert.equal(actor.execution.field32fc,heldBefore);assert.equal(gift.execution.field3b64,hostBefore);
 const candidates=heap.pointerWords(registry.field4c).slice(0,registry.field50).filter(a=>a?.execution&&nativeFamilyRoomToyKind(a.execution.field0));let carried=null;const gates=[];
 const update=createNativeWorldUpdate(world.getShlGlobals(),world);let eligibilityFrames=0;while(!carried&&eligibilityFrames<100){for(const target of candidates){const invoke=(slot,...args)=>attachment.invoke(target,target.execution.field0,slot,...args),kind=nativeFamilyRoomToyKind(target.execution.field0),gate={kind,trait8:invoke(0x18c,8),trait2:invoke(0x18c,2),active:invoke(0x214),restricted:attachment.invoke(actor,actor.execution.field0,0x358,target)};gate.shelf=attachment.invoke(actor,actor.execution.field0,0x350);gate.actorShelf=attachment.invoke(actor,actor.execution.field0,0x354,actor,1);gate.targetShelf=attachment.invoke(actor,actor.execution.field0,0x354,target,1);if(eligibilityFrames===0)gates.push(gate);if(gate.trait8===100||gate.trait2===16||!gate.active||gate.restricted)continue;attachment.invoke(actor,actor.execution.field0,0x394,target,ball,0,-1,0,1,0);if(actor.execution.field32fc===target){carried=target;break;}}
 if(!carried){update.update();eligibilityFrames++;}}
 context.diagnostic(`initial native pickup gates ${JSON.stringify(gates)}`);context.diagnostic(`eligibility after ${eligibilityFrames} world frames`);assert.ok(carried,'an original active room toy must pass real attachment');assert.equal(carried.execution.field3b64,actor.execution.field3430);context.diagnostic(`actual held toy ${nativeFamilyRoomToyKind(carried.execution.field0)}`);
 const peer=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a&&a!==actor&&isNativeBreedVtable(a.execution?.field0));assert.ok(peer);
 const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world),raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),dispatch=createNativePetGoalDispatch(world);createNativeGoalTokens(actor,world).constructGoal(goal);
 goal.field4=29;goal.field34=0;goal.field3c=0;goal.field28=73;links.assign(goal.field8,carried);links.assign(goal.field18,peer);
 dispatch.dispatchGoal(actor,29,goal);assert.deepEqual([goal.field3c,goal.field44,goal.field68,goal.flag139],[2,6,73,1]);assert.equal(actor.execution.field330c,carried);
 // Explicit phase3 checks Goal29's Plan69 payload; it does not execute Plan69.
 goal.field3c=3;goal.field98=123;dispatch.dispatchGoal(actor,29,goal);assert.equal(goal.field44,69);assert.equal(goal.field40.field8.fieldc,carried);assert.equal(goal.field40.field18.fieldc,peer);assert.equal(goal.field98,0);assert.deepEqual(heap.stackDiagnostics(),baseline);
 const plan=goal.field40;plan.field4=6;plan.field34=1;plan.field38=4;dispatch.dispatchPlan(actor,plan);assert.notEqual(actor.execution.field32fc,carried,'State3 entry drops mouth-held brush through real3a0');assert.notEqual(carried.execution.field3b64,actor.execution.field3430);const carryBall=attachment.invoke(actor,actor.execution.field0,0xe8,3);attachment.invoke(actor,actor.execution.field0,0x394,carried,carryBall,0,-1,0,1,0);assert.equal(actor.execution.field32fc,carried);assert.equal(carried.execution.field3b64,actor.execution.field3430);plan.field38=4;dispatch.dispatchPlan(actor,plan);assert.equal(actor.execution.field32fc,carried,'State3 preserves compatible carryball');assert.equal(actor.execution.field3d68,32);assert.equal(actor.execution.field3d5c,Math.trunc(actor.execution.field3e04/2));assert.deepEqual(heap.stackDiagnostics(),baseline);
 plan.field38=8;dispatch.dispatchPlan(actor,plan);assert.equal(plan.field4c,4);assert.equal(actor.execution.field3d04,25);assert.equal(actor.execution.field4b30,78);assert.equal(actor.execution.field4b2c,null);assert.deepEqual(heap.stackDiagnostics(),baseline);
 let frames=0,sawDropEvent=false;while(frames<100&&!sawDropEvent){assert.equal(actor.execution.field3d04,25,'State25 owns each pre-drop frame');update.update();frames++;if(actor.execution.field3068&8)sawDropEvent=true;assert.deepEqual(heap.stackDiagnostics(),baseline);}
 assert.ok(sawDropEvent,'original animation publishes drop event3');assert.notEqual(actor.execution.field32fc,carried);assert.notEqual(carried.execution.field3b64,actor.execution.field3430);assert.equal(gift.execution.field3b64,hostBefore);context.diagnostic(`actual State25 event3 after ${frames} world frames`);
 notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);assert.deepEqual(heap.stackDiagnostics(),baseline);
 createNativePetSaveSynchronization(world).synchronize(actor,1);const info=actor.execution.field4b64,framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const allocations=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const before=createNativePetSaveOutput(),after=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeRelationships(info.field5bb7c,before);writer.writeRelationships(loaded.field5bb7c,after);assert.deepEqual(after.copyBytes(),before.copyBytes());assert.ok(loaded.field5bb7c!==info.field5bb7c);createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),allocations);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic('selected Goal29 Plan6/Plan69 payloads with actual held brush and real intrusive references, actual Plan6 movement/drop entry and native State25 cleanup, compatible save/reload and teardown; no Plan69 executor or natural peer numeric-change claim');
}}));
