import {createNativePlanPeerCombat} from '../../web/petz/native-plan-peer-combat.js';
import {createNativePetState} from '../../web/petz/native-pet-state.js';
import {createNativePetWrestleTransitions} from '../../web/petz/native-pet-wrestle-transitions.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {isNativeBreedVtable} from '../../web/petz/native-breed-startup-values.js';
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
test('original male cat selected wrestling transitions75 and78 preserve native defaults and compatible saves',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor,descriptor})=>{
 const registry=world.global66a810,peer=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a&&a!==actor&&isNativeBreedVtable(a.execution?.field0));assert.ok(peer,'original second pet owner');
 const baseline=heap.stackDiagnostics(),combat=createNativePlanPeerCombat(world),snapshot=()=>({state:actor.execution.field3d04,action:actor.execution.field4b30,frame:actor.execution.field302c,flag4986:actor.execution.flag4986,flag4b89:actor.execution.flag4b89});
 const calls={4:0,20:0};world.getNativeWrestlingStateStackBytes=(_a,n)=>new Uint8Array(n).fill(0xa5);world.getNativeWrestleTransitionStackBytes=(_a,n)=>{assert.ok(n===4||n===20);calls[n]++;return new Uint8Array(n).fill(0xa5);};
 combat.ownerVirtual(actor,actor.execution.field0,0x724,peer,0);combat.ownerVirtual(peer,peer.execution.field0,0x724,actor,1);
 assert.equal(actor.execution.field4b1c,peer);assert.equal(peer.execution.field4b1c,actor);assert.equal(actor.execution.field3d04,74);assert.equal(peer.execution.field3d04,73);assert.deepEqual(heap.stackDiagnostics(),baseline);
 const before75=snapshot();createNativePetState(actor,world).newState(75);createNativePetState(actor,world).updateState();const after75=snapshot();assert.ok(calls[4]>0,'real State75 executor reached');assert.equal(actor.execution.field4b1c,peer);assert.ok([73,74,75].includes(after75.state));assert.deepEqual(heap.stackDiagnostics(),baseline);
 createNativePetWrestleTransitions(world).execute(actor,0,1,75);assert.deepEqual(heap.stackDiagnostics(),baseline);
 const before78=snapshot();createNativePetState(actor,world).newState(78);createNativePetState(actor,world).updateState();const after78=snapshot();assert.ok(calls[20]>0,'real State78 executor reached');assert.equal(actor.execution.flag4985,1,'State78 entry publishes wrestling flag');assert.equal(actor.execution.field4b1c,peer);assert.ok([73,74,78].includes(after78.state));assert.deepEqual(heap.stackDiagnostics(),baseline);
 createNativePetWrestleTransitions(world).execute(actor,0,1,78);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic(`selected75 ${JSON.stringify(before75)} -> ${JSON.stringify(after75)}; selected78 ${JSON.stringify(before78)} -> ${JSON.stringify(after78)}; actual peer state ${peer.execution.field3d04}`);
 createNativePetSaveSynchronization(world).synchronize(actor,1);const info=actor.execution.field4b64,framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const allocations=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const before=createNativePetSaveOutput(),after=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeRelationships(info.field5bb7c,before);writer.writeRelationships(loaded.field5bb7c,after);assert.deepEqual(after.copyBytes(),before.copyBytes());assert.ok(loaded.field5bb7c!==info.field5bb7c);createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),allocations);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic('selected State75/78 using actual original Alley references and default wrestling handlers, compatible independent save/reload and owner teardown; no natural state selection, completion or numeric peer-change claim');
}}));
