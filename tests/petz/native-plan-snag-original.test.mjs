import {nativeFamilyRoomToyKind} from '../../web/petz/native-family-room-toy-construction.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativePetStateSnagPouncing} from '../../web/petz/native-pet-state-snag-pouncing.js';
import {createNativePetStateSnagHanging} from '../../web/petz/native-pet-state-snag-hanging.js';
import {createNativePetState} from '../../web/petz/native-pet-state.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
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
test('original male cat snag Plan83 and States33/34 preserve native scripts geometry and compatible saves',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor,descriptor})=>{
 const registry=world.global66a810,toy=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a?.execution&&nativeFamilyRoomToyKind(a.execution.field0)==='pillow');assert.ok(toy,'original pillow target');
 const notifications=createNativePetGoalNotification(world),links=createNativeReferenceLink(world),raw=world.allocateNativePetConstruction(320),goal=notifications.projectGoal(createNativeHeapRecordViews(heap,raw),0),baseline=heap.stackDiagnostics(),dispatch=createNativePetGoalDispatch(world);createNativeGoalTokens(actor,world).constructGoal(goal);
 world.getNativeSnagPouncingStackBytes=(a,n)=>new Uint8Array(n).fill(0xa5);
 world.getNativeCatStalkingStateStackBytes=(a,n)=>new Uint8Array(n).fill(0xa5);
 let hangingCalls=0;world.getNativeSnagHangingStackBytes=(a,n)=>{assert.equal(a,actor);assert.ok(n===28||n===24);if(n===28)hangingCalls++;return new Uint8Array(n).fill(0xa5);};
 goal.field4=29;links.assign(goal.field8,toy);goal.field44=83;const plan=goal.field40;links.assign(plan.field8,toy);assert.equal(plan.field4,83);assert.equal(plan.field14,toy);
 for(const phase of[0,4,8]){plan.field38=phase;dispatch.dispatchPlan(actor,plan);assert.deepEqual(heap.stackDiagnostics(),baseline);}
 assert.equal(actor.execution.field3d04,33);assert.equal(actor.execution.field4b1c,toy);assert.equal(plan.field4c,0);
 // +700 already ran the real State33 entry through newState. Explicit exit
 // tests only cleanup dispatch; no script event or completion is injected.
 createNativePetStateSnagPouncing(world).execute(actor,0,1);assert.equal(actor.execution.field3d04,33);assert.deepEqual(heap.stackDiagnostics(),baseline);
 // Select the next state explicitly; the State33 completion event is not forced.
 createNativePetState(actor,world).newState(34);assert.equal(actor.execution.field3d04,34);assert.equal(actor.execution.field4b1c,toy);assert.deepEqual(heap.stackDiagnostics(),baseline);
 const hanging=createNativePetStateSnagHanging(world),beforeRect=hanging.invoke(actor,actor.execution.field0,0x28),width=(beforeRect.field8-beforeRect.field0)|0,height=(beforeRect.fieldc-beforeRect.field4)|0;
 hanging.position(actor);const afterRect=hanging.invoke(actor,actor.execution.field0,0x28);assert.equal((afterRect.field8-afterRect.field0)|0,width);assert.equal((afterRect.fieldc-afterRect.field4)|0,height);for(const key of['field0','field4','field8','fieldc'])assert.ok(Number.isInteger(afterRect[key]));assert.deepEqual(heap.stackDiagnostics(),baseline);
 const update=createNativeWorldUpdate(world.getShlGlobals(),world),states=[actor.execution.field3d04],beforeUpdates=actor.execution.field3e1c,beforeCalls=hangingCalls;let frames=0;
 while(frames<40&&actor.execution.field3d04===34){update.update();frames++;states.push(actor.execution.field3d04);assert.deepEqual(heap.stackDiagnostics(),baseline);}
 const actualUpdates=actor.execution.field3e1c-beforeUpdates;assert.ok(actualUpdates>0);assert.ok(hangingCalls>beforeCalls);context.diagnostic(`selected State34 ordinary world updates ${frames}; actual Pet updates ${actualUpdates}; State34 calls ${hangingCalls-beforeCalls}; states ${JSON.stringify(states)}`);
 if(actor.execution.field3d04===34)hanging.execute(actor,0,1);
 assert.equal(actor.execution.field358,0);assert.equal(actor.execution.field2a0,0);assert.equal(actor.execution.flag214,1);assert.deepEqual(heap.stackDiagnostics(),baseline);
 notifications.destroyGoal(goal);world.freeNativePetConstruction(raw);assert.deepEqual(heap.stackDiagnostics(),baseline);
 createNativePetSaveSynchronization(world).synchronize(actor,1);const info=actor.execution.field4b64,framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const allocations=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const before=createNativePetSaveOutput(),after=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeRelationships(info.field5bb7c,before);writer.writeRelationships(loaded.field5bb7c,after);assert.deepEqual(after.copyBytes(),before.copyBytes());assert.ok(loaded.field5bb7c!==info.field5bb7c);createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),allocations);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic('explicit Plan83 phases0/4/8 with original pillow, actual State33 entry/exit and selected State34 entry/geometry/exit, independent save/reload and owner teardown; no completed hanging or natural goal selection claimed');
}}));
