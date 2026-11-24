import {createNativePetEventInsertion,nativePetEventRow} from '../../web/petz/native-pet-event-insertion.js';
import {createNativePetEventDispatch} from '../../web/petz/native-pet-event-dispatch.js';
import {createNativePetGoalTargetInfo} from '../../web/petz/native-pet-goal-target-info.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';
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
test('original male cat selected peer events use actual owners and compatible saves',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor,descriptor})=>{
 const registry=world.global66a810,peer=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a&&a!==actor&&isNativeBreedVtable(a.execution?.field0));assert.ok(peer,'actual original Alley');const baseline=heap.stackDiagnostics();
 world.getNativePersonalityPeerDepartureStackBytes=n=>{assert.ok(n===20||n===104);return new Uint8Array(n).fill(0xa5);};
 const raw=world.allocateNativePetConstruction(40),event=nativePetEventRow(raw),events=createNativePetEventInsertion(world),links=createNativeReferenceLink(world),dispatch=createNativePetEventDispatch(world);constructNativeSpriteReference(event.field8);constructNativeSpriteReference(event.field18);event.field0={address:0x5be0c4};event.field4=-1;links.assign(event.field8,actor);links.assign(event.field18,peer);
 event.field4=4;dispatch.peerReaction(actor,event,100);assert.equal(actor.execution.flag4911,0);links.assign(event.field18,actor);dispatch.peerReaction(actor,event,100);assert.equal(actor.execution.flag4911,1);links.assign(event.field18,peer);assert.deepEqual(heap.stackDiagnostics(),baseline);
 const infoRaw=heap.registerStackStorage(new Uint8Array(16)),out=createNativeHeapRecordViews(heap,infoRaw).record(0,16);createNativePetGoalTargetInfo(world).query(actor,peer,out,0);const pair=out.field8;context.diagnostic(`original pair ${pair},${out.fieldc}; known ${out.flag4}; Shell274 ${world.getShlGlobals().field274}`);heap.releaseStackStorage(infoRaw);
 const emotions=actor.execution.field3d54.field4,matching=()=>Array.from({length:30},(_,i)=>emotions[i]).find(e=>e?.field4===8&&e.field8.fieldc===peer&&e.field18.fieldc===peer);assert.equal(matching(),undefined);
 event.field4=43;let attempts=0;while(attempts<20&&!matching()){dispatch.peerReaction(actor,event,100);attempts++;assert.deepEqual(heap.stackDiagnostics(),baseline);}
 const emotion=matching();assert.ok(emotion,"actual native Emotion8 insertion within20 selected events");if(pair<=0)assert.ok(emotion,'nonpositive actual pair must insert Emotion8');if(emotion){assert.equal(emotion.field2c,100);assert.equal(emotion.field28,0);assert.equal(emotion.field8.fieldc,peer);assert.equal(emotion.field18.fieldc,peer);}context.diagnostic(`selected event43 attempts ${attempts}; actual Emotion8 inserted ${Boolean(emotion)}`);
 const beforeGoal=actor.execution.field3d50.field14[0],beforeId=beforeGoal.field4,beforeRank=beforeGoal.field38;event.field4=1;dispatch.peerReaction(actor,event,100);assert.deepEqual(heap.stackDiagnostics(),baseline);
 const current=actor.execution.field3d50.field14[0];if((pair<=0||pair>=2)&&beforeRank<=98){assert.equal(current.field4,24);assert.equal(current.field28,pair<=0?509:501);assert.equal(current.field2c,pair<=0?1:0);assert.equal(current.field30,0);}else assert.equal(current.field4,beforeId);context.diagnostic(`post-event1 currentGoal ${current.field4}; actual pair ${pair} determines Goal24 coverage`);
 events.destroy(event);world.freeNativePetConstruction(raw);assert.deepEqual(heap.stackDiagnostics(),baseline);
 createNativePetSaveSynchronization(world).synchronize(actor,1);const info=actor.execution.field4b64,framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const allocations=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const before=createNativePetSaveOutput(),after=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeRelationships(info.field5bb7c,before);writer.writeRelationships(loaded.field5bb7c,after);assert.deepEqual(after.copyBytes(),before.copyBytes());assert.ok(loaded.field5bb7c!==info.field5bb7c);createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),allocations);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic('selected peer events4/43/1 with the male cat and the Alley cat, actual defaults, compatible save/readback and teardown; no natural numeric-change claim');
}}));
