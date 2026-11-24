import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {createNativePetColorRestore} from '../../web/petz/native-pet-color-restore.js';
import {createNativePetSaveSynchronization} from '../../web/petz/native-pet-save-synchronization.js';
import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import {createNativePetSaveDeserialization} from '../../web/petz/native-pet-save-deserialization.js';
import {constructNativePetzInfo} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';

// Invokes the real Towel dependency on an unmodified admitted original pet.
// This proves its default portrait/registry path, not a natural Towel contact.
test('original male cat restores color through real portrait and registry defaults plus native framed readback',async context=>{
 await runSavedPetWorldOriginal(true,context,{tickCount:55,afterLiveTicks:async({world,heap,actor,info,petRegistry,area,descriptor,filesystem})=>{
  world.getNativeRuntimeMemory=()=>heap;
  for(const name of['PetColorRestore','PetPicture','SurfaceDibExport'])world['getNative'+name+'StackBytes']=n=>new Uint8Array(n).fill(0xa5);
  world.getNativeBallzBitmapStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
  const index=petRegistry.descriptorRows().findIndex(row=>(row.field0&65535)===(actor.execution.field3694&65535)),before=heap.stackDiagnostics().frames,old=heap.readPointer(info,0x1404);assert.ok(index>=0);
  assert.equal(actor.execution.field3b64,area,'ordinary entrance has completed before direct restoration');
  assert.equal(world.invokeNativePetColorRestoreVirtual,undefined);createNativePetColorRestore(world).restore(index);
  assert.equal(heap.stackDiagnostics().frames,before);assert.equal(petRegistry.infoRows()[index].fieldc,info);
  const next=heap.readPointer(info,0x1404);assert.ok(next);assert.notEqual(next,old);if(old)assert.throws(()=>heap.bytes(old),/freed/);
  const node=actor.execution.field3080,lnz=node.field184;assert.ok(node.field78e9.every(x=>x===0));assert.ok(node.field7aec.every(x=>x===-1));assert.deepEqual([...lnz.fieldd7d4],[...lnz.fielddfd4]);assert.equal(lnz.field35c0,lnz.field35c4);
  const dib=heap.readPointer(next,4),pixels=world.globalLock(dib),header=new DataView(pixels.buffer,pixels.byteOffset,40);assert.equal(header.getInt32(4,true),108);assert.equal(header.getInt32(8,true),80);assert.ok(new Set(pixels.subarray(40)).size>16);world.globalUnlock(dib);
  createNativePetSaveSynchronization(world).synchronize(actor,1);const framed=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(framed.success,true);
  const path='C:\\Petz5\\Adopted Petz\\RestoredColor.pet',now=world.nextUnixTime();filesystem.mountFile({path,bytes:framed.bytes,stat:{mtime:now,ctime:now}});
  const baseline=heap.diagnostics(),fresh=constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),savedHeader=world.allocateNativePetConstruction(0x430),input=world.constructNativePetSaveFileInput(path,0xa1,world.getNativePetSaveFileOpenProtection(),1);
  assert.equal(createNativePetSaveDeserialization(world).read(input,savedHeader,fresh,false,new Uint8Array(1),new Uint8Array(1)),true);assert.equal(input.position,framed.bytes.length);
  assert.deepEqual(heap.bytes(fresh,0x9c0,0xa44),heap.bytes(info,0x9c0,0xa44),'restored appearance survives actual stream deserialization');
  const savedDib=heap.readPointer(heap.readPointer(fresh,0x1404),4),savedPixels=world.globalLock(savedDib),livePixels=world.globalLock(dib);assert.deepEqual(savedPixels,livePixels,'new portrait survives save/readback');world.globalUnlock(dib);world.globalUnlock(savedDib);
  world.destroyNativePetSaveFileInput(input);createNativePetzInfoDestruction(world).invoke(fresh,fresh.field0,0,1);world.freeNativePetConstruction(savedHeader);assert.deepEqual(heap.diagnostics(),baseline);assert.equal(filesystem.diagnostics().openInputs,0);
 }});
});
