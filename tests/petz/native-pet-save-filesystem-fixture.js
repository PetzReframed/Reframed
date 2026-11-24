import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createNativePetSaveCoordinator} from '../../web/petz/native-pet-save-coordinator.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {nativePetzInfoTraits} from '../../web/petz/native-petz-info-storage.js';

export async function verifyNativeSaveFilesystem({world,heap,actor,descriptor,info,original}){
 const root=await mkdtemp(path.join(tmpdir(),'petz-live-save-')),before=heap.diagnostics(),frames=heap.stackDiagnostics().frames,oldClock=world.nextUnixTime,oldSuppression=world.global6587d0,oldScratch=world.getNativePetSaveCoordinatorStackBytes;
 try{
  world.getNativePetSaveCoordinatorStackBytes=n=>new Uint8Array(n).fill(0xa5);world.global6587d0=0;
  // The pet's file is named after the pet (its descriptor's name).
  const file=String.fromCharCode(...descriptor.field2.subarray(0,descriptor.field2.indexOf(0)))+'.pet';
  const iterator=createNativePetSaveCoordinator(world).save(descriptor,info,1),first=iterator.next();assert.equal(first.done,false);assert.equal(first.value.kind,'write');assert.equal(first.value.relativePath,'\\Adopted Petz\\'+file);
  const folder=path.join(root,'Adopted Petz'),filename=path.join(folder,file);assert.equal(path.dirname(folder),root);
  await assert.rejects(writeFile(filename,first.value.bytes,{flag:'wx'}),{code:'ENOENT'});
  const dialog=iterator.next(false);assert.equal(dialog.done,false);assert.equal(dialog.value.kind,'retry-dialog');assert.deepEqual([dialog.value.args[0],...dialog.value.args.slice(2)],[0x33,0x15a0,0x1589,0x15,1]);
  // The actual failed write leaves the owner alive. Advance the fixture clock
  // and synchronize that live actor before the user's real Retry response.
  const prior=info.field48;world.nextUnixTime=()=>prior+1;createNativePetSaveSynchronization(world).synchronize(actor,1);assert.equal(info.field48,prior+1);
  await mkdir(folder);const retry=iterator.next(4);assert.equal(retry.done,false);assert.equal(retry.value.relativePath,first.value.relativePath);assert.notDeepEqual(retry.value.bytes,first.value.bytes);
  await writeFile(filename,retry.value.bytes,{flag:'wx'});const saved=new Uint8Array(await readFile(filename));assert.deepEqual(saved,retry.value.bytes);assert.deepEqual(iterator.next(true),{value:true,done:true});assert.deepEqual(await readdir(folder),[file]);assert.deepEqual(heap.diagnostics(),before);assert.equal(heap.stackDiagnostics().frames,frames);
  const editor=await import('../../../Petz5OnlineEditor/web/pet-save.js');const priorHeader=editor.inspectPetHeader(original),savedHeader=editor.inspectPetHeader(saved);for(const key of['name','breedName','species','characterId','definitionPath','extensionHex'])assert.equal(savedHeader[key],priorHeader[key]);assert.equal(editor.inspectPetAppearance(saved).payloadChecksumVerified,true);editor.inspectPetBehavior(saved);editor.inspectPetAssociations(saved);
  const loaded=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),header=world.allocateNativePetConstruction(0x430),input=createNativePetSaveInput(saved),reader=Object.assign(Object.create(world),nativePetSaveInputHostServices);
  assert.equal(createNativePetSaveDeserialization(reader).read(input,header,loaded,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,saved.length);assert.equal(loaded.field48,info.field48);assert.notEqual(loaded.field5bb88,info.field5bb88);assert.notEqual(loaded.field5bb7c,info.field5bb7c);assert.deepEqual(nativePetzInfoTraits(loaded.field9b0.field0).map(t=>t.field4),nativePetzInfoTraits(info.field9b0.field0).map(t=>t.field4));assert.deepEqual(heap.bytes(loaded,0x5bc44,64),heap.bytes(info,0x5bc44,64));
  createNativePetzInfoDestruction(world).invoke(loaded,loaded.field0,0,1);world.freeNativePetConstruction(header);assert.deepEqual(heap.diagnostics(),before);assert.equal(heap.stackDiagnostics().frames,frames);
 }finally{
  world.nextUnixTime=oldClock;if(oldSuppression===undefined)delete world.global6587d0;else world.global6587d0=oldSuppression;if(oldScratch===undefined)delete world.getNativePetSaveCoordinatorStackBytes;else world.getNativePetSaveCoordinatorStackBytes=oldScratch;
  assert.equal(path.dirname(path.resolve(root)),path.resolve(tmpdir()));assert.ok(path.basename(root).startsWith('petz-live-save-'));await rm(root,{recursive:true,force:true});
 }
}
