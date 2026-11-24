import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createBrowserCheatPets} from '../../web/petz/browser-cheat-pets.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';

test('original male cat cheats use real growth geometry and native compatible save/readback',async context=>{
 await runSavedPetWorldOriginal(true,context,{tickCount:55,afterLiveTicks:async({world,heap,actor,info,petRegistry,descriptor,filesystem})=>{
  const api=createBrowserCheatPets(world,{pets:petRegistry,manager:{actors:[actor],actorCount:1}}),row=api.snapshot()[0];assert.ok(row);assert.equal(row.canSetAge,true);
  api.apply({action:'satisfy-needs',petId:row.id});api.apply({action:'heal',petId:row.id});api.apply({action:'set-age',petId:row.id,value:100});
  assert.deepEqual(nativePetzInfoTraits(info.field9b0.field0).map(x=>x.field4).filter((_,i)=>[0,1,3,4,6,8].includes(i)),[100,50,0,0,0,100]);assert.equal(actor.execution.field3e44,100);
  createNativePetSaveSynchronization(world).synchronize(actor,1);const framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
  const path='C:\\Petz5\\Adopted Petz\\CheatReadback.pet',now=world.nextUnixTime();filesystem.mountFile({path,bytes:framed.bytes,stat:{mtime:now,ctime:now}});
  const baseline=heap.diagnostics(),fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=world.constructNativePetSaveFileInput(path,0xa1,world.getNativePetSaveFileOpenProtection(),1);
  assert.equal(createNativePetSaveDeserialization(world).read(input,header,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);assert.deepEqual(nativePetzInfoTraits(fresh.field9b0.field0).map(x=>x.field4),nativePetzInfoTraits(info.field9b0.field0).map(x=>x.field4));
  world.destroyNativePetSaveFileInput(input);createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),baseline);assert.equal(filesystem.diagnostics().openInputs,0);
 }});
});
import {runNativeOriginalPregnancyReload} from './native-pet-pregnancy-fixture.js';
import {createNativePetLifecycle} from '../../web/petz/native-pet-lifecycle.js';

test('native generated pregnancy cheat preserves unborn owners and enters ordinary Nursery request',async context=>{
 await runNativeOriginalPregnancyReload(context,async (owners,_pregnancy,completion)=>{
  const {world,heap,companionActor:mother,petRegistry}=owners,info=mother.execution.field4b64;
  const api=createBrowserCheatPets(world,{pets:petRegistry,manager:{actors:[mother],actorCount:1}}),row=api.snapshot()[0];assert.ok(row);assert.equal(row.canFinishPregnancy,true);
  const before=Uint8Array.from(heap.bytes(info)),oldCount=info.field5bb8c,oldPhase=mother.execution.field4bd0;
  api.apply({action:'finish-pregnancy',petId:row.id});const after=Uint8Array.from(heap.bytes(info));before.fill(0,0x5bb98,0x5bb9c);after.fill(0,0x5bb98,0x5bb9c);assert.deepEqual(after,before);assert.equal(mother.execution.field4bd0,oldPhase);
  createNativePetLifecycle(mother,world).updatePetLifecycle();assert.equal(mother.execution.field4bd0,1);assert.equal(info.field5bb8c,oldCount);assert.ok(info.field5bb90);assert.ok(info.field5bb94);
  context.diagnostic(`Existing ${oldCount}-child pregnancy became due through the real lifecycle; no delivery, genome, ancestry or child slots were assigned by the cheat.`);
  return completion;
 });
});
