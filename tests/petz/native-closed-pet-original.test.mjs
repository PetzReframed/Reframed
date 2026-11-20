import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
test('closed-session durable Pouncer loads complete fresh native owners and releases them',context=>{
 if(!process.env.PETZ_CLOSED_PET_FILE){context.skip('requires artifact from actual populated browser shutdown');return;}
 const saved=new Uint8Array(readFileSync(process.env.PETZ_CLOSED_PET_FILE));
 return runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap})=>{
  const before=heap.diagnostics(),frames=heap.stackDiagnostics(),info=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(saved),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
  assert.equal(createNativePetSaveDeserialization(reader).read(input,header,info,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,saved.length);assert.ok(heap.readPointer(info,0x5bb88));assert.ok(heap.readPointer(info,0x5bb7c));assert.ok(heap.readPointer(info,0x1404));
  createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),before);assert.deepEqual(heap.stackDiagnostics(),frames);
 }});
});
