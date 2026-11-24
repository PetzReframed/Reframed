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
import {createNativeScriptSpriteScreensaver} from '../../web/petz/native-script-sprite-screensaver.js';
import {createNativeWorldUpdate} from '../../web/petz/native-world-update.js';
// Explicit component entry uses original handlers and real world frames;
// no held-reference field, script event, or production result is fabricated.
test('original male cat State25 drops an eligible original room toy through native animation',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,familyMode:2,afterLiveTicks:async({world,heap,actor,descriptor})=>{
 world.getNativeDropSpriteStateStackBytes=n=>new Uint8Array(n).fill(0xa5);
 const registry=world.global66a810,gift=heap.pointerWords(registry.field4c).slice(0,registry.field50).find(a=>a?.execution&&nativeFamilyRoomToyKind(a.execution.field0)==='pillow');assert.ok(gift,'original room pillow');const baseline=heap.stackDiagnostics(),attachment=createNativePetPickupAttachment(world),ball=attachment.invoke(actor,actor.execution.field0,0xe8,20);
 assert.equal(attachment.invoke(gift,gift.execution.field0,0x18c,8),100,'original pillow is unpickable');const heldBefore=actor.execution.field32fc,hostBefore=gift.execution.field3b64;
 attachment.invoke(actor,actor.execution.field0,0x394,gift,ball,0,-1,0,1,0);assert.equal(actor.execution.field32fc,heldBefore);assert.equal(gift.execution.field3b64,hostBefore);
 const candidates=heap.pointerWords(registry.field4c).slice(0,registry.field50).filter(a=>a?.execution&&nativeFamilyRoomToyKind(a.execution.field0));let carried=null;const gates=[];
 const update=createNativeWorldUpdate(world.getShlGlobals(),world);let eligibilityFrames=0;while(!carried&&eligibilityFrames<100){for(const target of candidates){const invoke=(slot,...args)=>attachment.invoke(target,target.execution.field0,slot,...args),kind=nativeFamilyRoomToyKind(target.execution.field0),gate={kind,trait8:invoke(0x18c,8),trait2:invoke(0x18c,2),active:invoke(0x214),restricted:attachment.invoke(actor,actor.execution.field0,0x358,target)};gate.shelf=attachment.invoke(actor,actor.execution.field0,0x350);gate.actorShelf=attachment.invoke(actor,actor.execution.field0,0x354,actor,1);gate.targetShelf=attachment.invoke(actor,actor.execution.field0,0x354,target,1);if(eligibilityFrames===0)gates.push(gate);if(gate.trait8===100||gate.trait2===16||!gate.active||gate.restricted)continue;attachment.invoke(actor,actor.execution.field0,0x394,target,ball,0,-1,0,1,0);if(actor.execution.field32fc===target){carried=target;break;}}
 if(!carried){update.update();eligibilityFrames++;}}
 context.diagnostic(`initial native pickup gates ${JSON.stringify(gates)}`);context.diagnostic(`eligibility after ${eligibilityFrames} world frames`);assert.ok(carried,'an original active room toy must pass real attachment');assert.equal(carried.execution.field3b64,actor.execution.field3430);context.diagnostic(`actual held toy ${nativeFamilyRoomToyKind(carried.execution.field0)}`);
 createNativeScriptSpriteScreensaver(world).invoke(actor,actor.execution.field0,0x678,78,0);assert.equal(actor.execution.field3d04,25);assert.equal(actor.execution.field4b30,78);assert.equal(actor.execution.field4b2c,null);assert.deepEqual(heap.stackDiagnostics(),baseline);
 let frames=0,sawDropEvent=false;while(frames<100&&!sawDropEvent){assert.equal(actor.execution.field3d04,25,'State25 owns each pre-drop frame');update.update();frames++;if(actor.execution.field3068&8)sawDropEvent=true;assert.deepEqual(heap.stackDiagnostics(),baseline);}
 assert.ok(sawDropEvent,'original animation publishes drop event3');assert.notEqual(actor.execution.field32fc,carried);assert.notEqual(carried.execution.field3b64,actor.execution.field3430);assert.equal(gift.execution.field3b64,hostBefore);context.diagnostic(`actual State25 event3 after ${frames} world frames`);
 createNativePetSaveSynchronization(world).synchronize(actor,1);const info=actor.execution.field4b64,framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
 const allocations=heap.diagnostics(),loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(framed.bytes),readerWorld=Object.assign(Object.create(world),nativePetSaveInputHostServices);assert.equal(createNativePetSaveDeserialization(readerWorld).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
 const before=createNativePetSaveOutput(),after=createNativePetSaveOutput(),writer=createNativePetSaveWriting(world);writer.writeRelationships(info.field5bb7c,before);writer.writeRelationships(loaded.field5bb7c,after);assert.deepEqual(after.copyBytes(),before.copyBytes());assert.ok(loaded.field5bb7c!==info.field5bb7c);createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),allocations);assert.deepEqual(heap.stackDiagnostics(),baseline);
 context.diagnostic('original pillow pickup rejection preserved; actual State25 action78 entry and animation event3 with real held toy, compatible save/reload and outer actor teardown; no natural peer numeric-change claim');
}}));
