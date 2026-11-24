import {createNativePetSaveFraming} from '../../web/petz/native-pet-save-framing.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {runSavedPetWorldOriginal} from './native-saved-pet-world-runner.js';
import {BUILT_PETS} from './native-built-pet-fixture.js';
import {createNativePetPicture} from '../../web/petz/native-pet-picture.js';
test('original live male cat portrait renders a new 108x80 DIB through complete native geometry and Ballz drawing',context=>runSavedPetWorldOriginal(true,context,{tickCount:10,afterLiveTicks:async({world,heap,actor,info,descriptor})=>{
 const locks=heap.diagnostics().globalLocks,frames=heap.stackDiagnostics().frames,old=heap.readPointer(info,0x1404);for(const name of ['PetPicture','SurfaceDibExport'])world['getNative'+name+'StackBytes']=n=>new Uint8Array(n).fill(0xa5);world.getNativeBallzBitmapStackBytes=(_actor,n)=>new Uint8Array(n).fill(0xa5);
 createNativePetPicture(world).capture(actor);assert.notEqual(heap.readPointer(info,0x1404),old);const dib=heap.readPointer(heap.readPointer(info,0x1404),4),bytes=world.globalLock(dib),header=new DataView(bytes.buffer,bytes.byteOffset,40);assert.equal(header.getInt32(4,true),108);assert.equal(header.getInt32(8,true),80);assert.equal(header.getUint16(14,true),24);assert.ok(new Set(bytes.subarray(40)).size>16);world.globalUnlock(dib);assert.equal(heap.stackDiagnostics().frames,frames);assert.equal(heap.diagnostics().globalLocks,locks);
 const saved=createNativePetSaveFraming(world).frame(descriptor,info);assert.equal(saved.success,true);const editor=await import('../../../Petz5OnlineEditor/web/pet-save.js');assert.equal(editor.inspectPetAppearance(saved.bytes).payloadChecksumVerified,true);assert.equal(editor.inspectPetHeader(saved.bytes).name,BUILT_PETS.maleCat.name);assert.equal(heap.stackDiagnostics().frames,frames);
}}));
